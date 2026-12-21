/**
 * WORD SORT - Game Logic
 * KlassKit - Interactive ELT Tools
 */

const DB_NAME = "WordSortDB";
const DB_VERSION = 1;
const LS_KEY_THEME = "theme_word-sort";
const LS_KEY_SFX = "kk_mute";

let categories = [];
let words = []; // { text, category, id, placed, currentZone }
let gameActive = false;
let instantCheck = true;
let ttsEnabled = false;
let sfxMuted = localStorage.getItem(LS_KEY_SFX) === "1";

let draggedElement = null;
let dragOriginZone = null;
let activePointerId = null;
let selectedWordId = null;
let dragOffset = { x: 0, y: 0 };
let dragStartPos = { x: 0, y: 0 };
let isDraggingMoved = false;

const categoryColors = [
    { bg: "bg-pink/15", border: "border-pink", text: "text-pink-ink", badge: "bg-pink text-on-pink", icon: "heart" },
    { bg: "bg-blue/15", border: "border-blue", text: "text-blue-ink", badge: "bg-blue text-on-blue", icon: "star" },
    { bg: "bg-green/15", border: "border-green", text: "text-green-ink", badge: "bg-green text-on-green", icon: "leaf" },
    { bg: "bg-orange/15", border: "border-orange", text: "text-orange-ink", badge: "bg-orange text-on-orange", icon: "sun" },
    { bg: "bg-purple-500/15", border: "border-purple-500", text: "text-purple-500", badge: "bg-purple-500 text-white", icon: "moon" },
    { bg: "bg-yellow-500/15", border: "border-yellow-500", text: "text-yellow-600 dark:text-yellow-400", badge: "bg-yellow-500 text-slate-900", icon: "zap" },
];

const wordColors = [
    "bg-pink text-on-pink",
    "bg-blue text-on-blue",
    "bg-green text-on-green",
    "bg-orange text-on-orange",
    "bg-purple-500 text-white",
    "bg-yellow-400 text-slate-900",
];

const STARTER_PACKS = [
    {
        id: "pos",
        label: "Nouns, Verbs & Adjectives",
        batch: "Nouns: teacher, apple, library, guitar\nVerbs: run, study, build, whisper\nAdjectives: happy, bright, noisy, brave"
    },
    {
        id: "phonics-a",
        label: "Short A vs Long A",
        batch: "Short A (/æ/): cat, hat, map, bag, clap\nLong A (/eɪ/): cake, train, rain, play, snake"
    },
    {
        id: "past-tense",
        label: "Regular vs Irregular Past",
        batch: "Regular (-ed): walked, played, jumped, cooked\nIrregular: went, ate, saw, wrote, took"
    },
    {
        id: "countability",
        label: "Countable vs Uncountable",
        batch: "Countable: apple, chair, book, coin, egg\nUncountable: water, rice, music, sugar, information"
    },
    {
        id: "topics",
        label: "Food, Animals & Places",
        batch: "Food: pizza, mango, bread, soup\nAnimals: tiger, dolphin, eagle, panda\nPlaces: school, museum, beach, market"
    }
];

// ==========================================
// ZERO-LEAK WEB AUDIO SFX & TTS
// ==========================================
const AudioFX = (() => {
    let ctx = null;
    function getCtx() {
        if (sfxMuted) return null;
        if (!ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return null;
            ctx = new AC();
        }
        if (ctx.state === "suspended") ctx.resume().catch(() => {});
        return ctx;
    }
    function tone(freq, dur = 0.08, type = "sine", vol = 0.12, delay = 0) {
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
        pickup() { tone(440, 0.05, "sine", 0.09); },
        correct() {
            tone(523.25, 0.08, "triangle", 0.12, 0);
            tone(659.25, 0.11, "triangle", 0.12, 0.06);
        },
        wrong() {
            tone(220, 0.12, "sawtooth", 0.09, 0);
            tone(185, 0.16, "sawtooth", 0.09, 0.08);
        },
        win() {
            tone(523.25, 0.09, "triangle", 0.14, 0);
            tone(659.25, 0.09, "triangle", 0.14, 0.08);
            tone(783.99, 0.15, "triangle", 0.15, 0.16);
            tone(1046.5, 0.24, "sine", 0.15, 0.24);
        }
    };
})();

function speakWord(text) {
    if (!ttsEnabled || !text || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    u.rate = 0.94;
    window.speechSynthesis.speak(u);
}

function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === "function") {
        window.lucide.createIcons();
    }
}

// ==========================================
// 2. SAVED SETS & PERSISTENCE (KlassKitSets)
// ==========================================
let setsLib = null;
let isHydrating = false;

function readLegacyWordSortIDB() {
    return new Promise((resolve) => {
        if (typeof indexedDB === "undefined") {
            resolve([]);
            return;
        }
        let req;
        try {
            req = indexedDB.open(DB_NAME, DB_VERSION);
        } catch (e) {
            resolve([]);
            return;
        }
        req.onerror = () => resolve([]);
        req.onupgradeneeded = (event) => {
            const database = event.target.result;
            if (!database.objectStoreNames.contains("presets")) {
                const store = database.createObjectStore("presets", { keyPath: "id", autoIncrement: true });
                store.createIndex("name", "name", { unique: false });
            }
        };
        req.onsuccess = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains("presets")) {
                resolve([]);
                return;
            }
            try {
                const tx = db.transaction("presets", "readonly");
                const store = tx.objectStore("presets");
                const getAll = store.getAll();
                getAll.onsuccess = () => resolve(Array.isArray(getAll.result) ? getAll.result : []);
                getAll.onerror = () => resolve([]);
            } catch (e) {
                resolve([]);
            }
        };
    });
}

function normalizeWordSortPayload(raw, options = {}) {
    const src = raw && typeof raw === "object" ? raw : {};
    const cats = Array.isArray(src.categories)
        ? src.categories.map((c) => (typeof c === "string" ? c : c && c.name ? String(c.name) : "")).map((s) => s.trim()).filter(Boolean)
        : [];
    const preserveProgress = options.preserveProgress !== false;
    const wordList = Array.isArray(src.words)
        ? src.words
            .filter((w) => w && typeof w.text === "string" && w.text.trim())
            .map((w) => {
                const cz = preserveProgress && w.placed && w.currentZone ? String(w.currentZone).trim() : null;
                const validZone = cz && cats.includes(cz) ? cz : null;
                return {
                    text: String(w.text).trim(),
                    category: String(w.category || cats[0] || "").trim(),
                    placed: Boolean(validZone),
                    currentZone: validZone
                };
            })
        : [];
    const batchInput = typeof src.batchInput === "string" ? src.batchInput : "";
    const out = { categories: cats, words: wordList, batchInput };
    if (preserveProgress) {
        if (typeof src.gameActive === "boolean") out.gameActive = src.gameActive;
        if (typeof src.instantCheck === "boolean") out.instantCheck = src.instantCheck;
        if (typeof src.ttsEnabled === "boolean") out.ttsEnabled = src.ttsEnabled;
    }
    return out;
}

