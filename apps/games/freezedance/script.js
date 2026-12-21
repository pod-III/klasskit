/* ============================================
   FREEZE DANCE - Classroom Movement Engine
   KlassKit 1.9.1 Modular Script + Synth Beat
   ============================================ */

(function () {
    'use strict';

    var SETTINGS_KEY = 'freezeDanceSettings';
    var THEME_KEY = 'theme_freeze-dance';

    var state = {
        isRunning: false,
        isFrozen: false,
        audioSource: 'builtin',
        hasUploadedMedia: false,
        uploadedObjectUrl: '',
        uploadedIsVideo: false,
        mediaUrl: '',
        urlLoaded: false,
        urlKind: '',
        urlVideoId: '',
        urlStartSeconds: 0,
        urlIsVideo: false,
        ytPlayer: null,
        ytReady: false,
        ytApiLoading: false,
        ytPendingVideoId: '',
        ytPendingStart: 0,
        ytPendingAutoplay: false,
        showVideo: false,
        sfxEnabled: true,
        students: [],
        studentQueue: [],
        currentSpotlight: [],
        roundsCompleted: 0,
        timer: null,
        syncTimeout: null,
        toastTimer: null,
        pendingConfirmFn: null
    };

    // --- Built-in Zero-Dependency Web Audio Beat & SFX Engine ---
    var BeatEngine = {
        ctx: null,
        stepTimer: null,
        step: 0,
        ducked: false,
        ensureCtx: function () {
            if (this.ctx) {
                if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
                    this.ctx.resume().catch(function () {});
                }
                return this.ctx;
            }
            var AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return null;
            try {
                this.ctx = new AudioCtx();
                return this.ctx;
            } catch (e) {
                return null;
            }
        },
        start: function () {
            this.ducked = false;
            var ctx = this.ensureCtx();
            if (!ctx) return;
            this.stop(false);
            var self = this;
            // 124 BPM sixteenth-ish groove step every 240ms
            this.playBeatStep();
            this.stepTimer = setInterval(function () {
                self.playBeatStep();
            }, 240);
        },
        setDucked: function (flag) {
            this.ducked = Boolean(flag);
        },
        stop: function () {
            if (this.stepTimer) {
                clearInterval(this.stepTimer);
                this.stepTimer = null;
            }
            this.step = 0;
        },
        playBeatStep: function () {
            var ctx = this.ctx;
            if (!ctx) return;
            var now = ctx.currentTime;
            var volScale = this.ducked ? 0.45 : 1.0;
            var s = this.step % 8;
            this.step++;

            // Kick on 0, 2, 4, 6
            if (s % 2 === 0) {
                this.triggerKick(now, 0.24 * volScale);
            }
            // Bright snare/clap on 2, 6
            if (s === 2 || s === 6) {
                this.triggerSnap(now, 0.14 * volScale);
            }
            // Funky pentatonic synth bass/pluck
            var notes = [261.63, 329.63, 392.00, 329.63, 440.00, 392.00, 329.63, 523.25];
            this.triggerPluck(now, notes[s], 0.08 * volScale);
        },
        triggerKick: function (t, gainVal) {
            try {
                var osc = this.ctx.createOscillator();
                var gain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(145, t);
                osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
                gain.gain.setValueAtTime(gainVal, t);
                gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(t);
                osc.stop(t + 0.17);
            } catch (e) {}
        },
        triggerSnap: function (t, gainVal) {
            try {
                var osc = this.ctx.createOscillator();
                var gain = this.ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(760, t);
                osc.frequency.exponentialRampToValueAtTime(190, t + 0.08);
                gain.gain.setValueAtTime(gainVal, t);
                gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(t);
                osc.stop(t + 0.1);
            } catch (e) {}
        },
        triggerPluck: function (t, freq, gainVal) {
            try {
                var osc = this.ctx.createOscillator();
                var gain = this.ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(freq, t);
                gain.gain.setValueAtTime(gainVal, t);
                gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(t);
                osc.stop(t + 0.19);
            } catch (e) {}
        },
        playSfx: function (kind) {
            if (!state.sfxEnabled) return;
            var ctx = this.ensureCtx();
            if (!ctx) return;
            var now = ctx.currentTime;
            try {
                var osc = ctx.createOscillator();
                var gain = ctx.createGain();
                if (kind === 'freeze') {
                    osc.type = 'sawtooth';
                    osc.frequency.setValueAtTime(880, now);
                    osc.frequency.exponentialRampToValueAtTime(220, now + 0.22);
                    gain.gain.setValueAtTime(0.14, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
                } else if (kind === 'warning') {
                    osc.type = 'square';
                    osc.frequency.setValueAtTime(523.25, now);
                    osc.frequency.setValueAtTime(659.25, now + 0.08);
                    gain.gain.setValueAtTime(0.09, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
                } else {
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(440, now);
                    osc.frequency.exponentialRampToValueAtTime(660, now + 0.14);
                    gain.gain.setValueAtTime(0.12, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
                }
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now);
                osc.stop(now + 0.25);
            } catch (e) {}
        }
    };

    // --- Safe Helpers ---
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

    function formatDuration(seconds) {
        if (!isFinite(seconds) || seconds <= 0) return '0:00';
        var mins = Math.floor(seconds / 60);
        var secs = Math.floor(seconds % 60).toString().padStart(2, '0');
        return mins + ':' + secs;
    }

    function showToast(message, iconName) {
        var banner = $('toastBanner');
        var textEl = $('toastText');
        if (!banner || !textEl) return;

        textEl.textContent = message;
        setSlotIcon('toastIconSlot', iconName || 'info', 'w-4 h-4 text-blue');

        banner.classList.add('open');
        clearTimeout(state.toastTimer);
        state.toastTimer = setTimeout(function () {
            banner.classList.remove('open');
        }, 2400);
    }

    // --- Settings Persistence ---
    function readInputInt(id, fallback) {
        var el = $(id);
        var val = el ? parseInt(el.value, 10) : NaN;
        return isNaN(val) ? fallback : val;
    }

    function clampNum(val, min, max) {
        return Math.min(max, Math.max(min, val));
    }

    function normalizeTimingInputs() {
        var dMin = clampNum(readInputInt('danceMin', 10), 3, 60);
        var dMax = clampNum(readInputInt('danceMax', 25), dMin, 120);
        var fMin = clampNum(readInputInt('freezeMin', 3), 1, 15);
        var fMax = clampNum(readInputInt('freezeMax', 6), fMin, 20);
        var warn = clampNum(readInputInt('warningTime', 4), 0, 10);

        if ($('danceMin')) $('danceMin').value = String(dMin);
        if ($('danceMax')) $('danceMax').value = String(dMax);
        if ($('freezeMin')) $('freezeMin').value = String(fMin);
        if ($('freezeMax')) $('freezeMax').value = String(fMax);
        if ($('warningTime')) $('warningTime').value = String(warn);
    }

    function buildSettingsPayload() {
        return {
            danceMin: ($('danceMin') && $('danceMin').value) || '10',
            danceMax: ($('danceMax') && $('danceMax').value) || '25',
            freezeMin: ($('freezeMin') && $('freezeMin').value) || '3',
            freezeMax: ($('freezeMax') && $('freezeMax').value) || '6',
            warning: ($('warningTime') && $('warningTime').value) || '4',
            students: state.students.slice(),
            audioSource: state.audioSource,
            mediaUrl: state.mediaUrl || '',
            sfxEnabled: state.sfxEnabled,
            showVideo: state.showVideo
        };
    }

    function applySettingsObject(s) {
        if (!s || typeof s !== 'object') return;
        if (s.danceMin && $('danceMin')) $('danceMin').value = s.danceMin;
        if (s.danceMax && $('danceMax')) $('danceMax').value = s.danceMax;
        if (s.freezeMin && $('freezeMin')) $('freezeMin').value = s.freezeMin;
        if (s.freezeMax && $('freezeMax')) $('freezeMax').value = s.freezeMax;
        if (s.warning !== undefined && $('warningTime')) $('warningTime').value = s.warning;
        if (Array.isArray(s.students)) state.students = s.students.map(String).filter(Boolean);
        if (s.audioSource === 'upload' || s.audioSource === 'builtin' || s.audioSource === 'url') {
            state.audioSource = s.audioSource;
        }
        if (typeof s.mediaUrl === 'string') {
            state.mediaUrl = s.mediaUrl.trim();
        }
        if (typeof s.sfxEnabled === 'boolean') state.sfxEnabled = s.sfxEnabled;
        if (typeof s.showVideo === 'boolean') state.showVideo = s.showVideo;
    }

    function saveSettings(skipCloud) {
        normalizeTimingInputs();
        var settings = buildSettingsPayload();
        try {
            localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
        } catch (e) {}

        if (!skipCloud) {
            if (state.syncTimeout) clearTimeout(state.syncTimeout);
            state.syncTimeout = setTimeout(function () {
                if (typeof window.saveProgress === 'function') {
                    window.saveProgress('freeze_dance', settings);
                }
            }, 1200);
        }
    }

    // --- Theme & UI Toggles ---
    function syncThemeIcon() {
        var isDark = document.documentElement.classList.contains('dark');
        setSlotIcon('themeToggleIconSlot', isDark ? 'sun' : 'moon', 'w-4 h-4');
    }

    function toggleTheme() {
        var isDark = !document.documentElement.classList.contains('dark');
        document.documentElement.classList.toggle('dark', isDark);
        try {
            localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
        } catch (e) {}
        syncThemeIcon();
    }

    function syncSfxUI() {
        var label = $('sfxLabel');
        if (label) label.textContent = state.sfxEnabled ? 'Sound: ON' : 'Sound: OFF';
        var iconName = state.sfxEnabled ? 'volume-2' : 'volume-x';
        var iconCls = state.sfxEnabled ? 'w-4 h-4 text-green' : 'w-4 h-4 text-slate-400';
        setSlotIcon('sfxIconSlot', iconName, iconCls);
        setSlotIcon('immersiveSfxIconSlot', iconName, iconCls);
    }

    function toggleSfx() {
        state.sfxEnabled = !state.sfxEnabled;
        syncSfxUI();
        saveSettings();
    }

    function isSourceReady() {
        if (state.audioSource === 'builtin') return true;
        if (state.audioSource === 'upload') return state.hasUploadedMedia;
        if (state.audioSource === 'url') return state.urlLoaded;
        return false;
    }

    function syncAudioSourceUI() {
        var isBuiltIn = state.audioSource === 'builtin';
        var isUpload = state.audioSource === 'upload';
        var isUrl = state.audioSource === 'url';

        if ($('srcBuiltInBtn')) $('srcBuiltInBtn').classList.toggle('is-active', isBuiltIn);
        if ($('srcUploadBtn')) $('srcUploadBtn').classList.toggle('is-active', isUpload);
        if ($('srcUrlBtn')) $('srcUrlBtn').classList.toggle('is-active', isUrl);
        if ($('uploadZone')) $('uploadZone').classList.toggle('is-hidden', !isUpload);
        if ($('urlZone')) $('urlZone').classList.toggle('is-hidden', !isUrl);

        var canStart = isSourceReady();
        var btnStart = $('btnStart');
        var hint = $('sourceStatusHint');

        if (btnStart) {
            btnStart.disabled = !canStart;
            btnStart.className = canStart
                ? 'btn-chunky bg-green text-white rounded-2xl py-3.5 px-5 text-lg w-full flex items-center justify-center gap-2'
                : 'btn-chunky bg-slate-200 dark:bg-slate-800 text-slate-400 rounded-2xl py-3.5 px-5 text-lg w-full flex items-center justify-center gap-2';
            if ($('btnStartLabel')) {
                $('btnStartLabel').textContent = canStart ? 'Start Freeze Dance' : 'Waiting for Media...';
            }
            setSlotIcon('btnStartIconSlot', 'play', 'w-5 h-5');
        }

        if (hint) {
            if (isBuiltIn) {
                hint.textContent = 'Beat Armed';
            } else if (isUpload) {
                hint.textContent = state.hasUploadedMedia ? 'File Loaded' : 'Need File';
            } else {
                hint.textContent = state.urlLoaded
                    ? (state.urlKind === 'youtube' ? 'YouTube Linked' : 'URL Linked')
                    : 'Paste URL';
            }
            hint.className = 'text-[11px] font-extrabold uppercase ' + (canStart ? 'text-green' : 'text-orange');
        }

        syncVideoBackdropUI();
        if (!state.isRunning) {
            setIdleStageCopy();
        }
    }

    function setAudioSource(source) {
        if (source !== 'builtin' && source !== 'upload' && source !== 'url') return;
        if (state.audioSource !== source && !state.isRunning) {
            pauseAudioSource();
        }
        state.audioSource = source;
        if (source === 'upload' && state.uploadedObjectUrl) {
            var player = $('mediaPlayer');
            if (player && player.src !== state.uploadedObjectUrl) {
                player.src = state.uploadedObjectUrl;
                if (typeof player.load === 'function') player.load();
            }
        } else if (source === 'url' && state.urlLoaded && state.urlKind === 'direct' && state.mediaUrl) {
            var directPlayer = $('mediaPlayer');
            if (directPlayer && directPlayer.src !== state.mediaUrl) {
                directPlayer.src = state.mediaUrl;
                if (typeof directPlayer.load === 'function') directPlayer.load();
            }
        }
        syncAudioSourceUI();
        saveSettings();
    }

    function syncVideoBackdropUI() {
        var toggleBtn = $('showVideoToggle');
        var label = $('showVideoLabel');
        var player = $('mediaPlayer');
        var ytWrap = $('ytBackdropWrap');

        var hasVideoBackdrop = (state.audioSource === 'upload' && state.uploadedIsVideo) ||
            (state.audioSource === 'url' && state.urlLoaded && (state.urlKind === 'youtube' || state.urlIsVideo));

        if (toggleBtn) {
            toggleBtn.classList.toggle('is-hidden', !hasVideoBackdrop);
        }
        if (label) {
            label.textContent = state.showVideo ? 'Video Backdrop: ON' : 'Video Backdrop: OFF';
        }
        setSlotIcon('showVideoIconSlot', state.showVideo ? 'eye' : 'eye-off', 'w-3.5 h-3.5 text-blue');
        if (player) {
            var showHtmlVideo = state.isRunning && state.showVideo && (
                (state.audioSource === 'upload' && state.uploadedIsVideo) ||
                (state.audioSource === 'url' && state.urlLoaded && state.urlKind === 'direct' && state.urlIsVideo)
            );
            player.classList.toggle('is-hidden', !showHtmlVideo);
        }
        if (ytWrap) {
            var showYtVideo = state.isRunning && state.showVideo &&
                state.audioSource === 'url' && state.urlLoaded && state.urlKind === 'youtube';
            ytWrap.classList.toggle('is-audio-only', !showYtVideo);
        }
    }

    function toggleShowVideo() {
        state.showVideo = !state.showVideo;
        syncVideoBackdropUI();
        saveSettings();
    }

    // --- YouTube & Internet URL Linking ---
    function parseTimeParamSeconds(raw) {
        if (!raw) return 0;
        var val = String(raw).trim();
        if (/^\d+$/.test(val)) return parseInt(val, 10) || 0;
        var match = val.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/i);
        if (!match) return 0;
        var h = parseInt(match[1] || '0', 10);
        var m = parseInt(match[2] || '0', 10);
        var s = parseInt(match[3] || '0', 10);
        return h * 3600 + m * 60 + s;
    }

    function parseYouTubeUrl(rawUrl) {
        if (!rawUrl) return null;
        var trimmed = String(rawUrl).trim();
        if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) {
            return { videoId: trimmed, startSeconds: 0 };
        }
        var urlObj;
        try {
            urlObj = new URL(trimmed);
        } catch (e) {
            return null;
        }
        var host = urlObj.hostname.toLowerCase().replace(/^www\./, '');
        var videoId = '';

        if (host === 'youtu.be') {
            videoId = urlObj.pathname.split('/').filter(Boolean)[0] || '';
        } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com' || host === 'youtube-nocookie.com') {
            var parts = urlObj.pathname.split('/').filter(Boolean);
            if (urlObj.pathname === '/watch' || urlObj.searchParams.has('v')) {
                videoId = urlObj.searchParams.get('v') || '';
            } else if (parts.length >= 2 && (parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live' || parts[0] === 'v')) {
                videoId = parts[1];
            }
        } else {
            return null;
        }

        if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) return null;
        var startRaw = urlObj.searchParams.get('t') || urlObj.searchParams.get('start') || '';
        return {
            videoId: videoId,
            startSeconds: parseTimeParamSeconds(startRaw)
        };
    }

    function normalizeInternetUrl(raw) {
        var str = String(raw || '').trim();
        if (!str) return '';
        if (/^[A-Za-z0-9_-]{11}$/.test(str)) {
            return 'https://www.youtube.com/watch?v=' + str;
        }
        if (!/^https?:\/\//i.test(str) && /^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(str)) {
            str = 'https://' + str;
        }
        try {
            var parsed = new URL(str);
            if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
            return parsed.toString();
        } catch (e) {
            return '';
        }
    }

    function createYouTubePlayer(videoId, startSeconds) {
        if (!window.YT || !window.YT.Player || !$('ytPlayerHost')) return;
        var playerVars = {
            playsinline: 1,
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            modestbranding: 1,
            rel: 0,
            start: Math.max(0, startSeconds || 0)
        };
        if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
            playerVars.origin = window.location.origin;
        }
        state.ytPlayer = new window.YT.Player('ytPlayerHost', {
            height: '100%',
            width: '100%',
            videoId: videoId,
            playerVars: playerVars,
            events: {
                onReady: function (e) {
                    var iframe = typeof e.target.getIframe === 'function' ? e.target.getIframe() : null;
                    if (iframe) iframe.referrerPolicy = 'strict-origin-when-cross-origin';
                    state.ytReady = true;
                    if (state.ytPendingAutoplay && state.isRunning && !state.isFrozen && state.audioSource === 'url' && state.urlKind === 'youtube') {
                        state.ytPendingAutoplay = false;
                        e.target.playVideo();
                    }
                },
                onStateChange: function (e) {
                    if (!window.YT || !window.YT.PlayerState) return;
                    if (e.data === window.YT.PlayerState.ENDED && state.isRunning && !state.isFrozen && state.audioSource === 'url' && state.urlKind === 'youtube') {
                        e.target.seekTo(state.urlStartSeconds || 0, true);
                        e.target.playVideo();
                    }
                },
                onError: function () {
                    showToast('YouTube video cannot be embedded — try another link', 'triangle-alert');
                }
            }
        });
    }

    function ensureYouTubeApi() {
        if (window.YT && typeof window.YT.Player === 'function') {
            if (!state.ytPlayer && state.ytPendingVideoId) {
                createYouTubePlayer(state.ytPendingVideoId, state.ytPendingStart);
            }
            return;
        }
        if (state.ytApiLoading) return;
        state.ytApiLoading = true;

        var prevReady = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = function () {
            state.ytApiLoading = false;
            if (typeof prevReady === 'function') {
                try { prevReady(); } catch (e) {}
            }
            if (!state.ytPlayer && state.ytPendingVideoId) {
                createYouTubePlayer(state.ytPendingVideoId, state.ytPendingStart);
            }
        };

        if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
            var tag = document.createElement('script');
            tag.src = 'https://www.youtube.com/iframe_api';
            tag.async = true;
            document.head.appendChild(tag);
        }
    }

    function mountYouTubeVideo(videoId, startSeconds, autoplay) {
        state.ytPendingVideoId = videoId;
        state.ytPendingStart = Math.max(0, startSeconds || 0);
        state.ytPendingAutoplay = Boolean(autoplay);

        if (state.ytPlayer && state.ytReady) {
            if (autoplay) {
                state.ytPlayer.loadVideoById({ videoId: videoId, startSeconds: state.ytPendingStart });
            } else {
                state.ytPlayer.cueVideoById({ videoId: videoId, startSeconds: state.ytPendingStart });
            }
            return;
        }
        ensureYouTubeApi();
    }

    function syncUrlMetaUI() {
        var meta = $('urlMeta');
        var badge = $('urlKindBadge');
        var label = $('urlLabelDisplay');
        if (!meta) return;

        if (!state.urlLoaded) {
            meta.classList.add('is-hidden');
            return;
        }

        meta.classList.remove('is-hidden');
        if (state.urlKind === 'youtube') {
            if (badge) {
                badge.textContent = 'YouTube';
                badge.className = 'text-[10px] font-heading font-bold uppercase px-1.5 py-0.5 rounded-md bg-pink text-white flex-shrink-0';
            }
            if (label) label.textContent = 'youtu.be/' + state.urlVideoId;
        } else {
            if (badge) {
                badge.textContent = state.urlIsVideo ? 'Video Link' : 'Audio Link';
                badge.className = 'text-[10px] font-heading font-bold uppercase px-1.5 py-0.5 rounded-md bg-blue text-white flex-shrink-0';
            }
            if (label) {
                try {
                    var u = new URL(state.mediaUrl);
                    var seg = u.pathname.split('/').filter(Boolean).pop() || '';
                    label.textContent = seg ? (u.hostname + '/' + decodeURIComponent(seg)) : u.hostname;
                } catch (e) {
                    label.textContent = state.mediaUrl;
                }
            }
        }
    }

    function handleUrlKeydown(e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            loadMediaUrl(false, false);
        }
    }

    function loadMediaUrl(silent, keepAudioSource) {
        var input = $('mediaUrlInput');
        var raw = input ? input.value : state.mediaUrl;
        var normalized = normalizeInternetUrl(raw);

        if (!normalized) {
            if (!silent) showToast('Enter a valid YouTube or web media link', 'triangle-alert');
            return;
        }

        if (input) input.value = normalized;
        var yt = parseYouTubeUrl(normalized);
        var player = $('mediaPlayer');

        state.mediaUrl = normalized;
        state.urlLoaded = true;
        if (!keepAudioSource) {
            state.audioSource = 'url';
        }

        if (yt) {
            state.urlKind = 'youtube';
            state.urlVideoId = yt.videoId;
            state.urlStartSeconds = yt.startSeconds;
            state.urlIsVideo = true;

            if (player && typeof player.pause === 'function') {
                player.pause();
            }
            mountYouTubeVideo(yt.videoId, yt.startSeconds, false);
            if (!silent) showToast('YouTube track linked', 'youtube');
        } else {
            state.urlKind = 'direct';
            state.urlVideoId = '';
            state.urlStartSeconds = 0;
            state.urlIsVideo = /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i.test(normalized);

            if (state.ytPlayer && state.ytReady && typeof state.ytPlayer.pauseVideo === 'function') {
                state.ytPlayer.pauseVideo();
            }

            if (player) {
                player.src = normalized;
                player.onloadedmetadata = function () {
                    if (state.audioSource === 'url' && state.urlKind === 'direct') {
                        state.urlIsVideo = player.videoWidth > 0 && player.videoHeight > 0;
                        syncUrlMetaUI();
                        syncVideoBackdropUI();
                    }
                };
                player.onerror = function () {
                    if (state.audioSource === 'url' && state.urlKind === 'direct') {
                        showToast('Cannot play this link directly — use a YouTube or direct audio/video link', 'triangle-alert');
                    }
                };
                if (typeof player.load === 'function') player.load();
            }
            if (!silent) showToast('Media link added', 'link');
        }

        syncUrlMetaUI();
        syncAudioSourceUI();
        if (!silent) saveSettings();
    }

    function clearMediaUrl() {
        pauseAudioSource();
        state.mediaUrl = '';
        state.urlLoaded = false;
        state.urlKind = '';
        state.urlVideoId = '';
        state.urlStartSeconds = 0;
        state.urlIsVideo = false;
        if ($('mediaUrlInput')) $('mediaUrlInput').value = '';
        var player = $('mediaPlayer');
        if (player && state.audioSource === 'url') {
            player.removeAttribute('src');
            if (typeof player.load === 'function') player.load();
        }
        syncUrlMetaUI();
        syncAudioSourceUI();
        saveSettings();
        showToast('Cleared linked track', 'trash-2');
    }

    function handleFileUpload(e) {
        var file = e && e.target && e.target.files ? e.target.files[0] : null;
        if (!file) return;

        if (state.ytPlayer && state.ytReady && typeof state.ytPlayer.pauseVideo === 'function') {
            state.ytPlayer.pauseVideo();
        }

        var player = $('mediaPlayer');
        if (state.uploadedObjectUrl && typeof URL.revokeObjectURL === 'function') {
            URL.revokeObjectURL(state.uploadedObjectUrl);
        }

        state.uploadedObjectUrl = URL.createObjectURL(file);
        state.hasUploadedMedia = true;
        state.uploadedIsVideo = String(file.type || '').indexOf('video/') === 0;
        state.audioSource = 'upload';

        if (player) {
            player.onerror = null;
            player.src = state.uploadedObjectUrl;
            player.onloadedmetadata = function () {
                if ($('fileDurationDisplay')) {
                    $('fileDurationDisplay').textContent = formatDuration(player.duration);
                }
            };
            if (typeof player.load === 'function') player.load();
        }

        if ($('fileLabel')) $('fileLabel').textContent = 'Change Audio/Video';
        if ($('fileNameDisplay')) $('fileNameDisplay').textContent = file.name;
        if ($('fileDurationDisplay')) $('fileDurationDisplay').textContent = '0:00';
        if ($('fileMeta')) $('fileMeta').classList.remove('is-hidden');

        syncAudioSourceUI();
        syncVideoBackdropUI();
        saveSettings();
        showToast('Loaded ' + file.name, 'music');
    }

    // --- Student Roster Management ---
    function handleStudentKeydown(e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            addStudent();
        }
    }

    function addStudent() {
        var input = $('studentInput');
        if (!input) return;
        var raw = String(input.value || '').trim();
        if (!raw) return;

        var names = raw.split(/[,;\n]+/).map(function (n) { return n.trim(); }).filter(Boolean);
        if (names.length === 0) return;

        names.forEach(function (name) {
            state.students.push(name);
            state.studentQueue.push(name);
        });
        input.value = '';
        renderStudents();
        saveSettings();
    }

    function removeStudent(index) {
        var removed = state.students.splice(index, 1)[0];
        if (removed) {
            var qIdx = state.studentQueue.indexOf(removed);
            if (qIdx !== -1) state.studentQueue.splice(qIdx, 1);
        }
        renderStudents();
        saveSettings();
    }

    function promptClearStudents() {
        if (state.students.length === 0) {
            showToast('Student roster is already empty', 'info');
            return;
        }
        state.pendingConfirmFn = function () {
            state.students = [];
            state.studentQueue = [];
            state.currentSpotlight = [];
            renderStudents();
            saveSettings();
            showToast('Cleared student roster', 'trash-2');
        };
        if ($('confirmTitle')) $('confirmTitle').textContent = 'Clear Student Roster?';
        if ($('confirmMessage')) $('confirmMessage').textContent = 'Remove all ' + state.students.length + ' students from Spotlight picks?';
        if ($('confirmModal')) $('confirmModal').classList.add('open');
    }

    function cancelConfirm() {
        state.pendingConfirmFn = null;
        if ($('confirmModal')) $('confirmModal').classList.remove('open');
    }

    function executeConfirm() {
        var fn = state.pendingConfirmFn;
        cancelConfirm();
        if (typeof fn === 'function') fn();
    }

    function renderStudents() {
        var list = $('studentList');
        if (!list) return;
        list.innerHTML = '';

        if (state.students.length === 0) {
            list.innerHTML = '<div class="w-full text-center text-xs font-bold text-slate-400 py-3 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-xl">Roster empty — all-class freeze mode</div>';
            return;
        }

        state.students.forEach(function (name, idx) {
            var chip = document.createElement('div');
            chip.className = 'inline-flex items-center gap-1.5 bg-white dark:bg-slate-900 border-2 border-dark dark:border-slate-500 rounded-full px-3 py-1 text-xs font-extrabold shadow-hard-xs';
            chip.innerHTML =
                '<span>' + escapeHTML(name) + '</span>' +
                '<button type="button" onclick="App.removeStudent(' + idx + ')" aria-label="Remove ' + escapeHTML(name) + '" class="text-pink hover:bg-pink hover:text-white rounded-full p-0.5 transition-colors">' +
                    '<i data-lucide="x" class="w-3 h-3"></i>' +
                '</button>';
            list.appendChild(chip);
        });
        refreshIcons();
    }

    // --- Stage Visual Helpers ---
    function setStageAppearance(phaseClass, iconName, iconColorClass, headline, subtext) {
        var panel = $('panelGame');
        if (panel) {
            panel.classList.remove('stage-idle', 'stage-dance', 'stage-warning', 'stage-freeze');
            panel.classList.add(phaseClass);
        }
        setSlotIcon('stageIconSlot', iconName, 'w-12 h-12 ' + iconColorClass);
        if ($('statusText')) $('statusText').textContent = headline;
        if ($('subText')) $('subText').textContent = subtext;

        var eq = $('beatVisualizer');
        if (eq) eq.classList.toggle('is-hidden', phaseClass !== 'stage-dance');
        if (typeof broadcastFreezePhase === 'function') {
            broadcastFreezePhase(phaseClass, iconName, iconColorClass, headline, subtext);
        }
    }

    function setIdleStageCopy() {
        var canStart = isSourceReady();
        var msg;
        if (state.audioSource === 'builtin') {
            msg = 'Built-in beat armed — press Start to dance!';
        } else if (state.audioSource === 'upload') {
            msg = state.hasUploadedMedia ? 'Custom media loaded — press Start to begin!' : 'Switch to Built-In Beat or upload audio/video to begin.';
        } else {
            if (state.urlLoaded) {
                msg = (state.urlKind === 'youtube' ? 'YouTube track linked' : 'Internet media linked') + ' — press Start to begin!';
            } else {
                msg = 'Paste a YouTube or direct audio/video URL to begin.';
            }
        }
        setStageAppearance('stage-idle', 'hand', 'text-blue', canStart ? 'Ready!' : 'Load Media', msg);
    }

    function syncManualToggleButton() {
        var label = $('manualToggleLabel');
        if (label) {
            label.textContent = state.isFrozen ? 'Resume Dance (Space)' : 'Instant Freeze (Space)';
        }
        setSlotIcon('manualToggleIconSlot', state.isFrozen ? 'play' : 'snowflake', state.isFrozen ? 'w-5 h-5 text-green' : 'w-5 h-5 text-pink');
    }

    // --- Playback Helpers ---
    function playAudioSource() {
        if (state.audioSource === 'builtin') {
            BeatEngine.start();
            return;
        }
        if (state.audioSource === 'url' && state.urlKind === 'youtube') {
            if (state.ytPlayer && state.ytReady && typeof state.ytPlayer.playVideo === 'function') {
                state.ytPlayer.playVideo();
            } else if (state.urlVideoId) {
                mountYouTubeVideo(state.urlVideoId, state.urlStartSeconds, true);
            }
            return;
        }
        var player = $('mediaPlayer');
        if (player && player.src && typeof player.play === 'function') {
            var p = player.play();
            if (p && typeof p.catch === 'function') p.catch(function () {});
        }
    }

    function pauseAudioSource() {
        BeatEngine.stop();
        var player = $('mediaPlayer');
        if (player && typeof player.pause === 'function') {
            player.pause();
        }
        if (state.ytPlayer && state.ytReady && typeof state.ytPlayer.pauseVideo === 'function') {
            try { state.ytPlayer.pauseVideo(); } catch (e) {}
        }
    }

    // --- Game Loop Engine ---
    function toggle() {
        if (state.isRunning) stop();
        else start();
    }

    function start() {
        if (!isSourceReady()) {
            showToast(state.audioSource === 'url' ? 'Add a YouTube or media link first' : 'Upload a song or switch to Built-In Beat first', 'triangle-alert');
            return;
        }

        state.isRunning = true;
        state.isFrozen = false;
        state.currentSpotlight = [];
        state.roundsCompleted = 0;
        if ($('roundBadge')) $('roundBadge').textContent = 'Round 0';
        if ($('immersiveRoundText')) $('immersiveRoundText').textContent = 'Round 0';

        if (document.activeElement && typeof document.activeElement.blur === 'function') {
            document.activeElement.blur();
        }

        if ($('panelGame')) $('panelGame').classList.add('is-immersive');
        if ($('immersiveControls')) $('immersiveControls').classList.remove('is-hidden');
        if ($('immersiveStageHud')) $('immersiveStageHud').classList.remove('is-hidden');
        syncVideoBackdropUI();

        runDance();
    }

    function stop() {
        state.isRunning = false;
        state.isFrozen = false;
        state.currentSpotlight = [];
        clearTimeout(state.timer);
        state.timer = null;

        pauseAudioSource();

        if ($('panelGame')) $('panelGame').classList.remove('is-immersive');
        if ($('immersiveControls')) $('immersiveControls').classList.add('is-hidden');
        if ($('immersiveStageHud')) $('immersiveStageHud').classList.add('is-hidden');
        if ($('spotlightContainer')) $('spotlightContainer').innerHTML = '';
        syncVideoBackdropUI();

        setStageAppearance('stage-idle', 'pause', 'text-orange', 'Paused', 'Press Start to dance another round!');
        if ($('btnStartLabel')) $('btnStartLabel').textContent = 'Resume Freeze Dance';
        setSlotIcon('btnStartIconSlot', 'rotate-ccw', 'w-5 h-5');
    }

    function pickSpotlightStudents() {
        if (state.students.length === 0) return [];
        var maxPick = Math.min(state.students.length, 3);
        var count = Math.floor(Math.random() * maxPick) + 1;
        var picked = [];

        while (picked.length < count) {
            if (state.studentQueue.length === 0) {
                var bag = state.students.slice();
                for (var i = bag.length - 1; i > 0; i--) {
                    var j = Math.floor(Math.random() * (i + 1));
                    var tmp = bag[i];
                    bag[i] = bag[j];
                    bag[j] = tmp;
                }
                state.studentQueue = bag;
            }
            var candidate = state.studentQueue.shift();
            if (state.students.indexOf(candidate) !== -1 && picked.indexOf(candidate) === -1) {
                picked.push(candidate);
            }
        }
        return picked;
    }

    function runDance() {
        if (!state.isRunning) return;
        state.isFrozen = false;
        state.currentSpotlight = [];

        BeatEngine.playSfx('dance');
        if ($('spotlightContainer')) $('spotlightContainer').innerHTML = '';
        setStageAppearance('stage-dance', 'music', 'text-green', 'Dance!', 'Keep moving to the beat!');
        syncManualToggleButton();

        playAudioSource();

        var minSec = clampNum(readInputInt('danceMin', 10), 3, 60);
        var maxSec = clampNum(readInputInt('danceMax', 25), minSec, 120);
        var nextStopMs = Math.floor(Math.random() * ((maxSec - minSec) * 1000 + 1) + minSec * 1000);
        var warningMs = clampNum(readInputInt('warningTime', 4), 0, 10) * 1000;

        if (state.students.length > 0 && warningMs > 0 && nextStopMs > warningMs + 1500) {
            state.timer = setTimeout(function () { runWarning(); }, nextStopMs - warningMs);
        } else {
            state.timer = setTimeout(function () { runFreeze(null); }, nextStopMs);
        }
    }

    function runWarning() {
        if (!state.isRunning) return;

        BeatEngine.setDucked(true);
        BeatEngine.playSfx('warning');
        setStageAppearance('stage-warning', 'triangle-alert', 'text-orange', 'Get Ready...', 'Spotlight dancers — prepare to freeze!');

        var picked = pickSpotlightStudents();
        state.currentSpotlight = picked;

        var spotlight = $('spotlightContainer');
        if (spotlight) {
            spotlight.innerHTML = '';
            picked.forEach(function (name, idx) {
                var rot = idx % 2 === 0 ? '-rotate-2' : 'rotate-2';
                var card = document.createElement('div');
                card.className = 'spotlight-card px-7 py-3 transform ' + rot;
                card.innerHTML = '<span class="font-heading text-3xl sm:text-4xl font-bold text-blue uppercase tracking-tight">' + escapeHTML(name) + '</span>';
                spotlight.appendChild(card);
            });
        }

        var warningMs = clampNum(readInputInt('warningTime', 4), 0, 10) * 1000;
        state.timer = setTimeout(function () { runFreeze(picked); }, warningMs);
    }

    function runFreeze(victims) {
        if (!state.isRunning) return;
        state.isFrozen = true;
        state.roundsCompleted += 1;
        var roundLabel = 'Round ' + state.roundsCompleted;
        if ($('roundBadge')) $('roundBadge').textContent = roundLabel;
        if ($('immersiveRoundText')) $('immersiveRoundText').textContent = roundLabel;

        pauseAudioSource();
        BeatEngine.playSfx('freeze');

        var subMsg = (victims && victims.length > 0)
            ? victims.join(' & ') + ' must freeze!'
            : "Don't move a muscle!";

        setStageAppearance('stage-freeze', 'snowflake', 'text-pink', 'Freeze!', subMsg);
        syncManualToggleButton();

        var minSec = clampNum(readInputInt('freezeMin', 3), 1, 15);
        var maxSec = clampNum(readInputInt('freezeMax', 6), minSec, 20);
        var freezeMs = Math.floor(Math.random() * ((maxSec - minSec) + 1) + minSec) * 1000;

        state.timer = setTimeout(function () { runDance(); }, freezeMs);
    }

    function manualOverride() {
        if (!state.isRunning) return;
        clearTimeout(state.timer);
        if (state.isFrozen) {
            runDance();
        } else {
            var activeVictims = state.currentSpotlight.length > 0 ? state.currentSpotlight : null;
            runFreeze(activeVictims);
        }
    }

    // --- Listeners & Boot ---
    function bindGlobalEvents() {
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') {
                if ($('confirmModal') && $('confirmModal').classList.contains('open')) {
                    cancelConfirm();
                    return;
                }
                if (state.isRunning) {
                    stop();
                }
                return;
            }

            if (e.code === 'Space') {
                if ($('confirmModal') && $('confirmModal').classList.contains('open')) return;

                if (state.isRunning) {
                    e.preventDefault();
                    manualOverride();
                    return;
                }

                var activeEl = document.activeElement;
                var tag = activeEl && activeEl.tagName ? activeEl.tagName.toUpperCase() : '';
                if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;

                if (!isSourceReady()) return;
                e.preventDefault();
                start();
            }
        });
    }

    async function init() {
        syncThemeIcon();
        bindGlobalEvents();
        refreshIcons();

        if (typeof window.requireAuth === 'function') {
            await window.requireAuth();
        }

        var cloudData = null;
        if (typeof window.loadProgress === 'function') {
            try {
                cloudData = await window.loadProgress('freeze_dance');
            } catch (e) {
                cloudData = null;
            }
        }

        if (cloudData) {
            applySettingsObject(cloudData);
            saveSettings(true);
        } else {
            try {
                var saved = localStorage.getItem(SETTINGS_KEY);
                if (saved) applySettingsObject(JSON.parse(saved));
            } catch (e) {}
        }

        if (state.mediaUrl) {
            if ($('mediaUrlInput')) $('mediaUrlInput').value = state.mediaUrl;
            loadMediaUrl(true, true);
        }

        if (state.audioSource === 'upload' && !state.hasUploadedMedia) {
            state.audioSource = 'builtin';
        }
        if (state.audioSource === 'url' && !state.urlLoaded) {
            state.audioSource = 'builtin';
        }
        state.studentQueue = state.students.slice();
        normalizeTimingInputs();
        renderStudents();
        syncSfxUI();
        syncAudioSourceUI();
        syncVideoBackdropUI();
    }

    window.App = {
        init: init,
        toggleTheme: toggleTheme,
        toggleSfx: toggleSfx,
        setAudioSource: setAudioSource,
        handleFileUpload: handleFileUpload,
        handleUrlKeydown: handleUrlKeydown,
        loadMediaUrl: loadMediaUrl,
        clearMediaUrl: clearMediaUrl,
        toggleShowVideo: toggleShowVideo,
        handleStudentKeydown: handleStudentKeydown,
        addStudent: addStudent,
        removeStudent: removeStudent,
        promptClearStudents: promptClearStudents,
        cancelConfirm: cancelConfirm,
        executeConfirm: executeConfirm,
        saveSettings: saveSettings,
        toggle: toggle,
        start: start,
        stop: stop,
        manualOverride: manualOverride,
        runDance: runDance,
        runWarning: runWarning,
        runFreeze: runFreeze,
        _getState: function () { return state; }
    };

    var IS_SV_PLAYER = new URLSearchParams(location.search).has('player') || new URLSearchParams(location.search).has('sv');
    var fdBc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('freezedance-sync') : null;

    var lastFreezePhase = { phaseClass: 'stage-idle', iconName: 'music', iconColorClass: 'text-green', headline: 'Ready!', subtext: 'Waiting for teacher...' };

    function broadcastFreezePhase(phaseClass, iconName, iconColorClass, headline, subtext) {
        lastFreezePhase = { phaseClass: phaseClass, iconName: iconName, iconColorClass: iconColorClass, headline: headline, subtext: subtext };
        if (!fdBc || IS_SV_PLAYER) return;
        try {
            fdBc.postMessage({
                type: 'state-update',
                isRunning: state.isRunning,
                phaseClass: phaseClass,
                iconName: iconName,
                iconColorClass: iconColorClass,
                headline: headline,
                subtext: subtext
            });
        } catch (_) {}
    }

    function broadcastFreezeState() {
        broadcastFreezePhase(lastFreezePhase.phaseClass, lastFreezePhase.iconName, lastFreezePhase.iconColorClass, lastFreezePhase.headline, lastFreezePhase.subtext);
    }

    document.addEventListener('DOMContentLoaded', function () {
        init();
        if (fdBc) {
            if (IS_SV_PLAYER) {
                var retryId = null;
                fdBc.onmessage = function (evt) {
                    var d = evt && evt.data;
                    if (!d || d.type !== 'state-update') return;
                    if (retryId) { clearInterval(retryId); retryId = null; }
                    $('panelControls')?.classList.add('is-hidden', 'hidden');
                    $('panelGame')?.classList.remove('is-hidden', 'hidden');
                    setStageAppearance(d.phaseClass || 'stage-dance', d.iconName || 'music', d.iconColorClass || 'text-green', d.headline || 'Dance!', d.subtext || '');
                };
                var ping = function () { try { fdBc.postMessage({ type: 'player-ready' }); } catch (_) {} };
                ping();
                retryId = setInterval(ping, 700);
            } else {
                fdBc.onmessage = function (evt) {
                    if (evt.data && evt.data.type === 'player-ready') broadcastFreezeState();
                };
                document.querySelector('[data-kk-sv-broadcast]')?.addEventListener('click', function () {
                    setTimeout(broadcastFreezeState, 250);
                });
            }
        }
    });
})();
