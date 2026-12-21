/* ==========================================================================
   KlassKit Custom Prompts Print — Paper Grass / Cut Cards / Large Sheet
   Shared modal + multi-page A4 print renderer matching Crossword & Word Search.
   Usage:
     window.KlassKitPromptsPrint.open({
       title: 'Speaking Race',
       unitLabel: 'Prompt',
       unitLabelPlural: 'Prompts',
       footerNote: 'Path Board Game',
       showTagOptionLabel: 'Show points / action badges',
       items: [{ badge: '#1', tag: '20 pts', tagTone: 'orange', text: '...', answer: '...' }]
     });
   ========================================================================== */
(function () {
    'use strict';

    const STYLE_ID = 'kk-custom-prompts-print-styles';
    const MODAL_ID = 'kk-custom-prompts-modal';
    const SHEET_ID = 'kk-custom-prompts-sheet';

    const SCISSOR_SVG = '<svg class="kk-pp-scissor" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/></svg>';

    const state = {
        style: 'grass', // 'grass' | 'cards' | 'large'
        size: 'lg',     // 'md' | 'lg' | 'xl'
        showNumbers: true,
        showTags: true,
        includeAnswers: false,
        config: null,
        printing: false,
        prevOrient: null
    };

    function escapeHtml(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function ensureStyles() {
        if (document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            #${SHEET_ID} {
                display: none;
            }

            /* Modal controls active states (10-theme semantic tokens) */
            #${MODAL_ID} .kk-pp-opt-btn {
                border: 2px solid var(--border-primary);
                background: var(--bg-tertiary);
                color: var(--text-primary);
                transition: transform 0.12s ease, background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
                cursor: pointer;
            }
            #${MODAL_ID} .kk-pp-opt-btn:hover {
                transform: translateY(-1px);
            }
            #${MODAL_ID} .kk-pp-opt-btn.is-active-blue {
                background: var(--color-blue);
                color: var(--on-blue);
                border-color: var(--border-primary);
                box-shadow: 2px 2px 0 var(--shadow-color);
            }
            #${MODAL_ID} .kk-pp-opt-btn.is-active-green {
                background: var(--color-green);
                color: var(--on-green);
                border-color: var(--border-primary);
                box-shadow: 2px 2px 0 var(--shadow-color);
            }

            @media print {
                html[data-kk-prompts-print="1"],
                html[data-kk-prompts-print="1"] body {
                    display: block !important;
                    width: 100% !important;
                    height: auto !important;
                    min-height: 0 !important;
                    max-height: none !important;
                    overflow: visible !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    background: #ffffff !important;
                    background-image: none !important;
                    -webkit-print-color-adjust: exact !important;
                    print-color-adjust: exact !important;
                }

                html[data-kk-prompts-print="1"] body > :not(#print-area) {
                    display: none !important;
                }

                html[data-kk-prompts-print="1"] #print-area.kk-prompts-print-active {
                    display: block !important;
                    width: 100% !important;
                    max-width: none !important;
                    height: auto !important;
                    min-height: 0 !important;
                    max-height: none !important;
                    margin: 0 !important;
                    padding: 11mm 12mm 13mm !important;
                    overflow: visible !important;
                    box-sizing: border-box !important;
                    background: #ffffff !important;
                    color: #0f172a !important;
                    page-break-after: auto !important;
                    break-after: auto !important;
                }

                html[data-kk-prompts-print="1"] #print-area.kk-prompts-print-active > :not(#${SHEET_ID}) {
                    display: none !important;
                }

                html[data-kk-prompts-print="1"] #${SHEET_ID} {
                    display: block !important;
                    width: 100% !important;
                    color: #0f172a !important;
                    background: #ffffff !important;
                    font-family: 'Nunito', sans-serif !important;
                }

                .kk-pp-banner {
                    display: flex;
                    justify-content: space-between;
                    align-items: flex-end;
                    gap: 12px;
                    border-bottom: 3px solid #0f172a;
                    padding-bottom: 6px;
                    margin-bottom: 10px;
                }
                .kk-pp-title {
                    font-family: 'Fredoka', sans-serif;
                    font-size: 16pt;
                    font-weight: 700;
                    color: #0f172a;
                    margin: 0;
                    line-height: 1.1;
                }
                .kk-pp-sub {
                    font-size: 8.5pt;
                    font-weight: 700;
                    color: #475569;
                    margin: 2px 0 0;
                }
                .kk-pp-count {
                    font-family: 'Fredoka', sans-serif;
                    font-size: 9pt;
                    font-weight: 700;
                    padding: 2px 9px;
                    border: 2px solid #0f172a;
                    border-radius: 999px;
                    background: #f1f5f9;
                    color: #0f172a;
                    white-space: nowrap;
                }

                .kk-pp-meta {
                    display: flex;
                    align-items: center;
                    flex-wrap: wrap;
                    gap: 6px;
                    margin-bottom: 4px;
                }
                .kk-pp-badge {
                    font-family: 'Fredoka', sans-serif;
                    font-weight: 700;
                    font-size: 8.5pt;
                    padding: 1.5px 7px;
                    border-radius: 6px;
                    border: 1.5px solid #0f172a;
                    background: #e0f2fe;
                    color: #0c4a6e;
                }
                .kk-pp-tag {
                    font-family: 'Fredoka', sans-serif;
                    font-size: 8pt;
                    font-weight: 700;
                    padding: 1.5px 7px;
                    border-radius: 999px;
                    border: 1.5px solid #334155;
                    background: #f1f5f9;
                    color: #0f172a;
                    text-transform: uppercase;
                }
                .kk-pp-tag.tone-orange { background: #ffedd5; border-color: #c2410c; color: #9a3412; }
                .kk-pp-tag.tone-pink { background: #ffe4ef; border-color: #be123c; color: #9f1239; }
                .kk-pp-tag.tone-green { background: #dcfce7; border-color: #15803d; color: #166534; }
                .kk-pp-tag.tone-blue { background: #dbeafe; border-color: #1d4ed8; color: #1e40af; }

                .kk-pp-text {
                    font-family: 'Nunito', sans-serif;
                    font-weight: 800;
                    color: #0f172a;
                    line-height: 1.3;
                    word-break: break-word;
                }
                .kk-pp-ans {
                    margin-top: 5px;
                    padding: 2.5px 7px;
                    border-radius: 5px;
                    background: #dcfce7;
                    border: 1.5px solid #15803d;
                    color: #14532d;
                    font-family: 'Nunito', sans-serif;
                    font-size: 9pt;
                    font-weight: 800;
                    display: inline-block;
                }

                /* Text Size Tiers */
                .kk-pp-size-md .kk-pp-text { font-size: 12pt; }
                .kk-pp-size-lg .kk-pp-text { font-size: 15.5pt; }
                .kk-pp-size-xl .kk-pp-text { font-size: 20pt; line-height: 1.25; }
                .kk-pp-size-xl .kk-pp-badge { font-size: 10pt; padding: 2px 9px; }
                .kk-pp-size-xl .kk-pp-tag { font-size: 9pt; }

                /* Style 1: Paper Grass (Left spine + horizontal tear-off strips) */
                .kk-pp-grass-sheet {
                    display: flex;
                    align-items: stretch;
                    border: 2.5px solid #0f172a;
                    border-radius: 8px;
                    overflow: hidden;
                }
                .kk-pp-grass-spine {
                    width: 16mm;
                    flex-shrink: 0;
                    background: #f1f5f9;
                    border-right: 2.5px solid #0f172a;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    padding: 6px 2px;
                }
                .kk-pp-grass-spine span {
                    writing-mode: vertical-rl;
                    transform: rotate(180deg);
                    font-family: 'Fredoka', sans-serif;
                    font-weight: 700;
                    font-size: 11.5pt;
                    text-transform: uppercase;
                    letter-spacing: 0.08em;
                    color: #0f172a;
                }
                .kk-pp-grass-strips {
                    flex: 1;
                    display: flex;
                    flex-direction: column;
                }
                .kk-pp-grass-strip {
                    position: relative;
                    padding: 9px 13px 11px;
                    break-inside: avoid;
                    page-break-inside: avoid;
                }
                .kk-pp-grass-strip:first-child .kk-pp-grass-cut-line {
                    display: none;
                }
                .kk-pp-grass-cut-line {
                    position: relative;
                    border-top: 2px dashed #475569;
                    margin: -9px -13px 9px;
                    height: 0;
                }
                .kk-pp-scissor {
                    width: 14px;
                    height: 14px;
                    color: #475569;
                    background: #ffffff;
                }
                .kk-pp-grass-cut-line .kk-pp-scissor {
                    position: absolute;
                    right: 8px;
                    top: -8px;
                    padding: 0 2px;
                }

                /* Style 2: Cut-Out Cards */
                .kk-pp-cards-grid {
                    display: grid;
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                    gap: 9px;
                }
                html[data-orient="landscape"] .kk-pp-size-md .kk-pp-cards-grid,
                html[data-orient="landscape"] .kk-pp-size-lg .kk-pp-cards-grid {
                    grid-template-columns: repeat(3, minmax(0, 1fr));
                }
                .kk-pp-size-xl .kk-pp-cards-grid {
                    grid-template-columns: 1fr;
                    gap: 10px;
                }
                .kk-pp-cut-card {
                    position: relative;
                    border: 2px dashed #475569;
                    border-radius: 10px;
                    padding: 12px 13px;
                    background: #ffffff;
                    min-height: 28mm;
                    display: flex;
                    flex-direction: column;
                    justify-content: space-between;
                    break-inside: avoid;
                    page-break-inside: avoid;
                }
                .kk-pp-card-scissor {
                    position: absolute;
                    top: -8px;
                    right: 10px;
                    background: #ffffff;
                    padding: 0 3px;
                    display: inline-flex;
                }

                /* Style 3: Large Print Sheet */
                .kk-pp-large-list {
                    display: flex;
                    flex-direction: column;
                    gap: 4px;
                }
                .kk-pp-large-row {
                    padding: 9px 10px;
                    border-bottom: 1.5px dashed #94a3b8;
                    break-inside: avoid;
                    page-break-inside: avoid;
                }
                .kk-pp-large-row:last-child {
                    border-bottom: 0;
                }

                .kk-pp-footer {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-top: 10px;
                    padding-top: 6px;
                    border-top: 1.5px solid #cbd5e1;
                    font-size: 8pt;
                    font-weight: 700;
                    color: #64748b;
                }
                .kk-pp-footer strong {
                    color: #0f172a;
                }
            }
        `;
        document.head.appendChild(style);
    }

    function ensureModal() {
        ensureStyles();
        let modal = document.getElementById(MODAL_ID);
        if (modal) return modal;

        modal = document.createElement('div');
        modal.id = MODAL_ID;
        modal.className = 'no-print hidden fixed inset-0 z-[600] flex items-center justify-center p-4 bg-oled/70 backdrop-blur-sm';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-labelledby', `${MODAL_ID}-title`);
        modal.innerHTML = `
            <div class="bg-card border-4 border-line rounded-3xl p-6 max-w-md w-full shadow-hard space-y-5 animate-pop-in">
                <div class="flex items-center justify-between border-b-2 border-line pb-3">
                    <h2 id="${MODAL_ID}-title" class="font-heading text-xl font-bold text-ink flex items-center gap-2">
                        <i data-lucide="scissors" class="w-5 h-5 text-blue-ink"></i>
                        <span>Print Prompts</span>
                    </h2>
                    <button type="button" data-pp-action="close" aria-label="Close" class="p-1.5 rounded-lg text-ink-muted hover:text-ink">
                        <i data-lucide="x" class="w-5 h-5"></i>
                    </button>
                </div>

                <div class="space-y-2">
                    <label class="text-xs font-bold uppercase tracking-wider text-ink-muted block">Layout Style</label>
                    <div class="grid grid-cols-3 gap-2">
                        <button type="button" data-pp-style="grass" class="kk-pp-opt-btn p-2.5 rounded-xl text-xs font-bold flex flex-col items-center gap-1">
                            <i data-lucide="scissors" class="w-4 h-4"></i>
                            <span>Paper Grass</span>
                        </button>
                        <button type="button" data-pp-style="cards" class="kk-pp-opt-btn p-2.5 rounded-xl text-xs font-bold flex flex-col items-center gap-1">
                            <i data-lucide="layout-grid" class="w-4 h-4"></i>
                            <span>Cut Cards</span>
                        </button>
                        <button type="button" data-pp-style="large" class="kk-pp-opt-btn p-2.5 rounded-xl text-xs font-bold flex flex-col items-center gap-1">
                            <i data-lucide="maximize-2" class="w-4 h-4"></i>
                            <span>Large Sheet</span>
                        </button>
                    </div>
                </div>

                <div class="space-y-2">
                    <label class="text-xs font-bold uppercase tracking-wider text-ink-muted block">Text Size</label>
                    <div class="grid grid-cols-3 gap-2">
                        <button type="button" data-pp-size="md" class="kk-pp-opt-btn py-2 rounded-xl text-xs font-bold">Medium</button>
                        <button type="button" data-pp-size="lg" class="kk-pp-opt-btn py-2 rounded-xl text-xs font-bold">Big</button>
                        <button type="button" data-pp-size="xl" class="kk-pp-opt-btn py-2 rounded-xl text-xs font-bold">Extra Big</button>
                    </div>
                </div>

                <div class="space-y-2 pt-1">
                    <label class="flex items-center gap-2.5 text-sm font-bold text-ink cursor-pointer">
                        <input type="checkbox" id="${MODAL_ID}-numbers" checked class="w-4 h-4 accent-blue rounded">
                        <span>Show number badges (e.g. #1, #2)</span>
                    </label>
                    <label id="${MODAL_ID}-tags-row" class="hidden flex items-center gap-2.5 text-sm font-bold text-ink cursor-pointer">
                        <input type="checkbox" id="${MODAL_ID}-tags" checked class="w-4 h-4 accent-orange rounded">
                        <span id="${MODAL_ID}-tags-label">Show points / action badges</span>
                    </label>
                    <label id="${MODAL_ID}-answers-row" class="hidden flex items-center gap-2.5 text-sm font-bold text-ink cursor-pointer">
                        <input type="checkbox" id="${MODAL_ID}-answers" class="w-4 h-4 accent-pink rounded">
                        <span>Include answers (Teacher reference)</span>
                    </label>
                    <p id="${MODAL_ID}-summary" class="text-[11px] font-bold text-ink-muted pt-1"></p>
                </div>

                <div class="flex gap-2 pt-2">
                    <button type="button" data-pp-action="close" class="flex-1 btn-chunky bg-surface-muted text-ink py-2.5 rounded-xl text-sm">Cancel</button>
                    <button type="button" data-pp-action="print" class="flex-1 btn-chunky bg-blue text-on-blue py-2.5 rounded-xl text-sm flex items-center justify-center gap-1.5">
                        <i data-lucide="printer" class="w-4 h-4"></i>
                        <span>Print Prompts</span>
                    </button>
                </div>
            </div>
        `;

        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                close();
                return;
            }
            const styleBtn = e.target.closest('[data-pp-style]');
            if (styleBtn) {
                state.style = styleBtn.getAttribute('data-pp-style');
                syncModalUI();
                return;
            }
            const sizeBtn = e.target.closest('[data-pp-size]');
            if (sizeBtn) {
                state.size = sizeBtn.getAttribute('data-pp-size');
                syncModalUI();
                return;
            }
            const actionBtn = e.target.closest('[data-pp-action]');
            if (actionBtn) {
                const action = actionBtn.getAttribute('data-pp-action');
                if (action === 'close') close();
                else if (action === 'print') executePrint();
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
                close();
            }
        });

        document.body.appendChild(modal);
        window.lucide?.createIcons?.({ root: modal });
        return modal;
    }

    function syncModalUI() {
        const modal = document.getElementById(MODAL_ID);
        if (!modal) return;
        modal.querySelectorAll('[data-pp-style]').forEach((btn) => {
            btn.classList.toggle('is-active-blue', btn.getAttribute('data-pp-style') === state.style);
        });
        modal.querySelectorAll('[data-pp-size]').forEach((btn) => {
            btn.classList.toggle('is-active-green', btn.getAttribute('data-pp-size') === state.size);
        });
    }

    function renderSheet(config) {
        const printArea = document.getElementById('print-area');
        if (!printArea) return false;

        let sheet = document.getElementById(SHEET_ID);
        if (!sheet) {
            sheet = document.createElement('div');
            sheet.id = SHEET_ID;
            printArea.appendChild(sheet);
        }

        const items = Array.isArray(config.items) ? config.items.filter((it) => it && String(it.text || '').trim()) : [];
        if (!items.length) return false;

        const baseTitle = String(config.title || 'Board Game').trim() || 'Board Game';
        const unitPlural = config.unitLabelPlural || 'Prompts';
        const footerNote = config.footerNote || baseTitle;

        const buildBody = (item, idx) => {
            const badgeText = item.badge || `#${idx + 1}`;
            const numHtml = state.showNumbers ? `<span class="kk-pp-badge">${escapeHtml(badgeText)}</span>` : '';
            const toneClass = item.tagTone ? ` tone-${item.tagTone}` : '';
            const tagHtml = (state.showTags && item.tag) ? `<span class="kk-pp-tag${toneClass}">${escapeHtml(item.tag)}</span>` : '';
            const metaHtml = (numHtml || tagHtml) ? `<div class="kk-pp-meta">${numHtml}${tagHtml}</div>` : '';
            const ansHtml = (state.includeAnswers && item.answer) ? `<div class="kk-pp-ans">Answer: ${escapeHtml(item.answer)}</div>` : '';
            return `<div>${metaHtml}<div class="kk-pp-text">${escapeHtml(item.text)}</div></div>${ansHtml}`;
        };

        let inner = '';
        if (state.style === 'grass') {
            inner = `
                <div class="kk-pp-banner">
                    <div>
                        <h2 class="kk-pp-title">${escapeHtml(baseTitle)} — Cut-Out ${escapeHtml(unitPlural)} Strips</h2>
                        <p class="kk-pp-sub">Cut along the dashed lines from the right edge toward the spine like paper grass, or snip strips loose!</p>
                    </div>
                    <span class="kk-pp-count">${items.length} ${escapeHtml(unitPlural)}</span>
                </div>
                <div class="kk-pp-grass-sheet">
                    <div class="kk-pp-grass-spine"><span>${escapeHtml(baseTitle)}</span></div>
                    <div class="kk-pp-grass-strips">
                        ${items.map((item, idx) => `
                            <div class="kk-pp-grass-strip">
                                <div class="kk-pp-grass-cut-line">${SCISSOR_SVG}</div>
                                <div>${buildBody(item, idx)}</div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
        } else if (state.style === 'cards') {
            inner = `
                <div class="kk-pp-banner">
                    <div>
                        <h2 class="kk-pp-title">${escapeHtml(baseTitle)} — Cut-Out ${escapeHtml(unitPlural)} Cards</h2>
                        <p class="kk-pp-sub">Cut along the dashed borders to make individual prompt cards for pairs, teams, or stations.</p>
                    </div>
                    <span class="kk-pp-count">${items.length} Cards</span>
                </div>
                <div class="kk-pp-cards-grid">
                    ${items.map((item, idx) => `
                        <div class="kk-pp-cut-card">
                            <span class="kk-pp-card-scissor">${SCISSOR_SVG}</span>
                            ${buildBody(item, idx)}
                        </div>
                    `).join('')}
                </div>
            `;
        } else {
            inner = `
                <div class="kk-pp-banner">
                    <div>
                        <h2 class="kk-pp-title">${escapeHtml(baseTitle)} — Large Print ${escapeHtml(unitPlural)}</h2>
                        <p class="kk-pp-sub">Enlarged prompt sheet for easy classroom reading.</p>
                    </div>
                    <span class="kk-pp-count">${items.length} ${escapeHtml(unitPlural)}</span>
                </div>
                <div class="kk-pp-large-list">
                    ${items.map((item, idx) => `
                        <div class="kk-pp-large-row">${buildBody(item, idx)}</div>
                    `).join('')}
                </div>
            `;
        }

        sheet.className = `kk-pp-wrap kk-pp-style-${state.style} kk-pp-size-${state.size}`;
        sheet.innerHTML = `${inner}<div class="kk-pp-footer"><span>${escapeHtml(footerNote)}</span><span>Made with <strong>KlassKit</strong></span></div>`;
        return true;
    }

    function cleanupPrintMode() {
        if (!state.printing) return;
        state.printing = false;
        document.documentElement.removeAttribute('data-kk-prompts-print');
        const printArea = document.getElementById('print-area');
        if (printArea) printArea.classList.remove('kk-prompts-print-active');
    }

    function executePrint() {
        const cfg = state.config;
        if (!cfg) return;

        const numBox = document.getElementById(`${MODAL_ID}-numbers`);
        const tagBox = document.getElementById(`${MODAL_ID}-tags`);
        const ansBox = document.getElementById(`${MODAL_ID}-answers`);
        state.showNumbers = numBox ? numBox.checked : true;
        state.showTags = tagBox ? tagBox.checked : true;
        state.includeAnswers = ansBox ? ansBox.checked : false;

        if (!renderSheet(cfg)) {
            window.showToast?.('Add at least one prompt before printing!', 'warning');
            return;
        }

        close();
        state.printing = true;
        document.documentElement.setAttribute('data-kk-prompts-print', '1');
        const printArea = document.getElementById('print-area');
        if (printArea) printArea.classList.add('kk-prompts-print-active');

        setTimeout(() => {
            window.print();
        }, 60);
    }

    function open(config) {
        const items = Array.isArray(config?.items) ? config.items.filter((it) => it && String(it.text || '').trim()) : [];
        if (!items.length) {
            window.showToast?.('Add at least one prompt first!', 'warning');
            return;
        }
        state.config = { ...config, items };
        const modal = ensureModal();

        const hasTags = items.some((it) => Boolean(String(it.tag || '').trim()));
        const hasAnswers = items.some((it) => Boolean(String(it.answer || '').trim()));
        const tagsRow = document.getElementById(`${MODAL_ID}-tags-row`);
        const tagsLabel = document.getElementById(`${MODAL_ID}-tags-label`);
        const ansRow = document.getElementById(`${MODAL_ID}-answers-row`);
        const summary = document.getElementById(`${MODAL_ID}-summary`);
        const titleSpan = document.querySelector(`#${MODAL_ID}-title span`);

        if (titleSpan) titleSpan.textContent = config.modalTitle || 'Custom Prompts Print';
        if (tagsRow) tagsRow.classList.toggle('hidden', !hasTags);
        if (tagsLabel && config.showTagOptionLabel) tagsLabel.textContent = config.showTagOptionLabel;
        if (ansRow) ansRow.classList.toggle('hidden', !hasAnswers);
        if (!hasAnswers) {
            state.includeAnswers = false;
            const ansBox = document.getElementById(`${MODAL_ID}-answers`);
            if (ansBox) ansBox.checked = false;
        }
        if (summary) {
            const unitPlural = config.unitLabelPlural || 'Prompts';
            summary.textContent = `${items.length} ${unitPlural.toLowerCase()} ready to print.`;
        }

        syncModalUI();
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }

    function close() {
        const modal = document.getElementById(MODAL_ID);
        if (!modal) return;
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }

    window.addEventListener('afterprint', cleanupPrintMode);

    window.KlassKitPromptsPrint = {
        open,
        close,
        cleanup: cleanupPrintMode
    };
})();
