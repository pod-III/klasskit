// ==================== BROADCAST CHANNEL ====================
const BROADCAST_CHANNEL = 'speedy-slides-sync';
const IS_PLAYER_WINDOW = new URLSearchParams(location.search).has('player') || new URLSearchParams(location.search).has('sv');
const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(BROADCAST_CHANNEL) : null;

let _broadcastThrottle = null;
let _lastBroadcastTime = 0;
let _assetCacheSent = new Set();

function broadcastState(options = {}) {
    if (!bc || IS_PLAYER_WINDOW) return; // Host-only guard

    const now = performance.now();
    const minInterval = options.immediate ? 0 : 16; // 60fps cap

    if (_broadcastThrottle) clearTimeout(_broadcastThrottle);

    const doBroadcast = () => {
        _lastBroadcastTime = performance.now();
        _performBroadcast(options);
    };

    const elapsed = now - _lastBroadcastTime;
    if (elapsed >= minInterval) {
        doBroadcast();
    } else {
        _broadcastThrottle = setTimeout(doBroadcast, minInterval - elapsed);
    }
}

function _performBroadcast(options = {}) {
    if (!bc || IS_PLAYER_WINDOW || typeof app === 'undefined') return;

    const presenting = app.isPresenting();
    const activeDeck = (presenting && app.deck && app.deck.length) ? app.deck : app.buildSlides();

    // Delta-optimize slide payloads: omit image src if already sent, never leak teacher notes
    const slidesPayload = activeDeck.map((s, idx) => {
        const key = `${idx}:${s.src || ''}`;
        const hasSrc = Boolean(s.src);
        const isNew = hasSrc && !_assetCacheSent.has(key);
        if (isNew) _assetCacheSent.add(key);
        return {
            type: s.type || 'text',
            front: s.front || '',
            back: s.back || '',
            frontLines: Array.isArray(s.frontLines) ? s.frontLines : undefined,
            backLines: Array.isArray(s.backLines) ? s.backLines : undefined,
            caption: s.caption || '',
            srcKey: hasSrc ? key : undefined,
            src: isNew ? s.src : undefined
        };
    });

    bc.postMessage({
        type: 'state-update',
        presenting,
        slides: slidesPayload,
        currentIndex: app.currentIndex || 0,
        slideDirection: app.slideDirection || 'next',
        visibleLineCount: app.visibleLineCount || 1,
        isRevealed: Boolean(app.isRevealed),
        isBlurred: Boolean(app.isBlurred),
        isBlackout: Boolean(app.isBlackout),
        isComplete: Boolean(app.isComplete),
        imageFullscreen: Boolean(app.imageFullscreen),
        imageFitMode: app.imageFitMode || 'contain',
        settings: {
            theme: app.settings.theme,
            textCase: app.settings.textCase,
            transition: app.settings.transition,
            fontFamily: app.settings.fontFamily,
            fontScale: app.settings.fontScale,
            multiLineStyle: app.settings.multiLineStyle,
            multiLineReveal: app.settings.multiLineReveal,
            textAlign: app.settings.textAlign
        }
    });
}

function broadcastFullState() {
    _assetCacheSent.clear();
    broadcastState({ immediate: true });
}

// Broadcast Window receiver
if (bc && IS_PLAYER_WINDOW) {
    window._playerSlideSrcCache = new Map();

    bc.onmessage = async ({ data }) => {
        if (!data || data.type !== 'state-update') return;

        if (window._playerRetryInterval) {
            clearInterval(window._playerRetryInterval);
            window._playerRetryInterval = null;
        }
        window._playerLoadingEl?.remove();
        window._playerLoadingEl = null;

        if (data.settings && typeof data.settings === 'object') {
            app.settings = sanitizeSettings({ ...app.settings, ...data.settings });
        }

        const srcCache = window._playerSlideSrcCache;
        const incomingDeck = Array.isArray(data.slides) ? data.slides.map((s) => {
            if (s.srcKey && s.src) {
                srcCache.set(s.srcKey, s.src);
            }
            const resolvedRef = s.src || (s.srcKey ? srcCache.get(s.srcKey) : '') || '';
            return {
                type: s.type || 'text',
                front: s.front || '',
                back: s.back || '',
                frontLines: Array.isArray(s.frontLines) ? s.frontLines : undefined,
                backLines: Array.isArray(s.backLines) ? s.backLines : undefined,
                caption: s.caption || '',
                src: resolvedRef
            };
        }) : [];

        app.deck = incomingDeck;
        app.currentIndex = Math.max(0, Math.min(Number(data.currentIndex) || 0, Math.max(0, incomingDeck.length - 1)));
        app.slideDirection = data.slideDirection === 'prev' ? 'prev' : 'next';
        app.visibleLineCount = Math.max(1, Number(data.visibleLineCount) || 1);
        app.isRevealed = Boolean(data.isRevealed);
        app.isBlurred = Boolean(data.isBlurred);
        app.isBlackout = Boolean(data.isBlackout);
        app.isComplete = Boolean(data.isComplete);
        app.imageFullscreen = Boolean(data.imageFullscreen);
        app.imageFitMode = data.imageFitMode === 'cover' ? 'cover' : 'contain';

        const overlay = document.getElementById('presentation-mode');
        if (overlay) overlay.style.display = 'flex';

        const curtain = document.getElementById('blackout-overlay');
        if (curtain) {
            curtain.classList.toggle('hidden', !app.isBlackout);
            curtain.classList.toggle('flex', app.isBlackout);
        }

        if (app.deck.length > 0) {
            await app.renderSlide();
        }
    };
}

// Initialize Lucide Icons
function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
    }
}
refreshIcons();

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function renderRichText(str) {
    const escaped = escapeHtml(str);
    return escaped.replace(/\*\*([^*\n]+)\*\*/g, '<mark class="ss-mark">$1</mark>');
}

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    while (container.children.length >= 3) {
        container.firstElementChild.remove();
    }

    const toast = document.createElement('div');
    const colors = {
        info: 'bg-white dark:bg-slate-800 border-blue text-dark dark:text-white',
        success: 'bg-white dark:bg-slate-800 border-green text-green-700 dark:text-green-400',
        error: 'bg-white dark:bg-slate-800 border-pink text-pink-700 dark:text-pink-400'
    };
    const icon = {
        info: 'info',
        success: 'check-circle',
        error: 'alert-circle'
    }[type] || 'info';

    toast.className = `ss-toast flex items-center gap-2.5 px-4 py-3 rounded-2xl border-[3px] shadow-hard dark:shadow-hard-dark animate-pop-in pointer-events-auto ${colors[type] || colors.info}`;
    toast.innerHTML = `
        <i data-lucide="${icon}" class="w-4 h-4 shrink-0"></i>
        <span class="font-bold font-title text-xs sm:text-sm">${escapeHtml(message)}</span>
    `;

    container.appendChild(toast);
    refreshIcons();

    setTimeout(() => {
        toast.classList.add('opacity-0', 'translate-y-2', 'transition-all', 'duration-300');
        setTimeout(() => toast.remove(), 300);
    }, 2800);
}

// --- IndexedDB (PresentationDB v2 — shared with Presentation Maker & Media Manager) ---
const DB_NAME = 'PresentationDB';
const DB_VER = 2;
const STATE_STORE = 'game_state';
const SETS_STORE = 'slide_sets';
const IMG_STORE = 'images';

const DEFAULT_SETTINGS = {
    theme: 'vivid',          // vivid | chalkboard | paper | contrast
    textCase: 'original',    // original | upper | lower
    imageOrder: 'after',     // after | before | interleave | pair
    autoPlaySec: 0,          // 0 | 2 | 3 | 5 | 10
    transition: 'pop',       // pop | slide | flip | zoom | rise | drop | fade | instant
    fontFamily: 'fredoka',   // fredoka | nunito | mono
    loop: true,
    fontScale: 1,
    showAdvanced: false,     // false = Simple look, true = Options panel visible
    multiLineStyle: 'hero',  // hero | stacked | cards | contrast | bullets
    multiLineReveal: 'all',  // all | step
    textAlign: 'center'      // center | left
};

const VALID_SETTINGS_ENUMS = {
    theme: ['vivid', 'chalkboard', 'paper', 'contrast'],
    textCase: ['original', 'upper', 'lower'],
    imageOrder: ['after', 'before', 'interleave', 'pair'],
    transition: ['pop', 'slide', 'flip', 'zoom', 'rise', 'drop', 'fade', 'instant'],
    fontFamily: ['fredoka', 'nunito', 'mono'],
    multiLineStyle: ['hero', 'stacked', 'cards', 'contrast', 'bullets'],
    multiLineReveal: ['all', 'step'],
    textAlign: ['center', 'left']
};

function sanitizeSettings(raw) {
    const out = { ...DEFAULT_SETTINGS };
    if (!raw || typeof raw !== 'object') return out;
    for (const [k, allowed] of Object.entries(VALID_SETTINGS_ENUMS)) {
        if (typeof raw[k] === 'string' && allowed.includes(raw[k])) {
            out[k] = raw[k];
        }
    }
    if (typeof raw.loop === 'boolean') out.loop = raw.loop;
    if (typeof raw.showAdvanced === 'boolean') out.showAdvanced = raw.showAdvanced;
    if (Number.isFinite(Number(raw.autoPlaySec)) && Number(raw.autoPlaySec) >= 0) {
        out.autoPlaySec = Number(raw.autoPlaySec);
    }
    if (Number.isFinite(Number(raw.fontScale))) {
        out.fontScale = Math.max(0.7, Math.min(1.4, Number(raw.fontScale)));
    }
    return out;
}

const PACK_STYLE_MAP = {
    pink: {
        row: 'hover:border-pink hover:bg-pink/10',
        title: 'group-hover:text-pink',
        badge: 'bg-pink/15 text-pink border-pink/30'
    },
    green: {
        row: 'hover:border-green hover:bg-green/10',
        title: 'group-hover:text-green',
        badge: 'bg-green/15 text-green border-green/30'
    },
    blue: {
        row: 'hover:border-blue hover:bg-blue/10',
        title: 'group-hover:text-blue',
        badge: 'bg-blue/15 text-blue border-blue/30'
    },
    orange: {
        row: 'hover:border-orange hover:bg-orange/10',
        title: 'group-hover:text-orange',
        badge: 'bg-orange/15 text-orange border-orange/30'
    }
};

const STARTER_PACKS = [
    {
        id: 'vocab-multiline',
        name: 'Vocab Cards (| Multi-Line)',
        desc: 'Word | IPA | Example sentence',
        badge: 'Multi',
        color: 'pink',
        text: "Apple | /ˈæp.əl/ | I eat a red apple every day.\nElephant | /ˈel.ɪ.fənt/ | The elephant has a long trunk.\nLibrary | /ˈlaɪ.brər.i/ | Let's read quietly in the library.\nUmbrella | /ʌmˈbrel.ə/ | Bring an umbrella when it rains.\nBicycle | /ˈbaɪ.sɪ.kəl/ | She rides her bicycle to school."
    },
    {
        id: 'phonics-cvc',
        name: 'Phonics: CVC Words',
        desc: '10 short-vowel blending cards',
        badge: 'Phonics',
        color: 'green',
        text: 'cat\ndog\npig\nhat\nsun\nbed\ncup\nbox\nfox\nred'
    },
    {
        id: 'action-verbs',
        name: 'Action Verbs',
        desc: '10 high-energy TPR verbs',
        badge: 'Vocab',
        color: 'blue',
        text: 'run\njump\nswim\ndance\nclap\nsleep\nread\nwrite\nsing\nfly'
    },
    {
        id: 'irregular-verbs',
        name: 'Irregular Verbs (Q :: A)',
        desc: 'Base verb -> Past tense reveal',
        badge: 'Reveal',
        color: 'orange',
        text: 'go :: went\neat :: ate\nsee :: saw\ntake :: took\nmake :: made\ncome :: came\ngive :: gave\nwrite :: wrote\nbuy :: bought\nthink :: thought'
    },
    {
        id: 'daily-questions',
        name: 'Speaking Prompts (Q :: A)',
        desc: 'Warm-up questions + sentence frames',
        badge: 'Speaking',
        color: 'pink',
        text: "What's your name? :: My name is...\nHow old are you? :: I am ... years old.\nHow's the weather? :: It's sunny today!\nWhat's your favorite color? :: My favorite color is...\nWhat do you like to eat? :: I like eating..."
    }
];

let idb = null;

async function initDB() {
    if (idb) return idb;
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VER);
        req.onupgradeneeded = (e) => {
            const database = e.target.result;
            if (!database.objectStoreNames.contains(STATE_STORE)) database.createObjectStore(STATE_STORE);
            if (!database.objectStoreNames.contains(SETS_STORE)) database.createObjectStore(SETS_STORE, { keyPath: 'id', autoIncrement: true });
            if (!database.objectStoreNames.contains(IMG_STORE)) database.createObjectStore(IMG_STORE);
        };
        req.onsuccess = (e) => {
            idb = e.target.result;
            resolve(idb);
        };
        req.onerror = (e) => reject(e.target.error);
    });
}

async function getImg(key) {
    try {
        const database = await initDB();
        if (!database || !database.objectStoreNames.contains(IMG_STORE)) return null;
        return await new Promise((res) => {
            try {
                const r = database.transaction(IMG_STORE, 'readonly').objectStore(IMG_STORE).get(key);
                r.onsuccess = () => res(r.result);
                r.onerror = () => res(null);
            } catch (_) {
                res(null);
            }
        });
    } catch (e) {
        return null;
    }
}

async function putImg(key, blob) {
    try {
        const database = await initDB();
        if (!database || !database.objectStoreNames.contains(IMG_STORE)) return;
        await new Promise((res, rej) => {
            try {
                const tx = database.transaction(IMG_STORE, 'readwrite');
                tx.objectStore(IMG_STORE).put(blob, key);
                tx.oncomplete = () => res();
                tx.onerror = () => rej(tx.error);
            } catch (err) {
                rej(err);
            }
        });
    } catch (e) { }
}

async function deleteImg(key) {
    try {
        const database = await initDB();
        if (!database || !database.objectStoreNames.contains(IMG_STORE)) return;
        await new Promise((res) => {
            try {
                const tx = database.transaction(IMG_STORE, 'readwrite');
                tx.objectStore(IMG_STORE).delete(key);
                tx.oncomplete = () => res();
                tx.onerror = () => res();
            } catch (_) {
                res();
            }
        });
    } catch (e) { }
}

const blobCache = new Map();

async function resolveAndCache(src) {
    if (!src || typeof src !== 'string') return '';
    if (src.startsWith('data:image/') || src.startsWith('blob:')) return src;

    if (blobCache.has(src)) return blobCache.get(src);

    if (src.startsWith('klasskit-local:')) {
        const localBlob = await getImg(src);
        if (localBlob) {
            const bUrl = URL.createObjectURL(localBlob);
            blobCache.set(src, bUrl);
            return bUrl;
        }
        return '';
    }

    if (!src.includes('klasskit-media') && !src.startsWith('kkmedia://')) return src;

    const cachedBlob = await getImg(src);
    if (cachedBlob) {
        const bUrl = URL.createObjectURL(cachedBlob);
        blobCache.set(src, bUrl);
        return bUrl;
    }

    try {
        const signedUrl = await resolveMediaUrl(src);
        const resp = await fetch(signedUrl);
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const blob = await resp.blob();
        await putImg(src, blob);
        const bUrl = URL.createObjectURL(blob);
        blobCache.set(src, bUrl);
        return bUrl;
    } catch (e) {
        console.warn('Cloud image cache failed:', e);
        return src;
    }
}

// --- Standardized Sets Library & Cloud Persistence ---
const SS_WS_KEY = 'klasskit_speedy_slides_workspace_v1';
const SS_SETS_KEY = 'klasskit_speedy_slides_sets_v1';
const SS_CLOUD_KEY = 'speedy_slides_data';

let ssSetsLib = null;
let ssInitializing = true;

function markSsDirty() {
    if (!ssInitializing && ssSetsLib) {
        ssSetsLib.markDirty();
    }
}

async function dbGet(key) {
    try {
        const database = await initDB();
        if (!database || !database.objectStoreNames.contains(STATE_STORE)) return null;
        return await new Promise((res) => {
            try {
                const r = database.transaction(STATE_STORE, 'readonly').objectStore(STATE_STORE).get(key);
                r.onsuccess = () => res(r.result);
                r.onerror = () => res(null);
            } catch (_) {
                res(null);
            }
        });
    } catch (e) {
        return null;
    }
}

async function getAllLegacySets() {
    try {
        const database = await initDB();
        if (!database || !database.objectStoreNames.contains(SETS_STORE)) return [];
        return await new Promise((res) => {
            try {
                const r = database.transaction(SETS_STORE, 'readonly').objectStore(SETS_STORE).getAll();
                r.onsuccess = () => res(r.result || []);
                r.onerror = () => res([]);
            } catch (_) {
                res([]);
            }
        });
    } catch (e) {
        return [];
    }
}

// --- Safe Orphan Asset Cleanup ---
async function isImageReferencedAnywhere(src, { excludeSetId = null } = {}) {
    if (!src) return false;
    if (app.images.includes(src)) return true;
    const allSets = ssSetsLib ? ssSetsLib.getSets() : [];
    for (const s of allSets) {
        if (excludeSetId !== null && String(s.id) === String(excludeSetId)) continue;
        if (Array.isArray(s.images) && s.images.includes(src)) {
            return true;
        }
    }
    return false;
}

async function safeDeleteImageAsset(src, { excludeSetId = null } = {}) {
    if (!src) return;
    const stillUsed = await isImageReferencedAnywhere(src, { excludeSetId });
    if (stillUsed) return;

    if (src.includes('klasskit-media')) {
        await deleteMediaFromUrl(src).catch(e => console.warn('Cloud image delete skipped:', e));
    } else if (src.startsWith('klasskit-local:')) {
        await deleteImg(src);
    }

    if (blobCache.has(src)) {
        const cachedUrl = blobCache.get(src);
        if (cachedUrl && cachedUrl.startsWith('blob:')) {
            try { URL.revokeObjectURL(cachedUrl); } catch (_) { }
        }
        blobCache.delete(src);
    }
}

function filterCloudImages(images) {
    return (Array.isArray(images) ? images : []).filter(
        img => typeof img === 'string' && /^https?:\/\//i.test(img)
    );
}

function filterCloudCaptions(captions, validImages) {
    const out = {};
    if (!captions || typeof captions !== 'object') return out;
    const set = new Set(validImages);
    for (const [k, v] of Object.entries(captions)) {
        if (set.has(k) && typeof v === 'string' && v.trim()) {
            out[k] = v;
        }
    }
    return out;
}

function buildSpeedyWorkspaceSnapshot() {
    const text = document.getElementById('word-input')?.value || '';
    const images = [...app.images];
    const imageCaptions = app.collectActiveCaptions();
    return {
        text,
        images,
        imageCaptions,
        settings: { ...app.settings },
        updatedAt: Date.now()
    };
}

