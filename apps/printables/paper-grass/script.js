// --- Constants & State ---
const pagesContainer = document.getElementById("pagesContainer");
const rowsSelect = document.getElementById("rowsSelect");
const inputRows = document.getElementById("inputRows");
const sentencesInput = document.getElementById("sentencesInput");
const printStyle = document.getElementById("printOrientationStyle");

const EXAMPLE_SENTENCES = [
    "I wake up at seven o'clock every morning.",
    "Yesterday, we went to the science museum.",
    "She always brings an umbrella on rainy days. | She always bring an umbrella on rainy days.",
    "My brother is playing football in the park.",
    "They didn't watch the movie last night.",
    "Elephants have very long trunks and big ears.",
    "Follow the footprints to the old library.",
    "If we leave early, we will catch the first train."
].join("\n");

const PUZZLE_MODES = ["scramble", "caesar", "fix", "vowels", "anagram", "nospaces", "raw"];
const AUTO_MIXED_MODES = ["scramble", "caesar", "vowels", "anagram", "nospaces"];
const MODE_LABELS = {
    scramble: "Scramble",
    caesar: "Caesar Cipher",
    fix: "Fix Sentence",
    vowels: "Missing Vowels",
    anagram: "Letter Jumble",
    nospaces: "Word Glue",
    raw: "Plain Text",
    mixed: "Mixed"
};

const DEFAULT_SPINE_TITLE = "PAPER GRASS";
const SPINE_WIDTH_OPTIONS = [16, 22, 30];
const FONT_SIZE_OPTIONS = [1, 1.35, 1.65, 2];
const PRESET_ROW_VALUES = new Set(["6", "8", "10", "12"]);

let state = {
    activeId: null,
    sortMode: "recent",
    orientation: "portrait",
    rowsPerPage: 8,
    spineSide: "left",
    spineWidth: 22,
    spineTitle: "",
    fontSize: 1.35,
    puzzleMode: "mixed",
    caesarShift: 3,
    showBadges: true,
    showNumbers: true,
    showAnswerLine: false,
    showAnswerKey: true,
    rawSentences: EXAMPLE_SENTENCES,
    pages: []
};

function refreshIcons(root) {
    if (!window.lucide) return;
    if (root) {
        lucide.createIcons({ root });
    } else {
        lucide.createIcons();
    }
}

function stripTransientFields(obj) {
    const clean = JSON.parse(JSON.stringify(obj || {}));
    delete clean.activeId;
    delete clean.sortMode;
    return clean;
}

function getRowDensity(rowCount) {
    const isDense = rowCount >= 10 || (state.orientation === "landscape" && rowCount >= 8);
    const isUltraDense = rowCount >= 13 || (state.orientation === "landscape" && rowCount >= 11);
    return { isDense, isUltraDense };
}

function getEffectiveFontSize(isDense, isUltraDense) {
    if (isUltraDense) return Math.min(state.fontSize, 1.05);
    if (isDense) return Math.min(state.fontSize, 1.25);
    return state.fontSize;
}

function getSpineDisplayTitle() {
    return (typeof state.spineTitle === "string" && state.spineTitle.trim()) || DEFAULT_SPINE_TITLE;
}

// --- Toast & Confirm ---
function showToast(message, type = "info") {
    const container = document.getElementById("toast-container");
    if (!container) return;
    const toast = document.createElement("div");
    const colors = {
        success: "bg-green text-on-green border-line",
        error: "bg-pink text-on-pink border-line",
        info: "bg-blue text-on-blue border-line",
        warning: "bg-orange text-on-orange border-line"
    };
    const icon = type === "success" ? "check-circle" : type === "error" ? "alert-circle" : "info";
    toast.className = `${colors[type] || colors.info} px-6 py-3 rounded-2xl shadow-hard border-2 border-line font-bold text-sm flex items-center gap-2 pointer-events-auto animate-pop-in`;
    toast.innerHTML = `<i data-lucide="${icon}" class="w-4 h-4 shrink-0"></i> <span></span>`;
    toast.querySelector("span").textContent = message;
    container.appendChild(toast);
    refreshIcons(toast);

    setTimeout(() => {
        toast.style.opacity = "0";
        toast.style.transform = "translateY(20px)";
        toast.style.transition = "all 0.35s ease";
        setTimeout(() => toast.remove(), 350);
    }, 2800);
}

function showConfirm(title, message) {
    if (pgSetsLib && typeof pgSetsLib.confirm === "function") {
        return pgSetsLib.confirm(title, message, "Confirm", "triangle-alert", "pink");
    }
    return Promise.resolve(window.confirm(message || title));
}

// --- Theme ---
function toggleTheme() {
    const isDark = document.documentElement.classList.toggle("dark");
    localStorage.setItem("theme_paper-grass", isDark ? "dark" : "light");
}

function initTheme() {
    const saved = localStorage.getItem("theme_paper-grass") || localStorage.getItem("theme_hub");
    if (saved === "dark" || (!saved && window.matchMedia("(prefers-color-scheme: dark)").matches)) {
        document.documentElement.classList.add("dark");
    } else {
        document.documentElement.classList.remove("dark");
    }
}

// --- Puzzle Generators ---
function shuffleCopy(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

function makeScramblePuzzle(sentence) {
    const words = sentence.trim().split(/\s+/).filter(Boolean);
    if (words.length <= 1) {
        return { puzzle: sentence, hint: "Unscramble the word" };
    }
    let shuffled = shuffleCopy(words);
    let tries = 0;
    while (shuffled.join(" ") === words.join(" ") && tries < 10) {
        shuffled = shuffleCopy(words);
        tries++;
    }
    if (shuffled.join(" ") === words.join(" ")) {
        shuffled = [...words.slice(1), words[0]];
    }
    return {
        puzzle: shuffled.join("  /  "),
        hint: "Put words in order"
    };
}

function makeCaesarPuzzle(sentence, shiftSetting) {
    const shift = shiftSetting > 0 ? shiftSetting : (Math.floor(Math.random() * 5) + 1);
    const shifted = sentence.replace(/[a-zA-Z]/g, (ch) => {
        const base = ch >= "a" && ch <= "z" ? 97 : 65;
        return String.fromCharCode(((ch.charCodeAt(0) - base + shift) % 26) + base);
    });
    const sampleTo = String.fromCharCode(65 + shift);
    return {
        puzzle: shifted,
        hint: `Caesar +${shift} (A→${sampleTo})`
    };
}

function makeFixPuzzle(sentence, customWrong = "") {
    if (customWrong) {
        return { puzzle: customWrong, hint: "Find & fix the mistake", missingWrong: false };
    }
    return {
        puzzle: "",
        hint: "Enter wrong sentence (Right | Wrong)",
        missingWrong: true
    };
}

function makeVowelsPuzzle(sentence) {
    const out = sentence
        .split(/(\s+)/)
        .map((tok) => {
            if (/^\s+$/.test(tok)) return tok;
            const alphaOnly = tok.replace(/[^a-zA-Z]/g, "");
            if (alphaOnly.length <= 1) return tok;
            return tok.replace(/[aeiouAEIOU]/g, "_");
        })
        .join("");
    return {
        puzzle: out,
        hint: "Fill in missing vowels"
    };
}

function makeAnagramPuzzle(sentence) {
    const out = sentence.replace(/[a-zA-Z]{3,}/g, (word) => {
        const chars = word.split("");
        let jumbled = shuffleCopy(chars);
        let tries = 0;
        while (jumbled.join("") === word && tries < 8) {
            jumbled = shuffleCopy(chars);
            tries++;
        }
        if (jumbled.join("") === word && chars.length >= 2) {
            [jumbled[0], jumbled[1]] = [jumbled[1], jumbled[0]];
        }
        return jumbled.join("");
    });
    return {
        puzzle: out,
        hint: "Unscramble each word"
    };
}

function makeNoSpacesPuzzle(sentence) {
    const glued = sentence.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
    return {
        puzzle: glued || sentence,
        hint: "Separate words & punctuate"
    };
}

function buildStripPuzzle(rawLine, mode, index) {
    const parts = rawLine.split("|").map((p) => p.trim());
    const answer = parts[0] || "";
    const customWrong = parts.length > 1 ? parts.slice(1).join(" | ").trim() : "";

    const effectiveMode = mode === "mixed"
        ? (customWrong ? "fix" : AUTO_MIXED_MODES[index % AUTO_MIXED_MODES.length])
        : mode;

    let generated;
    switch (effectiveMode) {
        case "caesar":
            generated = makeCaesarPuzzle(answer, state.caesarShift);
            break;
        case "fix":
            generated = makeFixPuzzle(answer, customWrong);
            break;
        case "vowels":
            generated = makeVowelsPuzzle(answer);
            break;
        case "anagram":
            generated = makeAnagramPuzzle(answer);
            break;
        case "nospaces":
            generated = makeNoSpacesPuzzle(answer);
            break;
        case "raw":
            generated = { puzzle: answer, hint: "" };
            break;
        case "scramble":
        default:
            generated = makeScramblePuzzle(answer);
            break;
    }

    return {
        num: index + 1,
        mode: effectiveMode,
        puzzle: generated.puzzle,
        answer,
        customWrong,
        missingWrong: !!generated.missingWrong,
        hint: generated.hint
    };
}

function parseSentenceLines(raw) {
    return String(raw || "")
        .replace(/\r\n/g, "\n")
        .split("\n")
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith("#") && !l.startsWith("//"));
}

