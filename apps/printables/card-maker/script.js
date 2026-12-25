// --- State Management ---
const pagesContainer = document.getElementById("pagesContainer");
const gridSelect = document.getElementById("gridSelect");
const inputCols = document.getElementById("inputCols");
const inputRows = document.getElementById("inputRows");
const printStyle = document.getElementById("printOrientationStyle");

const CM_MODE_KEY = "kk_card-maker_mode";
const DEFAULT_GRID_PRESETS = ["3,3", "2,4", "2,2", "4,4", "1,2"];

function cloneData(obj) {
    if (typeof structuredClone === "function") {
        try {
            return structuredClone(obj);
        } catch (_) {}
    }
    return JSON.parse(JSON.stringify(obj));
}

function createDefaultState(overrides = {}) {
    return {
        id: 'cards_' + Date.now(),
        activeId: null,
        sortMode: 'recent',
        orientation: "portrait",
        gridCols: 3,
        gridRows: 3,
        imgHeight: 50,
        fontSize: 2,
        fontFamily: "fredoka",
        fontCase: "uppercase",
        fontBold: true,
        fontItalic: false,
        lineHeight: 1.1,
        autoFit: false,
        textAlign: "center",
        pictureOutline: "none",
        cardPreset: "classic",
        textPosition: "bottom",
        guideStyle: "dashed",
        textDivider: "none",
        writingLines: "none",
        showLabels: true,
        pages: [[]], // Array of pages, each containing array of card objects
        imagePool: [], // Per-set Picture Bank entries: { id, src, name, createdAt }
        ...overrides,
    };
}

let state = createDefaultState();

// --- UI Feedback ---
function showToast(message, type = "info") {
    const container = document.getElementById("toast-container");
    if (!container) return;
    const toast = document.createElement("div");

    const colors = {
        success: "bg-green text-on-green border-ink",
        error: "bg-pink text-on-pink border-ink",
        info: "bg-blue text-on-blue border-ink",
        warning: "bg-orange text-on-orange border-ink",
    };
    const iconName = type === "success" ? "check-circle" : type === "error" ? "alert-circle" : "info";

    toast.className = `${colors[type] || colors.info} px-6 py-3 rounded-2xl shadow-neo border-2 border-ink font-bold text-sm flex items-center gap-2 pointer-events-auto animate-pop-in`;
    const iconEl = document.createElement("i");
    iconEl.setAttribute("data-lucide", iconName);
    iconEl.className = "w-4 h-4 shrink-0";
    const textEl = document.createElement("span");
    textEl.textContent = String(message ?? "");
    toast.append(iconEl, textEl);

    container.appendChild(toast);
    if (window.lucide) lucide.createIcons({ root: toast });

    setTimeout(() => {
        toast.style.opacity = "0";
        toast.style.transform = "translateY(20px)";
        toast.style.transition = "all 0.4s ease";
        setTimeout(() => toast.remove(), 400);
    }, 3000);
}

function showConfirm(title, message) {
    if (cmSetsLib && typeof cmSetsLib.confirm === "function") {
        return cmSetsLib.confirm(title, message, "Confirm", "triangle-alert", "pink");
    }
    return Promise.resolve(window.confirm(message || title));
}

// --- Core Functions ---

// --- THEME (handled by js/theme-init.js via window.KlassKitTheme) ---
function toggleTheme() {
    const nextDark = !document.documentElement.classList.contains("dark");
    if (window.KlassKitTheme) {
        KlassKitTheme.setDark(nextDark);
    } else {
        document.documentElement.classList.toggle("dark", nextDark);
    }
}

function initTheme() {
    if (window.KlassKitTheme) KlassKitTheme.applyMode();
}

// --- IndexedDB ---
const DB_NAME = 'CardMakerDB';
const DB_VER = 2;
const STATE_STORE = 'game_state';
const SETS_STORE = 'card_sets';
const IMAGES_STORE = 'card_images';

let lastFocusedCard = null; // { pageIndex, cardIndex }
let rightPanelOpen = localStorage.getItem('cardmaker_right_panel') !== 'closed';
let pendingStateWrite = Promise.resolve();
let isRenderingPages = false;

async function initDB() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VER);
        req.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains(STATE_STORE)) db.createObjectStore(STATE_STORE);
            if (!db.objectStoreNames.contains(SETS_STORE)) db.createObjectStore(SETS_STORE, { keyPath: 'id', autoIncrement: true });
            if (!db.objectStoreNames.contains(IMAGES_STORE)) db.createObjectStore(IMAGES_STORE, { keyPath: 'id' });
        };
        req.onsuccess = (e) => resolve(e.target.result);
        req.onerror = (e) => reject(e.target.error);
    });
}
function dbPut(key, data) {
    const snapshot = structuredClone(data);
    pendingStateWrite = pendingStateWrite.then(() => writeStateSnapshot(key, snapshot));
    return pendingStateWrite;
}

async function writeStateSnapshot(key, data) {
    try {
        const db = await initDB();
        await new Promise((resolve, reject) => {
            const tx = db.transaction(STATE_STORE, 'readwrite');
            tx.objectStore(STATE_STORE).put(data, key);
            tx.oncomplete = resolve;
            tx.onabort = () => reject(tx.error || new Error('Device storage save was cancelled'));
            tx.onerror = () => reject(tx.error || new Error('Device storage save failed'));
        });
        return true;
    } catch (e) {
        console.error('Card Maker workspace save failed:', e);
        showToast('Could not save this workspace locally. Your latest changes may be lost.', 'error');
        return false;
    }
}
async function dbGet(key) {
    try {
        const db = await initDB();
        return new Promise((res) => { const r = db.transaction(STATE_STORE, 'readonly').objectStore(STATE_STORE).get(key); r.onsuccess = () => res(r.result); r.onerror = () => res(null); });
    } catch(e) { return null; }
}
async function dbPutImage(id, dataUrl, name = '') {
    try {
        const db = await initDB();
        return new Promise((res) => {
            const tx = db.transaction(IMAGES_STORE, 'readwrite');
            tx.objectStore(IMAGES_STORE).put({ id, dataUrl, name, createdAt: Date.now() });
            tx.oncomplete = () => res(true);
            tx.onerror = () => res(false);
            tx.onabort = () => res(false);
        });
    } catch (e) { console.error(e); return false; }
}
async function dbGetImage(id) {
    try {
        const db = await initDB();
        return new Promise((res) => {
            const r = db.transaction(IMAGES_STORE, 'readonly').objectStore(IMAGES_STORE).get(id);
            r.onsuccess = () => res(r.result?.dataUrl || null);
            r.onerror = () => res(null);
        });
    } catch (e) { return null; }
}
async function fileToDataUrl(file) {
    let targetFile = file;
    if (typeof compressImage === 'function') {
        try {
            targetFile = await compressImage(file);
        } catch (_) {
            targetFile = file;
        }
    }
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.onerror = reject;
        reader.readAsDataURL(targetFile);
    });
}

