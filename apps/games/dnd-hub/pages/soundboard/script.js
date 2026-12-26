/* ===================================================================
   Arcane Soundboard Script
   =================================================================== */

'use strict';

// DOM Elements
const $ = id => document.getElementById(id);

function escapeHtml(str) {
    return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Replace an <i> or <svg> Lucide icon element cleanly without re-scanning the DOM
function setLucideIcon(el, iconName, className) {
    if (!el || typeof lucide === 'undefined') return el;
    const iconKey = iconName
        .split('-')
        .map(part => part.charAt(0).toUpperCase() + part.slice(1))
        .join('');
    const iconNode = lucide.icons ? (lucide.icons[iconKey] || lucide.icons[iconName]) : lucide[iconKey];
    if (!iconNode || typeof lucide.createElement !== 'function') {
        el.setAttribute('data-lucide', iconName);
        if (className) el.setAttribute('class', className);
        return el;
    }
    const svg = lucide.createElement(iconNode);
    if (el.id) svg.id = el.id;
    svg.setAttribute('data-lucide', iconName);
    svg.setAttribute('class', className || el.getAttribute('class') || '');
    el.replaceWith(svg);
    return svg;
}

function revokeBlobUrl(url) {
    if (url && typeof url === 'string' && url.startsWith('blob:')) {
        try { URL.revokeObjectURL(url); } catch (_) {}
    }
}

// Pre-curated high-quality audio libraries (using stable MP3 files with open CORS on GitHub & Wikimedia)
const PRESET_AMBIENTS = [
    { name: "Epic Fantasy Theme", url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3" },
    { name: "Cozy Tavern Lute", url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3" },
    { name: "Crackling Campfire", url: "https://raw.githubusercontent.com/brarcher/baby-sleep-sounds/master/app/src/main/res/raw/campfire.mp3" },
    { name: "Gentle Rainpour", url: "https://raw.githubusercontent.com/brarcher/baby-sleep-sounds/master/app/src/main/res/raw/rain.mp3" },
    { name: "Raging Ocean Waves", url: "https://raw.githubusercontent.com/brarcher/baby-sleep-sounds/master/app/src/main/res/raw/ocean.mp3" },
    { name: "Winding Forest Stream", url: "https://raw.githubusercontent.com/brarcher/baby-sleep-sounds/master/app/src/main/res/raw/stream.mp3" },
    { name: "Rumble Train / Travel", url: "https://raw.githubusercontent.com/brarcher/baby-sleep-sounds/master/app/src/main/res/raw/train.mp3" }
];

const PRESET_SFX = [
    { name: "Sword Clash / Clang", url: "https://raw.githubusercontent.com/scottschiller/SoundManager2/master/demo/_mp3/china.mp3" },
    { name: "Explosion / Impact", url: "https://raw.githubusercontent.com/scottschiller/SoundManager2/master/demo/_mp3/crash.mp3" },
    { name: "Magic Zap / Spell", url: "https://raw.githubusercontent.com/scottschiller/SoundManager2/master/demo/_mp3/shot.mp3" },
    { name: "Glass Shatter", url: "https://raw.githubusercontent.com/scottschiller/SoundManager2/master/demo/_mp3/glass-shatter.mp3" },
    { name: "High Bell Ring", url: "https://raw.githubusercontent.com/rse/soundfx/master/soundfx.d/bell.mp3" },
    { name: "Low UI Click", url: "https://raw.githubusercontent.com/scottschiller/SoundManager2/master/demo/_mp3/click-low.mp3" },
    { name: "High UI Click", url: "https://raw.githubusercontent.com/scottschiller/SoundManager2/master/demo/_mp3/click-high.mp3" },
    { name: "Beep Alert", url: "https://raw.githubusercontent.com/rse/soundfx/master/soundfx.d/beep.mp3" },
    { name: "Ticking Clock", url: "https://raw.githubusercontent.com/brarcher/baby-sleep-sounds/master/app/src/main/res/raw/clock.mp3" },
    { name: "Thunder Strike", url: "https://upload.wikimedia.org/wikipedia/commons/1/15/Thunder_strike_1.mp3" },
    { name: "Alert Alert", url: "https://raw.githubusercontent.com/rse/soundfx/master/soundfx.d/alert.mp3" },
    { name: "Success Chime", url: "https://raw.githubusercontent.com/rse/soundfx/master/soundfx.d/success.mp3" },
    { name: "Thumping Heartbeat", url: "https://www.soundjay.com/human/heartbeat-01a.mp3" }
];

// Fallback Default Setup
const DEFAULT_AMBIENTS = [
    { id: "ch1", name: "Tavern Ambience", url: PRESET_AMBIENTS[1].url, volume: 0.6, playing: false },
    { id: "ch2", name: "Epic Theme", url: PRESET_AMBIENTS[0].url, volume: 0.5, playing: false },
    { id: "ch3", name: "Raging Storm", url: PRESET_AMBIENTS[3].url, volume: 0.4, playing: false },
    { id: "ch4", name: "Roaring Fireplace", url: PRESET_AMBIENTS[2].url, volume: 0.6, playing: false },
    { id: "ch5", name: "Winding Stream", url: PRESET_AMBIENTS[5].url, volume: 0.4, playing: false },
    { id: "ch6", name: "Ocean Waves", url: PRESET_AMBIENTS[4].url, volume: 0.3, playing: false }
];

const DEFAULT_SFX_PADS = [
    { id: "pad1", name: "Clash / Clang", url: PRESET_SFX[0].url, volume: 0.8, hotkey: "1" },
    { id: "pad2", name: "Magic Spell", url: PRESET_SFX[2].url, volume: 0.7, hotkey: "2" },
    { id: "pad3", name: "Explode", url: PRESET_SFX[1].url, volume: 0.6, hotkey: "3" },
    { id: "pad4", name: "High Click", url: PRESET_SFX[6].url, volume: 0.7, hotkey: "Q" },
    { id: "pad5", name: "Thunder Clap", url: PRESET_SFX[9].url, volume: 0.9, hotkey: "W" },
    { id: "pad6", name: "Ticking Clock", url: PRESET_SFX[8].url, volume: 0.7, hotkey: "E" },
    { id: "pad7", name: "Bell Ring", url: PRESET_SFX[4].url, volume: 0.6, hotkey: "A" },
    { id: "pad8", name: "Heartbeat", url: PRESET_SFX[12].url, volume: 0.8, hotkey: "S" },
    { id: "pad9", name: "Alert Beep", url: PRESET_SFX[10].url, volume: 0.6, hotkey: "D" },
    { id: "pad10", name: "Success Chime", url: PRESET_SFX[11].url, volume: 0.7, hotkey: "Z" },
    { id: "pad11", name: "Shatter", url: PRESET_SFX[3].url, volume: 0.6, hotkey: "X" },
    { id: "pad12", name: "Beep Alert", url: PRESET_SFX[7].url, volume: 0.5, hotkey: "C" }
];

// STATE MANAGEMENT
const state = {
    user: null,
    isSandbox: false,
    masterVolume: 0.8,
    sfxMuted: false,
    hotkeysEnabled: true,
    channels: JSON.parse(JSON.stringify(DEFAULT_AMBIENTS)), // Deep copy
    sfxPads: JSON.parse(JSON.stringify(DEFAULT_SFX_PADS)),     // Deep copy
    savedScenes: [],
    selectedSceneId: null,
    
    // Audio engine nodes
    channelAudios: {}, // chId -> Audio element
    padAudios: {},     // padId -> Audio element
    
    // Active configuration modal slot
    editingSlotId: null, // "chX" or "padY"
    editingLocalFileUrl: null, // temporary URL for files
    channelPending: {} // chId -> boolean (prevents play double-click race)
};

function toggleTheme() {
    const nextDark = !document.documentElement.classList.contains('dark');
    if (window.KlassKitTheme && typeof window.KlassKitTheme.setDark === 'function') {
        window.KlassKitTheme.setDark(nextDark);
    } else {
        document.documentElement.classList.toggle('dark', nextDark);
        localStorage.setItem('theme_dnd', nextDark ? 'dark' : 'light');
    }
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

let _previewAudio = null;

function stopPreviewAudio() {
    if (_previewAudio) {
        try { _previewAudio.pause(); } catch (_) {}
        _previewAudio = null;
    }
}

function handlePreviewSlot() {
    stopPreviewAudio();
    const typedUrl = $('config-url').value.trim();
    const existing = state.editingSlotId
        ? (state.editingSlotId.startsWith('ch')
            ? state.channels.find(c => c.id === state.editingSlotId)
            : state.sfxPads.find(p => p.id === state.editingSlotId))
        : null;
    const url = state.editingLocalFileUrl || typedUrl || (existing ? existing.url : '');
    if (!url) return;
    const vol = Math.min(1, Math.max(0, parseFloat($('config-volume').value) || 0.7));
    _previewAudio = new Audio(url);
    _previewAudio.volume = vol * state.masterVolume;
    _previewAudio.play().catch(err => console.warn('Preview play failed:', err));
}

// ==================== INITIALIZATION ====================

document.addEventListener('DOMContentLoaded', async () => {
    // 1. Auth & Mode Check
    try {
        state.isSandbox = localStorage.getItem('kk_mode') === 'sandbox';
        if (typeof requirePro === 'function') {
            state.user = await requirePro();
        }
    } catch (e) {
        console.warn("Auth failed or sandbox active, proceeding as guest.");
        state.isSandbox = true;
    }

    // Create Lucide Icons
    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }

    // Restore volume preferences from local storage if available
    const savedMasterVol = localStorage.getItem('dnd_sb_master_vol');
    if (savedMasterVol !== null) {
        state.masterVolume = parseFloat(savedMasterVol);
        $('master-volume').value = state.masterVolume;
        updateMasterVolLabel();
    }

    // Restore saved active mixer state from localStorage (excluding temporary blob URLs)
    restoreActiveSetup();

    const savedSfxMute = localStorage.getItem('dnd_sb_sfx_mute');
    if (savedSfxMute === 'true') {
        state.sfxMuted = true;
        updateSfxMuteUI();
    }

    const savedHotkeys = localStorage.getItem('dnd_sb_hotkeys');
    if (savedHotkeys === 'false') {
        state.hotkeysEnabled = false;
        const toggle = $('toggle-hotkeys');
        if (toggle) toggle.checked = false;
    }

    // 2. Initialize Audio Objects
    initAudioEngine();

    // 3. Render Slots & Panels
    renderAmbientChannels();
    renderSfxPads();
    updateActiveChannelsBadge();

    // 4. Setup Global Event Listeners
    setupEventListeners();

    // 5. Load Scenes from Database
    await loadScenes();
});

const ACTIVE_SETUP_KEY = 'dnd_sb_active_setup';
let _persistTimer = null;

function serializeCurrentSetup() {
    return {
        masterVolume: state.masterVolume,
        sfxMuted: state.sfxMuted,
        channels: state.channels.map(ch => ({
            id: ch.id,
            name: ch.name,
            url: ch.url && ch.url.startsWith('blob:') ? '' : ch.url,
            volume: ch.volume
        })),
        sfxPads: state.sfxPads.map(pad => ({
            id: pad.id,
            name: pad.name,
            url: pad.url && pad.url.startsWith('blob:') ? '' : pad.url,
            volume: pad.volume,
            hotkey: pad.hotkey
        }))
    };
}

function persistActiveSetup(debounceMs = 200) {
    clearTimeout(_persistTimer);
    const save = () => {
        try {
            localStorage.setItem(ACTIVE_SETUP_KEY, JSON.stringify(serializeCurrentSetup()));
        } catch (_) {}
    };
    if (debounceMs > 0) _persistTimer = setTimeout(save, debounceMs);
    else save();
}

function restoreActiveSetup() {
    try {
        const raw = localStorage.getItem(ACTIVE_SETUP_KEY);
        if (!raw) return;
        const data = JSON.parse(raw);
        if (!data || typeof data !== 'object') return;
        if (Array.isArray(data.channels)) {
            data.channels.forEach(saved => {
                const ch = state.channels.find(c => c.id === saved.id);
                if (!ch) return;
                if (saved.name) ch.name = saved.name;
                if (saved.url) ch.url = saved.url;
                if (Number.isFinite(saved.volume)) ch.volume = Math.min(1, Math.max(0, saved.volume));
            });
        }
        if (Array.isArray(data.sfxPads)) {
            data.sfxPads.forEach(saved => {
                const pad = state.sfxPads.find(p => p.id === saved.id);
                if (!pad) return;
                if (saved.name) pad.name = saved.name;
                if (saved.url) pad.url = saved.url;
                if (Number.isFinite(saved.volume)) pad.volume = Math.min(1, Math.max(0, saved.volume));
                pad.hotkey = saved.hotkey || null;
            });
        }
    } catch (_) {}
}

function updateActiveChannelsBadge() {
    const badge = $('active-channels-badge');
    if (!badge) return;
    const count = state.channels.reduce((sum, ch) => sum + (ch.playing ? 1 : 0), 0);
    badge.classList.toggle('hidden', count === 0);
    badge.textContent = `${count} playing`;
}

// Create HTML5 Audio objects for each slot
function initAudioEngine() {
    // Ambient Channels
    state.channels.forEach(ch => {
        const audio = new Audio();
        audio.loop = true;
        audio.preload = "none";
        audio.src = ch.url;
        audio.volume = ch.volume * state.masterVolume;
        
        // Listeners
        audio.addEventListener('error', (e) => {
            if (!ch.playing && !state.channelPending[ch.id]) return;
            console.warn(`Audio error on channel ${ch.id}:`, e);
            ch.playing = false;
            state.channelPending[ch.id] = false;
            showChannelStatus(ch.id, 'error');
        });
        audio.addEventListener('waiting', () => { if (state.channelPending[ch.id] || ch.playing) showChannelStatus(ch.id, 'buffering'); });
        audio.addEventListener('playing', () => showChannelStatus(ch.id, 'playing'));
        audio.addEventListener('pause', () => { if (!state.channelPending[ch.id]) showChannelStatus(ch.id, 'paused'); });

        state.channelAudios[ch.id] = audio;
    });

    // SFX Pads
    state.sfxPads.forEach(pad => {
        const audio = new Audio();
        audio.preload = "none";
        audio.src = pad.url;
        audio.volume = state.sfxMuted ? 0 : pad.volume * state.masterVolume;

        audio.addEventListener('error', (e) => {
            console.warn(`SFX Audio error on pad ${pad.id}:`, e);
        });

        state.padAudios[pad.id] = audio;
    });
}

// ==================== RENDERING FUNCTIONS ====================

// Build and insert ambient channels into the UI (batched via DocumentFragment)
function renderAmbientChannels() {
    const container = $('ambient-channels');
    if (!container) return;
    const frag = document.createDocumentFragment();

    state.channels.forEach(ch => {
        const isPlaying = ch.playing;
        const volumePercent = Math.round(ch.volume * 100);
        const safeName = escapeHtml(ch.name);
        const safeUrl = escapeHtml(ch.url);
        const safeSource = escapeHtml(getFriendlySource(ch.url));
        const volIconName = ch.volume === 0 ? 'volume-x' : (ch.volume < 0.5 ? 'volume-1' : 'volume-2');

        const card = document.createElement('div');
        card.id = `channel-card-${ch.id}`;
        card.dataset.chId = ch.id;
        card.className = `sb-channel-card ${isPlaying ? 'is-playing' : ''} p-3.5 flex flex-col gap-3 relative overflow-hidden`;

        card.innerHTML = `
            <div id="channel-eq-${ch.id}" class="absolute inset-x-0 top-0 h-1 ${isPlaying ? 'bg-green' : 'bg-line-muted'} transition-colors pointer-events-none"></div>
            <div class="flex items-center justify-between gap-2 z-10 pt-0.5">
                <div class="flex items-center gap-2.5 min-w-0 flex-1">
                    <button type="button" id="btn-play-ch-${ch.id}" data-action="toggle-ch" data-ch-id="${ch.id}"
                        class="btn-chunky w-10 h-10 rounded-xl border-2 border-line shrink-0 ${isPlaying ? 'bg-green text-on-green shadow-hard-sm' : 'bg-surface-muted text-ink hover:bg-card shadow-hard-sm'}"
                        title="${isPlaying ? 'Pause' : 'Play'} loop">
                        <i data-lucide="${isPlaying ? 'pause' : 'play'}" class="w-4 h-4 fill-current"></i>
                    </button>
                    <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-1.5">
                            <h4 class="font-heading font-bold text-sm text-ink leading-tight truncate" id="label-ch-name-${ch.id}">${safeName}</h4>
                            <span class="sb-eq shrink-0" aria-hidden="true"><span></span><span></span><span></span></span>
                        </div>
                        <p class="text-[11px] font-bold text-ink-muted truncate mt-0.5" id="label-ch-source-${ch.id}" title="${safeUrl}">${safeSource}</p>
                    </div>
                </div>

                <button type="button" data-action="edit-slot" data-slot-id="${ch.id}" title="Edit audio slot"
                    class="sb-edit-trigger w-7 h-7 flex items-center justify-center bg-surface-muted hover:bg-card border-2 border-line text-ink-muted hover:text-blue-ink rounded-lg transition-colors shrink-0">
                    <i data-lucide="settings" class="w-3.5 h-3.5"></i>
                </button>
            </div>

            <!-- Fader Slider Row -->
            <div class="flex items-center gap-2.5 z-10">
                <i data-lucide="${volIconName}" class="w-4 h-4 text-ink-muted shrink-0" id="icon-ch-vol-${ch.id}"></i>
                <input type="range" id="fader-ch-${ch.id}" data-ch-id="${ch.id}" min="0" max="1" step="0.01" value="${ch.volume}"
                    aria-label="${safeName} volume" class="sb-slider flex-1 cursor-pointer">
                <span id="label-ch-vol-${ch.id}" class="text-[11px] font-extrabold font-mono text-ink bg-surface-muted border border-line-muted px-1.5 py-0.5 rounded-md w-11 text-center shrink-0">${volumePercent}%</span>
            </div>
        `;
        frag.appendChild(card);
    });

    container.replaceChildren(frag);
    if (typeof lucide !== 'undefined') lucide.createIcons({ root: container });
}

// Build and insert SFX pads into the UI grid (batched via DocumentFragment)
function renderSfxPads() {
    const container = $('sfx-pads-container');
    if (!container) return;
    const frag = document.createDocumentFragment();

    const padAccents = ['pink', 'blue', 'orange', 'green'];
    state.sfxPads.forEach((pad, idx) => {
        const safeName = escapeHtml(pad.name);
        const safeHotkey = escapeHtml(pad.hotkey ? pad.hotkey : '—');
        const accent = padAccents[idx % padAccents.length];

        const btn = document.createElement('div');
        btn.id = `sfx-pad-btn-${pad.id}`;
        btn.dataset.padId = pad.id;
        btn.dataset.accent = accent;
        btn.setAttribute('role', 'button');
        btn.setAttribute('tabindex', '0');
        btn.className = "sb-pad overflow-hidden p-2 pt-2.5 flex flex-col items-center justify-between text-center cursor-pointer relative select-none h-[6.5rem]";

        btn.innerHTML = `
            <div class="sb-pad-stripe absolute inset-x-0 top-0 h-1.5 border-b border-line pointer-events-none"></div>
            <div id="sfx-pulse-${pad.id}" class="absolute inset-0 rounded-[0.85rem] transition-all pointer-events-none duration-150 border-2 border-transparent"></div>
            <div class="w-full flex items-center justify-between z-10">
                <button type="button" data-action="edit-slot" data-slot-id="${pad.id}"
                    class="sb-edit-trigger w-5 h-5 flex items-center justify-center text-ink-muted hover:text-blue-ink bg-surface-muted border border-line-muted rounded-md transition-colors shrink-0" title="Edit sound effect">
                    <i data-lucide="settings" class="w-3 h-3"></i>
                </button>
                <span class="sb-keycap text-[10px] font-extrabold font-mono px-1.5 py-0.5 rounded-md leading-none ${state.hotkeysEnabled ? '' : 'hidden'}" id="hotkey-label-${pad.id}">
                    ${safeHotkey}
                </span>
            </div>

            <div class="font-heading text-[11px] font-bold text-ink leading-tight px-0.5 w-full z-10 break-words" id="pad-name-label-${pad.id}" title="${safeName}">
                ${safeName}
            </div>

            <div class="text-[10px] font-mono font-bold text-ink-muted bg-surface-muted px-1.5 py-0.5 rounded-md z-10 truncate max-w-full" id="pad-volume-indicator-${pad.id}">
                Vol: ${Math.round(pad.volume * 100)}%
            </div>
        `;
        frag.appendChild(btn);
    });

    container.replaceChildren(frag);
    if (typeof lucide !== 'undefined') lucide.createIcons({ root: container });
}

// Get clean filename/friendly string from full URL
function getFriendlySource(url) {
    if (!url) return "Empty source";
    if (url.startsWith('blob:')) return "Local Audio File";
    try {
        const decoded = decodeURIComponent(url);
        const filename = decoded.substring(decoded.lastIndexOf('/') + 1).split('?')[0];
        if (filename.endsWith('.ogg') || filename.endsWith('.mp3') || filename.endsWith('.wav')) {
            return filename.replace(/_/g, ' ').replace(/\.[^/.]+$/, "");
        }
        return "Custom URL Stream";
    } catch (_) {
        return "Custom Link";
    }
}

// Show loading, playing, or error state visually on channel cards
function showChannelStatus(chId, status) {
    const card = $(`channel-card-${chId}`);
    const btn = $(`btn-play-ch-${chId}`);
    const eq = $(`channel-eq-${chId}`);
    if (!card || !btn) return;

    card.classList.remove('is-playing', 'is-error', 'opacity-70');
    btn.classList.remove('bg-green', 'text-on-green', 'bg-surface-muted', 'text-ink', 'hover:bg-card', 'bg-danger', 'text-on-danger');
    if (eq) eq.classList.remove('bg-green', 'bg-line-muted', 'bg-danger');

    if (status === 'playing') {
        card.classList.add('is-playing');
        btn.classList.add('bg-green', 'text-on-green');
        btn.title = 'Pause loop';
        btn.innerHTML = `<i data-lucide="pause" class="w-4 h-4 fill-current"></i>`;
        if (eq) eq.classList.add('bg-green');
    } else if (status === 'paused') {
        btn.classList.add('bg-surface-muted', 'text-ink', 'hover:bg-card');
        btn.title = 'Play loop';
        btn.innerHTML = `<i data-lucide="play" class="w-4 h-4 fill-current"></i>`;
        if (eq) eq.classList.add('bg-line-muted');
    } else if (status === 'buffering') {
        btn.classList.add('bg-surface-muted', 'text-ink');
        btn.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin text-blue-ink"></i>`;
        if (eq) eq.classList.add('bg-line-muted');
    } else if (status === 'error') {
        card.classList.add('is-error', 'opacity-70');
        btn.classList.add('bg-danger', 'text-on-danger');
        btn.title = 'Error loading audio — click to retry';
        btn.innerHTML = `<i data-lucide="alert-triangle" class="w-4 h-4"></i>`;
        if (eq) eq.classList.add('bg-danger');
    }

    if (typeof lucide !== 'undefined') lucide.createIcons({ root: btn });
    updateActiveChannelsBadge();
}

// ==================== INTERACTION LOGIC ====================

// Toggle Play/Pause on an ambient channel
function toggleChannelPlay(chId) {
    const ch = state.channels.find(c => c.id === chId);
    const audio = state.channelAudios[chId];
    if (!ch || !audio || state.channelPending[chId]) return;

    if (ch.playing) {
        audio.pause();
        ch.playing = false;
        showChannelStatus(chId, 'paused');
    } else {
        // Only assign src if it changed (preserves paused position & avoids re-fetch)
        if (!audio.getAttribute('src') || audio.src !== ch.url) {
            audio.src = ch.url;
        }
        audio.volume = ch.volume * state.masterVolume;
        state.channelPending[chId] = true;
        showChannelStatus(chId, 'buffering');

        audio.play().then(() => {
            state.channelPending[chId] = false;
            ch.playing = true;
            showChannelStatus(chId, 'playing');
        }).catch(err => {
            state.channelPending[chId] = false;
            ch.playing = false;
            console.error("Audio playback failed:", err);
            showChannelStatus(chId, 'error');
        });
    }
}

// Handle slider changes on ambient channels
function handleChannelFader(chId, val) {
    const ch = state.channels.find(c => c.id === chId);
    const audio = state.channelAudios[chId];
    if (!ch || !audio) return;

    const volumeFloat = parseFloat(val);
    ch.volume = volumeFloat;
    audio.volume = volumeFloat * state.masterVolume;

    // Update label percentage
    $(`label-ch-vol-${chId}`).innerText = `${Math.round(volumeFloat * 100)}%`;

    // Dynamic icon toggle without re-scanning the full page
    const volIcon = $(`icon-ch-vol-${chId}`);
    if (volIcon) {
        const nextIcon = volumeFloat === 0 ? 'volume-x' : (volumeFloat < 0.5 ? 'volume-1' : 'volume-2');
        if (volIcon.getAttribute('data-lucide') !== nextIcon) {
            setLucideIcon(volIcon, nextIcon, 'w-4 h-4 text-ink-muted shrink-0');
        }
    }
    persistActiveSetup();
}

// Trigger an SFX sound effect pad
function triggerSfxPad(padId) {
    const pad = state.sfxPads.find(p => p.id === padId);
    const audio = state.padAudios[padId];
    if (!pad || !audio) return;

    // Check if muted
    if (state.sfxMuted) return;

    // Playback SFX (cloned/reset so it restarts instantly on spam clicks)
    audio.pause();
    audio.currentTime = 0;
    audio.volume = pad.volume * state.masterVolume;

    // Visual trigger press effect on pad
    const padBtn = $(`sfx-pad-btn-${padId}`);
    const pulseNode = $(`sfx-pulse-${padId}`);
    if (padBtn) {
        padBtn.classList.add('is-triggered');
        setTimeout(() => padBtn.classList.remove('is-triggered'), 140);
    }
    if (pulseNode) {
        pulseNode.classList.add('sb-pad-pulse');
        pulseNode.classList.remove('border-transparent');
        setTimeout(() => {
            pulseNode.classList.remove('sb-pad-pulse');
            pulseNode.classList.add('border-transparent');
        }, 160);
    }

    audio.play().catch(err => {
        console.warn("SFX play failed. Re-try or invalid URL:", err);
    });
}

// Master volume slider handler
function handleMasterVolume(val) {
    state.masterVolume = parseFloat(val);
    localStorage.setItem('dnd_sb_master_vol', state.masterVolume);
    updateMasterVolLabel();

    // Propagate to playing loop elements
    state.channels.forEach(ch => {
        const audio = state.channelAudios[ch.id];
        if (audio) {
            audio.volume = ch.volume * state.masterVolume;
        }
    });

    // Propagate to SFX audio elements
    state.sfxPads.forEach(pad => {
        const audio = state.padAudios[pad.id];
        if (audio) {
            audio.volume = state.sfxMuted ? 0 : pad.volume * state.masterVolume;
        }
    });
}

function updateMasterVolLabel() {
    $('master-vol-label').innerText = `${Math.round(state.masterVolume * 100)}%`;
}

// Panic: Stop All playing sounds with a smooth 220ms fade-out
function handleStopAll() {
    const FADE_MS = 220;
    const playingChannels = state.channels.filter(ch => ch.playing);
    playingChannels.forEach(ch => {
        const audio = state.channelAudios[ch.id];
        if (!audio) { ch.playing = false; showChannelStatus(ch.id, 'paused'); return; }
        const startVol = audio.volume;
        const startAt = performance.now();
        ch.playing = false;
        showChannelStatus(ch.id, 'paused');
        const step = (now) => {
            const t = Math.min(1, (now - startAt) / FADE_MS);
            audio.volume = Math.max(0, startVol * (1 - t));
            if (t < 1 && !ch.playing) {
                requestAnimationFrame(step);
            } else if (!ch.playing) {
                audio.pause();
                audio.volume = ch.volume * state.masterVolume;
            }
        };
        requestAnimationFrame(step);
    });

    state.sfxPads.forEach(pad => {
        const audio = state.padAudios[pad.id];
        if (audio) {
            audio.pause();
            audio.currentTime = 0;
        }
    });
    updateActiveChannelsBadge();
}

async function handleResetDefaults() {
    let confirmed = false;
    if (typeof showConfirmModal === 'function') {
        confirmed = await showConfirmModal({
            title: 'Reset Soundboard',
            description: 'Reset all mixer channels and sound effect pads back to their defaults?',
            confirmText: 'RESET',
            icon: 'rotate-ccw'
        });
    } else {
        confirmed = confirm('Reset all mixer channels and sound effect pads back to their defaults?');
    }
    if (!confirmed) return;

    handleStopAll();
    state.channels.forEach(ch => revokeBlobUrl(ch.url));
    state.sfxPads.forEach(pad => revokeBlobUrl(pad.url));
    state.channels = JSON.parse(JSON.stringify(DEFAULT_AMBIENTS));
    state.sfxPads = JSON.parse(JSON.stringify(DEFAULT_SFX_PADS));
    localStorage.removeItem(ACTIVE_SETUP_KEY);

    state.channels.forEach(ch => {
        const audio = state.channelAudios[ch.id];
        if (audio) { audio.src = ch.url; audio.volume = ch.volume * state.masterVolume; }
    });
    state.sfxPads.forEach(pad => {
        const audio = state.padAudios[pad.id];
        if (audio) { audio.src = pad.url; audio.volume = state.sfxMuted ? 0 : pad.volume * state.masterVolume; }
    });
    renderAmbientChannels();
    renderSfxPads();
    updateActiveChannelsBadge();
}

// SFX mute toggle
function toggleSfxMute() {
    state.sfxMuted = !state.sfxMuted;
    localStorage.setItem('dnd_sb_sfx_mute', state.sfxMuted);
    updateSfxMuteUI();

    // Propagate SFX volumes
    state.sfxPads.forEach(pad => {
        const audio = state.padAudios[pad.id];
        if (audio) {
            audio.volume = state.sfxMuted ? 0 : pad.volume * state.masterVolume;
        }
    });
}

function updateSfxMuteUI() {
    const icon = $('sfx-mute-icon');
    const text = $('sfx-mute-text');
    const btn = $('btn-mute-sfx');

    if (state.sfxMuted) {
        setLucideIcon(icon, 'bell-off', 'w-4 h-4 shrink-0');
        text.innerText = "Unmute SFX";
        btn.classList.add('bg-danger', 'text-on-danger');
        btn.classList.remove('bg-card', 'text-ink');
    } else {
        setLucideIcon(icon, 'bell-ring', 'w-4 h-4 shrink-0');
        text.innerText = "Mute SFX";
        btn.classList.remove('bg-danger', 'text-on-danger');
        btn.classList.add('bg-card', 'text-ink');
    }
}

// ==================== CONFIGURATION MODAL (EDIT SLOTS) ====================

function openConfigModal(slotId) {
    state.editingSlotId = slotId;
    const isChannel = slotId.startsWith('ch');
    const modal = $('config-modal');
    const modalPanel = $('config-modal-panel');

    // Reset local upload URL (revoking any stale unsaved URL)
    if (state.editingLocalFileUrl) {
        revokeBlobUrl(state.editingLocalFileUrl);
        state.editingLocalFileUrl = null;
    }
    $('file-upload-label').innerText = "Choose File (max 10MB)";
    $('btn-clear-file').classList.add('hidden');
    $('upload-status-text').innerText = '';
    $('config-file').value = '';

    // Render starter library list in modal dropdown
    const presetSelect = $('config-preset-select');
    presetSelect.innerHTML = '<option value="">-- Choose a Starter Sound --</option>';
    const library = isChannel ? PRESET_AMBIENTS : PRESET_SFX;
    library.forEach((item, index) => {
        presetSelect.innerHTML += `<option value="${index}">${escapeHtml(item.name)}</option>`;
    });

    if (isChannel) {
        const ch = state.channels.find(c => c.id === slotId);
        $('modal-slot-desc').innerText = `Edit ambient loop channel (${slotId.toUpperCase()})`;
        $('config-name').value = ch.name;
        $('config-url').value = ch.url.startsWith('blob:') ? '' : ch.url;
        if (ch.url.startsWith('blob:')) {
            $('upload-status-text').innerText = 'Currently using a local audio file. Leave URL blank to keep it.';
        }
        $('config-volume').value = ch.volume;
        $('config-vol-label').innerText = `${Math.round(ch.volume * 100)}%`;
        $('config-hotkey-container').classList.add('hidden');
        $('config-hotkey').value = '';
    } else {
        // SFX pad setup
        const pad = state.sfxPads.find(p => p.id === slotId);
        $('modal-slot-desc').innerText = `Edit sound effect trigger (${slotId.toUpperCase()})`;
        $('config-name').value = pad.name;
        $('config-url').value = pad.url.startsWith('blob:') ? '' : pad.url;
        if (pad.url.startsWith('blob:')) {
            $('upload-status-text').innerText = 'Currently using a local audio file. Leave URL blank to keep it.';
        }
        $('config-volume').value = pad.volume;
        $('config-vol-label').innerText = `${Math.round(pad.volume * 100)}%`;
        $('config-hotkey-container').classList.remove('hidden');
        $('config-hotkey').value = pad.hotkey || '';
    }

    // Modal Animations
    modal.classList.remove('opacity-0', 'pointer-events-none');
    modalPanel.classList.remove('scale-95');
    modalPanel.classList.add('scale-100');
}

function closeConfigModal(keepBlobUrl = false) {
    stopPreviewAudio();
    const modal = $('config-modal');
    const modalPanel = $('config-modal-panel');

    modal.classList.add('opacity-0', 'pointer-events-none');
    modalPanel.classList.remove('scale-100');
    modalPanel.classList.add('scale-95');

    if (!keepBlobUrl && state.editingLocalFileUrl) {
        revokeBlobUrl(state.editingLocalFileUrl);
    }
    state.editingLocalFileUrl = null;
    state.editingSlotId = null;
}

// Preset selection handler inside modal
function handleModalPresetChange(e) {
    const isChannel = state.editingSlotId.startsWith('ch');
    const index = parseInt(e.target.value);
    if (isNaN(index)) return;

    const library = isChannel ? PRESET_AMBIENTS : PRESET_SFX;
    const selected = library[index];
    if (selected) {
        $('config-name').value = selected.name;
        $('config-url').value = selected.url;
    }
}

// Local File Upload Reader (Object URL load helper)
function handleLocalAudioFile(e) {
    const file = e.target.files[0];
    if (!file) return;

    // Check size limit: 10MB
    const limit = 10 * 1024 * 1024;
    if (file.size > limit) {
        $('upload-status-text').innerHTML = `<span class="text-danger-ink">File is too large (${Math.round(file.size / (1024*1024))}MB). Maximum size is 10MB.</span>`;
        e.target.value = '';
        return;
    }

    // Revoke any previous temporary upload URL
    if (state.editingLocalFileUrl) revokeBlobUrl(state.editingLocalFileUrl);

    // Success
    state.editingLocalFileUrl = URL.createObjectURL(file);
    $('file-upload-label').innerText = `${file.name} (${Math.round(file.size / 1024)} KB)`;
    $('btn-clear-file').classList.remove('hidden');
    $('upload-status-text').innerHTML = `<span class="text-success-ink">Audio file loaded. Ready to apply!</span>`;

    // Overwrite fields
    $('config-name').value = file.name.replace(/\.[^/.]+$/, "").replace(/_/g, ' ');
    $('config-url').value = ''; // Wipe URL input when local file is loaded
}

function clearUploadedFile() {
    if (state.editingLocalFileUrl) revokeBlobUrl(state.editingLocalFileUrl);
    state.editingLocalFileUrl = null;
    $('file-upload-label').innerText = "Choose File (max 10MB)";
    $('btn-clear-file').classList.add('hidden');
    $('upload-status-text').innerText = '';
    $('config-file').value = '';
}

// Apply settings from configuration modal
function handleApplyConfig() {
    const slotId = state.editingSlotId;
    if (!slotId) return;
    const isChannel = slotId.startsWith('ch');
    const existing = isChannel
        ? state.channels.find(c => c.id === slotId)
        : state.sfxPads.find(p => p.id === slotId);
    if (!existing) { closeConfigModal(); return; }

    const name = $('config-name').value.trim() || `Untitled ${slotId.toUpperCase()}`;
    const hotkey = $('config-hotkey').value.trim().toUpperCase() || null;
    const volume = Math.min(1, Math.max(0, parseFloat($('config-volume').value)));
    const newVolume = Number.isFinite(volume) ? volume : existing.volume;

    // Choose URL: new local upload > typed URL > keep existing blob URL > default preset
    const typedUrl = $('config-url').value.trim();
    const usedNewLocalFile = Boolean(state.editingLocalFileUrl);
    let url = state.editingLocalFileUrl || typedUrl || (existing.url && existing.url.startsWith('blob:') ? existing.url : '');

    if (!url) {
        url = isChannel ? PRESET_AMBIENTS[0].url : PRESET_SFX[0].url;
    }

    // Revoke previous blob URL on the slot if replaced
    if (existing.url && existing.url.startsWith('blob:') && existing.url !== url) {
        revokeBlobUrl(existing.url);
    }

    if (isChannel) {
        const ch = existing;
        const audio = state.channelAudios[slotId];
        if (audio) {
            const wasPlaying = ch.playing;
            const srcChanged = ch.url !== url;
            if (wasPlaying && srcChanged) audio.pause();

            ch.name = name;
            ch.url = url;
            ch.volume = newVolume;
            audio.volume = ch.volume * state.masterVolume;

            if (srcChanged) {
                audio.src = url;
                if (wasPlaying) {
                    audio.play().then(() => {
                        showChannelStatus(slotId, 'playing');
                    }).catch(e => {
                        console.error("Auto-resume failed:", e);
                        ch.playing = false;
                        showChannelStatus(slotId, 'error');
                    });
                } else {
                    showChannelStatus(slotId, 'paused');
                }
            }

            // Update UI elements directly to avoid interrupting playing loops
            $(`label-ch-name-${slotId}`).innerText = name;
            $(`label-ch-source-${slotId}`).innerText = getFriendlySource(url);
            $(`label-ch-source-${slotId}`).title = url;
            $(`fader-ch-${slotId}`).value = ch.volume;
            $(`label-ch-vol-${slotId}`).innerText = `${Math.round(ch.volume * 100)}%`;
        }
    } else {
        const pad = existing;
        const audio = state.padAudios[slotId];
        if (audio) {
            // Clear conflicting hotkey from other pads
            if (hotkey) {
                state.sfxPads.forEach(other => {
                    if (other.id !== slotId && other.hotkey === hotkey) {
                        other.hotkey = null;
                        const otherLabel = $(`hotkey-label-${other.id}`);
                        if (otherLabel) otherLabel.innerText = '—';
                    }
                });
            }

            pad.name = name;
            pad.url = url;
            pad.volume = newVolume;
            pad.hotkey = hotkey;
            if (audio.src !== url) audio.src = url;
            audio.volume = state.sfxMuted ? 0 : pad.volume * state.masterVolume;

            // Direct UI updates
            $(`pad-name-label-${slotId}`).innerText = name;
            $(`pad-name-label-${slotId}`).title = name;
            $(`hotkey-label-${slotId}`).innerText = hotkey ? hotkey : '—';
            const volEl = $(`pad-volume-indicator-${slotId}`);
            if (volEl) volEl.innerText = `Vol: ${Math.round(pad.volume * 100)}%`;
        }
    }

    closeConfigModal(usedNewLocalFile);
    persistActiveSetup(0);
}

// ==================== KEYBOARD HOTKEYS ====================

function handleKeyDown(e) {
    if (e.key === 'Escape') {
        const modal = $('config-modal');
        if (modal && !modal.classList.contains('pointer-events-none')) {
            closeConfigModal();
        }
        return;
    }

    if (!state.hotkeysEnabled) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    // Skip if any text input / textarea is focused
    const active = document.activeElement;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT')) {
        return;
    }

    const key = e.key.toUpperCase();
    const matchedPad = state.sfxPads.find(p => p.hotkey === key);
    if (matchedPad) {
        e.preventDefault();
        triggerSfxPad(matchedPad.id);
    }
}

// ==================== EVENT LISTENERS & BINDINGS ====================

function setupEventListeners() {
    // Top bar actions
    $('btn-stop-all').addEventListener('click', handleStopAll);
    $('btn-mute-sfx').addEventListener('click', toggleSfxMute);
    $('btn-reset-defaults')?.addEventListener('click', handleResetDefaults);
    $('master-volume').addEventListener('input', (e) => handleMasterVolume(e.target.value));

    // Delegated channel events (avoids per-card listeners & inline handlers)
    $('ambient-channels')?.addEventListener('click', (e) => {
        const editBtn = e.target.closest('[data-action="edit-slot"]');
        if (editBtn) { openConfigModal(editBtn.dataset.slotId); return; }
        const playBtn = e.target.closest('[data-action="toggle-ch"]');
        if (playBtn) toggleChannelPlay(playBtn.dataset.chId);
    });
    $('ambient-channels')?.addEventListener('input', (e) => {
        const fader = e.target.closest('input[type="range"][data-ch-id]');
        if (fader) handleChannelFader(fader.dataset.chId, fader.value);
    });

    // Delegated SFX pad events
    $('sfx-pads-container')?.addEventListener('click', (e) => {
        const editBtn = e.target.closest('[data-action="edit-slot"]');
        if (editBtn) { e.stopPropagation(); openConfigModal(editBtn.dataset.slotId); return; }
        const pad = e.target.closest('[data-pad-id]');
        if (pad) triggerSfxPad(pad.dataset.padId);
    });
    $('sfx-pads-container')?.addEventListener('contextmenu', (e) => {
        const pad = e.target.closest('[data-pad-id]');
        if (!pad) return;
        e.preventDefault();
        openConfigModal(pad.dataset.padId);
    });
    $('sfx-pads-container')?.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const pad = e.target.closest('[data-pad-id]');
        if (!pad || e.target.closest('[data-action="edit-slot"]')) return;
        e.preventDefault();
        triggerSfxPad(pad.dataset.padId);
    });

    // Revoke any local blob URLs on unload
    window.addEventListener('beforeunload', () => {
        revokeBlobUrl(state.editingLocalFileUrl);
        state.channels.forEach(ch => revokeBlobUrl(ch.url));
        state.sfxPads.forEach(pad => revokeBlobUrl(pad.url));
    });

    // Saved Scenes Buttons
    $('btn-save-scene').addEventListener('click', handleSaveScene);
    $('btn-delete-scene').addEventListener('click', handleDeleteScene);
    $('scene-select').addEventListener('change', handleSelectSceneChange);

    // Modal bindings
    $('modal-close').addEventListener('click', () => closeConfigModal());
    $('config-cancel').addEventListener('click', () => closeConfigModal());
    $('config-save').addEventListener('click', handleApplyConfig);
    $('config-preview-btn')?.addEventListener('click', handlePreviewSlot);
    $('config-preset-select').addEventListener('change', handleModalPresetChange);
    $('config-file').addEventListener('change', handleLocalAudioFile);
    $('btn-clear-file').addEventListener('click', clearUploadedFile);
    $('config-volume').addEventListener('input', (e) => {
        $('config-vol-label').innerText = `${Math.round(parseFloat(e.target.value) * 100)}%`;
    });
    $('config-modal').addEventListener('click', (e) => {
        if (e.target === $('config-modal')) closeConfigModal();
    });

    // Toggle hotkeys checkbox
    $('toggle-hotkeys').addEventListener('change', (e) => {
        state.hotkeysEnabled = e.target.checked;
        localStorage.setItem('dnd_sb_hotkeys', state.hotkeysEnabled ? 'true' : 'false');
        state.sfxPads.forEach(pad => {
            const label = $(`hotkey-label-${pad.id}`);
            if (label) {
                label.classList.toggle('hidden', !state.hotkeysEnabled);
            }
        });
    });

    // Keyboard global shortcuts
    window.addEventListener('keydown', handleKeyDown);
}