function updateSentenceCountPill() {
    const totalStrips = state.pages.reduce((sum, page) => sum + page.length, 0);
    const totalPages = Math.max(1, state.pages.length);
    const text = `${totalStrips} ${totalStrips === 1 ? "strip" : "strips"} · ${totalPages}p`;
    const pill = document.getElementById("sentenceCountPill");
    if (pill) pill.textContent = text;
    const quickPill = document.getElementById("quickSentenceCountPill");
    if (quickPill) quickPill.textContent = text;
    const quickInput = document.getElementById("quickSentencesInput");
    if (quickInput && sentencesInput && quickInput.value !== sentencesInput.value) {
        quickInput.value = sentencesInput.value;
    }
    const quickMode = document.getElementById("quickPuzzleMode");
    if (quickMode && quickMode.value !== state.puzzleMode) {
        quickMode.value = state.puzzleMode;
    }
}

function generateFromSentences(shouldSave = true, opts = {}) {
    const raw = sentencesInput?.value || "";
    const lines = parseSentenceLines(raw);
    state.rawSentences = raw;

    if (!lines.length) {
        state.pages = [[]];
        if (!opts.skipFixEditor) renderFixPairsEditor();
        renderAllPages(shouldSave);
        return;
    }

    const perPage = Math.max(2, Math.min(16, parseInt(state.rowsPerPage, 10) || 8));
    const strips = lines.map((line, idx) => buildStripPuzzle(line, state.puzzleMode, idx));

    const pages = [];
    for (let i = 0; i < strips.length; i += perPage) {
        pages.push(strips.slice(i, i + perPage));
    }

    state.pages = pages;
    if (!opts.skipFixEditor) renderFixPairsEditor();
    renderAllPages(shouldSave);
}

// --- Fix Error Right & Wrong Pair Editor ---
let fixPairEditTimer = null;

function getSentencePairsFromTextarea() {
    return parseSentenceLines(sentencesInput?.value || "").map((line) => {
        const parts = line.split("|").map((p) => p.trim());
        return {
            right: parts[0] || "",
            wrong: parts.length > 1 ? parts.slice(1).join(" | ").trim() : ""
        };
    });
}

function syncTextareaFromFixPairs(pairs) {
    const lines = pairs
        .filter((p) => p.right.trim() || p.wrong.trim())
        .map((p) => (p.wrong.trim() ? `${p.right.trim()} | ${p.wrong.trim()}` : p.right.trim()));
    if (sentencesInput) sentencesInput.value = lines.join("\n");
    state.rawSentences = sentencesInput?.value || "";
}

function createFixPairCard(pair, idx) {
    const card = document.createElement("div");
    const updateCardChrome = (rightVal, wrongVal) => {
        const needsWrong = !wrongVal.trim();
        card.className = `p-2.5 rounded-xl border-2 space-y-1.5 ${
            needsWrong
                ? "border-orange bg-orange/10"
                : "border-line-muted bg-surface-muted"
        }`;
        const labelEl = card.querySelector(".pair-label");
        if (labelEl) labelEl.textContent = `#${idx + 1}${needsWrong ? " · Add wrong version" : ""}`;
    };

    card.innerHTML = `
        <div class="flex items-center justify-between gap-2">
            <span class="pair-label text-[10px] font-extrabold uppercase text-ink-muted"></span>
            <button type="button" class="pair-del text-ink-muted hover:text-pink-ink transition-colors" title="Remove pair">
                <i data-lucide="x" class="w-3.5 h-3.5"></i>
            </button>
        </div>
        <input type="text" class="pair-right input-chunky !py-1.5 !px-2.5 text-xs" placeholder="Right (Answer Key)..." />
        <input type="text" class="pair-wrong input-chunky !py-1.5 !px-2.5 text-xs" placeholder="Wrong (Printed on strip)..." />
    `;

    const rightIn = card.querySelector(".pair-right");
    const wrongIn = card.querySelector(".pair-wrong");
    rightIn.value = pair.right || "";
    wrongIn.value = pair.wrong || "";
    updateCardChrome(rightIn.value, wrongIn.value);

    const onPairEdit = () => {
        updateCardChrome(rightIn.value, wrongIn.value);
        clearTimeout(fixPairEditTimer);
        fixPairEditTimer = setTimeout(() => {
            const list = document.getElementById("fixPairsList");
            if (!list) return;
            const rightEls = list.querySelectorAll(".pair-right");
            const wrongEls = list.querySelectorAll(".pair-wrong");
            const allPairs = Array.from(rightEls, (rEl, i) => ({
                right: rEl.value,
                wrong: wrongEls[i] ? wrongEls[i].value : ""
            }));
            syncTextareaFromFixPairs(allPairs);
            generateFromSentences(true, { skipFixEditor: true });
        }, 180);
    };

    rightIn.addEventListener("input", onPairEdit);
    wrongIn.addEventListener("input", onPairEdit);
    card.querySelector(".pair-del").onclick = () => removeFixPair(idx);
    return card;
}

function renderFixPairsEditor() {
    const list = document.getElementById("fixPairsList");
    if (!list) return;
    const pairs = getSentencePairsFromTextarea();
    list.innerHTML = "";

    if (!pairs.length) {
        list.innerHTML = '<p class="text-[11px] text-ink-muted italic">No pairs yet. Click + Add Pair to create one.</p>';
        return;
    }

    const frag = document.createDocumentFragment();
    pairs.forEach((pair, idx) => {
        frag.appendChild(createFixPairCard(pair, idx));
    });
    list.appendChild(frag);
    refreshIcons(list);
}

function addFixPair() {
    const list = document.getElementById("fixPairsList");
    if (!list) return;
    const emptyMsg = list.querySelector("p.italic");
    if (emptyMsg) emptyMsg.remove();
    const idx = list.querySelectorAll(".pair-right").length;
    const card = createFixPairCard({ right: "", wrong: "" }, idx);
    list.appendChild(card);
    refreshIcons(card);
    card.querySelector(".pair-right")?.focus();
}

function removeFixPair(idx) {
    const pairs = getSentencePairsFromTextarea();
    pairs.splice(idx, 1);
    syncTextareaFromFixPairs(pairs);
    generateFromSentences(true);
}

