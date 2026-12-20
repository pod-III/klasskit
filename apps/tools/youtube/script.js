(function () {
    'use strict';

    // ============================
    // CONSTANTS & STORAGE KEYS
    // ============================
    const TOOL_KEY = 'youtube-library';
    const CATEGORIES_KEY = 'youtube-categories';
    const PLAYLISTS_KEY = 'youtube-playlists';
    const RESUME_KEY = 'youtube_resume_positions';
    const BG_PLAY_KEY = 'youtube_bg_play';
    const BASE_TITLE = document.title || 'Video Library — Free Classroom Teaching Tool | KlassKit';
    const MAX_RESUME_ENTRIES = 50;

    const DEFAULT_CATEGORIES = [
        { id: 'uncategorized', name: 'Uncategorized', color: '#94a3b8' },
        { id: 'grammar', name: 'Grammar', color: '#ff4785' },
        { id: 'vocabulary', name: 'Vocabulary', color: '#1ea7fd' },
        { id: 'listening', name: 'Listening', color: '#00d063' },
        { id: 'speaking', name: 'Speaking', color: '#ff7e33' },
        { id: 'reading', name: 'Reading', color: '#8b5cf6' },
        { id: 'writing', name: 'Writing', color: '#ec4899' }
    ];

    const CATEGORY_PALETTE = ['#ff4785', '#1ea7fd', '#00d063', '#ff7e33', '#8b5cf6', '#ec4899', '#14b8a6', '#84cc16'];
    const YT_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
    const YT_URL_RE = /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|v\/|shorts\/|live\/))([a-zA-Z0-9_-]{11})/;
    const YT_TIME_PARAM_RE = /[?&#](?:t|start)=([0-9hms:]+)/i;
    const YT_HMS_RE = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/;
    const YT_DOMAIN_RE = /^(www\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com|m\.youtube\.com)/i;

    // ============================
    // STATE
    // ============================
    let library = [];
    let categories = DEFAULT_CATEGORIES.map(c => ({ ...c }));
    let playlists = [];
    let activePlaylistId = null; // null = All, '__favorites__' = Favorites, else playlist id

    // O(1) lookup indexes rebuilt on data mutation
    let videoMap = new Map();
    let categoryMap = new Map();
    let playlistMap = new Map();

    let player = null;
    let apiReady = false;
    let pendingPlayId = null;
    let pendingPlayMode = 'full';

    // UI Filter/Sort State
    let currentFilter = 'all';
    let currentSort = readLS('youtube_sort', 'date-desc');
    let currentView = readLS('youtube_view_mode', 'grid');
    let searchQuery = '';
    let selectedVideos = new Set();
    let favoritesOnly = false;
    let editingVideoId = null;
    let editingPlaylistId = null;
    let managingPlaylistsVideoId = null;
    let bulkMode = false;

    // Player & Background Playback State
    let playerMode = 'closed'; // 'closed' | 'full' | 'mini' | 'audio'
    let backgroundPlay = readLS(BG_PLAY_KEY, 'true') !== 'false';
    let currentQueue = [];
    let currentQueueIndex = -1;
    let currentVideoId = null;
    let currentVideo = null;
    let svBroadcasting = false;

    function updateSvButtons() {
        const castBtn = document.getElementById('player-sv-broadcast-btn');
        const stopBtn = document.getElementById('player-sv-stop-btn');
        if (stopBtn) stopBtn.classList.toggle('hidden', !svBroadcasting);
        if (castBtn) castBtn.classList.toggle('is-active', svBroadcasting);
    }

    function broadcastToStudentView(overrides = {}) {
        if (!window.KlassKitStudentView || !currentVideoId) return;
        let cur = 0;
        try {
            if (player && typeof player.getCurrentTime === 'function') {
                cur = player.getCurrentTime() || 0;
            }
        } catch (_) {}
        const payload = {
            mode: 'youtube',
            appId: 'youtube',
            videoId: currentVideoId,
            title: (currentVideo && currentVideo.title) || 'YouTube Video',
            currentTime: cur,
            playing: typeof overrides.playing === 'boolean' ? overrides.playing : !!isCurrentlyPlaying,
            seek: !!overrides.seek
        };
        window.KlassKitStudentView.broadcast({
            appId: 'youtube',
            appTitle: payload.title,
            data: payload
        });
    }

    window.__kkYoutubeBroadcast = function () {
        if (!currentVideoId) {
            if (typeof showToast === 'function') showToast('Play a video first to broadcast', 'warning');
            return;
        }
        svBroadcasting = true;
        updateSvButtons();
        broadcastToStudentView({ seek: true });
        if (typeof showToast === 'function') showToast('Broadcasting video (muted) to Student View', 'success');
    };

    window.__kkYoutubeStopBroadcast = function () {
        svBroadcasting = false;
        updateSvButtons();
        if (window.KlassKitStudentView && typeof window.KlassKitStudentView.stop === 'function') {
            window.KlassKitStudentView.stop();
        }
    };
    let isPlayingFromPlaylist = false;
    let isCurrentlyPlaying = false;
    let autoplayNext = readLS('youtube_autoplay_next', 'false') === 'true';
    let autoPauseCues = readLS('youtube_autopause_cues', 'false') === 'true';
    let playerLoop = false;
    let playerMuted = false;
    let playerVolume = Math.min(100, Math.max(0, Number(readLS('youtube_volume', 100)) || 100));
    let currentSpeed = Number(readLS('youtube_speed', 1)) || 1;
    let seekPoller = null;
    let prevPollTime = 0;
    let lastTriggeredCueId = null;
    let loopA = null;
    let loopB = null;
    let curtainOpen = false;
    let resumePositions = loadResumePositions();
    let lastResumeSaveTs = 0;
    let lastSavedResumeSec = -1;

    // Poller dirty-check caches (avoid redundant DOM writes)
    let lastRenderedDur = 0;
    let lastFmtCur = '';
    let lastFmtDur = '';
    let lastSeekVal = -1;
    let lastProgressPct = -1;
    let lastPlayIconState = null;
    let lastMuteIconState = null;

    let syncTimer = null;
    let previewFetchCtrl = null;
    let urlPreviewTimer = null;
    let stageObserver = null;
    let stageRafId = 0;

    // Cached DOM refs populated once on DOMContentLoaded
    const dom = {};

    function cacheDom() {
        const ids = [
            'auth-status', 'auth-status-mobile', 'theme-btn', 'export-backup-btn', 'shortcuts-btn', 'shortcuts-modal-close',
            'view-library', 'view-player', 'total-videos', 'total-favorites', 'total-categories', 'total-bookmarks',
            'bulk-import-btn', 'add-video-btn', 'playlists-sidebar', 'sidebar-backdrop', 'new-playlist-btn', 'playlists-list',
            'search-input', 'clear-search-btn', 'mobile-playlists-btn', 'category-filter', 'favorites-filter-btn',
            'manage-categories-btn', 'sort-select', 'view-grid-btn', 'view-list-btn', 'bulk-mode-btn', 'random-video-btn',
            'bulk-actions-bar', 'selected-count', 'bulk-select-all-btn', 'bulk-clear-btn', 'bulk-move-cat-select',
            'bulk-move-cat-btn', 'bulk-add-pl-select', 'bulk-add-pl-btn', 'bulk-delete-btn',
            'playlist-banner', 'playlist-banner-color', 'playlist-banner-title', 'playlist-banner-desc',
            'playlist-play-all-btn', 'playlist-shuffle-btn', 'video-grid',
            'back-to-library-btn', 'minimize-player-btn', 'close-player-btn', 'current-title', 'player-copy-link-btn',
            'player-edit-video-btn', 'player-stage-placeholder', 'persistent-player-host', 'playerWrap',
            'player-loading-overlay', 'listening-curtain', 'curtain-title', 'curtain-time',
            'curtain-back5-btn', 'curtain-play-btn', 'curtain-reveal-btn',
            'cue-pause-banner', 'cue-banner-time', 'cue-banner-text', 'cue-replay5-btn', 'cue-continue-btn',
            'mini-player-title', 'mini-to-audio-btn', 'mini-expand-btn', 'mini-close-btn',
            'mini-progress-fill', 'mini-prev-btn', 'mini-play-btn', 'mini-next-btn', 'mini-mute-btn', 'mini-time-label',
            'audio-title-expand-btn', 'audio-bar-title', 'audio-bar-meta', 'audio-progress-fill',
            'audio-prev-btn', 'audio-back5-btn', 'audio-play-btn', 'audio-fwd5-btn', 'audio-next-btn',
            'audio-mute-btn', 'audio-to-mini-btn', 'audio-expand-btn', 'audio-close-btn',
            'player-video-title', 'resume-position-btn', 'player-video-category', 'player-queue-pos', 'player-video-date',
            'curTime', 'durTime', 'seekBar', 'ab-range-highlight', 'seek-bookmark-markers',
            'player-prev-btn', 'player-back5-btn', 'player-play-btn', 'player-fwd5-btn', 'player-next-btn',
            'player-mute-btn', 'volSlider', 'ab-set-a-btn', 'ab-set-b-btn', 'ab-clear-btn',
            'player-bgplay-btn', 'player-curtain-btn', 'player-loop-btn', 'player-autoplay-btn',
            'player-fav-btn', 'theater-btn', 'fullscreen-btn',
            'player-pane-queue', 'player-pane-cues', 'recommendations-title', 'recommendations-count', 'recommendations-list',
            'cues-count-pill', 'bookmark-cur-time', 'bookmark-note-input', 'add-bookmark-btn',
            'autopause-cues-btn', 'autopause-state-label', 'bookmarks-list', 'video-notes-input',
            'category-datalist', 'add-modal', 'video-url', 'add-preview-wrap', 'add-preview-thumb', 'add-preview-status',
            'video-title', 'video-category', 'video-start-time', 'video-playlist-select', 'add-modal-cancel', 'add-modal-save',
            'category-modal', 'new-category-name', 'new-category-color', 'add-category-btn', 'category-list', 'category-modal-done',
            'edit-modal', 'edit-video-title', 'edit-video-category', 'edit-video-start-time', 'edit-modal-cancel', 'edit-modal-save',
            'playlist-modal', 'playlist-modal-title', 'playlist-name', 'playlist-color', 'playlist-modal-cancel', 'playlist-modal-save',
            'video-playlists-modal', 'video-playlists-list', 'video-playlists-close', 'shortcuts-modal', 'toast-container'
        ];
        ids.forEach(id => {
            dom[id] = document.getElementById(id);
        });
    }

    // ============================
    // SAFE HELPERS & INDEXING
    // ============================
    function readLS(key, fallback) {
        try {
            const v = localStorage.getItem(key);
            return v === null ? fallback : v;
        } catch (e) {
            return fallback;
        }
    }

    function writeLS(key, value) {
        try {
            localStorage.setItem(key, value);
        } catch (e) {}
    }

    function rebuildIndexes() {
        videoMap = new Map(library.map(v => [v.id, v]));
        categoryMap = new Map(categories.map(c => [c.id, c]));
        playlistMap = new Map(playlists.map(p => [p.id, p]));
        currentVideo = currentVideoId ? (videoMap.get(currentVideoId) || null) : null;
    }

    function getCategory(id) {
        return categoryMap.get(id) || categories[0] || DEFAULT_CATEGORIES[0];
    }

    function hydrateIcons(root) {
        if (typeof lucide === 'undefined' || typeof lucide.createIcons !== 'function') return;
        try {
            lucide.createIcons(root && root !== document ? { root } : undefined);
        } catch (e) {
            lucide.createIcons();
        }
    }

    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function showToast(msg, type = 'info') {
        const container = dom['toast-container'];
        if (!container) return;
        while (container.children.length >= 3) {
            container.firstElementChild.remove();
        }
        const colors = {
            info: 'bg-blue text-on-blue',
            success: 'bg-green text-on-green',
            warning: 'bg-orange text-on-orange',
            error: 'bg-pink text-on-pink'
        };
        const icons = {
            info: 'info',
            success: 'check-circle',
            warning: 'alert-triangle',
            error: 'alert-circle'
        };
        const el = document.createElement('div');
        el.className = `pointer-events-auto px-4 py-2.5 rounded-2xl border-[3px] border-line shadow-hard font-heading font-bold text-xs uppercase tracking-wider flex items-center gap-2 animate-pop-in ${colors[type] || colors.info}`;
        el.innerHTML = `<i data-lucide="${icons[type] || 'info'}" class="w-4 h-4 shrink-0"></i><span></span>`;
        el.querySelector('span').textContent = msg;
        container.appendChild(el);
        hydrateIcons(el);
        setTimeout(() => {
            el.style.opacity = '0';
            el.style.transform = 'translateY(8px)';
            el.style.transition = 'opacity 0.22s ease, transform 0.22s ease';
            setTimeout(() => el.remove(), 240);
        }, 2500);
    }

    function parseTimeToken(raw) {
        if (raw === null || raw === undefined) return 0;
        const s = String(raw).trim().toLowerCase();
        if (!s) return 0;
        if (/^\d+$/.test(s)) return Math.max(0, parseInt(s, 10));

        const hmsMatch = s.match(YT_HMS_RE);
        if (hmsMatch && (hmsMatch[1] || hmsMatch[2] || hmsMatch[3])) {
            return Math.max(0,
                parseInt(hmsMatch[1] || '0', 10) * 3600 +
                parseInt(hmsMatch[2] || '0', 10) * 60 +
                parseInt(hmsMatch[3] || '0', 10)
            );
        }

        if (s.includes(':')) {
            const parts = s.split(':').map(n => parseInt(n, 10));
            if (parts.some(isNaN)) return 0;
            if (parts.length === 2) return Math.max(0, parts[0] * 60 + parts[1]);
            if (parts.length === 3) return Math.max(0, parts[0] * 3600 + parts[1] * 60 + parts[2]);
        }
        return 0;
    }

    function formatTime(seconds) {
        const total = Math.max(0, Math.floor(Number(seconds) || 0));
        const h = Math.floor(total / 3600);
        const m = Math.floor((total % 3600) / 60);
        const s = total % 60;
        const ss = s < 10 ? '0' + s : String(s);
        return h > 0 ? `${h}:${m < 10 ? '0' + m : m}:${ss}` : `${m}:${ss}`;
    }

    function extractVideoInfo(rawInput) {
        const input = String(rawInput || '').trim();
        if (!input) return { id: null, startTime: 0 };
        if (YT_ID_RE.test(input)) return { id: input, startTime: 0 };

        let urlStr = input;
        if (!/^https?:\/\//i.test(urlStr) && YT_DOMAIN_RE.test(urlStr)) {
            urlStr = 'https://' + urlStr;
        }

        try {
            const url = new URL(urlStr);
            const host = url.hostname.replace(/^www\.|^m\./i, '').toLowerCase();
            let id = null;

            if (host === 'youtu.be') {
                const seg = url.pathname.split('/').filter(Boolean)[0];
                if (seg && YT_ID_RE.test(seg)) id = seg;
            } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
                const vParam = url.searchParams.get('v');
                if (vParam && YT_ID_RE.test(vParam)) {
                    id = vParam;
                } else {
                    const segs = url.pathname.split('/').filter(Boolean);
                    if (segs.length >= 2 && ['shorts', 'live', 'embed', 'v'].includes(segs[0]) && YT_ID_RE.test(segs[1])) {
                        id = segs[1];
                    }
                }
            }

            if (id) {
                const tRaw = url.searchParams.get('t') || url.searchParams.get('start') || '';
                return { id, startTime: parseTimeToken(tRaw) };
            }
        } catch (e) {}

        const match = input.match(YT_URL_RE);
        if (match && match[1]) {
            const tMatch = input.match(YT_TIME_PARAM_RE);
            return { id: match[1], startTime: tMatch ? parseTimeToken(tMatch[1]) : 0 };
        }

        return { id: null, startTime: 0 };
    }

    async function fetchVideoTitle(videoId) {
        if (!videoId || typeof fetch !== 'function') return null;
        if (previewFetchCtrl) {
            try { previewFetchCtrl.abort(); } catch (e) {}
        }
        previewFetchCtrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = previewFetchCtrl ? setTimeout(() => previewFetchCtrl.abort(), 4000) : null;

        try {
            const endpoint = `https://noembed.com/embed?url=${encodeURIComponent('https://www.youtube.com/watch?v=' + videoId)}`;
            const resp = await fetch(endpoint, previewFetchCtrl ? { signal: previewFetchCtrl.signal } : undefined);
            if (!resp.ok) return null;
            const data = await resp.json();
            return data && typeof data.title === 'string' && data.title.trim() ? data.title.trim() : null;
        } catch (e) {
            return null;
        } finally {
            if (timer) clearTimeout(timer);
        }
    }

    function normalizeVideo(raw) {
        if (!raw || typeof raw !== 'object' || !raw.id) return null;
        return {
            id: String(raw.id),
            title: String(raw.title || `Untitled Video (${raw.id})`),
            category: String(raw.category || 'uncategorized'),
            added: raw.added || new Date().toISOString(),
            favorite: Boolean(raw.favorite),
            startTime: Math.max(0, Number(raw.startTime) || 0),
            playCount: Math.max(0, Number(raw.playCount) || 0),
            lastPlayed: raw.lastPlayed || null,
            notes: typeof raw.notes === 'string' ? raw.notes : '',
            bookmarks: Array.isArray(raw.bookmarks)
                ? raw.bookmarks
                    .filter(b => b && typeof b.time === 'number' && !isNaN(b.time))
                    .map(b => ({
                        id: String(b.id || ('bm_' + Math.random().toString(36).slice(2, 8))),
                        time: Math.max(0, Math.floor(b.time)),
                        label: String(b.label || `Cue ${formatTime(b.time)}`)
                    }))
                    .sort((a, b) => a.time - b.time)
                : []
        };
    }

    function normalizePlaylist(raw) {
        if (!raw || typeof raw !== 'object' || !raw.id || !raw.name) return null;
        return {
            id: String(raw.id),
            name: String(raw.name),
            color: String(raw.color || '#ff4785'),
            videos: Array.isArray(raw.videos) ? raw.videos.map(String) : []
        };
    }

    function loadResumePositions() {
        try {
            const parsed = JSON.parse(readLS(RESUME_KEY, '{}'));
            return parsed && typeof parsed === 'object' ? parsed : {};
        } catch (e) {
            return {};
        }
    }

    function saveResumePosition(videoId, cur, dur, { force = false } = {}) {
        if (!videoId || !Number.isFinite(cur) || !Number.isFinite(dur) || dur <= 0) return;
        const sec = Math.floor(cur);
        const now = Date.now();
        if (!force && (now - lastResumeSaveTs < 5000 || Math.abs(sec - lastSavedResumeSec) < 3)) return;

        lastResumeSaveTs = now;
        lastSavedResumeSec = sec;

        if (sec > 10 && dur - sec > 15) {
            resumePositions[videoId] = { t: sec, at: now };
            // Cap stored entries to keep localStorage lean
            const keys = Object.keys(resumePositions);
            if (keys.length > MAX_RESUME_ENTRIES) {
                keys.sort((a, b) => (resumePositions[a].at || 0) - (resumePositions[b].at || 0));
                while (keys.length > MAX_RESUME_ENTRIES) {
                    delete resumePositions[keys.shift()];
                }
            }
        } else if (resumePositions[videoId]) {
            delete resumePositions[videoId];
        } else {
            return;
        }
        writeLS(RESUME_KEY, JSON.stringify(resumePositions));
    }

    function clearResumePosition(videoId) {
        if (!videoId || !resumePositions[videoId]) return;
        delete resumePositions[videoId];
        writeLS(RESUME_KEY, JSON.stringify(resumePositions));
    }

    function updateResumeChip(video) {
        const btn = dom['resume-position-btn'];
        if (!btn) return;
        const saved = video && resumePositions[video.id];
        if (saved && saved.t > 10 && Math.abs(saved.t - (video.startTime || 0)) > 10) {
            btn.textContent = `Resume ${formatTime(saved.t)}`;
            btn.dataset.resumeTime = String(saved.t);
            btn.classList.remove('hidden');
        } else {
            btn.classList.add('hidden');
        }
    }

    // ============================
    // PERSISTENCE & SYNC
    // ============================
    function updateSyncStatus(text, icon = 'cloud', spin = false) {
        const iconClass = icon === 'cloud' ? 'text-blue-ink' : '';
        const html = `<i data-lucide="${icon}" class="w-3.5 h-3.5 ${iconClass} ${spin ? 'sync-spinner' : ''}"></i><span>${escapeHtml(text)}</span>`;
        if (dom['auth-status']) {
            dom['auth-status'].innerHTML = html;
            hydrateIcons(dom['auth-status']);
        }
        if (dom['auth-status-mobile']) {
            dom['auth-status-mobile'].innerHTML = html;
            hydrateIcons(dom['auth-status-mobile']);
        }
    }

    async function syncAll() {
        updateSyncStatus('Saving...', 'refresh-cw', true);
        try {
            if (typeof window.saveProgress === 'function') {
                await window.saveProgress(TOOL_KEY, library);
                await window.saveProgress(PLAYLISTS_KEY, playlists);
            }
            updateSyncStatus('Saved', 'cloud');
        } catch (err) {
            console.error('Sync failed:', err);
            updateSyncStatus('Local Only', 'cloud-off');
        }
    }

    function scheduleSync(delayMs = 600) {
        updateSyncStatus('Saving...', 'refresh-cw', true);
        clearTimeout(syncTimer);
        syncTimer = setTimeout(() => {
            syncTimer = null;
            syncAll();
        }, delayMs);
    }

    async function saveCategories() {
        try {
            if (typeof window.saveProgress === 'function') {
                await window.saveProgress(CATEGORIES_KEY, categories);
            }
        } catch (e) {}
    }

    function exportLibraryBackup() {
        const payload = {
            app: 'KlassKit Video Library',
            version: 2,
            exportedAt: new Date().toISOString(),
            library,
            categories,
            playlists
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `klasskit-video-library-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 500);
        showToast('Backup saved!', 'success');
    }

    // ============================
    // CATEGORIES & DROPDOWNS
    // ============================
    function populateCategoryDropdowns() {
        const filterSelect = dom['category-filter'];
        const bulkCatSelect = dom['bulk-move-cat-select'];
        const datalist = dom['category-datalist'];

        if (filterSelect) {
            const prev = filterSelect.value || currentFilter || 'all';
            filterSelect.innerHTML = '<option value="all">All Categories</option>' +
                categories.map(cat => `<option value="${escapeHtml(cat.id)}">${escapeHtml(cat.name)}</option>`).join('');
            filterSelect.value = (prev === 'all' || categoryMap.has(prev)) ? prev : 'all';
            currentFilter = filterSelect.value;
        }

        if (bulkCatSelect) {
            bulkCatSelect.innerHTML = categories
                .map(cat => `<option value="${escapeHtml(cat.id)}">${escapeHtml(cat.name)}</option>`)
                .join('');
        }

        if (datalist) {
            datalist.innerHTML = categories
                .filter(c => c.id !== 'uncategorized')
                .map(cat => `<option value="${escapeHtml(cat.name)}"></option>`)
                .join('');
        }
    }

    function populatePlaylistSelect() {
        const addSelect = dom['video-playlist-select'];
        const bulkSelect = dom['bulk-add-pl-select'];

        if (addSelect) {
            const prev = addSelect.value;
            addSelect.innerHTML = '<option value="">-- None --</option>' +
                playlists.map(pl => `<option value="${escapeHtml(pl.id)}">${escapeHtml(pl.name)}</option>`).join('');
            if (prev && playlistMap.has(prev)) addSelect.value = prev;
        }

        if (bulkSelect) {
            bulkSelect.innerHTML = playlists.length === 0
                ? '<option value="">No playlists</option>'
                : playlists.map(pl => `<option value="${escapeHtml(pl.id)}">${escapeHtml(pl.name)}</option>`).join('');
        }
    }

    function getOrCreateCategory(categoryName) {
        const normalizedName = String(categoryName || '').trim();
        if (!normalizedName) return categories[0];

        const lower = normalizedName.toLowerCase();
        const existing = categories.find(c => c.name.toLowerCase() === lower);
        if (existing) return existing;

        const newCat = {
            id: (lower.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cat') + '-' + Date.now(),
            name: normalizedName,
            color: CATEGORY_PALETTE[Math.floor(Math.random() * CATEGORY_PALETTE.length)]
        };
        categories.push(newCat);
        categoryMap.set(newCat.id, newCat);
        saveCategories();
        populateCategoryDropdowns();
        return newCat;
    }

    // ============================
    // LIBRARY FILTERING & RENDERING (Batched + Delegated)
    // ============================
    function getFilteredLibrary() {
        const q = searchQuery ? searchQuery.toLowerCase() : '';
        const usePlaylist = Boolean(activePlaylistId && activePlaylistId !== '__favorites__');
        const activePl = usePlaylist ? playlistMap.get(activePlaylistId) : null;
        if (usePlaylist && !activePl) return [];
        const posMap = activePl ? new Map(activePl.videos.map((vid, idx) => [vid, idx])) : null;
        const favOnly = favoritesOnly || activePlaylistId === '__favorites__';

        const filtered = [];
        for (let i = 0; i < library.length; i++) {
            const v = library[i];
            if (currentFilter !== 'all' && v.category !== currentFilter) continue;
            if (favOnly && !v.favorite) continue;
            if (posMap && !posMap.has(v.id)) continue;
            if (q) {
                const catName = (getCategory(v.category).name || '').toLowerCase();
                const inBasic =
                    v.title.toLowerCase().includes(q) ||
                    v.id.toLowerCase().includes(q) ||
                    catName.includes(q) ||
                    (v.notes || '').toLowerCase().includes(q);
                if (!inBasic) {
                    const bookmarks = v.bookmarks || [];
                    let hitCue = false;
                    for (let j = 0; j < bookmarks.length; j++) {
                        if (bookmarks[j].label.toLowerCase().includes(q)) {
                            hitCue = true;
                            break;
                        }
                    }
                    if (!hitCue) continue;
                }
            }
            filtered.push(v);
        }

        if (posMap) {
            filtered.sort((a, b) => posMap.get(a.id) - posMap.get(b.id));
        }
        return filtered;
    }

    function updateLibraryStats() {
        let favCount = 0;
        let cueTotal = 0;
        for (let i = 0; i < library.length; i++) {
            if (library[i].favorite) favCount++;
            const bms = library[i].bookmarks;
            if (Array.isArray(bms)) cueTotal += bms.length;
        }
        if (dom['total-videos']) dom['total-videos'].textContent = String(library.length);
        if (dom['total-favorites']) dom['total-favorites'].textContent = String(favCount);
        if (dom['total-categories']) dom['total-categories'].textContent = String(categories.length);
        if (dom['total-bookmarks']) dom['total-bookmarks'].textContent = String(cueTotal);
    }

    function sortFilteredVideos(list) {
        switch (currentSort) {
            case 'date-desc':
                return list.sort((a, b) => (Date.parse(b.added) || 0) - (Date.parse(a.added) || 0));
            case 'date-asc':
                return list.sort((a, b) => (Date.parse(a.added) || 0) - (Date.parse(b.added) || 0));
            case 'title-asc':
                return list.sort((a, b) => a.title.localeCompare(b.title));
            case 'title-desc':
                return list.sort((a, b) => b.title.localeCompare(a.title));
            case 'category':
                return list.sort((a, b) => getCategory(a.category).name.localeCompare(getCategory(b.category).name));
            case 'most-played':
                return list.sort((a, b) => (b.playCount || 0) - (a.playCount || 0));
            case 'recently-watched':
                return list.sort((a, b) => (Date.parse(b.lastPlayed || 0) || 0) - (Date.parse(a.lastPlayed || 0) || 0));
            default:
                return list;
        }
    }

    function renderLibrary() {
        const grid = dom['video-grid'];
        if (!grid) return;

        const filtered = sortFilteredVideos(getFilteredLibrary());
        updateLibraryStats();

        if (filtered.length === 0) {
            const isEmpty = library.length === 0;
            grid.innerHTML = `
                <div class="empty-state">
                    <i data-lucide="tv-2" class="w-16 h-16 text-blue-ink mb-4"></i>
                    <h2 class="font-heading text-2xl font-bold uppercase text-ink mb-1">${isEmpty ? 'Your Library is Empty' : 'No Videos Match Your Filters'}</h2>
                    <p class="font-semibold text-sm text-ink-muted mb-5">${isEmpty ? 'Add YouTube videos, organize playlists, and mark discussion cues.' : 'Try clearing your search or resetting your filters.'}</p>
                    ${isEmpty
                        ? `<button type="button" data-empty-action="add" class="btn-chunky bg-green text-on-green px-6 py-3 rounded-xl text-sm gap-2"><i data-lucide="plus" class="w-4 h-4"></i> Add Your First Video</button>`
                        : `<button type="button" data-empty-action="reset" class="btn-chunky bg-blue text-on-blue px-5 py-2.5 rounded-xl text-sm gap-2"><i data-lucide="rotate-ccw" class="w-4 h-4"></i> Reset Filters</button>`}
                </div>
            `;
            hydrateIcons(grid);
            return;
        }

        const frag = document.createDocumentFragment();
        const activeId = playerMode !== 'closed' ? currentVideoId : null;

        for (let i = 0; i < filtered.length; i++) {
            const video = filtered[i];
            const card = document.createElement('div');
            const isNowPlaying = activeId === video.id;
            card.className = isNowPlaying ? 'video-card is-playing-now' : 'video-card';
            card.dataset.videoId = video.id;

            const thumbUrl = `https://i.ytimg.com/vi/${encodeURIComponent(video.id)}/mqdefault.jpg`;
            const cat = getCategory(video.category);
            const isFavorite = Boolean(video.favorite);
            const isSelected = selectedVideos.has(video.id);
            const cueCount = Array.isArray(video.bookmarks) ? video.bookmarks.length : 0;

            card.innerHTML = `
                <div class="thumbnail-container">
                    <img src="${thumbUrl}" alt="${escapeHtml(video.title)}" loading="lazy">
                    ${isNowPlaying ? `<span class="now-playing-badge"><i data-lucide="radio" class="w-3 h-3"></i>${isCurrentlyPlaying ? 'Playing' : 'Loaded'}</span>` : ''}
                    <div class="thumb-badge-stack">
                        ${video.startTime > 0 ? `<span class="thumb-pill"><i data-lucide="clock" class="w-2.5 h-2.5 text-orange"></i>${escapeHtml(formatTime(video.startTime))}</span>` : ''}
                        ${cueCount > 0 ? `<span class="thumb-pill"><i data-lucide="bookmark" class="w-2.5 h-2.5 text-pink"></i>${cueCount} cue${cueCount > 1 ? 's' : ''}</span>` : ''}
                        ${video.playCount > 0 ? `<span class="thumb-pill"><i data-lucide="play" class="w-2.5 h-2.5 text-green"></i>${video.playCount}</span>` : ''}
                    </div>
                    <div class="play-overlay">
                        <i data-lucide="play" class="w-12 h-12 text-white fill-current"></i>
                    </div>
                </div>
                <div class="card-content">
                    <div class="checkbox-select ${isSelected ? 'checked' : ''} ${bulkMode ? '' : 'hidden'}" data-action="select" title="Select video">
                        ${isSelected ? '<i data-lucide="check" class="w-4 h-4"></i>' : ''}
                    </div>
                    <div class="card-title">${escapeHtml(video.title)}</div>
                    <div class="card-meta">
                        <span class="category-badge" style="background-color: ${escapeHtml(cat.color)}">${escapeHtml(cat.name)}</span>
                        <span class="text-ink-muted truncate">${escapeHtml(new Date(video.added).toLocaleDateString())}</span>
                    </div>
                    <div class="card-actions">
                        <button type="button" class="action-btn btn-bg-play" data-action="bg-play" title="Play in Background Audio" aria-label="Play in background audio">
                            <i data-lucide="headphones" class="w-3.5 h-3.5"></i>
                        </button>
                        <button type="button" class="action-btn btn-favorite ${isFavorite ? 'active' : ''}" data-action="fav" title="Favorite" aria-label="Toggle favorite">
                            <i data-lucide="star" class="w-3.5 h-3.5 ${isFavorite ? 'fill-current' : ''}"></i>
                        </button>
                        <button type="button" class="action-btn" data-action="playlists" title="Add to Playlists" aria-label="Manage playlists">
                            <i data-lucide="list-plus" class="w-3.5 h-3.5"></i>
                        </button>
                        <button type="button" class="action-btn" data-action="edit" title="Edit Video" aria-label="Edit video">
                            <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                        </button>
                        <button type="button" class="action-btn btn-delete" data-action="delete" title="Remove Video" aria-label="Remove video">
                            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                        </button>
                    </div>
                </div>
            `;
            frag.appendChild(card);
        }

        grid.replaceChildren(frag);
        hydrateIcons(grid);
    }

    function updateNowPlayingCardHighlight() {
        const grid = dom['video-grid'];
        if (!grid) return;
        const activeId = playerMode !== 'closed' ? currentVideoId : null;
        grid.querySelectorAll('.video-card').forEach(card => {
            const match = Boolean(activeId && card.dataset.videoId === activeId);
            card.classList.toggle('is-playing-now', match);
            const existing = card.querySelector('.now-playing-badge');
            if (match) {
                const label = isCurrentlyPlaying ? 'Playing' : 'Loaded';
                if (existing) {
                    const textNode = existing.lastChild;
                    if (textNode && textNode.nodeType === 3) textNode.textContent = label;
                } else {
                    const thumb = card.querySelector('.thumbnail-container');
                    if (thumb) {
                        const badge = document.createElement('span');
                        badge.className = 'now-playing-badge';
                        badge.innerHTML = `<i data-lucide="radio" class="w-3 h-3"></i>${label}`;
                        thumb.appendChild(badge);
                        hydrateIcons(badge);
                    }
                }
            } else if (existing) {
                existing.remove();
            }
        });
    }

    function resetAllFilters() {
        searchQuery = '';
        currentFilter = 'all';
        favoritesOnly = false;
        activePlaylistId = null;
        if (dom['search-input']) dom['search-input'].value = '';
        if (dom['clear-search-btn']) dom['clear-search-btn'].classList.add('hidden');
        if (dom['category-filter']) dom['category-filter'].value = 'all';
        if (dom['playlist-banner']) dom['playlist-banner'].classList.add('hidden');
        syncFavoritesBtnUI();
        renderPlaylists();
        renderLibrary();
    }

    // ============================
    // PLAYLISTS SIDEBAR & MODALS
    // ============================
    function togglePlaylistsSidebar(show) {
        const sidebar = dom['playlists-sidebar'];
        const backdrop = dom['sidebar-backdrop'];
        if (!sidebar || !backdrop) return;
        if (show) {
            sidebar.classList.add('active');
            backdrop.classList.remove('hidden');
            requestAnimationFrame(() => backdrop.classList.add('opacity-100'));
        } else {
            sidebar.classList.remove('active');
            backdrop.classList.remove('opacity-100');
            setTimeout(() => backdrop.classList.add('hidden'), 260);
        }
    }

    function selectPlaylist(playlistId) {
        activePlaylistId = playlistId;
        isPlayingFromPlaylist = false;
        favoritesOnly = (playlistId === '__favorites__');
        syncFavoritesBtnUI();
        renderPlaylists();
        renderLibrary();

        const banner = dom['playlist-banner'];
        if (banner) {
            const pl = (playlistId && playlistId !== '__favorites__') ? playlistMap.get(playlistId) : null;
            if (pl) {
                banner.classList.remove('hidden');
                if (dom['playlist-banner-title']) dom['playlist-banner-title'].textContent = pl.name;
                if (dom['playlist-banner-desc']) dom['playlist-banner-desc'].textContent = `${pl.videos.length} video${pl.videos.length !== 1 ? 's' : ''}`;
                if (dom['playlist-banner-color']) dom['playlist-banner-color'].style.backgroundColor = pl.color;
            } else {
                banner.classList.add('hidden');
            }
        }
        togglePlaylistsSidebar(false);
    }

    function renderPlaylists() {
        const list = dom['playlists-list'];
        if (!list) return;

        const frag = document.createDocumentFragment();
        const makeFixedItem = (id, label, icon, iconCls, count) => {
            const isActive = activePlaylistId === id;
            const row = document.createElement('button');
            row.type = 'button';
            row.dataset.plSelect = id === null ? '__all__' : id;
            row.className = `w-full flex items-center justify-between p-2.5 rounded-xl border-2 transition-all cursor-pointer text-left ${
                isActive
                    ? 'border-line shadow-hard-sm bg-canvas'
                    : 'border-transparent bg-surface-muted/60 hover:border-line/40'
            }`;
            row.innerHTML = `
                <div class="flex items-center gap-2.5 min-w-0">
                    <div class="w-5 h-5 rounded-lg border border-line/40 flex items-center justify-center shrink-0 ${iconCls}">
                        <i data-lucide="${icon}" class="w-3 h-3"></i>
                    </div>
                    <span class="font-heading font-bold text-xs sm:text-sm text-ink truncate">${escapeHtml(label)}</span>
                </div>
                <span class="text-xs font-bold text-ink-muted shrink-0 tabular-nums">${count}</span>
            `;
            return row;
        };

        let favCount = 0;
        for (let i = 0; i < library.length; i++) if (library[i].favorite) favCount++;

        frag.appendChild(makeFixedItem(null, 'All Videos', 'video', 'bg-blue text-on-blue', library.length));
        frag.appendChild(makeFixedItem('__favorites__', 'Favorites', 'star', 'bg-orange text-on-orange', favCount));

        if (playlists.length > 0) {
            const divider = document.createElement('div');
            divider.className = 'my-1 border-t-2 border-dashed border-line-muted';
            frag.appendChild(divider);
        }

        for (let i = 0; i < playlists.length; i++) {
            const pl = playlists[i];
            const isActive = activePlaylistId === pl.id;
            const item = document.createElement('div');
            item.dataset.plSelect = pl.id;
            item.className = `flex items-center justify-between group p-2.5 rounded-xl border-2 transition-all cursor-pointer ${
                isActive
                    ? 'border-line shadow-hard-sm bg-canvas'
                    : 'border-transparent bg-surface-muted/60 hover:border-line/40'
            }`;
            item.innerHTML = `
                <div class="flex items-center gap-2.5 min-w-0 flex-1">
                    <div class="w-4 h-4 rounded-full border border-line/50 shrink-0" style="background-color: ${escapeHtml(pl.color || '#ff4785')}"></div>
                    <span class="font-heading font-bold text-xs sm:text-sm text-ink truncate">${escapeHtml(pl.name)}</span>
                </div>
                <div class="flex items-center gap-1 ml-2 shrink-0">
                    <span class="text-xs font-bold text-ink-muted group-hover:hidden tabular-nums">${pl.videos.length}</span>
                    <div class="hidden group-hover:flex items-center gap-1">
                        <button type="button" data-pl-edit="${escapeHtml(pl.id)}" class="p-1 text-ink-muted hover:text-blue-ink transition-colors" title="Edit Playlist" aria-label="Edit playlist">
                            <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                        </button>
                        <button type="button" data-pl-del="${escapeHtml(pl.id)}" class="p-1 text-ink-muted hover:text-pink-ink transition-colors" title="Delete Playlist" aria-label="Delete playlist">
                            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                        </button>
                    </div>
                </div>
            `;
            frag.appendChild(item);
        }

        list.replaceChildren(frag);
        hydrateIcons(list);
        populatePlaylistSelect();
    }

    function togglePlaylistModal(show, playlistId = null) {
        const modal = dom['playlist-modal'];
        if (!modal) return;
        if (show) {
            modal.classList.add('active');
            const titleEl = dom['playlist-modal-title'];
            const pl = playlistId ? playlistMap.get(playlistId) : null;
            editingPlaylistId = playlistId || null;
            titleEl.innerHTML = pl
                ? '<i data-lucide="pencil" class="w-5 h-5"></i><span>Edit Playlist</span>'
                : '<i data-lucide="list-video" class="w-5 h-5"></i><span>New Playlist</span>';
            dom['playlist-name'].value = pl ? pl.name : '';
            dom['playlist-color'].value = pl ? pl.color : '#ff4785';
            hydrateIcons(titleEl);
            setTimeout(() => dom['playlist-name'].focus(), 40);
        } else {
            modal.classList.remove('active');
            editingPlaylistId = null;
        }
    }

    async function savePlaylist() {
        const name = dom['playlist-name'].value.trim();
        const color = dom['playlist-color'].value;
        if (!name) {
            await showAlertModal('Please enter a playlist name.', { title: 'Input Required', icon: 'alert-circle', iconColor: 'orange' });
            return;
        }

        if (editingPlaylistId) {
            const pl = playlistMap.get(editingPlaylistId);
            if (pl) {
                pl.name = name;
                pl.color = color;
            }
        } else {
            const created = { id: 'pl-' + Date.now(), name, color, videos: [] };
            playlists.push(created);
            playlistMap.set(created.id, created);
        }

        await syncAll();
        renderPlaylists();
        if (activePlaylistId && activePlaylistId === editingPlaylistId) {
            selectPlaylist(activePlaylistId);
        }
        togglePlaylistModal(false);
        showToast(editingPlaylistId ? 'Playlist updated!' : 'Playlist created!', 'success');
    }

    async function deletePlaylist(playlistId) {
        const pl = playlistMap.get(playlistId);
        if (!pl) return;
        const confirmed = await showConfirmModal(`Delete "${pl.name}"? Your saved videos stay in the library.`, {
            title: 'Delete Playlist?',
            confirmText: 'Delete',
            cancelText: 'Keep',
            icon: 'trash-2',
            iconColor: 'red'
        });
        if (!confirmed) return;

        playlists = playlists.filter(p => p.id !== playlistId);
        playlistMap.delete(playlistId);
        if (activePlaylistId === playlistId) activePlaylistId = null;
        await syncAll();
        // Single render pass via selectPlaylist (avoids double render)
        selectPlaylist(activePlaylistId);
        showToast('Playlist deleted', 'info');
    }

    // ============================
    // VIDEO ADD / EDIT / BULK / DELETE
    // ============================
    async function refreshAddModalPreview(rawInput) {
        const wrap = dom['add-preview-wrap'];
        const thumb = dom['add-preview-thumb'];
        const status = dom['add-preview-status'];
        if (!wrap || !thumb || !status) return;

        const { id, startTime } = extractVideoInfo(rawInput);
        if (!id) {
            wrap.classList.add('hidden');
            wrap.classList.remove('flex');
            return;
        }

        wrap.classList.remove('hidden');
        wrap.classList.add('flex');
        thumb.src = `https://i.ytimg.com/vi/${encodeURIComponent(id)}/mqdefault.jpg`;
        status.textContent = `ID: ${id} — Fetching title...`;
        if (startTime > 0 && dom['video-start-time'] && !dom['video-start-time'].value.trim()) {
            dom['video-start-time'].value = formatTime(startTime);
        }

        const fetched = await fetchVideoTitle(id);
        if (extractVideoInfo(dom['video-url']?.value).id !== id) return;
        if (fetched) {
            status.textContent = fetched;
            if (dom['video-title'] && !dom['video-title'].value.trim()) {
                dom['video-title'].value = fetched;
            }
        } else {
            status.textContent = `Ready to save (${id})`;
        }
    }

    function toggleAddModal(show) {
        const modal = dom['add-modal'];
        if (!modal) return;
        if (show) {
            modal.classList.add('active');
            dom['add-preview-wrap'].classList.add('hidden');
            dom['add-preview-wrap'].classList.remove('flex');
            if (activePlaylistId && activePlaylistId !== '__favorites__') {
                dom['video-playlist-select'].value = activePlaylistId;
            }
            setTimeout(() => dom['video-url'].focus(), 40);
        } else {
            clearTimeout(urlPreviewTimer);
            modal.classList.remove('active');
            dom['video-url'].value = '';
            dom['video-title'].value = '';
            dom['video-start-time'].value = '';
            dom['video-category'].value = '';
            dom['video-playlist-select'].value = '';
            dom['add-preview-wrap'].classList.add('hidden');
            dom['add-preview-wrap'].classList.remove('flex');
        }
    }

    async function addVideo() {
        const rawUrl = dom['video-url'].value.trim();
        const { id, startTime: urlStart } = extractVideoInfo(rawUrl);
        if (!id) {
            await showAlertModal('Please enter a valid YouTube link or 11-character video ID.', { title: 'Invalid YouTube Link', icon: 'alert-circle', iconColor: 'orange' });
            return;
        }
        if (videoMap.has(id)) {
            await showAlertModal('This video is already in your library.', { title: 'Duplicate Video', icon: 'info', iconColor: 'blue' });
            return;
        }

        let title = dom['video-title'].value.trim();
        if (!title) title = (await fetchVideoTitle(id)) || `Untitled Video (${id})`;
        const startRaw = dom['video-start-time'].value.trim();
        const customStart = startRaw ? parseTimeToken(startRaw) : urlStart;
        const category = getOrCreateCategory(dom['video-category'].value.trim());
        const playlistId = dom['video-playlist-select'].value;

        const video = normalizeVideo({
            id,
            title,
            category: category.id,
            startTime: customStart,
            added: new Date().toISOString(),
            favorite: false
        });
        library.unshift(video);
        videoMap.set(video.id, video);

        if (playlistId) {
            const pl = playlistMap.get(playlistId);
            if (pl && !pl.videos.includes(id)) pl.videos.push(id);
        }

        await syncAll();
        renderLibrary();
        renderPlaylists();
        toggleAddModal(false);
        showToast('Video saved to library!', 'success');
    }

    function openEditModal(videoId) {
        const video = videoMap.get(videoId);
        if (!video) return;
        editingVideoId = videoId;
        dom['edit-video-title'].value = video.title;
        dom['edit-video-start-time'].value = video.startTime > 0 ? formatTime(video.startTime) : '';
        dom['edit-video-category'].value = getCategory(video.category).name;
        toggleEditModal(true);
    }

    function toggleEditModal(show) {
        const modal = dom['edit-modal'];
        if (!modal) return;
        if (show) {
            modal.classList.add('active');
            setTimeout(() => dom['edit-video-title'].focus(), 40);
        } else {
            modal.classList.remove('active');
            editingVideoId = null;
            dom['edit-video-title'].value = '';
            dom['edit-video-start-time'].value = '';
        }
    }

    async function saveVideoEdit() {
        if (!editingVideoId) return;
        const video = videoMap.get(editingVideoId);
        if (!video) return;

        const newTitle = dom['edit-video-title'].value.trim();
        if (!newTitle) {
            await showAlertModal('Please enter a video title.', { title: 'Input Required', icon: 'alert-circle', iconColor: 'orange' });
            return;
        }
        const category = getOrCreateCategory(dom['edit-video-category'].value.trim());
        video.title = newTitle;
        video.category = category.id;
        video.startTime = parseTimeToken(dom['edit-video-start-time'].value);

        await syncAll();
        renderLibrary();
        if (currentVideoId === video.id) {
            updateActiveVideoTitleUI(video, category);
            syncMediaSession();
            syncDocumentTitle();
        }
        toggleEditModal(false);
        showToast('Video details updated!', 'success');
    }

    function updateActiveVideoTitleUI(video, category) {
        if (dom['current-title']) dom['current-title'].textContent = video.title;
        if (dom['player-video-title']) dom['player-video-title'].textContent = video.title;
        if (dom['curtain-title']) dom['curtain-title'].textContent = video.title;
        if (dom['mini-player-title']) dom['mini-player-title'].textContent = video.title;
        if (dom['audio-bar-title']) dom['audio-bar-title'].textContent = video.title;
        if (dom['player-video-category'] && category) {
            dom['player-video-category'].textContent = category.name;
            dom['player-video-category'].style.backgroundColor = category.color;
        }
    }

    async function deleteVideo(id) {
        const confirmed = await showConfirmModal('Remove this video from your library?', {
            title: 'Remove Video?',
            confirmText: 'Remove',
            cancelText: 'Keep',
            icon: 'trash-2',
            iconColor: 'red'
        });
        if (!confirmed) return;

        library = library.filter(v => v.id !== id);
        videoMap.delete(id);
        playlists.forEach(pl => { pl.videos = pl.videos.filter(vid => vid !== id); });
        selectedVideos.delete(id);
        clearResumePosition(id);
        if (currentVideoId === id) closePlayer();
        await syncAll();
        renderLibrary();
        renderPlaylists();
        showToast('Video removed', 'info');
    }

    function toggleFavorite(videoId) {
        const video = videoMap.get(videoId);
        if (!video) return;
        video.favorite = !video.favorite;
        scheduleSync();
        if (currentVideoId === videoId) updatePlayerFavBtn(video.favorite);

        if (favoritesOnly || activePlaylistId === '__favorites__') {
            renderLibrary();
            renderPlaylists();
            return;
        }
        // In-place card update (no full grid reflow)
        const card = dom['video-grid']?.querySelector(`.video-card[data-video-id="${CSS.escape(videoId)}"]`);
        const favBtn = card?.querySelector('.btn-favorite');
        if (favBtn) {
            favBtn.classList.toggle('active', video.favorite);
            favBtn.querySelector('svg, i')?.classList.toggle('fill-current', video.favorite);
        }
        updateLibraryStats();
        renderPlaylists();
    }

    function openVideoPlaylistsModal(videoId) {
        if (!videoMap.has(videoId)) return;
        managingPlaylistsVideoId = videoId;
        const list = dom['video-playlists-list'];
        if (!list) return;

        if (playlists.length === 0) {
            list.innerHTML = `
                <div class="text-center p-4">
                    <p class="text-sm font-bold text-ink-muted mb-3">No playlists created yet.</p>
                    <button data-empty-create-pl type="button" class="btn-chunky bg-blue text-on-blue px-4 py-2 rounded-xl text-xs">Create a Playlist</button>
                </div>
            `;
            toggleVideoPlaylistsModal(true);
            return;
        }

        const frag = document.createDocumentFragment();
        for (let i = 0; i < playlists.length; i++) {
            const pl = playlists[i];
            const checked = pl.videos.includes(videoId);
            const row = document.createElement('label');
            row.className = 'flex items-center gap-3 p-3 bg-surface-muted rounded-xl border-2 border-line-muted cursor-pointer hover:border-blue transition-colors';
            row.innerHTML = `
                <input type="checkbox" data-assign-pl="${escapeHtml(pl.id)}" class="w-4 h-4 accent-blue cursor-pointer" ${checked ? 'checked' : ''}>
                <span class="font-heading font-bold text-sm text-ink flex-1 truncate">${escapeHtml(pl.name)}</span>
                <div class="w-4 h-4 rounded-full border border-line/50 shrink-0" style="background-color: ${escapeHtml(pl.color)}"></div>
            `;
            frag.appendChild(row);
        }
        list.replaceChildren(frag);
        toggleVideoPlaylistsModal(true);
    }

    function toggleVideoPlaylistsModal(show) {
        const modal = dom['video-playlists-modal'];
        if (!modal) return;
        if (show) {
            modal.classList.add('active');
        } else {
            modal.classList.remove('active');
            managingPlaylistsVideoId = null;
        }
    }

    async function toggleVideoInPlaylist(playlistId, checked) {
        if (!managingPlaylistsVideoId) return;
        const pl = playlistMap.get(playlistId);
        if (!pl) return;
        if (checked) {
            if (!pl.videos.includes(managingPlaylistsVideoId)) pl.videos.push(managingPlaylistsVideoId);
        } else {
            pl.videos = pl.videos.filter(id => id !== managingPlaylistsVideoId);
        }
        await syncAll();
        renderPlaylists();
        if (activePlaylistId === playlistId) renderLibrary();
    }

    // ============================
    // BULK SELECTION & ACTIONS
    // ============================
    function syncFavoritesBtnUI() {
        const btn = dom['favorites-filter-btn'];
        if (!btn) return;
        btn.classList.toggle('bg-orange', favoritesOnly);
        btn.classList.toggle('text-on-orange', favoritesOnly);
        btn.classList.toggle('bg-surface-muted', !favoritesOnly);
        btn.classList.toggle('text-ink', !favoritesOnly);
        btn.setAttribute('aria-pressed', String(favoritesOnly));
        btn.querySelector('svg, i')?.classList.toggle('fill-current', favoritesOnly);
    }

    function toggleFavoritesFilter() {
        favoritesOnly = !favoritesOnly;
        if (favoritesOnly && activePlaylistId === null) {
            activePlaylistId = '__favorites__';
            renderPlaylists();
        } else if (!favoritesOnly && activePlaylistId === '__favorites__') {
            activePlaylistId = null;
            renderPlaylists();
        }
        syncFavoritesBtnUI();
        renderLibrary();
    }

    function setViewMode(mode) {
        currentView = mode;
        writeLS('youtube_view_mode', mode);
        const grid = dom['video-grid'];
        const gridBtn = dom['view-grid-btn'];
        const listBtn = dom['view-list-btn'];
        if (!grid || !gridBtn || !listBtn) return;

        const isList = mode === 'list';
        grid.classList.toggle('list-view', isList);

        listBtn.classList.toggle('bg-blue', isList);
        listBtn.classList.toggle('text-on-blue', isList);
        listBtn.classList.toggle('bg-card', !isList);
        listBtn.classList.toggle('text-ink-muted', !isList);
        listBtn.setAttribute('aria-pressed', String(isList));

        gridBtn.classList.toggle('bg-blue', !isList);
        gridBtn.classList.toggle('text-on-blue', !isList);
        gridBtn.classList.toggle('bg-card', isList);
        gridBtn.classList.toggle('text-ink-muted', isList);
        gridBtn.setAttribute('aria-pressed', String(!isList));
    }

    function toggleBulkMode(forceState) {
        bulkMode = typeof forceState === 'boolean' ? forceState : !bulkMode;
        const bar = dom['bulk-actions-bar'];
        const btn = dom['bulk-mode-btn'];
        bar.classList.toggle('hidden', !bulkMode);
        bar.classList.toggle('flex', bulkMode);
        btn.classList.toggle('bg-blue', bulkMode);
        btn.classList.toggle('text-on-blue', bulkMode);
        btn.classList.toggle('bg-surface-muted', !bulkMode);
        btn.classList.toggle('text-ink', !bulkMode);
        btn.setAttribute('aria-pressed', String(bulkMode));
        if (!bulkMode) selectedVideos.clear();
        updateSelectedCount();
        renderLibrary();
    }

    function syncCardCheckboxes() {
        const grid = dom['video-grid'];
        if (!grid) return;
        grid.querySelectorAll('.video-card').forEach(card => {
            const box = card.querySelector('.checkbox-select');
            if (!box) return;
            const checked = selectedVideos.has(card.dataset.videoId);
            box.classList.toggle('checked', checked);
            box.innerHTML = checked ? '<i data-lucide="check" class="w-4 h-4"></i>' : '';
            if (checked) hydrateIcons(box);
        });
    }

    function toggleVideoSelection(videoId) {
        const willSelect = !selectedVideos.has(videoId);
        if (willSelect) selectedVideos.add(videoId);
        else selectedVideos.delete(videoId);
        updateSelectedCount();
        const card = dom['video-grid']?.querySelector(`.video-card[data-video-id="${CSS.escape(videoId)}"]`);
        const box = card?.querySelector('.checkbox-select');
        if (box) {
            box.classList.toggle('checked', willSelect);
            box.innerHTML = willSelect ? '<i data-lucide="check" class="w-4 h-4"></i>' : '';
            if (willSelect) hydrateIcons(box);
        }
    }

    function selectAllVideos() {
        getFilteredLibrary().forEach(v => selectedVideos.add(v.id));
        updateSelectedCount();
        syncCardCheckboxes();
    }

    function clearSelection() {
        selectedVideos.clear();
        updateSelectedCount();
        syncCardCheckboxes();
    }

    function updateSelectedCount() {
        if (dom['selected-count']) dom['selected-count'].textContent = String(selectedVideos.size);
    }

    async function moveSelectedCategory() {
        if (selectedVideos.size === 0) return;
        const catId = dom['bulk-move-cat-select'].value;
        if (!catId) return;
        library.forEach(v => {
            if (selectedVideos.has(v.id)) v.category = catId;
        });
        await syncAll();
        renderLibrary();
        showToast(`Moved ${selectedVideos.size} video(s)`, 'success');
    }

    async function addSelectedToPlaylist() {
        if (selectedVideos.size === 0) return;
        const pl = playlistMap.get(dom['bulk-add-pl-select'].value);
        if (!pl) {
            showToast('Create or choose a playlist first', 'warning');
            return;
        }
        const existing = new Set(pl.videos);
        let added = 0;
        selectedVideos.forEach(vid => {
            if (!existing.has(vid)) {
                pl.videos.push(vid);
                existing.add(vid);
                added++;
            }
        });
        await syncAll();
        renderPlaylists();
        showToast(`Added ${added} video(s) to "${pl.name}"`, 'success');
    }

    async function deleteSelected() {
        if (selectedVideos.size === 0) return;
        const confirmed = await showConfirmModal(`Delete ${selectedVideos.size} selected video(s)?`, {
            title: 'Delete Videos?',
            confirmText: 'Delete',
            cancelText: 'Keep',
            icon: 'trash-2',
            iconColor: 'red'
        });
        if (!confirmed) return;

        const count = selectedVideos.size;
        if (currentVideoId && selectedVideos.has(currentVideoId)) closePlayer();
        selectedVideos.forEach(id => clearResumePosition(id));
        library = library.filter(v => !selectedVideos.has(v.id));
        playlists.forEach(pl => { pl.videos = pl.videos.filter(vid => !selectedVideos.has(vid)); });
        selectedVideos.clear();
        rebuildIndexes();
        updateSelectedCount();
        await syncAll();
        renderLibrary();
        renderPlaylists();
        showToast(`Deleted ${count} video(s)`, 'info');
    }

    // ============================
    // CATEGORY MANAGEMENT MODAL
    // ============================
    function toggleCategoryModal(show) {
        const modal = dom['category-modal'];
        if (!modal) return;
        if (show) {
            modal.classList.add('active');
            renderCategoryList();
        } else {
            modal.classList.remove('active');
        }
    }

    function renderCategoryList() {
        const list = dom['category-list'];
        if (!list) return;
        const frag = document.createDocumentFragment();

        for (let i = 0; i < categories.length; i++) {
            const cat = categories[i];
            const isDefault = cat.id === 'uncategorized';
            const item = document.createElement('div');
            item.dataset.catId = cat.id;
            item.className = 'flex items-center gap-3 p-2.5 bg-surface-muted rounded-xl border-2 border-line-muted';
            item.innerHTML = `
                <input type="color" data-cat-color value="${escapeHtml(cat.color)}" class="w-8 h-8 rounded-lg border-2 border-line cursor-pointer shrink-0" ${isDefault ? 'disabled' : ''}>
                <input type="text" data-cat-name value="${escapeHtml(cat.name)}" class="flex-1 min-w-0 bg-transparent border-none outline-none font-heading font-bold text-sm ${isDefault ? 'text-ink-muted' : 'text-ink'}" ${isDefault ? 'disabled' : ''}>
                ${!isDefault ? `<button type="button" data-cat-del class="action-btn btn-delete" title="Delete Category" aria-label="Delete category"><i data-lucide="trash-2" class="w-4 h-4"></i></button>` : '<span class="text-[10px] font-heading font-bold text-ink-muted uppercase px-2">Default</span>'}
            `;
            frag.appendChild(item);
        }

        list.replaceChildren(frag);
        hydrateIcons(list);
    }

    async function addCategory() {
        const nameInp = dom['new-category-name'];
        const colorInp = dom['new-category-color'];
        const name = nameInp.value.trim();
        if (!name) {
            await showAlertModal('Please enter a category name.', { title: 'Missing Name', icon: 'alert-circle', iconColor: 'orange' });
            return;
        }
        const lower = name.toLowerCase();
        if (categories.some(c => c.name.toLowerCase() === lower)) {
            showToast('Category already exists', 'warning');
            return;
        }
        const id = (lower.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cat') + '-' + Date.now();
        const created = { id, name, color: colorInp.value };
        categories.push(created);
        categoryMap.set(id, created);
        saveCategories();
        renderCategoryList();
        populateCategoryDropdowns();
        nameInp.value = '';
    }

    async function deleteCategory(catId) {
        if (catId === 'uncategorized') return;
        let count = 0;
        for (let i = 0; i < library.length; i++) if (library[i].category === catId) count++;
        if (count > 0) {
            const ok = await showConfirmModal(`${count} video(s) use this category and will move to Uncategorized. Continue?`, {
                title: 'Move Videos?',
                confirmText: 'Move & Delete',
                cancelText: 'Cancel',
                icon: 'alert-triangle',
                iconColor: 'orange'
            });
            if (!ok) return;
            library.forEach(v => { if (v.category === catId) v.category = 'uncategorized'; });
            await syncAll();
        }
        categories = categories.filter(c => c.id !== catId);
        categoryMap.delete(catId);
        saveCategories();
        renderCategoryList();
        populateCategoryDropdowns();
        renderLibrary();
    }

    // ============================
    // PERSISTENT PLAYER HOST & VIEW ENGINE
    // ============================
    function positionFullPlayerStage() {
        if (playerMode !== 'full') return;
        const host = dom['persistent-player-host'];
        const slot = dom['player-stage-placeholder'];
        if (!host || !slot) return;
        const rect = slot.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        host.style.left = `${rect.left + window.scrollX}px`;
        host.style.top = `${rect.top + window.scrollY}px`;
        host.style.width = `${rect.width}px`;
        host.style.height = `${rect.height}px`;
    }

    function scheduleStageSync() {
        if (playerMode !== 'full' || stageRafId) return;
        stageRafId = requestAnimationFrame(() => {
            stageRafId = 0;
            positionFullPlayerStage();
        });
    }

    function ensureStageObserver() {
        if (stageObserver || typeof ResizeObserver === 'undefined' || !dom['player-stage-placeholder']) return;
        stageObserver = new ResizeObserver(scheduleStageSync);
        stageObserver.observe(dom['player-stage-placeholder']);
    }

    function setPlayerMode(nextMode) {
        playerMode = nextMode;
        const host = dom['persistent-player-host'];
        if (host) {
            host.dataset.mode = nextMode;
            if (nextMode !== 'full') {
                host.style.left = '';
                host.style.top = '';
                host.style.width = '';
                host.style.height = '';
            }
        }

        document.body.classList.toggle('has-bg-mini', nextMode === 'mini');
        document.body.classList.toggle('has-bg-audio', nextMode === 'audio');

        const showFullView = nextMode === 'full';
        dom['view-player']?.classList.toggle('active', showFullView);
        dom['view-library']?.classList.toggle('active', !showFullView);

        if (showFullView) {
            ensureStageObserver();
            // Align immediately and once more after layout frame
            positionFullPlayerStage();
            scheduleStageSync();
        } else {
            // Leaving full player clears theater mode cleanly
            dom['view-player']?.classList.remove('theater-mode');
            const theaterBtn = dom['theater-btn'];
            if (theaterBtn) {
                theaterBtn.classList.remove('bg-blue', 'text-on-blue');
                theaterBtn.classList.add('bg-card', 'text-ink');
                theaterBtn.setAttribute('aria-pressed', 'false');
            }
        }

        updateNowPlayingCardHighlight();
        syncDocumentTitle();
    }

    function syncDocumentTitle() {
        if (playerMode !== 'closed' && currentVideo && isCurrentlyPlaying) {
            document.title = `▶ ${currentVideo.title} — Video Library`;
        } else {
            document.title = BASE_TITLE;
        }
    }

    function exitPlayerToLibrary({ forceStop = false, preferredBgMode = null } = {}) {
        if (forceStop) {
            closePlayer();
            return;
        }

        if (preferredBgMode === 'mini' || preferredBgMode === 'audio') {
            if (!currentVideoId) {
                setPlayerMode('closed');
                return;
            }
            if (document.fullscreenElement || document.webkitFullscreenElement) {
                if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
                else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
            }
            setPlayerMode(preferredBgMode);
            showToast(
                preferredBgMode === 'audio' ? 'Playing audio in background' : 'Minimized to background player',
                'info'
            );
            return;
        }

        // Default "← Library" button behavior
        if (backgroundPlay && currentVideoId && isCurrentlyPlaying) {
            setPlayerMode(curtainOpen ? 'audio' : 'mini');
            showToast(
                curtainOpen ? 'Audio continues in background' : 'Video continues in mini-player',
                'info'
            );
        } else {
            closePlayer();
        }
    }

    function closePlayer() {
        if (currentVideoId && player && typeof player.getCurrentTime === 'function' && typeof player.getDuration === 'function') {
            try {
                saveResumePosition(currentVideoId, player.getCurrentTime(), player.getDuration(), { force: true });
            } catch (e) {}
        }
        stopSeekPoller();
        pendingPlayId = null;
        isCurrentlyPlaying = false;
        currentVideoId = null;
        currentVideo = null;
        toggleListeningCurtain(false);
        hideCuePauseBanner();
        dom['persistent-player-host']?.classList.remove('is-playing');
        if (player && typeof player.stopVideo === 'function') {
            try { player.stopVideo(); } catch (e) {}
        }
        if (document.fullscreenElement || document.webkitFullscreenElement) {
            if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
            else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        }
        setPlayerMode('closed');
        clearMediaSession();
    }

    function switchPlayerTab(tabId) {
        const qPane = dom['player-pane-queue'];
        const cPane = dom['player-pane-cues'];
        if (qPane) {
            qPane.classList.toggle('hidden', tabId !== 'queue');
            qPane.classList.toggle('flex', tabId === 'queue');
        }
        if (cPane) {
            cPane.classList.toggle('hidden', tabId !== 'cues');
            cPane.classList.toggle('flex', tabId === 'cues');
        }
        document.querySelectorAll('[data-player-tab]').forEach(btn => {
            const active = btn.dataset.playerTab === tabId;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-selected', String(active));
        });
    }

    function applyIframePolicy(target) {
        if (!target || typeof target.getIframe !== 'function') return;
        const iframe = target.getIframe();
        if (iframe) iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    }

    window.onYouTubeIframeAPIReady = function () {
        apiReady = true;
        if (pendingPlayId) {
            const nextId = pendingPlayId;
            const nextMode = pendingPlayMode || 'full';
            pendingPlayId = null;
            playVideo(nextId, { mode: nextMode, keepQueue: true });
        }
    };

    function playRandomVideo() {
        const pool = getFilteredLibrary();
        if (!pool.length) {
            showToast('No videos available in current filter', 'warning');
            return;
        }
        playVideo(pool[Math.floor(Math.random() * pool.length)].id);
    }

    function playActivePlaylist({ shuffle = false } = {}) {
        if (!activePlaylistId || activePlaylistId === '__favorites__') return;
        const pl = playlistMap.get(activePlaylistId);
        if (!pl || pl.videos.length === 0) {
            showToast('This playlist has no videos yet', 'warning');
            return;
        }
        const queue = pl.videos.map(id => videoMap.get(id)).filter(Boolean);
        if (!queue.length) return;
        if (shuffle) {
            for (let i = queue.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [queue[i], queue[j]] = [queue[j], queue[i]];
            }
        }
        currentQueue = queue;
        currentQueueIndex = 0;
        isPlayingFromPlaylist = true;
        playVideo(currentQueue[0].id, { keepQueue: true });
    }

    function playVideo(id, { keepQueue = false, mode = 'full' } = {}) {
        const video = videoMap.get(id);
        if (!video) return;

        // Save position of previous video before switching
        if (currentVideoId && currentVideoId !== id && player && typeof player.getCurrentTime === 'function' && typeof player.getDuration === 'function') {
            try {
                saveResumePosition(currentVideoId, player.getCurrentTime(), player.getDuration(), { force: true });
            } catch (e) {}
        }

        if (keepQueue && currentQueue.length > 0) {
            const idx = currentQueue.findIndex(v => v.id === id);
            if (idx !== -1) currentQueueIndex = idx;
        } else if (activePlaylistId && activePlaylistId !== '__favorites__') {
            const pl = playlistMap.get(activePlaylistId);
            if (pl && pl.videos.includes(id)) {
                currentQueue = pl.videos.map(vid => videoMap.get(vid)).filter(Boolean);
                currentQueueIndex = currentQueue.findIndex(v => v.id === id);
                isPlayingFromPlaylist = true;
            } else {
                currentQueue = getFilteredLibrary();
                currentQueueIndex = currentQueue.findIndex(v => v.id === id);
                isPlayingFromPlaylist = false;
            }
        } else {
            isPlayingFromPlaylist = false;
            currentQueue = getFilteredLibrary();
            currentQueueIndex = currentQueue.findIndex(v => v.id === id);
            if (currentQueueIndex === -1) {
                currentQueue = [video];
                currentQueueIndex = 0;
            }
        }

        currentVideoId = video.id;
        currentVideo = video;
        loopA = null;
        loopB = null;
        prevPollTime = video.startTime || 0;
        lastTriggeredCueId = null;
        lastSavedResumeSec = -1;
        lastFmtCur = '';
        lastFmtDur = '';
        lastSeekVal = -1;
        lastProgressPct = -1;
        hideCuePauseBanner();
        updateABUI();

        const cat = getCategory(video.category);
        updateActiveVideoTitleUI(video, cat);
        if (dom['player-video-date']) dom['player-video-date'].textContent = `Added ${new Date(video.added).toLocaleDateString()}`;
        if (dom['player-queue-pos']) dom['player-queue-pos'].textContent = `${Math.max(1, currentQueueIndex + 1)} / ${Math.max(1, currentQueue.length)}`;
        if (dom['video-notes-input']) dom['video-notes-input'].value = video.notes || '';
        updateResumeChip(video);

        updatePlayerFavBtn(video.favorite);
        updatePlayerNavButtons();
        updatePlayPauseBtn(false, true);
        updateLoopBtn();
        updateBgPlayBtn();
        updateSpeedBtns();
        updateAutoPauseBtnUI();
        renderBookmarks();
        renderRecommendations();

        if (dom['volSlider']) dom['volSlider'].value = playerVolume;
        if (dom['seekBar']) dom['seekBar'].value = 0;
        const startFmt = formatTime(video.startTime || 0);
        if (dom['curTime']) dom['curTime'].textContent = startFmt;
        if (dom['durTime']) dom['durTime'].textContent = '0:00';
        if (dom['curtain-time']) dom['curtain-time'].textContent = `${startFmt} / 0:00`;
        if (dom['mini-time-label']) dom['mini-time-label'].textContent = `${startFmt} / 0:00`;
        if (dom['audio-bar-meta']) dom['audio-bar-meta'].textContent = `${startFmt} / 0:00`;
        if (dom['mini-progress-fill']) dom['mini-progress-fill'].style.width = '0%';
        if (dom['audio-progress-fill']) dom['audio-progress-fill'].style.width = '0%';

        // Decide player display mode (keep existing mini/audio if explicitly passed)
        setPlayerMode(mode);
        syncMediaSession();

        const loadingEl = dom['player-loading-overlay'];
        if (!apiReady || typeof window.YT === 'undefined' || !window.YT.Player) {
            pendingPlayId = id;
            pendingPlayMode = mode;
            loadingEl?.classList.remove('hidden');
            loadingEl?.classList.add('flex');
            return;
        }
        loadingEl?.classList.add('hidden');
        loadingEl?.classList.remove('flex');

        video.playCount = (video.playCount || 0) + 1;
        video.lastPlayed = new Date().toISOString();
        scheduleSync(1500);

        const startSec = Math.max(0, Math.floor(video.startTime || 0));
        if (!player) {
            const pConfig = {
                height: '100%',
                width: '100%',
                videoId: id,
                playerVars: {
                    playsinline: 1,
                    autoplay: 1,
                    modestbranding: 1,
                    rel: 0,
                    start: startSec
                },
                events: {
                    onReady(e) {
                        applyIframePolicy(e.target);
                        e.target.setVolume(playerVolume);
                        if (playerMuted) e.target.mute();
                        if (typeof e.target.setPlaybackRate === 'function') {
                            e.target.setPlaybackRate(currentSpeed);
                        }
                    },
                    onStateChange: onPlayerStateChange,
                    onError(e) {
                        const code = e && e.data ? ` (Error ${e.data})` : '';
                        console.warn('YouTube Player error:', e && e.data);
                        showToast(`Video cannot be embedded${code} — try Copy Link`, 'warning');
                    }
                }
            };
            if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
                pConfig.playerVars.origin = window.location.origin;
            }
            player = new window.YT.Player('player', pConfig);
            applyIframePolicy(player);
        } else {
            player.loadVideoById({ videoId: id, startSeconds: startSec });
        }

        startSeekPoller();
        if (svBroadcasting) broadcastToStudentView({ seek: true });
    }

    function playVideoFromQueue(idx) {
        if (idx >= 0 && idx < currentQueue.length) {
            currentQueueIndex = idx;
            const targetMode = playerMode === 'closed' ? 'full' : playerMode;
            playVideo(currentQueue[currentQueueIndex].id, { keepQueue: true, mode: targetMode });
        }
    }

    function playPrevVideo() {
        if (currentQueueIndex > 0) {
            currentQueueIndex--;
            const targetMode = playerMode === 'closed' ? 'full' : playerMode;
            playVideo(currentQueue[currentQueueIndex].id, { keepQueue: true, mode: targetMode });
        }
    }

    function playNextVideo() {
        if (currentQueueIndex < currentQueue.length - 1) {
            currentQueueIndex++;
            const targetMode = playerMode === 'closed' ? 'full' : playerMode;
            playVideo(currentQueue[currentQueueIndex].id, { keepQueue: true, mode: targetMode });
        }
    }

    function onPlayerStateChange(event) {
        if (!window.YT || !window.YT.PlayerState) return;
        const st = event.data;
        if (st === window.YT.PlayerState.PLAYING) {
            isCurrentlyPlaying = true;
            dom['persistent-player-host']?.classList.add('is-playing');
            updatePlayPauseBtn(true);
            hideCuePauseBanner();
            if (player && typeof player.setPlaybackRate === 'function') {
                try { player.setPlaybackRate(currentSpeed); } catch (e) {}
            }
            updateNowPlayingCardHighlight();
            syncDocumentTitle();
            syncMediaSessionState('playing');
            startSeekPoller();
            if (svBroadcasting) broadcastToStudentView({ playing: true, seek: true });
        } else if (st === window.YT.PlayerState.PAUSED) {
            isCurrentlyPlaying = false;
            dom['persistent-player-host']?.classList.remove('is-playing');
            updatePlayPauseBtn(false);
            updateNowPlayingCardHighlight();
            syncDocumentTitle();
            syncMediaSessionState('paused');
            if (currentVideoId && player && typeof player.getCurrentTime === 'function' && typeof player.getDuration === 'function') {
                try { saveResumePosition(currentVideoId, player.getCurrentTime(), player.getDuration(), { force: true }); } catch (e) {}
            }
            if (svBroadcasting) broadcastToStudentView({ playing: false, seek: true });
        } else if (st === window.YT.PlayerState.ENDED) {
            isCurrentlyPlaying = false;
            dom['persistent-player-host']?.classList.remove('is-playing');
            updatePlayPauseBtn(false);
            clearResumePosition(currentVideoId);
            updateNowPlayingCardHighlight();
            syncDocumentTitle();
            syncMediaSessionState('paused');
            if (svBroadcasting) broadcastToStudentView({ playing: false });
            if (playerLoop && player) {
                player.seekTo(loopA !== null ? loopA : 0, true);
                player.playVideo();
            } else if (autoplayNext && currentQueueIndex < currentQueue.length - 1) {
                playNextVideo();
            }
        }
    }

    function updatePlayPauseBtn(playing, force = false) {
        if (!force && lastPlayIconState === playing) return;
        lastPlayIconState = playing;
        const iconName = playing ? 'pause' : 'play';
        const btnHtml = `<i data-lucide="${iconName}" class="w-4 h-4"></i>`;
        const miniHtml = `<i data-lucide="${iconName}" class="w-3.5 h-3.5"></i>`;

        if (dom['player-play-btn']) {
            dom['player-play-btn'].innerHTML = btnHtml;
            hydrateIcons(dom['player-play-btn']);
        }
        if (dom['curtain-play-btn']) {
            dom['curtain-play-btn'].innerHTML = `${btnHtml} ${playing ? 'Pause' : 'Play'}`;
            hydrateIcons(dom['curtain-play-btn']);
        }
        if (dom['mini-play-btn']) {
            dom['mini-play-btn'].innerHTML = miniHtml;
            hydrateIcons(dom['mini-play-btn']);
        }
        if (dom['audio-play-btn']) {
            dom['audio-play-btn'].innerHTML = btnHtml;
            hydrateIcons(dom['audio-play-btn']);
        }
    }

    function togglePlayPause() {
        if (!player || typeof player.getPlayerState !== 'function') return;
        const st = player.getPlayerState();
        if (window.YT && st === window.YT.PlayerState.PLAYING) {
            player.pauseVideo();
        } else {
            player.playVideo();
        }
    }

    function seekVideo(val) {
        if (!player || typeof player.getDuration !== 'function') return;
        const dur = player.getDuration();
        if (!dur) return;
        const target = dur * (Number(val) / 1000);
        lastTriggeredCueId = null;
        prevPollTime = target;
        player.seekTo(target, true);
    }

    function seekRelative(deltaSec) {
        if (!player || typeof player.getCurrentTime !== 'function') return;
        const cur = player.getCurrentTime() || 0;
        const dur = player.getDuration() || cur + Math.max(0, deltaSec);
        const next = Math.max(0, Math.min(dur, cur + deltaSec));
        if (deltaSec < 0) lastTriggeredCueId = null;
        prevPollTime = next;
        player.seekTo(next, true);
        hideCuePauseBanner();
    }

    function startSeekPoller() {
        stopSeekPoller();
        lastRenderedDur = 0;
        seekPoller = setInterval(() => {
            if (!player || playerMode === 'closed' || typeof player.getCurrentTime !== 'function' || typeof player.getDuration !== 'function') return;
            try {
                const cur = player.getCurrentTime() || 0;
                const dur = player.getDuration() || 0;
                const playing = window.YT && typeof player.getPlayerState === 'function' && player.getPlayerState() === window.YT.PlayerState.PLAYING;

                if (dur > 0) {
                    if (Math.abs(dur - lastRenderedDur) > 1) {
                        lastRenderedDur = dur;
                        renderBookmarks();
                        updateABRangeVisual(dur);
                    }
                    const seekVal = Math.round((cur / dur) * 1000);
                    if (seekVal !== lastSeekVal) {
                        lastSeekVal = seekVal;
                        if (dom['seekBar'] && document.activeElement !== dom['seekBar']) {
                            dom['seekBar'].value = seekVal;
                        }
                    }
                    const pct = Math.min(100, Math.max(0, Math.round((cur / dur) * 1000) / 10));
                    if (pct !== lastProgressPct) {
                        lastProgressPct = pct;
                        const w = `${pct}%`;
                        if (dom['mini-progress-fill']) dom['mini-progress-fill'].style.width = w;
                        if (dom['audio-progress-fill']) dom['audio-progress-fill'].style.width = w;
                    }
                    const fmtCur = formatTime(cur);
                    const fmtDur = formatTime(dur);
                    if (fmtCur !== lastFmtCur || fmtDur !== lastFmtDur) {
                        lastFmtCur = fmtCur;
                        lastFmtDur = fmtDur;
                        const combo = `${fmtCur} / ${fmtDur}`;
                        if (dom['curTime']) dom['curTime'].textContent = fmtCur;
                        if (dom['durTime']) dom['durTime'].textContent = fmtDur;
                        if (dom['curtain-time']) dom['curtain-time'].textContent = combo;
                        if (dom['bookmark-cur-time']) dom['bookmark-cur-time'].textContent = fmtCur;
                        if (dom['mini-time-label']) dom['mini-time-label'].textContent = combo;
                        if (dom['audio-bar-meta']) dom['audio-bar-meta'].textContent = combo;
                    }
                    if (playing && currentVideoId) {
                        saveResumePosition(currentVideoId, cur, dur);
                    }
                }

                // Enforce A-B Segment Loop
                if (playing && loopA !== null && loopB !== null && cur >= loopB) {
                    lastTriggeredCueId = null;
                    prevPollTime = loopA;
                    player.seekTo(loopA, true);
                    return;
                }

                // Enforce Auto-Pause at Timestamp Cues (O(1) cached currentVideo)
                if (playing && autoPauseCues && currentVideo && Array.isArray(currentVideo.bookmarks) && currentVideo.bookmarks.length > 0) {
                    const bms = currentVideo.bookmarks;
                    for (let i = 0; i < bms.length; i++) {
                        const bm = bms[i];
                        if (
                            bm.id !== lastTriggeredCueId &&
                            cur >= bm.time &&
                            cur - bm.time <= 1.2 &&
                            prevPollTime <= bm.time + 0.35
                        ) {
                            lastTriggeredCueId = bm.id;
                            player.pauseVideo();
                            showCuePauseBanner(bm);
                            break;
                        }
                    }
                }
                prevPollTime = cur;
            } catch (e) {}
        }, 250);
    }

    function stopSeekPoller() {
        if (seekPoller) {
            clearInterval(seekPoller);
            seekPoller = null;
        }
    }

    function setPlayerVolume(val) {
        playerVolume = Math.min(100, Math.max(0, parseInt(val, 10) || 0));
        writeLS('youtube_volume', String(playerVolume));
        if (player && typeof player.setVolume === 'function') player.setVolume(playerVolume);
        if (playerVolume > 0 && playerMuted) {
            playerMuted = false;
            if (player && typeof player.unMute === 'function') player.unMute();
            updateMuteBtn();
        }
    }

    function togglePlayerMute() {
        playerMuted = !playerMuted;
        if (player) {
            if (playerMuted && typeof player.mute === 'function') player.mute();
            else if (!playerMuted && typeof player.unMute === 'function') {
                player.unMute();
                player.setVolume(playerVolume);
            }
        }
        updateMuteBtn();
    }

    function updateMuteBtn(force = false) {
        if (!force && lastMuteIconState === playerMuted) return;
        lastMuteIconState = playerMuted;
        const iconName = playerMuted ? 'volume-x' : 'volume-2';
        const btnHtml = `<i data-lucide="${iconName}" class="w-4 h-4"></i>`;
        const miniHtml = `<i data-lucide="${iconName}" class="w-3.5 h-3.5"></i>`;

        if (dom['player-mute-btn']) {
            dom['player-mute-btn'].innerHTML = btnHtml;
            hydrateIcons(dom['player-mute-btn']);
        }
        if (dom['mini-mute-btn']) {
            dom['mini-mute-btn'].innerHTML = miniHtml;
            hydrateIcons(dom['mini-mute-btn']);
        }
        if (dom['audio-mute-btn']) {
            dom['audio-mute-btn'].innerHTML = miniHtml;
            hydrateIcons(dom['audio-mute-btn']);
        }
    }

    function setPlayerSpeed(rate) {
        currentSpeed = Number(rate) || 1;
        writeLS('youtube_speed', String(currentSpeed));
        if (player && typeof player.setPlaybackRate === 'function') {
            try { player.setPlaybackRate(currentSpeed); } catch (e) {}
        }
        updateSpeedBtns();
    }

    function updateSpeedBtns() {
        document.querySelectorAll('[data-speed]').forEach(btn => {
            btn.classList.toggle('active', Math.abs(parseFloat(btn.dataset.speed) - currentSpeed) < 0.01);
        });
    }

    function toggleBgPlay() {
        backgroundPlay = !backgroundPlay;
        writeLS(BG_PLAY_KEY, backgroundPlay ? 'true' : 'false');
        updateBgPlayBtn();
        showToast(backgroundPlay ? 'Background play ON when exiting' : 'Auto-stop ON when exiting', 'info');
    }

    function updateBgPlayBtn() {
        const btn = dom['player-bgplay-btn'];
        if (!btn) return;
        btn.classList.toggle('bg-green', backgroundPlay);
        btn.classList.toggle('text-on-green', backgroundPlay);
        btn.classList.toggle('bg-card', !backgroundPlay);
        btn.classList.toggle('text-ink', !backgroundPlay);
        btn.setAttribute('aria-pressed', String(backgroundPlay));
    }

    function togglePlayerLoop() {
        playerLoop = !playerLoop;
        updateLoopBtn();
        showToast(playerLoop ? 'Video loop ON' : 'Video loop OFF', 'info');
    }

    function updateLoopBtn() {
        const btn = dom['player-loop-btn'];
        if (!btn) return;
        btn.classList.toggle('bg-blue', playerLoop);
        btn.classList.toggle('text-on-blue', playerLoop);
        btn.classList.toggle('bg-card', !playerLoop);
        btn.classList.toggle('text-ink', !playerLoop);
        btn.setAttribute('aria-pressed', String(playerLoop));
    }

    function toggleAutoplayNext() {
        autoplayNext = !autoplayNext;
        writeLS('youtube_autoplay_next', autoplayNext ? 'true' : 'false');
        updateAutoplayNextBtn();
        showToast(autoplayNext ? 'Play Next Automatically ON' : 'Play Next Automatically OFF', 'info');
    }

    function updateAutoplayNextBtn() {
        const btn = dom['player-autoplay-btn'];
        if (!btn) return;
        btn.classList.toggle('bg-green', autoplayNext);
        btn.classList.toggle('text-on-green', autoplayNext);
        btn.classList.toggle('bg-card', !autoplayNext);
        btn.classList.toggle('text-ink', !autoplayNext);
        btn.setAttribute('aria-pressed', String(autoplayNext));
    }

    function updatePlayerFavBtn(isFavorite) {
        const btn = dom['player-fav-btn'];
        if (!btn) return;
        const fav = Boolean(isFavorite);
        btn.classList.toggle('bg-orange', fav);
        btn.classList.toggle('text-on-orange', fav);
        btn.classList.toggle('bg-card', !fav);
        btn.classList.toggle('text-orange-ink', !fav);
        btn.innerHTML = `<i data-lucide="star" class="w-4 h-4 ${fav ? 'fill-current' : ''}"></i>`;
        hydrateIcons(btn);
    }

    function togglePlayerFavorite() {
        if (!currentVideoId) return;
        toggleFavorite(currentVideoId);
    }

    function updatePlayerNavButtons() {
        const canPrev = currentQueueIndex > 0;
        const canNext = currentQueueIndex >= 0 && currentQueueIndex < currentQueue.length - 1;
        ['player-prev-btn', 'mini-prev-btn', 'audio-prev-btn'].forEach(k => {
            if (dom[k]) dom[k].disabled = !canPrev;
        });
        ['player-next-btn', 'mini-next-btn', 'audio-next-btn'].forEach(k => {
            if (dom[k]) dom[k].disabled = !canNext;
        });
    }

    function toggleTheaterMode() {
        const view = dom['view-player'];
        const btn = dom['theater-btn'];
        if (!view || !btn) return;
        const isTheater = view.classList.toggle('theater-mode');
        btn.classList.toggle('bg-blue', isTheater);
        btn.classList.toggle('text-on-blue', isTheater);
        btn.classList.toggle('bg-card', !isTheater);
        btn.classList.toggle('text-ink', !isTheater);
        btn.setAttribute('aria-pressed', String(isTheater));
        scheduleStageSync();
    }

    function togglePlayerFullscreen() {
        const wrap = dom['playerWrap'];
        if (!wrap) return;
        if (document.fullscreenElement || document.webkitFullscreenElement) {
            if (document.exitFullscreen) document.exitFullscreen();
            else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        } else {
            if (playerMode !== 'full' && currentVideoId) {
                setPlayerMode('full');
            }
            const view = dom['view-player'];
            const theaterBtn = dom['theater-btn'];
            if (view && view.classList.contains('theater-mode')) {
                view.classList.remove('theater-mode');
                theaterBtn?.classList.remove('bg-blue', 'text-on-blue');
                theaterBtn?.classList.add('bg-card', 'text-ink');
                theaterBtn?.setAttribute('aria-pressed', 'false');
            }
            if (wrap.requestFullscreen) wrap.requestFullscreen();
            else if (wrap.webkitRequestFullscreen) wrap.webkitRequestFullscreen();
        }
    }

    // ============================
    // MEDIA SESSION API (OS Background Controls)
    // ============================
    function syncMediaSession() {
        if (!('mediaSession' in navigator) || !currentVideo) return;
        try {
            navigator.mediaSession.metadata = new MediaMetadata({
                title: currentVideo.title,
                artist: getCategory(currentVideo.category).name,
                album: 'KlassKit Video Library',
                artwork: [
                    { src: `https://i.ytimg.com/vi/${encodeURIComponent(currentVideo.id)}/hqdefault.jpg`, sizes: '480x360', type: 'image/jpeg' }
                ]
            });
            navigator.mediaSession.setActionHandler('play', () => player?.playVideo?.());
            navigator.mediaSession.setActionHandler('pause', () => player?.pauseVideo?.());
            navigator.mediaSession.setActionHandler('previoustrack', playPrevVideo);
            navigator.mediaSession.setActionHandler('nexttrack', playNextVideo);
            navigator.mediaSession.setActionHandler('seekbackward', () => seekRelative(-5));
            navigator.mediaSession.setActionHandler('seekforward', () => seekRelative(5));
        } catch (e) {}
    }

    function syncMediaSessionState(state) {
        if (!('mediaSession' in navigator)) return;
        try { navigator.mediaSession.playbackState = state; } catch (e) {}
    }

    function clearMediaSession() {
        if (!('mediaSession' in navigator)) return;
        try {
            navigator.mediaSession.metadata = null;
            navigator.mediaSession.playbackState = 'none';
        } catch (e) {}
    }

    // ============================
    // A-B LOOP & BLIND LISTENING & CUES
    // ============================
    function setLoopPointA() {
        const t = player && typeof player.getCurrentTime === 'function' ? Math.max(0, player.getCurrentTime()) : 0;
        loopA = t;
        if (loopB !== null && loopB <= loopA + 0.5) loopB = null;
        updateABUI();
        showToast(`Repeat Start A: ${formatTime(loopA)}`, 'info');
    }

    function setLoopPointB() {
        const t = player && typeof player.getCurrentTime === 'function' ? Math.max(0, player.getCurrentTime()) : 0;
        if (loopA === null) loopA = 0;
        if (t <= loopA + 0.5) {
            showToast('Repeat End B must be after Start A', 'warning');
            return;
        }
        loopB = t;
        updateABUI();
        showToast(`Repeating ${formatTime(loopA)} - ${formatTime(loopB)}`, 'success');
    }

    function clearABLoop() {
        loopA = null;
        loopB = null;
        updateABUI();
    }

    function updateABRangeVisual(dur) {
        const bar = dom['ab-range-highlight'];
        if (!bar) return;
        if (loopA !== null && loopB !== null && dur > 0) {
            const leftPct = Math.max(0, Math.min(100, (loopA / dur) * 100));
            const widthPct = Math.max(0.5, Math.min(100 - leftPct, ((loopB - loopA) / dur) * 100));
            bar.style.left = `${leftPct}%`;
            bar.style.width = `${widthPct}%`;
            bar.classList.remove('hidden');
        } else {
            bar.classList.add('hidden');
        }
    }

    function updateABUI() {
        const aBtn = dom['ab-set-a-btn'];
        const bBtn = dom['ab-set-b-btn'];
        const clearBtn = dom['ab-clear-btn'];
        if (aBtn) {
            const hasA = loopA !== null;
            aBtn.classList.toggle('bg-orange', hasA);
            aBtn.classList.toggle('text-on-orange', hasA);
            aBtn.classList.toggle('bg-card', !hasA);
            aBtn.classList.toggle('text-ink', !hasA);
            aBtn.textContent = hasA ? `A ${formatTime(loopA)}` : 'A';
        }
        if (bBtn) {
            const hasB = loopB !== null;
            bBtn.classList.toggle('bg-pink', hasB);
            bBtn.classList.toggle('text-on-pink', hasB);
            bBtn.classList.toggle('bg-card', !hasB);
            bBtn.classList.toggle('text-ink', !hasB);
            bBtn.textContent = hasB ? `B ${formatTime(loopB)}` : 'B';
        }
        if (clearBtn) {
            const active = loopA !== null || loopB !== null;
            clearBtn.classList.toggle('hidden', !active);
            clearBtn.classList.toggle('inline-flex', active);
        }
        const dur = player && typeof player.getDuration === 'function' ? player.getDuration() : 0;
        updateABRangeVisual(dur);
    }

    function toggleListeningCurtain(forceState) {
        curtainOpen = typeof forceState === 'boolean' ? forceState : !curtainOpen;
        const curtain = dom['listening-curtain'];
        const btn = dom['player-curtain-btn'];
        if (curtain) {
            curtain.classList.toggle('hidden', !curtainOpen);
            curtain.classList.toggle('flex', curtainOpen);
        }
        if (btn) {
            btn.classList.toggle('bg-blue', curtainOpen);
            btn.classList.toggle('text-on-blue', curtainOpen);
            btn.classList.toggle('bg-card', !curtainOpen);
            btn.classList.toggle('text-ink', !curtainOpen);
            btn.setAttribute('aria-pressed', String(curtainOpen));
        }
    }

    function showCuePauseBanner(cue) {
        const banner = dom['cue-pause-banner'];
        if (!banner || !cue) return;
        dom['cue-banner-time'].textContent = formatTime(cue.time);
        dom['cue-banner-text'].textContent = cue.label;
        banner.classList.remove('hidden');
        banner.classList.add('flex');
    }

    function hideCuePauseBanner() {
        const banner = dom['cue-pause-banner'];
        if (!banner) return;
        banner.classList.add('hidden');
        banner.classList.remove('flex');
    }

    function updateAutoPauseBtnUI() {
        const btn = dom['autopause-cues-btn'];
        const label = dom['autopause-state-label'];
        if (!btn || !label) return;
        btn.setAttribute('aria-pressed', String(autoPauseCues));
        btn.classList.toggle('border-orange', autoPauseCues);
        btn.classList.toggle('bg-orange/15', autoPauseCues);
        label.textContent = autoPauseCues ? 'ON' : 'OFF';
        label.classList.toggle('text-orange-ink', autoPauseCues);
        label.classList.toggle('text-ink-muted', !autoPauseCues);
    }

    function renderBookmarks() {
        const list = dom['bookmarks-list'];
        const markers = dom['seek-bookmark-markers'];
        const pill = dom['cues-count-pill'];
        const bookmarks = currentVideo && Array.isArray(currentVideo.bookmarks) ? currentVideo.bookmarks : [];

        if (pill) pill.textContent = String(bookmarks.length);

        if (markers) {
            const dur = player && typeof player.getDuration === 'function' ? player.getDuration() : 0;
            if (dur > 0 && bookmarks.length > 0) {
                const dotFrag = document.createDocumentFragment();
                for (let i = 0; i < bookmarks.length; i++) {
                    const bm = bookmarks[i];
                    const pct = Math.max(0, Math.min(100, (bm.time / dur) * 100));
                    const dot = document.createElement('button');
                    dot.type = 'button';
                    dot.className = 'seek-bm-dot';
                    dot.dataset.bmId = bm.id;
                    dot.style.left = `${pct}%`;
                    dot.title = `${formatTime(bm.time)} — ${bm.label}`;
                    dotFrag.appendChild(dot);
                }
                markers.replaceChildren(dotFrag);
            } else {
                markers.innerHTML = '';
            }
        }

        if (!list) return;
        if (bookmarks.length === 0) {
            list.innerHTML = `<p class="text-[11px] font-bold text-ink-muted text-center py-3">No lesson cues yet. Mark important moments above!</p>`;
            return;
        }

        const frag = document.createDocumentFragment();
        for (let i = 0; i < bookmarks.length; i++) {
            const bm = bookmarks[i];
            const row = document.createElement('div');
            row.dataset.bmId = bm.id;
            row.className = 'flex items-center gap-2 p-2 rounded-xl border-2 border-line-muted bg-card hover:border-blue transition-colors';
            row.innerHTML = `
                <button type="button" data-bm-jump class="px-2 py-1 rounded-lg bg-pink/15 text-pink-ink border border-pink/40 font-mono text-[11px] font-bold shrink-0 hover:bg-pink hover:text-on-pink transition-colors tabular-nums">${escapeHtml(formatTime(bm.time))}</button>
                <button type="button" data-bm-jump class="flex-1 min-w-0 text-left text-xs font-bold text-ink truncate">${escapeHtml(bm.label)}</button>
                <button type="button" data-bm-del class="p-1 text-ink-muted hover:text-pink-ink transition-colors shrink-0" title="Remove cue" aria-label="Remove cue">
                    <i data-lucide="x" class="w-3.5 h-3.5"></i>
                </button>
            `;
            frag.appendChild(row);
        }
        list.replaceChildren(frag);
        hydrateIcons(list);
    }

    function jumpToBookmark(bm) {
        if (!bm || !player || typeof player.seekTo !== 'function') return;
        lastTriggeredCueId = bm.id;
        prevPollTime = bm.time;
        hideCuePauseBanner();
        player.seekTo(bm.time, true);
        if (typeof player.playVideo === 'function') player.playVideo();
    }

    function addBookmarkAtCurrentTime() {
        if (!currentVideo) return;
        const sec = player && typeof player.getCurrentTime === 'function' ? Math.max(0, Math.floor(player.getCurrentTime())) : (currentVideo.startTime || 0);
        const noteInp = dom['bookmark-note-input'];
        const label = noteInp.value.trim() || `Cue at ${formatTime(sec)}`;
        currentVideo.bookmarks.push({
            id: 'bm_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
            time: sec,
            label
        });
        currentVideo.bookmarks.sort((a, b) => a.time - b.time);
        noteInp.value = '';
        renderBookmarks();
        updateLibraryStats();
        scheduleSync();
        showToast(`Marked ${formatTime(sec)}`, 'success');
    }

    function renderRecommendations() {
        const list = dom['recommendations-list'];
        const titleEl = dom['recommendations-title'];
        const countEl = dom['recommendations-count'];
        if (!list) return;

        const curVideo = currentQueue[currentQueueIndex];
        if (!curVideo) return;

        let items = [];
        let isQueueMode = false;

        if (currentQueue.length > 1) {
            isQueueMode = true;
            titleEl.innerHTML = '<i data-lucide="list-video" class="w-4 h-4 text-orange-ink"></i><span>Playing Queue</span>';
            items = currentQueue.map((v, idx) => ({ video: v, index: idx }));
            countEl.textContent = String(items.length);
        } else if (isPlayingFromPlaylist) {
            titleEl.innerHTML = '<i data-lucide="list-video" class="w-4 h-4 text-orange-ink"></i><span>Playlist</span>';
            countEl.textContent = '1';
            list.innerHTML = `
                <div class="flex flex-col items-center justify-center p-6 text-center opacity-75">
                    <i data-lucide="check-circle" class="w-7 h-7 text-green-ink mb-2"></i>
                    <p class="text-xs font-bold text-ink-muted">Single video in playlist</p>
                </div>
            `;
            hydrateIcons(titleEl);
            hydrateIcons(list);
            return;
        } else {
            titleEl.innerHTML = '<i data-lucide="sparkles" class="w-4 h-4 text-orange-ink"></i><span>Suggested Next</span>';
            const sameCat = [];
            const otherCat = [];
            for (let i = 0; i < library.length; i++) {
                const v = library[i];
                if (v.id === curVideo.id) continue;
                if (v.category === curVideo.category) sameCat.push(v);
                else otherCat.push(v);
                if (sameCat.length >= 12) break;
            }
            items = sameCat.concat(otherCat).slice(0, 12).map(v => ({ video: v, index: -1 }));
            countEl.textContent = String(items.length);
        }
        hydrateIcons(titleEl);

        if (items.length === 0) {
            list.innerHTML = `
                <div class="flex flex-col items-center justify-center p-6 text-center opacity-70">
                    <i data-lucide="video-off" class="w-7 h-7 text-ink-muted mb-2"></i>
                    <p class="text-xs font-bold text-ink-muted">No other videos in library</p>
                </div>
            `;
            hydrateIcons(list);
            return;
        }

        const frag = document.createDocumentFragment();
        for (let i = 0; i < items.length; i++) {
            const entry = items[i];
            const v = entry.video;
            const isCurrent = isQueueMode && entry.index === currentQueueIndex;
            const cat = getCategory(v.category);
            const card = document.createElement('button');
            card.type = 'button';
            card.dataset.recIndex = String(entry.index);
            card.dataset.recId = v.id;
            card.className = `w-full text-left flex items-center gap-2.5 p-2 rounded-xl border-2 transition-all cursor-pointer ${
                isCurrent
                    ? 'border-blue bg-blue/10 shadow-hard-sm'
                    : 'border-line-muted bg-canvas hover:border-blue'
            }`;
            card.innerHTML = `
                <img class="w-20 aspect-video rounded-lg object-cover border border-line/40 shrink-0 bg-oled" src="https://i.ytimg.com/vi/${encodeURIComponent(v.id)}/mqdefault.jpg" alt="${escapeHtml(v.title)}" loading="lazy" />
                <div class="flex-1 min-w-0">
                    <h4 class="font-heading text-xs font-bold truncate ${isCurrent ? 'text-blue-ink' : 'text-ink'}">${escapeHtml(v.title)}</h4>
                    <span class="category-badge text-[9px] px-1.5 py-0.5 mt-1 inline-block" style="background-color: ${escapeHtml(cat.color)}">${escapeHtml(cat.name)}</span>
                </div>
            `;
            frag.appendChild(card);
        }
        list.replaceChildren(frag);
    }

    // ============================
    // MODAL CLOSE DISPATCHER
    // ============================
    const MODAL_CLOSERS = {
        'add-modal': () => toggleAddModal(false),
        'category-modal': () => toggleCategoryModal(false),
        'edit-modal': () => toggleEditModal(false),
        'playlist-modal': () => togglePlaylistModal(false),
        'video-playlists-modal': () => toggleVideoPlaylistsModal(false)
    };

    function closeModalElement(modal) {
        if (!modal) return;
        const fn = MODAL_CLOSERS[modal.id];
        if (fn) fn();
        else modal.classList.remove('active');
    }

    // ============================
    // INIT & EVENT WIRING
    // ============================
    async function init() {
        try {
            if (typeof window.requireAuth === 'function') {
                await window.requireAuth();
            }
            updateSyncStatus('Saved', 'cloud');

            const rawLib = (typeof window.loadProgress === 'function' ? await window.loadProgress(TOOL_KEY) : null) || [];
            library = (Array.isArray(rawLib) ? rawLib : []).map(normalizeVideo).filter(Boolean);

            const savedCats = typeof window.loadProgress === 'function' ? await window.loadProgress(CATEGORIES_KEY) : null;
            if (Array.isArray(savedCats) && savedCats.length > 0) {
                categories = savedCats.filter(c => c && c.id && c.name);
                if (!categories.some(c => c.id === 'uncategorized')) {
                    categories.unshift({ id: 'uncategorized', name: 'Uncategorized', color: '#94a3b8' });
                }
            }

            const rawPls = (typeof window.loadProgress === 'function' ? await window.loadProgress(PLAYLISTS_KEY) : null) || [];
            playlists = (Array.isArray(rawPls) ? rawPls : []).map(normalizePlaylist).filter(Boolean);

            rebuildIndexes();

            if (dom['sort-select']) dom['sort-select'].value = currentSort;
            setViewMode(currentView);
            populateCategoryDropdowns();
            renderPlaylists();
            renderLibrary();
            updateAutoplayNextBtn();
            updateBgPlayBtn();
            hydrateIcons(document);
        } catch (err) {
            console.error('Init Error:', err);
            updateSyncStatus('Local Only', 'cloud-off');
        }
    }

    function bindEvents() {
        // Inject YouTube IFrame API dynamically in browser
        if (typeof document !== 'undefined' && document.getElementsByTagName('script')[0]) {
            const tag = document.createElement('script');
            tag.src = 'https://www.youtube.com/iframe_api';
            tag.onerror = () => {
                apiReady = false;
                showToast('Could not connect to YouTube — check your internet', 'warning');
            };
            const first = document.getElementsByTagName('script')[0];
            first.parentNode.insertBefore(tag, first);
        }

        // Theme, Backup, Shortcuts
        dom['theme-btn'].addEventListener('click', () => {
            const isDark = document.documentElement.classList.toggle('dark');
            writeLS('theme_youtube', isDark ? 'dark' : 'light');
            writeLS('klasskit-theme', isDark ? 'dark' : 'light');
        });
        dom['export-backup-btn'].addEventListener('click', exportLibraryBackup);
        dom['shortcuts-btn'].addEventListener('click', () => dom['shortcuts-modal'].classList.add('active'));
        dom['shortcuts-modal-close'].addEventListener('click', () => dom['shortcuts-modal'].classList.remove('active'));

        // Library Toolbar & Sidebar
        dom['add-video-btn'].addEventListener('click', () => toggleAddModal(true));
        dom['new-playlist-btn'].addEventListener('click', () => togglePlaylistModal(true));
        dom['mobile-playlists-btn'].addEventListener('click', () => togglePlaylistsSidebar(true));
        dom['sidebar-backdrop'].addEventListener('click', () => togglePlaylistsSidebar(false));

        dom['search-input'].addEventListener('input', (e) => {
            searchQuery = e.target.value;
            dom['clear-search-btn'].classList.toggle('hidden', !searchQuery);
            renderLibrary();
        });
        dom['clear-search-btn'].addEventListener('click', () => {
            const inp = dom['search-input'];
            inp.value = '';
            inp.focus();
            searchQuery = '';
            dom['clear-search-btn'].classList.add('hidden');
            renderLibrary();
        });
        dom['category-filter'].addEventListener('change', (e) => {
            currentFilter = e.target.value;
            renderLibrary();
        });
        dom['favorites-filter-btn'].addEventListener('click', toggleFavoritesFilter);
        dom['manage-categories-btn'].addEventListener('click', () => toggleCategoryModal(true));
        dom['sort-select'].addEventListener('change', (e) => {
            currentSort = e.target.value;
            writeLS('youtube_sort', currentSort);
            renderLibrary();
        });
        dom['view-grid-btn'].addEventListener('click', () => setViewMode('grid'));
        dom['view-list-btn'].addEventListener('click', () => setViewMode('list'));
        dom['bulk-mode-btn'].addEventListener('click', () => toggleBulkMode());
        dom['random-video-btn'].addEventListener('click', playRandomVideo);

        // Delegated Video Grid Interactions
        dom['video-grid'].addEventListener('click', (e) => {
            const emptyBtn = e.target.closest('[data-empty-action]');
            if (emptyBtn) {
                if (emptyBtn.dataset.emptyAction === 'add') toggleAddModal(true);
                else resetAllFilters();
                return;
            }
            const card = e.target.closest('.video-card');
            if (!card) return;
            const id = card.dataset.videoId;
            if (!id) return;

            const actionEl = e.target.closest('[data-action]');
            if (actionEl) {
                e.stopPropagation();
                const action = actionEl.dataset.action;
                if (action === 'select') toggleVideoSelection(id);
                else if (action === 'bg-play') {
                    playVideo(id, { mode: 'audio' });
                    showToast('Playing in background audio bar', 'info');
                }
                else if (action === 'fav') toggleFavorite(id);
                else if (action === 'playlists') openVideoPlaylistsModal(id);
                else if (action === 'edit') openEditModal(id);
                else if (action === 'delete') deleteVideo(id);
                return;
            }
            if (bulkMode) toggleVideoSelection(id);
            else playVideo(id, { mode: 'full' });
        });

        // Delegated Playlists Sidebar Interactions
        dom['playlists-list'].addEventListener('click', (e) => {
            const editBtn = e.target.closest('[data-pl-edit]');
            if (editBtn) {
                e.stopPropagation();
                togglePlaylistModal(true, editBtn.dataset.plEdit);
                return;
            }
            const delBtn = e.target.closest('[data-pl-del]');
            if (delBtn) {
                e.stopPropagation();
                deletePlaylist(delBtn.dataset.plDel);
                return;
            }
            const row = e.target.closest('[data-pl-select]');
            if (row) {
                const raw = row.dataset.plSelect;
                selectPlaylist(raw === '__all__' ? null : raw);
            }
        });

        // Delegated Bookmarks List & Timeline Dots
        dom['bookmarks-list'].addEventListener('click', (e) => {
            const row = e.target.closest('[data-bm-id]');
            if (!row || !currentVideo) return;
            const bmId = row.dataset.bmId;
            if (e.target.closest('[data-bm-del]')) {
                currentVideo.bookmarks = currentVideo.bookmarks.filter(x => x.id !== bmId);
                renderBookmarks();
                updateLibraryStats();
                scheduleSync();
            } else if (e.target.closest('[data-bm-jump]')) {
                jumpToBookmark(currentVideo.bookmarks.find(x => x.id === bmId));
            }
        });
        dom['seek-bookmark-markers'].addEventListener('click', (e) => {
            const dot = e.target.closest('.seek-bm-dot');
            if (!dot || !currentVideo) return;
            e.stopPropagation();
            jumpToBookmark(currentVideo.bookmarks.find(x => x.id === dot.dataset.bmId));
        });

        // Delegated Recommendations / Queue List
        dom['recommendations-list'].addEventListener('click', (e) => {
            const btn = e.target.closest('[data-rec-id]');
            if (!btn) return;
            const idx = parseInt(btn.dataset.recIndex, 10);
            if (idx >= 0) {
                playVideoFromQueue(idx);
            } else {
                currentQueue = [];
                playVideo(btn.dataset.recId, { mode: playerMode === 'closed' ? 'full' : playerMode });
            }
        });

        // Delegated Category List
        dom['category-list'].addEventListener('change', (e) => {
            const row = e.target.closest('[data-cat-id]');
            const cat = row ? categoryMap.get(row.dataset.catId) : null;
            if (!cat || cat.id === 'uncategorized') return;
            if (e.target.matches('[data-cat-color]')) {
                cat.color = e.target.value;
                saveCategories();
                renderLibrary();
            } else if (e.target.matches('[data-cat-name]')) {
                const next = e.target.value.trim();
                if (next) {
                    cat.name = next;
                    saveCategories();
                    populateCategoryDropdowns();
                    renderLibrary();
                }
            }
        });
        dom['category-list'].addEventListener('click', (e) => {
            const delBtn = e.target.closest('[data-cat-del]');
            const row = delBtn?.closest('[data-cat-id]');
            if (row) deleteCategory(row.dataset.catId);
        });

        // Delegated Assign Video to Playlists Modal
        dom['video-playlists-list'].addEventListener('click', (e) => {
            if (e.target.closest('[data-empty-create-pl]')) {
                toggleVideoPlaylistsModal(false);
                togglePlaylistModal(true);
            }
        });
        dom['video-playlists-list'].addEventListener('change', (e) => {
            const cb = e.target.closest('[data-assign-pl]');
            if (cb) toggleVideoInPlaylist(cb.dataset.assignPl, cb.checked);
        });

        // Bulk Actions Bar
        dom['bulk-select-all-btn'].addEventListener('click', selectAllVideos);
        dom['bulk-clear-btn'].addEventListener('click', clearSelection);
        dom['bulk-move-cat-btn'].addEventListener('click', moveSelectedCategory);
        dom['bulk-add-pl-btn'].addEventListener('click', addSelectedToPlaylist);
        dom['bulk-delete-btn'].addEventListener('click', deleteSelected);

        // Active Playlist Banner
        dom['playlist-play-all-btn'].addEventListener('click', () => playActivePlaylist({ shuffle: false }));
        dom['playlist-shuffle-btn'].addEventListener('click', () => playActivePlaylist({ shuffle: true }));

        // Bulk Import Modal
        const ytBulkModal = window.KlassKitBulkImport ? window.KlassKitBulkImport.create({
            id: 'yt-bulk-import-overlay',
            title: 'Paste Video Links',
            subtitle: 'YouTube classroom links — copy AI template or paste links below',
            accentColor: 'pink',
            unitLabel: 'video',
            unitLabelPlural: 'videos',
            confirmText: 'Add Videos',
            guideItems: [
                { label: 'Link Only', syntax: 'https://youtu.be/dQw4w9WgXcQ', color: 'pink', desc: 'Auto-extracts video ID and start time.' },
                { label: 'With Title & Category', syntax: 'Link | Lesson Intro | Grammar', color: 'blue', desc: 'Optional custom title and category separated by |.' },
                { label: 'Comments', syntax: '// or # Listening Unit', color: 'orange', desc: 'Lines starting with // or # are ignored.' }
            ],
            tips: [
                '<strong>Timestamps:</strong> Include <code>?t=45</code> or <code>&amp;t=1m30s</code> in any link to start playback at that exact moment.',
                '<strong>No Duplicates:</strong> Videos already in your library are skipped automatically.'
            ],
            placeholder: 'https://youtu.be/VIDEO_ID_1 | Past Simple Song | Grammar\nhttps://www.youtube.com/watch?v=VIDEO_ID_2?t=30 | Phonics Chant | Listening',
            template: `// ============================================================
//  KLASSKIT VIDEO LIBRARY (YOUTUBE) TEMPLATE
//  Adds distraction-free YouTube videos to your KlassKit Video Library.
//  Lines starting with // or single # are ignored comments.
// ============================================================
//
// Format (one video per line):
// YouTube_Link | Custom Title | Category Name
// - Custom Title and Category Name are both optional.
// - Supports ?t= seconds in links (e.g. ?t=15) for exact start timestamps.

https://youtu.be/dQw4w9WgXcQ?t=15 | Sample Warm-Up Song | Listening
https://www.youtube.com/watch?v=M7lc1UVf-VE | Classroom Demo Clip | Speaking`,
            sample: 'https://youtu.be/dQw4w9WgXcQ?t=15 | Sample Warm-Up Song | Listening\nhttps://www.youtube.com/watch?v=M7lc1UVf-VE | Classroom Demo Clip | Speaking',
            options: [
                { id: 'addToActivePlaylist', label: 'Add imported videos to active playlist (if selected)', defaultChecked: true }
            ],
            onCopyTemplate: () => showToast('Template copied — paste into any AI or editor!', 'success'),
            parse(rawText) {
                const lines = String(rawText || '').replace(/\r\n/g, '\n').split('\n').map(l => l.trim()).filter(Boolean);
                const items = [];
                const badges = [];
                const warnings = [];
                const seenIds = new Set(videoMap.keys());

                for (let idx = 0; idx < lines.length; idx++) {
                    const line = lines[idx];
                    if (line.startsWith('#') || line.startsWith('//')) continue;
                    const parts = line.split('|').map(s => s.trim());
                    const { id, startTime } = extractVideoInfo(parts[0]);
                    if (!id) {
                        warnings.push(`Line ${idx + 1}: invalid YouTube link or video ID`);
                        continue;
                    }
                    if (seenIds.has(id)) {
                        warnings.push(`Line ${idx + 1}: "${id}" already in library (skipped)`);
                        continue;
                    }
                    seenIds.add(id);
                    const title = parts[1] || `Untitled Video (${id})`;
                    const categoryName = parts[2] || '';
                    items.push({ id, title, categoryName, startTime });
                    badges.push({
                        tag: startTime > 0 ? formatTime(startTime) : `#${items.length}`,
                        label: categoryName ? `${title} (${categoryName})` : title,
                        tone: 'pink'
                    });
                }
                return { items, warnings, badges };
            },
            async onImport(result, opts) {
                const entries = result.items || [];
                if (!entries.length) return false;
                const activePl = (opts && opts.addToActivePlaylist && activePlaylistId && activePlaylistId !== '__favorites__')
                    ? playlistMap.get(activePlaylistId)
                    : null;

                for (let i = 0; i < entries.length; i++) {
                    const entry = entries[i];
                    const cat = getOrCreateCategory(entry.categoryName);
                    const v = normalizeVideo({
                        id: entry.id,
                        title: entry.title,
                        category: cat.id,
                        startTime: entry.startTime,
                        added: new Date().toISOString()
                    });
                    library.unshift(v);
                    videoMap.set(v.id, v);
                    if (activePl && !activePl.videos.includes(v.id)) {
                        activePl.videos.push(v.id);
                    }
                }

                await syncAll();
                renderLibrary();
                renderPlaylists();
                showToast(`Added ${entries.length} video(s)!`, 'success');
                return true;
            }
        }) : null;
        dom['bulk-import-btn'].addEventListener('click', () => ytBulkModal?.open());

        // Player View Controls & Exit/Background Actions
        dom['back-to-library-btn'].addEventListener('click', () => exitPlayerToLibrary());
        dom['minimize-player-btn'].addEventListener('click', () => exitPlayerToLibrary({ preferredBgMode: curtainOpen ? 'audio' : 'mini' }));
        dom['close-player-btn'].addEventListener('click', () => closePlayer());

        // Mini-player & Background Audio Bar Controls
        dom['mini-to-audio-btn'].addEventListener('click', () => setPlayerMode('audio'));
        dom['mini-expand-btn'].addEventListener('click', () => setPlayerMode('full'));
        dom['mini-close-btn'].addEventListener('click', () => closePlayer());
        dom['mini-prev-btn'].addEventListener('click', playPrevVideo);
        dom['mini-play-btn'].addEventListener('click', togglePlayPause);
        dom['mini-next-btn'].addEventListener('click', playNextVideo);
        dom['mini-mute-btn'].addEventListener('click', togglePlayerMute);

        dom['audio-title-expand-btn'].addEventListener('click', () => setPlayerMode('full'));
        dom['audio-to-mini-btn'].addEventListener('click', () => setPlayerMode('mini'));
        dom['audio-expand-btn'].addEventListener('click', () => setPlayerMode('full'));
        dom['audio-close-btn'].addEventListener('click', () => closePlayer());
        dom['audio-prev-btn'].addEventListener('click', playPrevVideo);
        dom['audio-back5-btn'].addEventListener('click', () => seekRelative(-5));
        dom['audio-play-btn'].addEventListener('click', togglePlayPause);
        dom['audio-fwd5-btn'].addEventListener('click', () => seekRelative(5));
        dom['audio-next-btn'].addEventListener('click', playNextVideo);
        dom['audio-mute-btn'].addEventListener('click', togglePlayerMute);

        // Resume saved position chip
        dom['resume-position-btn'].addEventListener('click', () => {
            const t = Number(dom['resume-position-btn'].dataset.resumeTime) || 0;
            if (t > 0 && player && typeof player.seekTo === 'function') {
                prevPollTime = t;
                player.seekTo(t, true);
                player.playVideo?.();
                dom['resume-position-btn'].classList.add('hidden');
            }
        });

        dom['player-copy-link-btn'].addEventListener('click', async () => {
            if (!currentVideoId) return;
            const cur = player && typeof player.getCurrentTime === 'function' ? Math.floor(player.getCurrentTime()) : 0;
            const url = cur > 5 ? `https://youtu.be/${currentVideoId}?t=${cur}` : `https://youtu.be/${currentVideoId}`;
            try {
                await navigator.clipboard.writeText(url);
                showToast(cur > 5 ? `Copied link at ${formatTime(cur)}` : 'Copied YouTube link', 'success');
            } catch (e) {
                showToast(url, 'info');
            }
        });
        dom['player-edit-video-btn'].addEventListener('click', () => {
            if (currentVideoId) openEditModal(currentVideoId);
        });

        dom['seekBar'].addEventListener('input', (e) => seekVideo(e.target.value));
        dom['volSlider'].addEventListener('input', (e) => setPlayerVolume(e.target.value));
        dom['player-prev-btn'].addEventListener('click', playPrevVideo);
        dom['player-back5-btn'].addEventListener('click', () => seekRelative(-5));
        dom['player-play-btn'].addEventListener('click', togglePlayPause);
        dom['player-fwd5-btn'].addEventListener('click', () => seekRelative(5));
        dom['player-next-btn'].addEventListener('click', playNextVideo);
        dom['player-mute-btn'].addEventListener('click', togglePlayerMute);
        document.querySelectorAll('[data-speed]').forEach(btn => {
            btn.addEventListener('click', () => setPlayerSpeed(parseFloat(btn.dataset.speed)));
        });

        dom['ab-set-a-btn'].addEventListener('click', setLoopPointA);
        dom['ab-set-b-btn'].addEventListener('click', setLoopPointB);
        dom['ab-clear-btn'].addEventListener('click', clearABLoop);
        dom['player-bgplay-btn'].addEventListener('click', toggleBgPlay);
        dom['player-curtain-btn'].addEventListener('click', () => toggleListeningCurtain());
        dom['curtain-play-btn'].addEventListener('click', togglePlayPause);
        dom['curtain-back5-btn'].addEventListener('click', () => seekRelative(-5));
        dom['curtain-reveal-btn'].addEventListener('click', () => toggleListeningCurtain(false));

        dom['cue-replay5-btn'].addEventListener('click', () => {
            seekRelative(-5);
            player?.playVideo?.();
        });
        dom['cue-continue-btn'].addEventListener('click', () => {
            hideCuePauseBanner();
            player?.playVideo?.();
        });

        dom['player-loop-btn'].addEventListener('click', togglePlayerLoop);
        dom['player-autoplay-btn'].addEventListener('click', toggleAutoplayNext);
        dom['player-fav-btn'].addEventListener('click', togglePlayerFavorite);
        dom['theater-btn'].addEventListener('click', toggleTheaterMode);
        dom['fullscreen-btn'].addEventListener('click', togglePlayerFullscreen);

        // Right-panel Tabs, Cues, & Notes
        document.querySelectorAll('[data-player-tab]').forEach(btn => {
            btn.addEventListener('click', () => switchPlayerTab(btn.dataset.playerTab));
        });
        dom['add-bookmark-btn'].addEventListener('click', addBookmarkAtCurrentTime);
        dom['bookmark-note-input'].addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                addBookmarkAtCurrentTime();
            }
        });
        dom['autopause-cues-btn'].addEventListener('click', () => {
            autoPauseCues = !autoPauseCues;
            writeLS('youtube_autopause_cues', String(autoPauseCues));
            updateAutoPauseBtnUI();
            showToast(autoPauseCues ? 'Auto-Pause at Cues ON' : 'Auto-Pause at Cues OFF', 'info');
        });
        dom['video-notes-input'].addEventListener('input', (e) => {
            if (!currentVideo) return;
            currentVideo.notes = e.target.value;
            scheduleSync(650);
        });

        // Add Video Modal
        dom['video-url'].addEventListener('input', (e) => {
            clearTimeout(urlPreviewTimer);
            const val = e.target.value;
            urlPreviewTimer = setTimeout(() => refreshAddModalPreview(val), 220);
        });
        dom['video-url'].addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); addVideo(); }
        });
        dom['add-modal-cancel'].addEventListener('click', () => toggleAddModal(false));
        dom['add-modal-save'].addEventListener('click', addVideo);

        // Category Modal
        dom['add-category-btn'].addEventListener('click', addCategory);
        dom['new-category-name'].addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); addCategory(); }
        });
        dom['category-modal-done'].addEventListener('click', () => toggleCategoryModal(false));

        // Edit Modal
        dom['edit-modal-cancel'].addEventListener('click', () => toggleEditModal(false));
        dom['edit-modal-save'].addEventListener('click', saveVideoEdit);
        dom['edit-video-title'].addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); saveVideoEdit(); }
        });

        // Playlist Modal
        dom['playlist-modal-cancel'].addEventListener('click', () => togglePlaylistModal(false));
        dom['playlist-modal-save'].addEventListener('click', savePlaylist);
        dom['playlist-name'].addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); savePlaylist(); }
        });
        document.querySelectorAll('[data-pl-color]').forEach(btn => {
            btn.addEventListener('click', () => {
                dom['playlist-color'].value = btn.dataset.plColor;
            });
        });

        // Video Playlists Modal
        dom['video-playlists-close'].addEventListener('click', () => toggleVideoPlaylistsModal(false));

        // Backdrop Click Close on all .modal elements
        document.querySelectorAll('.modal').forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) closeModalElement(modal);
            });
        });

        // Re-align persistent full player stage on viewport resize / fullscreen exit
        window.addEventListener('resize', scheduleStageSync, { passive: true });
        document.addEventListener('fullscreenchange', scheduleStageSync);
        window.addEventListener('pagehide', () => {
            if (currentVideoId && player && typeof player.getCurrentTime === 'function' && typeof player.getDuration === 'function') {
                try { saveResumePosition(currentVideoId, player.getCurrentTime(), player.getDuration(), { force: true }); } catch (e) {}
            }
        });

        // Global Keyboard Shortcuts
        window.addEventListener('keydown', (e) => {
            const openStaticModal = document.querySelector('.modal.active');
            const bulkOverlay = document.getElementById('yt-bulk-import-overlay');
            const universalModal = document.getElementById('universalInputModal');
            if ((bulkOverlay && bulkOverlay.classList.contains('open')) || (universalModal && !universalModal.classList.contains('hidden'))) {
                return;
            }

            if (e.key === 'Escape') {
                if (openStaticModal) {
                    e.preventDefault();
                    closeModalElement(openStaticModal);
                    return;
                }
                if (curtainOpen && playerMode === 'full') {
                    e.preventDefault();
                    toggleListeningCurtain(false);
                    return;
                }
            }

            if (openStaticModal) return;

            const tag = (document.activeElement?.tagName || '').toLowerCase();
            if (tag === 'input' || tag === 'textarea' || tag === 'select') {
                if (e.key === 'Escape' && document.activeElement?.id === 'search-input') {
                    dom['search-input'].value = '';
                    searchQuery = '';
                    dom['clear-search-btn'].classList.add('hidden');
                    renderLibrary();
                    document.activeElement.blur();
                }
                return;
            }
            if (e.ctrlKey || e.metaKey || e.altKey) return;

            if (e.key === '?') {
                e.preventDefault();
                dom['shortcuts-modal'].classList.add('active');
                return;
            }

            const hasActiveMedia = playerMode !== 'closed';
            const lower = e.key.toLowerCase();

            // Allow basic transport controls while playing in background too!
            if (playerMode !== 'full') {
                if (e.key === '/') {
                    e.preventDefault();
                    dom['search-input']?.focus();
                } else if (hasActiveMedia && (e.code === 'Space' || lower === 'k')) {
                    e.preventDefault();
                    togglePlayPause();
                } else if (hasActiveMedia && lower === 'm') {
                    togglePlayerMute();
                } else if (hasActiveMedia && lower === 'i') {
                    setPlayerMode('full');
                }
                return;
            }

            if (e.code === 'Space' || lower === 'k') {
                e.preventDefault();
                togglePlayPause();
            } else if (e.key === 'ArrowLeft' || lower === 'j') {
                e.preventDefault();
                seekRelative(-5);
            } else if (e.key === 'ArrowRight' || lower === 'l') {
                e.preventDefault();
                seekRelative(5);
            } else if (lower === 'm') {
                togglePlayerMute();
            } else if (lower === 'r') {
                togglePlayerLoop();
            } else if (lower === 'i') {
                exitPlayerToLibrary({ preferredBgMode: curtainOpen ? 'audio' : 'mini' });
            } else if (lower === 'h') {
                toggleListeningCurtain();
            } else if (lower === 't') {
                toggleTheaterMode();
            } else if (lower === 'f') {
                togglePlayerFullscreen();
            } else if (e.key === '[') {
                setLoopPointA();
            } else if (e.key === ']') {
                setLoopPointB();
            } else if (lower === 'b') {
                addBookmarkAtCurrentTime();
            }
        });
    }

    document.addEventListener('DOMContentLoaded', () => {
        cacheDom();
        bindEvents();
        init();
    });

    // Expose safe test/debug hooks for checks & Playwright specs
    window.__ytDebug = {
        extractVideoInfo,
        parseTimeToken,
        formatTime,
        escapeHtml,
        playNextVideo,
        playPrevVideo,
        selectPlaylist,
        toggleFavoritesFilter,
        getFilteredLibrary,
        setPlayerMode,
        exitPlayerToLibrary,
        closePlayer,
        getPlayerMode() {
            return playerMode;
        },
        setLibraryState(lib, pls = []) {
            library = lib;
            playlists = pls;
            rebuildIndexes();
        },
        getFilterState() {
            return { activePlaylistId, favoritesOnly };
        },
        setQueueState(queue, idx) {
            currentQueue = queue;
            currentQueueIndex = idx;
        },
        getQueueState() {
            return { currentQueue, currentQueueIndex };
        }
    };
})();