async function storeImageFile(file) {
    const user = await getCloudUser();
    if (user) {
        try {
            if (typeof uploadMediaWithMeta === 'function') {
                const meta = await uploadMediaWithMeta(file, 'card_maker', state.id);
                if (meta.deduplicated) {
                    showToast('Reused existing image from your library (0 B used)', 'info');
                }
                return meta.ref || meta.url;
            }
            return await uploadMedia(file, 'card_maker', state.id);
        } catch (err) {
            console.warn('Cloud upload failed, storing in IndexedDB:', err);
            showToast(err?.message || 'Cloud upload failed. The picture will be stored on this device only.', 'warning');
        }
    }
    const dataUrl = await fileToDataUrl(file);
    const id = `cm-img://${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    if (!await dbPutImage(id, dataUrl, file.name || '')) {
        throw new Error('Could not save picture on this device');
    }
    return id;
}

async function resolveCardImage(src) {
    if (!src) return '';
    if (src.startsWith('cm-img://')) {
        const stored = await dbGetImage(src);
        return stored || '';
    }
    if (typeof resolveMediaUrl === 'function') {
        return await resolveMediaUrl(src);
    }
    return src;
}

// --- Standardized Library & Cloud Persistence ---
const CM_LOCAL_KEY = 'flashcard_klasskit_state_v5';
const CM_SETS_KEY = 'klasskit_card_maker_sets_v1';
const CM_CLOUD_KEY = 'card_maker_state';

let cmSetsLib = null;
let cmInitializing = true;

function isCmUuid(id) {
    if (typeof id !== 'string') return false;
    if (typeof isValidUuid === 'function') return isValidUuid(id);
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}

function readLegacyCardSetsFromIDB() {
    return new Promise((resolve) => {
        if (typeof indexedDB === 'undefined') {
            resolve([]);
            return;
        }
        initDB().then((localDb) => {
            if (!localDb.objectStoreNames.contains(SETS_STORE)) {
                resolve([]);
                return;
            }
            const r = localDb.transaction(SETS_STORE, 'readonly').objectStore(SETS_STORE).getAll();
            r.onsuccess = () => resolve(Array.isArray(r.result) ? r.result : []);
            r.onerror = () => resolve([]);
        }).catch(() => resolve([]));
    });
}

function stripLargeDataUrlsForLS(obj) {
    const clone = cloneData(obj || {});
    delete clone.activeId;
    delete clone.sortMode;
    if (Array.isArray(clone.pages)) {
        clone.pages = clone.pages.map(page =>
            (Array.isArray(page) ? page : []).map(card => ({
                ...card,
                img: (card?.img && card.img.startsWith('data:') && card.img.length > 4096) ? '' : (card?.img || '')
            }))
        );
    }
    if (Array.isArray(clone.imagePool)) {
        clone.imagePool = clone.imagePool
            .map(item => ({
                ...item,
                src: (item?.src && item.src.startsWith('data:') && item.src.length > 4096) ? '' : (item?.src || '')
            }))
            .filter(item => item.src);
    }
    return clone;
}

/**
 * Reads plain text from a contenteditable element without applying CSS
 * text-transform (unlike .innerText) while preserving line breaks.
 */
function readEditableText(el) {
    if (!el) return "";
    const BLOCK_TAGS = new Set(["DIV", "P", "LI", "H1", "H2", "H3", "H4", "H5", "H6", "BLOCKQUOTE"]);
    let out = "";
    function walk(node) {
        if (node.nodeType === 3) {
            out += node.nodeValue || "";
            return;
        }
        if (node.nodeType !== 1) return;
        const tag = node.tagName;
        if (tag === "BR") {
            out += "\n";
            return;
        }
        const isBlock = node !== el && BLOCK_TAGS.has(tag);
        if (isBlock && out.length > 0 && !out.endsWith("\n")) {
            out += "\n";
        }
        for (let child = node.firstChild; child; child = child.nextSibling) {
            walk(child);
        }
    }
    walk(el);
    out = out.replace(/\r\n?/g, "\n");
    if (!out.trim()) return "";
    return out;
}

function harvestCardsFromDOM() {
    const pageWrappers = document.querySelectorAll(".page-wrapper");
    if (!pageWrappers || pageWrappers.length === 0) return;
    const prevPages = Array.isArray(state.pages) ? state.pages : [];

    state.pages = Array.from(pageWrappers).map((wrapper, pIdx) => {
        const cards = [];
        const cardElements = wrapper.querySelectorAll(".brutalist-card");

        cardElements.forEach((card, cIdx) => {
            const labelElement = card.querySelector(".card-label-input");
            const textElement = card.querySelector("[contenteditable]:not(.card-label-input)");
            const imgElement = card.querySelector(".image-preview");

            const label = readEditableText(labelElement);
            const text = readEditableText(textElement);
            const prevImg = prevPages[pIdx]?.[cIdx]?.img || "";
            const rawAttr = imgElement ? (imgElement.dataset.original || "") : "";
            const rawSrc = imgElement ? (imgElement.getAttribute("src") || "") : "";
            const imgSrc = rawAttr || (rawSrc && !rawSrc.startsWith("blob:") ? rawSrc : "") || (imgElement?.dataset.removed === "1" ? "" : prevImg);
            const hasImage =
                imgElement &&
                imgElement.dataset.removed !== "1" &&
                !imgElement.classList.contains("hidden") &&
                Boolean(imgSrc) &&
                !imgSrc.includes("w3.org");

            cards.push({
                text: text,
                img: hasImage ? imgSrc : "",
                label: label,
            });
        });
        return cards.concat((prevPages[pIdx] || []).slice(cards.length));
    });
}

function deserializeCmSet(record) {
    const src = record && record.stateData && typeof record.stateData === 'object' ? record.stateData : (record || {});
    const clean = cloneData(src);
    delete clean.activeId;
    delete clean.sortMode;
    return clean;
}

function normalizeCmLegacySet(raw, fallbackPrefix = 'cm_idb') {
    if (!raw || typeof raw !== 'object') return null;
    if (raw._kkSetsV1 || (!raw.stateData && !raw.state_data && Array.isArray(raw.pages))) {
        return raw;
    }
    const sd = (raw.stateData && typeof raw.stateData === 'object')
        ? raw.stateData
        : (raw.state_data && typeof raw.state_data === 'object' ? raw.state_data : {});
    const clean = cloneData(sd);
    delete clean.activeId;
    delete clean.sortMode;
    const setName = (typeof raw.name === 'string' && raw.name.trim()) || (typeof raw.title === 'string' && raw.title.trim()) || 'Untitled Set';
    const createdAt = Number(raw.createdAt || raw.created_at) || Date.now();
    const updated = Number(raw.lastUsed || raw.last_used || raw.updated || raw.updatedAt || createdAt) || createdAt;
    const legacyId = raw.id != null
        ? (typeof raw.id === 'string' && isCmUuid(raw.id) ? raw.id : `${fallbackPrefix}_${raw.id}`)
        : `${fallbackPrefix}_${createdAt}_${setName.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 24)}`;
    return {
        ...clean,
        id: legacyId,
        name: setName,
        title: setName,
        createdAt,
        updated,
        updatedAt: updated,
        lastUsed: updated,
        usageCount: Number.isFinite(Number(raw.usageCount || raw.usage_count)) ? Math.max(0, Math.floor(Number(raw.usageCount || raw.usage_count))) : 0,
    };
}

async function applyCmWorkspaceData(data, ctx = {}) {
    if (!data || typeof data !== 'object') return;
    const incoming = deserializeCmSet(data);
    lastFocusedCard = null;
    const prevInit = cmInitializing;
    cmInitializing = true;

    try {
        if (ctx.source === 'cloud') {
            const localPages = Array.isArray(state.pages) ? state.pages : [];
            const mergedPages = Array.isArray(incoming.pages)
                ? incoming.pages.map((page, pIdx) =>
                    (Array.isArray(page) ? page : []).map((card, cIdx) => {
                        const localImg = localPages[pIdx]?.[cIdx]?.img || "";
                        return {
                            ...card,
                            img: card?.img || localImg
                        };
                    })
                )
                : localPages;
            const localPool = Array.isArray(state.imagePool) ? state.imagePool : [];
            const cloudPool = Array.isArray(incoming.imagePool) ? incoming.imagePool : [];
            const seenSrc = new Set(localPool.map(i => i?.src).filter(Boolean));
            const mergedPool = [...localPool];
            cloudPool.forEach(item => {
                if (item?.src && !seenSrc.has(item.src)) {
                    seenSrc.add(item.src);
                    mergedPool.push(item);
                }
            });
            state = { ...state, ...incoming, activeId: null, pages: mergedPages, imagePool: mergedPool };
        } else {
            state = {
                ...state,
                ...incoming,
                activeId: null,
                pages: Array.isArray(incoming.pages) && incoming.pages.length ? incoming.pages : [[]],
                imagePool: Array.isArray(incoming.imagePool) ? incoming.imagePool : [],
            };
        }

        trimTrailingEmptyPages();
        if (!state.id) state.id = 'cards_' + Date.now();
        syncImagePoolFromPages();
        if (inputCols) inputCols.value = state.gridCols || 3;
        if (inputRows) inputRows.value = state.gridRows || 3;

        syncAllDesignUI();
        renderAllPages(false);
        syncQuickInputFromState();
        await renderImageTray();
        if (ctx.source === 'library' || ctx.source === 'import-json') {
            await dbPut('cardMakerState', state);
        }
    } finally {
        cmInitializing = prevInit;
    }
}

function collectCmMediaUrls(obj) {
    const urls = [];
    if (!obj || typeof obj !== 'object') return urls;
    const sources = [obj, obj.stateData, obj.data, obj.state_data];
    sources.forEach((src) => {
        if (!src || typeof src !== 'object') return;
        if (Array.isArray(src.pages)) {
            src.pages.forEach((page) => {
                if (!Array.isArray(page)) return;
                page.forEach((card) => {
                    if (card && typeof card.img === 'string' && card.img.includes('klasskit-media')) {
                        urls.push(card.img);
                    }
                });
            });
        }
        if (Array.isArray(src.imagePool)) {
            src.imagePool.forEach((item) => {
                if (item && typeof item.src === 'string' && item.src.includes('klasskit-media')) {
                    urls.push(item.src);
                }
            });
        }
    });
    return urls;
}

function initCardSetsLib() {
    if (cmSetsLib || !window.KlassKitSets) return cmSetsLib;
    cmSetsLib = window.KlassKitSets.create({
        id: 'card-maker-sets',
        appId: 'card-maker',
        title: 'My Library',
        accentColor: 'pink',
        unitLabel: 'card set',
        unitLabelPlural: 'card sets',
        untitledLabel: 'Untitled Set',
        unsavedSessionLabel: 'Unsaved cards',
        mountBar: '#sets-library-slot',
        enableCtrlS: true,
        storageKey: CM_LOCAL_KEY,
        libraryKey: CM_SETS_KEY,
        cloudToolKey: CM_CLOUD_KEY,
        getWorkspace: () => {
            harvestCardsFromDOM();
            return stripLargeDataUrlsForLS(state);
        },
        isWorkspacePristine: (ws) => {
            const pages = Array.isArray(ws?.pages) ? ws.pages : [];
            const hasCards = pages.some((page) =>
                Array.isArray(page) && page.some((card) =>
                    Boolean(card && ((card.text && card.text.trim()) || (card.label && card.label.trim()) || card.img))
                )
            );
            const hasImages = Array.isArray(ws?.imagePool) && ws.imagePool.length > 0;
            const nonDefaultLayout = (ws?.gridCols && Number(ws.gridCols) !== 3)
                || (ws?.gridRows && Number(ws.gridRows) !== 3)
                || pages.length > 1;
            return !hasCards && !hasImages && !nonDefaultLayout;
        },
        applyWorkspace: (data, ctx) => applyCmWorkspaceData(data, ctx),
        createBlankWorkspace: async () => {
            const prevInit = cmInitializing;
            cmInitializing = true;
            lastFocusedCard = null;
            state = createDefaultState({ sortMode: state.sortMode || 'recent' });
            await dbPut('cardMakerState', state);
            syncAllDesignUI();
            renderAllPages(false);
            syncQuickInputFromState();
            await renderImageTray();
            cmInitializing = prevInit;
        },
        serializeSet: (payload) => deserializeCmSet(payload),
        deserializeSet: (record) => deserializeCmSet(record),
        getSetMeta: (rec) => {
            const src = rec?.stateData && typeof rec.stateData === 'object' ? rec.stateData : rec;
            const pageCount = Array.isArray(src?.pages) ? src.pages.length : 0;
            const cardCount = Array.isArray(src?.pages) ? src.pages.reduce((a, p) => a + (Array.isArray(p) ? p.length : 0), 0) : 0;
            return `${pageCount} page(s), ${cardCount} card(s)`;
        },
        legacyImport: async ({ currentSets, currentWorkspace, deletedIds }) => {
            const [idbSets, idbState] = await Promise.all([
                readLegacyCardSetsFromIDB(),
                dbGet('cardMakerState')
            ]);
            const importedSets = [];
            const existingKeys = new Set((currentSets || []).map((s) => `${s.id}::${s.name || s.title || ''}`));
            const existingNames = new Set((currentSets || []).map((s) => `${s.name || s.title || ''}::${s.createdAt || ''}`));
            let mappedActiveId = null;
            const legacyActiveRaw = currentWorkspace && currentWorkspace.activeId != null
                ? currentWorkspace.activeId
                : (idbState && idbState.activeId != null ? idbState.activeId : null);

            for (const raw of idbSets) {
                const norm = normalizeCmLegacySet(raw, 'cm_idb');
                if (!norm) continue;
                if (deletedIds && deletedIds[String(norm.id)]) continue;
                const nameKey = `${norm.name}::${norm.createdAt || ''}`;
                if (existingKeys.has(`${norm.id}::${norm.name}`) || existingNames.has(nameKey)) {
                    if (legacyActiveRaw != null && String(raw.id) === String(legacyActiveRaw)) mappedActiveId = norm.id;
                    continue;
                }
                importedSets.push(norm);
                if (legacyActiveRaw != null && String(raw.id) === String(legacyActiveRaw)) mappedActiveId = norm.id;
            }

            const result = {};
            if (importedSets.length) result.sets = importedSets;
            const currentHasCards = Array.isArray(currentWorkspace?.pages) && currentWorkspace.pages.some(p => Array.isArray(p) && p.length > 0);
            const liveHasContent = hasCardContent()
                || (Array.isArray(state.imagePool) && state.imagePool.length > 0)
                || state.pages.length > 1
                || Number(state.gridCols) !== 3
                || Number(state.gridRows) !== 3;
            if ((!currentWorkspace || !currentHasCards) && !liveHasContent && idbState && typeof idbState === 'object') {
                result.workspace = idbState;
            }
            if (mappedActiveId) result.activeId = mappedActiveId;
            return result;
        },
        cloudAdapter: {
            loadAll: async () => {
                let workspace = null;
                if (typeof loadProgress === 'function') {
                    try {
                        workspace = await loadProgress('card_maker_state');
                    } catch (_) {}
                }
                if (typeof isSandbox === 'function' && isSandbox()) {
                    return { workspace };
                }
                if (typeof db === 'undefined') return { workspace };
                const user = typeof getCloudUser === 'function' ? await getCloudUser() : null;
                if (!user) return { workspace };

                try {
                    const cloudSetsOld = typeof loadProgress === 'function' ? await loadProgress('card_maker_sets') : null;
                    if (Array.isArray(cloudSetsOld) && cloudSetsOld.length > 0) {
                        for (const s of cloudSetsOld) {
                            const rawData = s.stateData || s;
                            await db.from('tools_cardmaker').insert({
                                user_id: user.id,
                                name: s.name || 'Imported Set',
                                state_data: typeof sanitizeCloudPayload === 'function' ? sanitizeCloudPayload(rawData) : rawData
                            });
                        }
                        localStorage.removeItem('prog_card_maker_sets');
                        await db.from('user_progress').delete().eq('user_id', user.id).eq('tool_key', 'card_maker_sets');
                    }
                } catch (e) {
                    console.warn('[CardSets] Old sets migration warning:', e);
                }

                const { data, error } = await db.from('tools_cardmaker')
                    .select('*')
                    .eq('user_id', user.id)
                    .order('last_used', { ascending: false });
                if (error) {
                    console.error('[CardSets] Cloud load error:', error);
                    return { workspace };
                }
                const sets = (data || []).map((d) => ({
                    id: d.id,
                    name: d.name,
                    title: d.name,
                    ...(d.state_data || {}),
                    usageCount: d.usage_count || 0,
                    lastUsed: new Date(d.last_used).getTime() || Date.now(),
                    createdAt: new Date(d.created_at).getTime() || Date.now(),
                    updated: new Date(d.last_used).getTime() || Date.now(),
                    updatedAt: new Date(d.last_used).getTime() || Date.now(),
                }));
                return { sets, workspace };
            },
            saveSet: async (record, existingId) => {
                if ((typeof isSandbox === 'function' && isSandbox()) || typeof db === 'undefined') return null;
                try {
                    const user = typeof getCloudUser === 'function' ? await getCloudUser() : null;
                    if (!user) return null;
                    const cleanState = deserializeCmSet(record);
                    const payload = typeof sanitizeCloudPayload === 'function' ? sanitizeCloudPayload(cleanState) : cleanState;
                    const row = {
                        user_id: user.id,
                        name: record.name || record.title || 'Untitled Set',
                        state_data: payload,
                        last_used: new Date().toISOString()
                    };
                    if (existingId && isCmUuid(String(existingId))) {
                        const { data, error } = await db.from('tools_cardmaker')
                            .update({ name: row.name, state_data: row.state_data, last_used: row.last_used })
                            .eq('id', existingId)
                            .eq('user_id', user.id)
                            .select('id').single();
                        if (error) throw error;
                        return data?.id || null;
                    }
                    const { data, error } = await db.from('tools_cardmaker')
                        .insert([row])
                        .select('id').single();
                    if (error) throw error;
                    return data?.id || null;
                } catch (error) {
                    console.error('[CardSets] Cloud save failed:', error);
                    showToast('Cloud set save failed. The set will only be saved locally.', 'error');
                    return null;
                }
            },
            touchSet: async (record) => {
                if ((typeof isSandbox === 'function' && isSandbox()) || typeof db === 'undefined') return;
                if (!record?.id || !isCmUuid(String(record.id))) return;
                const user = typeof getCloudUser === 'function' ? await getCloudUser() : null;
                if (!user) return;
                await db.from('tools_cardmaker')
                    .update({ last_used: new Date().toISOString() })
                    .eq('id', record.id)
                    .eq('user_id', user.id);
            },
            deleteSet: async (id, rec) => {
                if ((typeof isSandbox === 'function' && isSandbox()) || typeof db === 'undefined') return;
                const user = typeof getCloudUser === 'function' ? await getCloudUser() : null;
                if (!user) return;
                const candidateUrls = Array.from(new Set(collectCmMediaUrls(rec)));
                if (candidateUrls.length > 0 && typeof deleteMediaFromUrl === 'function') {
                    const referenced = new Set(collectCmMediaUrls(state));
                    (cmSetsLib?.getSets() || []).forEach((s) => {
                        if (!s || String(s.id) === String(id)) return;
                        collectCmMediaUrls(s).forEach((u) => referenced.add(u));
                    });
                    candidateUrls.forEach((url) => {
                        if (!referenced.has(url)) {
                            deleteMediaFromUrl(url).catch(e => console.warn("Cloud media delete failed", e));
                        }
                    });
                }
                if (isCmUuid(String(id))) {
                    await db.from('tools_cardmaker').delete().eq('id', id).eq('user_id', user.id);
                }
            },
            saveWorkspace: async (ws) => {
                if (typeof saveProgress !== 'function') return;
                const cloudState = cloneData(ws || state);
                cloudState.pages = (Array.isArray(cloudState.pages) ? cloudState.pages : []).map(page =>
                    (Array.isArray(page) ? page : []).map(card => ({
                        ...card,
                        img: (card?.img && card.img.startsWith('http')) ? card.img : ""
                    }))
                );
                cloudState.imagePool = (Array.isArray(cloudState.imagePool) ? cloudState.imagePool : []).filter(
                    item => item?.src && item.src.startsWith('http')
                );
                try {
                    localStorage.setItem('prog_card_maker_state', JSON.stringify(cloudState));
                    const user = await getCloudUser();
                    if (!user) return;
                    const data = typeof sanitizeCloudPayload === 'function' ? sanitizeCloudPayload(cloudState) : cloudState;
                    const { error } = await db.from('user_progress').upsert({
                        user_id: user.id,
                        tool_key: CM_CLOUD_KEY,
                        data,
                        updated_at: new Date().toISOString()
                    }, { onConflict: 'user_id,tool_key' });
                    if (error) throw error;
                } catch (error) {
                    console.error('[CardSets] Workspace sync failed:', error);
                    showToast('Workspace sync failed. Check your connection or local storage.', 'error');
                    throw error;
                }
            }
        },
        exportSetPayload: (wsOrRec, title) => ({
            klasskitApp: 'card-maker',
            version: 1,
            title: title || 'Flashcards',
            exportedAt: new Date().toISOString(),
            data: deserializeCmSet(wsOrRec),
        }),
        importSetPayload: async (parsed) => {
            const candidate = (parsed && parsed.data && typeof parsed.data === 'object')
                ? parsed.data
                : (parsed && parsed.stateData && typeof parsed.stateData === 'object' ? parsed.stateData : parsed);
            if (!candidate || typeof candidate !== 'object' || !Array.isArray(candidate.pages)) {
                showToast("Could not load this file. Please choose a valid backup file.", "error");
                return false;
            }
            await applyCmWorkspaceData(candidate, { source: 'import-json' });
            return { title: parsed.title || parsed.name || 'Imported Flashcards' };
        },
        onToast: (msg, type) => showToast(msg, type),
    });
    return cmSetsLib;
}

async function loadState() {
    initCardSetsLib();
    cmInitializing = true;

    const boot = cmSetsLib ? cmSetsLib.initLocal() : { workspace: null };
    const idbSaved = await dbGet('cardMakerState');

    if (boot && boot.workspace) {
        const idbUpdatedAt = Number(idbSaved?.updatedAt) || 0;
        const bootUpdatedAt = Number(boot.workspace.updatedAt) || 0;
        if (idbSaved && typeof idbSaved === 'object' && idbUpdatedAt > bootUpdatedAt) {
            await applyCmWorkspaceData(idbSaved, { source: 'local' });
        } else {
            // Hydrate any >4KB data: URLs stripped from LocalStorage mirror from IndexedDB if present
            if (idbSaved && Array.isArray(idbSaved.pages) && Array.isArray(boot.workspace.pages)) {
                boot.workspace.pages = boot.workspace.pages.map((page, pIdx) =>
                    (Array.isArray(page) ? page : []).map((card, cIdx) => {
                        const idbImg = idbSaved.pages[pIdx]?.[cIdx]?.img || '';
                        return { ...card, img: card?.img || idbImg };
                    })
                );
                if (Array.isArray(idbSaved.imagePool)) {
                    const seen = new Set((boot.workspace.imagePool || []).map(i => i?.src).filter(Boolean));
                    const extra = idbSaved.imagePool.filter(i => i?.src && !seen.has(i.src));
                    boot.workspace.imagePool = [...(boot.workspace.imagePool || []), ...extra];
                }
            }
            await applyCmWorkspaceData(boot.workspace, { source: 'local' });
        }
    } else if (idbSaved && typeof idbSaved === 'object') {
        await applyCmWorkspaceData(idbSaved, { source: 'local' });
    } else {
        if (!state.id) state.id = 'cards_' + Date.now();
        if (!Array.isArray(state.imagePool)) state.imagePool = [];
        syncImagePoolFromPages();
        inputCols.value = state.gridCols || 3;
        inputRows.value = state.gridRows || 3;
        syncAllDesignUI();
        if (!state.pages || state.pages.length === 0) state.pages = [[]];
        renderAllPages(false);
        syncQuickInputFromState();
        cmInitializing = false;
        await renderImageTray();
    }

    cmInitializing = false;
    cmSetsLib?.renderBar();
    if (cmSetsLib) {
        await cmSetsLib.runLegacyImport();
        await cmSetsLib.syncFromCloud();
    }
    lucide.createIcons();
}

function saveState() {
    if (isRenderingPages) return;
    harvestCardsFromDOM();
    state.updatedAt = Date.now();
    dbPut('cardMakerState', state);
    updateWorkspaceStats();
    if (!cmInitializing && cmSetsLib) {
        cmSetsLib.markDirty();
    }
}

// --- Page Manipulation ---

function isCardEmpty(card) {
    return !card || (!(card.text && card.text.trim()) && !(card.label && card.label.trim()) && !card.img);
}

function changeGrid(cols, rows) {
    harvestCardsFromDOM();
    const capacity = cols * rows;
    state.pages = state.pages.flatMap(page => {
        const trimmed = Array.isArray(page) ? page.slice() : [];
        while (trimmed.length > 0 && isCardEmpty(trimmed[trimmed.length - 1])) {
            trimmed.pop();
        }
        if (!trimmed.length) return [[]];
        const chunks = [];
        for (let i = 0; i < trimmed.length; i += capacity) {
            chunks.push(trimmed.slice(i, i + capacity));
        }
        return chunks;
    });
    trimTrailingEmptyPages();
    state.gridCols = cols;
    state.gridRows = rows;
    lastFocusedCard = null;
    renderAllPages();
}

function isPageEmpty(page) {
    return !Array.isArray(page) || page.every(isCardEmpty);
}

function trimTrailingEmptyPages() {
    if (!Array.isArray(state.pages) || state.pages.length === 0) {
        state.pages = [[]];
        return;
    }
    while (state.pages.length > 1 && isPageEmpty(state.pages[state.pages.length - 1])) {
        state.pages.pop();
    }
}

function hasCardContent() {
    harvestCardsFromDOM();
    return state.pages.some(page => page.some(card => card.text?.trim() || card.label?.trim() || card.img));
}

async function confirmCardReplacement() {
    if (!hasCardContent()) return true;
    return showConfirm('Replace Cards', 'Replace all cards on every page? Existing card text, labels, and pictures will be removed from the workspace. Saved sets and the Picture Bank are kept.');
}

function addNewPage() {
    saveState();
    state.pages.push([]);
    renderAllPages();
    showToast("New page added", "success");
    // Scroll to new page
    setTimeout(() => {
        const wrappers = document.querySelectorAll(".page-wrapper");
        if (wrappers.length > 0) {
            wrappers[wrappers.length - 1].scrollIntoView({
                behavior: "smooth",
            });
        }
    }, 100);
}

// --- Bulk Import ---
let cardBulkImportModal = null;

function applyCardBatchToPages(cardObjects, replaceAll = false) {
    if (!cardObjects || !cardObjects.length) return;
    saveState();
    const cardsPerPage = state.gridCols * state.gridRows;

    if (replaceAll || !state.pages.length) {
        state.pages = [[]];
    }

    const lastPageIdx = state.pages.length - 1;
    const currentPage = state.pages[lastPageIdx];

    let inserted = 0;
    for (let i = 0; i < cardsPerPage && inserted < cardObjects.length; i++) {
        if (i >= currentPage.length) {
            currentPage.push(cardObjects[inserted]);
            inserted++;
        } else if (!currentPage[i].text) {
            currentPage[i] = {
                ...cardObjects[inserted],
                img: currentPage[i].img || cardObjects[inserted].img || "",
                label: cardObjects[inserted].label || currentPage[i].label || ""
            };
            inserted++;
        }
    }

    const remaining = cardObjects.slice(inserted);
    for (let i = 0; i < remaining.length; i += cardsPerPage) {
        state.pages.push(remaining.slice(i, i + cardsPerPage));
    }

    renderAllPages();
    if (typeof applyPreviewZoom === "function") applyPreviewZoom();
}

function parseCardListText(rawText) {
    const lines = String(rawText || "").replace(/\r\n?/g, "\n").split("\n");
    const items = [];
    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("//") || trimmed.startsWith("#")) continue;
        if (trimmed.includes("|")) {
            const pipeIdx = trimmed.indexOf("|");
            const text = trimmed.slice(0, pipeIdx).trim()
                .replace(/^[-*•]\s+/, "")
                .replace(/^\d+[\).\]]\s+/, "");
            const label = trimmed.slice(pipeIdx + 1).trim();
            if (text) items.push({ text, label });
        } else {
            const parts = trimmed.split(",");
            for (let part of parts) {
                part = part.trim()
                    .replace(/^[-*•]\s+/, "")
                    .replace(/^\d+[\).\]]\s+/, "");
                if (part) items.push({ text: part, label: "" });
            }
        }
    }
    return items;
}

// --- Quick / Custom Dual-Mode ---
let currentMode = localStorage.getItem(CM_MODE_KEY) === "custom" ? "custom" : "quick";
let quickSyncTimer = null;
let cachedPresets = null;
let quickPresetIndex = 0;

function setMode(mode, shouldSave = true) {
    currentMode = mode === "custom" ? "custom" : "quick";
    document.body.dataset.mode = currentMode;

    const btnQuick = document.getElementById("qc-btn-quick");
    const btnCustom = document.getElementById("qc-btn-custom");
    if (btnQuick) {
        const active = currentMode === "quick";
        btnQuick.classList.toggle("active", active);
        btnQuick.setAttribute("aria-selected", String(active));
    }
    if (btnCustom) {
        const active = currentMode === "custom";
        btnCustom.classList.toggle("active", active);
        btnCustom.setAttribute("aria-selected", String(active));
    }

    if (shouldSave) {
        localStorage.setItem(CM_MODE_KEY, currentMode);
    }

    if (currentMode === "quick") {
        harvestCardsFromDOM();
        syncQuickInputFromState();
    } else {
        syncAllDesignUI();
    }

    if (currentZoomMode === "fit" && typeof applyPreviewZoom === "function") {
        requestAnimationFrame(applyPreviewZoom);
    }
}

function syncQuickInputFromState() {
    const input = document.getElementById("quickCardInput");
    if (!input) return;
    const lines = [];
    const pages = Array.isArray(state.pages) ? state.pages : [];
    for (const page of pages) {
        if (!Array.isArray(page)) continue;
        for (const card of page) {
            if (!card) continue;
            const text = String(card.text || "").trim();
            const label = String(card.label || "").trim();
            if (!text) continue;
            lines.push(label ? `${text} | ${label}` : text);
        }
    }
    input.value = lines.join("\n");
    const countEl = document.getElementById("quickCardCount");
    if (countEl) {
        countEl.textContent = `${lines.length} ${lines.length === 1 ? "Card" : "Cards"}`;
    }
}

function applyQuickCardInput() {
    const input = document.getElementById("quickCardInput");
    if (!input) return;
    const items = parseCardListText(input.value);
    const cardsPerPage = Math.max(1, (state.gridCols || 3) * (state.gridRows || 3));

    // Preserve any existing images in matching slot order
    const flatPrevImgs = [];
    (Array.isArray(state.pages) ? state.pages : []).forEach((page) => {
        (Array.isArray(page) ? page : []).forEach((card) => {
            flatPrevImgs.push(card?.img || "");
        });
    });

    const newCards = items.map((item, idx) => ({
        text: item.text,
        label: item.label,
        img: flatPrevImgs[idx] || "",
    }));

    const nextPages = [];
    if (newCards.length === 0) {
        nextPages.push([]);
    } else {
        for (let i = 0; i < newCards.length; i += cardsPerPage) {
            nextPages.push(newCards.slice(i, i + cardsPerPage));
        }
    }
    state.pages = nextPages;

    const countEl = document.getElementById("quickCardCount");
    if (countEl) {
        countEl.textContent = `${newCards.length} ${newCards.length === 1 ? "Card" : "Cards"}`;
    }
    renderAllPages(true);
}

function scheduleQuickCardSync() {
    clearTimeout(quickSyncTimer);
    quickSyncTimer = setTimeout(applyQuickCardInput, 220);
}

async function loadQuickExampleSet() {
    try {
        if (!cachedPresets) {
            const res = await fetch("presets.json");
            if (!res.ok) throw new Error("Failed to load presets");
            cachedPresets = await res.json();
        }
        if (!Array.isArray(cachedPresets) || !cachedPresets.length) {
            showToast("No example decks found", "warning");
            return;
        }
        const preset = cachedPresets[quickPresetIndex % cachedPresets.length];
        quickPresetIndex++;
        const cards = (preset.cards || []).map((c) => ({
            text: c.text || "",
            img: "",
            label: c.label || "",
        }));
        if (!cards.length) return;
        applyCardBatchToPages(cards, true);
        syncQuickInputFromState();
        showToast(`Loaded "${preset.title}" (${preset.level})`, "success");
    } catch (err) {
        console.error("Failed to load example set:", err);
        showToast("Could not load example deck", "error");
    }
}

function openQuickLibrary() {
    if (!cmSetsLib) initCardSetsLib();
    if (cmSetsLib && typeof cmSetsLib.openLibrary === "function") {
        cmSetsLib.openLibrary();
    } else {
        showToast("Library is not ready yet", "warning");
    }
}

async function clearQuickCards() {
    const input = document.getElementById("quickCardInput");
    if (!hasCardContent()) {
        if (input) input.value = "";
        return;
    }
    const confirmed = await showConfirm("Clear Cards", "Clear all cards from the workspace?");
    if (!confirmed) return;
    if (input) input.value = "";
    state.pages = [[]];
    lastFocusedCard = null;
    renderAllPages(true);
    syncQuickInputFromState();
    showToast("Cards cleared", "info");
}

function setQuickGrid(cols, rows) {
    state.gridCols = cols;
    state.gridRows = rows;
    syncGridControls();
    changeGrid(cols, rows);
}

function syncGridControls() {
    const cols = Number(state.gridCols) || 3;
    const rows = Number(state.gridRows) || 3;
    if (inputCols) inputCols.value = cols;
    if (inputRows) inputRows.value = rows;
    const key = `${cols},${rows}`;
    if (gridSelect) {
        gridSelect.value = DEFAULT_GRID_PRESETS.includes(key) ? key : "";
    }
    ["2,2", "2,4", "3,3", "4,4"].forEach((k) => {
        const qBtn = document.getElementById(`qgrid-${k.replace(",", "x")}`);
        if (qBtn) qBtn.classList.toggle("active", k === key);
    });
}

function ensureCardBulkImportModal() {
    if (!window.KlassKitBulkImport) return null;
    if (!cardBulkImportModal) {
        cardBulkImportModal = window.KlassKitBulkImport.create({
            id: "cm-bulk-import-overlay",
            title: "Paste Card List",
            subtitle: "Printable flashcard decks — copy AI template or paste below",
            accentColor: "blue",
            unitLabel: "card",
            unitLabelPlural: "cards",
            confirmText: "Import Cards",
            guideItems: [
                { label: "Simple Word List", syntax: "Apple, Banana, Cherry\nDragonfruit", color: "green", desc: "Comma or newline separated terms create one card each." },
                { label: "Text + Badge Label", syntax: "Jacket | Winter\nUmbrella | Rainy", color: "blue", desc: "Optional label after | adds a corner tag to the card." },
                { label: "Comments", syntax: "// or # Unit 5 Clothes", color: "orange", desc: "Lines starting with // or # are ignored." }
            ],
            tips: [
                "<strong>Page Overflow:</strong> Empty card slots on the current sheet fill first, then extra cards automatically overflow onto new A4 pages.",
                "<strong>Auto-Numbering:</strong> Check the option below to add 1, 2, 3… corner badges to unlabeled cards."
            ],
            placeholder: "# Feelings Deck\nHappy | A1\nExcited | A1\nCurious, Brave, Patient",
            template: `// ============================================================