// --- Legacy IndexedDB Reader (non-destructive) & Standardized Library ---
const LOCAL_KEY = "klasskit_paper_grass_v1";
const SETS_KEY = "klasskit_paper_grass_sets_v1";
const CLOUD_KEY = "paper_grass";
const LEGACY_DB_NAME = "PaperGrassDB";
const LEGACY_DB_VER = 1;
const LEGACY_STATE_STORE = "game_state";
const LEGACY_SETS_STORE = "grass_sets";

let pgSetsLib = null;
let pgInitializing = true;

function readLegacyPaperGrassDB() {
    return new Promise((resolve) => {
        if (typeof indexedDB === "undefined") {
            resolve({ sets: [], workspace: null });
            return;
        }
        try {
            const req = indexedDB.open(LEGACY_DB_NAME, LEGACY_DB_VER);
            req.onupgradeneeded = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains(LEGACY_STATE_STORE)) db.createObjectStore(LEGACY_STATE_STORE);
                if (!db.objectStoreNames.contains(LEGACY_SETS_STORE)) {
                    db.createObjectStore(LEGACY_SETS_STORE, { keyPath: "id", autoIncrement: true });
                }
            };
            req.onsuccess = (e) => {
                const db = e.target.result;
                let sets = [];
                let workspace = null;
                let pending = 0;
                const finish = () => {
                    pending--;
                    if (pending <= 0) {
                        try { db.close(); } catch (_) {}
                        resolve({ sets, workspace });
                    }
                };
                if (db.objectStoreNames.contains(LEGACY_SETS_STORE)) pending++;
                if (db.objectStoreNames.contains(LEGACY_STATE_STORE)) pending++;
                if (pending === 0) {
                    try { db.close(); } catch (_) {}
                    resolve({ sets: [], workspace: null });
                    return;
                }
                if (db.objectStoreNames.contains(LEGACY_SETS_STORE)) {
                    try {
                        const r = db.transaction(LEGACY_SETS_STORE, "readonly").objectStore(LEGACY_SETS_STORE).getAll();
                        r.onsuccess = () => {
                            sets = Array.isArray(r.result) ? r.result : [];
                            finish();
                        };
                        r.onerror = finish;
                    } catch (_) {
                        finish();
                    }
                }
                if (db.objectStoreNames.contains(LEGACY_STATE_STORE)) {
                    try {
                        const r = db.transaction(LEGACY_STATE_STORE, "readonly").objectStore(LEGACY_STATE_STORE).get("paperGrassState");
                        r.onsuccess = () => {
                            if (r.result && typeof r.result === "object") workspace = r.result;
                            finish();
                        };
                        r.onerror = finish;
                    } catch (_) {
                        finish();
                    }
                }
            };
            req.onerror = () => resolve({ sets: [], workspace: null });
        } catch (_) {
            resolve({ sets: [], workspace: null });
        }
    });
}

function buildPgWorkspaceSnapshot() {
    return stripTransientFields(state);
}

function applyWorkspaceDefaults(rawSentences = "") {
    state.activeId = null;
    state.puzzleMode = "mixed";
    state.caesarShift = 3;
    state.rowsPerPage = 8;
    state.orientation = "portrait";
    state.spineSide = "left";
    state.spineWidth = 22;
    state.spineTitle = "";
    state.fontSize = 1.35;
    state.showBadges = true;
    state.showNumbers = true;
    state.showAnswerLine = false;
    state.showAnswerKey = true;
    state.rawSentences = rawSentences;
}

function normalizePgLegacySet(s) {
    if (!s || typeof s !== "object") return null;
    if (s._kkSetsV1 || (!s.stateData && (s.rawSentences !== undefined || Array.isArray(s.pages)))) {
        return s;
    }
    const clean = stripTransientFields(s.stateData);
    const setName = (typeof s.name === "string" && s.name.trim()) || (typeof s.title === "string" && s.title.trim()) || clean.spineTitle || "Untitled Set";
    const createdAt = Number(s.createdAt) || Date.now();
    const updated = Number(s.lastUsed || s.updated || s.updatedAt || createdAt) || createdAt;
    const legacyId = s.id != null ? `pg_idb_${s.id}` : `pg_legacy_${createdAt}_${setName.toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 24)}`;
    return {
        ...clean,
        id: legacyId,
        name: setName,
        title: setName,
        sheetTitle: clean.spineTitle || DEFAULT_SPINE_TITLE,
        createdAt,
        updated,
        updatedAt: updated,
        lastUsed: updated,
        usageCount: Number.isFinite(Number(s.usageCount)) ? Math.max(0, Math.floor(Number(s.usageCount))) : 0,
    };
}

function applyPgWorkspaceData(data, ctx = {}) {
    if (!data || typeof data !== "object") return;
    const src = data.stateData && typeof data.stateData === "object" ? data.stateData : data;
    const clean = stripTransientFields(src);
    const prevInit = pgInitializing;
    pgInitializing = true;
    state = {
        ...state,
        ...clean,
        activeId: null,
    };
    syncControlsToState();
    if (!Array.isArray(state.pages) || !state.pages.length || state.pages[0].length === 0) {
        generateFromSentences(false);
    } else {
        renderAllPages(false);
    }
    pgInitializing = prevInit;
    if (ctx.source === "library" || ctx.source === "import-json") {
        saveState(false);
    }
}

function initPgSetsLib() {
    if (pgSetsLib || !window.KlassKitSets) return pgSetsLib;
    pgSetsLib = window.KlassKitSets.create({
        id: "paper-grass-sets",
        appId: "paper-grass",
        title: "My Library",
        accentColor: "green",
        unitLabel: "set",
        unitLabelPlural: "sets",
        untitledLabel: "Untitled Set",
        unsavedSessionLabel: "Unsaved strips",
        mountBar: "#sets-library-slot",
        enableCtrlS: true,
        storageKey: LOCAL_KEY,
        libraryKey: SETS_KEY,
        cloudToolKey: CLOUD_KEY,
        useToolSetsTable: true,
        hydrateCloudSet: (rec) => normalizePgLegacySet(rec) || rec,
        getWorkspace: () => buildPgWorkspaceSnapshot(),
        applyWorkspace: (data, ctx) => applyPgWorkspaceData(data, ctx),
        createBlankWorkspace: () => {
            const prevInit = pgInitializing;
            pgInitializing = true;
            applyWorkspaceDefaults("");
            syncControlsToState();
            generateFromSentences(false);
            pgInitializing = prevInit;
            saveState(false);
        },
        serializeSet: (payload, title) => {
            const src = payload && payload.stateData && typeof payload.stateData === "object" ? payload.stateData : (payload || {});
            const clean = stripTransientFields(src);
            const spine = typeof clean.spineTitle === "string" ? clean.spineTitle.trim() : "";
            return {
                ...clean,
                sheetTitle: spine || title || DEFAULT_SPINE_TITLE,
                spineTitle: spine,
            };
        },
        deserializeSet: (record) => {
            const base = record && record.stateData && typeof record.stateData === "object" ? record.stateData : (record || {});
            const clean = stripTransientFields(base);
            if (!clean.spineTitle && record?.sheetTitle && record.sheetTitle !== DEFAULT_SPINE_TITLE) {
                clean.spineTitle = record.sheetTitle;
            }
            return clean;
        },
        getSetMeta: (rec) => {
            const pages = Array.isArray(rec?.pages) ? rec.pages : (rec?.stateData?.pages || []);
            const strips = pages.reduce((acc, p) => acc + (Array.isArray(p) ? p.length : 0), 0);
            const mode = rec?.puzzleMode || rec?.stateData?.puzzleMode || "mixed";
            return `${strips} strip${strips === 1 ? "" : "s"} · ${MODE_LABELS[mode] || "Puzzle"}`;
        },
        legacyImport: async ({ currentSets, currentWorkspace, deletedIds }) => {
            const legacy = await readLegacyPaperGrassDB();
            const importedSets = [];
            const existingKeys = new Set((currentSets || []).map((s) => `${s.id}::${s.name || s.title || ""}`));
            const existingNames = new Set((currentSets || []).map((s) => `${s.name || s.title || ""}::${s.createdAt || ""}`));
            let mappedActiveId = null;
            const legacyActiveRaw = currentWorkspace && currentWorkspace.activeId != null ? currentWorkspace.activeId : null;

            for (const raw of (legacy.sets || [])) {
                const norm = normalizePgLegacySet(raw);
                if (!norm) continue;
                if (deletedIds && deletedIds[String(norm.id)]) continue;
                const nameKey = `${norm.name}::${norm.createdAt || ""}`;
                if (existingKeys.has(`${norm.id}::${norm.name}`) || existingNames.has(nameKey)) {
                    if (legacyActiveRaw != null && String(raw.id) === String(legacyActiveRaw)) {
                        mappedActiveId = norm.id;
                    }
                    continue;
                }
                importedSets.push(norm);
                if (legacyActiveRaw != null && String(raw.id) === String(legacyActiveRaw)) {
                    mappedActiveId = norm.id;
                }
            }

            const result = {};
            if (importedSets.length) result.sets = importedSets;
            if (!currentWorkspace && legacy.workspace) {
                result.workspace = legacy.workspace;
            }
            if (mappedActiveId) {
                result.activeId = mappedActiveId;
            }
            return result;
        },
        buildCloudPayload: ({ workspace, sets, meta, deletedIds, useToolSetsTable }) => {
            if (useToolSetsTable) {
                return { workspace, meta, deletedIds };
            }
            return {
                state: workspace,
                workspace,
                sets,
                meta,
                deletedIds,
            };
        },
        parseCloudPayload: (cloudRaw) => {
            if (!cloudRaw || typeof cloudRaw !== "object") return {};
            const workspace = cloudRaw.workspace || cloudRaw.state || null;
            const sets = Array.isArray(cloudRaw.sets)
                ? cloudRaw.sets.map(normalizePgLegacySet).filter(Boolean)
                : [];
            return {
                workspace,
                sets,
                meta: cloudRaw.meta || null,
                deletedIds: cloudRaw.deletedIds || null,
            };
        },
        onToast: (msg, type) => showToast(msg, type),
    });
    return pgSetsLib;
}

