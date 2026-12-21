/* ============================================
   ROLE & SPEAK - Dice-Powered Grammar Jam
   KlassKit Modernized Modular Script
   ============================================ */

(function () {
    'use strict';

    var STATE_KEY = 'kk_role_speak_state';
    var MUTE_KEY = 'kk_mute';
    var THEME_KEY = 'theme_role-and-speak';

    var DEFAULT_ROUNDS = [
        {
            title: 'Adverbs & Feelings',
            col1Title: 'Die 1 · Adverbs',
            col2Title: 'Die 2 · Adjectives',
            col3Title: 'Die 3 · Context',
            col3Enabled: false,
            yellow: ['No Point', 'Absolutely', 'Completely', 'Extremely', 'Quite', 'Free Point'],
            green: ['No Point', 'Scared', 'Anxious', 'Terrified', 'Confident', 'Free Point'],
            blue: ['At school', 'On stage', 'Before a test', 'With friends', 'On vacation', 'Your choice!']
        },
        {
            title: 'Frequency & Moods',
            col1Title: 'Die 1 · Frequency',
            col2Title: 'Die 2 · Emotions',
            col3Title: 'Die 3 · Context',
            col3Enabled: false,
            yellow: ['No Point', 'Always', 'Usually', 'Sometimes', 'Rarely', 'Free Point'],
            green: ['No Point', 'Happy', 'Sad', 'Angry', 'Excited', 'Free Point'],
            blue: ['In the morning', 'After lunch', 'On weekends', 'During class', 'At home', 'Your choice!']
        }
    ];

    var PRESETS = [
        {
            id: 'default',
            label: 'Adverbs & Adjectives',
            rounds: DEFAULT_ROUNDS
        },
        {
            id: 'story3',
            label: 'Story Builder (3 Dice)',
            rounds: [
                {
                    title: 'Mini Story Prompt',
                    col1Title: 'Die 1 · Character',
                    col2Title: 'Die 2 · Action',
                    col3Title: 'Die 3 · Setting',
                    col3Enabled: true,
                    yellow: ['A sleepy robot', 'A brave chef', 'A talking cat', 'An astronaut', 'A detective', 'Free Choice!'],
                    green: ['lost a key', 'found a map', 'baked a cake', 'built a rocket', 'solved a riddle', 'Free Choice!'],
                    blue: ['in a library', 'on Mars', 'at the airport', 'under the sea', 'inside a museum', 'Anywhere!']
                }
            ]
        },
        {
            id: 'tenses',
            label: 'Tenses & Time (3 Dice)',
            rounds: [
                {
                    title: 'Verb & Time Jam',
                    col1Title: 'Die 1 · Time Marker',
                    col2Title: 'Die 2 · Verb',
                    col3Title: 'Die 3 · Partner / Place',
                    col3Enabled: true,
                    yellow: ['Every day', 'Yesterday', 'Right now', 'Tomorrow', 'Last weekend', 'Next summer'],
                    green: ['visit', 'cook', 'study', 'explore', 'watch', 'design'],
                    blue: ['with my best friend', 'at school', 'in the city', 'with my family', 'online', 'your choice']
                }
            ]
        },
        {
            id: 'debate',
            label: 'Debate Stances',
            rounds: [
                {
                    title: 'Opinion & Reason',
                    col1Title: 'Die 1 · Opinion Starter',
                    col2Title: 'Die 2 · Topic',
                    col3Title: 'Die 3 · Context',
                    col3Enabled: false,
                    yellow: ['Skip Turn', 'I strongly agree that...', 'In my opinion...', 'On the other hand...', 'One key reason is...', 'Bonus +2!'],
                    green: ['Skip Turn', 'Homework helps students', 'AI changes classrooms', 'Uniforms are useful', 'Reading beats video', 'Bonus +2!'],
                    blue: ['', '', '', '', '', '']
                }
            ]
        },
        {
            id: 'wh',
            label: 'Wh-Question Jam',
            rounds: [
                {
                    title: 'Question Builder',
                    col1Title: 'Die 1 · Question Word',
                    col2Title: 'Die 2 · Topic',
                    col3Title: 'Die 3 · Context',
                    col3Enabled: false,
                    yellow: ['No Point', 'Who', 'Where', 'When', 'Why', 'Free Point'],
                    green: ['No Point', 'Favorite food', 'Weekend plan', 'Best memory', 'Dream job', 'Free Point'],
                    blue: ['', '', '', '', '', '']
                }
            ]
        }
    ];

    var setsLib = null;
    var bulkImportModal = null;
    var isHydrating = false;
    var isInitialCloudSync = false;
    var cloudDataCache = {};
    var syncTimeout = null;

    var rounds = [];
    var currentRoundIdx = 0;
    var editRounds = null;
    var editRoundIdx = 0;
    var teams = [
        { name: 'Team 1', score: 0 },
        { name: 'Team 2', score: 0 }
    ];
    var rolled = { d1: null, d2: null, d3: null };
    var isRolling = false;
    var isMuted = false;
    var isFullscreenFallback = false;

    var speakTimer = {
        duration: 30,
        remaining: 30,
        running: false,
        intervalId: null
    };
    var toastTimer = null;
    var audioCtx = null;

    function clone(val) {
        return JSON.parse(JSON.stringify(val));
    }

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

    function showToast(msg, iconName) {
        var banner = $('toastBanner');
        var textEl = $('toastText');
        if (!banner || !textEl) return;
        textEl.textContent = msg;
        setSlotIcon('toastIconSlot', iconName || 'info', 'w-4 h-4 text-blue');
        banner.classList.add('open');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () {
            banner.classList.remove('open');
        }, 2300);
    }

    function normalizeRound(r) {
        var src = r && typeof r === 'object' ? r : {};
        var padSix = function (arr, fallbackArr) {
            var out = [];
            for (var i = 0; i < 6; i++) {
                var val = Array.isArray(arr) && arr[i] !== undefined ? String(arr[i]) : (fallbackArr[i] || '');
                out.push(val);
            }
            return out;
        };
        return {
            title: typeof src.title === 'string' ? src.title : '',
            col1Title: typeof src.col1Title === 'string' && src.col1Title.trim() ? src.col1Title.trim() : 'Die 1 · Adverbs',
            col2Title: typeof src.col2Title === 'string' && src.col2Title.trim() ? src.col2Title.trim() : 'Die 2 · Adjectives',
            col3Title: typeof src.col3Title === 'string' && src.col3Title.trim() ? src.col3Title.trim() : 'Die 3 · Context',
            col3Enabled: Boolean(src.col3Enabled),
            yellow: padSix(src.yellow, DEFAULT_ROUNDS[0].yellow),
            green: padSix(src.green, DEFAULT_ROUNDS[0].green),
            blue: padSix(src.blue, DEFAULT_ROUNDS[0].blue)
        };
    }

    // --- Web Audio SFX ---
    var Sfx = {
        getCtx: function () {
            if (audioCtx) return audioCtx;
            var Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return null;
            try { audioCtx = new Ctx(); return audioCtx; } catch (e) { return null; }
        },
        play: function (kind) {
            if (isMuted) return;
            var ctx = this.getCtx();
            if (!ctx) return;
            try {
                if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
                    ctx.resume().catch(function () {});
                }
                var now = ctx.currentTime;
                var patterns = {
                    click: [{ f: 560, d: 0.06, delay: 0, wave: 'triangle', v: 0.08 }],
                    roll: [{ f: 340 + Math.random() * 140, d: 0.04, delay: 0, wave: 'square', v: 0.04 }],
                    reveal: [{ f: 523.25, d: 0.1, delay: 0, wave: 'triangle', v: 0.1 }, { f: 783.99, d: 0.16, delay: 0.07, wave: 'triangle', v: 0.11 }],
                    point: [{ f: 659.25, d: 0.09, delay: 0, wave: 'triangle', v: 0.1 }, { f: 987.77, d: 0.14, delay: 0.07, wave: 'triangle', v: 0.11 }],
                    timerDone: [{ f: 783.99, d: 0.16, delay: 0, wave: 'sine', v: 0.14 }, { f: 587.33, d: 0.24, delay: 0.14, wave: 'sine', v: 0.14 }]
                };
                (patterns[kind] || patterns.click).forEach(function (n) {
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

    // --- Theme, Sound & Fullscreen ---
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
    }

    function updateSoundIcon() {
        setSlotIcon('soundIconSlot', isMuted ? 'volume-x' : 'volume-2', isMuted ? 'w-4 h-4 text-ink-muted' : 'w-4 h-4 text-green-ink');
    }

    function toggleSound() {
        isMuted = !isMuted;
        try { localStorage.setItem(MUTE_KEY, String(isMuted)); } catch (e) {}
        updateSoundIcon();
        if (!isMuted) Sfx.play('click');
    }

    function syncFullscreenUI() {
        var active = Boolean(document.fullscreenElement) || isFullscreenFallback;
        document.body.classList.toggle('is-stage-fullscreen', active);
        setSlotIcon('fullscreenIconSlot', active ? 'minimize-2' : 'maximize-2', 'w-4 h-4');
    }

    function toggleFullscreen() {
        var active = Boolean(document.fullscreenElement) || isFullscreenFallback;
        if (active) {
            isFullscreenFallback = false;
            if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
                document.exitFullscreen().catch(function () {});
            }
            syncFullscreenUI();
            return;
        }
        var root = document.documentElement;
        if (root && typeof root.requestFullscreen === 'function') {
            root.requestFullscreen().then(syncFullscreenUI).catch(function () {
                isFullscreenFallback = true;
                syncFullscreenUI();
            });
        } else {
            isFullscreenFallback = true;
            syncFullscreenUI();
        }
    }

    // --- Persistence & Cloud Sync ---
    function legacyScoresFromTeams() {
        return {
            1: teams[0] ? teams[0].score : 0,
            2: teams[1] ? teams[1].score : 0
        };
    }

    function saveGameState() {
        var payload = {
            rounds: rounds,
            currentRoundIdx: currentRoundIdx,
            scores: legacyScoresFromTeams(),
            teams: teams
        };
        try {
            localStorage.setItem(STATE_KEY, JSON.stringify(payload));
        } catch (e) {}
        syncToCloud();
        broadcastRas();
    }

    function loadGameState() {
        try {
            var saved = localStorage.getItem(STATE_KEY);
            if (saved) {
                var parsed = JSON.parse(saved);
                if (parsed && Array.isArray(parsed.rounds) && parsed.rounds.length > 0) {
                    rounds = parsed.rounds.map(normalizeRound);
                } else {
                    rounds = clone(DEFAULT_ROUNDS).map(normalizeRound);
                }
                currentRoundIdx = Number(parsed && parsed.currentRoundIdx) || 0;
                if (Array.isArray(parsed && parsed.teams) && parsed.teams.length >= 2) {
                    teams = parsed.teams.slice(0, 4).map(function (t, i) {
                        return { name: String(t.name || ('Team ' + (i + 1))), score: Number(t.score) || 0 };
                    });
                } else if (parsed && parsed.scores) {
                    teams = [
                        { name: 'Team 1', score: Number(parsed.scores[1]) || 0 },
                        { name: 'Team 2', score: Number(parsed.scores[2]) || 0 }
                    ];
                }
            } else {
                rounds = clone(DEFAULT_ROUNDS).map(normalizeRound);
            }
        } catch (e) {
            rounds = clone(DEFAULT_ROUNDS).map(normalizeRound);
        }
        renderTeams();
        renderStartSummary();
    }

    function syncToCloud() {
        if (isHydrating) return;
        clearTimeout(syncTimeout);
        syncTimeout = setTimeout(function () {
            if (setsLib) {
                setsLib.syncNow();
            } else if (typeof window.saveProgress === 'function') {
                window.saveProgress('role_speak', Object.assign({}, cloudDataCache, {
                    rounds: rounds,
                    currentRoundIdx: currentRoundIdx,
                    scores: legacyScoresFromTeams(),
                    teams: teams
                }));
            }
        }, 1200);
    }

    async function loadFromCloud() {
        if (typeof window.loadProgress !== 'function') return;
        try {
            var cloudData = await window.loadProgress('role_speak');
            if (cloudData && typeof cloudData === 'object') {
                cloudDataCache = cloudData;
                if (Array.isArray(cloudData.rounds) && cloudData.rounds.length > 0) {
                    rounds = cloudData.rounds.map(normalizeRound);
                }
                currentRoundIdx = Number(cloudData.currentRoundIdx) || 0;
                if (Array.isArray(cloudData.teams) && cloudData.teams.length >= 2) {
                    teams = cloudData.teams.slice(0, 4).map(function (t, i) {
                        return { name: String(t.name || ('Team ' + (i + 1))), score: Number(t.score) || 0 };
                    });
                } else if (cloudData.scores) {
                    teams = [
                        { name: 'Team 1', score: Number(cloudData.scores[1]) || 0 },
                        { name: 'Team 2', score: Number(cloudData.scores[2]) || 0 }
                    ];
                }
                saveGameState();
                renderTeams();
                renderStartSummary();
            }
        } catch (e) {}
    }

    function getWorkspace() {
        var content = clone(editRounds || rounds);
        if (editRounds && editRounds[editRoundIdx]) {
            saveTempInputState(content);
        }
        return { rounds: content };
    }

    function applyWorkspace(workspace) {
        if (!workspace || !Array.isArray(workspace.rounds) || workspace.rounds.length === 0) return;
        rounds = workspace.rounds.map(normalizeRound);
        currentRoundIdx = Math.min(currentRoundIdx, rounds.length - 1);
        if (editRounds) {
            editRounds = clone(rounds);
            editRoundIdx = Math.min(editRoundIdx, editRounds.length - 1);
            renderModalInputs();
        }
        renderStartSummary();
        if ($('gameScreen') && !$('gameScreen').classList.contains('is-hidden')) {
            renderGameRound();
        }
    }

    function markWorkspaceDirty() {
        if (!isHydrating && setsLib) setsLib.markDirty();
    }

    async function initSetsLibrary() {
        if (!window.KlassKitSets || typeof window.KlassKitSets.create !== 'function') return;
        setsLib = window.KlassKitSets.create({
            id: 'role-speak',
            appId: 'role-speak',
            title: 'Saved Round Sets',
            accentColor: 'blue',
            unitLabel: 'round set',
            unitLabelPlural: 'round sets',
            untitledLabel: 'Untitled Round Set',
            unsavedSessionLabel: 'Unsaved Round Set',
            mountBar: '#sets-library-slot',
            inlineLibrary: true,
            enableCtrlS: true,
            storageKey: 'kk_role_speak_ws',
            libraryKey: 'kk_role_speak_sets',
            metaKey: 'kk_role_speak_meta',
            cloudToolKey: 'role_speak',
            useToolSetsTable: true,
            getWorkspace: getWorkspace,
            serializeSet: function (ws) { return { rounds: clone(ws.rounds) }; },
            deserializeSet: function (rec) { return { rounds: clone(rec.rounds || []).map(normalizeRound) }; },
            getSetMeta: function (rec) {
                var c = Array.isArray(rec.rounds) ? rec.rounds.length : 0;
                return c + (c === 1 ? ' round' : ' rounds');
            },
            isWorkspacePristine: function (ws) {
                if (isInitialCloudSync || !ws || !Array.isArray(ws.rounds) || ws.rounds.length === 0) return true;
                var emptyAll = ws.rounds.every(function (r) {
                    return [].concat(r.yellow || [], r.green || []).every(function (v) { return !String(v || '').trim(); });
                });
                if (emptyAll) return true;
                var strip = function (arr) {
                    return arr.map(function (r) { return { y: r.yellow, g: r.green }; });
                };
                return JSON.stringify(strip(ws.rounds)) === JSON.stringify(strip(DEFAULT_ROUNDS));
            },
            applyWorkspace: applyWorkspace,
            createBlankWorkspace: function () {
                applyWorkspace({
                    rounds: [normalizeRound({
                        title: '',
                        col1Title: 'Die 1',
                        col2Title: 'Die 2',
                        col3Title: 'Die 3',
                        col3Enabled: false,
                        yellow: ['', '', '', '', '', ''],
                        green: ['', '', '', '', '', ''],
                        blue: ['', '', '', '', '', '']
                    })]
                });
            },
            legacyImport: function () { return { workspace: { rounds: clone(rounds) } }; },
            parseCloudPayload: function (raw) {
                if (!raw || typeof raw !== 'object') return {};
                return {
                    workspace: raw.workspace || (Array.isArray(raw.rounds) ? { rounds: raw.rounds } : null),
                    sets: raw.sets,
                    meta: raw.meta,
                    deletedIds: raw.deletedIds
                };
            },
            buildCloudPayload: function (arg) {
                var rest = Object.assign({}, cloudDataCache || {});
                delete rest.sets;
                var base = Object.assign({}, rest, {
                    rounds: rounds,
                    currentRoundIdx: currentRoundIdx,
                    scores: legacyScoresFromTeams(),
                    teams: teams,
                    workspace: arg.workspace,
                    meta: arg.meta,
                    deletedIds: arg.deletedIds
                });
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
            isInitialCloudSync = !boot || !boot.workspace;
            await setsLib.syncFromCloud();
        } finally {
            isInitialCloudSync = false;
            isHydrating = false;
        }
    }

    // --- SVG Dice & Virtual Roller ---
    function renderDieSvg(val) {
        var pips = {
            1: [[50, 50]],
            2: [[28, 28], [72, 72]],
            3: [[28, 28], [50, 50], [72, 72]],
            4: [[28, 28], [72, 28], [28, 72], [72, 72]],
            5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
            6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]]
        }[val] || [[50, 50]];
        return '<svg class="die-svg" viewBox="0 0 100 100" aria-hidden="true">' +
            pips.map(function (pt) {
                return '<circle cx="' + pt[0] + '" cy="' + pt[1] + '" r="10.5" fill="currentColor" />';
            }).join('') +
        '</svg>';
    }

    function updateDiceFacesUI(d1, d2, d3, rolling) {
        var roundData = rounds[currentRoundIdx] || normalizeRound({});
        var f1 = $('dieFace1');
        var f2 = $('dieFace2');
        var f3 = $('dieFace3');
        if (f1) {
            f1.innerHTML = renderDieSvg(d1 || 1);
            f1.classList.toggle('is-rolling', Boolean(rolling));
        }
        if (f2) {
            f2.innerHTML = renderDieSvg(d2 || 6);
            f2.classList.toggle('is-rolling', Boolean(rolling));
        }
        if (f3) {
            f3.classList.toggle('is-hidden', !roundData.col3Enabled);
            f3.innerHTML = renderDieSvg(d3 || 3);
            f3.classList.toggle('is-rolling', Boolean(rolling));
        }
    }

    function updateComboBanner() {
        var banner = $('comboPromptBanner');
        if (!banner) return;
        var r = rounds[currentRoundIdx] || normalizeRound({});
        var parts = [];
        if (rolled.d1) parts.push('<span class="px-2 py-0.5 rounded-lg bg-orange text-on-orange text-xs">[' + rolled.d1 + '] ' + escapeHTML(r.yellow[rolled.d1 - 1]) + '</span>');
        if (rolled.d2) parts.push('<span class="px-2 py-0.5 rounded-lg bg-green text-on-green text-xs">[' + rolled.d2 + '] ' + escapeHTML(r.green[rolled.d2 - 1]) + '</span>');
        if (r.col3Enabled && rolled.d3) parts.push('<span class="px-2 py-0.5 rounded-lg bg-blue text-on-blue text-xs">[' + rolled.d3 + '] ' + escapeHTML(r.blue[rolled.d3 - 1]) + '</span>');

        if (parts.length === 0) {
            banner.innerHTML = '<span class="text-ink-muted text-xs uppercase">Roll dice or tap any card row below</span>';
        } else {
            banner.innerHTML = parts.join('<span class="text-ink-muted font-black">+</span>');
        }
    }

    function rollDice() {
        if (isRolling) return;
        isRolling = true;
        var roundData = rounds[currentRoundIdx] || normalizeRound({});
        var ticks = 0;
        var maxTicks = 8;

        var timer = setInterval(function () {
            ticks++;
            updateDiceFacesUI(
                Math.floor(Math.random() * 6) + 1,
                Math.floor(Math.random() * 6) + 1,
                Math.floor(Math.random() * 6) + 1,
                true
            );
            Sfx.play('roll');

            if (ticks >= maxTicks) {
                clearInterval(timer);
                isRolling = false;
                rolled.d1 = Math.floor(Math.random() * 6) + 1;
                rolled.d2 = Math.floor(Math.random() * 6) + 1;
                rolled.d3 = roundData.col3Enabled ? (Math.floor(Math.random() * 6) + 1) : null;
                updateDiceFacesUI(rolled.d1, rolled.d2, rolled.d3, false);
                Sfx.play('reveal');
                renderBoardColumns();
                updateComboBanner();
                broadcastRas();
            }
        }, 55);
    }

    function selectDieRow(colNum, rowNum) {
        if (colNum === 1) rolled.d1 = rowNum;
        else if (colNum === 2) rolled.d2 = rowNum;
        else if (colNum === 3) rolled.d3 = rowNum;
        Sfx.play('click');
        updateDiceFacesUI(rolled.d1, rolled.d2, rolled.d3, false);
        renderBoardColumns();
        updateComboBanner();
        broadcastRas();
    }

    // --- Main Screens & Boards ---
    function renderStartSummary() {
        var box = $('startSummaryPills');
        if (!box) return;
        var has3 = rounds.some(function (r) { return r.col3Enabled; });
        box.innerHTML =
            '<span class="px-3 py-1 rounded-full bg-surface-muted border-2 border-line text-ink">' + rounds.length + (rounds.length === 1 ? ' Round' : ' Rounds') + ' Ready</span>' +
            '<span class="px-3 py-1 rounded-full bg-surface-muted border-2 border-line text-ink">' + (has3 ? '2–3 Dice Mode' : '2 Dice Mode') + '</span>';
    }

    function startGame() {
        Sfx.play('click');
        if ($('startScreen')) $('startScreen').classList.add('is-hidden');
        if ($('gameScreen')) $('gameScreen').classList.remove('is-hidden');
        if ($('exitBtn')) $('exitBtn').classList.remove('is-hidden');
        renderGameRound();
    }

    function exitToStart() {
        stopSpeakingTimer();
        Sfx.play('click');
        if ($('gameScreen')) $('gameScreen').classList.add('is-hidden');
        if ($('startScreen')) $('startScreen').classList.remove('is-hidden');
        if ($('exitBtn')) $('exitBtn').classList.add('is-hidden');
        renderStartSummary();
    }

    function renderBoardColumns() {
        var r = rounds[currentRoundIdx] || normalizeRound({});
        if ($('col1Heading')) $('col1Heading').textContent = r.col1Title;
        if ($('col2Heading')) $('col2Heading').textContent = r.col2Title;
        if ($('col3Heading')) $('col3Heading').textContent = r.col3Title;

        var boardsGrid = $('boardsGrid');
        var col3Board = $('col3Board');
        if (boardsGrid) {
            boardsGrid.classList.toggle('lg:grid-cols-3', r.col3Enabled);
            boardsGrid.classList.toggle('md:grid-cols-2', !r.col3Enabled);
        }
        if (col3Board) col3Board.classList.toggle('is-hidden', !r.col3Enabled);

        var buildList = function (containerId, items, colNum, rolledNum, badgeCls) {
            var container = $(containerId);
            if (!container) return;
            container.innerHTML = '';
            items.forEach(function (item, idx) {
                var num = idx + 1;
                var lower = String(item || '').toLowerCase();
                var isPenalty = lower.indexOf('no point') !== -1 || lower.indexOf('skip') !== -1;
                var isBonus = lower.indexOf('free point') !== -1 || lower.indexOf('bonus') !== -1 || lower.indexOf('choice') !== -1;
                var isRolled = rolledNum === num;

                var row = document.createElement('button');
                row.type = 'button';
                row.className = 'die-row-card' +
                    (isRolled ? ' is-rolled' : '') +
                    (isPenalty ? ' is-penalty' : '') +
                    (isBonus ? ' is-bonus' : '');
                row.innerHTML =
                    '<span class="w-9 h-9 rounded-lg border-2 border-line ' + badgeCls + ' flex items-center justify-center font-heading font-bold text-lg shrink-0">' + num + '</span>' +
                    '<span class="font-heading font-bold text-lg sm:text-xl text-ink flex-1 truncate">' + escapeHTML(item || '—') + '</span>' +
                    (isPenalty ? '<i data-lucide="ban" class="w-5 h-5 text-pink shrink-0"></i>' : '') +
                    (isBonus ? '<i data-lucide="star" class="w-5 h-5 text-orange shrink-0"></i>' : '');
                row.onclick = function () { selectDieRow(colNum, num); };
                container.appendChild(row);
            });
        };

        buildList('yellowList', r.yellow, 1, rolled.d1, 'bg-orange text-on-orange');
        buildList('greenList', r.green, 2, rolled.d2, 'bg-green text-on-green');
        if (r.col3Enabled) {
            buildList('blueList', r.blue, 3, rolled.d3, 'bg-blue text-on-blue');
        }
        refreshIcons();
    }

    function renderGameRound() {
        if (currentRoundIdx < 0) currentRoundIdx = 0;
        if (currentRoundIdx >= rounds.length) currentRoundIdx = rounds.length - 1;
        var r = rounds[currentRoundIdx] || normalizeRound({});
        rolled = { d1: null, d2: null, d3: null };

        if ($('roundDisplay')) $('roundDisplay').textContent = 'ROUND ' + (currentRoundIdx + 1) + ' / ' + rounds.length;
        if ($('roundTitlePill')) {
            if (r.title && r.title.trim()) {
                $('roundTitlePill').textContent = r.title.trim();
                $('roundTitlePill').classList.remove('is-hidden');
            } else {
                $('roundTitlePill').classList.add('is-hidden');
            }
        }

        updateDiceFacesUI(1, 6, 3, false);
        updateComboBanner();
        renderBoardColumns();
        saveGameState();
        broadcastRas();
    }

    function changeRound(delta) {
        var next = currentRoundIdx + delta;
        if (next < 0 || next >= rounds.length) return;
        currentRoundIdx = next;
        Sfx.play('click');
        renderGameRound();
    }

    // --- Flexible 2–4 Teams ---
    function renderTeams() {
        var container = $('teamsContainer');
        if (!container) return;
        container.innerHTML = '';
        teams.forEach(function (team, idx) {
            var card = document.createElement('div');
            card.className = 'team-score-pill';
            card.innerHTML =
                '<button type="button" class="text-[11px] font-heading font-bold uppercase text-ink-muted hover:text-blue truncate max-w-[82px]" title="Click to rename">' + escapeHTML(team.name) + '</button>' +
                '<button type="button" data-d="-1" class="w-6 h-6 rounded border border-line bg-surface-muted font-bold text-xs text-ink">-</button>' +
                '<span class="font-mono font-bold text-lg text-ink min-w-[1.5rem] text-center">' + team.score + '</span>' +
                '<button type="button" data-d="1" class="w-6 h-6 rounded border border-line bg-green text-on-green font-bold text-xs">+</button>' +
                '<button type="button" data-d="2" class="w-6 h-6 rounded border border-line bg-blue text-on-blue font-bold text-[10px]">+2</button>';
            card.querySelector('button').addEventListener('click', function () { renameTeam(idx); });
            card.querySelectorAll('[data-d]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    updateScore(idx + 1, Number(btn.getAttribute('data-d')));
                });
            });
            container.appendChild(card);
        });
    }

    async function renameTeam(idx) {
        if (!teams[idx] || typeof window.quickPrompt !== 'function') return;
        var val = await window.quickPrompt('Rename Team:', teams[idx].name);
        if (val) {
            teams[idx].name = val;
            saveGameState();
            renderTeams();
        }
    }

    function updateScore(teamOneBased, delta) {
        var idx = teamOneBased - 1;
        if (!teams[idx]) return;
        teams[idx].score = Math.max(0, teams[idx].score + delta);
        Sfx.play(delta > 0 ? 'point' : 'click');
        renderTeams();
        saveGameState();
    }

    function addTeam() {
        if (teams.length >= 4) {
            showToast('Maximum 4 teams supported', 'users');
            return;
        }
        teams.push({ name: 'Team ' + (teams.length + 1), score: 0 });
        Sfx.play('click');
        renderTeams();
        saveGameState();
    }

    function removeTeam() {
        if (teams.length <= 2) {
            showToast('Minimum 2 teams required', 'users');
            return;
        }
        teams.pop();
        Sfx.play('click');
        renderTeams();
        saveGameState();
    }

    // --- Optional Speaking Timer ---
    function formatMMSS(sec) {
        var s = Math.max(0, Math.floor(sec));
        return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
    }

    function updateSpeakTimerUI() {
        if ($('speakTimerDisplay')) $('speakTimerDisplay').textContent = formatMMSS(speakTimer.remaining);
        setSlotIcon('speakTimerIconSlot', speakTimer.running ? 'pause' : 'play', 'w-3.5 h-3.5');
    }

    function stopSpeakingTimer() {
        clearInterval(speakTimer.intervalId);
        speakTimer.intervalId = null;
        speakTimer.running = false;
        updateSpeakTimerUI();
    }

    function startSpeakingTimer(seconds) {
        stopSpeakingTimer();
        speakTimer.duration = seconds;
        speakTimer.remaining = seconds;
        speakTimer.running = true;
        updateSpeakTimerUI();
        speakTimer.intervalId = setInterval(function () {
            speakTimer.remaining--;
            updateSpeakTimerUI();
            if (speakTimer.remaining <= 0) {
                stopSpeakingTimer();
                Sfx.play('timerDone');
                showToast('Speaking time finished!', 'timer');
            }
        }, 1000);
    }

    function toggleSpeakingTimer() {
        if (speakTimer.running) {
            stopSpeakingTimer();
            return;
        }
        if (speakTimer.remaining <= 0) speakTimer.remaining = speakTimer.duration;
        speakTimer.running = true;
        updateSpeakTimerUI();
        speakTimer.intervalId = setInterval(function () {
            speakTimer.remaining--;
            updateSpeakTimerUI();
            if (speakTimer.remaining <= 0) {
                stopSpeakingTimer();
                Sfx.play('timerDone');
                showToast('Speaking time finished!', 'timer');
            }
        }, 1000);
    }

    function resetSpeakingTimer() {
        stopSpeakingTimer();
        speakTimer.remaining = speakTimer.duration;
        updateSpeakTimerUI();
    }

    // --- Setup Modal, Presets & Bulk Import ---
    function renderPresets() {
        var box = $('rsPresetChips');
        if (!box) return;
        box.innerHTML = '';
        PRESETS.forEach(function (p) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'preset-chip-btn';
            btn.textContent = p.label;
            btn.onclick = function () { loadPreset(p.id); };
            box.appendChild(btn);
        });
    }

    function loadPreset(presetId) {
        var p = PRESETS.find(function (x) { return x.id === presetId; });
        if (!p || !editRounds) return;
        editRounds = clone(p.rounds).map(normalizeRound);
        editRoundIdx = 0;
        renderModalInputs();
        markWorkspaceDirty();
        showToast('Loaded "' + p.label + '" pack', 'sparkles');
    }

    function parseBulkRounds(rawText) {
        if (!window.KlassKitBulkImport || typeof window.KlassKitBulkImport.splitImportBlocks !== 'function') {
            return { items: [], warnings: ['Paste List is not ready yet.'], badges: [] };
        }
        var blocks = window.KlassKitBulkImport.splitImportBlocks(rawText);
        var items = [];
        var warnings = [];
        var badges = [];

        blocks.forEach(function (blk, idx) {
            var lines = blk.lines.map(function (l) { return l.trim(); }).filter(Boolean);
            if (lines.length === 0) return;

            var r = normalizeRound({
                title: blk.title || ('Round ' + (idx + 1)),
                col1Title: 'Die 1',
                col2Title: 'Die 2',
                col3Title: 'Die 3',
                col3Enabled: false,
                yellow: ['', '', '', '', '', ''],
                green: ['', '', '', '', '', ''],
                blue: ['', '', '', '', '', '']
            });

            var pipeLines = lines.filter(function (l) { return l.indexOf('|') !== -1; });
            if (pipeLines.length >= 2) {
                var has3 = pipeLines.some(function (l) { return l.split('|').length >= 3; });
                r.col3Enabled = has3;
                for (var i = 0; i < 6; i++) {
                    var cols = (pipeLines[i] || '').split('|').map(function (s) { return s.trim(); });
                    r.yellow[i] = cols[0] || ('Option ' + (i + 1));
                    r.green[i] = cols[1] || ('Option ' + (i + 1));
                    if (has3) r.blue[i] = cols[2] || ('Option ' + (i + 1));
                }
            } else {
                var activeCol = 0;
                var colCounts = [0, 0, 0];
                lines.forEach(function (line) {
                    var m1 = line.match(/^die\s*([123])\s*:\s*(.*)$/i);
                    if (m1) {
                        activeCol = Number(m1[1]) - 1;
                        var heading = m1[2].trim();
                        if (activeCol === 0 && heading) r.col1Title = heading;
                        else if (activeCol === 1 && heading) r.col2Title = heading;
                        else if (activeCol === 2) {
                            r.col3Enabled = true;
                            if (heading) r.col3Title = heading;
                        }
                        return;
                    }
                    var parts = line.indexOf(',') !== -1 ? line.split(',').map(function (s) { return s.trim(); }).filter(Boolean) : [line];
                    parts.forEach(function (val) {
                        var cIdx = colCounts[activeCol];
                        if (cIdx < 6) {
                            if (activeCol === 0) r.yellow[cIdx] = val;
                            else if (activeCol === 1) r.green[cIdx] = val;
                            else { r.col3Enabled = true; r.blue[cIdx] = val; }
                            colCounts[activeCol]++;
                        }
                    });
                });
            }

            items.push(r);
            badges.push({
                label: r.title || ('Round ' + items.length),
                meta: r.col3Enabled ? '3 dice' : '2 dice',
                tone: r.col3Enabled ? 'blue' : 'green',
                title: r.col1Title + ' / ' + r.col2Title
            });
        });

        return { items: items, warnings: warnings, badges: badges };
    }

    function initBulkImport() {
        if (!window.KlassKitBulkImport || typeof window.KlassKitBulkImport.create !== 'function') return;
        bulkImportModal = window.KlassKitBulkImport.create({
            id: 'rs-bulk-import',
            title: 'Paste Dice Rounds',
            subtitle: 'Use Die 1/2/3 sections or Item1 | Item2 | Item3 rows',
            accentColor: 'blue',
            unitLabel: 'round',
            unitLabelPlural: 'rounds',
            guideItems: [
                { label: 'Tabular 2 or 3 Dice', syntax: '## Story Builder\nRobot | lost key | on Mars\nChef | found map | at school', color: 'blue', desc: 'Up to 6 rows per round.' },
                { label: 'Section Headers', syntax: '## Grammar Jam\nDie 1: Time\nToday, Yesterday...\nDie 2: Verb\nGo, Eat...', color: 'green', desc: 'Supports 2 or 3 Die sections.' }
            ],
            placeholder: '## Story Builder\nSleepy robot | lost a key | in a library\nBrave chef | found a map | on Mars\nTalking cat | baked a cake | at school\nAstronaut | built a rocket | under the sea\nDetective | solved a riddle | in a museum\nFree Choice! | Free Choice! | Anywhere!',
            template: '## Round Title\nDie 1: Category 1\nItem 1, Item 2, Item 3, Item 4, Item 5, Item 6\nDie 2: Category 2\nItem 1, Item 2, Item 3, Item 4, Item 5, Item 6',
            sample: '## Story Builder\nA sleepy robot | lost a key | in a library\nA brave chef | found a map | on Mars\nA talking cat | baked a cake | at school\nAn astronaut | built a rocket | under the sea\nA detective | solved a riddle | in a museum\nFree Choice! | Free Choice! | Anywhere!',
            options: [
                { id: 'replaceExisting', label: 'Replace existing rounds (uncheck to append)', defaultChecked: true }
            ],
            parse: parseBulkRounds,
            onImport: function (result, opts) {
                var imported = result.items || [];
                if (imported.length === 0) return false;
                if (!editRounds) editRounds = clone(rounds);
                if (opts && opts.replaceExisting) {
                    editRounds = imported;
                    editRoundIdx = 0;
                } else {
                    editRounds = editRounds.concat(imported);
                    editRoundIdx = editRounds.length - 1;
                }
                renderModalInputs();
                markWorkspaceDirty();
                showToast('Imported ' + imported.length + ' round' + (imported.length === 1 ? '' : 's') + '!', 'circle-check');
                return true;
            }
        });
    }

    function openBulkImport() {
        if (!bulkImportModal) initBulkImport();
        if (bulkImportModal) bulkImportModal.open();
    }

    function openSetupModal() {
        Sfx.play('click');
        editRoundIdx = currentRoundIdx;
        editRounds = clone(rounds);
        renderPresets();
        renderModalInputs();
        if (setsLib) setsLib.renderBar();
        if ($('setupModal')) $('setupModal').classList.add('open');
        refreshIcons();
    }

    function closeSetupModal() {
        Sfx.play('click');
        if ($('setupModal')) $('setupModal').classList.remove('open');
        if (editRounds) {
            var changed = JSON.stringify(getWorkspace().rounds) !== JSON.stringify(rounds);
            editRounds = null;
            if (changed) markWorkspaceDirty();
        }
    }

    function saveTempInputState(targetArr) {
        var arr = targetArr || editRounds;
        if (!arr || !arr[editRoundIdx]) return;
        var r = arr[editRoundIdx];
        if ($('roundTitleInput')) r.title = $('roundTitleInput').value;
        if ($('col1TitleInput')) r.col1Title = $('col1TitleInput').value.trim() || 'Die 1';
        if ($('col2TitleInput')) r.col2Title = $('col2TitleInput').value.trim() || 'Die 2';
        if ($('col3TitleInput')) r.col3Title = $('col3TitleInput').value.trim() || 'Die 3';
        if ($('toggleThirdDie')) r.col3Enabled = Boolean($('toggleThirdDie').checked);

        document.querySelectorAll('[id^="y_"]').forEach(function (inp, idx) { r.yellow[idx] = inp.value; });
        document.querySelectorAll('[id^="g_"]').forEach(function (inp, idx) { r.green[idx] = inp.value; });
        document.querySelectorAll('[id^="b_"]').forEach(function (inp, idx) { r.blue[idx] = inp.value; });
    }

    function renderModalInputs() {
        var r = (editRounds || rounds)[editRoundIdx];
        if (!r) return;
        if ($('modalRoundDisplay')) $('modalRoundDisplay').textContent = 'Round ' + (editRoundIdx + 1) + ' / ' + (editRounds || rounds).length;
        if ($('roundTitleInput')) $('roundTitleInput').value = r.title || '';
        if ($('col1TitleInput')) $('col1TitleInput').value = r.col1Title || 'Die 1';
        if ($('col2TitleInput')) $('col2TitleInput').value = r.col2Title || 'Die 2';
        if ($('col3TitleInput')) $('col3TitleInput').value = r.col3Title || 'Die 3';
        if ($('toggleThirdDie')) $('toggleThirdDie').checked = Boolean(r.col3Enabled);
        if ($('col3EditorCard')) $('col3EditorCard').classList.toggle('is-hidden', !r.col3Enabled);

        var buildInputs = function (containerId, prefix, data) {
            var container = $(containerId);
            if (!container) return;
            container.innerHTML = '';
            (data || []).forEach(function (val, idx) {
                var num = idx + 1;
                var row = document.createElement('div');
                row.className = 'flex gap-2 items-center';
                row.innerHTML =
                    '<span class="w-7 h-7 rounded-lg bg-surface-muted border-2 border-line flex items-center justify-center text-xs font-heading font-bold text-ink shrink-0">' + num + '</span>' +
                    '<input id="' + prefix + '_' + idx + '" class="w-full px-3 py-1.5 rounded-lg border-2 border-line-muted bg-canvas text-ink font-bold text-sm focus:border-blue focus:outline-none" />';
                var inp = row.querySelector('input');
                inp.value = val;
                inp.addEventListener('input', markWorkspaceDirty);
                container.appendChild(row);
            });
        };

        buildInputs('yellowInputs', 'y', r.yellow);
        buildInputs('greenInputs', 'g', r.green);
        buildInputs('blueInputs', 'b', r.blue);
    }

    function editPrevRound() {
        if (!editRounds || editRoundIdx <= 0) return;
        saveTempInputState();
        editRoundIdx--;
        renderModalInputs();
        Sfx.play('click');
    }

    function editNextRound() {
        if (!editRounds || editRoundIdx >= editRounds.length - 1) return;
        saveTempInputState();
        editRoundIdx++;
        renderModalInputs();
        Sfx.play('click');
    }

    function addNewRound() {
        if (!editRounds) editRounds = clone(rounds);
        saveTempInputState();
        editRounds.push(normalizeRound(clone(DEFAULT_ROUNDS[0])));
        editRoundIdx = editRounds.length - 1;
        renderModalInputs();
        markWorkspaceDirty();
        Sfx.play('click');
    }

    async function deleteCurrentRound() {
        if (!editRounds || editRounds.length <= 1) {
            if (typeof window.showAlertModal === 'function') {
                await window.showAlertModal('Cannot delete the only round!', { title: 'Cannot Delete', icon: 'alert-circle', iconColor: 'orange' });
            }
            return;
        }
        var confirmed = typeof window.showConfirmModal === 'function'
            ? await window.showConfirmModal('Delete this round?', { title: 'Delete Round?', confirmText: 'Delete', cancelText: 'Keep', icon: 'trash-2', iconColor: 'red' })
            : true;
        if (!confirmed) return;
        saveTempInputState();
        editRounds.splice(editRoundIdx, 1);
        if (editRoundIdx >= editRounds.length) editRoundIdx = editRounds.length - 1;
        renderModalInputs();
        markWorkspaceDirty();
        Sfx.play('click');
    }

    function saveAndStart() {
        if (editRounds) {
            saveTempInputState();
            rounds = editRounds.map(normalizeRound);
            editRounds = null;
        }
        saveGameState();
        if ($('setupModal')) $('setupModal').classList.remove('open');
        renderStartSummary();
        if ($('gameScreen') && !$('gameScreen').classList.contains('is-hidden')) {
            renderGameRound();
        }
        showToast('Rounds saved!', 'circle-check');
    }

    async function loadDefaults() {
        var confirmed = typeof window.showConfirmModal === 'function'
            ? await window.showConfirmModal('Reset all rounds and scores to default?', { title: 'Reset to Defaults?', confirmText: 'Reset', cancelText: 'Cancel', icon: 'rotate-ccw', iconColor: 'orange' })
            : true;
        if (!confirmed) return;
        try { localStorage.removeItem(STATE_KEY); } catch (e) {}
        editRounds = clone(DEFAULT_ROUNDS).map(normalizeRound);
        teams = [{ name: 'Team 1', score: 0 }, { name: 'Team 2', score: 0 }];
        currentRoundIdx = 0;
        editRoundIdx = 0;
        renderTeams();
        renderModalInputs();
        markWorkspaceDirty();
    }

    // --- Keyboard & Init ---
    function isAnyOverlayOpen() {
        return Boolean(document.querySelector(
            '.modal-overlay.open, .kk-import-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-drawer-overlay.open, .kk-sets-confirm-overlay.open, #universalInputModal:not(.hidden)'
        ));
    }

    function bindEvents() {
        $('toggleThirdDie')?.addEventListener('change', function (e) {
            if (editRounds && editRounds[editRoundIdx]) {
                editRounds[editRoundIdx].col3Enabled = Boolean(e.target.checked);
                if ($('col3EditorCard')) $('col3EditorCard').classList.toggle('is-hidden', !e.target.checked);
                markWorkspaceDirty();
            }
        });
        $('roundTitleInput')?.addEventListener('input', markWorkspaceDirty);
        $('col1TitleInput')?.addEventListener('input', markWorkspaceDirty);
        $('col2TitleInput')?.addEventListener('input', markWorkspaceDirty);
        $('col3TitleInput')?.addEventListener('input', markWorkspaceDirty);

        document.addEventListener('fullscreenchange', syncFullscreenUI);
        window.addEventListener('klasskit:theme-change', syncThemeIcon);

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') {
                if ($('setupModal') && $('setupModal').classList.contains('open')) {
                    closeSetupModal();
                    return;
                }
                if (isFullscreenFallback) toggleFullscreen();
                return;
            }
            if (isAnyOverlayOpen()) return;
            var active = document.activeElement;
            var tag = active && active.tagName ? active.tagName.toUpperCase() : '';
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (active && active.isContentEditable)) return;

            if (String(e.key || '').toUpperCase() === 'F') {
                e.preventDefault();
                toggleFullscreen();
                return;
            }

            if ($('gameScreen') && !$('gameScreen').classList.contains('is-hidden')) {
                if (e.code === 'Space') {
                    e.preventDefault();
                    rollDice();
                } else if (e.code === 'ArrowLeft') {
                    e.preventDefault();
                    changeRound(-1);
                } else if (e.code === 'ArrowRight') {
                    e.preventDefault();
                    changeRound(1);
                }
            }
        });
    }

    async function init() {
        try { isMuted = localStorage.getItem(MUTE_KEY) === 'true'; } catch (e) {}
        syncThemeIcon();
        updateSoundIcon();
        updateSpeakTimerUI();
        bindEvents();

        if (typeof window.requireAuth === 'function') {
            await window.requireAuth();
        }
        isHydrating = true;
        try {
            loadGameState();
            await loadFromCloud();
        } finally {
            isHydrating = false;
        }
        await initSetsLibrary();
        renderStartSummary();
        refreshIcons();
    }

    window.App = {
        init: init,
        startGame: startGame,
        exitToStart: exitToStart,
        rollDice: rollDice,
        selectDieRow: selectDieRow,
        changeRound: changeRound,
        updateScore: updateScore,
        addTeam: addTeam,
        removeTeam: removeTeam,
        startSpeakingTimer: startSpeakingTimer,
        toggleSpeakingTimer: toggleSpeakingTimer,
        resetSpeakingTimer: resetSpeakingTimer,
        openSetupModal: openSetupModal,
        closeSetupModal: closeSetupModal,
        editPrevRound: editPrevRound,
        editNextRound: editNextRound,
        addNewRound: addNewRound,
        deleteCurrentRound: deleteCurrentRound,
        saveAndStart: saveAndStart,
        loadDefaults: loadDefaults,
        loadPreset: loadPreset,
        openBulkImport: openBulkImport,
        toggleSound: toggleSound,
        toggleTheme: toggleTheme,
        toggleFullscreen: toggleFullscreen,
        _getState: function () { return { rounds: rounds, currentRoundIdx: currentRoundIdx, teams: teams, rolled: rolled }; }
    };

    var IS_SV_PLAYER = new URLSearchParams(location.search).has('player') || new URLSearchParams(location.search).has('sv');
    var rasBc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('role-and-speak-sync') : null;

    function broadcastRas() {
        if (!rasBc || IS_SV_PLAYER) return;
        try {
            rasBc.postMessage({
                type: 'state-update',
                rounds: rounds,
                currentRoundIdx: currentRoundIdx,
                rolled: rolled,
                teams: teams
            });
        } catch (_) {}
    }

    document.addEventListener('DOMContentLoaded', function () {
        init();
        if (rasBc) {
            if (IS_SV_PLAYER) {
                var retryId = null;
                rasBc.onmessage = function (evt) {
                    var d = evt && evt.data;
                    if (!d || d.type !== 'state-update') return;
                    if (retryId) { clearInterval(retryId); retryId = null; }
                    if (Array.isArray(d.rounds)) rounds = d.rounds;
                    if (typeof d.currentRoundIdx === 'number') currentRoundIdx = d.currentRoundIdx;
                    if (d.rolled) rolled = d.rolled;
                    if (Array.isArray(d.teams)) teams = d.teams;
                    $('startScreen')?.classList.add('is-hidden');
                    $('gameScreen')?.classList.remove('is-hidden');
                    if ($('roundDisplay')) $('roundDisplay').textContent = 'ROUND ' + (currentRoundIdx + 1) + ' / ' + rounds.length;
                    updateDiceFacesUI(rolled.d1 || 1, rolled.d2 || 6, rolled.d3 || 3, false);
                    updateComboBanner();
                    renderBoardColumns();
                    renderTeams();
                };
                var ping = function () { try { rasBc.postMessage({ type: 'player-ready' }); } catch (_) {} };
                ping();
                retryId = setInterval(ping, 700);
            } else {
                rasBc.onmessage = function (evt) {
                    if (evt.data && evt.data.type === 'player-ready') broadcastRas();
                };
                document.querySelector('[data-kk-sv-broadcast]')?.addEventListener('click', function () {
                    setTimeout(broadcastRas, 250);
                });
            }
        }
    });
})();
