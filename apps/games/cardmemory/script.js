/* ============================================
   MEMORY CARD - Blitz, What's Missing & Pairs
   KlassKit Modernized Modular Script
   ============================================ */

(function () {
    'use strict';

    const SOUND_KEY = 'sound_card-memory';
    const PRESETS = {
        animals: 'Lion, Tiger, Elephant, Monkey, Zebra, Giraffe, Penguin, Bear',
        fruits: 'Apple, Banana, Orange, Grape, Melon, Kiwi, Lemon, Mango',
        classroom: 'Pencil, Ruler, Notebook, Desk, Chair, Eraser, Backpack, Marker',
        actions: 'Run, Jump, Sleep, Eat, Drink, Read, Write, Swim',
        opposites: 'Hot | Cold\nBig | Small\nFast | Slow\nHappy | Sad\nDay | Night\nUp | Down'
    };

    const CARD_COLOR_THEMES = {
        pink: ['bg-pink text-on-pink'],
        blue: ['bg-blue text-on-blue'],
        orange: ['bg-orange text-on-orange'],
        green: ['bg-green text-on-green'],
        white: ['bg-card text-ink'],
        random: [
            'bg-pink text-on-pink',
            'bg-orange text-on-orange',
            'bg-green text-on-green',
            'bg-blue text-on-blue'
        ]
    };

    const TEAM_COLORS = ['bg-pink text-on-pink', 'bg-blue text-on-blue', 'bg-orange text-on-orange', 'bg-green text-on-green'];

    function escapeHTML(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function shuffleArray(arr) {
        const copy = arr.slice();
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
    }

    function refreshIcons() {
        if (window.lucide && typeof window.lucide.createIcons === 'function') {
            window.lucide.createIcons();
        }
    }

    // --- ZERO-LEAK WEB AUDIO ENGINE ---
    const AudioFX = {
        ctx: null,
        muted: localStorage.getItem(SOUND_KEY) === 'muted',
        ensureCtx() {
            if (!this.ctx) {
                const Ctx = window.AudioContext || window.webkitAudioContext;
                if (Ctx) this.ctx = new Ctx();
            }
            if (this.ctx && this.ctx.state === 'suspended') {
                this.ctx.resume().catch(() => {});
            }
            return this.ctx;
        },
        playTone(freq, type, duration, vol = 0.08, delay = 0) {
            if (this.muted) return;
            const ctx = this.ensureCtx();
            if (!ctx) return;
            const startAt = ctx.currentTime + delay;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, startAt);
            gain.gain.setValueAtTime(0.001, startAt);
            gain.gain.linearRampToValueAtTime(vol, startAt + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.001, startAt + duration);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.onended = () => {
                osc.disconnect();
                gain.disconnect();
            };
            osc.start(startAt);
            osc.stop(startAt + duration + 0.02);
        },
        playFlip() { this.playTone(460, 'sine', 0.075, 0.06); },
        playHide() {
            this.playTone(520, 'triangle', 0.11, 0.08, 0);
            this.playTone(380, 'triangle', 0.16, 0.08, 0.09);
        },
        playReveal() {
            this.playTone(523.25, 'triangle', 0.12, 0.08, 0);
            this.playTone(659.25, 'triangle', 0.18, 0.08, 0.09);
        },
        playMatch() {
            this.playTone(587.33, 'triangle', 0.11, 0.09, 0);
            this.playTone(783.99, 'triangle', 0.16, 0.09, 0.08);
        },
        playMismatch() {
            this.playTone(230, 'sawtooth', 0.12, 0.06, 0);
            this.playTone(185, 'sawtooth', 0.15, 0.06, 0.08);
        },
        playWin() {
            this.playTone(523.25, 'triangle', 0.14, 0.1, 0);
            this.playTone(659.25, 'triangle', 0.14, 0.1, 0.1);
            this.playTone(783.99, 'triangle', 0.16, 0.1, 0.2);
            this.playTone(1046.5, 'triangle', 0.28, 0.11, 0.3);
        }
    };

    const Game = (function () {
        let setsLib = null;
        let bulkImportModal = null;
        let isHydrating = false;

        const state = {
            items: [],
            pendingImages: [],
            duration: 20,
            theme: 'random',
            mode: 'blitz', // 'blitz' | 'missing' | 'pairs'
            missingCount: 1,
            teamCount: 2,
            ttsEnabled: true,

            timerInterval: null,
            flipTimeouts: [],
            isRevealing: false,

            // What's Missing state
            missingPhase: 'ready', // 'ready' | 'studying' | 'guessing' | 'revealed'
            missingIndices: [],
            seenMissingValues: [],

            // Pairs Match state
            pairsDeck: [], // { pairId, sideLabel, itemType, value, image, flipped, matched }
            pairsOpen: [],
            pairsLocked: false,
            pairsMatchedCount: 0,
            pairsTotal: 0,
            pairsMoves: 0,
            activeTeam: 0,
            teams: [
                { name: 'Team 1', score: 0 },
                { name: 'Team 2', score: 0 }
            ]
        };

        const els = {
            grid: document.getElementById('game-grid'),
            modal: document.getElementById('setup-modal'),
            timerBar: document.getElementById('timer-container'),
            timerFill: document.getElementById('timer-fill'),
            timerNum: document.getElementById('timer-number'),
            preview: document.getElementById('image-preview'),
            dropZone: document.getElementById('drop-area'),
            itemCount: document.getElementById('setup-item-count'),
            status: document.getElementById('status-text'),
            stageDeckCount: document.getElementById('stage-deck-count'),
            stageDurationBadge: document.getElementById('stage-duration-badge'),
            pairsScoreboard: document.getElementById('pairs-scoreboard'),
            pairsTeamsList: document.getElementById('pairs-teams-list'),
            pairsProgressBadge: document.getElementById('pairs-progress-badge'),
            pairsMovesBadge: document.getElementById('pairs-moves-badge'),
            soundBtn: document.getElementById('sound-btn'),
            soundIconSlot: document.getElementById('sound-icon-slot'),
            ttsBtn: document.getElementById('tts-btn'),
            ttsIconSlot: document.getElementById('tts-icon-slot'),
            themeIconSlot: document.getElementById('theme-icon-slot'),
            fullscreenIconSlot: document.getElementById('fullscreen-icon-slot'),
            inputs: {
                words: document.getElementById('input-words'),
                time: document.getElementById('input-time'),
                theme: document.getElementById('input-color'),
                mode: document.getElementById('input-mode'),
                teams: document.getElementById('input-teams'),
                missingCount: document.getElementById('input-missing-count'),
                file: document.getElementById('input-file')
            },
            btns: {
                start: document.getElementById('btn-start'),
                hide: document.getElementById('btn-hide'),
                revealGroup: document.getElementById('controls-reveal'),
                missingReady: document.getElementById('controls-missing-ready'),
                missingGuess: document.getElementById('controls-missing-guess'),
                pairs: document.getElementById('controls-pairs')
            }
        };

        function clampDuration(val) {
            const n = parseInt(val, 10);
            if (isNaN(n)) return 20;
            return Math.min(180, Math.max(3, n));
        }

        function clampMissingCount(val) {
            return Number(val) === 2 ? 2 : 1;
        }

        function clampTeamCount(val) {
            const n = parseInt(val, 10);
            if (isNaN(n)) return 2;
            return Math.min(4, Math.max(1, n));
        }

        function clearFlipTimeouts() {
            state.flipTimeouts.forEach((id) => clearTimeout(id));
            state.flipTimeouts = [];
            clearInterval(state.timerInterval);
        }

        function speakWord(text) {
            if (!state.ttsEnabled || !text) return;
            if (!('speechSynthesis' in window) || typeof window.SpeechSynthesisUtterance !== 'function') return;
            try {
                window.speechSynthesis.cancel();
                const utter = new window.SpeechSynthesisUtterance(String(text));
                utter.lang = 'en-US';
                utter.rate = 0.96;
                window.speechSynthesis.speak(utter);
            } catch (_) {}
        }

        // --- INPUT PARSING (WORDS, PAIRS, IMAGES) ---
        function parseTextTokens(rawText) {
            const lines = String(rawText || '').replace(/\r/g, '').split('\n');
            const parsed = [];
            for (const rawLine of lines) {
                const line = rawLine.trim();
                if (!line) continue;
                if (line.includes('|')) {
                    const pipeIdx = line.indexOf('|');
                    const left = line.slice(0, pipeIdx).trim();
                    const right = line.slice(pipeIdx + 1).trim();
                    if (left && right) {
                        parsed.push({ type: 'text', value: left, match: right });
                    } else if (left || right) {
                        parsed.push({ type: 'text', value: left || right });
                    }
                    continue;
                }
                const parts = line.split(',').map((s) => s.trim()).filter(Boolean);
                parts.forEach((word) => parsed.push({ type: 'text', value: word }));
            }
            return parsed;
        }

        function itemsToTextarea(items) {
            return (items || [])
                .filter((i) => i && i.type === 'text' && i.value)
                .map((i) => (i.match ? `${i.value} | ${i.match}` : i.value))
                .join(items.some((i) => i && i.match) ? '\n' : ', ');
        }

        function normalizeItem(raw) {
            if (!raw || typeof raw !== 'object') return null;
            const type = raw.type === 'image' ? 'image' : 'text';
            const value = String(raw.value || '').trim();
            if (!value) return null;
            const item = { type, value };
            if (typeof raw.match === 'string' && raw.match.trim()) item.match = raw.match.trim();
            if (typeof raw.image === 'string' && raw.image.trim()) item.image = raw.image.trim();
            return item;
        }

        function normalizeWorkspace(ws) {
            const list = Array.isArray(ws?.items) ? ws.items.map(normalizeItem).filter(Boolean) : [];
            const mode = ['blitz', 'missing', 'pairs'].includes(ws?.mode) ? ws.mode : 'blitz';
            return {
                items: list,
                duration: clampDuration(ws?.duration ?? 20),
                theme: typeof ws?.theme === 'string' && CARD_COLOR_THEMES[ws.theme] ? ws.theme : 'random',
                mode,
                missingCount: clampMissingCount(ws?.missingCount ?? 1),
                teamCount: clampTeamCount(ws?.teamCount ?? 2)
            };
        }

        function buildWorkspaceFromInputs() {
            const textItems = parseTextTokens(els.inputs.words.value);
            const imgItems = state.pendingImages.map((src) => ({ type: 'image', value: src }));
            return normalizeWorkspace({
                items: [...textItems, ...imgItems],
                duration: els.inputs.time.value,
                theme: els.inputs.theme.value,
                mode: els.inputs.mode.value,
                missingCount: els.inputs.missingCount.value,
                teamCount: els.inputs.teams.value
            });
        }

        function syncStagePills() {
            document.querySelectorAll('#stage-mode-tabs [data-game-mode]').forEach((btn) => {
                btn.classList.toggle('is-active', btn.dataset.gameMode === state.mode);
            });
            if (els.stageDeckCount) {
                const count = state.items.length;
                els.stageDeckCount.textContent = `${count} item${count === 1 ? '' : 's'}`;
            }
            if (els.stageDurationBadge) {
                els.stageDurationBadge.textContent = state.mode === 'pairs'
                    ? `${state.teamCount === 1 ? 'Solo' : state.teamCount + ' teams'}`
                    : `${state.duration}s study`;
            }
        }

        // --- PERSISTENCE & KLASSKITSETS ---
        function applyWorkspace(ws, { shuffle = false } = {}) {
            const wasHydrating = isHydrating;
            isHydrating = true;
            try {
                const norm = normalizeWorkspace(ws);
                const list = norm.items.length > 0 ? norm.items : parseTextTokens(PRESETS.animals);
                state.items = shuffle ? shuffleArray(list) : list;
                state.duration = norm.duration;
                state.theme = norm.theme;
                state.mode = norm.mode;
                state.missingCount = norm.missingCount;
                state.teamCount = norm.teamCount;

                els.inputs.words.value = itemsToTextarea(list);
                els.inputs.time.value = state.duration;
                els.inputs.theme.value = state.theme;
                els.inputs.mode.value = state.mode;
                els.inputs.missingCount.value = String(state.missingCount);
                els.inputs.teams.value = String(state.teamCount);

                state.pendingImages = list.filter((i) => i.type === 'image').map((i) => i.value);
                updatePreview();
                updateSetupCount();
                setupCurrentModeBoard();
            } finally {
                isHydrating = wasHydrating;
            }
        }

        // --- SETUP UI HELPERS ---
        function updateSetupCount() {
            if (!els.itemCount) return;
            const total = parseTextTokens(els.inputs.words.value).length + state.pendingImages.length;
            els.itemCount.textContent = `${total} item${total === 1 ? '' : 's'}`;
        }

        function updatePreview() {
            els.preview.innerHTML = '';
            state.pendingImages.forEach((src, idx) => {
                const thumb = document.createElement('div');
                thumb.className = 'w-14 h-14 border-2 border-line rounded-xl relative shadow-hard-sm bg-canvas overflow-visible';

                const img = document.createElement('img');
                img.alt = `Uploaded card ${idx + 1}`;
                img.className = 'w-full h-full object-cover rounded-lg';
                if (window.KlassKitMediaInput && typeof window.KlassKitMediaInput.applyImgSrc === 'function') {
                    window.KlassKitMediaInput.applyImgSrc(img, src);
                } else {
                    img.src = src;
                }

                const delBtn = document.createElement('button');
                delBtn.type = 'button';
                delBtn.setAttribute('aria-label', `Remove image ${idx + 1}`);
                delBtn.className = 'absolute -top-2 -right-2 bg-pink text-on-pink rounded-full w-5 h-5 flex items-center justify-center text-xs border-2 border-line font-bold cursor-pointer';
                delBtn.textContent = '×';
                delBtn.onclick = () => removeImage(idx);

                thumb.appendChild(img);
                thumb.appendChild(delBtn);
                els.preview.appendChild(thumb);
            });
            window.__cmPictureBank?.render();
        }

        async function handleFiles(files) {
            if (!files || files.length === 0) return;
            const fileList = Array.from(files);
            if (els.inputs.file) els.inputs.file.value = '';
            for (const file of fileList) {
                if (!file.type || !file.type.startsWith('image/')) continue;
                try {
                    let stored = '';
                    if (window.KlassKitMediaInput && typeof window.KlassKitMediaInput.uploadFile === 'function') {
                        stored = await window.KlassKitMediaInput.uploadFile(file, {
                            toolId: 'card-memory',
                            setId: setsLib ? (setsLib.getActiveId() || 'workspace') : 'workspace'
                        });
                    } else {
                        stored = await new Promise((resolve, reject) => {
                            const r = new FileReader();
                            r.onload = (e) => resolve(e.target.result);
                            r.onerror = () => reject(new Error('Failed to read image'));
                            r.readAsDataURL(file);
                        });
                    }
                    if (stored) {
                        state.pendingImages.push(stored);
                        updatePreview();
                        updateSetupCount();
                        if (!isHydrating && setsLib) setsLib.markDirty();
                    }
                } catch (err) {
                    console.warn('[CardMemory] Image upload skipped:', err);
                }
            }
        }

        async function addImageUrl() {
            if (!window.KlassKitMediaInput || typeof window.KlassKitMediaInput.promptImageUrl !== 'function') return;
            const url = await window.KlassKitMediaInput.promptImageUrl({
                title: 'Add Image Card',
                toolId: 'card-memory',
                setId: setsLib ? (setsLib.getActiveId() || 'workspace') : 'workspace'
            });
            if (url && typeof url === 'string') {
                state.pendingImages.push(url);
                updatePreview();
                updateSetupCount();
                if (!isHydrating && setsLib) setsLib.markDirty();
            }
        }

        function removeImage(idx) {
            state.pendingImages.splice(idx, 1);
            updatePreview();
            updateSetupCount();
            if (!isHydrating && setsLib) setsLib.markDirty();
        }

        function usePreset(key) {
            const val = PRESETS[key];
            if (!val) return;
            els.inputs.words.value = val;
            if (key === 'opposites') {
                els.inputs.mode.value = 'pairs';
            }
            updateSetupCount();
            if (!isHydrating && setsLib) setsLib.markDirty();
        }

        function dedupeWords() {
            const parsed = parseTextTokens(els.inputs.words.value);
            const seen = new Set();
            const unique = [];
            for (const item of parsed) {
                const key = `${item.value.toLowerCase()}|${(item.match || '').toLowerCase()}`;
                if (!seen.has(key)) {
                    seen.add(key);
                    unique.push(item);
                }
            }
            els.inputs.words.value = itemsToTextarea(unique);
            updateSetupCount();
            if (!isHydrating && setsLib) setsLib.markDirty();
        }

        function clearAll() {
            state.pendingImages = [];
            els.inputs.words.value = '';
            updatePreview();
            updateSetupCount();
            if (!isHydrating && setsLib) setsLib.markDirty();
        }

        function setupBulkImport() {
            if (!window.KlassKitBulkImport || typeof window.KlassKitBulkImport.create !== 'function') return;
            bulkImportModal = window.KlassKitBulkImport.create({
                id: 'cm-bulk-import',
                title: 'Paste Card List',
                subtitle: 'Import word cards or matching pairs',
                accentColor: 'blue',
                unitLabel: 'card',
                unitLabelPlural: 'cards',
                guideItems: [
                    { label: 'Single Words', syntax: 'Apple, Banana, Cherry', color: 'blue', desc: 'One word per line or comma-separated.' },
                    { label: 'Matching Pairs', syntax: 'Front | Back\nHot | Cold', color: 'orange', desc: 'Use | for word ↔ opposite/definition pairs in Pairs Match.' }
                ],
                tips: ['Pair lines (Front | Match) work across all 3 modes.'],
                options: [
                    { id: 'replaceExisting', label: 'Replace current word list', defaultChecked: true }
                ],
                placeholder: 'Hot | Cold\nBig | Small\nFast | Slow',
                template: PRESETS.opposites,
                sample: PRESETS.opposites,
                parse(rawText) {
                    const items = parseTextTokens(rawText);
                    const warnings = [];
                    if (rawText.trim() && items.length === 0) warnings.push('No valid words or pairs found.');
                    const pairCount = items.filter((i) => Boolean(i.match)).length;
                    const badges = items.length ? [
                        { label: 'Total Items', meta: `${items.length}`, tone: 'blue' },
                        ...(pairCount ? [{ label: 'Custom Pairs', meta: `${pairCount}`, tone: 'orange' }] : [])
                    ] : [];
                    return { items, warnings, badges, rawText };
                },
                onImport(result, opts) {
                    if (!result || !result.items || !result.items.length) return;
                    const formatted = itemsToTextarea(result.items);
                    if (opts && opts.replaceExisting) {
                        els.inputs.words.value = formatted;
                    } else {
                        const prev = els.inputs.words.value.trim();
                        els.inputs.words.value = prev ? `${prev}\n${formatted}` : formatted;
                    }
                    updateSetupCount();
                    if (!isHydrating && setsLib) setsLib.markDirty();
                }
            });
        }

        function openBulkImport() {
            if (bulkImportModal) bulkImportModal.open();
        }

        function openSetup() {
            updateSetupCount();
            els.modal.classList.add('open');
            refreshIcons();
        }

        function closeSetup() {
            els.modal.classList.remove('open');
        }

        async function saveSetup() {
            const ws = buildWorkspaceFromInputs();
            if (ws.items.length === 0) {
                if (typeof window.showAlertModal === 'function') {
                    await window.showAlertModal('Please add at least 1 word or image card first!', {
                        title: 'Empty Deck',
                        icon: 'alert-circle',
                        iconColor: 'orange'
                    });
                }
                return;
            }
            if (ws.mode === 'missing' && ws.items.length < 3) {
                ws.mode = 'blitz';
                els.inputs.mode.value = 'blitz';
            }
            state.items = shuffleArray(ws.items);
            state.duration = ws.duration;
            state.theme = ws.theme;
            state.mode = ws.mode;
            state.missingCount = ws.missingCount;
            state.teamCount = ws.teamCount;

            if (setsLib) {
                setsLib.markDirty();
                setsLib.flush();
                setsLib.syncNow();
            } else if (typeof window.saveProgress === 'function') {
                window.saveProgress('card-memory', {
                    items: ws.items,
                    duration: ws.duration,
                    theme: ws.theme
                }).catch(() => {});
            }

            closeSetup();
            setupCurrentModeBoard();
        }

        // --- RENDERING & BOARD BUILDERS ---
        function getGridSizing(count) {
            if (count <= 4) return { grid: 'grid-cols-2 max-w-3xl', height: 'h-36 sm:h-44' };
            if (count <= 8) return { grid: 'grid-cols-2 sm:grid-cols-4 max-w-5xl', height: 'h-32 sm:h-40' };
            if (count <= 12) return { grid: 'grid-cols-3 sm:grid-cols-4 max-w-5xl', height: 'h-28 sm:h-36' };
            if (count <= 20) return { grid: 'grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 max-w-6xl', height: 'h-24 sm:h-32' };
            return { grid: 'grid-cols-4 sm:grid-cols-6 max-w-6xl', height: 'h-24 sm:h-28' };
        }

        function cardBgClass(index) {
            const list = CARD_COLOR_THEMES[state.theme] || CARD_COLOR_THEMES.random;
            return list[index % list.length];
        }

        function buildCardFaceMarkup(item) {
            if (item.type === 'image') {
                return `<img data-card-img="${escapeHTML(item.value)}" alt="Card picture" class="card-img bg-canvas rounded-lg border-2 border-line-muted p-1" />`;
            }
            const len = String(item.value).length;
            const txtSize = len > 18 ? 'text-base sm:text-lg' : len > 10 ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl';
            return `<span class="font-heading ${txtSize} font-bold break-words leading-tight px-1">${escapeHTML(item.value)}</span>`;
        }

        function hydrateCardImages(container) {
            container.querySelectorAll('img[data-card-img]').forEach((img) => {
                const raw = img.getAttribute('data-card-img');
                if (window.KlassKitMediaInput && typeof window.KlassKitMediaInput.applyImgSrc === 'function') {
                    window.KlassKitMediaInput.applyImgSrc(img, raw);
                } else {
                    img.src = raw;
                }
            });
        }

        function hideAllControlGroups() {
            els.btns.start.classList.add('is-hidden');
            els.btns.hide.classList.add('is-hidden');
            els.btns.revealGroup.classList.add('is-hidden');
            els.btns.missingReady.classList.add('is-hidden');
            els.btns.missingGuess.classList.add('is-hidden');
            els.btns.pairs.classList.add('is-hidden');
            els.timerBar.classList.add('is-hidden');
            els.pairsScoreboard.classList.add('is-hidden');
        }

        function setupCurrentModeBoard() {
            clearFlipTimeouts();
            state.isRevealing = false;
            hideAllControlGroups();
            syncStagePills();

            if (state.items.length === 0) {
                state.items = parseTextTokens(PRESETS.animals);
            }

            if (state.mode === 'missing') {
                if (state.items.length < 3) {
                    state.mode = 'blitz';
                    syncStagePills();
                    renderBlitzGrid();
                    return;
                }
                state.missingPhase = 'ready';
                state.missingIndices = [];
                renderMissingGrid();
            } else if (state.mode === 'pairs') {
                initPairsBoard();
            } else {
                renderBlitzGrid();
            }
        }

        function setMode(nextMode) {
            if (!['blitz', 'missing', 'pairs'].includes(nextMode)) return;
            if (nextMode === 'missing' && state.items.length < 3) {
                if (typeof window.showAlertModal === 'function') {
                    window.showAlertModal('Add at least 3 cards in Setup to play What\'s Missing!', {
                        title: 'Need 3+ Cards',
                        icon: 'help-circle',
                        iconColor: 'orange'
                    });
                }
                return;
            }
            state.mode = nextMode;
            els.inputs.mode.value = nextMode;
            if (!isHydrating && setsLib) setsLib.markDirty();
            setupCurrentModeBoard();
        }

        // --- MODE 1: MEMORY BLITZ ---
        function renderBlitzGrid() {
            const sizing = getGridSizing(state.items.length);
            els.grid.className = `grid gap-3 sm:gap-4 w-full ${sizing.grid}`;
            els.grid.innerHTML = '';

            state.items.forEach((item, index) => {
                const shell = document.createElement('div');
                shell.className = `memory-card-shell ${sizing.height}`;
                shell.setAttribute('role', 'button');
                shell.setAttribute('tabindex', '0');
                shell.setAttribute('aria-label', `Card ${index + 1}`);
                shell.innerHTML = `
                    <div class="memory-card-inner" id="card-${index}">
                        <div class="memory-card-face ${cardBgClass(index)} z-20">
                            ${buildCardFaceMarkup(item)}
                        </div>
                        <div class="memory-card-face memory-card-back z-10">
                            ${window.KlassKitCardBack
                                ? window.KlassKitCardBack.render({ variant: 'question' })
                                : '<span class="font-heading text-4xl sm:text-5xl text-ink-muted font-bold opacity-50">?</span>'}
                        </div>
                    </div>
                `;
                shell.onclick = () => toggleBlitzCard(index);
                shell.onkeydown = (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        toggleBlitzCard(index);
                    }
                };
                els.grid.appendChild(shell);
            });

            hydrateCardImages(els.grid);
            els.btns.start.classList.remove('is-hidden');
            els.status.textContent = `${state.items.length} cards ready • Memory Blitz`;
            refreshIcons();
        }

        function toggleBlitzCard(index) {
            if (!state.isRevealing) return;
            const inner = document.getElementById(`card-${index}`);
            if (!inner) return;
            inner.classList.toggle('rotate-y-180');
            AudioFX.playFlip();
            if (!inner.classList.contains('rotate-y-180') && state.items[index]?.type === 'text') {
                speakWord(state.items[index].value);
            }
        }

        function runCountdownBar(onExpire) {
            els.timerBar.classList.remove('is-hidden');
            let left = state.duration;
            els.timerNum.textContent = `${left}s`;
            els.timerFill.className = 'h-full bg-green w-full origin-left';
            els.timerFill.style.transition = 'none';
            els.timerFill.style.width = '100%';
            void els.timerFill.offsetWidth;
            els.timerFill.style.transition = `width ${state.duration}s linear`;
            els.timerFill.style.width = '0%';

            clearInterval(state.timerInterval);
            state.timerInterval = setInterval(() => {
                left--;
                els.timerNum.textContent = `${Math.max(0, left)}s`;
                if (left <= 5) {
                    els.timerFill.classList.remove('bg-green');
                    els.timerFill.classList.add('bg-pink');
                }
                if (left <= 0) {
                    clearInterval(state.timerInterval);
                    onExpire();
                }
            }, 1000);
        }

        function startMemorization() {
            if (state.mode !== 'blitz') setMode('blitz');
            clearFlipTimeouts();
            state.isRevealing = false;
            document.querySelectorAll('.memory-card-inner').forEach((c) => c.classList.remove('rotate-y-180'));

            els.btns.start.classList.add('is-hidden');
            els.btns.revealGroup.classList.add('is-hidden');
            els.btns.hide.classList.remove('is-hidden');

            AudioFX.ensureCtx();
            els.status.textContent = 'Memorize every card before the timer runs out!';
            runCountdownBar(hideCards);
        }

        function hideCards() {
            clearFlipTimeouts();
            state.isRevealing = true;
            AudioFX.playHide();
            document.querySelectorAll('.memory-card-inner').forEach((c, i) => {
                const tid = setTimeout(() => c.classList.add('rotate-y-180'), i * 28);
                state.flipTimeouts.push(tid);
            });
            els.timerBar.classList.add('is-hidden');
            els.btns.hide.classList.add('is-hidden');
            els.btns.revealGroup.classList.remove('is-hidden');
            els.status.textContent = 'TIME UP! Name them from memory, then tap to check.';
        }

        function revealAll() {
            clearFlipTimeouts();
            AudioFX.playReveal();
            document.querySelectorAll('.memory-card-inner').forEach((c, i) => {
                const tid = setTimeout(() => c.classList.remove('rotate-y-180'), i * 28);
                state.flipTimeouts.push(tid);
            });
            els.status.textContent = 'All answers revealed!';
        }

        function shuffleAndRestart() {
            state.items = shuffleArray(state.items);
            renderBlitzGrid();
            startMemorization();
        }

        // --- MODE 2: WHAT'S MISSING? ---
        function renderMissingGrid() {
            const sizing = getGridSizing(state.items.length);
            els.grid.className = `grid gap-3 sm:gap-4 w-full ${sizing.grid}`;
            els.grid.innerHTML = '';

            state.items.forEach((item, index) => {
                const isMissing = state.missingIndices.includes(index);
                const hideFace = isMissing && state.missingPhase === 'guessing';
                const shell = document.createElement('div');
                shell.className = `memory-card-shell ${sizing.height}`;
                shell.dataset.missingSlot = isMissing ? 'true' : 'false';
                shell.setAttribute('role', 'button');
                shell.setAttribute('tabindex', '0');
                shell.innerHTML = `
                    <div class="memory-card-inner ${hideFace ? 'rotate-y-180' : ''}" id="missing-card-${index}">
                        <div class="memory-card-face ${cardBgClass(index)} z-20">
                            ${buildCardFaceMarkup(item)}
                        </div>
                        <div class="memory-card-face memory-card-back z-10">
                            ${window.KlassKitCardBack
                                ? window.KlassKitCardBack.render({ variant: 'missing' })
                                : '<span class="font-heading text-4xl sm:text-5xl text-orange font-bold">?</span><span class="text-[10px] font-heading font-bold uppercase tracking-widest text-ink-muted mt-1">Missing!</span>'}
                        </div>
                    </div>
                `;
                shell.onclick = () => {
                    if (state.missingPhase === 'guessing' && isMissing) {
                        const inner = document.getElementById(`missing-card-${index}`);
                        if (inner) inner.classList.remove('rotate-y-180');
                        AudioFX.playReveal();
                        if (item.type === 'text') speakWord(item.value);
                    }
                };
                els.grid.appendChild(shell);
            });

            hydrateCardImages(els.grid);

            if (state.missingPhase === 'ready' || state.missingPhase === 'studying') {
                els.btns.missingReady.classList.remove('is-hidden');
                els.btns.missingGuess.classList.add('is-hidden');
                els.status.textContent = state.missingPhase === 'studying'
                    ? 'Study the board — 1 or 2 cards will vanish!'
                    : 'Press Start Study Timer or Vanish Now!';
            } else {
                els.btns.missingReady.classList.add('is-hidden');
                els.btns.missingGuess.classList.remove('is-hidden');
                els.status.textContent = state.missingPhase === 'revealed'
                    ? 'Did you spot what disappeared?'
                    : `WHAT IS MISSING? (${state.missingIndices.length} card${state.missingIndices.length === 1 ? '' : 's'} hidden)`;
            }
            refreshIcons();
        }

        function startMissingStudy() {
            clearFlipTimeouts();
            state.missingPhase = 'studying';
            state.missingIndices = [];
            renderMissingGrid();
            AudioFX.ensureCtx();
            runCountdownBar(triggerMissingVanish);
        }

        function triggerMissingVanish() {
            clearFlipTimeouts();
            els.timerBar.classList.add('is-hidden');
            state.items = shuffleArray(state.items);

            const pickLimit = Math.min(state.missingCount, Math.max(1, state.items.length - 2));
            let pool = state.items
                .map((item, idx) => ({ idx, key: `${item.type}:${item.value}` }))
                .filter((x) => !state.seenMissingValues.includes(x.key));
            if (pool.length < pickLimit) {
                state.seenMissingValues = [];
                pool = state.items.map((item, idx) => ({ idx, key: `${item.type}:${item.value}` }));
            }
            const chosen = shuffleArray(pool).slice(0, pickLimit);
            state.missingIndices = chosen.map((c) => c.idx);
            chosen.forEach((c) => state.seenMissingValues.push(c.key));
            state.missingPhase = 'guessing';
            AudioFX.playHide();
            renderMissingGrid();
        }

        function revealMissingCards() {
            clearFlipTimeouts();
            state.missingPhase = 'revealed';
            AudioFX.playWin();
            state.missingIndices.forEach((idx) => {
                const inner = document.getElementById(`missing-card-${idx}`);
                if (inner) inner.classList.remove('rotate-y-180');
                const item = state.items[idx];
                if (item && item.type === 'text') speakWord(item.value);
            });
            els.status.textContent = 'Missing card(s) revealed!';
            if (typeof window.confetti === 'function') {
                window.confetti({ particleCount: 90, spread: 60, origin: { y: 0.65 } });
            }
        }

        function nextMissingRound() {
            state.items = shuffleArray(state.items);
            state.missingPhase = 'ready';
            state.missingIndices = [];
            renderMissingGrid();
        }

        // --- MODE 3: CLASSIC PAIRS MATCH ---
        function buildPairsDeck() {
            const source = state.items.slice(0, 18);
            const rawCards = [];

            source.forEach((item, idx) => {
                const pairId = `pair_${idx}`;
                if (item.type === 'text' && item.match) {
                    rawCards.push({ pairId, type: 'text', value: item.value, flipped: false, matched: false });
                    rawCards.push({ pairId, type: 'text', value: item.match, flipped: false, matched: false });
                } else {
                    rawCards.push({ pairId, type: item.type, value: item.value, flipped: false, matched: false });
                    rawCards.push({ pairId, type: item.type, value: item.value, flipped: false, matched: false });
                }
            });

            return shuffleArray(rawCards);
        }

        function initPairsBoard() {
            clearFlipTimeouts();
            state.pairsDeck = buildPairsDeck();
            state.pairsOpen = [];
            state.pairsLocked = false;
            state.pairsMatchedCount = 0;
            state.pairsTotal = Math.floor(state.pairsDeck.length / 2);
            state.pairsMoves = 0;
            state.activeTeam = 0;
            state.teams = Array.from({ length: state.teamCount }, (_, i) => ({
                name: state.teamCount === 1 ? 'Solo Score' : `Team ${i + 1}`,
                score: 0
            }));

            els.pairsScoreboard.classList.remove('is-hidden');
            els.btns.pairs.classList.remove('is-hidden');
            renderPairsScoreboard();
            renderPairsGrid();
            els.status.textContent = state.teamCount > 1
                ? `${state.teams[0].name}'s turn — flip 2 cards!`
                : 'Flip 2 matching cards!';
        }

        function renderPairsScoreboard() {
            els.pairsTeamsList.innerHTML = '';
            state.teams.forEach((team, idx) => {
                const chip = document.createElement('div');
                const isTurn = state.teamCount > 1 && idx === state.activeTeam;
                chip.className = `team-score-chip ${isTurn ? 'is-active-turn' : ''}`;
                chip.innerHTML = `
                    <div class="flex items-center gap-2 min-w-0">
                        <span class="w-3 h-3 rounded-full border border-line shrink-0 ${TEAM_COLORS[idx % TEAM_COLORS.length]}"></span>
                        <span class="font-heading font-bold text-sm truncate">${escapeHTML(team.name)}</span>
                    </div>
                    <span class="sticker ${TEAM_COLORS[idx % TEAM_COLORS.length]} px-2 py-0.5 rounded-lg text-xs">${team.score}</span>
                `;
                els.pairsTeamsList.appendChild(chip);
            });
            els.pairsProgressBadge.textContent = `${state.pairsMatchedCount} / ${state.pairsTotal} pairs`;
            els.pairsMovesBadge.textContent = `${state.pairsMoves} move${state.pairsMoves === 1 ? '' : 's'}`;
        }

        function renderPairsGrid() {
            const sizing = getGridSizing(state.pairsDeck.length);
            els.grid.className = `grid gap-3 sm:gap-4 w-full ${sizing.grid}`;
            els.grid.innerHTML = '';

            state.pairsDeck.forEach((cardData, idx) => {
                const shell = document.createElement('div');
                shell.className = `memory-card-shell ${sizing.height} ${cardData.matched ? 'is-matched is-locked' : ''}`;
                shell.dataset.pairId = cardData.pairId;
                shell.dataset.pairsIndex = String(idx);
                shell.setAttribute('role', 'button');
                shell.setAttribute('tabindex', '0');
                shell.setAttribute('aria-label', `Pairs card ${idx + 1}`);

                const flippedClass = (cardData.flipped || cardData.matched) ? '' : 'rotate-y-180';
                shell.innerHTML = `
                    <div class="memory-card-inner ${flippedClass}" id="pairs-card-${idx}">
                        <div class="memory-card-face ${cardBgClass(idx)} z-20">
                            ${buildCardFaceMarkup(cardData)}
                        </div>
                        <div class="memory-card-face memory-card-back z-10">
                            ${window.KlassKitCardBack
                                ? window.KlassKitCardBack.render({ number: idx + 1 })
                                : `<span class="font-heading text-3xl sm:text-4xl text-ink-muted font-bold">${idx + 1}</span>`}
                        </div>
                    </div>
                `;
                shell.onclick = () => handlePairsFlip(idx);
                shell.onkeydown = (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handlePairsFlip(idx);
                    }
                };
                els.grid.appendChild(shell);
            });

            hydrateCardImages(els.grid);
            refreshIcons();
        }

        function handlePairsFlip(idx) {
            if (state.pairsLocked) return;
            const card = state.pairsDeck[idx];
            if (!card || card.flipped || card.matched) return;

            card.flipped = true;
            state.pairsOpen.push(idx);
            const inner = document.getElementById(`pairs-card-${idx}`);
            if (inner) inner.classList.remove('rotate-y-180');
            AudioFX.playFlip();
            if (card.type === 'text') speakWord(card.value);

            if (state.pairsOpen.length < 2) return;

            state.pairsMoves++;
            const [firstIdx, secondIdx] = state.pairsOpen;
            const firstCard = state.pairsDeck[firstIdx];
            const secondCard = state.pairsDeck[secondIdx];
            state.pairsLocked = true;

            if (firstCard.pairId === secondCard.pairId) {
                firstCard.matched = true;
                secondCard.matched = true;
                state.pairsMatchedCount++;
                state.teams[state.activeTeam].score++;
                state.pairsOpen = [];
                state.pairsLocked = false;

                [firstIdx, secondIdx].forEach((i) => {
                    const sh = els.grid.querySelector(`[data-pairs-index="${i}"]`);
                    if (sh) sh.classList.add('is-matched', 'is-locked');
                });
                renderPairsScoreboard();

                if (state.pairsMatchedCount >= state.pairsTotal) {
                    AudioFX.playWin();
                    if (typeof window.confetti === 'function') {
                        window.confetti({ particleCount: 140, spread: 75, origin: { y: 0.6 } });
                    }
                    if (state.teamCount > 1) {
                        const topScore = Math.max(...state.teams.map((t) => t.score));
                        const winners = state.teams.filter((t) => t.score === topScore).map((t) => t.name);
                        els.status.textContent = winners.length > 1
                            ? `Tie match! (${winners.join(' & ')})`
                            : `${winners[0]} wins the Pairs Match!`;
                    } else {
                        els.status.textContent = `All ${state.pairsTotal} pairs matched in ${state.pairsMoves} moves!`;
                    }
                } else {
                    AudioFX.playMatch();
                    els.status.textContent = state.teamCount > 1
                        ? `Match! ${state.teams[state.activeTeam].name} gets a bonus turn!`
                        : 'Nice match! Find the next pair.';
                }
            } else {
                AudioFX.playMismatch();
                [firstIdx, secondIdx].forEach((i) => {
                    const sh = els.grid.querySelector(`[data-pairs-index="${i}"]`);
                    if (sh) sh.classList.add('is-mismatch');
                });
                const tid = setTimeout(() => {
                    firstCard.flipped = false;
                    secondCard.flipped = false;
                    [firstIdx, secondIdx].forEach((i) => {
                        const innerEl = document.getElementById(`pairs-card-${i}`);
                        const sh = els.grid.querySelector(`[data-pairs-index="${i}"]`);
                        if (innerEl) innerEl.classList.add('rotate-y-180');
                        if (sh) sh.classList.remove('is-mismatch');
                    });
                    state.pairsOpen = [];
                    state.pairsLocked = false;
                    if (state.teamCount > 1) {
                        state.activeTeam = (state.activeTeam + 1) % state.teams.length;
                        els.status.textContent = `${state.teams[state.activeTeam].name}'s turn!`;
                    } else {
                        els.status.textContent = 'Not a pair — try again!';
                    }
                    renderPairsScoreboard();
                }, 700);
                state.flipTimeouts.push(tid);
            }
        }

        function peekPairs() {
            if (state.mode !== 'pairs' || state.pairsLocked) return;
            state.pairsLocked = true;
            AudioFX.playReveal();
            state.pairsDeck.forEach((c, idx) => {
                const inner = document.getElementById(`pairs-card-${idx}`);
                if (inner) inner.classList.remove('rotate-y-180');
            });
            const tid = setTimeout(() => {
                state.pairsDeck.forEach((c, idx) => {
                    if (!c.matched && !c.flipped) {
                        const inner = document.getElementById(`pairs-card-${idx}`);
                        if (inner) inner.classList.add('rotate-y-180');
                    }
                });
                state.pairsLocked = false;
            }, 1800);
            state.flipTimeouts.push(tid);
        }

        function resetPairsGame() {
            initPairsBoard();
        }

        // --- SOUND, TTS, THEME & FULLSCREEN ---
        function toggleSound() {
            AudioFX.muted = !AudioFX.muted;
            try { localStorage.setItem(SOUND_KEY, AudioFX.muted ? 'muted' : 'unmuted'); } catch (_) {}
            updateSoundUI();
            if (!AudioFX.muted) AudioFX.playFlip();
        }

        function updateSoundUI() {
            if (els.soundBtn) els.soundBtn.setAttribute('aria-pressed', String(!AudioFX.muted));
            if (els.soundIconSlot) {
                els.soundIconSlot.innerHTML = `<i data-lucide="${AudioFX.muted ? 'volume-x' : 'volume-2'}" class="w-4 h-4 ${AudioFX.muted ? 'text-ink-muted' : 'text-green-ink'}"></i>`;
            }
            refreshIcons();
        }

        function setTtsEnabled(enabled) {
            state.ttsEnabled = Boolean(enabled);
        }

        function toggleTts() {
            state.ttsEnabled = !state.ttsEnabled;
            const cb = document.getElementById('input-tts-toggle');
            if (cb) cb.checked = state.ttsEnabled;
        }

        function syncThemeIcon() {
            const isDark = document.documentElement.classList.contains('dark');
            if (els.themeIconSlot) {
                els.themeIconSlot.innerHTML = `<i data-lucide="${isDark ? 'sun' : 'moon'}" class="w-4 h-4 ${isDark ? 'text-orange' : ''}"></i>`;
            }
            refreshIcons();
        }

        function toggleTheme() {
            const nextDark = !document.documentElement.classList.contains('dark');
            if (window.KlassKitTheme && typeof window.KlassKitTheme.setDark === 'function') {
                window.KlassKitTheme.setDark(nextDark);
            } else if (window.KlassKitTheme && typeof window.KlassKitTheme.applyMode === 'function') {
                window.KlassKitTheme.applyMode(nextDark);
            } else {
                document.documentElement.classList.toggle('dark', nextDark);
            }
            try { localStorage.setItem('theme_card-memory', nextDark ? 'dark' : 'light'); } catch (_) {}
            syncThemeIcon();
        }

        function syncFullscreenIcon() {
            const isFs = Boolean(document.fullscreenElement || document.body.classList.contains('is-stage-fullscreen'));
            if (els.fullscreenIconSlot) {
                els.fullscreenIconSlot.innerHTML = `<i data-lucide="${isFs ? 'minimize-2' : 'maximize-2'}" class="w-4 h-4"></i>`;
            }
            refreshIcons();
        }

        async function toggleFullscreen() {
            if (document.fullscreenElement) {
                try { await document.exitFullscreen(); } catch (_) {}
                document.body.classList.remove('is-stage-fullscreen');
            } else {
                try {
                    await document.documentElement.requestFullscreen();
                    document.body.classList.add('is-stage-fullscreen');
                } catch (_) {
                    document.body.classList.toggle('is-stage-fullscreen');
                }
            }
            syncFullscreenIcon();
        }

        // --- EVENTS & BOOTSTRAP ---
        function setupDragDrop() {
            const zone = els.dropZone;
            if (!zone) return;
            const prevent = (e) => { e.preventDefault(); e.stopPropagation(); };
            ['dragenter', 'dragover', 'dragleave', 'drop'].forEach((ev) => zone.addEventListener(ev, prevent));
            ['dragenter', 'dragover'].forEach((ev) => zone.addEventListener(ev, () => zone.classList.add('drag-over')));
            ['dragleave', 'drop'].forEach((ev) => zone.addEventListener(ev, () => zone.classList.remove('drag-over')));
            zone.addEventListener('drop', (e) => handleFiles(e.dataTransfer?.files));
        }

        function setupListeners() {
            els.inputs.words.addEventListener('input', () => {
                updateSetupCount();
                if (!isHydrating && setsLib) setsLib.markDirty();
            });
            [els.inputs.time, els.inputs.theme, els.inputs.mode, els.inputs.teams, els.inputs.missingCount].forEach((ctrl) => {
                ctrl.addEventListener('change', () => {
                    if (!isHydrating && setsLib) setsLib.markDirty();
                });
            });

            els.modal.addEventListener('click', (e) => {
                if (e.target === els.modal) closeSetup();
            });

            window.addEventListener('klasskit:theme-change', syncThemeIcon);
            document.addEventListener('fullscreenchange', syncFullscreenIcon);

            document.addEventListener('keydown', (e) => {
                const inputModal = document.getElementById('universalInputModal');
                const urlModal = document.getElementById('kk-media-url-modal');
                const isAlertOpen = (inputModal && !inputModal.classList.contains('hidden')) || Boolean(urlModal);
                const isSetupOpen = els.modal.classList.contains('open');
                const isBulkOpen = bulkImportModal && bulkImportModal.overlay && bulkImportModal.overlay.classList.contains('open');

                if (e.key === 'Escape' && isSetupOpen && !isBulkOpen && !isAlertOpen) {
                    closeSetup();
                    return;
                }

                const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
                if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;
                if (isSetupOpen || isBulkOpen || isAlertOpen) return;

                if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey) {
                    e.preventDefault();
                    toggleFullscreen();
                } else if (e.key === ' ' && state.mode === 'blitz' && tag !== 'BUTTON') {
                    if (!els.btns.start.classList.contains('is-hidden')) {
                        e.preventDefault();
                        startMemorization();
                    } else if (!els.btns.hide.classList.contains('is-hidden')) {
                        e.preventDefault();
                        hideCards();
                    }
                } else if ((e.key === 'r' || e.key === 'R') && state.mode === 'blitz' && !els.btns.revealGroup.classList.contains('is-hidden')) {
                    e.preventDefault();
                    revealAll();
                }
            });
        }

        async function init() {
            if (typeof window.requireAuth === 'function') {
                try { await window.requireAuth(); } catch (_) {}
            }

            syncThemeIcon();
            updateSoundUI();
            syncFullscreenIcon();
            setupDragDrop();
            setupBulkImport();
            setupListeners();

            if (window.KlassKitSets && typeof window.KlassKitSets.create === 'function') {
                let hadWorkspace = false;
                setsLib = window.KlassKitSets.create({
                    id: 'card-memory',
                    appId: 'card-memory',
                    title: 'Saved Memory Decks',
                    accentColor: 'orange',
                    unitLabel: 'deck',
                    unitLabelPlural: 'decks',
                    untitledLabel: 'Untitled Deck',
                    unsavedSessionLabel: 'Unsaved Deck',
                    mountBar: '#sets-library-slot',
                    inlineLibrary: true,
                    enableCtrlS: true,
                    storageKey: 'kk_card_memory_ws',
                    libraryKey: 'kk_card_memory_sets',
                    metaKey: 'kk_card_memory_meta',
                    cloudToolKey: 'card-memory',
                    useToolSetsTable: true,
                    getWorkspace: buildWorkspaceFromInputs,
                    serializeSet: (ws) => normalizeWorkspace(ws),
                    deserializeSet: (rec) => normalizeWorkspace(rec),
                    getSetMeta: (rec) => {
                        const n = normalizeWorkspace(rec);
                        const label = n.mode === 'pairs' ? 'Pairs' : n.mode === 'missing' ? "What's Missing" : 'Blitz';
                        return `${n.items.length} cards • ${label}`;
                    },
                    isWorkspacePristine: (ws) => normalizeWorkspace(ws).items.length === 0,
                    applyWorkspace: (ws) => applyWorkspace(ws, { shuffle: false }),
                    createBlankWorkspace: () => applyWorkspace({ items: parseTextTokens(PRESETS.animals), duration: 20, theme: 'random', mode: 'blitz' }),
                    legacyImport: async () => {
                        if (typeof window.loadProgress !== 'function') return { workspace: null };
                        try {
                            const legacy = await window.loadProgress('card-memory');
                            if (legacy && Array.isArray(legacy.items) && legacy.items.length > 0) {
                                return { workspace: normalizeWorkspace(legacy) };
                            }
                        } catch (_) {}
                        return { workspace: null };
                    },
                    parseCloudPayload: (raw) => {
                        if (!raw || typeof raw !== 'object') return {};
                        if (raw.workspace || Array.isArray(raw.sets) || raw.meta || raw.deletedIds) {
                            return {
                                workspace: raw.workspace ? normalizeWorkspace(raw.workspace) : null,
                                sets: Array.isArray(raw.sets) ? raw.sets : [],
                                meta: raw.meta,
                                deletedIds: raw.deletedIds
                            };
                        }
                        if (Array.isArray(raw.items)) {
                            return {
                                workspace: !hadWorkspace ? normalizeWorkspace(raw) : null
                            };
                        }
                        return {};
                    },
                    buildCloudPayload: ({ workspace, sets, meta, deletedIds, useToolSetsTable }) => {
                        const norm = normalizeWorkspace(workspace);
                        const base = {
                            items: norm.items,
                            duration: norm.duration,
                            theme: norm.theme,
                            workspace: norm,
                            meta,
                            deletedIds
                        };
                        return useToolSetsTable ? base : { ...base, sets };
                    }
                });

                isHydrating = true;
                try {
                    const boot = setsLib.initLocal();
                    hadWorkspace = Boolean(boot?.workspace);
                    if (boot?.workspace) {
                        applyWorkspace(boot.workspace);
                    } else {
                        applyWorkspace({ items: parseTextTokens(PRESETS.animals), duration: 20, theme: 'random', mode: 'blitz' });
                    }
                    setsLib.renderBar();
                    await setsLib.runLegacyImport();
                    await setsLib.syncFromCloud();
                } finally {
                    isHydrating = false;
                }
            } else {
                let legacy = null;
                if (typeof window.loadProgress === 'function') {
                    try { legacy = await window.loadProgress('card-memory'); } catch (_) {}
                }
                applyWorkspace(legacy || { items: parseTextTokens(PRESETS.animals), duration: 20, theme: 'random', mode: 'blitz' });
            }

            refreshIcons();

            const cmPbSlot = document.getElementById('card-memory-picture-bank');
            if (cmPbSlot && window.KlassKitPictureBank) {
                window.__cmPictureBank = window.KlassKitPictureBank.mount(cmPbSlot, {
                    toolId: 'card-memory',
                    title: 'Picture Bank',
                    hint: 'Add from Media Library, drop, or paste images into this deck',
                    columns: 4,
                    getSetId: () => setsLib ? (setsLib.getActiveId() || 'workspace') : 'workspace',
                    getPool: () => state.pendingImages.map((src, i) => ({ id: `cm_${i}`, src })),
                    setPool: (next) => {
                        state.pendingImages = next.map(item => item.src);
                        updatePreview();
                        updateSetupCount();
                        if (!isHydrating && setsLib) setsLib.markDirty();
                    },
                    onRemoveSrc: () => {
                        updatePreview();
                        updateSetupCount();
                        if (!isHydrating && setsLib) setsLib.markDirty();
                    },
                    onClearAll: () => {
                        state.pendingImages = [];
                        updatePreview();
                        updateSetupCount();
                        if (!isHydrating && setsLib) setsLib.markDirty();
                    }
                });
            }
        }

        return {
            init,
            openSetup,
            closeSetup,
            openBulkImport,
            addImageUrl,
            handleFiles,
            removeImage,
            usePreset,
            dedupeWords,
            clearAll,
            saveSetup,
            setMode,
            startMemorization,
            hideCards,
            revealAll,
            shuffleAndRestart,
            startMissingStudy,
            triggerMissingVanish,
            revealMissingCards,
            nextMissingRound,
            peekPairs,
            resetPairsGame,
            toggleSound,
            toggleTts,
            setTtsEnabled,
            toggleTheme,
            toggleFullscreen
        };
    })();

    window.Game = Game;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', Game.init);
    } else {
        Game.init();
    }

    const IS_SV_PLAYER = new URLSearchParams(location.search).has('player') || new URLSearchParams(location.search).has('sv');
    const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('cardmemory-sync') : null;
    if (bc) {
        let raf = null;
        const pushSnapshot = () => {
            if (IS_SV_PLAYER) return;
            const grid = document.getElementById('game-grid');
            const board = document.getElementById('pairs-scoreboard');
            if (!grid) return;
            try {
                bc.postMessage({
                    type: 'stage-snapshot',
                    gridClass: grid.className,
                    gridStyle: grid.getAttribute('style') || '',
                    gridHtml: grid.innerHTML,
                    boardHidden: board ? board.classList.contains('is-hidden') : true,
                    boardHtml: board ? board.innerHTML : ''
                });
            } catch (_) {}
        };
        const schedulePush = () => {
            if (raf) return;
            raf = requestAnimationFrame(() => { raf = null; pushSnapshot(); });
        };
        if (IS_SV_PLAYER) {
            let retryId = null;
            bc.onmessage = (evt) => {
                const d = evt && evt.data;
                if (!d || d.type !== 'stage-snapshot') return;
                if (retryId) { clearInterval(retryId); retryId = null; }
                const grid = document.getElementById('game-grid');
                const board = document.getElementById('pairs-scoreboard');
                if (grid) {
                    if (d.gridClass) grid.className = d.gridClass;
                    if (d.gridStyle) grid.setAttribute('style', d.gridStyle);
                    grid.innerHTML = d.gridHtml || '';
                }
                if (board) {
                    board.classList.toggle('is-hidden', Boolean(d.boardHidden));
                    board.innerHTML = d.boardHtml || '';
                }
            };
            const ping = () => { try { bc.postMessage({ type: 'player-ready' }); } catch (_) {} };
            ping();
            retryId = setInterval(ping, 700);
        } else {
            bc.onmessage = (evt) => { if (evt.data?.type === 'player-ready') pushSnapshot(); };
            const target = document.getElementById('stageMain');
            if (target && typeof MutationObserver !== 'undefined') {
                new MutationObserver(schedulePush).observe(target, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
            }
            document.querySelector('[data-kk-sv-broadcast]')?.addEventListener('click', () => setTimeout(pushSnapshot, 250));
        }
    }
})();