function renderEmptyStateHtml() {
    return `
        <div id="empty-state" class="col-span-full flex flex-col items-center justify-center h-full p-4">
            <div class="glass-surface max-w-lg w-full p-6 sm:p-8 text-center space-y-5">
                <div class="w-16 h-16 mx-auto rounded-2xl bg-pink text-on-pink border-2 border-line shadow-hard-sm flex items-center justify-center -rotate-3">
                    <i data-lucide="folder-kanban" class="w-8 h-8"></i>
                </div>
                <div class="space-y-1.5">
                    <h2 class="font-heading text-2xl font-bold uppercase text-ink">Ready to Sort!</h2>
                    <p class="text-sm font-semibold text-ink-muted">
                        Pick a starter pack below or open <strong>Setup</strong> to paste your own categories and words.
                    </p>
                </div>
                <div id="empty-starter-pills" class="starter-quick-row flex flex-wrap justify-center gap-2"></div>
                <div class="starter-quick-row flex justify-center pt-1">
                    <button type="button" onclick="toggleControlPanel(false)"
                        class="btn-chunky bg-card text-ink px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5">
                        <i data-lucide="sliders-horizontal" class="w-4 h-4 text-orange"></i> Open Setup &amp; Sets
                    </button>
                </div>
            </div>
        </div>
    `;
}

function applyWordSortWorkspace(wsData, ctx) {
    isHydrating = true;
    try {
        const norm = normalizeWordSortPayload(wsData, { preserveProgress: true });
        cleanupOrphanedChips();
        selectedWordId = null;

        if (typeof norm.instantCheck === "boolean") {
            instantCheck = norm.instantCheck;
            const icEl = document.getElementById("instant-check");
            if (icEl) icEl.checked = instantCheck;
        }
        if (typeof norm.ttsEnabled === "boolean") {
            ttsEnabled = norm.ttsEnabled;
            const ttsEl = document.getElementById("tts-toggle");
            if (ttsEl) ttsEl.checked = ttsEnabled;
        }

        categories = norm.categories.map((name, idx) => ({
            id: Date.now() + idx,
            name,
            color: categoryColors[idx % 6],
            words: []
        }));
        words = norm.words.map((w, i) => ({
            id: `word-${Date.now()}-${i}`,
            text: w.text,
            category: w.category,
            placed: Boolean(w.placed && w.currentZone),
            currentZone: w.placed && w.currentZone ? w.currentZone : null
        }));
        const batchEl = document.getElementById("batch-input");
        if (batchEl) batchEl.value = norm.batchInput || "";

        const shouldActivate = categories.length > 0 && words.length > 0 && (
            norm.gameActive === true ||
            ctx?.source === "load-set" ||
            ctx?.source === "import-json" ||
            words.some((w) => w.placed)
        );

        if (categories.length === 0) {
            gameActive = false;
            document.getElementById("game-stats")?.classList.add("opacity-0");
            document.getElementById("check-btn")?.classList.add("hidden");
            document.getElementById("reset-btn")?.classList.add("hidden");
            document.getElementById("new-game-btn")?.classList.add("hidden");
            const catCont = document.getElementById("categories-container");
            if (catCont) catCont.innerHTML = renderEmptyStateHtml();
            renderStarterPacks();
            const poolEl = document.getElementById("word-pool");
            if (poolEl) poolEl.innerHTML = "";
            const statusEl = document.getElementById("status-display");
            if (statusEl) statusEl.innerHTML = 'STATUS: <span class="text-ink">SETUP</span>';
        } else if (shouldActivate) {
            gameActive = true;
            document.getElementById("empty-state")?.remove();
            document.getElementById("game-stats")?.classList.remove("opacity-0");
            document.getElementById("check-btn")?.classList.remove("hidden");
            document.getElementById("check-btn")?.classList.add("inline-flex");
            document.getElementById("reset-btn")?.classList.remove("hidden");
            document.getElementById("reset-btn")?.classList.add("inline-flex");
            document.getElementById("new-game-btn")?.classList.remove("hidden");
            document.getElementById("new-game-btn")?.classList.add("inline-flex");

            renderGameBoard();
            words.forEach((word, idx) => {
                if (!word.placed || !word.currentZone) return;
                const zone = document.querySelector(`.category-zone[data-category="${CSS.escape(word.currentZone)}"]`);
                if (!zone) {
                    word.placed = false;
                    word.currentZone = null;
                    return;
                }
                const zoneWords = zone.querySelector(".zone-words");
                const chip = createWordChip(word, idx);
                chip.classList.add("placed");
                chip.style.transform = "";
                if (instantCheck) {
                    chip.classList.add(word.category === word.currentZone ? "is-correct" : "is-wrong");
                }
                zoneWords.appendChild(chip);
                zone.querySelector(".word-counter").textContent = zoneWords.children.length;
            });
            renderWordPool();
            updateStats();

            const allPlaced = words.length > 0 && words.every((w) => w.placed);
            const allCorrect = allPlaced && words.every((w) => w.category === w.currentZone);
            const statusEl = document.getElementById("status-display");
            if (statusEl) {
                statusEl.innerHTML = allCorrect
                    ? 'STATUS: <span class="text-green-ink">COMPLETE!</span>'
                    : 'STATUS: <span class="text-green-ink">PLAYING</span>';
            }
        } else {
            gameActive = false;
            document.getElementById("game-stats")?.classList.add("opacity-0");
            document.getElementById("check-btn")?.classList.add("hidden");
            document.getElementById("reset-btn")?.classList.add("hidden");
            document.getElementById("new-game-btn")?.classList.add("hidden");
            const catCont = document.getElementById("categories-container");
            if (catCont && !catCont.querySelector("#empty-state")) {
                catCont.innerHTML = renderEmptyStateHtml();
                renderStarterPacks();
            }
            const poolEl = document.getElementById("word-pool");
            if (poolEl) poolEl.innerHTML = "";
            const statusEl = document.getElementById("status-display");
            if (statusEl) statusEl.innerHTML = 'STATUS: <span class="text-blue-ink">READY</span>';
        }

        renderCategories();
        updateCategoryCount();
        const unplacedCount = words.filter((w) => !w.placed).length;
        const poolCountEl = document.getElementById("pool-count");
        if (poolCountEl) poolCountEl.textContent = `${shouldActivate ? unplacedCount : words.length} words`;
        updateStartButtonVisibility();
        refreshIcons();
        if (!ctx || ctx.source !== "init") {
            broadcastFullState();
        }
    } finally {
        isHydrating = false;
    }
}