// ==================== SCENES DATABASE STORAGE (SUPABASE & LOCAL) ====================

// Load all saved scenes from Supabase (or localStorage in sandbox)
async function loadScenes() {
    setSyncStatus('loading', 'Loading saved scenes...');

    let scenes = [];
    if (typeof loadDndSaves === 'function') {
        try {
            const rows = await loadDndSaves('soundboard');
            scenes = rows.map(r => ({
                id: r.id,
                name: r.name,
                state_data: typeof r.state_data === 'string' ? JSON.parse(r.state_data) : r.state_data
            }));
        } catch (err) {
            console.error("Failed to load soundscapes from Supabase:", err);
            setSyncStatus('error', 'Sync failed — showing local scenes.');
        }
    }

    // Support older local prefix key structures if they exist
    const legacyKeys = Object.keys(localStorage).filter(k => k.startsWith('dnd_soundboard_local_'));
    legacyKeys.forEach(k => {
        try {
            const item = JSON.parse(localStorage.getItem(k));
            if (item && !scenes.some(s => s.id === item.id)) {
                scenes.push(item);
            }
        } catch (_) {}
    });

    state.savedScenes = scenes;
    updateSceneDropdown();

    // Setup visual status
    if (state.isSandbox || !state.user) {
        setSyncStatus('local', 'Guest Mode · Saved on this device.');
    } else {
        setSyncStatus('success', 'Synced with Arcane Cloud');
    }
}

