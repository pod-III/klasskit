/**
 * SECRET CODE — Runtime Script
 * KlassKit - Caesar Cipher Lab
 */

(() => {
    'use strict';

    const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const LS_KEY_THEME = 'theme_secret-code';
    const LS_KEY_SFX = 'kk_mute';

    const DB_NAME = 'SecretCodeDB';
    const DB_VER = 1;
    const STATE_STORE = 'game_state';
    const SETS_STORE = 'word_sets';

    let currentShift = 3;
    let secretList = [];
    let currentRoundIndex = -1;
    let isRevealed = false;
    let isDecoderKeyVisible = true;
    let sfxMuted = localStorage.getItem(LS_KEY_SFX) === '1';

    let setsLib = null;
    let isHydrating = false;

    const STARTER_PACKS = [
        {
            id: 'basics',
            label: 'Classroom Basics',
            content: 'HELLO WORLD\nOPEN YOUR BOOK\nGOOD MORNING'
        },
        {
            id: 'animals',
            label: 'Animals & Nature',
            content: 'ELEPHANT\nRAINFOREST\nBUTTERFLY\nOCEAN WAVES'
        },
        {
            id: 'agent',
            label: 'Secret Agent',
            content: 'TOP SECRET\nDECODE THE MESSAGE\nFIND THE CLUE'
        },
        {
            id: 'verbs',
            label: 'Past Tense Verbs',
            content: 'WENT TO SCHOOL\nWROTE A LETTER\nSAW A MOVIE'
        }
    ];

    const decoderContent = document.getElementById('decoderContent');
    const decoderStrip = document.getElementById('decoderStrip');
    const puzzleContainer = document.getElementById('puzzleContainer');
    const emptyState = document.getElementById('emptyState');
    const answerContainer = document.getElementById('answerContainer');
    const revealedText = document.getElementById('revealedText');
    const secretInput = document.getElementById('secretInput');
    const revealBtn = document.getElementById('revealBtn');
    const revealTextSpan = document.getElementById('revealText');
    const nextWordBtn = document.getElementById('nextWordBtn');
    const prevWordBtn = document.getElementById('prevWordBtn');
    const hintBtn = document.getElementById('hintBtn');
    const speakBtn = document.getElementById('speakBtn');
    const shiftValueDisplay = document.getElementById('shiftValue');
    const roundIndicator = document.getElementById('roundIndicator');

    // ==================== ZERO-LEAK WEB AUDIO SFX ====================
    const AudioFX = (() => {
        let ctx = null;
        function getCtx() {
            if (sfxMuted) return null;
            if (!ctx) {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return null;
                ctx = new AC();
            }
            if (ctx.state === 'suspended') ctx.resume().catch(() => {});
            return ctx;
        }
        function tone(freq, dur = 0.08, type = 'sine', vol = 0.12, delay = 0) {
            const c = getCtx();
            if (!c) return;
            const now = c.currentTime + delay;
            const osc = c.createOscillator();
            const gain = c.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, now);
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.exponentialRampToValueAtTime(vol, now + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
            osc.connect(gain);
            gain.connect(c.destination);
            osc.start(now);
            osc.stop(now + dur + 0.02);
        }
        return {
            correct() { tone(587.33, 0.07, 'triangle', 0.11); },
            wrong() { tone(210, 0.1, 'sawtooth', 0.08); },
            hint() { tone(740, 0.09, 'sine', 0.11); },
            win() {
                tone(523.25, 0.09, 'triangle', 0.14, 0);
                tone(659.25, 0.09, 'triangle', 0.14, 0.08);
                tone(783.99, 0.15, 'triangle', 0.15, 0.16);
                tone(1046.5, 0.24, 'sine', 0.15, 0.24);
            }
        };
    })();

    function refreshIcons() {
        if (window.lucide && typeof window.lucide.createIcons === 'function') {
            window.lucide.createIcons();
        }
    }

    function showToast(message, type = 'info', duration = 2400) {
        const container = document.getElementById('toast-container');
        if (!container) return;
        const toneMap = {
            success: 'bg-green text-on-green',
            error: 'bg-pink text-on-pink',
            info: 'bg-blue text-on-blue',
            warning: 'bg-orange text-on-orange'
        };
        const toast = document.createElement('div');
        toast.className = `${toneMap[type] || toneMap.info} px-4 py-2 rounded-xl border-2 border-line shadow-hard-sm font-bold text-xs sm:text-sm flex items-center gap-2 pointer-events-auto transition-all duration-200 -translate-y-3 opacity-0`;
        toast.textContent = message;
        container.appendChild(toast);
        requestAnimationFrame(() => toast.classList.remove('-translate-y-3', 'opacity-0'));
        setTimeout(() => {
            toast.classList.add('-translate-y-3', 'opacity-0');
            setTimeout(() => toast.remove(), 220);
        }, duration);
    }

    // ==================== THEME, SFX & FULLSCREEN ====================
    function syncThemeIcon() {
        const slot = document.getElementById('themeToggleIconSlot');
        if (!slot) return;
        const isDark = document.documentElement.classList.contains('dark');
        slot.innerHTML = `<i data-lucide="${isDark ? 'sun' : 'moon'}" class="w-4 h-4"></i>`;
        refreshIcons();
    }

    window.toggleDarkMode = function () {
        if (window.KlassKitTheme && typeof window.KlassKitTheme.toggleDarkMode === 'function') {
            window.KlassKitTheme.toggleDarkMode();
        } else {
            const isDark = document.documentElement.classList.toggle('dark');
            localStorage.setItem(LS_KEY_THEME, isDark ? 'dark' : 'light');
        }
        syncThemeIcon();
    };

    function initTheme() {
        if (window.KlassKitTheme && typeof window.KlassKitTheme.applySaved === 'function') {
            window.KlassKitTheme.applySaved();
        } else {
            const saved = localStorage.getItem(LS_KEY_THEME) || 'light';
            if (saved === 'dark') document.documentElement.classList.add('dark');
        }
        syncThemeIcon();
    }

    window.toggleSfx = function () {
        sfxMuted = !sfxMuted;
        localStorage.setItem(LS_KEY_SFX, sfxMuted ? '1' : '0');
        const slot = document.getElementById('sfxIconSlot');
        if (slot) {
            slot.innerHTML = sfxMuted
                ? '<i data-lucide="volume-x" class="w-4 h-4 text-ink-muted"></i>'
                : '<i data-lucide="volume-2" class="w-4 h-4 text-green-ink"></i>';
            refreshIcons();
        }
        showToast(sfxMuted ? 'Sound effects muted' : 'Sound effects enabled', 'info', 1600);
    };

    window.toggleFullscreen = function () {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
            document.exitFullscreen?.().catch(() => {});
        }
    };

    document.addEventListener('fullscreenchange', () => {
        const slot = document.getElementById('fullscreenIconSlot');
        if (!slot) return;
        const isFs = Boolean(document.fullscreenElement);
        slot.innerHTML = `<i data-lucide="${isFs ? 'minimize-2' : 'maximize-2'}" class="w-4 h-4"></i>`;
        refreshIcons();
    });

    // ==================== INDEXEDDB LEGACY & KlassKitSets ====================
    async function initDB() {
        return new Promise((resolve, reject) => {
            const req = indexedDB.open(DB_NAME, DB_VER);
            req.onupgradeneeded = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains(STATE_STORE)) db.createObjectStore(STATE_STORE);
                if (!db.objectStoreNames.contains(SETS_STORE)) db.createObjectStore(SETS_STORE, { keyPath: 'id', autoIncrement: true });
            };
            req.onsuccess = (e) => resolve(e.target.result);
            req.onerror = (e) => reject(e.target.error);
        });
    }

    async function dbGet(key) {
        try {
            const db = await initDB();
            return new Promise((res) => {
                const r = db.transaction(STATE_STORE, 'readonly').objectStore(STATE_STORE).get(key);
                r.onsuccess = () => res(r.result);
                r.onerror = () => res(null);
            });
        } catch (_) {
            return null;
        }
    }

    async function getAllWordSets() {
        try {
            const db = await initDB();
            return new Promise((res) => {
                const r = db.transaction(SETS_STORE, 'readonly').objectStore(SETS_STORE).getAll();
                r.onsuccess = () => res(r.result || []);
                r.onerror = () => res([]);
            });
        } catch (_) {
            return [];
        }
    }

    function parseSecretsList(rawText) {
        return String(rawText || '')
            .toUpperCase()
            .split(/[\n,]+/)
            .map((s) => s.replace(/[^A-Z\s]/g, '').trim())
            .filter((s) => s.length > 0);
    }

    function getSecretCodeWorkspace() {
        return {
            shift: currentShift,
            secrets: Array.isArray(secretList) ? secretList : [],
            rawText: secretInput ? secretInput.value : '',
            roundIndex: currentRoundIndex,
            updatedAt: Date.now()
        };
    }

    async function applySecretCodeWorkspace(ws) {
        isHydrating = true;
        try {
            const src = ws && typeof ws === 'object' ? ws : {};
            const parsedShift = Number(src.shift);
            if (Number.isFinite(parsedShift) && parsedShift >= 1 && parsedShift <= 25) {
                currentShift = parsedShift;
            }
            const rawText = typeof src.rawText === 'string'
                ? src.rawText
                : typeof src.content === 'string'
                    ? src.content
                    : Array.isArray(src.secrets) ? src.secrets.join('\n') : '';
            if (secretInput) secretInput.value = rawText;

            const list = Array.isArray(src.secrets) && src.secrets.length > 0 ? src.secrets : parseSecretsList(rawText);
            secretList = list;
            currentRoundIndex = secretList.length > 0
                ? Math.max(0, Math.min(Number(src.roundIndex ?? 0), secretList.length - 1))
                : -1;

            renderDecoder();
            if (secretList.length > 0) loadRound();
            else renderEmptyState();
            updateNavControls();
        } finally {
            isHydrating = false;
        }
    }

    function saveState() {
        if (!isHydrating && setsLib) setsLib.markDirty();
    }

    // ==================== STARTER PACKS & BULK IMPORT ====================
    function renderStarterPacks() {
        const drawerSlot = document.getElementById('starter-packs-pills');
        const emptySlot = document.getElementById('empty-starter-pills');

        const loadPack = (pack) => {
            if (secretInput) secretInput.value = pack.content;
            window.setSecret();
            window.toggleControlPanel(true);
            showToast(`Loaded "${pack.label}"!`, 'success', 1800);
        };

        [drawerSlot, emptySlot].forEach((slot) => {
            if (!slot) return;
            slot.innerHTML = '';
            STARTER_PACKS.forEach((pack) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'btn-chunky bg-card text-ink rounded-xl px-2.5 py-1.5 text-xs hover:bg-blue hover:text-on-blue transition-colors';
                btn.textContent = pack.label;
                btn.onclick = () => loadPack(pack);
                slot.appendChild(btn);
            });
        });
    }

    window.openBulkImportModal = function () {
        if (!window.KlassKitBulkImport) {
            showToast('Bulk import modal unavailable', 'error');
            return;
        }
        const modal = window.KlassKitBulkImport.create({
            id: 'secret-code-bulk-import',
            title: 'Bulk Import Secret Messages',
            subtitle: 'Paste one secret word or phrase per line',
            accentColor: 'orange',
            unitLabel: 'message',
            unitLabelPlural: 'messages',
            guideItems: [
                { label: 'Plain Text', syntax: 'HELLO WORLD', color: 'blue', desc: 'Letters A–Z and spaces only' }
            ],
            tips: ['Put one mission message per line or separate by commas.'],
            placeholder: 'HELLO WORLD\nSECRET AGENT\nDECODE THIS CLUE',
            template: 'HELLO WORLD\nSECRET AGENT\nDECODE THIS CLUE',
            options: [
                { id: 'replaceExisting', label: 'Replace current missions', defaultChecked: true }
            ],
            parse(text) {
                const items = parseSecretsList(text);
                return {
                    items,
                    warnings: [],
                    badges: items.length ? [{ label: `${items.length} missions ready`, colorClass: 'bg-green/15 text-green border-green/35' }] : []
                };
            },
            onImport(result, optionValues) {
                const joined = result.items.join('\n');
                if (secretInput) {
                    secretInput.value = optionValues.replaceExisting || !secretInput.value.trim()
                        ? joined
                        : `${secretInput.value.trim()}\n${joined}`;
                }
                window.setSecret();
                window.toggleControlPanel(true);
            }
        });
        modal.open();
    };

    // ==================== CIPHER & PUZZLE RENDERING ====================
    function getCipherLetter(char, shift) {
        const idx = ALPHABET.indexOf(char);
        if (idx === -1) return char;
        return ALPHABET[(idx + shift) % 26];
    }

    function renderDecoder() {
        if (!decoderStrip) return;
        decoderStrip.innerHTML = '';
        if (shiftValueDisplay) shiftValueDisplay.textContent = String(currentShift);
        const quickEl = document.getElementById('shiftValueQuick');
        const modalEl = document.getElementById('shiftValueModal');
        if (quickEl) quickEl.textContent = String(currentShift);
        if (modalEl) modalEl.textContent = String(currentShift);

        const row1 = document.createElement('div');
        row1.className = 'flex w-full gap-1 sm:gap-1.5 justify-center';
        const row2 = document.createElement('div');
        row2.className = 'flex w-full gap-1 sm:gap-1.5 justify-center';

        for (let i = 0; i < ALPHABET.length; i++) {
            const plainChar = ALPHABET[i];
            const cipherChar = getCipherLetter(plainChar, currentShift);
            const card = document.createElement('div');
            card.className = 'flex flex-col border-2 border-line rounded-lg shadow-hard-xs overflow-hidden flex-1 max-w-[2.8rem]';
            card.innerHTML = `
                <div class="w-full h-7 sm:h-8 bg-pink text-on-pink flex items-center justify-center font-heading font-bold text-xs sm:text-base border-b-2 border-line">${cipherChar}</div>
                <div class="w-full h-7 sm:h-8 bg-orange text-on-orange flex items-center justify-center font-heading font-bold text-xs sm:text-base">${plainChar}</div>
            `;
            if (i < 13) row1.appendChild(card);
            else row2.appendChild(card);
        }
        decoderStrip.appendChild(row1);
        decoderStrip.appendChild(row2);
        saveState();
    }

    window.changeShift = function (amount) {
        currentShift = (currentShift + amount + 26) % 26;
        if (currentShift === 0) currentShift = amount > 0 ? 1 : 25;
        renderDecoder();
        if (secretList.length > 0 && currentRoundIndex >= 0) {
            renderPuzzle(secretList[currentRoundIndex]);
        }
    };

    window.randomizeShift = function () {
        const next = Math.floor(Math.random() * 25) + 1;
        currentShift = next === currentShift ? ((next % 25) + 1) : next;
        renderDecoder();
        if (secretList.length > 0 && currentRoundIndex >= 0) {
            renderPuzzle(secretList[currentRoundIndex]);
        }
        showToast(`Cipher shift set to ${currentShift}`, 'info', 1500);
    };

    window.toggleDecoder = function () {
        isDecoderKeyVisible = !isDecoderKeyVisible;
        const btn = document.getElementById('toggleDecoderBtn');
        decoderContent?.classList.toggle('is-hidden-key', !isDecoderKeyVisible);
        if (btn) {
            btn.innerHTML = isDecoderKeyVisible
                ? '<i data-lucide="eye-off" class="w-4 h-4 text-pink"></i><span class="hidden md:inline">Hide Key</span>'
                : '<i data-lucide="eye" class="w-4 h-4 text-green"></i><span class="hidden md:inline">Show Key</span>';
        }
        refreshIcons();
    };

    window.setSecret = async function () {
        const newList = parseSecretsList(secretInput ? secretInput.value : '');
        if (newList.length === 0) {
            if (typeof showAlertModal === 'function') {
                await showAlertModal('Please enter at least one secret message!', { title: 'Input Required', icon: 'alert-circle', iconColor: 'orange' });
            } else {
                showToast('Please enter at least one secret message!', 'warning');
            }
            return;
        }
        secretList = newList;
        currentRoundIndex = 0;
        renderDecoder();
        loadRound();
        if (window.innerWidth < 768) window.toggleControlPanel(true);
    };

    window.clearGame = function () {
        isHydrating = true;
        try {
            secretList = [];
            currentRoundIndex = -1;
            if (secretInput) secretInput.value = '';
            resetRevealState(true);
            renderEmptyState();
            updateNavControls();
        } finally {
            isHydrating = false;
        }
        if (setsLib) {
            setsLib.detachActiveSet();
            setsLib.markDirty({ immediateCloud: true });
        }
    };

    function renderEmptyState() {
        emptyState?.classList.remove('hidden');
        if (puzzleContainer) puzzleContainer.innerHTML = '';
        if (revealBtn) revealBtn.disabled = true;
        if (hintBtn) hintBtn.disabled = true;
        if (speakBtn) speakBtn.disabled = true;
        updateNavControls();
    }

    function loadRound() {
        if (secretList.length === 0) return;
        emptyState?.classList.add('hidden');
        resetRevealState(true);
        renderPuzzle(secretList[currentRoundIndex]);
        updateNavControls();
        if (revealBtn) revealBtn.disabled = false;
        if (hintBtn) hintBtn.disabled = false;
        if (speakBtn) speakBtn.disabled = false;
        saveState();
    }

    window.changeRound = function (delta) {
        const newIndex = currentRoundIndex + delta;
        if (newIndex >= 0 && newIndex < secretList.length) {
            currentRoundIndex = newIndex;
            loadRound();
        }
    };

    window.nextWord = function () {
        if (currentRoundIndex < secretList.length - 1) window.changeRound(1);
    };

    function updateNavControls() {
        if (roundIndicator) {
            roundIndicator.textContent = secretList.length > 0 ? `${currentRoundIndex + 1} / ${secretList.length}` : 'WAITING';
        }
        if (prevWordBtn) prevWordBtn.disabled = currentRoundIndex <= 0;
        if (nextWordBtn) {
            if (secretList.length > 1 && currentRoundIndex < secretList.length - 1) {
                nextWordBtn.classList.remove('hidden');
                nextWordBtn.classList.add('inline-flex');
            } else {
                nextWordBtn.classList.add('hidden');
                nextWordBtn.classList.remove('inline-flex');
            }
        }
    }

    function checkAllDecoded() {
        const inputs = Array.from(document.querySelectorAll('#puzzleContainer .decode-input'));
        if (inputs.length === 0) return;
        const allSolved = inputs.every((inp) => inp.value.toUpperCase() === inp.dataset.answer);
        if (allSolved && !isRevealed) {
            AudioFX.win();
            if (typeof confetti === 'function') {
                confetti({ particleCount: 55, spread: 70, origin: { y: 0.7 } });
            }
            showToast('Mission Decoded!', 'success', 2400);
        }
    }

    function renderPuzzle(text) {
        if (!puzzleContainer) return;
        puzzleContainer.innerHTML = '';
        const words = text.split(' ');

        words.forEach((word) => {
            const wordDiv = document.createElement('div');
            wordDiv.className = 'flex gap-2 sm:gap-3 flex-wrap justify-center';

            for (const char of word) {
                const encryptedChar = getCipherLetter(char, currentShift);
                const charDiv = document.createElement('div');
                charDiv.className = 'flex flex-col items-center gap-1.5 animate-pop-in';

                const tile = document.createElement('div');
                tile.className = 'w-11 h-13 sm:w-14 sm:h-16 bg-card text-ink rounded-xl shadow-hard-sm border-2 border-line flex items-center justify-center text-2xl sm:text-3xl font-heading font-bold';
                tile.textContent = encryptedChar;

                const input = document.createElement('input');
                input.type = 'text';
                input.maxLength = 1;
                input.autocomplete = 'off';
                input.spellcheck = false;
                input.className = 'decode-input';
                input.dataset.answer = char;
                input.setAttribute('aria-label', `Decode ${encryptedChar}`);

                input.addEventListener('input', (e) => {
                    const val = e.target.value.toUpperCase().replace(/[^A-Z]/g, '');
                    e.target.value = val;
                    e.target.classList.remove('is-correct', 'is-wrong');
                    if (!val) return;

                    if (val === char) {
                        e.target.classList.add('is-correct');
                        AudioFX.correct();
                        // Advance to next empty decode-input
                        const all = Array.from(document.querySelectorAll('#puzzleContainer .decode-input'));
                        const idx = all.indexOf(e.target);
                        const nextEmpty = all.slice(idx + 1).find((el) => !el.classList.contains('is-correct'));
                        if (nextEmpty) nextEmpty.focus();
                        checkAllDecoded();
                    } else {
                        e.target.classList.add('is-wrong');
                        AudioFX.wrong();
                    }
                });

                input.addEventListener('keydown', (e) => {
                    if (e.key === 'Backspace' && !e.target.value) {
                        const all = Array.from(document.querySelectorAll('#puzzleContainer .decode-input'));
                        const idx = all.indexOf(e.target);
                        if (idx > 0) all[idx - 1].focus();
                    }
                });

                charDiv.appendChild(tile);
                charDiv.appendChild(input);
                wordDiv.appendChild(charDiv);
            }
            puzzleContainer.appendChild(wordDiv);
        });

        if (revealedText) revealedText.textContent = text;
    }

    window.revealHintLetter = function () {
        if (secretList.length === 0 || isRevealed) return;
        const unsolved = Array.from(document.querySelectorAll('#puzzleContainer .decode-input')).filter(
            (inp) => inp.value.toUpperCase() !== inp.dataset.answer
        );
        if (unsolved.length === 0) return;
        const target = unsolved[0];
        target.value = target.dataset.answer;
        target.classList.remove('is-wrong');
        target.classList.add('is-correct');
        AudioFX.hint();
        checkAllDecoded();
    };

    window.speakSolution = function () {
        if (secretList.length === 0 || currentRoundIndex < 0) return;
        const text = secretList[currentRoundIndex];
        if (!('speechSynthesis' in window)) {
            showToast('Text-to-Speech not supported in this browser', 'warning');
            return;
        }
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'en-US';
        u.rate = 0.92;
        window.speechSynthesis.speak(u);
    };

    window.toggleReveal = function () {
        if (secretList.length === 0) return;
        isRevealed = !isRevealed;
        if (isRevealed) {
            if (answerContainer) {
                answerContainer.classList.remove('hidden');
                void answerContainer.offsetWidth;
                answerContainer.classList.remove('opacity-0', 'scale-90');
                answerContainer.classList.add('opacity-100', 'scale-100');
            }
            puzzleContainer?.classList.add('blur-sm', 'opacity-40');
            if (revealTextSpan) revealTextSpan.textContent = 'HIDE';
            AudioFX.win();
            if (typeof confetti === 'function') {
                confetti({ particleCount: 55, spread: 70, origin: { y: 0.7 } });
            }
        } else {
            resetRevealState(false);
        }
    };

    function resetRevealState(instant = false) {
        isRevealed = false;
        puzzleContainer?.classList.remove('blur-sm', 'opacity-40');
        if (answerContainer) {
            answerContainer.classList.remove('opacity-100', 'scale-100');
            answerContainer.classList.add('opacity-0', 'scale-90');
            if (instant) {
                answerContainer.classList.add('hidden');
            } else {
                setTimeout(() => {
                    if (!isRevealed) answerContainer.classList.add('hidden');
                }, 260);
            }
        }
        if (revealTextSpan) revealTextSpan.textContent = 'REVEAL';
    }

    // ==================== SETUP DRAWER & KEYBOARD ====================
    window.toggleControlPanel = function (forceHide) {
        const controls = document.getElementById('controls');
        const backdrop = document.getElementById('drawerBackdrop');
        if (!controls) return;
        const isCollapsed = controls.classList.contains('is-collapsed');
        const shouldHide = typeof forceHide === 'boolean' ? forceHide : !isCollapsed;
        if (shouldHide) {
            controls.classList.add('is-collapsed');
            backdrop?.classList.add('hidden');
        } else {
            controls.classList.remove('is-collapsed');
            backdrop?.classList.remove('hidden');
        }
    };

    document.addEventListener('keydown', (e) => {
        const tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (document.querySelector('.kk-modal-backdrop, [role="dialog"]')) return;

        if (e.key === 'f' || e.key === 'F') {
            e.preventDefault();
            window.toggleFullscreen();
        } else if (e.key === 'k' || e.key === 'K') {
            e.preventDefault();
            window.toggleDecoder();
        } else if ((e.key === 'r' || e.key === 'R') && secretList.length > 0) {
            e.preventDefault();
            window.toggleReveal();
        } else if ((e.key === 'h' || e.key === 'H') && secretList.length > 0) {
            e.preventDefault();
            window.revealHintLetter();
        } else if ((e.key === 's' || e.key === 'S') && secretList.length > 0) {
            e.preventDefault();
            window.speakSolution();
        } else if (e.key === 'ArrowRight' && secretList.length > 0) {
            e.preventDefault();
            window.nextWord();
        } else if (e.key === 'ArrowLeft' && secretList.length > 0) {
            e.preventDefault();
            window.changeRound(-1);
        } else if (e.key === 'Escape') {
            window.toggleControlPanel(true);
        }
    });

    // ==================== INIT ====================
    async function loadState() {
        if (typeof requireAuth === 'function') {
            await requireAuth();
        }

        if (window.KlassKitSets && typeof window.KlassKitSets.create === 'function') {
            setsLib = window.KlassKitSets.create({
                id: 'secret-code',
                appId: 'secret-code',
                title: 'Saved Message Sets',
                accentColor: 'orange',
                unitLabel: 'message set',
                unitLabelPlural: 'message sets',
                untitledLabel: 'Untitled Mission',
                unsavedSessionLabel: 'Unsaved Mission',
                mountBar: '#sets-library-slot',
                enableCtrlS: true,
                storageKey: 'kk_secret_code_ws',
                libraryKey: 'kk_secret_code_sets',
                metaKey: 'kk_secret_code_meta',
                cloudToolKey: 'secret_code',
                useToolSetsTable: true,
                getWorkspace: getSecretCodeWorkspace,
                serializeSet: (ws) => ({
                    content: String(ws.rawText || (ws.secrets || []).join('\n')),
                    shift: ws.shift ?? 3,
                    secrets: Array.isArray(ws.secrets) && ws.secrets.length ? ws.secrets : parseSecretsList(ws.rawText)
                }),
                deserializeSet: (rec) => {
                    const rawText = String(rec.content ?? rec.rawText ?? (Array.isArray(rec.secrets) ? rec.secrets.join('\n') : ''));
                    const secrets = Array.isArray(rec.secrets) && rec.secrets.length ? rec.secrets : parseSecretsList(rawText);
                    return { shift: rec.shift ?? currentShift, rawText, secrets, roundIndex: 0 };
                },
                getSetMeta: (s) => {
                    const raw = String(s.content ?? s.rawText ?? (Array.isArray(s.secrets) ? s.secrets.join('\n') : ''));
                    const count = raw.split(/[\n,]+/).map((x) => x.trim()).filter(Boolean).length;
                    return `${count} messages`;
                },
                isWorkspacePristine: (ws) => !String(ws?.rawText || '').trim() && (!ws?.secrets || ws.secrets.length === 0),
                applyWorkspace: applySecretCodeWorkspace,
                createBlankWorkspace: async () => {
                    isHydrating = true;
                    try {
                        secretList = [];
                        currentRoundIndex = -1;
                        if (secretInput) secretInput.value = '';
                        resetRevealState(true);
                        renderEmptyState();
                        updateNavControls();
                    } finally {
                        isHydrating = false;
                    }
                },
                legacyImport: async () => {
                    const [localState, wordSets] = await Promise.all([dbGet('caesarState'), getAllWordSets()]);
                    const sets = (Array.isArray(wordSets) ? wordSets : []).map((s, idx) => ({
                        id: s.id !== undefined ? `legacy_sc_${s.id}` : `legacy_sc_idx_${idx}`,
                        title: s.name || 'Untitled Mission',
                        name: s.name || 'Untitled Mission',
                        content: String(s.content || ''),
                        secrets: parseSecretsList(s.content || ''),
                        createdAt: s.createdAt || Date.now(),
                        updated: s.createdAt || Date.now(),
                        updatedAt: s.createdAt || Date.now()
                    }));
                    let workspace = null;
                    if (localState && typeof localState === 'object') {
                        const secrets = Array.isArray(localState.secrets) ? localState.secrets : [];
                        workspace = {
                            shift: localState.shift ?? 3,
                            secrets,
                            rawText: secrets.join('\n'),
                            roundIndex: localState.roundIndex ?? 0,
                            updatedAt: Date.now()
                        };
                    }
                    return { sets, workspace };
                },
                parseCloudPayload: (raw) => {
                    if (!raw || typeof raw !== 'object') return {};
                    if (Array.isArray(raw.sets) || raw.workspace || raw.meta || raw.deletedIds) {
                        return {
                            workspace: raw.workspace || (raw.secrets ? { shift: raw.shift ?? 3, secrets: raw.secrets, rawText: raw.secrets.join('\n'), roundIndex: raw.roundIndex ?? 0 } : null),
                            sets: Array.isArray(raw.sets) ? raw.sets : [],
                            meta: raw.meta,
                            deletedIds: raw.deletedIds
                        };
                    }
                    if (Array.isArray(raw.secrets) || raw.shift !== undefined) {
                        const secrets = Array.isArray(raw.secrets) ? raw.secrets : [];
                        return {
                            workspace: { shift: raw.shift ?? 3, secrets, rawText: secrets.join('\n'), roundIndex: raw.roundIndex ?? 0, updatedAt: 0 }
                        };
                    }
                    return {};
                },
                buildCloudPayload: ({ workspace, sets, meta, deletedIds, useToolSetsTable }) => {
                    const base = {
                        workspace,
                        meta,
                        deletedIds,
                        shift: workspace?.shift ?? 3,
                        secrets: Array.isArray(workspace?.secrets) ? workspace.secrets : [],
                        roundIndex: workspace?.roundIndex ?? 0
                    };
                    if (!useToolSetsTable) base.sets = sets;
                    return base;
                }
            });

            isHydrating = true;
            try {
                const boot = setsLib.initLocal();
                if (boot && boot.workspace) {
                    await applySecretCodeWorkspace(boot.workspace);
                } else {
                    renderDecoder();
                    renderEmptyState();
                }
                setsLib.renderBar();
                await setsLib.runLegacyImport();
                await setsLib.syncFromCloud();
            } finally {
                isHydrating = false;
            }
        } else {
            renderDecoder();
            renderEmptyState();
        }
    }

    initTheme();
    renderStarterPacks();

    const sfxSlot = document.getElementById('sfxIconSlot');
    if (sfxSlot && sfxMuted) {
        sfxSlot.innerHTML = '<i data-lucide="volume-x" class="w-4 h-4 text-ink-muted"></i>';
    }

    loadState().then(() => refreshIcons());

    let inputTimeout;
    secretInput?.addEventListener('input', () => {
        if (inputTimeout) clearTimeout(inputTimeout);
        inputTimeout = setTimeout(() => saveState(), 600);
    });
})();