//  KLASSKIT CARDS MAKER (PRINTABLE FLASHCARDS) TEMPLATE
//  Generates printable A4 grid flashcards & game card decks.
//  Lines starting with // or single # are ignored comments.
// ============================================================
//
// Format (one card per line, or comma-separated words):
// Card Text | Corner Badge Label   (badge after | is optional)
// Or plain list: Apple, Banana, Cherry

Happy | Mood
Tired | Mood
Excited | Mood
Hungry | Mood
Curious | Trait
Patient | Trait
Generous | Trait
Creative | Trait`,
            sample: "Happy | Mood\nExcited | Mood\nCurious | Trait\nPatient | Trait\nGenerous | Trait\nCreative | Trait",
            options: [
                { id: "autoNumber", label: "Auto-number unlabeled cards (1, 2, 3...)", defaultChecked: false },
                { id: "replaceAll", label: "Replace existing cards", defaultChecked: false }
            ],
            onCopyTemplate: () => showToast("Template copied — paste into any AI or editor!", "success"),
            parse(rawText, optionValues) {
                const items = parseCardListText(rawText);
                const autoNumber = Boolean(optionValues && optionValues.autoNumber);
                return {
                    items,
                    warnings: [],
                    badges: items.map((c, idx) => {
                        const effectiveLabel = c.label || (autoNumber ? String(idx + 1) : "");
                        return {
                            label: effectiveLabel ? `${c.text} · ${effectiveLabel}` : c.text,
                            tone: "blue"
                        };
                    })
                };
            },
            async onImport(result, optionValues) {
                const items = result.items || [];
                if (!items.length) return false;
                const autoNumber = !!(optionValues && optionValues.autoNumber);
                const replaceAll = !!(optionValues && optionValues.replaceAll);
                if (replaceAll && !await confirmCardReplacement()) return false;
                const cards = items.map((item, idx) => ({
                    text: item.text,
                    img: "",
                    label: item.label || (autoNumber ? String(idx + 1) : "")
                }));
                applyCardBatchToPages(cards, replaceAll);
                syncQuickInputFromState();
                showToast(`Imported ${cards.length} items into cards`, "success");
                return true;
            }
        });
    }
    return cardBulkImportModal;
}

function initCardBulkImport() {
    ensureCardBulkImportModal();
    if (!window.KlassKitBulkImport) return;
    window.KlassKitBulkImport.mountPresets({
        container: "#cardCefrPresetsSlot",
        url: "presets.json",
        title: "CEFR Card Decks",
        collapsible: true,
        getMeta: (p) => ({ icon: "layers", label: `${(p.cards || []).length} cards` }),
        onSelect: async (preset) => {
            const cards = (preset.cards || []).map(c => ({
                text: c.text || "",
                img: "",
                label: c.label || ""
            }));
            if (!cards.length) return;
            if (!await confirmCardReplacement()) return;
            applyCardBatchToPages(cards, true);
            showToast(`Loaded "${preset.title}" (${preset.level})`, "success");
        }
    });
}

function openBulkTextModal() {
    const modal = ensureCardBulkImportModal();
    if (modal) modal.open();
}

function closeBulkTextModal() {
    if (cardBulkImportModal) cardBulkImportModal.close();
}

async function handleBulkImageImport(input) {
    const files = Array.from(input.files);
    if (files.length === 0) return;

    saveState();
    showToast(`Processing ${files.length} images...`, "info");

    const cardsPerPage = state.gridCols * state.gridRows;

    // Process all images into IndexedDB / cloud and add to Picture Bank
    const newCards = [];
    for (const file of files) {
        try {
            const imgSource = await storeImageFile(file);
            await ensureInImageTray(imgSource, file.name || "");
            newCards.push({ text: "", img: imgSource, label: "" });
        } catch (e) {
            console.error("Image processing failed", e);
        }
    }

    // Fill empty image slots across all existing pages first (preserving existing text)
    let inserted = 0;
    for (let p = 0; p < state.pages.length && inserted < newCards.length; p++) {
        const page = state.pages[p];
        for (let c = 0; c < cardsPerPage && inserted < newCards.length; c++) {
            if (c >= page.length) {
                page.push({ text: '', img: '', label: '' });
            }
            if (!page[c].img) {
                page[c].img = newCards[inserted].img;
                inserted++;
            }
        }
    }

    // Overflow remaining into new pages
    const remaining = newCards.slice(inserted);
    for (let i = 0; i < remaining.length; i += cardsPerPage) {
        state.pages.push(remaining.slice(i, i + cardsPerPage));
    }

    renderAllPages();
    await renderImageTray();
    input.value = "";
    const failed = files.length - newCards.length;
    if (failed) {
        showToast(`${failed} image${failed === 1 ? '' : 's'} could not be imported. ${newCards.length} imported.`, "error");
    } else {
        showToast(`Imported ${newCards.length} images into cards & Picture Bank`, "success");
    }
}

async function deletePage(index) {
    if (state.pages.length <= 1) {
        showToast("You need at least one page.", "error");
        return;
    }
    const confirmed = await showConfirm(
        "Delete Page",
        `Delete Page ${index + 1}? This cannot be undone.`
    );

    if (confirmed) {
        saveState(); // Save current state of other pages first
        state.pages.splice(index, 1);
        if (lastFocusedCard && lastFocusedCard.pageIndex >= state.pages.length) {
            lastFocusedCard = null;
        }
        renderAllPages();
        showToast("Page deleted", "info");
    }
}

function duplicatePage(index) {
    saveState();
    const copy = cloneData(state.pages[index] || []);
    state.pages.splice(index + 1, 0, copy);
    renderAllPages();
    showToast(`Duplicated Page ${index + 1}`, "success");
}

function shufflePage(index) {
    saveState();
    const total = state.gridCols * state.gridRows;
    const page = state.pages[index] || [];
    while (page.length < total) page.push({ text: "", img: "", label: "" });
    const slice = page.slice(0, total);
    for (let i = slice.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [slice[i], slice[j]] = [slice[j], slice[i]];
    }
    state.pages[index] = slice.concat(page.slice(total));
    renderAllPages();
    showToast(`Shuffled Page ${index + 1}`, "info");
}

async function exportPageElementToPng(a4Page, wrapperElement, filename) {
    if (!a4Page) return;
    const prevZoom = wrapperElement ? wrapperElement.style.zoom : "";
    if (wrapperElement) wrapperElement.style.zoom = "1";

    const hiddenEls = [];
    a4Page.querySelectorAll(".no-print").forEach((el) => {
        if (el.id && el.id.startsWith("del-")) {
            hiddenEls.push([el, el.style.display]);
            el.style.display = "none";
        }
    });

    const hiddenPlaceholders = [];
    a4Page.querySelectorAll("[contenteditable]").forEach((el) => {
        if (el.innerText.trim() === "") {
            hiddenPlaceholders.push([el, el.style.color, el.style.display]);
            el.style.color = "transparent";
            if (el.classList.contains("card-label-input")) {
                el.style.display = "none";
            }
        }
    });

    try {
        const canvas = await html2canvas(a4Page, {
            scale: 2,
            useCORS: true,
            backgroundColor: "#ffffff",
        });
        const link = document.createElement("a");
        link.download = filename;
        link.href = canvas.toDataURL("image/png");
        link.click();
        link.remove();
    } finally {
        if (wrapperElement) wrapperElement.style.zoom = prevZoom;
        hiddenEls.forEach(([el, prev]) => { el.style.display = prev; });
        hiddenPlaceholders.forEach(([el, prevColor, prevDisplay]) => {
            el.style.color = prevColor;
            el.style.display = prevDisplay;
        });
    }
}

async function savePageAsImage(pageIndex, wrapperElement) {
    const a4Page = wrapperElement.querySelector(".a4-page");
    if (!a4Page) return;
    try {
        await exportPageElementToPng(a4Page, wrapperElement, `Flashcards_Page_${pageIndex + 1}.png`);
    } catch (error) {
        console.error("Error generating image:", error);
        showToast("Oops! Something went wrong while saving.", "error");
    }
}

// --- Styling & Settings ---

const FONT_FAMILY_MAP = {
    fredoka: '"Fredoka", sans-serif',
    nunito: '"Nunito", sans-serif',
    patrick: '"Patrick Hand", cursive, sans-serif',
    serif: 'Georgia, "Times New Roman", serif',
    mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
};

const RAINBOW_CARD_COLORS = ['#eff6ff', '#ecfdf5', '#fef9c3', '#fdf2f8', '#f5f3ff', '#fff7ed'];

const CARD_STYLE_PRESETS = {
    classic: { cardStyle: 'minimal', cardRadius: '0px', cardGap: 0, cardTheme: '#ffffff' },
    flashcard: { cardStyle: 'outlined', cardRadius: '12px', cardGap: 3, cardTheme: '#ffffff' },
    brutalist: { cardStyle: 'brutalist', cardRadius: '12px', cardGap: 3, cardTheme: '#ffffff' },
    ticket: { cardStyle: 'dashed', cardRadius: '12px', cardGap: 3, cardTheme: '#fefce8' },
    pastel: { cardStyle: 'outlined', cardRadius: '16px', cardGap: 3, cardTheme: '#eff6ff' },
    rainbow: { cardStyle: 'outlined', cardRadius: '12px', cardGap: 3, cardTheme: 'rainbow' },
};

function setActiveGroup(prefix, values, activeValue) {
    values.forEach((v) => {
        const btn = document.getElementById(`${prefix}-${v}`);
        if (btn) btn.classList.toggle('active', v === activeValue);
    });
}

function setRightPanelTab(tab) {
    const isMedia = tab !== 'style';
    const mediaPane = document.getElementById('rtab-media');
    const stylePane = document.getElementById('rtab-style');
    const mediaBtn = document.getElementById('rtab-btn-media');
    const styleBtn = document.getElementById('rtab-btn-style');
    const titleEl = document.getElementById('right-panel-title');
    const subEl = document.getElementById('right-panel-subtitle');

    if (mediaPane) mediaPane.classList.toggle('hidden', !isMedia);
    if (stylePane) stylePane.classList.toggle('hidden', isMedia);
    if (mediaBtn) mediaBtn.classList.toggle('active', isMedia);
    if (styleBtn) styleBtn.classList.toggle('active', !isMedia);
    if (titleEl) titleEl.innerText = isMedia ? 'Images & Saves' : 'Style & Lines';
    if (subEl) subEl.innerText = isMedia ? 'Saved on Device' : 'Card & Print Styles';
}

function syncAllDesignUI() {
    syncGridControls();
    setOrientation(state.orientation || 'portrait', false);
    setImageSize(state.imgHeight ?? 50, false);
    setFontFamily(state.fontFamily || 'fredoka', false);
    setFontCase(state.fontCase || 'uppercase', false);
    setLineHeight(state.lineHeight ?? 1.1, false);
    setFontSize(state.fontSize || 2, false);
    setTextAlign(state.textAlign || 'center', false);
    setPictureOutline(state.pictureOutline || 'none', false);
    setCardPreset(state.cardPreset || 'classic', false);
    setTextPosition(state.textPosition || 'bottom', false);
    setGuideStyle(state.guideStyle || 'dashed', false);
    setTextDivider(state.textDivider || 'none', false);
    setWritingLines(state.writingLines || 'none', false);
    updateToggleUI();
}

function setImageSize(size, shouldSave = true) {
    state.imgHeight = size;
    const label = document.getElementById("imgSizeLabel");
    if (label) label.innerText = size + "%";
    const qLabel = document.getElementById("qImgSizeLabel");
    if (qLabel) qLabel.innerText = size === 0 ? "Off" : size + "%";
    setActiveGroup('img', [0, 25, 50, 75, 100], size);
    setActiveGroup('qimg', [0, 25, 50, 75, 100], size);
    updateCardDisplay();
    if (shouldSave) saveState();
}

function setFontSize(size, shouldSave = true) {
    state.fontSize = parseFloat(size);
    setActiveGroup('font', [0.8, 1.2, 2, 3.5, 5, 7], state.fontSize);
    setActiveGroup('qfont', [1.2, 2, 3.5, 5], state.fontSize);
    updateCardDisplay();
    if (shouldSave) saveState();
}

function setFontFamily(family, shouldSave = true) {
    state.fontFamily = FONT_FAMILY_MAP[family] ? family : 'fredoka';
    const sel = document.getElementById('fontFamilySelect');
    if (sel) sel.value = state.fontFamily;
    updateCardDisplay();
    if (shouldSave) saveState();
}

function setFontCase(fontCase, shouldSave = true) {
    state.fontCase = fontCase;
    setActiveGroup('case', ['uppercase', 'lowercase', 'capitalize', 'none'], fontCase);
    updateCardDisplay();
    if (shouldSave) saveState();
}

function toggleFontBold() {
    state.fontBold = !(state.fontBold ?? true);
    updateToggleUI();
    updateCardDisplay();
    saveState();
}

function toggleFontItalic() {
    state.fontItalic = !state.fontItalic;
    updateToggleUI();
    updateCardDisplay();
    saveState();
}

function setLineHeight(lh, shouldSave = true) {
    state.lineHeight = parseFloat(lh);
    setActiveGroup('lh', [1.1, 1.35, 1.6], state.lineHeight);
    updateCardDisplay();
    if (shouldSave) saveState();
}

function setCardPreset(preset, shouldSave = true) {
    state.cardPreset = CARD_STYLE_PRESETS[preset] ? preset : 'classic';
    setActiveGroup('preset', ['classic', 'flashcard', 'brutalist', 'ticket', 'pastel', 'rainbow'], state.cardPreset);
    setActiveGroup('qpreset', ['classic', 'flashcard', 'brutalist', 'ticket', 'pastel', 'rainbow'], state.cardPreset);
    updateCardDisplay();
    if (shouldSave) saveState();
}

function setTextPosition(pos, shouldSave = true) {
    state.textPosition = pos;
    setActiveGroup('pos', ['bottom', 'top'], pos);
    updateCardDisplay();
    if (shouldSave) saveState();
}

function setGuideStyle(style, shouldSave = true) {
    state.guideStyle = style;
    setActiveGroup('guide', ['dashed', 'solid', 'crops', 'none'], style);
    setActiveGroup('qguide', ['dashed', 'solid', 'crops', 'none'], style);
    refreshAllPageGuides();
    if (shouldSave) saveState();
}

function setTextDivider(divider, shouldSave = true) {
    state.textDivider = divider;
    setActiveGroup('divider', ['none', 'solid', 'dashed'], divider);
    updateCardDisplay();
    if (shouldSave) saveState();
}

function setWritingLines(lines, shouldSave = true) {
    state.writingLines = lines;
    setActiveGroup('wlines', ['none', 'single', 'ruled'], lines);
    updateCardDisplay();
    if (shouldSave) saveState();
}

function toggleShowLabels() {
    state.showLabels = !(state.showLabels ?? true);
    updateToggleUI();
    updateCardDisplay();
    saveState();
}

function autoNumberLabels() {
    const labels = document.querySelectorAll('.card-label-input');
    if (!labels.length) return;
    if (state.showLabels === false) {
        state.showLabels = true;
        updateToggleUI();
        updateCardDisplay();
    }
    labels.forEach((el, idx) => {
        el.innerText = String(idx + 1);
    });
    saveState();
    showToast(`Numbered ${labels.length} cards`, 'success');
}

function clearAllLabels() {
    const labels = document.querySelectorAll('.card-label-input');
    labels.forEach((el) => {
        el.innerText = '';
    });
    saveState();
    showToast('Cleared all corner labels', 'info');
}

function toggleAutoFit() {
    state.autoFit = !state.autoFit;
    updateToggleUI();
    updateCardDisplay();
    saveState();
}

function updateToggleUI() {
    const autoFitOn = Boolean(state.autoFit);
    const autoFitEl = document.getElementById("toggleAutoFit");
    if (autoFitEl) autoFitEl.classList.toggle("active", autoFitOn);

    const qAutoFitBtn = document.getElementById("qBtnAutoFit");
    if (qAutoFitBtn) qAutoFitBtn.classList.toggle("active", autoFitOn);

    const showLabelsEl = document.getElementById("toggleShowLabels");
    if (showLabelsEl) showLabelsEl.classList.toggle("active", state.showLabels !== false);

    const boldBtn = document.getElementById("btnFontBold");
    if (boldBtn) boldBtn.classList.toggle("active", state.fontBold !== false);

    const italicBtn = document.getElementById("btnFontItalic");
    if (italicBtn) italicBtn.classList.toggle("active", Boolean(state.fontItalic));
}

function updateWorkspaceStats() {
    const statsEl = document.getElementById('workspace-stats');
    if (!statsEl) return;
    const pageCount = document.querySelectorAll('.page-wrapper').length || state.pages.length || 1;
    const cards = Array.from(document.querySelectorAll('.brutalist-card'));
    const totalSlots = cards.length || (pageCount * (state.gridCols || 3) * (state.gridRows || 3));
    let filled = 0;
    cards.forEach((card) => {
        const textEl = card.querySelector('.text-container [contenteditable]');
        const imgEl = card.querySelector('.image-preview');
        const hasText = Boolean(textEl && textEl.innerText.trim());
        const hasImg = Boolean(imgEl && !imgEl.classList.contains('hidden'));
        if (hasText || hasImg) filled++;
    });
    statsEl.innerHTML = `<span>${pageCount} ${pageCount === 1 ? 'Page' : 'Pages'} · ${totalSlots} Slots</span><span>${filled} Filled</span>`;
}

function autoFitText(element) {
    if (!state.autoFit || element.classList.contains("card-label-input")) return;
    const container = element.parentElement;
    if (!container) return;
    const maxH = container.clientHeight;
    const maxW = container.clientWidth;
    if (maxH === 0 || maxW === 0) return;

    // True binary search (0.2rem precision) — ~6 reflows instead of ~37
    let lo = 0.5;
    let hi = 15;
    let best = lo;

    while (hi - lo > 0.2) {
        const mid = (lo + hi) * 0.5;
        element.style.fontSize = `${mid.toFixed(2)}rem`;
        if (element.scrollHeight <= maxH && element.scrollWidth <= maxW) {
            best = mid;
            lo = mid;
        } else {
            hi = mid;
        }
    }
    element.style.fontSize = `${best.toFixed(2)}rem`;
}

function updateCardDisplay() {
    const root = pagesContainer || document;
    const isFullImg = state.imgHeight === 100;
    const isNoImg = state.imgHeight === 0;
    const isTextTop = state.textPosition === 'top';
    const presetCfg = CARD_STYLE_PRESETS[state.cardPreset] || CARD_STYLE_PRESETS.classic;
    const gapMm = presetCfg.cardGap;
    const cardStyle = presetCfg.cardStyle;
    const cardRadius = presetCfg.cardRadius;
    const cardTheme = presetCfg.cardTheme;
    const fontFamilyCss = FONT_FAMILY_MAP[state.fontFamily] || FONT_FAMILY_MAP.fredoka;
    const fontCase = state.fontCase || 'uppercase';
    const fontWeight = state.fontBold === false ? '400' : '700';
    const fontStyle = state.fontItalic ? 'italic' : 'normal';
    const lineHeight = String(state.lineHeight ?? 1.1);
    const showLabels = state.showLabels !== false;
    const divider = state.textDivider || 'none';
    const writingLines = state.writingLines || 'none';

    root.querySelectorAll(".a4-page").forEach((page) => {
        page.style.gap = gapMm > 0 ? `${gapMm}mm` : '0px';
        page.style.padding = gapMm > 0 ? `${gapMm}mm` : '0px';
    });

    root.querySelectorAll(".image-container").forEach((c) => {
        c.style.height = `${state.imgHeight}%`;
        c.style.display = isNoImg ? "none" : "flex";
    });

    root.querySelectorAll(".text-container").forEach((c) => {
        c.style.height = `${100 - state.imgHeight}%`;
        c.style.display = isFullImg ? "none" : "flex";
        c.classList.remove("wlines-single", "wlines-ruled");
        if (writingLines === 'single') c.classList.add("wlines-single");
        if (writingLines === 'ruled') c.classList.add("wlines-ruled");

        c.style.borderTop = "none";
        c.style.borderBottom = "none";
        if (divider !== 'none' && !isNoImg && !isFullImg) {
            const borderRule = `1.5px ${divider} rgba(30, 41, 59, 0.35)`;
            if (isTextTop) {
                c.style.borderBottom = borderRule;
            } else {
                c.style.borderTop = borderRule;
            }
        }
    });

    root.querySelectorAll(".card-label-input").forEach((lbl) => {
        lbl.style.display = showLabels ? "" : "none";
    });

    const textEls = root.querySelectorAll("[contenteditable]:not(.card-label-input)");
    textEls.forEach((t) => {
        t.style.textAlign = state.textAlign || "center";
        t.style.fontFamily = fontFamilyCss;
        t.style.textTransform = fontCase;
        t.style.fontWeight = fontWeight;
        t.style.fontStyle = fontStyle;
        t.style.lineHeight = lineHeight;
        if (!state.autoFit) {
            t.style.fontSize = `${state.fontSize}rem`;
        }
    });

    root.querySelectorAll(".brutalist-card").forEach((card, idx) => {
        card.classList.remove("card-style-minimal", "card-style-outlined", "card-style-brutalist", "card-style-dashed");
        card.classList.add(`card-style-${cardStyle}`);
        card.style.flexDirection = isTextTop ? "column-reverse" : "column";
        card.style.borderRadius = cardRadius;
        card.style.backgroundColor = cardTheme === 'rainbow'
            ? RAINBOW_CARD_COLORS[idx % RAINBOW_CARD_COLORS.length]
            : cardTheme;
        card.style.padding = (isFullImg || isNoImg)
            ? (cardStyle === 'minimal' ? "0" : "6px")
            : "10px";
    });

    // Printable paper outline — always dark ink even when UI is in dark mode
    root.querySelectorAll(".image-preview").forEach((img) => {
        img.classList.remove("cover");
        img.classList.add("contain");
        img.style.padding = isFullImg ? "0" : "4px";
        if (state.pictureOutline === 'thick') {
            img.style.border = "4px solid #1e293b";
            img.style.borderRadius = "8px";
        } else if (state.pictureOutline === 'thin') {
            img.style.border = "2px solid #1e293b";
            img.style.borderRadius = "8px";
        } else {
            img.style.border = "none";
            img.style.borderRadius = "0";
        }
    });

    // Run auto-fit in a separate pass after all style writes to avoid layout thrashing
    if (state.autoFit && !isFullImg) {
        textEls.forEach(autoFitText);
    }

    updateWorkspaceStats();
}

function setTextAlign(align, shouldSave = true) {
    state.textAlign = align;
    setActiveGroup('align', ['left', 'center', 'right', 'justify'], align);
    updateCardDisplay();
    if (shouldSave) saveState();
}

function setPictureOutline(style, shouldSave = true) {
    state.pictureOutline = style;
    setActiveGroup('outline', ['none', 'thin', 'thick'], style);
    updateCardDisplay();
    if (shouldSave) saveState();
}

function setOrientation(type, shouldSave = true) {
    state.orientation = type;
    const isP = type === "portrait";
    const btnP = document.getElementById("btnPortrait");
    const btnL = document.getElementById("btnLandscape");
    const qBtnP = document.getElementById("qBtnPortrait");
    const qBtnL = document.getElementById("qBtnLandscape");
    if (btnP) btnP.classList.toggle("active", isP);
    if (btnL) btnL.classList.toggle("active", !isP);
    if (qBtnP) qBtnP.classList.toggle("active", isP);
    if (qBtnL) qBtnL.classList.toggle("active", !isP);

    (pagesContainer || document).querySelectorAll(".a4-page").forEach((page) => {
        page.classList.remove("a4-portrait", "a4-landscape");
        page.classList.add(`a4-${type}`);
    });

    printStyle.innerHTML = `@page { size: A4 ${type}; margin: 0; }`;
    if (currentZoomMode === "fit" && typeof applyPreviewZoom === "function") applyPreviewZoom();
    if (shouldSave) saveState();
}

function handleCustomGrid() {
    const cols = Math.max(1, Math.min(10, parseInt(inputCols.value) || 1));
    const rows = Math.max(1, Math.min(10, parseInt(inputRows.value) || 1));
    state.gridCols = cols;
    state.gridRows = rows;
    syncGridControls();
    changeGrid(cols, rows);
}

function syncFromPreset() {
    if (!gridSelect.value) return;
    const [cols, rows] = gridSelect.value.split(",").map(Number);
    state.gridCols = cols;
    state.gridRows = rows;
    syncGridControls();
    changeGrid(cols, rows);
}

function removeImage(pageIndex, cardIndex) {
    const uid = `${pageIndex}-${cardIndex}`;
    const img = document.getElementById(`img-${uid}`);
    const icon = document.getElementById(`icon-${uid}`);
    const delBtn = document.getElementById(`del-${uid}`);

    if (img) {
        delete img.dataset.original;
        img.dataset.removed = "1";
        img.src = "";
        img.classList.add("hidden");
    }
    if (icon) icon.classList.remove("hidden");
    if (delBtn) delBtn.classList.add("hidden");
    saveState();
}

// --- Rendering ---

function createPageControlBtn(colorClasses, iconName, label, onClick) {
    const btn = document.createElement("button");
    btn.className = `${colorClasses} border-2 border-ink px-3 py-1.5 rounded-lg font-heading font-bold text-[11px] shadow-neo-sm hover:scale-105 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all flex items-center gap-1.5`;
    btn.innerHTML = `<i data-lucide="${iconName}" class="w-3.5 h-3.5"></i> ${label}`;
    btn.onclick = onClick;
    return btn;
}

function renderAllPages(shouldSave = true) {
    isRenderingPages = true;
    try {
        const frag = document.createDocumentFragment();
        state.pages.forEach((pageData, pageIndex) => {
            frag.appendChild(renderSinglePage(pageIndex, pageData));
        });
        pagesContainer.replaceChildren(frag);

        setOrientation(state.orientation, false);
        updateCardDisplay(); // Applies fonts, sizes, visibility
        if (typeof applyPreviewZoom === "function") applyPreviewZoom();
        if (window.lucide) lucide.createIcons({ root: pagesContainer });
    } finally {
        isRenderingPages = false;
    }

    if (shouldSave) saveState();
}

function renderSinglePage(pageIndex, pageData) {
    const cols = state.gridCols;
    const rows = state.gridRows;

    const wrapper = document.createElement("div");
    wrapper.className = "page-wrapper no-break-inside";

    // --- Page Controls Header ---
    const headerDiv = document.createElement("div");
    headerDiv.className =
        "absolute -top-10 left-0 w-full flex justify-between items-end no-print pb-2";

    const pageLabel = document.createElement("div");
    pageLabel.className =
        "font-heading font-bold text-ink-muted text-sm uppercase tracking-widest";
    pageLabel.innerText = `Page ${pageIndex + 1}`;
    headerDiv.appendChild(pageLabel);

    const controlsDiv = document.createElement("div");
    controlsDiv.className = "flex gap-2";
    controlsDiv.appendChild(createPageControlBtn("bg-blue text-on-blue", "image", "SAVE PNG", () => savePageAsImage(pageIndex, wrapper)));
    controlsDiv.appendChild(createPageControlBtn("bg-green text-on-green", "copy", "DUPLICATE", () => duplicatePage(pageIndex)));
    controlsDiv.appendChild(createPageControlBtn("bg-orange text-on-orange", "shuffle", "SHUFFLE", () => shufflePage(pageIndex)));
    if (state.pages.length > 1) {
        controlsDiv.appendChild(createPageControlBtn("bg-pink text-on-pink", "trash-2", "DELETE PAGE", () => deletePage(pageIndex)));
    }

    headerDiv.appendChild(controlsDiv);
    wrapper.appendChild(headerDiv);

    // --- The Actual Page ---
    const a4Page = document.createElement("div");
    a4Page.className = `a4-page a4-${state.orientation}`;
    a4Page.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    a4Page.style.gridTemplateRows = `repeat(${rows}, 1fr)`;

    const totalCardsPerPage = cols * rows;

    for (let i = 0; i < totalCardsPerPage; i++) {
        const card = document.createElement("div");
        card.className = "brutalist-card group";

        const savedCard =
            pageData && pageData[i]
                ? pageData[i]
                : { text: "", img: "", label: "" };
        const uid = `${pageIndex}-${i}`;

        // --- Card Contents ---

        // 1. Label Input (Top Left)
        const labelInput = document.createElement("div");
        labelInput.className = "card-label-input";
        labelInput.contentEditable = true;
        labelInput.innerText = savedCard.label || "";
        labelInput.onblur = () => saveState();
        labelInput.onkeydown = (e) => e.stopPropagation(); // Allow typing without triggering global hotkeys

        // 2. Remove Image Button
        const delBtn = document.createElement("button");
        delBtn.id = `del-${uid}`;
        delBtn.className = `no-print absolute top-2 right-2 bg-pink text-on-pink rounded-md p-1 border-2 border-line shadow-sm z-50 hover:scale-110 transition-transform ${savedCard.img ? "" : "hidden"}`;
        delBtn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4"><path d="M18 6L6 18M6 6l12 12"/></svg>`;
        delBtn.onclick = (e) => {
            e.stopPropagation();
            removeImage(pageIndex, i);
        };

        // 3. Image Container
        const imgContainer = document.createElement("div");
        imgContainer.className = "image-container cursor-pointer";
        // Click to upload
        imgContainer.onclick = (e) => {
            if (
                e.target.tagName !== "INPUT" &&
                e.target.tagName !== "BUTTON"
            ) {
                document.getElementById(`file-${uid}`).click();
            }
        };

        const img = document.createElement("img");
        img.className = `image-preview ${savedCard.img ? "" : "hidden"}`;
        img.id = `img-${uid}`;
        if (savedCard.img) {
            img.dataset.original = savedCard.img; // Store original URL/ID to prevent saveState wiping it
            delete img.dataset.removed;
            resolveCardImage(savedCard.img).then(url => {
                if (url) img.src = url;
            });
        }

        const icon = document.createElement("div");
        icon.className = `no-print opacity-20 group-hover:opacity-100 transition-opacity duration-200 ${savedCard.img ? "hidden" : ""}`;
        icon.id = `icon-${uid}`;
        icon.innerHTML = `<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>`;

        // 4. Text Container
        const textContainer = document.createElement("div");
        textContainer.className = "text-container";
        const text = document.createElement("div");
        text.contentEditable = true;
        text.className = "outline-none card-text-input";
        text.innerText = savedCard.text || "";
        text.onfocus = () => {
            lastFocusedCard = { pageIndex, cardIndex: i };
        };
        text.oninput = () => {
            if (state.autoFit) autoFitText(text);
            updateWorkspaceStats();
        };
        text.onblur = () => saveState();
        card.addEventListener("mousedown", () => {
            lastFocusedCard = { pageIndex, cardIndex: i };
        });

        // PASTE SANITIZATION
        text.addEventListener("paste", (e) => {
            e.preventDefault();
            const textContent = (
                e.clipboardData || window.clipboardData
            ).getData("text");
            document.execCommand("insertText", false, textContent);
        });

        // 5. Hidden File Input
        const fileInput = document.createElement("input");
        fileInput.type = "file";
        fileInput.id = `file-${uid}`;
        fileInput.className = "hidden";
        fileInput.accept = "image/*";
        fileInput.onchange = (e) =>
            handleFileSelect(e.target.files[0], uid, pageIndex);

        // --- Drag and Drop Handlers ---
        card.addEventListener("dragover", (e) => {
            e.preventDefault();
            e.stopPropagation();
            card.classList.add("drag-over");
            card.style.opacity = "0.7";
        });

        card.addEventListener("dragleave", (e) => {
            e.preventDefault();
            e.stopPropagation();
            card.classList.remove("drag-over");
            card.style.opacity = "1";
        });

        card.addEventListener("drop", async (e) => {
            e.preventDefault();
            e.stopPropagation();
            card.classList.remove("drag-over");
            card.style.opacity = "1";
            const traySrc = e.dataTransfer.getData("text/klasskit-img") || e.dataTransfer.getData("text/cardmaker-img");
            if (traySrc) {
                await setCardImageDirect(pageIndex, i, traySrc);
                return;
            }
            const file = e.dataTransfer.files[0];
            if (file && file.type.startsWith("image/")) {
                handleFileSelect(file, uid, pageIndex);
            }
        });

        // Assemble Card
        imgContainer.append(img, icon);
        textContainer.append(text);
        card.append(
            labelInput,
            delBtn,
            imgContainer,
            textContainer,
            fileInput,
        );
        a4Page.appendChild(card);
    }

    renderPageGuides(a4Page, cols, rows);

    wrapper.appendChild(a4Page);
    return wrapper;
}