// --- Persistence ---
function saveState(triggerCloud = true) {
    if (pgInitializing || !pgSetsLib) return;
    if (triggerCloud) {
        pgSetsLib.markDirty();
        return;
    }
    try {
        localStorage.setItem(LOCAL_KEY, JSON.stringify(buildPgWorkspaceSnapshot()));
    } catch (e) { /* ignore */ }
}

async function loadState() {
    initPgSetsLib();
    pgInitializing = true;
    const boot = pgSetsLib ? pgSetsLib.initLocal() : { workspace: null };
    if (boot && boot.workspace) {
        applyPgWorkspaceData(boot.workspace, { source: "local" });
    } else {
        syncControlsToState();
        generateFromSentences(false);
    }
    pgInitializing = false;
    pgSetsLib?.renderBar();
    if (pgSetsLib) {
        await pgSetsLib.runLegacyImport();
        await pgSetsLib.syncFromCloud();
    }
}

// --- Controls Sync & Setters ---
function syncControlsToState() {
    if (sentencesInput) sentencesInput.value = state.rawSentences ?? "";
    if (inputRows) inputRows.value = state.rowsPerPage;
    if (rowsSelect) {
        const val = String(state.rowsPerPage);
        rowsSelect.value = PRESET_ROW_VALUES.has(val) ? val : "";
    }
    const spineInput = document.getElementById("spineTitleInput");
    if (spineInput) spineInput.value = state.spineTitle || "";
    const caesarSel = document.getElementById("caesarShiftSelect");
    if (caesarSel) caesarSel.value = String(state.caesarShift ?? 3);

    setPuzzleMode(state.puzzleMode, false, false);
    setOrientation(state.orientation, false);
    setSpineSide(state.spineSide, false);
    setSpineWidth(state.spineWidth, false);
    setFontSize(state.fontSize, false);
    updateTogglesUI();
}

function setPuzzleMode(mode, regenerate = true, shouldSave = true) {
    state.puzzleMode = mode;
    const quickMode = document.getElementById("quickPuzzleMode");
    if (quickMode && quickMode.value !== mode) quickMode.value = mode;
    ["scramble", "caesar", "fix", "vowels", "anagram", "nospaces", "raw", "mixed"].forEach((m) => {
        const btn = document.getElementById(`mode-${m}`);
        if (btn) btn.classList.toggle("active", m === mode);
    });
    const caesarBox = document.getElementById("caesarOptionsBox");
    if (caesarBox) caesarBox.classList.toggle("hidden", mode !== "caesar" && mode !== "mixed");
    const fixBox = document.getElementById("fixOptionsBox");
    if (fixBox) {
        fixBox.classList.toggle("hidden", mode !== "fix");
        if (mode === "fix") renderFixPairsEditor();
    }
    if (regenerate) {
        generateFromSentences(shouldSave);
    } else if (shouldSave) {
        saveState();
    }
}

function setOrientation(type, shouldSave = true) {
    state.orientation = type === "landscape" ? "landscape" : "portrait";
    const isPortrait = state.orientation === "portrait";
    document.getElementById("btnPortrait")?.classList.toggle("active", isPortrait);
    document.getElementById("btnLandscape")?.classList.toggle("active", !isPortrait);
    document.getElementById("quickBtnPortrait")?.classList.toggle("active", isPortrait);
    document.getElementById("quickBtnLandscape")?.classList.toggle("active", !isPortrait);
    document.querySelectorAll(".a4-page").forEach((page) => {
        page.classList.remove("a4-portrait", "a4-landscape");
        page.classList.add(`a4-${state.orientation}`);
    });
    printStyle.textContent = `@page { size: A4 ${state.orientation}; margin: 0; }`;
    if (currentZoomMode === "fit") applyPreviewZoom();
    if (shouldSave) saveState();
}

function setSpineSide(side, shouldSave = true) {
    state.spineSide = side === "right" ? "right" : "left";
    document.getElementById("spineLeft")?.classList.toggle("active", state.spineSide === "left");
    document.getElementById("spineRight")?.classList.toggle("active", state.spineSide === "right");
    document.querySelectorAll(".grass-sheet").forEach((s) => {
        s.classList.toggle("spine-right", state.spineSide === "right");
    });
    if (shouldSave) saveState();
}

function setSpineWidth(mm, shouldSave = true) {
    state.spineWidth = Number(mm) || 22;
    document.documentElement.style.setProperty("--spine-width", `${state.spineWidth}mm`);
    SPINE_WIDTH_OPTIONS.forEach((w) => {
        document.getElementById(`spineW-${w}`)?.classList.toggle("active", w === state.spineWidth);
    });
    if (shouldSave) saveState();
}

function setFontSize(size, shouldSave = true) {
    state.fontSize = parseFloat(size) || 1.35;
    FONT_SIZE_OPTIONS.forEach((s) => {
        const active = Math.abs(s - state.fontSize) < 0.05;
        document.getElementById(`font-${s}`)?.classList.toggle("active", active);
        document.getElementById(`quickFont-${s}`)?.classList.toggle("active", active);
    });
    document.querySelectorAll(".grass-rows").forEach((rowsEl) => {
        const isDense = rowsEl.classList.contains("is-dense");
        const isUltraDense = rowsEl.classList.contains("is-ultra-dense");
        const effectiveSize = `${getEffectiveFontSize(isDense, isUltraDense)}rem`;
        rowsEl.querySelectorAll(".strip-puzzle-text").forEach((el) => {
            el.style.fontSize = effectiveSize;
        });
    });
    if (shouldSave) saveState();
}

function toggleOption(key) {
    state[key] = !state[key];
    updateTogglesUI();
    renderAllPages(true);
}

function updateTogglesUI() {
    document.getElementById("toggleBadges")?.classList.toggle("active", !!state.showBadges);
    document.getElementById("toggleNumbers")?.classList.toggle("active", !!state.showNumbers);
    document.getElementById("toggleAnswerLine")?.classList.toggle("active", !!state.showAnswerLine);
    document.getElementById("toggleAnswerKey")?.classList.toggle("active", !!state.showAnswerKey);
}