function createWordSortSetsLibrary() {
    if (!window.KlassKitSets || IS_PLAYER_WINDOW) return null;
    return window.KlassKitSets.create({
        id: "word-sort",
        appId: "word-sort",
        title: "Word Sort Sets",
        accentColor: "pink",
        unitLabel: "word",
        unitLabelPlural: "words",
        untitledLabel: "Untitled Sort Set",
        unsavedSessionLabel: "Unsaved Word Sort",
        mountBar: "#sets-library-slot",
        enableCtrlS: true,
        storageKey: "kk_word_sort_workspace_v1",
        libraryKey: "kk_word_sort_sets_v1",
        metaKey: "kk_word_sort_meta_v1",
        cloudToolKey: "word_sort",
        useToolSetsTable: true,
        prepareCloudSet: (s) => ({ ...s, ...normalizeWordSortPayload(s, { preserveProgress: false }) }),
        hydrateCloudSet: (s) => ({ ...s, ...normalizeWordSortPayload(s, { preserveProgress: false }) }),
        onToast: (msg, type) => showToast(msg, type === "error" ? "error" : type === "success" ? "success" : "info"),
        getWorkspace: () => ({
            categories: categories.map((c) => c.name),
            words: words.map((w) => ({
                text: w.text,
                category: w.category,
                placed: Boolean(w.placed),
                currentZone: w.currentZone || null
            })),
            batchInput: document.getElementById("batch-input")?.value || "",
            gameActive: Boolean(gameActive),
            instantCheck: Boolean(instantCheck),
            ttsEnabled: Boolean(ttsEnabled)
        }),
        applyWorkspace: (wsData, ctx) => applyWordSortWorkspace(wsData, ctx),
        createBlankWorkspace: () => applyWordSortWorkspace({ categories: [], words: [], batchInput: "", gameActive: false }, { source: "blank" }),
        isWorkspacePristine: (ws) => {
            const norm = normalizeWordSortPayload(ws);
            return norm.categories.length === 0 && norm.words.length === 0 && !norm.batchInput.trim();
        },
        serializeSet: (payload, title) => ({ title, ...normalizeWordSortPayload(payload, { preserveProgress: false }) }),
        deserializeSet: (rec) => normalizeWordSortPayload(rec, { preserveProgress: false }),
        getSetMeta: (rec) => {
            const norm = normalizeWordSortPayload(rec, { preserveProgress: false });
            return norm.words.length === 1 ? "1 word" : `${norm.words.length} words`;
        },
        exportSetPayload: (rawOrWs, title) => ({
            app: "klasskit-word-sort",
            version: 2,
            title,
            ...normalizeWordSortPayload(rawOrWs, { preserveProgress: false })
        }),
        importSetPayload: (parsed) => {
            if (!parsed || typeof parsed !== "object" || (!Array.isArray(parsed.categories) && typeof parsed.batchInput !== "string")) {
                showToast("Invalid Word Sort backup file", "error");
                return false;
            }
            const norm = normalizeWordSortPayload(parsed, { preserveProgress: false });
            applyWordSortWorkspace(norm, { source: "import-json" });
            return { title: String(parsed.title || parsed.name || "Imported Word Sort").trim() || "Imported Word Sort" };
        },
        legacyImport: async ({ currentSets, deletedIds }) => {
            const delMap = deletedIds || {};
            const existing = Array.isArray(currentSets) ? currentSets : [];
            const idbPresets = await readLegacyWordSortIDB();
            const imported = [];
            idbPresets.forEach((p, idx) => {
                if (!p) return;
                const legId = "legacy_ws_" + (p.id != null ? p.id : idx);
                if (delMap[legId] || existing.some((cs) => cs.id === legId)) return;
                const norm = normalizeWordSortPayload(p);
                imported.push({
                    id: legId,
                    title: String(p.name || "Saved Preset").trim() || "Saved Preset",
                    ...norm,
                    createdAt: Number(p.updatedAt) || Date.now(),
                    updatedAt: Number(p.updatedAt) || Date.now(),
                    lastUsed: Number(p.updatedAt) || 0,
                    usageCount: 0
                });
            });
            if (imported.length === 0) return null;
            return { sets: imported, workspace: null };
        },
        parseCloudPayload: (raw) => {
            if (!raw || typeof raw !== "object") return null;
            const deletedIds = raw.deletedIds && typeof raw.deletedIds === "object" ? raw.deletedIds : {};
            let sets = Array.isArray(raw.sets) ? raw.sets : [];
            if (sets.length === 0 && Array.isArray(raw.presets)) {
                sets = raw.presets
                    .map((p, idx) => {
                        if (!p) return null;
                        const legId = p.id != null && String(p.id).startsWith("legacy_ws_") ? String(p.id) : "legacy_ws_" + (p.id != null ? p.id : idx);
                        if (deletedIds[legId]) return null;
                        const norm = normalizeWordSortPayload(p);
                        return {
                            id: legId,
                            title: String(p.name || p.title || "Cloud Preset").trim() || "Cloud Preset",
                            ...norm,
                            createdAt: Number(p.updatedAt) || Date.now(),
                            updatedAt: Number(p.updatedAt) || Date.now()
                        };
                    })
                    .filter(Boolean);
            }
            const ws = raw.workspace ? normalizeWordSortPayload(raw.workspace) : null;
            return {
                sets,
                deletedIds,
                meta: raw.meta || (raw.activeSetId ? { id: raw.activeSetId } : null),
                workspace: ws
            };
        },
        buildCloudPayload: ({ workspace, sets, meta, deletedIds, useToolSetsTable }) => {
            const ws = normalizeWordSortPayload(workspace);
            if (useToolSetsTable) {
                return {
                    activeSetId: meta?.id || null,
                    meta: meta || null,
                    deletedIds: deletedIds || {},
                    workspace: ws,
                    v: 2
                };
            }
            const setList = Array.isArray(sets) ? sets : [];
            return {
                presets: setList.map((s) => ({
                    id: s.id,
                    name: s.title || s.name || "Untitled",
                    categories: s.categories || [],
                    words: s.words || [],
                    batchInput: s.batchInput || "",
                    updatedAt: s.updatedAt || Date.now()
                })),
                activeSetId: meta?.id || null,
                meta: meta || null,
                sets: setList,
                deletedIds: deletedIds || {},
                workspace: ws,
                v: 2
            };
        }
    });
}

// ==========================================
// 3. STARTER PACKS & BULK IMPORT
// ==========================================
function renderStarterPacks() {
    const drawerSlot = document.getElementById("starter-packs-pills");
    const emptySlot = document.getElementById("empty-starter-pills");

    const loadPack = (pack) => {
        const batchEl = document.getElementById("batch-input");
        if (batchEl) batchEl.value = pack.batch;
        parseBatchInput();
        startGame();
        toggleControlPanel(true);
    };

    if (drawerSlot) {
        drawerSlot.innerHTML = "";
        STARTER_PACKS.forEach((pack) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "btn-chunky bg-card text-ink rounded-lg px-2.5 py-1 text-[11px] hover:bg-blue hover:text-on-blue transition-colors";
            btn.textContent = pack.label;
            btn.onclick = () => loadPack(pack);
            drawerSlot.appendChild(btn);
        });
    }

    if (emptySlot) {
        emptySlot.innerHTML = "";
        STARTER_PACKS.forEach((pack) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "btn-chunky bg-card text-ink rounded-xl px-3 py-2 text-xs hover:bg-blue hover:text-on-blue transition-colors";
            btn.textContent = pack.label;
            btn.onclick = () => loadPack(pack);
            emptySlot.appendChild(btn);
        });
    }
}