function renderPageGuides(a4Page, cols, rows) {
    a4Page.querySelectorAll('.guide-line, .crop-mark').forEach((el) => el.remove());

    const guideStyle = state.guideStyle || 'dashed';
    if (guideStyle === 'none') return;

    const frag = document.createDocumentFragment();
    if (guideStyle === 'crops') {
        for (let c = 1; c < cols; c++) {
            for (let r = 1; r < rows; r++) {
                const mark = document.createElement("div");
                mark.className = "crop-mark";
                mark.style.left = `${(c / cols) * 100}%`;
                mark.style.top = `${(r / rows) * 100}%`;
                mark.style.color = 'rgba(30, 41, 59, 0.55)';
                frag.appendChild(mark);
            }
        }
        a4Page.appendChild(frag);
        return;
    }

    for (let i = 1; i < cols; i++) {
        const line = document.createElement("div");
        line.className = "guide-line guide-v";
        line.style.left = `${(i / cols) * 100}%`;
        line.style.borderRightWidth = '0.75pt';
        line.style.borderRightStyle = guideStyle;
        line.style.borderRightColor = 'rgba(30, 41, 59, 0.38)';
        frag.appendChild(line);
    }
    for (let i = 1; i < rows; i++) {
        const line = document.createElement("div");
        line.className = "guide-line guide-h";
        line.style.top = `${(i / rows) * 100}%`;
        line.style.borderBottomWidth = '0.75pt';
        line.style.borderBottomStyle = guideStyle;
        line.style.borderBottomColor = 'rgba(30, 41, 59, 0.38)';
        frag.appendChild(line);
    }
    a4Page.appendChild(frag);
}

