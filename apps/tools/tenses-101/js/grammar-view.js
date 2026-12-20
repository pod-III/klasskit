/* ============================================================================
   GRAMMAR DIVER — GRAMMAR DICTIONARY VIEW & CATEGORY OVERVIEW CONTROLLER
   Renders structured grammar topic entries (rules, reference tables, highlighted
   examples with TTS/Copy, mistakes, cross-links, quiz) and the all-categories grid.
   Exposes window.GrammarView
   ============================================================================ */
(function () {
    'use strict';

    function create(ctx) {
        let _bound = false;
        const _topicQuizAnswers = {}; // { entryId: { [qIdx]: chosenOptIdx } }

        function bindDelegatedListeners() {
            if (_bound) return;
            _bound = true;

            const grammarStage = ctx.el('grammarStage');
            if (grammarStage) {
                grammarStage.addEventListener('click', (e) => {
                    const relBtn = e.target.closest('button[data-open-entry]');
                    if (relBtn && relBtn.dataset.openEntry) {
                        ctx.openEntry(relBtn.dataset.openEntry);
                        return;
                    }

                    const speakBtn = e.target.closest('button[data-speak-text]');
                    if (speakBtn) {
                        ctx.speakText(speakBtn.dataset.speakText || '');
                        return;
                    }

                    const copyBtn = e.target.closest('button[data-copy-text]');
                    if (copyBtn) {
                        ctx.copyText(copyBtn.dataset.copyText || '', 'Copied example!');
                        return;
                    }

                    const optBtn = e.target.closest('button[data-topic-quiz-opt]');
                    if (optBtn && !optBtn.disabled) {
                        const qIdx = Number(optBtn.dataset.qIdx);
                        const optIdx = Number(optBtn.dataset.topicQuizOpt);
                        answerTopicQuiz(qIdx, optIdx);
                        return;
                    }

                    if (e.target.closest('#grammarQuizResetBtn')) {
                        resetTopicQuiz();
                        return;
                    }

                    if (e.target.closest('#grammarMasterToggleBtn')) {
                        ctx.toggleTopicMastery(ctx.getState().currentEntryId);
                    }
                });

                grammarStage.addEventListener('input', (e) => {
                    if (e.target && e.target.id === 'grammarCustomExampleInput') {
                        ctx.saveCustomExample(ctx.getState().currentEntryId, e.target.value, 'grammarCustomExampleStatus');
                    }
                });
            }

            const overviewStage = ctx.el('overviewStage');
            if (overviewStage) {
                overviewStage.addEventListener('click', (e) => {
                    const cardBtn = e.target.closest('button[data-open-group]');
                    if (cardBtn && cardBtn.dataset.openGroup) {
                        ctx.openGroupFirstEntry(cardBtn.dataset.openGroup);
                        return;
                    }
                    const entryBtn = e.target.closest('button[data-open-entry]');
                    if (entryBtn && entryBtn.dataset.openEntry) {
                        ctx.openEntry(entryBtn.dataset.openEntry);
                    }
                });
            }
        }

        function renderEntry(entry) {
            bindDelegatedListeners();
            const stage = ctx.el('grammarStage');
            if (!stage || !entry) return;

            const gi = ctx.getIndex();
            const esc = gi.escapeHtml;
            const fmt = gi.formatRichText;
            const strip = gi.stripRichText;
            const accent = ctx.getAccent(entry.color);
            const state = ctx.getState();
            const orderIdx = gi.ENTRY_ORDER.indexOf(entry.id) + 1;
            const isMastered = state.masteredTopics.includes(entry.id);
            const related = gi.getRelated(entry.id);
            const savedEx = state.customExamples[entry.id] || '';

            const patternsHtml = entry.patterns.length ? `
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    ${entry.patterns.map((p) => `
                        <div class="p-3 rounded-xl bg-surface-muted border-2 border-line-muted flex flex-col gap-1">
                            <span class="text-[10px] font-black uppercase tracking-wider text-ink-muted">${esc(p.label)}</span>
                            <span class="font-mono text-xs sm:text-sm font-extrabold text-ink select-text">${esc(strip(p.formula))}</span>
                        </div>
                    `).join('')}
                </div>
            ` : '';

            const tableHtml = entry.table ? `
                <div class="gd-ref-table-wrap custom-scrollbar overflow-x-auto">
                    <table class="gd-ref-table w-full border-collapse text-left">
                        <thead>
                            <tr>
                                ${entry.table.headers.map((h) => `<th>${esc(h)}</th>`).join('')}
                            </tr>
                        </thead>
                        <tbody>
                            ${entry.table.rows.map((row) => `
                                <tr>
                                    ${row.map((cell) => `<td>${fmt(cell)}</td>`).join('')}
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            ` : '';

            const structureSection = (patternsHtml || tableHtml) ? `
                <section class="glass-panel p-4 sm:p-5 space-y-3.5">
                    <div class="flex items-center gap-2.5">
                        <div class="w-9 h-9 rounded-xl ${accent.bgSoft} ${accent.text} border-2 border-line flex items-center justify-center flex-shrink-0">
                            <i data-lucide="layout-grid" class="w-4 h-4"></i>
                        </div>
                        <div>
                            <h3 class="font-heading font-bold text-lg uppercase tracking-tight leading-none text-ink">Rules &amp; Reference</h3>
                            <p class="text-[11px] font-bold text-ink-muted mt-0.5">Patterns and quick-scan chart</p>
                        </div>
                    </div>
                    ${patternsHtml}
                    ${tableHtml}
                </section>
            ` : '';

            const examplesHtml = entry.examples.length ? `
                <section class="glass-panel p-4 sm:p-5 space-y-3">
                    <div class="flex items-center gap-2.5">
                        <div class="w-9 h-9 rounded-xl bg-blue/15 text-blue-ink border-2 border-line flex items-center justify-center flex-shrink-0">
                            <i data-lucide="message-square-text" class="w-4 h-4"></i>
                        </div>
                        <div>
                            <h3 class="font-heading font-bold text-lg uppercase tracking-tight leading-none text-ink">Model Examples</h3>
                            <p class="text-[11px] font-bold text-ink-muted mt-0.5">Listen or copy directly for class slides</p>
                        </div>
                    </div>
                    <div class="space-y-2.5">
                        ${entry.examples.map((ex, idx) => {
                            const plain = strip(ex.text);
                            return `
                                <div class="p-3.5 rounded-2xl bg-surface-muted border-2 border-line-muted flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div class="min-w-0 space-y-1">
                                        <p class="font-heading font-bold text-base sm:text-lg leading-snug text-ink select-text">
                                            <span class="text-ink-muted text-xs font-black mr-1.5">${idx + 1}.</span>${fmt(ex.text)}
                                        </p>
                                        ${ex.note ? `<p class="text-xs font-bold text-ink-muted">${esc(ex.note)}</p>` : ''}
                                    </div>
                                    <div class="flex items-center gap-1.5 flex-shrink-0">
                                        <button type="button" data-speak-text="${esc(plain)}" aria-label="Listen to example"
                                            class="btn-chunky bg-card text-blue-ink w-8 h-8 p-0" title="Listen">
                                            <i data-lucide="volume-2" class="w-4 h-4"></i>
                                        </button>
                                        <button type="button" data-copy-text="${esc(plain)}" aria-label="Copy example"
                                            class="btn-chunky bg-card text-orange-ink w-8 h-8 p-0" title="Copy">
                                            <i data-lucide="copy" class="w-3.5 h-3.5"></i>
                                        </button>
                                    </div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                </section>
            ` : '';

            const mistakesHtml = entry.mistakes.map((m) => `
                <div class="p-3.5 rounded-2xl bg-pink/10 border-2 border-pink/40 space-y-1.5">
                    <div class="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-pink-ink">
                        <i data-lucide="triangle-alert" class="w-3.5 h-3.5"></i>
                        <span>Watch Out · Common Mistake</span>
                    </div>
                    <p class="text-xs sm:text-sm font-extrabold text-pink-ink line-through select-text">${esc(m.wrong)}</p>
                    <p class="text-xs sm:text-sm font-extrabold text-green-ink select-text">${esc(m.right)}</p>
                    ${m.tip ? `<p class="text-xs font-bold text-ink-muted leading-snug">${esc(m.tip)}</p>` : ''}
                </div>
            `).join('');

            const relatedHtml = related.length ? `
                <div class="pt-2 border-t-2 border-line-muted/60">
                    <p class="text-[10px] font-black uppercase tracking-widest text-ink-muted mb-2">See Also</p>
                    <div class="flex flex-wrap gap-1.5">
                        ${related.map((r) => `
                            <button type="button" data-open-entry="${esc(r.id)}"
                                class="gd-related-chip">
                                <span>${esc(r.title)}</span>
                                <span class="gd-cefr-mini">${esc(r.cefr)}</span>
                            </button>
                        `).join('')}
                    </div>
                </div>
            ` : '';

            const quizHtml = renderTopicQuizMarkup(entry);

            stage.innerHTML = `
                <section class="glass-panel p-4 sm:p-6 space-y-4">
                    <div class="flex flex-wrap items-start justify-between gap-3">
                        <div class="space-y-2.5 min-w-0 flex-1">
                            <div class="flex flex-wrap items-center gap-2">
                                <span class="px-2.5 py-0.5 rounded-lg text-[11px] font-black uppercase tracking-wider border-2 ${accent.bgSoft} ${accent.text} ${accent.borderSoft}">
                                    ${esc(entry.cat)}
                                </span>
                                <span class="gd-cefr">${esc(entry.cefr)}</span>
                                <span class="px-2 py-0.5 rounded-lg bg-surface-muted border border-line-muted text-[11px] font-black text-ink-muted">
                                    #${orderIdx} of ${gi.TOTAL_COUNT}
                                </span>
                            </div>
                            <h2 id="grammarTitle" class="font-heading font-bold text-2xl sm:text-4xl tracking-tight leading-tight ${accent.text}">
                                ${esc(entry.title)}
                            </h2>
                            <p class="text-sm sm:text-base font-bold text-ink-muted leading-relaxed max-w-3xl">
                                ${fmt(entry.summary)}
                            </p>
                        </div>

                        <button type="button" id="grammarMasterToggleBtn"
                            class="btn-chunky px-3.5 py-2 text-xs font-heading font-bold uppercase tracking-wide gap-1.5 flex-shrink-0 ${isMastered ? 'bg-green text-on-green' : 'bg-card text-ink'}">
                            <i data-lucide="${isMastered ? 'circle-check' : 'bookmark-check'}" class="w-4 h-4"></i>
                            <span>${isMastered ? 'Mastered' : 'Mark Mastered'}</span>
                        </button>
                    </div>

                    ${entry.signals.length ? `
                        <div>
                            <p class="text-[10px] font-black uppercase tracking-widest text-ink-muted mb-2">Key Signals &amp; Clues</p>
                            <div class="flex flex-wrap gap-2">
                                ${entry.signals.map((s) => `<span class="signal-sticker text-ink">${esc(s)}</span>`).join('')}
                            </div>
                        </div>
                    ` : ''}

                    ${relatedHtml}
                </section>

                ${structureSection}
                ${examplesHtml}

                <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    <section class="glass-panel p-4 sm:p-5 flex flex-col gap-4">
                        <div class="flex items-center gap-2.5">
                            <div class="w-9 h-9 rounded-xl bg-orange/15 text-orange-ink border-2 border-line flex items-center justify-center flex-shrink-0">
                                <i data-lucide="lightbulb" class="w-5 h-5"></i>
                            </div>
                            <div>
                                <h3 class="font-heading font-bold text-lg uppercase tracking-tight leading-none text-ink">When to Use</h3>
                                <p class="text-[11px] font-bold text-ink-muted mt-0.5">Classroom rules &amp; learner traps</p>
                            </div>
                        </div>

                        <ul class="space-y-2.5">
                            ${entry.usage.map((u) => `
                                <li class="flex items-start gap-2.5">
                                    <span class="w-5 h-5 rounded-full bg-green/20 text-green-ink flex items-center justify-center flex-none mt-0.5">
                                        <i data-lucide="check" class="w-3 h-3"></i>
                                    </span>
                                    <div class="min-w-0 text-xs sm:text-sm">
                                        <span class="font-extrabold text-ink">${esc(u.title)}:</span>
                                        <span class="font-semibold text-ink-muted"> ${fmt(u.detail)}</span>
                                    </div>
                                </li>
                            `).join('')}
                        </ul>

                        <div class="space-y-2.5">${mistakesHtml}</div>

                        <div class="mt-auto pt-3 border-t-2 border-line-muted/60 space-y-1.5">
                            <div class="flex items-center justify-between gap-2">
                                <label for="grammarCustomExampleInput" class="text-[11px] font-black uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
                                    <i data-lucide="pencil" class="w-3.5 h-3.5 text-blue-ink"></i>
                                    <span>My Class Example</span>
                                </label>
                                <span id="grammarCustomExampleStatus" class="text-[10px] font-extrabold text-ink-muted">${savedEx ? 'Saved in browser' : 'Auto-saves'}</span>
                            </div>
                            <input type="text" id="grammarCustomExampleInput" maxlength="160" value="${esc(savedEx)}"
                                placeholder="Write your own board example for students..."
                                class="w-full px-3 py-2 text-xs sm:text-sm font-bold bg-surface-muted border-2 border-line-muted focus:border-blue rounded-xl text-ink placeholder:text-ink-muted/70 outline-none select-text transition-colors">
                        </div>
                    </section>

                    <section class="glass-panel p-4 sm:p-5 flex flex-col gap-3.5">
                        <div class="flex items-center justify-between gap-2">
                            <div class="flex items-center gap-2.5">
                                <div class="w-9 h-9 rounded-xl bg-pink/15 text-pink-ink border-2 border-line flex items-center justify-center flex-shrink-0">
                                    <i data-lucide="book-open-check" class="w-5 h-5"></i>
                                </div>
                                <div>
                                    <h3 class="font-heading font-bold text-lg uppercase tracking-tight leading-none text-ink">Quick Check</h3>
                                    <p id="grammarQuizScoreLabel" class="text-[11px] font-bold text-ink-muted mt-0.5">${quizHtml.scoreLabel}</p>
                                </div>
                            </div>
                            <button type="button" id="grammarQuizResetBtn"
                                class="btn-chunky bg-card text-ink px-2.5 py-1 text-[10px] font-heading font-bold uppercase tracking-wide gap-1">
                                <i data-lucide="rotate-ccw" class="w-3 h-3"></i>
                                <span>Retry</span>
                            </button>
                        </div>
                        <div id="grammarQuizContainer" class="space-y-3">${quizHtml.cards}</div>
                    </section>
                </div>

                <div class="flex items-center justify-between gap-3 pt-1">
                    <button type="button" data-open-entry="${esc(gi.ENTRY_ORDER[(orderIdx - 2 + gi.TOTAL_COUNT) % gi.TOTAL_COUNT])}"
                        class="btn-chunky bg-card text-ink px-3.5 py-2 text-xs font-heading font-bold uppercase gap-1.5">
                        <i data-lucide="chevron-left" class="w-4 h-4"></i>
                        <span class="hidden sm:inline">Previous Topic</span>
                    </button>
                    <button type="button" data-open-entry="${esc(gi.ENTRY_ORDER[orderIdx % gi.TOTAL_COUNT])}"
                        class="btn-chunky bg-blue text-on-blue px-3.5 py-2 text-xs font-heading font-bold uppercase gap-1.5">
                        <span class="hidden sm:inline">Next Topic</span>
                        <i data-lucide="chevron-right" class="w-4 h-4"></i>
                    </button>
                </div>
            `;

            ctx.refreshIcons(stage);
        }

        function renderTopicQuizMarkup(entry) {
            const esc = ctx.escapeHtml;
            const questions = entry.quiz || [];
            const answers = _topicQuizAnswers[entry.id] || {};
            let correctCount = 0;
            let answeredCount = 0;

            questions.forEach((q, idx) => {
                if (answers[idx] !== undefined) {
                    answeredCount += 1;
                    if (answers[idx] === q.answer) correctCount += 1;
                }
            });

            const scoreLabel = answeredCount === questions.length && questions.length > 0
                ? `Score: ${correctCount} / ${questions.length}`
                : `${correctCount}/${questions.length} right`;

            const cards = questions.map((q, qIdx) => {
                const chosen = answers[qIdx];
                const isAnswered = chosen !== undefined;
                const optsHtml = q.options.map((optText, optIdx) => {
                    let cls = 'quiz-opt-btn';
                    let icon = '';
                    if (isAnswered) {
                        if (optIdx === q.answer) {
                            cls += ' is-correct';
                            icon = '<i data-lucide="circle-check" class="w-4 h-4 text-green-ink flex-none"></i>';
                        } else if (optIdx === chosen) {
                            cls += ' is-wrong';
                            icon = '<i data-lucide="x" class="w-4 h-4 text-pink-ink flex-none"></i>';
                        }
                    }
                    return `
                        <button type="button" data-q-idx="${qIdx}" data-topic-quiz-opt="${optIdx}"
                            class="${cls}" ${isAnswered ? 'disabled' : ''}>
                            <span>${esc(optText)}</span>${icon}
                        </button>
                    `;
                }).join('');

                const expHtml = (isAnswered && q.explanation)
                    ? `<p class="text-xs font-bold leading-snug ${chosen === q.answer ? 'text-green-ink' : 'text-pink-ink'}">${esc(q.explanation)}</p>`
                    : '';

                return `
                    <div class="p-3.5 rounded-2xl bg-surface-muted border-2 border-line-muted space-y-2.5">
                        <p class="text-xs sm:text-sm font-extrabold text-ink leading-snug">${qIdx + 1}. ${esc(q.prompt)}</p>
                        <div class="space-y-1.5">${optsHtml}</div>
                        ${expHtml}
                    </div>
                `;
            }).join('');

            return { scoreLabel, cards };
        }

        function refreshTopicQuizOnly(entry) {
            const container = ctx.el('grammarQuizContainer');
            const labelEl = ctx.el('grammarQuizScoreLabel');
            if (!container || !entry) return;
            const markup = renderTopicQuizMarkup(entry);
            container.innerHTML = markup.cards;
            if (labelEl) labelEl.textContent = markup.scoreLabel;
            ctx.refreshIcons(container);
        }

        function answerTopicQuiz(qIdx, optIdx) {
            const state = ctx.getState();
            const entry = ctx.getIndex().getEntry(state.currentEntryId);
            if (!entry || entry.kind !== 'grammar') return;

            if (!_topicQuizAnswers[entry.id]) _topicQuizAnswers[entry.id] = {};
            _topicQuizAnswers[entry.id][qIdx] = optIdx;

            const allRight = entry.quiz.length > 0 && entry.quiz.every((q, i) => _topicQuizAnswers[entry.id][i] === q.answer);
            if (allRight && !state.quizPassedTopics.includes(entry.id)) {
                state.quizPassedTopics.push(entry.id);
                if (!state.masteredTopics.includes(entry.id)) {
                    state.masteredTopics.push(entry.id);
                }
                ctx.schedulePersist();
                ctx.onMasteryChange(entry.id, true);
                ctx.showToast('Topic quiz passed — marked mastered!', 'success');
            }
            refreshTopicQuizOnly(entry);
        }

        function resetTopicQuiz() {
            const state = ctx.getState();
            const entry = ctx.getIndex().getEntry(state.currentEntryId);
            if (!entry || entry.kind !== 'grammar') return;
            delete _topicQuizAnswers[entry.id];
            refreshTopicQuizOnly(entry);
        }

        function clearQuizProgress() {
            Object.keys(_topicQuizAnswers).forEach((k) => delete _topicQuizAnswers[k]);
        }

        function renderOverview() {
            bindDelegatedListeners();
            const stage = ctx.el('overviewStage');
            if (!stage) return;

            const gi = ctx.getIndex();
            const esc = gi.escapeHtml;
            const state = ctx.getState();
            const masteredTenses = new Set(state.masteredTenses);
            const masteredTopics = new Set(state.masteredTopics);

            const cardsHtml = gi.GROUPS.map((g) => {
                const accent = ctx.getAccent(g.color);
                const range = gi.getCefrRange(g);
                const masteredInGroup = g.keys.reduce((acc, k) => {
                    return acc + ((g.kind === 'tense' ? masteredTenses.has(k) : masteredTopics.has(k)) ? 1 : 0);
                }, 0);
                const pct = g.keys.length ? Math.round((masteredInGroup / g.keys.length) * 100) : 0;
                const sampleEntries = g.keys.slice(0, 3).map((k) => gi.getEntry(k)).filter(Boolean);

                return `
                    <article class="gd-cat-card glass-panel p-4 flex flex-col gap-3">
                        <div class="flex items-start justify-between gap-2">
                            <div class="flex items-center gap-2.5 min-w-0">
                                <span class="w-9 h-9 rounded-xl ${accent.bg} ${accent.on} border-2 border-line flex items-center justify-center flex-shrink-0">
                                    <i data-lucide="${esc(g.icon)}" class="w-4 h-4"></i>
                                </span>
                                <div class="min-w-0">
                                    <h3 class="font-heading font-bold text-base uppercase tracking-tight text-ink leading-tight truncate">${esc(g.label)}</h3>
                                    <p class="text-[11px] font-bold text-ink-muted truncate">${esc(g.subtitle)}</p>
                                </div>
                            </div>
                            ${range ? `<span class="gd-cefr flex-shrink-0">${esc(range)}</span>` : ''}
                        </div>

                        <div class="flex flex-wrap gap-1.5">
                            ${sampleEntries.map((e) => `
                                <button type="button" data-open-entry="${esc(e.id)}"
                                    class="px-2 py-1 rounded-lg bg-surface-muted border border-line-muted hover:border-blue text-[11px] font-bold text-ink transition-colors truncate max-w-full cursor-pointer">
                                    ${esc(e.title)}
                                </button>
                            `).join('')}
                        </div>

                        <div class="mt-auto space-y-2 pt-1">
                            <div class="flex items-center justify-between text-[11px] font-black text-ink-muted">
                                <span>${g.keys.length} topics</span>
                                <span>${masteredInGroup} / ${g.keys.length} mastered</span>
                            </div>
                            <div class="w-full h-1.5 rounded-full bg-surface-muted overflow-hidden">
                                <div class="h-full ${accent.bg} rounded-full transition-all duration-300" style="width:${pct}%"></div>
                            </div>
                            <button type="button" data-open-group="${esc(g.id)}"
                                class="btn-chunky w-full bg-card text-ink py-1.5 text-xs font-heading font-bold uppercase tracking-wide gap-1">
                                <span>Open Category</span>
                                <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i>
                            </button>
                        </div>
                    </article>
                `;
            }).join('');

            stage.innerHTML = `
                <section class="glass-panel p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h2 class="font-heading font-bold text-2xl sm:text-3xl uppercase tracking-tight text-ink leading-none">
                            All Grammar <span class="text-blue-ink">Categories</span>
                        </h2>
                        <p class="text-sm font-bold text-ink-muted mt-1.5">
                            ${gi.TOTAL_COUNT} structured classroom entries across ${gi.GROUPS.length} sections (${gi.TENSE_COUNT} tenses + ${gi.GRAMMAR_COUNT} grammar rules).
                        </p>
                    </div>
                    <span class="px-3 py-1.5 rounded-xl bg-surface-muted border-2 border-line-muted text-xs font-black text-ink-muted flex-shrink-0">
                        Tip: Press Ctrl+K or / to search anything
                    </span>
                </section>
                <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">${cardsHtml}</div>
            `;

            ctx.refreshIcons(stage);
        }

        return {
            renderEntry,
            renderOverview,
            clearQuizProgress
        };
    }

    window.GrammarView = { create };
})();