function openBulkImportModal() {
    if (!window.KlassKitBulkImport) {
        showToast("Paste List is unavailable", "error");
        return;
    }
    const modal = window.KlassKitBulkImport.create({
        id: "word-sort-bulk-import",
        title: "Paste Word Categories",
        subtitle: "Paste categories and comma-separated words",
        accentColor: "orange",
        unitLabel: "category",
        unitLabelPlural: "categories",
        guideItems: [
            { label: "Category", syntax: "Nouns: cat, dog, tree", color: "blue", desc: "Up to 6 categories, words separated by commas" }
        ],
        tips: ["One category per line using Category: word1, word2, word3."],
        placeholder: "Nouns: teacher, apple, guitar\nVerbs: run, study, build\nAdjectives: happy, bright, brave",
        template: "Nouns: teacher, apple, guitar\nVerbs: run, study, build\nAdjectives: happy, bright, brave",
        options: [
            { id: "autoStart", label: "Start sorting immediately after import", defaultChecked: true }
        ],
        parse(text) {
            const lines = String(text || "").split("\n").map((l) => l.trim()).filter(Boolean);
            const items = lines.filter((l) => /^([^:]+):\s*(.+)$/.test(l));
            const warnings = items.length > 6 ? ["Maximum 6 categories allowed (only first 6 will be used)."] : [];
            return {
                items: items.slice(0, 6),
                warnings,
                badges: items.length ? [{ label: `${Math.min(6, items.length)} categories ready`, colorClass: "bg-green/15 text-green border-green/35" }] : []
            };
        },
        onImport(result, optionValues) {
            const batchEl = document.getElementById("batch-input");
            if (batchEl) batchEl.value = result.items.join("\n");
            parseBatchInput();
            if (optionValues.autoStart) {
                startGame();
                toggleControlPanel(true);
            }
        }
    });
    modal.open();
}

// ==========================================
// 4. CORE INITIALIZATION & THEME
// ==========================================
function syncThemeIcon() {
    const slot = document.getElementById("themeToggleIconSlot");
    if (!slot) return;
    const isDark = document.documentElement.classList.contains("dark");
    slot.innerHTML = `<i data-lucide="${isDark ? "sun" : "moon"}" class="w-4 h-4"></i>`;
    refreshIcons();
}

function toggleTheme() {
    if (window.KlassKitTheme && typeof window.KlassKitTheme.toggleDarkMode === "function") {
        window.KlassKitTheme.toggleDarkMode();
    } else {
        const isDark = document.documentElement.classList.toggle("dark");
        localStorage.setItem(LS_KEY_THEME, isDark ? "dark" : "light");
    }
    syncThemeIcon();
}

function loadTheme() {
    if (window.KlassKitTheme && typeof window.KlassKitTheme.applySaved === "function") {
        window.KlassKitTheme.applySaved();
    } else {
        const saved = localStorage.getItem(LS_KEY_THEME) || "light";
        if (saved === "dark") document.documentElement.classList.add("dark");
    }
    syncThemeIcon();
}

function toggleSfx() {
    sfxMuted = !sfxMuted;
    localStorage.setItem(LS_KEY_SFX, sfxMuted ? "1" : "0");
    const slot = document.getElementById("sfxIconSlot");
    if (slot) {
        slot.innerHTML = sfxMuted
            ? '<i data-lucide="volume-x" class="w-4 h-4 text-ink-muted"></i>'
            : '<i data-lucide="volume-2" class="w-4 h-4 text-green-ink"></i>';
        refreshIcons();
    }
    showToast(sfxMuted ? "Sound effects muted" : "Sound effects enabled", "info", 1600);
}

function toggleFullscreen() {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
        document.exitFullscreen?.().catch(() => {});
    }
}

document.addEventListener("fullscreenchange", () => {
    const slot = document.getElementById("fullscreenIconSlot");
    if (!slot) return;
    const isFs = Boolean(document.fullscreenElement);
    slot.innerHTML = `<i data-lucide="${isFs ? "minimize-2" : "maximize-2"}" class="w-4 h-4"></i>`;
    refreshIcons();
});

async function init() {
    loadTheme();
    renderStarterPacks();

    const sfxSlot = document.getElementById("sfxIconSlot");
    if (sfxSlot && sfxMuted) {
        sfxSlot.innerHTML = '<i data-lucide="volume-x" class="w-4 h-4 text-ink-muted"></i>';
    }

    if (!IS_PLAYER_WINDOW) {
        setsLib = createWordSortSetsLibrary();
        if (setsLib) {
            const boot = setsLib.initLocal();
            await setsLib.runLegacyImport();
            if (boot && boot.workspace) {
                applyWordSortWorkspace(boot.workspace, { source: "init" });
            }
            setsLib.renderBar();
        }
        const batchEl = document.getElementById("batch-input");
        if (batchEl) {
            batchEl.addEventListener("input", () => {
                if (!isHydrating && setsLib) setsLib.markDirty({ syncBar: true });
            });
        }
    }

    if (typeof requireAuth === "function") {
        await requireAuth();
    }

    if (!IS_PLAYER_WINDOW && setsLib) {
        await setsLib.syncFromCloud();
    }

    refreshIcons();

    document.addEventListener("pointermove", handleDragMove);
    document.addEventListener("pointerup", handleDragEnd);
    document.addEventListener("pointercancel", handleDragCancel);
    window.addEventListener("blur", handleDragCancel);
}

function autoSave() {
    if (!isHydrating && setsLib) {
        setsLib.markDirty({ syncBar: true });
    }
    const indicator = document.getElementById("save-indicator");
    if (!indicator) return;
    indicator.style.opacity = "1";
    setTimeout(() => {
        indicator.style.opacity = "0";
    }, 1800);
}

function toggleControlPanel(forceHide) {
    const controls = document.getElementById("controls");
    const backdrop = document.getElementById("drawerBackdrop");
    if (!controls) return;
    const isCollapsed = controls.classList.contains("is-collapsed");
    const shouldHide = typeof forceHide === "boolean" ? forceHide : !isCollapsed;
    if (shouldHide) {
        controls.classList.add("is-collapsed");
        backdrop?.classList.add("hidden");
    } else {
        controls.classList.remove("is-collapsed");
        backdrop?.classList.remove("hidden");
    }
}