// Save current active config as a scene
async function handleSaveScene() {
    if (typeof showInputModal === 'function') {
        showInputModal({
            title: "Save Soundscape Scene",
            description: "Save active volumes, loops, and hotkey pads. Pasted links sync, while local custom uploads remain on this device.",
            placeholder: "e.g. Haunted Woods",
            confirmText: "SAVE SCENE",
            icon: "save",
            onConfirm: (name) => {
                if (name && name.trim()) applySaveScene(name.trim());
            }
        });
    } else {
        const name = prompt("Enter a name for this Soundscape Scene:");
        if (name && name.trim()) applySaveScene(name.trim());
    }
}

async function applySaveScene(name) {
    setSyncStatus('saving', `Saving scene "${name}"...`);

    const activeSetup = serializeCurrentSetup();

    let id = state.selectedSceneId;
    // If saving under a new name, force a new insert
    const isNewName = !state.savedScenes.some(s => s.id === id && s.name === name);
    if (isNewName) {
        id = null;
    }

    if (typeof saveDndSave === 'function') {
        const res = await saveDndSave('soundboard', name, activeSetup, id);
        if (res.error) {
            console.error("Save failed:", res.error);
            setSyncStatus('error', 'Save failed.');
            return;
        }
        state.selectedSceneId = res.id;
        
        // Clean legacy formats if overwritten
        if (id && id.startsWith('local_')) {
            localStorage.removeItem(`dnd_soundboard_local_${id}`);
        }
    }

    // Reload scenes
    await loadScenes();
}