function refreshAllPageGuides() {
    const cols = state.gridCols || 3;
    const rows = state.gridRows || 3;
    document.querySelectorAll('.a4-page').forEach((a4Page) => {
        renderPageGuides(a4Page, cols, rows);
    });
}

async function setCardImageDirect(pageIndex, cardIndex, imgSource) {
    const uid = `${pageIndex}-${cardIndex}`;
    const img = document.getElementById(`img-${uid}`);
    const icon = document.getElementById(`icon-${uid}`);
    const delBtn = document.getElementById(`del-${uid}`);
    if (!img) return;

    const resolvedUrl = await resolveCardImage(imgSource);
    img.dataset.original = imgSource;
    delete img.dataset.removed;
    img.src = resolvedUrl || imgSource;
    img.classList.remove("hidden");
    if (icon) icon.classList.add("hidden");
    if (delBtn) delBtn.classList.remove("hidden");

    img.classList.remove("cover");
    img.classList.add("contain");
    img.style.padding = state.imgHeight === 100 ? "0" : "4px";
    saveState();
}

async function handleFileSelect(file, uid, pageIndex) {
    if (!file) return;

    const img = document.getElementById(`img-${uid}`);
    const icon = document.getElementById(`icon-${uid}`);
    const delBtn = document.getElementById(`del-${uid}`);

    try {
        const imgSource = await storeImageFile(file);
        await ensureInImageTray(imgSource, file.name || "");
        const resolvedUrl = await resolveCardImage(imgSource);

        img.dataset.original = imgSource;
        delete img.dataset.removed;
        img.src = resolvedUrl || imgSource;
        img.classList.remove("hidden");
        if (icon) icon.classList.add("hidden");
        if (delBtn) delBtn.classList.remove("hidden");

        // Check if full image mode is on, if so, update object fit
        img.classList.remove("cover");
        img.classList.add("contain");
        img.style.padding = state.imgHeight === 100 ? "0" : "4px";

        const fileInput = document.getElementById(`file-${uid}`);
        if (fileInput) fileInput.value = "";

        saveState();
        await renderImageTray();
    } catch (e) {
        console.error("Image upload failed", e);
        showToast("Image upload failed", "error");
    }
}

