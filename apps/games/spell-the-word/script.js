/* ============================================
   SPELL IT - Phonics Spelling Engine
   KlassKit 1.9.1 Modular Script
   ============================================ */

(function () {
    'use strict';

    var THEME_KEY = 'theme_spell-the-word';
    var REACH_KEY = 'spellingReachMode';
    var WORDS_KEY = 'spellingWordList';
    var PREFS_KEY = 'kk_spell_prefs_v2';
    var DEFAULT_WORDS = ['ENGLISH', 'KLASSKIT', 'CODING'];

    var IS_PLAYER_WINDOW = new URLSearchParams(window.location ? window.location.search : '').has('player');

    var state = {
        wordList: DEFAULT_WORDS.slice(),
        draftText: '',
        currentWordIndex: 0,
        targetWord: '',
        letterTiles: [],
        placedLetters: [],
        wrongMask: [],
        wrongTimer: null,
        wrongPulse: false,
        isReachMode: false,
        sfxEnabled: true,
        streak: 0,
        pendingFeedbackAction: 'close',
        pendingConfirmFn: null,
        syncTimeout: null,
        toastTimer: null,
        bcThrottleTimer: null,
        bcLastSent: 0,
        playerRetryInterval: null,
        audioCache: new Map(),
        isHydrating: false
    };

    var setsLib = null;

    var bc = typeof window.BroadcastChannel === 'function'
        ? new window.BroadcastChannel('spell-the-word-sync')
        : null;

    // --- Safe Helpers ---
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

    function showToast(message, iconName) {
        var banner = $('toastBanner');
        var textEl = $('toastText');
        if (!banner || !textEl) return;

        textEl.textContent = message;
        setSlotIcon('toastIconSlot', iconName || 'info', 'w-4 h-4 text-blue');

        banner.classList.add('open');
        clearTimeout(state.toastTimer);
        state.toastTimer = setTimeout(function () {
            banner.classList.remove('open');
        }, 2400);
    }

    // --- Web Audio Feedback ---
    var Sfx = {
        ctx: null,
        play: function (kind) {
            if (!state.sfxEnabled || IS_PLAYER_WINDOW) return;
            var AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            try {
                if (!this.ctx) this.ctx = new AudioCtx();
                if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
                    this.ctx.resume().catch(function () {});
                }
                var now = this.ctx.currentTime;
                var osc = this.ctx.createOscillator();
                var gain = this.ctx.createGain();

                if (kind === 'win') {
                    osc.type = 'triangle';
                    osc.frequency.setValueAtTime(523.25, now);
                    osc.frequency.setValueAtTime(659.25, now + 0.08);
                    osc.frequency.setValueAtTime(783.99, now + 0.16);
                    gain.gain.setValueAtTime(0.14, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
                    osc.connect(gain);
                    gain.connect(this.ctx.destination);
                    osc.start(now);
                    osc.stop(now + 0.35);
                } else if (kind === 'error') {
                    osc.type = 'sawtooth';
                    osc.frequency.setValueAtTime(220, now);
                    osc.frequency.exponentialRampToValueAtTime(140, now + 0.22);
                    gain.gain.setValueAtTime(0.1, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
                    osc.connect(gain);
                    gain.connect(this.ctx.destination);
                    osc.start(now);
                    osc.stop(now + 0.24);
                } else {
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(kind === 'remove' ? 380 : 520, now);
                    osc.frequency.exponentialRampToValueAtTime(kind === 'remove' ? 280 : 680, now + 0.08);
                    gain.gain.setValueAtTime(0.09, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
                    osc.connect(gain);
                    gain.connect(this.ctx.destination);
                    osc.start(now);
                    osc.stop(now + 0.1);
                }
            } catch (e) {}
        }
    };

    // --- Pronunciation Audio (Dictionary API + TTS Fallback) ---
    function speakWithTTS(word) {
        if (!window.speechSynthesis || typeof window.SpeechSynthesisUtterance !== 'function') {
            showToast('Audio unavailable on this browser', 'volume-x');
            return;
        }
        try {
            window.speechSynthesis.cancel();
            var utter = new window.SpeechSynthesisUtterance(word);
            utter.lang = 'en-US';
            utter.rate = 0.88;
            window.speechSynthesis.speak(utter);
        } catch (e) {
            showToast('Audio unavailable on this browser', 'volume-x');
        }
    }

    async function playTargetWordAudio() {
        var word = String(state.targetWord || '').trim();
        if (!word) return;
        var key = word.toLowerCase();

        if (state.audioCache.has(key)) {
            var cachedUrl = state.audioCache.get(key);
            if (cachedUrl && typeof window.Audio === 'function') {
                try {
                    await new window.Audio(cachedUrl).play();
                    return;
                } catch (e) {}
            }
            speakWithTTS(word);
            return;
        }

        try {
            var res = await fetch('https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(key));
            if (res && res.ok) {
                var data = await res.json();
                var audioUrl = '';
                if (Array.isArray(data) && data[0] && Array.isArray(data[0].phonetics)) {
                    for (var i = 0; i < data[0].phonetics.length; i++) {
                        if (data[0].phonetics[i] && data[0].phonetics[i].audio) {
                            audioUrl = data[0].phonetics[i].audio;
                            break;
                        }
                    }
                }
                state.audioCache.set(key, audioUrl);
                if (audioUrl && typeof window.Audio === 'function') {
                    await new window.Audio(audioUrl).play();
                    return;
                }
            } else {
                state.audioCache.set(key, '');
            }
        } catch (e) {
            state.audioCache.set(key, '');
        }

        speakWithTTS(word);
    }

    // --- Persistence & Theme ---
    function saveLocalPrefsAndWords() {
        if (IS_PLAYER_WINDOW) return;
        try {
            localStorage.setItem(WORDS_KEY, JSON.stringify(state.wordList));
            localStorage.setItem(REACH_KEY, String(state.isReachMode));
            localStorage.setItem(THEME_KEY, document.documentElement.classList.contains('dark') ? 'dark' : 'light');
            localStorage.setItem(PREFS_KEY, JSON.stringify({ sfxEnabled: state.sfxEnabled }));
        } catch (e) {}
    }

    function saveToCloud(options) {
        if (IS_PLAYER_WINDOW) return;
        saveLocalPrefsAndWords();
        if (state.isHydrating) return;
        if (setsLib) {
            setsLib.markDirty({ immediateCloud: Boolean(options && options.immediate), syncBar: true });
            return;
        }
        if (state.syncTimeout) clearTimeout(state.syncTimeout);
        state.syncTimeout = setTimeout(function () {
            if (typeof window.saveProgress === 'function') {
                window.saveProgress('spell_word', {
                    theme: document.documentElement.classList.contains('dark') ? 'dark' : 'light',
                    reachMode: state.isReachMode,
                    wordList: state.wordList
                });
            }
        }, 1000);
    }

    function syncThemeIcon() {
        var isDark = document.documentElement.classList.contains('dark');
        setSlotIcon('themeToggleIconSlot', isDark ? 'sun' : 'moon', 'w-4 h-4');
    }

    function toggleDarkMode() {
        var isDark = !document.documentElement.classList.contains('dark');
        document.documentElement.classList.toggle('dark', isDark);
        syncThemeIcon();
        saveToCloud();
        broadcastState({ immediate: true });
    }

    function applyReachMode() {
        var wrapper = $('mainWrapper');
        if (wrapper) {
            wrapper.classList.toggle('reach-active', state.isReachMode);
        }
        setSlotIcon('reachIconSlot', state.isReachMode ? 'arrow-up' : 'arrow-down', 'w-4 h-4');
    }

    function toggleReachMode() {
        state.isReachMode = !state.isReachMode;
        applyReachMode();
        saveToCloud();
        broadcastState({ immediate: true });
    }

    function syncSfxUI() {
        setSlotIcon('sfxIconSlot', state.sfxEnabled ? 'volume-2' : 'volume-x', state.sfxEnabled ? 'w-4 h-4 text-green' : 'w-4 h-4 text-slate-400');
    }

    function toggleSfx() {
        state.sfxEnabled = !state.sfxEnabled;
        syncSfxUI();
        saveToCloud();
    }

    function updateStreakUI() {
        if ($('streakCount')) $('streakCount').textContent = String(state.streak);
    }

    // --- Word & Tile Arena ---
    function loadCurrentWord() {
        if (!Array.isArray(state.wordList) || state.wordList.length === 0) {
            state.wordList = DEFAULT_WORDS.slice();
        }
        if (state.currentWordIndex < 0 || state.currentWordIndex >= state.wordList.length) {
            state.currentWordIndex = 0;
        }

        state.targetWord = String(state.wordList[state.currentWordIndex]).toUpperCase();
        var progressText = 'Word ' + (state.currentWordIndex + 1) + ' of ' + state.wordList.length;
        if ($('progressBadge')) $('progressBadge').textContent = progressText;
        if ($('mobileProgressBadge')) {
            $('mobileProgressBadge').textContent = (state.currentWordIndex + 1) + ' / ' + state.wordList.length;
        }

        var chars = buildScrambledChars(state.targetWord);
        state.letterTiles = chars.map(function (ch, idx) {
            return { id: 'tile-' + idx, char: ch, isPlaced: false };
        });
        state.placedLetters = new Array(state.targetWord.length).fill(null);
        state.wrongMask = [];
        clearTimeout(state.wrongTimer);

        renderBoard(null);
    }

    function buildScrambledChars(word) {
        var chars = word.split('');
        var uniqueCount = new Set(chars).size;
        for (var attempt = 0; attempt < 6; attempt++) {
            for (var i = chars.length - 1; i > 0; i--) {
                var j = Math.floor(Math.random() * (i + 1));
                var tmp = chars[i];
                chars[i] = chars[j];
                chars[j] = tmp;
            }
            if (uniqueCount <= 1 || chars.join('') !== word) break;
        }
        return chars;
    }

    function createTileElement(tile, inSlot, shouldAnimate, isCompact, slotIdx, isWrong) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'letter-tile ' + (inSlot ? 'in-slot' : 'in-pool') +
            (isCompact ? ' is-compact' : '') +
            (shouldAnimate ? ' is-popping' : '') +
            (isWrong ? ' is-wrong-tile' : '');
        btn.textContent = tile.char;
        btn.setAttribute('aria-label', (inSlot ? 'Remove letter ' : 'Place letter ') + tile.char);
        if (inSlot) {
            btn.onclick = function () { handleSlotClick(slotIdx); };
        } else {
            btn.onclick = function () { handleLetterClick(tile.id); };
        }
        return btn;
    }

    function renderBoard(animateTileId) {
        var slotsContainer = $('slotsContainer');
        var lettersContainer = $('lettersContainer');
        if (!slotsContainer || !lettersContainer) return;

        var isCompact = state.targetWord.length >= 9;

        slotsContainer.innerHTML = '';
        state.placedLetters.forEach(function (tileId, index) {
            var slotDiv = document.createElement('div');
            slotDiv.className = 'letter-slot' + (tileId ? ' is-filled' : '') + (isCompact ? ' is-compact' : '');

            if (tileId) {
                var tile = state.letterTiles.find(function (t) { return t.id === tileId; });
                if (tile) {
                    var isWrong = Boolean(state.wrongMask[index]);
                    slotDiv.appendChild(createTileElement(tile, true, tileId === animateTileId, isCompact, index, isWrong));
                }
            }
            slotsContainer.appendChild(slotDiv);
        });

        lettersContainer.innerHTML = '';
        state.letterTiles.forEach(function (tile) {
            if (!tile.isPlaced) {
                lettersContainer.appendChild(createTileElement(tile, false, tile.id === animateTileId, isCompact, -1, false));
            }
        });

        setTimeout(function () { broadcastState(); }, 0);
    }

    function handleLetterClick(tileId) {
        if (IS_PLAYER_WINDOW) return;
        var emptyIdx = state.placedLetters.indexOf(null);
        if (emptyIdx === -1) return;

        var tile = state.letterTiles.find(function (t) { return t.id === tileId; });
        if (!tile || tile.isPlaced) return;

        state.wrongMask = [];
        clearTimeout(state.wrongTimer);
        state.placedLetters[emptyIdx] = tileId;
        tile.isPlaced = true;
        Sfx.play('place');
        renderBoard(tileId);
        checkWin();
    }

    function handleSlotClick(slotIdx) {
        if (IS_PLAYER_WINDOW) return;
        var tileId = state.placedLetters[slotIdx];
        if (!tileId) return;

        state.wrongMask = [];
        clearTimeout(state.wrongTimer);
        state.placedLetters[slotIdx] = null;
        var tile = state.letterTiles.find(function (t) { return t.id === tileId; });
        if (tile) tile.isPlaced = false;
        Sfx.play('remove');
        renderBoard(tileId);
    }

    function clearSlots() {
        if (IS_PLAYER_WINDOW) return;
        state.wrongMask = [];
        clearTimeout(state.wrongTimer);
        state.placedLetters = new Array(state.targetWord.length).fill(null);
        state.letterTiles.forEach(function (t) { t.isPlaced = false; });
        renderBoard(null);
    }

    function shufflePool() {
        if (IS_PLAYER_WINDOW) return;
        var unplaced = state.letterTiles.filter(function (t) { return !t.isPlaced; });
        for (var i = unplaced.length - 1; i > 0; i--) {
            var j = Math.floor(Math.random() * (i + 1));
            var tmp = unplaced[i];
            unplaced[i] = unplaced[j];
            unplaced[j] = tmp;
        }
        var placed = state.letterTiles.filter(function (t) { return t.isPlaced; });
        state.letterTiles = placed.concat(unplaced);
        renderBoard(null);
    }

    function useHint() {
        if (IS_PLAYER_WINDOW) return;
        // Find first slot that is empty OR holds the wrong letter
        var slotIdx = -1;
        for (var i = 0; i < state.targetWord.length; i++) {
            var curTileId = state.placedLetters[i];
            var curTile = curTileId ? state.letterTiles.find(function (t) { return t.id === curTileId; }) : null;
            if (!curTile || curTile.char !== state.targetWord[i]) {
                slotIdx = i;
                break;
            }
        }
        if (slotIdx === -1) return;

        var neededChar = state.targetWord[slotIdx];
        // If current slot has a wrong tile, return it to pool first
        if (state.placedLetters[slotIdx]) {
            var wrongTile = state.letterTiles.find(function (t) { return t.id === state.placedLetters[slotIdx]; });
            if (wrongTile) wrongTile.isPlaced = false;
            state.placedLetters[slotIdx] = null;
        }

        // Find matching tile in pool, or pull from a later wrong slot
        var candidate = state.letterTiles.find(function (t) { return !t.isPlaced && t.char === neededChar; });
        if (!candidate) {
            for (var k = slotIdx + 1; k < state.placedLetters.length; k++) {
                var tid = state.placedLetters[k];
                var t = tid ? state.letterTiles.find(function (x) { return x.id === tid; }) : null;
                if (t && t.char === neededChar && t.char !== state.targetWord[k]) {
                    state.placedLetters[k] = null;
                    t.isPlaced = false;
                    candidate = t;
                    break;
                }
            }
        }
        if (!candidate) return;

        state.placedLetters[slotIdx] = candidate.id;
        candidate.isPlaced = true;
        Sfx.play('place');
        renderBoard(candidate.id);
        checkWin();
    }

    function prevWord() {
        if (IS_PLAYER_WINDOW || state.wordList.length === 0) return;
        state.currentWordIndex = (state.currentWordIndex - 1 + state.wordList.length) % state.wordList.length;
        loadCurrentWord();
    }

    function nextWord() {
        if (IS_PLAYER_WINDOW || state.wordList.length === 0) return;
        state.currentWordIndex = (state.currentWordIndex + 1) % state.wordList.length;
        loadCurrentWord();
    }

    function checkWin() {
        if (state.placedLetters.indexOf(null) !== -1) return;

        var spelledWord = state.placedLetters.map(function (id) {
            var tile = state.letterTiles.find(function (t) { return t.id === id; });
            return tile ? tile.char : '';
        }).join('');

        if (spelledWord === state.targetWord) {
            state.streak += 1;
            updateStreakUI();
            Sfx.play('win');

            if (state.currentWordIndex < state.wordList.length - 1) {
                openFeedbackModal('Awesome!', 'You spelled "' + state.targetWord + '" right!', true, 'next');
            } else {
                openFeedbackModal('Level Complete!', 'You spelled all ' + state.wordList.length + ' words perfectly!', true, 'finish');
            }
        } else {
            state.streak = 0;
            updateStreakUI();
            Sfx.play('error');

            state.wrongMask = state.placedLetters.map(function (id, idx) {
                var tile = state.letterTiles.find(function (t) { return t.id === id; });
                return !tile || tile.char !== state.targetWord[idx];
            });
            state.wrongPulse = true;

            var board = $('gameBoard');
            if (board) {
                board.classList.remove('board-shake');
                void board.offsetWidth;
                board.classList.add('board-shake');
                setTimeout(function () {
                    board.classList.remove('board-shake');
                }, 420);
            }

            renderBoard(null);
            broadcastState({ immediate: true });
            showToast('Almost! Tap any highlighted tile to swap it.', 'triangle-alert');

            clearTimeout(state.wrongTimer);
            state.wrongTimer = setTimeout(function () {
                state.wrongMask = [];
                renderBoard(null);
            }, 1100);
        }
    }

    // --- Feedback & Confirm Modals ---
    function openFeedbackModal(title, message, isSuccess, actionType) {
        state.pendingFeedbackAction = actionType || 'close';
        if ($('feedbackTitle')) $('feedbackTitle').textContent = title;
        if ($('feedbackMessage')) $('feedbackMessage').textContent = message;

        var badge = $('feedbackBadge');
        var btn = $('feedbackActionBtn');
        var iconSlot = $('feedbackIconSlot');

        if (isSuccess) {
            if (iconSlot) {
                iconSlot.className = 'w-16 h-16 rounded-2xl bg-green text-white border-3 border-dark dark:border-slate-500 shadow-hard-md mx-auto flex items-center justify-center mb-3';
                setSlotIcon('feedbackIconSlot', 'circle-check', 'w-8 h-8');
            }
            if (badge) {
                badge.textContent = actionType === 'finish' ? 'Set Complete' : 'Streak x' + state.streak;
                badge.className = 'sticker -rotate-2 bg-orange text-white px-3 py-1 rounded-full text-xs uppercase mb-2';
            }
            if (btn) {
                btn.className = 'btn-chunky bg-green text-white rounded-xl px-6 py-3 text-base w-full';
                btn.textContent = actionType === 'finish' ? 'Play Again' : 'Next Word';
            }
        } else {
            if (iconSlot) {
                iconSlot.className = 'w-16 h-16 rounded-2xl bg-pink text-white border-3 border-dark dark:border-slate-500 shadow-hard-md mx-auto flex items-center justify-center mb-3';
                setSlotIcon('feedbackIconSlot', 'triangle-alert', 'w-8 h-8');
            }
            if (badge) {
                badge.textContent = 'Try Again';
                badge.className = 'sticker rotate-2 bg-pink text-white px-3 py-1 rounded-full text-xs uppercase mb-2';
            }
            if (btn) {
                btn.className = 'btn-chunky bg-blue text-white rounded-xl px-6 py-3 text-base w-full';
                btn.textContent = 'Keep Trying';
            }
        }

        if ($('feedbackModal')) $('feedbackModal').classList.add('open');
    }

    function handleFeedbackAction() {
        var action = state.pendingFeedbackAction;
        if ($('feedbackModal')) $('feedbackModal').classList.remove('open');

        if (action === 'next') {
            state.currentWordIndex += 1;
            loadCurrentWord();
        } else if (action === 'finish') {
            state.currentWordIndex = 0;
            loadCurrentWord();
        }
    }

    function openConfirmModal(title, message, onConfirm) {
        state.pendingConfirmFn = typeof onConfirm === 'function' ? onConfirm : null;
        if ($('confirmTitle')) $('confirmTitle').textContent = title || 'Confirm';
        if ($('confirmMessage')) $('confirmMessage').textContent = message || 'Are you sure?';
        if ($('confirmModal')) $('confirmModal').classList.add('open');
    }

    function cancelConfirm() {
        state.pendingConfirmFn = null;
        if ($('confirmModal')) $('confirmModal').classList.remove('open');
    }

    function executeConfirm() {
        var fn = state.pendingConfirmFn;
        cancelConfirm();
        if (typeof fn === 'function') fn();
    }

    // --- Word Sets Manager (KlassKitSets) ---
    function parseWordsFromText(rawText) {
        return String(rawText || '')
            .split(/[,\n]+/)
            .map(function (w) { return w.trim().toUpperCase().replace(/[^A-Z]/g, ''); })
            .filter(function (w) { return w.length > 0; });
    }

    function openSettings() {
        if ($('wordsInput')) {
            $('wordsInput').value = state.draftText || state.wordList.join(', ');
        }
        if (setsLib) setsLib.renderBar();
        if ($('settingsModal')) $('settingsModal').classList.add('open');
        refreshIcons();
    }

    function closeSettings() {
        if ($('settingsModal')) $('settingsModal').classList.remove('open');
    }

    function smParseWords() {
        var raw = ($('wordsInput') && $('wordsInput').value) || '';
        return parseWordsFromText(raw);
    }

    function smPlayCurrent() {
        var words = smParseWords();
        if (words.length === 0) {
            showToast('Enter at least one word first', 'triangle-alert');
            return;
        }
        state.wordList = words;
        state.draftText = ($('wordsInput') && $('wordsInput').value) || words.join(', ');
        state.currentWordIndex = 0;
        saveToCloud({ immediate: true });
        closeSettings();
        loadCurrentWord();
        broadcastState({ immediate: true });
        showToast('Loaded ' + words.length + ' words!', 'play');
    }

    function readLegacySpellIDB() {
        return new Promise(function (resolve) {
            if (typeof window.indexedDB === 'undefined') {
                resolve([]);
                return;
            }
            var req;
            try {
                req = window.indexedDB.open('spell_sets_db', 1);
            } catch (e) {
                resolve([]);
                return;
            }
            req.onupgradeneeded = function (e) {
                var db = e.target.result;
                if (!db.objectStoreNames.contains('sets')) {
                    db.createObjectStore('sets', { keyPath: 'id', autoIncrement: true });
                }
            };
            req.onsuccess = function (e) {
                var db = e.target.result;
                if (!db.objectStoreNames.contains('sets')) {
                    resolve([]);
                    return;
                }
                try {
                    var tx = db.transaction('sets', 'readonly');
                    var getAll = tx.objectStore('sets').getAll();
                    getAll.onsuccess = function () { resolve(Array.isArray(getAll.result) ? getAll.result : []); };
                    getAll.onerror = function () { resolve([]); };
                } catch (err) {
                    resolve([]);
                }
            };
            req.onerror = function () { resolve([]); };
        });
    }

    function normalizeSpellSetPayload(raw) {
        if (!raw) return { text: DEFAULT_WORDS.join(', '), wordList: DEFAULT_WORDS.slice() };
        var text = '';
        var list = [];
        if (typeof raw === 'string') {
            text = raw;
            list = parseWordsFromText(raw);
        } else if (Array.isArray(raw)) {
            list = raw.map(function (w) { return String(w || '').trim().toUpperCase().replace(/[^A-Z]/g, ''); }).filter(Boolean);
            text = list.join(', ');
        } else if (typeof raw === 'object') {
            text = typeof raw.text === 'string' ? raw.text : '';
            if (Array.isArray(raw.wordList) && raw.wordList.length > 0) {
                list = raw.wordList.map(function (w) { return String(w || '').trim().toUpperCase().replace(/[^A-Z]/g, ''); }).filter(Boolean);
            } else if (Array.isArray(raw.words) && raw.words.length > 0) {
                list = raw.words.map(function (w) { return String(w || '').trim().toUpperCase().replace(/[^A-Z]/g, ''); }).filter(Boolean);
            } else if (text) {
                list = parseWordsFromText(text);
            }
            if (!text && list.length > 0) text = list.join(', ');
        }
        return {
            text: text,
            wordList: list.length > 0 ? list : DEFAULT_WORDS.slice()
        };
    }

    function applySpellWorkspace(wsData, ctx) {
        state.isHydrating = true;
        try {
            var norm = normalizeSpellSetPayload(wsData);
            state.wordList = norm.wordList.slice();
            state.draftText = norm.text;
            state.currentWordIndex = 0;
            if ($('wordsInput')) $('wordsInput').value = norm.text || norm.wordList.join(', ');
            saveLocalPrefsAndWords();
            if (!ctx || ctx.source !== 'init') {
                loadCurrentWord();
                broadcastState({ immediate: true });
            }
        } finally {
            state.isHydrating = false;
        }
    }

    function createSpellSetsLibrary() {
        if (!window.KlassKitSets || IS_PLAYER_WINDOW) return null;
        return window.KlassKitSets.create({
            id: 'spell-the-word',
            appId: 'spell-the-word',
            title: 'Word Sets',
            accentColor: 'blue',
            unitLabel: 'word',
            unitLabelPlural: 'words',
            untitledLabel: 'Untitled Set',
            unsavedSessionLabel: 'Unsaved Word List',
            mountBar: '#sets-library-slot',
            enableCtrlS: true,
            storageKey: 'kk_spell_word_workspace_v1',
            libraryKey: 'kk_spell_word_sets_v1',
            metaKey: 'kk_spell_word_meta_v1',
            cloudToolKey: 'spell_word',
            useToolSetsTable: true,
            hydrateCloudSet: (s) => ({
                ...s,
                ...normalizeSpellSetPayload(s)
            }),
            onToast: function (msg, type) {
                var icon = type === 'error' ? 'triangle-alert' : type === 'success' ? 'circle-check' : 'info';
                showToast(msg, icon);
            },
            getWorkspace: function () {
                var modalOpen = $('settingsModal') && $('settingsModal').classList.contains('open');
                var rawText = modalOpen && $('wordsInput') ? $('wordsInput').value : (state.draftText || state.wordList.join(', '));
                var parsed = parseWordsFromText(rawText);
                var wordList = parsed.length > 0 ? parsed : state.wordList.slice();
                return {
                    text: rawText || wordList.join(', '),
                    wordList: wordList
                };
            },
            applyWorkspace: function (wsData, ctx) {
                applySpellWorkspace(wsData, ctx);
            },
            createBlankWorkspace: function () {
                applySpellWorkspace({
                    text: DEFAULT_WORDS.join(', '),
                    wordList: DEFAULT_WORDS.slice()
                }, { source: 'blank' });
            },
            isWorkspacePristine: function (ws) {
                var norm = normalizeSpellSetPayload(ws);
                return norm.wordList.join(',') === DEFAULT_WORDS.join(',');
            },
            serializeSet: function (payload, title) {
                var norm = normalizeSpellSetPayload(payload);
                return {
                    title: title,
                    text: norm.text,
                    wordList: norm.wordList
                };
            },
            deserializeSet: function (rec) {
                return normalizeSpellSetPayload(rec);
            },
            getSetMeta: function (rec) {
                var norm = normalizeSpellSetPayload(rec);
                return norm.wordList.length === 1 ? '1 word' : norm.wordList.length + ' words';
            },
            exportSetPayload: function (rawOrWs, title) {
                var norm = normalizeSpellSetPayload(rawOrWs);
                return {
                    app: 'klasskit-spell-it',
                    version: 2,
                    title: title,
                    text: norm.text,
                    wordList: norm.wordList
                };
            },
            importSetPayload: function (parsed) {
                if (!parsed || typeof parsed !== 'object') {
                    showToast('Invalid JSON backup file', 'triangle-alert');
                    return false;
                }
                var hasWordsField = Array.isArray(parsed) || typeof parsed.text === 'string' || Array.isArray(parsed.wordList) || Array.isArray(parsed.words);
                if (!hasWordsField) {
                    showToast('Invalid Spell It backup file', 'triangle-alert');
                    return false;
                }
                var norm = normalizeSpellSetPayload(parsed);
                if (!norm.wordList || norm.wordList.length === 0) {
                    showToast('Backup file contains no valid words', 'triangle-alert');
                    return false;
                }
                applySpellWorkspace(norm, { source: 'import-json' });
                return {
                    title: String((!Array.isArray(parsed) && (parsed.title || parsed.name)) || 'Imported Word Set').trim() || 'Imported Word Set'
                };
            },
            legacyImport: async function (ctx) {
                var currentSets = ctx && Array.isArray(ctx.currentSets) ? ctx.currentSets : [];
                var deletedIds = (ctx && ctx.deletedIds) || {};
                var currentWs = ctx ? ctx.currentWorkspace : null;
                var importedSets = [];
                var idbSets = await readLegacySpellIDB();
                idbSets.forEach(function (s) {
                    if (!s) return;
                    var legId = 'legacy_idb_' + s.id;
                    if (deletedIds[legId]) return;
                    if (currentSets.some(function (cs) { return cs.id === legId; })) return;
                    var norm = normalizeSpellSetPayload({ text: s.text || '' });
                    importedSets.push({
                        id: legId,
                        title: String(s.name || 'Untitled Set').trim() || 'Untitled Set',
                        text: norm.text,
                        wordList: norm.wordList,
                        createdAt: Number(s.createdAt) || Date.now(),
                        updatedAt: Number(s.lastUsed || s.createdAt) || Date.now(),
                        lastUsed: Number(s.lastUsed) || 0,
                        usageCount: Number(s.usageCount) || 0
                    });
                });

                var workspaceUpdate = null;
                if (!currentWs || !Array.isArray(currentWs.wordList) || currentWs.wordList.join(',') === DEFAULT_WORDS.join(',')) {
                    try {
                        var savedWords = localStorage.getItem(WORDS_KEY);
                        if (savedWords) {
                            var parsedWords = JSON.parse(savedWords);
                            if (Array.isArray(parsedWords) && parsedWords.length > 0) {
                                workspaceUpdate = normalizeSpellSetPayload(parsedWords);
                            }
                        }
                    } catch (e) {}
                }

                if (importedSets.length === 0 && !workspaceUpdate) return null;
                return { sets: importedSets, workspace: workspaceUpdate };
            },
            parseCloudPayload: function (raw) {
                if (!raw || typeof raw !== 'object') return null;
                if (raw.theme) {
                    var hasLocalTheme = false;
                    try {
                        hasLocalTheme = Boolean(localStorage.getItem(THEME_KEY) || localStorage.getItem('theme_hub'));
                    } catch (e) {}
                    if (!hasLocalTheme) {
                        document.documentElement.classList.toggle('dark', raw.theme === 'dark');
                    }
                }
                if (typeof raw.reachMode === 'boolean') {
                    state.isReachMode = raw.reachMode;
                }
                var sets = Array.isArray(raw.sets) ? raw.sets : [];
                var deletedIds = raw.deletedIds && typeof raw.deletedIds === 'object' ? raw.deletedIds : {};
                var ws = raw.workspace ? normalizeSpellSetPayload(raw.workspace) : null;
                if ((!ws || !ws.wordList || ws.wordList.length === 0) && Array.isArray(raw.wordList) && raw.wordList.length > 0) {
                    ws = normalizeSpellSetPayload(raw.wordList);
                }
                return {
                    sets: sets,
                    deletedIds: deletedIds,
                    meta: raw.meta || (raw.activeSetId ? { id: raw.activeSetId } : null),
                    workspace: ws
                };
            },
            buildCloudPayload: function (arg) {
                var ws = normalizeSpellSetPayload(arg.workspace);
                var activeId = arg.meta && arg.meta.id ? arg.meta.id : null;
                var base = {
                    theme: document.documentElement.classList.contains('dark') ? 'dark' : 'light',
                    reachMode: state.isReachMode,
                    wordList: ws.wordList,
                    activeSetId: activeId,
                    meta: arg.meta || null,
                    deletedIds: arg.deletedIds || {},
                    workspace: ws,
                    v: 2
                };
                if (!arg.useToolSetsTable) {
                    base.sets = Array.isArray(arg.sets) ? arg.sets : [];
                }
                return base;
            }
        });
    }

    // --- Dual-Window Broadcast Sync ---
    function broadcastState(options) {
        if (!bc || IS_PLAYER_WINDOW) return;
        var now = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
        var minInterval = options && options.immediate ? 0 : 75;
        if (state.bcThrottleTimer) clearTimeout(state.bcThrottleTimer);

        var dispatch = function () {
            state.bcLastSent = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
            var pulse = Boolean(state.wrongPulse);
            state.wrongPulse = false;
            bc.postMessage({
                type: 'state-update',
                slotsHTML: ($('slotsContainer') && $('slotsContainer').innerHTML) || '',
                lettersHTML: ($('lettersContainer') && $('lettersContainer').innerHTML) || '',
                progressText: ($('progressBadge') && $('progressBadge').textContent) || '',
                targetWord: state.targetWord,
                currentWordIndex: state.currentWordIndex,
                totalWords: state.wordList.length,
                streak: state.streak,
                wrongPulse: pulse,
                isDark: document.documentElement.classList.contains('dark'),
                isReachMode: state.isReachMode
            });
        };

        if (now - state.bcLastSent >= minInterval) {
            dispatch();
        } else {
            state.bcThrottleTimer = setTimeout(dispatch, minInterval - (now - state.bcLastSent));
        }
    }

    function openStudentView() {
        var path = window.location ? window.location.pathname : '';
        window.open(path + '?player=1', 'spell-student', 'width=1280,height=800,menubar=no,toolbar=no,location=no,status=no');
    }

    function initStudentView() {
        document.title = 'Student View | Spell It';
        ['btnOpenPlayer', 'settingsBtn', 'poolControls', 'prevWordBtn', 'nextWordBtn', 'keyboardHintLine'].forEach(function (id) {
            var el = $(id);
            if (el) el.classList.add('is-hidden');
        });
        if ($('playerToolbar')) $('playerToolbar').classList.remove('is-hidden');
        refreshIcons();

        if (bc) {
            bc.onmessage = function (evt) {
                var data = evt && evt.data;
                if (!data || data.type !== 'state-update') return;

                if (state.playerRetryInterval) {
                    clearInterval(state.playerRetryInterval);
                    state.playerRetryInterval = null;
                }
                if ($('playerConnStatus')) $('playerConnStatus').classList.add('is-hidden');

                if (typeof data.isDark === 'boolean') {
                    document.documentElement.classList.toggle('dark', data.isDark);
                    syncThemeIcon();
                }
                if (typeof data.isReachMode === 'boolean') {
                    state.isReachMode = data.isReachMode;
                    applyReachMode();
                }

                var sc = $('slotsContainer');
                if (sc) {
                    sc.innerHTML = data.slotsHTML || '';
                    sc.querySelectorAll('button, div').forEach(function (el) {
                        el.onclick = null;
                        el.style.pointerEvents = 'none';
                    });
                }

                var lc = $('lettersContainer');
                if (lc) {
                    lc.innerHTML = data.lettersHTML || '';
                    lc.querySelectorAll('button').forEach(function (el) {
                        el.onclick = null;
                        el.disabled = true;
                        el.style.opacity = '0.82';
                    });
                }

                if (typeof data.targetWord === 'string') {
                    state.targetWord = data.targetWord;
                }
                if (typeof data.streak === 'number') {
                    state.streak = data.streak;
                    updateStreakUI();
                }
                if (data.wrongPulse && $('gameBoard')) {
                    var b = $('gameBoard');
                    b.classList.remove('board-shake');
                    void b.offsetWidth;
                    b.classList.add('board-shake');
                    setTimeout(function () { b.classList.remove('board-shake'); }, 420);
                }

                if ($('progressBadge') && data.progressText) $('progressBadge').textContent = data.progressText;
                if ($('mobileProgressBadge')) {
                    $('mobileProgressBadge').textContent = data.totalWords > 0
                        ? (data.currentWordIndex + 1) + ' / ' + data.totalWords
                        : '0 / 0';
                }
                if ($('studentWordDisplay')) {
                    $('studentWordDisplay').textContent = data.totalWords > 0
                        ? (data.currentWordIndex + 1) + ' / ' + data.totalWords
                        : '0 / 0';
                }
            };

            var ping = function () { bc.postMessage({ type: 'player-ready' }); };
            ping();
            state.playerRetryInterval = setInterval(ping, 2000);
        }
    }

    // --- Keyboard Support & Boot ---
    function bindGlobalEvents() {
        var wordsInputEl = $('wordsInput');
        if (wordsInputEl) {
            wordsInputEl.addEventListener('input', function () {
                state.draftText = wordsInputEl.value;
                var parsed = parseWordsFromText(wordsInputEl.value);
                if (parsed.length > 0) state.wordList = parsed;
                if (setsLib && !state.isHydrating) setsLib.markDirty({ syncBar: true });
            });
        }

        document.addEventListener('keydown', function (e) {
            if (document.querySelector('.kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open')) {
                return;
            }
            if (e.target && e.target.closest && e.target.closest('.kk-sets-root, .kk-sets-modal-overlay, .kk-sets-confirm-overlay, .kk-sets-drawer-overlay')) {
                return;
            }

            if (e.key === 'Escape') {
                if ($('confirmModal') && $('confirmModal').classList.contains('open')) {
                    cancelConfirm();
                    return;
                }
                if ($('feedbackModal') && $('feedbackModal').classList.contains('open')) {
                    handleFeedbackAction();
                    return;
                }
                if ($('settingsModal') && $('settingsModal').classList.contains('open')) {
                    closeSettings();
                }
                return;
            }

            if (e.key === 'Enter' && $('feedbackModal') && $('feedbackModal').classList.contains('open')) {
                e.preventDefault();
                handleFeedbackAction();
                return;
            }

            if (IS_PLAYER_WINDOW) return;
            if ($('settingsModal') && $('settingsModal').classList.contains('open')) return;
            if ($('confirmModal') && $('confirmModal').classList.contains('open')) return;
            if ($('feedbackModal') && $('feedbackModal').classList.contains('open')) return;

            var activeEl = document.activeElement;
            var tag = activeEl && activeEl.tagName ? activeEl.tagName.toUpperCase() : '';
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

            var upper = String(e.key || '').toUpperCase();
            if (upper === 'BACKSPACE') {
                e.preventDefault();
                for (var i = state.placedLetters.length - 1; i >= 0; i--) {
                    if (state.placedLetters[i] !== null) {
                        handleSlotClick(i);
                        break;
                    }
                }
                return;
            }

            if (/^[A-Z]$/.test(upper)) {
                var tile = state.letterTiles.find(function (t) { return !t.isPlaced && t.char === upper; });
                if (tile) handleLetterClick(tile.id);
            }
        });
    }

    async function init() {
        syncThemeIcon();
        bindGlobalEvents();

        if (IS_PLAYER_WINDOW) {
            initStudentView();
            return;
        }

        if (bc) {
            bc.onmessage = function (evt) {
                if (evt && evt.data && evt.data.type === 'player-ready') {
                    broadcastState({ immediate: true });
                }
            };
        }

        try {
            var prefsRaw = localStorage.getItem(PREFS_KEY);
            if (prefsRaw) {
                var prefs = JSON.parse(prefsRaw);
                if (prefs && typeof prefs.sfxEnabled === 'boolean') state.sfxEnabled = prefs.sfxEnabled;
            }
            var savedReach = localStorage.getItem(REACH_KEY);
            if (savedReach !== null) state.isReachMode = savedReach === 'true';
        } catch (e) {}

        setsLib = createSpellSetsLibrary();
        if (setsLib) {
            setsLib.initLocal();
            await setsLib.runLegacyImport();
            setsLib.renderBar();
        }

        if (typeof window.requireAuth === 'function') {
            await window.requireAuth();
        }

        if (setsLib) {
            await setsLib.syncFromCloud();
        }

        syncThemeIcon();
        syncSfxUI();
        applyReachMode();
        updateStreakUI();
        state.currentWordIndex = 0;
        loadCurrentWord();
        refreshIcons();
    }

    window.App = {
        init: init,
        toggleDarkMode: toggleDarkMode,
        toggleReachMode: toggleReachMode,
        toggleSfx: toggleSfx,
        openStudentView: openStudentView,
        playTargetWordAudio: playTargetWordAudio,
        prevWord: prevWord,
        nextWord: nextWord,
        useHint: useHint,
        shufflePool: shufflePool,
        clearSlots: clearSlots,
        handleLetterClick: handleLetterClick,
        handleSlotClick: handleSlotClick,
        openSettings: openSettings,
        closeSettings: closeSettings,
        smPlayCurrent: smPlayCurrent,
        handleFeedbackAction: handleFeedbackAction,
        cancelConfirm: cancelConfirm,
        executeConfirm: executeConfirm,
        _getState: function () { return state; }
    };

    document.addEventListener('DOMContentLoaded', function () {
        init();
    });
})();
