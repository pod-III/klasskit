/* ============================================================================
   GRAMMAR DIVER — VERB LIBRARY & WORD BANK CONTROLLER
   Single normalized verb helper, type filters (All/Irregular/Regular/Stative),
   debounced search, CSV export, bulk paste import & JSON backup.
   Exposes window.LibraryBank
   ============================================================================ */
(function () {
    'use strict';

    let _verbIdSeq = 0;

    function slugifyVerbId(base) {
        const slug = String(base || '')
            .trim()
            .replace(/[^a-z0-9]+/gi, '-')
            .replace(/^-|-$/g, '')
            .toLowerCase();
        _verbIdSeq += 1;
        return `custom-${slug || 'verb'}-${Date.now().toString(36)}-${_verbIdSeq.toString(36)}`;
    }

    function sanitizeVerbId(rawId, fallbackBase) {
        const raw = typeof rawId === 'string' ? rawId.trim() : '';
        if (/^[a-zA-Z0-9_-]{1,64}$/.test(raw)) return raw;
        return slugifyVerbId(fallbackBase || 'verb');
    }

    /**
     * Single source of truth for normalizing custom verb objects across
     * persistence load, form save, bulk paste import, and JSON backup import.
     */
    function normalizeVerbEntry(raw, td, options = {}) {
        if (!raw || typeof raw.base !== 'string' || typeof raw.v2 !== 'string' || typeof raw.v3 !== 'string') {
            return null;
        }
        const base = raw.base.trim();
        const v2 = raw.v2.trim();
        const v3 = raw.v3.trim();
        if (!base || !v2 || !v3) return null;

        const v1s = (typeof raw.v1s === 'string' && raw.v1s.trim())
            ? raw.v1s.trim()
            : td.thirdPersonSingular(base);
        const ving = (typeof raw.ving === 'string' && raw.ving.trim())
            ? raw.ving.trim()
            : td.presentParticiple(base);
        const obj = typeof raw.obj === 'string' ? raw.obj.trim() : '';
        const type = (typeof td.isRegularVerb === 'function'
            ? td.isRegularVerb(base, v2, v3)
            : (/(?:ed)$/.test(v2) && v2 === v3)) ? 'regular' : 'irregular';
        const stative = typeof td.isStativeVerb === 'function' ? td.isStativeVerb(base) : false;

        return {
            id: options.forceId || sanitizeVerbId(raw.id, base),
            label: (typeof raw.label === 'string' && raw.label.trim())
                ? raw.label.trim()
                : `${base}${obj ? ` ${obj}` : ''}`,
            base,
            v1s,
            v2,
            v3,
            ving,
            obj,
            type,
            stative,
            category: (typeof raw.category === 'string' && raw.category.trim()) ? raw.category.trim() : 'Custom',
            _search: `${base} ${v2} ${v3} ${v1s} ${ving} ${type}${stative ? ' stative' : ''}`.toLowerCase()
        };
    }

    function create(ctx) {
        let _bound = false;
        let _libSearchTimer = null;

        function bindListeners() {
            if (_bound) return;
            _bound = true;

            const librarySearchEl = ctx.el('librarySearchInput');
            if (librarySearchEl) {
                librarySearchEl.addEventListener('input', () => {
                    clearTimeout(_libSearchTimer);
                    _libSearchTimer = setTimeout(() => {
                        ctx.getState().libraryQuery = librarySearchEl.value || '';
                        renderLibrary();
                    }, 100);
                });
            }

            const filterBar = ctx.el('libraryTypeFilters');
            if (filterBar) {
                filterBar.addEventListener('click', (e) => {
                    const btn = e.target.closest('button[data-verb-filter]');
                    if (!btn) return;
                    const next = btn.dataset.verbFilter || 'all';
                    const state = ctx.getState();
                    if (state.libraryTypeFilter === next) return;
                    state.libraryTypeFilter = next;
                    ctx.schedulePersist();
                    syncFilterPills();
                    renderLibrary();
                });
            }

            const bankSearchEl = ctx.el('wordBankSearchInput');
            if (bankSearchEl) {
                bankSearchEl.addEventListener('input', () => {
                    ctx.getState().wordBankQuery = bankSearchEl.value || '';
                    renderWordBank();
                });
            }

            const bankFileEl = ctx.el('wordBankFileInput');
            if (bankFileEl) {
                bankFileEl.addEventListener('change', () => importWordBank(bankFileEl));
            }

            const wordBankListEl = ctx.el('wordBankList');
            if (wordBankListEl) {
                wordBankListEl.addEventListener('click', (e) => {
                    const btn = e.target.closest('button[data-bank-action]');
                    if (!btn) return;
                    const id = btn.dataset.verbId;
                    if (!id) return;
                    if (btn.dataset.bankAction === 'edit') editWordBankVerb(id);
                    else if (btn.dataset.bankAction === 'delete') deleteWordBankVerb(id);
                });
            }
        }

        function syncFilterPills() {
            const active = ctx.getState().libraryTypeFilter || 'all';
            const bar = ctx.el('libraryTypeFilters');
            if (!bar) return;
            bar.querySelectorAll('button[data-verb-filter]').forEach((btn) => {
                btn.classList.toggle('is-active-blue', btn.dataset.verbFilter === active);
            });
        }

        function notifyVerbsChanged() {
            const td = ctx.getTenseData();
            if (typeof td.invalidateVerbCache === 'function') td.invalidateVerbCache();
            ctx.getIndex().invalidateVerbs();
            ctx.schedulePersist();
            renderWordBank();
            renderLibrary();
            ctx.onVerbsChanged();
        }

        function renderLibrary() {
            bindListeners();
            syncFilterPills();
            const listEl = ctx.el('libraryVerbList');
            if (!listEl) return;

            const state = ctx.getState();
            const esc = ctx.escapeHtml;
            const td = ctx.getTenseData();
            const verbs = td.getAllVerbs(state.customVerbs);
            const q = (state.libraryQuery || '').trim().toLowerCase();
            const typeFilter = state.libraryTypeFilter || 'all';

            const filtered = [];
            for (let i = 0; i < verbs.length; i += 1) {
                const v = verbs[i];
                if (typeFilter === 'stative' && !v.stative) continue;
                if ((typeFilter === 'irregular' || typeFilter === 'regular') && v.type !== typeFilter) continue;
                const hay = v._search || `${v.base} ${v.v2} ${v.v3} ${v.v1s} ${v.ving}`.toLowerCase();
                if (q && !hay.includes(q)) continue;
                filtered.push(v);
            }

            const column = state.librarySortColumn || 'base';
            const direction = state.librarySortDirection === 'desc' ? -1 : 1;
            filtered.sort((a, b) =>
                String(a[column] || '').localeCompare(String(b[column] || ''), undefined, { sensitivity: 'base', numeric: true }) * direction
            );
            state.visibleLibraryVerbs = filtered;

            const countEl = ctx.el('libraryVerbCount');
            if (countEl) countEl.textContent = `${filtered.length} verb${filtered.length === 1 ? '' : 's'}`;

            ['Base', 'V2', 'V3'].forEach((key) => {
                const columnKey = key === 'Base' ? 'base' : key.toLowerCase();
                const icon = ctx.el(`sortIcon${key}`);
                if (icon) {
                    icon.textContent = state.librarySortColumn === columnKey
                        ? (state.librarySortDirection === 'asc' ? '↑' : '↓')
                        : '↕';
                }
            });

            if (!filtered.length) {
                listEl.innerHTML = '<tr><td colspan="6" class="px-3 py-8 text-center text-sm font-bold text-ink-muted">No verbs match your filter.</td></tr>';
                return;
            }

            listEl.innerHTML = filtered.map((v) => {
                const badgeClass = v.stative
                    ? 'bg-orange/15 text-orange-ink border-orange/40'
                    : (v.type === 'regular'
                        ? 'bg-green/15 text-green-ink border-green/40'
                        : 'bg-pink/15 text-pink-ink border-pink/40');
                const badgeText = v.stative ? 'Stative' : (v.type === 'regular' ? 'Regular' : 'Irregular');
                return `
                    <tr class="verb-table-row">
                        <td><span class="verb-cell-primary">${esc(v.base)}</span></td>
                        <td><span class="verb-cell-past">${esc(v.v2)}</span></td>
                        <td><span class="verb-cell-participle">${esc(v.v3)}</span></td>
                        <td class="hidden sm:table-cell font-bold text-ink-muted">${esc(v.ving || '')}</td>
                        <td class="hidden md:table-cell font-bold text-ink-muted">${esc(v.v1s || '')}</td>
                        <td class="hidden sm:table-cell">
                            <span class="inline-flex px-2 py-0.5 rounded-md border text-[10px] font-black uppercase tracking-wider ${badgeClass}">${badgeText}</span>
                        </td>
                    </tr>
                `;
            }).join('');
        }

        function sortVerbTable(column) {
            if (!['base', 'v2', 'v3'].includes(column)) return;
            const state = ctx.getState();
            if (state.librarySortColumn === column) {
                state.librarySortDirection = state.librarySortDirection === 'asc' ? 'desc' : 'asc';
            } else {
                state.librarySortColumn = column;
                state.librarySortDirection = 'asc';
            }
            ctx.schedulePersist();
            renderLibrary();
        }

        function filterToVerb(query) {
            const state = ctx.getState();
            state.libraryQuery = String(query || '');
            state.libraryTypeFilter = 'all';
            const input = ctx.el('librarySearchInput');
            if (input) input.value = state.libraryQuery;
            renderLibrary();
        }

        async function copyVerbTable() {
            const rows = ctx.getState().visibleLibraryVerbs || [];
            const text = [
                'Verb 1 / Infinitive\tVerb 2 / Past\tVerb 3 / Past Participle\tV-ing\t3rd Sg (-s/-es)\tType',
                ...rows.map((v) => `${v.base}\t${v.v2}\t${v.v3}\t${v.ving || ''}\t${v.v1s || ''}\t${v.stative ? 'stative' : v.type}`)
            ].join('\n');
            await ctx.copyText(text, 'Verb table copied!');
        }

        function exportVerbTable() {
            const rows = ctx.getState().visibleLibraryVerbs || [];
            const csvCell = (value) => {
                const text = String(value ?? '');
                return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
            };
            const csv = [
                ['Verb 1 / Infinitive', 'Verb 2 / Past', 'Verb 3 / Past Participle', 'V-ing', '3rd Sg', 'Type'],
                ...rows.map((v) => [v.base, v.v2, v.v3, v.ving || '', v.v1s || '', v.stative ? 'stative' : v.type])
            ].map((row) => row.map(csvCell).join(',')).join('\n');

            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = 'grammar-diver-verbs.csv';
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 100);
            ctx.showToast('CSV downloaded!', 'success');
        }

        function resetVerbForm() {
            ctx.getState().editingVerbId = null;
            const idEl = ctx.el('wordBankId');
            if (idEl) idEl.value = '';
            ctx.el('wordBankForm')?.reset();
        }

        function saveWordBankVerb(event) {
            if (event) event.preventDefault();
            const base = ctx.el('wordBase')?.value.trim();
            const v2 = ctx.el('wordV2')?.value.trim();
            const v3 = ctx.el('wordV3')?.value.trim();
            const id = ctx.el('wordBankId')?.value;

            if (!base || !v2 || !v3) {
                ctx.showToast('Please enter Verb 1, Verb 2, and Verb 3', 'warning');
                return;
            }

            const td = ctx.getTenseData();
            const verb = normalizeVerbEntry({ id, base, v2, v3 }, td, { forceId: id || slugifyVerbId(base) });
            if (!verb) return;

            const state = ctx.getState();
            const index = state.customVerbs.findIndex((v) => v.id === verb.id);
            if (index >= 0) state.customVerbs[index] = verb;
            else state.customVerbs.unshift(verb);

            state.labVerb = verb.id;
            resetVerbForm();
            notifyVerbsChanged();
            ctx.showToast(index >= 0 ? 'Verb updated!' : 'Verb saved to Word Bank!', 'success');
        }

        function editWordBankVerb(id) {
            const verb = ctx.getState().customVerbs.find((v) => v.id === id);
            if (!verb) return;
            ctx.getState().editingVerbId = id;
            const idEl = ctx.el('wordBankId');
            const bEl = ctx.el('wordBase');
            const v2El = ctx.el('wordV2');
            const v3El = ctx.el('wordV3');
            if (idEl) idEl.value = verb.id;
            if (bEl) bEl.value = verb.base;
            if (v2El) v2El.value = verb.v2;
            if (v3El) v3El.value = verb.v3;
            bEl?.focus();
        }

        async function deleteWordBankVerb(id) {
            const state = ctx.getState();
            const target = state.customVerbs.find((v) => v.id === id);
            if (!target) return;

            const ok = await ctx.showConfirmModal(
                'Remove Custom Verb?',
                `Remove "${target.base}" from your Word Bank?`,
                'Remove'
            );
            if (!ok) return;

            state.customVerbs = state.customVerbs.filter((v) => v.id !== id);
            if (state.labVerb === id) state.labVerb = 'play';
            notifyVerbsChanged();
            ctx.showToast('Custom verb removed', 'info');
        }

        function importBulkVerbs() {
            const input = ctx.el('bulkVerbInput');
            const text = input?.value || '';
            if (!text.trim()) {
                ctx.showToast('Paste at least one verb line first', 'warning');
                input?.focus();
                return;
            }

            const td = ctx.getTenseData();
            const state = ctx.getState();
            const byBase = new Map(state.customVerbs.map((v, idx) => [v.base.toLowerCase(), idx]));
            let imported = 0;
            let skipped = 0;

            text.split(/\r?\n/).forEach((line) => {
                const trimmed = line.trim();
                if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('#')) return;

                const normalized = trimmed
                    .replace(/^\d{1,3}\s*[.),]\s*/, '')
                    .replace(/^\d{1,3}\s+/, '');
                const delim = normalized.includes('\t') ? '\t' : (normalized.includes('|') ? '|' : ',');
                const parts = normalized.split(delim).map((p) => p.trim()).filter(Boolean);
                if (parts.length < 3) {
                    skipped += 1;
                    return;
                }

                const [base, v2, v3] = parts;
                if (/^(verb\s*1|infinitive)$/i.test(base) && /^(verb\s*2|past)$/i.test(v2)) return;

                const verb = normalizeVerbEntry({ base, v2, v3 }, td, { forceId: slugifyVerbId(base) });
                if (!verb) {
                    skipped += 1;
                    return;
                }

                const low = base.toLowerCase();
                if (byBase.has(low)) {
                    const existingIdx = byBase.get(low);
                    state.customVerbs[existingIdx] = { ...state.customVerbs[existingIdx], ...verb, id: state.customVerbs[existingIdx].id };
                } else {
                    state.customVerbs.unshift(verb);
                    byBase.clear();
                    state.customVerbs.forEach((item, idx) => byBase.set(item.base.toLowerCase(), idx));
                }
                imported += 1;
            });

            if (input) input.value = '';
            if (imported) {
                notifyVerbsChanged();
                ctx.showToast(`${imported} verb${imported === 1 ? '' : 's'} imported${skipped ? ` · ${skipped} skipped` : ''}`, 'success');
            } else {
                ctx.showToast(skipped ? 'Check your lines: use Verb 1, Verb 2, Verb 3' : 'No verbs found', 'warning');
            }
        }

        function renderWordBank() {
            bindListeners();
            const listEl = ctx.el('wordBankList');
            if (!listEl) return;

            const esc = ctx.escapeHtml;
            const state = ctx.getState();
            const q = (state.wordBankQuery || '').trim().toLowerCase();
            const filtered = state.customVerbs.filter((v) =>
                !q || (v._search || `${v.base} ${v.v2} ${v.v3}`).toLowerCase().includes(q)
            );

            const countEl = ctx.el('wordBankCount');
            if (countEl) {
                countEl.textContent = `${state.customVerbs.length} custom verb${state.customVerbs.length === 1 ? '' : 's'}`;
            }

            if (!filtered.length) {
                listEl.innerHTML = '<p class="p-4 rounded-xl border-2 border-dashed border-line-muted text-sm font-bold text-ink-muted text-center">No custom verbs saved yet.</p>';
                return;
            }

            listEl.innerHTML = filtered.map((v) => `
                <div class="word-bank-card">
                    <div class="min-w-0">
                        <span class="font-heading font-bold text-sm text-ink">${esc(v.base)}</span>
                        <p class="text-[11px] font-bold text-ink-muted truncate">${esc(v.v2)} · ${esc(v.v3)}</p>
                    </div>
                    <div class="flex items-center gap-1.5 flex-none">
                        <button type="button" data-bank-action="edit" data-verb-id="${esc(v.id)}" class="btn-chunky bg-card text-blue-ink w-8 h-8 p-0" title="Edit verb">
                            <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                        </button>
                        <button type="button" data-bank-action="delete" data-verb-id="${esc(v.id)}" class="btn-chunky bg-pink text-on-pink w-8 h-8 p-0" title="Remove verb">
                            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                        </button>
                    </div>
                </div>
            `).join('');
            ctx.refreshIcons(listEl);
        }

        function exportWordBank() {
            const blob = new Blob([JSON.stringify(ctx.getState().customVerbs, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = 'grammar-diver-word-bank.json';
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 100);
            ctx.showToast('Backup saved!', 'success');
        }

        function triggerWordBankImport() {
            ctx.el('wordBankFileInput')?.click();
        }

        async function importWordBank(input) {
            const file = input?.files?.[0];
            if (!file) return;
            try {
                const parsed = JSON.parse(await file.text());
                if (!Array.isArray(parsed)) throw new Error('Invalid backup format');
                const td = ctx.getTenseData();
                const state = ctx.getState();
                const byId = new Map(state.customVerbs.map((v, idx) => [v.id, idx]));
                let count = 0;

                parsed.forEach((raw) => {
                    const clean = normalizeVerbEntry(raw, td);
                    if (!clean) return;
                    if (byId.has(clean.id)) {
                        state.customVerbs[byId.get(clean.id)] = clean;
                    } else {
                        state.customVerbs.unshift(clean);
                        byId.clear();
                        state.customVerbs.forEach((item, idx) => byId.set(item.id, idx));
                    }
                    count += 1;
                });

                notifyVerbsChanged();
                ctx.showToast(`${count} verb${count === 1 ? '' : 's'} loaded from backup!`, 'success');
            } catch (e) {
                console.warn('Word bank backup import failed:', e);
                ctx.showToast('Could not read that backup file', 'warning');
            } finally {
                input.value = '';
            }
        }

        return {
            renderLibrary,
            sortVerbTable,
            filterToVerb,
            copyVerbTable,
            exportVerbTable,
            resetVerbForm,
            saveWordBankVerb,
            editWordBankVerb,
            deleteWordBankVerb,
            importBulkVerbs,
            renderWordBank,
            exportWordBank,
            triggerWordBankImport,
            importWordBank
        };
    }

    window.LibraryBank = { create, normalizeVerbEntry, sanitizeVerbId, slugifyVerbId };
})();