function applySpeedyWorkspaceData(data, ctx = {}) {
    if (!data || typeof data !== 'object') return;
    const prevInit = ssInitializing;
    ssInitializing = true;
    try {
        const textarea = document.getElementById('word-input');
        const nextText = typeof data.text === 'string' ? data.text : '';
        if (textarea) textarea.value = nextText;
        try { localStorage.setItem('kk_rapid_text', nextText); } catch (_) {}

        app.images = Array.isArray(data.images) ? [...data.images] : [];
        app.imageCaptions = (data.imageCaptions && typeof data.imageCaptions === 'object')
            ? { ...data.imageCaptions }
            : {};

        if (data.settings && typeof data.settings === 'object') {
            const localAdv = localStorage.getItem('speedy_show_advanced');
            app.settings = sanitizeSettings(data.settings);
            if (localAdv === 'true' || localAdv === 'false') {
                app.settings.showAdvanced = localAdv === 'true';
            }
            if (app.settings.autoPlaySec > 0) {
                app.lastAutoPlaySec = app.settings.autoPlaySec;
            }
            try { localStorage.setItem('speedy_settings_v1', JSON.stringify(app.settings)); } catch (_) {}
            app.applySettingsToUI();
        }

        app.updateImageUI();
        app.updateCount();
    } finally {
        ssInitializing = prevInit;
    }
}

function normalizeSpeedyLegacySet(s) {
    if (!s || typeof s !== 'object') return null;
    const title = String(s.title || s.name || 'Untitled Deck').trim() || 'Untitled Deck';
    const created = s.createdAt || s.created_at || s.updated || s.updatedAt || s.lastUsed || 1;
    const updated = s.updated || s.updatedAt || s.lastUsed || created;
    return {
        ...s,
        title,
        name: title,
        createdAt: created,
        updated,
        updatedAt: updated,
        text: typeof s.text === 'string' ? s.text : '',
        images: Array.isArray(s.images) ? [...s.images] : [],
        imageCaptions: (s.imageCaptions && typeof s.imageCaptions === 'object') ? { ...s.imageCaptions } : {},
        settings: s.settings && typeof s.settings === 'object' ? { ...s.settings } : undefined
    };
}

function initSpeedySetsLib() {
    if (ssSetsLib || !window.KlassKitSets) return ssSetsLib;
    ssSetsLib = window.KlassKitSets.create({
        id: 'speedy-slides-sets',
        appId: 'speedy_slides',
        title: 'Saved Slides',
        unitLabel: 'deck',
        unitLabelPlural: 'decks',
        untitledLabel: 'Untitled Deck',
        unsavedSessionLabel: 'Scratchpad',
        accentColor: 'orange',
        storageKey: SS_WS_KEY,
        libraryKey: SS_SETS_KEY,
        cloudToolKey: SS_CLOUD_KEY,
        useToolSetsTable: true,
        prepareCloudSet: (s) => {
            const sImgs = filterCloudImages(s?.images);
            return {
                ...s,
                name: s?.title || s?.name || 'Untitled Deck',
                title: s?.title || s?.name || 'Untitled Deck',
                text: s?.text || '',
                images: sImgs,
                imageCaptions: filterCloudCaptions(s?.imageCaptions, sImgs),
                settings: s?.settings && typeof s.settings === 'object' ? { ...s.settings } : undefined
            };
        },
        hydrateCloudSet: (s) => normalizeSpeedyLegacySet(s) || s,
        mountBar: '#sets-library-slot',
        inlineLibrary: true,
        enableCtrlS: false,
        getWorkspace: buildSpeedyWorkspaceSnapshot,
        applyWorkspace: applySpeedyWorkspaceData,
        isWorkspacePristine: (ws) => !ws || (!String(ws.text || '').trim() && (!Array.isArray(ws.images) || ws.images.length === 0)),
        serializeSet: (ws, title) => ({
            text: typeof ws.text === 'string' ? ws.text : '',
            images: Array.isArray(ws.images) ? [...ws.images] : [],
            imageCaptions: (ws.imageCaptions && typeof ws.imageCaptions === 'object') ? { ...ws.imageCaptions } : {},
            settings: ws.settings && typeof ws.settings === 'object' ? { ...ws.settings } : { ...app.settings }
        }),
        deserializeSet: (rec) => ({
            text: typeof rec.text === 'string' ? rec.text : '',
            images: Array.isArray(rec.images) ? [...rec.images] : [],
            imageCaptions: (rec.imageCaptions && typeof rec.imageCaptions === 'object') ? { ...rec.imageCaptions } : {},
            settings: rec.settings && typeof rec.settings === 'object' ? { ...rec.settings } : undefined
        }),
        getSetMeta: (s) => {
            const textItems = s.text ? String(s.text).split(/[;\n]+/).filter(w => w.trim()).length : 0;
            const imgItems = Array.isArray(s.images) ? s.images.length : 0;
            const total = textItems + imgItems;
            return `${total} slide${total !== 1 ? 's' : ''}${imgItems > 0 ? ` (${imgItems} img)` : ''}`;
        },
        createBlankWorkspace: async () => {
            const prevInit = ssInitializing;
            ssInitializing = true;
            try {
                app.cancelPendingTextSave();
                const oldImages = [...app.images];
                const textarea = document.getElementById('word-input');
                if (textarea) textarea.value = '';
                try { localStorage.removeItem('kk_rapid_text'); } catch (_) {}
                app.images = [];
                for (const src of oldImages) {
                    delete app.imageCaptions[src];
                }
                for (const src of oldImages) {
                    await safeDeleteImageAsset(src);
                }
                app.updateImageUI();
                app.updateCount();
            } finally {
                ssInitializing = prevInit;
            }
        },
        legacyImport: async () => {
            const migratedKey = 'klasskit_speedy_slides_legacy_migrated_v1';
            try {
                if (localStorage.getItem(migratedKey) === '1') {
                    return { sets: [], activeId: null, workspace: null };
                }
            } catch (_) {}
            const [legacySets, dbText, dbImages, dbCaptions, dbSettings, savedActiveId] = await Promise.all([
                getAllLegacySets(),
                dbGet('presentationText'),
                dbGet('presentationImages'),
                dbGet('presentationImageCaptions'),
                dbGet('presentationSettings'),
                dbGet('activeSetId')
            ]);
            try { localStorage.setItem(migratedKey, '1'); } catch (_) {}
            const sets = Array.isArray(legacySets)
                ? legacySets.map(normalizeSpeedyLegacySet).filter(Boolean)
                : [];
            const hasLegacyWs = (typeof dbText === 'string' && dbText !== '')
                || (Array.isArray(dbImages) && dbImages.length > 0)
                || (dbSettings && typeof dbSettings === 'object');
            return {
                sets,
                activeId: savedActiveId ?? null,
                workspace: hasLegacyWs ? {
                    text: typeof dbText === 'string' ? dbText : '',
                    images: Array.isArray(dbImages) ? dbImages : [],
                    imageCaptions: (dbCaptions && typeof dbCaptions === 'object') ? dbCaptions : {},
                    settings: (dbSettings && typeof dbSettings === 'object') ? dbSettings : undefined
                } : null
            };
        },
        buildCloudPayload: ({ workspace, sets, meta, deletedIds, useToolSetsTable }) => {
            const cleanImages = filterCloudImages(workspace?.images);
            const cleanCaptions = filterCloudCaptions(workspace?.imageCaptions, cleanImages);
            const basePayload = {
                text: workspace?.text || '',
                images: cleanImages,
                imageCaptions: cleanCaptions,
                settings: workspace?.settings || app.settings,
                updatedAt: workspace?.updatedAt || Date.now(),
                workspace: {
                    ...workspace,
                    images: cleanImages,
                    imageCaptions: cleanCaptions
                },
                meta,
                deletedIds
            };
            if (useToolSetsTable) {
                return basePayload;
            }
            const cleanSets = (Array.isArray(sets) ? sets : []).map(s => {
                const sImgs = filterCloudImages(s.images);
                return {
                    ...s,
                    name: s.title || s.name || 'Untitled Deck',
                    title: s.title || s.name || 'Untitled Deck',
                    text: s.text || '',
                    images: sImgs,
                    imageCaptions: filterCloudCaptions(s.imageCaptions, sImgs),
                    settings: s.settings && typeof s.settings === 'object' ? { ...s.settings } : undefined
                };
            });
            return {
                ...basePayload,
                sets: cleanSets
            };
        },
        parseCloudPayload: (cloudRaw) => {
            if (!cloudRaw || typeof cloudRaw !== 'object') return {};
            const workspace = cloudRaw.workspace && typeof cloudRaw.workspace === 'object'
                ? cloudRaw.workspace
                : ((typeof cloudRaw.text === 'string' || Array.isArray(cloudRaw.images) || cloudRaw.settings)
                    ? {
                        text: typeof cloudRaw.text === 'string' ? cloudRaw.text : '',
                        images: Array.isArray(cloudRaw.images) ? cloudRaw.images : [],
                        imageCaptions: (cloudRaw.imageCaptions && typeof cloudRaw.imageCaptions === 'object') ? cloudRaw.imageCaptions : {},
                        settings: cloudRaw.settings,
                        updatedAt: cloudRaw.updatedAt || 0
                    }
                    : null);
            const sets = Array.isArray(cloudRaw.sets)
                ? cloudRaw.sets.map(normalizeSpeedyLegacySet).filter(Boolean)
                : undefined;
            return {
                workspace,
                sets,
                meta: cloudRaw.meta || null,
                deletedIds: cloudRaw.deletedIds || {}
            };
        },
        onToast: (msg, type) => showToast(msg, type)
    });
    return ssSetsLib;
}

