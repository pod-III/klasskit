/* ============================================
   WHO IS IT? (GUESS WHO) — RUNTIME SCRIPT
   ============================================ */

(() => {
    'use strict';

    const LS_KEY_STATE = 'kk_guess_who_state_v1';
    const LS_KEY_THEME = 'theme_guess-who';
    const LS_KEY_SFX = 'kk_mute';

    const CHARACTERS = [
        { id: 1, name: 'Alex', gender: 'm' }, { id: 2, name: 'Sarah', gender: 'f' },
        { id: 3, name: 'Jordan', gender: 'm' }, { id: 4, name: 'Emily', gender: 'f' },
        { id: 5, name: 'Chris', gender: 'm' }, { id: 6, name: 'Jessica', gender: 'f' },
        { id: 7, name: 'Mike', gender: 'm' }, { id: 8, name: 'Lisa', gender: 'f' },
        { id: 9, name: 'David', gender: 'm' }, { id: 10, name: 'Emma', gender: 'f' },
        { id: 11, name: 'Tom', gender: 'm' }, { id: 12, name: 'Anna', gender: 'f' },
        { id: 13, name: 'Ryan', gender: 'm' }, { id: 14, name: 'Chloe', gender: 'f' },
        { id: 15, name: 'Sam', gender: 'm' }, { id: 16, name: 'Kate', gender: 'f' },
        { id: 17, name: 'Max', gender: 'm' }, { id: 18, name: 'Olivia', gender: 'f' },
        { id: 19, name: 'Ben', gender: 'm' }, { id: 20, name: 'Sophie', gender: 'f' },
        { id: 21, name: 'Daniel', gender: 'm' }, { id: 22, name: 'Maya', gender: 'f' },
        { id: 23, name: 'Jake', gender: 'm' }, { id: 24, name: 'Ruby', gender: 'f' }
    ];

    const ESL_PROMPTS = [
        { tag: 'Hair', text: 'Does your person have blonde / brown / black / red hair?' },
        { tag: 'Hair', text: 'Does your person have curly / straight / short / long hair?' },
        { tag: 'Accessories', text: 'Is your person wearing glasses?' },
        { tag: 'Accessories', text: 'Is your person wearing a hat or headband?' },
        { tag: 'Accessories', text: 'Is your person wearing earrings?' },
        { tag: 'Face', text: 'Does your person have a beard or mustache?' },
        { tag: 'Face', text: 'Is your person smiling with teeth showing?' },
        { tag: 'Gender', text: 'Is your person a man / a woman?' }
    ];

    let myCharacter = null;
    let eliminatedIds = new Set();
    let flipHistory = [];
    let questionCount = 0;
    let isSecretHidden = false;
    let sfxMuted = localStorage.getItem(LS_KEY_SFX) === '1';
    let syncTimeout = null;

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
            flip(down) {
                tone(down ? 320 : 480, 0.07, 'triangle', 0.1);
            },
            undo() {
                tone(440, 0.06, 'sine', 0.09);
            },
            pick() {
                tone(523.25, 0.08, 'triangle', 0.12, 0);
                tone(659.25, 0.12, 'triangle', 0.12, 0.06);
            },
            win() {
                tone(523.25, 0.09, 'triangle', 0.14, 0);
                tone(659.25, 0.09, 'triangle', 0.14, 0.08);
                tone(783.99, 0.16, 'triangle', 0.15, 0.16);
                tone(1046.5, 0.24, 'sine', 0.15, 0.24);
            }
        };
    })();

    function refreshIcons() {
        if (window.lucide && typeof window.lucide.createIcons === 'function') {
            window.lucide.createIcons();
        }
    }

    function getAvatar(char) {
        return `./char/${char.name}.webp`;
    }

    function showToast(message, type = 'info', duration = 2200) {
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

    window.toggleTheme = function () {
        if (window.KlassKitTheme && typeof window.KlassKitTheme.toggleDarkMode === 'function') {
            window.KlassKitTheme.toggleDarkMode();
        } else {
            const isDark = document.documentElement.classList.toggle('dark');
            localStorage.setItem(LS_KEY_THEME, isDark ? 'dark' : 'light');
        }
        syncThemeIcon();
    };

    function loadTheme() {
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

    // ==================== PERSISTENCE ====================
    function saveLocalState() {
        try {
            localStorage.setItem(LS_KEY_STATE, JSON.stringify({
                myCharacterId: myCharacter ? myCharacter.id : null,
                eliminatedIds: Array.from(eliminatedIds),
                questionCount
            }));
        } catch (_) {}
    }

    function loadLocalState() {
        try {
            const raw = localStorage.getItem(LS_KEY_STATE);
            return raw ? JSON.parse(raw) : null;
        } catch (_) {
            return null;
        }
    }

    function flushCloudSync() {
        if (syncTimeout) {
            clearTimeout(syncTimeout);
            syncTimeout = null;
        }
        if (typeof saveProgress === 'function') {
            saveProgress('guess_who', {
                myCharacterId: myCharacter ? myCharacter.id : null,
                eliminatedIds: Array.from(eliminatedIds),
                questionCount
            });
        }
    }

    function syncToCloud() {
        saveLocalState();
        if (syncTimeout) clearTimeout(syncTimeout);
        syncTimeout = setTimeout(flushCloudSync, 120);
    }

    window.addEventListener('pagehide', flushCloudSync);

    // ==================== RENDERING & GAME LOGIC ====================
    function renderMyCharacter() {
        const display = document.getElementById('my-character-display');
        if (!display) return;

        if (!myCharacter) {
            display.classList.remove('secret-hidden');
            display.innerHTML = `
                <button type="button" onclick="openPickModal()" class="btn-chunky bg-blue text-on-blue rounded-xl px-4 py-2 text-xs flex items-center gap-1.5">
                    <i data-lucide="sparkles" class="w-4 h-4"></i> Pick Identity
                </button>
            `;
            refreshIcons();
            return;
        }

        const badgeBg = myCharacter.gender === 'm' ? 'bg-blue text-on-blue' : 'bg-pink text-on-pink';
        display.classList.toggle('secret-hidden', isSecretHidden);
        display.innerHTML = `
            <div class="flex lg:flex-col items-center gap-3 animate-pop-in">
                <div class="secret-avatar w-16 h-16 lg:w-24 lg:h-24 rounded-full border-2 border-line bg-card overflow-hidden shadow-hard-sm transition-all">
                    <img src="${getAvatar(myCharacter)}" alt="${myCharacter.name}" width="96" height="96" class="w-full h-full object-cover" />
                </div>
                <div class="secret-name font-heading text-sm sm:text-base font-bold ${badgeBg} px-3.5 py-1 rounded-xl border-2 border-line shadow-hard-xs uppercase transition-all">
                    ${myCharacter.name}
                </div>
            </div>
        `;
        refreshIcons();
    }

    window.toggleSecretVisibility = function () {
        isSecretHidden = !isSecretHidden;
        const iconSlot = document.getElementById('secretEyeIcon');
        if (iconSlot) {
            iconSlot.innerHTML = `<i data-lucide="${isSecretHidden ? 'eye-off' : 'eye'}" class="w-4 h-4"></i>`;
        }
        renderMyCharacter();
    };

    function renderGrid() {
        const grid = document.getElementById('card-grid');
        if (!grid) return;
        grid.innerHTML = '';

        CHARACTERS.forEach((char) => {
            const accentColor = char.gender === 'm' ? 'bg-blue text-on-blue' : 'bg-pink text-on-pink';
            const card = document.createElement('div');
            card.className = 'char-card relative h-44 sm:h-48 md:h-52 lg:h-56 w-full cursor-pointer perspective-1000 group select-none';
            card.onclick = () => toggleEliminate(char.id);

            const flipper = document.createElement('div');
            flipper.id = `flipper-${char.id}`;
            flipper.className = 'relative w-full h-full duration-500 transform-style-3d transition-transform';
            if (eliminatedIds.has(char.id)) flipper.classList.add('rotate-y-180');

            // Front
            const front = document.createElement('div');
            front.className = 'char-card-face absolute inset-0 backface-hidden rounded-2xl flex flex-col items-center justify-between p-2.5 sm:p-3 overflow-hidden';
            front.innerHTML = `
                <button type="button" aria-label="Inspect ${char.name}" title="Zoom ${char.name}"
                    class="char-zoom-btn absolute top-2 right-2 z-10 w-7 h-7 rounded-lg bg-surface-muted border border-line flex items-center justify-center text-ink hover:bg-blue hover:text-on-blue">
                    <i data-lucide="zoom-in" class="w-4 h-4"></i>
                </button>
                <div class="w-full h-full flex flex-col items-center justify-center gap-2.5">
                    <div class="w-24 h-24 sm:w-28 sm:h-28 lg:w-[116px] lg:h-[116px] rounded-full border-2 border-line bg-surface-muted overflow-hidden shrink-0">
                        <img src="${getAvatar(char)}" alt="${char.name}" width="116" height="116" class="w-full h-full object-cover" loading="lazy" />
                    </div>
                    <div class="font-heading text-sm sm:text-base font-bold ${accentColor} px-2.5 py-1 rounded-xl border-2 border-line w-full text-center truncate uppercase leading-tight">
                        ${char.name}
                    </div>
                </div>
            `;
            front.querySelector('.char-zoom-btn').onclick = (e) => {
                e.stopPropagation();
                openInspectModal(char.id);
            };

            // Back
            const back = document.createElement('div');
            back.className = 'char-card-back absolute inset-0 backface-hidden rotate-y-180 rounded-2xl flex flex-col items-center justify-center p-2 gap-1';
            back.innerHTML = `
                <i data-lucide="x-circle" class="w-8 h-8 text-ink-muted opacity-40"></i>
                <span class="font-heading text-[10px] font-bold uppercase text-ink-muted opacity-60">${char.name}</span>
            `;

            flipper.appendChild(front);
            flipper.appendChild(back);
            card.appendChild(flipper);
            grid.appendChild(card);
        });
        refreshIcons();
    }

    function renderPickGrid() {
        const grid = document.getElementById('pick-grid');
        if (!grid) return;
        grid.innerHTML = '';

        CHARACTERS.forEach((char) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            const accentCol = char.gender === 'm' ? 'text-blue-ink' : 'text-pink-ink';
            btn.className = 'btn-chunky flex flex-col items-center p-2.5 sm:p-3 bg-card rounded-2xl hover:bg-surface-muted transition-all';
            btn.onclick = () => startGame(char.id);
            btn.innerHTML = `
                <div class="w-16 h-16 sm:w-20 sm:h-20 mb-2 rounded-full border-2 border-line bg-surface-muted overflow-hidden shadow-hard-xs">
                    <img src="${getAvatar(char)}" alt="${char.name}" width="80" height="80" class="w-full h-full object-cover" loading="lazy" />
                </div>
                <span class="font-heading font-bold text-xs sm:text-base uppercase ${accentCol}">${char.name}</span>
            `;
            grid.appendChild(btn);
        });
    }

    function renderPromptsList() {
        const list = document.getElementById('prompts-list');
        if (!list) return;
        list.innerHTML = '';
        ESL_PROMPTS.forEach((p) => {
            const row = document.createElement('div');
            row.className = 'flex items-center justify-between gap-2.5 p-3 rounded-xl bg-card border-2 border-line';
            row.innerHTML = `
                <div class="min-w-0">
                    <span class="inline-block text-[10px] font-heading font-bold uppercase px-2 py-0.5 rounded-md bg-blue/15 text-blue-ink mb-1">${p.tag}</span>
                    <p class="text-sm font-bold text-ink">${p.text}</p>
                </div>
                <button type="button" title="Speak & Count Question"
                    class="btn-chunky bg-surface-muted text-ink rounded-lg w-9 h-9 p-0 shrink-0">
                    <i data-lucide="volume-2" class="w-4 h-4 text-orange"></i>
                </button>
            `;
            row.querySelector('button').onclick = () => {
                window.adjustQuestionCount(1);
                if ('speechSynthesis' in window) {
                    window.speechSynthesis.cancel();
                    const u = new SpeechSynthesisUtterance(p.text.replace(/\//g, ' or '));
                    u.lang = 'en-US';
                    window.speechSynthesis.speak(u);
                }
            };
            list.appendChild(row);
        });
        refreshIcons();
    }

    function updateStats() {
        const remaining = CHARACTERS.length - eliminatedIds.size;
        const remEl = document.getElementById('remaining-count');
        if (remEl) remEl.textContent = String(remaining);

        const qEl = document.getElementById('question-count');
        if (qEl) qEl.textContent = String(questionCount);

        const undoBtn = document.getElementById('undoBtn');
        if (undoBtn) undoBtn.disabled = flipHistory.length === 0;
    }

    function toggleEliminate(id, recordHistory = true) {
        const flipper = document.getElementById(`flipper-${id}`);
        const isCurrentlyOut = eliminatedIds.has(id);
        if (isCurrentlyOut) {
            eliminatedIds.delete(id);
            flipper?.classList.remove('rotate-y-180');
            AudioFX.flip(false);
        } else {
            eliminatedIds.add(id);
            flipper?.classList.add('rotate-y-180');
            AudioFX.flip(true);
        }
        if (recordHistory) flipHistory.push(id);

        updateStats();
        syncToCloud();

        if (CHARACTERS.length - eliminatedIds.size === 1) {
            const last = CHARACTERS.find((c) => !eliminatedIds.has(c.id));
            if (last) {
                AudioFX.win();
                showToast(`Down to 1 suspect: ${last.name}!`, 'success', 2800);
                if (typeof confetti === 'function') {
                    confetti({ particleCount: 45, spread: 60, origin: { y: 0.7 } });
                }
            }
        }
    }

    window.undoLastFlip = function () {
        if (flipHistory.length === 0) return;
        const lastId = flipHistory.pop();
        AudioFX.undo();
        toggleEliminate(lastId, false);
    };

    window.adjustQuestionCount = function (delta) {
        questionCount = Math.max(0, questionCount + delta);
        updateStats();
        syncToCloud();
    };

    window.restoreAllCards = function () {
        if (eliminatedIds.size === 0) return;
        eliminatedIds.clear();
        flipHistory = [];
        CHARACTERS.forEach((c) => {
            document.getElementById(`flipper-${c.id}`)?.classList.remove('rotate-y-180');
        });
        updateStats();
        syncToCloud();
        showToast('All 24 cards flipped up!', 'info', 1800);
    };

    window.pickRandomCharacter = function () {
        const rand = CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)];
        startGame(rand.id);
        showToast('Secret character assigned!', 'success', 1800);
    };

    function startGame(characterId) {
        myCharacter = CHARACTERS.find((c) => c.id === characterId) || null;
        window.closeModal('pick-modal');
        AudioFX.pick();
        renderMyCharacter();
        syncToCloud();
    }

    function openInspectModal(charId) {
        const char = CHARACTERS.find((c) => c.id === charId);
        if (!char) return;
        const modal = document.getElementById('inspect-modal');
        const nameEl = document.getElementById('inspect-name');
        const imgEl = document.getElementById('inspect-img');
        const flipBtn = document.getElementById('inspect-flip-btn');
        if (nameEl) nameEl.textContent = char.name;
        if (imgEl) {
            imgEl.src = getAvatar(char);
            imgEl.alt = char.name;
        }
        if (flipBtn) {
            flipBtn.onclick = () => {
                toggleEliminate(char.id);
                window.closeModal('inspect-modal');
            };
        }
        modal?.classList.remove('hidden');
    }

    window.openPickModal = function () {
        document.getElementById('pick-modal')?.classList.remove('hidden');
    };

    window.toggleInstructions = function () {
        document.getElementById('instructions-modal')?.classList.remove('hidden');
    };

    window.togglePromptsModal = function () {
        document.getElementById('prompts-modal')?.classList.remove('hidden');
    };

    window.closeModal = function (id) {
        document.getElementById(id)?.classList.add('hidden');
    };

    window.resetGame = async function () {
        let confirmed = true;
        if (typeof showConfirmModal === 'function') {
            confirmed = await showConfirmModal('Start a fresh game and flip all cards back up?', {
                title: 'New Game?',
                confirmText: 'Restart',
                cancelText: 'Keep Playing',
                icon: 'rotate-ccw',
                iconColor: 'orange'
            });
        }
        if (!confirmed) return;

        eliminatedIds.clear();
        flipHistory = [];
        questionCount = 0;
        myCharacter = null;
        isSecretHidden = false;
        localStorage.removeItem(LS_KEY_STATE);
        if (typeof saveProgress === 'function') saveProgress('guess_who', null);
        renderGrid();
        renderMyCharacter();
        updateStats();
        window.openPickModal();
    };

    // ==================== KEYBOARD SHORTCUTS ====================
    document.addEventListener('keydown', (e) => {
        const tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (e.key === 'Escape') {
            ['pick-modal', 'inspect-modal', 'prompts-modal', 'instructions-modal'].forEach((id) => window.closeModal(id));
        } else if (e.key === 'f' || e.key === 'F') {
            e.preventDefault();
            window.toggleFullscreen();
        } else if (e.key === 'z' || e.key === 'Z') {
            e.preventDefault();
            window.undoLastFlip();
        } else if (e.key === 'h' || e.key === 'H') {
            e.preventDefault();
            window.toggleSecretVisibility();
        }
    });

    // ==================== INIT ====================
    async function initGame() {
        if (typeof requireAuth === 'function') {
            await requireAuth();
        }
        loadTheme();
        const sfxSlot = document.getElementById('sfxIconSlot');
        if (sfxSlot && sfxMuted) {
            sfxSlot.innerHTML = '<i data-lucide="volume-x" class="w-4 h-4 text-ink-muted"></i>';
        }

        let saved = typeof loadProgress === 'function' ? await loadProgress('guess_who') : null;
        if (!saved) saved = loadLocalState();

        if (saved) {
            myCharacter = CHARACTERS.find((c) => c.id === saved.myCharacterId) || null;
            eliminatedIds = new Set(saved.eliminatedIds || []);
            questionCount = Number(saved.questionCount) || 0;
        }

        renderGrid();
        renderPickGrid();
        renderPromptsList();
        renderMyCharacter();
        updateStats();

        if (!myCharacter) {
            window.openPickModal();
        }
        refreshIcons();
    }

    initGame();

    const IS_SV_PLAYER = new URLSearchParams(location.search).has('player') || new URLSearchParams(location.search).has('sv');
    const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('guesswho-sync') : null;
    if (bc) {
        let raf = null;
        const pushPublicGrid = () => {
            if (IS_SV_PLAYER) return;
            const grid = document.getElementById('card-grid');
            if (!grid) return;
            // Public board ONLY — never transmit the teacher's secret identity card.
            try { bc.postMessage({ type: 'grid-snapshot', html: grid.innerHTML, cls: grid.className }); } catch (_) {}
        };
        const schedulePush = () => {
            if (raf) return;
            raf = requestAnimationFrame(() => { raf = null; pushPublicGrid(); });
        };
        if (IS_SV_PLAYER) {
            let retryId = null;
            document.getElementById('pick-modal')?.classList.add('hidden');
            bc.onmessage = (evt) => {
                const d = evt && evt.data;
                if (!d || d.type !== 'grid-snapshot') return;
                if (retryId) { clearInterval(retryId); retryId = null; }
                const grid = document.getElementById('card-grid');
                if (grid) {
                    if (d.cls) grid.className = d.cls;
                    grid.innerHTML = d.html || '';
                }
            };
            const ping = () => { try { bc.postMessage({ type: 'player-ready' }); } catch (_) {} };
            ping();
            retryId = setInterval(ping, 700);
        } else {
            bc.onmessage = (evt) => { if (evt.data?.type === 'player-ready') pushPublicGrid(); };
            const grid = document.getElementById('card-grid');
            if (grid && typeof MutationObserver !== 'undefined') {
                new MutationObserver(schedulePush).observe(grid, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
            }
            document.querySelector('[data-kk-sv-broadcast]')?.addEventListener('click', () => setTimeout(pushPublicGrid, 250));
        }
    }
})();
