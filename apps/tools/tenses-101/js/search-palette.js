/* ============================================================================
   GRAMMAR DIVER — GLOBAL INSTANT SEARCH / COMMAND PALETTE (Ctrl+K or '/')
   Searches all 16 tenses, 65 grammar topics, and 200+ verbs with keyboard nav.
   Exposes window.SearchPalette
   ============================================================================ */
(function () {
    'use strict';

    const STARTER_QUERIES = [
        'present perfect',
        'in on at',
        'conditional',
        'passive',
        'mustn\'t',
        'reported speech',
        'gerund',
        'teach'
    ];

    function create(ctx) {
        let _bound = false;
        let _isOpen = false;
        let _scope = 'all';
        let _cefr = 'all';
        let _query = '';
        let _renderedQuery = null;
        let _activeIdx = 0;
        let _results = [];
        let _debounceTimer = null;
        let _lastFocused = null;

        function bindListeners() {
            if (_bound) return;
            _bound = true;

            const modal = ctx.el('searchPaletteModal');
            const input = ctx.el('searchPaletteInput');
            const scopeWrap = ctx.el('searchPaletteScopes');
            const cefrWrap = ctx.el('searchPaletteCefr');
            const resultsEl = ctx.el('searchPaletteResults');

            if (modal) {
                modal.addEventListener('click', (e) => {
                    if (e.target === modal) close();
                });
            }

            if (input) {
                input.addEventListener('input', () => {
                    _query = input.value || '';
                    clearTimeout(_debounceTimer);
                    _debounceTimer = setTimeout(() => {
                        _debounceTimer = null;
                        _activeIdx = 0;
                        renderResults();
                    }, 70);
                });

                input.addEventListener('keydown', (e) => {
                    if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        if (_results.length) {
                            _activeIdx = (_activeIdx + 1) % _results.length;
                            syncActiveRow();
                        }
                    } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        if (_results.length) {
                            _activeIdx = (_activeIdx - 1 + _results.length) % _results.length;
                            syncActiveRow();
                        }
                    } else if (e.key === 'Enter') {
                        e.preventDefault();
                        if (_debounceTimer || _renderedQuery !== _query) {
                            clearTimeout(_debounceTimer);
                            _debounceTimer = null;
                            _activeIdx = 0;
                            renderResults();
                        }
                        if (_results[_activeIdx]) selectResult(_results[_activeIdx]);
                    }
                });
            }

            if (scopeWrap) {
                scopeWrap.addEventListener('click', (e) => {
                    const btn = e.target.closest('button[data-search-scope]');
                    if (!btn) return;
                    _scope = btn.dataset.searchScope || 'all';
                    _activeIdx = 0;
                    syncFilterButtons();
                    renderResults();
                    input?.focus();
                });
            }

            if (cefrWrap) {
                cefrWrap.addEventListener('click', (e) => {
                    const btn = e.target.closest('button[data-search-cefr]');
                    if (!btn) return;
                    _cefr = btn.dataset.searchCefr || 'all';
                    _activeIdx = 0;
                    syncFilterButtons();
                    renderResults();
                    input?.focus();
                });
            }

            if (resultsEl) {
                resultsEl.addEventListener('click', (e) => {
                    const starter = e.target.closest('button[data-starter-query]');
                    if (starter) {
                        const q = starter.dataset.starterQuery || '';
                        _query = q;
                        if (input) input.value = q;
                        _activeIdx = 0;
                        renderResults();
                        input?.focus();
                        return;
                    }

                    const row = e.target.closest('button[data-result-idx]');
                    if (!row) return;
                    const idx = Number(row.dataset.resultIdx);
                    if (_results[idx]) selectResult(_results[idx]);
                });

                resultsEl.addEventListener('mousemove', (e) => {
                    const row = e.target.closest('button[data-result-idx]');
                    if (!row) return;
                    const idx = Number(row.dataset.resultIdx);
                    if (idx !== _activeIdx) {
                        _activeIdx = idx;
                        syncActiveRow(false);
                    }
                });
            }
        }

        function syncFilterButtons() {
            ctx.el('searchPaletteScopes')?.querySelectorAll('button[data-search-scope]').forEach((btn) => {
                btn.classList.toggle('is-active-blue', btn.dataset.searchScope === _scope);
            });
            ctx.el('searchPaletteCefr')?.querySelectorAll('button[data-search-cefr]').forEach((btn) => {
                btn.classList.toggle('is-active', btn.dataset.searchCefr === _cefr);
            });
        }

        function syncActiveRow(scrollIntoView = true) {
            const resultsEl = ctx.el('searchPaletteResults');
            if (!resultsEl) return;
            const rows = resultsEl.querySelectorAll('button[data-result-idx]');
            rows.forEach((row, idx) => {
                const isAct = idx === _activeIdx;
                row.classList.toggle('is-selected', isAct);
                row.setAttribute('aria-selected', isAct ? 'true' : 'false');
                if (isAct && scrollIntoView && typeof row.scrollIntoView === 'function') {
                    row.scrollIntoView({ block: 'nearest' });
                }
            });
        }

        function renderResults() {
            const resultsEl = ctx.el('searchPaletteResults');
            const metaEl = ctx.el('searchPaletteCount');
            if (!resultsEl) return;

            const gi = ctx.getIndex();
            const esc = gi.escapeHtml;
            const hl = gi.highlightMatch;
            const state = ctx.getState();
            const masteredTenses = new Set(state.masteredTenses);
            const masteredTopics = new Set(state.masteredTopics);

            _renderedQuery = _query;
            _results = gi.search(_query, {
                scope: _scope,
                cefr: _cefr,
                customVerbs: state.customVerbs,
                limit: 36
            });

            if (metaEl) {
                metaEl.textContent = _query.trim()
                    ? `${_results.length} match${_results.length === 1 ? '' : 'es'}`
                    : `${_results.length} shown`;
            }

            const startersHtml = !_query.trim() ? `
                <div class="px-2 pb-2.5 flex flex-wrap items-center gap-1.5 border-b border-line-muted/60 mb-2">
                    <span class="text-[10px] font-black uppercase tracking-widest text-ink-muted mr-1">Try:</span>
                    ${STARTER_QUERIES.map((sq) => `
                        <button type="button" data-starter-query="${esc(sq)}"
                            class="px-2.5 py-1 rounded-lg bg-surface-muted border border-line-muted hover:border-blue text-[11px] font-bold text-ink cursor-pointer transition-colors">
                            ${esc(sq)}
                        </button>
                    `).join('')}
                </div>
            ` : '';

            if (!_results.length) {
                resultsEl.innerHTML = `${startersHtml}
                    <div class="py-10 text-center space-y-2">
                        <i data-lucide="search-x" class="w-7 h-7 text-ink-muted mx-auto"></i>
                        <p class="text-sm font-bold text-ink-muted">No matches for "${esc(_query)}".</p>
                        <p class="text-xs font-semibold text-ink-muted">Try switching scope to "All" or clearing the CEFR filter.</p>
                    </div>
                `;
                ctx.refreshIcons(resultsEl);
                return;
            }

            const rowsHtml = _results.map((hit, idx) => {
                const accent = ctx.getAccent(hit.color);
                const isMastered = hit.kind === 'tense'
                    ? masteredTenses.has(hit.id)
                    : (hit.kind === 'grammar' ? masteredTopics.has(hit.id) : false);
                const iconName = hit.kind === 'tense'
                    ? 'compass'
                    : (hit.kind === 'verb' ? 'list' : 'book-open');

                return `
                    <button type="button" role="option" data-result-idx="${idx}" aria-selected="${idx === _activeIdx ? 'true' : 'false'}"
                        class="gd-palette-row ${idx === _activeIdx ? 'is-selected' : ''}">
                        <span class="w-8 h-8 rounded-lg ${accent.bgSoft} ${accent.text} border border-line-muted flex items-center justify-center flex-shrink-0">
                            <i data-lucide="${iconName}" class="w-4 h-4"></i>
                        </span>
                        <div class="min-w-0 flex-1 text-left">
                            <div class="flex items-center gap-1.5 flex-wrap">
                                <span class="font-heading font-bold text-sm text-ink truncate">${hl(hit.title, _query)}</span>
                                ${isMastered ? '<i data-lucide="circle-check" class="w-3.5 h-3.5 text-green-ink flex-none"></i>' : ''}
                                <span class="px-1.5 py-0.5 rounded bg-surface-muted border border-line-muted text-[9px] font-black uppercase tracking-wider text-ink-muted">${esc(hit.cat)}</span>
                                ${hit.kind !== 'verb' ? `<span class="gd-cefr-mini">${esc(hit.cefr)}</span>` : ''}
                            </div>
                            <p class="text-xs font-semibold text-ink-muted truncate mt-0.5">${hl(hit.snippet || hit.subtitle, _query)}</p>
                        </div>
                        <span class="hidden sm:inline-flex px-2 py-0.5 rounded-md ${accent.bgSoft} ${accent.text} text-[9px] font-black uppercase tracking-wider flex-shrink-0">
                            ${esc(hit.matchLabel)}
                        </span>
                    </button>
                `;
            }).join('');

            resultsEl.innerHTML = startersHtml + `<div class="space-y-1">${rowsHtml}</div>`;
            ctx.refreshIcons(resultsEl);
        }

        function selectResult(hit) {
            close();
            if (hit.kind === 'verb') {
                ctx.openVerbInLibrary(hit.title);
            } else {
                ctx.openEntry(hit.id);
            }
        }

        function open(initialQuery) {
            bindListeners();
            const modal = ctx.el('searchPaletteModal');
            const input = ctx.el('searchPaletteInput');
            if (!modal) return;
            _lastFocused = document.activeElement;
            _isOpen = true;
            if (typeof initialQuery === 'string') {
                _query = initialQuery;
            }
            if (input) input.value = _query;
            _activeIdx = 0;
            syncFilterButtons();
            renderResults();
            modal.classList.add('open');
            setTimeout(() => input?.focus(), 20);
        }

        function close() {
            const modal = ctx.el('searchPaletteModal');
            if (!modal) return;
            _isOpen = false;
            modal.classList.remove('open');
            if (_lastFocused && typeof _lastFocused.focus === 'function') {
                _lastFocused.focus();
            }
        }

        function isOpen() {
            return _isOpen;
        }

        return { open, close, isOpen };
    }

    window.SearchPalette = { create };
})();
