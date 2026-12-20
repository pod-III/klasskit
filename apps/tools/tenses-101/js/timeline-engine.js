/* ============================================================================
   GRAMMAR DIVER — TIMELINE EXPLORER & BUILDER ENGINE
   Reusable animated timeline renderer + interactive drag/resize builder.
   Exposes window.TimelineEngine
   ============================================================================ */
(function () {
    'use strict';

    const TOOL_LABELS = {
        pin: 'Event Pin',
        range: 'Duration Range',
        arrow: 'Result Arrow',
        marker: 'Time Marker'
    };

    const TONE_CLASSES = {
        green: 'text-green-ink',
        pink: 'text-pink-ink',
        blue: 'text-blue-ink',
        orange: 'text-orange-ink',
        muted: 'text-ink-muted'
    };

    function create(ctx) {
        const builder = {
            tool: null,
            items: [],
            undoStack: [],
            selectedIdx: -1,
            showSolution: false
        };

        let _cachedBuilderNodes = [];

        function getTense(key) {
            const td = ctx.getTenseData();
            return td.TENSES?.[key] || null;
        }

        function drawTimeline(layerEl, items, colorKey, options = {}) {
            if (!layerEl) return [];
            layerEl.innerHTML = '';

            const accent = ctx.getAccent(colorKey);
            const esc = ctx.escapeHtml;
            const isBuilder = Boolean(options.builder);
            const isGhostSolution = Boolean(options.ghostSolution);
            const isMini = Boolean(options.mini);
            const animate = options.animate !== false;
            const selectedIdx = typeof options.selectedIdx === 'number' ? options.selectedIdx : -1;

            const frag = document.createDocumentFragment();
            const created = [];

            for (let index = 0; index < items.length; index += 1) {
                const item = items[index];
                const isSpan = item.type === 'range' || item.type === 'arrow';
                const el = document.createElement('div');
                el.className = [
                    't-item',
                    isSpan ? 't-item-span' : 't-item-point',
                    isGhostSolution ? 'is-ghost-solution' : '',
                    isBuilder ? 'is-builder-item' : '',
                    (isBuilder && index === selectedIdx) ? 'is-selected' : '',
                    !animate ? 'is-entered' : ''
                ].filter(Boolean).join(' ');

                el.style.left = `${item.l}%`;
                el.style.top = `${item.y || 52}%`;
                if (isSpan) el.style.width = `${item.w || 18}%`;
                if (animate) el.style.transitionDelay = `${index * 65}ms`;

                const labelClass = item.labelPos === 'bottom' ? 't-label-bottom' : 't-label-top';
                const labelHtml = item.label
                    ? `<span class="t-label-pill ${labelClass}">${esc(item.label)}</span>`
                    : '';

                if (item.type === 'pin') {
                    const iconInner = item.cross
                        ? '<i data-lucide="x" class="w-4 h-4"></i>'
                        : `<i data-lucide="map-pin" class="${isMini ? 'w-3 h-3' : 'w-4 h-4'}"></i>`;
                    el.innerHTML = `
                        <div class="relative flex flex-col items-center">
                            <div class="t-visual-core t-pin-head ${accent.bg} ${accent.on} ${item.ghost ? 'is-ghost' : ''}">
                                ${iconInner}
                            </div>
                            ${labelHtml}
                        </div>
                    `;
                } else if (item.type === 'range') {
                    el.innerHTML = `
                        <div class="relative w-full">
                            <div class="t-visual-core t-range-bar ${accent.bg} ${item.active ? 'is-active' : ''} ${item.ghost ? 'is-ghost' : ''}"></div>
                            ${labelHtml}
                        </div>
                    `;
                } else if (item.type === 'arrow') {
                    el.innerHTML = `
                        <div class="relative w-full">
                            <div class="t-visual-core t-arrow-line">
                                <div class="t-arrow-shaft ${item.dashed ? 'is-dashed' : ''}"></div>
                                <div class="t-arrow-head"></div>
                            </div>
                            ${labelHtml}
                        </div>
                    `;
                } else if (item.type === 'marker') {
                    el.innerHTML = `
                        <div class="relative flex flex-col items-center">
                            <div class="t-visual-core t-marker-stick"></div>
                            ${labelHtml}
                        </div>
                    `;
                }

                if (isBuilder) {
                    el.dataset.builderIdx = String(index);
                    attachBuilderItemDrag(el, index);
                }

                frag.appendChild(el);
                created.push(el);
            }

            layerEl.appendChild(frag);
            ctx.refreshIcons(layerEl);

            if (animate && created.length) {
                const trigger = () => {
                    for (let i = 0; i < created.length; i += 1) {
                        created[i].classList.add('is-entered');
                    }
                };
                if (typeof requestAnimationFrame === 'function') requestAnimationFrame(trigger);
                else trigger();
            }

            return created;
        }

        function setStageMode(mode) {
            const state = ctx.getState();
            const next = mode === 'builder' ? 'builder' : 'explore';
            state.stageMode = next;
            state.stepRevealCount = null;

            const isBuilder = next === 'builder';
            ctx.el('modeExploreBtn')?.classList.toggle('is-active-blue', !isBuilder);
            ctx.el('modeBuilderBtn')?.classList.toggle('is-active-orange', isBuilder);

            ctx.el('exploreControls')?.classList.toggle('is-hidden', isBuilder);
            ctx.el('builderControls')?.classList.toggle('is-hidden', !isBuilder);
            ctx.el('builderDock')?.classList.toggle('is-hidden', !isBuilder);
            ctx.el('builderBadge')?.classList.toggle('is-hidden', !isBuilder);
            ctx.el('stepStatusBadge')?.classList.add('is-hidden');
            ctx.el('timelineContainer')?.classList.toggle('is-builder-active', isBuilder);

            if (isBuilder) {
                restoreForCurrentTense();
            } else {
                builder.showSolution = false;
                const sol = ctx.el('solutionLayer');
                if (sol) sol.innerHTML = '';
                renderExploreStage();
            }
        }

        function renderExploreStage() {
            const state = ctx.getState();
            const data = getTense(state.currentTenseKey);
            const layer = ctx.el('timelineLayer');
            const solLayer = ctx.el('solutionLayer');
            if (solLayer) solLayer.innerHTML = '';
            if (!data || !layer) return;

            const items = state.stepRevealCount !== null
                ? data.viz.slice(0, state.stepRevealCount)
                : data.viz;

            const stepBadge = ctx.el('stepStatusBadge');
            if (stepBadge) {
                if (state.stepRevealCount !== null) {
                    stepBadge.textContent = `Step ${state.stepRevealCount} / ${data.viz.length}`;
                    stepBadge.classList.remove('is-hidden');
                } else {
                    stepBadge.classList.add('is-hidden');
                }
            }

            _cachedBuilderNodes = [];
            drawTimeline(layer, items, data.color, { animate: true });
        }

        function replayAnimation() {
            const state = ctx.getState();
            state.stepRevealCount = null;
            if (state.stageMode === 'builder') renderBuilderStage();
            else renderExploreStage();
        }

        function stepTimeline() {
            const state = ctx.getState();
            const data = getTense(state.currentTenseKey);
            if (!data) return;

            if (state.stageMode === 'builder') setStageMode('explore');
            const total = data.viz.length;
            state.stepRevealCount = (state.stepRevealCount === null || state.stepRevealCount >= total)
                ? 1
                : state.stepRevealCount + 1;
            renderExploreStage();
        }

        function restoreForCurrentTense() {
            const state = ctx.getState();
            const draft = state.builderDrafts[state.currentTenseKey];
            builder.items = Array.isArray(draft) ? draft.map((it) => ({ ...it })) : [];
            builder.undoStack = [];
            builder.selectedIdx = builder.items.length ? 0 : -1;
            builder.showSolution = false;
            updateToolUI();
            renderBuilderStage();
            if (builder.items.length) {
                setFeedback(`Restored your draft (${builder.items.length} item${builder.items.length === 1 ? '' : 's'}). Keep editing or check your answer!`, 'blue');
            } else {
                setFeedback('Pick a shape above, then click on the timeline. Drag any placed item to move it.', 'muted');
            }
        }

        function saveDraft() {
            const state = ctx.getState();
            const key = state.currentTenseKey;
            if (builder.items.length > 0) {
                state.builderDrafts[key] = builder.items.map((it) => ({ ...it }));
            } else {
                delete state.builderDrafts[key];
            }
            ctx.schedulePersist();
        }

        function pushUndo() {
            builder.undoStack.push(builder.items.map((it) => ({ ...it })));
            if (builder.undoStack.length > 25) builder.undoStack.shift();
        }

        function syncSelectionHighlight() {
            for (let i = 0; i < _cachedBuilderNodes.length; i += 1) {
                _cachedBuilderNodes[i].classList.toggle('is-selected', i === builder.selectedIdx);
            }
        }

        function updateToolUI() {
            ['pin', 'range', 'arrow', 'marker'].forEach((t) => {
                ctx.el(`tool-${t}`)?.classList.toggle('is-selected', builder.tool === t);
            });
            updateInspector();
        }

        function updateInspector() {
            const box = ctx.el('builderInspector');
            const labelEl = ctx.el('builderInspectorLabel');
            const widthWrap = ctx.el('builderWidthControls');
            if (!box) return;

            const item = builder.items[builder.selectedIdx];
            if (!item) {
                box.classList.add('is-hidden');
                return;
            }
            box.classList.remove('is-hidden');
            const side = item.l < 48 ? 'Past' : (item.l > 52 ? 'Future' : 'Now');
            if (labelEl) {
                labelEl.textContent = `Selected: ${TOOL_LABELS[item.type] || item.type} (${Math.round(item.l)}% · ${side})`;
            }
            if (widthWrap) {
                widthWrap.classList.toggle('is-hidden', item.type !== 'range' && item.type !== 'arrow');
            }
        }

        function selectTool(toolName) {
            if (!Object.prototype.hasOwnProperty.call(TOOL_LABELS, toolName)) return;
            if (ctx.getState().stageMode !== 'builder') setStageMode('builder');
            builder.tool = toolName;
            updateToolUI();
            setFeedback(`Click the timeline to place your ${TOOL_LABELS[toolName]}.`, 'blue');
        }

        function handleTimelineClick(e) {
            if (ctx.getState().stageMode !== 'builder' || !builder.tool) return;
            if (e.target && typeof e.target.closest === 'function') {
                if (e.target.closest('.is-builder-item') || e.target.closest('button')) return;
            }

            const stage = ctx.el('timelineContainer');
            const rect = stage ? stage.getBoundingClientRect() : { left: 0, width: 600 };
            const width = Math.max(100, rect.width || 600);
            const rawX = (typeof e.clientX === 'number' ? e.clientX : rect.left + width * 0.5) - rect.left;
            const rawPct = Math.max(6, Math.min(92, (rawX / width) * 100));

            const isSpan = builder.tool === 'range' || builder.tool === 'arrow';
            const spanW = isSpan ? 20 : 0;
            const clampedL = isSpan ? Math.min(rawPct, 94 - spanW) : rawPct;

            pushUndo();
            builder.items.push({
                type: builder.tool,
                l: Math.round(clampedL),
                w: spanW,
                y: isSpan ? 62 : 44,
                label: TOOL_LABELS[builder.tool] || 'Item',
                labelPos: isSpan ? 'bottom' : 'top'
            });
            builder.selectedIdx = builder.items.length - 1;
            saveDraft();
            renderBuilderStage();
            updateInspector();
        }

        function attachBuilderItemDrag(el, idx) {
            el.addEventListener('pointerdown', (ev) => {
                ev.stopPropagation();
                builder.selectedIdx = idx;
                syncSelectionHighlight();
                updateInspector();

                const stage = ctx.el('timelineContainer');
                const item = builder.items[idx];
                if (!stage || !item) return;

                const startX = ev.clientX || 0;
                const startL = item.l;
                const rect = stage.getBoundingClientRect();
                const stageW = Math.max(120, rect.width || 600);
                const maxL = (item.type === 'range' || item.type === 'arrow') ? (95 - (item.w || 18)) : 95;
                let moved = false;
                let snapshotSaved = false;

                el.classList.add('is-dragging');

                const onMove = (mv) => {
                    const dx = (mv.clientX || 0) - startX;
                    if (!moved && Math.abs(dx) < 4) return;
                    if (!snapshotSaved) {
                        pushUndo();
                        snapshotSaved = true;
                    }
                    moved = true;
                    const nextL = Math.max(5, Math.min(maxL, Math.round(startL + (dx / stageW) * 100)));
                    item.l = nextL;
                    el.style.left = `${nextL}%`;
                    updateInspector();
                };

                const onUp = () => {
                    el.classList.remove('is-dragging');
                    document.removeEventListener('pointermove', onMove);
                    document.removeEventListener('pointerup', onUp);
                    if (moved) saveDraft();
                };

                document.addEventListener('pointermove', onMove);
                document.addEventListener('pointerup', onUp);
            });
        }

        function selectItem(idx) {
            builder.selectedIdx = (idx >= 0 && idx < builder.items.length) ? idx : -1;
            syncSelectionHighlight();
            updateInspector();
        }

        function nudgeSelectedItem(delta) {
            const item = builder.items[builder.selectedIdx];
            if (!item) return;
            pushUndo();
            const maxL = (item.type === 'range' || item.type === 'arrow') ? (95 - (item.w || 18)) : 95;
            item.l = Math.max(5, Math.min(maxL, Math.round(item.l + delta)));
            saveDraft();
            renderBuilderStage();
            updateInspector();
        }

        function resizeSelectedItem(delta) {
            const item = builder.items[builder.selectedIdx];
            if (!item || (item.type !== 'range' && item.type !== 'arrow')) return;
            pushUndo();
            item.w = Math.max(8, Math.min(82, Math.round((item.w || 20) + delta)));
            if (item.l + item.w > 95) item.l = Math.max(5, 95 - item.w);
            saveDraft();
            renderBuilderStage();
            updateInspector();
        }

        function deleteSelectedItem() {
            if (builder.selectedIdx < 0 || builder.selectedIdx >= builder.items.length) return;
            pushUndo();
            builder.items.splice(builder.selectedIdx, 1);
            builder.selectedIdx = Math.min(builder.selectedIdx, builder.items.length - 1);
            saveDraft();
            renderBuilderStage();
            updateInspector();
        }

        function undo() {
            if (!builder.undoStack.length) {
                ctx.showToast('Nothing to undo', 'info');
                return;
            }
            builder.items = builder.undoStack.pop();
            builder.selectedIdx = builder.items.length - 1;
            saveDraft();
            renderBuilderStage();
            updateInspector();
        }

        function reset() {
            if (builder.items.length) pushUndo();
            builder.items = [];
            builder.selectedIdx = -1;
            saveDraft();
            renderBuilderStage();
            updateInspector();
            setFeedback('Timeline cleared. Pick a shape above to build it again!', 'muted');
        }

        function showHint() {
            const targetViz = getTense(ctx.getState().currentTenseKey)?.viz || [];
            if (!targetViz.length) return;
            const summary = targetViz.map((it) => {
                const side = it.l < 44 ? 'Past' : (it.l > 56 ? 'Future' : 'Now');
                return `${TOOL_LABELS[it.type] || it.type} (${side})`;
            }).join(' + ');
            setFeedback(`Hint: Include ${summary}.`, 'blue');
        }

        function toggleSolution() {
            builder.showSolution = !builder.showSolution;
            renderBuilderStage();
            ctx.showToast(builder.showSolution ? 'Answer guide shown' : 'Answer guide hidden', 'info');
        }

        function renderBuilderStage() {
            const data = getTense(ctx.getState().currentTenseKey);
            const layer = ctx.el('timelineLayer');
            const solLayer = ctx.el('solutionLayer');
            if (!data || !layer) return;

            _cachedBuilderNodes = drawTimeline(layer, builder.items, data.color, {
                builder: true,
                selectedIdx: builder.selectedIdx,
                animate: false
            });

            if (solLayer) {
                if (builder.showSolution) {
                    drawTimeline(solLayer, data.viz, data.color, { ghostSolution: true, animate: false });
                } else {
                    solLayer.innerHTML = '';
                }
            }
        }

        function setFeedback(text, tone = 'muted') {
            const el = ctx.el('builderFeedback');
            if (!el) return;
            el.className = `text-xs sm:text-sm font-extrabold min-h-[20px] ${TONE_CLASSES[tone] || TONE_CLASSES.muted}`;
            el.textContent = text;
        }

        function check() {
            const state = ctx.getState();
            const data = getTense(state.currentTenseKey);
            if (!data) return;

            if (!builder.items.length) {
                setFeedback('Place at least one shape on the timeline first!', 'pink');
                return;
            }

            const correctViz = data.viz;
            const remaining = builder.items.slice();
            let matched = 0;
            const hints = [];

            correctViz.forEach((target) => {
                const idx = remaining.findIndex((u) => u.type === target.type && Math.abs(u.l - target.l) <= 20);
                if (idx !== -1) {
                    matched += 1;
                    remaining.splice(idx, 1);
                } else {
                    const side = target.l < 44 ? 'Past side' : (target.l > 56 ? 'Future side' : 'NOW center');
                    hints.push(`Missing a ${TOOL_LABELS[target.type] || target.type} near the ${side}.`);
                }
            });

            if (matched === correctViz.length && remaining.length === 0) {
                if (!state.masteredTenses.includes(state.currentTenseKey)) {
                    state.masteredTenses.push(state.currentTenseKey);
                    ctx.schedulePersist();
                    ctx.onMasteryChange(state.currentTenseKey, true);
                } else {
                    ctx.onMasteryChange(state.currentTenseKey, false);
                }
                setFeedback(`Spot on! You rebuilt ${data.title} cleanly and earned Mastery!`, 'green');
                ctx.showToast(`${data.title} mastered!`, 'success');
            } else if (matched === correctViz.length && remaining.length > 0) {
                setFeedback(`All required shapes match — remove ${remaining.length} extra item${remaining.length === 1 ? '' : 's'} to finish.`, 'blue');
            } else {
                setFeedback(hints[0] || 'Check the position of your shapes and try again!', 'pink');
            }
        }

        return {
            builder,
            drawTimeline,
            setStageMode,
            renderExploreStage,
            replayAnimation,
            stepTimeline,
            restoreForCurrentTense,
            saveDraft,
            selectTool,
            handleTimelineClick,
            selectItem,
            nudgeSelectedItem,
            resizeSelectedItem,
            deleteSelectedItem,
            undo,
            reset,
            showHint,
            toggleSolution,
            renderBuilderStage,
            check
        };
    }

    window.TimelineEngine = { create, TOOL_LABELS };
})();
