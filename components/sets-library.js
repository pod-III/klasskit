/**
 * Unified Sets Library & Persistence Component for KlassKit
 * Models Presentation Maker's local-first persistence, My Library slide-over drawer,
 * Save/Rename modal (with Save-as-Copy), active-title & unsaved status bar,
 * timestamp + tombstone cloud merge, non-destructive legacy migration, and JSON backup.
 */
(function (global) {
    'use strict';

    const VERSION = '1.0.0';
    const STYLE_ID = 'kk-sets-library-styles';
    const TOMBSTONE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

    const ACCENTS = {
        blue: {
            bg: 'bg-blue',
            text: 'text-blue',
            softBg: 'bg-blue/15 text-blue',
            cardActive: 'bg-blue/10 border-blue shadow-hard-sm',
            bar: 'bg-blue',
        },
        pink: {
            bg: 'bg-pink',
            text: 'text-pink',
            softBg: 'bg-pink/15 text-pink',
            cardActive: 'bg-pink/10 border-pink shadow-hard-sm',
            bar: 'bg-pink',
        },
        orange: {
            bg: 'bg-orange',
            text: 'text-orange',
            softBg: 'bg-orange/15 text-orange',
            cardActive: 'bg-orange/10 border-orange shadow-hard-sm',
            bar: 'bg-orange',
        },
        green: {
            bg: 'bg-green',
            text: 'text-green',
            softBg: 'bg-green/15 text-green',
            cardActive: 'bg-green/10 border-green shadow-hard-sm',
            bar: 'bg-green',
        },
    };

    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function deepClone(val) {
        if (val === undefined) return undefined;
        try {
            return JSON.parse(JSON.stringify(val));
        } catch (_) {
            return val;
        }
    }

    function parseTimestamp(val, fallback = 0) {
        if (typeof val === 'number' && Number.isFinite(val)) return val;
        if (typeof val === 'string' && val.trim()) {
            const num = Number(val);
            if (Number.isFinite(num) && num > 0) return num;
            const parsed = Date.parse(val);
            if (Number.isFinite(parsed)) return parsed;
        }
        return fallback;
    }

    function makeSetId(prefix = 'set') {
        return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    }

    function normalizeSetRecord(raw, fallbackTitle = 'Untitled Set') {
        if (!raw || typeof raw !== 'object') return null;
        const copy = deepClone(raw) || {};
        const now = Date.now();
        const rawName = typeof copy.name === 'string' ? copy.name.trim() : '';
        const rawTitle = typeof copy.title === 'string' ? copy.title.trim() : '';
        const hasDistinctLegacyName = !copy._kkSetsV1 && rawName !== '' && rawTitle !== '' && rawName !== rawTitle;
        const sheetTitle = copy.sheetTitle !== undefined
            ? copy.sheetTitle
            : (hasDistinctLegacyName ? rawTitle : undefined);
        const titleStr = (hasDistinctLegacyName ? rawName : (rawTitle || rawName || fallbackTitle)) || fallbackTitle;
        const createdAt = parseTimestamp(copy.createdAt, 0)
            || parseTimestamp(copy.created_at, 0)
            || parseTimestamp(copy.updated, 0)
            || parseTimestamp(copy.updatedAt, 0)
            || parseTimestamp(copy.lastUsed, 0)
            || now;
        const updated = parseTimestamp(copy.updated, 0)
            || parseTimestamp(copy.updatedAt, 0)
            || parseTimestamp(copy.lastUsed, 0)
            || parseTimestamp(copy.lastAccessed, 0)
            || parseTimestamp(copy.last_used, 0)
            || createdAt;

        const id = (copy.id !== undefined && copy.id !== null && String(copy.id).trim() !== '')
            ? copy.id
            : makeSetId();

        const normalized = {
            ...copy,
            id,
            title: titleStr,
            name: titleStr,
            createdAt,
            updated,
            updatedAt: updated,
            lastUsed: parseTimestamp(copy.lastUsed, updated),
            usageCount: Number.isFinite(Number(copy.usageCount)) ? Math.max(0, Math.floor(Number(copy.usageCount))) : 0,
            _kkSetsV1: true,
        };
        if (sheetTitle !== undefined) {
            normalized.sheetTitle = sheetTitle;
        }
        return normalized;
    }

    function pruneDeletedIds(rawMap, now = Date.now()) {
        const clean = {};
        if (!rawMap || typeof rawMap !== 'object') return clean;
        for (const [k, v] of Object.entries(rawMap)) {
            const ts = parseTimestamp(v, 0);
            if (ts > 0 && now - ts <= TOMBSTONE_TTL_MS) {
                clean[String(k)] = ts;
            }
        }
        return clean;
    }

    function isSeedRecord(set) {
        return Boolean(set && (set.isSeed === true || String(set.id || '').startsWith('seed_')));
    }

    function mergeSets(localSets = [], cloudSets = [], deletedIds = {}, options = {}) {
        const now = Date.now();
        const fallbackTitle = options.fallbackTitle || 'Untitled Set';
        const tombstones = pruneDeletedIds(deletedIds, now);

        const normLocal = (Array.isArray(localSets) ? localSets : [])
            .map((s) => normalizeSetRecord(s, fallbackTitle))
            .filter(Boolean);
        const normCloud = (Array.isArray(cloudSets) ? cloudSets : [])
            .map((s) => normalizeSetRecord(s, fallbackTitle))
            .filter(Boolean);

        const cloudHasReal = normCloud.some((s) => !isSeedRecord(s));
        const localSeedOnly = normLocal.length > 0 && normLocal.every(isSeedRecord);
        const baseLocal = (localSeedOnly && cloudHasReal) ? [] : normLocal;

        const byId = new Map();
        const applyRecord = (rec) => {
            const key = String(rec.id);
            const tombTs = tombstones[key] || 0;
            if (tombTs >= (rec.updated || 0)) return;
            const prev = byId.get(key);
            if (!prev || (rec.updated || 0) >= (prev.updated || 0)) {
                byId.set(key, {
                    ...prev,
                    ...rec,
                    usageCount: Math.max(rec.usageCount || 0, prev ? (prev.usageCount || 0) : 0),
                });
            }
        };

        baseLocal.forEach(applyRecord);
        normCloud.forEach(applyRecord);

        return {
            sets: Array.from(byId.values()).sort((a, b) => (b.updated || 0) - (a.updated || 0)),
            deletedIds: tombstones,
        };
    }

    const SIGNATURE_META_KEYS = new Set([
        'id', 'title', 'name', 'createdAt', 'created_at', 'updated', 'updatedAt',
        'lastUsed', 'lastAccessed', 'last_used', 'usageCount', '_kkSetsV1', 'isSeed', 'sheetTitle'
    ]);

    function stableStringify(val) {
        if (val === null || typeof val !== 'object') return JSON.stringify(val);
        if (Array.isArray(val)) return '[' + val.map(stableStringify).join(',') + ']';
        const keys = Object.keys(val).sort();
        return '{' + keys.map((k) => JSON.stringify(k) + ':' + stableStringify(val[k])).join(',') + '}';
    }

    function getSetContentSignature(rec) {
        if (!rec || typeof rec !== 'object') return '';
        const title = String(rec.title || rec.name || '').trim().toLowerCase();
        const payload = {};
        for (const k of Object.keys(rec)) {
            if (!SIGNATURE_META_KEYS.has(k) && rec[k] !== undefined) {
                payload[k] = rec[k];
            }
        }
        try {
            return `${title}::${stableStringify(payload)}`;
        } catch (_) {
            return `${title}::${String(rec.id || '')}`;
        }
    }

    function dedupeSets(list, { activeId = null } = {}) {
        const arr = Array.isArray(list) ? list : [];
        const bySig = new Map();
        const removedIds = [];
        let nextActiveId = activeId;

        for (const raw of arr) {
            if (!raw || typeof raw !== 'object') continue;
            const sig = getSetContentSignature(raw);
            if (!sig) continue;
            const existing = bySig.get(sig);
            if (!existing) {
                bySig.set(sig, raw);
                continue;
            }
            // Keep the record with higher updated timestamp (or activeId / higher usageCount)
            const existingIsActive = activeId !== null && String(existing.id) === String(activeId);
            const rawIsActive = activeId !== null && String(raw.id) === String(activeId);
            const keepRaw = (!existingIsActive && rawIsActive) ||
                (!existingIsActive && !rawIsActive && (raw.updated || 0) > (existing.updated || 0));

            if (keepRaw) {
                raw.usageCount = Math.max(raw.usageCount || 0, existing.usageCount || 0);
                if (existingIsActive) nextActiveId = raw.id;
                if (existing.id !== undefined && String(existing.id) !== String(raw.id)) {
                    removedIds.push(String(existing.id));
                }
                bySig.set(sig, raw);
            } else {
                existing.usageCount = Math.max(existing.usageCount || 0, raw.usageCount || 0);
                if (rawIsActive) nextActiveId = existing.id;
                if (raw.id !== undefined && String(raw.id) !== String(existing.id)) {
                    removedIds.push(String(raw.id));
                }
            }
        }

        return {
            sets: Array.from(bySig.values()).sort((a, b) => (b.updated || 0) - (a.updated || 0)),
            removedIds,
            nextActiveId,
        };
    }

    function ensureStyles() {
        if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
        let hasBaseTokens = false;
        try {
            if (typeof getComputedStyle === 'function' && document.documentElement) {
                hasBaseTokens = Boolean(getComputedStyle(document.documentElement).getPropertyValue('--surface-card-rgb').trim());
            }
        } catch (_) {
            hasBaseTokens = false;
        }
        const fallbackTokenCss = hasBaseTokens ? '' : `
            :root {
                --color-pink-rgb: 255 71 133;
                --color-orange-rgb: 255 126 51;
                --color-green-rgb: 0 208 99;
                --color-blue-rgb: 30 167 253;
                --on-pink-rgb: 255 255 255;
                --on-orange-rgb: 255 255 255;
                --on-green-rgb: 15 23 42;
                --on-blue-rgb: 255 255 255;
                --bg-primary-rgb: 248 250 252;
                --bg-secondary-rgb: 255 255 255;
                --bg-tertiary-rgb: 226 232 240;
                --surface-card-rgb: 255 255 255;
                --text-primary-rgb: 30 41 59;
                --text-secondary-rgb: 71 85 105;
                --text-tertiary-rgb: 148 163 184;
                --ink-rgb: 30 41 59;
                --border-primary-rgb: 51 65 85;
                --border-secondary-rgb: 203 213 225;
                --border-primary: rgb(51 65 85);
                --shadow-color: rgb(51 65 85);
                --color-blue: rgb(30 167 253);
            }
            .dark {
                --color-pink-rgb: 255 71 133;
                --color-orange-rgb: 255 126 51;
                --color-green-rgb: 0 208 99;
                --color-blue-rgb: 30 167 253;
                --on-pink-rgb: 255 255 255;
                --on-orange-rgb: 255 255 255;
                --on-green-rgb: 15 23 42;
                --on-blue-rgb: 255 255 255;
                --bg-primary-rgb: 2 6 23;
                --bg-secondary-rgb: 15 23 42;
                --bg-tertiary-rgb: 30 41 59;
                --surface-card-rgb: 15 23 42;
                --text-primary-rgb: 248 250 252;
                --text-secondary-rgb: 148 163 184;
                --text-tertiary-rgb: 100 116 139;
                --ink-rgb: 248 250 252;
                --border-primary-rgb: 71 85 105;
                --border-secondary-rgb: 30 41 59;
                --border-primary: rgb(71 85 105);
                --shadow-color: #000000;
                --color-blue: rgb(30 167 253);
            }
        `;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = fallbackTokenCss + `
            .kk-sets-drawer-overlay {
                position: fixed;
                inset: 0;
                z-index: 540;
                background: rgba(15, 23, 42, 0.58);
                backdrop-filter: blur(6px);
                -webkit-backdrop-filter: blur(6px);
                display: flex;
                justify-content: flex-end;
                opacity: 0;
                visibility: hidden;
                pointer-events: none;
                transition: opacity 0.2s ease, visibility 0.2s ease;
            }
            .kk-sets-drawer-overlay.open {
                opacity: 1;
                visibility: visible;
                pointer-events: auto;
            }
            .kk-sets-drawer-panel {
                width: min(100vw, 24rem);
                height: 100%;
                display: flex;
                flex-direction: column;
                overflow: hidden;
                transform: translateX(100%);
                transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
            }
            .kk-sets-drawer-overlay.open .kk-sets-drawer-panel {
                transform: translateX(0);
            }
            .kk-sets-modal-overlay,
            .kk-sets-confirm-overlay {
                position: fixed;
                inset: 0;
                background: rgba(15, 23, 42, 0.62);
                backdrop-filter: blur(8px);
                -webkit-backdrop-filter: blur(8px);
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 1rem;
                opacity: 0;
                visibility: hidden;
                pointer-events: none;
                transition: opacity 0.18s ease, visibility 0.18s ease;
            }
            .kk-sets-modal-overlay { z-index: 570; }
            .kk-sets-confirm-overlay { z-index: 580; }
            .kk-sets-modal-overlay.open,
            .kk-sets-confirm-overlay.open {
                opacity: 1;
                visibility: visible;
                pointer-events: auto;
            }
            .kk-sets-modal-card {
                transform: scale(0.93) translateY(8px);
                opacity: 0;
                transition: transform 0.22s cubic-bezier(0.175, 0.885, 0.32, 1.275), opacity 0.18s ease;
            }
            .kk-sets-modal-overlay.open .kk-sets-modal-card,
            .kk-sets-confirm-overlay.open .kk-sets-modal-card {
                transform: scale(1) translateY(0);
                opacity: 1;
            }
            .kk-sets-btn {
                font-family: 'Fredoka', sans-serif;
                font-weight: 700;
                text-transform: uppercase;
                letter-spacing: 0.05em;
                border: 3px solid var(--border-primary, #1e293b);
                box-shadow: 0 4px 0 var(--shadow-color, #1e293b);
                transition: transform 0.12s ease, box-shadow 0.12s ease, background-color 0.15s ease, color 0.15s ease;
                cursor: pointer;
                user-select: none;
            }
            .kk-sets-btn:hover:not(:disabled) {
                transform: translateY(-2px);
                box-shadow: 0 6px 0 var(--shadow-color, #1e293b);
            }
            .kk-sets-btn:active:not(:disabled) {
                transform: translateY(4px);
                box-shadow: 0 0 0 var(--shadow-color, #1e293b);
            }
            .kk-sets-btn:disabled {
                opacity: 0.45;
                cursor: not-allowed;
            }
            .kk-sets-btn:focus-visible,
            .kk-sets-input:focus-visible {
                outline: 3px solid var(--color-blue, #1ea7fd);
                outline-offset: 2px;
            }
            @media print {
                .kk-sets-drawer-overlay,
                .kk-sets-modal-overlay,
                .kk-sets-confirm-overlay,
                .kk-sets-bar {
                    display: none !important;
                }
            }
        `;
        document.head.appendChild(style);
    }

    function create(config = {}) {
        ensureStyles();

        const accent = ACCENTS[config.accentColor] || ACCENTS.blue;
        const unitLabel = config.unitLabel || 'set';
        const unitPlural = config.unitLabelPlural || `${unitLabel}s`;
        const capUnit = unitLabel.charAt(0).toUpperCase() + unitLabel.slice(1);
        const capPlural = unitPlural.charAt(0).toUpperCase() + unitPlural.slice(1);
        const untitledLabel = config.untitledLabel || `Untitled ${capUnit}`;
        const unsavedSessionLabel = config.unsavedSessionLabel || 'Unsaved Session';
        const drawerTitle = config.title || 'My Library';
        const appId = config.appId || config.cloudToolKey || 'klasskit-app';
        const instanceId = config.id || `kk-sets-${Math.random().toString(36).slice(2, 8)}`;

        const storageKey = config.storageKey || `klasskit_${appId}_v1`;
        const libraryKey = config.libraryKey || `klasskit_${appId}_sets_v1`;
        const metaKey = config.metaKey || `${storageKey}__meta`;
        const cloudToolKey = config.cloudToolKey || appId;
        const useToolSetsTable = Boolean(config.useToolSetsTable && cloudToolKey);
        let toolSetsTableAvailable = useToolSetsTable;
        const themeClass = typeof config.themeClass === 'string' ? config.themeClass.trim() : '';
        const withTheme = (base) => (themeClass ? `${base} ${themeClass}` : base);

        let sets = [];
        let currentId = null;
        let currentTitle = untitledLabel;
        let hasUnsavedChanges = false;
        let deletedIds = {};
        let sortMode = 'recent';
        let syncStatusText = 'Local';
        let cloudPillText = 'Saved Locally';
        let quotaWarned = false;
        let workspaceTimer = null;
        let cloudTimer = null;
        let cloudSyncPromise = null;
        let cloudSyncQueued = false;
        let lastSavedSnapshot = null;
        let lastLocalSavedAt = 0;

        let saveModalTargetId = null;
        let confirmResolve = null;
        let isSelectionMode = false;
        const selectedIds = new Set();

        function notify(msg, type = 'success') {
            if (typeof config.onToast === 'function') {
                config.onToast(msg, type);
                return;
            }
            if (typeof global.showToast === 'function') {
                global.showToast(msg, type);
                return;
            }
            if (typeof document === 'undefined' || !document.body) return;
            let host = document.getElementById('kk-sets-toast-host');
            if (!host) {
                host = document.createElement('div');
                host.id = 'kk-sets-toast-host';
                host.className = 'no-print print:hidden';
                host.style.cssText = 'position:fixed;bottom:1.5rem;left:50%;transform:translateX(-50%);z-index:620;display:flex;flex-direction:column;gap:0.5rem;pointer-events:none;';
                document.body.appendChild(host);
            }
            const toneStyles = {
                success: 'background:rgb(var(--color-green-rgb,0 208 99));color:rgb(var(--on-green-rgb,15 23 42));',
                error: 'background:rgb(var(--color-pink-rgb,255 71 133));color:rgb(var(--on-pink-rgb,255 255 255));',
                warning: 'background:rgb(var(--color-orange-rgb,255 126 51));color:rgb(var(--on-orange-rgb,255 255 255));',
                info: 'background:rgb(var(--surface-card-rgb,255 255 255));color:rgb(var(--text-primary-rgb,30 41 59));',
            };
            const el = document.createElement('div');
            el.style.cssText = `${toneStyles[type] || toneStyles.success}border:2px solid var(--border-primary,#1e293b);box-shadow:2px 3px 0 var(--shadow-color,#1e293b);padding:0.55rem 1rem;border-radius:1rem;font-family:Fredoka,sans-serif;font-weight:700;font-size:0.75rem;text-transform:uppercase;letter-spacing:0.04em;pointer-events:auto;transition:opacity 0.2s ease,transform 0.2s ease;`;
            el.textContent = String(msg || '');
            host.appendChild(el);
            setTimeout(() => {
                el.style.opacity = '0';
                el.style.transform = 'translateY(8px)';
                setTimeout(() => el.remove(), 220);
            }, 2600);
        }

        function refreshIcons() {
            if (global.lucide && typeof global.lucide.createIcons === 'function') {
                global.lucide.createIcons();
            }
        }

        function safeLocalGet(key) {
            try {
                return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
            } catch (_) {
                return null;
            }
        }

        function safeLocalSet(key, val) {
            if (typeof localStorage === 'undefined') return false;
            try {
                localStorage.setItem(key, val);
                return true;
            } catch (_) {
                if (!quotaWarned) {
                    quotaWarned = true;
                    notify('Device storage is full — remove unused sets to free up space.', 'warning');
                    setTimeout(() => { quotaWarned = false; }, 10000);
                }
                return false;
            }
        }

        function getWorkspaceSnapshot() {
            if (typeof config.getWorkspace === 'function') {
                return deepClone(config.getWorkspace()) || {};
            }
            return deepClone(lastSavedSnapshot) || {};
        }

        function persistWorkspaceLocal() {
            clearTimeout(workspaceTimer);
            workspaceTimer = null;
            const ws = getWorkspaceSnapshot();
            lastSavedSnapshot = ws;
            lastLocalSavedAt = Date.now();
            safeLocalSet(storageKey, JSON.stringify(ws));
            persistMetaLocal();
        }

        function persistMetaLocal() {
            deletedIds = pruneDeletedIds(deletedIds);
            safeLocalSet(metaKey, JSON.stringify({
                id: currentId,
                title: currentTitle,
                unsaved: hasUnsavedChanges,
                updated: Date.now(),
                deletedIds,
            }));
        }

        function persistLibraryLocal() {
            safeLocalSet(libraryKey, JSON.stringify(sets));
        }

        function notifyStateChange() {
            if (typeof config.onStateChange === 'function') {
                config.onStateChange({
                    currentId,
                    currentTitle,
                    hasUnsavedChanges,
                    sets,
                    syncStatusText,
                    cloudPillText,
                });
            }
        }

        function updateStatusTexts(cloudConnected, label) {
            const sandbox = typeof global.isSandbox === 'function' ? global.isSandbox() : !cloudConnected;
            if (label) {
                syncStatusText = label;
            } else if (cloudConnected) {
                syncStatusText = 'Cloud';
            } else {
                syncStatusText = 'Local';
            }

            if (cloudConnected) {
                cloudPillText = 'Synced to KlassKit Cloud';
            } else if (sandbox && typeof global.promptSignInForCloud === 'function') {
                cloudPillText = 'Guest Mode · Sign in to sync';
            } else if (typeof global.loadProgress === 'function') {
                cloudPillText = 'Saved Locally';
            } else {
                cloudPillText = 'Offline · Saved Locally';
            }

            if (cloudPillEl) {
                cloudPillEl.textContent = cloudPillText;
                cloudPillEl.classList.toggle('cursor-pointer', !cloudConnected && sandbox);
                cloudPillEl.classList.toggle('hover:text-blue', !cloudConnected && sandbox);
                cloudPillEl.title = (!cloudConnected && sandbox) ? 'Sign in to sync your sets to KlassKit Cloud' : '';
            }
            const miniSync = findBarSyncEl();
            if (miniSync) {
                miniSync.textContent = syncStatusText;
                miniSync.classList.toggle('cursor-pointer', !cloudConnected && sandbox);
                miniSync.classList.toggle('hover:text-blue', !cloudConnected && sandbox);
                miniSync.title = (!cloudConnected && sandbox) ? 'Guest Mode · Click to sign in and save to cloud' : '';
            }
            notifyStateChange();
        }

        function findActiveRecord() {
            if (currentId === null || currentId === undefined) return null;
            return sets.find((s) => String(s.id) === String(currentId)) || null;
        }

        const TOOL_SET_WRAPPER_KEYS = new Set([
            'id', 'createdAt', 'created_at', 'updated', 'updatedAt',
            'lastUsed', 'last_used', 'usageCount', '_kkSetsV1'
        ]);

        function getSupabaseClient() {
            if (typeof global.db !== 'undefined' && global.db && typeof global.db.from === 'function') {
                return global.db;
            }
            if (typeof db !== 'undefined' && db && typeof db.from === 'function') {
                return db;
            }
            return null;
        }

        function isMissingToolSetsError(err) {
            if (!err) return false;
            const code = String(err.code || '').toUpperCase();
            const msg = String(err.message || err.details || err.hint || '').toLowerCase();
            return code === '42P01'
                || code === 'PGRST205'
                || (msg.includes('tool_sets') && (
                    msg.includes('does not exist')
                    || msg.includes('schema cache')
                    || msg.includes('could not find')
                ));
        }

        function formatIsoTs(val, fallbackMs = Date.now()) {
            const ms = parseTimestamp(val, fallbackMs);
            return new Date(ms > 0 ? ms : Date.now()).toISOString();
        }

        function buildToolSetRow(userId, rec) {
            const cloned = typeof config.prepareCloudSet === 'function'
                ? (config.prepareCloudSet(deepClone(rec)) || deepClone(rec))
                : deepClone(rec);
            let body = {};
            if (cloned && typeof cloned === 'object') {
                for (const k of Object.keys(cloned)) {
                    if (!TOOL_SET_WRAPPER_KEYS.has(k) && cloned[k] !== undefined) {
                        body[k] = cloned[k];
                    }
                }
            }
            if (typeof global.sanitizeCloudPayload === 'function') {
                body = global.sanitizeCloudPayload(body);
            }
            if (!body || typeof body !== 'object' || Array.isArray(body)) {
                body = {};
            }
            const cleanTitle = String(rec?.title || rec?.name || untitledLabel).trim().slice(0, 200) || untitledLabel;
            const summary = typeof config.getSetMeta === 'function'
                ? String(config.getSetMeta(rec) || '').trim().slice(0, 160)
                : '';
            const nowMs = Date.now();
            const createdMs = parseTimestamp(rec?.createdAt ?? rec?.created_at, nowMs);
            const updatedMs = parseTimestamp(rec?.updated ?? rec?.updatedAt, createdMs);
            const lastUsedMs = parseTimestamp(rec?.lastUsed ?? rec?.last_used, updatedMs);
            return {
                user_id: userId,
                tool_key: cloudToolKey,
                client_id: String(rec.id),
                title: cleanTitle,
                summary,
                data: body,
                usage_count: Math.max(0, Math.floor(Number(rec?.usageCount) || 0)),
                last_used: new Date(lastUsedMs > 0 ? lastUsedMs : updatedMs).toISOString(),
                created_at: new Date(createdMs > 0 ? createdMs : nowMs).toISOString(),
                updated_at: new Date(updatedMs > 0 ? updatedMs : nowMs).toISOString(),
            };
        }

        function hydrateToolSetRow(row) {
            if (!row || typeof row !== 'object') return null;
            const body = (row.data && typeof row.data === 'object' && !Array.isArray(row.data))
                ? deepClone(row.data)
                : {};
            const nowMs = Date.now();
            const createdAt = parseTimestamp(row.created_at, nowMs);
            const updated = parseTimestamp(row.updated_at, createdAt);
            const lastUsed = parseTimestamp(row.last_used, updated);
            const title = String(row.title || body.title || body.name || untitledLabel).trim() || untitledLabel;
            const raw = {
                ...body,
                id: row.client_id,
                title,
                name: title,
                createdAt,
                updated,
                updatedAt: updated,
                lastUsed,
                usageCount: Math.max(0, Math.floor(Number(row.usage_count) || 0)),
                _kkSetsV1: true,
            };
            const hydrated = typeof config.hydrateCloudSet === 'function'
                ? (config.hydrateCloudSet(raw) || raw)
                : raw;
            const pinned = (hydrated && typeof hydrated === 'object')
                ? { ...hydrated, id: row.client_id }
                : raw;
            return normalizeSetRecord(pinned, untitledLabel);
        }

        async function getAuthenticatedCloudUser() {
            const client = getSupabaseClient();
            if (!client) return null;
            const user = typeof global.getCloudUser === 'function' ? await global.getCloudUser() : null;
            const sandbox = typeof global.isSandbox === 'function' ? global.isSandbox() : !user;
            if (!user || sandbox || user.is_sandbox) return null;
            return user;
        }

        async function deleteToolSetRows(clientIds) {
            if (!toolSetsTableAvailable) return false;
            const ids = Array.from(new Set((Array.isArray(clientIds) ? clientIds : []).map((id) => String(id || '').trim()).filter(Boolean)));
            if (!ids.length) return true;
            const user = await getAuthenticatedCloudUser();
            const client = getSupabaseClient();
            if (!user || !client) return false;

            for (let i = 0; i < ids.length; i += 50) {
                const chunk = ids.slice(i, i + 50);
                const { error } = await client
                    .from('tool_sets')
                    .delete()
                    .eq('user_id', user.id)
                    .eq('tool_key', cloudToolKey)
                    .in('client_id', chunk);
                if (error) {
                    if (isMissingToolSetsError(error)) {
                        toolSetsTableAvailable = false;
                        return false;
                    }
                    console.warn(`[KlassKitSets:${appId}] tool_sets delete failed:`, error);
                    return false;
                }
            }
            return true;
        }

        async function upsertToolSetRows(records, prevIdToRemove = null) {
            if (!toolSetsTableAvailable) return false;
            const list = Array.isArray(records) ? records.filter((r) => r && r.id !== undefined && r.id !== null) : [];
            const user = await getAuthenticatedCloudUser();
            const client = getSupabaseClient();
            if (!user || !client) return false;

            if (prevIdToRemove !== null && prevIdToRemove !== undefined) {
                const okDel = await deleteToolSetRows([String(prevIdToRemove)]);
                if (!okDel && !toolSetsTableAvailable) return false;
            }
            if (!list.length) return true;

            for (let i = 0; i < list.length; i += 25) {
                const chunk = list.slice(i, i + 25).map((r) => buildToolSetRow(user.id, r));
                const { error } = await client
                    .from('tool_sets')
                    .upsert(chunk, { onConflict: 'user_id,tool_key,client_id' });
                if (error) {
                    if (isMissingToolSetsError(error)) {
                        toolSetsTableAvailable = false;
                        return false;
                    }
                    console.warn(`[KlassKitSets:${appId}] tool_sets upsert failed:`, error);
                    return false;
                }
            }
            return true;
        }

        async function touchToolSetRow(rec) {
            if (!toolSetsTableAvailable || !rec || rec.id === undefined || rec.id === null) return false;
            const user = await getAuthenticatedCloudUser();
            const client = getSupabaseClient();
            if (!user || !client) return false;

            const { error } = await client
                .from('tool_sets')
                .update({
                    usage_count: Math.max(0, Math.floor(Number(rec.usageCount) || 0)),
                    last_used: formatIsoTs(rec.lastUsed || Date.now()),
                })
                .eq('user_id', user.id)
                .eq('tool_key', cloudToolKey)
                .eq('client_id', String(rec.id));
            if (error) {
                if (isMissingToolSetsError(error)) {
                    toolSetsTableAvailable = false;
                    return false;
                }
                console.warn(`[KlassKitSets:${appId}] tool_sets touch failed:`, error);
                return false;
            }
            return true;
        }

        // --- Inject Drawer, Save Modal, Confirm Modal & Hidden File Input ---
        const drawerOverlay = document.createElement('div');
        drawerOverlay.id = `${instanceId}-drawer`;
        drawerOverlay.className = withTheme('kk-sets-drawer-overlay font-body no-print print:hidden');
        drawerOverlay.setAttribute('role', 'dialog');
        drawerOverlay.setAttribute('aria-modal', 'true');
        drawerOverlay.setAttribute('aria-labelledby', `${instanceId}-drawer-title`);
        drawerOverlay.setAttribute('aria-hidden', 'true');

        drawerOverlay.innerHTML = `
            <aside class="kk-sets-drawer-panel bg-card border-l-4 border-line shadow-hard-lg text-ink">
                <div class="p-4 sm:p-5 border-b-3 border-line-muted flex items-center justify-between gap-3 shrink-0">
                    <div class="flex items-center gap-2.5 min-w-0">
                        <div class="w-10 h-10 rounded-xl ${accent.bg} text-white border-2 border-line shadow-hard-sm flex items-center justify-center shrink-0">
                            <i data-lucide="library" class="w-5 h-5"></i>
                        </div>
                        <div class="min-w-0">
                            <h2 id="${instanceId}-drawer-title" class="font-heading font-bold text-lg uppercase tracking-tight leading-none text-ink">${escapeHtml(drawerTitle)}</h2>
                            <span data-role="cloud-pill" class="text-[10px] font-extrabold uppercase tracking-wider text-ink-muted block mt-0.5">${escapeHtml(cloudPillText)}</span>
                        </div>
                    </div>
                    <button type="button" data-role="close-drawer" aria-label="Close My Library"
                        class="kk-sets-btn bg-canvas text-ink w-9 h-9 rounded-xl flex items-center justify-center shrink-0">
                        <i data-lucide="x" class="w-4 h-4"></i>
                    </button>
                </div>

                <div class="p-4 border-b-2 border-line-muted space-y-2.5 shrink-0 bg-surface-muted/70">
                    <div class="grid grid-cols-2 gap-2">
                        <button type="button" data-role="new-set"
                            class="kk-sets-btn bg-card text-ink py-2 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5">
                            <i data-lucide="file-plus" class="w-3.5 h-3.5 text-blue"></i>
                            <span class="truncate">New ${escapeHtml(capUnit)}</span>
                        </button>
                        <button type="button" data-role="save-current"
                            class="kk-sets-btn bg-green text-on-green py-2 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5">
                            <i data-lucide="save" class="w-3.5 h-3.5"></i>
                            <span>Save Current</span>
                        </button>
                    </div>
                    <div class="flex items-center gap-2">
                        <div class="relative flex-1 min-w-0">
                            <i data-lucide="search" class="w-3.5 h-3.5 text-ink-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"></i>
                            <input type="text" data-role="search" placeholder="Search saved ${escapeHtml(unitPlural)}..."
                                class="kk-sets-input w-full pl-8 pr-3 py-1.5 rounded-xl bg-card border-2 border-line-muted focus:border-blue text-xs font-bold text-ink outline-none">
                        </div>
                        <select data-role="sort" aria-label="Sort saved ${escapeHtml(unitPlural)}"
                            class="px-2 py-1.5 rounded-xl bg-card border-2 border-line-muted text-[11px] font-bold text-ink outline-none cursor-pointer">
                            <option value="recent">Recent</option>
                            <option value="alpha">A–Z</option>
                            <option value="popular">Popular</option>
                        </select>
                        <button type="button" data-role="toggle-select" title="Select multiple ${escapeHtml(unitPlural)}" aria-label="Select multiple ${escapeHtml(unitPlural)}" aria-pressed="false"
                            class="px-2.5 py-1.5 rounded-xl bg-card border-2 border-line-muted hover:border-blue text-[11px] font-extrabold text-ink flex items-center gap-1 shrink-0 cursor-pointer transition-colors">
                            <i data-lucide="check-square" class="w-3.5 h-3.5 text-blue"></i>
                            <span>Select</span>
                        </button>
                    </div>
                    <div data-role="bulk-bar" class="hidden items-center justify-between gap-2 pt-1">
                        <div class="flex items-center gap-2 min-w-0">
                            <button type="button" data-role="select-all"
                                class="px-2.5 py-1 rounded-lg bg-card border-2 border-line-muted hover:border-blue text-[11px] font-extrabold text-ink cursor-pointer transition-colors">
                                Select All
                            </button>
                            <span data-role="selected-count" class="text-[11px] font-extrabold text-ink-muted truncate">0 selected</span>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                            <button type="button" data-role="bulk-delete" disabled
                                class="kk-sets-btn bg-pink text-white py-1 px-2.5 rounded-lg text-[11px] flex items-center gap-1 disabled:opacity-40 disabled:pointer-events-none">
                                <i data-lucide="trash-2" class="w-3 h-3"></i>
                                <span>Delete</span>
                            </button>
                            <button type="button" data-role="bulk-cancel"
                                class="px-2.5 py-1 rounded-lg bg-canvas border-2 border-line-muted hover:border-line text-[11px] font-extrabold text-ink cursor-pointer transition-colors">
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>

                <div data-role="list" class="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-2.5"></div>
            </aside>
        `;

        const saveModalOverlay = document.createElement('div');
        saveModalOverlay.id = `${instanceId}-save-modal`;
        saveModalOverlay.className = withTheme('kk-sets-modal-overlay font-body no-print print:hidden');
        saveModalOverlay.setAttribute('role', 'dialog');
        saveModalOverlay.setAttribute('aria-modal', 'true');
        saveModalOverlay.setAttribute('aria-labelledby', `${instanceId}-save-title`);
        saveModalOverlay.setAttribute('aria-hidden', 'true');

        saveModalOverlay.innerHTML = `
            <div class="kk-sets-modal-card w-full max-w-sm bg-card/95 backdrop-blur-xl border-4 border-line rounded-[1.75rem] shadow-hard-lg overflow-hidden p-6 text-ink">
                <div class="w-14 h-14 mx-auto mb-3 rounded-2xl bg-green/15 text-green border-2 border-line shadow-hard-sm flex items-center justify-center">
                    <i data-lucide="bookmark-plus" class="w-7 h-7"></i>
                </div>
                <h2 id="${instanceId}-save-title" data-role="save-modal-title" class="font-heading font-bold text-xl uppercase tracking-tight text-center text-ink mb-1">Save ${escapeHtml(capUnit)}</h2>
                <p class="text-xs font-bold text-ink-muted text-center mb-4">Give this ${escapeHtml(unitLabel)} a clear classroom title.</p>

                <input type="text" data-role="name-input" maxlength="80" placeholder="e.g., Unit 3 Review"
                    class="kk-sets-input w-full px-4 py-3 rounded-xl bg-canvas border-3 border-line focus:border-blue text-sm font-extrabold text-ink outline-none mb-3">

                <label data-role="save-copy-wrap" class="hidden flex items-center gap-2 text-xs font-bold text-ink-muted mb-4 cursor-pointer select-none">
                    <input type="checkbox" data-role="save-copy-checkbox" class="w-4 h-4 rounded accent-blue cursor-pointer">
                    <span>Save as a brand-new copy in Library</span>
                </label>

                <div class="grid grid-cols-2 gap-3 mt-2">
                    <button type="button" data-role="save-cancel"
                        class="kk-sets-btn bg-canvas text-ink py-2.5 rounded-xl text-xs">
                        Cancel
                    </button>
                    <button type="button" data-role="save-confirm"
                        class="kk-sets-btn bg-green text-on-green py-2.5 rounded-xl text-xs">
                        Save ${escapeHtml(capUnit)}
                    </button>
                </div>
            </div>
        `;

        const confirmOverlay = document.createElement('div');
        confirmOverlay.id = `${instanceId}-confirm-modal`;
        confirmOverlay.className = withTheme('kk-sets-confirm-overlay font-body no-print print:hidden');
        confirmOverlay.setAttribute('role', 'dialog');
        confirmOverlay.setAttribute('aria-modal', 'true');
        confirmOverlay.setAttribute('aria-labelledby', `${instanceId}-confirm-title`);
        confirmOverlay.setAttribute('aria-hidden', 'true');

        confirmOverlay.innerHTML = `
            <div class="kk-sets-modal-card w-full max-w-sm bg-card/95 backdrop-blur-xl border-4 border-line rounded-[1.75rem] shadow-hard-lg overflow-hidden p-6 text-center text-ink">
                <div data-role="confirm-icon-wrap" class="w-14 h-14 mx-auto mb-3 rounded-2xl bg-pink/15 text-pink border-2 border-line shadow-hard-sm flex items-center justify-center">
                    <i data-lucide="triangle-alert" class="w-7 h-7"></i>
                </div>
                <h2 id="${instanceId}-confirm-title" data-role="confirm-title" class="font-heading font-bold text-xl uppercase tracking-tight text-ink mb-2">Confirm</h2>
                <p data-role="confirm-desc" class="text-sm font-semibold text-ink-muted mb-6"></p>
                <div class="grid grid-cols-2 gap-3">
                    <button type="button" data-role="confirm-cancel"
                        class="kk-sets-btn bg-canvas text-ink py-2.5 rounded-xl text-xs">
                        Cancel
                    </button>
                    <button type="button" data-role="confirm-ok"
                        class="kk-sets-btn bg-pink text-white py-2.5 rounded-xl text-xs">
                        Confirm
                    </button>
                </div>
            </div>
        `;

        const fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.accept = '.json,application/json';
        fileInput.className = 'sr-only';

        if (typeof document !== 'undefined' && document.body) {
            document.body.appendChild(drawerOverlay);
            document.body.appendChild(saveModalOverlay);
            document.body.appendChild(confirmOverlay);
            document.body.appendChild(fileInput);
        }

        const cloudPillEl = drawerOverlay.querySelector('[data-role="cloud-pill"]');
        if (cloudPillEl) {
            cloudPillEl.addEventListener('click', () => {
                if (typeof global.isSandbox === 'function' && global.isSandbox() && typeof global.promptSignInForCloud === 'function') {
                    global.promptSignInForCloud('cloud set sync');
                }
            });
        }
        const searchInput = drawerOverlay.querySelector('[data-role="search"]');
        const sortSelect = drawerOverlay.querySelector('[data-role="sort"]');
        const toggleSelectBtn = drawerOverlay.querySelector('[data-role="toggle-select"]');
        const bulkBarEl = drawerOverlay.querySelector('[data-role="bulk-bar"]');
        const selectAllBtn = drawerOverlay.querySelector('[data-role="select-all"]');
        const selectedCountEl = drawerOverlay.querySelector('[data-role="selected-count"]');
        const bulkDeleteBtn = drawerOverlay.querySelector('[data-role="bulk-delete"]');
        const bulkCancelBtn = drawerOverlay.querySelector('[data-role="bulk-cancel"]');
        const listEl = drawerOverlay.querySelector('[data-role="list"]');
        const saveModalTitleEl = saveModalOverlay.querySelector('[data-role="save-modal-title"]');
        const nameInput = saveModalOverlay.querySelector('[data-role="name-input"]');
        const saveCopyWrap = saveModalOverlay.querySelector('[data-role="save-copy-wrap"]');
        const saveCopyCheck = saveModalOverlay.querySelector('[data-role="save-copy-checkbox"]');
        const confirmTitleEl = confirmOverlay.querySelector('[data-role="confirm-title"]');
        const confirmDescEl = confirmOverlay.querySelector('[data-role="confirm-desc"]');
        const confirmOkBtn = confirmOverlay.querySelector('[data-role="confirm-ok"]');
        const confirmIconWrap = confirmOverlay.querySelector('[data-role="confirm-icon-wrap"]');

        function findBarSyncEl() {
            if (typeof document === 'undefined') return null;
            return document.querySelector(`[data-kk-sets-sync="${instanceId}"]`);
        }

        function renderInlineLibrary(target) {
            const orderedSets = [...sets].sort((a, b) => (b.updated || 0) - (a.updated || 0));
            const rows = orderedSets.length
                ? orderedSets.map((set) => {
                    const isActive = currentId !== null && String(set.id) === String(currentId);
                    const title = set.title || set.name || untitledLabel;
                    const customMeta = typeof config.getSetMeta === 'function'
                        ? String(config.getSetMeta(set) || '').trim()
                        : '';
                    const dateLabel = new Date(set.updated || Date.now()).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                    });
                    const meta = [customMeta, dateLabel].filter(Boolean).join(' · ');
                    return `
                        <div class="rounded-xl border-2 transition-colors flex items-center gap-1 p-1 ${isActive ? accent.cardActive : 'bg-canvas border-line-muted hover:border-blue'}">
                            <button type="button" data-kk-inline-set-id="${escapeHtml(String(set.id))}"
                                class="min-w-0 flex-1 text-left p-1.5 rounded-lg flex items-center gap-2">
                                <span class="w-7 h-7 rounded-lg ${isActive ? accent.softBg : 'bg-surface-muted text-ink-muted'} flex items-center justify-center shrink-0">
                                    <i data-lucide="${isActive ? 'check' : 'file-text'}" class="w-3.5 h-3.5"></i>
                                </span>
                                <span class="min-w-0 flex-1">
                                    <span class="block text-xs font-extrabold text-ink truncate">${escapeHtml(title)}</span>
                                    <span class="block text-[10px] font-bold text-ink-muted truncate">${escapeHtml(meta)}</span>
                                </span>
                            </button>
                            <button type="button" data-kk-inline-action="rename" data-set-id="${escapeHtml(String(set.id))}"
                                title="Rename ${escapeHtml(title)}" aria-label="Rename ${escapeHtml(title)}"
                                class="w-7 h-7 rounded-lg flex items-center justify-center text-ink-muted hover:text-blue hover:bg-blue/10 shrink-0">
                                <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                            </button>
                            <button type="button" data-kk-inline-action="delete" data-set-id="${escapeHtml(String(set.id))}"
                                title="Delete ${escapeHtml(title)}" aria-label="Delete ${escapeHtml(title)}"
                                class="w-7 h-7 rounded-lg flex items-center justify-center text-ink-muted hover:text-pink hover:bg-pink/10 shrink-0">
                                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                            </button>
                        </div>
                    `;
                }).join('')
                : `
                    <div class="p-4 rounded-xl border-2 border-dashed border-line-muted text-center">
                        <p class="text-xs font-extrabold text-ink-muted">No saved ${escapeHtml(unitPlural)} yet.</p>
                        <p class="text-[10px] font-bold text-ink-muted mt-1">Save your work to see it here.</p>
                    </div>
                `;

            target.innerHTML = `
                <section class="${withTheme('bg-card border-2 border-line rounded-2xl shadow-hard-sm flex flex-col h-full min-h-0 overflow-hidden text-ink')}">
                    <div class="px-3 py-2.5 border-b-2 border-line-muted flex items-center justify-between gap-2 shrink-0">
                        <div class="min-w-0">
                            <h3 class="text-xs font-black uppercase tracking-wide text-ink truncate">${escapeHtml(drawerTitle)}</h3>
                            <span class="text-[10px] font-bold text-ink-muted">${sets.length} ${escapeHtml(sets.length === 1 ? unitLabel : unitPlural)}</span>
                        </div>
                        <div class="flex items-center gap-1 shrink-0">
                            <button type="button" data-kk-inline-action="new" title="New ${escapeHtml(unitLabel)}" aria-label="New ${escapeHtml(unitLabel)}"
                                class="kk-sets-btn bg-card text-ink h-7 px-2 rounded-lg flex items-center justify-center gap-1">
                                <span class="text-[11px] font-extrabold">New</span>
                                <i data-lucide="plus" class="w-3.5 h-3.5 text-blue"></i>
                            </button>
                            <button type="button" data-kk-inline-action="save" title="Save current ${escapeHtml(unitLabel)}" aria-label="Save current ${escapeHtml(unitLabel)}"
                                class="kk-sets-btn bg-green text-on-green h-7 px-2 rounded-lg flex items-center justify-center gap-1">
                                <i data-lucide="save" class="w-3.5 h-3.5"></i>
                                <span class="text-[11px] font-extrabold">Save</span>
                            </button>
                            <button type="button" data-kk-inline-action="manage" title="Manage saved ${escapeHtml(unitPlural)}"
                                class="kk-sets-btn bg-canvas text-ink w-7 h-7 rounded-lg flex items-center justify-center" aria-label="Manage saved ${escapeHtml(unitPlural)}">
                                <i data-lucide="ellipsis" class="w-3.5 h-3.5"></i>
                            </button>
                        </div>
                    </div>
                    <div class="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-2.5 space-y-1.5" data-kk-inline-list>
                        ${rows}
                    </div>
                </section>
            `;

            target.querySelector('[data-kk-inline-action="new"]')?.addEventListener('click', createNew);
            target.querySelector('[data-kk-inline-action="save"]')?.addEventListener('click', manualSave);
            target.querySelector('[data-kk-inline-action="manage"]')?.addEventListener('click', openLibrary);
            target.querySelectorAll('[data-kk-inline-set-id]').forEach((button) => {
                button.addEventListener('click', () => loadSet(button.getAttribute('data-kk-inline-set-id')));
            });
            target.querySelectorAll('[data-kk-inline-action="rename"]').forEach((button) => {
                button.addEventListener('click', () => openSaveModal(button.getAttribute('data-set-id')));
            });
            target.querySelectorAll('[data-kk-inline-action="delete"]').forEach((button) => {
                button.addEventListener('click', () => deleteSet(button.getAttribute('data-set-id')));
            });
            refreshIcons();
        }

        function renderBar(explicitContainer) {
            notifyStateChange();
            if (typeof document === 'undefined') return;
            const target = explicitContainer
                || (typeof config.mountBar === 'string' ? document.querySelector(config.mountBar) : config.mountBar);
            if (!target) return;
            if (config.inlineLibrary) {
                renderInlineLibrary(target);
                return;
            }

            const activeRec = findActiveRecord();
            const displayTitle = activeRec
                ? (activeRec.title || activeRec.name || untitledLabel)
                : (currentTitle && currentTitle !== untitledLabel ? currentTitle : unsavedSessionLabel);
            const dotColor = hasUnsavedChanges ? 'bg-orange' : 'bg-green';
            const dotTitle = hasUnsavedChanges ? 'Unsaved changes (Ctrl+S to save)' : 'Saved';
            const hideNew = Boolean(
                config.hideNewInBar !== undefined
                    ? config.hideNewInBar
                    : config.hideExportInBar
            );

            if (config.barVariant === 'inline') {
                target.innerHTML = `
                    <div class="${withTheme('kk-sets-bar no-print print:hidden flex items-center gap-1.5 bg-card/85 border-2 border-line rounded-xl px-2 py-1 shadow-hard-sm text-ink')}">
                        <button type="button" data-kk-bar="rename" title="Click to rename or save ${escapeHtml(unitLabel)}"
                            class="flex items-center gap-1.5 min-w-0 max-w-[120px] text-left group cursor-pointer px-1">
                            <span class="w-2.5 h-2.5 rounded-full ${dotColor} shrink-0 border border-line/40" title="${dotTitle}"></span>
                            <span class="text-xs font-extrabold truncate text-ink group-hover:text-blue transition-colors">${escapeHtml(displayTitle)}</span>
                        </button>
                        <span data-kk-sets-sync="${instanceId}" class="hidden xl:inline-block px-1.5 py-0.5 rounded-md bg-surface-muted border border-line-muted text-[9px] font-black uppercase tracking-wider text-ink-muted shrink-0">${escapeHtml(syncStatusText)}</span>
                        <button type="button" data-kk-bar="open-library" title="Open My Library"
                            class="kk-sets-btn bg-canvas text-ink py-1 px-2 rounded-lg text-[11px] flex items-center gap-1 shrink-0">
                            <i data-lucide="library" class="w-3.5 h-3.5 text-blue shrink-0"></i>
                            <span class="hidden sm:inline">My Library</span>
                            <span class="px-1 py-0.5 rounded ${accent.softBg} text-[10px] font-black leading-none shrink-0">${sets.length}</span>
                        </button>
                        <button type="button" data-kk-bar="save" title="Save to Library (Ctrl+S)"
                            class="kk-sets-btn bg-green text-on-green py-1 px-2 rounded-lg text-[11px] flex items-center gap-1 shrink-0">
                            <i data-lucide="save" class="w-3.5 h-3.5"></i>
                            <span class="hidden sm:inline">Save</span>
                        </button>
                        ${hideNew ? '' : `
                            <button type="button" data-kk-bar="new-set" title="New ${escapeHtml(unitLabel)}" aria-label="New ${escapeHtml(unitLabel)}"
                                class="kk-sets-btn bg-card text-ink h-7 px-2 rounded-lg flex items-center justify-center gap-1 shrink-0">
                                <span class="text-[11px] font-extrabold">New</span>
                                <i data-lucide="plus" class="w-3.5 h-3.5 text-blue"></i>
                            </button>
                        `}
                    </div>
                `;
            } else {
                target.innerHTML = `
                    <div class="${withTheme('kk-sets-bar no-print print:hidden bg-card/85 border-2 border-line rounded-2xl p-2.5 shadow-hard-sm space-y-2 text-ink')}">
                        <div class="flex items-center justify-between gap-2 min-w-0">
                            <button type="button" data-kk-bar="rename" title="Click to rename or save ${escapeHtml(unitLabel)}"
                                class="flex items-center gap-1.5 min-w-0 flex-1 text-left group cursor-pointer">
                                <span class="w-2.5 h-2.5 rounded-full ${dotColor} shrink-0 border border-line/40" title="${dotTitle}"></span>
                                <span class="text-xs font-extrabold truncate text-ink group-hover:text-blue transition-colors">${escapeHtml(displayTitle)}</span>
                            </button>
                            <span data-kk-sets-sync="${instanceId}" class="px-1.5 py-0.5 rounded-md bg-surface-muted border border-line-muted text-[9px] font-black uppercase tracking-wider text-ink-muted shrink-0">${escapeHtml(syncStatusText)}</span>
                        </div>
                        <div class="flex items-center gap-1.5">
                            <button type="button" data-kk-bar="open-library" title="Open My Library"
                                class="kk-sets-btn flex-1 bg-canvas text-ink py-1.5 px-2.5 rounded-xl text-[11px] flex items-center justify-center gap-1.5 min-w-0">
                                <i data-lucide="library" class="w-3.5 h-3.5 text-blue shrink-0"></i>
                                <span class="truncate">My Library</span>
                                <span class="px-1.5 py-0.5 rounded-md ${accent.softBg} text-[10px] font-black leading-none shrink-0">${sets.length}</span>
                            </button>
                            <button type="button" data-kk-bar="save" title="Save to Library (Ctrl+S)"
                                class="kk-sets-btn bg-green text-on-green py-1.5 px-2.5 rounded-xl text-[11px] flex items-center justify-center gap-1 shrink-0">
                                <i data-lucide="save" class="w-3.5 h-3.5"></i>
                                <span>Save</span>
                            </button>
                            ${hideNew ? '' : `
                                <button type="button" data-kk-bar="new-set" title="New ${escapeHtml(unitLabel)}" aria-label="New ${escapeHtml(unitLabel)}"
                                    class="kk-sets-btn bg-card text-ink h-8 px-2.5 rounded-xl flex items-center justify-center gap-1 shrink-0">
                                    <span class="text-[11px] font-extrabold">New</span>
                                    <i data-lucide="plus" class="w-3.5 h-3.5 text-blue"></i>
                                </button>
                            `}
                        </div>
                    </div>
                `;
            }

            target.querySelector('[data-kk-bar="rename"]')?.addEventListener('click', () => openSaveModal());
            target.querySelector('[data-kk-bar="open-library"]')?.addEventListener('click', () => openLibrary());
            target.querySelector('[data-kk-bar="save"]')?.addEventListener('click', () => manualSave());
            target.querySelector('[data-kk-bar="new-set"]')?.addEventListener('click', () => createNew());
            target.querySelector(`[data-kk-sets-sync="${instanceId}"]`)?.addEventListener('click', () => {
                if (typeof global.isSandbox === 'function' && global.isSandbox() && typeof global.promptSignInForCloud === 'function') {
                    global.promptSignInForCloud('cloud set sync');
                }
            });

            refreshIcons();
        }

        function updateSelectionToolbar(visibleList = []) {
            const validIds = new Set(sets.map((s) => String(s.id)));
            for (const id of Array.from(selectedIds)) {
                if (!validIds.has(id)) selectedIds.delete(id);
            }
            if (sets.length === 0 && isSelectionMode) {
                isSelectionMode = false;
                selectedIds.clear();
            }

            if (toggleSelectBtn) {
                toggleSelectBtn.classList.toggle('hidden', sets.length === 0);
                toggleSelectBtn.setAttribute('aria-pressed', isSelectionMode ? 'true' : 'false');
                toggleSelectBtn.className = isSelectionMode
                    ? 'px-2.5 py-1.5 rounded-xl bg-blue/15 border-2 border-blue text-[11px] font-extrabold text-blue flex items-center gap-1 shrink-0 cursor-pointer transition-colors'
                    : 'px-2.5 py-1.5 rounded-xl bg-card border-2 border-line-muted hover:border-blue text-[11px] font-extrabold text-ink flex items-center gap-1 shrink-0 cursor-pointer transition-colors';
            }
            if (bulkBarEl) {
                bulkBarEl.classList.toggle('hidden', !isSelectionMode);
                bulkBarEl.classList.toggle('flex', isSelectionMode);
            }
            if (!isSelectionMode) return;

            const visibleIds = visibleList.map((s) => String(s.id));
            const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));
            if (selectAllBtn) {
                selectAllBtn.textContent = allVisibleSelected ? 'Deselect All' : 'Select All';
                selectAllBtn.disabled = visibleIds.length === 0;
            }
            const selCount = selectedIds.size;
            if (selectedCountEl) {
                selectedCountEl.textContent = `${selCount} selected`;
            }
            if (bulkDeleteBtn) {
                bulkDeleteBtn.disabled = selCount === 0;
                const labelEl = bulkDeleteBtn.querySelector('span');
                if (labelEl) labelEl.textContent = selCount > 0 ? `Delete (${selCount})` : 'Delete';
            }
        }

        function getFilteredSortedSets() {
            const query = (searchInput?.value || '').trim().toLowerCase();
            let list = [...sets];
            if (query) {
                list = list.filter((s) => (s.title || s.name || '').toLowerCase().includes(query));
            }
            if (sortMode === 'alpha') {
                list.sort((a, b) => (a.title || a.name || '').localeCompare(b.title || b.name || ''));
            } else if (sortMode === 'popular') {
                list.sort((a, b) => (b.usageCount || 0) - (a.usageCount || 0) || (b.updated || 0) - (a.updated || 0));
            } else {
                list.sort((a, b) => (b.updated || 0) - (a.updated || 0));
            }
            return { list, query };
        }

        function renderLibrary() {
            const { list, query } = getFilteredSortedSets();
            updateSelectionToolbar(list);

            if (!list.length) {
                listEl.innerHTML = `
                    <div class="p-6 rounded-2xl border-2 border-dashed border-line-muted text-center space-y-2">
                        <i data-lucide="folder-open" class="w-8 h-8 text-ink-muted/50 mx-auto"></i>
                        <p class="text-xs font-extrabold text-ink-muted">${query ? `No ${escapeHtml(unitPlural)} match your search.` : `No saved ${escapeHtml(unitPlural)} yet. Click Save Current to store your work!`}</p>
                    </div>
                `;
                refreshIcons();
                renderBar();
                return;
            }

            listEl.innerHTML = list.map((s) => {
                const sid = String(s.id);
                const isActive = currentId !== null && sid === String(currentId);
                const isSelected = isSelectionMode && selectedIds.has(sid);
                const title = s.title || s.name || untitledLabel;
                const dateLabel = new Date(s.updated || Date.now()).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
                const customMeta = typeof config.getSetMeta === 'function' ? String(config.getSetMeta(s) || '').trim() : '';
                const metaParts = [customMeta, `Updated ${dateLabel}`].filter(Boolean).join(' · ');
                const cardTone = isSelected
                    ? 'bg-pink/10 border-pink shadow-hard-sm'
                    : (isActive ? accent.cardActive : 'bg-canvas border-line-muted hover:border-blue');

                return `
                    <div data-set-id="${escapeHtml(sid)}" ${isSelectionMode ? `role="checkbox" aria-checked="${isSelected ? 'true' : 'false'}"` : ''}
                        class="group p-3 rounded-2xl border-2 transition-all cursor-pointer flex items-center justify-between gap-2 ${cardTone}">
                        ${isSelectionMode ? `
                        <span class="w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-colors ${isSelected ? 'bg-pink border-pink text-white' : 'bg-card border-line-muted'}">
                            ${isSelected ? '<i data-lucide="check" class="w-3.5 h-3.5"></i>' : ''}
                        </span>` : ''}
                        <div class="min-w-0 flex-1">
                            <div class="flex items-center gap-1.5">
                                ${isActive ? `<span class="w-2 h-2 rounded-full ${accent.bg} shrink-0"></span>` : ''}
                                <h3 class="text-xs font-extrabold truncate text-ink">${escapeHtml(title)}</h3>
                            </div>
                            <p class="text-[10px] font-bold text-ink-muted mt-0.5 truncate">${escapeHtml(metaParts)}</p>
                        </div>
                        ${isSelectionMode ? '' : `
                        <div class="flex items-center gap-0.5 shrink-0">
                            <button type="button" data-set-action="rename" title="Rename" aria-label="Rename"
                                class="w-7 h-7 rounded-lg flex items-center justify-center text-ink-muted hover:text-blue hover:bg-blue/10 transition-colors cursor-pointer">
                                <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                            </button>
                            <button type="button" data-set-action="duplicate" title="Duplicate" aria-label="Duplicate"
                                class="w-7 h-7 rounded-lg flex items-center justify-center text-ink-muted hover:text-blue hover:bg-blue/10 transition-colors cursor-pointer">
                                <i data-lucide="copy" class="w-3.5 h-3.5"></i>
                            </button>
                            <button type="button" data-set-action="delete" title="Delete" aria-label="Delete"
                                class="w-7 h-7 rounded-lg flex items-center justify-center text-ink-muted hover:text-pink hover:bg-pink/10 transition-colors cursor-pointer">
                                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                            </button>
                        </div>`}
                    </div>
                `;
            }).join('');

            refreshIcons();
            renderBar();
        }

        function showConfirm(title, desc, confirmLabel = 'Confirm', iconName = 'triangle-alert', tone = 'pink') {
            return new Promise((resolve) => {
                confirmResolve = resolve;
                confirmTitleEl.textContent = title || 'Confirm';
                confirmDescEl.textContent = desc || '';
                confirmOkBtn.textContent = confirmLabel || 'Confirm';
                const isBlue = tone === 'blue';
                confirmIconWrap.className = `w-14 h-14 mx-auto mb-3 rounded-2xl ${isBlue ? 'bg-blue/15 text-blue' : 'bg-pink/15 text-pink'} border-2 border-line shadow-hard-sm flex items-center justify-center`;
                confirmIconWrap.innerHTML = `<i data-lucide="${escapeHtml(iconName)}" class="w-7 h-7"></i>`;
                confirmOkBtn.className = `kk-sets-btn ${isBlue ? 'bg-blue text-white' : 'bg-pink text-white'} py-2.5 rounded-xl text-xs`;
                confirmOverlay.removeAttribute('aria-hidden');
                confirmOverlay.classList.add('open');
                refreshIcons();
            });
        }

        function closeConfirm(result) {
            confirmOverlay.classList.remove('open');
            confirmOverlay.setAttribute('aria-hidden', 'true');
            if (typeof confirmResolve === 'function') {
                const fn = confirmResolve;
                confirmResolve = null;
                fn(Boolean(result));
            }
        }

        function openLibrary() {
            toggleLibrary(true);
        }

        function closeLibrary() {
            toggleLibrary(false);
        }

        function toggleLibrary(force) {
            const shouldOpen = typeof force === 'boolean' ? force : !drawerOverlay.classList.contains('open');
            drawerOverlay.classList.toggle('open', shouldOpen);
            if (shouldOpen) {
                drawerOverlay.removeAttribute('aria-hidden');
                renderLibrary();
                setTimeout(() => searchInput?.focus(), 140);
            } else {
                isSelectionMode = false;
                selectedIds.clear();
                drawerOverlay.setAttribute('aria-hidden', 'true');
            }
        }

        function openSaveModal(targetId = null) {
            saveModalTargetId = targetId;
            const targetRec = targetId !== null ? sets.find((s) => String(s.id) === String(targetId)) : null;
            const activeRec = findActiveRecord();

            if (targetRec) {
                saveModalTitleEl.textContent = `Rename ${capUnit}`;
                saveCopyWrap.classList.add('hidden');
                saveCopyCheck.checked = false;
                nameInput.value = targetRec.title || targetRec.name || '';
            } else if (activeRec) {
                saveModalTitleEl.textContent = `Update ${capUnit} Details`;
                saveCopyWrap.classList.remove('hidden');
                saveCopyCheck.checked = false;
                nameInput.value = (activeRec.title || activeRec.name || '') !== untitledLabel
                    ? (activeRec.title || activeRec.name)
                    : '';
            } else {
                saveModalTitleEl.textContent = `Save New ${capUnit}`;
                saveCopyWrap.classList.add('hidden');
                saveCopyCheck.checked = false;
                nameInput.value = (currentTitle && currentTitle !== untitledLabel) ? currentTitle : '';
            }

            saveModalOverlay.removeAttribute('aria-hidden');
            saveModalOverlay.classList.add('open');
            refreshIcons();
            setTimeout(() => {
                nameInput.focus();
                nameInput.select();
            }, 90);
        }

        function closeSaveModal() {
            saveModalOverlay.classList.remove('open');
            saveModalOverlay.setAttribute('aria-hidden', 'true');
            saveModalTargetId = null;
        }

        function buildNormalizedRecord(title, payloadData, baseRec = null, forceNewId = false) {
            const now = Date.now();
            const rawSerialized = typeof config.serializeSet === 'function'
                ? config.serializeSet(payloadData, title, baseRec)
                : { ...deepClone(payloadData || {}) };

            const cleanTitle = (String(title || '').trim() || untitledLabel).slice(0, 80);
            const id = (!forceNewId && baseRec && baseRec.id !== undefined && baseRec.id !== null)
                ? baseRec.id
                : makeSetId();

            let preservedSheetTitle;
            if (rawSerialized && rawSerialized.sheetTitle !== undefined) {
                preservedSheetTitle = rawSerialized.sheetTitle;
            } else if (rawSerialized && typeof rawSerialized.title === 'string') {
                preservedSheetTitle = rawSerialized.title.trim() && rawSerialized.title.trim() !== cleanTitle
                    ? rawSerialized.title
                    : undefined;
            } else if (baseRec && baseRec.sheetTitle !== undefined) {
                preservedSheetTitle = baseRec.sheetTitle;
            }

            const rawMerged = {
                ...(baseRec || {}),
                ...(rawSerialized || {}),
                id,
                title: cleanTitle,
                name: cleanTitle,
                _kkSetsV1: true,
                createdAt: baseRec ? (baseRec.createdAt || now) : now,
                updated: now,
                updatedAt: now,
                lastUsed: now,
                usageCount: baseRec ? (baseRec.usageCount || 0) : 0,
            };
            if (preservedSheetTitle !== undefined) {
                rawMerged.sheetTitle = preservedSheetTitle;
            } else {
                delete rawMerged.sheetTitle;
            }

            const record = normalizeSetRecord(rawMerged, cleanTitle);

            return record;
        }

        async function runCloudSyncLoop() {
            do {
                cloudSyncQueued = false;
                try {
                    const ws = getWorkspaceSnapshot();
                    const user = typeof global.getCloudUser === 'function' ? await global.getCloudUser() : null;
                    const sandbox = typeof global.isSandbox === 'function' ? global.isSandbox() : !user;

                    const slimMode = toolSetsTableAvailable && Boolean(getSupabaseClient());
                    if (config.cloudAdapter && typeof config.cloudAdapter.saveWorkspace === 'function') {
                        await config.cloudAdapter.saveWorkspace(ws, {
                            id: currentId,
                            title: currentTitle,
                            unsaved: hasUnsavedChanges,
                            deletedIds,
                            sets: slimMode ? [] : sets,
                            allSets: sets,
                            useToolSetsTable: slimMode,
                        });
                    } else if (typeof global.saveProgress === 'function') {
                        const meta = { id: currentId, title: currentTitle, unsaved: hasUnsavedChanges, updated: Date.now() };
                        const payload = typeof config.buildCloudPayload === 'function'
                            ? await config.buildCloudPayload({
                                workspace: ws,
                                sets: slimMode ? [] : sets,
                                allSets: sets,
                                meta,
                                deletedIds,
                                useToolSetsTable: slimMode,
                            })
                            : (slimMode
                                ? { workspace: ws, meta, deletedIds }
                                : { workspace: ws, sets, meta, deletedIds });
                        await global.saveProgress(cloudToolKey, payload);
                    }

                    updateStatusTexts(Boolean(user && !sandbox));
                } catch (err) {
                    console.warn(`[KlassKitSets:${appId}] Cloud sync skipped:`, err);
                }
            } while (cloudSyncQueued);
        }

        async function syncToCloud({ immediate = false } = {}) {
            clearTimeout(cloudTimer);
            cloudTimer = null;

            const trigger = () => {
                if (cloudSyncPromise) {
                    cloudSyncQueued = true;
                    return cloudSyncPromise;
                }
                cloudSyncPromise = runCloudSyncLoop().finally(() => {
                    cloudSyncPromise = null;
                });
                return cloudSyncPromise;
            };

            if (immediate) return trigger();
            cloudTimer = setTimeout(trigger, 1500);
            return null;
        }

        function markDirty({ immediateCloud = false, syncBar = true } = {}) {
            const wasDirty = hasUnsavedChanges;
            hasUnsavedChanges = true;
            if (syncBar || !wasDirty) renderBar();

            clearTimeout(workspaceTimer);
            workspaceTimer = setTimeout(() => {
                persistWorkspaceLocal();
            }, 150);

            if (immediateCloud) syncToCloud({ immediate: true });
            else syncToCloud({ immediate: false });
        }

        function flush() {
            clearTimeout(workspaceTimer);
            workspaceTimer = null;
            persistWorkspaceLocal();
            persistLibraryLocal();
        }

        async function saveSetWithTitle(rawTitle, { saveAsCopy = false, targetSetId = null, data = null, activate = true, silent = false } = {}) {
            const cleanTitle = (String(rawTitle || '').trim() || untitledLabel).slice(0, 80);

            if (targetSetId !== null && targetSetId !== undefined) {
                const idx = sets.findIndex((s) => String(s.id) === String(targetSetId));
                if (idx === -1) return null;
                const prevRec = sets[idx];
                const updatedRec = normalizeSetRecord({
                    ...prevRec,
                    title: cleanTitle,
                    name: cleanTitle,
                    updated: Date.now(),
                    updatedAt: Date.now(),
                }, cleanTitle);

                sets[idx] = updatedRec;
                if (String(currentId) === String(updatedRec.id)) {
                    currentTitle = cleanTitle;
                }

                if (config.cloudAdapter && typeof config.cloudAdapter.saveSet === 'function') {
                    try {
                        const cloudId = await config.cloudAdapter.saveSet(updatedRec, prevRec.id);
                        if (cloudId !== undefined && cloudId !== null && String(cloudId) !== String(updatedRec.id)) {
                            if (String(currentId) === String(updatedRec.id)) currentId = cloudId;
                            updatedRec.id = cloudId;
                        }
                    } catch (err) {
                        console.warn(`[KlassKitSets:${appId}] Rename sync failed:`, err);
                    }
                }

                if (toolSetsTableAvailable) {
                    await upsertToolSetRows(
                        [updatedRec],
                        String(updatedRec.id) !== String(prevRec.id) ? prevRec.id : null
                    );
                }

                persistLibraryLocal();
                persistWorkspaceLocal();
                renderLibrary();
                if (!silent) notify(`Renamed to "${cleanTitle}"`, 'success');
                await syncToCloud({ immediate: true });
                return updatedRec;
            }

            const payload = data ? deepClone(data) : getWorkspaceSnapshot();
            const activeRec = findActiveRecord();
            const isUpdatingExisting = Boolean(activeRec && !saveAsCopy);
            const prevActiveId = isUpdatingExisting ? activeRec.id : null;
            const record = buildNormalizedRecord(cleanTitle, payload, isUpdatingExisting ? activeRec : null, !isUpdatingExisting);

            if (config.cloudAdapter && typeof config.cloudAdapter.saveSet === 'function') {
                try {
                    const savedId = await config.cloudAdapter.saveSet(record, isUpdatingExisting ? activeRec.id : null);
                    if (savedId !== undefined && savedId !== null) {
                        record.id = savedId;
                    }
                } catch (err) {
                    console.warn(`[KlassKitSets:${appId}] Adapter saveSet failed:`, err);
                }
            }

            if (toolSetsTableAvailable) {
                await upsertToolSetRows(
                    [record],
                    (prevActiveId !== null && String(prevActiveId) !== String(record.id)) ? prevActiveId : null
                );
            }

            const existingIdx = sets.findIndex(
                (s) => String(s.id) === String(record.id) || (prevActiveId !== null && String(s.id) === String(prevActiveId))
            );
            if (existingIdx !== -1) {
                sets[existingIdx] = record;
            } else {
                sets.unshift(record);
            }

            if (activate) {
                currentId = record.id;
                currentTitle = cleanTitle;
                hasUnsavedChanges = false;
            }

            persistLibraryLocal();
            persistWorkspaceLocal();
            renderLibrary();
            if (!silent) notify(`Saved "${cleanTitle}"`, 'success');
            await syncToCloud({ immediate: true });
            return record;
        }

        async function manualSave() {
            const activeRec = findActiveRecord();
            if (activeRec) {
                return saveSetWithTitle(currentTitle || activeRec.title || activeRec.name || untitledLabel, { saveAsCopy: false });
            }
            openSaveModal();
            return null;
        }

        async function confirmSaveFromModal() {
            const copyFlag = Boolean(saveCopyCheck && saveCopyCheck.checked && saveModalTargetId === null);
            const raw = nameInput.value.trim();
            if (!raw && saveModalTargetId !== null) {
                nameInput.focus();
                return;
            }
            const targetId = saveModalTargetId;
            closeSaveModal();
            await saveSetWithTitle(raw || untitledLabel, { saveAsCopy: copyFlag, targetSetId: targetId });
        }

        async function loadSet(id) {
            const idx = sets.findIndex((s) => String(s.id) === String(id));
            if (idx === -1) return null;
            const rec = normalizeSetRecord(sets[idx], untitledLabel);
            rec.usageCount = (rec.usageCount || 0) + 1;
            rec.lastUsed = Date.now();
            sets[idx] = rec;

            currentId = rec.id;
            currentTitle = rec.title || rec.name || untitledLabel;
            hasUnsavedChanges = false;

            const wsData = typeof config.deserializeSet === 'function'
                ? config.deserializeSet(deepClone(rec))
                : deepClone(rec);

            if (typeof config.applyWorkspace === 'function') {
                await config.applyWorkspace(wsData, { source: 'library', record: rec });
            }

            persistLibraryLocal();
            persistWorkspaceLocal();
            closeLibrary();
            renderLibrary();

            if (config.cloudAdapter && typeof config.cloudAdapter.touchSet === 'function') {
                config.cloudAdapter.touchSet(rec).catch(() => {});
            } else if (toolSetsTableAvailable) {
                touchToolSetRow(rec).catch(() => {});
                syncToCloud({ immediate: false });
            } else {
                syncToCloud({ immediate: false });
            }

            notify(`Loaded "${currentTitle}"`, 'info');
            return rec;
        }

        async function duplicateSet(id) {
            const rec = sets.find((s) => String(s.id) === String(id));
            if (!rec) return null;
            const copyTitle = `${(rec.title || rec.name || untitledLabel).slice(0, 72)} (Copy)`;
            const now = Date.now();
            const rawClone = {
                ...deepClone(rec),
                id: makeSetId(),
                title: copyTitle,
                name: copyTitle,
                createdAt: now,
                updated: now,
                updatedAt: now,
                lastUsed: now,
                usageCount: 0,
            };
            delete rawClone.isSeed;
            const clone = normalizeSetRecord(rawClone, copyTitle);

            if (config.cloudAdapter && typeof config.cloudAdapter.saveSet === 'function') {
                try {
                    const cloudId = await config.cloudAdapter.saveSet(clone, null, { isDuplicate: true });
                    if (cloudId !== undefined && cloudId !== null) clone.id = cloudId;
                } catch (err) {
                    console.warn(`[KlassKitSets:${appId}] Duplicate sync failed:`, err);
                }
            }

            let pushedToToolSets = false;
            if (toolSetsTableAvailable) {
                pushedToToolSets = await upsertToolSetRows([clone]);
            }

            sets.unshift(clone);
            persistLibraryLocal();
            renderLibrary();
            notify(`Duplicated "${rec.title || rec.name}"`, 'success');
            if (!pushedToToolSets || !toolSetsTableAvailable) {
                await syncToCloud({ immediate: true });
            }
            return clone;
        }

        async function deleteSets(ids) {
            const targetIdSet = new Set(
                (Array.isArray(ids) || ids instanceof Set ? Array.from(ids) : [ids])
                    .map((v) => (v === undefined || v === null ? '' : String(v)))
                    .filter(Boolean)
            );
            if (!targetIdSet.size) return false;

            const targets = sets.filter((s) => targetIdSet.has(String(s.id)));
            if (!targets.length) return false;

            const count = targets.length;
            const singleTitle = count === 1 ? (targets[0].title || targets[0].name || untitledLabel) : '';
            const confirmTitle = count === 1 ? `Delete Saved ${capUnit}?` : `Delete ${count} Saved ${capPlural}?`;
            const confirmDesc = count === 1
                ? `Permanently delete "${singleTitle}" from your Library?`
                : `Permanently delete ${count} selected ${unitPlural} from your Library?`;
            const confirmBtn = count === 1 ? 'Delete' : `Delete ${count}`;

            const ok = await showConfirm(confirmTitle, confirmDesc, confirmBtn, 'trash-2', 'pink');
            if (!ok) return false;

            const now = Date.now();
            const removedIds = targets.map((r) => String(r.id));
            const removedIdSet = new Set(removedIds);
            for (const rid of removedIds) {
                deletedIds[rid] = now;
                selectedIds.delete(rid);
            }
            sets = sets.filter((s) => !removedIdSet.has(String(s.id)));

            if (currentId !== null && removedIdSet.has(String(currentId))) {
                currentId = null;
                hasUnsavedChanges = true;
            }

            if (config.cloudAdapter) {
                if (typeof config.cloudAdapter.deleteSets === 'function') {
                    try {
                        await config.cloudAdapter.deleteSets(removedIds, targets);
                    } catch (err) {
                        console.warn(`[KlassKitSets:${appId}] Bulk delete sync failed:`, err);
                    }
                } else if (typeof config.cloudAdapter.deleteSet === 'function') {
                    for (const rec of targets) {
                        try {
                            await config.cloudAdapter.deleteSet(rec.id, rec);
                        } catch (err) {
                            console.warn(`[KlassKitSets:${appId}] Delete sync failed:`, err);
                        }
                    }
                }
            }

            if (toolSetsTableAvailable) {
                await deleteToolSetRows(removedIds);
            }

            if (isSelectionMode && (count > 1 || sets.length === 0)) {
                isSelectionMode = false;
                selectedIds.clear();
            }

            persistLibraryLocal();
            persistWorkspaceLocal();
            renderLibrary();
            notify(count === 1 ? `Deleted "${singleTitle}"` : `Deleted ${count} ${unitPlural}`, 'warning');
            await syncToCloud({ immediate: true });
            return true;
        }

        async function deleteSet(id) {
            return deleteSets([id]);
        }

        async function createNew() {
            const hasContent = typeof config.isWorkspacePristine === 'function'
                ? !config.isWorkspacePristine(getWorkspaceSnapshot())
                : true;

            if (hasContent) {
                const activeRec = findActiveRecord();
                if (activeRec) {
                    await saveSetWithTitle(
                        currentTitle || activeRec.title || activeRec.name || untitledLabel,
                        { saveAsCopy: false, silent: true }
                    );
                } else {
                    const ok = await showConfirm(
                        `Unsaved ${capUnit}`,
                        `This ${unitLabel} hasn't been saved. Starting a new ${unitLabel} will clear your current work.`,
                        `Discard & Start New`,
                        'triangle-alert',
                        'pink'
                    );
                    if (!ok) return false;
                }
            }

            currentId = null;
            currentTitle = untitledLabel;
            hasUnsavedChanges = false;

            if (typeof config.createBlankWorkspace === 'function') {
                await config.createBlankWorkspace();
            }

            persistWorkspaceLocal();
            closeLibrary();
            renderLibrary();
            syncToCloud({ immediate: false });
            notify(`Started a fresh ${unitLabel}`, 'info');
            return true;
        }

        async function exportJSON(targetId = null) {
            const rec = (targetId !== null && targetId !== undefined)
                ? sets.find((s) => String(s.id) === String(targetId))
                : null;
            const title = rec ? (rec.title || rec.name || untitledLabel) : (currentTitle || untitledLabel);

            let payload;
            if (typeof config.exportSetPayload === 'function') {
                payload = await config.exportSetPayload(rec ? deepClone(rec) : getWorkspaceSnapshot(), title);
            } else {
                const data = rec
                    ? (typeof config.deserializeSet === 'function' ? config.deserializeSet(deepClone(rec)) : deepClone(rec))
                    : getWorkspaceSnapshot();
                payload = {
                    klasskitApp: appId,
                    version: 1,
                    title,
                    exportedAt: new Date().toISOString(),
                    data,
                };
            }

            const jsonStr = JSON.stringify(payload, null, 2);
            const slug = String(title || appId).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || appId;
            const filename = `klasskit_${slug}_${new Date().toISOString().split('T')[0]}.json`;

            const a = document.createElement('a');
            let objUrl = null;
            if (typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
                const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
                objUrl = URL.createObjectURL(blob);
                a.href = objUrl;
            } else {
                a.href = `data:application/json;charset=utf-8,${encodeURIComponent(jsonStr)}`;
            }
            a.download = filename;
            document.body?.appendChild(a);
            a.click();
            a.remove();
            if (objUrl && typeof URL.revokeObjectURL === 'function') {
                setTimeout(() => { try { URL.revokeObjectURL(objUrl); } catch (_) {} }, 1000);
            }
            notify('Backup file downloaded!', 'success');
        }

        function triggerImportJSON() {
            fileInput.value = '';
            fileInput.click();
        }

        async function handleImportFileChange(file) {
            if (!file) return;
            const confirmed = await showConfirm(
                `Restore backup ${capUnit}?`,
                'This will replace your active activity with the backup file.',
                'Yes, Replace',
                'upload',
                'blue'
            );
            if (!confirmed) return;

            if (typeof config.importSetPayload === 'function') {
                try {
                    const text = await file.text();
                    const parsed = JSON.parse(text);
                    const result = await config.importSetPayload(parsed, file);
                    if (result !== false) {
                        currentId = null;
                        currentTitle = (result && result.title) || parsed?.title || parsed?.name || untitledLabel;
                        hasUnsavedChanges = true;
                        persistWorkspaceLocal();
                        closeLibrary();
                        renderLibrary();
                        syncToCloud({ immediate: false });
                        notify(`Restored "${currentTitle}"`, 'success');
                    }
                } catch (_) {
                    notify('Could not read that backup file.', 'error');
                }
                return;
            }

            try {
                const text = await file.text();
                const parsed = JSON.parse(text);
                if (!parsed || typeof parsed !== 'object') {
                    notify("That doesn't look like a valid backup file.", 'error');
                    return;
                }
                const restoredTitle = String(parsed.title || parsed.name || untitledLabel).trim().slice(0, 80);
                const restoredData = parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;

                currentId = null;
                currentTitle = restoredTitle || untitledLabel;
                hasUnsavedChanges = true;

                if (typeof config.applyWorkspace === 'function') {
                    await config.applyWorkspace(restoredData, { source: 'import-json', title: currentTitle });
                }

                persistWorkspaceLocal();
                closeLibrary();
                renderLibrary();
                syncToCloud({ immediate: false });
                notify(`Restored "${currentTitle}" (save to keep in Library)`, 'success');
            } catch (_) {
                notify('Could not read that backup file.', 'error');
            }
        }

        function initLocal() {
            const rawLib = safeLocalGet(libraryKey);
            const hasLibraryKey = rawLib !== null;
            let parsedSets = [];
            try {
                if (rawLib) {
                    const arr = JSON.parse(rawLib);
                    if (Array.isArray(arr)) {
                        parsedSets = arr.map((s) => normalizeSetRecord(s, untitledLabel)).filter(Boolean);
                    }
                }
            } catch (_) { parsedSets = []; }

            let parsedMeta = null;
            try {
                const rawMeta = safeLocalGet(metaKey);
                if (rawMeta) parsedMeta = JSON.parse(rawMeta);
            } catch (_) { parsedMeta = null; }

            if (parsedMeta && typeof parsedMeta === 'object') {
                if (parsedMeta.id !== undefined) currentId = parsedMeta.id;
                if (typeof parsedMeta.title === 'string' && parsedMeta.title.trim()) currentTitle = parsedMeta.title.trim();
                hasUnsavedChanges = Boolean(parsedMeta.unsaved);
                deletedIds = pruneDeletedIds(parsedMeta.deletedIds);
            }

            if (!hasLibraryKey && parsedSets.length === 0 && typeof config.seedSets === 'function') {
                const seeded = config.seedSets() || [];
                parsedSets = seeded
                    .map((s) => normalizeSetRecord(s, untitledLabel))
                    .filter((s) => s && !deletedIds[String(s.id)]);
                if (parsedSets.length) safeLocalSet(libraryKey, JSON.stringify(parsedSets));
            }

            const filteredSets = parsedSets.filter((s) => {
                const tombTs = deletedIds[String(s.id)] || 0;
                return tombTs < (s.updated || 0);
            });
            const dedupedLocal = dedupeSets(filteredSets, { activeId: currentId });
            sets = dedupedLocal.sets;
            if (dedupedLocal.removedIds.length > 0) {
                const nowTs = Date.now();
                for (const rid of dedupedLocal.removedIds) {
                    deletedIds[rid] = Math.max(deletedIds[rid] || 0, nowTs);
                }
                if (dedupedLocal.nextActiveId !== currentId) {
                    currentId = dedupedLocal.nextActiveId;
                }
                persistLibraryLocal();
                persistMetaLocal();
            }

            let parsedWorkspace = null;
            try {
                const rawWs = safeLocalGet(storageKey);
                if (rawWs) {
                    const ws = JSON.parse(rawWs);
                    if (ws && typeof ws === 'object') parsedWorkspace = ws;
                }
            } catch (_) { parsedWorkspace = null; }

            if (parsedWorkspace && !parsedMeta && parsedWorkspace.activeSetId !== undefined) {
                currentId = parsedWorkspace.activeSetId;
            }
            const active = findActiveRecord();
            if (active && (!currentTitle || currentTitle === untitledLabel)) {
                currentTitle = active.title || active.name || untitledLabel;
            }

            lastSavedSnapshot = parsedWorkspace;
            lastLocalSavedAt = Math.max(
                parseTimestamp(parsedWorkspace?.updatedAt, 0),
                parseTimestamp(parsedMeta?.updated, 0)
            );
            renderLibrary();
            return { workspace: parsedWorkspace, sets, activeSet: active };
        }

        async function runLegacyImport() {
            if (typeof config.legacyImport !== 'function') return null;
            const legacyDoneKey = `${libraryKey}__legacy_done`;
            if (safeLocalGet(legacyDoneKey) === '1') return null;
            try {
                const res = await config.legacyImport({
                    currentSets: sets,
                    currentWorkspace: lastSavedSnapshot,
                    deletedIds,
                });
                if (!res || typeof res !== 'object') {
                    safeLocalSet(legacyDoneKey, '1');
                    return null;
                }

                let changed = false;
                if (Array.isArray(res.sets) && res.sets.length > 0) {
                    const existingFingerprints = new Set(
                        sets.map((s) => getSetContentSignature(s))
                    );
                    const normalizedLegacy = [];
                    for (const item of res.sets) {
                        const stableItem = item && typeof item === 'object'
                            ? {
                                ...item,
                                createdAt: item.createdAt || item.created_at || item.updated || item.updatedAt || 1,
                                updated: item.updated || item.updatedAt || item.lastUsed || item.createdAt || 1
                            }
                            : item;
                        const rec = normalizeSetRecord(stableItem, untitledLabel);
                        if (!rec) continue;
                        if (deletedIds[String(rec.id)]) continue;
                        const fp = getSetContentSignature(rec);
                        const sameId = sets.some((s) => String(s.id) === String(rec.id));
                        if (!sameId && existingFingerprints.has(fp)) continue;
                        normalizedLegacy.push(rec);
                        existingFingerprints.add(fp);
                    }
                    if (normalizedLegacy.length) {
                        const prevSig = sets.map((s) => `${s.id}:${s.updated || 0}`).join('|');
                        const merged = mergeSets(sets, normalizedLegacy, deletedIds, { fallbackTitle: untitledLabel });
                        const deduped = dedupeSets(merged.sets, { activeId: currentId });
                        const nextSig = deduped.sets.map((s) => `${s.id}:${s.updated || 0}`).join('|');
                        if (nextSig !== prevSig) changed = true;
                        sets = deduped.sets;
                        deletedIds = merged.deletedIds;
                        if (changed) persistLibraryLocal();
                    }
                }
                safeLocalSet(legacyDoneKey, '1');

                const localIsPristine = !hasUnsavedChanges && !lastSavedSnapshot && (
                    typeof config.isWorkspacePristine === 'function'
                        ? Boolean(config.isWorkspacePristine(getWorkspaceSnapshot()))
                        : true
                );
                if (localIsPristine && res.workspace && typeof res.workspace === 'object') {
                    if (typeof config.applyWorkspace === 'function') {
                        await config.applyWorkspace(res.workspace, { source: 'legacy' });
                    }
                    persistWorkspaceLocal();
                    changed = true;
                }
                if (res.activeId !== undefined && res.activeId !== null && (currentId === null || currentId === undefined)) {
                    const match = sets.find((s) => String(s.id) === String(res.activeId));
                    if (match) {
                        currentId = match.id;
                        currentTitle = match.title || match.name || untitledLabel;
                        persistMetaLocal();
                        changed = true;
                    }
                }

                if (changed) renderLibrary();
                return res;
            } catch (err) {
                console.warn(`[KlassKitSets:${appId}] Legacy import warning:`, err);
                return null;
            }
        }

        async function syncFromCloud() {
            updateStatusTexts(false);
            if (typeof global.requireAuth === 'function') {
                try { await global.requireAuth(); } catch (_) {}
            }

            let user = null;
            try {
                user = typeof global.getCloudUser === 'function' ? await global.getCloudUser() : null;
            } catch (_) { user = null; }
            const sandbox = typeof global.isSandbox === 'function' ? global.isSandbox() : !user;

            try {
                let cloudSets = null;
                let cloudWorkspace = null;
                let cloudMeta = null;
                let cloudDeleted = {};
                let extra = null;

                if (config.cloudAdapter && typeof config.cloudAdapter.loadAll === 'function') {
                    const loaded = await config.cloudAdapter.loadAll();
                    if (loaded && typeof loaded === 'object') {
                        cloudSets = loaded.sets;
                        cloudWorkspace = loaded.workspace;
                        cloudMeta = loaded.meta;
                        cloudDeleted = loaded.deletedIds || {};
                        extra = loaded;
                    }
                } else if (typeof global.loadProgress === 'function') {
                    const cloudRaw = await global.loadProgress(cloudToolKey);
                    if (cloudRaw && typeof cloudRaw === 'object') {
                        const parsed = typeof config.parseCloudPayload === 'function'
                            ? await config.parseCloudPayload(cloudRaw)
                            : {
                                workspace: cloudRaw.workspace,
                                sets: cloudRaw.sets,
                                meta: cloudRaw.meta,
                                deletedIds: cloudRaw.deletedIds,
                            };
                        if (parsed) {
                            cloudSets = parsed.sets;
                            cloudWorkspace = parsed.workspace;
                            cloudMeta = parsed.meta;
                            cloudDeleted = parsed.deletedIds || {};
                            extra = parsed;
                        }
                    }
                }

                updateStatusTexts(Boolean(user && !sandbox));

                let changed = false;
                const combinedDeleted = { ...deletedIds };
                for (const [k, ts] of Object.entries(pruneDeletedIds(cloudDeleted))) {
                    combinedDeleted[k] = Math.max(combinedDeleted[k] || 0, ts);
                }

                let pushCleanedToCloud = false;
                let deltaSynced = false;
                let hadUnmigratedLegacyCloudSets = false;
                const cloudMetaById = new Map();
                const staleCloudIdsToDelete = [];
                const legacyCloudSets = Array.isArray(cloudSets) ? cloudSets : null;

                const canUseDeltaTable = toolSetsTableAvailable
                    && user
                    && !sandbox
                    && !user.is_sandbox
                    && getSupabaseClient();

                if (canUseDeltaTable) {
                    const client = getSupabaseClient();
                    const { data: metaRows, error: metaErr } = await client
                        .from('tool_sets')
                        .select('client_id, title, summary, usage_count, last_used, created_at, updated_at')
                        .eq('user_id', user.id)
                        .eq('tool_key', cloudToolKey)
                        .order('last_used', { ascending: false });

                    if (metaErr) {
                        if (isMissingToolSetsError(metaErr)) {
                            toolSetsTableAvailable = false;
                        } else {
                            throw metaErr;
                        }
                    } else {
                        deltaSynced = true;
                        const localById = new Map(sets.map((s) => [String(s.id), s]));
                        const idsToFetch = [];
                        const deltaCloudSets = [];

                        for (const mr of (Array.isArray(metaRows) ? metaRows : [])) {
                            const cid = String(mr.client_id || '').trim();
                            if (!cid) continue;
                            cloudMetaById.set(cid, mr);

                            const cloudUpdatedMs = parseTimestamp(mr.updated_at, 0);
                            const cloudLastUsedMs = parseTimestamp(mr.last_used, cloudUpdatedMs);
                            const cloudUsage = Math.max(0, Math.floor(Number(mr.usage_count) || 0));
                            const tombTs = combinedDeleted[cid] || 0;

                            if (tombTs >= cloudUpdatedMs) {
                                staleCloudIdsToDelete.push(cid);
                                continue;
                            }

                            const localRec = localById.get(cid);
                            const localUpdatedMs = localRec
                                ? parseTimestamp(localRec.updated || localRec.updatedAt, 0)
                                : 0;

                            if (!localRec || cloudUpdatedMs > localUpdatedMs) {
                                idsToFetch.push(cid);
                            } else {
                                const clonedLocal = deepClone(localRec);
                                clonedLocal.usageCount = Math.max(clonedLocal.usageCount || 0, cloudUsage);
                                clonedLocal.lastUsed = Math.max(parseTimestamp(clonedLocal.lastUsed, 0), cloudLastUsedMs);
                                deltaCloudSets.push(clonedLocal);
                            }
                        }

                        for (let i = 0; i < idsToFetch.length; i += 50) {
                            const chunk = idsToFetch.slice(i, i + 50);
                            const { data: fullRows, error: fullErr } = await client
                                .from('tool_sets')
                                .select('client_id, title, summary, data, usage_count, last_used, created_at, updated_at')
                                .eq('user_id', user.id)
                                .eq('tool_key', cloudToolKey)
                                .in('client_id', chunk);
                            if (fullErr) throw fullErr;
                            for (const fr of (Array.isArray(fullRows) ? fullRows : [])) {
                                const hydrated = hydrateToolSetRow(fr);
                                if (hydrated) deltaCloudSets.push(hydrated);
                            }
                        }

                        if (Array.isArray(legacyCloudSets) && legacyCloudSets.length > 0) {
                            for (const ls of legacyCloudSets) {
                                const normLegacy = normalizeSetRecord(ls, untitledLabel);
                                if (!normLegacy) continue;
                                const lcid = String(normLegacy.id);
                                if (!cloudMetaById.has(lcid)) {
                                    deltaCloudSets.push(normLegacy);
                                    hadUnmigratedLegacyCloudSets = true;
                                }
                            }
                        }

                        cloudSets = deltaCloudSets;
                    }
                }

                if (Array.isArray(cloudSets)) {
                    const merged = mergeSets(sets, cloudSets, combinedDeleted, { fallbackTitle: untitledLabel });
                    const deduped = dedupeSets(merged.sets, { activeId: currentId });
                    sets = deduped.sets;
                    deletedIds = merged.deletedIds;
                    if (deduped.removedIds.length > 0) {
                        const nowTs = Date.now();
                        for (const rid of deduped.removedIds) {
                            deletedIds[rid] = Math.max(deletedIds[rid] || 0, nowTs);
                        }
                        if (deduped.nextActiveId !== currentId) {
                            currentId = deduped.nextActiveId;
                        }
                        pushCleanedToCloud = true;
                    }
                    persistLibraryLocal();
                    persistMetaLocal();
                    changed = true;

                    if (deltaSynced) {
                        const setsToPush = sets.filter((s) => {
                            if (!s || isSeedRecord(s)) return false;
                            const cid = String(s.id);
                            const cm = cloudMetaById.get(cid);
                            if (!cm) return true;
                            return parseTimestamp(s.updated || s.updatedAt, 0) > parseTimestamp(cm.updated_at, 0);
                        });
                        let pushOk = true;
                        if (setsToPush.length > 0) {
                            pushOk = await upsertToolSetRows(setsToPush);
                            if (pushOk && hadUnmigratedLegacyCloudSets) {
                                pushCleanedToCloud = true;
                            }
                        }
                        if (pushOk) {
                            const removedCloudIds = deduped.removedIds.filter((rid) => cloudMetaById.has(String(rid)));
                            const allToDelete = Array.from(new Set([...staleCloudIdsToDelete, ...removedCloudIds]));
                            if (allToDelete.length > 0) {
                                await deleteToolSetRows(allToDelete);
                            }
                        }
                    }
                }

                const localWs = getWorkspaceSnapshot();
                const localPristine = !hasUnsavedChanges && !lastSavedSnapshot && (
                    typeof config.isWorkspacePristine === 'function'
                        ? Boolean(config.isWorkspacePristine(localWs))
                        : true
                );
                const localWsTs = lastLocalSavedAt || parseTimestamp(lastSavedSnapshot?.updatedAt, 0);
                const cloudWsTs = parseTimestamp(cloudWorkspace?.updatedAt || cloudMeta?.updated, 0);

                const shouldAdoptCloudWs = cloudWorkspace && typeof cloudWorkspace === 'object' && (
                    localPristine || (!hasUnsavedChanges && cloudWsTs > localWsTs)
                );

                if (shouldAdoptCloudWs) {
                    if (typeof config.applyWorkspace === 'function') {
                        await config.applyWorkspace(cloudWorkspace, { source: 'cloud', meta: cloudMeta, extra });
                    }
                    if (cloudMeta && typeof cloudMeta === 'object') {
                        if (cloudMeta.id !== undefined) currentId = cloudMeta.id;
                        if (typeof cloudMeta.title === 'string' && cloudMeta.title.trim()) currentTitle = cloudMeta.title.trim();
                        hasUnsavedChanges = Boolean(cloudMeta.unsaved);
                    } else if (cloudWorkspace.activeSetId !== undefined) {
                        currentId = cloudWorkspace.activeSetId;
                        const rec = findActiveRecord();
                        if (rec) currentTitle = rec.title || rec.name || untitledLabel;
                    }
                    persistWorkspaceLocal();
                    changed = true;
                }

                if (config.cloudAdapter && typeof config.cloudAdapter.onAfterSync === 'function') {
                    await config.cloudAdapter.onAfterSync(extra);
                }

                if (changed) renderLibrary();
                else renderBar();
                if (pushCleanedToCloud) {
                    syncToCloud();
                }
                return { changed, sets, extra };
            } catch (err) {
                console.warn(`[KlassKitSets:${appId}] Cloud sync deferred to local mode:`, err);
                updateStatusTexts(false, 'Local');
                return { changed: false, sets };
            }
        }

        function setActive(id, title, isDirtyFlag = false) {
            currentId = id ?? null;
            if (typeof title === 'string' && title.trim()) currentTitle = title.trim().slice(0, 80);
            else if (id === null) currentTitle = untitledLabel;
            hasUnsavedChanges = Boolean(isDirtyFlag);
            persistMetaLocal();
            renderLibrary();
        }

        function detachActiveSet() {
            currentId = null;
            currentTitle = untitledLabel;
            hasUnsavedChanges = true;
            persistMetaLocal();
            renderLibrary();
        }

        // --- Event Wiring ---
        drawerOverlay.addEventListener('click', (e) => {
            if (e.target === drawerOverlay) closeLibrary();
        });
        drawerOverlay.querySelector('[data-role="close-drawer"]').addEventListener('click', closeLibrary);
        drawerOverlay.querySelector('[data-role="new-set"]').addEventListener('click', createNew);
        drawerOverlay.querySelector('[data-role="save-current"]').addEventListener('click', manualSave);
        searchInput.addEventListener('input', renderLibrary);
        sortSelect.addEventListener('change', () => {
            sortMode = sortSelect.value || 'recent';
            renderLibrary();
        });
        toggleSelectBtn?.addEventListener('click', () => {
            isSelectionMode = !isSelectionMode;
            if (!isSelectionMode) selectedIds.clear();
            renderLibrary();
        });
        selectAllBtn?.addEventListener('click', () => {
            const { list } = getFilteredSortedSets();
            const visibleIds = list.map((s) => String(s.id));
            if (!visibleIds.length) return;
            const allVisibleSelected = visibleIds.every((id) => selectedIds.has(id));
            if (allVisibleSelected) {
                for (const id of visibleIds) selectedIds.delete(id);
            } else {
                for (const id of visibleIds) selectedIds.add(id);
            }
            renderLibrary();
        });
        bulkDeleteBtn?.addEventListener('click', () => {
            if (!selectedIds.size) return;
            deleteSets(Array.from(selectedIds));
        });
        bulkCancelBtn?.addEventListener('click', () => {
            isSelectionMode = false;
            selectedIds.clear();
            renderLibrary();
        });

        listEl.addEventListener('click', (e) => {
            const card = e.target.closest('[data-set-id]');
            if (!card) return;
            const id = card.getAttribute('data-set-id');
            if (isSelectionMode) {
                const sid = String(id);
                if (selectedIds.has(sid)) selectedIds.delete(sid);
                else selectedIds.add(sid);
                renderLibrary();
                return;
            }
            const actionEl = e.target.closest('[data-set-action]');
            if (actionEl) {
                e.stopPropagation();
                const action = actionEl.getAttribute('data-set-action');
                if (action === 'rename') openSaveModal(id);
                else if (action === 'duplicate') duplicateSet(id);
                else if (action === 'delete') deleteSet(id);
                return;
            }
            loadSet(id);
        });

        saveModalOverlay.addEventListener('click', (e) => {
            if (e.target === saveModalOverlay) closeSaveModal();
        });
        saveModalOverlay.querySelector('[data-role="save-cancel"]').addEventListener('click', closeSaveModal);
        saveModalOverlay.querySelector('[data-role="save-confirm"]').addEventListener('click', confirmSaveFromModal);
        nameInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                confirmSaveFromModal();
            }
        });

        confirmOverlay.addEventListener('click', (e) => {
            if (e.target === confirmOverlay) closeConfirm(false);
        });
        confirmOverlay.querySelector('[data-role="confirm-cancel"]').addEventListener('click', () => closeConfirm(false));
        confirmOverlay.querySelector('[data-role="confirm-ok"]').addEventListener('click', () => closeConfirm(true));

        fileInput.addEventListener('change', (e) => {
            const f = e.target.files && e.target.files[0];
            e.target.value = '';
            if (f) handleImportFileChange(f);
        });

        if (typeof document !== 'undefined') {
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    if (confirmOverlay.classList.contains('open')) {
                        e.stopImmediatePropagation();
                        closeConfirm(false);
                        return;
                    }
                    if (saveModalOverlay.classList.contains('open')) {
                        e.stopImmediatePropagation();
                        closeSaveModal();
                        return;
                    }
                    if (drawerOverlay.classList.contains('open')) {
                        e.stopImmediatePropagation();
                        closeLibrary();
                        return;
                    }
                }

                if (config.enableCtrlS !== false && (e.ctrlKey || e.metaKey) && String(e.key || '').toLowerCase() === 's') {
                    if (document.querySelector('.kk-import-overlay.open, .presentation-overlay.is-open, [role="dialog"].open:not(.kk-sets-drawer-overlay)')) return;
                    e.preventDefault();
                    manualSave();
                }
            }, true);

            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'hidden') flush();
            });
        }

        if (typeof global.addEventListener === 'function') {
            global.addEventListener('beforeunload', flush);
            global.addEventListener('pagehide', flush);
        }

        return {
            id: instanceId,
            initLocal,
            runLegacyImport,
            syncFromCloud,
            markDirty,
            flush,
            syncNow: () => syncToCloud({ immediate: true }),
            manualSave,
            openSaveModal,
            closeSaveModal,
            saveSetWithTitle,
            openLibrary,
            closeLibrary,
            toggleLibrary,
            renderLibrary,
            renderBar,
            loadSet,
            duplicateSet,
            deleteSet,
            deleteSets,
            createNew,
            detachActiveSet,
            setActive,
            exportJSON,
            triggerImportJSON,
            confirm: showConfirm,
            getSets: () => sets,
            getActiveId: () => currentId,
            getActiveTitle: () => currentTitle,
            isDirty: () => hasUnsavedChanges,
            getState: () => ({ currentId, currentTitle, hasUnsavedChanges, sets, deletedIds }),
        };
    }

    global.KlassKitSets = {
        VERSION,
        create,
        mergeSets,
        normalizeSetRecord,
    };
})(typeof window !== 'undefined' ? window : globalThis);
