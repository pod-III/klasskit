/* ============================================
   UNSCRAMBLE SENTENCE - Drag, Tap & FLIP Engine
   KlassKit 1.9.1 Modular Script
   ============================================ */

(function () {
    'use strict';

    var LS_KEY_SENTENCES = 'sentenceBuilderSentences_v2';
    var LS_KEY_THEME = 'theme_sentence-unscrambler';
    var PREFS_KEY = 'kk_sentence_unscrambler_prefs_v2';
    var setsLib = null;
    var hasLibraryWorkspace = false;

    var PRESETS = [
        {
            name: 'Simple Present',
            text: 'The cat sat on the mat.\nI like to eat apples.\nThe sun is very hot.\nShe has a new phone\nWe work together',
            cls: 'bg-green text-white'
        },
        {
            name: 'Present Continuous',
            text: 'She is reading a book.\nThey are playing soccer.\nWe are going to the park.\nThey are eating lunch\nI am doing homework',
            cls: 'bg-pink text-white'
        },
        {
            name: 'Questions',
            text: 'What time is it?\nWhere are you going?\nHow do you do?\nWhen is your birthday?',
            cls: 'bg-orange text-white'
        },
        {
            name: 'Past Tense',
            text: 'Yesterday I walked to school.\nThey ate dinner together.\nShe finished her homework early.',
            cls: 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
        }
    ];

    var state = {
        rawText: '',
        sentences: [],
        currentIndex: 0,
        orderMode: 'sequential', // 'sequential' | 'shuffled'
        soundEnabled: true,
        solved: false,
        selectedCard: null,
        lastDragEndTime: 0,
        sortableInstance: null,
        toastTimer: null,
        cloudSyncTimer: null,
        audioCtx: null
    };

    // --- Safe DOM & Helper Utilities ---
    function $(id) {
        return document.getElementById(id);
    }

    function escapeHTML(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function refreshIcons() {
        if (window.lucide && typeof window.lucide.createIcons === 'function') {
            window.lucide.createIcons();
        }
    }

    function setSlotIcon(slotId, iconName, iconClass) {
        var slot = $(slotId);
        if (!slot) return;
        slot.innerHTML = '<i data-lucide="' + escapeHTML(iconName) + '" class="' + escapeHTML(iconClass || 'w-4 h-4') + '"></i>';
        refreshIcons();
    }

    function readJSONStorage(key, fallback) {
        try {
            var raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (e) {
            return fallback;
        }
    }

    function showToast(message, iconName) {
        var banner = $('toastBanner');
        var textEl = $('toastText');
        if (!banner || !textEl) return;

        textEl.textContent = message;
        setSlotIcon('toastIconSlot', iconName || 'info', 'w-4 h-4 text-blue');
        banner.classList.add('open');

        if (state.toastTimer) clearTimeout(state.toastTimer);
        state.toastTimer = setTimeout(function () {
            banner.classList.remove('open');
        }, 2500);
    }

    // --- Web Audio SFX Engine ---
    function getAudioCtx() {
        if (state.audioCtx) return state.audioCtx;
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        try {
            state.audioCtx = new Ctx();
            return state.audioCtx;
        } catch (e) {
            return null;
        }
    }

    function playTone(type) {
        if (!state.soundEnabled) return;
        var ctx = getAudioCtx();
        if (!ctx) return;

        try {
            if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
                ctx.resume();
            }
            var now = ctx.currentTime;
            var notes = {
                click: [{ freq: 500, dur: 0.055, delay: 0, wave: 'triangle', vol: 0.07 }],
                swap: [{ freq: 420, dur: 0.06, delay: 0, wave: 'sine', vol: 0.08 }, { freq: 580, dur: 0.08, delay: 0.04, wave: 'sine', vol: 0.08 }],
                hint: [{ freq: 620, dur: 0.08, delay: 0, wave: 'triangle', vol: 0.09 }, { freq: 820, dur: 0.11, delay: 0.07, wave: 'triangle', vol: 0.09 }],
                correct: [{ freq: 523.25, dur: 0.1, delay: 0, wave: 'triangle', vol: 0.11 }, { freq: 659.25, dur: 0.12, delay: 0.08, wave: 'triangle', vol: 0.12 }, { freq: 783.99, dur: 0.18, delay: 0.16, wave: 'triangle', vol: 0.13 }],
                wrong: [{ freq: 240, dur: 0.11, delay: 0, wave: 'sawtooth', vol: 0.06 }, { freq: 185, dur: 0.15, delay: 0.09, wave: 'sawtooth', vol: 0.06 }],
                win: [
                    { freq: 523.25, dur: 0.11, delay: 0, wave: 'triangle', vol: 0.11 },
                    { freq: 659.25, dur: 0.11, delay: 0.09, wave: 'triangle', vol: 0.11 },
                    { freq: 783.99, dur: 0.11, delay: 0.18, wave: 'triangle', vol: 0.11 },
                    { freq: 1046.5, dur: 0.28, delay: 0.27, wave: 'triangle', vol: 0.14 }
                ]
            };

            var seq = notes[type] || notes.click;
            seq.forEach(function (n) {
                var osc = ctx.createOscillator();
                var gain = ctx.createGain();
                osc.type = n.wave;
                osc.frequency.setValueAtTime(n.freq, now + n.delay);
                gain.gain.setValueAtTime(0.001, now + n.delay);
                gain.gain.exponentialRampToValueAtTime(n.vol, now + n.delay + 0.015);
                gain.gain.exponentialRampToValueAtTime(0.001, now + n.delay + n.dur);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now + n.delay);
                osc.stop(now + n.delay + n.dur + 0.02);
            });
        } catch (e) { /* audio fallback */ }
    }

    // --- Theme, Sound & Order Preferences ---
    function savePrefs() {
        try {
            localStorage.setItem(PREFS_KEY, JSON.stringify({
                soundEnabled: state.soundEnabled,
                orderMode: state.orderMode
            }));
        } catch (e) { /* quota guard */ }
    }

    function updateThemeUI() {
        var isDark = document.documentElement.classList.contains('dark');
        setSlotIcon('themeToggleIconSlot', isDark ? 'sun' : 'moon', 'w-4 h-4');
        var btn = $('themeToggleBtn');
        if (btn) btn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
    }

    function toggleTheme() {
        var nextDark = !document.documentElement.classList.contains('dark');
        document.documentElement.classList.toggle('dark', nextDark);
        try {
            localStorage.setItem(LS_KEY_THEME, nextDark ? 'dark' : 'light');
        } catch (e) { /* ignore */ }
        updateThemeUI();
        playTone('click');
    }

    function updateSoundUI() {
        setSlotIcon('soundIconSlot', state.soundEnabled ? 'volume-2' : 'volume-x', 'w-4 h-4');
        var btn = $('soundToggleBtn');
        if (btn) btn.setAttribute('aria-pressed', state.soundEnabled ? 'true' : 'false');
    }

    function toggleSound() {
        state.soundEnabled = !state.soundEnabled;
        updateSoundUI();
        savePrefs();
        if (state.soundEnabled) playTone('click');
        showToast(state.soundEnabled ? 'Sound effects on' : 'Sound effects muted', state.soundEnabled ? 'volume-2' : 'volume-x');
    }

    function updateOrderUI() {
        var isShuffled = state.orderMode === 'shuffled';
        setSlotIcon('orderModeIconSlot', isShuffled ? 'shuffle' : 'list-ordered', 'w-4 h-4 text-pink');
        var lbl = $('orderModeLabel');
        if (lbl) lbl.textContent = isShuffled ? 'Shuffled' : 'Sequential';
    }

    function toggleOrderMode() {
        state.orderMode = state.orderMode === 'sequential' ? 'shuffled' : 'sequential';
        updateOrderUI();
        savePrefs();
        playTone('click');

        if (state.rawText.trim()) {
            buildSentenceQueue(state.rawText, 0);
            if (state.sentences.length > 0) {
                loadRound();
                showToast(
                    state.orderMode === 'shuffled' ? 'Lesson shuffled' : 'Lesson reset to sequential order',
                    state.orderMode === 'shuffled' ? 'shuffle' : 'list-ordered'
                );
            }
        }
    }

    // --- Cloud Sync & Storage ---
    function persistSentencesLocally(rawText) {
        state.rawText = rawText;
        try {
            localStorage.setItem(LS_KEY_SENTENCES, rawText);
        } catch (e) { /* ignore */ }
    }

    function syncProgressToCloud(immediate) {
        if (!setsLib && typeof window.saveProgress !== 'function') return;
        if (state.cloudSyncTimer) clearTimeout(state.cloudSyncTimer);
        var delay = immediate ? 0 : 400;
        state.cloudSyncTimer = setTimeout(function () {
            if (setsLib) {
                setsLib.syncNow();
                return;
            }
            try {
                window.saveProgress('sentence_unscrambler', {
                    rawText: state.rawText,
                    currentIndex: state.currentIndex
                });
            } catch (e) { /* ignore */ }
        }, delay);
    }

    function getWorkspace() {
        var input = $('sentenceInput');
        return { rawText: input ? input.value : state.rawText };
    }

    function applyWorkspace(workspace) {
        var input = $('sentenceInput');
        if (!input || !workspace || typeof workspace.rawText !== 'string') return;
        input.value = workspace.rawText;
        updateSetupSentenceCount();
    }

    function markWorkspaceDirty() {
        if (setsLib) setsLib.markDirty();
    }

    function initSetsLibrary() {
        if (!window.KlassKitSets || typeof window.KlassKitSets.create !== 'function') {
            hydrateCloudProgress();
            return;
        }
        setsLib = window.KlassKitSets.create({
            id: 'sentence-unscrambler',
            appId: 'sentence-unscrambler',
            title: 'Saved Sentence Sets',
            accentColor: 'orange',
            unitLabel: 'set',
            unitLabelPlural: 'sets',
            untitledLabel: 'Untitled Set',
            unsavedSessionLabel: 'Unsaved Set',
            mountBar: '#sets-library-slot',
            inlineLibrary: true,
            storageKey: 'kk_sentence_unscrambler_workspace',
            libraryKey: 'kk_sentence_unscrambler_sets',
            metaKey: 'kk_sentence_unscrambler_meta',
            cloudToolKey: 'sentence_unscrambler',
            useToolSetsTable: true,
            getWorkspace: getWorkspace,
            applyWorkspace: applyWorkspace,
            serializeSet: function (workspace) { return { rawText: workspace.rawText }; },
            deserializeSet: function (record) { return { rawText: record.rawText }; },
            getSetMeta: function (record) {
                var count = parseSentences(record.rawText).length;
                return count + (count === 1 ? ' sentence' : ' sentences');
            },
            isWorkspacePristine: function (workspace) {
                return !String(workspace.rawText || '').trim() && !(setsLib && setsLib.isDirty());
            },
            createBlankWorkspace: function () { applyWorkspace({ rawText: '' }); },
            parseCloudPayload: function (raw) {
                if (!raw || typeof raw !== 'object') return {};
                var hadLocalLesson = Boolean(state.rawText.trim());
                if (!hadLocalLesson && typeof raw.rawText === 'string' && raw.rawText.trim()) {
                    persistSentencesLocally(raw.rawText);
                    buildSentenceQueue(raw.rawText, typeof raw.currentIndex === 'number' ? raw.currentIndex : 0);
                    loadRound();
                }
                var workspace = raw.workspace;
                if (!workspace && !hadLocalLesson && typeof raw.rawText === 'string' && raw.rawText.trim() && !hasLibraryWorkspace) {
                    workspace = { rawText: raw.rawText, updatedAt: Date.now() };
                }
                return { workspace: workspace, sets: raw.sets, meta: raw.meta, deletedIds: raw.deletedIds };
            },
            buildCloudPayload: function (data) {
                var base = {
                    rawText: state.rawText,
                    currentIndex: state.currentIndex,
                    workspace: data.workspace,
                    meta: data.meta,
                    deletedIds: data.deletedIds
                };
                if (!data.useToolSetsTable) base.sets = data.sets;
                return base;
            }
        });
        var boot = setsLib.initLocal();
        hasLibraryWorkspace = Boolean(boot && boot.workspace);
        if (hasLibraryWorkspace) applyWorkspace(boot.workspace);
        setsLib.renderBar();
        setsLib.syncFromCloud();
    }

    async function hydrateCloudProgress() {
        try {
            if (typeof window.requireAuth === 'function') {
                await window.requireAuth();
            }
            if (typeof window.loadProgress === 'function') {
                var cloudData = await window.loadProgress('sentence_unscrambler');
                if (cloudData && typeof cloudData.rawText === 'string' && cloudData.rawText.trim()) {
                    var localRaw = '';
                    try { localRaw = localStorage.getItem(LS_KEY_SENTENCES) || ''; } catch (e) { /* ignore */ }
                    if (!localRaw.trim()) {
                        persistSentencesLocally(cloudData.rawText);
                        var inputEl = $('sentenceInput');
                        if (inputEl) {
                            inputEl.value = cloudData.rawText;
                            updateSetupSentenceCount();
                        }
                        var idx = typeof cloudData.currentIndex === 'number' ? cloudData.currentIndex : 0;
                        buildSentenceQueue(cloudData.rawText, idx);
                        if (state.sentences.length > 0) {
                            loadRound();
                        }
                    }
                }
            }
        } catch (e) {
            // Silent offline fallback
        }
    }

    // --- Scrambling Utilities ---
    function parseSentences(rawText) {
        return String(rawText || '')
            .split(/\n+/)
            .map(function (s) { return s.trim(); })
            .filter(Boolean);
    }

    function tokenizeSentence(sentence) {
        return String(sentence || '').trim().split(/\s+/).filter(Boolean);
    }

    function shuffleArrayNonIdentity(arr, previousKey) {
        if (!Array.isArray(arr) || arr.length <= 1) return arr.slice();
        var originalKey = arr.join('\x00');
        var distinct = new Set(arr);
        if (distinct.size <= 1) return arr.slice();

        var copy = arr.slice();
        for (var attempt = 0; attempt < 16; attempt++) {
            copy = arr.slice();
            for (var i = copy.length - 1; i > 0; i--) {
                var j = Math.floor(Math.random() * (i + 1));
                var tmp = copy[i];
                copy[i] = copy[j];
                copy[j] = tmp;
            }
            var candidateKey = copy.join('\x00');
            if (candidateKey !== originalKey && (!previousKey || candidateKey !== previousKey || distinct.size <= 2)) {
                return copy;
            }
        }

        copy = arr.slice();
        for (var k = 0; k < copy.length - 1; k++) {
            if (copy[k] !== copy[k + 1]) {
                var swap = copy[k];
                copy[k] = copy[k + 1];
                copy[k + 1] = swap;
                break;
            }
        }
        return copy;
    }

    function buildSentenceQueue(rawText, startIndex) {
        var list = parseSentences(rawText);
        if (state.orderMode === 'shuffled' && list.length > 1) {
            state.sentences = shuffleArrayNonIdentity(list);
        } else {
            state.sentences = list;
        }

        if (!state.sentences.length) {
            state.currentIndex = 0;
        } else {
            var idx = typeof startIndex === 'number' ? startIndex : 0;
            state.currentIndex = Math.max(0, Math.min(idx, state.sentences.length - 1));
        }
    }

    // --- Presets & Setup Modal ---
    function renderPresets(containerId) {
        var container = $(containerId);
        if (!container) return;
        container.innerHTML = PRESETS.map(function (preset, idx) {
            return '<button type="button" onclick="App.applyPreset(' + idx + ')" class="btn-chunky px-3 py-2 rounded-xl border-2 border-dark dark:border-slate-500 shadow-hard-sm font-heading text-xs font-bold uppercase tracking-wider ' + preset.cls + '">' +
                escapeHTML(preset.name) +
                '</button>';
        }).join('');
    }

    function updateSetupSentenceCount() {
        var inputEl = $('sentenceInput');
        var badge = $('setupSentenceCount');
        if (!inputEl || !badge) return;
        var count = parseSentences(inputEl.value).length;
        badge.textContent = count + (count === 1 ? ' sentence' : ' sentences');
    }

    function openSetupModal() {
        var modal = $('setupModal');
        updateSetupSentenceCount();
        if (modal) modal.classList.add('open');
        playTone('click');
    }

    function closeSetupModal() {
        var modal = $('setupModal');
        if (modal) modal.classList.remove('open');
        playTone('click');
    }

    function openSetupFromWin() {
        var winModal = $('winModal');
        if (winModal) winModal.classList.remove('open');
        openSetupModal();
    }

    function clearSentences() {
        var inputEl = $('sentenceInput');
        if (!inputEl) return;
        inputEl.value = '';
        updateSetupSentenceCount();
        markWorkspaceDirty();
        playTone('click');
        inputEl.focus();
    }

    function applyPreset(idx) {
        var preset = PRESETS[idx];
        if (!preset) return;

        var modal = $('setupModal');
        var modalIsOpen = modal && modal.classList.contains('open');
        var inputEl = $('sentenceInput');
        if (inputEl) {
            inputEl.value = preset.text;
            updateSetupSentenceCount();
            markWorkspaceDirty();
        }

        if (modalIsOpen) {
            playTone('click');
            showToast('Loaded preset: ' + preset.name, 'sparkles');
        } else {
            persistSentencesLocally(preset.text);
            buildSentenceQueue(preset.text, 0);
            loadRound();
            syncProgressToCloud(true);
            playTone('swap');
            showToast('Started: ' + preset.name, 'sparkles');
        }
    }

    function startGame() {
        var inputEl = $('sentenceInput');
        var raw = inputEl ? inputEl.value : state.rawText;
        var parsed = parseSentences(raw);
        if (!parsed.length) {
            playTone('wrong');
            showToast('Please enter at least one sentence.', 'triangle-alert');
            if (inputEl) inputEl.focus();
            return;
        }

        persistSentencesLocally(raw);
        buildSentenceQueue(raw, 0);
        var modal = $('setupModal');
        if (modal) modal.classList.remove('open');
        loadRound();
        syncProgressToCloud(true);
        playTone('swap');
    }

    // --- Word Cards, Drag, Tap-to-Swap, Keyboard Reorder ---
    function getCards() {
        var container = $('wordContainer');
        if (!container) return [];
        return Array.prototype.slice.call(container.querySelectorAll('.word-card'));
    }

    function clearTileFeedbackStates() {
        getCards().forEach(function (card) {
            card.classList.remove('is-correct-pos', 'is-wrong-pos', 'is-revealed-pos');
        });
        var fb = $('feedbackMsg');
        if (fb) {
            fb.classList.add('is-hidden');
            fb.textContent = '';
        }
    }

    function swapDomNodes(nodeA, nodeB) {
        var parent = nodeA && nodeA.parentNode;
        if (!parent || nodeB.parentNode !== parent || nodeA === nodeB) return;
        var marker = document.createElement('span');
        parent.insertBefore(marker, nodeA);
        parent.insertBefore(nodeA, nodeB);
        parent.insertBefore(nodeB, marker);
        parent.removeChild(marker);
    }

    function handleCardClick(ev) {
        if (state.solved || (Date.now() - state.lastDragEndTime < 250)) return;
        var card = ev.currentTarget;
        if (!card) return;

        clearTileFeedbackStates();

        if (!state.selectedCard) {
            state.selectedCard = card;
            card.classList.add('is-selected');
            card.setAttribute('aria-pressed', 'true');
            playTone('click');
            return;
        }

        if (state.selectedCard === card) {
            card.classList.remove('is-selected');
            card.setAttribute('aria-pressed', 'false');
            state.selectedCard = null;
            playTone('click');
            return;
        }

        var firstCard = state.selectedCard;
        firstCard.classList.remove('is-selected');
        firstCard.setAttribute('aria-pressed', 'false');
        state.selectedCard = null;

        swapDomNodes(firstCard, card);
        playTone('swap');
    }

    function handleCardKeyDown(ev) {
        if (state.solved) return;
        if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            handleCardClick(ev);
            return;
        }
        if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;

        var card = ev.currentTarget;
        var container = $('wordContainer');
        if (!card || !container) return;

        ev.preventDefault();
        clearTileFeedbackStates();
        if (state.selectedCard) {
            state.selectedCard.classList.remove('is-selected');
            state.selectedCard.setAttribute('aria-pressed', 'false');
            state.selectedCard = null;
        }

        var cards = getCards();
        var idx = cards.indexOf(card);
        if (idx === -1) return;

        if (ev.key === 'ArrowLeft' && idx > 0) {
            container.insertBefore(card, cards[idx - 1]);
            card.focus();
            playTone('swap');
        } else if (ev.key === 'ArrowRight' && idx < cards.length - 1) {
            container.insertBefore(cards[idx + 1], card);
            card.focus();
            playTone('swap');
        }
    }

    function renderWordTiles(tokens) {
        var container = $('wordContainer');
        if (!container) return;

        if (state.sortableInstance && typeof state.sortableInstance.destroy === 'function') {
            try { state.sortableInstance.destroy(); } catch (e) { /* ignore */ }
            state.sortableInstance = null;
        }

        state.selectedCard = null;
        container.innerHTML = '';

        tokens.forEach(function (tok) {
            var tile = document.createElement('div');
            tile.className = 'word-card';
            tile.setAttribute('tabindex', '0');
            tile.setAttribute('role', 'button');
            tile.setAttribute('data-token', tok);
            tile.setAttribute('aria-pressed', 'false');
            tile.textContent = tok;
            tile.addEventListener('click', handleCardClick);
            tile.addEventListener('keydown', handleCardKeyDown);
            container.appendChild(tile);
        });

        if (typeof window.Sortable === 'function') {
            try {
                state.sortableInstance = new window.Sortable(container, {
                    animation: 350,
                    easing: 'cubic-bezier(0.25, 1, 0.5, 1)',
                    forceFallback: true,
                    fallbackOnBody: true,
                    fallbackTolerance: 3,
                    fallbackClass: 'sortable-fallback',
                    ghostClass: 'sortable-ghost',
                    dragClass: 'sortable-drag',
                    disabled: state.solved,
                    onStart: function () {
                        if (state.selectedCard) {
                            state.selectedCard.classList.remove('is-selected');
                            state.selectedCard.setAttribute('aria-pressed', 'false');
                            state.selectedCard = null;
                        }
                        clearTileFeedbackStates();
                        playTone('click');
                    },
                    onEnd: function () {
                        state.lastDragEndTime = Date.now();
                        playTone('swap');
                    }
                });
            } catch (e) { /* sortable fallback if unavailable */ }
        }
    }

    // --- FLIP Transition Animation Helper ---
    function animateFlipReorder(reorderFn) {
        var container = $('wordContainer');
        if (!container) {
            reorderFn();
            return;
        }

        var cards = getCards();
        var canMeasure = cards.length > 0 && typeof cards[0].getBoundingClientRect === 'function';
        var firstRects = canMeasure
            ? cards.map(function (c) { return { node: c, rect: c.getBoundingClientRect() }; })
            : [];

        reorderFn();

        if (!canMeasure) return;

        firstRects.forEach(function (entry) {
            var last = entry.node.getBoundingClientRect();
            var dx = entry.rect.left - last.left;
            var dy = entry.rect.top - last.top;
            if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
                entry.node.style.transition = 'none';
                entry.node.style.transform = 'translate(' + dx + 'px, ' + dy + 'px)';
            }
        });

        void container.offsetWidth;

        firstRects.forEach(function (entry) {
            entry.node.style.transition = 'transform 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)';
            entry.node.style.transform = 'translate(0, 0)';
        });

        setTimeout(function () {
            firstRects.forEach(function (entry) {
                entry.node.style.transition = '';
                entry.node.style.transform = '';
            });
        }, 520);
    }

    // --- Round Loading & UI State ---
    function showGameStage() {
        var emptyState = $('emptyState');
        var gameArea = $('gameArea');
        var speakBtn = $('speakBtn');
        if (emptyState) emptyState.classList.add('is-hidden');
        if (gameArea) gameArea.classList.remove('is-hidden');
        if (speakBtn) speakBtn.classList.remove('is-hidden');
    }

    function showEmptyStage() {
        var emptyState = $('emptyState');
        var gameArea = $('gameArea');
        var speakBtn = $('speakBtn');
        if (emptyState) emptyState.classList.remove('is-hidden');
        if (gameArea) gameArea.classList.add('is-hidden');
        if (speakBtn) speakBtn.classList.add('is-hidden');
    }

    function setSolvedState(isSolved) {
        state.solved = isSolved;
        if (state.sortableInstance && typeof state.sortableInstance.option === 'function') {
            state.sortableInstance.option('disabled', isSolved);
        }
        getCards().forEach(function (c) {
            c.classList.toggle('is-locked', isSolved);
        });

        var checkBtn = $('checkBtn');
        var hintBtn = $('hintBtn');
        var reshuffleBtn = $('reshuffleBtn');
        var revealBtn = $('revealBtn');
        var nextBtn = $('nextBtn');
        var nextBtnLabel = $('nextBtnLabel');

        if (checkBtn) checkBtn.classList.toggle('is-hidden', isSolved);
        if (nextBtn) nextBtn.classList.toggle('is-hidden', !isSolved);
        if (hintBtn) hintBtn.disabled = isSolved;
        if (reshuffleBtn) reshuffleBtn.disabled = isSolved;
        if (revealBtn) revealBtn.disabled = isSolved;

        if (nextBtnLabel) {
            nextBtnLabel.textContent = state.currentIndex >= state.sentences.length - 1
                ? 'Finish Lesson'
                : 'Next Sentence';
        }
    }

    function showFeedbackBanner(message, tone) {
        var fb = $('feedbackMsg');
        if (!fb) return;
        fb.textContent = message;
        fb.classList.remove('is-hidden', 'bg-green', 'bg-pink', 'bg-orange', 'text-white');
        if (tone === 'success') {
            fb.classList.add('bg-green', 'text-white');
        } else if (tone === 'error') {
            fb.classList.add('bg-pink', 'text-white');
        } else {
            fb.classList.add('bg-orange', 'text-white');
        }
    }

    function loadRound() {
        if (!state.sentences.length) {
            showEmptyStage();
            return;
        }

        showGameStage();

        var currentSentence = state.sentences[state.currentIndex];
        var targetTokens = tokenizeSentence(currentSentence);
        var scrambledTokens = shuffleArrayNonIdentity(targetTokens);

        var curEl = $('currentRound');
        var totEl = $('totalRounds');
        var progressEl = $('progressBar');
        var badgeEl = $('wordCountBadge');
        var prevBtn = $('prevRoundBtn');
        var nextRoundBtn = $('nextRoundBtn');
        var fb = $('feedbackMsg');

        if (curEl) curEl.textContent = String(state.currentIndex + 1);
        if (totEl) totEl.textContent = String(state.sentences.length);
        if (progressEl) {
            progressEl.style.width = Math.round(((state.currentIndex + 1) / state.sentences.length) * 100) + '%';
        }
        if (badgeEl) {
            badgeEl.textContent = targetTokens.length + (targetTokens.length === 1 ? ' word' : ' words');
        }
        if (prevBtn) prevBtn.disabled = state.currentIndex <= 0;
        if (nextRoundBtn) nextRoundBtn.disabled = state.currentIndex >= state.sentences.length - 1;
        if (fb) {
            fb.classList.add('is-hidden');
            fb.textContent = '';
        }

        renderWordTiles(scrambledTokens);
        setSolvedState(false);
    }

    // --- Game Actions ---
    function reshuffleCurrent() {
        if (state.solved || !state.sentences.length) return;
        var currentTokens = getCards().map(function (c) { return c.getAttribute('data-token'); });
        var previousKey = currentTokens.join('\x00');
        var targetTokens = tokenizeSentence(state.sentences[state.currentIndex]);
        var scrambled = shuffleArrayNonIdentity(targetTokens, previousKey);
        clearTileFeedbackStates();
        renderWordTiles(scrambled);
        playTone('swap');
    }

    function checkAnswer() {
        if (state.solved || !state.sentences.length) return;

        var cards = getCards();
        var targetTokens = tokenizeSentence(state.sentences[state.currentIndex]);
        if (!cards.length || cards.length !== targetTokens.length) return;

        if (state.selectedCard) {
            state.selectedCard.classList.remove('is-selected');
            state.selectedCard.setAttribute('aria-pressed', 'false');
            state.selectedCard = null;
        }

        var correctCount = 0;
        cards.forEach(function (card, idx) {
            card.classList.remove('is-correct-pos', 'is-wrong-pos', 'is-revealed-pos');
            var tok = card.getAttribute('data-token');
            if (tok === targetTokens[idx]) {
                card.classList.add('is-correct-pos');
                correctCount++;
            } else {
                card.classList.add('is-wrong-pos');
            }
        });

        if (correctCount === targetTokens.length) {
            setSolvedState(true);
            showFeedbackBanner('Correct! "' + state.sentences[state.currentIndex] + '"', 'success');
            playTone('correct');
            if (typeof window.confetti === 'function') {
                try {
                    window.confetti({ particleCount: 70, spread: 60, origin: { y: 0.65 } });
                } catch (e) { /* ignore */ }
            }
            syncProgressToCloud(false);
        } else {
            showFeedbackBanner(correctCount + ' of ' + targetTokens.length + ' words are in the right position. Try swapping the pink tiles!', 'error');
            playTone('wrong');
            var stage = $('stageCard');
            if (stage) {
                stage.classList.remove('board-shake');
                void stage.offsetWidth;
                stage.classList.add('board-shake');
                setTimeout(function () { stage.classList.remove('board-shake'); }, 380);
            }
        }
    }

    function giveHint() {
        if (state.solved || !state.sentences.length) return;
        var container = $('wordContainer');
        var cards = getCards();
        var targetTokens = tokenizeSentence(state.sentences[state.currentIndex]);
        if (!container || cards.length !== targetTokens.length) return;

        clearTileFeedbackStates();
        if (state.selectedCard) {
            state.selectedCard.classList.remove('is-selected');
            state.selectedCard.setAttribute('aria-pressed', 'false');
            state.selectedCard = null;
        }

        var mismatchIdx = -1;
        for (var i = 0; i < targetTokens.length; i++) {
            if (cards[i].getAttribute('data-token') !== targetTokens[i]) {
                mismatchIdx = i;
                break;
            }
        }

        if (mismatchIdx === -1) {
            checkAnswer();
            return;
        }

        var matchCard = null;
        for (var j = mismatchIdx + 1; j < cards.length; j++) {
            if (cards[j].getAttribute('data-token') === targetTokens[mismatchIdx]) {
                matchCard = cards[j];
                break;
            }
        }
        if (!matchCard) return;

        animateFlipReorder(function () {
            container.insertBefore(matchCard, cards[mismatchIdx]);
        });

        matchCard.classList.add('is-revealed-pos');
        playTone('hint');
        showFeedbackBanner('Hint: Placed "' + targetTokens[mismatchIdx] + '" in position ' + (mismatchIdx + 1) + '.', 'info');
    }

    function revealAnswer() {
        if (!state.sentences.length) return;
        var container = $('wordContainer');
        var cards = getCards();
        var targetTokens = tokenizeSentence(state.sentences[state.currentIndex]);
        if (!container || !cards.length) return;

        if (state.selectedCard) {
            state.selectedCard.classList.remove('is-selected');
            state.selectedCard.setAttribute('aria-pressed', 'false');
            state.selectedCard = null;
        }

        var pool = cards.slice();
        var orderedCards = [];
        targetTokens.forEach(function (tok) {
            var idx = -1;
            for (var p = 0; p < pool.length; p++) {
                if (pool[p].getAttribute('data-token') === tok) {
                    idx = p;
                    break;
                }
            }
            if (idx !== -1) {
                orderedCards.push(pool.splice(idx, 1)[0]);
            }
        });

        animateFlipReorder(function () {
            orderedCards.forEach(function (node) {
                container.appendChild(node);
            });
        });

        orderedCards.forEach(function (node) {
            node.classList.remove('is-correct-pos', 'is-wrong-pos', 'is-selected');
            node.classList.add('is-revealed-pos');
        });

        setSolvedState(true);
        showFeedbackBanner('Revealed: "' + state.sentences[state.currentIndex] + '"', 'info');
        playTone('hint');
    }

    function speakCurrentSentence() {
        if (!state.sentences.length) return;
        var sentence = state.sentences[state.currentIndex];
        if (!window.speechSynthesis || typeof window.SpeechSynthesisUtterance !== 'function') {
            showToast('Speech synthesis is unavailable in this browser.', 'info');
            return;
        }
        try {
            window.speechSynthesis.cancel();
            var utter = new window.SpeechSynthesisUtterance(sentence);
            utter.rate = 0.92;
            window.speechSynthesis.speak(utter);
        } catch (e) { /* ignore speech failures */ }
    }

    function prevRound() {
        if (state.currentIndex <= 0) return;
        state.currentIndex--;
        loadRound();
        syncProgressToCloud(false);
        playTone('click');
    }

    function skipRound() {
        if (state.currentIndex >= state.sentences.length - 1) return;
        state.currentIndex++;
        loadRound();
        syncProgressToCloud(false);
        playTone('click');
    }

    function nextRound() {
        if (!state.sentences.length) return;
        if (state.currentIndex < state.sentences.length - 1) {
            state.currentIndex++;
            loadRound();
            syncProgressToCloud(false);
            playTone('swap');
        } else {
            openWinModal();
        }
    }

    function openWinModal() {
        var modal = $('winModal');
        var summary = $('winSummaryText');
        if (summary) {
            var count = state.sentences.length;
            summary.textContent = 'Fantastic! You unscrambled all ' + count + (count === 1 ? ' sentence.' : ' sentences.');
        }
        if (modal) modal.classList.add('open');
        playTone('win');
        if (typeof window.confetti === 'function') {
            try {
                window.confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
            } catch (e) { /* ignore */ }
        }
    }

    function restartGame() {
        var winModal = $('winModal');
        if (winModal) winModal.classList.remove('open');
        buildSentenceQueue(state.rawText, 0);
        loadRound();
        syncProgressToCloud(true);
        playTone('swap');
    }

    // --- Keyboard Modal Dismissal ---
    function handleGlobalKeyDown(ev) {
        if (ev.key !== 'Escape') return;
        var setupModal = $('setupModal');
        var winModal = $('winModal');
        if (setupModal && setupModal.classList.contains('open')) {
            ev.preventDefault();
            closeSetupModal();
        } else if (winModal && winModal.classList.contains('open')) {
            ev.preventDefault();
            winModal.classList.remove('open');
        }
    }

    // --- Boot ---
    function init() {
        var prefs = readJSONStorage(PREFS_KEY, {});
        if (typeof prefs.soundEnabled === 'boolean') state.soundEnabled = prefs.soundEnabled;
        if (prefs.orderMode === 'shuffled' || prefs.orderMode === 'sequential') state.orderMode = prefs.orderMode;

        updateThemeUI();
        updateSoundUI();
        updateOrderUI();
        renderPresets('emptyPresetsContainer');
        renderPresets('modalPresetsContainer');

        var storedRaw = '';
        try {
            storedRaw = localStorage.getItem(LS_KEY_SENTENCES) || '';
        } catch (e) { /* ignore */ }

        if (storedRaw.trim()) {
            state.rawText = storedRaw;
            buildSentenceQueue(storedRaw, 0);
            if (state.sentences.length > 0) {
                loadRound();
            } else {
                showEmptyStage();
            }
        } else {
            showEmptyStage();
        }

        var sentenceInput = $('sentenceInput');
        if (sentenceInput) {
            sentenceInput.value = state.rawText || PRESETS[0].text;
            updateSetupSentenceCount();
            sentenceInput.addEventListener('input', function () {
                updateSetupSentenceCount();
                markWorkspaceDirty();
            });
        }

        var setupModal = $('setupModal');
        if (setupModal) {
            setupModal.addEventListener('click', function (ev) {
                if (ev.target === setupModal) closeSetupModal();
            });
        }

        var winModal = $('winModal');
        if (winModal) {
            winModal.addEventListener('click', function (ev) {
                if (ev.target === winModal) winModal.classList.remove('open');
            });
        }

        window.addEventListener('keydown', handleGlobalKeyDown);
        window.addEventListener('storage', function (e) {
            if (e.key === LS_KEY_THEME || e.key === 'theme_hub' || e.key === 'theme' || e.key === 'klasskit-theme') {
                updateThemeUI();
            }
        });

        refreshIcons();
        initSetsLibrary();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    window.App = {
        openSetupModal: openSetupModal,
        closeSetupModal: closeSetupModal,
        openSetupFromWin: openSetupFromWin,
        clearSentences: clearSentences,
        applyPreset: applyPreset,
        startGame: startGame,
        prevRound: prevRound,
        skipRound: skipRound,
        nextRound: nextRound,
        toggleOrderMode: toggleOrderMode,
        giveHint: giveHint,
        reshuffleCurrent: reshuffleCurrent,
        revealAnswer: revealAnswer,
        checkAnswer: checkAnswer,
        speakCurrentSentence: speakCurrentSentence,
        restartGame: restartGame,
        toggleSound: toggleSound,
        toggleTheme: toggleTheme
    };

    const IS_SV_PLAYER = new URLSearchParams(location.search).has('player') || new URLSearchParams(location.search).has('sv');
    const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('sentence-unscrambler-sync') : null;
    if (bc) {
        let raf = null;
        const pushSnapshot = () => {
            if (IS_SV_PLAYER) return;
            const area = document.getElementById('gameArea');
            if (!area) return;
            try {
                bc.postMessage({ type: 'stage-snapshot', html: area.innerHTML, inGame: !area.classList.contains('is-hidden') });
            } catch (_) {}
        };
        const schedulePush = () => {
            if (raf) return;
            raf = requestAnimationFrame(() => { raf = null; pushSnapshot(); });
        };
        document.addEventListener('DOMContentLoaded', () => {
            if (IS_SV_PLAYER) {
                let retryId = null;
                bc.onmessage = (evt) => {
                    const d = evt && evt.data;
                    if (!d || d.type !== 'stage-snapshot') return;
                    if (retryId) { clearInterval(retryId); retryId = null; }
                    const area = document.getElementById('gameArea');
                    document.getElementById('emptyState')?.classList.add('is-hidden');
                    if (area) {
                        area.classList.remove('is-hidden');
                        area.innerHTML = d.html || '';
                        if (window.lucide && typeof window.lucide.createIcons === 'function') window.lucide.createIcons();
                    }
                };
                const ping = () => { try { bc.postMessage({ type: 'player-ready' }); } catch (_) {} };
                ping();
                retryId = setInterval(ping, 700);
            } else {
                bc.onmessage = (evt) => { if (evt.data?.type === 'player-ready') pushSnapshot(); };
                const area = document.getElementById('gameArea');
                if (area && typeof MutationObserver !== 'undefined') {
                    new MutationObserver(schedulePush).observe(area, { childList: true, subtree: true, attributes: true, characterData: true });
                }
                document.querySelector('[data-kk-sv-broadcast]')?.addEventListener('click', () => setTimeout(pushSnapshot, 250));
            }
        });
    }
})();
