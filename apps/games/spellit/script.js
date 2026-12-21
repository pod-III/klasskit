/* ============================================
   SPELL IT - Phonics Spelling Engine
   KlassKit Modernized Modular Script
   ============================================ */

(function () {
    'use strict';

    var THEME_KEY = 'theme_spell-the-word';
    var REACH_KEY = 'spellingReachMode';
    var WORDS_KEY = 'spellingWordList';
    var PREFS_KEY = 'kk_spell_prefs_v2';
    var DEFAULT_WORDS = ['ENGLISH', 'KLASSKIT', 'CODING'];

    var PRESETS = [
        {
            id: 'cvc',
            label: 'CVC Phonics',
            text: 'CAT | A small pet that purrs\nDOG | A friendly barking pet\nSUN | Bright star in the sky\nHAT | You wear it on your head\nBUS | Big vehicle for students'
        },
        {
            id: 'animals',
            label: 'Animals',
            text: 'TIGER | Big striped wild cat\nMONKEY | Loves climbing trees\nGIRAFFE | Has a very long neck\nDOLPHIN | Smart ocean swimmer\nRABBIT | Hops with long ears'
        },
        {
            id: 'classroom',
            label: 'Classroom',
            text: 'PENCIL | Used for writing or drawing\nNOTEBOOK | Paper pages for notes\nTEACHER | Helps students learn\nBACKPACK | Carries books to school\nERASER | Removes pencil marks'
        },
        {
            id: 'verbs',
            label: 'Action Verbs',
            text: 'LISTEN | Pay attention to sounds\nWRITE | Put words on paper\nEXPLORE | Discover new places\nCREATE | Make something new\nSHARE | Let others use with you'
        },
        {
            id: 'challenge',
            label: 'Challenge Vocab',
            text: 'ADVENTURE | An exciting journey\nCOMMUNITY | People living together\nINVENTION | A brand new creation\nDISCOVERY | Finding something hidden'
        }
    ];

    var IS_PLAYER_WINDOW = new URLSearchParams(window.location ? window.location.search : '').has('player');

    var state = {
        wordList: DEFAULT_WORDS.slice(),
        roundQueue: [0, 1, 2],
        queuePos: 0,
        hints: {},
        images: {},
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
        difficulty: 'normal', // 'normal' | 'challenge'
        clueMode: 'all', // 'all' | 'audio'
        colorVowels: false,
        streak: 0,
        bestStreak: 0,
        wordStats: {}, // { [wordIdx]: { hinted: bool, wrongAttempts: number, solved: bool } }
        pendingFeedbackAction: 'close',
        pendingConfirmFn: null,
        syncTimeout: null,
        toastTimer: null,
        bcThrottleTimer: null,
        bcLastSent: 0,
        playerRetryInterval: null,
        audioCache: new Map(),
        isHydrating: false,
        isFullscreenFallback: false
    };

    var setsLib = null;
    var bulkImportModal = null;
    var mediaPanelController = null;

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

    function triggerConfetti() {
        if (IS_PLAYER_WINDOW || typeof window.confetti !== 'function') return;
        try {
            window.confetti({
                particleCount: 95,
                spread: 70,
                origin: { y: 0.62 }
            });
        } catch (e) {}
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
    function speakWithTTS(word, rate) {
        if (!window.speechSynthesis || typeof window.SpeechSynthesisUtterance !== 'function') {
            showToast('Audio unavailable on this browser', 'volume-x');
            return;
        }
        try {
            window.speechSynthesis.cancel();
            var utter = new window.SpeechSynthesisUtterance(word);
            utter.lang = 'en-US';
            utter.rate = typeof rate === 'number' ? rate : 0.88;
            window.speechSynthesis.speak(utter);
        } catch (e) {
            showToast('Audio unavailable on this browser', 'volume-x');
        }
    }

    function playSlowWordAudio() {
        var word = String(state.targetWord || '').trim();
        if (!word) return;
        speakWithTTS(word, 0.56);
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
            speakWithTTS(word, 0.88);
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

        speakWithTTS(word, 0.88);
    }

    // --- Persistence & Theme ---
    function saveLocalPrefsAndWords() {
        if (IS_PLAYER_WINDOW) return;
        try {
            localStorage.setItem(WORDS_KEY, JSON.stringify(state.wordList));
            localStorage.setItem(REACH_KEY, String(state.isReachMode));
            localStorage.setItem(THEME_KEY, document.documentElement.classList.contains('dark') ? 'dark' : 'light');
            localStorage.setItem(PREFS_KEY, JSON.stringify({
                sfxEnabled: state.sfxEnabled,
                difficulty: state.difficulty,
                clueMode: state.clueMode,
                colorVowels: state.colorVowels
            }));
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
                    wordList: state.wordList,
                    hints: state.hints,
                    images: state.images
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
        if (window.KlassKitTheme && typeof window.KlassKitTheme.applyMode === 'function') {
            window.KlassKitTheme.applyMode(isDark);
        }
        syncThemeIcon();
        saveToCloud();
        broadcastState({ immediate: true });
    }

    function syncFullscreenUI() {
        var active = Boolean(document.fullscreenElement) || state.isFullscreenFallback;
        document.body.classList.toggle('is-stage-fullscreen', active);
        setSlotIcon('fullscreenIconSlot', active ? 'minimize-2' : 'maximize-2', 'w-4 h-4');
    }

    function toggleFullscreen() {
        var active = Boolean(document.fullscreenElement) || state.isFullscreenFallback;
        if (active) {
            state.isFullscreenFallback = false;
            if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
                document.exitFullscreen().catch(function () {});
            }
            syncFullscreenUI();
            return;
        }
        var root = document.documentElement;
        if (root && typeof root.requestFullscreen === 'function') {
            root.requestFullscreen().then(function () {
                syncFullscreenUI();
            }).catch(function () {
                state.isFullscreenFallback = true;
                syncFullscreenUI();
            });
        } else {
            state.isFullscreenFallback = true;
            syncFullscreenUI();
        }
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
        setSlotIcon('sfxIconSlot', state.sfxEnabled ? 'volume-2' : 'volume-x', state.sfxEnabled ? 'w-4 h-4 text-green-ink' : 'w-4 h-4 text-ink-muted');
    }

    function toggleSfx() {
        state.sfxEnabled = !state.sfxEnabled;
        syncSfxUI();
        saveToCloud();
    }

    function syncPedagogicalUI() {
        var diffBtn = $('difficultyToggleBtn');
        var diffLbl = $('difficultyLabel');
        if (diffBtn && diffLbl) {
            var isChall = state.difficulty === 'challenge';
            diffBtn.className = isChall
                ? 'btn-chunky bg-orange text-on-orange rounded-xl px-2.5 py-1 text-[11px] flex items-center gap-1'
                : 'btn-chunky bg-card text-ink rounded-xl px-2.5 py-1 text-[11px] flex items-center gap-1';
            diffLbl.textContent = isChall ? 'Challenge (+Extra)' : 'Normal';
        }

        var clueBtn = $('clueModeToggleBtn');
        var clueLbl = $('clueModeLabel');
        if (clueBtn && clueLbl) {
            var isAudio = state.clueMode === 'audio';
            clueBtn.className = isAudio
                ? 'btn-chunky bg-pink text-on-pink rounded-xl px-2.5 py-1 text-[11px] flex items-center gap-1'
                : 'btn-chunky bg-card text-ink rounded-xl px-2.5 py-1 text-[11px] flex items-center gap-1';
            clueLbl.textContent = isAudio ? 'Listen Only' : 'All Clues';
        }

        var vowelBtn = $('vowelColorToggleBtn');
        if (vowelBtn) {
            vowelBtn.className = state.colorVowels
                ? 'btn-chunky bg-blue text-on-blue rounded-xl px-2.5 py-1 text-[11px] flex items-center gap-1'
                : 'btn-chunky bg-card text-ink rounded-xl px-2.5 py-1 text-[11px] flex items-center gap-1';
        }
    }

    function toggleDifficulty() {
        state.difficulty = state.difficulty === 'challenge' ? 'normal' : 'challenge';
        syncPedagogicalUI();
        saveLocalPrefsAndWords();
        loadCurrentWord();
        showToast(state.difficulty === 'challenge' ? 'Challenge Mode: Extra decoy tiles added' : 'Normal Mode: Exact letters', 'sparkles');
    }

    function toggleClueMode() {
        state.clueMode = state.clueMode === 'audio' ? 'all' : 'audio';
        syncPedagogicalUI();
        saveLocalPrefsAndWords();
        renderClueBanner();
        broadcastState({ immediate: true });
        showToast(state.clueMode === 'audio' ? 'Listen-Only Dictation Mode' : 'Visual & Text Clues Shown', 'eye');
    }

    function toggleVowelHighlight() {
        state.colorVowels = !state.colorVowels;
        syncPedagogicalUI();
        saveLocalPrefsAndWords();
        renderBoard(null);
    }

    function updateStreakUI() {
        if ($('streakCount')) $('streakCount').textContent = String(state.streak);
    }

    function ensureRoundQueue() {
        if (!Array.isArray(state.wordList) || state.wordList.length === 0) {
            state.wordList = DEFAULT_WORDS.slice();
        }
        if (!Array.isArray(state.roundQueue) || state.roundQueue.length === 0) {
            state.roundQueue = state.wordList.map(function (_, i) { return i; });
            state.queuePos = 0;
        }
        state.roundQueue = state.roundQueue.filter(function (i) { return i >= 0 && i < state.wordList.length; });
        if (state.roundQueue.length === 0) {
            state.roundQueue = state.wordList.map(function (_, i) { return i; });
        }
        if (state.queuePos < 0 || state.queuePos >= state.roundQueue.length) {
            state.queuePos = 0;
        }
        state.currentWordIndex = state.roundQueue[state.queuePos];
    }

    function resetRoundStats() {
        state.wordStats = {};
        state.roundQueue = state.wordList.map(function (_, i) { return i; });
        state.queuePos = 0;
        state.currentWordIndex = 0;
    }

    function renderWordProgressDots() {
        var container = $('wordProgressDots');
        if (!container) return;
        container.innerHTML = '';
        state.roundQueue.forEach(function (wIdx, pos) {
            var dot = document.createElement('button');
            dot.type = 'button';
            var st = state.wordStats[wIdx];
            var isCurrent = pos === state.queuePos;
            var statusCls = '';
            if (st && st.solved) {
                statusCls = (st.hinted || st.wrongAttempts > 0) ? ' is-assisted' : ' is-clean';
            }
            dot.className = 'word-dot' + (isCurrent ? ' is-active' : '') + statusCls;
            dot.textContent = String(pos + 1);
            dot.title = 'Word ' + (pos + 1);
            dot.onclick = function () { jumpToWord(pos); };
            container.appendChild(dot);
        });
    }

    function jumpToWord(queuePos) {
        if (IS_PLAYER_WINDOW || queuePos < 0 || queuePos >= state.roundQueue.length) return;
        state.queuePos = queuePos;
        loadCurrentWord();
    }

    // --- Visual & Text Clue Banner ---
    function applyClueMedia(imgEl, url) {
        if (!imgEl) return;
        if (!url) {
            imgEl.classList.add('is-hidden');
            imgEl.removeAttribute('src');
            return;
        }
        imgEl.classList.remove('is-hidden');
        if (window.KlassKitMediaInput && typeof window.KlassKitMediaInput.applyImgSrc === 'function') {
            window.KlassKitMediaInput.applyImgSrc(imgEl, url, {
                onError: function () { imgEl.classList.add('is-hidden'); }
            });
        } else {
            imgEl.src = url;
        }
    }

    function renderClueBanner(overrideOpts) {
        var banner = $('clueBanner');
        var imgEl = $('clueImage');
        var hintWrap = $('clueHintWrap');
        var hintTextEl = $('clueHintText');
        if (!banner) return;

        var mode = overrideOpts && overrideOpts.clueMode ? overrideOpts.clueMode : state.clueMode;
        var word = overrideOpts && typeof overrideOpts.targetWord === 'string' ? overrideOpts.targetWord : state.targetWord;
        var hint = overrideOpts && overrideOpts.hintText !== undefined ? overrideOpts.hintText : (state.hints[word] || '');
        var imgUrl = overrideOpts && overrideOpts.imageUrl !== undefined ? overrideOpts.imageUrl : (state.images[word] || '');

        var hideAll = mode === 'audio' || (!hint && !imgUrl);
        banner.classList.toggle('is-hidden', hideAll);

        if (hideAll) {
            applyClueMedia(imgEl, '');
            if (hintWrap) hintWrap.classList.add('is-hidden');
            return;
        }

        applyClueMedia(imgEl, imgUrl);
        if (hintWrap && hintTextEl) {
            if (hint) {
                hintTextEl.textContent = hint;
                hintWrap.classList.remove('is-hidden');
            } else {
                hintTextEl.textContent = '';
                hintWrap.classList.add('is-hidden');
            }
        }
        refreshIcons();
    }

    // --- Word & Tile Arena ---
    function loadCurrentWord() {
        ensureRoundQueue();
        state.targetWord = String(state.wordList[state.currentWordIndex]).toUpperCase();

        if (!state.wordStats[state.currentWordIndex]) {
            state.wordStats[state.currentWordIndex] = { hinted: false, wrongAttempts: 0, solved: false };
        }

        var progressText = 'Word ' + (state.queuePos + 1) + ' of ' + state.roundQueue.length;
        if ($('progressBadge')) $('progressBadge').textContent = progressText;
        if ($('mobileProgressBadge')) {
            $('mobileProgressBadge').textContent = (state.queuePos + 1) + ' / ' + state.roundQueue.length;
        }

        var chars = buildScrambledChars(state.targetWord);
        state.letterTiles = chars.map(function (ch, idx) {
            return { id: 'tile-' + idx, char: ch, isPlaced: false };
        });
        state.placedLetters = new Array(state.targetWord.length).fill(null);
        state.wrongMask = [];
        clearTimeout(state.wrongTimer);

        renderWordProgressDots();
        renderClueBanner();
        renderBoard(null);
    }

    function buildScrambledChars(word) {
        var chars = word.split('');
        if (state.difficulty === 'challenge') {
            var extraCount = word.length <= 5 ? 2 : 3;
            var maxTiles = Math.max(chars.length, Math.min(14, chars.length + extraCount));
            var pool = 'AEIOURSTLNMPCD'.split('');
            var extras = [];
            for (var p = 0; p < pool.length && chars.length + extras.length < maxTiles; p++) {
                var candidate = pool[Math.floor(Math.random() * pool.length)];
                if (extras.indexOf(candidate) === -1) {
                    extras.push(candidate);
                }
            }
            while (chars.length + extras.length < maxTiles) {
                extras.push(pool[Math.floor(Math.random() * pool.length)]);
            }
            chars = chars.concat(extras);
        }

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
        var isVowel = state.colorVowels && 'AEIOU'.indexOf(tile.char) !== -1;
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'letter-tile ' + (inSlot ? 'in-slot' : 'in-pool') +
            (isVowel && !inSlot ? ' is-vowel-highlight' : '') +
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

        var isCompact = state.targetWord.length >= 9 || state.letterTiles.length >= 11;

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
        if (state.placedLetters[slotIdx]) {
            var wrongTile = state.letterTiles.find(function (t) { return t.id === state.placedLetters[slotIdx]; });
            if (wrongTile) wrongTile.isPlaced = false;
            state.placedLetters[slotIdx] = null;
        }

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

        if (!state.wordStats[state.currentWordIndex]) {
            state.wordStats[state.currentWordIndex] = { hinted: false, wrongAttempts: 0, solved: false };
        }
        state.wordStats[state.currentWordIndex].hinted = true;
        renderWordProgressDots();

        state.placedLetters[slotIdx] = candidate.id;
        candidate.isPlaced = true;
        Sfx.play('place');
        renderBoard(candidate.id);
        checkWin();
    }

    function prevWord() {
        if (IS_PLAYER_WINDOW || state.roundQueue.length === 0) return;
        state.queuePos = (state.queuePos - 1 + state.roundQueue.length) % state.roundQueue.length;
        loadCurrentWord();
    }

    function nextWord() {
        if (IS_PLAYER_WINDOW || state.roundQueue.length === 0) return;
        state.queuePos = (state.queuePos + 1) % state.roundQueue.length;
        loadCurrentWord();
    }

    function getMissedWordIndices() {
        return state.roundQueue.filter(function (wIdx) {
            var st = state.wordStats[wIdx];
            return st && (st.hinted || st.wrongAttempts > 0 || !st.solved);
        });
    }

    function checkWin() {
        if (state.placedLetters.indexOf(null) !== -1) return;

        var spelledWord = state.placedLetters.map(function (id) {
            var tile = state.letterTiles.find(function (t) { return t.id === id; });
            return tile ? tile.char : '';
        }).join('');

        if (!state.wordStats[state.currentWordIndex]) {
            state.wordStats[state.currentWordIndex] = { hinted: false, wrongAttempts: 0, solved: false };
        }

        if (spelledWord === state.targetWord) {
            state.wordStats[state.currentWordIndex].solved = true;
            state.streak += 1;
            if (state.streak > state.bestStreak) state.bestStreak = state.streak;
            updateStreakUI();
            renderWordProgressDots();
            Sfx.play('win');
            triggerConfetti();

            if (state.queuePos < state.roundQueue.length - 1) {
                openFeedbackModal('Awesome!', 'You spelled "' + state.targetWord + '" right!', true, 'next');
            } else {
                openFeedbackModal('Level Complete!', 'You spelled all ' + state.roundQueue.length + ' words!', true, 'finish');
            }
        } else {
            state.wordStats[state.currentWordIndex].wrongAttempts += 1;
            state.streak = 0;
            updateStreakUI();
            renderWordProgressDots();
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
        var summaryBox = $('sessionSummaryBox');
        var retryBtn = $('retryMissedBtn');

        if (isSuccess) {
            if (iconSlot) {
                iconSlot.className = 'w-16 h-16 rounded-2xl bg-green text-on-green border-3 border-line shadow-hard-md mx-auto flex items-center justify-center mb-3';
                setSlotIcon('feedbackIconSlot', 'circle-check', 'w-8 h-8');
            }
            if (badge) {
                badge.textContent = actionType === 'finish' ? 'Set Complete' : 'Streak x' + state.streak;
                badge.className = 'sticker -rotate-2 bg-orange text-on-orange px-3 py-1 rounded-full text-xs uppercase mb-2';
            }
            if (btn) {
                btn.className = 'btn-chunky bg-green text-on-green rounded-xl px-6 py-3 text-base w-full';
                btn.textContent = actionType === 'finish' ? 'Play Full List Again' : 'Next Word';
            }
        } else {
            if (iconSlot) {
                iconSlot.className = 'w-16 h-16 rounded-2xl bg-pink text-on-pink border-3 border-line shadow-hard-md mx-auto flex items-center justify-center mb-3';
                setSlotIcon('feedbackIconSlot', 'triangle-alert', 'w-8 h-8');
            }
            if (badge) {
                badge.textContent = 'Try Again';
                badge.className = 'sticker rotate-2 bg-pink text-on-pink px-3 py-1 rounded-full text-xs uppercase mb-2';
            }
            if (btn) {
                btn.className = 'btn-chunky bg-blue text-on-blue rounded-xl px-6 py-3 text-base w-full';
                btn.textContent = 'Keep Trying';
            }
        }

        if (summaryBox && retryBtn) {
            if (actionType === 'finish') {
                var total = state.roundQueue.length;
                var cleanCount = state.roundQueue.filter(function (idx) {
                    var st = state.wordStats[idx];
                    return st && st.solved && !st.hinted && st.wrongAttempts === 0;
                }).length;
                var accuracy = total > 0 ? Math.round((cleanCount / total) * 100) : 100;
                var missed = getMissedWordIndices();

                summaryBox.innerHTML =
                    '<div class="grid grid-cols-3 gap-2">' +
                        '<div class="p-2.5 rounded-xl bg-surface-muted border-2 border-line-muted text-center">' +
                            '<div class="font-heading font-bold text-lg text-green-ink">' + accuracy + '%</div>' +
                            '<div class="text-[10px] font-extrabold uppercase text-ink-muted">Accuracy</div>' +
                        '</div>' +
                        '<div class="p-2.5 rounded-xl bg-surface-muted border-2 border-line-muted text-center">' +
                            '<div class="font-heading font-bold text-lg text-blue-ink">' + cleanCount + '/' + total + '</div>' +
                            '<div class="text-[10px] font-extrabold uppercase text-ink-muted">Clean</div>' +
                        '</div>' +
                        '<div class="p-2.5 rounded-xl bg-surface-muted border-2 border-line-muted text-center">' +
                            '<div class="font-heading font-bold text-lg text-orange-ink">' + state.bestStreak + '</div>' +
                            '<div class="text-[10px] font-extrabold uppercase text-ink-muted">Best Streak</div>' +
                        '</div>' +
                    '</div>' +
                    (missed.length > 0
                        ? '<div class="p-2.5 rounded-xl bg-surface-muted border-2 border-line-muted">' +
                              '<div class="text-[10px] font-extrabold uppercase text-ink-muted mb-1">Words with Hints / Retries</div>' +
                              '<div class="flex flex-wrap gap-1.5">' +
                                  missed.map(function (idx) {
                                      return '<span class="px-2 py-0.5 rounded-lg bg-pink/15 text-pink-ink border border-pink/40 font-heading text-xs font-bold">' + escapeHTML(state.wordList[idx]) + '</span>';
                                  }).join('') +
                              '</div>' +
                          '</div>'
                        : '');
                summaryBox.classList.remove('is-hidden');
                retryBtn.classList.toggle('is-hidden', missed.length === 0);
            } else {
                summaryBox.classList.add('is-hidden');
                retryBtn.classList.add('is-hidden');
            }
        }

        if ($('feedbackModal')) $('feedbackModal').classList.add('open');
    }

    function retryMissedWords() {
        var missed = getMissedWordIndices();
        if ($('feedbackModal')) $('feedbackModal').classList.remove('open');
        if (missed.length === 0) {
            resetRoundStats();
            loadCurrentWord();
            return;
        }
        state.wordStats = {};
        state.roundQueue = missed;
        state.queuePos = 0;
        loadCurrentWord();
        showToast('Practicing ' + missed.length + ' tricky word' + (missed.length === 1 ? '' : 's'), 'rotate-ccw');
    }

    function handleFeedbackAction() {
        var action = state.pendingFeedbackAction;
        if ($('feedbackModal')) $('feedbackModal').classList.remove('open');

        if (action === 'next') {
            state.queuePos += 1;
            loadCurrentWord();
        } else if (action === 'finish') {
            resetRoundStats();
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

    // --- Word, Hints & Media Parsing ---
    function normalizeWordToken(str) {
        return String(str || '').trim().toUpperCase().replace(/[^A-Z]/g, '');
    }

    function parseWordsAndHintsFromText(rawText) {
        var wordList = [];
        var hints = {};
        var lines = String(rawText || '').replace(/\r\n?/g, '\n').split('\n');

        lines.forEach(function (line) {
            var trimmed = line.trim();
            if (!trimmed) return;
            var pipeIdx = trimmed.indexOf('|');
            if (pipeIdx !== -1) {
                var w = normalizeWordToken(trimmed.slice(0, pipeIdx));
                var h = trimmed.slice(pipeIdx + 1).trim();
                if (w) {
                    wordList.push(w);
                    if (h) hints[w] = h;
                }
            } else {
                trimmed.split(',').forEach(function (part) {
                    var w = normalizeWordToken(part);
                    if (w) wordList.push(w);
                });
            }
        });

        return { wordList: wordList, hints: hints };
    }

    function parseWordsFromText(rawText) {
        return parseWordsAndHintsFromText(rawText).wordList;
    }

    function formatWordsAndHintsText(wordList, hints) {
        var hasHints = hints && Object.keys(hints).length > 0;
        if (!hasHints) return wordList.join(', ');
        return wordList.map(function (w) {
            return hints[w] ? (w + ' | ' + hints[w]) : w;
        }).join('\n');
    }

    function normalizeHintsMap(raw) {
        var out = {};
        if (!raw || typeof raw !== 'object') return out;
        Object.keys(raw).forEach(function (k) {
            var key = normalizeWordToken(k);
            var val = typeof raw[k] === 'string' ? raw[k].trim() : '';
            if (key && val) out[key] = val;
        });
        return out;
    }

    function normalizeImagesMapFallback(raw) {
        if (window.KlassKitMediaInput && typeof window.KlassKitMediaInput.normalizeImageMap === 'function') {
            return window.KlassKitMediaInput.normalizeImageMap(raw);
        }
        var out = {};
        if (!raw || typeof raw !== 'object') return out;
        Object.keys(raw).forEach(function (k) {
            var key = normalizeWordToken(k);
            var val = typeof raw[k] === 'string' ? raw[k].trim() : '';
            if (key && val) out[key] = val;
        });
        return out;
    }

    // --- Presets, Image Panel & Guided Bulk Import ---
    function renderPresets() {
        var container = $('spellPresetChips');
        if (!container) return;
        container.innerHTML = '';
        PRESETS.forEach(function (preset) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'preset-chip-btn';
            btn.textContent = preset.label;
            btn.onclick = function () { loadPreset(preset.id); };
            container.appendChild(btn);
        });
    }

    function loadPreset(presetId) {
        var preset = PRESETS.find(function (p) { return p.id === presetId; });
        if (!preset) return;
        var parsed = parseWordsAndHintsFromText(preset.text);
        state.draftText = preset.text;
        state.wordList = parsed.wordList;
        state.hints = parsed.hints;
        if ($('wordsInput')) $('wordsInput').value = preset.text;
        if (mediaPanelController) mediaPanelController.render();
        if (setsLib && !state.isHydrating) {
            setsLib.detachActiveSet();
            setsLib.markDirty({ syncBar: true });
        }
        showToast('Loaded "' + preset.label + '" — click Play This List Now', 'sparkles');
    }

    function mountSpellImagePanel() {
        if (!window.KlassKitMediaInput || typeof window.KlassKitMediaInput.mountWordImagePanel !== 'function') return;
        mediaPanelController = window.KlassKitMediaInput.mountWordImagePanel({
            toggleBtn: $('spellImgToggle'),
            panelEl: $('spellImgPanel'),
            chevronEl: $('spellImgChevron'),
            listEl: $('spellImgList'),
            countEl: $('spellImgCount'),
            prefix: 'spell',
            getWords: function () {
                var raw = ($('wordsInput') && $('wordsInput').value) || state.draftText || state.wordList.join(', ');
                return Array.from(new Set(parseWordsFromText(raw)));
            },
            getImages: function () { return state.images; },
            setImage: function (word, url) {
                var key = normalizeWordToken(word);
                if (!key) return;
                if (url) state.images[key] = url;
                else delete state.images[key];
            },
            toolId: 'spell-the-word',
            getSetId: function () {
                return setsLib && typeof setsLib.getActiveId === 'function' ? setsLib.getActiveId() : null;
            },
            onChange: function () {
                saveToCloud();
                renderClueBanner();
                broadcastState({ immediate: true });
            },
            onToast: function (msg, type) {
                showToast(msg, type === 'error' ? 'triangle-alert' : 'circle-check');
            }
        });
    }

    function initBulkImport() {
        if (!window.KlassKitBulkImport || typeof window.KlassKitBulkImport.create !== 'function') return;
        bulkImportModal = window.KlassKitBulkImport.create({
            id: 'spell-bulk-import',
            title: 'Paste Word List',
            subtitle: 'Paste words with optional clues (WORD | Hint)',
            accentColor: 'green',
            unitLabel: 'word',
            unitLabelPlural: 'words',
            guideItems: [
                { label: 'Word + Hint', syntax: 'TIGER | Big striped cat', color: 'green', desc: 'One word per line with an optional clue.' },
                { label: 'Quick List', syntax: 'CAT, DOG, BIRD, FISH', color: 'blue', desc: 'Comma-separated words work too.' }
            ],
            tips: [
                'Non-letter characters are cleaned automatically for spelling tiles.',
                'Attach picture clues afterward using the Clue Images drawer.'
            ],
            placeholder: 'TIGER | Big striped cat\nRAINBOW | Colors after rain\nGIRAFFE | Tallest land animal',
            template: 'ELEPHANT | Largest land mammal\nMOUNTAIN | Very high landform\nLIBRARY | Quiet place full of books',
            sample: 'TIGER | Big striped cat\nDOLPHIN | Clever ocean swimmer\nVOLCANO | Mountain that erupts lava\nRAINBOW | Seven colors in the sky',
            options: [
                { id: 'playImmediately', label: 'Start playing immediately after import', defaultChecked: true }
            ],
            parse: function (rawText) {
                var parsed = parseWordsAndHintsFromText(rawText);
                var items = parsed.wordList.map(function (w) {
                    return { word: w, hint: parsed.hints[w] || '' };
                });
                var badges = items.map(function (it) {
                    return {
                        label: it.word,
                        meta: it.hint ? 'Has clue' : '',
                        tone: it.hint ? 'green' : 'blue',
                        title: it.hint ? (it.word + ' — ' + it.hint) : it.word
                    };
                });
                return { items: items, warnings: [], badges: badges };
            },
            onImport: function (result, opts) {
                var items = result.items || [];
                if (items.length === 0) return false;
                var newWords = items.map(function (it) { return it.word; });
                var newHints = {};
                items.forEach(function (it) {
                    if (it.hint) newHints[it.word] = it.hint;
                });
                var formatted = formatWordsAndHintsText(newWords, newHints);
                state.wordList = newWords;
                state.hints = newHints;
                state.draftText = formatted;
                if ($('wordsInput')) $('wordsInput').value = formatted;
                if (mediaPanelController) mediaPanelController.render();
                if (setsLib && !state.isHydrating) setsLib.markDirty({ syncBar: true });

                if (opts && opts.playImmediately) {
                    resetRoundStats();
                    saveToCloud({ immediate: true });
                    closeSettings();
                    loadCurrentWord();
                    broadcastState({ immediate: true });
                }
                showToast('Imported ' + newWords.length + ' word' + (newWords.length === 1 ? '' : 's') + '!', 'circle-check');
                return true;
            }
        });
    }

    function openBulkImport() {
        if (!bulkImportModal) initBulkImport();
        if (bulkImportModal) bulkImportModal.open();
    }

    function openSettings() {
        if ($('wordsInput')) {
            $('wordsInput').value = state.draftText || formatWordsAndHintsText(state.wordList, state.hints);
        }
        renderPresets();
        mountSpellImagePanel();
        if (mediaPanelController) mediaPanelController.render();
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
        var raw = ($('wordsInput') && $('wordsInput').value) || '';
        var parsed = parseWordsAndHintsFromText(raw);
        if (parsed.wordList.length === 0) {
            showToast('Enter at least one word first', 'triangle-alert');
            return;
        }
        state.wordList = parsed.wordList;
        state.hints = Object.assign({}, state.hints, parsed.hints);
        // Remove stale hints only if line syntax replaced them cleanly when pipes exist
        if (raw.indexOf('|') !== -1) {
            state.hints = parsed.hints;
        }
        state.draftText = raw || formatWordsAndHintsText(state.wordList, state.hints);
        resetRoundStats();
        saveToCloud({ immediate: true });
        closeSettings();
        loadCurrentWord();
        broadcastState({ immediate: true });
        showToast('Loaded ' + parsed.wordList.length + ' words!', 'play');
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
        if (!raw) {
            return {
                text: DEFAULT_WORDS.join(', '),
                wordList: DEFAULT_WORDS.slice(),
                hints: {},
                images: {}
            };
        }
        var text = '';
        var list = [];
        var hints = {};
        var images = {};

        if (typeof raw === 'string') {
            text = raw;
            var p = parseWordsAndHintsFromText(raw);
            list = p.wordList;
            hints = p.hints;
        } else if (Array.isArray(raw)) {
            list = raw.map(normalizeWordToken).filter(Boolean);
            text = list.join(', ');
        } else if (typeof raw === 'object') {
            text = typeof raw.text === 'string' ? raw.text : '';
            var parsedFromText = text ? parseWordsAndHintsFromText(text) : { wordList: [], hints: {} };
            if (Array.isArray(raw.wordList) && raw.wordList.length > 0) {
                list = raw.wordList.map(normalizeWordToken).filter(Boolean);
            } else if (Array.isArray(raw.words) && raw.words.length > 0) {
                list = raw.words.map(normalizeWordToken).filter(Boolean);
            } else if (parsedFromText.wordList.length > 0) {
                list = parsedFromText.wordList;
            }
            hints = Object.assign({}, normalizeHintsMap(raw.hints), parsedFromText.hints);
            images = normalizeImagesMapFallback(raw.images);
            if (!text && list.length > 0) text = formatWordsAndHintsText(list, hints);
        }

        return {
            text: text,
            wordList: list.length > 0 ? list : DEFAULT_WORDS.slice(),
            hints: hints,
            images: images
        };
    }

    function applySpellWorkspace(wsData, ctx) {
        state.isHydrating = true;
        try {
            var norm = normalizeSpellSetPayload(wsData);
            state.wordList = norm.wordList.slice();
            state.hints = Object.assign({}, norm.hints);
            state.images = Object.assign({}, norm.images);
            state.draftText = norm.text;
            resetRoundStats();
            if ($('wordsInput')) $('wordsInput').value = norm.text || formatWordsAndHintsText(norm.wordList, norm.hints);
            if (mediaPanelController) mediaPanelController.render();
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
            hydrateCloudSet: function (s) {
                return Object.assign({}, s, normalizeSpellSetPayload(s));
            },
            onToast: function (msg, type) {
                var icon = type === 'error' ? 'triangle-alert' : type === 'success' ? 'circle-check' : 'info';
                showToast(msg, icon);
            },
            getWorkspace: function () {
                var modalOpen = $('settingsModal') && $('settingsModal').classList.contains('open');
                var rawText = modalOpen && $('wordsInput') ? $('wordsInput').value : (state.draftText || formatWordsAndHintsText(state.wordList, state.hints));
                var parsed = parseWordsAndHintsFromText(rawText);
                var wordList = parsed.wordList.length > 0 ? parsed.wordList : state.wordList.slice();
                var hints = rawText.indexOf('|') !== -1 ? parsed.hints : Object.assign({}, state.hints, parsed.hints);
                return {
                    text: rawText || formatWordsAndHintsText(wordList, hints),
                    wordList: wordList,
                    hints: hints,
                    images: Object.assign({}, state.images)
                };
            },
            applyWorkspace: function (wsData, ctx) {
                applySpellWorkspace(wsData, ctx);
            },
            createBlankWorkspace: function () {
                applySpellWorkspace({
                    text: DEFAULT_WORDS.join(', '),
                    wordList: DEFAULT_WORDS.slice(),
                    hints: {},
                    images: {}
                }, { source: 'blank' });
            },
            isWorkspacePristine: function (ws) {
                var norm = normalizeSpellSetPayload(ws);
                return norm.wordList.join(',') === DEFAULT_WORDS.join(',') &&
                    Object.keys(norm.hints).length === 0 &&
                    Object.keys(norm.images).length === 0;
            },
            serializeSet: function (payload, title) {
                var norm = normalizeSpellSetPayload(payload);
                return {
                    title: title,
                    text: norm.text,
                    wordList: norm.wordList,
                    hints: norm.hints,
                    images: norm.images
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
                    version: 3,
                    title: title,
                    text: norm.text,
                    wordList: norm.wordList,
                    hints: norm.hints,
                    images: norm.images
                };
            },
            importSetPayload: function (parsed) {
                if (!parsed || typeof parsed !== 'object') {
                    showToast('This backup file is not valid', 'triangle-alert');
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
                        hints: norm.hints,
                        images: norm.images,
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
                    ws = normalizeSpellSetPayload({ wordList: raw.wordList, hints: raw.hints, images: raw.images });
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
                    hints: ws.hints,
                    images: ws.images,
                    activeSetId: activeId,
                    meta: arg.meta || null,
                    deletedIds: arg.deletedIds || {},
                    workspace: ws,
                    v: 3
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
                currentWordIndex: state.queuePos,
                totalWords: state.roundQueue.length,
                streak: state.streak,
                wrongPulse: pulse,
                isDark: document.documentElement.classList.contains('dark'),
                isReachMode: state.isReachMode,
                clueMode: state.clueMode,
                hintText: state.hints[state.targetWord] || '',
                imageUrl: state.images[state.targetWord] || ''
            });
        };

        if (now - state.bcLastSent >= minInterval) {
            dispatch();
        } else {
            state.bcThrottleTimer = setTimeout(dispatch, minInterval - (now - state.bcLastSent));
        }
    }

    function openStudentView() {
        if (window.KlassKitStudentView) {
            window.KlassKitStudentView.broadcast({
                appId: 'spellit',
                appTitle: 'Spell It',
                url: location.href
            });
            return;
        }
        var path = window.location ? window.location.pathname : '';
        window.open(path + '?player=1', 'spell-student', 'width=1280,height=800,menubar=no,toolbar=no,location=no,status=no');
    }

    function initStudentView() {
        document.title = 'Student View | Spell It';
        ['btnOpenPlayer', 'settingsBtn', 'poolControls', 'prevWordBtn', 'nextWordBtn', 'keyboardHintLine', 'pedagogicalBar', 'wordProgressDots'].forEach(function (id) {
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

                renderClueBanner({
                    targetWord: data.targetWord || '',
                    clueMode: data.clueMode || 'all',
                    hintText: data.hintText || '',
                    imageUrl: data.imageUrl || ''
                });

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
                var parsed = parseWordsAndHintsFromText(wordsInputEl.value);
                if (parsed.wordList.length > 0) state.wordList = parsed.wordList;
                if (wordsInputEl.value.indexOf('|') !== -1) state.hints = parsed.hints;
                if (mediaPanelController) mediaPanelController.render();
                if (setsLib && !state.isHydrating) setsLib.markDirty({ syncBar: true });
            });
        }

        document.addEventListener('fullscreenchange', syncFullscreenUI);
        window.addEventListener('klasskit:theme-change', syncThemeIcon);

        document.addEventListener('keydown', function (e) {
            if (document.querySelector('.kk-import-overlay.open, .kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open, #kk-media-url-modal')) {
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
                    return;
                }
                if (state.isFullscreenFallback) {
                    toggleFullscreen();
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
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (activeEl && activeEl.isContentEditable)) return;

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
                if (prefs && (prefs.difficulty === 'normal' || prefs.difficulty === 'challenge')) state.difficulty = prefs.difficulty;
                if (prefs && (prefs.clueMode === 'all' || prefs.clueMode === 'audio')) state.clueMode = prefs.clueMode;
                if (prefs && typeof prefs.colorVowels === 'boolean') state.colorVowels = prefs.colorVowels;
            }
            var savedReach = localStorage.getItem(REACH_KEY);
            if (savedReach !== null) state.isReachMode = savedReach === 'true';
        } catch (e) {}

        setsLib = createSpellSetsLibrary();
        if (setsLib) {
            var boot = setsLib.initLocal();
            if (boot && boot.workspace) {
                applySpellWorkspace(boot.workspace, { source: 'init' });
            } else if (boot && boot.activeSet) {
                applySpellWorkspace(boot.activeSet, { source: 'init' });
            }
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
        syncPedagogicalUI();
        applyReachMode();
        updateStreakUI();
        renderPresets();
        mountSpellImagePanel();
        resetRoundStats();
        loadCurrentWord();
        refreshIcons();
    }

    window.App = {
        init: init,
        toggleDarkMode: toggleDarkMode,
        toggleFullscreen: toggleFullscreen,
        toggleReachMode: toggleReachMode,
        toggleSfx: toggleSfx,
        toggleDifficulty: toggleDifficulty,
        toggleClueMode: toggleClueMode,
        toggleVowelHighlight: toggleVowelHighlight,
        openStudentView: openStudentView,
        playTargetWordAudio: playTargetWordAudio,
        playSlowWordAudio: playSlowWordAudio,
        prevWord: prevWord,
        nextWord: nextWord,
        jumpToWord: jumpToWord,
        useHint: useHint,
        shufflePool: shufflePool,
        clearSlots: clearSlots,
        handleLetterClick: handleLetterClick,
        handleSlotClick: handleSlotClick,
        openSettings: openSettings,
        closeSettings: closeSettings,
        openBulkImport: openBulkImport,
        loadPreset: loadPreset,
        smPlayCurrent: smPlayCurrent,
        handleFeedbackAction: handleFeedbackAction,
        retryMissedWords: retryMissedWords,
        cancelConfirm: cancelConfirm,
        executeConfirm: executeConfirm,
        _getState: function () { return state; }
    };

    document.addEventListener('DOMContentLoaded', function () {
        init();
    });
})();
