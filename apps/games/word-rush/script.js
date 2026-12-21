/* ============================================
   WORD RUSH - The Final Countdown Race
   KlassKit Modernized Modular Script
   ============================================ */

(function () {
    'use strict';

    var THEME_KEY = 'theme_word-rush';
    var PREFS_KEY = 'kk_word_rush_prefs_v2';
    var FULL_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    var KIDS_EXCLUSIONS = ['Q', 'X', 'Z', 'J'];

    var PALETTE = [
        'bg-pink text-on-pink',
        'bg-orange text-on-orange',
        'bg-green text-on-green',
        'bg-blue text-on-blue'
    ];

    var RANDOM_CATEGORIES = [
        'Animals', 'Countries', 'Fruits', 'Jobs', 'Colors',
        'Action Verbs', 'Adjectives', 'In the Classroom', 'Sports',
        'Movies', 'Brands', 'Cities', 'Body Parts', 'Clothing',
        'Furniture', 'Transport', 'Hobbies', 'Drinks', 'Video Games'
    ];

    var STARTER_PACKS = [
        {
            id: 'a1',
            label: 'Beginner A1',
            categories: ['Animals', 'Colors', 'Fruits & Food', 'Classroom Objects', 'Body Parts', 'Family']
        },
        {
            id: 'everyday',
            label: 'Everyday Topics',
            categories: ['Countries & Cities', 'Jobs & Careers', 'Sports', 'Transport', 'Clothing', 'Drinks']
        },
        {
            id: 'grammar',
            label: 'Grammar & Verbs',
            categories: ['Action Verbs', 'Adjectives', 'Past Tense Verbs', 'Things You Do Daily', 'Plural Nouns']
        },
        {
            id: 'pop',
            label: 'Pop Culture',
            categories: ['Movies & TV', 'Video Games', 'Music & Bands', 'Famous Landmarks', 'Brands']
        },
        {
            id: 'academic',
            label: 'Academic B2',
            categories: ['Science & Tech', 'Environment', 'Emotions', 'Global Issues', 'Inventions']
        }
    ];

    var IS_PLAYER_WINDOW = new URLSearchParams(window.location ? window.location.search : '').has('player');
    var bc = typeof window.BroadcastChannel === 'function'
        ? new window.BroadcastChannel('word-rush-sync')
        : null;

    var setsLib = null;
    var bulkImportModal = null;
    var isHydrating = false;

    var settings = {
        time: 15,
        kidsMode: false,
        suddenDeath: false,
        sound: true,
        teamMode: false,
        eliminationMode: false,
        teamCount: 2
    };

    var gameState = {
        playlist: [],
        playlistIndex: 0,
        activeCategory: 'Any Word!',
        currentTurnTime: 15,
        remainingTime: 15,
        timerInterval: null,
        isRunning: false,
        isPaused: false,
        isTimeUp: false,
        lettersLeft: 26,
        claimedMap: {}, // { [letter]: { teamIndex } }
        claimHistory: [], // stack for undo
        teams: [
            { name: 'Team 1', score: 0, eliminated: false },
            { name: 'Team 2', score: 0, eliminated: false }
        ],
        activeTeamIndex: 0,
        isFullscreenFallback: false,
        audioCtx: null,
        syncTimeout: null,
        toastTimer: null,
        bcThrottle: null,
        bcLastTime: 0,
        playerRetryInterval: null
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
        clearTimeout(gameState.toastTimer);
        gameState.toastTimer = setTimeout(function () {
            banner.classList.remove('open');
        }, 2300);
    }

    function triggerConfetti() {
        if (IS_PLAYER_WINDOW || typeof window.confetti !== 'function') return;
        try {
            window.confetti({ particleCount: 140, spread: 70, origin: { y: 0.6 } });
        } catch (e) {}
    }

    // --- Web Audio SFX ---
    function playSound(type) {
        if (!settings.sound || IS_PLAYER_WINDOW) return;
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        try {
            if (!gameState.audioCtx) gameState.audioCtx = new Ctx();
            if (gameState.audioCtx.state === 'suspended' && typeof gameState.audioCtx.resume === 'function') {
                gameState.audioCtx.resume().catch(function () {});
            }
            var ctx = gameState.audioCtx;
            var now = ctx.currentTime;
            var osc = ctx.createOscillator();
            var gain = ctx.createGain();
            osc.connect(gain);
            gain.connect(ctx.destination);

            if (type === 'click') {
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(440, now);
                osc.frequency.exponentialRampToValueAtTime(660, now + 0.09);
                gain.gain.setValueAtTime(0.11, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
                osc.start(now);
                osc.stop(now + 0.11);
            } else if (type === 'tick') {
                osc.type = 'sine';
                osc.frequency.setValueAtTime(780, now);
                gain.gain.setValueAtTime(0.06, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
                osc.start(now);
                osc.stop(now + 0.065);
            } else if (type === 'alarm') {
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(220, now);
                osc.frequency.linearRampToValueAtTime(110, now + 0.24);
                gain.gain.setValueAtTime(0.12, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
                osc.start(now);
                osc.stop(now + 0.27);
            } else if (type === 'win') {
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(523.25, now);
                osc.frequency.setValueAtTime(659.25, now + 0.09);
                osc.frequency.setValueAtTime(783.99, now + 0.18);
                gain.gain.setValueAtTime(0.14, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
                osc.start(now);
                osc.stop(now + 0.37);
            } else {
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(320, now);
                osc.frequency.exponentialRampToValueAtTime(620, now + 0.25);
                gain.gain.setValueAtTime(0.1, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
                osc.start(now);
                osc.stop(now + 0.27);
            }
        } catch (e) {}
    }

    // --- Theme, Fullscreen & Prefs ---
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
        broadcastState({ immediate: true });
    }

    function syncSfxUI() {
        setSlotIcon('sfxIconSlot', settings.sound ? 'volume-2' : 'volume-x', settings.sound ? 'w-4 h-4 text-green-ink' : 'w-4 h-4 text-ink-muted');
    }

    function toggleSfx() {
        settings.sound = !settings.sound;
        if ($('soundToggle')) $('soundToggle').checked = settings.sound;
        syncSfxUI();
        savePrefs();
        syncToCloud();
    }

    function syncFullscreenUI() {
        var active = Boolean(document.fullscreenElement) || gameState.isFullscreenFallback;
        document.body.classList.toggle('is-stage-fullscreen', active);
        setSlotIcon('fullscreenIconSlot', active ? 'minimize-2' : 'maximize-2', 'w-4 h-4');
    }

    function toggleFullscreen() {
        var active = Boolean(document.fullscreenElement) || gameState.isFullscreenFallback;
        if (active) {
            gameState.isFullscreenFallback = false;
            if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
                document.exitFullscreen().catch(function () {});
            }
            syncFullscreenUI();
            return;
        }
        var root = document.documentElement;
        if (root && typeof root.requestFullscreen === 'function') {
            root.requestFullscreen().then(syncFullscreenUI).catch(function () {
                gameState.isFullscreenFallback = true;
                syncFullscreenUI();
            });
        } else {
            gameState.isFullscreenFallback = true;
            syncFullscreenUI();
        }
    }

    function savePrefs() {
        try {
            localStorage.setItem(PREFS_KEY, JSON.stringify(settings));
        } catch (e) {}
    }

    function loadPrefs() {
        try {
            var raw = localStorage.getItem(PREFS_KEY);
            if (!raw) return;
            var parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                settings = Object.assign({}, settings, parsed);
            }
        } catch (e) {}
    }

    function syncSetupControlsFromSettings() {
        if ($('timeSlider')) {
            $('timeSlider').value = String(settings.time);
            updateTimerLabel(settings.time);
        }
        if ($('kidsModeToggle')) $('kidsModeToggle').checked = Boolean(settings.kidsMode);
        if ($('suddenDeathToggle')) $('suddenDeathToggle').checked = Boolean(settings.suddenDeath);
        if ($('soundToggle')) $('soundToggle').checked = Boolean(settings.sound);
        if ($('teamModeToggle')) $('teamModeToggle').checked = Boolean(settings.teamMode);
        if ($('eliminationModeToggle')) $('eliminationModeToggle').checked = Boolean(settings.eliminationMode);
        if ($('teamCountSelect')) $('teamCountSelect').value = String(settings.teamCount || 2);
        if ($('teamConfigRow')) $('teamConfigRow').classList.toggle('is-hidden', !settings.teamMode);
        syncSfxUI();
    }

    function harvestSetupSettings() {
        settings.time = Number($('timeSlider') && $('timeSlider').value) || 15;
        settings.kidsMode = Boolean($('kidsModeToggle') && $('kidsModeToggle').checked);
        settings.suddenDeath = Boolean($('suddenDeathToggle') && $('suddenDeathToggle').checked);
        settings.sound = Boolean($('soundToggle') && $('soundToggle').checked);
        settings.teamMode = Boolean($('teamModeToggle') && $('teamModeToggle').checked);
        settings.eliminationMode = Boolean($('eliminationModeToggle') && $('eliminationModeToggle').checked);
        settings.teamCount = Number($('teamCountSelect') && $('teamCountSelect').value) || 2;
        savePrefs();
        syncSfxUI();
    }

    // --- Cloud & KlassKitSets Persistence ---
    function syncToCloud() {
        if (IS_PLAYER_WINDOW || isHydrating) return;
        if (setsLib) {
            setsLib.markDirty();
            return;
        }
        if (gameState.syncTimeout) clearTimeout(gameState.syncTimeout);
        gameState.syncTimeout = setTimeout(function () {
            if (typeof window.saveProgress === 'function') {
                window.saveProgress('word_rush', settings);
            }
        }, 1200);
    }

    async function loadFromCloud() {
        if (typeof window.loadProgress !== 'function') return;
        try {
            var cloudData = await window.loadProgress('word_rush');
            if (cloudData && typeof cloudData === 'object') {
                if (typeof cloudData.time === 'number') settings.time = cloudData.time;
                if (typeof cloudData.kidsMode === 'boolean') settings.kidsMode = cloudData.kidsMode;
                if (typeof cloudData.suddenDeath === 'boolean') settings.suddenDeath = cloudData.suddenDeath;
                if (typeof cloudData.sound === 'boolean') settings.sound = cloudData.sound;
                if (typeof cloudData.teamMode === 'boolean') settings.teamMode = cloudData.teamMode;
                if (typeof cloudData.eliminationMode === 'boolean') settings.eliminationMode = cloudData.eliminationMode;
                if (typeof cloudData.teamCount === 'number') settings.teamCount = cloudData.teamCount;
                syncSetupControlsFromSettings();
            }
        } catch (e) {}
    }

    function parsePlaylistText(raw) {
        return String(raw || '')
            .split(/[\n,]+/)
            .map(function (s) { return s.trim(); })
            .filter(Boolean);
    }

    function updatePlaylistCount() {
        var raw = ($('categoryPlaylistInput') && $('categoryPlaylistInput').value) || '';
        var items = parsePlaylistText(raw);
        if ($('playlistCountBadge')) {
            $('playlistCountBadge').textContent = items.length + (items.length === 1 ? ' round' : ' rounds');
        }
    }

    function getWorkspace() {
        var playlist = parsePlaylistText(($('categoryPlaylistInput') && $('categoryPlaylistInput').value) || '');
        return {
            category: ($('categoryInput') && $('categoryInput').value) || '',
            playlist: playlist,
            settings: Object.assign({}, settings)
        };
    }

    function applyWorkspace(ws) {
        if (!ws || typeof ws !== 'object') return;
        isHydrating = true;
        try {
            var playlist = Array.isArray(ws.playlist) ? ws.playlist.filter(Boolean) : [];
            if ($('categoryPlaylistInput')) $('categoryPlaylistInput').value = playlist.join('\n');
            if ($('categoryInput')) {
                $('categoryInput').value = ws.category || playlist[0] || ($('categoryInput').value || '');
            }
            if (ws.settings && typeof ws.settings === 'object') {
                settings = Object.assign({}, settings, ws.settings);
                syncSetupControlsFromSettings();
            }
            updatePlaylistCount();
        } finally {
            isHydrating = false;
        }
    }

    async function initSetsLibrary() {
        if (!window.KlassKitSets || typeof window.KlassKitSets.create !== 'function') return;
        setsLib = window.KlassKitSets.create({
            id: 'word-rush',
            appId: 'word-rush',
            title: 'Saved Word Rush Decks',
            accentColor: 'pink',
            unitLabel: 'deck',
            unitLabelPlural: 'decks',
            untitledLabel: 'Untitled Deck',
            unsavedSessionLabel: 'Unsaved Playlist',
            mountBar: '#sets-library-slot',
            enableCtrlS: true,
            storageKey: 'kk_word_rush_ws',
            libraryKey: 'kk_word_rush_sets',
            metaKey: 'kk_word_rush_meta',
            cloudToolKey: 'word_rush',
            useToolSetsTable: true,
            getWorkspace: getWorkspace,
            serializeSet: function (ws) {
                return {
                    category: String(ws.category || ''),
                    playlist: Array.isArray(ws.playlist) ? ws.playlist : [],
                    settings: ws.settings || settings
                };
            },
            deserializeSet: function (rec) {
                return {
                    category: String(rec.category || (Array.isArray(rec.playlist) && rec.playlist[0]) || ''),
                    playlist: Array.isArray(rec.playlist) ? rec.playlist : [],
                    settings: rec.settings || settings
                };
            },
            getSetMeta: function (rec) {
                var c = Array.isArray(rec.playlist) ? rec.playlist.length : (rec.category ? 1 : 0);
                return c + (c === 1 ? ' category' : ' categories');
            },
            isWorkspacePristine: function (ws) {
                return !ws || (!String(ws.category || '').trim() && (!Array.isArray(ws.playlist) || ws.playlist.length === 0));
            },
            applyWorkspace: applyWorkspace,
            createBlankWorkspace: function () {
                applyWorkspace({ category: '', playlist: [], settings: settings });
            },
            parseCloudPayload: function (raw) {
                if (!raw || typeof raw !== 'object') return {};
                return {
                    workspace: raw.workspace || null,
                    sets: raw.sets,
                    meta: raw.meta,
                    deletedIds: raw.deletedIds
                };
            },
            buildCloudPayload: function (arg) {
                var base = Object.assign({}, settings, {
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
            await setsLib.syncFromCloud();
        } finally {
            isHydrating = false;
        }
    }

    // --- Presets & Guided Bulk Import ---
    function renderPresets() {
        var container = $('wrPresetPills');
        if (!container) return;
        container.innerHTML = '';
        STARTER_PACKS.forEach(function (pack) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'preset-pill-btn';
            btn.textContent = pack.label;
            btn.onclick = function () { loadPreset(pack.id); };
            container.appendChild(btn);
        });
    }

    function loadPreset(packId) {
        var pack = STARTER_PACKS.find(function (p) { return p.id === packId; });
        if (!pack) return;
        if ($('categoryPlaylistInput')) $('categoryPlaylistInput').value = pack.categories.join('\n');
        if ($('categoryInput')) $('categoryInput').value = pack.categories[0] || '';
        updatePlaylistCount();
        if (setsLib) {
            setsLib.detachActiveSet();
            setsLib.markDirty();
        }
        showToast('Loaded "' + pack.label + '" (' + pack.categories.length + ' rounds)', 'sparkles');
    }

    function initBulkImport() {
        if (!window.KlassKitBulkImport || typeof window.KlassKitBulkImport.create !== 'function') return;
        bulkImportModal = window.KlassKitBulkImport.create({
            id: 'wr-bulk-import',
            title: 'Paste Category Playlist',
            subtitle: 'Paste one category per line or comma-separated',
            accentColor: 'pink',
            unitLabel: 'category',
            unitLabelPlural: 'categories',
            guideItems: [
                { label: 'One Per Line', syntax: 'Animals\nCountries\nAction Verbs', color: 'pink', desc: 'Creates a multi-round playlist.' },
                { label: 'Comma List', syntax: 'Food, Sports, Movies, Jobs', color: 'blue', desc: 'Also works seamlessly.' }
            ],
            placeholder: 'Animals\nFruits & Food\nAction Verbs\nCountries',
            template: 'Category 1\nCategory 2\nCategory 3\nCategory 4',
            sample: 'Animals\nCountries\nAction Verbs\nClassroom Objects\nFoods',
            options: [
                { id: 'replaceExisting', label: 'Replace current playlist (uncheck to append)', defaultChecked: true }
            ],
            parse: function (rawText) {
                var items = parsePlaylistText(rawText);
                var badges = items.map(function (c) { return { label: c, tone: 'pink', title: c }; });
                return { items: items, warnings: [], badges: badges };
            },
            onImport: function (result, opts) {
                var items = result.items || [];
                if (items.length === 0) return false;
                var plEl = $('categoryPlaylistInput');
                if (plEl) {
                    if (opts && opts.replaceExisting) {
                        plEl.value = items.join('\n');
                    } else {
                        var cur = plEl.value.trim();
                        plEl.value = cur ? (cur + '\n' + items.join('\n')) : items.join('\n');
                    }
                }
                if ($('categoryInput')) $('categoryInput').value = items[0];
                updatePlaylistCount();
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

    function updateTimerLabel(val) {
        if ($('timerValueDisplay')) $('timerValueDisplay').textContent = val + 's';
    }

    function randomizeCategory() {
        var cat = RANDOM_CATEGORIES[Math.floor(Math.random() * RANDOM_CATEGORIES.length)];
        if ($('categoryInput')) $('categoryInput').value = cat;
        if (setsLib && !isHydrating) setsLib.markDirty();
    }

    function randomizeLiveCategory() {
        var cat = RANDOM_CATEGORIES[Math.floor(Math.random() * RANDOM_CATEGORIES.length)];
        gameState.activeCategory = cat;
        if ($('displayCategory')) $('displayCategory').textContent = cat;
        resetBoard();
        playSound('click');
    }

    // --- Teams & Turns ---
    function initTeamsForSession() {
        var count = Math.max(2, Math.min(4, settings.teamCount || 2));
        gameState.teams = [];
        for (var i = 0; i < count; i++) {
            gameState.teams.push({ name: 'Team ' + (i + 1), score: 0, eliminated: false });
        }
        gameState.activeTeamIndex = 0;
        renderTeams();
    }

    function advanceActiveTeam() {
        if (!settings.teamMode || gameState.teams.length === 0) return;
        var total = gameState.teams.length;
        for (var step = 1; step <= total; step++) {
            var nextIdx = (gameState.activeTeamIndex + step) % total;
            if (!gameState.teams[nextIdx].eliminated) {
                gameState.activeTeamIndex = nextIdx;
                break;
            }
        }
        renderTeams();
    }

    function selectTeam(idx) {
        if (!gameState.teams[idx] || gameState.teams[idx].eliminated) return;
        gameState.activeTeamIndex = idx;
        renderTeams();
        broadcastState();
    }

    function renderTeams() {
        var card = $('teamTurnCard');
        var list = $('teamTurnList');
        if (!card || !list) return;
        card.classList.toggle('is-hidden', !settings.teamMode);
        if (!settings.teamMode) return;

        list.innerHTML = '';
        gameState.teams.forEach(function (team, idx) {
            var isActive = idx === gameState.activeTeamIndex && !team.eliminated;
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'team-turn-pill' +
                (isActive ? ' is-active-turn' : '') +
                (team.eliminated ? ' is-eliminated' : '');
            btn.innerHTML =
                '<div class="flex items-center justify-between gap-1">' +
                    '<span class="font-heading font-bold text-xs uppercase truncate">' + escapeHTML(team.name) + '</span>' +
                    '<span class="font-mono font-bold text-sm">' + team.score + '</span>' +
                '</div>' +
                '<div class="text-[10px] font-bold text-ink-muted">' +
                    (team.eliminated ? 'Eliminated' : (isActive ? '● Active Turn' : 'Waiting')) +
                '</div>';
            btn.onclick = function () { selectTeam(idx); };
            list.appendChild(btn);
        });
    }

    // --- Game Flow ---
    function buildActivePlaylist() {
        var typedCat = String(($('categoryInput') && $('categoryInput').value) || '').trim();
        var pl = parsePlaylistText(($('categoryPlaylistInput') && $('categoryPlaylistInput').value) || '');
        if (pl.length === 0) {
            return [typedCat || 'Any Word!'];
        }
        if (typedCat && pl.indexOf(typedCat) === -1) {
            pl.unshift(typedCat);
        }
        return pl;
    }

    function startGame() {
        harvestSetupSettings();
        syncToCloud();

        gameState.playlist = buildActivePlaylist();
        gameState.playlistIndex = 0;
        gameState.activeCategory = gameState.playlist[0];
        gameState.currentTurnTime = settings.time;
        gameState.isPaused = false;
        gameState.isTimeUp = false;

        initTeamsForSession();
        updateCategoryHeaderUI();

        if ($('setup-screen')) $('setup-screen').classList.add('hidden');
        if ($('game-screen')) $('game-screen').classList.remove('hidden');
        if ($('setupNavBtn')) $('setupNavBtn').classList.remove('is-hidden');

        playSound('start');
        generateGrid();
        resetTurnTimer();
        broadcastState({ immediate: true });
        refreshIcons();
    }

    function updateCategoryHeaderUI() {
        if ($('displayCategory')) $('displayCategory').textContent = gameState.activeCategory;
        if ($('roundPlaylistBadge')) {
            var total = Math.max(1, gameState.playlist.length);
            $('roundPlaylistBadge').textContent = 'Round ' + (gameState.playlistIndex + 1) + ' / ' + total;
        }
    }

    function nextCategory() {
        if (gameState.playlist.length === 0) return;
        gameState.playlistIndex = (gameState.playlistIndex + 1) % gameState.playlist.length;
        gameState.activeCategory = gameState.playlist[gameState.playlistIndex];
        updateCategoryHeaderUI();
        resetBoard();
        playSound('click');
    }

    function prevCategory() {
        if (gameState.playlist.length === 0) return;
        gameState.playlistIndex = (gameState.playlistIndex - 1 + gameState.playlist.length) % gameState.playlist.length;
        gameState.activeCategory = gameState.playlist[gameState.playlistIndex];
        updateCategoryHeaderUI();
        resetBoard();
        playSound('click');
    }

    function restartGame() {
        stopTimer();
        if ($('game-screen')) $('game-screen').classList.add('hidden');
        if ($('setup-screen')) $('setup-screen').classList.remove('hidden');
        if ($('setupNavBtn')) $('setupNavBtn').classList.add('is-hidden');
        broadcastState({ immediate: true });
    }

    function getAlphabetForMode() {
        return settings.kidsMode
            ? FULL_ALPHABET.filter(function (l) { return KIDS_EXCLUSIONS.indexOf(l) === -1; })
            : FULL_ALPHABET.slice();
    }

    function generateGrid() {
        var grid = $('letterGrid');
        if (!grid) return;
        grid.innerHTML = '';
        gameState.claimedMap = {};
        gameState.claimHistory = [];
        hideStatusCallout();

        var alpha = getAlphabetForMode();
        gameState.lettersLeft = alpha.length;

        alpha.forEach(function (letter, idx) {
            var colorClass = PALETTE[idx % PALETTE.length];
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'letter-tile-btn ' + colorClass;
            btn.setAttribute('data-letter', letter);
            btn.setAttribute('data-palette', colorClass);
            btn.textContent = letter;
            btn.onclick = function () { handleLetterClick(btn); };
            grid.appendChild(btn);
        });
        updateUndoUI();
    }

    function updateUndoUI() {
        var btn = $('undoBtn');
        if (btn) btn.disabled = gameState.claimHistory.length === 0;
    }

    function handleLetterClick(btn) {
        if (!btn || btn.disabled || gameState.isTimeUp) return;
        var letter = btn.getAttribute('data-letter') || btn.textContent.trim();
        var prevTurnTime = gameState.currentTurnTime;
        var teamIdx = gameState.activeTeamIndex;

        playSound('click');
        btn.disabled = true;
        btn.classList.add('is-claimed');
        var teamTag = settings.teamMode && gameState.teams[teamIdx]
            ? '<span class="tile-team-tag">T' + (teamIdx + 1) + '</span>'
            : '';
        btn.innerHTML = '<i data-lucide="check" class="w-7 h-7"></i>' + teamTag;
        refreshIcons();

        gameState.claimedMap[letter] = { teamIndex: teamIdx };
        gameState.claimHistory.push({
            letter: letter,
            prevTurnTime: prevTurnTime,
            teamIndex: teamIdx
        });
        gameState.lettersLeft--;
        updateUndoUI();

        if (settings.teamMode && gameState.teams[teamIdx]) {
            gameState.teams[teamIdx].score += 1;
            advanceActiveTeam();
        }

        if (settings.suddenDeath && gameState.currentTurnTime > 3) {
            gameState.currentTurnTime--;
        }

        if (gameState.lettersLeft <= 0) {
            stopTimer();
            playSound('win');
            triggerConfetti();
            if ($('timerDisplay')) $('timerDisplay').textContent = 'WIN';
            showStatusCallout('Board Cleared!', 'Every available letter was claimed!', false);
            broadcastState({ immediate: true });
            return;
        }

        resetTurnTimer();
        broadcastState({ immediate: true });
    }

    function undoLastLetter() {
        if (gameState.claimHistory.length === 0) return;
        var entry = gameState.claimHistory.pop();
        var btn = document.querySelector('#letterGrid button[data-letter="' + entry.letter + '"]');
        if (btn) {
            btn.disabled = false;
            btn.classList.remove('is-claimed');
            btn.textContent = entry.letter;
        }
        delete gameState.claimedMap[entry.letter];
        gameState.lettersLeft++;
        gameState.currentTurnTime = entry.prevTurnTime;
        gameState.isTimeUp = false;
        hideStatusCallout();

        if (settings.teamMode && gameState.teams[entry.teamIndex]) {
            gameState.teams[entry.teamIndex].score = Math.max(0, gameState.teams[entry.teamIndex].score - 1);
            gameState.activeTeamIndex = entry.teamIndex;
            renderTeams();
        }

        updateUndoUI();
        resetTurnTimer();
        playSound('click');
        broadcastState({ immediate: true });
        showToast('Restored letter "' + entry.letter + '"', 'undo-2');
    }

    function resetBoard() {
        gameState.currentTurnTime = settings.time;
        gameState.isTimeUp = false;
        gameState.isPaused = false;
        if (settings.teamMode) {
            gameState.teams.forEach(function (t) { t.eliminated = false; });
            gameState.activeTeamIndex = 0;
            renderTeams();
        }
        generateGrid();
        resetTurnTimer();
        broadcastState({ immediate: true });
    }

    function resetTurnTimer() {
        stopTimer();
        gameState.isPaused = false;
        gameState.isTimeUp = false;
        gameState.remainingTime = gameState.currentTurnTime;
        hideStatusCallout();

        var tc = $('timerContainer');
        if (tc) tc.classList.remove('timer-urgent');
        var bar = $('timerBar');
        if (bar) {
            bar.classList.remove('bg-pink');
            bar.classList.add('bg-green');
        }
        updatePauseBtnUI();
        updateTimerDisplay();
        startTimer();
    }

    function updatePauseBtnUI() {
        if ($('pauseBtnLabel')) $('pauseBtnLabel').textContent = gameState.isPaused ? 'Resume' : 'Pause';
        setSlotIcon('pauseBtnIconSlot', gameState.isPaused ? 'play' : 'pause', 'w-4 h-4');
        if ($('timerSubLabel')) {
            $('timerSubLabel').textContent = gameState.isPaused ? 'Paused' : (gameState.isTimeUp ? "Time's Up!" : 'Seconds Left');
        }
    }

    function togglePause() {
        if (gameState.isTimeUp) return;
        gameState.isPaused = !gameState.isPaused;
        updatePauseBtnUI();
        broadcastState({ immediate: true });
    }

    function startTimer() {
        if (gameState.isRunning) return;
        gameState.isRunning = true;

        gameState.timerInterval = setInterval(function () {
            if (gameState.isPaused) return;
            gameState.remainingTime--;
            updateTimerDisplay();

            if (gameState.remainingTime <= 5 && gameState.remainingTime > 0) {
                playSound('tick');
                var tc = $('timerContainer');
                var bar = $('timerBar');
                if (tc) tc.classList.add('timer-urgent');
                if (bar) {
                    bar.classList.remove('bg-green');
                    bar.classList.add('bg-pink');
                }
            }

            if (gameState.remainingTime <= 0) {
                stopTimer();
                gameState.isTimeUp = true;
                playSound('alarm');
                if ($('timerDisplay')) $('timerDisplay').textContent = '00';
                updatePauseBtnUI();

                var activeTeam = settings.teamMode && gameState.teams[gameState.activeTeamIndex]
                    ? gameState.teams[gameState.activeTeamIndex].name
                    : '';
                var msg = activeTeam ? (activeTeam + ' ran out of time!') : 'Countdown reached zero!';
                showStatusCallout("Time's Up!", msg, settings.teamMode && settings.eliminationMode);
                broadcastState({ immediate: true });
            }
        }, 1000);
    }

    function stopTimer() {
        clearInterval(gameState.timerInterval);
        gameState.timerInterval = null;
        gameState.isRunning = false;
    }

    function updateTimerDisplay() {
        var display = $('timerDisplay');
        var bar = $('timerBar');
        if (gameState.remainingTime >= 0) {
            if (display) {
                display.textContent = gameState.remainingTime < 10 ? ('0' + gameState.remainingTime) : String(gameState.remainingTime);
            }
            if (bar) {
                var pct = Math.max(0, Math.min(100, (gameState.remainingTime / Math.max(1, gameState.currentTurnTime)) * 100));
                bar.style.width = pct + '%';
            }
        }
        broadcastState();
    }

    function showStatusCallout(title, desc, showEliminate) {
        var box = $('statusCallout');
        if (!box) return;
        if ($('calloutTitle')) $('calloutTitle').textContent = title;
        if ($('calloutDesc')) $('calloutDesc').textContent = desc;
        if ($('eliminateTeamBtn')) $('eliminateTeamBtn').classList.toggle('is-hidden', !showEliminate);
        box.classList.remove('is-hidden');
    }

    function hideStatusCallout() {
        if ($('statusCallout')) $('statusCallout').classList.add('is-hidden');
    }

    function eliminateActiveTeam() {
        if (!settings.teamMode || !gameState.teams[gameState.activeTeamIndex]) return;
        gameState.teams[gameState.activeTeamIndex].eliminated = true;
        var alive = gameState.teams.filter(function (t) { return !t.eliminated; });
        if (alive.length <= 1) {
            renderTeams();
            var champ = alive[0] ? alive[0].name : 'Winner';
            playSound('win');
            triggerConfetti();
            showStatusCallout(champ + ' Wins!', 'Last team standing!', false);
            broadcastState({ immediate: true });
            return;
        }
        advanceActiveTeam();
        resetTurnTimer();
        broadcastState({ immediate: true });
    }

    function resumeAfterTimeout() {
        if (settings.teamMode) advanceActiveTeam();
        resetTurnTimer();
        broadcastState({ immediate: true });
    }

    // --- Broadcast Sync (Teacher <-> Student View) ---
    function broadcastState(options) {
        if (!bc || IS_PLAYER_WINDOW) return;
        var now = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
        var minInterval = options && options.immediate ? 0 : 80;
        if (gameState.bcThrottle) clearTimeout(gameState.bcThrottle);
        var go = function () {
            gameState.bcLastTime = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
            performBroadcast();
        };
        if (now - gameState.bcLastTime >= minInterval) go();
        else gameState.bcThrottle = setTimeout(go, minInterval - (now - gameState.bcLastTime));
    }

    function broadcastFullState() {
        broadcastState({ immediate: true });
    }

    function performBroadcast() {
        var gs = $('game-screen');
        var gameVisible = Boolean(gs && !gs.classList.contains('hidden'));
        var letterBtns = [];
        document.querySelectorAll('#letterGrid button').forEach(function (btn) {
            letterBtns.push({
                letter: btn.getAttribute('data-letter') || '',
                html: btn.innerHTML,
                disabled: btn.disabled,
                className: btn.className
            });
        });

        bc.postMessage({
            type: 'state-update',
            gameVisible: gameVisible,
            category: ($('displayCategory') && $('displayCategory').textContent) || '',
            roundBadge: ($('roundPlaylistBadge') && $('roundPlaylistBadge').textContent) || '',
            timerDisplay: ($('timerDisplay') && $('timerDisplay').textContent) || '',
            timerPct: ($('timerBar') && $('timerBar').style.width) || '100%',
            isUrgent: Boolean($('timerContainer') && $('timerContainer').classList.contains('timer-urgent')),
            isPaused: gameState.isPaused,
            isTimeUp: gameState.isTimeUp,
            teamMode: settings.teamMode,
            teams: gameState.teams,
            activeTeamIndex: gameState.activeTeamIndex,
            letterBtns: letterBtns,
            isDark: document.documentElement.classList.contains('dark')
        });
    }

    function initStudentView() {
        document.title = 'Student View | Word Rush';
        ['btn-open-player', 'setupNavBtn', 'sfxToggleBtn', 'catNavBtns', 'timerActions', 'boardFooterActions', 'statusCalloutActions', 'keyboardHintLine'].forEach(function (id) {
            var el = $(id);
            if (el) el.classList.add('is-hidden');
        });
        if ($('player-toolbar')) $('player-toolbar').classList.remove('hidden');
        if ($('setup-screen')) $('setup-screen').classList.add('hidden');

        if (bc) {
            bc.onmessage = function (evt) {
                var data = evt && evt.data;
                if (!data || data.type !== 'state-update') return;
                if (gameState.playerRetryInterval) {
                    clearInterval(gameState.playerRetryInterval);
                    gameState.playerRetryInterval = null;
                }
                if (typeof data.isDark === 'boolean') {
                    document.documentElement.classList.toggle('dark', data.isDark);
                    syncThemeIcon();
                }

                if (data.gameVisible) {
                    if ($('setup-screen')) $('setup-screen').classList.add('hidden');
                    if ($('game-screen')) $('game-screen').classList.remove('hidden');

                    if ($('displayCategory')) $('displayCategory').textContent = data.category || '';
                    if ($('roundPlaylistBadge')) $('roundPlaylistBadge').textContent = data.roundBadge || '';
                    if ($('timerDisplay')) $('timerDisplay').textContent = data.timerDisplay || '';
                    if ($('timerBar')) $('timerBar').style.width = data.timerPct || '100%';
                    if ($('timerContainer')) $('timerContainer').classList.toggle('timer-urgent', Boolean(data.isUrgent));
                    if ($('timerSubLabel')) {
                        $('timerSubLabel').textContent = data.isPaused ? 'Paused' : (data.isTimeUp ? "Time's Up!" : 'Seconds Left');
                    }

                    if (data.teamMode && Array.isArray(data.teams)) {
                        settings.teamMode = true;
                        gameState.teams = data.teams;
                        gameState.activeTeamIndex = data.activeTeamIndex || 0;
                        renderTeams();
                    } else if ($('teamTurnCard')) {
                        $('teamTurnCard').classList.add('is-hidden');
                    }

                    var grid = $('letterGrid');
                    if (grid && Array.isArray(data.letterBtns) && data.letterBtns.length > 0) {
                        if (grid.children.length !== data.letterBtns.length) grid.innerHTML = '';
                        data.letterBtns.forEach(function (b, i) {
                            var el = grid.children[i];
                            if (!el) {
                                el = document.createElement('button');
                                el.type = 'button';
                                grid.appendChild(el);
                            }
                            el.className = b.className;
                            el.innerHTML = b.html;
                            el.disabled = b.disabled;
                            el.style.pointerEvents = 'none';
                        });
                        refreshIcons();
                    }
                } else if ($('game-screen')) {
                    $('game-screen').classList.add('hidden');
                }

                var sd = $('student-info-display');
                if (sd) sd.textContent = data.gameVisible ? (data.category || 'Live') : 'Waiting...';
            };

            var ping = function () { bc.postMessage({ type: 'player-ready' }); };
            ping();
            gameState.playerRetryInterval = setInterval(ping, 2000);
        }
        refreshIcons();
    }

    // --- Event Binding & Boot ---
    function isAnyOverlayOpen() {
        return Boolean(document.querySelector(
            '.kk-import-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-drawer-overlay.open, .kk-sets-confirm-overlay.open, #universalInputModal:not(.hidden)'
        ));
    }

    function bindEvents() {
        $('categoryInput')?.addEventListener('input', function () {
            if (!isHydrating && setsLib) setsLib.markDirty();
        });
        $('categoryPlaylistInput')?.addEventListener('input', function () {
            updatePlaylistCount();
            if (!isHydrating && setsLib) setsLib.markDirty();
        });
        $('teamModeToggle')?.addEventListener('change', function (e) {
            var checked = Boolean(e.target.checked);
            if ($('teamConfigRow')) $('teamConfigRow').classList.toggle('is-hidden', !checked);
        });
        $('btn-open-player')?.addEventListener('click', function () {
            if (window.KlassKitStudentView) {
                window.KlassKitStudentView.broadcast({
                    appId: 'word-rush',
                    appTitle: 'Word Rush',
                    url: window.location.href
                });
                return;
            }
            window.open(window.location.pathname + '?player=1', 'rush-student', 'width=1280,height=800,menubar=no,toolbar=no,location=no,status=no');
        });

        document.addEventListener('fullscreenchange', syncFullscreenUI);
        window.addEventListener('klasskit:theme-change', syncThemeIcon);

        document.addEventListener('keydown', function (e) {
            if (isAnyOverlayOpen()) return;
            var active = document.activeElement;
            var tag = active && active.tagName ? active.tagName.toUpperCase() : '';
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (active && active.isContentEditable)) return;

            if (e.key === 'Escape' && gameState.isFullscreenFallback) {
                toggleFullscreen();
                return;
            }
            if (IS_PLAYER_WINDOW) return;
            if (!$('game-screen') || $('game-screen').classList.contains('hidden')) return;

            if (e.code === 'Space') {
                e.preventDefault();
                togglePause();
                return;
            }
            if (e.key === 'Backspace' || ((e.ctrlKey || e.metaKey) && String(e.key || '').toLowerCase() === 'z')) {
                e.preventDefault();
                undoLastLetter();
                return;
            }

            var upper = String(e.key || '').toUpperCase();
            if (/^[A-Z]$/.test(upper) && !e.ctrlKey && !e.metaKey && !e.altKey) {
                var btn = document.querySelector('#letterGrid button[data-letter="' + upper + '"]');
                if (btn && !btn.disabled) {
                    e.preventDefault();
                    handleLetterClick(btn);
                }
            }
        });
    }

    async function init() {
        loadPrefs();
        syncThemeIcon();
        syncSetupControlsFromSettings();
        bindEvents();

        if (IS_PLAYER_WINDOW) {
            initStudentView();
            return;
        }

        if (typeof window.requireAuth === 'function') {
            await window.requireAuth();
        }
        renderPresets();
        randomizeCategory();
        await loadFromCloud();
        await initSetsLibrary();
        updatePlaylistCount();

        if (bc) {
            bc.onmessage = function (evt) {
                if (evt && evt.data && evt.data.type === 'player-ready') broadcastFullState();
            };
        }
        refreshIcons();
    }

    window.App = {
        init: init,
        startGame: startGame,
        restartGame: restartGame,
        resetBoard: resetBoard,
        resetTurnTimer: resetTurnTimer,
        togglePause: togglePause,
        undoLastLetter: undoLastLetter,
        nextCategory: nextCategory,
        prevCategory: prevCategory,
        randomizeCategory: randomizeCategory,
        randomizeLiveCategory: randomizeLiveCategory,
        updateTimerLabel: updateTimerLabel,
        eliminateActiveTeam: eliminateActiveTeam,
        resumeAfterTimeout: resumeAfterTimeout,
        openBulkImport: openBulkImport,
        loadPreset: loadPreset,
        toggleTheme: toggleTheme,
        toggleSfx: toggleSfx,
        toggleFullscreen: toggleFullscreen,
        _getState: function () { return { settings: settings, gameState: gameState }; }
    };

    document.addEventListener('DOMContentLoaded', function () {
        init();
    });
})();