function syncFromRowsPreset() {
    if (!rowsSelect.value) return;
    state.rowsPerPage = parseInt(rowsSelect.value, 10) || 8;
    inputRows.value = state.rowsPerPage;
    generateFromSentences(true);
}

function handleCustomRows() {
    state.rowsPerPage = Math.max(2, Math.min(16, parseInt(inputRows.value, 10) || 8));
    inputRows.value = state.rowsPerPage;
    rowsSelect.value = PRESET_ROW_VALUES.has(String(state.rowsPerPage)) ? String(state.rowsPerPage) : "";
    generateFromSentences(true);
}

function updateSpineTitle(val) {
    state.spineTitle = val;
    const display = getSpineDisplayTitle();
    document.querySelectorAll(".spine-stop-text").forEach((el) => {
        el.textContent = display;
    });
    document.querySelectorAll(".key-head-title").forEach((el) => {
        el.textContent = `${display} — Teacher Key`;
    });
    saveState();
}

// --- Page & Strip Actions ---
function addNewPage() {
    const nextNum = state.pages.reduce((acc, p) => acc + p.length, 0) + 1;
    const blankRow = {
        num: nextNum,
        mode: state.puzzleMode === "mixed" ? "scramble" : state.puzzleMode,
        puzzle: "",
        answer: "",
        hint: "Edit puzzle text"
    };
    state.pages.push([blankRow]);
    renderAllPages(true);
    showToast("New page added", "success");
}

function addRowToPage(pageIndex) {
    const page = state.pages[pageIndex];
    if (!page) return;
    const nextNum = state.pages.reduce((acc, p) => acc + p.length, 0) + 1;
    page.push({
        num: nextNum,
        mode: state.puzzleMode === "mixed" ? PUZZLE_MODES[(nextNum - 1) % PUZZLE_MODES.length] : state.puzzleMode,
        puzzle: "",
        answer: "",
        hint: "Edit puzzle text"
    });
    renumberStrips();
    renderAllPages(true);
}

function shufflePage(pageIndex) {
    const page = state.pages[pageIndex];
    if (!page || page.length < 2) return;
    state.pages[pageIndex] = shuffleCopy(page);
    renumberStrips();
    renderAllPages(true);
    showToast(`Shuffled Page ${pageIndex + 1}`, "info");
}

function rebuildStrip(strip, mode, index) {
    const source = strip.answer || strip.puzzle;
    if (!source) return strip;
    const rawLine = strip.customWrong ? `${strip.answer} | ${strip.customWrong}` : source;
    const updated = buildStripPuzzle(rawLine, mode, index);
    return { ...strip, ...updated, num: strip.num };
}

function rerollAllStrips() {
    let idx = 0;
    state.pages.forEach((page) => {
        for (let i = 0; i < page.length; i++) {
            const strip = page[i];
            page[i] = rebuildStrip(strip, state.puzzleMode === "mixed" ? strip.mode : state.puzzleMode, idx);
            idx++;
        }
    });
    renderAllPages(true);
    showToast("Remixed all puzzles", "success");
}

async function deletePage(pageIndex) {
    if (state.pages.length <= 1) {
        showToast("You need at least one page.", "error");
        return;
    }
    const ok = await showConfirm("Delete Page", `Delete Page ${pageIndex + 1}?`);
    if (!ok) return;
    state.pages.splice(pageIndex, 1);
    renumberStrips();
    renderAllPages(true);
}

function rerollStrip(pageIndex, stripIndex) {
    const strip = state.pages[pageIndex]?.[stripIndex];
    if (!strip) return;
    state.pages[pageIndex][stripIndex] = rebuildStrip(strip, strip.mode, strip.num - 1);
    renderAllPages(true);
}

function cycleStripMode(pageIndex, stripIndex) {
    const strip = state.pages[pageIndex]?.[stripIndex];
    if (!strip) return;
    const curIdx = PUZZLE_MODES.indexOf(strip.mode);
    const nextMode = PUZZLE_MODES[(curIdx + 1) % PUZZLE_MODES.length];
    strip.mode = nextMode;
    state.pages[pageIndex][stripIndex] = rebuildStrip(strip, nextMode, strip.num - 1);
    renderAllPages(true);
}

function deleteStrip(pageIndex, stripIndex) {
    const page = state.pages[pageIndex];
    if (!page) return;
    if (page.length <= 1 && state.pages.length <= 1) {
        showToast("Keep at least one strip.", "warning");
        return;
    }
    page.splice(stripIndex, 1);
    if (page.length === 0 && state.pages.length > 1) {
        state.pages.splice(pageIndex, 1);
    }
    renumberStrips();
    renderAllPages(true);
}

function renumberStrips() {
    let n = 1;
    state.pages.forEach((p) => p.forEach((s) => { s.num = n++; }));
}

// --- Rendering ---
function renderAllPages(shouldSave = true) {
    const prevScroll = pagesContainer.scrollTop;
    const frag = document.createDocumentFragment();
    document.documentElement.style.setProperty("--spine-width", `${state.spineWidth}mm`);

    state.pages.forEach((pageData, pageIndex) => {
        frag.appendChild(renderSinglePage(pageIndex, pageData));
    });

    if (state.showAnswerKey) {
        const keyPage = renderAnswerKeyPage();
        if (keyPage) frag.appendChild(keyPage);
    }

    pagesContainer.replaceChildren(frag);
    updateSentenceCountPill();
    applyPreviewZoom();
    pagesContainer.scrollTop = prevScroll;
    refreshIcons(pagesContainer);
    if (shouldSave) saveState();
}

