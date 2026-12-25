/* ============================================
   FILL IN THE BLANK - Printable Cloze Worksheet Maker
   Shares Set Library with Fill It Game (fill-it / fill_it)
   ============================================ */

(function () {
    'use strict';

    var QUESTIONS_KEY = 'englishGameQuestions';
    var THEME_KEY = 'theme_fill-it';
    var UI_MODE_KEY = 'kk_fillit_mode';
    var SHEET_PREFS_KEY = 'kk_fillit_sheet_prefs_v1';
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
        { id: 'default', label: 'Science & World', build: buildDefaultQuestions },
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

    var DEFAULT_SHEET_TITLE = 'Fill in The Blank';
    var DEFAULT_SHEET_SUBTITLE = 'Read each passage carefully and complete the missing words.';

    var state = {
        questions: [],
        editorQuestions: [],
        pendingConfirmFn: null,
        syncTimeout: null,
        toastTimer: null,
        uiMode: 'quick',
        stageView: 'worksheet',
        studioTab: 'passages',
        quickCollapsed: false,
        sheetPrefs: {
            title: '',
            subtitle: '',
            orientation: 'portrait',
            blankStyle: 'line',
            textSize: 'standard',
            showWordBank: false,
            showClues: true,
            answerKey: false
        }
    };

    // --- Safe Helpers ---
    function $(id) {
        return document.getElementById(id);
    }

    function escapeHTML(str) {
        return String(str === undefined || str === null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function safeIcon(name) {
        return ICON_FALLBACKS[name] || name || 'info';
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
        textEl.textContent = String(message || '');
        setSlotIcon('toastIconSlot', iconName || 'info', 'w-4 h-4 text-blue');
        banner.classList.add('open');
        if (state.toastTimer) clearTimeout(state.toastTimer);
        state.toastTimer = setTimeout(function () {
            banner.classList.remove('open');
        }, 2800);
    }

    // --- Sheet Viewport Scaler (A4 Preview) ---
    var fitQueued = false;
    var isPrinting = false;

    function fitSheet() {
        if (isPrinting) return;
        var printArea = $('print-area');
        var viewport = $('sheet-viewport');
        var host = $('sheet-scaled');
        if (!printArea || !viewport || !host) return;
        if (printArea.parentElement !== host) host.appendChild(printArea);

        var padX = 24, padY = 84;
        try {
            var cs = window.getComputedStyle(viewport);
            padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) || padX;
            padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) || padY;
        } catch (e) { /* ignore */ }

        var w = printArea.offsetWidth || 794;
        var h = printArea.offsetHeight || 1123;
        var s = Math.min(
            (viewport.clientWidth - padX - 28) / w,
            (viewport.clientHeight - padY - 28) / h,
            1.25
        );
        if (!isFinite(s) || s <= 0) s = 0.15;
        s = Math.max(s, 0.15);
        host.style.width = w + 'px';
        host.style.height = h + 'px';
        host.style.transform = 'scale(' + s + ')';
    }

    function scheduleFit() {
        if (fitQueued || isPrinting) return;
        fitQueued = true;
        requestAnimationFrame(function () {
            fitQueued = false;
            fitSheet();
        });
    }

    window.__kkWorksheetView = {
        fit: scheduleFit,
        mode: function () { return 'worksheet'; },
        setMode: function () {}
    };

    function initWorksheetScaler() {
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

    // --- Persistence & Shared KlassKitSets ---
    function syncToCloud() {
        if (state.syncTimeout) clearTimeout(state.syncTimeout);
        state.syncTimeout = setTimeout(function () {
            if (typeof window.saveProgress === 'function') {
                window.saveProgress('fill_it', {
                    questions: state.questions,
                    theme: document.documentElement.classList.contains('dark') ? 'dark' : 'light'
                });
            }
        }, 700);
    }

    function persistLocalQuestions() {
        try {
            localStorage.setItem(QUESTIONS_KEY, JSON.stringify(state.questions));
        } catch (e) { /* ignore */ }
    }

    function markWorkspaceDirty() {
        if (!isHydrating && setsLib) setsLib.markDirty();
    }

    function getWorkspace() {
        return {
            questions: (state.uiMode === 'custom' && state.editorQuestions.length > 0)
                ? state.editorQuestions
                : state.questions
        };
    }

    function applyWorkspace(workspace) {
        if (!workspace || !Array.isArray(workspace.questions)) return;
        var wasHydrating = isHydrating;
        isHydrating = true;
        try {
            state.questions = workspace.questions.map(migrateOldQuestion).filter(Boolean);
            state.editorQuestions = JSON.parse(JSON.stringify(state.questions));
            persistLocalQuestions();
            renderEditorList();
            syncQuickInputFromQuestions();
            renderInteractiveEditor();
            renderWorksheet();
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
            createBlankWorkspace: function () {
                state.sheetPrefs.title = '';
                state.sheetPrefs.subtitle = '';
                saveSheetPrefs();
                syncSheetPrefInputs();
                applyWorkspace({ questions: [] });
            },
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

    // --- Sheet Preferences, Quick/Custom & Worksheet Renderer ---
    function loadSheetPrefs() {
        try {
            var raw = localStorage.getItem(SHEET_PREFS_KEY);
            if (raw) {
                var parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object') {
                    Object.keys(state.sheetPrefs).forEach(function (k) {
                        if (parsed[k] !== undefined) state.sheetPrefs[k] = parsed[k];
                    });
                }
            }
        } catch (e) { /* ignore */ }
    }

    function saveSheetPrefs() {
        try {
            localStorage.setItem(SHEET_PREFS_KEY, JSON.stringify(state.sheetPrefs));
        } catch (e) { /* ignore */ }
    }

    function syncSheetPrefInputs() {
        var sp = state.sheetPrefs;
        if ($('sheetTitleInput')) $('sheetTitleInput').value = sp.title;
        if ($('sheetSubtitleInput')) $('sheetSubtitleInput').value = sp.subtitle;
        if ($('sheetBlankStyle')) $('sheetBlankStyle').value = sp.blankStyle;
        if ($('sheetTextSize')) $('sheetTextSize').value = sp.textSize;
        if ($('sheetWordBankToggle')) $('sheetWordBankToggle').checked = Boolean(sp.showWordBank);
        if ($('sheetCluesToggle')) $('sheetCluesToggle').checked = Boolean(sp.showClues);
        if ($('sheetAnswerKeyToggle')) $('sheetAnswerKeyToggle').checked = Boolean(sp.answerKey);

        var dockWb = $('ws-dock-wordbank');
        if (dockWb) {
            dockWb.classList.toggle('is-active', Boolean(sp.showWordBank));
            dockWb.setAttribute('aria-pressed', sp.showWordBank ? 'true' : 'false');
        }
        var dockClues = $('ws-dock-clues');
        if (dockClues) {
            dockClues.classList.toggle('is-active', Boolean(sp.showClues));
            dockClues.setAttribute('aria-pressed', sp.showClues ? 'true' : 'false');
        }
        var dockKey = $('ws-dock-key');
        if (dockKey) {
            dockKey.classList.toggle('is-active', Boolean(sp.answerKey));
            dockKey.setAttribute('aria-pressed', sp.answerKey ? 'true' : 'false');
        }
        var orient = sp.orientation === 'landscape' ? 'landscape' : 'portrait';
        document.querySelectorAll('[data-orient-btn]').forEach(function (btn) {
            var isMatch = btn.getAttribute('data-orient-btn') === orient;
            btn.classList.toggle('active', isMatch);
            btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
        });

        var size = sp.textSize || 'standard';
        document.querySelectorAll('[data-size-btn]').forEach(function (btn) {
            var isMatch = btn.getAttribute('data-size-btn') === size;
            btn.classList.toggle('active', isMatch);
            btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
        });

        var blankStyle = sp.blankStyle || 'line';
        document.querySelectorAll('[data-blank-btn]').forEach(function (btn) {
            var isMatch = btn.getAttribute('data-blank-btn') === blankStyle;
            btn.classList.toggle('active', isMatch);
            btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
        });

        if ($('q-toggle-wordbank')) $('q-toggle-wordbank').checked = Boolean(sp.showWordBank);
        if ($('q-toggle-clues')) $('q-toggle-clues').checked = Boolean(sp.showClues);
        if ($('q-toggle-key')) $('q-toggle-key').checked = Boolean(sp.answerKey);

        var customKeyBtn = $('fi-custom-key-btn');
        if (customKeyBtn) {
            customKeyBtn.classList.toggle('is-active', Boolean(sp.answerKey));
            customKeyBtn.setAttribute('aria-pressed', sp.answerKey ? 'true' : 'false');
        }

        applyOrientation(orient);
        var clueModeEl = $('sheetClueMode');
        if (clueModeEl) {
            if (sp.showWordBank && sp.showClues) clueModeEl.value = 'both';
            else if (sp.showWordBank && !sp.showClues) clueModeEl.value = 'wordbank';
            else if (!sp.showWordBank && sp.showClues) clueModeEl.value = 'clues';
            else clueModeEl.value = 'none';
        }
    }

    function setSheetClueMode(mode) {
        if (mode === 'clues') {
            state.sheetPrefs.showClues = true;
            state.sheetPrefs.showWordBank = false;
        } else if (mode === 'wordbank') {
            state.sheetPrefs.showClues = false;
            state.sheetPrefs.showWordBank = true;
        } else if (mode === 'both') {
            state.sheetPrefs.showClues = true;
            state.sheetPrefs.showWordBank = true;
        } else if (mode === 'none') {
            state.sheetPrefs.showClues = false;
            state.sheetPrefs.showWordBank = false;
        } else {
            return;
        }
        saveSheetPrefs();
        syncSheetPrefInputs();
        renderWorksheet();
    }

    function updateSheetPref(key, value) {
        if (!(key in state.sheetPrefs)) return;
        state.sheetPrefs[key] = value;
        saveSheetPrefs();
        syncSheetPrefInputs();
        renderWorksheet();
    }

    function applyOrientation(orient) {
        var mode = orient === 'landscape' ? 'landscape' : 'portrait';
        var printArea = $('print-area');
        if (printArea) printArea.classList.toggle('is-landscape', mode === 'landscape');
        var styleEl = $('fi-page-orientation');
        if (!styleEl) {
            styleEl = document.createElement('style');
            styleEl.id = 'fi-page-orientation';
            document.head.appendChild(styleEl);
        }
        styleEl.textContent = '@media print { @page { size: A4 ' + mode + '; margin: 10mm; } }';
        scheduleFit();
    }

    function setOrientation(orient) {
        updateSheetPref('orientation', orient === 'landscape' ? 'landscape' : 'portrait');
    }

    function toggleSheetWordBank() {
        updateSheetPref('showWordBank', !state.sheetPrefs.showWordBank);
    }

    function toggleSheetClues() {
        updateSheetPref('showClues', !state.sheetPrefs.showClues);
    }

    function toggleWorksheetAnswerKey() {
        updateSheetPref('answerKey', !state.sheetPrefs.answerKey);
    }

    function passagesToBracketText(questions) {
        if (!Array.isArray(questions) || questions.length === 0) return '';
        return questions.map(function (q) {
            var line = (q.tokens || []).map(function (t) {
                if (t.type === 'word' && t.isBlank) {
                    var variants = [t.text].concat(Array.isArray(t.accepted) ? t.accepted : []).filter(Boolean);
                    var inner = variants.join('/');
                    if (t.clue && String(t.clue).trim()) inner += '|' + String(t.clue).trim();
                    return '[' + inner + ']';
                }
                return t.text || '';
            }).join('');
            return (q.title && String(q.title).trim())
                ? '## ' + String(q.title).trim() + '\n' + line
                : line;
        }).join('\n---\n');
    }

    function syncQuickInputFromQuestions() {
        var el = $('ws-quick-input');
        if (!el) return;
        el.value = passagesToBracketText(state.questions);
        updateQuickCount();
    }

    function updateQuickCount() {
        var el = $('ws-quick-input');
        var badge = $('ws-quick-count');
        if (!el || !badge) return;
        var parsed = parseBulkClozeText(el.value || '');
        var pCount = parsed.items.length;
        var bCount = parsed.items.reduce(function (acc, q) {
            return acc + (q.tokens || []).filter(function (t) { return t.type === 'word' && t.isBlank; }).length;
        }, 0);
        badge.textContent = pCount + (pCount === 1 ? ' passage' : ' passages') + ' · ' + bCount + (bCount === 1 ? ' blank' : ' blanks');
    }

    function buildFromQuickInput(silent) {
        var el = $('ws-quick-input');
        if (!el) return false;
        var raw = (el.value || '').trim();
        if (!raw) {
            if (!silent) showToast('Type or paste a passage first', 'triangle-alert');
            return false;
        }

        // Support both [bracketed] cloze syntax and plain reading text!
        var splitBlocks = (window.KlassKitBulkImport && typeof window.KlassKitBulkImport.splitImportBlocks === 'function')
            ? window.KlassKitBulkImport.splitImportBlocks
            : function (txt) {
                return String(txt || '').split(/\n-{3,}\n/).map(function (chunk) {
                    var lines = chunk.trim().split('\n');
                    var title = '';
                    if (lines[0] && lines[0].indexOf('## ') === 0) {
                        title = lines.shift().slice(3).trim();
                    }
                    return { title: title, hasExplicitTitle: Boolean(title), lines: lines };
                });
            };

        var rawBlocks = splitBlocks(raw);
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

        var items = expanded.map(function (entry) {
            return makePassageFromBracketText(entry.text, entry.title);
        }).filter(function (q) {
            return q.tokens && q.tokens.some(function (t) { return t.type === 'word'; });
        });

        if (items.length === 0) {
            if (!silent) showToast('Add at least one sentence', 'triangle-alert');
            return false;
        }

        var totalBlanks = items.reduce(function (acc, q) {
            return acc + q.tokens.filter(function (t) { return t.type === 'word' && t.isBlank; }).length;
        }, 0);

        state.questions = items;
        state.editorQuestions = JSON.parse(JSON.stringify(items));
        persistLocalQuestions();
        markWorkspaceDirty();
        syncToCloud();
        renderEditorList();
        renderInteractiveEditor();
        renderWorksheet();

        if (!silent) {
            if (totalBlanks === 0) {
                setStageView('editor');
                showToast('Click any words to make them blanks!', 'mouse-pointer-click');
            } else {
                showToast('Worksheet updated!', 'circle-check');
            }
        }
        return true;
    }

    // --- Direct Interactive Word-Click Editor (Main Stage) ---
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

    function commitStageBlankEdits() {
        state.editorQuestions = JSON.parse(JSON.stringify(state.questions));
        persistLocalQuestions();
        markWorkspaceDirty();
        syncToCloud();
        syncQuickInputFromQuestions();
        renderEditorList();
        renderWorksheet();
    }

    function setLiveTokenBlank(qIndex, tIndex, makeBlank) {
        var q = state.questions[qIndex];
        var tok = q && q.tokens && q.tokens[tIndex];
        if (!tok || tok.type !== 'word') return false;
        if (Boolean(tok.isBlank) === Boolean(makeBlank)) return false;
        tok.isBlank = Boolean(makeBlank);
        return true;
    }

    function updateLiveTokenClue(qIndex, tIndex, clueText) {
        var tok = state.questions[qIndex] && state.questions[qIndex].tokens[tIndex];
        if (!tok) return;
        tok.clue = clueText;
        commitStageBlankEdits();
    }

    function updateLiveTokenAlts(qIndex, tIndex, rawAlts) {
        var tok = state.questions[qIndex] && state.questions[qIndex].tokens[tIndex];
        if (!tok) return;
        var parsed = String(rawAlts || '').split('/').map(function (v) { return v.trim(); }).filter(Boolean);
        if (parsed.length > 0) tok.accepted = parsed;
        else delete tok.accepted;
        commitStageBlankEdits();
    }

    function autoPickBlanks() {
        var changed = false;
        state.questions.forEach(function (q) {
            var wordTokens = (q.tokens || []).filter(function (t) { return t.type === 'word'; });
            if (wordTokens.length === 0) return;
            var candidates = wordTokens.filter(function (t) { return !t.isBlank && t.text.length >= 4; });
            if (candidates.length === 0) candidates = wordTokens.filter(function (t) { return !t.isBlank; });
            var targetCount = Math.max(1, Math.min(4, Math.round(wordTokens.length * 0.18)));
            var step = Math.max(1, Math.floor(candidates.length / targetCount));
            var picked = 0;
            for (var i = 0; i < candidates.length && picked < targetCount; i += step) {
                candidates[i].isBlank = true;
                picked += 1;
                changed = true;
            }
        });
        if (changed) {
            commitStageBlankEdits();
            renderInteractiveEditor();
            showToast('Auto-picked blanks!', 'wand-2');
        }
    }

    function clearAllBlanks() {
        var changed = false;
        state.questions.forEach(function (q) {
            (q.tokens || []).forEach(function (t) {
                if (t.type === 'word' && t.isBlank) {
                    t.isBlank = false;
                    changed = true;
                }
            });
        });
        if (changed) {
            commitStageBlankEdits();
            renderInteractiveEditor();
            showToast('Cleared all blanks', 'eraser');
        }
    }

    function renderInteractiveEditor() {
        var area = $('interactive-area');
        var statusEl = $('ie-status-text');
        if (!area) return;

        var totalBlanks = 0;
        if (!state.questions || state.questions.length === 0) {
            area.innerHTML = '<div class="fi-ie-card text-center py-8 text-sm font-bold text-ink-muted">No passages yet. Paste text on the left and click Build Worksheet!</div>';
            if (statusEl) statusEl.textContent = '0 blanks selected';
            return;
        }

        area.innerHTML = state.questions.map(function (q, qIndex) {
            var blankCountInQ = 0;
            var wordsHtml = (q.tokens || []).map(function (t, tIndex) {
                if (t.type === 'word') {
                    if (t.isBlank) {
                        totalBlanks += 1;
                        blankCountInQ += 1;
                        var altsVal = Array.isArray(t.accepted) ? t.accepted.join('/') : '';
                        return '<span class="fi-ie-token-wrap">' +
                            '<button type="button" data-q="' + qIndex + '" data-t="' + tIndex + '" class="fi-ie-word is-blank">' +
                                escapeHTML(t.text) +
                            '</button>' +
                            '<input type="text" class="fi-ie-clue-input" placeholder="Clue (optional)" value="' + escapeHTML(t.clue || '') + '" oninput="App.updateLiveTokenClue(' + qIndex + ', ' + tIndex + ', this.value)" />' +
                            '<input type="text" class="fi-ie-clue-input" placeholder="Alt: a/b" value="' + escapeHTML(altsVal) + '" oninput="App.updateLiveTokenAlts(' + qIndex + ', ' + tIndex + ', this.value)" />' +
                        '</span>';
                    }
                    return '<button type="button" data-q="' + qIndex + '" data-t="' + tIndex + '" class="fi-ie-word">' +
                        escapeHTML(t.text) +
                    '</button>';
                }
                if (t.type === 'space') {
                    return /\n/.test(t.text) ? '<br>' : ' ';
                }
                return '<span class="text-ink-muted">' + escapeHTML(t.text) + '</span>';
            }).join('');

            var titleHtml = (q.title && String(q.title).trim())
                ? '<span class="font-heading font-bold text-sm uppercase tracking-wider text-ink">' + escapeHTML(q.title.trim()) + '</span>'
                : '';

            return '<div class="fi-ie-card">' +
                '<div class="flex items-center justify-between gap-2 mb-2">' +
                    '<div class="flex items-center gap-2">' +
                        '<span class="sticker bg-blue text-on-blue px-2.5 py-0.5 rounded-lg text-[11px] uppercase">Passage #' + (qIndex + 1) + '</span>' +
                        titleHtml +
                    '</div>' +
                    '<span class="text-[11px] font-extrabold uppercase tracking-wider text-ink-muted">' + blankCountInQ + (blankCountInQ === 1 ? ' blank' : ' blanks') + '</span>' +
                '</div>' +
                '<div class="fi-ie-text">' + wordsHtml + '</div>' +
            '</div>';
        }).join('');

        if (statusEl) {
            statusEl.textContent = totalBlanks + (totalBlanks === 1 ? ' blank selected' : ' blanks selected');
        }
    }

    function renderWorksheet() {
        var headingEl = $('print-heading');
        var subheadingEl = $('print-subheading');
        var badgeEl = $('print-mode-badge');
        var wbEl = $('print-word-bank');
        var passagesEl = $('print-passages');
        var cluesEl = $('print-clues-box');
        var sp = state.sheetPrefs;

        if (headingEl) headingEl.textContent = (sp.title && sp.title.trim()) || DEFAULT_SHEET_TITLE;
        if (subheadingEl) subheadingEl.textContent = (sp.subtitle && sp.subtitle.trim()) || DEFAULT_SHEET_SUBTITLE;
        if (badgeEl) {
            badgeEl.hidden = !sp.answerKey;
            badgeEl.classList.toggle('hidden', !sp.answerKey);
        }

        var allWords = [];
        var allClues = [];
        var blankCounter = 0;

        if (passagesEl) {
            passagesEl.className = 'fi-print-passages size-' + (sp.textSize || 'standard');
            if (!state.questions || state.questions.length === 0) {
                passagesEl.innerHTML = '<div class="fi-print-passage"><p class="fi-print-passage-body">No passages yet. Add passages in Quick or Custom mode.</p></div>';
            } else {
                passagesEl.innerHTML = state.questions.map(function (q, qIdx) {
                    var bodyHtml = (q.tokens || []).map(function (t) {
                        if (t.type === 'word' && t.isBlank) {
                            blankCounter += 1;
                            var bIdx = blankCounter;
                            allWords.push(t.text);
                            if (t.clue && String(t.clue).trim()) {
                                allClues.push({ idx: bIdx, clue: String(t.clue).trim() });
                            }
                            if (sp.answerKey) {
                                return '<span class="fi-print-blank is-key">' + escapeHTML(t.text) + '</span>';
                            }
                            var charLen = Math.max(6, Math.min(18, (t.text || '').length + 2));
                            var styleClass = sp.blankStyle === 'box'
                                ? 'style-box'
                                : (sp.blankStyle === 'first-letter' ? 'style-first-letter' : 'style-line');
                            var inner = (sp.blankStyle === 'first-letter' && t.text)
                                ? escapeHTML(t.text.charAt(0))
                                : '&nbsp;';
                            return '<span class="fi-print-blank ' + styleClass + '" style="min-width:' + charLen + 'ch">' + inner + '</span>';
                        }
                        if (t.type === 'space') {
                            return /\n/.test(t.text) ? '<br>' : ' ';
                        }
                        return escapeHTML(t.text);
                    }).join('');

                    var titleHtml = (q.title && String(q.title).trim())
                        ? '<span class="fi-print-passage-title">' + escapeHTML(q.title.trim()) + '</span>'
                        : '';
                    return '<div class="fi-print-passage">' +
                        '<div class="fi-print-passage-head"><span class="fi-print-num">' + (qIdx + 1) + '</span>' + titleHtml + '</div>' +
                        '<div class="fi-print-passage-body">' + bodyHtml + '</div>' +
                    '</div>';
                }).join('');
            }
        }

        if (wbEl) {
            if (sp.showWordBank && allWords.length > 0) {
                var shuffled = allWords.slice().sort(function (a, b) {
                    return a.toLowerCase().localeCompare(b.toLowerCase());
                });
                wbEl.classList.remove('hidden');
                wbEl.innerHTML = '<div class="fi-print-wb-title">Word Bank</div>' +
                    '<div class="fi-print-wb-chips">' +
                    shuffled.map(function (w) { return '<span class="fi-print-wb-chip">' + escapeHTML(w) + '</span>'; }).join('') +
                    '</div>';
            } else {
                wbEl.classList.add('hidden');
                wbEl.innerHTML = '';
            }
        }

        if (cluesEl) {
            if (sp.showClues && allClues.length > 0) {
                cluesEl.classList.remove('hidden');
                cluesEl.innerHTML = '<div class="fi-print-clues-title">Clues</div>' +
                    '<div class="fi-print-clues-grid">' +
                    allClues.map(function (c) {
                        return '<div><strong>' + c.idx + '.</strong> ' + escapeHTML(c.clue) + '</div>';
                    }).join('') +
                    '</div>';
            } else {
                cluesEl.classList.add('hidden');
                cluesEl.innerHTML = '';
            }
        }

        scheduleFit();
    }

    function setStudioTab(tab) {
        if (tab !== 'passages' && tab !== 'options') return;
        state.studioTab = tab;
        document.querySelectorAll('[data-fi-tab]').forEach(function (btn) {
            var on = btn.getAttribute('data-fi-tab') === tab;
            btn.classList.toggle('active', on);
            btn.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        if ($('fi-panel-passages')) $('fi-panel-passages').classList.toggle('hidden', tab !== 'passages');
        if ($('fi-panel-options')) $('fi-panel-options').classList.toggle('hidden', tab !== 'options');
    }

    function syncQuickDockVisibility() {
        var consoleEl = $('game-console');
        var sidebar = $('sidebar');
        var quickPanel = $('ws-quick-panel');
        var isQuick = state.uiMode === 'quick';

        if (consoleEl) {
            consoleEl.classList.toggle('kk-qc-quick', isQuick);
            consoleEl.classList.toggle('kk-qc-custom', !isQuick);
            consoleEl.classList.toggle('kk-quick-collapsed', isQuick && state.quickCollapsed);
        }
        if ($('btn-qc-quick')) $('btn-qc-quick').classList.toggle('active', isQuick);
        if ($('btn-qc-custom')) $('btn-qc-custom').classList.toggle('active', !isQuick);

        if (quickPanel) quickPanel.classList.toggle('hidden', !isQuick || state.quickCollapsed);
        if (sidebar) sidebar.classList.toggle('hidden', isQuick);

        if ($('ws-dock-edit-quick')) $('ws-dock-edit-quick').classList.toggle('hidden', !(isQuick && state.quickCollapsed));
        if ($('toggle-sidebar-btn')) $('toggle-sidebar-btn').classList.toggle('hidden', isQuick);

        scheduleFit();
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
            if (state.editorQuestions.length > 0 &&
                JSON.stringify(state.editorQuestions) !== JSON.stringify(state.questions)) {
                state.questions = JSON.parse(JSON.stringify(state.editorQuestions));
                persistLocalQuestions();
                renderWorksheet();
            }
            syncQuickInputFromQuestions();
        }
        state.uiMode = mode;
        if (mode === 'quick') state.quickCollapsed = false;
        if (persist !== false) {
            try { localStorage.setItem(UI_MODE_KEY, mode); } catch (e) { /* ignore */ }
        }
        if (mode === 'custom') {
            state.editorQuestions = JSON.parse(JSON.stringify(state.questions));
            renderPresets();
            renderEditorList();
        }
        syncQuickDockVisibility();
        refreshIcons();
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
        if (state.uiMode === 'quick') {
            openCustomSettings();
        } else {
            toggleControlPanel();
        }
    }

    function createQuickNewSet() {
        if (setsLib && typeof setsLib.createNew === 'function') {
            setsLib.createNew();
            return;
        }
        state.sheetPrefs.title = '';
        state.sheetPrefs.subtitle = '';
        saveSheetPrefs();
        syncSheetPrefInputs();
        applyWorkspace({ questions: [] });
        markWorkspaceDirty();
        showToast('Started a new passage set', 'file-plus-2');
    }

    function openQuickSetsLibrary() {
        if (!setsLib) return;
        if (typeof setsLib.openLibrary === 'function') {
            setsLib.openLibrary();
        }
    }

    function loadQuickExample() {
        var exampleText = '## Field Trip\nYesterday we [went/walked|past tense] to the park and [saw|past of see] three ducks.\n---\n## Lunch Time\nThey [ate|past of eat] fresh apples and [drank|past of drink] cold milk.';
        var el = $('ws-quick-input');
        if (!el) return;
        var applyEx = function () {
            el.value = exampleText;
            updateQuickCount();
            buildFromQuickInput(false);
        };
        if (el.value.trim() && el.value.trim() !== exampleText.trim()) {
            openConfirmModal({
                title: 'Load Example Passages?',
                message: 'This will replace your current text in the Quick box.',
                icon: 'sparkles',
                confirmLabel: 'Load Example',
                onConfirm: applyEx
            });
        } else {
            applyEx();
        }
    }

    // --- Theme Toggle ---
    function syncThemeIcon() {
        var isDark = document.documentElement.classList.contains('dark');
        setSlotIcon('themeToggleIconSlot', isDark ? 'sun' : 'moon', 'w-5 h-5');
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

    // --- Presets, Bulk Import & Passage Editor ---
    function renderPresets() {
        var container = $('presetChips');
        if (!container) return;
        container.innerHTML = PRESETS.map(function (p) {
            return '<button type="button" class="preset-chip-btn" onclick="App.loadPreset(\'' + escapeHTML(p.id) + '\')">' +
                escapeHTML(p.label) +
            '</button>';
        }).join('');
    }

    function loadPreset(presetId) {
        var preset = PRESETS.find(function (p) { return p.id === presetId; });
        if (!preset) return;
        state.editorQuestions = preset.build();
        state.questions = JSON.parse(JSON.stringify(state.editorQuestions));
        persistLocalQuestions();
        markWorkspaceDirty();
        syncToCloud();
        renderEditorList();
        syncQuickInputFromQuestions();
        renderWorksheet();
        showToast('Loaded "' + preset.label + '"!', 'sparkles');
    }

    function parseBulkClozeText(rawText) {
        var splitBlocks = (window.KlassKitBulkImport && typeof window.KlassKitBulkImport.splitImportBlocks === 'function')
            ? window.KlassKitBulkImport.splitImportBlocks
            : function (txt) {
                return String(txt || '').split(/\n-{3,}\n/).map(function (chunk) {
                    var lines = chunk.trim().split('\n');
                    var title = '';
                    if (lines[0] && lines[0].indexOf('## ') === 0) {
                        title = lines.shift().slice(3).trim();
                    }
                    return { title: title, hasExplicitTitle: Boolean(title), lines: lines };
                });
            };

        var rawBlocks = splitBlocks(rawText);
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

        expanded.forEach(function (entry, idx) {
            var q = makePassageFromBracketText(entry.text, entry.title);
            var blanks = q.tokens.filter(function (t) { return t.type === 'word' && t.isBlank; }).length;
            if (blanks === 0) {
                warnings.push('Passage #' + (idx + 1) + ' has no [bracketed] blanks (skipped).');
            } else {
                items.push(q);
            }
        });

        var badges = [];
        if (items.length > 0) {
            var totalBlanks = items.reduce(function (acc, q) {
                return acc + q.tokens.filter(function (t) { return t.type === 'word' && t.isBlank; }).length;
            }, 0);
            badges.push({ label: items.length + (items.length === 1 ? ' Passage' : ' Passages'), tone: 'blue' });
            badges.push({ label: totalBlanks + (totalBlanks === 1 ? ' Blank' : ' Blanks'), tone: 'green' });
        }

        return { items: items, warnings: warnings, badges: badges };
    }

    function initBulkImport() {
        if (!window.KlassKitBulkImport || typeof window.KlassKitBulkImport.create !== 'function') return;
        bulkImportModal = window.KlassKitBulkImport.create({
            id: 'fill-it-bulk-import',
            title: 'Paste Cloze Passages',
            subtitle: 'Use [answer] or [ans1/ans2|clue] brackets. Separate passages with --- or blank lines.',
            accentColor: 'blue',
            unitLabel: 'passage',
            unitLabelPlural: 'passages',
            guideItems: [
                { label: 'Simple Blank', syntax: 'The cat [slept] on the sofa.', color: 'blue', desc: 'Turns "slept" into a blank.' },
                { label: 'With Clue', syntax: 'She [went|past of go] home.', color: 'orange', desc: 'Shows clue in the worksheet clues box.' },
                { label: 'Multiple Answers', syntax: 'They [went/walked|moved] fast.', color: 'green', desc: 'Shares accepted answers with Fill It game.' },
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
                    state.sheetPrefs.title = '';
                    state.sheetPrefs.subtitle = '';
                    saveSheetPrefs();
                    syncSheetPrefInputs();
                } else {
                    state.editorQuestions = state.editorQuestions.concat(imported);
                }
                state.questions = JSON.parse(JSON.stringify(state.editorQuestions));
                persistLocalQuestions();
                markWorkspaceDirty();
                syncToCloud();
                renderEditorList();
                syncQuickInputFromQuestions();
                renderWorksheet();
                showToast('Imported ' + imported.length + ' passage' + (imported.length === 1 ? '' : 's') + '!', 'circle-check');
                return true;
            }
        });
    }

    function openBulkImport() {
        if (!bulkImportModal) initBulkImport();
        if (bulkImportModal) bulkImportModal.open();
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
            listContainer.innerHTML = '<div class="rounded-2xl border-2 border-dashed border-line-muted p-6 text-center font-bold text-ink-muted text-sm">No passages yet. Click Add Passage, pick a Quick Pack, or use Paste List!</div>';
            return;
        }

        state.editorQuestions.forEach(function (q, qIndex) {
            var blankCount = q.tokens.filter(function (t) { return t.type === 'word' && t.isBlank; }).length;
            var card = document.createElement('div');
            card.className = 'rounded-2xl border-2 border-line bg-card p-3 shadow-hard-sm space-y-2';
            card.innerHTML =
                '<div class="flex flex-wrap items-center justify-between gap-2">' +
                    '<div class="flex items-center gap-2 flex-wrap flex-1 min-w-0">' +
                        '<span class="sticker bg-blue text-on-blue px-2 py-0.5 rounded-lg text-[10px] uppercase">#' + (qIndex + 1) + '</span>' +
                        '<input type="text" class="min-w-[100px] flex-1 px-2 py-1 text-xs font-bold bg-surface-muted border-2 border-line-muted rounded-lg text-ink focus:border-blue outline-none" placeholder="Optional title" value="' + escapeHTML(q.title || '') + '" oninput="App.updateRowTitle(' + qIndex + ', this.value)" />' +
                        '<span id="rowBlankCount-' + qIndex + '" class="text-[10px] font-extrabold uppercase tracking-wider text-ink-muted">' + blankCount + ' Blanks</span>' +
                    '</div>' +
                    '<div class="flex items-center gap-1">' +
                        '<button type="button" onclick="App.saveAllQuestions(); App.setStageView(\'editor\');" title="Click blanks in Interactive Editor" class="btn-chunky bg-blue text-on-blue rounded-lg px-2 py-1 text-[10px] flex items-center gap-1">' +
                            '<i data-lucide="mouse-pointer-click" class="w-3 h-3"></i><span>Blanks</span>' +
                        '</button>' +
                        '<button type="button" onclick="App.deleteRow(' + qIndex + ')" aria-label="Delete passage" class="btn-chunky bg-pink text-on-pink rounded-lg px-2 py-1 text-xs flex items-center">' +
                            '<i data-lucide="trash-2" class="w-3.5 h-3.5"></i>' +
                        '</button>' +
                    '</div>' +
                '</div>' +
                '<textarea rows="3" class="w-full p-2.5 text-xs font-bold bg-surface-muted border-2 border-line-muted rounded-xl text-ink focus:border-blue focus:outline-none" oninput="App.updateRowText(' + qIndex + ', this.value)" placeholder="Paste or type passage text...">' + escapeHTML(q.rawText) + '</textarea>';
            listContainer.appendChild(card);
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
        if (tokenBox) tokenBox.innerHTML = buildRowTokensHTML(q, qIndex);
        else renderEditorList();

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
        if (tokenBox) tokenBox.innerHTML = buildRowTokensHTML(q, qIndex);
        else renderEditorList();

        var countEl = $('rowBlankCount-' + qIndex);
        if (countEl) {
            var count = q.tokens.filter(function (t) { return t.type === 'word' && t.isBlank; }).length;
            countEl.textContent = count + ' Blanks';
        }
    }

    function updateTokenClue(qIndex, tIndex, clueText) {
        if (state.editorQuestions[qIndex] && state.editorQuestions[qIndex].tokens[tIndex]) {
            state.editorQuestions[qIndex].tokens[tIndex].clue = clueText;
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
        state.editorQuestions.push({ rawText: sample, tokens: tokenizeText(sample) });
        renderEditorList();
        markWorkspaceDirty();
    }

    function deleteRow(index) {
        state.editorQuestions.splice(index, 1);
        renderEditorList();
        markWorkspaceDirty();
    }

    function saveAllQuestions() {
        var emptyIndex = state.editorQuestions.findIndex(function (q) {
            return !q.rawText || q.rawText.trim() === '';
        });

        if (emptyIndex !== -1) {
            showToast('Passage #' + (emptyIndex + 1) + ' needs some text', 'triangle-alert');
            return;
        }

        state.questions = JSON.parse(JSON.stringify(state.editorQuestions));
        persistLocalQuestions();
        markWorkspaceDirty();
        syncToCloud();
        syncQuickInputFromQuestions();
        renderInteractiveEditor();
        renderWorksheet();

        var totalBlanks = state.questions.reduce(function (acc, q) {
            return acc + (q.tokens || []).filter(function (t) { return t.type === 'word' && t.isBlank; }).length;
        }, 0);
        if (totalBlanks === 0) {
            setStageView('editor');
            showToast('Click any words to make them blanks!', 'mouse-pointer-click');
        } else {
            showToast('Worksheet updated!', 'circle-check');
        }
    }

    function promptResetData() {
        openConfirmModal({
            title: 'Reset to Defaults?',
            message: 'Restore default passages? Current unsaved edits will be replaced.',
            icon: 'rotate-ccw',
            confirmLabel: 'Reset Data',
            onConfirm: function () {
                try { localStorage.removeItem(QUESTIONS_KEY); } catch (e) { /* ignore */ }
                state.questions = buildDefaultQuestions();
                state.editorQuestions = JSON.parse(JSON.stringify(state.questions));
                state.sheetPrefs.title = '';
                state.sheetPrefs.subtitle = '';
                saveSheetPrefs();
                syncSheetPrefInputs();
                persistLocalQuestions();
                renderEditorList();
                syncQuickInputFromQuestions();
                renderWorksheet();
                markWorkspaceDirty();
                syncToCloud();
                showToast('Default passages restored', 'rotate-ccw');
            }
        });
    }

    // --- Export / Import JSON ---
    function exportJSON() {
        var payload = {
            version: 1,
            exportedAt: new Date().toISOString(),
            questions: state.questions
        };
        var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var link = document.createElement('a');
        link.href = url;
        link.download = 'fillit-passages-' + new Date().toISOString().slice(0, 10) + '.json';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        showToast('Exported passage set', 'download');
    }

    function importJSON(event) {
        var file = event && event.target && event.target.files ? event.target.files[0] : null;
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function (ev) {
            try {
                var parsed = JSON.parse(String(ev.target.result || ''));
                var rawList = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.questions) ? parsed.questions : null);
                if (!rawList) throw new Error('Invalid format');
                var cleaned = rawList.map(migrateOldQuestion).filter(Boolean);
                if (cleaned.length === 0) throw new Error('No valid passages');
                state.questions = cleaned;
                state.editorQuestions = JSON.parse(JSON.stringify(cleaned));
                persistLocalQuestions();
                markWorkspaceDirty();
                syncToCloud();
                renderEditorList();
                syncQuickInputFromQuestions();
                renderWorksheet();
                showToast('Imported ' + cleaned.length + ' passages', 'upload');
            } catch (err) {
                showToast('Could not import JSON file', 'triangle-alert');
            } finally {
                if (event.target) event.target.value = '';
            }
        };
        reader.readAsText(file);
    }

    // --- Confirmation Modal ---
    function openConfirmModal(opts) {
        var modal = $('confirmModal');
        if (!modal) return;
        $('confirmTitle').textContent = opts.title || 'Confirm';
        $('confirmMessage').textContent = opts.message || 'Are you sure?';
        $('confirmActionBtn').textContent = opts.confirmLabel || 'Confirm';
        var wrap = $('confirmIconWrap');
        if (wrap) {
            wrap.innerHTML = '<i data-lucide="' + escapeHTML(safeIcon(opts.icon || 'triangle-alert')) + '" class="w-7 h-7"></i>';
        }
        state.pendingConfirmFn = typeof opts.onConfirm === 'function' ? opts.onConfirm : null;
        modal.classList.add('open');
        refreshIcons();
    }

    function cancelConfirm() {
        var modal = $('confirmModal');
        if (modal) modal.classList.remove('open');
        state.pendingConfirmFn = null;
    }

    function executeConfirm() {
        var fn = state.pendingConfirmFn;
        cancelConfirm();
        if (fn) fn();
    }

    function bindGlobalEvents() {
        window.addEventListener('klasskit:theme-change', syncThemeIcon);

        var quickInput = $('ws-quick-input');
        if (quickInput) {
            quickInput.addEventListener('input', updateQuickCount);
            quickInput.addEventListener('keydown', function (e) {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                    e.preventDefault();
                    buildFromQuickInput(false);
                }
            });
        }
        var quickBuildBtn = $('ws-quick-build-btn');
        if (quickBuildBtn) {
            quickBuildBtn.addEventListener('click', function () {
                buildFromQuickInput(false);
            });
        }
        var quickCollapseBtn = $('ws-quick-collapse-btn');
        if (quickCollapseBtn) {
            quickCollapseBtn.addEventListener('click', function () {
                state.quickCollapsed = true;
                syncQuickDockVisibility();
                refreshIcons();
            });
        }

        // Direct Interactive Editor: click or click-and-drag across words to toggle blanks
        var ieArea = $('interactive-area');
        if (ieArea) {
            var dragTargetState = null;
            var dragChanged = false;

            var applyPaintOnEl = function (btn) {
                var qIdx = parseInt(btn.getAttribute('data-q'), 10);
                var tIdx = parseInt(btn.getAttribute('data-t'), 10);
                if (isNaN(qIdx) || isNaN(tIdx)) return;
                if (setLiveTokenBlank(qIdx, tIdx, dragTargetState)) {
                    btn.classList.toggle('is-blank', dragTargetState);
                    dragChanged = true;
                }
            };

            ieArea.addEventListener('pointerdown', function (e) {
                var btn = e.target && e.target.closest ? e.target.closest('.fi-ie-word') : null;
                if (!btn) return;
                e.preventDefault();
                var qIdx = parseInt(btn.getAttribute('data-q'), 10);
                var tIdx = parseInt(btn.getAttribute('data-t'), 10);
                var tok = state.questions[qIdx] && state.questions[qIdx].tokens[tIdx];
                if (!tok) return;
                dragTargetState = !tok.isBlank;
                dragChanged = false;
                ieArea.classList.add('painting');
                applyPaintOnEl(btn);
            });

            ieArea.addEventListener('pointerover', function (e) {
                if (dragTargetState === null) return;
                var btn = e.target && e.target.closest ? e.target.closest('.fi-ie-word') : null;
                if (btn) applyPaintOnEl(btn);
            });

            var finishPaint = function () {
                if (dragTargetState === null) return;
                dragTargetState = null;
                ieArea.classList.remove('painting');
                if (dragChanged) {
                    dragChanged = false;
                    commitStageBlankEdits();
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
        syncSheetPrefInputs();
        renderPresets();
        bindGlobalEvents();
        initWorksheetScaler();

        var savedUiMode = 'quick';
        try {
            var storedUiMode = localStorage.getItem(UI_MODE_KEY);
            if (storedUiMode === 'custom' || storedUiMode === 'quick') savedUiMode = storedUiMode;
        } catch (e) { /* ignore */ }
        setUiMode(savedUiMode, false);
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
        }

        state.editorQuestions = JSON.parse(JSON.stringify(state.questions));
        renderEditorList();
        syncQuickInputFromQuestions();
        renderInteractiveEditor();
        renderWorksheet();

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
        cancelConfirm: cancelConfirm,
        executeConfirm: executeConfirm,
        setUiMode: setUiMode,
        setStageView: setStageView,
        autoPickBlanks: autoPickBlanks,
        clearAllBlanks: clearAllBlanks,
        updateLiveTokenClue: updateLiveTokenClue,
        updateLiveTokenAlts: updateLiveTokenAlts,
        toggleControlPanel: toggleControlPanel,
        openQuickEditor: openQuickEditor,
        openCustomSettings: openCustomSettings,
        toggleDockQuickCustom: toggleDockQuickCustom,
        openQuickSetsLibrary: openQuickSetsLibrary,
        createQuickNewSet: createQuickNewSet,
        loadQuickExample: loadQuickExample,
        setStudioTab: setStudioTab,
        updateSheetPref: updateSheetPref,
        setOrientation: setOrientation,
        setSheetClueMode: setSheetClueMode,
        toggleSheetWordBank: toggleSheetWordBank,
        toggleSheetClues: toggleSheetClues,
        toggleWorksheetAnswerKey: toggleWorksheetAnswerKey,
        _getState: function () { return state; }
    };

    document.addEventListener('DOMContentLoaded', function () {
        init();
    });
})();