function showToast(message, type = "info", duration = 2600) {
    const container = document.getElementById("toast-container");
    if (!container) return;
    const toast = document.createElement("div");
    const toneMap = {
        success: "bg-green text-on-green",
        error: "bg-pink text-on-pink",
        info: "bg-blue text-on-blue",
        warning: "bg-orange text-on-orange",
    };
    const iconMap = {
        success: "check-circle",
        error: "x-circle",
        info: "info",
        warning: "alert-triangle",
    };
    toast.className = `${toneMap[type] || toneMap.info} px-4 py-2.5 rounded-xl border-2 border-line shadow-hard-sm font-bold text-xs sm:text-sm flex items-center gap-2 pointer-events-auto transition-all duration-200 -translate-y-3 opacity-0`;
    toast.innerHTML = `<i data-lucide="${iconMap[type] || "info"}" class="w-4 h-4 shrink-0"></i><span>${message}</span>`;
    container.appendChild(toast);
    refreshIcons();
    requestAnimationFrame(() => toast.classList.remove("-translate-y-3", "opacity-0"));
    setTimeout(() => {
        toast.classList.add("-translate-y-3", "opacity-0");
        setTimeout(() => toast.remove(), 220);
    }, duration);
}

function celebrate() {
    if (typeof confetti === "function") {
        confetti({ particleCount: 60, spread: 70, origin: { y: 0.7 } });
    }
}

function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

function cleanupOrphanedChips() {
    draggedElement = null;
    dragOriginZone = null;
    activePointerId = null;
    isDraggingMoved = false;
    document.querySelectorAll("body > .word-chip").forEach((chip) => chip.remove());
}

function updateStartButtonVisibility() {
    const btn = document.getElementById("startGameBtn");
    if (!btn) return;
    if (!gameActive && categories.length > 0 && words.length > 0) {
        btn.classList.remove("hidden");
        btn.classList.add("inline-flex");
    } else {
        btn.classList.add("hidden");
        btn.classList.remove("inline-flex");
    }
}

// ==========================================
// 5. GAME LOGIC (DRAG & TAP-TO-SORT)
// ==========================================
function startGame() {
    if (categories.length === 0) return showToast("Add categories first", "error");
    if (words.length === 0) return showToast("No words to sort", "error");

    cleanupOrphanedChips();
    selectedWordId = null;
    gameActive = true;
    shuffleArray(words);

    document.getElementById("empty-state")?.remove();
    document.getElementById("game-stats")?.classList.remove("opacity-0");
    document.getElementById("check-btn")?.classList.remove("hidden");
    document.getElementById("check-btn")?.classList.add("inline-flex");
    document.getElementById("reset-btn")?.classList.remove("hidden");
    document.getElementById("reset-btn")?.classList.add("inline-flex");
    document.getElementById("new-game-btn")?.classList.remove("hidden");
    document.getElementById("new-game-btn")?.classList.add("inline-flex");

    const statusEl = document.getElementById("status-display");
    if (statusEl) statusEl.innerHTML = 'STATUS: <span class="text-green-ink">PLAYING</span>';

    updateStartButtonVisibility();
    renderGameBoard();
    renderWordPool();
    updateStats();
    autoSave();
    broadcastFullState();
    toggleControlPanel(true);
}

function renderGameBoard() {
    const container = document.getElementById("categories-container");
    if (!container) return;
    Array.from(container.children).forEach((child) => {
        if (child.id !== "empty-state") child.remove();
    });

    categories.forEach((cat, index) => {
        const zone = document.createElement("div");
        zone.className = `category-zone glass-surface border-2 ${cat.color.border} p-4 flex flex-col gap-2 relative`;
        zone.dataset.category = cat.name;
        zone.dataset.index = index;

        zone.innerHTML = `
            <div class="flex items-center justify-between border-b-2 ${cat.color.border} pb-2.5 mb-2">
                <div class="flex items-center gap-2.5 min-w-0">
                    <div class="w-8 h-8 rounded-xl ${cat.color.badge} border-2 border-line flex items-center justify-center shrink-0">
                        <i data-lucide="${cat.color.icon}" class="w-4 h-4"></i>
                    </div>
                    <span class="font-heading font-bold text-lg sm:text-xl uppercase tracking-wide text-ink truncate">${cat.name}</span>
                </div>
                <span class="text-xs font-mono font-bold text-ink-muted word-counter bg-surface-muted border border-line px-2.5 py-1 rounded-lg">0</span>
            </div>
            <div class="zone-words flex flex-wrap gap-2.5 min-h-[96px] content-start flex-1 p-1.5"></div>
        `;

        // Tap-to-place when a word chip is selected
        zone.addEventListener("click", (e) => {
            if (!gameActive || !selectedWordId) return;
            if (e.target.closest(".word-chip")) return;
            const chip = document.querySelector(`.word-chip[data-word-id="${CSS.escape(selectedWordId)}"]`);
            if (chip) {
                dropWord(chip, zone);
                clearWordSelection();
            }
        });

        container.appendChild(zone);
    });
    refreshIcons();
}

function renderWordPool() {
    const pool = document.getElementById("word-pool");
    if (!pool) return;
    pool.innerHTML = "";
    const unplacedWords = words.filter((w) => !w.placed);

    unplacedWords.forEach((word, idx) => {
        const chip = createWordChip(word, idx);
        pool.appendChild(chip);
    });

    const countEl = document.getElementById("pool-count");
    if (countEl) countEl.textContent = `${unplacedWords.length} words`;
    refreshIcons();
}

function createWordChip(word, colorIndex) {
    const chip = document.createElement("div");
    const colorClass = wordColors[colorIndex % wordColors.length];
    const randomRotation = (Math.random() * 3 - 1.5).toFixed(1);

    chip.className = `word-chip ${colorClass} px-4 py-2 rounded-xl text-base sm:text-lg font-heading font-bold`;
    chip.style.transform = `rotate(${randomRotation}deg)`;
    chip.textContent = word.text;
    chip.dataset.wordId = word.id;
    chip.dataset.category = word.category;
    chip.dataset.originalRotation = randomRotation;
    if (selectedWordId === word.id) chip.classList.add("is-selected");

    chip.addEventListener("pointerdown", handleDragStart);
    return chip;
}

function selectWordChip(chip) {
    const wordId = chip.dataset.wordId;
    if (selectedWordId === wordId) {
        clearWordSelection();
        return;
    }
    clearWordSelection();
    selectedWordId = wordId;
    chip.classList.add("is-selected");
    document.querySelectorAll(".category-zone").forEach((z) => z.classList.add("is-targetable"));
    AudioFX.pickup();
    speakWord(chip.textContent);
}

function clearWordSelection() {
    selectedWordId = null;
    document.querySelectorAll(".word-chip.is-selected").forEach((el) => el.classList.remove("is-selected"));
    document.querySelectorAll(".category-zone.is-targetable").forEach((z) => z.classList.remove("is-targetable"));
}