// Delete selected scene
async function handleDeleteScene() {
    const sceneId = state.selectedSceneId;
    if (!sceneId) return;

    let confirmed = false;
    if (typeof showConfirmModal === 'function') {
        confirmed = await showConfirmModal({
            title: "Delete Scene",
            description: "Are you sure you want to delete this soundscape scene?",
            confirmText: "DELETE",
            icon: "trash-2"
        });
    } else {
        confirmed = confirm("Are you sure you want to delete this soundscape scene?");
    }
    if (!confirmed) return;

    setSyncStatus('saving', 'Deleting scene...');

    if (typeof deleteDndSave === 'function') {
        const res = await deleteDndSave(sceneId);
        if (res.error) {
            console.error("Delete failed:", res.error);
            setSyncStatus('error', 'Delete failed.');
            return;
        }
        
        // Clean legacy structure if deleting legacy format
        localStorage.removeItem(`dnd_soundboard_local_${sceneId}`);
    }

    state.selectedSceneId = null;
    await loadScenes();
    
    // Wipe selector
    $('scene-select').value = '';
}

// Load chosen scene into mixer state
function handleSelectSceneChange(e) {
    const sceneId = e.target.value;
    state.selectedSceneId = sceneId ? sceneId : null;

    if (!sceneId) return;

    const record = state.savedScenes.find(s => s.id === sceneId);
    if (!record) return;

    const data = record.state_data;
    if (!data) return;

    // Halt all first
    handleStopAll();

    // Restore master volume
    if (data.masterVolume !== undefined) {
        state.masterVolume = data.masterVolume;
        $('master-volume').value = state.masterVolume;
        updateMasterVolLabel();
    }

    if (data.sfxMuted !== undefined) {
        state.sfxMuted = data.sfxMuted;
        updateSfxMuteUI();
    }

    // Restore channels
    if (Array.isArray(data.channels)) {
        data.channels.forEach(savedCh => {
            const ch = state.channels.find(c => c.id === savedCh.id);
            const audio = state.channelAudios[savedCh.id];
            if (ch && audio) {
                ch.name = savedCh.name;
                // If url saved is empty (i.e. was a local file), keep its previous url to avoid blanking
                if (savedCh.url) {
                    ch.url = savedCh.url;
                }
                ch.volume = savedCh.volume;
                
                audio.src = ch.url;
                audio.volume = ch.volume * state.masterVolume;
            }
        });
    }

    // Restore SFX pads
    if (Array.isArray(data.sfxPads)) {
        data.sfxPads.forEach(savedPad => {
            const pad = state.sfxPads.find(p => p.id === savedPad.id);
            const audio = state.padAudios[savedPad.id];
            if (pad && audio) {
                pad.name = savedPad.name;
                if (savedPad.url) {
                    pad.url = savedPad.url;
                }
                pad.volume = savedPad.volume;
                pad.hotkey = savedPad.hotkey;
                
                audio.src = pad.url;
                audio.volume = state.sfxMuted ? 0 : pad.volume * state.masterVolume;
            }
        });
    }

    // Rerender slots UI
    renderAmbientChannels();
    renderSfxPads();
}