function renderSinglePage(pageIndex, pageData) {
    const wrapper = document.createElement("div");
    wrapper.className = "page-wrapper";

    // Floating Header (matches Card Maker)
    const headerDiv = document.createElement("div");
    headerDiv.className = "absolute -top-10 left-0 w-full flex justify-between items-end no-print pb-2 gap-2";

    const pageLabel = document.createElement("div");
    pageLabel.className = "font-heading font-bold text-ink-muted text-sm uppercase tracking-widest";
    pageLabel.innerText = `Page ${pageIndex + 1} (${pageData.length} ${pageData.length === 1 ? "strip" : "strips"})`;
    headerDiv.appendChild(pageLabel);

    const controlsDiv = document.createElement("div");
    controlsDiv.className = "flex flex-wrap gap-2";

    const mkBtn = (cls, html, onClick) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = `${cls} border-2 border-line px-3 py-1.5 rounded-lg font-heading font-bold text-[11px] shadow-hard-sm hover:scale-105 active:translate-y-0.5 transition-all flex items-center gap-1.5`;
        b.innerHTML = html;
        b.onclick = onClick;
        return b;
    };

    controlsDiv.appendChild(mkBtn("bg-blue text-on-blue", '<i data-lucide="image" class="w-3.5 h-3.5"></i> SAVE PNG', () => savePageAsImage(pageIndex, wrapper)));
    controlsDiv.appendChild(mkBtn("bg-green text-on-green", '<i data-lucide="plus" class="w-3.5 h-3.5"></i> + STRIP', () => addRowToPage(pageIndex)));
    controlsDiv.appendChild(mkBtn("bg-orange text-on-orange", '<i data-lucide="shuffle" class="w-3.5 h-3.5"></i> SHUFFLE', () => shufflePage(pageIndex)));
    if (state.pages.length > 1) {
        controlsDiv.appendChild(mkBtn("bg-pink text-on-pink", '<i data-lucide="trash-2" class="w-3.5 h-3.5"></i> DELETE', () => deletePage(pageIndex)));
    }

    headerDiv.appendChild(controlsDiv);
    wrapper.appendChild(headerDiv);

    // A4 Sheet
    const a4Page = document.createElement("div");
    a4Page.className = `a4-page a4-${state.orientation}`;

    const grassSheet = document.createElement("div");
    grassSheet.className = `grass-sheet ${state.spineSide === "right" ? "spine-right" : ""}`;

    // Uncut Grass Spine
    const spine = document.createElement("div");
    spine.className = "grass-spine";
    spine.innerHTML = `
        <span class="spine-note">DO NOT CUT</span>
        <span class="spine-stop-badge"><span class="spine-stop-text"></span></span>
        <span class="spine-note">TEAR STRIPS ➔</span>
    `;
    spine.querySelector(".spine-stop-text").textContent = getSpineDisplayTitle();

    // Rows Container
    const rowsCol = document.createElement("div");
    const rowCount = Math.max(pageData.length, 1);
    const { isDense, isUltraDense } = getRowDensity(rowCount);
    const effectiveSize = `${getEffectiveFontSize(isDense, isUltraDense)}rem`;
    rowsCol.className = `grass-rows${isDense ? " is-dense" : ""}${isUltraDense ? " is-ultra-dense" : ""}`;
    rowsCol.style.gridTemplateRows = `repeat(${rowCount}, minmax(0, 1fr))`;

    const stripsFrag = document.createDocumentFragment();
    pageData.forEach((strip, stripIdx) => {
        const stripEl = document.createElement("div");
        stripEl.className = "grass-strip";
        if (strip.answer) stripEl.title = `Answer: ${strip.answer}`;

        const topRow = document.createElement("div");
        topRow.className = "strip-top-row";

        const badges = document.createElement("div");
        badges.className = "strip-badges";

        if (state.showNumbers) {
            const numBadge = document.createElement("span");
            numBadge.className = "strip-num-badge";
            numBadge.textContent = `#${strip.num}`;
            badges.appendChild(numBadge);
        }

        if (state.showBadges) {
            const typeBadge = document.createElement("span");
            typeBadge.className = `strip-type-badge mode-${strip.mode}`;
            typeBadge.textContent = MODE_LABELS[strip.mode] || strip.mode;
            badges.appendChild(typeBadge);

            if (strip.hint) {
                const hintEl = document.createElement("span");
                hintEl.className = "strip-hint";
                hintEl.textContent = strip.hint;
                badges.appendChild(hintEl);
            }
        }

        const actions = document.createElement("div");
        actions.className = "strip-actions no-print flex items-center gap-1";
        actions.innerHTML = `
            <button type="button" title="Re-roll puzzle" class="strip-action-btn is-reroll"><i data-lucide="refresh-cw" class="w-3 h-3"></i></button>
            <button type="button" title="Cycle puzzle type" class="strip-action-btn is-cycle"><i data-lucide="repeat" class="w-3 h-3"></i></button>
            <button type="button" title="Delete strip" class="strip-action-btn is-delete"><i data-lucide="x" class="w-3 h-3"></i></button>
        `;
        const [rerollBtn, cycleBtn, delStripBtn] = actions.querySelectorAll("button");
        rerollBtn.onclick = () => rerollStrip(pageIndex, stripIdx);
        cycleBtn.onclick = () => cycleStripMode(pageIndex, stripIdx);
        delStripBtn.onclick = () => deleteStrip(pageIndex, stripIdx);

        topRow.append(badges, actions);

        const puzzleText = document.createElement("div");
        puzzleText.className = "strip-puzzle-text";
        puzzleText.contentEditable = "true";
        puzzleText.style.fontSize = effectiveSize;
        puzzleText.textContent = strip.puzzle || "";
        if (strip.missingWrong) {
            const warn = document.createElement("span");
            warn.className = "no-print px-2 py-0.5 rounded bg-orange/15 text-orange-ink border border-orange text-[10px] font-bold";
            warn.textContent = "Needs wrong option";
            badges.appendChild(warn);
        }
        puzzleText.addEventListener("paste", (e) => {
            e.preventDefault();
            const text = (e.clipboardData || window.clipboardData).getData("text/plain");
            document.execCommand("insertText", false, text);
        });
        puzzleText.oninput = () => {
            strip.puzzle = puzzleText.textContent;
            if (strip.mode === "fix") {
                strip.customWrong = strip.puzzle;
                strip.missingWrong = !strip.customWrong.trim();
            }
        };
        puzzleText.onblur = () => saveState();

        stripEl.append(topRow, puzzleText);

        if (state.showAnswerLine) {
            const line = document.createElement("div");
            line.className = "strip-answer-line";
            stripEl.appendChild(line);
        }

        const scissor = document.createElement("span");
        scissor.className = "grass-cut-scissor";
        scissor.textContent = "✂";
        stripEl.appendChild(scissor);

        stripsFrag.appendChild(stripEl);
    });

    rowsCol.appendChild(stripsFrag);
    grassSheet.append(spine, rowsCol);
    a4Page.appendChild(grassSheet);
    wrapper.appendChild(a4Page);
    return wrapper;
}

function renderAnswerKeyPage() {
    const allStrips = state.pages.flat();
    if (!allStrips.length) return null;

    const wrapper = document.createElement("div");
    wrapper.className = "page-wrapper";

    const headerDiv = document.createElement("div");
    headerDiv.className = "absolute -top-10 left-0 w-full flex justify-between items-end no-print pb-2";
    headerDiv.innerHTML = `<div class="font-heading font-bold text-ink-muted text-sm uppercase tracking-widest">Teacher Answer Key</div>`;
    wrapper.appendChild(headerDiv);

    const a4Page = document.createElement("div");
    a4Page.className = `a4-page a4-${state.orientation} key-page`;

    const head = document.createElement("div");
    head.className = "key-head";
    head.innerHTML = `
        <div>
            <h2 class="key-head-title font-heading text-2xl font-bold uppercase">${escapeHtml(getSpineDisplayTitle())} — Teacher Key</h2>
            <p class="text-xs font-bold mt-1" style="color: #64748b;">Original sentences for quick checking when students bring ripped strips.</p>
        </div>
        <span class="key-count-badge">${allStrips.length} ${allStrips.length === 1 ? "strip" : "strips"}</span>
    `;

    const list = document.createElement("div");
    list.className = `key-list${allStrips.length > 10 ? " two-col" : ""}`;
    const listFrag = document.createDocumentFragment();
    allStrips.forEach((s) => {
        const row = document.createElement("div");
        row.className = "key-row";
        row.innerHTML = `
            <span class="strip-num-badge shrink-0">#${s.num}</span>
            <span class="strip-type-badge mode-${s.mode} shrink-0">${MODE_LABELS[s.mode] || s.mode}</span>
            <span class="font-bold text-sm flex-1" style="color: #1e293b;"></span>
        `;
        row.querySelector("span.flex-1").textContent = s.answer || s.puzzle || "(Blank)";
        listFrag.appendChild(row);
    });
    list.appendChild(listFrag);

    a4Page.append(head, list);
    wrapper.appendChild(a4Page);
    return wrapper;
}

