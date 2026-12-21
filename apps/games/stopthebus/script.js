/* ============================================
   STOP THE BUS - High-Speed Vocabulary Race
   KlassKit Modernized Modular Script
   ============================================ */

(function () {
    'use strict';

    var LOCAL_KEY = 'kk_stopbus_v3';
    var THEME_KEY = 'theme_stop-the-bus';
    var PREFS_KEY = 'kk_stop_the_bus_prefs_v2';

    var FULL_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    var ESL_ALPHABET = 'ABCDEFGHIJKLMNOPRSTUVWY'.split('');
    var KIDS_ALPHABET = 'ABCDEFGHIKLMNOPRSTUVW'.split('');

    var DEFAULT_CATEGORIES = ["Boy's Name", "Girl's Name", 'Animal', 'Food/Drink', 'Country/City', 'Object'];

    var CATEGORY_PRESETS = [
        { id: 'classic', label: 'Classic ESL', cats: DEFAULT_CATEGORIES.slice() },
        { id: 'kids', label: 'Kids A1', cats: ['Animal', 'Color', 'Food', 'Toy', 'Body Part', 'Action Verb'] },
        { id: 'travel', label: 'Travel & World', cats: ['Country', 'City', 'Transport', 'Landmark', 'Weather', 'Clothing'] },
        { id: 'grammar', label: 'Parts of Speech', cats: ['Noun', 'Action Verb', 'Adjective', 'Adverb', 'Food Noun', 'Plural Noun'] },
        { id: 'pop', label: 'Pop Culture', cats: ['Movie/Show', 'Song/Artist', 'Sport', 'Brand', 'Video Game', 'Famous Person'] },
        { id: 'ielts', label: 'Academic / IELTS', cats: ['Technology', 'Environment', 'Job/Career', 'Academic Verb', 'Adjective', 'Invention'] }
    ];

    var ACCENTS = [
        'bg-pink text-on-pink',
        'bg-orange text-on-orange',
        'bg-green text-on-green',
        'bg-blue text-on-blue'
    ];
    var TOP_BAR_ACCENTS = ['bg-pink', 'bg-orange', 'bg-green', 'bg-blue'];

    var setsLib = null;
    var bulkImportModal = null;
    var isHydrating = false;

    var state = {
        categories: DEFAULT_CATEGORIES.slice(),
        scores: [0, 0, 0, 0],
        teamNames: ['Team 1', 'Team 2', 'Team 3', 'Team 4'],
        usedLetters: [],
        allowedLetters: ESL_ALPHABET.slice(),
        draftAllowedLetters: ESL_ALPHABET.slice(),
        checkedCategories: {},
        currentLetter: '?',
        roundNumber: 1,
        roundPointsEarned: [0, 0, 0, 0],
        isSpinning: false,
        timerInterval: null,
        timerRunning: false,
        timerSecondsDefault: 60,
        lastWarnSecond: null,
        autoStartTimer: false,
        sfxEnabled: true,
        isFullscreenFallback: false,
        audioCtx: null,
        toastTimer: null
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
        if (typeof window.confetti !== 'function') return;
        try {
            window.confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
        } catch (e) {}
    }

    // --- Web Audio SFX ---
    var Sfx = {
        getCtx: function () {
            if (state.audioCtx) return state.audioCtx;
            var Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return null;
            try {
                state.audioCtx = new Ctx();
                return state.audioCtx;
            } catch (e) { return null; }
        },
        play: function (kind) {
            if (!state.sfxEnabled) return;
            var ctx = this.getCtx();
            if (!ctx) return;
            try {
                if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
                    ctx.resume().catch(function () {});
                }
                var now = ctx.currentTime;
                var map = {
                    click: [{ f: 520, d: 0.05, delay: 0, wave: 'triangle', v: 0.07 }],
                    tick: [{ f: 740, d: 0.03, delay: 0, wave: 'square', v: 0.04 }],
                    lock: [{ f: 523.25, d: 0.1, delay: 0, wave: 'triangle', v: 0.12 }, { f: 783.99, d: 0.18, delay: 0.08, wave: 'triangle', v: 0.13 }],
                    warn: [{ f: 880, d: 0.08, delay: 0, wave: 'sine', v: 0.09 }],
                    point: [{ f: 659.25, d: 0.08, delay: 0, wave: 'triangle', v: 0.1 }, { f: 987.77, d: 0.12, delay: 0.06, wave: 'triangle', v: 0.11 }],
                    buzzer: [
                        { f: 440, d: 0.18, delay: 0, wave: 'sawtooth', v: 0.12 },
                        { f: 311.13, d: 0.18, delay: 0, wave: 'square', v: 0.08 },
                        { f: 587.33, d: 0.3, delay: 0.14, wave: 'triangle', v: 0.14 }
                    ]
                };
                (map[kind] || map.click).forEach(function (n) {
                    var osc = ctx.createOscillator();
                    var gain = ctx.createGain();
                    osc.type = n.wave;
                    osc.frequency.setValueAtTime(n.f, now + n.delay);
                    gain.gain.setValueAtTime(0.001, now + n.delay);
                    gain.gain.exponentialRampToValueAtTime(n.v, now + n.delay + 0.01);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + n.delay + n.d);
                    osc.connect(gain).connect(ctx.destination);
                    osc.start(now + n.delay);
                    osc.stop(now + n.delay + n.d + 0.02);
                });
            } catch (e) {}
        }
    };

    // --- Persistence & Prefs ---
    function loadPrefs() {
        try {
            var raw = localStorage.getItem(PREFS_KEY);
            if (!raw) return;
            var p = JSON.parse(raw);
            if (p && typeof p === 'object') {
                if (typeof p.sfxEnabled === 'boolean') state.sfxEnabled = p.sfxEnabled;
                if (typeof p.autoStartTimer === 'boolean') state.autoStartTimer = p.autoStartTimer;
                if (typeof p.timerSecondsDefault === 'number') state.timerSecondsDefault = p.timerSecondsDefault;
                if (Array.isArray(p.allowedLetters) && p.allowedLetters.length > 0) {
                    state.allowedLetters = p.allowedLetters.filter(function (c) { return FULL_ALPHABET.indexOf(c) !== -1; });
                }
            }
        } catch (e) {}
    }

    function savePrefs() {
        try {
            localStorage.setItem(PREFS_KEY, JSON.stringify({
                sfxEnabled: state.sfxEnabled,
                autoStartTimer: state.autoStartTimer,
                timerSecondsDefault: state.timerSecondsDefault,
                allowedLetters: state.allowedLetters
            }));
        } catch (e) {}
    }

    function save() {
        var payload = {
            categories: state.categories,
            scores: state.scores,
            teamNames: state.teamNames,
            usedLetters: state.usedLetters,
            allowedLetters: state.allowedLetters
        };
        try {
            localStorage.setItem(LOCAL_KEY, JSON.stringify(payload));
        } catch (e) {}
        if (!isHydrating && setsLib) {
            setsLib.markDirty();
        } else if (typeof window.saveProgress === 'function') {
            window.saveProgress('stop_the_bus', payload);
        }
        broadcastStopBus();
    }

    function getWorkspace() {
        var modal = $('modal-setup');
        var cats = modal && modal.classList.contains('open') && $('setup-cats')
            ? $('setup-cats').value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean)
            : state.categories.slice();
        var allowed = modal && modal.classList.contains('open')
            ? state.draftAllowedLetters.slice()
            : state.allowedLetters.slice();
        return {
            categories: cats,
            allowedLetters: allowed.length > 0 ? allowed : ESL_ALPHABET.slice()
        };
    }

    function applyWorkspace(ws) {
        if (!ws || typeof ws !== 'object') return;
        isHydrating = true;
        try {
            if (Array.isArray(ws.categories) && ws.categories.length > 0) {
                state.categories = ws.categories.map(function (s) { return String(s || '').trim(); }).filter(Boolean);
            }
            if (Array.isArray(ws.allowedLetters) && ws.allowedLetters.length > 0) {
                state.allowedLetters = ws.allowedLetters.filter(function (c) { return FULL_ALPHABET.indexOf(c) !== -1; });
                state.draftAllowedLetters = state.allowedLetters.slice();
            }
            state.checkedCategories = {};
            if ($('setup-cats')) $('setup-cats').value = state.categories.join('\n');
            renderAll();
            renderAlphabetFilter();
        } finally {
            isHydrating = false;
        }
    }

    async function initSetsLibrary() {
        if (!window.KlassKitSets || typeof window.KlassKitSets.create !== 'function') return;
        setsLib = window.KlassKitSets.create({
            id: 'stop-the-bus',
            appId: 'stop-the-bus',
            title: 'Saved Category Packs',
            accentColor: 'blue',
            unitLabel: 'pack',
            unitLabelPlural: 'packs',
            untitledLabel: 'Untitled Pack',
            unsavedSessionLabel: 'Unsaved Categories',
            mountBar: '#sets-library-slot',
            inlineLibrary: true,
            enableCtrlS: true,
            storageKey: 'kk_stop_the_bus_ws',
            libraryKey: 'kk_stop_the_bus_sets',
            metaKey: 'kk_stop_the_bus_meta',
            cloudToolKey: 'stop_the_bus',
            useToolSetsTable: true,
            getWorkspace: getWorkspace,
            serializeSet: function (ws) {
                return {
                    categories: Array.isArray(ws.categories) ? ws.categories : DEFAULT_CATEGORIES.slice(),
                    allowedLetters: Array.isArray(ws.allowedLetters) ? ws.allowedLetters : ESL_ALPHABET.slice()
                };
            },
            deserializeSet: function (rec) {
                return {
                    categories: Array.isArray(rec.categories) ? rec.categories : DEFAULT_CATEGORIES.slice(),
                    allowedLetters: Array.isArray(rec.allowedLetters) ? rec.allowedLetters : ESL_ALPHABET.slice()
                };
            },
            getSetMeta: function (rec) {
                var c = Array.isArray(rec.categories) ? rec.categories.length : 0;
                return c + (c === 1 ? ' category' : ' categories');
            },
            isWorkspacePristine: function (ws) {
                return !ws || !Array.isArray(ws.categories) ||
                    JSON.stringify(ws.categories) === JSON.stringify(DEFAULT_CATEGORIES);
            },
            applyWorkspace: applyWorkspace,
            createBlankWorkspace: function () {
                applyWorkspace({ categories: DEFAULT_CATEGORIES.slice(), allowedLetters: ESL_ALPHABET.slice() });
            },
            legacyImport: function (ctx) {
                if (ctx && ctx.currentWorkspace) return null;
                return { workspace: getWorkspace() };
            },
            parseCloudPayload: function (raw) {
                if (!raw || typeof raw !== 'object') return {};
                return {
                    workspace: raw.workspace || (Array.isArray(raw.categories) ? {
                        categories: raw.categories,
                        allowedLetters: raw.allowedLetters || ESL_ALPHABET.slice()
                    } : null),
                    sets: raw.sets,
                    meta: raw.meta,
                    deletedIds: raw.deletedIds
                };
            },
            buildCloudPayload: function (arg) {
                var base = {
                    categories: state.categories,
                    scores: state.scores,
                    teamNames: state.teamNames,
                    usedLetters: state.usedLetters,
                    allowedLetters: state.allowedLetters,
                    workspace: arg.workspace,
                    meta: arg.meta,
                    deletedIds: arg.deletedIds
                };
                if (!arg.useToolSetsTable) base.sets = arg.sets;
                return base;
            }
        });

        isHydrating = true;
        try {
            var boot = setsLib.initLocal();
            if (boot && boot.workspace) applyWorkspace(boot.workspace);
            setsLib.renderBar();
            await setsLib.runLegacyImport();
            await setsLib.syncFromCloud();
        } finally {
            isHydrating = false;
        }
    }

    // --- Theme, Fullscreen & Audio UI ---
    function syncThemeIcon() {
        var isDark = document.documentElement.classList.contains('dark');
        setSlotIcon('themeToggleIconSlot', isDark ? 'sun' : 'moon', 'w-4 h-4');
    }

    function toggleTheme() {
        var isDark = !document.documentElement.classList.contains('dark');
        document.documentElement.classList.toggle('dark', isDark);
        try { localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light'); } catch (e) {}
        if (window.KlassKitTheme && typeof window.KlassKitTheme.applyMode === 'function') {
            window.KlassKitTheme.applyMode(isDark);
        }
        syncThemeIcon();
        save();
    }

    function syncSfxUI() {
        setSlotIcon('sfxIconSlot', state.sfxEnabled ? 'volume-2' : 'volume-x', state.sfxEnabled ? 'w-4 h-4 text-green-ink' : 'w-4 h-4 text-ink-muted');
    }

    function toggleSfx() {
        state.sfxEnabled = !state.sfxEnabled;
        syncSfxUI();
        savePrefs();
        if (state.sfxEnabled) Sfx.play('click');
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
            root.requestFullscreen().then(syncFullscreenUI).catch(function () {
                state.isFullscreenFallback = true;
                syncFullscreenUI();
            });
        } else {
            state.isFullscreenFallback = true;
            syncFullscreenUI();
        }
    }

    function toggleAutoStartTimer() {
        var el = $('autoStartTimerToggle');
        state.autoStartTimer = Boolean(el && el.checked);
        savePrefs();
    }

    // --- Core Game Mechanics ---
    async function spin() {
        if (state.isSpinning) return;
        var available = state.allowedLetters.filter(function (c) { return state.usedLetters.indexOf(c) === -1; });
        if (available.length === 0) {
            if (typeof window.showAlertModal === 'function') {
                await window.showAlertModal('All allowed letters have been used! Click Reset or tap a letter in Used Letters to restore it.', {
                    title: 'All Letters Used',
                    icon: 'info',
                    iconColor: 'blue'
                });
            } else {
                showToast('All allowed letters used! Click Reset.', 'info');
            }
            return;
        }

        state.isSpinning = true;
        state.checkedCategories = {};
        renderCategories();

        var spinBtn = $('spin-btn');
        var letterEl = $('letter-char');
        var containerEl = $('letter-container');
        if (spinBtn) {
            spinBtn.disabled = true;
            if ($('spinBtnLabel')) $('spinBtnLabel').textContent = 'SPINNING...';
        }
        if (letterEl) letterEl.classList.remove('tumbler-locked');
        if (containerEl) containerEl.classList.add('scale-95');

        var speed = 45;
        var counter = 0;
        var minSpins = 16;
        var targetChar = available[Math.floor(Math.random() * available.length)];

        var step = function () {
            if (letterEl) {
                letterEl.textContent = state.allowedLetters[Math.floor(Math.random() * state.allowedLetters.length)] || targetChar;
                letterEl.classList.add('blur-motion');
            }
            Sfx.play('tick');
            counter++;
            if (counter > minSpins) speed += 22;
            if (counter > minSpins + 8) speed += 45;

            if (speed < 340) {
                setTimeout(step, speed);
            } else {
                finalizeSpin(targetChar);
            }
        };
        step();
    }

    function finalizeSpin(char) {
        state.isSpinning = false;
        state.currentLetter = char;
        state.usedLetters.push(char);
        state.roundNumber = state.usedLetters.length;
        state.roundPointsEarned = state.scores.map(function () { return 0; });
        save();

        var letterEl = $('letter-char');
        var containerEl = $('letter-container');
        var spinBtn = $('spin-btn');

        if (letterEl) {
            letterEl.textContent = char;
            letterEl.classList.remove('blur-motion');
            void letterEl.offsetWidth;
            letterEl.classList.add('tumbler-locked');
        }
        if (containerEl) containerEl.classList.remove('scale-95');
        if (spinBtn) {
            spinBtn.disabled = false;
            if ($('spinBtnLabel')) $('spinBtnLabel').textContent = 'SPIN AGAIN';
        }

        Sfx.play('lock');
        renderHistory();
        updateLettersMeta();

        if (state.autoStartTimer) {
            startCustomTimer();
        }
    }

    function restoreUsedLetter(char) {
        var idx = state.usedLetters.indexOf(char);
        if (idx === -1) return;
        state.usedLetters.splice(idx, 1);
        save();
        renderHistory();
        updateLettersMeta();
        showToast('Restored letter "' + char + '" to pool', 'rotate-ccw');
    }

    function startTimer(seconds) {
        clearInterval(state.timerInterval);
        state.timerRunning = true;
        state.lastWarnSecond = null;

        var end = Date.now() + seconds * 1000;
        var bar = $('timer-bar');
        var disp = $('timer-display');
        if (bar) {
            bar.style.transition = 'none';
            bar.style.width = '100%';
            bar.className = 'h-full w-full origin-left bg-blue';
            void bar.offsetWidth;
            bar.style.transition = 'width ' + seconds + 's linear';
            bar.style.width = '0%';
        }

        state.timerInterval = setInterval(function () {
            var remaining = Math.ceil((end - Date.now()) / 1000);
            if (remaining >= 0) {
                var mins = String(Math.floor(remaining / 60)).padStart(2, '0');
                var secs = String(remaining % 60).padStart(2, '0');
                if (disp) disp.textContent = mins + ':' + secs;
                var pct = remaining / seconds;
                if (bar) {
                    if (pct <= 0.2) bar.className = 'h-full w-full origin-left bg-pink';
                    else if (pct <= 0.5) bar.className = 'h-full w-full origin-left bg-orange';
                }
                if (remaining <= 5 && remaining > 0 && state.lastWarnSecond !== remaining) {
                    state.lastWarnSecond = remaining;
                    Sfx.play('warn');
                }
            } else {
                stopTimer();
                if (disp) disp.textContent = '00:00';
                Sfx.play('buzzer');
                var wrap = $('timerBarWrap');
                if (wrap) {
                    wrap.classList.add('animate-shake');
                    setTimeout(function () { wrap.classList.remove('animate-shake'); }, 500);
                }
            }
        }, 120);
    }

    function stopTimer() {
        clearInterval(state.timerInterval);
        state.timerRunning = false;
        var bar = $('timer-bar');
        if (bar && bar.parentElement) {
            var width = bar.getBoundingClientRect().width;
            var parentWidth = bar.parentElement.getBoundingClientRect().width || 1;
            bar.style.width = ((width / parentWidth) * 100) + '%';
            bar.style.transition = 'none';
        }
    }

    function updateSliderDisplay(val) {
        state.timerSecondsDefault = Number(val) || 60;
        if ($('custom-timer-val')) $('custom-timer-val').textContent = val + 's';
        savePrefs();
    }

    function startCustomTimer() {
        var slider = $('custom-timer-slider');
        var seconds = Number(slider && slider.value) || state.timerSecondsDefault || 60;
        startTimer(seconds);
    }

    // --- STOP THE BUS! Buzzer & Round Scorer ---
    function triggerStopTheBus() {
        stopTimer();
        Sfx.play('buzzer');
        var card = $('tumblerCard');
        if (card) {
            card.classList.remove('bus-flash');
            void card.offsetWidth;
            card.classList.add('bus-flash');
        }
        openRoundScorer();
    }

    function openRoundScorer() {
        var modal = $('roundScorerModal');
        if ($('scorerLetterBadge')) $('scorerLetterBadge').textContent = state.currentLetter || '?';
        renderRoundScorerList();
        if (modal) modal.classList.add('open');
        refreshIcons();
    }

    function closeRoundScorer() {
        var modal = $('roundScorerModal');
        if (modal) modal.classList.remove('open');
    }

    function awardRoundPoints(teamIdx, delta) {
        if (teamIdx < 0 || teamIdx >= state.scores.length) return;
        state.scores[teamIdx] = Math.max(0, state.scores[teamIdx] + delta);
        state.roundPointsEarned[teamIdx] = (state.roundPointsEarned[teamIdx] || 0) + delta;
        Sfx.play(delta >= 0 ? 'point' : 'click');
        save();
        renderScores();
        renderRoundScorerList();
    }

    function renderRoundScorerList() {
        var list = $('roundScorerList');
        if (!list) return;
        list.innerHTML = '';
        state.scores.forEach(function (score, idx) {
            var earned = state.roundPointsEarned[idx] || 0;
            var row = document.createElement('div');
            row.className = 'flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl border-2 border-line bg-card';
            row.innerHTML =
                '<div class="flex items-center gap-2.5 min-w-0">' +
                    '<span class="w-3 h-8 rounded-full ' + TOP_BAR_ACCENTS[idx % TOP_BAR_ACCENTS.length] + '"></span>' +
                    '<div class="min-w-0">' +
                        '<div class="font-heading font-bold text-base text-ink truncate">' + escapeHTML(state.teamNames[idx]) + '</div>' +
                        '<div class="text-xs font-mono font-bold text-ink-muted">Total: ' + score + (earned ? ' (+' + earned + ' this round)' : '') + '</div>' +
                    '</div>' +
                '</div>' +
                '<div class="flex items-center gap-1.5 flex-wrap">' +
                    '<button type="button" class="btn-chunky bg-blue text-on-blue rounded-xl px-2.5 py-1.5 text-xs" data-award="10">+10 Unique</button>' +
                    '<button type="button" class="btn-chunky bg-green text-on-green rounded-xl px-2.5 py-1.5 text-xs" data-award="5">+5 Shared</button>' +
                    '<button type="button" class="btn-chunky bg-orange text-on-orange rounded-xl px-2.5 py-1.5 text-xs" data-award="15">+15 Bonus</button>' +
                    '<button type="button" class="btn-chunky bg-card text-ink rounded-xl px-2 py-1.5 text-xs" data-award="-5">-5</button>' +
                '</div>';
            row.querySelectorAll('[data-award]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    awardRoundPoints(idx, Number(btn.getAttribute('data-award')));
                });
            });
            list.appendChild(row);
        });
    }

    // --- Renderers ---
    function renderAll() {
        renderCategories();
        renderScores();
        renderHistory();
        updateLettersMeta();
        broadcastStopBus();
    }

    function updateLettersMeta() {
        var avail = state.allowedLetters.filter(function (c) { return state.usedLetters.indexOf(c) === -1; }).length;
        if ($('lettersLeftBadge')) $('lettersLeftBadge').textContent = avail + ' left';
        if ($('roundBadge')) $('roundBadge').textContent = 'Round ' + Math.max(1, state.usedLetters.length || 1);
    }

    function renderCategories() {
        var grid = $('categories-grid');
        if (!grid) return;
        grid.innerHTML = '';
        state.categories.forEach(function (cat, i) {
            var accent = ACCENTS[i % ACCENTS.length];
            var checked = Boolean(state.checkedCategories[i]);
            var div = document.createElement('button');
            div.type = 'button';
            div.className = 'category-card w-full text-left flex items-center p-3.5 border-3 border-line shadow-hard-sm rounded-2xl bg-card' + (checked ? ' is-checked' : '');
            div.innerHTML =
                '<div class="w-11 h-11 rounded-xl ' + accent + ' border-2 border-line flex items-center justify-center font-heading font-bold text-xl mr-3.5 shrink-0 shadow-hard-xs">' +
                    (checked ? '<i data-lucide="check" class="w-5 h-5"></i>' : (i + 1)) +
                '</div>' +
                '<span class="cat-title font-heading text-lg sm:text-xl font-bold text-ink leading-tight break-words">' + escapeHTML(cat) + '</span>';
            div.onclick = function () {
                state.checkedCategories[i] = !state.checkedCategories[i];
                Sfx.play('click');
                renderCategories();
            };
            grid.appendChild(div);
        });
        refreshIcons();
    }

    function renderScores() {
        var container = $('scoreboard-container');
        if (!container) return;
        container.innerHTML = '';

        var maxScore = Math.max.apply(null, state.scores.concat([0]));
        state.scores.forEach(function (score, i) {
            var topBar = TOP_BAR_ACCENTS[i % TOP_BAR_ACCENTS.length];
            var isLeader = maxScore > 0 && score === maxScore;
            var card = document.createElement('div');
            card.className = 'bg-card border-3 border-line rounded-2xl p-3 flex flex-col relative overflow-hidden shadow-hard-xs' + (isLeader ? ' team-leader-ring' : '');
            card.innerHTML =
                '<div class="absolute top-0 left-0 w-full h-2 ' + topBar + '"></div>' +
                '<div class="flex items-center justify-between gap-1 mt-1.5">' +
                    '<button type="button" class="text-xs font-heading font-bold text-ink-muted uppercase tracking-wider hover:text-blue truncate text-left flex-1" title="Click to rename">' +
                        escapeHTML(state.teamNames[i] || ('Team ' + (i + 1))) +
                    '</button>' +
                    (isLeader ? '<i data-lucide="crown" class="w-3.5 h-3.5 text-orange shrink-0"></i>' : '') +
                '</div>' +
                '<div class="font-mono text-3xl font-bold text-center text-ink my-1.5">' + score + '</div>' +
                '<div class="grid grid-cols-3 gap-1 mt-auto">' +
                    '<button type="button" data-mod="-5" class="btn-chunky bg-surface-muted text-ink rounded-lg py-1 text-xs">-5</button>' +
                    '<button type="button" data-mod="5" class="btn-chunky bg-green text-on-green rounded-lg py-1 text-xs">+5</button>' +
                    '<button type="button" data-mod="10" class="btn-chunky bg-blue text-on-blue rounded-lg py-1 text-xs">+10</button>' +
                '</div>';
            card.querySelector('button').addEventListener('click', function () { renameTeam(i); });
            card.querySelectorAll('[data-mod]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    modScore(i, Number(btn.getAttribute('data-mod')));
                });
            });
            container.appendChild(card);
        });
        refreshIcons();
    }

    function renderHistory() {
        var hist = $('history-container');
        if (!hist) return;
        if (state.usedLetters.length === 0) {
            hist.innerHTML = '<span class="text-xs text-ink-muted italic py-1">No letters used yet</span>';
            return;
        }
        hist.innerHTML = '';
        state.usedLetters.forEach(function (char) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'inline-flex items-center justify-center w-8 h-8 bg-card text-ink font-heading font-bold rounded-lg border-2 border-line shadow-hard-xs hover:bg-pink hover:text-on-pink transition-colors';
            btn.textContent = char;
            btn.title = 'Click to restore ' + char;
            btn.onclick = function () { restoreUsedLetter(char); };
            hist.appendChild(btn);
        });
    }

    // --- Team Controls ---
    function modScore(index, amount) {
        if (index < 0 || index >= state.scores.length) return;
        state.scores[index] = Math.max(0, state.scores[index] + amount);
        Sfx.play(amount > 0 ? 'point' : 'click');
        save();
        renderScores();
    }

    async function renameTeam(index) {
        if (typeof window.quickPrompt !== 'function') return;
        var name = await window.quickPrompt('Rename Team:', state.teamNames[index]);
        if (name) {
            state.teamNames[index] = name;
            save();
            renderScores();
        }
    }

    function addTeam() {
        if (state.scores.length >= 6) {
            showToast('Maximum 6 teams supported', 'users');
            return;
        }
        var nextIdx = state.scores.length + 1;
        state.scores.push(0);
        state.teamNames.push('Team ' + nextIdx);
        state.roundPointsEarned.push(0);
        save();
        renderScores();
        Sfx.play('click');
    }

    function removeTeam() {
        if (state.scores.length <= 2) {
            showToast('Minimum 2 teams required', 'users');
            return;
        }
        state.scores.pop();
        state.teamNames.pop();
        state.roundPointsEarned.pop();
        save();
        renderScores();
        Sfx.play('click');
    }

    // --- Setup, Presets, Bulk Import & Alphabet Filter ---
    function renderPresets() {
        var container = $('presetChips');
        if (!container) return;
        container.innerHTML = '';
        CATEGORY_PRESETS.forEach(function (p) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'preset-chip-btn';
            btn.textContent = p.label;
            btn.onclick = function () { loadPreset(p.id); };
            container.appendChild(btn);
        });
    }

    function loadPreset(presetId) {
        var preset = CATEGORY_PRESETS.find(function (p) { return p.id === presetId; });
        if (!preset) return;
        if ($('setup-cats')) $('setup-cats').value = preset.cats.join('\n');
        if (setsLib) {
            setsLib.detachActiveSet();
            setsLib.markDirty();
        }
        showToast('Loaded "' + preset.label + '" pack', 'sparkles');
    }

    function renderAlphabetFilter() {
        var grid = $('alphabetFilterGrid');
        var countEl = $('allowedCountLabel');
        if (countEl) countEl.textContent = String(state.draftAllowedLetters.length);
        if (!grid) return;
        grid.innerHTML = '';
        FULL_ALPHABET.forEach(function (ch) {
            var active = state.draftAllowedLetters.indexOf(ch) !== -1;
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'alpha-toggle-btn ' + (active ? 'is-active' : 'is-excluded');
            btn.textContent = ch;
            btn.setAttribute('data-alpha', ch);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
            btn.onclick = function () { toggleAllowedLetter(ch); };
            grid.appendChild(btn);
        });
    }

    function toggleAllowedLetter(ch) {
        var idx = state.draftAllowedLetters.indexOf(ch);
        if (idx !== -1) {
            if (state.draftAllowedLetters.length <= 1) {
                showToast('Keep at least 1 allowed letter', 'triangle-alert');
                return;
            }
            state.draftAllowedLetters.splice(idx, 1);
        } else {
            state.draftAllowedLetters.push(ch);
            state.draftAllowedLetters.sort();
        }
        renderAlphabetFilter();
        if (setsLib) setsLib.markDirty();
    }

    function applyLetterPreset(kind) {
        if (kind === 'all') state.draftAllowedLetters = FULL_ALPHABET.slice();
        else if (kind === 'kids') state.draftAllowedLetters = KIDS_ALPHABET.slice();
        else state.draftAllowedLetters = ESL_ALPHABET.slice();
        renderAlphabetFilter();
        if (setsLib) setsLib.markDirty();
    }

    function initBulkImport() {
        if (!window.KlassKitBulkImport || typeof window.KlassKitBulkImport.create !== 'function') return;
        bulkImportModal = window.KlassKitBulkImport.create({
            id: 'stb-bulk-import',
            title: 'Paste Categories',
            subtitle: 'Paste one category per line or comma-separated',
            accentColor: 'orange',
            unitLabel: 'category',
            unitLabelPlural: 'categories',
            guideItems: [
                { label: 'One Per Line', syntax: 'Animal\nCountry\nFood / Drink', color: 'orange', desc: 'Best for clear classroom lists.' },
                { label: 'Comma Separated', syntax: 'Verb, Adjective, Job, Color', color: 'blue', desc: 'Quick inline pasting also works.' }
            ],
            placeholder: 'Animal\nCountry or City\nFood or Drink\nAction Verb\nClothing\nSchool Object',
            template: 'Category 1\nCategory 2\nCategory 3\nCategory 4\nCategory 5\nCategory 6',
            sample: "Boy's Name\nGirl's Name\nWild Animal\nFood or Drink\nCountry or City\nClassroom Object",
            options: [
                { id: 'replaceExisting', label: 'Replace current categories (uncheck to append)', defaultChecked: true }
            ],
            parse: function (rawText) {
                var items = String(rawText || '')
                    .split(/[\n,]+/)
                    .map(function (s) { return s.trim(); })
                    .filter(Boolean);
                var badges = items.map(function (c) {
                    return { label: c, tone: 'orange', title: c };
                });
                return { items: items, warnings: [], badges: badges };
            },
            onImport: function (result, opts) {
                var items = result.items || [];
                if (items.length === 0 || !$('setup-cats')) return false;
                if (opts && opts.replaceExisting) {
                    $('setup-cats').value = items.join('\n');
                } else {
                    var cur = $('setup-cats').value.trim();
                    $('setup-cats').value = cur ? (cur + '\n' + items.join('\n')) : items.join('\n');
                }
                if (setsLib) setsLib.markDirty();
                showToast('Imported ' + items.length + ' categories!', 'circle-check');
                return true;
            }
        });
    }

    function openBulkImport() {
        if (!bulkImportModal) initBulkImport();
        if (bulkImportModal) bulkImportModal.open();
    }

    function openSetup() {
        if ($('setup-cats')) $('setup-cats').value = state.categories.join('\n');
        state.draftAllowedLetters = state.allowedLetters.slice();
        renderPresets();
        renderAlphabetFilter();
        if (setsLib) setsLib.renderBar();
        if ($('modal-setup')) $('modal-setup').classList.add('open');
        refreshIcons();
    }

    function closeSetup() {
        if ($('modal-setup')) $('modal-setup').classList.remove('open');
    }

    function saveSetup() {
        var raw = ($('setup-cats') && $('setup-cats').value) || '';
        var parsed = raw.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
        if (parsed.length === 0) {
            showToast('Enter at least one category', 'triangle-alert');
            return;
        }
        state.categories = parsed;
        state.allowedLetters = state.draftAllowedLetters.length > 0 ? state.draftAllowedLetters.slice() : ESL_ALPHABET.slice();
        state.checkedCategories = {};
        savePrefs();
        save();
        renderAll();
        closeSetup();
        showToast('Categories & letters updated!', 'circle-check');
    }

    async function resetGame() {
        var confirmed = typeof window.showConfirmModal === 'function'
            ? await window.showConfirmModal('Start a new game? This clears scores and used letters.', {
                title: 'New Game?',
                confirmText: 'Start New',
                cancelText: 'Cancel',
                icon: 'rotate-ccw',
                iconColor: 'orange'
            })
            : true;
        if (!confirmed) return;
        stopTimer();
        state.scores = state.scores.map(function () { return 0; });
        state.roundPointsEarned = state.scores.map(function () { return 0; });
        state.usedLetters = [];
        state.currentLetter = '?';
        state.checkedCategories = {};
        if ($('letter-char')) $('letter-char').textContent = '?';
        if ($('timer-display')) $('timer-display').textContent = '00:00';
        if ($('spinBtnLabel')) $('spinBtnLabel').textContent = 'SPIN LETTER';
        save();
        renderAll();
    }

    // --- Keyboard & Init ---
    function isAnyOverlayOpen() {
        return Boolean(document.querySelector(
            '.modal-overlay.open, .kk-import-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-drawer-overlay.open, .kk-sets-confirm-overlay.open, #universalInputModal:not(.hidden)'
        ));
    }

    function bindEvents() {
        $('setup-cats')?.addEventListener('input', function () {
            if (!isHydrating && setsLib) setsLib.markDirty();
        });
        document.addEventListener('fullscreenchange', syncFullscreenUI);
        window.addEventListener('klasskit:theme-change', syncThemeIcon);

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') {
                if ($('roundScorerModal') && $('roundScorerModal').classList.contains('open')) {
                    closeRoundScorer();
                    return;
                }
                if ($('modal-setup') && $('modal-setup').classList.contains('open')) {
                    closeSetup();
                    return;
                }
                if (state.isFullscreenFallback) toggleFullscreen();
                return;
            }
            if (isAnyOverlayOpen()) return;
            var active = document.activeElement;
            var tag = active && active.tagName ? active.tagName.toUpperCase() : '';
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (active && active.isContentEditable)) return;

            if (e.code === 'Space') {
                e.preventDefault();
                if (state.timerRunning) triggerStopTheBus();
                else spin();
            } else if (String(e.key || '').toUpperCase() === 'S') {
                e.preventDefault();
                spin();
            } else if (String(e.key || '').toUpperCase() === 'F') {
                e.preventDefault();
                toggleFullscreen();
            }
        });
    }

    async function loadLegacyData() {
        var cloudData = null;
        if (typeof window.loadProgress === 'function') {
            try { cloudData = await window.loadProgress('stop_the_bus'); } catch (e) { cloudData = null; }
        }
        var localRaw = null;
        try { localRaw = localStorage.getItem(LOCAL_KEY); } catch (e) {}
        var parsedLocal = null;
        try { parsedLocal = localRaw ? JSON.parse(localRaw) : null; } catch (e) {}

        var data = cloudData || parsedLocal;
        if (data && typeof data === 'object') {
            if (Array.isArray(data.categories) && data.categories.length > 0) state.categories = data.categories;
            if (Array.isArray(data.scores) && data.scores.length >= 2) state.scores = data.scores;
            if (Array.isArray(data.teamNames) && data.teamNames.length >= 2) state.teamNames = data.teamNames;
            if (Array.isArray(data.usedLetters)) state.usedLetters = data.usedLetters;
            if (Array.isArray(data.allowedLetters) && data.allowedLetters.length > 0) state.allowedLetters = data.allowedLetters;
        }
        state.roundPointsEarned = state.scores.map(function () { return 0; });
        state.draftAllowedLetters = state.allowedLetters.slice();
    }

    async function init() {
        loadPrefs();
        syncThemeIcon();
        syncSfxUI();
        if ($('autoStartTimerToggle')) $('autoStartTimerToggle').checked = state.autoStartTimer;
        if ($('custom-timer-slider')) $('custom-timer-slider').value = String(state.timerSecondsDefault);
        if ($('custom-timer-val')) $('custom-timer-val').textContent = state.timerSecondsDefault + 's';
        bindEvents();

        if (typeof window.requireAuth === 'function') {
            await window.requireAuth();
        }
        await loadLegacyData();
        await initSetsLibrary();
        renderAll();
        refreshIcons();
        initStopBusBroadcast();
    }

    var IS_SV_PLAYER = new URLSearchParams(location.search).has('player') || new URLSearchParams(location.search).has('sv');
    var stbBc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('stopthebus-sync') : null;

    function broadcastStopBus() {
        if (!stbBc || IS_SV_PLAYER) return;
        try {
            stbBc.postMessage({
                type: 'state-update',
                categories: state.categories,
                scores: state.scores,
                teamNames: state.teamNames,
                usedLetters: state.usedLetters,
                checkedCategories: state.checkedCategories,
                currentLetter: state.currentLetter,
                roundNumber: state.roundNumber,
                timerText: $('timer-display')?.textContent || ''
            });
        } catch (_) {}
    }

    function initStopBusBroadcast() {
        if (!stbBc) return;
        if (IS_SV_PLAYER) {
            var retryId = null;
            stbBc.onmessage = function (evt) {
                var d = evt && evt.data;
                if (!d || d.type !== 'state-update') return;
                if (retryId) { clearInterval(retryId); retryId = null; }
                if (Array.isArray(d.categories)) state.categories = d.categories;
                if (Array.isArray(d.scores)) state.scores = d.scores;
                if (Array.isArray(d.teamNames)) state.teamNames = d.teamNames;
                if (Array.isArray(d.usedLetters)) state.usedLetters = d.usedLetters;
                if (d.checkedCategories) state.checkedCategories = d.checkedCategories;
                if (d.currentLetter) {
                    state.currentLetter = d.currentLetter;
                    if ($('letter-char')) $('letter-char').textContent = d.currentLetter;
                }
                if (typeof d.roundNumber === 'number') state.roundNumber = d.roundNumber;
                if (d.timerText && $('timer-display')) $('timer-display').textContent = d.timerText;
                renderCategories();
                renderScores();
                renderHistory();
                updateLettersMeta();
            };
            var ping = function () { try { stbBc.postMessage({ type: 'player-ready' }); } catch (_) {} };
            ping();
            retryId = setInterval(ping, 700);
        } else {
            stbBc.onmessage = function (evt) {
                if (evt.data && evt.data.type === 'player-ready') broadcastStopBus();
            };
            document.querySelector('[data-kk-sv-broadcast]')?.addEventListener('click', function () {
                setTimeout(broadcastStopBus, 250);
            });
        }
    }

    window.Game = {
        init: init,
        spin: spin,
        startTimer: startTimer,
        stopTimer: stopTimer,
        updateSliderDisplay: updateSliderDisplay,
        startCustomTimer: startCustomTimer,
        triggerStopTheBus: triggerStopTheBus,
        openRoundScorer: openRoundScorer,
        closeRoundScorer: closeRoundScorer,
        awardRoundPoints: awardRoundPoints,
        restoreUsedLetter: restoreUsedLetter,
        modScore: modScore,
        renameTeam: renameTeam,
        addTeam: addTeam,
        removeTeam: removeTeam,
        openSetup: openSetup,
        closeSetup: closeSetup,
        saveSetup: saveSetup,
        loadPreset: loadPreset,
        openBulkImport: openBulkImport,
        toggleAllowedLetter: toggleAllowedLetter,
        applyLetterPreset: applyLetterPreset,
        resetGame: resetGame,
        toggleTheme: toggleTheme,
        toggleSfx: toggleSfx,
        toggleFullscreen: toggleFullscreen,
        toggleAutoStartTimer: toggleAutoStartTimer,
        _getState: function () { return state; }
    };

    document.addEventListener('DOMContentLoaded', function () {
        init();
    });
})();