// Update the list of scenes in the dropdown menu
function updateSceneDropdown() {
    const select = $('scene-select');
    select.innerHTML = '<option value="">-- Choose a Saved Scene --</option>';

    // Sort by name
    state.savedScenes.sort((a, b) => a.name.localeCompare(b.name));

    state.savedScenes.forEach(s => {
        const selectedAttr = s.id === state.selectedSceneId ? 'selected' : '';
        select.innerHTML += `<option value="${escapeHtml(s.id)}" ${selectedAttr}>${escapeHtml(s.name)}</option>`;
    });
}

// Helper to set cloud connection labels
function setSyncStatus(type, msg) {
    const textNode = $('sync-status-text');
    const icon = $('sync-cloud-icon');
    if (!textNode || !icon) return;

    textNode.innerText = msg;

    if (type === 'loading') {
        setLucideIcon(icon, 'cloud-lightning', 'w-3.5 h-3.5 shrink-0 text-ink-muted animate-pulse');
    } else if (type === 'saving') {
        setLucideIcon(icon, 'refresh-cw', 'w-3.5 h-3.5 shrink-0 text-orange-ink animate-spin');
    } else if (type === 'success') {
        setLucideIcon(icon, 'cloud', 'w-3.5 h-3.5 shrink-0 text-success-ink');
    } else if (type === 'local') {
        setLucideIcon(icon, 'database', 'w-3.5 h-3.5 shrink-0 text-ink-muted');
    } else {
        setLucideIcon(icon, 'cloud-off', 'w-3.5 h-3.5 shrink-0 text-danger-ink');
    }
}
