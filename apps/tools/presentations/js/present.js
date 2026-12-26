'use strict';

Object.assign(app, {
        /* --- THEME & MENUS --- */
        toggleTheme() {
            const isDark = document.documentElement.classList.toggle('dark');
            try {
                localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
            } catch (e) { }
            this.syncThemeIcons();
        },

        syncThemeIcons() {
            const isDark = document.documentElement.classList.contains('dark');
            const sun = document.getElementById('theme-icon-sun');
            const moon = document.getElementById('theme-icon-moon');
            const label = document.getElementById('theme-label');
            if (sun) sun.classList.toggle('is-hidden', !isDark);
            if (moon) moon.classList.toggle('is-hidden', isDark);
            if (label) label.textContent = isDark ? 'DARK' : 'LIGHT';
        },

        toggleHelp(force) {
            const modal = document.getElementById('help-modal');
            if (!modal) return;
            const open = typeof force === 'boolean' ? force : !modal.classList.contains('open');
            modal.classList.toggle('open', open);
        },

        openModal(id) {
            const el = document.getElementById(id);
            if (el) el.classList.add('open');
        },

        closeModal(id) {
            const el = document.getElementById(id);
            if (el) el.classList.remove('open');
        },

        /* --- UNDO / REDO --- */
        pushHistory(reason) {
            this.pendingTypingSnapshot = false;
            clearTimeout(this.typingHistoryTimer);

            const snapshot = {
                reason: reason || 'edit',
                slides: deepClone(this.slides),
                currentDeckId: this.currentDeckId,
                currentDeckTitle: this.currentDeckTitle,
                activeSlideIndex: this.activeSlideIndex
            };

            this.undoStack.push(snapshot);
            if (this.undoStack.length > 40) {
                const evicted = this.undoStack.shift();
                if (evicted && Array.isArray(evicted.slides)) {
                    evicted.slides.forEach((s) => { if (s && s.image) this.cleanupUnreferencedImage(s.image); });
                }
            }
            this.redoStack = [];
            this.updateHistoryButtons();
        },

        markTypingEdit() {
            if (!this.pendingTypingSnapshot) {
                this.pushHistory('typing');
                this.pendingTypingSnapshot = true;
            }
            clearTimeout(this.typingHistoryTimer);
            this.typingHistoryTimer = setTimeout(() => {
                this.pendingTypingSnapshot = false;
            }, 900);
        },

        undo() {
            if (!this.undoStack.length) return;
            const current = {
                slides: deepClone(this.slides),
                currentDeckId: this.currentDeckId,
                currentDeckTitle: this.currentDeckTitle,
                activeSlideIndex: this.activeSlideIndex
            };
            this.redoStack.push(current);

            const prev = this.undoStack.pop();
            this.slides = sanitizeDeckSchema(prev.slides);
            this.currentDeckId = prev.currentDeckId;
            this.currentDeckTitle = prev.currentDeckTitle || 'Untitled Deck';
            this.activeSlideIndex = Math.max(0, Math.min(prev.activeSlideIndex || 0, Math.max(0, this.slides.length - 1)));
            this.pendingTypingSnapshot = false;

            this._setsLib?.setActive(this.currentDeckId, this.currentDeckTitle, true);
            this.saveWorkspace();
            this.render();
            this.showToast('Undid last change', 'undo-2', 'blue');
        },

        redo() {
            if (!this.redoStack.length) return;
            const current = {
                slides: deepClone(this.slides),
                currentDeckId: this.currentDeckId,
                currentDeckTitle: this.currentDeckTitle,
                activeSlideIndex: this.activeSlideIndex
            };
            this.undoStack.push(current);

            const next = this.redoStack.pop();
            this.slides = sanitizeDeckSchema(next.slides);
            this.currentDeckId = next.currentDeckId;
            this.currentDeckTitle = next.currentDeckTitle || 'Untitled Deck';
            this.activeSlideIndex = Math.max(0, Math.min(next.activeSlideIndex || 0, Math.max(0, this.slides.length - 1)));
            this.pendingTypingSnapshot = false;

            this._setsLib?.setActive(this.currentDeckId, this.currentDeckTitle, true);
            this.saveWorkspace();
            this.render();
            this.showToast('Redid change', 'redo-2', 'blue');
        },

        updateHistoryButtons() {
            const undoBtn = document.getElementById('btn-undo');
            const redoBtn = document.getElementById('btn-redo');
            if (undoBtn) undoBtn.disabled = this.undoStack.length === 0;
            if (redoBtn) redoBtn.disabled = this.redoStack.length === 0;
        },

        /* --- TEMPLATES --- */
        renderTemplatesGrid() {
            const container = document.getElementById('templates-grid');
            if (!container) return;

            container.innerHTML = SLIDE_TEMPLATES.map((tpl) => {
                const colorClass = tpl.accent === 'pink'
                    ? 'bg-pink/15 text-pink border-pink/40'
                    : tpl.accent === 'green'
                        ? 'bg-green/15 text-green border-green/40'
                        : tpl.accent === 'orange'
                            ? 'bg-orange/15 text-orange border-orange/40'
                            : 'bg-blue/15 text-blue border-blue/40';

                return `
                    <button type="button" data-template-id="${escapeHTML(tpl.id)}"
                        class="text-left p-4 rounded-2xl bg-slate-50/90 dark:bg-slate-900/70 border-3 border-dark dark:border-slate-500 shadow-hard-sm hover:-translate-y-0.5 hover:border-blue transition-all cursor-pointer flex flex-col gap-2">
                        <div class="flex items-center justify-between gap-2">
                            <span class="px-2.5 py-0.5 rounded-full border-2 text-[10px] font-black uppercase tracking-wider ${colorClass}">${escapeHTML(tpl.tag)}</span>
                            <span class="text-[11px] font-extrabold text-slate-400">${tpl.slides.length} Slides</span>
                        </div>
                        <div class="flex items-center gap-2.5 mt-0.5">
                            <div class="w-9 h-9 rounded-xl ${colorClass} border-2 flex items-center justify-center flex-shrink-0">
                                <i data-lucide="${escapeHTML(tpl.icon)}" class="w-4 h-4"></i>
                            </div>
                            <h3 class="font-heading font-bold text-base uppercase tracking-tight text-dark dark:text-white leading-tight">${escapeHTML(tpl.title)}</h3>
                        </div>
                        <p class="text-xs font-semibold text-slate-500 dark:text-slate-300 leading-snug">${escapeHTML(tpl.desc)}</p>
                    </button>
                `;
            }).join('');

            this.safeCreateIcons();
        },

        openTemplatesModal() {
            const toggle = document.getElementById('template-append-toggle');
            if (toggle) {
                const hasRealContent = this.slides.some((s) => (s.text && s.text.trim()) || s.image);
                toggle.checked = hasRealContent;
            }
            this.openModal('templates-modal');
        },

        applyTemplate(templateId) {
            const tpl = SLIDE_TEMPLATES.find((t) => t.id === templateId);
            if (!tpl) return;

            this.pushHistory('template');
            const generated = tpl.slides.map((s, idx) => sanitizeSlide({
                ...deepClone(s),
                id: createSlideId() + idx
            }, idx));

            const append = Boolean(document.getElementById('template-append-toggle')?.checked);
            if (append && !(this.slides.length === 1 && !this.slides[0].text.trim() && !this.slides[0].image)) {
                const startIdx = this.slides.length;
                this.slides = this.slides.concat(generated);
                this.activeSlideIndex = startIdx;
            } else {
                const prev = this.slides;
                this.slides = generated;
                this.activeSlideIndex = 0;
                if (!this.currentDeckId && (this.currentDeckTitle === 'Untitled Deck' || !this.currentDeckTitle)) {
                    this.currentDeckTitle = tpl.title;
                    this._setsLib?.setActive(null, this.currentDeckTitle, true);
                }
                prev.forEach((s) => { if (s.image) this.cleanupUnreferencedImage(s.image); });
            }

            this.closeModal('templates-modal');
            this.saveWorkspace();
            this.render();
            this.showToast(`Applied "${tpl.title}" (Ctrl+Z to undo)`, 'sparkles', 'success');
        },


        /* --- PRESENTER PREFERENCES (Stage FX & Controls) --- */
        loadPresentPrefs() {
            try {
                const raw = localStorage.getItem(PRESENT_PREFS_KEY);
                if (raw) {
                    this.presentPrefs = sanitizePresentPrefs(JSON.parse(raw));
                }
            } catch (_) {
                this.presentPrefs = { ...DEFAULT_PRESENT_PREFS };
            }
            this.applyPresentPrefsToUI();
        },

        savePresentPrefs() {
            try {
                localStorage.setItem(PRESENT_PREFS_KEY, JSON.stringify(this.presentPrefs));
            } catch (_) {}
        },

        setPresentPref(key, value) {
            this.presentPrefs = sanitizePresentPrefs({ ...this.presentPrefs, [key]: value });
            this.savePresentPrefs();
            this.applyPresentPrefsToUI();
            if (this.isPresenting && !this.isComplete) {
                if (key === 'bulletBuild') {
                    this.visibleBullets = this.presentPrefs.bulletBuild === 'step' ? 0 : 999;
                }
                this.renderShowSlide(key === 'autoPlaySec' || key === 'loop' || key === 'fontScale' || key === 'fontFamily');
                if (key === 'autoPlaySec') this.resetAutoPlayTimer();
            }
        },

        adjustPresentScale(delta) {
            const next = Math.max(0.7, Math.min(1.4, Number(((this.presentPrefs.fontScale || 1) + delta).toFixed(2))));
            this.setPresentPref('fontScale', next);
            if (this.isPresenting) this.showToast(`Text scale: ${Math.round(next * 100)}%`, 'type', 'blue');
        },

        resetPresentPrefs() {
            this.presentPrefs = { ...DEFAULT_PRESENT_PREFS };
            this.savePresentPrefs();
            this.applyPresentPrefsToUI();
            if (this.isPresenting && !this.isComplete) {
                this.visibleBullets = 999;
                this.renderShowSlide(false);
                this.resetAutoPlayTimer();
            }
            this.showToast('Stage controls reset to defaults', 'rotate-ccw', 'blue');
        },

        applyPresentPrefsToUI() {
            const p = this.presentPrefs || DEFAULT_PRESENT_PREFS;
            const overlay = document.getElementById('presentation-mode');
            if (overlay) {
                overlay.setAttribute('data-stage-font', p.fontFamily || 'fredoka');
                overlay.style.setProperty('--present-scale', String(p.fontScale || 1));
            }
            const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = String(val); };
            const setChk = (id, val) => { const el = document.getElementById(id); if (el) el.checked = Boolean(val); };
            const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

            setVal('fx-transition', p.transition);
            setVal('fx-font', p.fontFamily);
            setVal('fx-bullets', p.bulletBuild);
            setVal('fx-autoplay', p.autoPlaySec);
            setChk('fx-loop', p.loop);
            setTxt('fx-scale-label', `${Math.round((p.fontScale || 1) * 100)}%`);

            setVal('hud-fx-select', p.transition);
            setVal('hud-font-select', p.fontFamily);
            setVal('hud-bullets-select', p.bulletBuild);
            setVal('hud-autoplay-select', p.autoPlaySec);
            setChk('hud-loop-checkbox', p.loop);
            setTxt('hud-scale-label', `${Math.round((p.fontScale || 1) * 100)}%`);
        },

        openEditorPresentPrefs() {
            this.applyPresentPrefsToUI();
            this.openModal('stage-fx-modal');
        },

        getPresentDeckIndices() {
            if (Array.isArray(this.presentOrder) && this.presentOrder.length === this.slides.length) {
                return this.presentOrder;
            }
            return this.slides.map((_, i) => i);
        },

        getCurrentPresentSlideIndex() {
            const order = this.getPresentDeckIndices();
            const safePos = Math.max(0, Math.min(this.presentIndex, Math.max(0, order.length - 1)));
            return order[safePos] ?? 0;
        },

        /* --- PRESENTATION MODE --- */
        startPresentation(startIndex = 0) {
            if (!this.slides.length) {
                this.showToast('Add at least one slide first!', 'triangle-alert', 'orange');
                return;
            }
            if (document.activeElement && typeof document.activeElement.blur === 'function') {
                document.activeElement.blur();
            }
            const safeIdx = Math.max(0, Math.min(Number.isFinite(startIndex) ? startIndex : 0, this.slides.length - 1));
            this.presentOrder = null;
            this.presentIndex = safeIdx;
            this.slideDirection = 'next';
            this.visibleBullets = this.presentPrefs?.bulletBuild === 'step' ? 0 : 999;
            this.isPresenting = true;
            this.isBlackout = false;
            this.isComplete = false;
            this.isGridOpen = false;
            this.isControlsOpen = false;
            this.isLaserOn = false;
            this.isDrawMode = false;
            this.isWhiteboardOn = false;
            this.isFocusBandOn = false;
            this.slideFlags = {};

            this.clearDrawing();
            this.clearConfetti();
            this.stopTimerInterval();
            this.stopAutoPlayTimer();

            const overlay = document.getElementById('presentation-mode');
            document.getElementById('present-blackout')?.classList.remove('open');
            document.getElementById('stage-overview-grid')?.classList.add('is-hidden');
            document.getElementById('present-controls-popover')?.classList.add('is-hidden');
            document.getElementById('present-complete-card')?.classList.add('is-hidden');
            document.getElementById('present-quick-edit-modal')?.classList.add('is-hidden');
            document.getElementById('stage-timer-widget')?.classList.add('is-hidden');
            document.getElementById('stage-focus-band')?.classList.add('is-hidden');
            this.toggleLaser(false);
            this.syncKonvaOverlayUI();
            this.applyPresentPrefsToUI();

            if (overlay) {
                overlay.classList.add('is-open');
                overlay.setAttribute('aria-hidden', 'false');
            }

            if (document.documentElement.requestFullscreen) {
                document.documentElement.requestFullscreen().catch(() => { });
            }

            this.renderShowSlide();
        },

        renderShowSlide(skipStageRebuild = false) {
            const stageContent = document.getElementById('stage-content');
            const counter = document.getElementById('slide-counter');
            const progressBar = document.getElementById('present-progress-bar');
            const notesBanner = document.getElementById('present-notes-banner');
            const notesContent = document.getElementById('present-notes-content');
            const notesDot = document.getElementById('hud-notes-dot');
            const completeCard = document.getElementById('present-complete-card');

            if (!this.slides.length) {
                this.exitPresentation();
                return;
            }

            const order = this.getPresentDeckIndices();
            this.presentIndex = Math.max(0, Math.min(this.presentIndex, order.length - 1));
            const realIndex = order[this.presentIndex] ?? 0;
            const slide = this.slides[realIndex];

            if (this.isComplete) {
                if (stageContent) stageContent.classList.add('is-hidden');
                if (completeCard) {
                    completeCard.classList.remove('is-hidden');
                    const flaggedCount = Object.values(this.slideFlags).filter((v) => v === 'review').length;
                    const knownCount = Object.values(this.slideFlags).filter((v) => v === 'known').length;
                    const statsEl = document.getElementById('present-complete-stats');
                    if (statsEl) {
                        const extra = (flaggedCount || knownCount) ? ` • ${knownCount} known, ${flaggedCount} to review` : '';
                        statsEl.textContent = `${order.length} slide${order.length === 1 ? '' : 's'} reviewed${extra}`;
                    }
                    const reviewBtn = document.getElementById('present-review-flagged-btn');
                    const reviewLbl = document.getElementById('present-review-flagged-label');
                    if (reviewBtn && reviewLbl) {
                        reviewBtn.classList.toggle('is-hidden', flaggedCount === 0);
                        reviewLbl.textContent = `Review Flagged (${flaggedCount})`;
                    }
                }
                if (notesBanner) notesBanner.classList.add('is-hidden');
                this.stopAutoPlayTimer();
                this.updateFlagBadgeUI();
                this.updateHudActiveStates();
                this.safeCreateIcons();
                return;
            }

            if (stageContent) stageContent.classList.remove('is-hidden');
            if (completeCard) completeCard.classList.add('is-hidden');

            if (!skipStageRebuild && stageContent) {
                stageContent.innerHTML = this.buildSlideStageHTML(slide, realIndex, 'present');
                const fx = this.presentPrefs?.transition || 'pop';
                const transClasses = ['anim-pop', 'anim-slide-next', 'anim-slide-prev', 'anim-flip', 'anim-zoom', 'anim-rise', 'anim-drop', 'anim-fade', 'anim-instant'];
                stageContent.classList.remove(...transClasses);
                if (fx !== 'instant') {
                    void stageContent.offsetWidth;
                    if (fx === 'slide') {
                        stageContent.classList.add(this.slideDirection === 'prev' ? 'anim-slide-prev' : 'anim-slide-next');
                    } else if (transClasses.includes(`anim-${fx}`)) {
                        stageContent.classList.add(`anim-${fx}`);
                    } else {
                        stageContent.classList.add('anim-pop');
                    }
                }
            }
            if (counter) {
                counter.textContent = `${this.presentIndex + 1} / ${order.length}`;
            }
            if (progressBar) {
                const pct = ((this.presentIndex + 1) / order.length) * 100;
                progressBar.style.width = `${pct}%`;
            }

            const hasNotes = Boolean(slide && slide.notes && slide.notes.trim());
            if (notesDot) notesDot.classList.toggle('is-hidden', !hasNotes);
            if (notesBanner && notesContent) {
                const visible = this.showPresentNotes && hasNotes && !this.isBlackout;
                notesBanner.classList.toggle('is-hidden', !visible);
                notesContent.textContent = hasNotes ? slide.notes : '';
            }

            if (this.isWhiteboardOn) this.renderKonvaWhiteboardBg();
            this.updateFlagBadgeUI();
            this.updateHudActiveStates();
            document.getElementById('stage-img-handles-pill')?.classList.toggle('is-hidden', !(slide && slide.image && !this.isComplete));

            if (!skipStageRebuild) {
                this.safeCreateIcons();
                if (stageContent) this.hydrateMediaElements(stageContent, 'present');
                this.resetAutoPlayTimer();
            }
        },

        updateHudActiveStates() {
            const setCls = (id, cls, active) => {
                document.getElementById(id)?.classList.toggle(cls, Boolean(active));
            };
            const realIdx = this.getCurrentPresentSlideIndex();
            const slide = this.slides[realIdx];
            const flag = slide ? this.slideFlags[slide.id] : null;

            setCls('hud-notes', 'is-active', this.showPresentNotes);
            setCls('hud-blackout', 'is-active', this.isBlackout);
            setCls('hud-grid', 'is-active-blue', this.isGridOpen);
            setCls('hud-timer', 'is-active-blue', this.isTimerOpen || this.timerRunning);
            setCls('hud-focus', 'is-active', this.isFocusBandOn);
            setCls('hud-laser', 'is-active-pink', this.isLaserOn);
            setCls('hud-draw', 'is-active-blue', this.isDrawMode && !this.isWhiteboardOn);
            setCls('hud-whiteboard', 'is-active-green', this.isWhiteboardOn);
            setCls('hud-controls', 'is-active-blue', this.isControlsOpen);

            const flagBtn = document.getElementById('hud-flag');
            if (flagBtn) {
                flagBtn.classList.toggle('is-active', flag === 'review');
                flagBtn.classList.toggle('is-active-green', flag === 'known');
            }
        },

        handleStageClick(e) {
            if (this.isBlackout) {
                this.toggleBlackout(false);
                return;
            }
            if (this.isDrawMode || this.isWhiteboardOn || this.isGridOpen || this.isComplete || this.isControlsOpen) {
                if (this.isControlsOpen) this.toggleControlsPopover(false);
                return;
            }
            if (window.getSelection && window.getSelection().toString().trim().length > 0) {
                return;
            }
            const scrollable = e.target.closest('.stage-hero-text, .stage-bullets-list, .stage-split-text, .stage-caption-box');
            if (scrollable && scrollable.scrollHeight > scrollable.clientHeight) {
                const sRect = scrollable.getBoundingClientRect();
                if (e.clientX >= sRect.left + scrollable.clientWidth) {
                    return;
                }
            }
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
            if (relX < 0.22) this.prevSlide();
            else this.nextSlide();
        },

        getBulletCountForSlide(slide) {
            if (!slide || slide.layout !== 'bullets') return 0;
            const lines = String(slide.text || '').split('\n').map((l) => l.trim()).filter(Boolean);
            return Math.max(0, lines.length - 1);
        },

        nextSlide() {
            if (this.isGridOpen || this.isComplete || this.isDrawMode || this.isWhiteboardOn) return;
            const order = this.getPresentDeckIndices();
            const realIdx = this.getCurrentPresentSlideIndex();
            const slide = this.slides[realIdx];

            // Step-by-step bullet reveal
            if (this.presentPrefs?.bulletBuild === 'step' && slide?.layout === 'bullets') {
                const totalBullets = this.getBulletCountForSlide(slide);
                if (this.visibleBullets < totalBullets) {
                    const nextEl = document.querySelector(`#stage-content .stage-bullet-item[data-bullet-idx="${this.visibleBullets}"]`);
                    if (nextEl) {
                        nextEl.classList.remove('bullet-step-hidden');
                        nextEl.classList.add('bullet-cascade-in');
                    }
                    this.visibleBullets++;
                    this.resetAutoPlayTimer();
                    return;
                }
            }

            if (this.presentIndex < order.length - 1) {
                this.slideDirection = 'next';
                this.presentIndex++;
                this.visibleBullets = this.presentPrefs?.bulletBuild === 'step' ? 0 : 999;
                this.clearDrawing();
                this.renderShowSlide();
            } else if (this.presentPrefs?.loop) {
                this.slideDirection = 'next';
                this.presentIndex = 0;
                this.visibleBullets = this.presentPrefs?.bulletBuild === 'step' ? 0 : 999;
                this.clearDrawing();
                this.renderShowSlide();
            } else {
                this.isComplete = true;
                this.clearDrawing();
                this.renderShowSlide();
                this.spawnConfetti();
            }
        },

        prevSlide() {
            if (this.isGridOpen || this.isDrawMode || this.isWhiteboardOn) return;
            if (this.isComplete) {
                this.isComplete = false;
                this.presentIndex = Math.max(0, this.getPresentDeckIndices().length - 1);
                this.visibleBullets = 999;
                this.renderShowSlide();
                return;
            }
            const realIdx = this.getCurrentPresentSlideIndex();
            const slide = this.slides[realIdx];
            if (this.presentPrefs?.bulletBuild === 'step' && slide?.layout === 'bullets' && this.visibleBullets > 0) {
                this.visibleBullets--;
                const el = document.querySelector(`#stage-content .stage-bullet-item[data-bullet-idx="${this.visibleBullets}"]`);
                if (el) {
                    el.classList.remove('bullet-cascade-in');
                    el.classList.add('bullet-step-hidden');
                }
                return;
            }
            const order = this.getPresentDeckIndices();
            if (this.presentIndex > 0) {
                this.slideDirection = 'prev';
                this.presentIndex--;
                this.visibleBullets = this.presentPrefs?.bulletBuild === 'step' ? 0 : 999;
                this.clearDrawing();
                this.renderShowSlide();
            } else if (this.presentPrefs?.loop && order.length > 1) {
                this.slideDirection = 'prev';
                this.presentIndex = order.length - 1;
                this.visibleBullets = this.presentPrefs?.bulletBuild === 'step' ? 0 : 999;
                this.clearDrawing();
                this.renderShowSlide();
            }
        },

        revealAllOnSlide() {
            if (!this.isPresenting || this.isComplete) return;
            const realIdx = this.getCurrentPresentSlideIndex();
            const slide = this.slides[realIdx];
            if (slide?.layout === 'bullets') {
                this.visibleBullets = this.getBulletCountForSlide(slide);
                document.querySelectorAll('#stage-content .bullet-step-hidden').forEach((el) => {
                    el.classList.remove('bullet-step-hidden');
                    el.classList.add('bullet-cascade-in');
                });
                this.showToast('All bullets revealed', 'eye', 'blue');
            }
        },

        jumpToSlide(index) {
            const order = this.getPresentDeckIndices();
            if (index >= 0 && index < order.length) {
                this.presentIndex = index;
                this.visibleBullets = this.presentPrefs?.bulletBuild === 'step' ? 0 : 999;
                this.isComplete = false;
                this.clearDrawing();
                this.toggleOverviewGrid(false);
                this.renderShowSlide();
            }
        },

        shuffleLiveDeck() {
            if (this.slides.length < 2) return;
            const indices = this.slides.map((_, i) => i);
            for (let i = indices.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [indices[i], indices[j]] = [indices[j], indices[i]];
            }
            this.presentOrder = indices;
            this.presentIndex = 0;
            this.isComplete = false;
            this.visibleBullets = this.presentPrefs?.bulletBuild === 'step' ? 0 : 999;
            this.clearDrawing();
            this.renderShowSlide();
            this.showToast('Deck shuffled (editor order unchanged)', 'shuffle', 'blue');
        },

        restartPresentation(shuffle = false) {
            if (shuffle) {
                this.shuffleLiveDeck();
                this.clearConfetti();
                return;
            }
            this.presentOrder = null;
            this.presentIndex = 0;
            this.isComplete = false;
            this.visibleBullets = this.presentPrefs?.bulletBuild === 'step' ? 0 : 999;
            this.clearDrawing();
            this.clearConfetti();
            this.renderShowSlide();
        },

        startReviewFlagged() {
            const flagged = this.slides
                .map((s, i) => ({ id: s.id, i }))
                .filter((x) => this.slideFlags[x.id] === 'review')
                .map((x) => x.i);
            if (!flagged.length) return;
            this.presentOrder = flagged;
            this.slideFlags = {};
            this.presentIndex = 0;
            this.isComplete = false;
            this.visibleBullets = this.presentPrefs?.bulletBuild === 'step' ? 0 : 999;
            this.clearDrawing();
            this.clearConfetti();
            this.renderShowSlide();
            this.showToast(`Reviewing ${flagged.length} flagged slide${flagged.length === 1 ? '' : 's'}`, 'flag', 'orange');
        },

        /* --- AUTO-PLAY PACING TIMER --- */
        toggleAutoPlay() {
            const current = this.presentPrefs?.autoPlaySec || 0;
            const next = current > 0 ? 0 : 5;
            this.setPresentPref('autoPlaySec', next);
            this.showToast(next > 0 ? `Auto-Play: ${next}s` : 'Auto-Play Off', 'timer', 'blue');
        },

        stopAutoPlayTimer() {
            clearInterval(this.autoPlayTimer);
            this.autoPlayTimer = null;
            document.getElementById('present-autoplay-track')?.classList.add('is-hidden');
        },

        resetAutoPlayTimer() {
            this.stopAutoPlayTimer();
            const sec = this.presentPrefs?.autoPlaySec || 0;
            if (!sec || !this.isPresenting || this.isBlackout || this.isGridOpen || this.isComplete || this.isDrawMode || this.isWhiteboardOn) return;

            const track = document.getElementById('present-autoplay-track');
            const bar = document.getElementById('present-autoplay-bar');
            track?.classList.remove('is-hidden');
            if (bar) bar.style.width = '100%';

            const totalMs = sec * 1000;
            this.autoPlayStartedAt = Date.now();
            this.autoPlayTimer = setInterval(() => {
                if (!this.isPresenting || this.isBlackout || this.isGridOpen || this.isComplete || this.isDrawMode || this.isWhiteboardOn) return;
                const elapsed = Date.now() - this.autoPlayStartedAt;
                const ratio = Math.max(0, 1 - elapsed / totalMs);
                if (bar) bar.style.width = `${(ratio * 100).toFixed(1)}%`;
                if (elapsed >= totalMs) {
                    this.stopAutoPlayTimer();
                    this.nextSlide();
                }
            }, 60);
        },

        /* --- CONFETTI --- */
        spawnConfetti() {
            const layer = document.getElementById('deck-confetti-layer');
            if (!layer) return;
            if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            this.clearConfetti();
            const palette = ['#ff4785', '#1ea7fd', '#00d063', '#ff7e33', '#facc15', '#7c4dff'];
            const frag = document.createDocumentFragment();
            for (let i = 0; i < 36; i++) {
                const p = document.createElement('span');
                p.className = 'ss-confetti-piece';
                const size = 7 + Math.random() * 7;
                p.style.left = `${Math.random() * 100}%`;
                p.style.width = `${size}px`;
                p.style.height = `${size * (Math.random() > 0.45 ? 0.6 : 1.15)}px`;
                p.style.backgroundColor = palette[i % palette.length];
                p.style.setProperty('--dur', `${1.9 + Math.random() * 1.4}s`);
                p.style.setProperty('--delay', `${Math.random() * 0.45}s`);
                p.style.setProperty('--drift', `${(Math.random() - 0.5) * 140}px`);
                p.style.setProperty('--spin', `${(Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 480)}deg`);
                frag.appendChild(p);
            }
            layer.appendChild(frag);
            setTimeout(() => this.clearConfetti(), 3800);
        },

        clearConfetti() {
            const layer = document.getElementById('deck-confetti-layer');
            if (layer) layer.innerHTML = '';
        },

        /* --- OVERVIEW JUMP GRID --- */
        toggleOverviewGrid(force) {
            this.isGridOpen = typeof force === 'boolean' ? force : !this.isGridOpen;
            const grid = document.getElementById('stage-overview-grid');
            grid?.classList.toggle('is-hidden', !this.isGridOpen);
            if (this.isGridOpen) {
                this.stopAutoPlayTimer();
                this.renderOverviewGrid();
            } else {
                this.resetAutoPlayTimer();
            }
            this.updateHudActiveStates();
        },

        renderOverviewGrid() {
            const list = document.getElementById('stage-overview-list');
            if (!list) return;
            const order = this.getPresentDeckIndices();
            list.innerHTML = order.map((realIdx, pos) => {
                const slide = this.slides[realIdx];
                if (!slide) return '';
                const isCurrent = pos === this.presentIndex && !this.isComplete;
                const flag = this.slideFlags[slide.id];
                const flagHtml = flag === 'review'
                    ? `<span class="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-orange text-white text-[9px] font-heading font-bold">⚑</span>`
                    : flag === 'known'
                        ? `<span class="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-green text-white text-[9px] font-heading font-bold">✓</span>`
                        : '';
                return `
                    <button type="button" onclick="app.jumpToSlide(${pos})" class="stage-overview-card ${isCurrent ? 'is-current' : ''}">
                        ${this.buildSlideStageHTML(slide, realIdx, 'grid')}
                        <span class="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-dark/80 text-white text-[10px] font-heading font-bold">#${pos + 1}</span>
                        ${flagHtml}
                    </button>
                `;
            }).join('');
            this.safeCreateIcons();
            this.hydrateMediaElements(list, 'present');
        },

        /* --- LIVE CONTROLS POPOVER --- */
        toggleControlsPopover(force) {
            this.isControlsOpen = typeof force === 'boolean' ? force : !this.isControlsOpen;
            document.getElementById('present-controls-popover')?.classList.toggle('is-hidden', !this.isControlsOpen);
            if (this.isControlsOpen) this.applyPresentPrefsToUI();
            this.updateHudActiveStates();
        },

        /* --- LASER POINTER (Fixed exact tracking) --- */
        toggleLaser(force) {
            this.isLaserOn = typeof force === 'boolean' ? force : !this.isLaserOn;
            if (this.isLaserOn && (this.isDrawMode || this.isWhiteboardOn)) this.exitDrawOrWhiteboard();
            const stage = document.getElementById('presentation-mode');
            const dot = document.getElementById('stage-laser-dot');
            stage?.classList.toggle('laser-active', this.isLaserOn);
            if (dot) {
                if (this.isLaserOn) {
                    const startX = this.lastPointerX !== null ? this.lastPointerX : window.innerWidth / 2;
                    const startY = this.lastPointerY !== null ? this.lastPointerY : window.innerHeight / 2;
                    this.moveLaserDot(startX, startY);
                    dot.classList.remove('is-hidden');
                } else {
                    dot.classList.add('is-hidden');
                }
            }
            this.updateHudActiveStates();
        },

        moveLaserDot(x, y) {
            const dot = document.getElementById('stage-laser-dot');
            if (!dot) return;
            if (dot.classList.contains('is-hidden')) dot.classList.remove('is-hidden');
            dot.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
        },

        /* --- KONVA.JS PEN TOOL & WHITEBOARD --- */
        ensureKonvaStage() {
            if (this.konvaStage) return this.konvaStage;
            if (!window.Konva || !document.getElementById('stage-konva-container')) {
                this.showToast('Drawing library unavailable', 'triangle-alert', 'orange');
                return null;
            }
            const stage = new window.Konva.Stage({
                container: 'stage-konva-container',
                width: window.innerWidth,
                height: window.innerHeight
            });
            const bgLayer = new window.Konva.Layer({ listening: false });
            const drawLayer = new window.Konva.Layer();
            stage.add(bgLayer);
            stage.add(drawLayer);

            this.konvaStage = stage;
            this.konvaBgLayer = bgLayer;
            this.konvaDrawLayer = drawLayer;

            stage.on('pointerdown', () => {
                if (!this.isDrawMode && !this.isWhiteboardOn) return;
                const pos = stage.getPointerPosition();
                if (!pos) return;
                this.isDrawingNow = true;
                const isEraser = this.drawTool === 'eraser';
                const isHighlighter = this.drawTool === 'highlighter';
                const strokeWidth = isEraser ? this.penSize * 3.2 : isHighlighter ? this.penSize * 2.8 : this.penSize;
                const line = new window.Konva.Line({
                    stroke: isEraser ? '#000000' : this.penColor,
                    strokeWidth,
                    opacity: isHighlighter ? 0.36 : 1,
                    globalCompositeOperation: isEraser ? 'destination-out' : 'source-over',
                    lineCap: 'round',
                    lineJoin: 'round',
                    tension: 0.4,
                    points: [pos.x, pos.y, pos.x + 0.1, pos.y + 0.1],
                    listening: false
                });
                this.currentKonvaLine = line;
                drawLayer.add(line);
                this.konvaStrokes.push(line);
                drawLayer.batchDraw();
            });

            stage.on('pointermove', () => {
                if (!this.isDrawingNow || !this.currentKonvaLine) return;
                const pos = stage.getPointerPosition();
                if (!pos) return;
                this.currentKonvaLine.points(this.currentKonvaLine.points().concat([pos.x, pos.y]));
                drawLayer.batchDraw();
            });

            const endStroke = () => {
                if (!this.isDrawingNow) return;
                this.isDrawingNow = false;
                this.currentKonvaLine = null;
            };
            stage.on('pointerup pointerleave pointercancel', endStroke);
            window.addEventListener('pointerup', endStroke);
            return stage;
        },

        resizeKonvaStage() {
            if (!this.konvaStage) return;
            this.konvaStage.size({ width: window.innerWidth, height: window.innerHeight });
            this.renderKonvaWhiteboardBg();
            this.konvaDrawLayer?.batchDraw();
        },

        renderKonvaWhiteboardBg() {
            if (!this.konvaBgLayer || !window.Konva) return;
            this.konvaBgLayer.destroyChildren();
            if (!this.isWhiteboardOn) {
                this.konvaBgLayer.batchDraw();
                return;
            }
            const realIdx = this.getCurrentPresentSlideIndex();
            const slideTheme = resolveSlideTheme(this.slides[realIdx]?.theme, realIdx);
            const isDarkBoard = slideTheme === 'dark';
            const bgColor = isDarkBoard ? '#0f172a' : '#f8fafc';
            const gridColor = isDarkBoard ? 'rgba(255,255,255,0.065)' : 'rgba(15,23,42,0.075)';
            const w = window.innerWidth;
            const h = window.innerHeight;
            const step = 36;

            this.konvaBgLayer.add(new window.Konva.Rect({ x: 0, y: 0, width: w, height: h, fill: bgColor, listening: false }));
            for (let x = step; x < w; x += step) {
                this.konvaBgLayer.add(new window.Konva.Line({ points: [x, 0, x, h], stroke: gridColor, strokeWidth: 1, listening: false }));
            }
            for (let y = step; y < h; y += step) {
                this.konvaBgLayer.add(new window.Konva.Line({ points: [0, y, w, y], stroke: gridColor, strokeWidth: 1, listening: false }));
            }
            this.konvaBgLayer.batchDraw();
        },

        syncKonvaOverlayUI() {
            const container = document.getElementById('stage-konva-container');
            const toolbar = document.getElementById('draw-toolbar');
            const active = this.isDrawMode || this.isWhiteboardOn;

            if (container) {
                container.classList.toggle('is-hidden', !active);
                container.classList.toggle('draw-active', active && this.drawTool !== 'eraser');
                container.classList.toggle('eraser-active', active && this.drawTool === 'eraser');
            }
            toolbar?.classList.toggle('is-hidden', !active);
            if (active) {
                this.ensureKonvaStage();
                this.resizeKonvaStage();
                this.stopAutoPlayTimer();
            } else {
                this.resetAutoPlayTimer();
            }
            this.setDrawTool(this.drawTool);
            this.setPenColor(this.penColor);
            this.setPenSize(this.penSize);
            this.updateHudActiveStates();
        },

        toggleDrawMode(force) {
            this.isDrawMode = typeof force === 'boolean' ? force : !this.isDrawMode;
            if (this.isDrawMode && this.isLaserOn) this.toggleLaser(false);
            if (!this.isDrawMode) this.isWhiteboardOn = false;
            this.syncKonvaOverlayUI();
        },

        toggleWhiteboard(force) {
            this.isWhiteboardOn = typeof force === 'boolean' ? force : !this.isWhiteboardOn;
            if (this.isWhiteboardOn) {
                if (this.isFocusBandOn) this.toggleFocusBand(false);
                if (this.isLaserOn) this.toggleLaser(false);
                this.isDrawMode = true;
                const realIdx = this.getCurrentPresentSlideIndex();
                const isDarkBoard = resolveSlideTheme(this.slides[realIdx]?.theme, realIdx) === 'dark';
                if ((isDarkBoard && this.penColor === '#0f172a') || (!isDarkBoard && this.penColor === '#ffffff')) {
                    this.penColor = isDarkBoard ? '#ffffff' : '#0f172a';
                }
            } else if (force === false) {
                this.isDrawMode = false;
            }
            this.syncKonvaOverlayUI();
        },

        exitDrawOrWhiteboard() {
            this.isDrawMode = false;
            this.isWhiteboardOn = false;
            this.syncKonvaOverlayUI();
        },

        setDrawTool(tool) {
            this.drawTool = ['pen', 'highlighter', 'eraser'].includes(tool) ? tool : 'pen';
            document.querySelectorAll('.draw-tool-btn').forEach((btn) => {
                btn.classList.toggle('draw-tool-active', btn.getAttribute('data-draw-tool') === this.drawTool);
            });
            const container = document.getElementById('stage-konva-container');
            if (container && (this.isDrawMode || this.isWhiteboardOn)) {
                container.classList.toggle('draw-active', this.drawTool !== 'eraser');
                container.classList.toggle('eraser-active', this.drawTool === 'eraser');
            }
        },

        setPenSize(size) {
            this.penSize = Math.max(2, Math.min(24, Number(size) || 4));
            document.querySelectorAll('.pen-size-btn').forEach((btn) => {
                btn.classList.toggle('pen-size-active', Number(btn.getAttribute('data-pen-size')) === this.penSize);
            });
        },

        setPenColor(color) {
            this.penColor = color;
            if (this.drawTool === 'eraser') this.setDrawTool('pen');
            document.querySelectorAll('.pen-swatch').forEach((btn) => {
                btn.classList.toggle('pen-active', btn.getAttribute('data-pen-color') === color);
            });
        },

        undoStroke() {
            if (!this.konvaStrokes.length) return;
            this.konvaStrokes.pop()?.destroy();
            this.konvaDrawLayer?.batchDraw();
        },

        clearDrawing() {
            this.konvaStrokes.forEach((n) => n?.destroy());
            this.konvaStrokes = [];
            this.currentKonvaLine = null;
            this.konvaDrawLayer?.destroyChildren();
            this.konvaDrawLayer?.batchDraw();
        },

        /* --- SPOTLIGHT READING BAND --- */
        toggleFocusBand(force) {
            this.isFocusBandOn = typeof force === 'boolean' ? force : !this.isFocusBandOn;
            if (this.isFocusBandOn && this.isWhiteboardOn) this.toggleWhiteboard(false);
            document.getElementById('stage-focus-band')?.classList.toggle('is-hidden', !this.isFocusBandOn);
            if (this.isFocusBandOn) this.updateFocusBandUI();
            this.updateHudActiveStates();
        },

        nudgeFocusBand(deltaPct) {
            this.focusBandCenterPct = Math.max(12, Math.min(88, this.focusBandCenterPct + deltaPct));
            this.updateFocusBandUI();
        },

        updateFocusBandUI() {
            const topEl = document.getElementById('focus-shade-top');
            const bandEl = document.getElementById('focus-clear-band');
            const botEl = document.getElementById('focus-shade-bottom');
            if (!topEl || !bandEl || !botEl) return;
            const half = this.focusBandHeightPct / 2;
            const topPct = Math.max(0, this.focusBandCenterPct - half);
            const botPct = Math.max(0, 100 - (this.focusBandCenterPct + half));
            topEl.style.height = `${topPct}%`;
            bandEl.style.top = `${topPct}%`;
            bandEl.style.height = `${this.focusBandHeightPct}%`;
            botEl.style.height = `${botPct}%`;
        },

        bindFocusBandEvents() {
            const wrap = document.getElementById('stage-focus-band');
            if (!wrap || wrap.dataset.bound === '1') return;
            wrap.dataset.bound = '1';
            let dragging = false;
            const moveFromY = (y) => {
                this.focusBandCenterPct = Math.max(12, Math.min(88, (y / Math.max(1, window.innerHeight)) * 100));
                this.updateFocusBandUI();
            };
            wrap.addEventListener('pointerdown', (e) => { if (this.isFocusBandOn) { dragging = true; moveFromY(e.clientY); } });
            window.addEventListener('pointermove', (e) => { if (dragging && this.isFocusBandOn) moveFromY(e.clientY); });
            window.addEventListener('pointerup', () => { dragging = false; });
            wrap.addEventListener('wheel', (e) => {
                if (!this.isFocusBandOn) return;
                e.preventDefault();
                this.focusBandHeightPct = Math.max(10, Math.min(60, this.focusBandHeightPct + (e.deltaY > 0 ? -3 : 3)));
                this.updateFocusBandUI();
            }, { passive: false });
        },

        /* --- COUNTDOWN TIMER WIDGET --- */
        toggleTimerWidget(force) {
            this.isTimerOpen = typeof force === 'boolean' ? force : !this.isTimerOpen;
            document.getElementById('stage-timer-widget')?.classList.toggle('is-hidden', !this.isTimerOpen);
            if (this.isTimerOpen) this.updateTimerUI();
            this.updateHudActiveStates();
        },

        setTimerDuration(sec) {
            this.stopTimerInterval();
            this.timerDurationSec = Math.max(5, Number(sec) || 30);
            this.timerRemainingSec = this.timerDurationSec;
            this.updateTimerUI();
        },

        toggleTimerRun() {
            if (this.timerRunning) {
                this.stopTimerInterval();
                this.updateTimerUI();
                return;
            }
            if (this.timerRemainingSec <= 0) this.timerRemainingSec = this.timerDurationSec;
            this.timerRunning = true;
            this.updateTimerUI();
            this.timerInterval = setInterval(() => {
                this.timerRemainingSec = Math.max(0, this.timerRemainingSec - 1);
                this.updateTimerUI();
                if (this.timerRemainingSec <= 0) {
                    this.stopTimerInterval();
                    this.updateTimerUI();
                    this.showToast("Time's up!", 'hourglass', 'orange');
                }
            }, 1000);
        },

        stopTimerInterval() {
            clearInterval(this.timerInterval);
            this.timerInterval = null;
            this.timerRunning = false;
        },

        resetTimer() {
            this.stopTimerInterval();
            this.timerRemainingSec = this.timerDurationSec;
            this.updateTimerUI();
        },

        updateTimerUI() {
            const display = document.getElementById('stage-timer-display');
            const bar = document.getElementById('stage-timer-bar');
            const startBtn = document.getElementById('stage-timer-start-btn');
            const s = Math.max(0, this.timerRemainingSec);
            if (display) {
                display.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
                display.classList.toggle('timer-urgent', s > 0 && s <= 5 && this.timerRunning);
            }
            if (bar) {
                bar.style.width = `${(this.timerDurationSec > 0 ? (s / this.timerDurationSec) * 100 : 0).toFixed(1)}%`;
            }
            if (startBtn) {
                startBtn.textContent = this.timerRunning ? 'Pause' : (s === 0 ? 'Restart' : 'Start');
                startBtn.classList.toggle('bg-orange', this.timerRunning);
                startBtn.classList.toggle('bg-green', !this.timerRunning);
            }
        },

        /* --- SLIDE CONFIDENCE FLAGS --- */
        toggleSlideFlag(flagType) {
            if (!this.isPresenting || this.isComplete) return;
            const slide = this.slides[this.getCurrentPresentSlideIndex()];
            if (!slide) return;
            if (this.slideFlags[slide.id] === flagType) {
                delete this.slideFlags[slide.id];
                this.showToast('Flag cleared', 'flag', 'blue');
            } else {
                this.slideFlags[slide.id] = flagType;
                this.showToast(flagType === 'review' ? 'Flagged: Review Again' : 'Marked: Known ✓', flagType === 'review' ? 'flag' : 'check', flagType === 'review' ? 'orange' : 'success');
            }
            this.updateFlagBadgeUI();
            this.updateHudActiveStates();
        },

        updateFlagBadgeUI() {
            const badge = document.getElementById('stage-flag-badge');
            if (!badge) return;
            const slide = this.slides[this.getCurrentPresentSlideIndex()];
            const flag = (!this.isComplete && !this.isDrawMode && !this.isWhiteboardOn && slide) ? this.slideFlags[slide.id] : null;
            badge.classList.remove('flag-review', 'flag-known');
            if (!flag) {
                badge.classList.add('is-hidden');
                return;
            }
            badge.classList.remove('is-hidden');
            badge.classList.add(flag === 'review' ? 'flag-review' : 'flag-known');
            badge.textContent = flag === 'review' ? '⚑ Review Again' : '✓ Known';
        },

        /* --- IN-STAGE QUICK EDIT SLIDE --- */
        openQuickEditSlide() {
            if (!this.isPresenting || this.isComplete) return;
            const slide = this.slides[this.getCurrentPresentSlideIndex()];
            if (!slide) return;
            this.stopAutoPlayTimer();
            const textEl = document.getElementById('quick-edit-text');
            const notesEl = document.getElementById('quick-edit-notes');
            if (textEl) textEl.value = slide.text || '';
            if (notesEl) notesEl.value = slide.notes || '';
            document.getElementById('present-quick-edit-modal')?.classList.remove('is-hidden');
            setTimeout(() => textEl?.focus(), 40);
        },

        closeQuickEditSlide() {
            document.getElementById('present-quick-edit-modal')?.classList.add('is-hidden');
            this.resetAutoPlayTimer();
        },

        saveQuickEditSlide() {
            const slide = this.slides[this.getCurrentPresentSlideIndex()];
            if (!slide) return;
            const nextText = document.getElementById('quick-edit-text')?.value ?? slide.text;
            const nextNotes = document.getElementById('quick-edit-notes')?.value ?? slide.notes;
            this.pushHistory('quick-edit');
            slide.text = String(nextText).slice(0, 4000);
            slide.notes = String(nextNotes).slice(0, 1500);
            this.saveWorkspace();
            document.getElementById('present-quick-edit-modal')?.classList.add('is-hidden');
            this.renderShowSlide(false);
            this.showToast('Slide updated!', 'circle-check', 'success');
        },

        adjustActiveStageImage(action) {
            if (!this.isPresenting || this.isComplete) return;
            const realIdx = this.getCurrentPresentSlideIndex();
            const slide = this.slides[realIdx];
            if (!slide || !slide.image) return;
            this.updateSlideImageHandle(realIdx, action);
            const labels = {
                fit: `Image: ${slide.imageFit === 'contain' ? 'Fit Full' : slide.imageFit === 'cover' ? 'Fill Frame' : 'Auto'}`,
                pos: `Focus: ${slide.imagePos || 'center'}`,
                'zoom-in': `Zoom: ${Math.round((slide.imageZoom || 1) * 100)}%`,
                'zoom-out': `Zoom: ${Math.round((slide.imageZoom || 1) * 100)}%`,
                rotate: `Rotate: ${slide.imageRotate || 0}°`,
                flip: slide.imageFlip ? 'Image Flipped' : 'Image Normal',
                reset: 'Image Framing Reset'
            };
            if (labels[action]) this.showToast(labels[action], 'image', 'blue');
        },

        toggleBlackout(force) {
            this.isBlackout = typeof force === 'boolean' ? force : !this.isBlackout;
            const blackout = document.getElementById('present-blackout');
            if (blackout) blackout.classList.toggle('open', this.isBlackout);
            if (this.isBlackout) this.stopAutoPlayTimer();
            else this.resetAutoPlayTimer();
            this.renderShowSlide(true);
        },

        toggleNotes(force) {
            this.showPresentNotes = typeof force === 'boolean' ? force : !this.showPresentNotes;
            this.renderShowSlide(true);
        },

        toggleFullScreen() {
            if (!document.fullscreenElement) {
                if (document.documentElement.requestFullscreen) {
                    document.documentElement.requestFullscreen().catch(() => { });
                }
            } else if (document.exitFullscreen) {
                document.exitFullscreen().catch(() => { });
            }
        },

        syncFullscreenIcon() {
            const fsBtn = document.getElementById('hud-fullscreen');
            if (!fsBtn) return;
            const iconName = document.fullscreenElement ? 'minimize-2' : 'maximize-2';
            fsBtn.innerHTML = `<i id="hud-fullscreen-icon" data-lucide="${iconName}" class="w-4 h-4"></i>`;
            this.safeCreateIcons();
        },

        exitPresentation() {
            this.stopAutoPlayTimer();
            this.stopTimerInterval();
            this.clearConfetti();
            this.toggleLaser(false);
            this.isDrawMode = false;
            this.isWhiteboardOn = false;
            this.isFocusBandOn = false;
            this.isGridOpen = false;
            this.isControlsOpen = false;
            this.isComplete = false;
            this.syncKonvaOverlayUI();
            document.getElementById('stage-focus-band')?.classList.add('is-hidden');
            document.getElementById('stage-timer-widget')?.classList.add('is-hidden');
            document.getElementById('stage-overview-grid')?.classList.add('is-hidden');
            document.getElementById('present-controls-popover')?.classList.add('is-hidden');
            document.getElementById('present-quick-edit-modal')?.classList.add('is-hidden');
            document.getElementById('present-complete-card')?.classList.add('is-hidden');
            document.getElementById('stage-img-handles-pill')?.classList.add('is-hidden');
            this.updateFlagBadgeUI();

            const lastRealIdx = this.getCurrentPresentSlideIndex();
            this.isPresenting = false;
            this.isBlackout = false;
            const overlay = document.getElementById('presentation-mode');
            const blackout = document.getElementById('present-blackout');
            if (blackout) blackout.classList.remove('open');
            if (overlay) {
                overlay.classList.remove('is-open');
                overlay.setAttribute('aria-hidden', 'true');
            }
            if (document.fullscreenElement && document.exitFullscreen) {
                document.exitFullscreen().catch(() => { });
            }
            // Keep editor active slide synced to whichever slide teacher ended on
            this.presentOrder = null;
            this.activeSlideIndex = Math.max(0, Math.min(lastRealIdx, Math.max(0, this.slides.length - 1)));
            this.render();
        },


        /* --- CONFIRM DIALOG & TOASTS --- */
        showModal(title, desc, confirmText, icon = 'triangle-alert') {
            if (typeof this._confirmCancel === 'function') {
                this._confirmCancel();
            }
            return new Promise((resolve) => {
                const modal = document.getElementById('custom-modal');
                const titleEl = document.getElementById('modal-title');
                const descEl = document.getElementById('modal-desc');
                const confirmBtn = document.getElementById('modal-confirm');
                const cancelBtn = document.getElementById('modal-cancel');
                const iconWrap = document.getElementById('modal-icon-wrap');

                if (titleEl) titleEl.textContent = title || 'Confirm';
                if (descEl) descEl.textContent = desc || '';
                if (confirmBtn) confirmBtn.textContent = confirmText || 'Confirm';
                if (iconWrap) {
                    iconWrap.innerHTML = `<i id="modal-icon" data-lucide="${escapeHTML(icon || 'triangle-alert')}" class="w-7 h-7"></i>`;
                }

                this.safeCreateIcons();

                const cleanup = (val) => {
                    if (modal) modal.classList.remove('open');
                    if (confirmBtn) confirmBtn.onclick = null;
                    if (cancelBtn) cancelBtn.onclick = null;
                    this._confirmCancel = null;
                    resolve(val);
                };

                this._confirmCancel = () => cleanup(false);
                if (confirmBtn) confirmBtn.onclick = () => cleanup(true);
                if (cancelBtn) cancelBtn.onclick = () => cleanup(false);
                if (modal) modal.classList.add('open');
                setTimeout(() => {
                    if (cancelBtn && typeof cancelBtn.focus === 'function') cancelBtn.focus();
                }, 60);
            });
        },

        showToast(msg, icon = 'info', tone = 'blue') {
            const container = document.getElementById('toast-container');
            if (!container) return;

            const iconMap = {
                success: 'circle-check',
                error: 'circle-alert',
                warning: 'triangle-alert',
                info: 'info'
            };
            const safeIcon = iconMap[icon] || icon || 'info';
            const validTone = ['success', 'pink', 'orange', 'blue'].includes(tone) ? tone : 'blue';

            const toast = document.createElement('div');
            toast.className = `toast-item tone-${validTone}`;
            toast.innerHTML = `<i data-lucide="${escapeHTML(safeIcon)}" class="toast-icon"></i><span>${escapeHTML(msg)}</span>`;
            container.appendChild(toast);
            this.safeCreateIcons();

            requestAnimationFrame(() => toast.classList.add('is-visible'));
            setTimeout(() => {
                toast.classList.remove('is-visible');
                setTimeout(() => {
                    if (toast.parentNode) toast.parentNode.removeChild(toast);
                }, 220);
            }, 2600);
        },

        safeCreateIcons() {
            if (typeof lucide !== 'undefined' && typeof lucide.createIcons === 'function') {
                lucide.createIcons();
            }
        },

        /* --- GLOBAL KEYBOARD SHORTCUTS --- */
        bindGlobalKeys() {
            document.addEventListener('keydown', (e) => {
                // Bulk Import modal owns Escape via its capture listener
                if (document.querySelector('.kk-import-overlay.open')) return;

                // 1. Presentation Mode Controls
                if (this.isPresenting) {
                    const quickEditModal = document.getElementById('present-quick-edit-modal');
                    const isQuickEditOpen = quickEditModal && !quickEditModal.classList.contains('is-hidden');
                    if (isQuickEditOpen) {
                        if (e.key === 'Escape') {
                            e.preventDefault();
                            this.closeQuickEditSlide();
                        }
                        return;
                    }
                    const lower = e.key.toLowerCase();
                    if (e.key === 'Escape') {
                        e.preventDefault();
                        if (this.isControlsOpen) this.toggleControlsPopover(false);
                        else if (this.isGridOpen) this.toggleOverviewGrid(false);
                        else if (this.isBlackout) this.toggleBlackout(false);
                        else if (this.isWhiteboardOn || this.isDrawMode) this.exitDrawOrWhiteboard();
                        else if (this.isFocusBandOn) this.toggleFocusBand(false);
                        else this.exitPresentation();
                        return;
                    }
                    if (this.isGridOpen) {
                        if (lower === 'g') { e.preventDefault(); this.toggleOverviewGrid(false); }
                        return;
                    }
                    if (this.isFocusBandOn && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
                        e.preventDefault();
                        this.nudgeFocusBand(e.key === 'ArrowUp' ? -5 : 5);
                        return;
                    }
                    if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' ' || e.key === 'PageDown') {
                        e.preventDefault();
                        if (this.isBlackout) this.toggleBlackout(false);
                        else this.nextSlide();
                    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') {
                        e.preventDefault();
                        if (this.isBlackout) this.toggleBlackout(false);
                        else this.prevSlide();
                    } else if (e.key === 'Home') {
                        e.preventDefault();
                        this.jumpToSlide(0);
                    } else if (e.key === 'End') {
                        e.preventDefault();
                        this.jumpToSlide(this.getPresentDeckIndices().length - 1);
                    } else if (lower === 'b') {
                        e.preventDefault();
                        this.toggleBlackout();
                    } else if (lower === 'n') {
                        e.preventDefault();
                        this.toggleNotes();
                    } else if (lower === 'g') {
                        e.preventDefault();
                        this.toggleOverviewGrid();
                    } else if (lower === 'o') {
                        e.preventDefault();
                        this.toggleControlsPopover();
                    } else if (lower === 'p') {
                        e.preventDefault();
                        this.toggleAutoPlay();
                    } else if (lower === 'w') {
                        e.preventDefault();
                        this.toggleTimerWidget();
                    } else if (lower === 'c') {
                        e.preventDefault();
                        this.toggleFocusBand();
                    } else if (lower === 'l') {
                        e.preventDefault();
                        this.toggleLaser();
                    } else if (lower === 'd') {
                        e.preventDefault();
                        this.toggleDrawMode();
                    } else if (lower === 'x') {
                        e.preventDefault();
                        this.toggleWhiteboard();
                    } else if (lower === 'a') {
                        e.preventDefault();
                        this.revealAllOnSlide();
                    } else if (lower === 'e') {
                        e.preventDefault();
                        this.openQuickEditSlide();
                    } else if (lower === 'u') {
                        e.preventDefault();
                        this.toggleSlideFlag('review');
                    } else if (lower === 'k') {
                        e.preventDefault();
                        this.toggleSlideFlag('known');
                    } else if (lower === 'r') {
                        e.preventDefault();
                        this.shuffleLiveDeck();
                    } else if (e.key === '+' || e.key === '=') {
                        e.preventDefault();
                        this.adjustPresentScale(0.1);
                    } else if (e.key === '-' || e.key === '_') {
                        e.preventDefault();
                        this.adjustPresentScale(-0.1);
                    } else if (lower === 'f') {
                        e.preventDefault();
                        this.toggleFullScreen();
                    }
                    return;
                }

                if (document.querySelector('.kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open')) return;

                // 2. Open Modals / Drawer Priority Stack
                const customModal = document.getElementById('custom-modal');
                if (e.key === 'Escape') {
                    if (customModal && customModal.classList.contains('open')) {
                        if (typeof this._confirmCancel === 'function') this._confirmCancel();
                        return;
                    }
                    const uploadImgModal = document.getElementById('upload-image-modal');
                    if (uploadImgModal && uploadImgModal.classList.contains('open')) {
                        this.closeUploadImageModal();
                        return;
                    }
                    const imgMgrModal = document.getElementById('image-manager-modal');
                    if (imgMgrModal && imgMgrModal.classList.contains('open')) {
                        this.closeImageManager();
                        return;
                    }
                    for (const modalId of ['image-url-modal', 'templates-modal', 'help-modal']) {
                        const m = document.getElementById(modalId);
                        if (m && m.classList.contains('open')) {
                            this.closeModal(modalId);
                            return;
                        }
                    }
                }
                if (customModal && customModal.classList.contains('open')) return;

                if (e.key === 'Enter') {
                    const urlModal = document.getElementById('image-url-modal');
                    if (urlModal && urlModal.classList.contains('open')) {
                        if (document.activeElement && document.activeElement.id === 'image-url-input') {
                            e.preventDefault();
                            this.applyImageUrl();
                        }
                        return;
                    }
                }

                if (document.querySelector('.modal-overlay.open, .drawer-overlay.open')) return;

                // 3. Editor Shortcuts
                if (((e.ctrlKey || e.metaKey) && e.key === 'Enter') || e.key === 'F5') {
                    e.preventDefault();
                    this.startPresentation(this.activeSlideIndex);
                    return;
                }

                const activeTag = document.activeElement ? document.activeElement.tagName : '';
                const inTextField = activeTag === 'TEXTAREA' || (activeTag === 'INPUT' && document.activeElement.type !== 'checkbox');

                if (!inTextField && (e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
                    e.preventDefault();
                    this.undo();
                    return;
                }
                if (!inTextField && ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z')))) {
                    e.preventDefault();
                    this.redo();
                    return;
                }

                // Reorder active slide quickly with Alt + ArrowUp / ArrowDown
                if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && this.viewMode === 'list') {
                    e.preventDefault();
                    this.moveSlide(this.activeSlideIndex, e.key === 'ArrowUp' ? -1 : 1);
                }
            });
        }
});
