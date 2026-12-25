/**
 * SECRET CODE — Cipher Lab & Printable Worksheet Maker
 * Overhauled with Quick/Custom Dual-Mode, 3 Cipher Modes,
 * Matching-Code Highlights, Team Scoreboard, and Live A4 Worksheet.
 */

(() => {
    'use strict';

    const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const DEFAULT_SHEET_TITLE = 'Secret Code';
    const DEFAULT_SHEET_SUBTITLE = 'Use the Decoder Key to crack each secret message and write the answer below.';
    const LS_KEY_THEME = 'theme_secret-code';
    const LS_KEY_SFX = 'kk_mute';
    const UI_MODE_KEY = 'kk_secret_code_mode';
    const SHEET_PREFS_KEY = 'kk_secret_code_sheet_prefs_v1';
    const GAME_PREFS_KEY = 'kk_secret_code_game_prefs_v1';

    const DB_NAME = 'SecretCodeDB';
    const DB_VER = 1;
    const STATE_STORE = 'game_state';
    const SETS_STORE = 'word_sets';

    const STARTER_PACKS = [
        {
            id: 'basics',
            label: 'Classroom Basics',
            cipherMode: 'caesar',
            shift: 3,
            missions: [
                { text: 'HELLO WORLD', clue: 'A friendly greeting to everyone' },
                { text: 'OPEN YOUR BOOK', clue: 'A common teacher instruction' },
                { text: 'GOOD MORNING', clue: 'Say this at the start of class' }
            ]
        },
        {
            id: 'animals',
            label: 'Animals & Nature',
            cipherMode: 'caesar',
            shift: 4,
            missions: [
                { text: 'ELEPHANT', clue: 'Largest land animal with a trunk' },
                { text: 'RAINFOREST', clue: 'Wet green jungle full of wildlife' },
                { text: 'BUTTERFLY', clue: 'Colorful insect that flies' },
                { text: 'OCEAN WAVES', clue: 'Moving water at the beach' }
            ]
        },
        {
            id: 'agent',
            label: 'Secret Agent',
            cipherMode: 'atbash',
            shift: 3,
            missions: [
                { text: 'TOP SECRET', clue: 'Only agents can read this' },
                { text: 'FIND THE CLUE', clue: 'Look carefully around the room' },
                { text: 'DECODE THIS!', clue: 'What you are doing right now' }
            ]
        },
        {
            id: 'verbs',
            label: 'Past Tense Verbs',
            cipherMode: 'number',
            shift: 3,
            missions: [
                { text: 'WENT TO SCHOOL', clue: 'Past of GO + destination' },
                { text: 'WROTE A LETTER', clue: 'Past of WRITE + paper message' },
                { text: 'SAW A MOVIE', clue: 'Past of SEE + at the cinema' }
            ]
        },
        {
            id: 'rules',
            label: 'Class Rules',
            cipherMode: 'caesar',
            shift: 2,
            missions: [
                { text: 'RAISE YOUR HAND', clue: 'Before you answer a question' },
                { text: 'BE KIND TODAY', clue: 'Treat classmates nicely' },
                { text: 'TRY YOUR BEST', clue: 'Never give up!' }
            ]
        },
        {
            id: 'space',
            label: 'Space Explorer',
            cipherMode: 'number',
            shift: 3,
            missions: [
                { text: 'ASTRONAUT', clue: 'Person who travels in space' },
                { text: 'SOLAR SYSTEM', clue: 'Our sun and eight planets' },
                { text: 'SHOOTING STAR', clue: 'Bright streak in the night sky' }
            ]
        }
    ];

    const TEAM_COLORS = [
        { name: 'Team A', tone: 'bg-blue text-on-blue' },
        { name: 'Team B', tone: 'bg-pink text-on-pink' },
        { name: 'Team C', tone: 'bg-green text-on-green' },
        { name: 'Team D', tone: 'bg-orange text-on-orange' }
    ];

    // ==================== STATE ====================
    const IS_CAESAR_ONLY = document.body?.dataset?.cipherLock === 'caesar';
    function normalizeCipherMode(mode) {
        if (IS_CAESAR_ONLY) return 'caesar';
        return (mode === 'caesar' || mode === 'number' || mode === 'atbash') ? mode : 'caesar';
    }
    let cipherMode = 'caesar'; // 'caesar' | 'number' | 'atbash'
    let currentShift = 3;
    let missions = []; // [{ text: string, clue: string }]
    let editorMissions = []; // working copy inside Custom Studio Sidebar
    let currentRoundIndex = -1;
    let isRevealed = false;
    let isDecoderKeyVisible = true;
    let sfxMuted = localStorage.getItem(LS_KEY_SFX) === '1';
    let uiMode = 'quick'; // 'quick' | 'custom'
    let quickCollapsed = false;
    let stageView = 'game'; // 'game' | 'worksheet'
    let studioTab = 'missions'; // 'missions' | 'options'
    let activeHighlightCode = null;
    let isPrinting = false;
    let sheetFitRaf = 0;

    let gamePrefs = {
        autoCheck: true,
        matchHighlight: true,
        showTeams: false,
        teamCount: 2,
        teamScores: [0, 0, 0, 0]
    };

    let sheetPrefs = {
        title: '',
        subtitle: '',
        orientation: 'portrait', // 'portrait' | 'landscape'
        blankStyle: 'box', // 'box' | 'line' | 'first-letter'
        textSize: 'standard', // 'compact' | 'standard' | 'large'
        showDecoder: true,
        showClues: true,
        answerKey: false
    };

    let puzzleInputs = [];
    let setsLib = null;
    let isHydrating = false;
    let bulkImportModal = null;

    const $ = (id) => document.getElementById(id);

    // ==================== HELPERS ====================
    function escapeHtml(str) {
        return String(str ?? '')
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

    function toast(message, type = 'info', duration = 2200) {
        if (window.KlassKitModalToast && typeof window.KlassKitModalToast.toast === 'function') {
            window.KlassKitModalToast.toast(message, type, { duration });
            return;
        }
        if (typeof window.showToast === 'function') {
            window.showToast(message, type);
        }
    }

    async function askConfirm(title, message, options = {}) {
        if (window.KlassKitModalToast && typeof window.KlassKitModalToast.confirm === 'function') {
            return window.KlassKitModalToast.confirm(title, message, {
                variant: options.variant || 'danger',
                confirmText: options.confirmText || 'Confirm',
                cancelText: options.cancelText || 'Cancel',
                icon: options.icon || 'triangle-alert'
            });
        }
        if (typeof window.showConfirmModal === 'function') {
            return window.showConfirmModal({
                title,
                message,
                confirmText: options.confirmText || 'Confirm',
                cancelText: options.cancelText || 'Cancel'
            });
        }
        return false;
    }

    function cleanMessageText(raw) {
        return String(raw || '')
            .toUpperCase()
            .replace(/[^A-Z0-9\s.,!?'\-:;]/g, '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function normalizeMission(entry) {
        if (typeof entry === 'string') {
            const parts = entry.split('|');
            return {
                text: cleanMessageText(parts[0]),
                clue: String(parts.slice(1).join('|') || '').trim()
            };
        }
        if (entry && typeof entry === 'object') {
            return {
                text: cleanMessageText(entry.text || entry.message || ''),
                clue: String(entry.clue || entry.hint || '').trim()
            };
        }
        return { text: '', clue: '' };
    }

    function cloneMissions(list) {
        return (Array.isArray(list) ? list : []).map((m) => {
            const norm = normalizeMission(m);
            return { text: norm.text, clue: norm.clue };
        });
    }

    function parseMissionsText(rawText) {
        const text = String(rawText || '');
        const lines = text.split(/\r?\n/);
        const out = [];
        lines.forEach((rawLine) => {
            const line = rawLine.trim();
            if (!line || line.startsWith('#')) return;
            // Support comma-separated lines ONLY when no pipe clue is present
            if (line.includes('|')) {
                const m = normalizeMission(line);
                if (m.text) out.push(m);
            } else if (line.includes(',')) {
                line.split(',').forEach((seg) => {
                    const m = normalizeMission(seg);
                    if (m.text) out.push(m);
                });
            } else {
                const m = normalizeMission(line);
                if (m.text) out.push(m);
            }
        });
        return out;
    }

    function missionsToQuickText(list) {
        return cloneMissions(list)
            .filter((m) => m.text)
            .map((m) => (m.clue ? `${m.text} | ${m.clue}` : m.text))
            .join('\n');
    }

    function missionsEqual(a, b) {
        if (a === b) return true;
        if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
        for (let i = 0; i < a.length; i++) {
            if (a[i].text !== b[i].text || a[i].clue !== b[i].clue) return false;
        }
        return true;
    }

    function debounce(fn, ms) {
        let timer = 0;
        return (...args) => {
            clearTimeout(timer);
            timer = setTimeout(() => fn(...args), ms);
        };
    }

    // ==================== ZERO-LEAK WEB AUDIO SFX ====================
    const AudioFX = (() => {
        let ctx = null;
        function getCtx() {
            if (sfxMuted) return null;
            if (!ctx) {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return null;
                ctx = new AC();
            }
            if (ctx.state === 'suspended') ctx.resume().catch(() => {});
            return ctx;
        }
        function tone(freq, dur = 0.08, type = 'sine', vol = 0.12, delay = 0) {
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
            correct() { tone(587.33, 0.07, 'triangle', 0.11); },
            wrong() { tone(210, 0.1, 'sawtooth', 0.08); },
            hint() { tone(740, 0.09, 'sine', 0.11); },
            click() { tone(440, 0.04, 'triangle', 0.06); },
            win() {
                tone(523.25, 0.09, 'triangle', 0.14, 0);
                tone(659.25, 0.09, 'triangle', 0.14, 0.08);
                tone(783.99, 0.15, 'triangle', 0.15, 0.16);
                tone(1046.5, 0.24, 'sine', 0.15, 0.24);
            }
        };
    })();

    // ==================== CIPHER ENGINE ====================
    function isCipherLetter(char) {
        if (!char || char.length !== 1) return false;
        const code = char.charCodeAt(0);
        return code >= 65 && code <= 90;
    }

    function encodeChar(char, mode = cipherMode, shift = currentShift) {
        if (!char || char.length !== 1) return char;
        const idx = char.charCodeAt(0) - 65;
        if (idx < 0 || idx > 25) return char;
        if (mode === 'number') return String(idx + 1);
        if (mode === 'atbash') return ALPHABET[25 - idx];
        return ALPHABET[(idx + shift) % 26];
    }

    function getCipherLabel(mode = cipherMode, shift = currentShift) {
        if (mode === 'number') return 'Number Code (A=1)';
        if (mode === 'atbash') return 'Mirror Code (A↔Z)';
        return `Caesar Shift +${shift}`;
    }

    function getCipherShortBadge(mode = cipherMode, shift = currentShift) {
        if (mode === 'number') return 'A=1 Code';
        if (mode === 'atbash') return 'Mirror A↔Z';
        return `Shift +${shift}`;
    }

    function encodePreview(text) {
        const sample = cleanMessageText(text).slice(0, 14);
        if (!sample) return '';
        const sep = cipherMode === 'number' ? '-' : '';
        return sample
            .split(' ')
            .map((word) => Array.from(word).map((ch) => encodeChar(ch)).join(sep))
            .join(' ');
    }

    // ==================== PREFS & THEME ====================
    function loadPrefs() {
        try {
            const sp = JSON.parse(localStorage.getItem(SHEET_PREFS_KEY) || 'null');
            if (sp && typeof sp === 'object') sheetPrefs = Object.assign(sheetPrefs, sp);
        } catch (_) { /* ignore */ }
        try {
            const gp = JSON.parse(localStorage.getItem(GAME_PREFS_KEY) || 'null');
            if (gp && typeof gp === 'object') {
                gamePrefs = Object.assign(gamePrefs, gp);
                if (!Array.isArray(gamePrefs.teamScores) || gamePrefs.teamScores.length < 4) {
                    gamePrefs.teamScores = [0, 0, 0, 0];
                }
            }
        } catch (_) { /* ignore */ }
    }

    function saveSheetPrefs() {
        try { localStorage.setItem(SHEET_PREFS_KEY, JSON.stringify(sheetPrefs)); } catch (_) { /* ignore */ }
    }

    const saveSheetPrefsDebounced = debounce(saveSheetPrefs, 180);

    function saveGamePrefs() {
        try { localStorage.setItem(GAME_PREFS_KEY, JSON.stringify(gamePrefs)); } catch (_) { /* ignore */ }
    }

    function syncThemeIcon() {
        const slot = $('themeToggleIconSlot');
        if (!slot) return;
        const isDark = document.documentElement.classList.contains('dark');
        slot.innerHTML = `<i data-lucide="${isDark ? 'sun' : 'moon'}" class="w-4 h-4"></i>`;
        refreshIcons();
    }

    window.toggleDarkMode = function () {
        if (window.KlassKitTheme && typeof window.KlassKitTheme.toggleDarkMode === 'function') {
            window.KlassKitTheme.toggleDarkMode();
        } else {
            const isDark = document.documentElement.classList.toggle('dark');
            localStorage.setItem(LS_KEY_THEME, isDark ? 'dark' : 'light');
        }
        syncThemeIcon();
    };

    function initTheme() {
        if (window.KlassKitTheme && typeof window.KlassKitTheme.applySaved === 'function') {
            window.KlassKitTheme.applySaved();
        } else {
            const saved = localStorage.getItem(LS_KEY_THEME) || 'light';
            if (saved === 'dark') document.documentElement.classList.add('dark');
        }
        syncThemeIcon();
    }

    window.toggleSfx = function () {
        sfxMuted = !sfxMuted;
        localStorage.setItem(LS_KEY_SFX, sfxMuted ? '1' : '0');
        const slot = $('sfxIconSlot');
        if (slot) {
            slot.innerHTML = sfxMuted
                ? '<i data-lucide="volume-x" class="w-4 h-4 text-ink-muted"></i>'
                : '<i data-lucide="volume-2" class="w-4 h-4 text-green-ink"></i>';
            refreshIcons();
        }
        toast(sfxMuted ? 'Sound effects muted' : 'Sound effects enabled', 'info', 1500);
    };

    window.toggleFullscreen = function () {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
            document.exitFullscreen?.().catch(() => {});
        }
    };

    document.addEventListener('fullscreenchange', () => {
        const slot = $('fullscreenIconSlot');
        if (!slot) return;
        const isFs = Boolean(document.fullscreenElement);
        slot.innerHTML = `<i data-lucide="${isFs ? 'minimize-2' : 'maximize-2'}" class="w-4 h-4"></i>`;
        refreshIcons();
    });

    // ==================== LEGACY INDEXEDDB + KlassKitSets ====================
    async function initDB() {
        return new Promise((resolve, reject) => {
            const req = indexedDB.open(DB_NAME, DB_VER);
            req.onupgradeneeded = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains(STATE_STORE)) db.createObjectStore(STATE_STORE);
                if (!db.objectStoreNames.contains(SETS_STORE)) db.createObjectStore(SETS_STORE, { keyPath: 'id', autoIncrement: true });
            };
            req.onsuccess = (e) => resolve(e.target.result);
            req.onerror = (e) => reject(e.target.error);
        });
    }

    async function dbGet(key) {
        try {
            const db = await initDB();
            return new Promise((res) => {
                const r = db.transaction(STATE_STORE, 'readonly').objectStore(STATE_STORE).get(key);
                r.onsuccess = () => res(r.result);
                r.onerror = () => res(null);
            });
        } catch (_) {
            return null;
        }
    }

    async function getAllWordSets() {
        try {
            const db = await initDB();
            return new Promise((res) => {
                const r = db.transaction(SETS_STORE, 'readonly').objectStore(SETS_STORE).getAll();
                r.onsuccess = () => res(r.result || []);
                r.onerror = () => res([]);
            });
        } catch (_) {
            return [];
        }
    }

    function getSecretCodeWorkspace() {
        const cleanList = cloneMissions(missions).filter((m) => m.text);
        return {
            cipherMode,
            shift: currentShift,
            missions: cleanList,
            secrets: cleanList.map((m) => m.text), // backward-compat mirror
            rawText: missionsToQuickText(cleanList),
            roundIndex: currentRoundIndex,
            updatedAt: Date.now()
        };
    }

    async function applySecretCodeWorkspace(ws) {
        isHydrating = true;
        try {
            const src = ws && typeof ws === 'object' ? ws : {};
            cipherMode = normalizeCipherMode(src.cipherMode);
            const parsedShift = Number(src.shift);
            if (Number.isFinite(parsedShift) && parsedShift >= 1 && parsedShift <= 25) {
                currentShift = parsedShift;
            }

            let nextMissions = [];
            if (Array.isArray(src.missions) && src.missions.length > 0) {
                nextMissions = cloneMissions(src.missions).filter((m) => m.text);
            } else if (typeof src.rawText === 'string' && src.rawText.trim()) {
                nextMissions = parseMissionsText(src.rawText);
            } else if (typeof src.content === 'string' && src.content.trim()) {
                nextMissions = parseMissionsText(src.content);
            } else if (Array.isArray(src.secrets) && src.secrets.length > 0) {
                nextMissions = cloneMissions(src.secrets).filter((m) => m.text);
            }

            missions = nextMissions;
            editorMissions = cloneMissions(missions);
            currentRoundIndex = missions.length > 0
                ? Math.max(0, Math.min(Number(src.roundIndex ?? 0), missions.length - 1))
                : -1;

            syncQuickInputFromMissions();
            syncCipherControls();
            renderDecoder();
            renderEditorList();
            if (missions.length > 0) loadRound();
            else renderEmptyState();
            renderWorksheet();
            updateNavControls();
        } finally {
            isHydrating = false;
        }
    }

    function saveState() {
        if (!isHydrating && setsLib) setsLib.markDirty();
    }

    // ==================== QUICK / CUSTOM MODE & VIEW SWITCH ====================
    function syncQuickCountLabel() {
        const input = $('ws-quick-input');
        const badge = $('ws-quick-count');
        if (!badge) return;
        const count = input ? parseMissionsText(input.value).length : missions.length;
        badge.textContent = `${count} ${count === 1 ? 'mission' : 'missions'}`;
    }

    function syncQuickInputFromMissions() {
        const input = $('ws-quick-input');
        if (input) input.value = missionsToQuickText(missions);
        syncQuickCountLabel();
    }

    function syncConsoleClasses() {
        const consoleEl = $('game-console');
        const sidebar = $('sidebar');
        const isQuick = uiMode === 'quick';
        if (consoleEl) {
            consoleEl.classList.toggle('kk-qc-quick', isQuick);
            consoleEl.classList.toggle('kk-qc-custom', !isQuick);
            consoleEl.classList.toggle('kk-quick-collapsed', isQuick && quickCollapsed);
        }
        if (sidebar) {
            sidebar.classList.toggle('hidden', isQuick);
            if (isQuick) sidebar.classList.remove('hidden-panel-desktop');
        }
        $('btn-qc-quick')?.classList.toggle('active', isQuick);
        $('btn-qc-custom')?.classList.toggle('active', !isQuick);
        $('ws-dock-edit-quick')?.classList.toggle('hidden', !isQuick || !quickCollapsed);
        $('game-dock-edit-quick')?.classList.toggle('hidden', !isQuick || !quickCollapsed);
        $('toggle-sidebar-btn')?.classList.toggle('hidden', isQuick);
        setTimeout(scheduleFit, 60);
    }

    function setUiMode(mode, persist = true) {
        if (mode !== 'quick' && mode !== 'custom') return;
        const prev = uiMode;

        // Seamless state handoff between Quick & Custom
        if (prev === 'quick' && mode === 'custom') {
            const qInput = $('ws-quick-input');
            if (qInput && qInput.value.trim()) {
                const parsed = parseMissionsText(qInput.value);
                if (parsed.length > 0 && !missionsEqual(parsed, missions)) {
                    applyMissions(parsed, { syncQuick: false, resetRound: false, silent: true });
                }
            }
            editorMissions = cloneMissions(missions);
            renderEditorList();
        } else if (prev === 'custom' && mode === 'quick') {
            const cleaned = cloneMissions(editorMissions).filter((m) => m.text);
            if (cleaned.length > 0 && !missionsEqual(cleaned, missions)) {
                applyMissions(cleaned, { syncQuick: true, resetRound: false, silent: true });
            } else {
                syncQuickInputFromMissions();
            }
        }

        uiMode = mode;
        if (mode === 'quick') quickCollapsed = false;
        if (persist) {
            try { localStorage.setItem(UI_MODE_KEY, mode); } catch (_) { /* ignore */ }
        }
        syncConsoleClasses();
        refreshIcons();
    }

    function collapseQuickDock() {
        quickCollapsed = true;
        syncConsoleClasses();
    }

    function openQuickEditor() {
        quickCollapsed = false;
        setUiMode('quick', true);
    }

    function openCustomSettings() {
        setUiMode('custom', true);
        const sidebar = $('sidebar');
        if (sidebar) {
            sidebar.classList.remove('hidden');
            sidebar.classList.remove('hidden-panel-desktop');
        }
        setTimeout(scheduleFit, 220);
    }

    function toggleDockQuickCustom() {
        if (uiMode === 'quick') openCustomSettings();
        else toggleControlPanel();
    }

    function toggleControlPanel(forceHide) {
        const sidebar = $('sidebar');
        if (!sidebar) return;
        if (uiMode === 'quick') {
            openCustomSettings();
            return;
        }
        const isMobile = window.innerWidth < 768;
        if (isMobile) {
            sidebar.classList.toggle('hidden', typeof forceHide === 'boolean' ? forceHide : !sidebar.classList.contains('hidden'));
        } else {
            sidebar.classList.toggle('hidden-panel-desktop', typeof forceHide === 'boolean' ? forceHide : !sidebar.classList.contains('hidden-panel-desktop'));
        }
        setTimeout(scheduleFit, 220);
    }

    function setStudioTab(tab) {
        if (tab !== 'missions' && tab !== 'options') return;
        studioTab = tab;
        document.querySelectorAll('[data-sc-tab]').forEach((btn) => {
            const active = btn.getAttribute('data-sc-tab') === tab;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-selected', String(active));
        });
        $('sc-panel-missions')?.classList.toggle('hidden', tab !== 'missions');
        $('sc-panel-options')?.classList.toggle('hidden', tab !== 'options');
    }

    function setStageView(view) {
        if (view !== 'game' && view !== 'worksheet') return;
        stageView = view;
        const isSheet = view === 'worksheet';
        $('stageMain')?.classList.toggle('kk-worksheet-mode', isSheet);
        $('game-stage-view')?.classList.toggle('hidden', isSheet);
        $('worksheet-view')?.classList.toggle('hidden', !isSheet);

        document.querySelectorAll('#stage-view-switch [data-stage-view]').forEach((btn) => {
            const active = btn.getAttribute('data-stage-view') === view;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', String(active));
        });

        if (isSheet) {
            renderWorksheet();
            scheduleFit();
        }
        refreshIcons();
    }

    // ==================== MISSIONS CRUD & QUICK INPUT ====================
    function applyMissions(nextList, opts = {}) {
        const cleaned = cloneMissions(nextList).filter((m) => m.text);
        missions = cleaned;
        editorMissions = cloneMissions(cleaned);

        if (missions.length === 0) {
            currentRoundIndex = -1;
        } else if (opts.resetRound || currentRoundIndex < 0 || currentRoundIndex >= missions.length) {
            currentRoundIndex = 0;
        }

        if (opts.syncQuick !== false) syncQuickInputFromMissions();
        renderEditorList();
        renderDecoder();
        if (missions.length > 0) loadRound();
        else renderEmptyState();
        renderWorksheet();
        updateNavControls();
        if (opts.dirty !== false) saveState();
    }

    function buildFromQuickInput(silent = false) {
        const input = $('ws-quick-input');
        if (!input) return false;
        const parsed = parseMissionsText(input.value);
        if (parsed.length === 0) {
            if (!silent) toast('Add at least one secret message first!', 'warning');
            return false;
        }
        applyMissions(parsed, { syncQuick: false, resetRound: true });
        if (stageView === 'game') collapseQuickDock();
        if (!silent) {
            AudioFX.correct();
            toast(`Built ${parsed.length} ${parsed.length === 1 ? 'mission' : 'missions'}!`, 'success', 1800);
        }
        return true;
    }

    async function loadQuickExample() {
        const pack = STARTER_PACKS[0];
        const exampleText = missionsToQuickText(pack.missions);
        const input = $('ws-quick-input');
        const currentVal = input ? input.value.trim() : '';
        if (currentVal && currentVal !== exampleText.trim()) {
            const ok = await askConfirm('Load Example?', 'Replace your current messages with the Classroom Basics pack?', {
                variant: 'primary',
                confirmText: 'Load Example',
                icon: 'sparkles'
            });
            if (!ok) return;
        }
        loadStarterPack(pack);
    }

    function loadStarterPack(pack) {
        cipherMode = normalizeCipherMode(pack.cipherMode);
        if (pack.shift) currentShift = pack.shift;
        syncCipherControls();
        applyMissions(pack.missions, { syncQuick: true, resetRound: true });
        if (window.innerWidth < 768 && uiMode === 'custom') toggleControlPanel(true);
        toast(`Loaded "${pack.label}"!`, 'success', 1800);
    }

    function renderStarterPacks() {
        const drawerSlot = $('starter-packs-pills');
        const emptySlot = $('empty-starter-pills');
        [drawerSlot, emptySlot].forEach((slot) => {
            if (!slot) return;
            slot.innerHTML = '';
            STARTER_PACKS.forEach((pack) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'btn-chunky bg-card text-ink rounded-xl px-2.5 py-1.5 text-xs hover:bg-orange hover:text-on-orange transition-colors';
                btn.textContent = pack.label;
                btn.onclick = () => loadStarterPack(pack);
                slot.appendChild(btn);
            });
        });
    }

    function renderEditorList() {
        const host = $('editorList');
        if (!host) return;
        if (editorMissions.length === 0) {
            host.innerHTML = `<div class="p-4 rounded-xl bg-surface-muted border-2 border-dashed border-line-muted text-center text-xs font-bold text-ink-muted">No missions yet. Pick a Starter Pack above or click <strong>Add Mission</strong>.</div>`;
            return;
        }

        host.innerHTML = editorMissions.map((m, idx) => {
            const isActive = idx === currentRoundIndex && missions.length > 0;
            const preview = encodePreview(m.text);
            return `
                <div class="sc-mission-card ${isActive ? 'is-active-mission' : ''}" data-m-idx="${idx}">
                    <div class="flex items-center justify-between gap-2">
                        <button type="button" onclick="App.jumpToMission(${idx})"
                            class="inline-flex items-center gap-1.5 text-[11px] font-heading font-bold uppercase tracking-wider text-orange-ink hover:underline">
                            <span class="px-1.5 py-0.5 rounded-md bg-orange/15 border border-orange/40">#${idx + 1}</span>
                            ${preview ? `<span class="font-mono text-[10px] text-ink-muted truncate max-w-[140px]">${escapeHtml(preview)}</span>` : '<span>New Mission</span>'}
                        </button>
                        <div class="flex items-center gap-1">
                            <button type="button" class="sc-mini-icon-btn" onclick="App.moveMission(${idx}, -1)" ${idx === 0 ? 'disabled' : ''} title="Move Up" aria-label="Move Up">
                                <i data-lucide="chevron-up" class="w-3.5 h-3.5"></i>
                            </button>
                            <button type="button" class="sc-mini-icon-btn" onclick="App.moveMission(${idx}, 1)" ${idx === editorMissions.length - 1 ? 'disabled' : ''} title="Move Down" aria-label="Move Down">
                                <i data-lucide="chevron-down" class="w-3.5 h-3.5"></i>
                            </button>
                            <button type="button" class="sc-mini-icon-btn" onclick="App.duplicateMission(${idx})" title="Duplicate" aria-label="Duplicate">
                                <i data-lucide="copy" class="w-3 h-3"></i>
                            </button>
                            <button type="button" class="sc-mini-icon-btn is-danger" onclick="App.removeMission(${idx})" title="Delete" aria-label="Delete">
                                <i data-lucide="trash-2" class="w-3 h-3"></i>
                            </button>
                        </div>
                    </div>
                    <input type="text" value="${escapeHtml(m.text)}" placeholder="SECRET MESSAGE" spellcheck="false"
                        oninput="App.updateEditorMission(${idx}, 'text', this.value)"
                        class="w-full px-2.5 py-1.5 rounded-lg bg-canvas border-2 border-line-muted font-mono font-bold text-xs uppercase text-ink focus:border-blue outline-none" />
                    <input type="text" value="${escapeHtml(m.clue)}" placeholder="Optional clue or hint..."
                        oninput="App.updateEditorMission(${idx}, 'clue', this.value)"
                        class="w-full px-2.5 py-1 rounded-lg bg-surface-muted border border-line-muted text-xs font-semibold text-ink focus:border-blue outline-none" />
                </div>
            `;
        }).join('');
        refreshIcons();
    }

    function updateEditorMission(idx, field, value) {
        if (!editorMissions[idx]) return;
        if (field === 'text') editorMissions[idx].text = cleanMessageText(value);
        else editorMissions[idx].clue = String(value || '');
    }

    function addMissionCard() {
        editorMissions.push({ text: '', clue: '' });
        renderEditorList();
        const inputs = document.querySelectorAll('#editorList .sc-mission-card input[type="text"]');
        if (inputs.length >= 2) inputs[inputs.length - 2].focus();
    }

    function duplicateMission(idx) {
        const src = editorMissions[idx];
        if (!src) return;
        editorMissions.splice(idx + 1, 0, { text: src.text, clue: src.clue });
        renderEditorList();
    }

    function removeMission(idx) {
        editorMissions.splice(idx, 1);
        renderEditorList();
    }

    function moveMission(idx, delta) {
        const target = idx + delta;
        if (target < 0 || target >= editorMissions.length) return;
        const item = editorMissions.splice(idx, 1)[0];
        editorMissions.splice(target, 0, item);
        renderEditorList();
    }

    function applyEditorChanges() {
        const cleaned = cloneMissions(editorMissions).filter((m) => m.text);
        if (cleaned.length === 0) {
            toast('Add at least one secret message first!', 'warning');
            return;
        }
        applyMissions(cleaned, { syncQuick: true, resetRound: false });
        if (stageView === 'game' || window.innerWidth < 768) toggleControlPanel(true);
        AudioFX.correct();
        toast(`Updated ${cleaned.length} ${cleaned.length === 1 ? 'mission' : 'missions'}!`, 'success', 1800);
    }

    function jumpToMission(idx) {
        applyEditorChangesSilent();
        if (idx >= 0 && idx < missions.length) {
            currentRoundIndex = idx;
            setStageView('game');
            loadRound();
            renderEditorList();
        }
    }

    function applyEditorChangesSilent() {
        const cleaned = cloneMissions(editorMissions).filter((m) => m.text);
        if (cleaned.length > 0 && !missionsEqual(cleaned, missions)) {
            missions = cleaned;
            syncQuickInputFromMissions();
            renderWorksheet();
            saveState();
        }
    }

    function resetSheetHeader() {
        sheetPrefs.title = '';
        sheetPrefs.subtitle = '';
        saveSheetPrefs();
        syncSheetPrefControls();
    }

    function clearWorkspaceState() {
        isHydrating = true;
        try {
            missions = [];
            editorMissions = [];
            currentRoundIndex = -1;
            resetSheetHeader();
            syncQuickInputFromMissions();
            resetRevealState(true);
            renderEmptyState();
            renderEditorList();
            renderWorksheet();
            updateNavControls();
        } finally {
            isHydrating = false;
        }
    }

    async function startNewSet() {
        const qVal = $('ws-quick-input')?.value.trim() || '';
        const hasContent = missions.length > 0 || editorMissions.some((m) => m.text) || qVal.length > 0;
        if (hasContent) {
            const ok = await askConfirm('Start New Set?', 'This will clear the current missions and reset the worksheet title and instructions.', {
                variant: 'primary',
                confirmText: 'New Set',
                icon: 'file-plus-2'
            });
            if (!ok) return;
        }
        clearWorkspaceState();
        if (setsLib) {
            setsLib.detachActiveSet();
            setsLib.markDirty({ immediateCloud: true });
        }
        toast('Started a blank set', 'info', 1600);
    }

    async function promptClearAll() {
        const ok = await askConfirm('Clear All Missions?', 'This will remove all current secret messages from the stage.', {
            variant: 'danger',
            confirmText: 'Clear All',
            icon: 'trash-2'
        });
        if (!ok) return;
        clearWorkspaceState();
        if (setsLib) {
            setsLib.detachActiveSet();
            setsLib.markDirty({ immediateCloud: true });
        }
        toast('Cleared all missions', 'info', 1600);
    }

    function exportJSON() {
        const payload = {
            app: 'secret-code',
            version: 2,
            cipherMode,
            shift: currentShift,
            missions: cloneMissions(missions),
            sheetPrefs
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `secret-code-set-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        toast('Backup saved!', 'success', 1600);
    }

    function importJSON(event) {
        const file = event?.target?.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const data = JSON.parse(String(reader.result || '{}'));
                cipherMode = normalizeCipherMode(data.cipherMode);
                if (Number.isFinite(Number(data.shift)) && data.shift >= 1 && data.shift <= 25) {
                    currentShift = Number(data.shift);
                }
                if (data.sheetPrefs && typeof data.sheetPrefs === 'object') {
                    sheetPrefs = Object.assign(sheetPrefs, data.sheetPrefs);
                    saveSheetPrefs();
                    syncSheetPrefControls();
                }
                const imported = Array.isArray(data.missions)
                    ? data.missions
                    : Array.isArray(data.secrets)
                        ? data.secrets
                        : [];
                const clean = cloneMissions(imported).filter((m) => m.text);
                if (clean.length === 0) {
                    toast('No valid missions found in that file.', 'warning');
                    return;
                }
                syncCipherControls();
                applyMissions(clean, { syncQuick: true, resetRound: true });
                toast(`Loaded ${clean.length} missions from backup!`, 'success', 2000);
            } catch (_) {
                toast('Could not read that backup file.', 'error');
            } finally {
                event.target.value = '';
            }
        };
        reader.readAsText(file);
    }

    function openQuickSetsLibrary() {
        if (setsLib && typeof setsLib.openLibrary === 'function') {
            setsLib.openLibrary();
        }
    }

    function openBulkImportModal() {
        if (!window.KlassKitBulkImport) {
            toast('Paste List is unavailable', 'error');
            return;
        }
        if (!bulkImportModal) {
            bulkImportModal = window.KlassKitBulkImport.create({
                id: 'secret-code-bulk-import',
                title: 'Paste Secret Messages',
                subtitle: 'One message per line, with an optional clue after |',
                accentColor: 'orange',
                unitLabel: 'mission',
                unitLabelPlural: 'missions',
                guideItems: [
                    { label: 'Plain Message', syntax: 'HELLO WORLD', color: 'blue', desc: 'Letters A–Z, spaces, and punctuation' },
                    { label: 'With Clue', syntax: 'ELEPHANT | Largest land animal', color: 'orange', desc: 'Optional hint after |' }
                ],
                tips: ['Paste a list from ChatGPT or a lesson doc — one mission per line.'],
                placeholder: 'HELLO WORLD | Friendly greeting\nOPEN YOUR BOOK | Teacher instruction\nSECRET AGENT',
                template: 'Create 5 short classroom ESL Secret Code missions on [TOPIC]. Format one per line:\nMESSAGE IN CAPS | Short helpful clue',
                options: [
                    { id: 'replaceExisting', label: 'Replace current missions', defaultChecked: true }
                ],
                parse(text) {
                    const items = parseMissionsText(text);
                    const clueCount = items.filter((m) => m.clue).length;
                    const badges = [];
                    if (items.length) badges.push({ label: `${items.length} missions ready`, colorClass: 'bg-green/15 text-green-ink border-green/35' });
                    if (clueCount) badges.push({ label: `${clueCount} with clues`, colorClass: 'bg-orange/15 text-orange-ink border-orange/35' });
                    return { items, warnings: [], badges };
                },
                onImport(result, optionValues) {
                    const isReplacing = Boolean(optionValues.replaceExisting) || missions.length === 0;
                    const next = isReplacing
                        ? result.items
                        : missions.concat(result.items);
                    if (isReplacing) {
                        sheetPrefs.title = typeof result.title === 'string' ? result.title.trim() : '';
                        sheetPrefs.subtitle = typeof result.subtitle === 'string' ? result.subtitle.trim() : '';
                        saveSheetPrefs();
                        syncSheetPrefControls();
                    }
                    applyMissions(next, { syncQuick: true, resetRound: Boolean(optionValues.replaceExisting) });
                    toast(`Imported ${result.items.length} missions!`, 'success', 1800);
                }
            });
        }
        bulkImportModal.open();
    }

    // ==================== CIPHER CONTROLS & DECODER ====================
    function syncCipherControls() {
        const isCaesar = cipherMode === 'caesar';
        const qSel = $('quickCipherMode');
        const sSel = $('studioCipherMode');
        if (qSel) qSel.value = cipherMode;
        if (sSel) sSel.value = cipherMode;

        $('quickShiftControl')?.classList.toggle('hidden', !isCaesar);
        $('studioShiftBlock')?.classList.toggle('hidden', !isCaesar);
        $('quickMixBtn')?.classList.toggle('hidden', !isCaesar);

        const shiftText = `+${currentShift}`;
        if ($('shiftValue')) $('shiftValue').textContent = shiftText;
        if ($('shiftValueQuick')) $('shiftValueQuick').textContent = shiftText;
        if ($('cipherBadgeModal')) $('cipherBadgeModal').textContent = getCipherShortBadge();
        if ($('decoderLegend')) {
            $('decoderLegend').textContent = cipherMode === 'number'
                ? '(Top = Number, Bottom = Letter)'
                : cipherMode === 'atbash'
                    ? '(Top = Mirror, Bottom = Letter)'
                    : '(Top = Code, Bottom = Letter)';
        }
    }

    function setCipherMode(nextMode) {
        if (IS_CAESAR_ONLY) return;
        if (nextMode !== 'caesar' && nextMode !== 'number' && nextMode !== 'atbash') return;
        cipherMode = nextMode;
        activeHighlightCode = null;
        syncCipherControls();
        renderDecoder();
        renderEditorList();
        if (missions.length > 0 && currentRoundIndex >= 0) renderPuzzle(missions[currentRoundIndex]);
        renderWorksheet();
        saveState();
    }

    window.changeShift = function (amount) {
        currentShift = (currentShift + amount + 26) % 26;
        if (currentShift === 0) currentShift = amount > 0 ? 1 : 25;
        activeHighlightCode = null;
        syncCipherControls();
        renderDecoder();
        renderEditorList();
        if (missions.length > 0 && currentRoundIndex >= 0) renderPuzzle(missions[currentRoundIndex]);
        renderWorksheet();
        saveState();
    };

    window.randomizeShift = function () {
        if (cipherMode !== 'caesar') {
            cipherMode = 'caesar';
        }
        const next = Math.floor(Math.random() * 25) + 1;
        currentShift = next === currentShift ? ((next % 25) + 1) : next;
        activeHighlightCode = null;
        syncCipherControls();
        renderDecoder();
        renderEditorList();
        if (missions.length > 0 && currentRoundIndex >= 0) renderPuzzle(missions[currentRoundIndex]);
        renderWorksheet();
        saveState();
        toast(`Mixed up! Shift is now +${currentShift}`, 'info', 1500);
    };

    function applyHighlightCode(code) {
        activeHighlightCode = gamePrefs.matchHighlight ? code : null;
        document.querySelectorAll('#decoderStrip .decoder-card').forEach((card) => {
            card.classList.toggle('is-highlighted', activeHighlightCode !== null && card.dataset.code === activeHighlightCode);
        });
        document.querySelectorAll('#puzzleContainer .cipher-tile').forEach((tile) => {
            tile.classList.toggle('is-highlighted', activeHighlightCode !== null && tile.dataset.code === activeHighlightCode);
        });
        document.querySelectorAll('#puzzleContainer .decode-input').forEach((inp) => {
            inp.classList.toggle('is-highlighted', activeHighlightCode !== null && inp.dataset.code === activeHighlightCode);
        });
    }

    function renderDecoder() {
        const strip = $('decoderStrip');
        if (!strip) return;
        strip.innerHTML = '';
        syncCipherControls();

        const row1 = document.createElement('div');
        row1.className = 'flex w-full gap-1 sm:gap-1.5 justify-center';
        const row2 = document.createElement('div');
        row2.className = 'flex w-full gap-1 sm:gap-1.5 justify-center';

        const frag1 = document.createDocumentFragment();
        const frag2 = document.createDocumentFragment();
        const isNum = cipherMode === 'number';
        const topClass = isNum ? 'font-mono text-[11px] sm:text-xs' : 'font-heading text-xs sm:text-sm';

        for (let i = 0; i < ALPHABET.length; i++) {
            const plainChar = ALPHABET[i];
            const cipherVal = encodeChar(plainChar);
            const card = document.createElement('button');
            card.type = 'button';
            card.dataset.code = cipherVal;
            card.className = 'decoder-card flex flex-col border-2 border-line rounded-lg shadow-hard-xs overflow-hidden flex-1 max-w-[2.75rem] p-0 bg-card';
            card.setAttribute('aria-label', `${cipherVal} equals ${plainChar}`);
            card.innerHTML = `
                <div class="w-full h-6 sm:h-7 bg-pink text-on-pink flex items-center justify-center ${topClass} font-bold border-b-2 border-line">${cipherVal}</div>
                <div class="w-full h-6 sm:h-7 bg-orange text-on-orange flex items-center justify-center font-heading font-bold text-xs sm:text-sm">${plainChar}</div>
            `;
            if (i < 13) frag1.appendChild(card);
            else frag2.appendChild(card);
        }
        row1.appendChild(frag1);
        row2.appendChild(frag2);
        strip.replaceChildren(row1, row2);
    }

    window.toggleDecoder = function () {
        isDecoderKeyVisible = !isDecoderKeyVisible;
        $('decoderContent')?.classList.toggle('is-hidden-key', !isDecoderKeyVisible);
        const btn = $('toggleDecoderBtn');
        if (btn) {
            btn.classList.toggle('is-active', isDecoderKeyVisible);
            btn.setAttribute('aria-pressed', String(isDecoderKeyVisible));
        }
    };

    // ==================== GAME PREFS & TEAM SCOREBOARD ====================
    function syncGamePrefControls() {
        if ($('optAutoCheck')) $('optAutoCheck').checked = Boolean(gamePrefs.autoCheck);
        if ($('optMatchHighlight')) $('optMatchHighlight').checked = Boolean(gamePrefs.matchHighlight);
        if ($('optTeamBar')) $('optTeamBar').checked = Boolean(gamePrefs.showTeams);
        $('teamCountWrap')?.classList.toggle('hidden', !gamePrefs.showTeams);
        $('checkBtn')?.classList.toggle('hidden', Boolean(gamePrefs.autoCheck) || missions.length === 0);
        document.querySelectorAll('[data-team-count]').forEach((btn) => {
            btn.classList.toggle('is-active', Number(btn.getAttribute('data-team-count')) === Number(gamePrefs.teamCount));
        });
        renderTeamScoreboard();
    }

    function updateGamePref(key, value) {
        gamePrefs[key] = value;
        saveGamePrefs();
        if (key === 'matchHighlight' && !value) applyHighlightCode(null);
        syncGamePrefControls();
    }

    function setTeamCount(count) {
        gamePrefs.teamCount = Math.max(2, Math.min(4, Number(count) || 2));
        saveGamePrefs();
        syncGamePrefControls();
    }

    function adjustTeamScore(idx, delta) {
        gamePrefs.teamScores[idx] = Math.max(0, (Number(gamePrefs.teamScores[idx]) || 0) + delta);
        saveGamePrefs();
        AudioFX.click();
        renderTeamScoreboard();
    }

    function renderTeamScoreboard() {
        const bar = $('teamScoreboardBar');
        if (!bar) return;
        bar.classList.toggle('hidden', !gamePrefs.showTeams);
        if (!gamePrefs.showTeams) return;
        const count = Math.max(2, Math.min(4, Number(gamePrefs.teamCount) || 2));
        bar.innerHTML = TEAM_COLORS.slice(0, count).map((team, idx) => `
            <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-card border-2 border-line shadow-hard-xs">
                <span class="px-2 py-0.5 rounded-lg ${team.tone} font-heading font-bold text-[11px] uppercase">${team.name}</span>
                <button type="button" onclick="App.adjustTeamScore(${idx}, -1)" aria-label="Minus 1 ${team.name}"
                    class="w-6 h-6 rounded-lg bg-surface-muted border border-line-muted font-bold text-xs text-ink hover:bg-pink/20">−</button>
                <span class="font-heading font-bold text-sm text-ink min-w-[22px] text-center">${gamePrefs.teamScores[idx] || 0}</span>
                <button type="button" onclick="App.adjustTeamScore(${idx}, 1)" aria-label="Plus 1 ${team.name}"
                    class="w-6 h-6 rounded-lg bg-surface-muted border border-line-muted font-bold text-xs text-ink hover:bg-green/20">+</button>
            </div>
        `).join('');
    }

    // ==================== LIVE PLAY STAGE ====================
    function renderEmptyState() {
        $('emptyState')?.classList.remove('hidden');
        $('missionMetaBar')?.classList.add('hidden');
        puzzleInputs = [];
        if ($('puzzleContainer')) $('puzzleContainer').innerHTML = '';
        ['revealBtn', 'hintBtn', 'speakBtn', 'resetMissionBtn', 'checkBtn'].forEach((id) => {
            if ($(id)) $(id).disabled = true;
        });
        updateNavControls();
    }

    function loadRound() {
        if (missions.length === 0 || currentRoundIndex < 0) {
            renderEmptyState();
            return;
        }
        $('emptyState')?.classList.add('hidden');
        $('missionMetaBar')?.classList.remove('hidden');
        resetRevealState(true);
        activeHighlightCode = null;
        renderPuzzle(missions[currentRoundIndex]);
        updateNavControls();
        ['revealBtn', 'hintBtn', 'speakBtn', 'resetMissionBtn', 'checkBtn'].forEach((id) => {
            if ($(id)) $(id).disabled = false;
        });
        $('checkBtn')?.classList.toggle('hidden', Boolean(gamePrefs.autoCheck));
        saveState();
    }

    window.changeRound = function (delta) {
        const next = currentRoundIndex + delta;
        if (next >= 0 && next < missions.length) {
            currentRoundIndex = next;
            loadRound();
            renderEditorList();
        }
    };

    window.nextWord = function () {
        if (currentRoundIndex < missions.length - 1) window.changeRound(1);
    };

    function updateNavControls() {
        if ($('roundIndicator')) {
            $('roundIndicator').textContent = missions.length > 0 ? `${currentRoundIndex + 1} / ${missions.length}` : '0 / 0';
        }
        if ($('prevWordBtn')) $('prevWordBtn').disabled = currentRoundIndex <= 0;
        if ($('nextWordBtn')) $('nextWordBtn').disabled = missions.length === 0 || currentRoundIndex >= missions.length - 1;
        updateSolvedProgress();
    }

    function updateSolvedProgress() {
        const pill = $('solvedProgressPill');
        if (!pill) return;
        let correct = 0;
        for (let i = 0; i < puzzleInputs.length; i++) {
            const inp = puzzleInputs[i];
            if (inp.value.toUpperCase() === inp.dataset.answer) correct++;
        }
        pill.textContent = `${correct} / ${puzzleInputs.length}`;
    }

    function checkAllDecoded(forceToast = false) {
        updateSolvedProgress();
        if (puzzleInputs.length === 0) return false;
        let allSolved = true;
        let wrongCount = 0;
        for (let i = 0; i < puzzleInputs.length; i++) {
            const inp = puzzleInputs[i];
            const val = inp.value.toUpperCase();
            if (val !== inp.dataset.answer) {
                allSolved = false;
                if (val) wrongCount++;
            }
        }
        if (allSolved && !isRevealed) {
            AudioFX.win();
            if (typeof confetti === 'function') {
                confetti({ particleCount: 65, spread: 72, origin: { y: 0.7 } });
            }
            toast('Mission Decoded!', 'success', 2400);
        } else if (forceToast) {
            if (wrongCount > 0) toast(`${wrongCount} ${wrongCount === 1 ? 'letter needs' : 'letters need'} another look`, 'warning', 1800);
            else toast('Keep cracking the code!', 'info', 1600);
        }
        return allSolved;
    }

    function checkCurrentMission() {
        for (let i = 0; i < puzzleInputs.length; i++) {
            const inp = puzzleInputs[i];
            const val = inp.value.toUpperCase();
            inp.classList.remove('is-correct', 'is-wrong');
            if (!val) continue;
            inp.classList.add(val === inp.dataset.answer ? 'is-correct' : 'is-wrong');
        }
        checkAllDecoded(true);
    }

    function resetCurrentInputs() {
        for (let i = 0; i < puzzleInputs.length; i++) {
            const inp = puzzleInputs[i];
            inp.value = '';
            inp.classList.remove('is-correct', 'is-wrong', 'is-highlighted');
        }
        applyHighlightCode(null);
        resetRevealState(true);
        updateSolvedProgress();
        toast('Cleared typed letters', 'info', 1300);
    }

    function renderPuzzle(missionObj) {
        const container = $('puzzleContainer');
        if (!container) return;
        const m = normalizeMission(missionObj);

        // Clue pill
        const cluePill = $('missionCluePill');
        const clueText = $('missionClueText');
        if (cluePill && clueText) {
            if (m.clue) {
                clueText.textContent = m.clue;
                cluePill.classList.remove('hidden');
            } else {
                cluePill.classList.add('hidden');
            }
        }

        const nextInputs = [];
        const frag = document.createDocumentFragment();
        const isNumber = cipherMode === 'number';
        const words = m.text.split(' ').filter(Boolean);
        words.forEach((word) => {
            const wordDiv = document.createElement('div');
            wordDiv.className = 'flex gap-2 sm:gap-2.5 flex-wrap justify-center items-start';

            for (const char of word) {
                if (!isCipherLetter(char)) {
                    const punct = document.createElement('div');
                    punct.className = 'static-punct-tile animate-pop-in';
                    punct.textContent = char;
                    wordDiv.appendChild(punct);
                    continue;
                }

                const encrypted = encodeChar(char);
                const charDiv = document.createElement('div');
                charDiv.className = 'flex flex-col items-center gap-1.5 animate-pop-in';

                const tile = document.createElement('button');
                tile.type = 'button';
                tile.dataset.code = encrypted;
                tile.className = isNumber ? 'cipher-tile is-number' : 'cipher-tile';
                tile.textContent = encrypted;
                tile.title = 'Click to highlight matching codes';

                const input = document.createElement('input');
                input.type = 'text';
                input.maxLength = 1;
                input.autocomplete = 'off';
                input.spellcheck = false;
                input.className = 'decode-input';
                input.dataset.answer = char;
                input.dataset.code = encrypted;
                input.dataset.inputIdx = String(nextInputs.length);
                input.setAttribute('aria-label', `Decode ${encrypted}`);

                nextInputs.push(input);
                charDiv.appendChild(tile);
                charDiv.appendChild(input);
                wordDiv.appendChild(charDiv);
            }
            frag.appendChild(wordDiv);
        });

        puzzleInputs = nextInputs;
        container.replaceChildren(frag);

        if ($('revealedText')) $('revealedText').textContent = m.text;
        updateSolvedProgress();
    }

    function bindDelegatedListeners() {
        const strip = $('decoderStrip');
        if (strip) {
            strip.addEventListener('click', (e) => {
                const card = e.target.closest('.decoder-card');
                if (!card) return;
                const code = card.dataset.code;
                AudioFX.click();
                applyHighlightCode(activeHighlightCode === code ? null : code);
            });
        }

        const container = $('puzzleContainer');
        if (!container) return;

        container.addEventListener('click', (e) => {
            const tile = e.target.closest('.cipher-tile');
            if (!tile) return;
            AudioFX.click();
            applyHighlightCode(tile.dataset.code);
            const inp = tile.nextElementSibling;
            if (inp && inp.classList.contains('decode-input')) inp.focus();
        });

        container.addEventListener('focusin', (e) => {
            const inp = e.target;
            if (inp && inp.classList && inp.classList.contains('decode-input')) {
                applyHighlightCode(inp.dataset.code);
            }
        });

        container.addEventListener('input', (e) => {
            const inp = e.target;
            if (!inp || !inp.classList || !inp.classList.contains('decode-input')) return;
            const val = inp.value.toUpperCase().replace(/[^A-Z]/g, '');
            inp.value = val;
            inp.classList.remove('is-correct', 'is-wrong');
            if (!val) {
                updateSolvedProgress();
                return;
            }
            const idx = Number(inp.dataset.inputIdx);
            if (gamePrefs.autoCheck) {
                if (val === inp.dataset.answer) {
                    inp.classList.add('is-correct');
                    AudioFX.correct();
                    for (let i = idx + 1; i < puzzleInputs.length; i++) {
                        if (!puzzleInputs[i].classList.contains('is-correct')) {
                            puzzleInputs[i].focus();
                            break;
                        }
                    }
                    checkAllDecoded(false);
                } else {
                    inp.classList.add('is-wrong');
                    AudioFX.wrong();
                    updateSolvedProgress();
                }
            } else {
                if (idx + 1 < puzzleInputs.length) puzzleInputs[idx + 1].focus();
                updateSolvedProgress();
            }
        });

        container.addEventListener('keydown', (e) => {
            const inp = e.target;
            if (!inp || !inp.classList || !inp.classList.contains('decode-input')) return;
            const idx = Number(inp.dataset.inputIdx);
            if (e.key === 'Backspace' && !inp.value && idx > 0) {
                puzzleInputs[idx - 1].focus();
            } else if (e.key === 'ArrowRight' && idx + 1 < puzzleInputs.length) {
                e.preventDefault();
                puzzleInputs[idx + 1].focus();
            } else if (e.key === 'ArrowLeft' && idx > 0) {
                e.preventDefault();
                puzzleInputs[idx - 1].focus();
            }
        });
    }

    window.revealHintLetter = function () {
        if (missions.length === 0 || isRevealed) return;
        let target = null;
        for (let i = 0; i < puzzleInputs.length; i++) {
            const inp = puzzleInputs[i];
            if (inp.value.toUpperCase() !== inp.dataset.answer) {
                target = inp;
                break;
            }
        }
        if (!target) return;
        target.value = target.dataset.answer;
        target.classList.remove('is-wrong');
        target.classList.add('is-correct');
        applyHighlightCode(target.dataset.code);
        AudioFX.hint();
        checkAllDecoded(false);
    };

    window.speakSolution = function () {
        if (missions.length === 0 || currentRoundIndex < 0) return;
        const text = missions[currentRoundIndex].text;
        if (!('speechSynthesis' in window)) {
            toast('Read Aloud is not supported in this browser', 'warning');
            return;
        }
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'en-US';
        u.rate = 0.92;
        window.speechSynthesis.speak(u);
    };

    window.toggleReveal = function () {
        if (missions.length === 0) return;
        isRevealed = !isRevealed;
        const ans = $('answerContainer');
        if (isRevealed) {
            if (ans) {
                ans.classList.remove('hidden');
                void ans.offsetWidth;
                ans.classList.remove('opacity-0', 'scale-90');
                ans.classList.add('opacity-100', 'scale-100');
            }
            $('puzzleContainer')?.classList.add('blur-sm', 'opacity-40');
            if ($('revealText')) $('revealText').textContent = 'Hide';
            AudioFX.win();
            if (typeof confetti === 'function') {
                confetti({ particleCount: 55, spread: 70, origin: { y: 0.7 } });
            }
        } else {
            resetRevealState(false);
        }
    };

    function resetRevealState(instant = false) {
        isRevealed = false;
        $('puzzleContainer')?.classList.remove('blur-sm', 'opacity-40');
        const ans = $('answerContainer');
        if (ans) {
            ans.classList.remove('opacity-100', 'scale-100');
            ans.classList.add('opacity-0', 'scale-90');
            if (instant) ans.classList.add('hidden');
            else setTimeout(() => { if (!isRevealed) ans.classList.add('hidden'); }, 250);
        }
        if ($('revealText')) $('revealText').textContent = 'Reveal';
    }

    // ==================== PRINTABLE A4 WORKSHEET ====================
    function applyPrintOrientation() {
        const orient = sheetPrefs.orientation === 'landscape' ? 'landscape' : 'portrait';
        sheetPrefs.orientation = orient;
        const isLandscape = orient === 'landscape';
        $('print-area')?.classList.toggle('is-landscape', isLandscape);

        let pageStyle = $('sc-print-page-style');
        if (!pageStyle) {
            pageStyle = document.createElement('style');
            pageStyle.id = 'sc-print-page-style';
            document.head.appendChild(pageStyle);
        }
        pageStyle.textContent = `@media print { @page { size: A4 ${orient}; margin: 0; } }`;

        document.querySelectorAll('[data-sc-orient]').forEach((btn) => {
            const active = btn.getAttribute('data-sc-orient') === orient;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', String(active));
        });
    }

    function setOrientation(nextOrient) {
        const orient = nextOrient === 'landscape' ? 'landscape' : 'portrait';
        if (sheetPrefs.orientation === orient) return;
        sheetPrefs.orientation = orient;
        saveSheetPrefs();
        applyPrintOrientation();
        scheduleFit();
    }

    function syncSheetHeaderText() {
        const heading = $('print-heading');
        const sub = $('print-subheading');
        if (heading) heading.textContent = (sheetPrefs.title || '').trim() || DEFAULT_SHEET_TITLE;
        if (sub) sub.textContent = (sheetPrefs.subtitle || '').trim() || DEFAULT_SHEET_SUBTITLE;
    }

    function syncSheetPrefControls() {
        if ($('sheetTitleInput')) $('sheetTitleInput').value = sheetPrefs.title || '';
        if ($('sheetSubtitleInput')) $('sheetSubtitleInput').value = sheetPrefs.subtitle || '';
        if ($('sheetBlankStyle')) $('sheetBlankStyle').value = sheetPrefs.blankStyle;
        if ($('sheetTextSize')) $('sheetTextSize').value = sheetPrefs.textSize;
        if ($('sheetDecoderToggle')) $('sheetDecoderToggle').checked = Boolean(sheetPrefs.showDecoder);
        if ($('sheetCluesToggle')) $('sheetCluesToggle').checked = Boolean(sheetPrefs.showClues);
        if ($('sheetAnswerKeyToggle')) $('sheetAnswerKeyToggle').checked = Boolean(sheetPrefs.answerKey);
        applyPrintOrientation();

        const dockDec = $('ws-dock-decoder');
        const dockClues = $('ws-dock-clues');
        const dockKey = $('ws-dock-key');
        if (dockDec) {
            dockDec.classList.toggle('is-active', Boolean(sheetPrefs.showDecoder));
            dockDec.setAttribute('aria-pressed', String(Boolean(sheetPrefs.showDecoder)));
        }
        if (dockClues) {
            dockClues.classList.toggle('is-active', Boolean(sheetPrefs.showClues));
            dockClues.setAttribute('aria-pressed', String(Boolean(sheetPrefs.showClues)));
        }
        if (dockKey) {
            dockKey.classList.toggle('is-active', Boolean(sheetPrefs.answerKey));
            dockKey.setAttribute('aria-pressed', String(Boolean(sheetPrefs.answerKey)));
        }
    }

    function updateSheetPref(key, value) {
        sheetPrefs[key] = value;
        if (key === 'title' || key === 'subtitle') {
            syncSheetHeaderText();
            saveSheetPrefsDebounced();
            scheduleFit();
            return;
        }
        saveSheetPrefs();
        syncSheetPrefControls();
        renderWorksheet();
    }

    function toggleSheetDecoder() { updateSheetPref('showDecoder', !sheetPrefs.showDecoder); }
    function toggleSheetClues() { updateSheetPref('showClues', !sheetPrefs.showClues); }
    function toggleWorksheetAnswerKey() { updateSheetPref('answerKey', !sheetPrefs.answerKey); }

    function renderWorksheet() {
        const cipherBadge = $('print-cipher-badge');
        const modeBadge = $('print-mode-badge');
        const decoderBox = $('print-decoder-box');
        const missionsBox = $('print-missions');
        const footerNote = $('print-footer-note');

        syncSheetHeaderText();
        applyPrintOrientation();
        if (cipherBadge) cipherBadge.textContent = getCipherLabel();
        if (modeBadge) {
            modeBadge.hidden = !sheetPrefs.answerKey;
            modeBadge.classList.toggle('hidden', !sheetPrefs.answerKey);
        }
        if (footerNote) footerNote.textContent = `Secret Code · ${getCipherLabel()}`;

        // Printable Decoder Key Strip
        if (decoderBox) {
            decoderBox.classList.toggle('hidden', !sheetPrefs.showDecoder);
            if (sheetPrefs.showDecoder) {
                const buildRow = (start, end) => {
                    let html = '<div class="sc-print-decoder-row">';
                    for (let i = start; i < end; i++) {
                        const plain = ALPHABET[i];
                        const cipher = encodeChar(plain);
                        html += `
                            <div class="sc-print-key-cell">
                                <div class="sc-print-key-cipher">${cipher}</div>
                                <div class="sc-print-key-plain">${plain}</div>
                            </div>
                        `;
                    }
                    return html + '</div>';
                };
                decoderBox.innerHTML = `
                    <div class="sc-print-decoder-title">
                        <span>Decoder Key</span>
                        <span>Top = Code · Bottom = Letter</span>
                    </div>
                    <div class="sc-print-decoder-rows">
                        ${buildRow(0, 13)}
                        ${buildRow(13, 26)}
                    </div>
                `;
            }
        }

        // Printable Missions
        if (missionsBox) {
            missionsBox.className = `sc-print-missions size-${sheetPrefs.textSize || 'standard'}`;
            if (missions.length === 0) {
                missionsBox.innerHTML = '<div class="sc-print-mission sc-print-empty">Add secret messages to preview your printable worksheet.</div>';
            } else {
                missionsBox.innerHTML = missions.map((m, idx) => {
                    const wordsHtml = m.text.split(' ').filter(Boolean).map((word) => {
                        let firstLetterShown = false;
                        const charsHtml = Array.from(word).map((ch) => {
                            if (!isCipherLetter(ch)) {
                                return `<span class="sc-print-punct">${escapeHtml(ch)}</span>`;
                            }
                            const cipherVal = encodeChar(ch);
                            const isHint = !sheetPrefs.answerKey && sheetPrefs.blankStyle === 'first-letter' && !firstLetterShown;
                            if (isHint) firstLetterShown = true;
                            const styleClass = sheetPrefs.blankStyle === 'line' ? 'style-line' : 'style-box';
                            const val = sheetPrefs.answerKey ? ch : (isHint ? ch : '');
                            const stateClass = sheetPrefs.answerKey ? 'is-key' : (isHint ? 'is-hint' : '');
                            return `
                                <div class="sc-print-pair">
                                    <div class="sc-print-cipher">${cipherVal}</div>
                                    <div class="sc-print-answer ${styleClass} ${stateClass}">${val}</div>
                                </div>
                            `;
                        }).join('');
                        return `<div class="sc-print-word">${charsHtml}</div>`;
                    }).join('');

                    const clueHtml = (sheetPrefs.showClues && m.clue)
                        ? `<span class="sc-print-clue">Clue: ${escapeHtml(m.clue)}</span>`
                        : '';

                    return `
                        <div class="sc-print-mission">
                            <div class="sc-print-mission-head">
                                <span class="sc-print-num">Mission ${idx + 1}</span>
                                ${clueHtml}
                            </div>
                            <div class="sc-print-words">${wordsHtml}</div>
                        </div>
                    `;
                }).join('');
            }
        }

        scheduleFit();
    }

    function fitSheet() {
        const viewport = $('sheet-viewport');
        const scaled = $('sheet-scaled');
        const printArea = $('print-area');
        if (!viewport || !scaled || !printArea || isPrinting || stageView !== 'worksheet') return;
        if (printArea.parentElement !== scaled) scaled.appendChild(printArea);
        printArea.classList.remove('hidden');

        const w = printArea.offsetWidth || 794;
        const h = printArea.offsetHeight || 1123;
        const cs = window.getComputedStyle(viewport);
        const padX = (parseFloat(cs.paddingLeft) || 16) + (parseFloat(cs.paddingRight) || 16);
        const padY = (parseFloat(cs.paddingTop) || 72) + (parseFloat(cs.paddingBottom) || 84);
        const availW = Math.max(120, viewport.clientWidth - padX);
        const availH = Math.max(120, viewport.clientHeight - padY);
        const scale = Math.max(0.18, Math.min(1.2, availW / w, availH / h));
        scaled.style.width = `${w}px`;
        scaled.style.height = `${h}px`;
        scaled.style.transform = `scale(${scale})`;
    }

    function scheduleFit() {
        if (sheetFitRaf) cancelAnimationFrame(sheetFitRaf);
        sheetFitRaf = requestAnimationFrame(() => {
            sheetFitRaf = 0;
            fitSheet();
        });
    }

    function initWorksheetScaler() {
        const viewport = $('sheet-viewport');
        const scaled = $('sheet-scaled');
        const printArea = $('print-area');
        if (!viewport || !scaled || !printArea) return;
        scaled.appendChild(printArea);
        printArea.classList.remove('hidden');
        window.__kkWorksheetView = { fit: scheduleFit };

        if (typeof ResizeObserver !== 'undefined') {
            new ResizeObserver(scheduleFit).observe(viewport);
        } else {
            window.addEventListener('resize', scheduleFit);
        }
        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(scheduleFit);
        }
        window.addEventListener('beforeprint', () => {
            isPrinting = true;
            printArea.classList.remove('hidden');
            if (printArea.parentElement !== document.body) {
                document.body.appendChild(printArea);
            }
        });
        window.addEventListener('afterprint', () => {
            isPrinting = false;
            scaled.appendChild(printArea);
            scheduleFit();
        });
    }

    // ==================== KEYBOARD SHORTCUTS ====================
    document.addEventListener('keydown', (e) => {
        if (e.target && e.target.id === 'ws-quick-input' && (e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            buildFromQuickInput();
            return;
        }
        const tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (document.querySelector('.kk-modal-backdrop, [role="dialog"]')) return;

        if (e.key === 'f' || e.key === 'F') {
            e.preventDefault();
            window.toggleFullscreen();
        } else if (stageView === 'game' && (e.key === 'k' || e.key === 'K')) {
            e.preventDefault();
            window.toggleDecoder();
        } else if (stageView === 'game' && (e.key === 'r' || e.key === 'R') && missions.length > 0) {
            e.preventDefault();
            window.toggleReveal();
        } else if (stageView === 'game' && (e.key === 'h' || e.key === 'H') && missions.length > 0) {
            e.preventDefault();
            window.revealHintLetter();
        } else if (stageView === 'game' && (e.key === 's' || e.key === 'S') && missions.length > 0) {
            e.preventDefault();
            window.speakSolution();
        } else if (stageView === 'game' && e.key === 'ArrowRight' && missions.length > 0) {
            e.preventDefault();
            window.nextWord();
        } else if (stageView === 'game' && e.key === 'ArrowLeft' && missions.length > 0) {
            e.preventDefault();
            window.changeRound(-1);
        } else if (e.key === 'Escape') {
            applyHighlightCode(null);
            if (window.innerWidth < 768 && uiMode === 'custom') toggleControlPanel(true);
        }
    });

    // ==================== INIT ====================
    async function init() {
        loadPrefs();
        initTheme();
        bindDelegatedListeners();
        renderStarterPacks();
        syncGamePrefControls();
        syncSheetPrefControls();
        initWorksheetScaler();

        const sfxSlot = $('sfxIconSlot');
        if (sfxSlot && sfxMuted) {
            sfxSlot.innerHTML = '<i data-lucide="volume-x" class="w-4 h-4 text-ink-muted"></i>';
        }

        const quickInput = $('ws-quick-input');
        const debouncedCount = debounce(syncQuickCountLabel, 100);
        quickInput?.addEventListener('input', debouncedCount);

        let savedUiMode = 'quick';
        try {
            const stored = localStorage.getItem(UI_MODE_KEY);
            if (stored === 'custom' || stored === 'quick') savedUiMode = stored;
        } catch (_) { /* ignore */ }
        setUiMode(savedUiMode, false);
        const defaultView = document.body?.dataset?.defaultView === 'worksheet' ? 'worksheet' : 'game';
        setStageView(defaultView);
        refreshIcons();

        if (typeof window.requireAuth === 'function') {
            await window.requireAuth();
        }

        // Preload friendly starter pack before hydration so stage looks alive immediately
        const defaultPack = STARTER_PACKS[0];
        cipherMode = defaultPack.cipherMode;
        currentShift = defaultPack.shift;
        applyMissions(defaultPack.missions, { syncQuick: true, resetRound: true, dirty: false });

        if (window.KlassKitSets && typeof window.KlassKitSets.create === 'function') {
            setsLib = window.KlassKitSets.create({
                id: 'secret-code',
                appId: 'secret-code',
                title: 'Saved Message Sets',
                accentColor: 'orange',
                unitLabel: 'message set',
                unitLabelPlural: 'message sets',
                untitledLabel: 'Untitled Mission Set',
                unsavedSessionLabel: 'Unsaved Mission Set',
                mountBar: '#sets-library-slot',
                enableCtrlS: true,
                storageKey: 'kk_secret_code_ws',
                libraryKey: 'kk_secret_code_sets',
                metaKey: 'kk_secret_code_meta',
                cloudToolKey: 'secret_code',
                useToolSetsTable: true,
                getWorkspace: getSecretCodeWorkspace,
                serializeSet: (ws) => {
                    const list = Array.isArray(ws.missions) ? cloneMissions(ws.missions).filter((m) => m.text) : [];
                    return {
                        content: missionsToQuickText(list),
                        cipherMode: ws.cipherMode || 'caesar',
                        shift: ws.shift ?? 3,
                        missions: list,
                        secrets: list.map((m) => m.text)
                    };
                },
                deserializeSet: (rec) => {
                    let list = [];
                    if (Array.isArray(rec.missions) && rec.missions.length) {
                        list = cloneMissions(rec.missions).filter((m) => m.text);
                    } else if (typeof rec.content === 'string' && rec.content.trim()) {
                        list = parseMissionsText(rec.content);
                    } else if (Array.isArray(rec.secrets) && rec.secrets.length) {
                        list = cloneMissions(rec.secrets).filter((m) => m.text);
                    }
                    return {
                        cipherMode: rec.cipherMode || 'caesar',
                        shift: rec.shift ?? currentShift,
                        missions: list,
                        secrets: list.map((m) => m.text),
                        rawText: missionsToQuickText(list),
                        roundIndex: 0
                    };
                },
                getSetMeta: (s) => {
                    let count = 0;
                    if (Array.isArray(s.missions)) count = s.missions.length;
                    else if (typeof s.content === 'string') count = parseMissionsText(s.content).length;
                    else if (Array.isArray(s.secrets)) count = s.secrets.length;
                    return `${count} ${count === 1 ? 'mission' : 'missions'}`;
                },
                isWorkspacePristine: (ws) => !ws?.missions || ws.missions.length === 0,
                applyWorkspace: applySecretCodeWorkspace,
                createBlankWorkspace: async () => {
                    clearWorkspaceState();
                },
                legacyImport: async () => {
                    const [localState, wordSets] = await Promise.all([dbGet('caesarState'), getAllWordSets()]);
                    const sets = (Array.isArray(wordSets) ? wordSets : []).map((s, idx) => {
                        const list = parseMissionsText(s.content || '');
                        return {
                            id: s.id !== undefined ? `legacy_sc_${s.id}` : `legacy_sc_idx_${idx}`,
                            title: s.name || 'Untitled Mission Set',
                            name: s.name || 'Untitled Mission Set',
                            content: String(s.content || ''),
                            cipherMode: 'caesar',
                            missions: list,
                            secrets: list.map((m) => m.text),
                            createdAt: s.createdAt || Date.now(),
                            updated: s.createdAt || Date.now(),
                            updatedAt: s.createdAt || Date.now()
                        };
                    });
                    let workspace = null;
                    if (localState && typeof localState === 'object') {
                        const list = Array.isArray(localState.secrets) ? cloneMissions(localState.secrets).filter((m) => m.text) : [];
                        workspace = {
                            cipherMode: 'caesar',
                            shift: localState.shift ?? 3,
                            missions: list,
                            secrets: list.map((m) => m.text),
                            rawText: missionsToQuickText(list),
                            roundIndex: localState.roundIndex ?? 0,
                            updatedAt: Date.now()
                        };
                    }
                    return { sets, workspace };
                },
                parseCloudPayload: (raw) => {
                    if (!raw || typeof raw !== 'object') return {};
                    if (Array.isArray(raw.sets) || raw.workspace || raw.meta || raw.deletedIds) {
                        return {
                            workspace: raw.workspace || (raw.secrets || raw.missions ? {
                                cipherMode: raw.cipherMode || 'caesar',
                                shift: raw.shift ?? 3,
                                missions: raw.missions || cloneMissions(raw.secrets),
                                secrets: Array.isArray(raw.secrets) ? raw.secrets : [],
                                roundIndex: raw.roundIndex ?? 0
                            } : null),
                            sets: Array.isArray(raw.sets) ? raw.sets : [],
                            meta: raw.meta,
                            deletedIds: raw.deletedIds
                        };
                    }
                    if (Array.isArray(raw.secrets) || Array.isArray(raw.missions) || raw.shift !== undefined) {
                        const list = Array.isArray(raw.missions) ? raw.missions : cloneMissions(raw.secrets);
                        return {
                            workspace: {
                                cipherMode: raw.cipherMode || 'caesar',
                                shift: raw.shift ?? 3,
                                missions: list,
                                secrets: list.map((m) => normalizeMission(m).text).filter(Boolean),
                                roundIndex: raw.roundIndex ?? 0,
                                updatedAt: 0
                            }
                        };
                    }
                    return {};
                },
                buildCloudPayload: ({ workspace, sets, meta, deletedIds, useToolSetsTable }) => {
                    const list = Array.isArray(workspace?.missions) ? workspace.missions : [];
                    const base = {
                        workspace,
                        meta,
                        deletedIds,
                        cipherMode: workspace?.cipherMode || 'caesar',
                        shift: workspace?.shift ?? 3,
                        missions: list,
                        secrets: list.map((m) => normalizeMission(m).text).filter(Boolean),
                        roundIndex: workspace?.roundIndex ?? 0
                    };
                    if (!useToolSetsTable) base.sets = sets;
                    return base;
                }
            });

            isHydrating = true;
            try {
                const boot = setsLib.initLocal();
                if (boot && boot.workspace && ((Array.isArray(boot.workspace.missions) && boot.workspace.missions.length) || (Array.isArray(boot.workspace.secrets) && boot.workspace.secrets.length))) {
                    await applySecretCodeWorkspace(boot.workspace);
                }
                setsLib.renderBar();
                await setsLib.runLegacyImport();
                await setsLib.syncFromCloud();
            } finally {
                isHydrating = false;
            }
        }

        refreshIcons();
    }

    // Public API for inline handlers
    window.App = {
        setUiMode,
        setStageView,
        setStudioTab,
        collapseQuickDock,
        openQuickEditor,
        openCustomSettings,
        toggleDockQuickCustom,
        toggleControlPanel,
        openQuickSetsLibrary,
        openBulkImportModal,
        buildFromQuickInput,
        loadQuickExample,
        setCipherMode,
        addMissionCard,
        updateEditorMission,
        duplicateMission,
        removeMission,
        moveMission,
        applyEditorChanges,
        jumpToMission,
        startNewSet,
        promptClearAll,
        exportJSON,
        importJSON,
        updateGamePref,
        setTeamCount,
        adjustTeamScore,
        checkCurrentMission,
        resetCurrentInputs,
        updateSheetPref,
        setOrientation,
        toggleSheetDecoder,
        toggleSheetClues,
        toggleWorksheetAnswerKey
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    const IS_SV_PLAYER = new URLSearchParams(location.search).has('player') || new URLSearchParams(location.search).has('sv');
    const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('secret-code-sync') : null;
    if (bc) {
        let raf = null;
        const pushSnapshot = () => {
            if (IS_SV_PLAYER) return;
            const stage = document.getElementById('game-stage-view');
            if (!stage) return;
            try { bc.postMessage({ type: 'stage-snapshot', html: stage.innerHTML }); } catch (_) {}
        };
        const schedulePush = () => {
            if (raf) return;
            raf = requestAnimationFrame(() => { raf = null; pushSnapshot(); });
        };
        if (IS_SV_PLAYER) {
            let retryId = null;
            bc.onmessage = (evt) => {
                const d = evt && evt.data;
                if (!d || d.type !== 'stage-snapshot') return;
                if (retryId) { clearInterval(retryId); retryId = null; }
                const stage = document.getElementById('game-stage-view');
                if (stage && typeof d.html === 'string') {
                    stage.innerHTML = d.html;
                    if (window.lucide && typeof window.lucide.createIcons === 'function') window.lucide.createIcons();
                }
            };
            const ping = () => { try { bc.postMessage({ type: 'player-ready' }); } catch (_) {} };
            ping();
            retryId = setInterval(ping, 700);
        } else {
            bc.onmessage = (evt) => { if (evt.data?.type === 'player-ready') pushSnapshot(); };
            const stage = document.getElementById('game-stage-view');
            if (stage && typeof MutationObserver !== 'undefined') {
                new MutationObserver(schedulePush).observe(stage, { childList: true, subtree: true, attributes: true, characterData: true });
            }
            document.querySelector('[data-kk-sv-broadcast]')?.addEventListener('click', () => setTimeout(pushSnapshot, 250));
        }
    }
})();
