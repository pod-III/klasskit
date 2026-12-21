/* ============================================
   STORY ORDERING - Magnetic Sequence Studio
   KlassKit Modernized Modular Script (No Tone.js)
   ============================================ */

(function () {
    'use strict';

    const LS_KEY_STORY = 'storyOrderSentences_v2';
    const SOUND_KEY = 'sound_story-ordering';

    const PRESETS = [
        {
            id: 'morning',
            label: 'Morning Routine',
            text: [
                '## Morning Routine',
                'First, the alarm rings at six thirty.',
                'Next, Mia stretches and gets out of bed.',
                'Then, she brushes her teeth and washes her face.',
                'After that, she puts on her school uniform.',
                'Finally, she grabs her backpack and catches the bus.'
            ].join('\n')
        },
        {
            id: 'sandwich',
            label: 'Making a Sandwich',
            text: [
                '## Making a Sandwich',
                'First, wash your hands and place two slices of bread on a plate.',
                'Next, spread butter or mayonnaise on one slice.',
                'Then, add lettuce, tomato slices, and cheese.',
                'Finally, put the second slice on top and cut it in half.'
            ].join('\n')
        },
        {
            id: 'zoo',
            label: 'A Trip to the Zoo',
            text: [
                '## A Trip to the Zoo',
                'First, our class bought tickets at the zoo gate.',
                'Next, we walked to the giraffe enclosure to feed them.',
                'Later, we watched the penguins dive into the cold pool.',
                'Before leaving, everyone bought a postcard at the gift shop.',
                'In the end, we rode the school bus back before sunset.'
            ].join('\n')
        },
        {
            id: 'rain',
            label: 'How Rain Forms',
            text: [
                '## How Rain Forms',
                'First, the sun warms water in rivers, lakes, and oceans.',
                'Next, water vapor rises high into the cool sky.',
                'Then, the vapor cools down and condenses into tiny cloud droplets.',
                'Soon, heavy droplets join together inside dark clouds.',
                'Finally, the drops fall back to the ground as rain.'
            ].join('\n')
        },
        {
            id: 'email',
            label: 'Polite Email',
            text: [
                '## Writing a Polite Email',
                'First, write a clear and short subject line.',
                'Next, start with a polite greeting like Dear Mr. Lee.',
                'Then, explain your question in two or three clear sentences.',
                'After that, thank the reader for their time.',
                'Finally, sign off with Best regards and your full name.'
            ].join('\n')
        }
    ];

    const CONNECTOR_REGEX = /\b(First(?:ly)?|Second(?:ly)?|Third(?:ly)?|Next|Then|After that|Afterward(?:s)?|Later|Meanwhile|Soon|Suddenly|Before(?: that)?|Finally|In the end|At last|Lastly)\b/gi;

    let syncTimeout = null;
    let setsLib = null;
    let bulkImportModal = null;
    let isHydrating = false;
    let cloudPayload = {};

    let decks = [];
    let activeDeckIdx = 0;
    let originalOrder = [];
    let currentCards = []; // [{ id, text, locked, status }]
    let selectedCardIdx = -1;
    let draggedCardIdx = -1;
    let movesCount = 0;
    let hintsUsed = 0;
    let isSolved = false;
    let audioEnabled = localStorage.getItem(SOUND_KEY) !== 'muted';
    let isSpeaking = false;

    const els = {
        setupModal: document.getElementById('setup-modal'),
        storyInput: document.getElementById('story-input'),
        startGameBtn: document.getElementById('start-game-btn'),
        cancelSetupBtn: document.getElementById('cancel-setup-btn'),
        closeSetupBtn: document.getElementById('close-setup-btn'),
        setupError: document.getElementById('setup-error'),
        presetsContainer: document.getElementById('presets-container'),
        splitBtn: document.getElementById('split-sentences-btn'),
        bulkImportBtn: document.getElementById('bulk-import-btn'),
        deckNav: document.getElementById('story-deck-nav'),
        prevStoryBtn: document.getElementById('prev-story-btn'),
        nextStoryBtn: document.getElementById('next-story-btn'),
        deckLabel: document.getElementById('story-deck-label'),
        storyTitleBadge: document.getElementById('story-title-badge'),
        gameSection: document.getElementById('game-section-el'),
        messageBox: document.getElementById('message-box'),
        sentencesContainer: document.getElementById('sentences-container'),
        accuracyText: document.getElementById('accuracy-text'),
        movesText: document.getElementById('moves-text'),
        lockCorrectToggle: document.getElementById('lock-correct-toggle'),
        connectorToggle: document.getElementById('connector-toggle'),
        lockCorrectChip: document.getElementById('lock-correct-chip'),
        connectorChip: document.getElementById('connector-chip'),
        readStoryBtn: document.getElementById('read-story-btn'),
        readStoryLabel: document.getElementById('read-story-label'),
        hintBtn: document.getElementById('hint-btn'),
        revealBtn: document.getElementById('reveal-btn'),
        checkBtn: document.getElementById('check-btn'),
        soundToggleBtn: document.getElementById('sound-toggle-btn'),
        soundIconSlot: document.getElementById('sound-icon-slot'),
        settingsBtn: document.getElementById('settings-btn'),
        restartBtn: document.getElementById('restart-btn'),
        fullscreenBtn: document.getElementById('fullscreen-btn'),
        fullscreenIconSlot: document.getElementById('fullscreen-icon-slot'),
        themeToggleBtn: document.getElementById('theme-toggle-btn'),
        themeIconSlot: document.getElementById('theme-icon-slot')
    };

    function refreshIcons() {
        if (window.lucide && typeof window.lucide.createIcons === 'function') {
            window.lucide.createIcons();
        }
    }

    function escapeHTML(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    // --- ZERO-LEAK WEB AUDIO ENGINE ---
    const AudioEngine = {
        ctx: null,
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
        tone(freq, type, duration, gainPeak = 0.09, delay = 0) {
            if (!audioEnabled) return;
            const ctx = this.ensureCtx();
            if (!ctx) return;
            const startAt = ctx.currentTime + delay;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, startAt);
            gain.gain.setValueAtTime(0.001, startAt);
            gain.gain.linearRampToValueAtTime(gainPeak, startAt + 0.015);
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
        playClick() { this.tone(360, 'sine', 0.07, 0.07); },
        playSwap() {
            this.tone(440, 'triangle', 0.08, 0.08, 0);
            this.tone(554.37, 'triangle', 0.09, 0.08, 0.05);
        },
        playHint() {
            this.tone(587.33, 'triangle', 0.12, 0.09, 0);
            this.tone(783.99, 'triangle', 0.16, 0.09, 0.08);
        },
        playError() {
            this.tone(220, 'sawtooth', 0.14, 0.07, 0);
            this.tone(175, 'sawtooth', 0.18, 0.07, 0.09);
        },
        playWin() {
            this.tone(523.25, 'triangle', 0.14, 0.1, 0);
            this.tone(659.25, 'triangle', 0.14, 0.1, 0.1);
            this.tone(783.99, 'triangle', 0.16, 0.1, 0.2);
            this.tone(1046.5, 'triangle', 0.3, 0.11, 0.3);
        }
    };

    // --- STORY PARSING & SENTENCE SPLITTING ---
    function splitParagraphToLines(raw) {
        const lines = String(raw || '').split('\n');
        const out = [];
        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) {
                out.push('');
                continue;
            }
            if (trimmed.startsWith('##') || trimmed === '---') {
                out.push(trimmed);
                continue;
            }
            const splitParts = trimmed
                .replace(/([.!?]["'”’)]?)\s+(?=[A-Z0-9“"'])/g, '$1\n')
                .split('\n')
                .map((s) => s.trim())
                .filter(Boolean);
            out.push(...splitParts);
        }
        return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    }

    function parseStories(rawText) {
        const lines = String(rawText || '').replace(/\r/g, '').split('\n');
        const stories = [];
        let currentTitle = '';
        let currentSentences = [];

        const pushCurrent = () => {
            if (currentSentences.length >= 3) {
                stories.push({
                    title: currentTitle || `Story ${stories.length + 1}`,
                    sentences: currentSentences.slice()
                });
            }
            currentTitle = '';
            currentSentences = [];
        };

        for (const rawLine of lines) {
            const trimmed = rawLine.trim();
            if (!trimmed) continue;
            if (/^-{3,}$/.test(trimmed)) {
                pushCurrent();
                continue;
            }
            if (trimmed.startsWith('##')) {
                if (currentSentences.length >= 3) {
                    pushCurrent();
                } else {
                    currentSentences = [];
                }
                currentTitle = trimmed.replace(/^#+\s*/, '').trim();
                continue;
            }
            const cleanSentence = trimmed.replace(/^\d+[\.\)]\s+/, '').trim();
            if (cleanSentence) currentSentences.push(cleanSentence);
        }
        pushCurrent();

        if (stories.length === 0) {
            const flat = lines
                .map((l) => l.trim().replace(/^#+\s*/, '').replace(/^\d+[\.\)]\s+/, '').trim())
                .filter((l) => l && !/^-{3,}$/.test(l));
            if (flat.length > 0) {
                stories.push({ title: 'Reading Comprehension', sentences: flat });
            }
        }
        return stories;
    }

    function scrambleSentences(list) {
        if (list.length <= 1) return list.slice();
        const copy = list.slice();
        for (let attempt = 0; attempt < 8; attempt++) {
            for (let i = copy.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [copy[i], copy[j]] = [copy[j], copy[i]];
            }
            if (JSON.stringify(copy) !== JSON.stringify(list)) {
                return copy;
            }
        }
        return list.slice().reverse();
    }

    // --- THEME, SOUND & FULLSCREEN ---
    function syncThemeIcon() {
        const isDark = document.documentElement.classList.contains('dark');
        if (els.themeIconSlot) {
            els.themeIconSlot.innerHTML = `<i data-lucide="${isDark ? 'sun' : 'moon'}" class="w-4 h-4 ${isDark ? 'text-orange' : ''}"></i>`;
            refreshIcons();
        }
    }

    function toggleTheme() {
        const nextDark = !document.documentElement.classList.contains('dark');
        if (window.KlassKitTheme && typeof window.KlassKitTheme.applyMode === 'function') {
            window.KlassKitTheme.applyMode(nextDark);
        } else {
            document.documentElement.classList.toggle('dark', nextDark);
        }
        try { localStorage.setItem('theme_story-ordering', nextDark ? 'dark' : 'light'); } catch (_) {}
        syncThemeIcon();
    }

    function syncSoundIcon() {
        if (!els.soundIconSlot) return;
        els.soundIconSlot.innerHTML = `<i data-lucide="${audioEnabled ? 'volume-2' : 'volume-x'}" class="w-4 h-4 ${audioEnabled ? 'text-green-ink' : 'text-ink-muted'}"></i>`;
        if (els.soundToggleBtn) els.soundToggleBtn.setAttribute('aria-pressed', String(audioEnabled));
        refreshIcons();
    }

    function toggleSound() {
        audioEnabled = !audioEnabled;
        try { localStorage.setItem(SOUND_KEY, audioEnabled ? 'unmuted' : 'muted'); } catch (_) {}
        syncSoundIcon();
        if (audioEnabled) AudioEngine.playClick();
    }

    function syncFullscreenIcon() {
        const isFs = Boolean(document.fullscreenElement || document.body.classList.contains('is-stage-fullscreen'));
        if (els.fullscreenIconSlot) {
            els.fullscreenIconSlot.innerHTML = `<i data-lucide="${isFs ? 'minimize-2' : 'maximize-2'}" class="w-4 h-4"></i>`;
            refreshIcons();
        }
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

    // --- TTS ---
    function stopSpeaking() {
        isSpeaking = false;
        if ('speechSynthesis' in window && typeof window.speechSynthesis.cancel === 'function') {
            try { window.speechSynthesis.cancel(); } catch (_) {}
        }
        document.querySelectorAll('.sentence-card.is-speaking').forEach((c) => c.classList.remove('is-speaking'));
        if (els.readStoryLabel) els.readStoryLabel.textContent = 'Read Aloud';
    }

    function speakText(text, cardIndex = -1, onDone = null) {
        if (!('speechSynthesis' in window) || typeof window.SpeechSynthesisUtterance !== 'function') {
            if (typeof onDone === 'function') onDone();
            return;
        }
        try {
            const utter = new window.SpeechSynthesisUtterance(text);
            utter.lang = 'en-US';
            utter.rate = 0.96;
            if (cardIndex >= 0) {
                const el = els.sentencesContainer.querySelector(`[data-card-index="${cardIndex}"]`);
                if (el) el.classList.add('is-speaking');
            }
            utter.onend = () => {
                if (cardIndex >= 0) {
                    const el = els.sentencesContainer.querySelector(`[data-card-index="${cardIndex}"]`);
                    if (el) el.classList.remove('is-speaking');
                }
                if (typeof onDone === 'function') onDone();
            };
            utter.onerror = () => {
                if (typeof onDone === 'function') onDone();
            };
            window.speechSynthesis.speak(utter);
        } catch (_) {
            if (typeof onDone === 'function') onDone();
        }
    }

    function readStoryAloud() {
        if (isSpeaking) {
            stopSpeaking();
            return;
        }
        if (currentCards.length === 0) return;
        stopSpeaking();
        isSpeaking = true;
        if (els.readStoryLabel) els.readStoryLabel.textContent = 'Stop Reading';

        let i = 0;
        const step = () => {
            if (!isSpeaking || i >= currentCards.length) {
                stopSpeaking();
                return;
            }
            const idx = i++;
            speakText(currentCards[idx].text, idx, step);
        };
        step();
    }

    // --- STAGE RENDERING & REORDERING ---
    function formatSentenceHtml(text) {
        const escaped = escapeHTML(text);
        if (!els.connectorToggle || !els.connectorToggle.checked) return escaped;
        return escaped.replace(CONNECTOR_REGEX, '<mark class="connector-mark">$1</mark>');
    }

    function updateMessageBox(html, tone = 'default') {
        els.messageBox.innerHTML = html;
        els.messageBox.setAttribute('data-tone', tone);
        refreshIcons();
    }

    function updateHud() {
        const total = originalOrder.length;
        const correctCount = currentCards.filter((c, idx) => c.text === originalOrder[idx]).length;
        if (els.accuracyText) els.accuracyText.textContent = `${correctCount} / ${total}`;
        if (els.movesText) els.movesText.textContent = `${movesCount} move${movesCount === 1 ? '' : 's'}`;

        if (els.lockCorrectChip && els.lockCorrectToggle) {
            els.lockCorrectChip.classList.toggle('is-active', els.lockCorrectToggle.checked);
        }
        if (els.connectorChip && els.connectorToggle) {
            els.connectorChip.classList.toggle('is-active', els.connectorToggle.checked);
        }

        const hasMultiple = decks.length > 1;
        els.deckNav.classList.toggle('is-hidden', !hasMultiple);
        if (hasMultiple && decks[activeDeckIdx]) {
            els.deckLabel.textContent = `${decks[activeDeckIdx].title} (${activeDeckIdx + 1} of ${decks.length})`;
        }
        if (els.storyTitleBadge && decks[activeDeckIdx]) {
            els.storyTitleBadge.textContent = decks[activeDeckIdx].title || 'Reading Comprehension';
        }
    }

    function findUnlockedNeighbor(startIdx, delta) {
        let i = startIdx + delta;
        while (i >= 0 && i < currentCards.length) {
            if (!currentCards[i].locked) return i;
            i += delta;
        }
        return -1;
    }

    function swapIndices(idxA, idxB) {
        if (idxA === idxB || idxA < 0 || idxB < 0 || idxA >= currentCards.length || idxB >= currentCards.length) return;
        if (currentCards[idxA].locked || currentCards[idxB].locked) {
            AudioEngine.playError();
            return;
        }
        stopSpeaking();
        const tmp = currentCards[idxA];
        currentCards[idxA] = currentCards[idxB];
        currentCards[idxB] = tmp;
        currentCards[idxA].status = 'neutral';
        currentCards[idxB].status = 'neutral';
        movesCount++;
        selectedCardIdx = -1;
        isSolved = false;
        els.checkBtn.disabled = false;
        AudioEngine.playSwap();
        renderCards();
        updateHud();
        updateMessageBox(`<i data-lucide="arrow-up-down" class="w-4 h-4"></i><span>Cards swapped! Check your order when ready.</span>`, 'default');
    }

    function moveCardByDrag(fromIdx, toIdx, placeAfter) {
        if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return;
        if (currentCards[fromIdx].locked || currentCards[toIdx].locked) {
            AudioEngine.playError();
            return;
        }
        stopSpeaking();
        const next = currentCards.slice();
        const [moved] = next.splice(fromIdx, 1);
        let insertAt = toIdx;
        if (fromIdx < toIdx) insertAt = placeAfter ? toIdx : toIdx - 1;
        else insertAt = placeAfter ? toIdx + 1 : toIdx;
        insertAt = Math.max(0, Math.min(next.length, insertAt));
        next.splice(insertAt, 0, moved);
        currentCards = next.map((c) => (c.locked ? c : { ...c, status: 'neutral' }));
        movesCount++;
        selectedCardIdx = -1;
        isSolved = false;
        els.checkBtn.disabled = false;
        AudioEngine.playSwap();
        renderCards();
        updateHud();
    }

    function renderCards() {
        els.sentencesContainer.innerHTML = '';

        currentCards.forEach((cardData, idx) => {
            const card = document.createElement('div');
            card.className = 'sentence-card';
            if (selectedCardIdx === idx) card.classList.add('is-selected');
            card.dataset.cardIndex = String(idx);
            card.dataset.locked = cardData.locked ? 'true' : 'false';
            card.dataset.status = cardData.status || 'neutral';
            card.setAttribute('tabindex', '0');
            card.setAttribute('role', 'listitem');
            card.setAttribute('aria-label', `Position ${idx + 1}: ${cardData.text}`);
            card.setAttribute('draggable', cardData.locked ? 'false' : 'true');

            const prevUnlocked = !cardData.locked && findUnlockedNeighbor(idx, -1) !== -1;
            const nextUnlocked = !cardData.locked && findUnlockedNeighbor(idx, 1) !== -1;

            const statusBadge = cardData.locked
                ? '<span class="sticker bg-green text-on-green px-2 py-0.5 rounded text-[10px]">Locked</span>'
                : (cardData.status === 'correct'
                    ? '<span class="sticker bg-green text-on-green px-2 py-0.5 rounded text-[10px]">Correct</span>'
                    : (cardData.status === 'wrong'
                        ? '<span class="sticker bg-pink text-on-pink px-2 py-0.5 rounded text-[10px]">Move</span>'
                        : ''));

            card.innerHTML = `
                <span class="slot-number-badge">${idx + 1}</span>
                <span class="hidden sm:inline-flex text-ink-muted shrink-0" aria-hidden="true">
                    <i data-lucide="${cardData.locked ? 'lock' : 'grip-vertical'}" class="w-4 h-4"></i>
                </span>
                <div class="flex-1 min-w-0 font-bold text-base sm:text-lg leading-snug break-words">
                    ${formatSentenceHtml(cardData.text)}
                </div>
                ${statusBadge}
                <div class="flex items-center gap-1 shrink-0">
                    <button type="button" class="card-action-btn" data-action="speak" title="Listen" aria-label="Listen to sentence ${idx + 1}">
                        <i data-lucide="volume-1" class="w-4 h-4"></i>
                    </button>
                    <button type="button" class="card-action-btn" data-action="up" title="Move Up" aria-label="Move sentence ${idx + 1} up" ${prevUnlocked ? '' : 'disabled'}>
                        <i data-lucide="chevron-up" class="w-4 h-4"></i>
                    </button>
                    <button type="button" class="card-action-btn" data-action="down" title="Move Down" aria-label="Move sentence ${idx + 1} down" ${nextUnlocked ? '' : 'disabled'}>
                        <i data-lucide="chevron-down" class="w-4 h-4"></i>
                    </button>
                </div>
            `;

            card.addEventListener('dragstart', (e) => {
                if (cardData.locked) { e.preventDefault(); return; }
                draggedCardIdx = idx;
                card.classList.add('is-dragging');
                if (e.dataTransfer) {
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', String(idx));
                }
                AudioEngine.playClick();
            });

            card.addEventListener('dragend', () => {
                draggedCardIdx = -1;
                document.querySelectorAll('.sentence-card').forEach((el) => {
                    el.classList.remove('is-dragging', 'is-drop-target');
                });
            });

            card.addEventListener('dragover', (e) => {
                e.preventDefault();
                if (draggedCardIdx === -1 || draggedCardIdx === idx || cardData.locked) return;
                card.classList.add('is-drop-target');
            });

            card.addEventListener('dragleave', () => {
                card.classList.remove('is-drop-target');
            });

            card.addEventListener('drop', (e) => {
                e.preventDefault();
                card.classList.remove('is-drop-target');
                if (draggedCardIdx === -1 || draggedCardIdx === idx) return;
                const rect = card.getBoundingClientRect();
                const placeAfter = e.clientY > rect.top + rect.height / 2;
                moveCardByDrag(draggedCardIdx, idx, placeAfter);
            });

            card.addEventListener('click', (e) => {
                const actionBtn = e.target.closest('[data-action]');
                if (actionBtn) {
                    e.stopPropagation();
                    const act = actionBtn.dataset.action;
                    if (act === 'speak') {
                        stopSpeaking();
                        speakText(cardData.text, idx);
                    } else if (act === 'up') {
                        const target = findUnlockedNeighbor(idx, -1);
                        if (target !== -1) swapIndices(idx, target);
                    } else if (act === 'down') {
                        const target = findUnlockedNeighbor(idx, 1);
                        if (target !== -1) swapIndices(idx, target);
                    }
                    return;
                }

                if (cardData.locked || isSolved) return;
                AudioEngine.playClick();
                if (selectedCardIdx === -1) {
                    selectedCardIdx = idx;
                    renderCards();
                    updateMessageBox(`<i data-lucide="mouse-pointer-click" class="w-4 h-4"></i><span>Selected slot #${idx + 1}. Tap another card to swap.</span>`, 'info');
                } else if (selectedCardIdx === idx) {
                    selectedCardIdx = -1;
                    renderCards();
                    updateMessageBox(`<i data-lucide="move-vertical" class="w-4 h-4"></i><span>Selection cleared.</span>`, 'default');
                } else {
                    swapIndices(selectedCardIdx, idx);
                }
            });

            card.addEventListener('keydown', (e) => {
                if (e.target !== card) return;
                if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    const target = findUnlockedNeighbor(idx, -1);
                    if (target !== -1) swapIndices(idx, target);
                } else if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    const target = findUnlockedNeighbor(idx, 1);
                    if (target !== -1) swapIndices(idx, target);
                } else if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    card.click();
                }
            });

            els.sentencesContainer.appendChild(card);
        });

        refreshIcons();
    }

    function loadActiveDeck(closeModal = false) {
        stopSpeaking();
        if (!decks.length) {
            decks = parseStories(PRESETS[0].text);
            activeDeckIdx = 0;
        }
        if (activeDeckIdx >= decks.length) activeDeckIdx = 0;
        const deck = decks[activeDeckIdx];
        originalOrder = deck.sentences.slice();

        const scrambled = scrambleSentences(originalOrder);
        currentCards = scrambled.map((text, idx) => ({
            id: `card_${idx}_${Date.now()}`,
            text,
            locked: false,
            status: 'neutral'
        }));
        selectedCardIdx = -1;
        movesCount = 0;
        hintsUsed = 0;
        isSolved = false;
        els.checkBtn.disabled = false;

        renderCards();
        updateHud();
        updateMessageBox(`<i data-lucide="move-vertical" class="w-4 h-4"></i><span>Order the ${originalOrder.length} sentences from first to last.</span>`, 'default');

        if (closeModal) closeSetupModal();
    }

    function celebrateWin(message) {
        isSolved = true;
        els.checkBtn.disabled = true;
        currentCards = currentCards.map((c) => ({ ...c, locked: true, status: 'correct' }));
        selectedCardIdx = -1;
        renderCards();
        updateHud();
        updateMessageBox(`<i data-lucide="trophy" class="w-4 h-4"></i><span>${escapeHTML(message)}</span>`, 'success');
        AudioEngine.playWin();
        if (typeof window.confetti === 'function') {
            window.confetti({ particleCount: 130, spread: 72, origin: { y: 0.62 } });
        }
    }

    function checkAnswer() {
        if (!originalOrder.length) return;
        stopSpeaking();
        const shouldLock = Boolean(els.lockCorrectToggle && els.lockCorrectToggle.checked);
        let correctCount = 0;

        currentCards = currentCards.map((c, idx) => {
            const isRight = c.text === originalOrder[idx];
            if (isRight) correctCount++;
            return {
                ...c,
                locked: isRight ? shouldLock : false,
                status: isRight ? 'correct' : 'wrong'
            };
        });

        selectedCardIdx = -1;
        renderCards();
        updateHud();

        if (correctCount === originalOrder.length) {
            celebrateWin(`Great job! All ${originalOrder.length} sentences in order!`);
        } else {
            AudioEngine.playError();
            updateMessageBox(`<i data-lucide="alert-circle" class="w-4 h-4"></i><span>${correctCount} of ${originalOrder.length} in the right spot. Keep trying!</span>`, 'error');
            els.gameSection.classList.remove('animate-stage-shake');
            void els.gameSection.offsetWidth;
            els.gameSection.classList.add('animate-stage-shake');
        }
    }

    function hintNext() {
        if (!originalOrder.length || isSolved) return;
        stopSpeaking();
        const targetIdx = currentCards.findIndex((c, idx) => c.text !== originalOrder[idx]);
        if (targetIdx === -1) {
            celebrateWin('Story is already in the right order!');
            return;
        }
        const neededText = originalOrder[targetIdx];
        const sourceIdx = currentCards.findIndex((c, idx) => idx >= targetIdx && c.text === neededText);
        if (sourceIdx === -1) return;

        const next = currentCards.slice();
        const [item] = next.splice(sourceIdx, 1);
        next.splice(targetIdx, 0, { ...item, locked: true, status: 'correct' });
        currentCards = next;
        hintsUsed++;
        selectedCardIdx = -1;
        AudioEngine.playHint();

        const allDone = currentCards.every((c, idx) => c.text === originalOrder[idx]);
        if (allDone) {
            celebrateWin(`Story complete! (${hintsUsed} hint${hintsUsed === 1 ? '' : 's'} used)`);
        } else {
            renderCards();
            updateHud();
            updateMessageBox(`<i data-lucide="lightbulb" class="w-4 h-4"></i><span>Hint locked slot #${targetIdx + 1}!</span>`, 'info');
        }
    }

    function revealOrder() {
        if (!originalOrder.length) return;
        stopSpeaking();
        currentCards = originalOrder.map((text, idx) => ({
            id: `rev_${idx}`,
            text,
            locked: true,
            status: 'correct'
        }));
        celebrateWin('Revealed the complete story sequence!');
    }

    // --- SETUP MODAL, PRESETS & BULK IMPORT ---
    function openSetupModal() {
        stopSpeaking();
        els.setupError.classList.add('is-hidden');
        els.setupModal.classList.add('open');
        refreshIcons();
    }

    function closeSetupModal() {
        els.setupModal.classList.remove('open');
    }

    function saveStoryLocal(text) {
        try { localStorage.setItem(LS_KEY_STORY, text); } catch (_) {}
        if (!setsLib) syncToCloud();
    }

    function renderPresets() {
        els.presetsContainer.innerHTML = '';
        PRESETS.forEach((p) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'preset-pill-btn';
            btn.textContent = p.label;
            btn.addEventListener('click', () => {
                els.storyInput.value = p.text;
                saveStoryLocal(p.text);
                if (!isHydrating && setsLib) setsLib.markDirty();
                els.setupError.classList.add('is-hidden');
            });
            els.presetsContainer.appendChild(btn);
        });
    }

    function setupBulkImport() {
        if (!window.KlassKitBulkImport || typeof window.KlassKitBulkImport.create !== 'function') return;
        bulkImportModal = window.KlassKitBulkImport.create({
            id: 'so-bulk-import',
            title: 'Paste Stories',
            subtitle: 'Import one or multiple stories at once',
            accentColor: 'orange',
            unitLabel: 'story',
            unitLabelPlural: 'stories',
            guideItems: [
                { label: 'Single Story', syntax: 'One sentence per line', color: 'orange', desc: 'Paste sentences in the correct order (at least 3 lines).' },
                { label: 'Multi-Story', syntax: '## Story Title\n---\n## Story 2', color: 'blue', desc: 'Separate multiple stories with ## Headings or --- dividers.' },
                { label: 'Auto-Split', syntax: 'Paragraphs split on . ! ?', color: 'green', desc: 'Single-line paragraphs with 3+ sentences auto-split into lines.' }
            ],
            tips: [
                'Start lines with First, Next, Then, Finally for Connector Highlight mode.',
                'Numbered prefixes (1. 2. 3.) are cleaned automatically.'
            ],
            options: [
                { id: 'replaceExisting', label: 'Replace current text', defaultChecked: true }
            ],
            placeholder: '## Morning Routine\nFirst, wake up.\nNext, brush your teeth.\nFinally, go to school.\n\n---\n\n## Second Story\n...',
            template: PRESETS[0].text + '\n\n---\n\n' + PRESETS[1].text,
            sample: PRESETS[0].text + '\n\n---\n\n' + PRESETS[1].text,
            parse(rawText) {
                const normalized = splitParagraphToLines(rawText);
                const parsed = parseStories(normalized);
                const items = parsed.filter((s) => s.sentences.length >= 3);
                const warnings = [];
                if (rawText.trim() && items.length === 0) {
                    warnings.push('Need at least 3 sentences per story.');
                }
                const badges = items.map((s) => ({
                    label: s.title,
                    meta: `${s.sentences.length} sentences`,
                    tone: 'orange'
                }));
                return { items, warnings, badges, normalized };
            },
            onImport(result, opts) {
                if (!result || !result.items || result.items.length === 0) return;
                const cleanText = result.normalized || result.items.map((s) => `## ${s.title}\n${s.sentences.join('\n')}`).join('\n\n---\n\n');
                if (opts && opts.replaceExisting) {
                    els.storyInput.value = cleanText;
                } else {
                    const prev = els.storyInput.value.trim();
                    els.storyInput.value = prev ? `${prev}\n\n---\n\n${cleanText}` : cleanText;
                }
                saveStoryLocal(els.storyInput.value);
                if (!isHydrating && setsLib) setsLib.markDirty();
                els.setupError.classList.add('is-hidden');
            }
        });
    }

    // --- CLOUD & SETS PERSISTENCE ---
    async function syncToCloud() {
        if (syncTimeout) clearTimeout(syncTimeout);
        syncTimeout = setTimeout(async () => {
            if (typeof window.saveProgress !== 'function') return;
            await window.saveProgress('story_ordering', {
                ...cloudPayload,
                storyText: els.storyInput.value,
                ...(cloudPayload.workspace ? { workspace: { ...cloudPayload.workspace, storyText: els.storyInput.value } } : {})
            });
        }, 1500);
    }

    async function loadFromCloud() {
        if (typeof window.loadProgress !== 'function') return;
        const cloudData = await window.loadProgress('story_ordering');
        if (cloudData && typeof cloudData === 'object') cloudPayload = cloudData;
        if (cloudData && cloudData.storyText) {
            els.storyInput.value = cloudData.storyText;
            saveStoryLocal(cloudData.storyText);
        }
    }

    // --- INITIALIZATION ---
    async function init() {
        if (typeof window.requireAuth === 'function') {
            try { await window.requireAuth(); } catch (_) {}
        }

        renderPresets();
        setupBulkImport();
        syncThemeIcon();
        syncSoundIcon();
        syncFullscreenIcon();

        window.addEventListener('klasskit:theme-change', syncThemeIcon);
        document.addEventListener('fullscreenchange', syncFullscreenIcon);

        try {
            const saved = localStorage.getItem(LS_KEY_STORY);
            if (saved && saved.trim()) els.storyInput.value = saved;
        } catch (_) {}

        if (window.KlassKitSets && typeof window.KlassKitSets.create === 'function') {
            let hadWorkspace = false;
            const applyWorkspace = (workspace) => {
                const wasHydrating = isHydrating;
                isHydrating = true;
                try {
                    const nextText = typeof workspace?.storyText === 'string' && workspace.storyText.trim()
                        ? workspace.storyText
                        : PRESETS[0].text;
                    els.storyInput.value = nextText;
                    try { localStorage.setItem(LS_KEY_STORY, nextText); } catch (_) {}
                    els.setupError.classList.add('is-hidden');
                    const parsed = parseStories(nextText).filter((s) => s.sentences.length >= 3);
                    decks = parsed.length > 0 ? parsed : parseStories(PRESETS[0].text);
                    activeDeckIdx = 0;
                    loadActiveDeck(false);
                } finally {
                    isHydrating = wasHydrating;
                }
            };

            setsLib = window.KlassKitSets.create({
                id: 'story-ordering',
                appId: 'story-ordering',
                title: 'Saved Stories',
                accentColor: 'orange',
                unitLabel: 'story',
                unitLabelPlural: 'stories',
                untitledLabel: 'Untitled Story',
                unsavedSessionLabel: 'Unsaved Story',
                mountBar: '#sets-library-slot',
                inlineLibrary: true,
                enableCtrlS: true,
                storageKey: 'kk_story_ordering_ws',
                libraryKey: 'kk_story_ordering_sets',
                metaKey: 'kk_story_ordering_meta',
                cloudToolKey: 'story_ordering',
                useToolSetsTable: true,
                getWorkspace: () => ({ storyText: els.storyInput.value }),
                serializeSet: (ws) => ({ storyText: String(ws.storyText || '') }),
                deserializeSet: (rec) => ({ storyText: String(rec.storyText || '') }),
                getSetMeta: (rec) => {
                    const parsed = parseStories(rec.storyText || '');
                    if (parsed.length > 1) return `${parsed.length} stories`;
                    const count = parsed[0] ? parsed[0].sentences.length : 0;
                    return `${count} ${count === 1 ? 'sentence' : 'sentences'}`;
                },
                isWorkspacePristine: (ws) => !String(ws?.storyText || '').trim(),
                applyWorkspace,
                createBlankWorkspace: () => {
                    els.storyInput.value = '';
                    try { localStorage.setItem(LS_KEY_STORY, ''); } catch (_) {}
                },
                legacyImport: () => {
                    let text = null;
                    try { text = localStorage.getItem(LS_KEY_STORY); } catch (_) {}
                    return { workspace: text && text.trim() ? { storyText: text } : null };
                },
                parseCloudPayload: (raw) => {
                    if (!raw || typeof raw !== 'object') return {};
                    cloudPayload = raw;
                    if (raw.workspace || Array.isArray(raw.sets) || raw.meta || raw.deletedIds) {
                        return {
                            workspace: raw.workspace,
                            sets: Array.isArray(raw.sets) ? raw.sets : [],
                            meta: raw.meta,
                            deletedIds: raw.deletedIds
                        };
                    }
                    return {
                        workspace: !hadWorkspace && raw.storyText ? { storyText: raw.storyText, updatedAt: Date.now() + 1000 } : null
                    };
                },
                buildCloudPayload: ({ workspace, sets, meta, deletedIds, useToolSetsTable }) => {
                    const { sets: _drop, ...cachedRest } = cloudPayload || {};
                    if (useToolSetsTable) {
                        return {
                            ...cachedRest,
                            storyText: String(workspace?.storyText || ''),
                            workspace,
                            meta,
                            deletedIds
                        };
                    }
                    return {
                        ...cloudPayload,
                        storyText: String(workspace?.storyText || ''),
                        workspace,
                        sets,
                        meta,
                        deletedIds
                    };
                }
            });

            isHydrating = true;
            try {
                const boot = setsLib.initLocal();
                hadWorkspace = Boolean(boot?.workspace);
                if (boot?.workspace) {
                    applyWorkspace(boot.workspace);
                } else if (els.storyInput.value.trim()) {
                    applyWorkspace({ storyText: els.storyInput.value });
                } else {
                    applyWorkspace({ storyText: PRESETS[0].text });
                }
                setsLib.renderBar();
                await setsLib.runLegacyImport();
                await setsLib.syncFromCloud();
            } finally {
                isHydrating = false;
            }
        } else {
            await loadFromCloud();
            if (!els.storyInput.value.trim()) els.storyInput.value = PRESETS[0].text;
            const parsed = parseStories(els.storyInput.value).filter((s) => s.sentences.length >= 3);
            decks = parsed.length ? parsed : parseStories(PRESETS[0].text);
            loadActiveDeck(false);
        }

        // Event bindings
        els.storyInput.addEventListener('input', (e) => {
            saveStoryLocal(e.target.value);
            if (!isHydrating && setsLib) setsLib.markDirty();
        });

        els.settingsBtn.addEventListener('click', openSetupModal);
        els.closeSetupBtn.addEventListener('click', closeSetupModal);
        els.cancelSetupBtn.addEventListener('click', closeSetupModal);
        els.setupModal.addEventListener('click', (e) => {
            if (e.target === els.setupModal) closeSetupModal();
        });

        els.splitBtn.addEventListener('click', () => {
            els.storyInput.value = splitParagraphToLines(els.storyInput.value);
            saveStoryLocal(els.storyInput.value);
            if (!isHydrating && setsLib) setsLib.markDirty();
        });

        els.bulkImportBtn.addEventListener('click', () => {
            if (bulkImportModal) bulkImportModal.open();
        });

        els.startGameBtn.addEventListener('click', () => {
            const parsed = parseStories(els.storyInput.value).filter((s) => s.sentences.length >= 3);
            saveStoryLocal(els.storyInput.value);
            if (setsLib) {
                setsLib.flush();
                setsLib.syncNow();
            }
            if (parsed.length === 0) {
                els.setupError.classList.remove('is-hidden');
                AudioEngine.playError();
                return;
            }
            els.setupError.classList.add('is-hidden');
            decks = parsed;
            activeDeckIdx = 0;
            AudioEngine.ensureCtx();
            loadActiveDeck(true);
        });

        els.checkBtn.addEventListener('click', checkAnswer);
        els.hintBtn.addEventListener('click', hintNext);
        els.revealBtn.addEventListener('click', revealOrder);
        els.restartBtn.addEventListener('click', () => loadActiveDeck(false));
        els.readStoryBtn.addEventListener('click', readStoryAloud);
        els.soundToggleBtn.addEventListener('click', toggleSound);
        els.themeToggleBtn.addEventListener('click', toggleTheme);
        els.fullscreenBtn.addEventListener('click', toggleFullscreen);

        els.lockCorrectToggle.addEventListener('change', updateHud);
        els.connectorToggle.addEventListener('change', () => {
            renderCards();
            updateHud();
        });

        els.prevStoryBtn.addEventListener('click', () => {
            if (decks.length <= 1) return;
            activeDeckIdx = (activeDeckIdx - 1 + decks.length) % decks.length;
            loadActiveDeck(false);
        });
        els.nextStoryBtn.addEventListener('click', () => {
            if (decks.length <= 1) return;
            activeDeckIdx = (activeDeckIdx + 1) % decks.length;
            loadActiveDeck(false);
        });

        document.addEventListener('keydown', (e) => {
            const inputModal = document.getElementById('universalInputModal');
            const isAlertOpen = inputModal && !inputModal.classList.contains('hidden');
            const isSetupOpen = els.setupModal.classList.contains('open');
            const isBulkOpen = bulkImportModal && bulkImportModal.overlay && bulkImportModal.overlay.classList.contains('open');

            if (e.key === 'Escape' && isSetupOpen && !isBulkOpen && !isAlertOpen) {
                closeSetupModal();
                return;
            }

            const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;
            if (isSetupOpen || isBulkOpen || isAlertOpen) return;

            if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey) {
                e.preventDefault();
                toggleFullscreen();
            }
        });

        refreshIcons();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    const IS_SV_PLAYER = new URLSearchParams(location.search).has('player') || new URLSearchParams(location.search).has('sv');
    const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('story-ordering-sync') : null;
    if (bc) {
        let raf = null;
        const pushSnapshot = () => {
            if (IS_SV_PLAYER) return;
            const stage = document.getElementById('stageMain');
            if (!stage) return;
            try { bc.postMessage({ type: 'stage-snapshot', html: stage.innerHTML }); } catch (_) {}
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
                const stage = document.getElementById('stageMain');
                if (stage && typeof d.html === 'string') {
                    stage.innerHTML = d.html;
                    if (window.lucide && typeof window.lucide.createIcons === 'function') window.lucide.createIcons();
                }
            };
            const ping = () => { try { bc.postMessage({ type: 'player-ready' }); } catch (_) {} };
            ping();
            retryId = setInterval(ping, 700);
        } else {
            bc.onmessage = (evt) => { if (evt.data?.type === 'player-ready') pushSnapshot(); };
            const stage = document.getElementById('stageMain');
            if (stage && typeof MutationObserver !== 'undefined') {
                new MutationObserver(schedulePush).observe(stage, { childList: true, subtree: true, attributes: true, characterData: true });
            }
            document.querySelector('[data-kk-sv-broadcast]')?.addEventListener('click', () => setTimeout(pushSnapshot, 250));
        }
    }
})();