function findDropZoneAtPoint(clientX, clientY) {
    if (typeof document.elementsFromPoint === "function") {
        const els = document.elementsFromPoint(clientX, clientY);
        for (const el of els) {
            if (!el.closest) continue;
            if (el.closest("#topBar") || el.closest("#word-bank-container")) return null;
            const zone = el.closest(".category-zone");
            if (zone) return zone;
        }
        return null;
    }
    let found = null;
    document.querySelectorAll(".category-zone").forEach((zone) => {
        const rect = zone.getBoundingClientRect();
        if (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom) {
            found = zone;
        }
    });
    return found;
}

function handleDragStart(e) {
    if (!gameActive) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (activePointerId !== null) return;

    e.preventDefault();
    e.stopPropagation();

    activePointerId = e.pointerId;
    draggedElement = e.currentTarget;
    dragOriginZone = draggedElement.closest(".category-zone");

    const rect = draggedElement.getBoundingClientRect();
    dragStartPos = { x: e.clientX, y: e.clientY };
    dragOffset.x = e.clientX - rect.left;
    dragOffset.y = e.clientY - rect.top;
    isDraggingMoved = false;
}

function handleDragMove(e) {
    if (!draggedElement || e.pointerId !== activePointerId) return;

    const dist = Math.hypot(e.clientX - dragStartPos.x, e.clientY - dragStartPos.y);
    if (!isDraggingMoved && dist > 6) {
        isDraggingMoved = true;
        clearWordSelection();
        const rect = draggedElement.getBoundingClientRect();
        dragOffset.x = e.clientX - rect.left;
        dragOffset.y = e.clientY - rect.top;
        draggedElement.style.width = `${rect.width}px`;
        draggedElement.style.transform = "";
        draggedElement.classList.add("dragging");
        document.body.appendChild(draggedElement);
        AudioFX.pickup();
    }

    if (!isDraggingMoved) return;
    e.preventDefault();
    draggedElement.style.left = `${e.clientX - dragOffset.x}px`;
    draggedElement.style.top = `${e.clientY - dragOffset.y}px`;

    const overZone = findDropZoneAtPoint(e.clientX, e.clientY);
    document.querySelectorAll(".category-zone").forEach((zone) => {
        zone.classList.toggle("drag-over", zone === overZone);
    });
}

function handleDragEnd(e) {
    if (!draggedElement || e.pointerId !== activePointerId) return;
    const chip = draggedElement;
    const originZone = dragOriginZone;
    draggedElement = null;
    dragOriginZone = null;
    activePointerId = null;

    if (!isDraggingMoved) {
        // Treat as tap/click
        const word = words.find((w) => w.id === chip.dataset.wordId);
        if (word && word.placed && originZone) {
            returnToPool(chip, originZone);
        } else {
            selectWordChip(chip);
        }
        return;
    }

    document.querySelectorAll(".category-zone").forEach((zone) => zone.classList.remove("drag-over"));
    const droppedZone = findDropZoneAtPoint(e.clientX, e.clientY);

    chip.classList.remove("dragging");
    chip.style.width = "";
    chip.style.left = "";
    chip.style.top = "";
    chip.style.position = "";

    if (droppedZone) {
        dropWord(chip, droppedZone, originZone);
    } else {
        returnToPool(chip, originZone);
    }
}

function handleDragCancel(e) {
    if (!draggedElement) return;
    if (e && typeof e.pointerId === "number" && activePointerId !== null && e.pointerId !== activePointerId) return;
    const chip = draggedElement;
    const originZone = dragOriginZone;
    draggedElement = null;
    dragOriginZone = null;
    activePointerId = null;
    isDraggingMoved = false;

    document.querySelectorAll(".category-zone").forEach((zone) => zone.classList.remove("drag-over"));
    chip.classList.remove("dragging");
    chip.style.width = "";
    chip.style.left = "";
    chip.style.top = "";
    chip.style.position = "";

    if (originZone) {
        const zoneWords = originZone.querySelector(".zone-words");
        if (zoneWords) zoneWords.appendChild(chip);
    } else {
        renderWordPool();
    }
}

function dropWord(chip, zone, originZone = null) {
    const wordId = chip.dataset.wordId;
    const word = words.find((w) => w.id === wordId);
    const zoneCategory = zone.dataset.category;
    if (!word) return;

    const previousZoneEl = originZone || chip.closest(".category-zone");

    word.placed = true;
    word.currentZone = zoneCategory;

    const zoneWords = zone.querySelector(".zone-words");
    chip.classList.add("placed");
    chip.classList.remove("is-correct", "is-wrong", "is-selected");
    chip.style.position = "";
    chip.style.left = "";
    chip.style.top = "";
    chip.style.width = "";
    chip.style.transform = "";
    zoneWords.appendChild(chip);

    zone.querySelector(".word-counter").textContent = zoneWords.children.length;
    if (previousZoneEl && previousZoneEl !== zone) {
        previousZoneEl.querySelector(".word-counter").textContent = previousZoneEl.querySelector(".zone-words").children.length;
    }

    speakWord(word.text);
    autoSave();
    broadcastState({ immediate: true });

    if (instantCheck) {
        const isCorrect = word.category === zoneCategory;
        chip.classList.add(isCorrect ? "is-correct" : "is-wrong");
        if (isCorrect) {
            AudioFX.correct();
            zone.classList.add("correct");
            setTimeout(() => zone.classList.remove("correct"), 550);
        } else {
            AudioFX.wrong();
            zone.classList.add("incorrect");
            setTimeout(() => zone.classList.remove("incorrect"), 550);
        }
        updateStats();
    }

    renderWordPool();
    checkWinCondition();
}

function returnToPool(chip, previousZone = null) {
    const wordId = chip.dataset.wordId;
    const word = words.find((w) => w.id === wordId);
    if (word) {
        word.placed = false;
        word.currentZone = null;
    }
    chip.remove();
    if (previousZone) {
        const zw = previousZone.querySelector(".zone-words");
        const cnt = previousZone.querySelector(".word-counter");
        if (cnt && zw) cnt.textContent = zw.children.length;
    }
    renderWordPool();
    updateStats();
    autoSave();
    broadcastState({ immediate: true });
}

function checkAnswers() {
    let correct = 0;
    let placed = 0;

    words.forEach((word) => {
        if (word.placed) {
            placed++;
            if (word.category === word.currentZone) correct++;
        }
    });

    const accuracy = placed > 0 ? Math.round((correct / placed) * 100) : 0;

    document.querySelectorAll(".category-zone").forEach((zone) => {
        zone.querySelectorAll(".word-chip").forEach((chip) => {
            const word = words.find((w) => w.id === chip.dataset.wordId);
            if (word) {
                chip.classList.remove("is-correct", "is-wrong");
                chip.classList.add(word.category === zone.dataset.category ? "is-correct" : "is-wrong");
            }
        });
    });

    updateStats();
    showToast(`Score: ${correct}/${placed} correct (${accuracy}%)`, accuracy === 100 ? "success" : "info");

    if (correct === words.length && placed === words.length) {
        AudioFX.win();
        celebrate();
        const statusEl = document.getElementById("status-display");
        if (statusEl) statusEl.innerHTML = 'STATUS: <span class="text-green-ink">COMPLETE!</span>';
    }
}