async function resetTool() {
    const confirmed = await showConfirm(
        "Clear Workspace",
        "Clear everything? This will delete all cards and pages."
    );

    if (confirmed) {
        lastFocusedCard = null;
        cmSetsLib?.detachActiveSet();
        // Reset state to defaults with a fresh ID
        state = createDefaultState({ sortMode: state.sortMode || 'recent' });

        // Update IndexedDB
        await dbPut('cardMakerState', state);

        // Update UI
        syncAllDesignUI();
        renderAllPages(false);
        syncQuickInputFromState();
        await renderImageTray();

        cmSetsLib?.markDirty();
        cmSetsLib?.syncNow();
        showToast("Workspace cleared", "success");

        // Scroll to top
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
}

async function exportToPNG() {
    const wrappers = document.querySelectorAll(".page-wrapper");
    if (wrappers.length === 0) {
        showToast("No pages to export!", "warning");
        return;
    }

    try {
        for (let i = 0; i < wrappers.length; i++) {
            const wrapper = wrappers[i];
            const page = wrapper.querySelector(".a4-page");
            if (!page) continue;
            await exportPageElementToPng(page, wrapper, `card_maker_page_${i + 1}.png`);
        }
    } catch (error) {
        console.error("Error exporting PNG:", error);
        showToast("Oops! Something went wrong while saving.", "error");
    } finally {
        applyPreviewZoom();
    }
}

// --- Preview Zoom (Chromebook QoL) ---
let currentZoomMode = localStorage.getItem("cardmaker_zoom") || "1";

function setPreviewZoom(mode) {
    currentZoomMode = String(mode);
    localStorage.setItem("cardmaker_zoom", currentZoomMode);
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

window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
        if (document.querySelector(".kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open")) return;
        if (typeof closeBulkTextModal === "function") closeBulkTextModal();
    }
});

