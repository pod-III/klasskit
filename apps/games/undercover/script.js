/* ============================================
   UNDERCOVER - Social Deduction ESL Game
   KlassKit Modernized Edition
   ============================================ */
(function () {
    'use strict';

    const WORD_PACKS = {
        food: {
            label: 'Food & Drink',
            pairs: [
                ['Apple', 'Pear'], ['Coffee', 'Tea'], ['Burger', 'Sandwich'],
                ['Pizza', 'Pasta'], ['Cake', 'Pie'], ['Cookie', 'Biscuit'],
                ['Chocolate', 'Candy'], ['Lemon', 'Lime'], ['Soup', 'Stew'],
                ['Breakfast', 'Lunch'], ['Fork', 'Spoon'], ['Water', 'Soda'],
                ['Rice', 'Noodle'], ['Chicken', 'Duck'], ['Milk', 'Yogurt'],
                ['Salt', 'Sugar'], ['Ketchup', 'Mustard'], ['Butter', 'Cheese'],
                ['Strawberry', 'Raspberry'], ['Orange', 'Tangerine']
            ]
        },
        animals: {
            label: 'Animals',
            pairs: [
                ['Cat', 'Dog'], ['Tiger', 'Lion'], ['Horse', 'Donkey'],
                ['Eagle', 'Falcon'], ['Shark', 'Whale'], ['Frog', 'Toad'],
                ['Butterfly', 'Moth'], ['Bee', 'Wasp'], ['Rabbit', 'Hare'],
                ['Turtle', 'Tortoise'], ['Crocodile', 'Alligator'], ['Dolphin', 'Porpoise'],
                ['Monkey', 'Gorilla'], ['Snake', 'Lizard'], ['Wolf', 'Fox']
            ]
        },
        school: {
            label: 'School & Study',
            pairs: [
                ['School', 'University'], ['Teacher', 'Professor'], ['Student', 'Pupil'],
                ['Pen', 'Pencil'], ['Notebook', 'Textbook'], ['Library', 'Bookstore'],
                ['Eraser', 'Correction Tape'], ['Homework', 'Assignment'], ['Recess', 'Break'],
                ['Math', 'Physics'], ['Exam', 'Quiz'], ['Desk', 'Table']
            ]
        },
        tech: {
            label: 'Tech & Objects',
            pairs: [
                ['Laptop', 'Tablet'], ['Smartphone', 'Smartwatch'], ['Mouse', 'Trackpad'],
                ['Headphones', 'Earbuds'], ['Blog', 'Podcast'], ['Vlog', 'Livestream'],
                ['Car', 'Bus'], ['Motorcycle', 'Bicycle'], ['Train', 'Subway'],
                ['Helicopter', 'Airplane'], ['Boat', 'Ship'], ['Clock', 'Watch'],
                ['Glass', 'Cup'], ['Door', 'Gate'], ['Key', 'Password'],
                ['Shoes', 'Sandals'], ['Hat', 'Cap'], ['Glasses', 'Sunglasses']
            ]
        },
        places: {
            label: 'Places & Nature',
            pairs: [
                ['Beach', 'Pool'], ['River', 'Lake'], ['Ocean', 'Sea'],
                ['Mountain', 'Hill'], ['Forest', 'Jungle'], ['City', 'Town'],
                ['Sun', 'Moon'], ['Star', 'Planet'], ['Rain', 'Snow'],
                ['Summer', 'Spring'], ['Winter', 'Autumn'], ['Cinema', 'Theater'],
                ['Park', 'Garden'], ['Hotel', 'Motel'], ['Kitchen', 'Restaurant']
            ]
        },
        feelings: {
            label: 'Feelings & Roles',
            pairs: [
                ['Happy', 'Excited'], ['Sad', 'Depressed'], ['Angry', 'Annoyed'],
                ['Love', 'Like'], ['Run', 'Jog'], ['Walk', 'Stroll'],
                ['Sing', 'Hum'], ['Laugh', 'Smile'], ['Cry', 'Sob'],
                ['King', 'President'], ['Queen', 'Princess'], ['Ghost', 'Zombie'],
                ['Vampire', 'Werewolf'], ['Angel', 'Fairy'], ['Hero', 'Villain']
            ]
        },
        sports: {
            label: 'Sports & Hobbies',
            pairs: [
                ['Soccer', 'Basketball'], ['Tennis', 'Badminton'], ['Swimming', 'Diving'],
                ['Guitar', 'Violin'], ['Piano', 'Keyboard'], ['Painting', 'Drawing'],
                ['Chess', 'Checkers'], ['Video Game', 'Board Game'], ['Running', 'Hiking']
            ]
        }
    };

    const ESL_CLUE_STARTERS = [
        'It is a kind of...',
        'You usually see or use this in...',
        'It looks, tastes, or feels...',
        'People do or use this when...',
        'It is similar to, but different from...',
        'You would NOT want this if...'
    ];

    const AVATAR_TONES = [
        'bg-blue text-on-blue',
        'bg-pink text-on-pink',
        'bg-orange text-on-orange',
        'bg-green text-on-green'
    ];

    const DEFAULT_DEMO_PLAYERS = ['Maya', 'Leo', 'Siti', 'Budi', 'Aria', 'Kai'];

    const defaultConfig = {
        playerNames: [...DEFAULT_DEMO_PLAYERS],
        spies: 1,
        mrWhite: 0,
        wordMode: 'random', // 'random' | 'custom' | 'multi'
        topic: 'all',
        customWord1: '',
        customWord2: '',
        multiCivWords: '',
        multiSpyWord: ''
    };

    function loadInitialConfig() {
        try {
            const raw = localStorage.getItem('undercoverConfig');
            if (!raw) return { ...defaultConfig };
            const parsed = JSON.parse(raw);
            if (parsed.useCustomWords !== undefined && !parsed.wordMode) {
                parsed.wordMode = parsed.useCustomWords ? 'custom' : 'random';
                delete parsed.useCustomWords;
            }
            return normalizeUndercoverConfig(parsed);
        } catch (e) {
            return { ...defaultConfig };
        }
    }

    function normalizeUndercoverConfig(raw) {
        const src = raw && typeof raw === 'object' ? raw : {};
        let wordMode = src.wordMode || 'random';
        if (src.useCustomWords !== undefined && !src.wordMode) {
            wordMode = src.useCustomWords ? 'custom' : 'random';
        }
        if (wordMode !== 'random' && wordMode !== 'custom' && wordMode !== 'multi') {
            wordMode = 'random';
        }
        const topic = typeof src.topic === 'string' && (src.topic === 'all' || WORD_PACKS[src.topic]) ? src.topic : 'all';
        const names = Array.isArray(src.playerNames)
            ? src.playerNames.map(n => String(n || '').trim()).filter(Boolean)
            : [];
        const total = names.length;
        const maxSpies = total >= 3 ? Math.max(1, total - 2) : 1;
        return {
            playerNames: names,
            spies: Math.min(maxSpies, Math.max(1, Number(src.spies) || 1)),
            mrWhite: Math.max(0, Math.min(1, Number(src.mrWhite) || 0)),
            wordMode,
            topic,
            customWord1: typeof src.customWord1 === 'string' ? src.customWord1 : '',
            customWord2: typeof src.customWord2 === 'string' ? src.customWord2 : '',
            multiCivWords: typeof src.multiCivWords === 'string' ? src.multiCivWords : '',
            multiSpyWord: typeof src.multiSpyWord === 'string' ? src.multiSpyWord : ''
        };
    }

    const state = {
        screen: 'setup', // 'setup' | 'pass' | 'reveal' | 'discussion' | 'gameover'
        lastScreen: null,
        timer: null,
        timeLeft: 0,
        usedPairsByTopic: {},
        muted: localStorage.getItem('kk_undercover_muted') === '1',
        clueIndex: 0,
        teacherPeek: false,
        config: loadInitialConfig(),
        game: {
            round: 1,
            players: [],
            currentTurnIndex: 0,
            starterPlayerId: null,
            civWord: '',
            spyWord: '',
            eliminatedPlayer: null,
            winner: ''
        }
    };

    let setsLib = null;
    let bulkStudentsModal = null;
    let isBootstrapped = false;
    let isHydrating = false;
    let saveConfigTimeout = null;

    // --- Zero-Leak Web Audio SFX ---
    const AudioFX = {
        ctx: null,
        getCtx() {
            if (state.muted) return null;
            if (!this.ctx) {
                const Ctx = window.AudioContext || window.webkitAudioContext;
                if (!Ctx) return null;
                this.ctx = new Ctx();
            }
            if (this.ctx.state === 'suspended') {
                this.ctx.resume().catch(() => {});
            }
            return this.ctx;
        },
        tone(freq, dur, type = 'sine', vol = 0.08, delay = 0) {
            const ctx = this.getCtx();
            if (!ctx) return;
            const now = ctx.currentTime + delay;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, now);
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.exponentialRampToValueAtTime(vol, now + 0.012);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + dur + 0.02);
        },
        click() { this.tone(520, 0.06, 'triangle', 0.06); },
        reveal() {
            this.tone(440, 0.1, 'sine', 0.07, 0);
            this.tone(660, 0.14, 'sine', 0.07, 0.07);
        },
        tick() { this.tone(760, 0.045, 'square', 0.03); },
        urgentTick() { this.tone(980, 0.07, 'square', 0.055); },
        buzzer() {
            this.tone(220, 0.28, 'sawtooth', 0.08, 0);
            this.tone(185, 0.34, 'sawtooth', 0.08, 0.14);
        },
        eliminate() {
            this.tone(310, 0.14, 'triangle', 0.08, 0);
            this.tone(210, 0.22, 'triangle', 0.08, 0.1);
        },
        win() {
            [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
                this.tone(f, 0.18, 'triangle', 0.08, i * 0.09);
            });
        }
    };

    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function showToast(msg, type = 'info') {
        let el = document.getElementById('uc-toast');
        if (!el) {
            el = document.createElement('div');
            el.id = 'uc-toast';
            document.body.appendChild(el);
        }
        const tone = type === 'error'
            ? 'bg-pink text-on-pink'
            : type === 'success'
                ? 'bg-green text-on-green'
                : 'bg-blue text-on-blue';
        el.className = `fixed bottom-5 left-1/2 -translate-x-1/2 z-[600] px-5 py-2.5 rounded-2xl border-3 border-line shadow-hard-md font-heading font-bold text-xs sm:text-sm uppercase tracking-wider transition-all duration-200 pointer-events-none ${tone}`;
        el.textContent = msg;
        el.style.opacity = '1';
        clearTimeout(el._timer);
        el._timer = setTimeout(() => { el.style.opacity = '0'; }, 2400);
    }

    // --- Legacy IndexedDB Reader (non-destructive migration into KlassKitSets) ---
    async function readLegacyUndercoverIDB() {
        return new Promise((resolve) => {
            if (typeof indexedDB === 'undefined') { resolve([]); return; }
            let req;
            try {
                req = indexedDB.open('UndercoverLibrary', 1);
            } catch (e) {
                resolve([]);
                return;
            }
            req.onerror = () => resolve([]);
            req.onupgradeneeded = (event) => {
                const database = event.target.result;
                if (!database.objectStoreNames.contains('sets')) {
                    const store = database.createObjectStore('sets', { keyPath: 'id', autoIncrement: true });
                    store.createIndex('name', 'name', { unique: false });
                    store.createIndex('lastUsed', 'lastUsed', { unique: false });
                    store.createIndex('usageCount', 'usageCount', { unique: false });
                }
            };
            req.onsuccess = () => {
                const db = req.result;
                if (!db.objectStoreNames.contains('sets')) { resolve([]); return; }
                try {
                    const tx = db.transaction('sets', 'readonly');
                    const getAll = tx.objectStore('sets').getAll();
                    getAll.onsuccess = () => resolve(Array.isArray(getAll.result) ? getAll.result : []);
                    getAll.onerror = () => resolve([]);
                } catch (e) {
                    resolve([]);
                }
            };
        });
    }

    function applyWorkspace(wsData, ctx) {
        isHydrating = true;
        try {
            const norm = normalizeUndercoverConfig(wsData);
            state.config = { ...defaultConfig, ...norm };
            localStorage.setItem('undercoverConfig', JSON.stringify(state.config));
            if (!ctx || ctx.source !== 'init') {
                render();
            }
        } finally {
            isHydrating = false;
        }
    }

    function createSetsLibrary() {
        if (!window.KlassKitSets) return null;
        return window.KlassKitSets.create({
            id: 'undercover',
            appId: 'undercover',
            title: 'Class Setups',
            accentColor: 'blue',
            unitLabel: 'player',
            unitLabelPlural: 'players',
            untitledLabel: 'Untitled Class Setup',
            unsavedSessionLabel: 'Unsaved Setup',
            mountBar: '#sets-library-slot',
            enableCtrlS: true,
            storageKey: 'kk_undercover_workspace_v1',
            libraryKey: 'kk_undercover_sets_v1',
            metaKey: 'kk_undercover_meta_v1',
            cloudToolKey: 'undercover',
            useToolSetsTable: true,
            hydrateCloudSet: (s) => ({
                ...s,
                ...normalizeUndercoverConfig(s)
            }),
            onToast: (msg, type) => showToast(msg, type),
            getWorkspace: () => normalizeUndercoverConfig(state.config),
            applyWorkspace: (wsData, ctx) => applyWorkspace(wsData, ctx),
            createBlankWorkspace: () => {
                applyWorkspace({ ...defaultConfig, playerNames: [] }, { source: 'blank' });
            },
            isWorkspacePristine: (ws) => {
                const norm = normalizeUndercoverConfig(ws);
                const isDefaultDemo = norm.playerNames.length === DEFAULT_DEMO_PLAYERS.length &&
                    norm.playerNames.every((n, i) => n === DEFAULT_DEMO_PLAYERS[i]);
                return (norm.playerNames.length === 0 || isDefaultDemo) && !norm.customWord1 && !norm.customWord2 && !norm.multiCivWords && !norm.multiSpyWord && norm.wordMode === 'random';
            },
            serializeSet: (payload, title) => {
                const norm = normalizeUndercoverConfig(payload);
                return { title, ...norm };
            },
            deserializeSet: (rec) => normalizeUndercoverConfig(rec),
            getSetMeta: (rec) => {
                const norm = normalizeUndercoverConfig(rec);
                const count = norm.playerNames.length;
                return count === 1 ? '1 player' : `${count} players`;
            },
            exportSetPayload: (rawOrWs, title) => ({
                app: 'klasskit-undercover',
                version: 2,
                title,
                ...normalizeUndercoverConfig(rawOrWs)
            }),
            importSetPayload: (parsed) => {
                if (!parsed || typeof parsed !== 'object' || (!Array.isArray(parsed.playerNames) && typeof parsed.wordMode !== 'string')) {
                    showToast('Invalid Undercover backup file', 'error');
                    return false;
                }
                const norm = normalizeUndercoverConfig(parsed);
                applyWorkspace(norm, { source: 'import-json' });
                return {
                    title: String(parsed.title || parsed.name || 'Imported Setup').trim() || 'Imported Setup'
                };
            },
            legacyImport: async ({ currentSets, currentWorkspace, deletedIds }) => {
                const delMap = deletedIds || {};
                const existing = Array.isArray(currentSets) ? currentSets : [];
                const imported = [];
                const idbSets = await readLegacyUndercoverIDB();
                idbSets.forEach((s) => {
                    if (!s) return;
                    const legId = 'legacy_idb_' + s.id;
                    if (delMap[legId] || existing.some(c => c.id === legId)) return;
                    const norm = normalizeUndercoverConfig(s);
                    imported.push({
                        id: legId,
                        title: String(s.name || 'Saved Setup').trim() || 'Saved Setup',
                        ...norm,
                        createdAt: Number(s.createdAt) || Date.now(),
                        updatedAt: Number(s.lastUsed || s.createdAt) || Date.now(),
                        lastUsed: Number(s.lastUsed) || 0,
                        usageCount: Number(s.usageCount) || 0
                    });
                });

                let workspaceUpdate = null;
                const wsNorm = normalizeUndercoverConfig(currentWorkspace);
                if (wsNorm.playerNames.length === 0 && !wsNorm.customWord1 && !wsNorm.multiCivWords) {
                    try {
                        const rawLs = localStorage.getItem('undercoverConfig');
                        if (rawLs) {
                            const parsedLs = normalizeUndercoverConfig(JSON.parse(rawLs));
                            if (parsedLs.playerNames.length > 0 || parsedLs.customWord1 || parsedLs.multiCivWords) {
                                workspaceUpdate = parsedLs;
                            }
                        }
                    } catch (e) {}
                }
                if (imported.length === 0 && !workspaceUpdate) return null;
                return { sets: imported, workspace: workspaceUpdate };
            },
            parseCloudPayload: (raw) => {
                if (!raw || typeof raw !== 'object') return null;
                const sets = Array.isArray(raw.sets) ? raw.sets : [];
                const deletedIds = raw.deletedIds && typeof raw.deletedIds === 'object' ? raw.deletedIds : {};
                const ws = raw.workspace ? normalizeUndercoverConfig(raw.workspace) : normalizeUndercoverConfig(raw);
                return {
                    sets,
                    deletedIds,
                    meta: raw.meta || (raw.activeSetId ? { id: raw.activeSetId } : null),
                    workspace: ws
                };
            },
            buildCloudPayload: ({ workspace, sets, meta, deletedIds, useToolSetsTable }) => {
                const ws = normalizeUndercoverConfig(workspace);
                const base = {
                    ...ws,
                    activeSetId: meta?.id || null,
                    meta: meta || null,
                    deletedIds: deletedIds || {},
                    workspace: ws,
                    v: 2
                };
                if (!useToolSetsTable) {
                    base.sets = Array.isArray(sets) ? sets : [];
                }
                return base;
            }
        });
    }

    function createBulkImportStudentsModal() {
        if (!window.KlassKitBulkImport) return null;
        return window.KlassKitBulkImport.create({
            id: 'uc-bulk-students',
            title: 'Paste Student Names',
            subtitle: 'Paste a class roster (one per line or comma-separated)',
            accentColor: 'blue',
            unitLabel: 'student',
            unitLabelPlural: 'students',
            guideItems: [
                { label: 'One per line', syntax: 'Maya\\nLeo\\nSiti', color: 'blue', desc: 'Great for copying from Excel/Sheets' },
                { label: 'Comma list', syntax: 'Maya, Leo, Siti', color: 'green', desc: 'Also splits automatically on commas' }
            ],
            tips: ['Duplicate names are automatically skipped.'],
            placeholder: 'Maya\nLeo\nSiti\nBudi\nAria\nKai',
            template: 'Maya\nLeo\nSiti\nBudi\nAria\nKai',
            options: [
                { id: 'replaceExisting', label: 'Replace current student list', defaultChecked: false }
            ],
            parse(text) {
                const rawNames = String(text || '')
                    .split(/[\n,;]+/)
                    .map(s => s.trim())
                    .filter(Boolean);
                const unique = [];
                const seen = new Set();
                let dupes = 0;
                for (const name of rawNames) {
                    const key = name.toLowerCase();
                    if (seen.has(key)) {
                        dupes++;
                        continue;
                    }
                    seen.add(key);
                    unique.push(name);
                }
                const warnings = [];
                if (dupes > 0) warnings.push(`Skipped ${dupes} duplicate name${dupes === 1 ? '' : 's'} in pasted list.`);
                if (unique.length > 0 && unique.length < 3) warnings.push('Undercover works best with at least 3 students.');
                return {
                    items: unique,
                    warnings,
                    badges: unique.slice(0, 12).map(name => ({
                        label: name,
                        colorClass: 'bg-blue/15 text-blue border-blue/35'
                    }))
                };
            },
            onImport(result, options) {
                if (!result || !Array.isArray(result.items) || result.items.length === 0) return;
                const base = options.replaceExisting ? [] : [...state.config.playerNames];
                const existingLower = new Set(base.map(n => n.toLowerCase()));
                let added = 0;
                for (const name of result.items) {
                    if (!existingLower.has(name.toLowerCase())) {
                        base.push(name);
                        existingLower.add(name.toLowerCase());
                        added++;
                    }
                }
                state.config.playerNames = base;
                updateSpiesLogic();
                saveConfig();
                render();
                showToast(`Added ${added} student${added === 1 ? '' : 's'}`, 'success');
            }
        });
    }

    function saveConfig() {
        localStorage.setItem('undercoverConfig', JSON.stringify(state.config));
        if (isHydrating) return;
        if (setsLib) {
            setsLib.markDirty({ syncBar: true });
            return;
        }
        if (saveConfigTimeout) clearTimeout(saveConfigTimeout);
        saveConfigTimeout = setTimeout(() => {
            if (typeof saveProgress === 'function') {
                saveProgress('undercover', state.config);
            }
        }, 1000);
    }

    function updateSpiesLogic() {
        const total = state.config.playerNames.length;
        if (total >= 3 && state.config.spies > total - 2) {
            state.config.spies = Math.max(1, total - 2);
        }
    }

    function getTopicPairs(topic) {
        if (topic !== 'all' && WORD_PACKS[topic]) {
            return WORD_PACKS[topic].pairs;
        }
        return Object.values(WORD_PACKS).flatMap(pack => pack.pairs);
    }

    function pickRandomPair(topic) {
        const pairs = getTopicPairs(topic);
        let used = state.usedPairsByTopic[topic] || [];
        let available = pairs.map((_, i) => i).filter(i => !used.includes(i));
        if (available.length === 0) {
            used = [];
            available = pairs.map((_, i) => i);
        }
        const chosenIdx = available[Math.floor(Math.random() * available.length)];
        used.push(chosenIdx);
        state.usedPairsByTopic[topic] = used;
        return pairs[chosenIdx];
    }

    function stopTimer() {
        clearInterval(state.timer);
        state.timer = null;
        state.timeLeft = 0;
        renderTimerDisplay();
    }

    function renderTimerDisplay() {
        const el = document.getElementById('timerDisplay');
        if (!el) return;
        const mins = Math.floor(state.timeLeft / 60);
        const secs = state.timeLeft % 60;
        el.textContent = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
        if (state.timeLeft > 0 && state.timeLeft <= 5) {
            el.classList.add('uc-timer-urgent');
        } else {
            el.classList.remove('uc-timer-urgent');
        }
    }

    function setScreen(name) {
        state.lastScreen = state.screen;
        state.screen = name;
        render();
    }

    function updateHeaderChrome() {
        const roundBadge = document.getElementById('roundHeaderBadge');
        const backSetupBtn = document.getElementById('backSetupBtn');
        const inGame = state.screen !== 'setup';
        if (roundBadge) {
            roundBadge.classList.toggle('is-hidden', !inGame);
            roundBadge.textContent = `Round ${state.game.round}`;
        }
        if (backSetupBtn) {
            backSetupBtn.classList.toggle('is-hidden', !inGame);
        }
        updateSoundIcon();
        updateThemeIcon();
        updateFullscreenIcon();
    }

    function updateSoundIcon() {
        const slot = document.getElementById('soundIconSlot');
        if (!slot) return;
        slot.innerHTML = state.muted
            ? '<i data-lucide="volume-x" class="w-4 h-4 text-ink-muted"></i>'
            : '<i data-lucide="volume-2" class="w-4 h-4 text-green-ink"></i>';
    }

    function updateThemeIcon() {
        const slot = document.getElementById('themeToggleIconSlot');
        if (!slot) return;
        const isDark = document.documentElement.classList.contains('dark');
        slot.innerHTML = isDark
            ? '<i data-lucide="sun" class="w-4 h-4 text-orange-ink"></i>'
            : '<i data-lucide="moon" class="w-4 h-4"></i>';
    }

    function updateFullscreenIcon() {
        const slot = document.getElementById('fullscreenIconSlot');
        if (!slot) return;
        const isFs = Boolean(document.fullscreenElement);
        slot.innerHTML = isFs
            ? '<i data-lucide="minimize-2" class="w-4 h-4"></i>'
            : '<i data-lucide="maximize-2" class="w-4 h-4"></i>';
    }

    // --- Screen Templates ---
    function getSetupHTML() {
        const namesList = state.config.playerNames.map((name, i) => `
            <div class="uc-student-chip">
                <div class="flex items-center gap-2 min-w-0">
                    <span class="w-6 h-6 rounded-lg ${AVATAR_TONES[i % AVATAR_TONES.length]} border-2 border-line flex items-center justify-center font-heading font-bold text-xs shrink-0">
                        ${escapeHtml(name.charAt(0).toUpperCase())}
                    </span>
                    <span class="font-bold text-sm text-ink truncate">${escapeHtml(name)}</span>
                </div>
                <button type="button" onclick="App.removeName(${i})" aria-label="Remove ${escapeHtml(name)}"
                    class="w-6 h-6 rounded-lg bg-pink/15 hover:bg-pink text-pink-ink hover:text-on-pink border-2 border-line-muted flex items-center justify-center transition-colors shrink-0">
                    <i data-lucide="x" class="w-3.5 h-3.5"></i>
                </button>
            </div>
        `).join('');

        let canStart = state.config.playerNames.length >= 3;
        let startMsg = 'START GAME';

        if (!canStart) {
            startMsg = `ADD ${3 - state.config.playerNames.length} MORE STUDENT${3 - state.config.playerNames.length === 1 ? '' : 'S'}`;
        } else if (state.config.wordMode === 'multi') {
            const civWordsList = state.config.multiCivWords.split(',').map(w => w.trim()).filter(Boolean);
            const civCount = state.config.playerNames.length - state.config.spies - state.config.mrWhite;
            if (civWordsList.length < civCount) {
                canStart = false;
                startMsg = `NEED ${civCount} CIVILIAN WORDS`;
            } else if (!state.config.multiSpyWord.trim()) {
                canStart = false;
                startMsg = 'ENTER SPY WORD';
            }
        } else if (state.config.wordMode === 'custom') {
            if (!state.config.customWord1.trim() || !state.config.customWord2.trim()) {
                canStart = false;
                startMsg = 'ENTER BOTH WORDS';
            }
        }

        const topicButtons = [
            { id: 'all', label: 'All Topics' },
            ...Object.entries(WORD_PACKS).map(([id, pack]) => ({ id, label: pack.label }))
        ].map(t => {
            const active = state.config.topic === t.id;
            return `
                <button type="button" onclick="App.setTopic('${t.id}')"
                    class="px-2.5 py-1 rounded-lg border-2 font-heading font-bold text-xs transition-all ${active ? 'bg-green text-on-green border-line shadow-hard-sm' : 'bg-card text-ink-muted border-line-muted hover:border-line hover:text-ink'}">
                    ${escapeHtml(t.label)}
                </button>
            `;
        }).join('');

        const activePackCount = getTopicPairs(state.config.topic).length;

        return `
            <div id="sets-library-slot" class="w-full mb-5"></div>

            <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 w-full items-start">
                <!-- LEFT: STUDENT ROSTER -->
                <section class="lg:col-span-7 glass-surface p-5 sm:p-6 flex flex-col gap-4">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="flex items-center gap-2.5">
                            <div class="w-9 h-9 rounded-xl bg-blue text-on-blue border-2 border-line flex items-center justify-center shadow-hard-sm">
                                <i data-lucide="users" class="w-5 h-5"></i>
                            </div>
                            <div>
                                <h2 class="font-heading text-lg sm:text-xl font-bold uppercase text-ink leading-none">Students</h2>
                                <p class="text-[11px] font-bold text-ink-muted mt-0.5">${state.config.playerNames.length} joined (min 3)</p>
                            </div>
                        </div>

                        <div class="flex items-center gap-1.5">
                            <button type="button" id="bulkStudentsBtn" onclick="App.openBulkStudents()"
                                class="btn-chunky bg-card text-ink rounded-xl px-2.5 py-1.5 text-xs flex items-center gap-1.5">
                                <i data-lucide="list-plus" class="w-3.5 h-3.5 text-blue-ink"></i>
                                <span>Add Many</span>
                            </button>
                            ${state.config.playerNames.length === 0 ? `
                                <button type="button" id="demoRosterBtn" onclick="App.addDemoStudents()"
                                    class="btn-chunky bg-green/15 text-green-ink rounded-xl px-2.5 py-1.5 text-xs flex items-center gap-1">
                                    <i data-lucide="sparkles" class="w-3.5 h-3.5"></i>
                                    <span>Demo (6)</span>
                                </button>
                            ` : `
                                <button type="button" id="clearStudentsBtn" onclick="App.clearStudents()"
                                    class="btn-chunky bg-pink/15 text-pink-ink rounded-xl px-2.5 py-1.5 text-xs flex items-center gap-1">
                                    <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                                    <span>Clear</span>
                                </button>
                            `}
                        </div>
                    </div>

                    <div class="flex gap-2.5">
                        <input type="text" id="playerNameInput" placeholder="Type name(s) e.g. Maya, Leo..."
                            onkeydown="if(event.key==='Enter'){ event.preventDefault(); App.addName(); }"
                            class="flex-1 min-w-0 bg-canvas border-3 border-line rounded-xl px-4 py-2.5 font-bold text-sm sm:text-base text-ink focus:outline-none focus:ring-2 focus:ring-blue placeholder:text-ink-muted/60" />
                        <button type="button" id="addStudentBtn" onclick="App.addName()"
                            class="btn-chunky bg-blue text-on-blue px-5 rounded-xl font-heading font-bold text-sm uppercase shrink-0">
                            Add
                        </button>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto uc-scroll p-3 bg-surface-muted rounded-2xl border-2 border-dashed border-line-muted">
                        ${namesList || '<p class="col-span-full text-center py-8 text-ink-muted font-bold text-sm italic">Add at least 3 students or tap Demo (6) to start!</p>'}
                    </div>
                </section>

                <!-- RIGHT: ROLES & WORD SOURCE -->
                <section class="lg:col-span-5 glass-surface p-5 sm:p-6 flex flex-col gap-5">
                    <!-- Roles -->
                    <div>
                        <h2 class="font-heading text-sm font-bold uppercase tracking-wider text-ink-muted mb-2.5 flex items-center gap-1.5">
                            <i data-lucide="shield-alert" class="w-4 h-4 text-pink-ink"></i> Secret Roles
                        </h2>
                        <div class="grid grid-cols-2 gap-3">
                            <div class="p-3 rounded-2xl border-3 border-line bg-pink/10 flex flex-col gap-2">
                                <div class="flex items-center justify-between">
                                    <span class="font-heading font-bold text-xs uppercase text-ink flex items-center gap-1">
                                        <i data-lucide="eye-off" class="w-3.5 h-3.5 text-pink-ink"></i> Spies
                                    </span>
                                    <span class="bg-pink text-on-pink px-2 py-0.5 rounded-lg border-2 border-line font-heading font-bold text-xs">${state.config.spies}</span>
                                </div>
                                <div class="flex gap-1.5">
                                    <button type="button" onclick="App.adjustConfig('spies', -1)" class="flex-1 bg-card border-2 border-line rounded-lg py-1 font-black text-ink hover:bg-surface-muted">-</button>
                                    <button type="button" onclick="App.adjustConfig('spies', 1)" class="flex-1 bg-card border-2 border-line rounded-lg py-1 font-black text-ink hover:bg-surface-muted">+</button>
                                </div>
                            </div>

                            <div class="p-3 rounded-2xl border-3 border-line bg-orange/10 flex flex-col gap-2">
                                <div class="flex items-center justify-between">
                                    <span class="font-heading font-bold text-xs uppercase text-ink flex items-center gap-1">
                                        <i data-lucide="ghost" class="w-3.5 h-3.5 text-orange-ink"></i> Mr. White
                                    </span>
                                    <span class="bg-orange text-on-orange px-2 py-0.5 rounded-lg border-2 border-line font-heading font-bold text-xs">${state.config.mrWhite}</span>
                                </div>
                                <div class="flex gap-1.5">
                                    <button type="button" onclick="App.adjustConfig('mrWhite', -1)" class="flex-1 bg-card border-2 border-line rounded-lg py-1 font-black text-ink hover:bg-surface-muted">-</button>
                                    <button type="button" onclick="App.adjustConfig('mrWhite', 1)" class="flex-1 bg-card border-2 border-line rounded-lg py-1 font-black text-ink hover:bg-surface-muted">+</button>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Word Source -->
                    <div class="flex flex-col gap-3">
                        <h2 class="font-heading text-sm font-bold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
                            <i data-lucide="book-open" class="w-4 h-4 text-green-ink"></i> Word Source
                        </h2>

                        <div class="grid grid-cols-3 gap-1.5 bg-surface-muted p-1.5 rounded-xl border-2 border-line">
                            <button type="button" onclick="App.setWordMode('random')"
                                class="py-1.5 rounded-lg font-heading font-bold text-xs uppercase transition-all ${state.config.wordMode === 'random' ? 'bg-green text-on-green shadow-sm border-2 border-line' : 'text-ink-muted hover:text-ink'}">
                                Random
                            </button>
                            <button type="button" onclick="App.setWordMode('custom')"
                                class="py-1.5 rounded-lg font-heading font-bold text-xs uppercase transition-all ${state.config.wordMode === 'custom' ? 'bg-blue text-on-blue shadow-sm border-2 border-line' : 'text-ink-muted hover:text-ink'}">
                                Pair
                            </button>
                            <button type="button" onclick="App.setWordMode('multi')"
                                class="py-1.5 rounded-lg font-heading font-bold text-xs uppercase transition-all ${state.config.wordMode === 'multi' ? 'bg-orange text-on-orange shadow-sm border-2 border-line' : 'text-ink-muted hover:text-ink'}">
                                Multi
                            </button>
                        </div>

                        ${state.config.wordMode === 'random' ? `
                            <div class="p-3.5 rounded-2xl border-2 border-line-muted bg-surface-muted space-y-2.5">
                                <div class="flex flex-wrap gap-1.5">${topicButtons}</div>
                                <p class="text-[11px] font-bold text-ink-muted">
                                    <i data-lucide="shuffle" class="w-3 h-3 inline mr-1"></i>
                                    ${activePackCount} curated word pairs ready (kept secret until reveal).
                                </p>
                            </div>
                        ` : ''}

                        ${state.config.wordMode === 'custom' ? `
                            <div class="space-y-2.5 p-3.5 rounded-2xl border-2 border-line-muted bg-surface-muted">
                                <input type="text" id="customWord1" placeholder="Civilian Word (e.g. Tea)"
                                    onchange="App.updateCustomField('customWord1', this.value)"
                                    value="${escapeHtml(state.config.customWord1)}"
                                    class="w-full bg-canvas border-2 border-line rounded-xl px-3 py-2 font-bold text-sm text-ink focus:outline-none focus:border-blue" />
                                <input type="text" id="customWord2" placeholder="Spy Word (e.g. Coffee)"
                                    onchange="App.updateCustomField('customWord2', this.value)"
                                    value="${escapeHtml(state.config.customWord2)}"
                                    class="w-full bg-canvas border-2 border-line rounded-xl px-3 py-2 font-bold text-sm text-ink focus:outline-none focus:border-pink" />
                                <div class="flex gap-2">
                                    <button type="button" onclick="App.fillRandomCustomPair()"
                                        class="btn-chunky flex-1 bg-card text-ink rounded-xl py-1.5 text-xs flex items-center justify-center gap-1">
                                        <i data-lucide="dices" class="w-3.5 h-3.5"></i> Random Pair
                                    </button>
                                    <button type="button" onclick="App.swapCustomPair()"
                                        class="btn-chunky flex-1 bg-card text-ink rounded-xl py-1.5 text-xs flex items-center justify-center gap-1">
                                        <i data-lucide="arrow-left-right" class="w-3.5 h-3.5"></i> Swap
                                    </button>
                                </div>
                            </div>
                        ` : ''}

                        ${state.config.wordMode === 'multi' ? `
                            <div class="space-y-2.5 p-3.5 rounded-2xl border-2 border-line-muted bg-surface-muted">
                                <textarea id="multiCivWords" rows="2" placeholder="Civilian Words (comma-separated: Apple, Pear, Plum)"
                                    onchange="App.updateCustomField('multiCivWords', this.value)"
                                    class="w-full bg-canvas border-2 border-line rounded-xl px-3 py-2 font-bold text-sm text-ink focus:outline-none focus:border-blue uc-scroll">${escapeHtml(state.config.multiCivWords)}</textarea>
                                <input type="text" id="multiSpyWord" placeholder="Spy Word (e.g. Tomato)"
                                    onchange="App.updateCustomField('multiSpyWord', this.value)"
                                    value="${escapeHtml(state.config.multiSpyWord)}"
                                    class="w-full bg-canvas border-2 border-line rounded-xl px-3 py-2 font-bold text-sm text-ink focus:outline-none focus:border-pink" />
                            </div>
                        ` : ''}
                    </div>

                    <button type="button" id="startGameBtn" onclick="App.startGame(false)" ${!canStart ? 'disabled' : ''}
                        class="btn-chunky w-full bg-green text-on-green font-heading font-bold text-lg sm:text-xl py-3.5 rounded-2xl flex items-center justify-center gap-2 uppercase ${!canStart ? 'opacity-50 cursor-not-allowed' : ''}">
                        <span>${startMsg}</span>
                        <i data-lucide="play" class="w-5 h-5"></i>
                    </button>
                </section>
            </div>
        `;
    }

    function getPassHTML() {
        const idx = state.game.currentTurnIndex;
        const total = state.game.players.length;
        const player = state.game.players[idx];
        const tone = AVATAR_TONES[idx % AVATAR_TONES.length];

        const dots = state.game.players.map((_, i) => {
            if (i < idx) return '<span class="w-2.5 h-2.5 rounded-full bg-green border border-line"></span>';
            if (i === idx) return '<span class="w-6 h-2.5 rounded-full bg-blue border border-line"></span>';
            return '<span class="w-2.5 h-2.5 rounded-full bg-surface-muted border border-line-muted"></span>';
        }).join('');

        return `
            <div class="flex flex-col items-center justify-center min-h-[64vh] w-full uc-pop-in">
                <div class="glass-surface p-7 sm:p-10 text-center max-w-md w-full relative">
                    <div class="flex items-center justify-center gap-1.5 mb-5">${dots}</div>

                    <div class="w-24 h-24 ${tone} border-4 border-line rounded-3xl flex items-center justify-center mx-auto mb-5 shadow-hard-md -rotate-3 font-heading font-bold text-4xl">
                        ${escapeHtml(player.name.charAt(0).toUpperCase())}
                    </div>

                    <p class="font-heading text-xs font-bold uppercase tracking-widest text-ink-muted mb-1">
                        Player ${idx + 1} of ${total} · Pass Device To
                    </p>
                    <h2 class="font-heading text-4xl sm:text-5xl font-bold text-ink uppercase tracking-tight mb-6 break-words">
                        ${escapeHtml(player.name)}
                    </h2>

                    <div class="bg-surface-muted border-2 border-dashed border-line-muted rounded-2xl p-4 mb-6 flex items-center justify-center gap-2.5 text-ink-muted font-bold text-sm">
                        <i data-lucide="lock" class="w-4 h-4 text-green-ink shrink-0"></i>
                        <span>Make sure classmates aren't peeking!</span>
                    </div>

                    <button type="button" id="revealWordBtn" onclick="App.revealCurrentWord()"
                        class="btn-chunky w-full bg-blue text-on-blue font-heading font-bold text-xl py-4 rounded-2xl flex items-center justify-center gap-2.5 uppercase">
                        <i data-lucide="eye" class="w-6 h-6"></i>
                        <span>Reveal My Word</span>
                    </button>
                </div>
            </div>
        `;
    }

    function getRevealHTML() {
        const player = state.game.players[state.game.currentTurnIndex];
        const isWhite = player.role === 'Mr. White';
        const isSpy = player.role === 'Undercover';

        let badgeClass = 'bg-blue text-on-blue';
        let cardTint = 'bg-blue/10';
        let icon = 'user-check';
        if (isSpy) {
            badgeClass = 'bg-pink text-on-pink';
            cardTint = 'bg-pink/10';
            icon = 'eye-off';
        } else if (isWhite) {
            badgeClass = 'bg-orange text-on-orange';
            cardTint = 'bg-orange/10';
            icon = 'ghost';
        }

        let bodyHTML = '';
        if (isWhite) {
            bodyHTML = `
                <div class="uc-secret-box p-6 sm:p-8 my-5">
                    <div class="w-20 h-20 mx-auto mb-3 rounded-2xl bg-orange/15 border-3 border-line flex items-center justify-center">
                        <i data-lucide="ghost" class="w-10 h-10 text-orange-ink"></i>
                    </div>
                    <h3 class="font-heading text-3xl sm:text-4xl font-bold uppercase text-orange-ink mb-2">Mr. White</h3>
                    <p class="text-sm font-bold text-ink-muted leading-snug">
                        You have <span class="text-ink underline">NO word</span>! Listen to clues, blend in, and guess the secret word if caught.
                    </p>
                </div>
            `;
        } else {
            const wordSize = player.word.length > 12 ? 'text-3xl sm:text-4xl' : 'text-4xl sm:text-5xl';
            bodyHTML = `
                <div class="uc-secret-box p-6 sm:p-8 my-5">
                    <p class="font-heading text-xs font-bold uppercase tracking-widest text-ink-muted mb-2">Your Secret Word</p>
                    <h3 class="font-heading ${wordSize} font-bold text-ink uppercase tracking-tight break-words mb-4">
                        ${escapeHtml(player.word)}
                    </h3>
                    <div class="flex items-center justify-center gap-2 flex-wrap">
                        <span class="sticker ${badgeClass} px-3.5 py-1 rounded-full text-xs flex items-center gap-1.5">
                            <i data-lucide="${icon}" class="w-3.5 h-3.5"></i>
                            <span>${escapeHtml(player.role)}</span>
                        </span>
                        <button type="button" onclick="App.speakSecretWord()" title="Hear Pronunciation"
                            class="btn-chunky bg-card text-ink rounded-full px-3 py-1 text-xs flex items-center gap-1">
                            <i data-lucide="volume-2" class="w-3.5 h-3.5 text-blue-ink"></i>
                            <span>Pronounce</span>
                        </button>
                    </div>
                </div>
            `;
        }

        return `
            <div class="flex flex-col items-center justify-center min-h-[64vh] w-full uc-pop-in">
                <div class="glass-surface ${cardTint} p-6 sm:p-9 text-center max-w-md w-full">
                    <p class="font-heading text-xs font-bold uppercase tracking-widest text-ink-muted">
                        ${escapeHtml(player.name)}'s Card
                    </p>
                    ${bodyHTML}
                    <button type="button" id="gotItBtn" onclick="App.nextTurn()"
                        class="btn-chunky w-full bg-green text-on-green font-heading font-bold text-xl py-4 rounded-2xl flex items-center justify-center gap-2 uppercase">
                        <i data-lucide="check" class="w-6 h-6"></i>
                        <span>Got It — Hide &amp; Pass</span>
                    </button>
                </div>
            </div>
        `;
    }

    function getDiscussionHTML() {
        const alivePlayers = state.game.players.filter(p => p.isAlive);
        const aliveBad = alivePlayers.filter(p => p.role === 'Undercover' || p.role === 'Mr. White').length;
        const starter = state.game.players.find(p => p.id === state.game.starterPlayerId && p.isAlive) || alivePlayers[0];

        const playersGrid = state.game.players.map((p, idx) => {
            const isDead = !p.isAlive;
            const isStarter = !isDead && starter && p.id === starter.id;
            const tone = AVATAR_TONES[idx % AVATAR_TONES.length];

            return `
                <div class="uc-player-card ${isDead ? 'is-out' : ''} ${isStarter ? 'is-starter' : ''}">
                    ${isStarter ? `
                        <span class="absolute -top-2.5 left-1/2 -translate-x-1/2 sticker bg-green text-on-green px-2.5 py-0.5 rounded-full text-[10px] whitespace-nowrap">
                            Starts First
                        </span>
                    ` : ''}
                    ${isDead ? `
                        <div class="absolute inset-0 z-10 flex items-center justify-center pointer-events-none rotate-12">
                            <span class="sticker bg-pink text-on-pink px-3 py-1 rounded-xl text-xs uppercase">${escapeHtml(p.role)} · OUT</span>
                        </div>
                    ` : ''}
                    <div class="w-14 h-14 rounded-2xl border-3 border-line ${tone} flex items-center justify-center font-heading font-bold text-2xl shadow-hard-sm mb-2.5 mt-1">
                        ${escapeHtml(p.name.charAt(0).toUpperCase())}
                    </div>
                    <h3 class="font-heading font-bold text-base sm:text-lg text-ink break-words w-full mb-3">
                        ${escapeHtml(p.name)}
                    </h3>
                    ${!isDead ? `
                        <button type="button" onclick="App.handleEliminate(${idx})"
                            class="mt-auto btn-chunky w-full bg-card hover:bg-pink hover:text-on-pink text-ink text-xs py-2 rounded-xl uppercase">
                            Eliminate
                        </button>
                    ` : '<div class="h-8"></div>'}
                </div>
            `;
        }).join('');

        return `
            <div class="w-full space-y-5 uc-pop-in">
                <!-- DEBATE TOP BAR -->
                <div class="glass-surface p-4 sm:p-5 flex flex-col md:flex-row items-center justify-between gap-4">
                    <div class="flex items-center gap-3 flex-wrap justify-center md:justify-start">
                        <div class="w-11 h-11 rounded-2xl bg-orange text-on-orange border-2 border-line shadow-hard-sm flex items-center justify-center rotate-3">
                            <i data-lucide="message-circle" class="w-6 h-6"></i>
                        </div>
                        <div>
                            <h2 class="font-heading text-2xl sm:text-3xl font-bold uppercase text-ink leading-none">The Debate</h2>
                            <div class="flex flex-wrap items-center gap-2 mt-1.5">
                                <span class="px-2.5 py-0.5 rounded-full bg-surface-muted border border-line-muted font-heading font-bold text-[11px] uppercase text-ink">
                                    ${alivePlayers.length} Alive
                                </span>
                                <span class="px-2.5 py-0.5 rounded-full bg-pink/15 border border-pink/35 font-heading font-bold text-[11px] uppercase text-pink-ink">
                                    ${aliveBad} Impostor${aliveBad === 1 ? '' : 's'} Left
                                </span>
                                ${starter ? `
                                    <button type="button" onclick="App.pickRandomStarter()" title="Pick a different starting speaker"
                                        class="px-2.5 py-0.5 rounded-full bg-green/15 border border-green/40 font-heading font-bold text-[11px] uppercase text-green-ink hover:bg-green/25 transition-colors flex items-center gap-1">
                                        <i data-lucide="mic" class="w-3 h-3"></i>
                                        <span>First: ${escapeHtml(starter.name)}</span>
                                    </button>
                                ` : ''}
                            </div>
                        </div>
                    </div>

                    <!-- TIMER -->
                    <div class="flex items-center gap-2 bg-surface-muted border-2 border-line rounded-2xl px-3 py-2">
                        <span id="timerDisplay" class="font-mono font-bold text-2xl sm:text-3xl w-20 text-center text-ink">0:00</span>
                        <div class="flex items-center gap-1">
                            <button type="button" onclick="App.startTimer(30)" class="btn-chunky bg-blue text-on-blue px-2.5 py-1 rounded-lg text-xs">30s</button>
                            <button type="button" onclick="App.startTimer(60)" class="btn-chunky bg-blue text-on-blue px-2.5 py-1 rounded-lg text-xs">1m</button>
                            <button type="button" onclick="App.startTimer(180)" class="btn-chunky bg-blue text-on-blue px-2.5 py-1 rounded-lg text-xs">3m</button>
                            <button type="button" onclick="App.stopTimer()" aria-label="Stop Timer" class="btn-chunky bg-pink text-on-pink p-1.5 rounded-lg">
                                <i data-lucide="square" class="w-3.5 h-3.5"></i>
                            </button>
                        </div>
                    </div>
                </div>

                <!-- ESL CLUE HELPER STRIP -->
                <div class="glass-surface px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-blue/5">
                    <div class="flex items-center gap-2.5 min-w-0">
                        <span class="sticker bg-blue text-on-blue px-2.5 py-0.5 rounded-lg text-[11px] uppercase shrink-0">Clue Starter</span>
                        <p id="clueStarterText" class="font-heading font-bold text-sm sm:text-base text-ink truncate">
                            "${escapeHtml(ESL_CLUE_STARTERS[state.clueIndex % ESL_CLUE_STARTERS.length])}"
                        </p>
                    </div>
                    <button type="button" onclick="App.nextClueStarter()"
                        class="btn-chunky bg-card text-ink rounded-xl px-3 py-1 text-xs flex items-center gap-1 shrink-0">
                        <i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i>
                        <span>Next Prompt</span>
                    </button>
                </div>

                <!-- PLAYER GRID -->
                <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
                    ${playersGrid}
                </div>
            </div>
        `;
    }

    function getGameOverHTML() {
        const playerReveal = state.game.players.map(p => {
            let roleBadge = 'bg-blue/15 text-blue-ink border-blue/35';
            if (p.role === 'Undercover') roleBadge = 'bg-pink/15 text-pink-ink border-pink/35';
            else if (p.role === 'Mr. White') roleBadge = 'bg-orange/15 text-orange-ink border-orange/35';

            return `
                <div class="p-3 bg-card rounded-2xl border-2 border-line shadow-hard-sm flex flex-col items-center text-center gap-1">
                    <span class="font-heading font-bold text-sm text-ink break-words w-full">${escapeHtml(p.name)}</span>
                    <span class="px-2 py-0.5 rounded-full border text-[10px] font-heading font-bold uppercase ${roleBadge}">${escapeHtml(p.role)}</span>
                    <span class="text-xs font-bold text-ink-muted break-words w-full">${escapeHtml(p.word)}</span>
                </div>
            `;
        }).join('');

        const civSize = state.game.civWord.length > 20 ? 'text-lg sm:text-xl' : 'text-2xl sm:text-3xl';

        return `
            <div class="w-full max-w-2xl mx-auto uc-pop-in">
                <div class="glass-surface p-5 sm:p-6 text-center relative overflow-hidden">
                    <div class="w-14 h-14 mx-auto mb-3 rounded-3xl bg-green text-on-green border-4 border-line shadow-hard-md flex items-center justify-center -rotate-3">
                        <i data-lucide="trophy" class="w-8 h-8"></i>
                    </div>

                    <p class="font-heading text-xs font-bold uppercase tracking-widest text-ink-muted mb-1">Round ${state.game.round} Complete</p>
                    <h2 class="font-heading text-3xl sm:text-4xl font-bold uppercase text-ink mb-4">${escapeHtml(state.game.winner)}</h2>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4 text-left">
                        <div class="p-4 rounded-2xl border-3 border-line bg-blue/10">
                            <span class="block text-[11px] font-heading font-bold uppercase tracking-widest text-blue-ink mb-1">Civilian Word</span>
                            <span class="font-heading font-bold ${civSize} text-ink break-words">${escapeHtml(state.game.civWord)}</span>
                        </div>
                        <div class="p-4 rounded-2xl border-3 border-line bg-pink/10">
                            <span class="block text-[11px] font-heading font-bold uppercase tracking-widest text-pink-ink mb-1">Undercover Word</span>
                            <span class="font-heading font-bold text-2xl sm:text-3xl text-ink break-words">${escapeHtml(state.game.spyWord || '—')}</span>
                        </div>
                    </div>

                    <div class="p-4 rounded-2xl border-2 border-line-muted bg-surface-muted mb-4">
                        <h3 class="font-heading text-xs font-bold uppercase tracking-widest text-ink-muted mb-3">All Roles &amp; Words</h3>
                        <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[26dvh] overflow-y-auto uc-scroll pr-1">${playerReveal}</div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <button type="button" id="playNextRoundBtn" onclick="App.startGame(true)"
                            class="btn-chunky bg-green text-on-green font-heading font-bold text-lg py-3.5 rounded-2xl flex items-center justify-center gap-2 uppercase">
                            <i data-lucide="repeat" class="w-5 h-5"></i>
                            <span>Next Round</span>
                        </button>
                        <button type="button" id="backToSetupBtn" onclick="App.returnToSetup()"
                            class="btn-chunky bg-blue text-on-blue font-heading font-bold text-lg py-3.5 rounded-2xl flex items-center justify-center gap-2 uppercase">
                            <i data-lucide="sliders-horizontal" class="w-5 h-5"></i>
                            <span>Class Setup</span>
                        </button>
                    </div>
                </div>
            </div>
        `;
    }

    function render() {
        const app = document.getElementById('app');
        if (!app) return;

        let html = '';
        if (state.screen === 'setup') html = getSetupHTML();
        else if (state.screen === 'pass') html = getPassHTML();
        else if (state.screen === 'reveal') html = getRevealHTML();
        else if (state.screen === 'discussion') html = getDiscussionHTML();
        else if (state.screen === 'gameover') html = getGameOverHTML();

        app.innerHTML = html;
        updateHeaderChrome();

        if (window.lucide && typeof window.lucide.createIcons === 'function') {
            window.lucide.createIcons();
        }

        if (setsLib && document.getElementById('sets-library-slot')) {
            setsLib.renderBar();
        }

        if (state.screen === 'discussion') {
            renderTimerDisplay();
        }

        state.lastScreen = state.screen;
    }

    // --- Public App Controller ---
    const App = {
        async init() {
            if (!isBootstrapped) {
                isBootstrapped = true;
                setsLib = createSetsLibrary();
                bulkStudentsModal = createBulkImportStudentsModal();
                if (setsLib) {
                    const initRes = setsLib.initLocal();
                    if (initRes && initRes.workspace) {
                        applyWorkspace(initRes.workspace, { source: 'init' });
                    }
                    await setsLib.runLegacyImport();
                }
                if (typeof requireAuth === 'function') {
                    await requireAuth();
                }
                if (setsLib) {
                    await setsLib.syncFromCloud();
                }
            }
            render();
        },

        addName() {
            const input = document.getElementById('playerNameInput');
            if (!input) return;
            const parts = input.value.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean);
            if (parts.length === 0) return;

            const existingLower = new Set(state.config.playerNames.map(n => n.toLowerCase()));
            let added = 0;
            for (const name of parts) {
                if (!existingLower.has(name.toLowerCase())) {
                    state.config.playerNames.push(name);
                    existingLower.add(name.toLowerCase());
                    added++;
                }
            }
            input.value = '';
            if (added > 0) {
                AudioFX.click();
                updateSpiesLogic();
                saveConfig();
                render();
                document.getElementById('playerNameInput')?.focus();
            } else {
                showToast('Student already in list', 'info');
            }
        },

        removeName(idx) {
            AudioFX.click();
            state.config.playerNames.splice(idx, 1);
            updateSpiesLogic();
            saveConfig();
            render();
        },

        clearStudents() {
            AudioFX.click();
            state.config.playerNames = [];
            updateSpiesLogic();
            saveConfig();
            render();
        },

        addDemoStudents() {
            AudioFX.click();
            state.config.playerNames = ['Maya', 'Leo', 'Siti', 'Budi', 'Aria', 'Kai'];
            updateSpiesLogic();
            saveConfig();
            render();
        },

        openBulkStudents() {
            if (bulkStudentsModal) {
                bulkStudentsModal.open();
            }
        },

        adjustConfig(key, delta) {
            AudioFX.click();
            let val = state.config[key] + delta;
            const total = state.config.playerNames.length;
            if (key === 'spies') {
                const max = total >= 3 ? Math.max(1, total - 2) : 1;
                val = Math.max(1, Math.min(max, val));
            } else if (key === 'mrWhite') {
                val = Math.max(0, Math.min(1, val));
            }
            state.config[key] = val;
            saveConfig();
            render();
        },

        setWordMode(mode) {
            AudioFX.click();
            state.config.wordMode = mode;
            saveConfig();
            render();
        },

        setTopic(topic) {
            AudioFX.click();
            state.config.topic = topic;
            saveConfig();
            render();
        },

        updateCustomField(key, value) {
            state.config[key] = value;
            saveConfig();
            render();
        },

        fillRandomCustomPair() {
            AudioFX.click();
            const pair = pickRandomPair(state.config.topic);
            state.config.customWord1 = pair[0];
            state.config.customWord2 = pair[1];
            saveConfig();
            render();
        },

        swapCustomPair() {
            AudioFX.click();
            const a = state.config.customWord1;
            state.config.customWord1 = state.config.customWord2;
            state.config.customWord2 = a;
            saveConfig();
            render();
        },

        startGame(isNextRound = false) {
            if (state.config.playerNames.length < 3) return;
            AudioFX.click();
            stopTimer();

            state.game.round = isNextRound ? state.game.round + 1 : 1;
            let civWordsPool = [];

            if (state.config.wordMode === 'custom' && state.config.customWord1.trim() && state.config.customWord2.trim()) {
                const flip = Math.random() > 0.5;
                state.game.civWord = flip ? state.config.customWord2.trim() : state.config.customWord1.trim();
                state.game.spyWord = flip ? state.config.customWord1.trim() : state.config.customWord2.trim();
            } else if (state.config.wordMode === 'multi') {
                const allCiv = state.config.multiCivWords.split(',').map(w => w.trim()).filter(Boolean);
                civWordsPool = [...allCiv].sort(() => Math.random() - 0.5);
                state.game.spyWord = state.config.multiSpyWord.trim();
                state.game.civWord = allCiv.join(', ');
            } else {
                const pair = pickRandomPair(state.config.topic);
                const flip = Math.random() > 0.5;
                state.game.civWord = flip ? pair[0] : pair[1];
                state.game.spyWord = flip ? pair[1] : pair[0];
            }

            const total = state.config.playerNames.length;
            const roles = Array(total).fill('Civilian');
            const indices = Array.from({ length: total }, (_, i) => i).sort(() => Math.random() - 0.5);

            for (let i = 0; i < state.config.spies && indices.length > 0; i++) {
                roles[indices.pop()] = 'Undercover';
            }
            for (let i = 0; i < state.config.mrWhite && indices.length > 0; i++) {
                roles[indices.pop()] = 'Mr. White';
            }

            state.game.players = state.config.playerNames.map((name, idx) => {
                let word = '???';
                if (roles[idx] === 'Civilian') {
                    word = state.config.wordMode === 'multi'
                        ? (civWordsPool.length > 0 ? civWordsPool.shift() : 'No Word Assigned')
                        : state.game.civWord;
                } else if (roles[idx] === 'Undercover') {
                    word = state.game.spyWord;
                }
                return {
                    id: idx,
                    name,
                    role: roles[idx],
                    word,
                    isAlive: true
                };
            }).sort(() => Math.random() - 0.5);

            state.game.currentTurnIndex = 0;
            state.game.eliminatedPlayer = null;
            state.game.winner = '';
            state.game.starterPlayerId = state.game.players[Math.floor(Math.random() * state.game.players.length)].id;
            setScreen('pass');
        },

        revealCurrentWord() {
            AudioFX.reveal();
            setScreen('reveal');
        },

        speakSecretWord() {
            const player = state.game.players[state.game.currentTurnIndex];
            if (!player || !player.word || player.word === '???' || !window.speechSynthesis) return;
            window.speechSynthesis.cancel();
            const utter = new SpeechSynthesisUtterance(player.word);
            utter.lang = 'en-US';
            utter.rate = 0.9;
            window.speechSynthesis.speak(utter);
        },

        nextTurn() {
            AudioFX.click();
            if (state.game.currentTurnIndex + 1 < state.game.players.length) {
                state.game.currentTurnIndex++;
                setScreen('pass');
            } else {
                setScreen('discussion');
            }
        },

        pickRandomStarter() {
            AudioFX.click();
            const alive = state.game.players.filter(p => p.isAlive);
            if (alive.length === 0) return;
            const others = alive.filter(p => p.id !== state.game.starterPlayerId);
            const pool = others.length > 0 ? others : alive;
            state.game.starterPlayerId = pool[Math.floor(Math.random() * pool.length)].id;
            render();
        },

        nextClueStarter() {
            AudioFX.click();
            state.clueIndex = (state.clueIndex + 1) % ESL_CLUE_STARTERS.length;
            const el = document.getElementById('clueStarterText');
            if (el) {
                el.textContent = `"${ESL_CLUE_STARTERS[state.clueIndex]}"`;
            }
        },

        startTimer(seconds) {
            clearInterval(state.timer);
            AudioFX.click();
            state.timeLeft = seconds;
            renderTimerDisplay();
            state.timer = setInterval(() => {
                state.timeLeft--;
                renderTimerDisplay();
                if (state.timeLeft > 0 && state.timeLeft <= 5) {
                    AudioFX.urgentTick();
                } else if (state.timeLeft <= 0) {
                    clearInterval(state.timer);
                    state.timer = null;
                    AudioFX.buzzer();
                }
            }, 1000);
        },

        stopTimer() {
            AudioFX.click();
            stopTimer();
        },

        handleEliminate(playerIdx) {
            stopTimer();
            const player = state.game.players[playerIdx];
            if (!player || !player.isAlive) return;
            state.game.eliminatedPlayer = player;
            AudioFX.eliminate();

            if (player.role === 'Mr. White') {
                this.openMrWhiteModal(player);
            } else {
                this.openEliminationRevealModal(player);
            }
        },

        openMrWhiteModal(player) {
            const modal = document.getElementById('eliminationModal');
            const card = document.getElementById('eliminationModalCard');
            if (!modal || !card) return;
            const civSize = state.game.civWord.length > 20 ? 'text-2xl' : 'text-4xl';
            card.innerHTML = `
                <div class="w-16 h-16 mx-auto mb-4 rounded-2xl bg-orange text-on-orange border-3 border-line shadow-hard-sm flex items-center justify-center rotate-6">
                    <i data-lucide="ghost" class="w-8 h-8"></i>
                </div>
                <h2 class="font-heading text-3xl font-bold uppercase text-ink mb-1">${escapeHtml(player.name)} Caught!</h2>
                <p class="text-sm font-bold text-orange-ink uppercase tracking-wider mb-5">Mr. White's Last Chance — Guess the Word!</p>
                <div class="p-5 bg-blue/10 border-3 border-dashed border-blue rounded-2xl mb-6">
                    <p class="text-[11px] font-heading font-bold uppercase tracking-widest text-blue-ink mb-1">Civilian Word</p>
                    <p class="font-heading font-bold ${civSize} text-ink break-words">${escapeHtml(state.game.civWord)}</p>
                </div>
                <div class="grid grid-cols-2 gap-3">
                    <button type="button" onclick="App.finalizeElimination(true)"
                        class="btn-chunky bg-green text-on-green font-heading font-bold py-3.5 rounded-2xl text-base uppercase">
                        Guessed It!
                    </button>
                    <button type="button" onclick="App.finalizeElimination(false)"
                        class="btn-chunky bg-pink text-on-pink font-heading font-bold py-3.5 rounded-2xl text-base uppercase">
                        Wrong Guess
                    </button>
                </div>
            `;
            modal.classList.remove('hidden');
            modal.classList.add('flex');
            window.lucide?.createIcons();
        },

        openEliminationRevealModal(player) {
            const modal = document.getElementById('eliminationModal');
            const card = document.getElementById('eliminationModalCard');
            if (!modal || !card) return;

            const isSpy = player.role === 'Undercover';
            const badge = isSpy ? 'bg-pink text-on-pink' : 'bg-blue text-on-blue';
            const icon = isSpy ? 'eye-off' : 'user-check';

            card.innerHTML = `
                <div class="w-16 h-16 mx-auto mb-4 rounded-2xl ${badge} border-3 border-line shadow-hard-sm flex items-center justify-center -rotate-3">
                    <i data-lucide="${icon}" class="w-8 h-8"></i>
                </div>
                <h2 class="font-heading text-3xl font-bold uppercase text-ink mb-2">${escapeHtml(player.name)} is Out!</h2>
                <p class="text-sm font-bold text-ink-muted mb-6">
                    They were a <span class="sticker ${badge} px-2.5 py-0.5 rounded-lg text-xs ml-1">${escapeHtml(player.role)}</span>
                </p>
                <button type="button" id="continueEliminationBtn" onclick="App.finalizeElimination(false)"
                    class="btn-chunky w-full bg-blue text-on-blue font-heading font-bold text-lg py-3.5 rounded-2xl uppercase">
                    Continue
                </button>
            `;
            modal.classList.remove('hidden');
            modal.classList.add('flex');
            window.lucide?.createIcons();
        },

        closeEliminationModal() {
            const modal = document.getElementById('eliminationModal');
            if (modal) {
                modal.classList.add('hidden');
                modal.classList.remove('flex');
            }
        },

        finalizeElimination(mrWhiteGuessedCorrectly) {
            this.closeEliminationModal();
            const player = state.game.eliminatedPlayer;
            if (!player) return;

            const pIndex = state.game.players.findIndex(p => p.id === player.id);
            if (pIndex >= 0) state.game.players[pIndex].isAlive = false;

            const alive = state.game.players.filter(p => p.isAlive);
            const badGuys = alive.filter(p => p.role === 'Undercover' || p.role === 'Mr. White');

            if (mrWhiteGuessedCorrectly) {
                state.game.winner = 'Mr. White Wins!';
                this.triggerWin();
                return;
            }
            if (badGuys.length === 0) {
                state.game.winner = 'Civilians Win!';
                this.triggerWin();
                return;
            }
            if (alive.length <= 2 && badGuys.length > 0) {
                state.game.winner = 'Undercover Wins!';
                this.triggerWin();
                return;
            }

            if (state.game.starterPlayerId === player.id && alive.length > 0) {
                state.game.starterPlayerId = alive[0].id;
            }
            setScreen('discussion');
        },

        triggerWin() {
            AudioFX.win();
            if (typeof window.confetti === 'function' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                window.confetti({ particleCount: 75, spread: 70, origin: { y: 0.6 } });
            }
            setScreen('gameover');
        },

        returnToSetup() {
            AudioFX.click();
            stopTimer();
            this.closeEliminationModal();
            setScreen('setup');
        },

        toggleRulesModal(force) {
            const modal = document.getElementById('rulesModal');
            if (!modal) return;
            const open = typeof force === 'boolean' ? force : modal.classList.contains('hidden');
            modal.classList.toggle('hidden', !open);
            modal.classList.toggle('flex', open);
            window.lucide?.createIcons();
        },

        toggleTeacherView(force) {
            const modal = document.getElementById('teacherModal');
            const content = document.getElementById('teacherContent');
            const shield = document.getElementById('teacherShield');
            if (!modal || !content) return;

            const open = typeof force === 'boolean' ? force : modal.classList.contains('hidden');
            if (!open) {
                modal.classList.add('hidden');
                modal.classList.remove('flex');
                state.teacherPeek = false;
                if (shield) shield.classList.remove('is-unblurred');
                return;
            }

            state.teacherPeek = false;
            if (shield) shield.classList.remove('is-unblurred');
            const peekLabel = document.getElementById('teacherPeekLabel');
            if (peekLabel) peekLabel.textContent = 'Peek';

            if (state.game.players.length === 0) {
                content.innerHTML = '<p class="col-span-full text-center font-bold text-ink-muted py-4">Game has not started yet.</p>';
            } else {
                const displayCiv = state.config.wordMode === 'multi' ? 'Multiple Words' : state.game.civWord;
                const cards = state.game.players.map(p => {
                    let roleColor = 'text-blue-ink';
                    if (p.role === 'Undercover') roleColor = 'text-pink-ink';
                    else if (p.role === 'Mr. White') roleColor = 'text-orange-ink';
                    return `
                        <div class="bg-card border-2 border-line p-3 rounded-xl shadow-hard-sm flex justify-between items-center gap-2 ${!p.isAlive ? 'opacity-50' : ''}">
                            <span class="font-heading font-bold text-sm text-ink truncate">${escapeHtml(p.name)}${!p.isAlive ? ' (Out)' : ''}</span>
                            <div class="text-right shrink-0">
                                <div class="text-[11px] font-heading font-bold uppercase ${roleColor}">${escapeHtml(p.role)}</div>
                                <div class="text-xs font-bold text-ink-muted break-words max-w-[140px]">${escapeHtml(p.word)}</div>
                            </div>
                        </div>
                    `;
                }).join('');

                content.innerHTML = `
                    <div class="col-span-full flex flex-wrap justify-center gap-2 mb-1">
                        <span class="sticker bg-blue text-on-blue px-3 py-1 rounded-lg text-xs">Civilian: ${escapeHtml(displayCiv)}</span>
                        <span class="sticker bg-pink text-on-pink px-3 py-1 rounded-lg text-xs">Spy: ${escapeHtml(state.game.spyWord || '—')}</span>
                    </div>
                    ${cards}
                `;
            }

            modal.classList.remove('hidden');
            modal.classList.add('flex');
            window.lucide?.createIcons();
        },

        toggleTeacherPeek() {
            state.teacherPeek = !state.teacherPeek;
            const shield = document.getElementById('teacherShield');
            const label = document.getElementById('teacherPeekLabel');
            if (shield) shield.classList.toggle('is-unblurred', state.teacherPeek);
            if (label) label.textContent = state.teacherPeek ? 'Hide' : 'Peek';
        },

        toggleSound() {
            state.muted = !state.muted;
            localStorage.setItem('kk_undercover_muted', state.muted ? '1' : '0');
            if (!state.muted) AudioFX.click();
            updateSoundIcon();
            window.lucide?.createIcons();
        },

        toggleTheme() {
            if (window.KlassKitTheme && typeof window.KlassKitTheme.toggleDark === 'function') {
                window.KlassKitTheme.toggleDark();
            } else {
                const isDark = document.documentElement.classList.toggle('dark');
                localStorage.setItem('theme_undercover', isDark ? 'dark' : 'light');
            }
            updateThemeIcon();
            window.lucide?.createIcons();
        },

        async toggleFullscreen() {
            try {
                if (!document.fullscreenElement) {
                    await document.documentElement.requestFullscreen();
                    document.body.classList.add('is-stage-fullscreen');
                } else {
                    await document.exitFullscreen();
                    document.body.classList.remove('is-stage-fullscreen');
                }
            } catch (e) {}
            updateFullscreenIcon();
            window.lucide?.createIcons();
        }
    };

    window.App = App;

    document.addEventListener('fullscreenchange', () => {
        document.body.classList.toggle('is-stage-fullscreen', Boolean(document.fullscreenElement));
        updateFullscreenIcon();
        window.lucide?.createIcons();
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            App.toggleRulesModal(false);
            App.toggleTeacherView(false);
            return;
        }
        const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
        if (tag === 'input' || tag === 'textarea' || e.target?.isContentEditable) return;
        if (e.key === 'f' || e.key === 'F') {
            e.preventDefault();
            App.toggleFullscreen();
        }
    });

    document.addEventListener('DOMContentLoaded', () => {
        App.init();
        // Safe public-only broadcast: never sends secret words or role assignments.
        document.getElementById('svUndercoverBroadcastBtn')?.addEventListener('click', () => {
            if (!window.KlassKitStudentView) return;
            window.KlassKitStudentView.broadcast({
                appId: 'undercover',
                appTitle: 'Undercover',
                data: {
                    mode: 'card',
                    badge: 'Undercover · Class Screen',
                    title: 'Eyes on the Discussion!',
                    subtitle: 'Keep your secret word hidden.',
                    body: 'Listen closely, give one clever clue, and decide who does not fit in.'
                }
            });
        });
    });
})();