function escapeHtml(s) {
    return String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// --- Export PNG (matches Card Maker) ---
async function savePageAsImage(pageIndex, wrapperElement) {
    const a4Page = wrapperElement.querySelector(".a4-page");
    if (!a4Page || typeof html2canvas !== "function") return;

    const prevZoom = wrapperElement.style.zoom;
    wrapperElement.style.zoom = "1";
    const hideEls = a4Page.querySelectorAll(".no-print");
    hideEls.forEach((el) => { el.style.display = "none"; });

    try {
        const canvas = await html2canvas(a4Page, { scale: 2, useCORS: true, backgroundColor: "#ffffff" });
        const link = document.createElement("a");
        link.download = `Paper_Grass_Page_${pageIndex + 1}.png`;
        link.href = canvas.toDataURL("image/png");
        link.click();
        link.remove();
    } catch (e) {
        console.error(e);
        showToast("Failed to export PNG", "error");
    } finally {
        wrapperElement.style.zoom = prevZoom;
        hideEls.forEach((el) => { el.style.display = ""; });
    }
}

async function exportToPNG() {
    const wrappers = document.querySelectorAll(".page-wrapper");
    if (!wrappers.length) return;
    for (let i = 0; i < wrappers.length; i++) {
        await savePageAsImage(i, wrappers[i]);
    }
}

// --- Bulk Import & Starter Presets ---
let bulkImportModal = null;

function ensureBulkImportModal() {
    if (!window.KlassKitBulkImport) return null;
    if (!bulkImportModal) {
        bulkImportModal = window.KlassKitBulkImport.create({
            id: "pg-bulk-import-overlay",
            title: "Paste Sentences",
            subtitle: "Printable tear-off sentence puzzle strips — copy AI template or paste below",
            accentColor: "green",
            unitLabel: "sentence",
            unitLabelPlural: "sentences",
            confirmText: "Build Strips",
            guideItems: [
                { label: "Spine & Mode", syntax: "## Past Tense Grass\n!fix", color: "blue", desc: "Optional ## Spine Title and mode: !scramble, !fix, !caesar, !vowels, !anagram, !nospaces, !raw, !mixed." },
                { label: "Sentence Per Line", syntax: "I wake up at seven.", color: "green", desc: "Works for Scramble, Caesar, No Vowels, Jumble, Word Glue." },
                { label: "Fix Error Pair", syntax: "She went home. | She go home.", color: "orange", desc: "Right Sentence | Wrong Sentence — required for !fix mode." }
            ],
            tips: [
                "<strong>Strip Formats:</strong> Plain sentences auto-scramble; use <code>Right | Wrong</code> pairs when using Fix Error mode.",
                "<strong>Comments:</strong> Lines starting with <code>//</code> or single <code>#</code> are ignored."
            ],
            placeholder: "## Past Simple Fix Error\n!fix\nYesterday, we went to the zoo. | Yesterday, we go to the zoo.\nShe bought a blue jacket. | She buyed a blue jacket.",
            template: `// ============================================================
//  KLASSKIT PAPER GRASS (CUT-AND-PULL SENTENCE STRIPS) TEMPLATE
//  Generates printable tear-off classroom strips with a spine title.
//  Lines starting with // or single # are ignored comments.
// ============================================================
//
// Optional Directives:
// ## Spine Title          (printed vertically along the cut spine)
// !scramble / !fix / !caesar / !vowels / !anagram / !nospaces / !raw / !mixed
//
// Format per strip (one per line):
// - For Scramble, Caesar, Vowels, Anagram, No Spaces: write one sentence per line.
// - For Plain Text (!raw): sentences print exactly as typed, no puzzle.
// - For Fix Error (!fix): write "Right Sentence | Wrong Sentence" per line.
// Recommended: 6–12 sentences per sheet.

## Past Simple Fix Error
!fix
Yesterday, we went to the park. | Yesterday, we go to the park.
She bought a blue jacket. | She buyed a blue jacket.
They didn't watch the movie. | They didn't watched the movie.
We were very tired after lunch. | We was very tired after lunch.
He forgot his umbrella on the bus. | He forget his umbrella on the bus.
I wrote a postcard to my grandma. | I writed a postcard to my grandma.`,
            sample: "## Past Simple Fix Error\n!fix\nYesterday, we went to the science museum. | Yesterday, we go to the science museum.\nShe bought a new blue backpack on Saturday. | She buyed a new blue backpack on Saturday.\nThey didn't watch the movie last night. | They didn't watched the movie last night.\nWe were very tired after the long hike. | We was very tired after the long hike.\nHe forgot his umbrella on the train. | He forget his umbrella on the train.\nI wrote a postcard to my grandmother. | I writed a postcard to my grandmother.",
            options: [
                { id: "append", label: "Append to current sentences", defaultChecked: false }
            ],
            onCopyTemplate: () => showToast("Template copied — paste into any AI or editor!", "success"),
            parse(rawText) {
                const rawLines = String(rawText || "").replace(/\r\n?/g, "\n").split("\n");
                let title = "";
                let mode = "";
                const validModes = new Set(["scramble", "caesar", "fix", "vowels", "anagram", "nospaces", "raw", "mixed"]);
                const lines = [];
                const warnings = [];

                for (const rawLine of rawLines) {
                    const t = rawLine.trim();
                    if (!t || t.startsWith("//")) continue;
                    if (t.startsWith("##")) {
                        title = t.slice(2).trim();
                        continue;
                    }
                    if (t.startsWith("#")) continue;
                    const modeMatch = t.match(/^!(scramble|caesar|fix|vowels|anagram|nospaces|raw|mixed)$/i);
                    if (modeMatch && validModes.has(modeMatch[1].toLowerCase())) {
                        mode = modeMatch[1].toLowerCase();
                        continue;
                    }
                    const cleaned = t.replace(/^(?:[-*•]|\d+[.)])\s+/, "").trim();
                    if (cleaned) lines.push(cleaned);
                }

                const effectiveMode = mode || state.puzzleMode;
                if (effectiveMode === "fix") {
                    const missing = lines.filter((l) => !l.includes("|")).length;
                    if (missing > 0) {
                        warnings.push(`${missing} line(s) do not have a "| Wrong" part for Fix Error mode.`);
                    }
                }
                return {
                    items: lines,
                    title,
                    mode,
                    warnings,
                    badges: lines.map((l, idx) => {
                        const parts = l.split("|").map((p) => p.trim());
                        return {
                            tag: `#${idx + 1}`,
                            label: parts[1] ? `${parts[0]} → ${parts[1]}` : parts[0],
                            tone: parts[1] ? "orange" : "green"
                        };
                    })
                };
            },
            onImport(result, opts) {
                const items = result.items || [];
                if (!items.length) return false;
                const isAppend = !!(opts && opts.append);
                if (result.title) {
                    state.spineTitle = result.title;
                } else if (!isAppend) {
                    state.spineTitle = "";
                }
                const spineInput = document.getElementById("spineTitleInput");
                if (spineInput) spineInput.value = state.spineTitle || "";
                if (result.mode) {
                    setPuzzleMode(result.mode, false, false);
                }
                if (isAppend && sentencesInput.value.trim()) {
                    sentencesInput.value = sentencesInput.value.trim() + "\n" + items.join("\n");
                } else {
                    sentencesInput.value = items.join("\n");
                }
                generateFromSentences(true);
                showToast(`Built ${items.length} Paper Grass strips`, "success");
                return true;
            }
        });
    }
    return bulkImportModal;
}

function initBulkImport() {
    ensureBulkImportModal();
    if (!window.KlassKitBulkImport) return;
    window.KlassKitBulkImport.mountPresets({
        container: "#grassPresetsSlot",
        url: "presets.json",
        title: "CEFR Sentence Packs",
        collapsible: true,
        getMeta: (p) => ({ icon: "scissors", label: `${(p.sentences || []).length} strips` }),
        onSelect: (preset) => {
            sentencesInput.value = (preset.sentences || []).join("\n");
            if (preset.mode) setPuzzleMode(preset.mode, false, false);
            state.spineTitle = preset.title || "PAPER GRASS";
            const spineInput = document.getElementById("spineTitleInput");
            if (spineInput) spineInput.value = state.spineTitle;
            generateFromSentences(true);
            showToast(`Loaded "${preset.title}" (${preset.level})`, "success");
        }
    });
}

function openBulkModal() {
    const modal = ensureBulkImportModal();
    if (modal) modal.open();
}

function loadExampleSentences() {
    sentencesInput.value = EXAMPLE_SENTENCES;
    generateFromSentences(true);
    showToast("Example sentences loaded", "info");
}

function clearSentences() {
    sentencesInput.value = "";
    generateFromSentences(true);
}

async function resetTool() {
    const ok = await showConfirm("Reset Workspace", "Load the default Paper Grass example and reset settings?");
    if (!ok) return;
    pgSetsLib?.detachActiveSet();
    applyWorkspaceDefaults(EXAMPLE_SENTENCES);
    syncControlsToState();
    generateFromSentences(true);
    showToast("Workspace reset", "success");
}

