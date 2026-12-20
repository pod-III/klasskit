/* ============================================================================
   GRAMMAR DIVER — SCRIPT.JS
   Lean Orchestrator: State, Backward-Compatible Persistence, Sidebar Accordion,
   Tense Explorer, Sentence Lab, Compare Modal, Shortcuts & Shared Integrations
   ============================================================================ */
(function () {
    'use strict';

    const STORAGE_KEY = 'kk_tenses_state_v2';
    const THEME_KEY = 'theme_tenses-101';

    const ACCENT_MAP = {
        green: {
            bg: 'bg-green',
            on: 'text-on-green',
            bgSoft: 'bg-green/15',
            text: 'text-green-ink',
            border: 'border-green',
            borderSoft: 'border-green/40'
        },
        pink: {
            bg: 'bg-pink',
            on: 'text-on-pink',
            bgSoft: 'bg-pink/15',
            text: 'text-pink-ink',
            border: 'border-pink',
            borderSoft: 'border-pink/40'
        },
        blue: {
            bg: 'bg-blue',
            on: 'text-on-blue',
            bgSoft: 'bg-blue/15',
            text: 'text-blue-ink',
            border: 'border-blue',
            borderSoft: 'border-blue/40'
        },
        orange: {
            bg: 'bg-orange',
            on: 'text-on-orange',
            bgSoft: 'bg-orange/15',
            text: 'text-orange-ink',
            border: 'border-orange',
            borderSoft: 'border-orange/40'
        }
    };

    function getAccent(key) {
        return ACCENT_MAP[key] || ACCENT_MAP.blue;
    }

    function getTenseData() {
        return window.TenseDiverData || {
            TENSE_GROUPS: [],
            TENSE_ORDER: [],
            TENSES: {},
            SUBJECTS: [],
            VERBS: [],
            LAB_DEFAULT_VERB_IDS: [],
            COMPARE_PAIRS: [],
            getAllVerbs: (custom) => (Array.isArray(custom) ? custom : []),
            getVerbById: () => null,
            invalidateVerbCache: () => {},
            thirdPersonSingular: (b) => b,
            presentParticiple: (b) => b,
            isRegularVerb: () => false,
            isStativeVerb: () => false,
            conjugateTense: () => ({ full: '', segments: [] })
        };
    }

    function getIndex() {
        return window.GrammarIndex.get();
    }

    function escapeHtml(str) {
        return window.GrammarIndex
            ? window.GrammarIndex.escapeHtml(str)
            : String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    const App = {
        state: {
            currentEntryId: 'presentSimple',
            currentTenseKey: 'presentSimple',
            viewMode: 'entry', // 'entry' | 'overview'
            sentenceForm: 'pos', // 'pos' | 'neg' | 'q'
            stageMode: 'explore', // 'explore' | 'builder'
            stepRevealCount: null,
            labSubject: 'I',
            labVerb: 'play',
            activeLabTab: 'lab', // 'lab' | 'quiz'
            isBoardMode: false,

            masteredTenses: [],
            masteredTopics: [],
            quizPassedTenses: [],
            quizPassedTopics: [],
            customExamples: {},
            builderDrafts: {},

            cefrFilter: 'all',
            collapsedGroups: {},
            compareLeft: 'pastSimple',
            compareRight: 'presentPerfect',
            workspaceMode: 'explorer', // 'explorer' | 'library' | 'bank'
            customVerbs: [],
            libraryQuery: '',
            libraryTypeFilter: 'all',
            wordBankQuery: '',
            librarySortColumn: 'base',
            librarySortDirection: 'asc',
            visibleLibraryVerbs: [],
            editingVerbId: null
        },

        quizAnswers: {}, // { tenseKey: { [qIdx]: optIdx } }
        searchQuery: '',
        $: {},
        _initialized: false,
        _listenersBound: false,
        _quotaWarned: false,
        _persistTimer: null,
        _sidebarSearchTimer: null,
        _compareLastFocus: null,
        _navButtonsById: new Map(),

        timeline: null,
        grammarView: null,
        libraryBank: null,
        searchPalette: null,

        /* ====================================================================
           BOOT & CONTROLLER WIRING
           ==================================================================== */
        async init() {
            if (this._initialized) return;
            this._initialized = true;

            if (typeof requireAuth === 'function') {
                await requireAuth();
            }
            document.body.classList.remove('opacity-0');

            this.cacheElements();
            this.initControllers();
            this.loadPersistedState();
            this.syncThemeUI();
            this.bindListeners();
            this.renderCefrFilters();
            this.renderCompareSelectors();
            this.renderLabPills();
            this.renderWorkspace();
            this.libraryBank.renderLibrary();
            this.libraryBank.renderWordBank();
            this.renderSidebar();
            this.openEntry(this.state.currentEntryId, { skipDraftSave: true, skipScroll: true });
            this.safeCreateIcons(document);
        },

        cacheElements() {
            const ids = [
                'topBar', 'sidebar', 'sidebarBackdrop', 'sidebarToggleBtn', 'sidebarContent',
                'tenseSearchInput', 'tenseSearchClearBtn', 'cefrFilterBar',
                'headerTenseMeta', 'prevTenseBtn', 'nextTenseBtn', 'boardModeBtn',
                'masteryHeaderText', 'masteryProgressText', 'masteryProgressFill', 'masteredHeroBadge',
                'themeIconSun', 'themeIconMoon',
                'mainStage', 'tenseStage', 'grammarStage', 'overviewStage',
                'libraryPanel', 'wordBankPanel',
                'modeExploreWorkspaceBtn', 'modeLibraryBtn', 'modeWordBankBtn',
                'tenseCategory', 'tenseCefrBadge', 'tenseIndexBadge', 'tenseTitle', 'tenseDesc',
                'signalWordsList', 'tenseRelatedWrap', 'tenseRelatedList',
                'tenseFormula', 'heroExampleText',
                'formBtnPos', 'formBtnNeg', 'formBtnQ',
                'modeExploreBtn', 'modeBuilderBtn', 'exploreControls', 'builderControls',
                'builderDock', 'builderBadge', 'stepStatusBadge', 'timelineContainer',
                'timelineLayer', 'solutionLayer', 'builderInspector', 'builderInspectorLabel',
                'builderWidthControls', 'builderFeedback',
                'usageList', 'mistakeWrong', 'mistakeRight', 'mistakeTip',
                'customExampleInput', 'customExampleStatus',
                'tabLabBtn', 'tabQuizBtn', 'labPanel', 'quizPanel',
                'labSubjects', 'labVerbs', 'labSentenceOutput', 'labVerbNote',
                'quizBadge', 'quizScoreLabel', 'quizContainer',
                'librarySearchInput', 'libraryTypeFilters', 'libraryVerbCount', 'libraryVerbList',
                'wordBankSearchInput', 'wordBankFileInput', 'wordBankList', 'wordBankCount',
                'wordBankForm', 'wordBankId', 'wordBase', 'wordV2', 'wordV3', 'bulkVerbInput',
                'searchPaletteModal', 'searchPaletteInput', 'searchPaletteScopes', 'searchPaletteCefr',
                'searchPaletteResults', 'searchPaletteCount',
                'compareModal', 'compareSelectLeft', 'compareSelectRight', 'compareQuickPairs',
                'compareLeftPanel', 'compareRightPanel', 'compareTakeaway'
            ];
            ids.forEach((id) => {
                this.$[id] = document.getElementById(id);
            });
        },

        el(id) {
            if (!this.$[id]) this.$[id] = document.getElementById(id);
            return this.$[id];
        },

        initControllers() {
            const sharedCtx = {
                getState: () => this.state,
                getTenseData,
                getIndex,
                getAccent,
                escapeHtml,
                el: (id) => this.el(id),
                refreshIcons: (root) => this.safeCreateIcons(root),
                showToast: (msg, type) => this.showToast(msg, type),
                showConfirmModal: (title, desc, label) => this.showConfirmModal(title, desc, label),
                schedulePersist: () => this.schedulePersist(),
                speakText: (text) => this.speakText(text),
                copyText: (text, msg) => this.copyText(text, msg),
                openEntry: (id) => this.openEntry(id),
                openGroupFirstEntry: (gid) => this.openGroupFirstEntry(gid),
                openVerbInLibrary: (query) => this.openVerbInLibrary(query),
                toggleTopicMastery: (id) => this.toggleTopicMastery(id),
                saveCustomExample: (key, val, statusId) => this.saveCustomExample(key, val, statusId),
                onMasteryChange: (id, rebuildIcons) => this.onMasteryChange(id, rebuildIcons),
                onVerbsChanged: () => {
                    this.renderLabPills();
                    this.renderSentenceLab();
                }
            };

            this.timeline = window.TimelineEngine.create(sharedCtx);
            this.grammarView = window.GrammarView.create(sharedCtx);
            this.libraryBank = window.LibraryBank.create(sharedCtx);
            this.searchPalette = window.SearchPalette.create(sharedCtx);
        },

        /* ====================================================================
           PERSISTENCE (Backward-compatible with kk_tenses_state_v2)
           ==================================================================== */
        safeLocalSet(key, val) {
            try {
                localStorage.setItem(key, val);
                return true;
            } catch (e) {
                if (!this._quotaWarned) {
                    this._quotaWarned = true;
                    this.showToast('Device storage is full — changes stay until you refresh', 'warning');
                }
                return false;
            }
        },

        initDefaultCollapsedGroups(gi) {
            const defaults = {};
            gi.GROUPS.forEach((g) => {
                if (g.id !== 'tenses') defaults[g.id] = true;
            });
            return defaults;
        },

        loadPersistedState() {
            const td = getTenseData();
            const gi = getIndex();
            this.state.collapsedGroups = this.initDefaultCollapsedGroups(gi);

            try {
                const raw = localStorage.getItem(STORAGE_KEY);
                if (!raw) return;
                const parsed = JSON.parse(raw);
                if (!parsed || typeof parsed !== 'object') return;

                if (parsed.currentTenseKey && td.TENSES[parsed.currentTenseKey]) {
                    this.state.currentTenseKey = parsed.currentTenseKey;
                }
                if (parsed.currentEntryId && gi.getEntry(parsed.currentEntryId)) {
                    this.state.currentEntryId = parsed.currentEntryId;
                } else {
                    this.state.currentEntryId = this.state.currentTenseKey;
                }

                if (['pos', 'neg', 'q'].includes(parsed.sentenceForm)) this.state.sentenceForm = parsed.sentenceForm;
                if (parsed.labSubject && td.SUBJECTS.some((s) => s.id === parsed.labSubject)) this.state.labSubject = parsed.labSubject;
                if (['lab', 'quiz'].includes(parsed.activeLabTab)) this.state.activeLabTab = parsed.activeLabTab;

                if (Array.isArray(parsed.masteredTenses)) {
                    this.state.masteredTenses = parsed.masteredTenses.filter((k) => Boolean(td.TENSES[k]));
                }
                if (Array.isArray(parsed.masteredTopics)) {
                    this.state.masteredTopics = parsed.masteredTopics.filter((k) => gi.getEntry(k)?.kind === 'grammar');
                }
                if (Array.isArray(parsed.quizPassedTenses)) {
                    this.state.quizPassedTenses = parsed.quizPassedTenses.filter((k) => Boolean(td.TENSES[k]));
                }
                if (Array.isArray(parsed.quizPassedTopics)) {
                    this.state.quizPassedTopics = parsed.quizPassedTopics.filter((k) => gi.getEntry(k)?.kind === 'grammar');
                }

                if (parsed.customExamples && typeof parsed.customExamples === 'object') {
                    this.state.customExamples = parsed.customExamples;
                }
                if (parsed.builderDrafts && typeof parsed.builderDrafts === 'object') {
                    this.state.builderDrafts = parsed.builderDrafts;
                }
                if (parsed.compareLeft && td.TENSES[parsed.compareLeft]) this.state.compareLeft = parsed.compareLeft;
                if (parsed.compareRight && td.TENSES[parsed.compareRight]) this.state.compareRight = parsed.compareRight;
                if (['explorer', 'library', 'bank'].includes(parsed.workspaceMode)) this.state.workspaceMode = parsed.workspaceMode;
                if (['all', ...gi.CEFR_ORDER].includes(parsed.cefrFilter)) this.state.cefrFilter = parsed.cefrFilter;
                if (['all', 'irregular', 'regular', 'stative'].includes(parsed.libraryTypeFilter)) this.state.libraryTypeFilter = parsed.libraryTypeFilter;
                if (parsed.collapsedGroups && typeof parsed.collapsedGroups === 'object') {
                    this.state.collapsedGroups = { ...this.state.collapsedGroups, ...parsed.collapsedGroups };
                }

                if (Array.isArray(parsed.customVerbs) && window.LibraryBank?.normalizeVerbEntry) {
                    this.state.customVerbs = parsed.customVerbs
                        .map((v) => window.LibraryBank.normalizeVerbEntry(v, td))
                        .filter(Boolean);
                    td.invalidateVerbCache?.();
                    gi.invalidateVerbs();
                }

                if (parsed.labVerb && (
                    td.VERBS.some((v) => v.id === parsed.labVerb) ||
                    this.state.customVerbs.some((v) => v.id === parsed.labVerb)
                )) {
                    this.state.labVerb = parsed.labVerb;
                }
                if (['base', 'v2', 'v3'].includes(parsed.librarySortColumn)) this.state.librarySortColumn = parsed.librarySortColumn;
                if (['asc', 'desc'].includes(parsed.librarySortDirection)) this.state.librarySortDirection = parsed.librarySortDirection;
            } catch (e) {
                console.warn('Could not restore saved state:', e);
            }
        },

        schedulePersist() {
            clearTimeout(this._persistTimer);
            this._persistTimer = setTimeout(() => this.persistState(), 280);
        },

        flushPersist() {
            if (this._persistTimer) {
                clearTimeout(this._persistTimer);
                this._persistTimer = null;
                this.persistState();
            }
        },

        persistState() {
            const payload = {
                currentEntryId: this.state.currentEntryId,
                currentTenseKey: this.state.currentTenseKey,
                sentenceForm: this.state.sentenceForm,
                labSubject: this.state.labSubject,
                labVerb: this.state.labVerb,
                activeLabTab: this.state.activeLabTab,
                masteredTenses: this.state.masteredTenses,
                masteredTopics: this.state.masteredTopics,
                quizPassedTenses: this.state.quizPassedTenses,
                quizPassedTopics: this.state.quizPassedTopics,
                customExamples: this.state.customExamples,
                builderDrafts: this.state.builderDrafts,
                cefrFilter: this.state.cefrFilter,
                collapsedGroups: this.state.collapsedGroups,
                compareLeft: this.state.compareLeft,
                compareRight: this.state.compareRight,
                workspaceMode: this.state.workspaceMode,
                customVerbs: this.state.customVerbs,
                libraryTypeFilter: this.state.libraryTypeFilter,
                librarySortColumn: this.state.librarySortColumn,
                librarySortDirection: this.state.librarySortDirection
            };
            this.safeLocalSet(STORAGE_KEY, JSON.stringify(payload));
        },

        /* ====================================================================
           EVENT LISTENERS & KEYBOARD SHORTCUTS
           ==================================================================== */
        bindListeners() {
            if (this._listenersBound) return;
            this._listenersBound = true;

            const searchEl = this.el('tenseSearchInput');
            if (searchEl) {
                searchEl.addEventListener('input', () => {
                    clearTimeout(this._sidebarSearchTimer);
                    const val = searchEl.value || '';
                    this.el('tenseSearchClearBtn')?.classList.toggle('is-hidden', !val.trim());
                    this._sidebarSearchTimer = setTimeout(() => {
                        this.searchQuery = val;
                        this.renderSidebar();
                    }, 90);
                });
            }

            this.el('cefrFilterBar')?.addEventListener('click', (e) => {
                const btn = e.target.closest('button[data-cefr]');
                if (!btn) return;
                this.state.cefrFilter = btn.dataset.cefr || 'all';
                this.schedulePersist();
                this.renderCefrFilters();
                this.renderSidebar();
            });

            this.el('sidebarContent')?.addEventListener('click', (e) => {
                const groupBtn = e.target.closest('button[data-group-toggle]');
                if (groupBtn && groupBtn.dataset.groupToggle) {
                    this.toggleGroup(groupBtn.dataset.groupToggle);
                    return;
                }
                const entryBtn = e.target.closest('button[data-entry-id]');
                if (entryBtn && entryBtn.dataset.entryId) {
                    this.openEntry(entryBtn.dataset.entryId);
                }
            });

            this.el('tenseRelatedList')?.addEventListener('click', (e) => {
                const btn = e.target.closest('button[data-open-entry]');
                if (btn && btn.dataset.openEntry) this.openEntry(btn.dataset.openEntry);
            });

            this.el('labSubjects')?.addEventListener('click', (e) => {
                const btn = e.target.closest('button[data-subj]');
                if (btn && btn.dataset.subj) this.selectLabSubject(btn.dataset.subj);
            });

            this.el('labVerbs')?.addEventListener('click', (e) => {
                const btn = e.target.closest('button[data-verb]');
                if (btn && btn.dataset.verb) this.selectLabVerb(btn.dataset.verb);
            });

            this.el('compareQuickPairs')?.addEventListener('click', (e) => {
                const btn = e.target.closest('button[data-pair-id]');
                if (btn && btn.dataset.pairId) this.applyComparePair(btn.dataset.pairId);
            });

            this.el('customExampleInput')?.addEventListener('input', (e) => {
                this.saveCustomExample(this.state.currentTenseKey, e.target.value, 'customExampleStatus');
            });

            document.addEventListener('keydown', (e) => this.handleGlobalKeydown(e));
            window.addEventListener('beforeunload', () => {
                this.flushPersist();
                this.stopSpeech();
            });
            document.addEventListener('visibilitychange', () => {
                if (document.hidden) {
                    this.flushPersist();
                    this.stopSpeech();
                }
            });

            window.addEventListener('storage', (e) => {
                if (e && (e.key === 'theme_hub' || e.key === THEME_KEY || e.key === 'theme' || e.key === 'klasskit-theme')) {
                    setTimeout(() => this.syncThemeUI(), 0);
                }
            });
            window.addEventListener('message', (e) => {
                if (e.origin === window.location.origin && e.data && e.data.type === 'klasskit:theme-sync') {
                    setTimeout(() => this.syncThemeUI(), 0);
                }
            });
        },

        handleGlobalKeydown(e) {
            if (document.getElementById('kk-confirm-modal')?.classList.contains('open')) {
                return;
            }
            // Ctrl+K / Cmd+K opens global instant search everywhere
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                if (this.searchPalette?.isOpen()) this.searchPalette.close();
                else this.openSearchPalette();
                return;
            }

            if (e.key === 'Escape') {
                if (this.searchPalette?.isOpen()) {
                    this.searchPalette.close();
                    return;
                }
                if (this.el('compareModal')?.classList.contains('open')) {
                    this.closeCompareModal();
                    return;
                }
                if (this.el('sidebar')?.classList.contains('is-mobile-open')) {
                    this.toggleSidebar(false);
                }
                return;
            }

            if (this.searchPalette?.isOpen() || this.el('compareModal')?.classList.contains('open')) {
                return;
            }

            const activeEl = document.activeElement;
            const isTyping = activeEl && (
                activeEl.tagName === 'INPUT' ||
                activeEl.tagName === 'TEXTAREA' ||
                activeEl.tagName === 'SELECT' ||
                activeEl.isContentEditable
            );
            if (isTyping) return;

            if (e.key === '/') {
                e.preventDefault();
                this.openSearchPalette('');
                return;
            }

            if (this.state.workspaceMode !== 'explorer') return;

            if (e.key === 'ArrowLeft') {
                e.preventDefault();
                this.prevTense();
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                this.nextTense();
            } else if (this.state.viewMode === 'entry' && getIndex().getEntry(this.state.currentEntryId)?.kind === 'tense') {
                if (e.key === '1') this.setSentenceForm('pos');
                else if (e.key === '2') this.setSentenceForm('neg');
                else if (e.key === '3') this.setSentenceForm('q');
            }
        },

        saveCustomExample(entryId, rawValue, statusElId) {
            if (!entryId) return;
            const cleaned = String(rawValue || '').slice(0, 160);
            if (cleaned.trim()) this.state.customExamples[entryId] = cleaned;
            else delete this.state.customExamples[entryId];
            this.schedulePersist();
            const statusEl = this.el(statusElId);
            if (statusEl) statusEl.textContent = cleaned.trim() ? 'Saved in browser' : 'Auto-saves';
        },

        /* ====================================================================
           THEME, SIDEBAR & BOARD MODE
           ==================================================================== */
        syncThemeUI() {
            const isDark = document.documentElement.classList.contains('dark');
            this.el('themeIconSun')?.classList.toggle('is-hidden', !isDark);
            this.el('themeIconMoon')?.classList.toggle('is-hidden', isDark);
        },

        toggleTheme() {
            const isDark = document.documentElement.classList.toggle('dark');
            this.safeLocalSet(THEME_KEY, isDark ? 'dark' : 'light');
            this.syncThemeUI();
        },

        toggleSidebar(force) {
            const sidebar = this.el('sidebar');
            const backdrop = this.el('sidebarBackdrop');
            if (!sidebar) return;
            const open = typeof force === 'boolean' ? force : !sidebar.classList.contains('is-mobile-open');
            sidebar.classList.toggle('is-mobile-open', open);
            backdrop?.classList.toggle('open', open);
        },

        toggleBoardMode() {
            this.state.isBoardMode = !this.state.isBoardMode;
            document.body.classList.toggle('is-board-mode', this.state.isBoardMode);
            const btn = this.el('boardModeBtn');
            if (btn) {
                const oldIcon = btn.querySelector('svg, [data-lucide]');
                if (oldIcon) {
                    const icon = document.createElement('i');
                    icon.id = 'boardModeIcon';
                    icon.setAttribute('data-lucide', this.state.isBoardMode ? 'minimize-2' : 'maximize-2');
                    icon.className = 'w-4 h-4 text-blue-ink';
                    oldIcon.parentNode.replaceChild(icon, oldIcon);
                    this.safeCreateIcons(btn);
                }
            }
            this.showToast(this.state.isBoardMode ? 'Projector Board Mode ON' : 'Standard view restored', 'info');
        },

        clearSearch() {
            this.searchQuery = '';
            const el = this.el('tenseSearchInput');
            if (el) el.value = '';
            this.el('tenseSearchClearBtn')?.classList.add('is-hidden');
            this.renderSidebar();
        },

        openSearchPalette(initialQuery) {
            this.searchPalette?.open(initialQuery);
        },

        closeSearchPalette() {
            this.searchPalette?.close();
        },

        /* ====================================================================
           SIDEBAR ACCORDION, CEFR FILTERS & MASTERY
           ==================================================================== */
        renderCefrFilters() {
            const bar = this.el('cefrFilterBar');
            if (!bar) return;
            const gi = getIndex();
            const levels = ['all', ...gi.CEFR_ORDER];
            bar.innerHTML = levels.map((lvl) => `
                <button type="button" data-cefr="${lvl}"
                    class="gd-cefr-chip ${this.state.cefrFilter === lvl ? 'is-active' : ''}">
                    ${lvl === 'all' ? 'All' : lvl}
                </button>
            `).join('');
        },

        toggleGroup(groupId) {
            this.state.collapsedGroups[groupId] = !this.state.collapsedGroups[groupId];
            this.schedulePersist();
            const btn = this.el('sidebarContent')?.querySelector(`button[data-group-toggle="${groupId}"]`);
            const body = btn?.nextElementSibling;
            if (btn && body) {
                const expanded = !this.state.collapsedGroups[groupId];
                btn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
                body.classList.toggle('is-collapsed', !expanded);
            }
        },

        updateMasteryIndicators() {
            const gi = getIndex();
            const total = gi.TOTAL_COUNT || 81;
            const count = this.state.masteredTenses.length + this.state.masteredTopics.length;
            const pct = Math.round((count / total) * 100);

            const hdrText = this.el('masteryHeaderText');
            if (hdrText) hdrText.textContent = `${count} / ${total} Mastered`;

            const sideText = this.el('masteryProgressText');
            if (sideText) sideText.textContent = `${count} / ${total} Mastered`;

            const fill = this.el('masteryProgressFill');
            if (fill) fill.style.width = `${pct}%`;

            const heroBadge = this.el('masteredHeroBadge');
            if (heroBadge) {
                heroBadge.classList.toggle('is-hidden', !this.state.masteredTenses.includes(this.state.currentTenseKey));
            }
        },

        onMasteryChange(entryId, needsSidebarRefresh) {
            this.updateMasteryIndicators();
            if (needsSidebarRefresh) {
                this.renderSidebar();
            }
            const entry = getIndex().getEntry(entryId);
            if (entry && entry.kind === 'grammar' && this.state.viewMode === 'entry' && this.state.currentEntryId === entryId) {
                this.grammarView.renderEntry(entry);
            }
        },

        toggleTopicMastery(entryId) {
            const entry = getIndex().getEntry(entryId);
            if (!entry || entry.kind !== 'grammar') return;
            const idx = this.state.masteredTopics.indexOf(entryId);
            if (idx >= 0) {
                this.state.masteredTopics.splice(idx, 1);
                this.showToast('Removed from mastered', 'info');
            } else {
                this.state.masteredTopics.push(entryId);
                this.showToast(`${entry.title} marked mastered!`, 'success');
            }
            this.schedulePersist();
            this.onMasteryChange(entryId, true);
        },

        renderSidebar() {
            const container = this.el('sidebarContent');
            if (!container) return;

            const gi = getIndex();
            const q = (this.searchQuery || '').trim().toLowerCase();
            const cefr = this.state.cefrFilter || 'all';
            const hasFilter = Boolean(q) || cefr !== 'all';
            const masteredTenses = new Set(this.state.masteredTenses);
            const masteredTopics = new Set(this.state.masteredTopics);

            this._navButtonsById.clear();
            const frag = document.createDocumentFragment();
            let matchedCount = 0;

            const matchesEntry = (entry) => {
                if (!entry) return false;
                if (cefr !== 'all' && entry.cefr !== cefr) return false;
                if (!q) return true;
                return (
                    entry.title.toLowerCase().includes(q) ||
                    (entry.cat || '').toLowerCase().includes(q) ||
                    (entry.subCat || '').toLowerCase().includes(q) ||
                    (entry.shortFormula || '').toLowerCase().includes(q) ||
                    (entry.keywords || []).some((k) => k.toLowerCase().includes(q)) ||
                    (entry.signals || []).some((s) => s.toLowerCase().includes(q))
                );
            };

            const buildNavBtn = (entry, accent, isMastered) => {
                const isActive = this.state.viewMode === 'entry' && entry.id === this.state.currentEntryId;
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.id = `nav-${entry.id}`;
                btn.dataset.entryId = entry.id;
                btn.className = `tense-nav-btn ${isActive ? 'is-active' : ''}`;
                const subLine = entry.kind === 'tense'
                    ? `<p class="text-[10px] font-bold text-ink-muted truncate font-mono">${escapeHtml(entry.shortFormula)}</p>`
                    : `<p class="text-[10px] font-bold text-ink-muted truncate">${escapeHtml(entry.cefr)} · ${escapeHtml(entry.cat)}</p>`;
                btn.innerHTML = `
                    <div class="min-w-0 flex-1">
                        <p class="font-extrabold text-xs text-ink truncate">${escapeHtml(entry.title)}</p>
                        ${subLine}
                    </div>
                    ${isMastered
                        ? '<i data-lucide="circle-check" class="w-3.5 h-3.5 text-green-ink flex-none"></i>'
                        : `<span class="w-2 h-2 rounded-full ${accent.bg} ${isActive ? 'opacity-100' : 'opacity-45'} flex-none"></span>`}
                `;
                this._navButtonsById.set(entry.id, btn);
                return btn;
            };

            gi.GROUPS.forEach((group) => {
                const validEntries = group.keys.map((k) => gi.getEntry(k)).filter(matchesEntry);
                if (!validEntries.length) return;
                matchedCount += validEntries.length;

                const isExpanded = hasFilter || !this.state.collapsedGroups[group.id];
                const gAccent = getAccent(group.color);

                const sec = document.createElement('div');
                sec.className = 'space-y-1';

                const header = document.createElement('button');
                header.type = 'button';
                header.dataset.groupToggle = group.id;
                header.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');
                header.className = 'gd-group-header';
                header.innerHTML = `
                    <span class="flex items-center gap-2 min-w-0">
                        <span class="w-2.5 h-2.5 rounded-full ${gAccent.bg} border border-line flex-none"></span>
                        <span class="font-heading font-bold text-xs uppercase tracking-wider text-ink truncate">${escapeHtml(group.label)}</span>
                    </span>
                    <span class="flex items-center gap-1.5 flex-none">
                        <span class="text-[10px] font-black text-ink-muted">${validEntries.length}</span>
                        <i data-lucide="chevron-down" class="gd-group-chevron w-3.5 h-3.5"></i>
                    </span>
                `;
                sec.appendChild(header);

                const body = document.createElement('div');
                body.className = `gd-group-body space-y-1 pl-1 ${isExpanded ? '' : 'is-collapsed'}`;

                if (group.kind === 'tense' && Array.isArray(group.subGroups)) {
                    group.subGroups.forEach((sg) => {
                        const sgEntries = (sg.keys || []).map((k) => gi.getEntry(k)).filter(matchesEntry);
                        if (!sgEntries.length) return;
                        const sgAccent = getAccent(sg.color);
                        const sgLabel = document.createElement('p');
                        sgLabel.className = `px-2 pt-1.5 pb-0.5 text-[10px] font-black uppercase tracking-widest ${sgAccent.text}`;
                        sgLabel.textContent = sg.label;
                        body.appendChild(sgLabel);
                        sgEntries.forEach((entry) => {
                            body.appendChild(buildNavBtn(entry, sgAccent, masteredTenses.has(entry.id)));
                        });
                    });
                } else {
                    validEntries.forEach((entry) => {
                        body.appendChild(buildNavBtn(entry, gAccent, masteredTopics.has(entry.id)));
                    });
                }

                sec.appendChild(body);
                frag.appendChild(sec);
            });

            container.innerHTML = '';
            if (matchedCount === 0) {
                container.innerHTML = `
                    <div class="p-5 text-center space-y-2">
                        <i data-lucide="search" class="w-6 h-6 text-ink-muted mx-auto"></i>
                        <p class="text-xs font-bold text-ink-muted">No topics match this filter.</p>
                    </div>
                `;
            } else {
                container.appendChild(frag);
            }

            this.updateMasteryIndicators();
            this.safeCreateIcons(container);
        },

        syncSidebarActiveInPlace(entryId) {
            const gi = getIndex();
            const groupId = gi.GROUP_BY_ENTRY_ID.get(entryId);
            if (groupId && this.state.collapsedGroups[groupId]) {
                this.state.collapsedGroups[groupId] = false;
                const gBtn = this.el('sidebarContent')?.querySelector(`button[data-group-toggle="${groupId}"]`);
                const gBody = gBtn?.nextElementSibling;
                if (gBtn && gBody) {
                    gBtn.setAttribute('aria-expanded', 'true');
                    gBody.classList.remove('is-collapsed');
                }
            }

            this._navButtonsById.forEach((btn, id) => {
                btn.classList.toggle('is-active', this.state.viewMode === 'entry' && id === entryId);
            });
        },

        /* ====================================================================
           UNIFIED NAVIGATION (16 Tenses + 65 Grammar Topics + Overview)
           ==================================================================== */
        prevTense() {
            const gi = getIndex();
            if (!gi.ENTRY_ORDER.length) return;
            const idx = gi.ENTRY_ORDER.indexOf(this.state.currentEntryId);
            const prevIdx = (idx - 1 + gi.ENTRY_ORDER.length) % gi.ENTRY_ORDER.length;
            this.openEntry(gi.ENTRY_ORDER[prevIdx]);
        },

        nextTense() {
            const gi = getIndex();
            if (!gi.ENTRY_ORDER.length) return;
            const idx = gi.ENTRY_ORDER.indexOf(this.state.currentEntryId);
            const nextIdx = (idx + 1) % gi.ENTRY_ORDER.length;
            this.openEntry(gi.ENTRY_ORDER[nextIdx]);
        },

        openGroupFirstEntry(groupId) {
            const group = getIndex().GROUP_BY_ID.get(groupId);
            if (!group || !group.keys.length) return;
            this.openEntry(group.keys[0]);
        },

        openOverview() {
            this.stopSpeech();
            this.state.viewMode = 'overview';
            if (this.state.workspaceMode !== 'explorer') {
                this.setWorkspaceMode('explorer');
            }
            this.el('tenseStage')?.classList.add('is-hidden');
            this.el('grammarStage')?.classList.add('is-hidden');
            this.el('overviewStage')?.classList.remove('is-hidden');
            this.syncSidebarActiveInPlace(null);
            this.grammarView.renderOverview();
            if (this.el('mainStage')) this.el('mainStage').scrollTop = 0;
            if (window.innerWidth < 768) this.toggleSidebar(false);
        },

        openVerbInLibrary(query) {
            this.state.workspaceMode = 'library';
            this.renderWorkspace();
            this.libraryBank.filterToVerb(query);
            this.schedulePersist();
        },

        openEntry(entryId, options = {}) {
            const gi = getIndex();
            const entry = gi.getEntry(entryId) || gi.getEntry('presentSimple');
            if (!entry) return;

            this.stopSpeech();
            if (this.state.workspaceMode !== 'explorer') {
                this.state.workspaceMode = 'explorer';
                this.renderWorkspace();
            }

            if (!options.skipDraftSave && this.state.stageMode === 'builder' && gi.getEntry(this.state.currentEntryId)?.kind === 'tense') {
                this.timeline.saveDraft();
            }

            this.state.viewMode = 'entry';
            this.state.currentEntryId = entry.id;
            const orderIdx = gi.ENTRY_ORDER.indexOf(entry.id) + 1;

            const hdrMeta = this.el('headerTenseMeta');
            if (hdrMeta) hdrMeta.textContent = `${orderIdx} / ${gi.TOTAL_COUNT}`;

            if (entry.kind === 'tense') {
                this.el('grammarStage')?.classList.add('is-hidden');
                this.el('overviewStage')?.classList.add('is-hidden');
                this.el('tenseStage')?.classList.remove('is-hidden');
                this.loadTense(entry.id, { skipDraftSave: true, fromOpenEntry: true });
            } else {
                this.el('tenseStage')?.classList.add('is-hidden');
                this.el('overviewStage')?.classList.add('is-hidden');
                this.el('grammarStage')?.classList.remove('is-hidden');
                this.grammarView.renderEntry(entry);
            }

            this.schedulePersist();
            this.updateMasteryIndicators();
            this.syncSidebarActiveInPlace(entry.id);

            if (!options.skipScroll && this.el('mainStage')) {
                this.el('mainStage').scrollTop = 0;
            }
            if (window.innerWidth < 768) this.toggleSidebar(false);
        },

        loadTense(key, options = {}) {
            if (!options.fromOpenEntry) {
                this.openEntry(key, options);
                return;
            }

            const td = getTenseData();
            const gi = getIndex();
            const data = td.TENSES[key];
            if (!data) return;

            this.state.currentTenseKey = key;
            this.state.stepRevealCount = null;

            const accent = getAccent(data.color);
            const orderIdx = gi.ENTRY_ORDER.indexOf(key) + 1;

            const catEl = this.el('tenseCategory');
            if (catEl) {
                catEl.textContent = `${data.cat} Tense`;
                catEl.className = `px-2.5 py-0.5 rounded-lg text-[11px] font-black uppercase tracking-wider border-2 ${accent.bgSoft} ${accent.text} ${accent.borderSoft}`;
            }
            const cefrEl = this.el('tenseCefrBadge');
            if (cefrEl) cefrEl.textContent = data.cefr || 'B1';

            const idxBadge = this.el('tenseIndexBadge');
            if (idxBadge) idxBadge.textContent = `#${orderIdx} of ${gi.TOTAL_COUNT}`;

            const titleEl = this.el('tenseTitle');
            if (titleEl) {
                titleEl.textContent = data.title;
                titleEl.className = `font-heading font-bold text-3xl sm:text-4xl uppercase tracking-tight leading-none ${accent.text}`;
            }

            const descEl = this.el('tenseDesc');
            if (descEl) descEl.textContent = data.desc;

            const signalsEl = this.el('signalWordsList');
            if (signalsEl) {
                signalsEl.innerHTML = data.signals.map((sig) => (
                    `<span class="signal-sticker text-ink">${escapeHtml(sig)}</span>`
                )).join('');
            }

            // Related Grammar / Tense Cross-Links
            const related = gi.getRelated(key);
            const relWrap = this.el('tenseRelatedWrap');
            const relList = this.el('tenseRelatedList');
            if (relWrap && relList) {
                relWrap.classList.toggle('is-hidden', !related.length);
                relList.innerHTML = related.map((r) => `
                    <button type="button" data-open-entry="${escapeHtml(r.id)}" class="gd-related-chip">
                        <span>${escapeHtml(r.title)}</span>
                        <span class="gd-cefr-mini">${escapeHtml(r.cefr)}</span>
                    </button>
                `).join('');
            }

            this.updateFormulaAndExample();
            this.renderUsageAndMistake(data);

            const customInput = this.el('customExampleInput');
            const customStatus = this.el('customExampleStatus');
            const savedEx = this.state.customExamples[key] || '';
            if (customInput) customInput.value = savedEx;
            if (customStatus) customStatus.textContent = savedEx ? 'Saved in browser' : 'Auto-saves';

            this.setLabTab(this.state.activeLabTab);
            this.renderSentenceLab();
            this.renderQuiz();

            if (this.state.stageMode === 'builder') this.timeline.restoreForCurrentTense();
            else this.timeline.renderExploreStage();
        },

        setSentenceForm(form) {
            if (!['pos', 'neg', 'q'].includes(form)) return;
            this.state.sentenceForm = form;
            this.schedulePersist();
            this.updateFormulaAndExample();
            this.renderSentenceLab();
        },

        updateFormulaAndExample() {
            const data = getTenseData().TENSES[this.state.currentTenseKey];
            if (!data) return;

            const form = this.state.sentenceForm;
            this.el('formBtnPos')?.classList.toggle('is-active', form === 'pos');
            this.el('formBtnNeg')?.classList.toggle('is-active', form === 'neg');
            this.el('formBtnQ')?.classList.toggle('is-active', form === 'q');

            const formulaEl = this.el('tenseFormula');
            if (formulaEl) formulaEl.textContent = data.formulas[form] || data.formulas.pos;

            const exEl = this.el('heroExampleText');
            if (exEl) exEl.textContent = data.examples[form] || data.examples.pos;
        },

        renderUsageAndMistake(data) {
            const listEl = this.el('usageList');
            if (listEl) {
                listEl.innerHTML = data.usage.map((u) => `
                    <li class="flex items-start gap-2.5">
                        <span class="w-5 h-5 rounded-full bg-green/20 text-green-ink flex items-center justify-center flex-none mt-0.5">
                            <i data-lucide="check" class="w-3 h-3"></i>
                        </span>
                        <div class="min-w-0 text-xs sm:text-sm">
                            <span class="font-extrabold text-ink">${escapeHtml(u.title)}:</span>
                            <span class="font-semibold text-ink-muted"> ${escapeHtml(u.detail)}</span>
                        </div>
                    </li>
                `).join('');
                this.safeCreateIcons(listEl);
            }

            if (this.el('mistakeWrong')) this.el('mistakeWrong').textContent = data.mistake?.wrong || '';
            if (this.el('mistakeRight')) this.el('mistakeRight').textContent = data.mistake?.right || '';
            if (this.el('mistakeTip')) this.el('mistakeTip').textContent = data.mistake?.tip || '';
        },

        /* ====================================================================
           DELEGATED PUBLIC ACTIONS (Timeline, Library, Word Bank)
           ==================================================================== */
        setStageMode(mode) { this.timeline.setStageMode(mode); },
        stepTimeline() { this.timeline.stepTimeline(); },
        replayAnimation() { this.timeline.replayAnimation(); },
        undoBuilder() { this.timeline.undo(); },
        showBuilderHint() { this.timeline.showHint(); },
        toggleBuilderSolution() { this.timeline.toggleSolution(); },
        resetBuilder() { this.timeline.reset(); },
        handleTimelineClick(e) { this.timeline.handleTimelineClick(e); },
        selectTool(tool) { this.timeline.selectTool(tool); },
        resizeSelectedItem(delta) { this.timeline.resizeSelectedItem(delta); },
        nudgeSelectedItem(delta) { this.timeline.nudgeSelectedItem(delta); },
        deleteSelectedItem() { this.timeline.deleteSelectedItem(); },
        checkBuilder() { this.timeline.check(); },

        setWorkspaceMode(mode) {
            const next = ['library', 'bank'].includes(mode) ? mode : 'explorer';
            this.state.workspaceMode = next;
            this.schedulePersist();
            this.renderWorkspace();
            if (next === 'library') this.libraryBank.renderLibrary();
            if (next === 'bank') this.libraryBank.renderWordBank();
        },

        renderWorkspace() {
            const mode = this.state.workspaceMode;
            const isExplorer = mode === 'explorer';
            if (!isExplorer) this.toggleSidebar(false);

            this.el('libraryPanel')?.classList.toggle('is-hidden', mode !== 'library');
            this.el('wordBankPanel')?.classList.toggle('is-hidden', mode !== 'bank');
            document.querySelector('.stage-container')?.classList.toggle('is-hidden', !isExplorer);
            this.el('sidebar')?.classList.toggle('is-hidden', !isExplorer);
            this.el('sidebarBackdrop')?.classList.toggle('is-hidden', !isExplorer);

            ['sidebarToggleBtn', 'headerTenseMeta', 'prevTenseBtn', 'nextTenseBtn', 'boardModeBtn', 'allCategoriesBtn'].forEach((id) => {
                this.el(id)?.classList.toggle('is-hidden', !isExplorer);
            });

            this.el('modeExploreWorkspaceBtn')?.classList.toggle('is-active-blue', isExplorer);
            this.el('modeLibraryBtn')?.classList.toggle('is-active-blue', mode === 'library');
            this.el('modeWordBankBtn')?.classList.toggle('is-active-blue', mode === 'bank');
        },

        sortVerbTable(col) { this.libraryBank.sortVerbTable(col); },
        copyVerbTable() { return this.libraryBank.copyVerbTable(); },
        exportVerbTable() { this.libraryBank.exportVerbTable(); },
        resetVerbForm() { this.libraryBank.resetVerbForm(); },
        saveWordBankVerb(e) { this.libraryBank.saveWordBankVerb(e); },
        importBulkVerbs() { this.libraryBank.importBulkVerbs(); },
        exportWordBank() { this.libraryBank.exportWordBank(); },
        triggerWordBankImport() { this.libraryBank.triggerWordBankImport(); },

        /* ====================================================================
           SENTENCE LAB & QUICK QUIZ (Tenses)
           ==================================================================== */
        setLabTab(tab) {
            const next = tab === 'quiz' ? 'quiz' : 'lab';
            this.state.activeLabTab = next;
            this.schedulePersist();
            const isQuiz = next === 'quiz';
            this.el('tabLabBtn')?.classList.toggle('is-active-blue', !isQuiz);
            this.el('tabQuizBtn')?.classList.toggle('is-active-orange', isQuiz);
            this.el('labPanel')?.classList.toggle('is-hidden', isQuiz);
            this.el('quizPanel')?.classList.toggle('is-hidden', !isQuiz);
        },

        renderLabPills() {
            const td = getTenseData();
            const verbs = td.getAllVerbs(this.state.customVerbs);
            const byId = new Map(verbs.map((v) => [v.id, v]));
            const chosen = [];
            const seen = new Set();
            const pushVerb = (v) => {
                if (!v || seen.has(v.id)) return;
                seen.add(v.id);
                chosen.push(v);
            };
            this.state.customVerbs.forEach(pushVerb);
            (td.LAB_DEFAULT_VERB_IDS || []).forEach((id) => pushVerb(byId.get(id)));
            verbs.forEach((v) => {
                if (chosen.length < 12) pushVerb(v);
            });
            let labList = chosen.slice(0, 12);
            const activeVerb = byId.get(this.state.labVerb);
            if (activeVerb && !labList.some((v) => v.id === activeVerb.id)) {
                labList = labList.slice(0, 11).concat(activeVerb);
            }

            const subWrap = this.el('labSubjects');
            if (subWrap) {
                subWrap.innerHTML = td.SUBJECTS.map((s) => `
                    <button type="button" data-subj="${escapeHtml(s.id)}"
                        class="lab-pill ${this.state.labSubject === s.id ? 'is-active' : ''}">
                        ${escapeHtml(s.cap)}
                    </button>
                `).join('');
            }

            const verbWrap = this.el('labVerbs');
            if (verbWrap) {
                verbWrap.innerHTML = labList.map((v) => `
                    <button type="button" data-verb="${escapeHtml(v.id)}"
                        class="lab-pill ${this.state.labVerb === v.id ? 'is-active' : ''}">
                        ${escapeHtml(v.label)}
                    </button>
                `).join('');
            }
        },

        selectLabSubject(id) {
            this.state.labSubject = id;
            this.schedulePersist();
            this.el('labSubjects')?.querySelectorAll('button[data-subj]').forEach((btn) => {
                btn.classList.toggle('is-active', btn.dataset.subj === id);
            });
            this.renderSentenceLab();
        },

        selectLabVerb(id) {
            this.state.labVerb = id;
            this.schedulePersist();
            this.el('labVerbs')?.querySelectorAll('button[data-verb]').forEach((btn) => {
                btn.classList.toggle('is-active', btn.dataset.verb === id);
            });
            this.renderSentenceLab();
        },

        renderSentenceLab() {
            const td = getTenseData();
            const outEl = this.el('labSentenceOutput');
            if (!outEl) return;

            const data = td.TENSES[this.state.currentTenseKey];
            const accent = getAccent(data?.color);
            const res = td.conjugateTense(
                this.state.currentTenseKey,
                this.state.labSubject,
                this.state.labVerb,
                this.state.sentenceForm,
                this.state.customVerbs
            );

            outEl.innerHTML = res.segments.map((seg) => (
                seg.highlight
                    ? `<span class="${accent.text} underline decoration-2 underline-offset-4">${escapeHtml(seg.text)}</span>`
                    : escapeHtml(seg.text)
            )).join('');

            const noteEl = this.el('labVerbNote');
            if (noteEl) {
                if (res.note) {
                    noteEl.textContent = res.note;
                    noteEl.classList.remove('is-hidden');
                } else {
                    noteEl.classList.add('is-hidden');
                }
            }
        },

        renderQuiz() {
            const td = getTenseData();
            const key = this.state.currentTenseKey;
            const data = td.TENSES[key];
            const container = this.el('quizContainer');
            const badge = this.el('quizBadge');
            const scoreLabel = this.el('quizScoreLabel');
            if (!data || !container) return;

            const questions = data.quiz || [];
            const answers = this.quizAnswers[key] || {};
            let correctCount = 0;
            let answeredCount = 0;
            questions.forEach((q, idx) => {
                if (answers[idx] !== undefined) {
                    answeredCount += 1;
                    if (answers[idx] === q.answer) correctCount += 1;
                }
            });

            if (badge) badge.textContent = `${correctCount}/${questions.length}`;
            if (scoreLabel) {
                scoreLabel.textContent = answeredCount === questions.length
                    ? `Score: ${correctCount} / ${questions.length}`
                    : `Answer all ${questions.length} quick checks`;
            }

            const frag = document.createDocumentFragment();
            questions.forEach((q, qIdx) => {
                const chosen = answers[qIdx];
                const isAnswered = chosen !== undefined;
                const card = document.createElement('div');
                card.className = 'p-3.5 rounded-2xl bg-surface-muted border-2 border-line-muted space-y-2.5';
                card.innerHTML = `<p class="text-xs sm:text-sm font-extrabold text-ink leading-snug">${qIdx + 1}. ${escapeHtml(q.prompt)}</p>`;

                const optsWrap = document.createElement('div');
                optsWrap.className = 'space-y-1.5';
                q.options.forEach((optText, optIdx) => {
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    let cls = 'quiz-opt-btn';
                    let iconHtml = '';
                    if (isAnswered) {
                        if (optIdx === q.answer) {
                            cls += ' is-correct';
                            iconHtml = '<i data-lucide="circle-check" class="w-4 h-4 text-green-ink flex-none"></i>';
                        } else if (optIdx === chosen) {
                            cls += ' is-wrong';
                            iconHtml = '<i data-lucide="x" class="w-4 h-4 text-pink-ink flex-none"></i>';
                        }
                    }
                    btn.className = cls;
                    btn.disabled = isAnswered;
                    btn.innerHTML = `<span>${escapeHtml(optText)}</span>${iconHtml}`;
                    btn.onclick = () => this.answerQuiz(qIdx, optIdx);
                    optsWrap.appendChild(btn);
                });
                card.appendChild(optsWrap);

                if (isAnswered && q.explanation) {
                    const exp = document.createElement('p');
                    exp.className = `text-xs font-bold leading-snug ${chosen === q.answer ? 'text-green-ink' : 'text-pink-ink'}`;
                    exp.textContent = q.explanation;
                    card.appendChild(exp);
                }
                frag.appendChild(card);
            });

            container.innerHTML = '';
            container.appendChild(frag);
            this.safeCreateIcons(container);
        },

        answerQuiz(qIdx, optIdx) {
            const key = this.state.currentTenseKey;
            const questions = getTenseData().TENSES[key]?.quiz || [];
            if (!this.quizAnswers[key]) this.quizAnswers[key] = {};
            this.quizAnswers[key][qIdx] = optIdx;

            const allRight = questions.length > 0 && questions.every((q, idx) => this.quizAnswers[key][idx] === q.answer);
            if (allRight && !this.state.quizPassedTenses.includes(key)) {
                this.state.quizPassedTenses.push(key);
                this.schedulePersist();
                this.showToast('Perfect quiz score!', 'success');
            }
            this.renderQuiz();
        },

        resetQuiz() {
            delete this.quizAnswers[this.state.currentTenseKey];
            this.renderQuiz();
        },

        /* ====================================================================
           SIDE-BY-SIDE TENSE COMPARE MODAL
           ==================================================================== */
        renderCompareSelectors() {
            const { TENSE_ORDER, TENSES, COMPARE_PAIRS } = getTenseData();
            const optMarkup = TENSE_ORDER.map((k) => {
                const t = TENSES[k];
                return `<option value="${escapeHtml(k)}">${escapeHtml(t.cat)}: ${escapeHtml(t.title)}</option>`;
            }).join('');

            const selLeft = this.el('compareSelectLeft');
            const selRight = this.el('compareSelectRight');
            if (selLeft) {
                selLeft.innerHTML = optMarkup;
                selLeft.value = this.state.compareLeft;
            }
            if (selRight) {
                selRight.innerHTML = optMarkup;
                selRight.value = this.state.compareRight;
            }

            const quickWrap = this.el('compareQuickPairs');
            if (quickWrap) {
                quickWrap.innerHTML = COMPARE_PAIRS.map((p) => `
                    <button type="button" data-pair-id="${escapeHtml(p.id)}"
                        class="btn-chunky bg-card text-ink px-2.5 py-1 text-[11px] font-heading font-bold uppercase tracking-wide">
                        ${escapeHtml(p.label)}
                    </button>
                `).join('');
            }
        },

        openCompareModal(leftKey, rightKey) {
            const { TENSES } = getTenseData();
            this._compareLastFocus = document.activeElement;
            if (leftKey && TENSES[leftKey]) this.state.compareLeft = leftKey;
            if (rightKey && TENSES[rightKey]) this.state.compareRight = rightKey;

            if (this.el('compareSelectLeft')) this.el('compareSelectLeft').value = this.state.compareLeft;
            if (this.el('compareSelectRight')) this.el('compareSelectRight').value = this.state.compareRight;

            this.el('compareModal')?.classList.add('open');
            this.renderCompareModal();
        },

        closeCompareModal() {
            this.el('compareModal')?.classList.remove('open');
            if (this._compareLastFocus && typeof this._compareLastFocus.focus === 'function') {
                this._compareLastFocus.focus();
            }
        },

        applyComparePair(pairId) {
            const pair = getTenseData().COMPARE_PAIRS.find((p) => p.id === pairId);
            if (!pair) return;
            this.state.compareLeft = pair.left;
            this.state.compareRight = pair.right;
            this.schedulePersist();
            if (this.el('compareSelectLeft')) this.el('compareSelectLeft').value = pair.left;
            if (this.el('compareSelectRight')) this.el('compareSelectRight').value = pair.right;
            this.renderCompareModal();
        },

        onCompareSelectChange() {
            const left = this.el('compareSelectLeft')?.value;
            const right = this.el('compareSelectRight')?.value;
            if (left) this.state.compareLeft = left;
            if (right) this.state.compareRight = right;
            this.schedulePersist();
            this.renderCompareModal();
        },

        renderCompareColumn(panelEl, tenseKey) {
            const data = getTenseData().TENSES[tenseKey];
            if (!panelEl || !data) return;
            const accent = getAccent(data.color);

            panelEl.innerHTML = `
                <div class="flex items-center justify-between gap-2 flex-wrap">
                    <span class="px-2 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider border ${accent.bgSoft} ${accent.text} ${accent.borderSoft}">${escapeHtml(data.cat)}</span>
                    <span class="font-mono text-xs font-extrabold ${accent.text}">${escapeHtml(data.formulas.pos)}</span>
                </div>
                <h4 class="font-heading font-bold text-lg uppercase text-ink leading-tight">${escapeHtml(data.title)}</h4>
                <div class="timeline-stage is-mini">
                    <div class="timeline-track-line"></div>
                    <div class="timeline-now-line"></div>
                    <div class="timeline-now-pill">NOW</div>
                    <div class="compare-mini-layer absolute inset-0 pointer-events-none"></div>
                </div>
                <div class="text-xs space-y-1.5">
                    <p class="font-bold text-ink-muted"><strong class="text-ink">Example:</strong> ${escapeHtml(data.examples.pos)}</p>
                    <div class="flex flex-wrap gap-1.5 pt-0.5">
                        ${data.signals.slice(0, 4).map((s) => `<span class="px-2 py-0.5 rounded-md bg-card border border-line-muted text-[10px] font-extrabold text-ink">${escapeHtml(s)}</span>`).join('')}
                    </div>
                </div>
            `;
            this.timeline.drawTimeline(panelEl.querySelector('.compare-mini-layer'), data.viz, data.color, { mini: true, animate: true });
        },

        renderCompareModal() {
            const { COMPARE_PAIRS, TENSES } = getTenseData();
            this.renderCompareColumn(this.el('compareLeftPanel'), this.state.compareLeft);
            this.renderCompareColumn(this.el('compareRightPanel'), this.state.compareRight);

            const matchPair = COMPARE_PAIRS.find((p) => (
                (p.left === this.state.compareLeft && p.right === this.state.compareRight) ||
                (p.right === this.state.compareLeft && p.left === this.state.compareRight)
            ));

            this.el('compareQuickPairs')?.querySelectorAll('button').forEach((btn) => {
                btn.classList.toggle('border-blue', Boolean(matchPair && btn.dataset.pairId === matchPair.id));
            });

            const takeawayEl = this.el('compareTakeaway');
            if (takeawayEl) {
                if (matchPair) {
                    takeawayEl.textContent = `Key Contrast: ${matchPair.takeaway}`;
                } else {
                    const leftT = TENSES[this.state.compareLeft];
                    const rightT = TENSES[this.state.compareRight];
                    if (leftT && rightT) {
                        takeawayEl.textContent = `Key Contrast: ${leftT.title} (${leftT.formulas.pos}) focuses on ${leftT.usage[0]?.title.toLowerCase() || leftT.cat}, whereas ${rightT.title} (${rightT.formulas.pos}) highlights ${rightT.usage[0]?.title.toLowerCase() || rightT.cat}.`;
                    }
                }
            }
        },

        /* ====================================================================
           SPEECH, CLIPBOARD, MODALS & ICONS
           ==================================================================== */
        stopSpeech() {
            if (typeof window.speechSynthesis !== 'undefined') {
                try { window.speechSynthesis.cancel(); } catch (e) { }
            }
        },

        speakText(text) {
            if (!text) return;
            if (typeof window.speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance === 'function') {
                try {
                    window.speechSynthesis.cancel();
                    const u = new SpeechSynthesisUtterance(text);
                    u.lang = 'en-US';
                    u.rate = 0.95;
                    window.speechSynthesis.speak(u);
                    return;
                } catch (e) { }
            }
            this.showToast('Speech playback is not available in this browser', 'info');
        },

        speakHeroExample() {
            this.speakText(this.el('heroExampleText')?.textContent || '');
        },

        speakLabSentence() {
            const res = getTenseData().conjugateTense(
                this.state.currentTenseKey,
                this.state.labSubject,
                this.state.labVerb,
                this.state.sentenceForm,
                this.state.customVerbs
            );
            this.speakText(res.full);
        },

        async copyText(text, successMsg = 'Copied!') {
            if (!text) return;
            try {
                if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                    await navigator.clipboard.writeText(text);
                    this.showToast(successMsg, 'success');
                    return;
                }
            } catch (e) { }
            this.showToast('Could not access clipboard', 'warning');
        },

        copyLabSentence() {
            const res = getTenseData().conjugateTense(
                this.state.currentTenseKey,
                this.state.labSubject,
                this.state.labVerb,
                this.state.sentenceForm,
                this.state.customVerbs
            );
            return this.copyText(res.full, 'Copied example sentence!');
        },

        showToast(message, type = 'info') {
            if (window.KlassKitModalToast?.toast) {
                window.KlassKitModalToast.toast(message, type);
            }
        },

        async showConfirmModal(title, desc, confirmLabel = 'Confirm') {
            if (window.KlassKitModalToast?.confirm) {
                return window.KlassKitModalToast.confirm(title, desc, {
                    variant: 'danger',
                    confirmText: confirmLabel,
                    cancelText: 'Cancel',
                    icon: 'rotate-ccw'
                });
            }
            return typeof window.confirm === 'function' ? window.confirm(`${title}\n\n${desc}`) : false;
        },

        async resetAllProgress() {
            const ok = await this.showConfirmModal(
                'Start Fresh?',
                'This clears your mastery checkmarks, quiz scores, timeline drafts, and saved class examples.',
                'Reset All'
            );
            if (!ok) return;

            this.state.masteredTenses = [];
            this.state.masteredTopics = [];
            this.state.quizPassedTenses = [];
            this.state.quizPassedTopics = [];
            this.state.customExamples = {};
            this.state.builderDrafts = {};
            this.quizAnswers = {};
            this.grammarView.clearQuizProgress();
            this.persistState();

            if (this.state.stageMode === 'builder') this.timeline.restoreForCurrentTense();
            this.renderSidebar();
            this.openEntry(this.state.currentEntryId, { skipDraftSave: true, skipScroll: true });
            this.showToast('Progress cleared', 'info');
        },

        safeCreateIcons(rootEl) {
            if (typeof lucide !== 'undefined' && typeof lucide.createIcons === 'function') {
                try {
                    if (rootEl && rootEl !== document) lucide.createIcons({ root: rootEl });
                    else lucide.createIcons();
                } catch (e) {
                    lucide.createIcons();
                }
            }
        }
    };

    window.App = App;
    window.__tenseDiverDebug = { App, STORAGE_KEY, escapeHtml };

    document.addEventListener('DOMContentLoaded', () => {
        App.init();
    });
})();
