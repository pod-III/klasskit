/* ============================================
   FLASHCARDS - Digital Flashcard Suite
   KlassKit Modernized Modular Script
   ============================================ */

(function () {
    'use strict';

    var THEME_KEY = 'theme_word-flashcard';
    var PREFS_KEY = 'kk_word_flashcard_prefs_v2';

    var STORAGE_KEYS = {
        WORDS: 'vocab_words',
        DURATION: 'vocab_duration',
        PREP: 'vocab_prep',
        PRESETS: 'vocab_presets'
    };

    var DB_NAME = 'FlashcardDB';
    var DB_VER = 1;
    var STATE_STORE = 'game_state';
    var SETS_STORE = 'word_sets';

    var PRESETS = {
        academic_verbs: {
            name: 'Academic Verbs',
            words: 'ANALYZE | Examine closely in detail\nSYNTHESIZE | Combine parts into a whole\nEVALUATE | Judge value or quality\nINFER | Conclude from evidence\nCRITIQUE | Review strengths and flaws\nJUSTIFY | Support with good reasons\nARTICULATE | Express clearly\nDIFFERENTIATE | Tell differences apart'
        },
        literary: {
            name: 'Literary Devices',
            words: 'ALLUSION | Indirect reference to another work\nOXYMORON | Opposite words side by side\nHYPERBOLE | Extreme exaggeration\nPERSONIFICATION | Human traits on objects\nSIMILE | Comparison using like or as\nMETAPHOR | Direct comparison without like/as\nALLITERATION | Repeated starting sounds'
        },
        debating: {
            name: 'Debate Terms',
            words: 'REBUTTAL | Response countering an argument\nPREMISE | Foundation idea of an argument\nFALLACY | Mistake in reasoning\nMOTION | Formal topic of debate\nSTATUS QUO | Current state of affairs\nASSERTION | Strong confident claim\nCONTENTION | Core point argued'
        },
        irregular_verbs: {
            name: 'Irregular Verbs',
            words: 'GO → WENT | Past tense of go\nEAT → ATE | Past tense of eat\nWRITE → WROTE | Past tense of write\nSPEAK → SPOKE | Past tense of speak\nBRING → BROUGHT | Past tense of bring\nTHINK → THOUGHT | Past tense of think'
        },
        idioms: {
            name: 'Everyday Idioms',
            words: 'BREAK A LEG | Good luck!\nPIECE OF CAKE | Very easy to do\nUNDER THE WEATHER | Feeling slightly sick\nHIT THE BOOKS | Study hard\nSPILL THE BEANS | Reveal a secret'
        },
        a1_starter: {
            name: 'A1 Starter',
            words: 'APPLE, BANANA, CLASSROOM, LIBRARY, PENCIL, TEACHER, MORNING, FRIEND'
        }
    };

    var IS_PLAYER_WINDOW = new URLSearchParams(window.location ? window.location.search : '').has('player');
    var bcFlash = typeof window.BroadcastChannel === 'function'
        ? new window.BroadcastChannel('word-flashcard-sync')
        : null;

    var setsLib = null;
    var bulkImportModal = null;
    var isHydrating = false;

    var state = {
        mode: 'timed', // 'timed' | 'flip' | 'peek'
        cards: [], // [{ front, back }]
        words: [], // backward compat mirror of front strings
        images: {}, // { [cardImageKey(front)]: url }
        currentIndex: 0,
        timerId: null,
        peekTimerId: null,
        timeLeft: 0,
        duration: 30,
        prepTime: 5,
        peekMs: 1200,
        shuffle: false,
        autoSpeak: false,
        showBackInTimed: false,
        sfxEnabled: true,
        isPaused: false,
        isPrep: false,
        isFlipped: false,
        isPeekHidden: false,
        masteredSet: new Set(),
        reviewSet: new Set(),
        audioCtx: null,
        bcThrottle: null,
        bcLastTime: 0,
        playerRetryInterval: null,
        toastTimer: null,
        isFullscreenFallback: false
    };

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

    function cardImageKey(front) {
        return String(front || '').trim().toLowerCase();
    }

    function normalizeImagesMap(raw) {
        var out = {};
        if (!raw || typeof raw !== 'object') return out;
        Object.keys(raw).forEach(function (k) {
            var key = cardImageKey(k);
            var val = typeof raw[k] === 'string' ? raw[k].trim() : '';
            if (key && val) out[key] = val;
        });
        return out;
    }

    function parseCards(rawText) {
        var cards = [];
        var lines = String(rawText || '').replace(/\r\n?/g, '\n').split('\n');
        lines.forEach(function (line) {
            var trimmed = line.trim();
            if (!trimmed) return;
            var pipeIdx = trimmed.indexOf('|');
            if (pipeIdx !== -1) {
                var front = trimmed.slice(0, pipeIdx).trim();
                var back = trimmed.slice(pipeIdx + 1).trim();
                if (front) cards.push({ front: front, back: back });
            } else {
                trimmed.split(',').forEach(function (part) {
                    var item = part.trim();
                    if (item) cards.push({ front: item, back: '' });
                });
            }
        });
        return cards;
    }

    // --- Toast & Confetti ---
    function showToast(msg) {
        var toastEl = $('toast');
        var msgEl = $('toast-msg');
        if (!toastEl || !msgEl) return;
        msgEl.textContent = msg;
        toastEl.classList.remove('translate-y-24', 'opacity-0');
        clearTimeout(state.toastTimer);
        state.toastTimer = setTimeout(function () {
            toastEl.classList.add('translate-y-24', 'opacity-0');
        }, 2800);
    }

    function triggerConfetti() {
        if (IS_PLAYER_WINDOW || typeof window.confetti !== 'function') return;
        try {
            window.confetti({
                particleCount: 130,
                spread: 70,
                origin: { y: 0.6 }
            });
        } catch (e) {}
    }

    // --- Theme, Fullscreen & Audio ---
    function syncThemeIcon() {
        var isDark = document.documentElement.classList.contains('dark');
        setSlotIcon('themeToggleIconSlot', isDark ? 'sun' : 'moon', 'w-4 h-4');
    }

    function toggleTheme() {
        var isDark = !document.documentElement.classList.contains('dark');
        document.documentElement.classList.toggle('dark', isDark);
        try {
            localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
        } catch (e) {}
        if (window.KlassKitTheme && typeof window.KlassKitTheme.applyMode === 'function') {
            window.KlassKitTheme.applyMode(isDark);
        }
        syncThemeIcon();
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

    var AudioEngine = {
        init: function () {
            if (IS_PLAYER_WINDOW) return;
            var Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return;
            try {
                if (!state.audioCtx) state.audioCtx = new Ctx();
                if (state.audioCtx.state === 'suspended' && typeof state.audioCtx.resume === 'function') {
                    state.audioCtx.resume().catch(function () {});
                }
            } catch (e) {}
        },
        play: function (type) {
            if (!state.sfxEnabled || IS_PLAYER_WINDOW || !state.audioCtx) return;
            try {
                var osc = state.audioCtx.createOscillator();
                var gain = state.audioCtx.createGain();
                var now = state.audioCtx.currentTime;

                if (type === 'tick') {
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(800, now);
                    gain.gain.setValueAtTime(0.05, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
                    osc.connect(gain).connect(state.audioCtx.destination);
                    osc.start(now);
                    osc.stop(now + 0.05);
                } else if (type === 'flip') {
                    osc.type = 'triangle';
                    osc.frequency.setValueAtTime(420, now);
                    osc.frequency.exponentialRampToValueAtTime(640, now + 0.08);
                    gain.gain.setValueAtTime(0.08, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
                    osc.connect(gain).connect(state.audioCtx.destination);
                    osc.start(now);
                    osc.stop(now + 0.09);
                } else if (type === 'ding') {
                    osc.type = 'triangle';
                    osc.frequency.setValueAtTime(523.25, now);
                    osc.frequency.exponentialRampToValueAtTime(1046.5, now + 0.1);
                    gain.gain.setValueAtTime(0.18, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
                    osc.connect(gain).connect(state.audioCtx.destination);
                    osc.start(now);
                    osc.stop(now + 0.46);
                }
            } catch (e) {}
        }
    };

    function syncSfxUI() {
        setSlotIcon('sfxIconSlot', state.sfxEnabled ? 'volume-2' : 'volume-x', state.sfxEnabled ? 'w-4 h-4 text-green-ink' : 'w-4 h-4 text-ink-muted');
    }

    function toggleSfx() {
        state.sfxEnabled = !state.sfxEnabled;
        syncSfxUI();
        saveLocalPrefs();
    }

    function speakText(text) {
        if (!text || !window.speechSynthesis || typeof window.SpeechSynthesisUtterance !== 'function') return;
        try {
            window.speechSynthesis.cancel();
            var utter = new window.SpeechSynthesisUtterance(String(text));
            utter.lang = 'en-US';
            utter.rate = 0.9;
            window.speechSynthesis.speak(utter);
        } catch (e) {}
    }

    function speakCurrentFront() {
        var card = state.cards[state.currentIndex];
        if (card) speakText(card.front);
    }

    function speakCurrentBack() {
        var card = state.cards[state.currentIndex];
        if (card && card.back) speakText(card.back);
    }

    // --- Legacy IndexedDB Reader ---
    function initDB() {
        return new Promise(function (resolve, reject) {
            if (typeof window.indexedDB === 'undefined') {
                reject(new Error('Device storage unavailable'));
                return;
            }
            var req = window.indexedDB.open(DB_NAME, DB_VER);
            req.onupgradeneeded = function (e) {
                var db = e.target.result;
                if (!db.objectStoreNames.contains(STATE_STORE)) db.createObjectStore(STATE_STORE);
                if (!db.objectStoreNames.contains(SETS_STORE)) db.createObjectStore(SETS_STORE, { keyPath: 'id', autoIncrement: true });
            };
            req.onsuccess = function (e) { resolve(e.target.result); };
            req.onerror = function (e) { reject(e.target.error); };
        });
    }

    async function dbGet(key) {
        try {
            var db = await initDB();
            return new Promise(function (res) {
                var r = db.transaction(STATE_STORE, 'readonly').objectStore(STATE_STORE).get(key);
                r.onsuccess = function () { res(r.result); };
                r.onerror = function () { res(null); };
            });
        } catch (e) {
            return null;
        }
    }

    async function getAllWordSets() {
        try {
            var db = await initDB();
            return new Promise(function (res) {
                var r = db.transaction(SETS_STORE, 'readonly').objectStore(SETS_STORE).getAll();
                r.onsuccess = function () { res(r.result || []); };
                r.onerror = function () { res([]); };
            });
        } catch (e) {
            return [];
        }
    }

    // --- Prefs & Workspace Persistence ---
    function loadLocalPrefs() {
        try {
            var raw = localStorage.getItem(PREFS_KEY);
            if (!raw) return;
            var p = JSON.parse(raw);
            if (p && typeof p === 'object') {
                if (p.mode === 'timed' || p.mode === 'flip' || p.mode === 'peek') state.mode = p.mode;
                if (typeof p.shuffle === 'boolean') state.shuffle = p.shuffle;
                if (typeof p.autoSpeak === 'boolean') state.autoSpeak = p.autoSpeak;
                if (typeof p.showBackInTimed === 'boolean') state.showBackInTimed = p.showBackInTimed;
                if (typeof p.sfxEnabled === 'boolean') state.sfxEnabled = p.sfxEnabled;
                if (typeof p.peekMs === 'number' && p.peekMs >= 300) state.peekMs = p.peekMs;
            }
        } catch (e) {}
    }

    function saveLocalPrefs() {
        if (IS_PLAYER_WINDOW) return;
        try {
            localStorage.setItem(PREFS_KEY, JSON.stringify({
                mode: state.mode,
                shuffle: state.shuffle,
                autoSpeak: state.autoSpeak,
                showBackInTimed: state.showBackInTimed,
                sfxEnabled: state.sfxEnabled,
                peekMs: state.peekMs
            }));
        } catch (e) {}
    }

    function updateWordCount() {
        var listInput = $('word-list-input');
        var badge = $('word-count-badge');
        if (!listInput || !badge) return;
        var cards = parseCards(listInput.value);
        badge.textContent = cards.length + (cards.length === 1 ? ' card' : ' cards');
    }

    function getFlashcardWorkspace() {
        var listInput = $('word-list-input');
        var durInput = $('round-duration-input');
        var prepInput = $('prep-time-input');
        return {
            words: listInput ? listInput.value : '',
            duration: Number(durInput && durInput.value) || 30,
            prep: Number(prepInput && prepInput.value) || 5,
            mode: state.mode,
            peekMs: state.peekMs,
            images: Object.assign({}, state.images),
            updatedAt: Date.now()
        };
    }

    async function applyFlashcardWorkspace(ws) {
        isHydrating = true;
        try {
            var src = ws && typeof ws === 'object' ? ws : {};
            if ($('word-list-input')) $('word-list-input').value = String(src.words != null ? src.words : (src.content || ''));
            if ($('round-duration-input') && src.duration !== undefined && src.duration !== null && Number(src.duration) >= 5) {
                $('round-duration-input').value = Number(src.duration);
            }
            if ($('prep-time-input') && src.prep !== undefined && src.prep !== null && Number(src.prep) >= 0) {
                $('prep-time-input').value = Number(src.prep);
            }
            if (src.mode === 'timed' || src.mode === 'flip' || src.mode === 'peek') {
                state.mode = src.mode;
                syncModeUI();
            }
            if (typeof src.peekMs === 'number' && src.peekMs >= 300) {
                state.peekMs = src.peekMs;
                if ($('peek-duration-select')) $('peek-duration-select').value = String(src.peekMs);
            }
            state.images = normalizeImagesMap(src.images);
            updateWordCount();
            renderCardImagePanel();
        } finally {
            isHydrating = false;
        }
    }

    function savePersistedData() {
        if (!isHydrating && setsLib) setsLib.markDirty();
    }

    // --- Mode & Setup Controls ---
    function syncModeUI() {
        ['timed', 'flip', 'peek'].forEach(function (m) {
            var btn = $('modeBtn' + m.charAt(0).toUpperCase() + m.slice(1));
            if (btn) btn.classList.toggle('is-active', state.mode === m);
        });
        if ($('timedSettingsGroup')) $('timedSettingsGroup').classList.toggle('hidden', state.mode !== 'timed');
        if ($('peekSettingsGroup')) $('peekSettingsGroup').classList.toggle('hidden', state.mode !== 'peek');
        if ($('timedShowBackWrap')) $('timedShowBackWrap').classList.toggle('hidden', state.mode !== 'timed');
    }

    function setMode(nextMode) {
        if (nextMode !== 'timed' && nextMode !== 'flip' && nextMode !== 'peek') return;
        state.mode = nextMode;
        syncModeUI();
        saveLocalPrefs();
        savePersistedData();
    }

    function initPresets() {
        var select = $('word-presets-select');
        var pills = $('presetPills');
        if (select) {
            select.innerHTML = '<option value="" disabled selected>Load Preset...</option>';
            Object.keys(PRESETS).forEach(function (key) {
                var opt = document.createElement('option');
                opt.value = key;
                opt.textContent = PRESETS[key].name;
                select.appendChild(opt);
            });
            select.addEventListener('change', function (e) {
                if (e.target.value) {
                    applyPreset(e.target.value);
                    e.target.value = '';
                }
            });
        }
        if (pills) {
            pills.innerHTML = '';
            Object.keys(PRESETS).forEach(function (key) {
                var btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'preset-pill-btn';
                btn.textContent = PRESETS[key].name;
                btn.onclick = function () { applyPreset(key); };
                pills.appendChild(btn);
            });
        }
    }

    function applyPreset(key) {
        var preset = PRESETS[key];
        if (!preset || !$('word-list-input')) return;
        $('word-list-input').value = preset.words;
        updateWordCount();
        renderCardImagePanel();
        if (setsLib) {
            setsLib.detachActiveSet();
            setsLib.setActive(null, preset.name, true);
        }
        savePersistedData();
        showToast('Loaded "' + preset.name + '"');
    }

    // --- Card Images Panel (KlassKitMediaInput primitives, index-safe) ---
    function applyCardStageImage(imgEl, url) {
        if (!imgEl) return;
        if (!url) {
            imgEl.classList.add('hidden');
            imgEl.removeAttribute('src');
            return;
        }
        imgEl.classList.remove('hidden');
        if (window.KlassKitMediaInput && typeof window.KlassKitMediaInput.applyImgSrc === 'function') {
            window.KlassKitMediaInput.applyImgSrc(imgEl, url, {
                onError: function () { imgEl.classList.add('hidden'); }
            });
        } else {
            imgEl.src = url;
        }
    }

    function renderCardImagePanel() {
        var listEl = $('wfImgList');
        var countEl = $('wfImgCount');
        if (!listEl) return;

        var raw = ($('word-list-input') && $('word-list-input').value) || '';
        var parsed = parseCards(raw);
        var seen = {};
        var uniqueFronts = [];
        parsed.forEach(function (c) {
            var k = cardImageKey(c.front);
            if (k && !seen[k]) {
                seen[k] = true;
                uniqueFronts.push(c.front);
            }
        });

        var attachedCount = uniqueFronts.filter(function (f) { return Boolean(state.images[cardImageKey(f)]); }).length;
        if (countEl) countEl.textContent = String(attachedCount);

        if (uniqueFronts.length === 0) {
            listEl.innerHTML = '<p class="text-[11px] font-bold text-ink-muted text-center py-2">Add cards above to attach picture clues.</p>';
            return;
        }

        listEl.innerHTML = uniqueFronts.map(function (front, idx) {
            var key = cardImageKey(front);
            var imgUrl = state.images[key] || '';
            return '<div class="flex items-center gap-2 p-1.5 rounded-lg bg-card border border-line-muted" data-wf-img-row="' + idx + '">' +
                '<span class="font-mono font-extrabold text-xs text-ink truncate flex-1 min-w-0">' + escapeHTML(front) + '</span>' +
                '<input type="file" accept="image/*" class="hidden" data-wf-img-file="' + idx + '">' +
                (imgUrl
                    ? '<img data-wf-img-preview="' + idx + '" alt="' + escapeHTML(front) + '" class="w-7 h-7 rounded border border-line-muted object-cover bg-card shrink-0">' +
                      '<button type="button" data-wf-img-del="' + idx + '" class="p-1 rounded bg-pink/15 text-pink-ink hover:bg-pink hover:text-on-pink transition-colors" title="Remove image">' +
                          '<i data-lucide="x" class="w-3 h-3"></i>' +
                      '</button>'
                    : '') +
                '<button type="button" data-wf-img-upload="' + idx + '" class="p-1 rounded border border-line-muted bg-surface-muted hover:border-blue text-ink" title="Upload image">' +
                    '<i data-lucide="image-plus" class="w-3.5 h-3.5"></i>' +
                '</button>' +
                '<button type="button" data-wf-img-url="' + idx + '" class="p-1 rounded border border-line-muted bg-surface-muted hover:border-blue text-ink" title="Paste image link or Ctrl+V">' +
                    '<i data-lucide="link" class="w-3.5 h-3.5"></i>' +
                '</button>' +
            '</div>';
        }).join('');

        listEl._wfUniqueFronts = uniqueFronts;
        refreshIcons();

        uniqueFronts.forEach(function (front, idx) {
            var url = state.images[cardImageKey(front)];
            if (!url) return;
            var imgEl = listEl.querySelector('[data-wf-img-preview="' + idx + '"]');
            if (imgEl && window.KlassKitMediaInput && typeof window.KlassKitMediaInput.applyImgSrc === 'function') {
                window.KlassKitMediaInput.applyImgSrc(imgEl, url);
            } else if (imgEl) {
                imgEl.src = url;
            }
        });
    }

    function bindCardImagePanelEvents() {
        var toggleBtn = $('wfImgToggle');
        var panelEl = $('wfImgPanel');
        var chevronEl = $('wfImgChevron');
        var listEl = $('wfImgList');
        if (!listEl) return;

        if (toggleBtn && panelEl) {
            toggleBtn.addEventListener('click', function () {
                var isHidden = panelEl.classList.toggle('hidden');
                toggleBtn.setAttribute('aria-expanded', String(!isHidden));
                if (chevronEl) chevronEl.style.transform = isHidden ? '' : 'rotate(180deg)';
                if (!isHidden) renderCardImagePanel();
            });
        }

        var handleUpload = async function (idx, file) {
            var fronts = listEl._wfUniqueFronts || [];
            var front = fronts[idx];
            if (!front || !file || !window.KlassKitMediaInput) return;
            try {
                var url = await window.KlassKitMediaInput.uploadFile(file, {
                    toolId: 'word-flashcard',
                    setId: setsLib && typeof setsLib.getActiveId === 'function' ? setsLib.getActiveId() : null
                });
                state.images[cardImageKey(front)] = url;
                renderCardImagePanel();
                savePersistedData();
                showToast('Image attached to "' + front + '"');
            } catch (err) {
                showToast((err && err.message) || 'Could not upload image');
            }
        };

        listEl.addEventListener('change', async function (e) {
            var fileInp = e.target.closest('[data-wf-img-file]');
            if (!fileInp) return;
            var idx = Number(fileInp.getAttribute('data-wf-img-file'));
            var file = fileInp.files && fileInp.files[0];
            fileInp.value = '';
            if (file) await handleUpload(idx, file);
        });

        listEl.addEventListener('dragover', function (e) {
            var row = e.target.closest('[data-wf-img-row]');
            if (!row) return;
            e.preventDefault();
            row.classList.add('border-blue');
        });

        listEl.addEventListener('dragleave', function (e) {
            var row = e.target.closest('[data-wf-img-row]');
            if (row) row.classList.remove('border-blue');
        });

        listEl.addEventListener('drop', async function (e) {
            var row = e.target.closest('[data-wf-img-row]');
            if (!row) return;
            e.preventDefault();
            row.classList.remove('border-blue');
            var file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
            var idx = Number(row.getAttribute('data-wf-img-row'));
            if (file) await handleUpload(idx, file);
        });

        listEl.addEventListener('click', async function (e) {
            var fronts = listEl._wfUniqueFronts || [];
            var upBtn = e.target.closest('[data-wf-img-upload]');
            if (upBtn) {
                var upIdx = upBtn.getAttribute('data-wf-img-upload');
                var inp = listEl.querySelector('[data-wf-img-file="' + upIdx + '"]');
                if (inp) inp.click();
                return;
            }
            var delBtn = e.target.closest('[data-wf-img-del]');
            if (delBtn) {
                var delIdx = Number(delBtn.getAttribute('data-wf-img-del'));
                var fDel = fronts[delIdx];
                if (fDel) delete state.images[cardImageKey(fDel)];
                renderCardImagePanel();
                savePersistedData();
                return;
            }
            var urlBtn = e.target.closest('[data-wf-img-url]');
            if (urlBtn && window.KlassKitMediaInput) {
                var urlIdx = Number(urlBtn.getAttribute('data-wf-img-url'));
                var front = fronts[urlIdx];
                if (!front) return;
                var key = cardImageKey(front);
                var result = await window.KlassKitMediaInput.promptImageUrl({
                    title: 'Card Image — ' + front,
                    currentUrl: state.images[key] || '',
                    toolId: 'word-flashcard',
                    setId: setsLib && typeof setsLib.getActiveId === 'function' ? setsLib.getActiveId() : null
                });
                if (result === null) return;
                if (result) state.images[key] = result;
                else delete state.images[key];
                renderCardImagePanel();
                savePersistedData();
            }
        });
    }

    // --- Guided Bulk Import ---
    function initBulkImport() {
        if (!window.KlassKitBulkImport || typeof window.KlassKitBulkImport.create !== 'function') return;
        bulkImportModal = window.KlassKitBulkImport.create({
            id: 'wf-bulk-import',
            title: 'Paste Flashcards',
            subtitle: 'Paste Front | Back pairs or plain word lists',
            accentColor: 'blue',
            unitLabel: 'card',
            unitLabelPlural: 'cards',
            guideItems: [
                { label: 'Front + Back', syntax: 'ANALYZE | Examine in detail', color: 'blue', desc: 'One pair per line for 3D Flip or study drills.' },
                { label: 'Plain Word List', syntax: 'APPLE, BANANA, ORANGE', color: 'green', desc: 'Comma or line-separated words.' }
            ],
            tips: [
                'Ask an AI: "Give me 10 B1 vocabulary flashcards formatted as WORD | clear student-friendly definition."'
            ],
            placeholder: 'METAPHOR | Direct comparison without like or as\nSIMILE | Comparison using like or as\nHYPERBOLE | Extreme exaggeration',
            template: 'TERM 1 | Clear definition or translation\nTERM 2 | Clear definition or translation\nTERM 3 | Example sentence or clue',
            sample: 'PHOTOSYNTHESIS | How plants make food using sunlight\nEVAPORATION | Liquid turning into gas\nGRAVITY | Force pulling objects together\nORBIT | Path of a planet around a star',
            options: [
                { id: 'replaceDeck', label: 'Replace current deck (uncheck to append)', defaultChecked: true }
            ],
            parse: function (rawText) {
                var cards = parseCards(rawText);
                var withBack = cards.filter(function (c) { return Boolean(c.back); }).length;
                var badges = cards.map(function (c) {
                    return {
                        label: c.front,
                        meta: c.back ? 'Has back' : '',
                        tone: c.back ? 'blue' : 'slate',
                        title: c.back ? (c.front + ' → ' + c.back) : c.front
                    };
                });
                return {
                    items: cards,
                    withBack: withBack,
                    warnings: [],
                    badges: badges
                };
            },
            onImport: function (result, opts) {
                var items = result.items || [];
                if (items.length === 0) return false;
                var inputEl = $('word-list-input');
                if (!inputEl) return false;
                var formatted = items.map(function (c) {
                    return c.back ? (c.front + ' | ' + c.back) : c.front;
                }).join('\n');

                if (opts && opts.replaceDeck) {
                    inputEl.value = formatted;
                } else {
                    var cur = inputEl.value.trim();
                    inputEl.value = cur ? (cur + '\n' + formatted) : formatted;
                }
                updateWordCount();
                renderCardImagePanel();
                savePersistedData();
                showToast('Imported ' + items.length + ' cards!');
                return true;
            }
        });
    }

    function openBulkImport() {
        if (!bulkImportModal) initBulkImport();
        if (bulkImportModal) bulkImportModal.open();
    }

    // --- Presentation Engine ---
    function clearTimers() {
        clearInterval(state.timerId);
        state.timerId = null;
        clearTimeout(state.peekTimerId);
        state.peekTimerId = null;
    }

    function computeWordSizeClass(text) {
        var len = String(text || '').length;
        if (len > 26) return 'text-3xl sm:text-5xl';
        if (len > 15) return 'text-4xl sm:text-6xl';
        return 'text-5xl sm:text-7xl';
    }

    function updateStageChromeVisibility() {
        var isTimed = state.mode === 'timed';
        var isFlip = state.mode === 'flip';
        var isPeek = state.mode === 'peek';

        if ($('timer-container')) $('timer-container').classList.toggle('hidden', !isTimed);
        if ($('timedControls')) $('timedControls').classList.toggle('hidden', !isTimed);
        if ($('flipControls')) $('flipControls').classList.toggle('hidden', !isFlip);
        if ($('peekControls')) $('peekControls').classList.toggle('hidden', !isPeek);

        if ($('masteryPill')) {
            $('masteryPill').classList.toggle('hidden', !isFlip);
            $('masteryPill').classList.toggle('inline-flex', isFlip);
        }
        if ($('flashcardScene')) {
            $('flashcardScene').classList.toggle('is-interactive', isFlip || isPeek);
        }
        if ($('flipHintChip')) {
            $('flipHintChip').classList.toggle('hidden', !isFlip);
        }
    }

    function updateFlipCardDOM() {
        var card3d = $('flashcard3d');
        if (card3d) card3d.classList.toggle('is-flipped', state.isFlipped);

        var card = state.cards[state.currentIndex];
        var backTextEl = $('cardBackText');
        var backLabelEl = $('cardBackLabel');
        var backRefEl = $('cardBackFrontRef');
        if (card && backTextEl) {
            if (card.back) {
                backLabelEl.textContent = 'Meaning / Answer';
                backTextEl.textContent = card.back;
            } else {
                backLabelEl.textContent = 'Front Card';
                backTextEl.textContent = card.front;
            }
            if (backRefEl) backRefEl.textContent = card.back ? card.front : '';
        }

        if ($('gotItCount')) $('gotItCount').textContent = String(state.masteredSet.size);
        if ($('reviewCount')) $('reviewCount').textContent = String(state.reviewSet.size);
    }

    function updateGameUI() {
        var card = state.cards[state.currentIndex] || { front: '', back: '' };
        var wordEl = $('game-word');
        var progressBar = $('time-progress-bar');
        var phaseBadge = $('game-phase-badge');
        var countBadge = $('word-counter-badge');
        var timerDisplay = $('timer-display');
        var timerContainer = $('timer-container');
        var pauseOverlay = $('pause-overlay');
        var pauseBtn = $('pause-resume-btn');
        var frontImgEl = $('cardFrontImg');
        var inlineBackEl = $('timedInlineBack');
        var peekCurtain = $('peekCurtain');
        var flipTimedBtn = $('flipTimedBtn');

        updateStageChromeVisibility();

        if (countBadge) {
            countBadge.textContent = (state.currentIndex + 1) + ' / ' + state.cards.length;
        }

        var imgUrl = state.images[cardImageKey(card.front)] || '';

        if (state.mode === 'timed') {
            if (timerDisplay) timerDisplay.textContent = state.timeLeft;
            var totalTime = Math.max(1, state.isPrep ? state.prepTime : state.duration);
            var pct = Math.max(0, Math.min(100, (state.timeLeft / totalTime) * 100));
            if (progressBar) progressBar.style.width = pct + '%';

            if (state.isPrep) {
                if (progressBar) progressBar.className = 'h-full transition-all duration-1000 ease-linear bg-orange';
                if (phaseBadge) {
                    phaseBadge.textContent = 'GET READY';
                    phaseBadge.className = 'sticker bg-orange text-on-orange px-3 py-1 rounded-full text-xs uppercase';
                }
                if (wordEl) {
                    wordEl.className = 'word-display prep text-4xl sm:text-6xl font-black break-words leading-tight px-2';
                    wordEl.textContent = 'COMING UP...';
                }
                applyCardStageImage(frontImgEl, '');
                if (inlineBackEl) inlineBackEl.classList.add('hidden');
                if (flipTimedBtn) flipTimedBtn.classList.add('hidden');
            } else {
                if (phaseBadge) {
                    phaseBadge.textContent = 'ACTIVE';
                    phaseBadge.className = 'sticker bg-green text-on-green px-3 py-1 rounded-full text-xs uppercase';
                }
                if (state.timeLeft <= 5) {
                    if (progressBar) progressBar.className = 'h-full transition-all duration-1000 ease-linear bg-pink';
                    if (timerContainer) timerContainer.classList.add('animate-pulse');
                    if (timerDisplay) timerDisplay.classList.add('text-pink');
                } else if (state.timeLeft <= 10) {
                    if (progressBar) progressBar.className = 'h-full transition-all duration-1000 ease-linear bg-orange';
                    if (timerDisplay) timerDisplay.classList.remove('text-pink');
                    if (timerContainer) timerContainer.classList.remove('animate-pulse');
                } else {
                    if (progressBar) progressBar.className = 'h-full transition-all duration-1000 ease-linear bg-green';
                    if (timerDisplay) timerDisplay.classList.remove('text-pink');
                    if (timerContainer) timerContainer.classList.remove('animate-pulse');
                }

                if (wordEl) {
                    wordEl.className = 'word-display active font-black break-words leading-tight px-2 ' + computeWordSizeClass(card.front);
                    wordEl.textContent = card.front;
                }
                applyCardStageImage(frontImgEl, imgUrl);
                if (inlineBackEl) {
                    if (state.showBackInTimed && card.back) {
                        inlineBackEl.textContent = card.back;
                        inlineBackEl.classList.remove('hidden');
                    } else {
                        inlineBackEl.classList.add('hidden');
                    }
                }
                if (flipTimedBtn) flipTimedBtn.classList.toggle('hidden', !card.back);
            }

            if (pauseBtn) {
                if (state.isPaused) {
                    pauseBtn.innerHTML = '<span>Resume</span> <span class="text-[10px] opacity-80 font-mono">SPC</span>';
                    pauseBtn.className = 'btn-chunky bg-green text-on-green py-3 rounded-xl text-base flex items-center justify-center gap-2';
                } else {
                    pauseBtn.innerHTML = '<span>Pause</span> <span class="text-[10px] opacity-80 font-mono">SPC</span>';
                    pauseBtn.className = 'btn-chunky bg-blue text-on-blue py-3 rounded-xl text-base flex items-center justify-center gap-2';
                }
            }
            if (wordEl) wordEl.classList.toggle('paused', state.isPaused);
            if (progressBar) progressBar.classList.toggle('opacity-50', state.isPaused);
            if (pauseOverlay) pauseOverlay.classList.toggle('opacity-0', !state.isPaused);
            if (peekCurtain) peekCurtain.classList.add('hidden');
        } else if (state.mode === 'flip') {
            var deckPct = state.cards.length > 0 ? ((state.currentIndex + 1) / state.cards.length) * 100 : 100;
            if (progressBar) {
                progressBar.style.width = deckPct + '%';
                progressBar.className = 'h-full transition-all duration-300 bg-blue';
            }
            if (phaseBadge) {
                phaseBadge.textContent = state.isFlipped ? 'BACK SIDE' : 'FRONT SIDE';
                phaseBadge.className = state.isFlipped
                    ? 'sticker bg-pink text-on-pink px-3 py-1 rounded-full text-xs uppercase'
                    : 'sticker bg-blue text-on-blue px-3 py-1 rounded-full text-xs uppercase';
            }
            if (wordEl) {
                wordEl.className = 'word-display active font-black break-words leading-tight px-2 ' + computeWordSizeClass(card.front);
                wordEl.textContent = card.front;
            }
            applyCardStageImage(frontImgEl, imgUrl);
            if (inlineBackEl) inlineBackEl.classList.add('hidden');
            if (peekCurtain) peekCurtain.classList.add('hidden');
        } else if (state.mode === 'peek') {
            var peekPct = state.cards.length > 0 ? ((state.currentIndex + 1) / state.cards.length) * 100 : 100;
            if (progressBar) {
                progressBar.style.width = peekPct + '%';
                progressBar.className = state.isPeekHidden
                    ? 'h-full transition-all duration-300 bg-pink'
                    : 'h-full transition-all duration-300 bg-orange';
            }
            if (phaseBadge) {
                phaseBadge.textContent = state.isPeekHidden ? 'RECALL!' : 'QUICK PEEK';
                phaseBadge.className = state.isPeekHidden
                    ? 'sticker bg-pink text-on-pink px-3 py-1 rounded-full text-xs uppercase'
                    : 'sticker bg-orange text-on-orange px-3 py-1 rounded-full text-xs uppercase';
            }
            if (wordEl) {
                wordEl.className = 'word-display active font-black break-words leading-tight px-2 ' + computeWordSizeClass(card.front);
                wordEl.textContent = card.front;
            }
            applyCardStageImage(frontImgEl, imgUrl);
            if (inlineBackEl) inlineBackEl.classList.add('hidden');
            if (peekCurtain) peekCurtain.classList.toggle('hidden', !state.isPeekHidden);
            if ($('revealPeekLabel')) $('revealPeekLabel').textContent = state.isPeekHidden ? 'Reveal' : 'Hide';
        }

        updateFlipCardDOM();
        broadcastState();
    }

    function tick() {
        if (state.isPaused) return;
        state.timeLeft--;
        if (!state.isPrep && state.timeLeft <= 5 && state.timeLeft >= 0) {
            AudioEngine.play('tick');
        }
        updateGameUI();

        if (state.timeLeft < 0) {
            clearInterval(state.timerId);
            AudioEngine.play('ding');
            if (state.isPrep) startWord();
            else nextWord();
        }
    }

    function startWord() {
        state.isPrep = false;
        state.isFlipped = false;
        state.timeLeft = state.duration;
        if (state.autoSpeak) speakCurrentFront();
        state.timerId = setInterval(tick, 1000);
        updateGameUI();
    }

    function startPrep() {
        clearTimers();
        state.isPrep = true;
        state.isFlipped = false;
        state.timeLeft = state.prepTime;
        if (state.prepTime === 0) {
            startWord();
        } else {
            state.timerId = setInterval(tick, 1000);
            updateGameUI();
        }
    }

    function nextWord() {
        clearTimers();
        state.currentIndex++;
        if (state.currentIndex >= state.cards.length) {
            endGame();
        } else {
            startPrep();
        }
    }

    function loadFlipCard() {
        clearTimers();
        state.isFlipped = false;
        state.isPeekHidden = false;
        updateGameUI();
        if (state.autoSpeak) speakCurrentFront();
    }

    function flashCurrentPeek() {
        clearTimers();
        state.isFlipped = false;
        state.isPeekHidden = false;
        updateGameUI();
        if (state.autoSpeak) speakCurrentFront();
        state.peekTimerId = setTimeout(function () {
            state.isPeekHidden = true;
            AudioEngine.play('flip');
            updateGameUI();
        }, state.peekMs);
    }

    function togglePeekReveal() {
        if (state.mode !== 'peek') return;
        clearTimeout(state.peekTimerId);
        state.isPeekHidden = !state.isPeekHidden;
        AudioEngine.play('flip');
        updateGameUI();
        if (!state.isPeekHidden && state.autoSpeak) speakCurrentFront();
    }

    function toggleFlipCard() {
        if (state.mode === 'peek') {
            togglePeekReveal();
            return;
        }
        if (state.mode === 'timed' && state.isPrep) return;
        state.isFlipped = !state.isFlipped;
        AudioEngine.play('flip');
        updateGameUI();
    }

    function prevCard() {
        if (state.cards.length === 0) return;
        state.currentIndex = (state.currentIndex - 1 + state.cards.length) % state.cards.length;
        if (state.mode === 'flip') loadFlipCard();
        else if (state.mode === 'peek') flashCurrentPeek();
    }

    function nextCard() {
        if (state.cards.length === 0) return;
        if (state.currentIndex + 1 >= state.cards.length) {
            endGame();
            return;
        }
        state.currentIndex += 1;
        if (state.mode === 'flip') loadFlipCard();
        else if (state.mode === 'peek') flashCurrentPeek();
    }

    function markCard(kind) {
        if (state.mode !== 'flip') return;
        var idx = state.currentIndex;
        if (kind === 'got') {
            state.masteredSet.add(idx);
            state.reviewSet.delete(idx);
            AudioEngine.play('ding');
        } else {
            state.reviewSet.add(idx);
            state.masteredSet.delete(idx);
            AudioEngine.play('flip');
        }
        updateFlipCardDOM();
        nextCard();
    }

    function shuffleCardsArray(arr) {
        var copy = arr.slice();
        for (var i = copy.length - 1; i > 0; i--) {
            var j = Math.floor(Math.random() * (i + 1));
            var tmp = copy[i];
            copy[i] = copy[j];
            copy[j] = tmp;
        }
        return copy;
    }

    function startGame(explicitCards) {
        AudioEngine.init();
        clearTimers();

        var parsedCards = Array.isArray(explicitCards)
            ? explicitCards.slice()
            : parseCards(($('word-list-input') && $('word-list-input').value) || '');

        if (parsedCards.length === 0) {
            showToast('Please enter at least one word!');
            return;
        }

        state.shuffle = Boolean($('shuffleDeckToggle') && $('shuffleDeckToggle').checked);
        state.autoSpeak = Boolean($('autoSpeakToggle') && $('autoSpeakToggle').checked);
        state.showBackInTimed = Boolean($('timedShowBackToggle') && $('timedShowBackToggle').checked);
        state.peekMs = Number($('peek-duration-select') && $('peek-duration-select').value) || 1200;
        state.duration = Math.max(5, parseInt($('round-duration-input') && $('round-duration-input').value, 10) || 30);
        state.prepTime = Math.max(0, parseInt($('prep-time-input') && $('prep-time-input').value, 10) || 0);

        state.cards = state.shuffle && !Array.isArray(explicitCards)
            ? shuffleCardsArray(parsedCards)
            : parsedCards;
        state.words = state.cards.map(function (c) { return c.front; });
        state.currentIndex = 0;
        state.isPaused = false;
        state.isFlipped = false;
        state.isPeekHidden = false;
        state.masteredSet = new Set();
        state.reviewSet = new Set();

        saveLocalPrefs();
        savePersistedData();

        if ($('teacher-console')) $('teacher-console').classList.add('hidden');
        if ($('results-screen')) $('results-screen').classList.add('hidden');
        if ($('game-screen')) $('game-screen').classList.remove('hidden');
        if ($('setupNavBtn')) $('setupNavBtn').classList.remove('is-hidden');

        if (state.mode === 'timed') {
            startPrep();
        } else if (state.mode === 'flip') {
            loadFlipCard();
        } else {
            flashCurrentPeek();
        }

        broadcastState({ immediate: true });
        refreshIcons();
    }

    function togglePause() {
        if (state.mode !== 'timed') return;
        state.isPaused = !state.isPaused;
        updateGameUI();
    }

    function skipWord() {
        if (state.mode !== 'timed') return;
        if (state.isPaused) state.isPaused = false;
        AudioEngine.play('ding');
        nextWord();
    }

    function endGame() {
        clearTimers();
        if ($('game-screen')) $('game-screen').classList.add('hidden');
        if ($('results-screen')) $('results-screen').classList.remove('hidden');
        if ($('setupNavBtn')) $('setupNavBtn').classList.remove('is-hidden');

        var statsBar = $('resultsStatsBar');
        var practiceBtn = $('practiceMissedBtn');
        var hasReview = state.reviewSet.size > 0;

        if (statsBar) {
            if (state.mode === 'flip') {
                statsBar.innerHTML =
                    '<div class="p-3 rounded-xl bg-surface-muted border-2 border-line">' +
                        '<div class="font-heading text-2xl font-bold text-ink">' + state.cards.length + '</div>' +
                        '<div class="text-[10px] font-extrabold uppercase text-ink-muted">Total</div>' +
                    '</div>' +
                    '<div class="p-3 rounded-xl bg-surface-muted border-2 border-line">' +
                        '<div class="font-heading text-2xl font-bold text-green-ink">' + state.masteredSet.size + '</div>' +
                        '<div class="text-[10px] font-extrabold uppercase text-ink-muted">Got It</div>' +
                    '</div>' +
                    '<div class="p-3 rounded-xl bg-surface-muted border-2 border-line">' +
                        '<div class="font-heading text-2xl font-bold text-pink-ink">' + state.reviewSet.size + '</div>' +
                        '<div class="text-[10px] font-extrabold uppercase text-ink-muted">Review</div>' +
                    '</div>';
                statsBar.classList.remove('hidden');
            } else {
                statsBar.classList.add('hidden');
            }
        }
        if (practiceBtn) practiceBtn.classList.toggle('hidden', !hasReview);

        var finalList = $('final-synonym-list');
        if (finalList) {
            finalList.innerHTML = '';
            state.cards.forEach(function (card, idx) {
                var btn = document.createElement('button');
                btn.type = 'button';
                var isReview = state.reviewSet.has(idx);
                var isGot = state.masteredSet.has(idx);
                var toneCls = isReview
                    ? 'bg-pink text-on-pink'
                    : isGot
                        ? 'bg-green text-on-green'
                        : 'bg-card text-ink';
                btn.className = 'inline-flex items-center gap-1.5 border-2 border-line rounded-xl px-3 py-1.5 text-sm font-bold shadow-hard-xs hover:scale-105 transition-transform ' + toneCls;
                btn.innerHTML = '<i data-lucide="volume-2" class="w-3.5 h-3.5 opacity-75"></i><span>' + escapeHTML(card.front) + (card.back ? ' — ' + escapeHTML(card.back) : '') + '</span>';
                btn.onclick = function () { speakText(card.front); };
                finalList.appendChild(btn);
            });
            refreshIcons();
        }

        triggerConfetti();
        broadcastState({ immediate: true });
    }

    function practiceMissedCards() {
        var missed = [];
        state.reviewSet.forEach(function (idx) {
            if (state.cards[idx]) missed.push(state.cards[idx]);
        });
        if (missed.length === 0) return;
        startGame(missed);
    }

    function resetToConsole() {
        clearTimers();
        if ($('results-screen')) $('results-screen').classList.add('hidden');
        if ($('game-screen')) $('game-screen').classList.add('hidden');
        if ($('teacher-console')) $('teacher-console').classList.remove('hidden');
        if ($('setupNavBtn')) $('setupNavBtn').classList.add('is-hidden');
        broadcastState({ immediate: true });
    }

    // --- Broadcast Sync (Teacher <-> Student View) ---
    function broadcastState(options) {
        if (!bcFlash || IS_PLAYER_WINDOW) return;
        var now = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
        var minInterval = options && options.immediate ? 0 : 80;
        if (state.bcThrottle) clearTimeout(state.bcThrottle);
        var go = function () {
            state.bcLastTime = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
            performBroadcast();
        };
        if (now - state.bcLastTime >= minInterval) go();
        else state.bcThrottle = setTimeout(go, minInterval - (now - state.bcLastTime));
    }

    function broadcastFullState() {
        broadcastState({ immediate: true });
    }

    function performBroadcast() {
        var gameScreen = $('game-screen');
        var gameVisible = Boolean(gameScreen && !gameScreen.classList.contains('hidden'));
        var card = state.cards[state.currentIndex] || { front: '', back: '' };
        var imgUrl = state.images[cardImageKey(card.front)] || '';

        bcFlash.postMessage({
            type: 'state-update',
            gameVisible: gameVisible,
            mode: state.mode,
            isPrep: state.isPrep,
            isFlipped: state.isFlipped,
            isPeekHidden: state.isPeekHidden,
            showBackInTimed: state.showBackInTimed,
            frontText: card.front,
            backText: card.back,
            imageUrl: state.isPrep ? '' : imgUrl,
            wordText: ($('game-word') && $('game-word').textContent) || '',
            wordClassName: ($('game-word') && $('game-word').className) || '',
            timerText: ($('timer-display') && $('timer-display').textContent) || '',
            timerPct: ($('time-progress-bar') && $('time-progress-bar').style.width) || '100%',
            progressBarClass: ($('time-progress-bar') && $('time-progress-bar').className) || '',
            phaseBadgeText: ($('game-phase-badge') && $('game-phase-badge').textContent) || '',
            phaseBadgeClass: ($('game-phase-badge') && $('game-phase-badge').className) || '',
            countBadgeText: ($('word-counter-badge') && $('word-counter-badge').textContent) || '',
            isPaused: state.isPaused,
            isDark: document.documentElement.classList.contains('dark')
        });
    }

    function initStudentView() {
        document.title = 'Broadcast | Flashcards';
        ['btn-open-player', 'setupNavBtn', 'sfxToggleBtn', 'timedControls', 'flipControls', 'peekControls', 'speakCardBtn', 'speakBackBtn', 'flipHintChip'].forEach(function (id) {
            var el = $(id);
            if (el) el.classList.add('hidden');
        });
        if ($('player-toolbar')) $('player-toolbar').classList.remove('hidden');
        if ($('teacher-console')) $('teacher-console').classList.add('hidden');
        if ($('results-screen')) $('results-screen').classList.add('hidden');

        if (bcFlash) {
            bcFlash.onmessage = function (evt) {
                var data = evt && evt.data;
                if (!data || data.type !== 'state-update') return;
                if (state.playerRetryInterval) {
                    clearInterval(state.playerRetryInterval);
                    state.playerRetryInterval = null;
                }
                if (typeof data.isDark === 'boolean') {
                    document.documentElement.classList.toggle('dark', data.isDark);
                    syncThemeIcon();
                }

                if (data.gameVisible) {
                    if ($('teacher-console')) $('teacher-console').classList.add('hidden');
                    if ($('results-screen')) $('results-screen').classList.add('hidden');
                    if ($('game-screen')) $('game-screen').classList.remove('hidden');

                    if ($('timer-container')) $('timer-container').classList.toggle('hidden', data.mode !== 'timed');
                    if ($('game-word')) {
                        $('game-word').textContent = data.wordText || '';
                        $('game-word').className = data.wordClassName || 'word-display active text-5xl sm:text-7xl font-black';
                    }
                    if ($('timer-display')) $('timer-display').textContent = data.timerText || '';
                    if ($('time-progress-bar')) {
                        $('time-progress-bar').style.width = data.timerPct || '100%';
                        $('time-progress-bar').className = data.progressBarClass || 'h-full bg-green';
                    }
                    if ($('game-phase-badge')) {
                        $('game-phase-badge').textContent = data.phaseBadgeText || '';
                        $('game-phase-badge').className = data.phaseBadgeClass || 'sticker bg-green text-on-green px-3 py-1 rounded-full text-xs uppercase';
                    }
                    if ($('word-counter-badge')) $('word-counter-badge').textContent = data.countBadgeText || '';
                    if ($('pause-overlay')) $('pause-overlay').classList.toggle('opacity-0', !data.isPaused);
                    if ($('flashcard3d')) $('flashcard3d').classList.toggle('is-flipped', Boolean(data.isFlipped));
                    if ($('cardBackText')) $('cardBackText').textContent = data.backText || data.frontText || '—';
                    if ($('cardBackFrontRef')) $('cardBackFrontRef').textContent = data.backText ? (data.frontText || '') : '';
                    if ($('peekCurtain')) $('peekCurtain').classList.toggle('hidden', !data.isPeekHidden);
                    applyCardStageImage($('cardFrontImg'), data.imageUrl || '');

                    var inlineBack = $('timedInlineBack');
                    if (inlineBack) {
                        if (data.mode === 'timed' && !data.isPrep && data.showBackInTimed && data.backText) {
                            inlineBack.textContent = data.backText;
                            inlineBack.classList.remove('hidden');
                        } else {
                            inlineBack.classList.add('hidden');
                        }
                    }
                } else if ($('game-screen')) {
                    $('game-screen').classList.add('hidden');
                }

                var sd = $('student-info-display');
                if (sd) sd.textContent = data.gameVisible ? (data.countBadgeText || 'Live') : 'Waiting...';
            };

            var ping = function () { bcFlash.postMessage({ type: 'player-ready' }); };
            ping();
            state.playerRetryInterval = setInterval(ping, 2000);
        }
        refreshIcons();
    }

    // --- Keyboard & Event Binding ---
    function isAnyOverlayOpen() {
        return Boolean(document.querySelector(
            '.kk-import-overlay.open, .kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open, #kk-media-url-modal'
        ));
    }

    function bindEvents() {
        $('start-game-btn')?.addEventListener('click', function () { startGame(); });
        $('pause-resume-btn')?.addEventListener('click', togglePause);
        $('timer-container')?.addEventListener('click', togglePause);
        $('skip-word-btn')?.addEventListener('click', skipWord);
        $('restart-game-btn')?.addEventListener('click', resetToConsole);
        $('replay-same-btn')?.addEventListener('click', function () { startGame(state.cards); });
        $('abort-btn')?.addEventListener('click', endGame);
        $('theme-toggle-btn')?.addEventListener('click', toggleTheme);

        $('flashcardScene')?.addEventListener('click', function () {
            if (IS_PLAYER_WINDOW) return;
            if (state.mode === 'flip' || state.mode === 'peek') toggleFlipCard();
        });

        $('word-list-input')?.addEventListener('input', function () {
            updateWordCount();
            renderCardImagePanel();
            savePersistedData();
        });
        $('round-duration-input')?.addEventListener('input', savePersistedData);
        $('prep-time-input')?.addEventListener('input', savePersistedData);
        $('peek-duration-select')?.addEventListener('change', function (e) {
            state.peekMs = Number(e.target.value) || 1200;
            saveLocalPrefs();
            savePersistedData();
        });
        $('shuffleDeckToggle')?.addEventListener('change', saveLocalPrefs);
        $('autoSpeakToggle')?.addEventListener('change', saveLocalPrefs);
        $('timedShowBackToggle')?.addEventListener('change', saveLocalPrefs);

        $('btn-open-player')?.addEventListener('click', function () {
            if (window.KlassKitStudentView) {
                window.KlassKitStudentView.broadcast({
                    appId: 'word-flashcard',
                    appTitle: 'Word Flashcards',
                    url: window.location.href
                });
                return;
            }
            window.open(window.location.pathname + '?player=1', 'flash-student', 'width=1280,height=800,menubar=no,toolbar=no,location=no,status=no');
        });

        document.addEventListener('fullscreenchange', syncFullscreenUI);
        window.addEventListener('klasskit:theme-change', syncThemeIcon);

        document.addEventListener('keydown', function (e) {
            if (isAnyOverlayOpen()) return;
            var activeEl = document.activeElement;
            var tag = activeEl && activeEl.tagName ? activeEl.tagName.toUpperCase() : '';
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (activeEl && activeEl.isContentEditable)) {
                return;
            }

            if (e.key === 'Escape' && state.isFullscreenFallback) {
                toggleFullscreen();
                return;
            }
            if (String(e.key || '').toUpperCase() === 'F') {
                e.preventDefault();
                toggleFullscreen();
                return;
            }

            if (IS_PLAYER_WINDOW) return;
            if (!$('game-screen') || $('game-screen').classList.contains('hidden')) return;

            if (e.code === 'Space') {
                e.preventDefault();
                if (state.mode === 'timed') togglePause();
                else toggleFlipCard();
            } else if (e.code === 'ArrowRight') {
                e.preventDefault();
                if (state.mode === 'timed') skipWord();
                else nextCard();
            } else if (e.code === 'ArrowLeft') {
                e.preventDefault();
                if (state.mode === 'flip' || state.mode === 'peek') prevCard();
            } else if (e.key === '1' && state.mode === 'flip') {
                markCard('review');
            } else if (e.key === '2' && state.mode === 'flip') {
                markCard('got');
            } else if (String(e.key || '').toUpperCase() === 'R' && state.mode === 'peek') {
                flashCurrentPeek();
            }
        });
    }

    async function initSets() {
        if (!window.KlassKitSets || typeof window.KlassKitSets.create !== 'function') {
            updateWordCount();
            return;
        }
        setsLib = window.KlassKitSets.create({
            id: 'word-flashcard',
            appId: 'word-flashcard',
            title: 'Saved Word Sets',
            accentColor: 'blue',
            unitLabel: 'word set',
            unitLabelPlural: 'word sets',
            untitledLabel: 'Untitled Word Set',
            unsavedSessionLabel: 'Unsaved Words',
            mountBar: '#sets-library-slot',
            enableCtrlS: true,
            storageKey: 'kk_word_flashcard_ws',
            libraryKey: 'kk_word_flashcard_sets',
            metaKey: 'kk_word_flashcard_meta',
            cloudToolKey: 'word_flashcard',
            useToolSetsTable: true,
            hydrateCloudSet: function (s) {
                var c = String((s && (s.content != null ? s.content : s.words)) || '');
                return Object.assign({}, s, {
                    content: c,
                    words: c,
                    images: normalizeImagesMap(s && s.images)
                });
            },
            onToast: function (msg) { showToast(msg); },
            getWorkspace: getFlashcardWorkspace,
            serializeSet: function (ws) {
                return {
                    content: String(ws.words || ''),
                    words: String(ws.words || ''),
                    duration: Number(ws.duration) || 30,
                    prep: Number(ws.prep) || 5,
                    mode: ws.mode || 'timed',
                    peekMs: Number(ws.peekMs) || 1200,
                    images: normalizeImagesMap(ws.images)
                };
            },
            deserializeSet: function (rec) {
                return {
                    words: String(rec.content != null ? rec.content : (rec.words || '')),
                    duration: rec.duration !== undefined ? Number(rec.duration) : (Number($('round-duration-input') && $('round-duration-input').value) || 30),
                    prep: rec.prep !== undefined ? Number(rec.prep) : (Number($('prep-time-input') && $('prep-time-input').value) || 5),
                    mode: rec.mode || state.mode,
                    peekMs: rec.peekMs || state.peekMs,
                    images: normalizeImagesMap(rec.images)
                };
            },
            getSetMeta: function (s) {
                var raw = String((s && (s.content != null ? s.content : s.words)) || '');
                var count = parseCards(raw).length;
                return count + (count === 1 ? ' card' : ' cards');
            },
            isWorkspacePristine: function (ws) {
                var raw = String((ws && ws.words) || '').trim();
                return !raw || raw === PRESETS.academic_verbs.words;
            },
            applyWorkspace: applyFlashcardWorkspace,
            createBlankWorkspace: async function () {
                isHydrating = true;
                try {
                    if ($('word-list-input')) $('word-list-input').value = '';
                    state.images = {};
                    updateWordCount();
                    renderCardImagePanel();
                } finally {
                    isHydrating = false;
                }
            },
            legacyImport: async function () {
                var res = await Promise.all([
                    dbGet(STORAGE_KEYS.WORDS),
                    dbGet(STORAGE_KEYS.DURATION),
                    dbGet(STORAGE_KEYS.PREP),
                    getAllWordSets()
                ]);
                var words = res[0], dur = res[1], prep = res[2], wordSets = res[3];
                var sets = (Array.isArray(wordSets) ? wordSets : []).map(function (s, idx) {
                    return {
                        id: s.id !== undefined ? ('legacy_wf_' + s.id) : ('legacy_wf_idx_' + idx),
                        title: s.name || 'Untitled Word Set',
                        name: s.name || 'Untitled Word Set',
                        content: String(s.content || ''),
                        words: String(s.content || ''),
                        createdAt: s.createdAt || Date.now(),
                        updated: s.createdAt || Date.now(),
                        updatedAt: s.createdAt || Date.now()
                    };
                });
                var hasLegacyWs = Boolean(words || dur || prep);
                return {
                    sets: sets,
                    workspace: hasLegacyWs ? {
                        words: words || '',
                        duration: Number(dur) || 30,
                        prep: Number(prep) || 5,
                        updatedAt: Date.now()
                    } : null
                };
            },
            parseCloudPayload: function (raw) {
                if (!raw || typeof raw !== 'object') return {};
                if (Array.isArray(raw.sets) || raw.workspace || raw.meta || raw.deletedIds) {
                    return {
                        workspace: raw.workspace,
                        sets: Array.isArray(raw.sets) ? raw.sets : [],
                        meta: raw.meta,
                        deletedIds: raw.deletedIds
                    };
                }
                var legacySets = Array.isArray(raw.wordSets) ? raw.wordSets.map(function (s, i) {
                    return {
                        id: s.id !== undefined ? s.id : ('cloud_wf_' + i),
                        title: s.name || s.title || 'Untitled Word Set',
                        name: s.name || s.title || 'Untitled Word Set',
                        content: String(s.content != null ? s.content : (s.words || '')),
                        words: String(s.content != null ? s.content : (s.words || '')),
                        createdAt: s.createdAt || Date.now(),
                        updated: s.updatedAt || s.createdAt || Date.now(),
                        updatedAt: s.updatedAt || s.createdAt || Date.now()
                    };
                }) : [];
                var hasWords = raw.words !== undefined || raw.duration !== undefined || raw.prep !== undefined;
                return {
                    workspace: hasWords ? {
                        words: String(raw.words || ''),
                        duration: Number(raw.duration) || 30,
                        prep: Number(raw.prep) || 5,
                        updatedAt: 0
                    } : null,
                    sets: legacySets,
                    deletedIds: raw.deletedIds
                };
            },
            buildCloudPayload: function (arg) {
                var ws = arg.workspace;
                var sets = arg.sets;
                var meta = arg.meta;
                var deletedIds = arg.deletedIds;
                var useToolSetsTable = arg.useToolSetsTable;
                if (useToolSetsTable) {
                    return {
                        workspace: ws,
                        meta: meta,
                        deletedIds: deletedIds,
                        words: String((ws && ws.words) || ''),
                        duration: String(ws && ws.duration != null ? ws.duration : 30),
                        prep: String(ws && ws.prep != null ? ws.prep : 5)
                    };
                }
                return {
                    workspace: ws,
                    sets: sets,
                    meta: meta,
                    deletedIds: deletedIds,
                    words: String((ws && ws.words) || ''),
                    duration: String(ws && ws.duration != null ? ws.duration : 30),
                    prep: String(ws && ws.prep != null ? ws.prep : 5),
                    wordSets: (sets || []).map(function (s) {
                        return {
                            id: s.id,
                            name: s.title || s.name || 'Untitled Word Set',
                            content: String(s.content != null ? s.content : (s.words || '')),
                            createdAt: s.createdAt || Date.now()
                        };
                    })
                };
            }
        });

        isHydrating = true;
        try {
            var boot = setsLib.initLocal();
            if (boot && boot.workspace) {
                await applyFlashcardWorkspace(boot.workspace);
            } else {
                if ($('word-list-input') && !$('word-list-input').value.trim()) {
                    $('word-list-input').value = PRESETS.academic_verbs.words;
                }
                updateWordCount();
            }
            setsLib.renderBar();
            await setsLib.runLegacyImport();
            await setsLib.syncFromCloud();
        } finally {
            isHydrating = false;
        }
    }

    async function init() {
        loadLocalPrefs();
        syncThemeIcon();
        syncSfxUI();
        syncModeUI();
        bindEvents();

        if ($('shuffleDeckToggle')) $('shuffleDeckToggle').checked = state.shuffle;
        if ($('autoSpeakToggle')) $('autoSpeakToggle').checked = state.autoSpeak;
        if ($('timedShowBackToggle')) $('timedShowBackToggle').checked = state.showBackInTimed;
        if ($('peek-duration-select')) $('peek-duration-select').value = String(state.peekMs);

        if (IS_PLAYER_WINDOW) {
            initStudentView();
            return;
        }

        if (typeof window.requireAuth === 'function') {
            await window.requireAuth();
        }

        initPresets();
        bindCardImagePanelEvents();

        if (bcFlash) {
            bcFlash.onmessage = function (evt) {
                if (evt && evt.data && evt.data.type === 'player-ready') broadcastFullState();
            };
        }

        await initSets();
        renderCardImagePanel();
        refreshIcons();
    }

    window.App = {
        init: init,
        setMode: setMode,
        startGame: startGame,
        togglePause: togglePause,
        skipWord: skipWord,
        endGame: endGame,
        resetToConsole: resetToConsole,
        toggleFlipCard: toggleFlipCard,
        markCard: markCard,
        prevCard: prevCard,
        nextCard: nextCard,
        flashCurrentPeek: flashCurrentPeek,
        togglePeekReveal: togglePeekReveal,
        speakCurrentFront: speakCurrentFront,
        speakCurrentBack: speakCurrentBack,
        practiceMissedCards: practiceMissedCards,
        openBulkImport: openBulkImport,
        toggleSfx: toggleSfx,
        toggleFullscreen: toggleFullscreen,
        toggleTheme: toggleTheme,
        _getState: function () { return state; }
    };

    document.addEventListener('DOMContentLoaded', function () {
        init();
    });
})();