function updateStats() {
    let correct = 0;
    let wrong = 0;
    words.forEach((word) => {
        if (word.placed) {
            if (word.category === word.currentZone) correct++;
            else wrong++;
        }
    });

    const cEl = document.getElementById("correct-count");
    const wEl = document.getElementById("wrong-count");
    const aEl = document.getElementById("accuracy");
    if (cEl) cEl.textContent = String(correct);
    if (wEl) wEl.textContent = String(wrong);
    const total = correct + wrong;
    if (aEl) aEl.textContent = `${total > 0 ? Math.round((correct / total) * 100) : 0}%`;
}

function checkWinCondition() {
    if (words.length > 0 && words.every((w) => w.placed)) {
        setTimeout(() => checkAnswers(), 350);
    }
}

function resetGame() {
    clearWordSelection();
    words.forEach((w) => {
        w.placed = false;
        w.currentZone = null;
    });
    document.querySelectorAll(".category-zone").forEach((zone) => {
        zone.querySelector(".zone-words").innerHTML = "";
        zone.querySelector(".word-counter").textContent = "0";
    });
    renderWordPool();
    updateStats();
    const statusEl = document.getElementById("status-display");
    if (statusEl) statusEl.innerHTML = 'STATUS: <span class="text-blue-ink">RESTARTED</span>';
    autoSave();
    broadcastFullState();
}

function newGame() {
    cleanupOrphanedChips();
    clearWordSelection();
    gameActive = false;
    words = [];
    categories = [];

    const batchEl = document.getElementById("batch-input");
    if (batchEl) batchEl.value = "";
    const catList = document.getElementById("category-list");
    if (catList) catList.innerHTML = "";
    const poolCount = document.getElementById("pool-count");
    if (poolCount) poolCount.textContent = "0 words";

    document.getElementById("game-stats")?.classList.add("opacity-0");
    document.getElementById("check-btn")?.classList.add("hidden");
    document.getElementById("reset-btn")?.classList.add("hidden");
    document.getElementById("new-game-btn")?.classList.add("hidden");

    const catCont = document.getElementById("categories-container");
    if (catCont) catCont.innerHTML = renderEmptyStateHtml();
    renderStarterPacks();

    const pool = document.getElementById("word-pool");
    if (pool) pool.innerHTML = "";

    const statusEl = document.getElementById("status-display");
    if (statusEl) statusEl.innerHTML = 'STATUS: <span class="text-ink">SETUP</span>';

    updateStartButtonVisibility();
    updateCategoryCount();
    refreshIcons();
    autoSave();
}

// ==========================================
// 6. INPUTS & CATEGORY MANAGEMENT
// ==========================================
function parseBatchInput() {
    const input = document.getElementById("batch-input")?.value.trim() || "";
    if (!input) return showToast("Please enter some data", "warning");

    const lines = input.split("\n").map((l) => l.trim()).filter((l) => l.length > 0);
    const newCategoriesMap = new Map();
    const parsedWords = [];

    lines.forEach((line, lineIndex) => {
        const match = line.match(/^([^:]+):\s*(.+)$/);
        if (match) {
            const categoryName = match[1].trim();
            const wordsList = match[2].split(",").map((w) => w.trim()).filter((w) => w.length > 0);
            if (categoryName && wordsList.length > 0) {
                if (!newCategoriesMap.has(categoryName)) newCategoriesMap.set(categoryName, []);
                wordsList.forEach((wordText) => {
                    newCategoriesMap.get(categoryName).push(wordText);
                    parsedWords.push({
                        id: `word-${Date.now()}-${lineIndex}-${Math.random().toString(36).slice(2, 9)}`,
                        text: wordText,
                        category: categoryName,
                        placed: false,
                        currentZone: null,
                    });
                });
            }
        }
    });

    if (newCategoriesMap.size === 0) return showToast("Invalid format. Use: category: word1, word2", "error");
    if (newCategoriesMap.size > 6) return showToast("Maximum 6 categories allowed", "error");

    categories = [];
    words = parsedWords;
    let colorIndex = 0;
    newCategoriesMap.forEach((_, catName) => {
        categories.push({ id: Date.now() + colorIndex, name: catName, color: categoryColors[colorIndex % 6], words: [] });
        colorIndex++;
    });

    renderCategories();
    updateCategoryCount();
    const poolCount = document.getElementById("pool-count");
    if (poolCount) poolCount.textContent = `${words.length} words`;
    showToast(`Loaded ${newCategoriesMap.size} categories (${words.length} words)`, "success");
    autoSave();

    const statusEl = document.getElementById("status-display");
    if (statusEl) statusEl.innerHTML = 'STATUS: <span class="text-blue-ink">READY</span>';
    updateStartButtonVisibility();
}

function addCategory() {
    const input = document.getElementById("new-category");
    const name = input?.value.trim() || "";
    if (!name) return showToast("Enter a category name", "warning");
    if (categories.length >= 6) return showToast("Maximum 6 categories allowed", "error");
    if (categories.find((c) => c.name.toLowerCase() === name.toLowerCase())) return showToast("Category already exists", "warning");

    categories.push({ id: Date.now(), name, color: categoryColors[categories.length], words: [] });
    input.value = "";
    renderCategories();
    updateCategoryCount();
    showToast(`Added "${name}"`, "success");
    updateStartButtonVisibility();
    autoSave();
}

function removeCategory(id) {
    categories = categories.filter((c) => c.id !== id);
    categories.forEach((c, i) => (c.color = categoryColors[i % 6]));
    renderCategories();
    updateCategoryCount();
    updateStartButtonVisibility();
    autoSave();
}

function renderCategories() {
    const list = document.getElementById("category-list");
    if (!list) return;
    if (categories.length === 0) {
        list.innerHTML = '<div class="text-xs text-ink-muted italic text-center py-2">No categories yet</div>';
    } else {
        list.innerHTML = categories.map((cat) => `
            <div class="flex items-center justify-between p-2 bg-canvas rounded-xl border-2 border-line-muted">
                <div class="flex items-center gap-2 min-w-0">
                    <div class="w-3 h-3 rounded-full ${cat.color.badge.split(" ")[0]} shrink-0"></div>
                    <span class="font-bold text-ink text-xs sm:text-sm truncate">${cat.name}</span>
                    <span class="text-[11px] text-ink-muted shrink-0">(${words.filter((w) => w.category === cat.name).length})</span>
                </div>
                <button type="button" onclick="removeCategory(${cat.id})" class="p-1 hover:bg-pink/15 rounded-lg text-ink-muted hover:text-pink-ink transition-colors">
                    <i data-lucide="trash-2" class="w-4 h-4"></i>
                </button>
            </div>
        `).join("");
    }
    refreshIcons();
}