const app = {
    deck: [],
    images: [],
    imageCaptions: {},
    activeSetId: null,
    settings: { ...DEFAULT_SETTINGS },

    // Stage runtime state
    currentIndex: 0,
    slideDirection: 'next',
    visibleLineCount: 1,
    isRevealed: false,
    isBlurred: false,
    isBlackout: false,
    isGridOpen: false,
    isComplete: false,
    isLaserOn: false,
    isDrawMode: false,
    isWhiteboardOn: false,
    isFocusBandOn: false,
    focusBandCenterPct: 50,
    focusBandHeightPct: 26,
    isNoteOpen: false,
    isTimerOpen: false,
    timerDurationSec: 30,
    timerRemainingSec: 30,
    timerInterval: null,
    timerRunning: false,
    penColor: '#f43f5e',
    penSize: 4,
    drawTool: 'pen',         // pen | highlighter | eraser
    konvaStage: null,
    konvaBgLayer: null,
    konvaDrawLayer: null,
    konvaStrokes: [],
    currentKonvaLine: null,
    isDrawingNow: false,
    lastPointerX: null,
    lastPointerY: null,
    slideFlags: {},          // { [slideIndex]: 'review' | 'known' }
    imageFullscreen: false,
    imageFitMode: 'contain',
    colors: ['var(--color-pink)', 'var(--color-orange)', 'var(--color-green)', 'var(--color-blue)'],
    themeOrder: ['vivid', 'chalkboard', 'paper', 'contrast'],
    multiLineStyleOrder: ['hero', 'stacked', 'cards', 'contrast', 'bullets'],
    autoPlaySpeeds: [0, 2, 3, 5, 10],
    lastAutoPlaySec: 3,

    // Timers & tokens
    stripTimer: null,
    stripRenderToken: 0,
    slideRenderToken: 0,
    imageUiToken: 0,
    imageManagerToken: 0,
    stageGridToken: 0,
    setsRenderToken: 0,
    textSaveTimer: null,
    captionSaveTimer: null,
    autoPlayTimer: null,
    autoPlayStartedAt: 0,
    dockIdleTimer: null,
    stageToastTimer: null,
    touchStartX: null,
    touchStartY: null,

    async init() {
        ssInitializing = true;
        this.renderStarterPacksMenu();

        // Fast sync of saved settings & Simple/Options toggle from localStorage before library init
        try {
            const rawLsSettings = localStorage.getItem('speedy_settings_v1');
            if (rawLsSettings) {
                const parsedLs = JSON.parse(rawLsSettings);
                if (parsedLs && typeof parsedLs === 'object') {
                    this.settings = sanitizeSettings(parsedLs);
                }
            }
        } catch (_) {}
        const localAdv = localStorage.getItem('speedy_show_advanced');
        if (localAdv === 'true' || localAdv === 'false') {
            this.settings.showAdvanced = localAdv === 'true';
        }
        this.applySettingsToUI();

        initSpeedySetsLib();
        const boot = ssSetsLib ? ssSetsLib.initLocal() : { workspace: null };

        if (boot && boot.workspace) {
            applySpeedyWorkspaceData(boot.workspace, { source: 'local' });
        } else {
            const textarea = document.getElementById('word-input');
            const savedLs = localStorage.getItem('kk_rapid_text');
            if (savedLs && textarea) {
                textarea.value = savedLs;
            }
        }

        if (ssSetsLib) {
            await ssSetsLib.runLegacyImport();
            ssSetsLib.renderBar();
        }

        this.updateImageUI();
        this.updateCount();

        this.bindEvents();
        ssInitializing = false;

        // Initial cloud hydration
        if (ssSetsLib) {
            await ssSetsLib.syncFromCloud();
        }
    },

    bindEvents() {
        const textarea = document.getElementById('word-input');
        const stage = document.getElementById('presentation-mode');
        const dropzone = document.getElementById('editor-dropzone');
        const dropOverlay = document.getElementById('drop-overlay');

        // Typing auto-save (debounced LocalStorage + cloud, instant strip update)
        textarea.addEventListener('input', (e) => {
            const val = e.target.value;
            localStorage.setItem('kk_rapid_text', val);
            this.updateCount();
            this.scheduleTextPersist(val);
        });

        // Flush pending writes on unload
        window.addEventListener('beforeunload', () => {
            this.flushPendingTextSave({ sync: false });
        });

        // Global Paste (Ctrl+V images anywhere in editor)
        window.addEventListener('paste', (e) => {
            if (this.isPresenting()) return;
            const universalModal = document.getElementById('universalInputModal');
            const shortcutsModal = document.getElementById('shortcuts-modal');
            if ((universalModal && !universalModal.classList.contains('hidden')) ||
                (shortcutsModal && !shortcutsModal.classList.contains('hidden'))) {
                return;
            }
            const items = e.clipboardData?.items;
            if (!items) return;
            const imageFiles = [];
            for (const item of items) {
                if (item.kind === 'file' && item.type.startsWith('image/')) {
                    const f = item.getAsFile();
                    if (f) imageFiles.push(f);
                }
            }
            if (imageFiles.length > 0) {
                e.preventDefault();
                this.addImageFiles(imageFiles);
            }
        });

        // Drag & Drop images onto editor or image upload area
        const dropTargets = [dropzone, document.getElementById('image-upload-area')].filter(Boolean);
        let dragCounter = 0;

        dropTargets.forEach((target) => {
            target.addEventListener('dragenter', (e) => {
                if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
                e.preventDefault();
                dragCounter++;
                if (dropOverlay) {
                    dropOverlay.classList.remove('hidden');
                    dropOverlay.classList.add('flex');
                }
            });
            target.addEventListener('dragover', (e) => {
                if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = 'copy';
            });
            target.addEventListener('dragleave', () => {
                dragCounter = Math.max(0, dragCounter - 1);
                if (dragCounter === 0 && dropOverlay) {
                    dropOverlay.classList.add('hidden');
                    dropOverlay.classList.remove('flex');
                }
            });
            target.addEventListener('drop', (e) => {
                e.preventDefault();
                dragCounter = 0;
                if (dropOverlay) {
                    dropOverlay.classList.add('hidden');
                    dropOverlay.classList.remove('flex');
                }
                const files = e.dataTransfer?.files;
                if (files && files.length > 0) {
                    this.addImageFiles(files);
                }
            });
        });

        window.addEventListener('dragend', () => {
            dragCounter = 0;
            if (dropOverlay) {
                dropOverlay.classList.add('hidden');
                dropOverlay.classList.remove('flex');
            }
        });

        // Close starter packs dropdown when clicking outside
        document.addEventListener('click', (e) => {
            const wrap = document.getElementById('starter-packs-wrap');
            const menu = document.getElementById('starter-packs-menu');
            const btn = document.getElementById('starter-packs-btn');
            if (menu && !menu.classList.contains('hidden') && wrap && !wrap.contains(e.target)) {
                menu.classList.add('hidden');
                if (btn) btn.setAttribute('aria-expanded', 'false');
            }
        });

        // Presentation Click to Advance
        stage.addEventListener('click', (e) => {
            if (this.isDrawMode || e.target.closest('button') || e.target.closest('#stage-dock') || e.target.closest('#draw-toolbar') || e.target.closest('#stage-grid-overlay') || e.target.closest('#deck-complete-card')) {
                return;
            }
            this.resetDockIdle();
            this.advanceSlide();
        });

        // Presentation Touch Swipe Support
        stage.addEventListener('touchstart', (e) => {
            if (this.isDrawMode || e.target.closest('#stage-grid-overlay') || e.target.closest('#stage-dock') || e.target.closest('#draw-toolbar') || e.target.closest('#deck-complete-card')) {
                this.touchStartX = null;
                this.touchStartY = null;
                return;
            }
            if (e.touches && e.touches.length === 1) {
                this.touchStartX = e.touches[0].clientX;
                this.touchStartY = e.touches[0].clientY;
            }
        }, { passive: true });

        stage.addEventListener('touchend', (e) => {
            if (this.touchStartX === null || !e.changedTouches || !e.changedTouches.length) return;
            const dx = e.changedTouches[0].clientX - this.touchStartX;
            const dy = e.changedTouches[0].clientY - this.touchStartY;
            this.touchStartX = null;
            this.touchStartY = null;
            if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.2) {
                if (dx < 0) this.advanceSlide();
                else this.prevSlide();
            }
        }, { passive: true });

        // Dock Idle Awakening & Accurate Global Laser Pointer Tracking
        stage.addEventListener('mousemove', () => this.resetDockIdle());
        stage.addEventListener('pointerdown', (e) => {
            this.resetDockIdle();
            this.lastPointerX = e.clientX;
            this.lastPointerY = e.clientY;
            if (this.isLaserOn && this.isPresenting()) {
                this.moveLaserDot(e.clientX, e.clientY);
            }
        });
        window.addEventListener('pointermove', (e) => {
            this.lastPointerX = e.clientX;
            this.lastPointerY = e.clientY;
            if (this.isLaserOn && this.isPresenting()) {
                this.moveLaserDot(e.clientX, e.clientY);
            }
        }, { passive: true });
        document.documentElement.addEventListener('mouseleave', () => {
            if (this.isLaserOn) {
                document.getElementById('stage-laser-dot')?.classList.add('hidden');
            }
        });
        window.addEventListener('resize', () => {
            if (this.konvaStage && (this.isDrawMode || this.isWhiteboardOn)) {
                this.resizeKonvaStage();
            }
        });

        // Focus Band Drag
        this.bindFocusBandEvents();

        // Refit text on window resize or fullscreen toggle
        let resizeTimer = null;
        const onViewportChange = () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                if (this.isPresenting() && !this.isComplete) {
                    this.fitCurrentSlideText();
                }
            }, 80);
        };
        window.addEventListener('resize', onViewportChange);
        document.addEventListener('fullscreenchange', onViewportChange);

        // Global Keyboard Handler
        window.addEventListener('keydown', (e) => this.handleKeyDown(e));
    },

    handleKeyDown(e) {
        if (document.querySelector('.kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open')) {
            return;
        }
        if (e.target && e.target.closest && e.target.closest('.kk-sets-root, .kk-sets-modal-overlay, .kk-sets-confirm-overlay, .kk-sets-drawer-overlay')) {
            return;
        }
        const shortcutsModal = document.getElementById('shortcuts-modal');
        const imgManagerModal = document.getElementById('image-manager-modal');
        const universalModal = document.getElementById('universalInputModal');
        const isShortcutsOpen = shortcutsModal && !shortcutsModal.classList.contains('hidden');
        const isImgManagerOpen = imgManagerModal && !imgManagerModal.classList.contains('hidden');
        const isUniversalModalOpen = universalModal && !universalModal.classList.contains('hidden');

        if (isUniversalModalOpen) return;

        if (isShortcutsOpen) {
            if (e.key === 'Escape' || e.key === '?') {
                e.preventDefault();
                this.closeShortcutsModal();
            }
            return;
        }

        if (isImgManagerOpen) {
            if (e.key === 'Escape') {
                e.preventDefault();
                this.closeImageManager();
            }
            return;
        }

        if (!this.isPresenting() && e.key === 'Escape') {
            const packMenu = document.getElementById('starter-packs-menu');
            const packBtn = document.getElementById('starter-packs-btn');
            if (packMenu && !packMenu.classList.contains('hidden')) {
                e.preventDefault();
                packMenu.classList.add('hidden');
                if (packBtn) packBtn.setAttribute('aria-expanded', 'false');
                return;
            }
        }

        if (this.isPresenting()) {
            this.resetDockIdle();
            if (e.ctrlKey || e.metaKey || e.altKey) return;

            const key = e.key;
            const lower = key.toLowerCase();

            if (key === 'Escape') {
                e.preventDefault();
                if (this.isGridOpen) {
                    this.toggleOverviewGrid(false);
                } else if (this.isBlackout) {
                    this.toggleBlackout(false);
                } else if (this.isWhiteboardOn) {
                    this.toggleWhiteboard(false);
                } else if (this.isDrawMode) {
                    this.toggleDrawMode(false);
                } else if (this.isFocusBandOn) {
                    this.toggleFocusBand(false);
                } else {
                    this.stopPresentation();
                }
                return;
            }

            if (this.isGridOpen) {
                if (lower === 'g') {
                    e.preventDefault();
                    this.toggleOverviewGrid(false);
                }
                return;
            }

            if (this.isBlackout) {
                if (lower === 'b' || key === ' ' || key === 'ArrowRight' || key === 'Enter') {
                    e.preventDefault();
                    this.toggleBlackout(false);
                }
                return;
            }

            if (this.isComplete) {
                if (key === 'ArrowLeft' || key === 'PageUp' || key === 'Backspace') {
                    e.preventDefault();
                    this.prevSlide();
                } else if (lower === 'g') {
                    e.preventDefault();
                    this.toggleOverviewGrid();
                } else if (lower === 'r') {
                    e.preventDefault();
                    this.restartDeck(true);
                } else if (key === '?') {
                    e.preventDefault();
                    this.openShortcutsModal();
                }
                return;
            }

            if (key === 'ArrowRight' || key === ' ' || key === 'Enter' || key === 'PageDown') {
                e.preventDefault();
                this.advanceSlide();
            } else if (key === 'ArrowLeft' || key === 'PageUp' || key === 'Backspace') {
                e.preventDefault();
                this.prevSlide();
            } else if (key === 'Home') {
                e.preventDefault();
                this.jumpToStageSlide(0);
            } else if (key === 'End') {
                e.preventDefault();
                this.jumpToStageSlide(this.deck.length - 1);
            } else if (lower === 'b') {
                e.preventDefault();
                this.toggleBlackout();
            } else if (lower === 'g') {
                e.preventDefault();
                this.toggleOverviewGrid();
            } else if (lower === 'p') {
                e.preventDefault();
                this.toggleAutoPlay(e);
            } else if (lower === 'w') {
                e.preventDefault();
                this.toggleTimerWidget();
            } else if (lower === 'c') {
                e.preventDefault();
                this.toggleFocusBand();
            } else if (lower === 'x') {
                e.preventDefault();
                this.toggleWhiteboard();
            } else if (lower === 'n') {
                e.preventDefault();
                this.toggleSlideNote();
            } else if (lower === 'a') {
                e.preventDefault();
                this.revealAllOnSlide();
            } else if (this.isFocusBandOn && (key === 'ArrowUp' || key === 'ArrowDown')) {
                e.preventDefault();
                this.nudgeFocusBand(key === 'ArrowUp' ? -5 : 5);
            } else if (lower === 'h') {
                e.preventDefault();
                this.toggleBlur();
            } else if (lower === 'r') {
                e.preventDefault();
                this.shuffleLiveDeck();
            } else if (lower === 't') {
                e.preventDefault();
                this.cycleStageTheme();
            } else if (lower === 'm') {
                e.preventDefault();
                this.cycleMultiLineStyle();
            } else if (lower === 'f') {
                e.preventDefault();
                this.toggleImageFullscreen();
            } else if (lower === 'l') {
                e.preventDefault();
                this.toggleLaser();
            } else if (lower === 'd') {
                e.preventDefault();
                this.toggleDrawMode();
            } else if (lower === 'e') {
                e.preventDefault();
                this.openQuickEditSlide();
            } else if (lower === 'u') {
                e.preventDefault();
                this.toggleSlideFlag('review');
            } else if (lower === 'k') {
                e.preventDefault();
                this.toggleSlideFlag('known');
            } else if (key === '+' || key === '=') {
                e.preventDefault();
                this.adjustFontScale(0.1);
            } else if (key === '-' || key === '_') {
                e.preventDefault();
                this.adjustFontScale(-0.1);
            } else if (key === '?') {
                e.preventDefault();
                this.openShortcutsModal();
            }
            return;
        }

        // Editor Shortcuts
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            this.startPresentation(false);
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
            e.preventDefault();
            this.saveCurrentSet();
        }
    },

    isPresenting() {
        const overlay = document.getElementById('presentation-mode');
        return Boolean(overlay && overlay.style.display === 'flex');
    },

    scheduleTextPersist(val) {
        clearTimeout(this.textSaveTimer);
        this.textSaveTimer = setTimeout(() => {
            this.textSaveTimer = null;
            markSsDirty();
        }, 280);
    },

    cancelPendingTextSave() {
        clearTimeout(this.textSaveTimer);
        this.textSaveTimer = null;
        clearTimeout(this.captionSaveTimer);
        this.captionSaveTimer = null;
    },

    async flushPendingTextSave({ sync = true } = {}) {
        const hadTextTimer = Boolean(this.textSaveTimer);
        const hadCaptionTimer = Boolean(this.captionSaveTimer);
        if (!hadTextTimer && !hadCaptionTimer) return;

        clearTimeout(this.textSaveTimer);
        this.textSaveTimer = null;
        clearTimeout(this.captionSaveTimer);
        this.captionSaveTimer = null;

        if (hadTextTimer) {
            const val = document.getElementById('word-input')?.value || '';
            try { localStorage.setItem('kk_rapid_text', val); } catch (_) {}
        }
        if (sync) {
            markSsDirty();
            if (ssSetsLib) ssSetsLib.flush();
        }
    },

    toggleDarkMode() {
        const isDark = document.documentElement.classList.toggle('dark');
        localStorage.setItem('theme_speedy-slides', isDark ? 'dark' : 'light');
    },

    // --- Settings Controls ---
    toggleAdvancedSettings() {
        this.settings.showAdvanced = !this.settings.showAdvanced;
        localStorage.setItem('speedy_show_advanced', String(this.settings.showAdvanced));
        this.applySettingsToUI();
        this.persistSettings();
    },

    hasCustomSettings() {
        return (
            this.settings.theme !== DEFAULT_SETTINGS.theme ||
            this.settings.textCase !== DEFAULT_SETTINGS.textCase ||
            this.settings.imageOrder !== DEFAULT_SETTINGS.imageOrder ||
            this.settings.autoPlaySec !== DEFAULT_SETTINGS.autoPlaySec ||
            this.settings.transition !== DEFAULT_SETTINGS.transition ||
            this.settings.fontFamily !== DEFAULT_SETTINGS.fontFamily ||
            this.settings.loop !== DEFAULT_SETTINGS.loop ||
            this.settings.multiLineStyle !== DEFAULT_SETTINGS.multiLineStyle ||
            this.settings.multiLineReveal !== DEFAULT_SETTINGS.multiLineReveal ||
            this.settings.textAlign !== DEFAULT_SETTINGS.textAlign
        );
    },

    resetSettings() {
        const keepAdv = this.settings.showAdvanced;
        this.settings = { ...DEFAULT_SETTINGS, showAdvanced: keepAdv };
        this.applySettingsToUI();
        this.persistSettings();
        this.updateCount();
        showToast('Presentation options reset to default', 'info');
    },

    setSetting(key, value) {
        this.settings[key] = value;
        if (key === 'autoPlaySec' && value > 0) {
            this.lastAutoPlaySec = value;
        }
        this.applySettingsToUI();
        this.persistSettings();

        if (
            key === 'imageOrder' ||
            key === 'textCase' ||
            key === 'theme' ||
            key === 'multiLineStyle' ||
            key === 'multiLineReveal' ||
            key === 'textAlign'
        ) {
            this.updateCount();
        }
        if (this.isPresenting()) {
            this.renderSlide();
        }
        broadcastState({ immediate: true });
    },

    toggleSetting(key) {
        this.setSetting(key, !this.settings[key]);
    },

    persistSettings() {
        try { localStorage.setItem('speedy_settings_v1', JSON.stringify(this.settings)); } catch (_) {}
        markSsDirty();
    },

    applySettingsToUI() {
        const showAdv = Boolean(this.settings.showAdvanced);
        const advPanel = document.getElementById('advanced-settings-panel');
        const toolsBar = document.getElementById('editor-tools-bar');
        const toggleBtn = document.getElementById('toggle-advanced-btn');
        const toggleLabel = document.getElementById('toggle-advanced-label');
        const customDot = document.getElementById('custom-settings-dot');

        if (advPanel) {
            advPanel.classList.toggle('hidden', !showAdv);
            advPanel.classList.toggle('flex', showAdv);
        }
        if (toolsBar) {
            toolsBar.classList.toggle('hidden', !showAdv);
            toolsBar.classList.toggle('flex', showAdv);
        }
        if (toggleBtn) {
            toggleBtn.setAttribute('aria-expanded', showAdv ? 'true' : 'false');
            toggleBtn.classList.toggle('btn-pill-active', showAdv);
        }
        if (toggleLabel) {
            toggleLabel.textContent = showAdv ? 'Simple' : 'Options';
        }
        if (customDot) {
            customDot.classList.toggle('hidden', showAdv || !this.hasCustomSettings());
        }

        // Theme pills
        document.querySelectorAll('[data-theme-opt]').forEach(btn => {
            const active = btn.getAttribute('data-theme-opt') === this.settings.theme;
            btn.classList.toggle('btn-pill-active', active);
        });

        // Case pills
        document.querySelectorAll('[data-case-opt]').forEach(btn => {
            const active = btn.getAttribute('data-case-opt') === this.settings.textCase;
            btn.classList.toggle('btn-pill-active-pink', active);
        });

        // Multi-line style pills
        document.querySelectorAll('[data-mline-opt]').forEach(btn => {
            const active = btn.getAttribute('data-mline-opt') === this.settings.multiLineStyle;
            btn.classList.toggle('btn-pill-active-pink', active);
        });

        // Multi-line reveal build pills
        document.querySelectorAll('[data-mreveal-opt]').forEach(btn => {
            const active = btn.getAttribute('data-mreveal-opt') === this.settings.multiLineReveal;
            btn.classList.toggle('btn-pill-active-orange', active);
        });

        // Multi-line alignment pills
        document.querySelectorAll('[data-align-opt]').forEach(btn => {
            const active = btn.getAttribute('data-align-opt') === this.settings.textAlign;
            btn.classList.toggle('btn-pill-active', active);
        });

        // Dropdowns
        const imgOrderSel = document.getElementById('setting-image-order');
        if (imgOrderSel) imgOrderSel.value = this.settings.imageOrder;

        const autoPlaySel = document.getElementById('setting-autoplay');
        if (autoPlaySel) autoPlaySel.value = String(this.settings.autoPlaySec);

        const transSel = document.getElementById('setting-transition');
        if (transSel) transSel.value = this.settings.transition;

        const fontSel = document.getElementById('setting-font');
        if (fontSel) fontSel.value = this.settings.fontFamily || 'fredoka';

        // Loop toggle
        const loopBtn = document.getElementById('setting-loop-btn');
        if (loopBtn) loopBtn.classList.toggle('btn-pill-active-green', Boolean(this.settings.loop));

        this.updateStageDockUI();
    },

    // --- Starter Packs ---
    renderStarterPacksMenu() {
        const list = document.getElementById('starter-packs-list');
        if (!list) return;
        list.innerHTML = STARTER_PACKS.map(pack => {
            const st = PACK_STYLE_MAP[pack.color] || PACK_STYLE_MAP.pink;
            return `
            <button type="button" onclick="app.loadStarterPack('${escapeHtml(pack.id)}')"
                class="w-full text-left p-2 rounded-xl border-2 border-dark/15 dark:border-slate-700 ${st.row} transition-all flex items-center justify-between gap-2 group">
                <div class="min-w-0">
                    <div class="font-title font-bold text-xs text-dark dark:text-white truncate ${st.title}">
                        ${escapeHtml(pack.name)}
                    </div>
                    <div class="text-[10px] font-semibold text-dark/55 dark:text-white/55 truncate">
                        ${escapeHtml(pack.desc)}
                    </div>
                </div>
                <span class="px-1.5 py-0.5 rounded-md ${st.badge} text-[9px] font-title font-bold uppercase shrink-0 border">
                    ${escapeHtml(pack.badge)}
                </span>
            </button>
        `;
        }).join('');
    },

    toggleStarterPacks(event) {
        if (event) event.stopPropagation();
        const menu = document.getElementById('starter-packs-menu');
        const btn = document.getElementById('starter-packs-btn');
        if (!menu) return;
        const willOpen = menu.classList.contains('hidden');
        menu.classList.toggle('hidden', !willOpen);
        if (btn) btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    },

    async loadStarterPack(packId) {
        const pack = STARTER_PACKS.find(p => p.id === packId);
        if (!pack) return;
        this.toggleStarterPacks();

        const textarea = document.getElementById('word-input');
        if (textarea.value.trim() && textarea.value.trim() !== pack.text.trim()) {
            const confirmed = await showConfirmModal(
                `Replace current editor text with "${pack.name}"?`,
                {
                    title: 'Load Starter Pack?',
                    confirmText: 'Load Pack',
                    cancelText: 'Keep Current',
                    icon: 'sparkles',
                    iconColor: 'orange'
                }
            );
            if (!confirmed) return;
        }

        // Detach active set before loading starter pack so saved deck remains untouched
        if (ssSetsLib && ssSetsLib.getActiveId() !== null) {
            await this.flushPendingTextSave({ sync: false });
            ssSetsLib.detachActiveSet();
        } else {
            this.cancelPendingTextSave();
        }

        textarea.value = pack.text;
        localStorage.setItem('kk_rapid_text', pack.text);
        markSsDirty();
        this.updateCount();
        showToast(`Loaded "${pack.name}"`, 'success');
    },

    // --- Parsing & Slide Building ---
    parseInput() {
        const raw = document.getElementById('word-input')?.value || '';
        if (!raw.trim()) return [];
        return raw.split(/[;\n]+/)
            .map(w => w.trim())
            .filter(w => w.length > 0);
    },

    parseLine(rawLine) {
        let contentRaw = rawLine;
        let note = '';
        // Split optional teacher note after " //" (keep URLs like https:// safe)
        const noteMatch = contentRaw.match(/\s\/\/\s*(.*)$/);
        if (noteMatch) {
            note = noteMatch[1].trim();
            contentRaw = contentRaw.slice(0, noteMatch.index).trim();
        }

        let frontRaw = contentRaw;
        let backRaw = '';
        if (contentRaw.includes('::')) {
            const idx = contentRaw.indexOf('::');
            const candidateFront = contentRaw.slice(0, idx).trim();
            const candidateBack = contentRaw.slice(idx + 2).trim();
            if (candidateFront) {
                frontRaw = candidateFront;
                backRaw = candidateBack;
            }
        }

        const splitPipe = (str) => str
            .split('|')
            .map(s => s.trim())
            .filter(s => s.length > 0);

        const frontLines = splitPipe(frontRaw);
        const backLines = backRaw ? splitPipe(backRaw) : [];

        return {
            frontLines: frontLines.length > 0 ? frontLines : [contentRaw.trim() || rawLine.trim()],
            backLines,
            front: frontLines.join(' | ') || contentRaw.trim() || rawLine.trim(),
            back: backLines.join(' | '),
            note,
            raw: rawLine
        };
    },

    formatCase(str) {
        if (!str) return '';
        if (this.settings.textCase === 'upper') return str.toUpperCase();
        if (this.settings.textCase === 'lower') return str.toLowerCase();
        return str;
    },

    buildSlides() {
        const textLines = this.parseInput().map(line => {
            const parsed = this.parseLine(line);
            return {
                type: 'text',
                front: parsed.front,
                back: parsed.back,
                frontLines: parsed.frontLines,
                backLines: parsed.backLines,
                note: parsed.note
            };
        });

        const imgItems = this.images.map((src, idx) => ({
            type: 'image',
            src,
            imageIndex: idx,
            caption: this.imageCaptions[src] || ''
        }));

        const order = this.settings.imageOrder;

        if (order === 'before') {
            return [...imgItems, ...textLines];
        }

        if (order === 'interleave') {
            const out = [];
            const max = Math.max(textLines.length, imgItems.length);
            for (let i = 0; i < max; i++) {
                if (i < textLines.length) out.push(textLines[i]);
                if (i < imgItems.length) out.push(imgItems[i]);
            }
            return out;
        }

        if (order === 'pair') {
            const out = [];
            const max = Math.max(textLines.length, imgItems.length);
            for (let i = 0; i < max; i++) {
                const t = textLines[i];
                const im = imgItems[i];
                if (t && im) {
                    out.push({
                        type: 'pair',
                        front: t.front,
                        back: t.back,
                        frontLines: t.frontLines,
                        backLines: t.backLines,
                        note: t.note,
                        src: im.src,
                        imageIndex: im.imageIndex,
                        caption: im.caption
                    });
                } else if (t) {
                    out.push(t);
                } else if (im) {
                    out.push(im);
                }
            }
            return out;
        }

        return [...textLines, ...imgItems];
    },

    // --- Text Utility Toolbar ---
    insertMultiLineExample() {
        const textarea = document.getElementById('word-input');
        if (!textarea) return;
        const example = 'Apple | /ˈæp.əl/ | A crunchy red fruit';
        const cur = textarea.value.trim();
        textarea.value = cur ? `${cur}\n${example}` : example;
        textarea.focus();
        textarea.setSelectionRange(textarea.value.length, textarea.value.length);
        localStorage.setItem('kk_rapid_text', textarea.value);
        this.updateCount();
        this.scheduleTextPersist(textarea.value);
        showToast('Added multi-line slide — separate lines with |', 'info');
    },

    insertRevealExample() {
        this.insertMultiLineExample();
    },

    insertQAExample() {
        const textarea = document.getElementById('word-input');
        if (!textarea) return;
        const example = 'go :: went';
        const cur = textarea.value.trim();
        textarea.value = cur ? `${cur}\n${example}` : example;
        textarea.focus();
        textarea.setSelectionRange(textarea.value.length, textarea.value.length);
        localStorage.setItem('kk_rapid_text', textarea.value);
        this.updateCount();
        this.scheduleTextPersist(textarea.value);
        showToast('Added Q :: A reveal card — tap or press Space to reveal', 'info');
    },

    insertHighlightExample() {
        const textarea = document.getElementById('word-input');
        if (!textarea) return;
        const example = 'I **went** to school yesterday.';
        const cur = textarea.value.trim();
        textarea.value = cur ? `${cur}\n${example}` : example;
        textarea.focus();
        textarea.setSelectionRange(textarea.value.length, textarea.value.length);
        localStorage.setItem('kk_rapid_text', textarea.value);
        this.updateCount();
        this.scheduleTextPersist(textarea.value);
        showToast('Added **highlight** slide — wrap key words in **stars**', 'info');
    },

    cleanText() {
        const textarea = document.getElementById('word-input');
        if (!textarea) return;
        const items = this.parseInput();
        if (items.length === 0) {
            showToast('Nothing to clean', 'info');
            return;
        }
        const seen = new Set();
        const cleaned = [];
        for (const item of items) {
            if (!seen.has(item)) {
                seen.add(item);
                cleaned.push(item);
            }
        }
        const removed = items.length - cleaned.length;
        textarea.value = cleaned.join('\n');
        localStorage.setItem('kk_rapid_text', textarea.value);
        this.updateCount();
        this.scheduleTextPersist(textarea.value);
        showToast(
            removed > 0
                ? `Cleaned! Removed ${removed} duplicate${removed > 1 ? 's' : ''}`
                : `Formatted ${cleaned.length} slides cleanly`,
            'success'
        );
    },

    sortLines() {
        const textarea = document.getElementById('word-input');
        if (!textarea) return;
        const items = this.parseInput();
        if (items.length < 2) return;
        items.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
        textarea.value = items.join('\n');
        localStorage.setItem('kk_rapid_text', textarea.value);
        this.updateCount();
        this.scheduleTextPersist(textarea.value);
        showToast(`Sorted ${items.length} slides A-Z`, 'success');
    },

    shuffleLines() {
        const textarea = document.getElementById('word-input');
        if (!textarea) return;
        const items = this.parseInput();
        if (items.length < 2) return;
        this.shuffleArray(items);
        textarea.value = items.join('\n');
        localStorage.setItem('kk_rapid_text', textarea.value);
        this.updateCount();
        this.scheduleTextPersist(textarea.value);
        showToast('Shuffled slides in editor', 'info');
    },

    async importTextFile(event) {
        const file = event.target.files?.[0];
        if (!file) return;
        const textarea = document.getElementById('word-input');
        try {
            const content = await file.text();
            const lines = content.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
            if (lines.length === 0) {
                showToast('File has no text lines', 'error');
                event.target.value = '';
                return;
            }
            if (textarea.value.trim()) {
                const replace = await showConfirmModal(
                    `Replace current editor text with ${lines.length} imported lines?`,
                    {
                        title: 'Import Text File?',
                        confirmText: 'Replace',
                        cancelText: 'Cancel',
                        icon: 'file-up',
                        iconColor: 'green'
                    }
                );
                if (!replace) {
                    event.target.value = '';
                    return;
                }
            }
            textarea.value = lines.join('\n');
            localStorage.setItem('kk_rapid_text', textarea.value);
            this.updateCount();
            this.scheduleTextPersist(textarea.value);
            showToast(`Imported ${lines.length} slides`, 'success');
        } catch (err) {
            console.error('Import failed:', err);
            showToast('Failed to read text file', 'error');
        } finally {
            event.target.value = '';
        }
    },

    exportTextFile() {
        const lines = this.parseInput();
        if (lines.length === 0) {
            showToast('Add some text lines first!', 'error');
            return;
        }
        const activeTitle = ssSetsLib ? ssSetsLib.getActiveTitle() : '';
        const nameVal = (activeTitle && activeTitle !== 'Untitled Deck') ? activeTitle : 'speedy-slides';
        const safeName = nameVal.toLowerCase().replace(/[^a-z0-9-_]+/g, '-').replace(/^-|-$/g, '') || 'speedy-slides';
        const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${safeName}.txt`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 500);
        showToast(`Exported ${lines.length} slides as .txt`, 'success');
    },

    // --- Counts & Debounced Slide Strip ---
    updateCount() {
        const slides = this.buildSlides();
        const total = slides.length;
        const countEl = document.getElementById('item-count');
        if (countEl) countEl.innerText = `${total} slide${total !== 1 ? 's' : ''}`;

        const estEl = document.getElementById('est-time');
        if (estEl) {
            const secs = this.settings.autoPlaySec > 0 ? this.settings.autoPlaySec : 5;
            const mins = total === 0 ? 0 : Math.max(1, Math.ceil((total * secs) / 60));
            estEl.innerText = `${mins}m`;
        }

        const previewCount = document.getElementById('preview-count');
        if (previewCount) previewCount.innerText = `${total} Slide${total !== 1 ? 's' : ''}`;

        this.scheduleSlideStripRender();
    },

    scheduleSlideStripRender() {
        clearTimeout(this.stripTimer);
        this.stripTimer = setTimeout(() => {
            this.updateSlideStrip();
        }, 70);
    },

    renderSlideTextPreview(slide, textColor, isGrid = false) {
        const lines = Array.isArray(slide.frontLines) && slide.frontLines.length > 0
            ? slide.frontLines
            : [slide.front || ''];
        const hasBack = Array.isArray(slide.backLines) && slide.backLines.length > 0;
        const backText = hasBack ? this.formatCase(slide.backLines.join(' · ')) : '';

        if (lines.length === 1) {
            if (isGrid) {
                return `<div class="w-full h-full p-2.5 flex flex-col items-center justify-center text-center font-title font-bold text-sm leading-tight overflow-hidden break-words" style="color:${textColor};">
                    <span>${renderRichText(this.formatCase(lines[0]))}</span>
                    ${backText ? `<span class="mt-1 text-[10px] opacity-75 border-t border-current/30 pt-0.5">${renderRichText(backText)}</span>` : ''}
                </div>`;
            }
            return `<div class="strip-text w-full h-full flex items-center justify-center p-1.5 font-title font-bold text-center leading-tight overflow-hidden break-words" style="font-size: 12px; color: ${textColor};">${renderRichText(this.formatCase(lines[0]))}</div>`;
        }

        const style = this.settings.multiLineStyle || 'hero';
        const alignLeft = this.settings.textAlign === 'left' || style === 'bullets';
        const shown = lines.slice(0, isGrid ? 4 : 3).map(l => this.formatCase(l));
        const dotColors = ['var(--color-pink)', 'var(--color-orange)', 'var(--color-green)', 'var(--color-blue)'];
        const padCls = isGrid ? 'p-2 gap-1' : 'p-1.5 gap-0.5';
        const alignCls = alignLeft ? 'items-start text-left' : 'items-center text-center';

        const rows = shown.map((line, i) => {
            const safe = escapeHtml(line);
            if (style === 'cards') {
                return `<div class="w-full truncate rounded px-1 ${isGrid ? 'py-0.5 text-[10px]' : 'text-[7px]'} font-bold bg-white/90 text-dark border border-dark/80 border-l-[3px]" style="border-left-color:${dotColors[i % 4]};">${safe}</div>`;
            }
            if (style === 'bullets') {
                if (i === 0) {
                    return `<div class="w-full truncate font-title font-bold ${isGrid ? 'text-xs' : 'text-[9px]'} border-b border-current/40 pb-0.5">${safe}</div>`;
                }
                return `<div class="w-full flex items-center gap-1 ${isGrid ? 'text-[10px]' : 'text-[7px]'} font-bold"><span class="w-1.5 h-1.5 rounded-full shrink-0" style="background-color:${dotColors[(i - 1) % 4]};"></span><span class="truncate">${safe}</span></div>`;
            }
            if (style === 'contrast') {
                if (i === 0) return `<div class="w-full truncate font-title font-bold ${isGrid ? 'text-xs' : 'text-[9px]'} leading-tight">${safe}</div>`;
                if (i === 1) return `<div class="max-w-full truncate rounded-full px-1.5 ${isGrid ? 'text-[9px]' : 'text-[6.5px]'} font-title font-bold bg-dark text-white border border-white/50">${safe}</div>`;
                return `<div class="w-full truncate italic opacity-85 ${isGrid ? 'text-[9px]' : 'text-[6.5px]'} font-bold">${safe}</div>`;
            }
            if (style === 'stacked') {
                return `<div class="w-full truncate font-title font-bold ${isGrid ? 'text-[11px]' : 'text-[8px]'} leading-tight">${safe}</div>`;
            }
            // hero (default)
            return `<div class="w-full truncate leading-tight ${i === 0 ? `font-title font-bold ${isGrid ? 'text-xs' : 'text-[9.5px]'}` : `font-bold opacity-85 ${isGrid ? 'text-[10px]' : 'text-[7.5px]'}`}">${safe}</div>`;
        }).join('');

        return `<div class="w-full h-full flex flex-col justify-center ${alignCls} ${padCls} overflow-hidden" style="color: ${textColor};">
            ${rows}
            ${isGrid && backText ? `<div class="w-full truncate text-[9px] opacity-75 border-t border-current/30 pt-0.5 mt-0.5">${escapeHtml(backText)}</div>` : ''}
        </div>`;
    },

    async updateSlideStrip() {
        const strip = document.getElementById('slide-strip');
        if (!strip) return;

        const token = ++this.stripRenderToken;
        const slides = this.buildSlides();

        if (slides.length === 0) {
            strip.innerHTML = '<div class="text-[11px] italic opacity-45 px-2 font-bold font-title uppercase tracking-widest">No slides yet. Start typing or drop images!</div>';
            return;
        }

        const themeBgFor = (idx) => {
            if (this.settings.theme === 'chalkboard') return { bg: '#0f172a', text: '#f8fafc' };
            if (this.settings.theme === 'paper') return { bg: '#f8fafc', text: '#0f172a' };
            if (this.settings.theme === 'contrast') return { bg: '#09090b', text: '#facc15' };
            return { bg: this.colors[idx % this.colors.length], text: '#f8fafc' };
        };

        const cards = await Promise.all(slides.map(async (slide, index) => {
            const palette = themeBgFor(index);
            let inner = '';
            let badgeHtml = '';

            if (slide.type === 'image') {
                const src = await resolveAndCache(slide.src);
                inner = `<img src="${escapeHtml(src)}" alt="Slide ${index + 1}" class="w-full h-full object-cover">`;
                if (slide.caption) {
                    badgeHtml = `<div class="absolute bottom-0 inset-x-0 bg-dark/80 text-white text-[8px] font-bold px-1 py-0.5 truncate text-center">${escapeHtml(this.formatCase(slide.caption))}</div>`;
                }
            } else if (slide.type === 'pair') {
                const src = await resolveAndCache(slide.src);
                inner = `
                    <div class="w-full h-full flex">
                        <div class="w-1/2 h-full overflow-hidden">
                            ${this.renderSlideTextPreview(slide, palette.text, false)}
                        </div>
                        <div class="w-1/2 h-full border-l border-dark/25 overflow-hidden">
                            <img src="${escapeHtml(src)}" alt="Slide ${index + 1}" class="w-full h-full object-cover">
                        </div>
                    </div>
                `;
                badgeHtml = `<div class="absolute top-0 right-0 bg-blue text-white text-[7px] px-1 py-0.5 font-title font-bold rounded-bl-md">PAIR</div>`;
            } else {
                inner = this.renderSlideTextPreview(slide, palette.text, false);
                const lineCount = slide.frontLines ? slide.frontLines.length : 1;
                if (slide.back) {
                    badgeHtml = `<div class="absolute top-0 right-0 bg-pink text-white text-[7px] px-1 py-0.5 font-title font-bold rounded-bl-md border-l border-b border-dark/40">${lineCount > 1 ? `${lineCount}L·` : ''}Q::A</div>`;
                } else if (lineCount > 1) {
                    badgeHtml = `<div class="absolute top-0 right-0 bg-blue text-white text-[7px] px-1 py-0.5 font-title font-bold rounded-bl-md border-l border-b border-dark/40">${lineCount}L</div>`;
                }
            }

            const removeBtn = (slide.type === 'image' || slide.type === 'pair') && typeof slide.imageIndex === 'number'
                ? `<button type="button" onclick="event.stopPropagation(); app.deleteImage(${slide.imageIndex})" class="absolute bottom-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity bg-pink text-white rounded-md p-0.5 border border-dark shadow-hard-xs" title="Remove attached image"><i data-lucide="x" class="w-2.5 h-2.5"></i></button>`
                : '';

            return `
                <div onclick="app.startPresentation(false, ${index})" title="Present from slide ${index + 1}"
                    class="shrink-0 w-20 sm:w-[92px] aspect-slide border-2 border-dark dark:border-slate-500 rounded-xl shadow-[2px_2px_0px_0px_#0f172a] dark:shadow-[2px_2px_0px_0px_#000] overflow-hidden relative group hover:-translate-y-0.5 transition-transform cursor-pointer"
                    style="background-color: ${palette.bg}">
                    ${inner}
                    <div class="absolute top-0 left-0 bg-dark/75 text-white text-[8px] px-1.5 py-0.5 font-bold rounded-br-lg">${index + 1}</div>
                    ${badgeHtml}
                    ${removeBtn}
                </div>
            `;
        }));

        if (token !== this.stripRenderToken) return;
        strip.innerHTML = cards.join('');
        refreshIcons();
        requestAnimationFrame(() => {
            if (token === this.stripRenderToken) {
                this.fitStripTexts();
            }
        });
    },

    fitStripTexts() {
        const texts = document.querySelectorAll('.strip-text');
        texts.forEach(el => {
            let size = parseFloat(getComputedStyle(el).fontSize);
            let safe = 0;
            while (safe < 20 && size > 7) {
                const overflowX = el.scrollWidth > el.clientWidth;
                const overflowY = el.scrollHeight > el.clientHeight;
                if (!overflowX && !overflowY) break;
                size *= 0.88;
                el.style.fontSize = `${size}px`;
                safe++;
            }
        });
    },

    // --- Images Management ---
    async handleImages(event) {
        const files = event.target.files;
        if (!files || files.length === 0) return;
        await this.addImageFiles(files);
        event.target.value = '';
    },

    async addImageFiles(fileList) {
        const files = Array.from(fileList || []).filter(f => f && f.type && f.type.startsWith('image/'));
        if (files.length === 0) return;

        showToast(`Saving ${files.length} image${files.length > 1 ? 's' : ''}...`, 'info');
        const user = await getCloudUser();
        const canUpload = Boolean(user);

        let successCount = 0;
        let failedQuota = false;

        for (const file of files) {
            try {
                let imgSource;
                if (canUpload) {
                    if (typeof uploadMediaWithMeta === 'function') {
                        const meta = await uploadMediaWithMeta(file, 'presentation_simple');
                        if (meta.deduplicated) showToast('Reused existing image from your library (0 B used)', 'info');
                        imgSource = meta.ref || meta.url;
                    } else {
                        imgSource = await uploadMedia(file, 'presentation_simple');
                    }
                } else {
                    const compressed = (typeof compressImage === 'function')
                        ? await compressImage(file)
                        : file;
                    const localKey = `klasskit-local:speedy/${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
                    await putImg(localKey, compressed);
                    imgSource = localKey;
                }
                this.images.push(imgSource);
                successCount++;
            } catch (err) {
                console.error('Image save failed:', err);
                if (String(err?.message || '').toLowerCase().includes('quota')) {
                    failedQuota = true;
                }
            }
        }

        if (failedQuota) {
            showToast('Cloud storage quota exceeded!', 'error');
        } else if (successCount > 0) {
            showToast(`Added ${successCount} image${successCount > 1 ? 's' : ''}`, 'success');
        }

        if (successCount > 0) {
            markSsDirty();
            this.updateImageUI();
            this.updateCount();
            const imgModal = document.getElementById('image-manager-modal');
            if (imgModal && !imgModal.classList.contains('hidden')) {
                this.renderImageManagerList();
            }
        }
    },

    async pickImagesFromLibrary() {
        if (!window.KlassKitMediaInput || typeof window.KlassKitMediaInput.pickFromLibrary !== 'function') return;
        try {
            const picked = await window.KlassKitMediaInput.pickFromLibrary({
                title: 'Add Slide Images from Library',
                multiple: true
            });
            const refs = Array.isArray(picked) ? picked : (picked ? [picked] : []);
            if (refs.length === 0) return;
            refs.forEach((ref) => this.images.push(ref));
            markSsDirty();
            this.updateImageUI();
            this.updateCount();
            const imgModal = document.getElementById('image-manager-modal');
            if (imgModal && !imgModal.classList.contains('hidden')) {
                this.renderImageManagerList();
            }
            showToast(`Added ${refs.length} image${refs.length > 1 ? 's' : ''} from Media Library`, 'success');
        } catch (err) {
            showToast(err?.message || 'Could not open Media Library', 'error');
        }
    },

    async clearImages({ skipConfirm = false } = {}) {
        if (!skipConfirm) {
            const confirmed = await showConfirmModal(
                'Remove all attached images from the current workspace?',
                {
                    title: 'Clear Images?',
                    confirmText: 'Clear',
                    cancelText: 'Cancel',
                    icon: 'trash-2',
                    iconColor: 'red'
                }
            );
            if (!confirmed) return;
            await this.flushPendingTextSave({ sync: false });
        }

        clearTimeout(this.captionSaveTimer);
        this.captionSaveTimer = null;

        const removed = [...this.images];
        this.images = [];
        for (const src of removed) {
            delete this.imageCaptions[src];
        }

        const input = document.getElementById('image-input');
        if (input) input.value = '';

        markSsDirty();

        for (const src of removed) {
            await safeDeleteImageAsset(src);
        }

        this.updateImageUI();
        this.updateCount();
        this.closeImageManager();
        if (!skipConfirm) showToast('Workspace images cleared', 'success');
    },

    async updateImageUI() {
        const token = ++this.imageUiToken;
        const text = document.getElementById('image-count-text');
        const manageBtn = document.getElementById('manage-images-btn');
        const area = document.getElementById('image-upload-area');
        const thumbs = document.getElementById('image-mini-thumbs');

        if (text) {
            text.innerText = `${this.images.length} image${this.images.length !== 1 ? 's' : ''} attached`;
            if (this.images.length > 0) {
                text.classList.remove('text-dark/80', 'dark:text-white/80');
                text.classList.add('text-blue', 'dark:text-blue');
            } else {
                text.classList.add('text-dark/80', 'dark:text-white/80');
                text.classList.remove('text-blue', 'dark:text-blue');
            }
        }

        if (manageBtn) {
            manageBtn.classList.toggle('hidden', this.images.length === 0);
            manageBtn.classList.toggle('flex', this.images.length > 0);
        }
        if (area) {
            area.classList.toggle('border-blue/50', this.images.length > 0);
        }

        if (thumbs) {
            if (this.images.length === 0) {
                thumbs.innerHTML = '';
            } else {
                const previewImgs = this.images.slice(0, 4);
                const resolved = await Promise.all(previewImgs.map(src => resolveAndCache(src)));
                if (token !== this.imageUiToken) return;
                thumbs.innerHTML = resolved.map((src, idx) => `
                    <img src="${escapeHtml(src)}" alt="Preview ${idx + 1}" class="w-6 h-6 rounded-md object-cover border-2 border-dark dark:border-slate-500 shadow-hard-xs bg-white">
                `).join('') + (this.images.length > 4 ? `<span class="pl-2 text-[10px] font-title font-bold text-blue">+${this.images.length - 4}</span>` : '');
            }
        }
    },

    openImageManager() {
        const modal = document.getElementById('image-manager-modal');
        if (!modal) return;
        this.renderImageManagerList();
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    },

    closeImageManager() {
        const modal = document.getElementById('image-manager-modal');
        if (!modal) return;
        modal.classList.add('hidden');
        modal.classList.remove('flex');
        this.flushPendingTextSave({ sync: true });
    },

    async renderImageManagerList() {
        const token = ++this.imageManagerToken;
        const list = document.getElementById('image-manager-list');
        const countEl = document.getElementById('image-manager-count');
        if (!list) return;

        if (countEl) {
            countEl.textContent = `${this.images.length} Image${this.images.length !== 1 ? 's' : ''}`;
        }

        if (this.images.length === 0) {
            list.innerHTML = `
                <div class="col-span-full h-36 flex flex-col items-center justify-center text-dark/40 dark:text-white/40 font-bold font-title gap-2">
                    <i data-lucide="image-minus" class="w-8 h-8 opacity-50"></i>
                    <span>No images attached.</span>
                </div>`;
            refreshIcons();
            return;
        }

        const imgsSnapshot = [...this.images];
        const resolvedSrcs = await Promise.all(imgsSnapshot.map(src => resolveAndCache(src)));
        if (token !== this.imageManagerToken) return;

        list.innerHTML = imgsSnapshot.map((rawSrc, index) => {
            const displaySrc = resolvedSrcs[index] || rawSrc;
            const caption = this.imageCaptions[rawSrc] || '';
            return `
                <div class="flex flex-col rounded-2xl overflow-hidden border-2 border-dark/25 dark:border-slate-600 bg-chalk dark:bg-slate-900 shadow-sm">
                    <div class="relative aspect-slide bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <img src="${escapeHtml(displaySrc)}" alt="Image ${index + 1}" class="w-full h-full object-cover">
                        <div class="absolute top-2 left-2 bg-dark/80 text-white text-[10px] font-bold px-2 py-0.5 rounded-md font-title">
                            #${index + 1}
                        </div>
                        <div class="absolute top-2 right-2 flex items-center gap-1">
                            ${index > 0 ? `<button type="button" onclick="app.moveImage(${index}, -1)" class="p-1 bg-white/90 dark:bg-slate-800 text-dark dark:text-white border border-dark dark:border-slate-500 rounded-lg hover:bg-blue hover:text-white transition-colors" title="Move Earlier"><i data-lucide="arrow-left" class="w-3.5 h-3.5"></i></button>` : ''}
                            ${index < imgsSnapshot.length - 1 ? `<button type="button" onclick="app.moveImage(${index}, 1)" class="p-1 bg-white/90 dark:bg-slate-800 text-dark dark:text-white border border-dark dark:border-slate-500 rounded-lg hover:bg-blue hover:text-white transition-colors" title="Move Later"><i data-lucide="arrow-right" class="w-3.5 h-3.5"></i></button>` : ''}
                            <button type="button" onclick="app.deleteImage(${index})" class="p-1 bg-pink text-white border border-dark rounded-lg hover:scale-105 transition-transform" title="Delete Image"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                        </div>
                    </div>
                    <div class="p-2 border-t-2 border-dark/15 dark:border-slate-700">
                        <input type="text" value="${escapeHtml(caption)}"
                            oninput="app.updateImageCaption(${index}, this.value)"
                            placeholder="Optional slide caption..."
                            class="w-full px-2 py-1 text-xs font-bold bg-white dark:bg-slate-800 text-dark dark:text-white border border-dark/20 dark:border-slate-600 rounded-lg focus:border-blue outline-none" />
                    </div>
                </div>
            `;
        }).join('');

        refreshIcons();
    },

    async moveImage(index, delta) {
        await this.flushPendingTextSave({ sync: false });
        const target = index + delta;
        if (target < 0 || target >= this.images.length) return;
        const [item] = this.images.splice(index, 1);
        this.images.splice(target, 0, item);

        markSsDirty();
        this.updateImageUI();
        this.updateCount();
        this.renderImageManagerList();
    },

    updateImageCaption(index, caption) {
        const src = this.images[index];
        if (!src) return;
        if (caption.trim() === '') {
            delete this.imageCaptions[src];
        } else {
            this.imageCaptions[src] = caption;
        }
        this.scheduleSlideStripRender();
        clearTimeout(this.captionSaveTimer);
        this.captionSaveTimer = setTimeout(() => {
            this.captionSaveTimer = null;
            markSsDirty();
        }, 250);
    },

    async deleteImage(index) {
        await this.flushPendingTextSave({ sync: false });
        if (index < 0 || index >= this.images.length) return;
        const src = this.images[index];
        this.images.splice(index, 1);
        if (!this.images.includes(src)) {
            delete this.imageCaptions[src];
        }

        markSsDirty();
        await safeDeleteImageAsset(src);

        this.updateImageUI();
        this.updateCount();
        const modal = document.getElementById('image-manager-modal');
        if (modal && !modal.classList.contains('hidden')) {
            this.renderImageManagerList();
        }
        if (this.images.length === 0) {
            this.closeImageManager();
        }
        showToast('Image removed', 'success');
    },

    // --- Presentation Stage Engine ---
    shuffleArray(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
        return array;
    },

    async startPresentation(shuffle = false, startIndex = 0) {
        await this.flushPendingTextSave();
        const slides = this.buildSlides();
        if (slides.length === 0) {
            showToast('Add words or images first!', 'error');
            document.getElementById('word-input')?.focus();
            return;
        }

        this.deck = shuffle ? this.shuffleArray([...slides]) : slides;
        this.currentIndex = Math.max(0, Math.min(startIndex, this.deck.length - 1));
        this.slideDirection = 'next';
        this.visibleLineCount = 1;
        this.isRevealed = false;
        this.isBlurred = false;
        this.isBlackout = false;
        this.isGridOpen = false;
        this.isComplete = false;
        this.isLaserOn = false;
        this.isDrawMode = false;
        this.isWhiteboardOn = false;
        this.isFocusBandOn = false;
        this.isNoteOpen = false;
        this.slideFlags = {};
        this.imageFullscreen = false;
        this.clearDrawing();
        this.toggleLaser(false);
        this.toggleDrawMode(false);
        this.toggleWhiteboard(false);
        this.toggleFocusBand(false);
        this.toggleTimerWidget(false);
        this.stopTimerInterval();
        this.clearConfetti();

        const overlay = document.getElementById('presentation-mode');
        overlay.style.display = 'flex';
        overlay.focus();

        try {
            if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
                document.documentElement.requestFullscreen().catch(() => { });
            }
        } catch (e) { }

        this.updateStageDockUI();
        await this.renderSlide();
        this.resetDockIdle();
    },

    stopPresentation() {
        this.stopAutoPlayTimer();
        this.stopTimerInterval();
        clearTimeout(this.dockIdleTimer);
        clearTimeout(this.stageToastTimer);

        const overlay = document.getElementById('presentation-mode');
        if (overlay) overlay.style.display = 'none';

        this.imageFullscreen = false;
        this.isGridOpen = false;
        this.isBlackout = false;
        this.isBlurred = false;
        this.isComplete = false;
        this.isNoteOpen = false;
        this.toggleLaser(false);
        this.toggleDrawMode(false);
        this.toggleWhiteboard(false);
        this.toggleFocusBand(false);
        this.toggleTimerWidget(false);
        this.updateSlideNoteUI();
        this.clearDrawing();
        this.clearConfetti();
        this.updateFlagBadgeUI();
        this.updateImageFullscreenUI();

        const displayLines = document.getElementById('display-lines');
        if (displayLines) {
            displayLines.classList.add('hidden');
            displayLines.classList.remove('flex');
            displayLines.innerHTML = '';
        }
        const displayWord = document.getElementById('display-word');
        if (displayWord) displayWord.innerText = '';
        const displayBack = document.getElementById('display-back');
        if (displayBack) {
            displayBack.classList.add('hidden');
            displayBack.innerHTML = '';
        }
        const revealPrompt = document.getElementById('reveal-prompt');
        if (revealPrompt) {
            revealPrompt.classList.add('hidden');
            revealPrompt.classList.remove('inline-flex');
        }
        document.getElementById('display-image')?.removeAttribute('src');
        document.getElementById('display-image-fs')?.removeAttribute('src');

        document.getElementById('blackout-overlay')?.classList.add('hidden');
        document.getElementById('blackout-overlay')?.classList.remove('flex');
        document.getElementById('stage-grid-overlay')?.classList.add('hidden');
        document.getElementById('stage-grid-overlay')?.classList.remove('flex');

        try {
            if (document.exitFullscreen && document.fullscreenElement) {
                document.exitFullscreen().catch(() => { });
            }
        } catch (e) { }
    },

    advanceSlide() {
        if (this.isBlackout) {
            this.toggleBlackout(false);
            return;
        }
        if (this.isGridOpen || this.isComplete || this.isDrawMode) return;

        const slide = this.deck[this.currentIndex];
        const hideTextBehindFs = Boolean(this.imageFullscreen && slide?.type === 'pair');
        const frontCount = slide?.frontLines ? slide.frontLines.length : 1;
        if (!hideTextBehindFs && this.settings.multiLineReveal === 'step' && frontCount > 1 && this.visibleLineCount < frontCount) {
            this.visibleLineCount++;
            const nextLineEl = document.querySelector(`#display-lines .ml-line[data-line-idx="${this.visibleLineCount - 1}"]`);
            if (nextLineEl) {
                nextLineEl.classList.remove('ml-line-hidden');
                nextLineEl.classList.add('reveal-pop');
            }
            this.updateRevealPromptUI(slide);
            this.resetAutoPlayTimer();
            broadcastState();
            return;
        }

        if (!hideTextBehindFs && slide && slide.backLines?.length > 0 && !this.isRevealed) {
            this.revealCurrentSlide();
            return;
        }

        if (this.currentIndex < this.deck.length - 1) {
            this.slideDirection = 'next';
            this.currentIndex++;
            this.visibleLineCount = 1;
            this.isRevealed = false;
            this.isNoteOpen = false;
            this.clearDrawing();
            this.renderSlide();
        } else if (this.settings.loop) {
            this.slideDirection = 'next';
            this.currentIndex = 0;
            this.visibleLineCount = 1;
            this.isRevealed = false;
            this.isNoteOpen = false;
            this.clearDrawing();
            this.renderSlide();
        } else {
            this.isComplete = true;
            this.isNoteOpen = false;
            this.stopAutoPlayTimer();
            this.clearDrawing();
            this.renderSlide();
            this.spawnConfetti();
        }
    },

    nextSlide() {
        this.advanceSlide();
    },

    prevSlide() {
        if (this.isBlackout) {
            this.toggleBlackout(false);
            return;
        }
        if (this.isGridOpen) return;

        if (this.isComplete) {
            this.isComplete = false;
            this.currentIndex = Math.max(0, this.deck.length - 1);
            this.visibleLineCount = 1;
            this.isRevealed = false;
            this.renderSlide();
            return;
        }

        const slide = this.deck[this.currentIndex];
        const hideTextBehindFs = Boolean(this.imageFullscreen && slide?.type === 'pair');
        if (!hideTextBehindFs && slide && slide.backLines?.length > 0 && this.isRevealed) {
            this.isRevealed = false;
            this.updateRevealPromptUI(slide);
            requestAnimationFrame(() => this.fitCurrentSlideText());
            return;
        }

        const frontCount = slide?.frontLines ? slide.frontLines.length : 1;
        if (!hideTextBehindFs && this.settings.multiLineReveal === 'step' && frontCount > 1 && this.visibleLineCount > 1) {
            const hideEl = document.querySelector(`#display-lines .ml-line[data-line-idx="${this.visibleLineCount - 1}"]`);
            if (hideEl) {
                hideEl.classList.remove('reveal-pop');
                hideEl.classList.add('ml-line-hidden');
            }
            this.visibleLineCount--;
            this.updateRevealPromptUI(slide);
            return;
        }

        if (this.currentIndex > 0) {
            this.currentIndex--;
        } else if (this.settings.loop && this.deck.length > 1) {
            this.currentIndex = this.deck.length - 1;
        } else {
            return;
        }
        this.slideDirection = 'prev';
        this.visibleLineCount = 1;
        this.isRevealed = false;
        this.isNoteOpen = false;
        this.clearDrawing();
        this.renderSlide();
    },

    restartDeck(shuffle = false) {
        if (shuffle) {
            this.deck = this.shuffleArray([...this.deck]);
        }
        this.currentIndex = 0;
        this.slideDirection = 'next';
        this.visibleLineCount = 1;
        this.isRevealed = false;
        this.isNoteOpen = false;
        this.isComplete = false;
        this.clearDrawing();
        this.clearConfetti();
        this.renderSlide();
    },

    startReviewFlagged() {
        const flaggedIndices = Object.keys(this.slideFlags)
            .filter(k => this.slideFlags[k] === 'review')
            .map(Number)
            .sort((a, b) => a - b);
        if (flaggedIndices.length === 0) return;
        const flaggedSlides = flaggedIndices.map(i => this.deck[i]).filter(Boolean);
        if (flaggedSlides.length === 0) return;
        this.deck = flaggedSlides;
        this.slideFlags = {};
        this.currentIndex = 0;
        this.slideDirection = 'next';
        this.visibleLineCount = 1;
        this.isRevealed = false;
        this.isNoteOpen = false;
        this.isComplete = false;
        this.clearDrawing();
        this.clearConfetti();
        this.renderSlide();
        this.showStageToast(`Reviewing ${flaggedSlides.length} flagged slide${flaggedSlides.length !== 1 ? 's' : ''}`);
    },

    updateRevealPromptUI(slide) {
        const promptBtn = document.getElementById('reveal-prompt');
        const backEl = document.getElementById('display-back');
        if (!promptBtn || !backEl || !slide) return;

        if (slide.type === 'image') {
            promptBtn.classList.add('hidden');
            promptBtn.classList.remove('inline-flex');
            backEl.classList.add('hidden');
            return;
        }

        const frontCount = slide.frontLines ? slide.frontLines.length : 1;
        const backLines = Array.isArray(slide.backLines) ? slide.backLines : [];

        if (this.settings.multiLineReveal === 'step' && frontCount > 1 && this.visibleLineCount < frontCount) {
            promptBtn.innerHTML = `<i data-lucide="chevron-down" class="w-4 h-4"></i> Next line (${this.visibleLineCount}/${frontCount})`;
            promptBtn.classList.remove('hidden');
            promptBtn.classList.add('inline-flex');
            backEl.classList.add('hidden');
            refreshIcons();
            return;
        }

        if (backLines.length > 0) {
            if (this.isRevealed) {
                promptBtn.classList.add('hidden');
                promptBtn.classList.remove('inline-flex');
                backEl.innerHTML = backLines
                    .map(line => `<div class="leading-snug">${renderRichText(this.formatCase(line))}</div>`)
                    .join('');
                backEl.classList.remove('hidden', 'reveal-pop');
                void backEl.offsetWidth;
                backEl.classList.add('reveal-pop');
            } else {
                promptBtn.innerHTML = `<i data-lucide="eye" class="w-4 h-4"></i> Tap or Space to Reveal`;
                promptBtn.classList.remove('hidden');
                promptBtn.classList.add('inline-flex');
                backEl.classList.add('hidden');
                refreshIcons();
            }
            return;
        }

        promptBtn.classList.add('hidden');
        promptBtn.classList.remove('inline-flex');
        backEl.classList.add('hidden');
    },

    revealCurrentSlide() {
        const slide = this.deck[this.currentIndex];
        if (!slide) return;

        const frontCount = slide.frontLines ? slide.frontLines.length : 1;
        if (this.settings.multiLineReveal === 'step' && frontCount > 1 && this.visibleLineCount < frontCount) {
            this.advanceSlide();
            return;
        }

        if (!slide.backLines || slide.backLines.length === 0) return;
        this.isRevealed = true;
        this.updateRevealPromptUI(slide);

        requestAnimationFrame(() => this.fitCurrentSlideText());
        this.resetAutoPlayTimer();
        broadcastState();
    },

    revealAllOnSlide() {
        if (!this.isPresenting() || this.isComplete) return;
        const slide = this.deck[this.currentIndex];
        if (!slide) return;
        let changed = false;
        const frontCount = slide.frontLines ? slide.frontLines.length : 1;
        if (this.settings.multiLineReveal === 'step' && frontCount > 1 && this.visibleLineCount < frontCount) {
            this.visibleLineCount = frontCount;
            document.querySelectorAll('#display-lines .ml-line-hidden').forEach(el => {
                el.classList.remove('ml-line-hidden');
                el.classList.add('reveal-pop');
            });
            changed = true;
        }
        if (slide.backLines?.length > 0 && !this.isRevealed) {
            this.isRevealed = true;
            changed = true;
        }
        if (changed) {
            this.updateRevealPromptUI(slide);
            requestAnimationFrame(() => this.fitCurrentSlideText());
            this.showStageToast('All Revealed');
            broadcastState();
        }
    },

    async renderSlide() {
        const token = ++this.slideRenderToken;

        const overlay = document.getElementById('presentation-mode');
        const contentWrap = document.getElementById('slide-content');
        const textWrap = document.getElementById('stage-text-wrap');
        const imageWrap = document.getElementById('stage-image-wrap');
        const displayWord = document.getElementById('display-word');
        const displayLines = document.getElementById('display-lines');
        const displayBack = document.getElementById('display-back');
        const revealPrompt = document.getElementById('reveal-prompt');
        const displayImg = document.getElementById('display-image');
        const displayCaption = document.getElementById('display-caption');
        const imgFsBtn = document.getElementById('img-fullscreen-btn');
        const mlineBtn = document.getElementById('stage-mline-btn');
        const completeCard = document.getElementById('deck-complete-card');
        const completeStats = document.getElementById('deck-complete-stats');

        if (!overlay || !contentWrap) return;

        // Stage Theme & Font Family
        overlay.setAttribute('data-stage-theme', this.settings.theme);
        overlay.setAttribute('data-stage-font', this.settings.fontFamily || 'fredoka');
        if (this.settings.theme === 'vivid') {
            overlay.style.backgroundColor = this.colors[this.currentIndex % this.colors.length];
        } else {
            overlay.style.backgroundColor = '';
        }

        this.updateFlagBadgeUI();

        // Complete Card state
        if (this.isComplete) {
            textWrap.classList.add('hidden');
            textWrap.classList.remove('flex');
            displayWord?.classList.add('hidden');
            if (displayLines) {
                displayLines.classList.add('hidden');
                displayLines.classList.remove('flex');
                displayLines.innerHTML = '';
            }
            if (displayBack) {
                displayBack.classList.add('hidden');
                displayBack.innerHTML = '';
            }
            if (revealPrompt) {
                revealPrompt.classList.add('hidden');
                revealPrompt.classList.remove('inline-flex');
            }
            imageWrap.classList.add('hidden');
            imageWrap.classList.remove('flex');
            imgFsBtn?.classList.add('hidden');
            mlineBtn?.classList.add('hidden');
            completeCard?.classList.remove('hidden');
            completeCard?.classList.add('flex');
            if (completeStats) {
                const flaggedCount = Object.values(this.slideFlags).filter(v => v === 'review').length;
                const knownCount = Object.values(this.slideFlags).filter(v => v === 'known').length;
                const extra = (flaggedCount || knownCount)
                    ? ` • ${knownCount} known, ${flaggedCount} to review`
                    : '';
                completeStats.textContent = `${this.deck.length} slide${this.deck.length !== 1 ? 's' : ''} reviewed${extra}`;
            }
            const reviewBtn = document.getElementById('deck-review-flagged-btn');
            const reviewLbl = document.getElementById('deck-review-flagged-label');
            const flaggedCount = Object.values(this.slideFlags).filter(v => v === 'review').length;
            if (reviewBtn && reviewLbl) {
                reviewBtn.classList.toggle('hidden', flaggedCount === 0);
                reviewBtn.classList.toggle('flex', flaggedCount > 0);
                reviewLbl.textContent = `Review Flagged (${flaggedCount})`;
            }
            this.updateImageFullscreenUI();
            this.applyBlurUI();
            return;
        }

        completeCard?.classList.add('hidden');
        completeCard?.classList.remove('flex');

        const slide = this.deck[this.currentIndex];
        if (!slide) return;

        // Layout class for pair vs single + text alignment (prevent image/text collision)
        const isLeft = this.settings.textAlign === 'left';
        const alignWrapCls = isLeft ? 'items-start text-left' : 'items-center text-center';
        if (slide.type === 'pair') {
            contentWrap.className = 'w-full max-w-[92vw] max-h-[78vh] px-4 sm:px-10 flex flex-col lg:flex-row items-center justify-center gap-4 lg:gap-10 relative z-20 overflow-hidden';
            textWrap.className = `flex flex-col justify-center ${alignWrapCls} w-full lg:w-1/2 min-w-0 min-h-0 max-h-[34vh] lg:max-h-[74vh] overflow-hidden stage-blur-target`;
            imageWrap.className = 'flex flex-col items-center justify-center gap-2 w-full lg:w-1/2 min-w-0 min-h-0 max-h-[40vh] lg:max-h-[74vh] overflow-hidden stage-blur-target';
            if (displayImg) {
                displayImg.classList.remove('max-h-[66vh]');
                displayImg.classList.add('max-h-[34vh]', 'lg:max-h-[62vh]');
            }
        } else {
            contentWrap.className = 'w-full max-w-[92vw] max-h-[78vh] px-4 sm:px-10 flex flex-col items-center justify-center gap-6 relative z-20 overflow-hidden';
            textWrap.className = `flex flex-col justify-center ${alignWrapCls} w-full min-w-0 min-h-0 stage-blur-target`;
            imageWrap.className = 'flex flex-col items-center justify-center gap-3 max-w-full min-h-0 stage-blur-target';
            if (displayImg) {
                displayImg.classList.remove('max-h-[34vh]', 'lg:max-h-[62vh]');
                displayImg.classList.add('max-h-[66vh]');
            }
        }

        // Transition animation (8 expressive modes with directional slide)
        const transClasses = ['anim-pop', 'anim-slide', 'anim-slide-next', 'anim-slide-prev', 'anim-flip', 'anim-zoom', 'anim-rise', 'anim-drop', 'anim-fade', 'anim-instant'];
        contentWrap.classList.remove(...transClasses);
        const fx = this.settings.transition || 'pop';
        if (fx !== 'instant') {
            void contentWrap.offsetWidth;
            if (fx === 'slide') {
                contentWrap.classList.add(this.slideDirection === 'prev' ? 'anim-slide-prev' : 'anim-slide-next');
            } else if (transClasses.includes(`anim-${fx}`)) {
                contentWrap.classList.add(`anim-${fx}`);
            } else {
                contentWrap.classList.add('anim-pop');
            }
        } else {
            contentWrap.classList.add('anim-instant');
        }

        // Text / Multi-line / Reveal rendering
        if (slide.type === 'text' || slide.type === 'pair') {
            textWrap.classList.remove('hidden');
            textWrap.classList.add('flex');

            const frontLines = Array.isArray(slide.frontLines) && slide.frontLines.length > 0
                ? slide.frontLines
                : [slide.front || ''];

            if (frontLines.length > 1 && displayLines) {
                displayWord.classList.add('hidden');
                displayWord.innerText = '';
                displayLines.classList.remove('hidden');
                displayLines.classList.add('flex');
                displayLines.setAttribute('data-ml-style', this.settings.multiLineStyle);
                displayLines.setAttribute('data-ml-align', this.settings.textAlign);
                mlineBtn?.classList.remove('hidden');

                const shownCount = this.settings.multiLineReveal === 'step'
                    ? Math.min(this.visibleLineCount, frontLines.length)
                    : frontLines.length;

                const shouldCascade = this.settings.multiLineReveal === 'all' && fx !== 'instant';

                displayLines.innerHTML = frontLines.map((rawLine, idx) => {
                    const safeLine = renderRichText(this.formatCase(rawLine));
                    const hiddenCls = idx >= shownCount ? ' ml-line-hidden' : '';
                    const cascadeCls = shouldCascade ? ' ml-line-cascade' : '';
                    const delayAttr = shouldCascade ? ` style="animation-delay: ${Math.min(idx * 65, 390)}ms;"` : '';
                    const content = this.settings.multiLineStyle === 'bullets' && idx > 0
                        ? `<span class="ml-bullet-dot"></span><span>${safeLine}</span>`
                        : safeLine;
                    return `<div class="ml-line${hiddenCls}${cascadeCls}" data-line-idx="${idx}"${delayAttr}>${content}</div>`;
                }).join('');
            } else {
                if (displayLines) {
                    displayLines.classList.add('hidden');
                    displayLines.classList.remove('flex');
                    displayLines.innerHTML = '';
                }
                displayWord.classList.remove('hidden');
                mlineBtn?.classList.add('hidden');
                displayWord.innerHTML = renderRichText(this.formatCase(frontLines[0]));
            }

            this.updateRevealPromptUI(slide);
            this.fitCurrentSlideText();
        } else {
            textWrap.classList.add('hidden');
            textWrap.classList.remove('flex');
            displayWord?.classList.add('hidden');
            if (displayLines) {
                displayLines.classList.add('hidden');
                displayLines.classList.remove('flex');
                displayLines.innerHTML = '';
            }
            if (displayBack) {
                displayBack.classList.add('hidden');
                displayBack.innerHTML = '';
            }
            if (revealPrompt) {
                revealPrompt.classList.add('hidden');
                revealPrompt.classList.remove('inline-flex');
            }
            mlineBtn?.classList.add('hidden');
        }

        // Image rendering
        const fsImg = document.getElementById('display-image-fs');
        const fsCaption = document.getElementById('display-caption-fs');
        if (slide.type === 'image' || slide.type === 'pair') {
            imageWrap.classList.remove('hidden');
            imageWrap.classList.add('flex');
            imgFsBtn?.classList.remove('hidden');

            if (slide.caption) {
                const capText = this.formatCase(slide.caption);
                displayCaption.innerText = capText;
                displayCaption.classList.remove('hidden');
                if (fsCaption) {
                    fsCaption.innerText = capText;
                    fsCaption.classList.remove('hidden');
                }
            } else {
                displayCaption.classList.add('hidden');
                fsCaption?.classList.add('hidden');
            }

            const isInstant = !slide.src || slide.src.startsWith('data:image/') || slide.src.startsWith('blob:') || blobCache.has(slide.src);
            if (!isInstant) {
                displayImg.style.opacity = '0';
                if (fsImg) fsImg.style.opacity = '0';
            }

            const resolved = await resolveAndCache(slide.src);
            if (token !== this.slideRenderToken) return;
            if (resolved) {
                displayImg.src = resolved;
                if (fsImg) fsImg.src = resolved;
            } else {
                displayImg.removeAttribute('src');
                if (fsImg) fsImg.removeAttribute('src');
            }
            displayImg.style.opacity = '';
            if (fsImg) fsImg.style.opacity = '';
            this.updateImageFullscreenUI();
        } else {
            imageWrap.classList.add('hidden');
            imageWrap.classList.remove('flex');
            imgFsBtn?.classList.add('hidden');
            this.updateImageFullscreenUI();
        }

        this.applyBlurUI();

        // Counters & progress
        document.getElementById('slide-number').innerText = this.currentIndex + 1;
        document.getElementById('total-slides').innerText = this.deck.length;
        const progressEl = document.getElementById('slide-progress');
        if (progressEl) {
            progressEl.style.width = `${((this.currentIndex + 1) / this.deck.length) * 100}%`;
        }

        requestAnimationFrame(() => {
            if (token === this.slideRenderToken && !this.isComplete) {
                this.fitCurrentSlideText();
            }
        });

        this.updateSlideNoteUI();
        this.resetAutoPlayTimer();
        broadcastState();
    },

    fitCurrentSlideText() {
        const slide = this.deck[this.currentIndex];
        const textWrap = document.getElementById('stage-text-wrap');
        const wordEl = document.getElementById('display-word');
        const linesEl = document.getElementById('display-lines');
        if (!slide || (slide.type !== 'text' && slide.type !== 'pair')) return;

        const isDesktopPair = slide.type === 'pair' && window.innerWidth >= 1024;
        const fallbackMaxW = isDesktopPair
            ? Math.max(200, Math.min(window.innerWidth * 0.41, 600))
            : Math.max(240, Math.min(window.innerWidth * 0.86, 1320));
        const availW = textWrap && textWrap.clientWidth > 100
            ? Math.max(200, Math.floor(textWrap.clientWidth))
            : fallbackMaxW;

        const frontCount = slide.frontLines ? slide.frontLines.length : 1;
        const hasBack = Array.isArray(slide.backLines) && slide.backLines.length > 0;
        const hasStepPrompt = this.settings.multiLineReveal === 'step' && frontCount > 1;

        let maxH = window.innerHeight * 0.64;
        if (slide.type === 'pair' && !isDesktopPair) {
            maxH = hasBack ? window.innerHeight * 0.22 : window.innerHeight * 0.28;
        } else if (hasBack) {
            maxH = window.innerHeight * 0.42;
        } else if (hasStepPrompt) {
            maxH = window.innerHeight * 0.54;
        }
        maxH = Math.max(110, maxH);

        if (frontCount > 1 && linesEl) {
            const baseMaxPx = isDesktopPair ? 88 : Math.min(145, window.innerWidth * 0.12);
            let lo = 14;
            let hi = Math.max(lo + 4, Math.round(baseMaxPx * this.settings.fontScale));
            let best = lo;

            linesEl.style.overflowWrap = 'normal';
            linesEl.style.wordBreak = 'normal';
            while (lo <= hi) {
                const mid = Math.floor((lo + hi) / 2);
                linesEl.style.setProperty('--ml-base', `${mid}px`);
                const fits = linesEl.scrollWidth <= availW + 2 && linesEl.offsetWidth <= availW + 2 && linesEl.scrollHeight <= maxH + 2 && linesEl.offsetHeight <= maxH + 2;
                if (fits) {
                    best = mid;
                    lo = mid + 1;
                } else {
                    hi = mid - 1;
                }
            }
            linesEl.style.overflowWrap = '';
            linesEl.style.wordBreak = '';
            linesEl.style.setProperty('--ml-base', `${best}px`);
            return;
        }

        if (!wordEl) return;
        const baseMaxPx = isDesktopPair ? 120 : Math.min(185, window.innerWidth * 0.165);
        let lo = 18;
        let hi = Math.max(lo + 4, Math.round(baseMaxPx * this.settings.fontScale));
        let best = lo;

        wordEl.style.overflowWrap = 'normal';
        wordEl.style.wordBreak = 'normal';
        while (lo <= hi) {
            const mid = Math.floor((lo + hi) / 2);
            wordEl.style.fontSize = `${mid}px`;
            const fits = wordEl.scrollWidth <= availW + 2 && wordEl.offsetWidth <= availW + 2 && wordEl.scrollHeight <= maxH + 2 && wordEl.offsetHeight <= maxH + 2;
            if (fits) {
                best = mid;
                lo = mid + 1;
            } else {
                hi = mid - 1;
            }
        }
        wordEl.style.overflowWrap = '';
        wordEl.style.wordBreak = '';
        wordEl.style.fontSize = `${best}px`;
    },

    // --- Stage Controls & Superpowers ---
    showStageToast(msg) {
        const el = document.getElementById('stage-toast');
        if (!el) return;
        el.textContent = msg;
        el.classList.remove('hidden');
        clearTimeout(this.stageToastTimer);
        this.stageToastTimer = setTimeout(() => {
            el.classList.add('hidden');
        }, 1600);
    },

    toggleImageFullscreen() {
        const slide = this.deck[this.currentIndex];
        if (!slide || (slide.type !== 'image' && slide.type !== 'pair') || this.isComplete) return;
        this.imageFullscreen = !this.imageFullscreen;
        this.updateImageFullscreenUI();
        broadcastState();
    },

    toggleImageFitMode() {
        this.imageFitMode = this.imageFitMode === 'contain' ? 'cover' : 'contain';
        this.updateImageFullscreenUI();
        this.showStageToast(this.imageFitMode === 'cover' ? 'Image: Fill Screen' : 'Image: Fit Full');
        broadcastState();
    },

    updateImageFullscreenUI() {
        const btn = document.getElementById('img-fullscreen-btn');
        const fitBtn = document.getElementById('img-fit-btn');
        const fsWrap = document.getElementById('stage-fs-image-wrap');
        const fsImg = document.getElementById('display-image-fs');
        const fsCaption = document.getElementById('display-caption-fs');
        const img = document.getElementById('display-image');
        const slide = this.deck[this.currentIndex];
        const isImageSlide = Boolean(slide && (slide.type === 'image' || slide.type === 'pair') && !this.isComplete);
        const showFs = Boolean(this.imageFullscreen && isImageSlide);

        if (fsWrap && fsImg) {
            if (showFs) {
                const curSrc = img?.getAttribute('src');
                if (curSrc) fsImg.src = curSrc;
                else fsImg.removeAttribute('src');
                fsImg.classList.toggle('object-contain', this.imageFitMode !== 'cover');
                fsImg.classList.toggle('object-cover', this.imageFitMode === 'cover');

                if (fsCaption) {
                    if (slide.caption) {
                        fsCaption.innerText = this.formatCase(slide.caption);
                        fsCaption.classList.remove('hidden');
                    } else {
                        fsCaption.classList.add('hidden');
                    }
                }

                fsWrap.classList.remove('hidden');
                fsWrap.classList.add('flex');
            } else {
                fsWrap.classList.add('hidden');
                fsWrap.classList.remove('flex');
            }
        }

        if (fitBtn) {
            fitBtn.classList.toggle('hidden', !showFs);
            fitBtn.innerHTML = `<i data-lucide="${this.imageFitMode === 'cover' ? 'scan' : 'crop'}" class="w-5 h-5" id="img-fit-icon"></i>`;
            fitBtn.title = this.imageFitMode === 'cover' ? 'Switch to Fit Full Image' : 'Switch to Fill Screen';
        }

        if (btn) {
            btn.innerHTML = `<i data-lucide="${showFs ? 'minimize' : 'maximize'}" class="w-5 h-5" id="img-fullscreen-icon"></i>`;
        }
        refreshIcons();
    },

    toggleAutoPlay(forceEvent) {
        if (forceEvent && forceEvent.shiftKey) {
            this.cycleAutoPlaySpeed();
            return;
        }
        if (this.settings.autoPlaySec > 0) {
            this.lastAutoPlaySec = this.settings.autoPlaySec;
            this.settings.autoPlaySec = 0;
            this.stopAutoPlayTimer();
            this.showStageToast('Auto-Play Off');
        } else {
            this.settings.autoPlaySec = this.lastAutoPlaySec || 3;
            this.resetAutoPlayTimer();
            this.showStageToast(`Auto-Play: ${this.settings.autoPlaySec}s`);
        }
        this.applySettingsToUI();
        this.persistSettings();
    },

    cycleAutoPlaySpeed() {
        const idx = this.autoPlaySpeeds.indexOf(this.settings.autoPlaySec);
        const next = this.autoPlaySpeeds[(idx + 1) % this.autoPlaySpeeds.length];
        this.settings.autoPlaySec = next;
        if (next > 0) this.lastAutoPlaySec = next;
        this.applySettingsToUI();
        this.persistSettings();
        this.resetAutoPlayTimer();
        this.showStageToast(next > 0 ? `Auto-Play: ${next}s` : 'Auto-Play Off');
    },

    stopAutoPlayTimer() {
        clearInterval(this.autoPlayTimer);
        this.autoPlayTimer = null;
        const wrap = document.getElementById('autoplay-bar-wrap');
        if (wrap) wrap.classList.add('hidden');
    },

    resetAutoPlayTimer() {
        this.stopAutoPlayTimer();
        const sec = this.settings.autoPlaySec;
        if (!sec || sec <= 0 || !this.isPresenting() || this.isBlackout || this.isGridOpen || this.isComplete) {
            return;
        }

        const wrap = document.getElementById('autoplay-bar-wrap');
        const bar = document.getElementById('autoplay-bar');
        if (wrap) wrap.classList.remove('hidden');
        if (bar) bar.style.width = '100%';

        const totalMs = sec * 1000;
        this.autoPlayStartedAt = Date.now();

        this.autoPlayTimer = setInterval(() => {
            if (this.isBlackout || this.isGridOpen || this.isComplete || !this.isPresenting()) {
                return;
            }
            const elapsed = Date.now() - this.autoPlayStartedAt;
            const remainingRatio = Math.max(0, 1 - elapsed / totalMs);
            if (bar) bar.style.width = `${(remainingRatio * 100).toFixed(1)}%`;
            if (elapsed >= totalMs) {
                this.stopAutoPlayTimer();
                this.advanceSlide();
            }
        }, 60);
    },

    // --- Browser Fullscreen Toggle ---
    toggleBrowserFullscreen() {
        try {
            if (document.fullscreenElement) {
                document.exitFullscreen?.().catch(() => {});
            } else {
                document.documentElement.requestFullscreen?.().catch(() => {});
            }
        } catch (_) {}
    },

    // --- Focus Spotlight Band / Reading Ruler ---
    toggleFocusBand(forceState) {
        this.isFocusBandOn = typeof forceState === 'boolean' ? forceState : !this.isFocusBandOn;
        if (this.isFocusBandOn && this.isWhiteboardOn) this.toggleWhiteboard(false);
        const wrap = document.getElementById('stage-focus-band');
        wrap?.classList.toggle('hidden', !this.isFocusBandOn);
        if (this.isFocusBandOn) {
            this.updateFocusBandUI();
        }
        this.updateStageDockUI();
        if (typeof forceState !== 'boolean') {
            this.showStageToast(this.isFocusBandOn ? 'Spotlight Band On (↑↓ move)' : 'Spotlight Band Off');
        }
    },

    nudgeFocusBand(deltaPct) {
        this.focusBandCenterPct = Math.max(12, Math.min(88, this.focusBandCenterPct + deltaPct));
        this.updateFocusBandUI();
    },

    updateFocusBandUI() {
        const topEl = document.getElementById('focus-shade-top');
        const bandEl = document.getElementById('focus-clear-band');
        const botEl = document.getElementById('focus-shade-bottom');
        if (!topEl || !bandEl || !botEl) return;
        const half = this.focusBandHeightPct / 2;
        const topPct = Math.max(0, this.focusBandCenterPct - half);
        const botPct = Math.max(0, 100 - (this.focusBandCenterPct + half));
        topEl.style.height = `${topPct}%`;
        bandEl.style.top = `${topPct}%`;
        bandEl.style.height = `${this.focusBandHeightPct}%`;
        botEl.style.height = `${botPct}%`;
    },

    bindFocusBandEvents() {
        const wrap = document.getElementById('stage-focus-band');
        if (!wrap || wrap.dataset.bound === '1') return;
        wrap.dataset.bound = '1';
        let dragging = false;

        const moveFromClientY = (clientY) => {
            const pct = (clientY / Math.max(1, window.innerHeight)) * 100;
            this.focusBandCenterPct = Math.max(12, Math.min(88, pct));
            this.updateFocusBandUI();
        };

        wrap.addEventListener('pointerdown', (e) => {
            if (!this.isFocusBandOn) return;
            dragging = true;
            moveFromClientY(e.clientY);
        });
        window.addEventListener('pointermove', (e) => {
            if (!dragging || !this.isFocusBandOn) return;
            moveFromClientY(e.clientY);
        });
        window.addEventListener('pointerup', () => { dragging = false; });
        wrap.addEventListener('wheel', (e) => {
            if (!this.isFocusBandOn) return;
            e.preventDefault();
            this.focusBandHeightPct = Math.max(10, Math.min(60, this.focusBandHeightPct + (e.deltaY > 0 ? -3 : 3)));
            this.updateFocusBandUI();
        }, { passive: false });
    },

    // --- Built-in Classroom Countdown Timer ---
    toggleTimerWidget(forceState) {
        this.isTimerOpen = typeof forceState === 'boolean' ? forceState : !this.isTimerOpen;
        const widget = document.getElementById('stage-timer-widget');
        widget?.classList.toggle('hidden', !this.isTimerOpen);
        if (this.isTimerOpen) this.updateTimerUI();
        this.updateStageDockUI();
    },

    setTimerDuration(sec) {
        this.stopTimerInterval();
        this.timerDurationSec = Math.max(5, Number(sec) || 30);
        this.timerRemainingSec = this.timerDurationSec;
        this.updateTimerUI();
    },

    toggleTimerRun() {
        if (this.timerRunning) {
            this.stopTimerInterval();
            this.updateTimerUI();
            return;
        }
        if (this.timerRemainingSec <= 0) {
            this.timerRemainingSec = this.timerDurationSec;
        }
        this.timerRunning = true;
        this.updateTimerUI();
        this.timerInterval = setInterval(() => {
            this.timerRemainingSec = Math.max(0, this.timerRemainingSec - 1);
            this.updateTimerUI();
            if (this.timerRemainingSec <= 0) {
                this.stopTimerInterval();
                this.updateTimerUI();
                this.showStageToast("Time's up!");
            }
        }, 1000);
    },

    stopTimerInterval() {
        clearInterval(this.timerInterval);
        this.timerInterval = null;
        this.timerRunning = false;
    },

    resetTimer() {
        this.stopTimerInterval();
        this.timerRemainingSec = this.timerDurationSec;
        this.updateTimerUI();
    },

    updateTimerUI() {
        const display = document.getElementById('stage-timer-display');
        const bar = document.getElementById('stage-timer-bar');
        const startBtn = document.getElementById('stage-timer-start-btn');
        const s = Math.max(0, this.timerRemainingSec);
        const mm = String(Math.floor(s / 60)).padStart(2, '0');
        const ss = String(s % 60).padStart(2, '0');
        if (display) {
            display.textContent = `${mm}:${ss}`;
            display.classList.toggle('timer-urgent', s > 0 && s <= 5 && this.timerRunning);
        }
        if (bar) {
            const pct = this.timerDurationSec > 0 ? (s / this.timerDurationSec) * 100 : 0;
            bar.style.width = `${pct.toFixed(1)}%`;
        }
        if (startBtn) {
            startBtn.textContent = this.timerRunning ? 'Pause' : (s === 0 ? 'Restart' : 'Start');
            startBtn.classList.toggle('bg-orange', this.timerRunning);
            startBtn.classList.toggle('bg-green', !this.timerRunning);
        }
    },

    // --- Konva Whiteboard Mode ---
    toggleWhiteboard(forceState) {
        this.isWhiteboardOn = typeof forceState === 'boolean' ? forceState : !this.isWhiteboardOn;
        if (this.isWhiteboardOn) {
            if (this.isFocusBandOn) this.toggleFocusBand(false);
            if (this.isLaserOn) this.toggleLaser(false);
            this.isDrawMode = true;
            const isDarkBoard = this.settings.theme === 'chalkboard' || this.settings.theme === 'contrast';
            if ((isDarkBoard && this.penColor === '#0f172a') || (!isDarkBoard && this.penColor === '#ffffff')) {
                this.penColor = isDarkBoard ? '#ffffff' : '#0f172a';
            }
        } else if (forceState === false) {
            this.isDrawMode = false;
        }
        this.syncKonvaOverlayUI();
        if (typeof forceState !== 'boolean') {
            this.showStageToast(this.isWhiteboardOn ? 'Whiteboard On (Konva)' : 'Back to Slide');
        }
    },

    // --- Teacher Slide Notes (// note) ---
    toggleSlideNote(forceState) {
        const slide = this.deck[this.currentIndex];
        if (!slide || !slide.note) {
            if (forceState !== false) this.showStageToast('No note on this slide (add // note)');
            this.isNoteOpen = false;
            this.updateSlideNoteUI();
            return;
        }
        this.isNoteOpen = typeof forceState === 'boolean' ? forceState : !this.isNoteOpen;
        this.updateSlideNoteUI();
        this.updateStageDockUI();
    },

    updateSlideNoteUI() {
        const card = document.getElementById('stage-note-card');
        const textEl = document.getElementById('stage-note-text');
        const noteBtn = document.getElementById('stage-note-btn');
        const slide = this.deck[this.currentIndex];
        const hasNote = Boolean(slide && slide.note && !this.isComplete);
        if (noteBtn) noteBtn.classList.toggle('hidden', !hasNote);
        if (card && textEl) {
            const show = hasNote && this.isNoteOpen;
            card.classList.toggle('hidden', !show);
            if (show) textEl.textContent = slide.note;
        }
    },

    // --- Confetti Celebration Burst ---
    spawnConfetti() {
        const layer = document.getElementById('deck-confetti-layer');
        if (!layer) return;
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        this.clearConfetti();

        const palette = ['#ff4b8b', '#1ea7fd', '#10b981', '#f59e0b', '#facc15', '#a855f7'];
        const frag = document.createDocumentFragment();
        for (let i = 0; i < 36; i++) {
            const p = document.createElement('span');
            p.className = 'ss-confetti-piece';
            const size = 7 + Math.random() * 7;
            p.style.left = `${Math.random() * 100}%`;
            p.style.width = `${size}px`;
            p.style.height = `${size * (Math.random() > 0.45 ? 0.6 : 1.15)}px`;
            p.style.backgroundColor = palette[i % palette.length];
            p.style.setProperty('--dur', `${1.9 + Math.random() * 1.4}s`);
            p.style.setProperty('--delay', `${Math.random() * 0.45}s`);
            p.style.setProperty('--drift', `${(Math.random() - 0.5) * 140}px`);
            p.style.setProperty('--spin', `${(Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 480)}deg`);
            frag.appendChild(p);
        }
        layer.appendChild(frag);
        setTimeout(() => this.clearConfetti(), 3800);
    },

    clearConfetti() {
        const layer = document.getElementById('deck-confetti-layer');
        if (layer) layer.innerHTML = '';
    },

    // --- Laser Pointer / Spotlight ---
    toggleLaser(forceState) {
        this.isLaserOn = typeof forceState === 'boolean' ? forceState : !this.isLaserOn;
        if (this.isLaserOn && this.isDrawMode) this.toggleDrawMode(false);
        const stage = document.getElementById('presentation-mode');
        const dot = document.getElementById('stage-laser-dot');
        stage?.classList.toggle('laser-active', this.isLaserOn);
        if (dot) {
            if (this.isLaserOn) {
                const startX = this.lastPointerX !== null ? this.lastPointerX : window.innerWidth / 2;
                const startY = this.lastPointerY !== null ? this.lastPointerY : window.innerHeight / 2;
                this.moveLaserDot(startX, startY);
                dot.classList.remove('hidden');
            } else {
                dot.classList.add('hidden');
            }
        }
        this.updateStageDockUI();
        if (typeof forceState !== 'boolean') {
            this.showStageToast(this.isLaserOn ? 'Laser Pointer On' : 'Laser Pointer Off');
        }
    },

    moveLaserDot(x, y) {
        const dot = document.getElementById('stage-laser-dot');
        if (!dot) return;
        if (dot.classList.contains('hidden')) dot.classList.remove('hidden');
        dot.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
    },

    // --- Konva.js Pen Tool & Whiteboard ---
    ensureKonvaStage() {
        if (this.konvaStage) return this.konvaStage;
        const container = document.getElementById('stage-konva-container');
        if (!container || !window.Konva) {
            showToast('Drawing library is not loaded', 'error');
            return null;
        }
        const stage = new window.Konva.Stage({
            container: 'stage-konva-container',
            width: window.innerWidth,
            height: window.innerHeight
        });
        const bgLayer = new window.Konva.Layer({ listening: false });
        const drawLayer = new window.Konva.Layer();
        stage.add(bgLayer);
        stage.add(drawLayer);

        this.konvaStage = stage;
        this.konvaBgLayer = bgLayer;
        this.konvaDrawLayer = drawLayer;

        stage.on('pointerdown', (e) => {
            if (!this.isDrawMode && !this.isWhiteboardOn) return;
            const pos = stage.getPointerPosition();
            if (!pos) return;
            this.isDrawingNow = true;
            const isEraser = this.drawTool === 'eraser';
            const isHighlighter = this.drawTool === 'highlighter';
            const strokeWidth = isEraser
                ? this.penSize * 3.2
                : isHighlighter
                    ? this.penSize * 2.8
                    : this.penSize;

            const line = new window.Konva.Line({
                stroke: isEraser ? '#000000' : this.penColor,
                strokeWidth,
                opacity: isHighlighter ? 0.36 : 1,
                globalCompositeOperation: isEraser ? 'destination-out' : 'source-over',
                lineCap: 'round',
                lineJoin: 'round',
                tension: 0.4,
                points: [pos.x, pos.y, pos.x + 0.1, pos.y + 0.1],
                listening: false
            });
            this.currentKonvaLine = line;
            drawLayer.add(line);
            this.konvaStrokes.push(line);
            drawLayer.batchDraw();
        });

        stage.on('pointermove', () => {
            if (!this.isDrawingNow || !this.currentKonvaLine) return;
            const pos = stage.getPointerPosition();
            if (!pos) return;
            const pts = this.currentKonvaLine.points().concat([pos.x, pos.y]);
            this.currentKonvaLine.points(pts);
            drawLayer.batchDraw();
        });

        const endStroke = () => {
            if (!this.isDrawingNow) return;
            this.isDrawingNow = false;
            this.currentKonvaLine = null;
        };
        stage.on('pointerup pointerleave pointercancel', endStroke);
        window.addEventListener('pointerup', endStroke);

        return stage;
    },

    resizeKonvaStage() {
        if (!this.konvaStage) return;
        this.konvaStage.size({
            width: window.innerWidth,
            height: window.innerHeight
        });
        this.renderKonvaWhiteboardBg();
        this.konvaDrawLayer?.batchDraw();
    },

    renderKonvaWhiteboardBg() {
        if (!this.konvaBgLayer || !window.Konva) return;
        this.konvaBgLayer.destroyChildren();
        if (!this.isWhiteboardOn) {
            this.konvaBgLayer.batchDraw();
            return;
        }
        const w = window.innerWidth;
        const h = window.innerHeight;
        const isDarkBoard = this.settings.theme === 'chalkboard' || this.settings.theme === 'contrast';
        const bgColor = isDarkBoard ? '#0f172a' : '#f8fafc';
        const gridColor = isDarkBoard ? 'rgba(255,255,255,0.065)' : 'rgba(15,23,42,0.075)';
        const step = 36;

        this.konvaBgLayer.add(new window.Konva.Rect({
            x: 0, y: 0, width: w, height: h, fill: bgColor, listening: false
        }));
        for (let x = step; x < w; x += step) {
            this.konvaBgLayer.add(new window.Konva.Line({
                points: [x, 0, x, h], stroke: gridColor, strokeWidth: 1, listening: false
            }));
        }
        for (let y = step; y < h; y += step) {
            this.konvaBgLayer.add(new window.Konva.Line({
                points: [0, y, w, y], stroke: gridColor, strokeWidth: 1, listening: false
            }));
        }
        this.konvaBgLayer.batchDraw();
    },

    syncKonvaOverlayUI() {
        const container = document.getElementById('stage-konva-container');
        const toolbar = document.getElementById('draw-toolbar');
        const wbLayer = document.getElementById('stage-whiteboard-layer');
        const active = this.isDrawMode || this.isWhiteboardOn;

        // Keep legacy CSS layer hidden since Konva renders the whiteboard bg now
        wbLayer?.classList.add('hidden');

        if (container) {
            container.classList.toggle('hidden', !active);
            container.classList.toggle('draw-active', active && this.drawTool !== 'eraser');
            container.classList.toggle('eraser-active', active && this.drawTool === 'eraser');
        }
        if (toolbar) {
            toolbar.classList.toggle('hidden', !active);
            toolbar.classList.toggle('flex', active);
        }
        if (active) {
            this.ensureKonvaStage();
            this.resizeKonvaStage();
        }
        this.setDrawTool(this.drawTool);
        this.setPenColor(this.penColor);
        this.setPenSize(this.penSize);
        this.updateStageDockUI();
    },

    toggleDrawMode(forceState) {
        this.isDrawMode = typeof forceState === 'boolean' ? forceState : !this.isDrawMode;
        if (this.isDrawMode && this.isLaserOn) this.toggleLaser(false);
        this.syncKonvaOverlayUI();
        if (typeof forceState !== 'boolean') {
            this.showStageToast(this.isDrawMode ? 'Pen Mode On (Konva)' : 'Pen Mode Off');
        }
    },

    exitDrawOrWhiteboard() {
        this.isDrawMode = false;
        this.isWhiteboardOn = false;
        this.syncKonvaOverlayUI();
        this.showStageToast('Back to Slide');
    },

    setDrawTool(tool) {
        this.drawTool = ['pen', 'highlighter', 'eraser'].includes(tool) ? tool : 'pen';
        document.querySelectorAll('.draw-tool-btn').forEach(btn => {
            btn.classList.toggle('draw-tool-active', btn.getAttribute('data-draw-tool') === this.drawTool);
        });
        const container = document.getElementById('stage-konva-container');
        if (container && (this.isDrawMode || this.isWhiteboardOn)) {
            container.classList.toggle('draw-active', this.drawTool !== 'eraser');
            container.classList.toggle('eraser-active', this.drawTool === 'eraser');
        }
    },

    setPenSize(size) {
        this.penSize = Math.max(2, Math.min(24, Number(size) || 4));
        document.querySelectorAll('.pen-size-btn').forEach(btn => {
            btn.classList.toggle('pen-size-active', Number(btn.getAttribute('data-pen-size')) === this.penSize);
        });
    },

    setPenColor(color) {
        this.penColor = color;
        if (this.drawTool === 'eraser') this.setDrawTool('pen');
        document.querySelectorAll('.pen-swatch').forEach(btn => {
            btn.classList.toggle('pen-active', btn.getAttribute('data-pen-color') === color);
        });
    },

    undoStroke() {
        if (this.konvaStrokes.length === 0) return;
        const last = this.konvaStrokes.pop();
        last?.destroy();
        this.konvaDrawLayer?.batchDraw();
    },

    clearDrawing() {
        this.konvaStrokes.forEach(node => node?.destroy());
        this.konvaStrokes = [];
        this.currentKonvaLine = null;
        this.konvaDrawLayer?.destroyChildren();
        this.konvaDrawLayer?.batchDraw();
    },

    // --- Slide Confidence Flags (Review Again / Known) ---
    toggleSlideFlag(flagType) {
        if (!this.isPresenting() || this.isComplete) return;
        const idx = this.currentIndex;
        if (this.slideFlags[idx] === flagType) {
            delete this.slideFlags[idx];
            this.showStageToast('Flag cleared');
        } else {
            this.slideFlags[idx] = flagType;
            this.showStageToast(flagType === 'review' ? 'Flagged: Review Again' : 'Marked: Known ✓');
        }
        this.updateFlagBadgeUI();
        this.updateStageDockUI();
    },

    updateFlagBadgeUI() {
        const badge = document.getElementById('stage-flag-badge');
        if (!badge) return;
        const flag = !this.isComplete && !this.isDrawMode ? this.slideFlags[this.currentIndex] : null;
        if (!flag) {
            badge.classList.add('hidden');
            return;
        }
        badge.classList.remove('hidden');
        if (flag === 'review') {
            badge.textContent = '⚑ Review Again';
            badge.className = 'fixed top-4 left-1/2 -translate-x-1/2 z-[39] px-3 py-1 rounded-full font-title font-bold text-[11px] uppercase tracking-wider border-2 border-dark bg-orange text-white shadow-hard-sm pointer-events-none';
        } else {
            badge.textContent = '✓ Known';
            badge.className = 'fixed top-4 left-1/2 -translate-x-1/2 z-[39] px-3 py-1 rounded-full font-title font-bold text-[11px] uppercase tracking-wider border-2 border-dark bg-green text-white shadow-hard-sm pointer-events-none';
        }
    },

    // --- Live Quick Edit Current Slide ---
    async openQuickEditSlide() {
        if (!this.isPresenting() || this.isComplete) return;
        const slide = this.deck[this.currentIndex];
        if (!slide || slide.type === 'image') {
            this.showStageToast('Only text slides can be quick-edited');
            return;
        }
        const baseRaw = slide.backLines?.length > 0
            ? `${(slide.frontLines || [slide.front]).join(' | ')} :: ${slide.backLines.join(' | ')}`
            : (slide.frontLines || [slide.front]).join(' | ');
        const currentRaw = slide.note ? `${baseRaw} // ${slide.note}` : baseRaw;

        this.stopAutoPlayTimer();
        const updated = await showInputModal('Edit Slide Text', {
            defaultValue: currentRaw,
            placeholder: 'Use | for multi-line, :: for Q :: A, **stars** to highlight, // note',
            confirmText: 'Update Slide',
            cancelText: 'Cancel'
        });
        if (updated === null || updated === undefined) {
            this.resetAutoPlayTimer();
            return;
        }
        const trimmed = String(updated).trim();
        if (!trimmed) {
            this.resetAutoPlayTimer();
            return;
        }

        const parsed = this.parseLine(trimmed);
        const oldFront = slide.front;
        slide.front = parsed.front;
        slide.back = parsed.back;
        slide.frontLines = parsed.frontLines;
        slide.backLines = parsed.backLines;
        slide.note = parsed.note;

        // Sync back to editor textarea so edits persist!
        const textarea = document.getElementById('word-input');
        if (textarea) {
            const lines = this.parseInput();
            const matchIdx = lines.findIndex(l => {
                const p = this.parseLine(l);
                return p.front === oldFront;
            });
            if (matchIdx !== -1) {
                lines[matchIdx] = trimmed;
                textarea.value = lines.join('\n');
                localStorage.setItem('kk_rapid_text', textarea.value);
                this.updateCount();
                this.scheduleTextPersist(textarea.value);
            }
        }

        this.visibleLineCount = 1;
        this.isRevealed = false;
        this.renderSlide();
        this.showStageToast('Slide updated!');
    },

    toggleBlur() {
        this.isBlurred = !this.isBlurred;
        this.applyBlurUI();
        this.updateStageDockUI();
        this.showStageToast(this.isBlurred ? 'Peek Mode: Hidden' : 'Revealed');
        broadcastState();
    },

    applyBlurUI() {
        const textWrap = document.getElementById('stage-text-wrap');
        const imageWrap = document.getElementById('stage-image-wrap');
        const fsImg = document.getElementById('display-image-fs');
        const fsCaption = document.getElementById('display-caption-fs');
        const hint = document.getElementById('peek-hint');
        const shouldBlur = this.isBlurred && !this.isComplete;

        textWrap?.classList.toggle('stage-blurred', shouldBlur);
        imageWrap?.classList.toggle('stage-blurred', shouldBlur);
        fsImg?.classList.toggle('stage-blurred', shouldBlur);
        fsCaption?.classList.toggle('stage-blurred', shouldBlur);
        if (hint) {
            hint.classList.toggle('hidden', !shouldBlur);
            hint.classList.toggle('flex', shouldBlur);
        }
    },

    toggleBlackout(forceState) {
        this.isBlackout = typeof forceState === 'boolean' ? forceState : !this.isBlackout;
        const curtain = document.getElementById('blackout-overlay');
        if (curtain) {
            curtain.classList.toggle('hidden', !this.isBlackout);
            curtain.classList.toggle('flex', this.isBlackout);
        }
        if (this.isBlackout) {
            this.stopAutoPlayTimer();
        } else {
            this.resetAutoPlayTimer();
        }
        this.updateStageDockUI();
        broadcastState();
    },

    async toggleOverviewGrid(forceState) {
        this.isGridOpen = typeof forceState === 'boolean' ? forceState : !this.isGridOpen;
        const overlay = document.getElementById('stage-grid-overlay');
        if (!overlay) return;

        overlay.classList.toggle('hidden', !this.isGridOpen);
        overlay.classList.toggle('flex', this.isGridOpen);

        if (this.isGridOpen) {
            this.stopAutoPlayTimer();
            await this.renderStageGrid();
        } else {
            this.resetAutoPlayTimer();
        }
    },

    async renderStageGrid() {
        const token = ++this.stageGridToken;
        const list = document.getElementById('stage-grid-list');
        if (!list) return;

        const cards = await Promise.all(this.deck.map(async (slide, idx) => {
            const isCurrent = idx === this.currentIndex;
            const bgColor = this.settings.theme === 'chalkboard'
                ? '#0f172a'
                : this.settings.theme === 'paper'
                    ? '#f8fafc'
                    : this.settings.theme === 'contrast'
                        ? '#09090b'
                        : this.colors[idx % this.colors.length];
            const textColor = this.settings.theme === 'paper'
                ? '#0f172a'
                : this.settings.theme === 'contrast'
                    ? '#facc15'
                    : '#f8fafc';

            let body = '';
            if (slide.type === 'image') {
                const src = await resolveAndCache(slide.src);
                body = `<img src="${escapeHtml(src)}" alt="Slide ${idx + 1}" class="w-full h-full object-cover">`;
            } else if (slide.type === 'pair') {
                const src = await resolveAndCache(slide.src);
                body = `
                    <div class="w-full h-full flex">
                        <div class="w-1/2 h-full overflow-hidden">${this.renderSlideTextPreview(slide, textColor, true)}</div>
                        <img src="${escapeHtml(src)}" alt="Slide ${idx + 1}" class="w-1/2 h-full object-cover">
                    </div>`;
            } else {
                body = this.renderSlideTextPreview(slide, textColor, true);
            }

            const flag = this.slideFlags[idx];
            const flagDot = flag === 'review'
                ? `<div class="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-orange text-white text-[9px] font-title font-bold">⚑</div>`
                : flag === 'known'
                    ? `<div class="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-green text-white text-[9px] font-title font-bold">✓</div>`
                    : '';

            return `
                <button type="button" onclick="app.jumpToStageSlide(${idx})"
                    class="aspect-slide rounded-2xl border-[3px] ${isCurrent ? 'border-yellow-300 ring-4 ring-yellow-300/40 scale-[1.02]' : 'border-white/40 hover:border-white'} overflow-hidden relative shadow-hard transition-transform text-left"
                    style="background-color: ${bgColor}">
                    ${body}
                    <div class="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-lg bg-dark/80 text-white text-[10px] font-title font-bold">
                        #${idx + 1}
                    </div>
                    ${flagDot}
                </button>
            `;
        }));

        if (token !== this.stageGridToken || !this.isGridOpen) return;
        list.innerHTML = cards.join('');
    },

    jumpToStageSlide(index) {
        this.currentIndex = Math.max(0, Math.min(index, this.deck.length - 1));
        this.visibleLineCount = 1;
        this.isRevealed = false;
        this.isComplete = false;
        this.toggleOverviewGrid(false);
        this.renderSlide();
    },

    shuffleLiveDeck() {
        if (!this.deck || this.deck.length < 2) return;
        this.deck = this.shuffleArray([...this.deck]);
        this.currentIndex = 0;
        this.visibleLineCount = 1;
        this.isRevealed = false;
        this.isComplete = false;
        this.renderSlide();
        this.showStageToast('Deck Shuffled!');
    },

    cycleMultiLineStyle() {
        const idx = this.multiLineStyleOrder.indexOf(this.settings.multiLineStyle);
        const next = this.multiLineStyleOrder[(idx + 1) % this.multiLineStyleOrder.length];
        this.setSetting('multiLineStyle', next);
        const labels = {
            hero: 'Lines: Title + Sub',
            stacked: 'Lines: Equal Stack',
            cards: 'Lines: Split Cards',
            contrast: 'Lines: Accent Mix',
            bullets: 'Lines: Bullet List'
        };
        this.showStageToast(labels[next] || next);
    },

    cycleStageTheme() {
        const idx = this.themeOrder.indexOf(this.settings.theme);
        const next = this.themeOrder[(idx + 1) % this.themeOrder.length];
        this.setSetting('theme', next);
        const labels = {
            vivid: 'Theme: Vivid',
            chalkboard: 'Theme: Chalkboard',
            paper: 'Theme: Paper',
            contrast: 'Theme: High Contrast'
        };
        if (this.isWhiteboardOn) this.renderKonvaWhiteboardBg();
        this.showStageToast(labels[next] || next);
    },

    adjustFontScale(delta) {
        const next = Math.max(0.7, Math.min(1.4, Number((this.settings.fontScale + delta).toFixed(2))));
        this.settings.fontScale = next;
        this.persistSettings();
        this.fitCurrentSlideText();
        this.showStageToast(`Text Scale: ${Math.round(next * 100)}%`);
        broadcastState({ immediate: true });
    },

    updateStageDockUI() {
        const autoBtn = document.getElementById('stage-autoplay-btn');
        const autoSpeedBtn = document.getElementById('stage-autoplay-speed-btn');
        const autoLabel = document.getElementById('stage-autoplay-label');
        const isAutoActive = this.settings.autoPlaySec > 0;
        if (autoLabel) {
            autoLabel.textContent = isAutoActive ? `${this.settings.autoPlaySec}s` : 'Off';
        }
        [autoBtn, autoSpeedBtn].forEach(el => {
            if (!el) return;
            el.classList.toggle('bg-blue', isAutoActive);
            el.classList.toggle('text-white', isAutoActive);
        });

        const blurBtn = document.getElementById('stage-blur-btn');
        if (blurBtn) {
            blurBtn.innerHTML = `<i data-lucide="${this.isBlurred ? 'eye-off' : 'eye'}" class="w-4 h-4"></i>`;
            blurBtn.classList.toggle('bg-orange', this.isBlurred);
            blurBtn.classList.toggle('text-white', this.isBlurred);
        }

        const blackoutBtn = document.getElementById('stage-blackout-btn');
        if (blackoutBtn) {
            blackoutBtn.classList.toggle('bg-pink', this.isBlackout);
            blackoutBtn.classList.toggle('text-white', this.isBlackout);
        }

        const laserBtn = document.getElementById('stage-laser-btn');
        if (laserBtn) {
            laserBtn.classList.toggle('bg-pink', this.isLaserOn);
            laserBtn.classList.toggle('text-white', this.isLaserOn);
        }

        const drawBtn = document.getElementById('stage-draw-btn');
        if (drawBtn) {
            drawBtn.classList.toggle('bg-blue', this.isDrawMode);
            drawBtn.classList.toggle('text-white', this.isDrawMode);
        }

        const wbBtn = document.getElementById('stage-whiteboard-btn');
        if (wbBtn) {
            wbBtn.classList.toggle('bg-green', this.isWhiteboardOn);
            wbBtn.classList.toggle('text-white', this.isWhiteboardOn);
        }

        const focusBtn = document.getElementById('stage-focus-btn');
        if (focusBtn) {
            focusBtn.classList.toggle('bg-orange', this.isFocusBandOn);
            focusBtn.classList.toggle('text-white', this.isFocusBandOn);
        }

        const timerBtn = document.getElementById('stage-timer-btn');
        if (timerBtn) {
            timerBtn.classList.toggle('bg-blue', this.isTimerOpen || this.timerRunning);
            timerBtn.classList.toggle('text-white', this.isTimerOpen || this.timerRunning);
        }

        const noteBtn = document.getElementById('stage-note-btn');
        if (noteBtn) {
            noteBtn.classList.toggle('bg-orange', this.isNoteOpen);
            noteBtn.classList.toggle('text-white', this.isNoteOpen);
        }

        const flagBtn = document.getElementById('stage-flag-btn');
        if (flagBtn) {
            const flag = this.slideFlags[this.currentIndex];
            flagBtn.classList.toggle('bg-orange', flag === 'review');
            flagBtn.classList.toggle('bg-green', flag === 'known');
            flagBtn.classList.toggle('text-white', Boolean(flag));
        }
        refreshIcons();
    },

    resetDockIdle() {
        const dock = document.getElementById('stage-dock');
        const tl = document.getElementById('stage-hud-top-left');
        const tr = document.getElementById('stage-hud-top-right');
        [dock, tl, tr].forEach(el => el?.classList.remove('dock-idle'));

        clearTimeout(this.dockIdleTimer);
        if (!this.isPresenting()) return;
        this.dockIdleTimer = setTimeout(() => {
            if (this.isPresenting() && !this.isGridOpen && !this.isComplete && !this.isBlackout) {
                [dock, tl, tr].forEach(el => el?.classList.add('dock-idle'));
            }
        }, 3200);
    },

    // --- Modals ---
    async openClearModal() {
        const confirmed = await showConfirmModal(
            'Clear all editor text and workspace images? Saved sets in your library will stay safe.',
            {
                title: 'Clear Workspace?',
                confirmText: 'Yes, Clear',
                cancelText: 'Cancel',
                icon: 'trash-2',
                iconColor: 'pink'
            }
        );
        if (!confirmed) return;

        this.cancelPendingTextSave();
        // Detach any active saved set BEFORE clearing workspace so library sets & their images remain untouched
        if (ssSetsLib) ssSetsLib.detachActiveSet();

        const textarea = document.getElementById('word-input');
        if (textarea) textarea.value = '';
        localStorage.removeItem('kk_rapid_text');

        await this.clearImages({ skipConfirm: true });

        this.updateCount();
        showToast('Workspace cleared', 'info');
    },

    openShortcutsModal() {
        const modal = document.getElementById('shortcuts-modal');
        if (!modal) return;
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        refreshIcons();
    },

    closeShortcutsModal() {
        const modal = document.getElementById('shortcuts-modal');
        if (!modal) return;
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    },

    // --- Saved Sets Library Workflow ---
    collectActiveCaptions() {
        const out = {};
        for (const src of this.images) {
            if (this.imageCaptions[src] && this.imageCaptions[src].trim()) {
                out[src] = this.imageCaptions[src];
            }
        }
        return out;
    },

    async saveCurrentSet() {
        await this.flushPendingTextSave({ sync: false });
        if (ssSetsLib) await ssSetsLib.manualSave();
    },

    async detachActiveSet() {
        await this.flushPendingTextSave({ sync: false });
        if (ssSetsLib) ssSetsLib.detachActiveSet();
    },

    async newSet() {
        await this.flushPendingTextSave({ sync: false });
        if (ssSetsLib) await ssSetsLib.createNew();
    }
};