// --- Picture Bank (Per-Set Image Container in IndexedDB) & Right Panel ---

function syncImagePoolFromPages() {
    if (!Array.isArray(state.imagePool)) state.imagePool = [];
    const existing = new Set(state.imagePool.map(item => item?.src).filter(Boolean));
    (Array.isArray(state.pages) ? state.pages : []).forEach(page => {
        (Array.isArray(page) ? page : []).forEach(card => {
            if (card?.img && !existing.has(card.img)) {
                existing.add(card.img);
                state.imagePool.push({
                    id: `tray_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
                    src: card.img,
                    name: card.text || '',
                    createdAt: Date.now()
                });
            }
        });
    });
}

let cardPictureBank = null;

async function ensureInImageTray(src, name = '') {
    if (!src) return;
    if (!Array.isArray(state.imagePool)) state.imagePool = [];
    if (state.imagePool.some(item => item.src === src)) return;
    state.imagePool.push({
        id: `tray_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        src,
        name,
        createdAt: Date.now()
    });
}

async function renderImageTray() {
    if (cardPictureBank) {
        await cardPictureBank.render();
    }
}

async function assignTrayImageToCard(imgSource) {
    saveState();
    const cardsPerPage = state.gridCols * state.gridRows;

    // Prefer the last-focused card if it is on a valid page
    if (lastFocusedCard) {
        const { pageIndex, cardIndex } = lastFocusedCard;
        if (state.pages[pageIndex]) {
            while (state.pages[pageIndex].length <= cardIndex) {
                state.pages[pageIndex].push({ text: '', img: '', label: '' });
            }
            await setCardImageDirect(pageIndex, cardIndex, imgSource);
            showToast(`Placed picture on Page ${pageIndex + 1}, Card ${cardIndex + 1}`, 'success');
            return;
        }
    }

    // Otherwise find the first card slot without an image
    for (let p = 0; p < state.pages.length; p++) {
        const page = state.pages[p];
        for (let c = 0; c < cardsPerPage; c++) {
            if (!page[c]) page[c] = { text: '', img: '', label: '' };
            if (!page[c].img) {
                await setCardImageDirect(p, c, imgSource);
                showToast(`Placed picture on Page ${p + 1}, Card ${c + 1}`, 'success');
                return;
            }
        }
    }

    // All existing pages have images — keep the workspace on its current pages
    // and leave the picture in the Picture Bank for manual placement.
    showToast('All picture slots are full. Add a page or use "Add Many Pictures" to place the rest.', 'info');
}

async function applyTrayImagesToCards() {
    const pool = Array.isArray(state.imagePool) ? state.imagePool : [];
    if (pool.length === 0) {
        showToast('Picture Bank is empty', 'warning');
        return;
    }
    saveState();
    const cardsPerPage = state.gridCols * state.gridRows;
    let imgIdx = 0;

    for (let p = 0; p < state.pages.length && imgIdx < pool.length; p++) {
        const page = state.pages[p];
        for (let c = 0; c < cardsPerPage && imgIdx < pool.length; c++) {
            if (!page[c]) page[c] = { text: '', img: '', label: '' };
            if (!page[c].img) {
                page[c].img = pool[imgIdx].src;
                imgIdx++;
            }
        }
    }

    // Remaining pictures stay in the Picture Bank — no extra pages are
    // created automatically. The user can add a page or bulk-import instead.
    renderAllPages();
    if (imgIdx < pool.length) {
        showToast(`Filled ${imgIdx} of ${pool.length} pictures. The rest stay in the Picture Bank — add a page or use "Add Many Pictures".`, 'info');
    } else {
        showToast(`Applied ${pool.length} picture${pool.length > 1 ? 's' : ''} to cards`, 'success');
    }
}

function applyRightPanelUI() {
    const panel = document.getElementById('right-panel');
    const toggleBtn = document.getElementById('right-toggle-btn');
    if (!panel) return;

    const isMobile = window.innerWidth <= 1024;
    if (isMobile) {
        panel.classList.remove('collapsed');
        panel.classList.toggle('mobile-open', rightPanelOpen);
    } else {
        panel.classList.remove('mobile-open');
        panel.classList.toggle('collapsed', !rightPanelOpen);
    }

    if (toggleBtn) {
        const iconName = rightPanelOpen ? 'panel-right-close' : 'panel-right-open';
        toggleBtn.innerHTML = `<i data-lucide="${iconName}" class="w-5 h-5"></i>`;
        lucide.createIcons({ root: toggleBtn });
    }
}

function toggleRightPanel() {
    rightPanelOpen = !rightPanelOpen;
    localStorage.setItem('cardmaker_right_panel', rightPanelOpen ? 'open' : 'closed');
    applyRightPanelUI();
    if (currentZoomMode === 'fit') {
        setTimeout(applyPreviewZoom, 320);
    }
}

function initImageTrayEvents() {
    const slot = document.getElementById('picture-bank-slot');
    if (!slot || !window.KlassKitPictureBank) return;

    cardPictureBank = window.KlassKitPictureBank.mount(slot, {
        toolId: 'card_maker',
        title: 'Picture Bank',
        hint: 'Click a thumb to place on card (or drag onto any card)',
        countId: 'image-tray-count',
        listId: 'image-tray-list',
        confirm: (t, m) => showConfirm(t, m),
        getSetId: () => state.id,
        getPool: () => state.imagePool,
        setPool: (next) => {
            state.imagePool = next;
        },
        storeFile: (file) => storeImageFile(file),
        resolveSrc: (src) => resolveCardImage(src),
        onAssign: (src) => assignTrayImageToCard(src),
        onAutoFill: () => applyTrayImagesToCards(),
        onRemoveSrc: (removedSrc) => {
            saveState();
            state.pages = state.pages.map(page =>
                page.map(card => (card?.img === removedSrc ? { ...card, img: '' } : card))
            );
            renderAllPages();
        },
        onClearAll: () => {
            saveState();
            state.pages = state.pages.map(page =>
                page.map(card => (card?.img ? { ...card, img: '' } : card))
            );
            renderAllPages();
        },
        onChange: () => saveState(),
        onToast: (msg, type) => showToast(msg, type),
        dragMimeTypes: ['text/klasskit-img', 'text/cardmaker-img']
    });
}

// --- Init ---
let resizeRafId = 0;

window.onload = async () => {
    await requireAuth();
    initTheme();
    if (window.innerWidth <= 1024) rightPanelOpen = false;
    applyRightPanelUI();
    initImageTrayEvents();

    const quickInput = document.getElementById("quickCardInput");
    if (quickInput) {
        quickInput.addEventListener("input", scheduleQuickCardSync);
    }

    await loadState();
    setMode(currentMode, false);
    applyPreviewZoom();
    initCardBulkImport();
};
window.onresize = () => {
    if (resizeRafId) return;
    resizeRafId = requestAnimationFrame(() => {
        resizeRafId = 0;
        applyRightPanelUI();
        if (currentZoomMode === "fit") applyPreviewZoom();
        if (state.autoFit && pagesContainer) {
            pagesContainer
                .querySelectorAll("[contenteditable]:not(.card-label-input)")
                .forEach(autoFitText);
        }
    });
};