function updateCategoryCount() {
    const countEl = document.getElementById("category-count");
    if (countEl) countEl.textContent = `${categories.length}/6`;
    const btn = document.getElementById("add-cat-btn");
    if (btn) {
        btn.disabled = categories.length >= 6;
        btn.classList.toggle("opacity-50", categories.length >= 6);
    }
}

function updateGameMode() {
    instantCheck = Boolean(document.getElementById("instant-check")?.checked);
    ttsEnabled = Boolean(document.getElementById("tts-toggle")?.checked);
    autoSave();
}

// ==================== KEYBOARD SHORTCUTS ====================
document.addEventListener("keydown", (e) => {
    if (IS_PLAYER_WINDOW) return;
    const tag = (e.target && e.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        toggleFullscreen();
    } else if (e.key === "Escape") {
        clearWordSelection();
        toggleControlPanel(true);
    }
});

// ==================== BROADCAST CHANNEL (Student View) ====================
const BROADCAST_CHANNEL = "word-sort-sync";
const IS_PLAYER_WINDOW = new URLSearchParams(location.search).has("player");
const bc = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(BROADCAST_CHANNEL) : null;

let _bcThrottle = null;
let _bcLastTime = 0;

function broadcastState(options = {}) {
    if (!bc || IS_PLAYER_WINDOW) return;
    const now = performance.now();
    const minInterval = options.immediate ? 0 : 80;
    if (_bcThrottle) clearTimeout(_bcThrottle);
    const go = () => {
        _bcLastTime = performance.now();
        _performBroadcast();
    };
    if (now - _bcLastTime >= minInterval) go();
    else _bcThrottle = setTimeout(go, minInterval - (now - _bcLastTime));
}

function _performBroadcast() {
    const zoneDump = [];
    document.querySelectorAll(".category-zone").forEach((zone) => {
        const chips = [];
        zone.querySelectorAll(".word-chip").forEach((chip) => {
            chips.push({
                wordId: chip.dataset.wordId,
                text: chip.textContent,
                colorClass: [...chip.classList].filter((c) => c.startsWith("bg-") || c.startsWith("text-")).join(" "),
                stateClass: chip.classList.contains("is-correct") ? "is-correct" : chip.classList.contains("is-wrong") ? "is-wrong" : ""
            });
        });
        zoneDump.push({ category: zone.dataset.category, chips });
    });
    const poolChips = [];
    document.querySelectorAll("#word-pool .word-chip").forEach((chip) => {
        poolChips.push({
            wordId: chip.dataset.wordId,
            text: chip.textContent,
            colorClass: [...chip.classList].filter((c) => c.startsWith("bg-") || c.startsWith("text-")).join(" "),
        });
    });
    const statusText = document.getElementById("status-display")?.innerText || "";
    bc.postMessage({
        type: "state-update",
        categories: categories.map((c) => ({ name: c.name, color: c.color })),
        zoneDump,
        poolChips,
        gameActive,
        statusText,
    });
}

function broadcastFullState() {
    broadcastState({ immediate: true });
}

if (bc && IS_PLAYER_WINDOW) {
    bc.onmessage = ({ data }) => {
        if (!data || data.type !== "state-update") return;
        if (window._playerRetryInterval) {
            clearInterval(window._playerRetryInterval);
            window._playerRetryInterval = null;
        }
        window._playerLoadingEl?.remove();
        window._playerLoadingEl = null;

        if (data.categories && data.categories.length) {
            categories = data.categories.map((c, i) => ({ id: i, name: c.name, color: c.color, words: [] }));
            if (data.gameActive) {
                renderGameBoard();
                data.zoneDump.forEach((zd) => {
                    const zone = document.querySelector(`.category-zone[data-category="${CSS.escape(zd.category)}"]`);
                    if (!zone) return;
                    const zoneWords = zone.querySelector(".zone-words");
                    zoneWords.innerHTML = "";
                    zd.chips.forEach((ch) => {
                        const chip = document.createElement("div");
                        chip.className = `word-chip placed ${ch.colorClass} ${ch.stateClass || ""} px-4 py-2 rounded-xl text-base sm:text-lg font-heading font-bold`;
                        chip.textContent = ch.text;
                        chip.dataset.wordId = ch.wordId;
                        zoneWords.appendChild(chip);
                    });
                    zone.querySelector(".word-counter").textContent = zoneWords.children.length;
                });
                const pool = document.getElementById("word-pool");
                if (pool) {
                    pool.innerHTML = "";
                    data.poolChips.forEach((ch) => {
                        const chip = document.createElement("div");
                        chip.className = `word-chip ${ch.colorClass} px-4 py-2 rounded-xl text-base sm:text-lg font-heading font-bold`;
                        chip.textContent = ch.text;
                        chip.dataset.wordId = ch.wordId;
                        pool.appendChild(chip);
                    });
                }
                const poolCount = document.getElementById("pool-count");
                if (poolCount) poolCount.textContent = `${data.poolChips.length} words`;
            }
        }
        const sd = document.getElementById("student-round-display");
        if (sd) sd.textContent = data.statusText || "SETUP";
    };
}

async function _initPlayer() {
    document.documentElement.classList.add("player-mode");
    document.title = "Student View | Word Sort";
    loadTheme();
    document.getElementById("player-toolbar")?.classList.remove("hidden");
    refreshIcons();
    const loadingEl = document.createElement("div");
    loadingEl.className = "fixed top-4 right-4 z-[9999] flex items-center gap-2 px-4 py-2 bg-card border-2 border-line rounded-full shadow-hard-sm";
    loadingEl.innerHTML = `<svg class="w-4 h-4 text-blue animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M12 2a10 10 0 1 0 10 10"/></svg><span class="font-heading font-bold text-xs text-ink-muted uppercase tracking-widest">Connecting...</span>`;
    document.body.appendChild(loadingEl);
    window._playerLoadingEl = loadingEl;
    const ping = () => bc?.postMessage({ type: "player-ready" });
    ping();
    window._playerRetryInterval = setInterval(ping, 2000);
}

if (IS_PLAYER_WINDOW) {
    _initPlayer();
} else {
    init().then(() => {
        if (bc) {
            bc.onmessage = (evt) => {
                if (evt.data?.type === "player-ready") broadcastFullState();
            };
        }
        document.getElementById("btn-open-player")?.addEventListener("click", () => {
            if (window.KlassKitStudentView) {
                window.KlassKitStudentView.broadcast({
                    appId: "word-sort",
                    appTitle: "Word Sort",
                    url: location.href
                });
                return;
            }
            window.open(location.pathname + "?player=1", "word-sort-student", "width=1280,height=800,menubar=no,toolbar=no,location=no,status=no");
        });
    });
}