window.app = app;

window.onload = async () => {
    await requireAuth();

    if (IS_PLAYER_WINDOW) {
        // ── BROADCAST WINDOW ──
        document.documentElement.classList.add('player-mode');
        document.title = 'Broadcast | Speedy Slides';
        refreshIcons();

        // Forward click & keyboard controls back to Host so both windows stay synced
        const sendControl = (action, payload = null) => {
            if (bc) bc.postMessage({ type: 'control', action, payload });
        };

        // Ensure inline stopPropagation buttons still forward in Broadcast mode
        document.getElementById('reveal-prompt')?.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            sendControl('reveal');
        }, true);
        document.getElementById('blackout-overlay')?.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            sendControl('toggle-blackout', false);
        }, true);

        const stage = document.getElementById('presentation-mode');
        stage?.addEventListener('click', (e) => {
            if (app.isBlackout) {
                e.stopPropagation();
                sendControl('toggle-blackout', false);
                return;
            }
            if (e.target.closest('#reveal-prompt')) {
                e.stopPropagation();
                sendControl('reveal');
                return;
            }
            if (e.target.closest('#player-toolbar')) return;
            const rect = stage.getBoundingClientRect();
            const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
            sendControl(relX < 0.22 ? 'prev' : 'next');
        });

        document.addEventListener('keydown', (e) => {
            const k = e.key;
            const lower = k.toLowerCase();
            if (k === 'ArrowRight' || k === 'ArrowDown' || k === ' ' || k === 'PageDown' || k === 'Enter') {
                e.preventDefault();
                if (app.isBlackout) sendControl('toggle-blackout', false);
                else sendControl('next');
            } else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp' || k === 'Backspace') {
                e.preventDefault();
                if (app.isBlackout) sendControl('toggle-blackout', false);
                else sendControl('prev');
            } else if (k === 'Home') {
                e.preventDefault();
                sendControl('jump', 0);
            } else if (k === 'End') {
                e.preventDefault();
                sendControl('jump', Math.max(0, (app.deck?.length || 1) - 1));
            } else if (lower === 'b') {
                e.preventDefault();
                sendControl('toggle-blackout');
            } else if (lower === 'h') {
                e.preventDefault();
                sendControl('toggle-blur');
            } else if (lower === 'a') {
                e.preventDefault();
                sendControl('reveal-all');
            }
        }, true);

        const loadingEl = document.createElement('div');
        loadingEl.id = 'player-loading';
        loadingEl.innerHTML = `<div class="player-loading-spinner"></div><span>Connecting to teacher...</span>`;
        document.body.appendChild(loadingEl);
        window._playerLoadingEl = loadingEl;

        const ping = () => bc?.postMessage({ type: 'player-ready' });
        ping();
        window._playerRetryInterval = setInterval(ping, 2000);
        return;
    }

    // ── HOST WINDOW ──
    await app.init();

    if (bc) {
        bc.onmessage = (evt) => {
            const d = evt.data;
            if (!d) return;
            if (d.type === 'player-ready') {
                broadcastFullState();
                return;
            }
            if (d.type === 'control') {
                if (d.action === 'next') {
                    if (app.isPresenting()) app.advanceSlide();
                    else {
                        app.currentIndex = Math.min(Math.max(0, app.buildSlides().length - 1), (app.currentIndex || 0) + 1);
                        broadcastState({ immediate: true });
                    }
                } else if (d.action === 'prev') {
                    if (app.isPresenting()) app.prevSlide();
                    else {
                        app.currentIndex = Math.max(0, (app.currentIndex || 0) - 1);
                        broadcastState({ immediate: true });
                    }
                } else if (d.action === 'jump' && typeof d.payload === 'number') {
                    if (app.isPresenting()) app.jumpToStageSlide(d.payload);
                    else {
                        app.currentIndex = Math.max(0, Math.min(d.payload, Math.max(0, app.buildSlides().length - 1)));
                        broadcastState({ immediate: true });
                    }
                } else if (d.action === 'reveal') {
                    if (app.isPresenting()) app.revealCurrentSlide();
                } else if (d.action === 'reveal-all') {
                    if (app.isPresenting()) app.revealAllOnSlide();
                } else if (d.action === 'toggle-blur') {
                    if (app.isPresenting()) app.toggleBlur();
                } else if (d.action === 'toggle-blackout') {
                    if (app.isPresenting()) {
                        app.toggleBlackout(typeof d.payload === 'boolean' ? d.payload : undefined);
                    } else {
                        app.isBlackout = typeof d.payload === 'boolean' ? d.payload : !app.isBlackout;
                        broadcastState({ immediate: true });
                    }
                }
            }
        };
    }

    document.getElementById('btn-open-player')?.addEventListener('click', () => {
        if (window.KlassKitStudentView && typeof window.KlassKitStudentView.broadcast === 'function') {
            window.KlassKitStudentView.broadcast({
                appId: 'speedy-slides',
                appTitle: 'Speedy Slides',
                url: location.href
            });
            setTimeout(() => broadcastFullState(), 250);
            return;
        }
        window.open(
            location.pathname + '?player=1',
            'speedy-slides-broadcast',
            'width=1280,height=800,menubar=no,toolbar=no,location=no,status=no'
        );
        setTimeout(() => broadcastFullState(), 350);
    });
};