// --- Preview Zoom (matches Card Maker) ---
let currentZoomMode = localStorage.getItem("papergrass_zoom") || "fit";

function setPreviewZoom(mode) {
    currentZoomMode = String(mode);
    localStorage.setItem("papergrass_zoom", currentZoomMode);
    applyPreviewZoom();
}

function applyPreviewZoom() {
    const container = document.getElementById("pagesContainer");
    if (!container) return;
    let zoomVal = 1;
    if (currentZoomMode === "fit") {
        const availW = Math.max(320, container.clientWidth - 72);
        const pagePx = state.orientation === "landscape" ? 1122 : 794;
        zoomVal = Math.min(1, Math.max(0.35, +(availW / pagePx).toFixed(2)));
    } else {
        zoomVal = parseFloat(currentZoomMode) || 1;
    }
    document.querySelectorAll(".page-wrapper").forEach((w) => {
        w.style.zoom = String(zoomVal);
    });
    ["0.5", "0.75", "1", "fit"].forEach((k) => {
        const btn = document.getElementById(`zoom-${k}`);
        if (!btn) return;
        const active = currentZoomMode === k;
        btn.classList.toggle("bg-blue", active);
        btn.classList.toggle("text-on-blue", active);
        btn.classList.toggle("text-ink-muted", !active);
    });
}

let currentUiMode = "quick";

function setUiMode(mode, shouldPersist = true) {
    const nextMode = mode === "custom" ? "custom" : "quick";
    const prevMode = currentUiMode;
    currentUiMode = nextMode;

    const quickInput = document.getElementById("quickSentencesInput");
    const quickMode = document.getElementById("quickPuzzleMode");
    if (shouldPersist && prevMode === "quick" && nextMode === "custom") {
        if (quickInput && sentencesInput) sentencesInput.value = quickInput.value;
        if (quickMode && quickMode.value !== state.puzzleMode) {
            setPuzzleMode(quickMode.value, true, false);
        } else {
            generateFromSentences(false);
        }
    } else {
        if (sentencesInput && quickInput) quickInput.value = sentencesInput.value;
        if (quickMode) quickMode.value = state.puzzleMode;
    }

    const isQuick = nextMode === "quick";
    document.body.dataset.mode = nextMode;
    const btnQuick = document.getElementById("btn-qc-quick");
    const btnCustom = document.getElementById("btn-qc-custom");
    if (btnQuick) {
        btnQuick.classList.toggle("active", isQuick);
        btnQuick.setAttribute("aria-selected", String(isQuick));
    }
    if (btnCustom) {
        btnCustom.classList.toggle("active", !isQuick);
        btnCustom.setAttribute("aria-selected", String(!isQuick));
    }

    const sidebar = document.getElementById("pg-sidebar");
    const quickPanel = document.getElementById("pg-quick-panel");
    if (sidebar) sidebar.classList.toggle("hidden", isQuick);
    if (quickPanel) quickPanel.classList.toggle("hidden", !isQuick);

    if (shouldPersist) {
        try { localStorage.setItem("kk_qc_mode_paper-grass", nextMode); } catch (e) {}
    }
    updateSentenceCountPill();
    applyPreviewZoom();
    refreshIcons(isQuick ? quickPanel : sidebar);
    refreshIcons(document.getElementById("ws-qc-pill"));
}

function quickBuildPaperGrass() {
    const quickInput = document.getElementById("quickSentencesInput");
    const quickMode = document.getElementById("quickPuzzleMode");
    if (quickInput && sentencesInput) sentencesInput.value = quickInput.value;
    if (quickMode && quickMode.value !== state.puzzleMode) {
        setPuzzleMode(quickMode.value, true, true);
    } else {
        generateFromSentences(true);
    }
}

function createNewQuickSet() {
    if (pgSetsLib && typeof pgSetsLib.createNew === "function") {
        pgSetsLib.createNew();
    } else {
        document.querySelector('#sets-library-slot [data-kk-bar="new-set"], #sets-library-slot [data-kk-inline-action="new"]')?.click();
    }
}

function openQuickSetsLibrary() {
    if (pgSetsLib && typeof pgSetsLib.openLibrary === "function") {
        pgSetsLib.openLibrary();
    } else {
        document.querySelector('#sets-library-slot [data-kk-bar="open-library"], #sets-library-slot [data-kk-inline-action="manage"]')?.click();
    }
}

let quickPgPresetsCache = null;
let quickPgExampleIdx = 0;

async function loadQuickExample() {
    const quickInput = document.getElementById("quickSentencesInput");
    if (quickInput && quickInput.value.trim()) {
        const ok = await showConfirm("Load Example?", "Loading an example preset will replace your current sentences. Continue?");
        if (!ok) return;
    }
    if (!quickPgPresetsCache) {
        try {
            const res = await fetch("presets.json");
            if (res.ok) quickPgPresetsCache = await res.json();
        } catch (e) {}
    }
    const presets = Array.isArray(quickPgPresetsCache) && quickPgPresetsCache.length
        ? quickPgPresetsCache
        : [{ title: "PAPER GRASS", level: "A1", mode: "mixed", sentences: EXAMPLE_SENTENCES.split("\n") }];
    const preset = presets[quickPgExampleIdx % presets.length];
    quickPgExampleIdx += 1;

    pgSetsLib?.detachActiveSet();
    const text = (preset.sentences || []).join("\n");
    if (sentencesInput) sentencesInput.value = text;
    if (quickInput) quickInput.value = text;
    if (preset.mode) setPuzzleMode(preset.mode, false, false);
    state.spineTitle = preset.title || "PAPER GRASS";
    const spineInput = document.getElementById("spineTitleInput");
    if (spineInput) spineInput.value = state.spineTitle;
    generateFromSentences(true);
    showToast(`Loaded "${preset.title}"${preset.level ? ` (${preset.level})` : ""}`, "success");
}

// --- Help Modal ---
function openHelpModal() {
    const m = document.getElementById("helpModal");
    if (!m) return;
    m.classList.remove("hidden");
    m.classList.add("flex");
    refreshIcons(m);
}

function closeHelpModal() {
    const m = document.getElementById("helpModal");
    if (!m) return;
    m.classList.add("hidden");
    m.classList.remove("flex");
}

// --- Init ---
window.onload = async () => {
    initTheme();
    await requireAuth();
    document.body.classList.remove("opacity-0");
    await loadState();
    applyPreviewZoom();
    initBulkImport();

    // Debounced live rebuild when typing sentences
    let inputTimer = null;
    sentencesInput?.addEventListener("input", () => {
        clearTimeout(inputTimer);
        inputTimer = setTimeout(() => generateFromSentences(true), 280);
    });
    document.getElementById("quickSentencesInput")?.addEventListener("input", (e) => {
        if (sentencesInput) sentencesInput.value = e.target.value;
        clearTimeout(inputTimer);
        inputTimer = setTimeout(() => generateFromSentences(true), 280);
    });
    document.getElementById("quickPuzzleMode")?.addEventListener("change", (e) => {
        setPuzzleMode(e.target.value, true, true);
    });

    let savedUiMode = "quick";
    try { savedUiMode = localStorage.getItem("kk_qc_mode_paper-grass") || "quick"; } catch (e) {}
    setUiMode(savedUiMode === "custom" ? "custom" : "quick", false);

    document.getElementById("caesarShiftSelect")?.addEventListener("change", (e) => {
        state.caesarShift = parseInt(e.target.value, 10) || 0;
        generateFromSentences(true);
    });

    if (window.lucide) lucide.createIcons();
};

let resizeRaf = null;
window.onresize = () => {
    if (currentZoomMode !== "fit") return;
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(() => {
        resizeRaf = null;
        applyPreviewZoom();
    });
};

window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
        if (document.querySelector(".kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open")) return;
        closeHelpModal();
    }
});
