/**
 * KlassKit Universal Student View (components/student-view.js)
 * Single reusable Student View popup/window shared across all KlassKit apps & tools.
 *
 * Teachers click "Student View" once to open student-view.html on a projector/second screen.
 * From any app, clicking "Broadcast" sends that app (or a lightweight payload) to the
 * SAME already-open Student View window over BroadcastChannel('klasskit-student-view').
 */
(function (global) {
  'use strict';

  var CHANNEL_NAME = 'klasskit-student-view';
  var WINDOW_NAME = 'klasskit-student-view';
  var STYLE_ID = 'kk-student-view-styles';
  var PING_TIMEOUT_MS = 350;
  var LAST_STATE_KEY = 'kk_sv_last_target';

  var _channel = null;
  var _listenerAttached = false;
  var _popupRef = null;
  var _connected = false;
  var _lastPongAt = 0;
  var _activeStatus = {
    connected: false,
    appId: '',
    appTitle: '',
    url: '',
    mode: 'standby',
    blanked: false
  };
  var _statusListeners = new Set();
  var _messageListeners = new Set();
  var _pendingPingResolvers = [];
  var _mountedControllers = [];
  var _audioMuteGuardInstalled = false;
  var _audioMuted = false;
  var _scriptBaseUrl = detectScriptBaseUrl();

  function detectScriptBaseUrl() {
    if (typeof document === 'undefined') return '';
    try {
      var current = document.currentScript;
      if (current && current.src) {
        return new URL('../', current.src).href;
      }
      var scripts = document.querySelectorAll('script[src*="components/student-view.js"]');
      if (scripts.length > 0 && scripts[scripts.length - 1].src) {
        return new URL('../', scripts[scripts.length - 1].src).href;
      }
    } catch (_) {}
    if (typeof global.location !== 'undefined' && global.location.origin) {
      return global.location.origin + '/';
    }
    return './';
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function refreshIcons(root) {
    try {
      if (global.lucide && typeof global.lucide.createIcons === 'function') {
        global.lucide.createIcons(root ? { root: root } : undefined);
      }
    } catch (_) {}
  }

  function getShellUrl() {
    return new URL('student-view.html', _scriptBaseUrl || global.location.href).href;
  }

  function isPlayerWindow() {
    if (typeof global.location === 'undefined') return false;
    try {
      var params = new URLSearchParams(global.location.search);
      return params.has('player') || params.has('sv');
    } catch (_) {
      return false;
    }
  }

  function isEmbedded() {
    if (typeof global.location === 'undefined') return false;
    try {
      var params = new URLSearchParams(global.location.search);
      return global.self !== global.top && params.has('sv');
    } catch (_) {
      return false;
    }
  }

  function isSameOriginUrl(url) {
    if (!url || typeof global.location === 'undefined') return false;
    try {
      var parsed = new URL(url, global.location.href);
      return parsed.origin === global.location.origin;
    } catch (_) {
      return false;
    }
  }

  function normalizeTargetUrl(rawUrl, options) {
    var opts = options || {};
    var fallback = (typeof global.location !== 'undefined') ? global.location.href : '';
    var input = rawUrl || fallback;
    if (!input) return '';
    try {
      var parsed = new URL(input, fallback || undefined);
      if (parsed.origin !== global.location.origin) {
        return '';
      }
      if (opts.addPlayerParam !== false) {
        if (!parsed.searchParams.has('player')) parsed.searchParams.set('player', '1');
        if (!parsed.searchParams.has('sv')) parsed.searchParams.set('sv', '1');
      }
      return parsed.href;
    } catch (_) {
      return '';
    }
  }

  function inferAppTitle() {
    if (typeof document === 'undefined') return 'KlassKit App';
    var h1 = document.querySelector('h1');
    var docTitle = (document.title || '').replace(/\s*[-|—•]\s*KlassKit.*$/i, '').trim();
    if (docTitle) return docTitle;
    if (h1 && h1.textContent) return h1.textContent.trim();
    return 'KlassKit App';
  }

  function inferAppId() {
    if (typeof global.location === 'undefined') return 'app';
    try {
      var path = global.location.pathname || '';
      var match = path.match(/\/apps\/[^/]+\/([^/]+)/);
      if (match && match[1]) return match[1];
      var file = path.split('/').filter(Boolean).pop() || 'hub';
      return file.replace(/\.html$/i, '');
    } catch (_) {
      return 'app';
    }
  }

  function ensureChannel() {
    if (_channel) return _channel;
    if (typeof BroadcastChannel === 'undefined') return null;
    try {
      _channel = new BroadcastChannel(CHANNEL_NAME);
      attachChannelListener();
    } catch (_) {
      _channel = null;
    }
    return _channel;
  }

  function emitStatus() {
    var snapshot = getStatus();
    _statusListeners.forEach(function (fn) {
      try { fn(snapshot); } catch (_) {}
    });
    _mountedControllers.forEach(function (ctrl) {
      try { ctrl.sync(); } catch (_) {}
    });
  }

  function setStatus(patch) {
    _activeStatus = Object.assign({}, _activeStatus, patch || {});
    _connected = !!_activeStatus.connected;
    emitStatus();
  }

  function attachChannelListener() {
    if (!_channel || _listenerAttached) return;
    _listenerAttached = true;
    _channel.addEventListener('message', function (event) {
      var data = event && event.data;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'sv-pong' || data.type === 'sv-ready') {
        _lastPongAt = Date.now();
        setStatus({
          connected: true,
          appId: data.appId || '',
          appTitle: data.appTitle || '',
          url: data.url || '',
          mode: data.mode || 'standby',
          blanked: !!data.blanked
        });
        if (_pendingPingResolvers.length) {
          var resolvers = _pendingPingResolvers.slice();
          _pendingPingResolvers.length = 0;
          resolvers.forEach(function (fn) { fn(true); });
        }
      } else if (data.type === 'sv-closed') {
        setStatus({
          connected: false,
          mode: 'standby',
          blanked: false
        });
      }

      _messageListeners.forEach(function (fn) {
        try { fn(data); } catch (_) {}
      });
    });
  }

  function isPopupAlive() {
    try {
      return !!(_popupRef && !_popupRef.closed);
    } catch (_) {
      return false;
    }
  }

  function ping(timeoutMs) {
    var ch = ensureChannel();
    if (!ch) return Promise.resolve(false);
    var wait = typeof timeoutMs === 'number' ? timeoutMs : PING_TIMEOUT_MS;
    return new Promise(function (resolve) {
      var settled = false;
      var timer = setTimeout(function () {
        if (settled) return;
        settled = true;
        var idx = _pendingPingResolvers.indexOf(done);
        if (idx !== -1) _pendingPingResolvers.splice(idx, 1);
        if (!isPopupAlive() && Date.now() - _lastPongAt > 1200) {
          setStatus({ connected: false });
        }
        resolve(isPopupAlive());
      }, wait);

      function done(ok) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(!!ok);
      }

      _pendingPingResolvers.push(done);
      try {
        ch.postMessage({ type: 'sv-ping', ts: Date.now() });
      } catch (_) {
        done(false);
      }
    });
  }

  function saveLastTarget(payload) {
    try {
      if (typeof localStorage !== 'undefined' && payload) {
        localStorage.setItem(LAST_STATE_KEY, JSON.stringify({
          appId: payload.appId || '',
          appTitle: payload.appTitle || '',
          url: payload.url || '',
          ts: Date.now()
        }));
      }
    } catch (_) {}
  }

  function buildPopupUrl(options) {
    var opts = options || {};
    var shell = new URL(getShellUrl());
    var targetUrl = opts.url ? normalizeTargetUrl(opts.url, { addPlayerParam: opts.addPlayerParam !== false }) : '';
    if (targetUrl) {
      shell.searchParams.set('target', targetUrl);
      if (opts.appTitle) shell.searchParams.set('title', opts.appTitle);
      if (opts.appId) shell.searchParams.set('app', opts.appId);
    }
    return shell.href;
  }

  function open(options) {
    var opts = options || {};
    ensureChannel();

    var hasTarget = !!opts.url || !!opts.autoBroadcast;
    var appId = opts.appId || inferAppId();
    var appTitle = opts.appTitle || inferAppTitle();
    var rawUrl = opts.url || (opts.autoBroadcast ? global.location.href : '');
    var targetUrl = rawUrl ? normalizeTargetUrl(rawUrl, { addPlayerParam: opts.addPlayerParam !== false }) : '';

    var popupUrl = hasTarget && targetUrl
      ? buildPopupUrl({ url: targetUrl, appId: appId, appTitle: appTitle, addPlayerParam: false })
      : getShellUrl();

    var features = opts.features || 'width=1280,height=800,menubar=no,toolbar=no,location=no,status=no,resizable=yes';

    if (isPopupAlive()) {
      try { _popupRef.focus(); } catch (_) {}
      if (hasTarget && targetUrl) {
        sendLoad({
          appId: appId,
          appTitle: appTitle,
          url: targetUrl,
          forceReload: !!opts.forceReload,
          blanked: opts.blanked
        });
      }
      return _popupRef;
    }

    try {
      // Open named reusable window; if already open in another tab, browser reuses it.
      _popupRef = global.open(popupUrl, WINDOW_NAME, features);
      if (_popupRef && typeof _popupRef.focus === 'function') {
        _popupRef.focus();
      }
    } catch (_) {
      _popupRef = null;
    }

    if (hasTarget && targetUrl) {
      saveLastTarget({ appId: appId, appTitle: appTitle, url: targetUrl });
      // Also send over BroadcastChannel in case the named window was already loaded
      // from another tab (so it updates immediately without full navigation).
      setTimeout(function () {
        sendLoad({
          appId: appId,
          appTitle: appTitle,
          url: targetUrl,
          forceReload: !!opts.forceReload
        });
      }, 60);
    }

    return _popupRef;
  }

  function sendLoad(payload) {
    var ch = ensureChannel();
    if (!ch || !payload) return false;
    var url = payload.url ? normalizeTargetUrl(payload.url, { addPlayerParam: payload.addPlayerParam !== false }) : '';
    if (!url) return false;
    var msg = {
      type: 'sv-load',
      appId: payload.appId || inferAppId(),
      appTitle: payload.appTitle || inferAppTitle(),
      url: url,
      forceReload: !!payload.forceReload,
      ts: Date.now()
    };
    saveLastTarget(msg);
    try {
      ch.postMessage(msg);
      return true;
    } catch (_) {
      return false;
    }
  }

  function sendUpdate(payload) {
    var ch = ensureChannel();
    if (!ch || !payload) return false;
    try {
      ch.postMessage(Object.assign({}, payload, {
        type: 'sv-update',
        appId: payload.appId || inferAppId(),
        appTitle: payload.appTitle || inferAppTitle(),
        mode: payload.mode || 'card',
        title: payload.title || '',
        subtitle: payload.subtitle || '',
        body: payload.body || '',
        html: payload.html || '',
        image: payload.image || '',
        badge: payload.badge || '',
        ts: Date.now()
      }));
      return true;
    } catch (_) {
      return false;
    }
  }

  function broadcast(options) {
    var opts = options || {};
    var openIfClosed = opts.openIfClosed !== false;
    var isDirectPayload = !!opts.data || !!(opts.title || opts.body || opts.html || opts.image);
    var appId = opts.appId || inferAppId();
    var appTitle = opts.appTitle || inferAppTitle();
    var targetUrl = opts.url || (!isDirectPayload ? global.location.href : '');
    var normalizedUrl = targetUrl ? normalizeTargetUrl(targetUrl, { addPlayerParam: opts.addPlayerParam !== false }) : '';

    var dispatch = function () {
      if (isDirectPayload) {
        var direct = Object.assign({ appId: appId, appTitle: appTitle }, opts.data || opts);
        return sendUpdate(direct);
      }
      if (normalizedUrl) {
        return sendLoad({
          appId: appId,
          appTitle: appTitle,
          url: normalizedUrl,
          forceReload: !!opts.forceReload,
          addPlayerParam: false
        });
      }
      return false;
    };

    if (isPopupAlive() || (_connected && Date.now() - _lastPongAt < 15000)) {
      return Promise.resolve(dispatch());
    }

    return ping(PING_TIMEOUT_MS).then(function (alive) {
      if (alive) {
        return dispatch();
      }
      if (openIfClosed) {
        open({
          url: isDirectPayload ? '' : normalizedUrl,
          appId: appId,
          appTitle: appTitle,
          autoBroadcast: !isDirectPayload,
          addPlayerParam: false
        });
        if (isDirectPayload) {
          setTimeout(dispatch, 300);
        }
        return true;
      }
      return false;
    });
  }

  function setBlank(blanked) {
    var ch = ensureChannel();
    if (!ch) return false;
    try {
      ch.postMessage({ type: 'sv-blank', blanked: !!blanked, ts: Date.now() });
      return true;
    } catch (_) {
      return false;
    }
  }

  function toggleBlank() {
    return setBlank(!_activeStatus.blanked);
  }

  function standby() {
    var ch = ensureChannel();
    if (!ch) return false;
    try {
      ch.postMessage({ type: 'sv-standby', ts: Date.now() });
      setStatus({ mode: 'standby', appId: '', appTitle: '', url: '', blanked: false });
      return true;
    } catch (_) {
      return false;
    }
  }

  function stop() {
    return standby();
  }

  function isMuted() {
    return _audioMuted;
  }

  function silenceMediaElement(el) {
    if (!el || !_audioMuted) return;
    try {
      el.muted = true;
      el.defaultMuted = true;
      if (typeof el.volume === 'number') el.volume = 0;
    } catch (_) {}
  }

  function silenceAllMediaElements(root) {
    if (typeof document === 'undefined' || !_audioMuted) return;
    try {
      var scope = root || document;
      var nodes = scope.querySelectorAll('audio, video');
      for (var i = 0; i < nodes.length; i++) {
        silenceMediaElement(nodes[i]);
      }
    } catch (_) {}
  }

  function installAudioMuteGuard() {
    if (_audioMuteGuardInstalled || typeof window === 'undefined') return;
    _audioMuteGuardInstalled = true;
    _audioMuted = true;

    // 1. Silence HTMLMediaElement.prototype.play
    if (typeof HTMLMediaElement !== 'undefined' && HTMLMediaElement.prototype && typeof HTMLMediaElement.prototype.play === 'function') {
      var origPlay = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        silenceMediaElement(this);
        return origPlay.apply(this, arguments);
      };
    }

    // 2. Silence Audio() constructor
    if (typeof window.Audio === 'function') {
      var OrigAudio = window.Audio;
      var MutedAudio = function (src) {
        var el = src !== undefined ? new OrigAudio(src) : new OrigAudio();
        silenceMediaElement(el);
        return el;
      };
      MutedAudio.prototype = OrigAudio.prototype;
      try { window.Audio = MutedAudio; } catch (_) {}
    }

    // 3. Suspend any Web Audio API context created in Student View
    ['AudioContext', 'webkitAudioContext'].forEach(function (name) {
      var OrigCtx = window[name];
      if (typeof OrigCtx !== 'function') return;
      var WrappedCtx = function () {
        var ctx = new OrigCtx();
        if (_audioMuted && typeof ctx.suspend === 'function') {
          try { ctx.suspend().catch(function () {}); } catch (_) {}
          var origResume = typeof ctx.resume === 'function' ? ctx.resume.bind(ctx) : null;
          if (origResume) {
            ctx.resume = function () {
              if (_audioMuted) return Promise.resolve();
              return origResume();
            };
          }
        }
        return ctx;
      };
      WrappedCtx.prototype = OrigCtx.prototype;
      try { window[name] = WrappedCtx; } catch (_) {}
    });

    // 4. Silence speechSynthesis TTS
    try {
      if (window.speechSynthesis && typeof window.speechSynthesis.speak === 'function') {
        var origSpeak = window.speechSynthesis.speak.bind(window.speechSynthesis);
        window.speechSynthesis.speak = function (utterance) {
          if (_audioMuted) return;
          return origSpeak(utterance);
        };
      }
    } catch (_) {}

    // 5. Watch dynamically added <audio>/<video> elements
    if (typeof document !== 'undefined') {
      silenceAllMediaElements(document);
      if (typeof MutationObserver !== 'undefined') {
        var obs = new MutationObserver(function (mutations) {
          if (!_audioMuted) return;
          for (var i = 0; i < mutations.length; i++) {
            var added = mutations[i].addedNodes;
            for (var j = 0; j < added.length; j++) {
              var node = added[j];
              if (!node || node.nodeType !== 1) continue;
              if (node.tagName === 'AUDIO' || node.tagName === 'VIDEO') {
                silenceMediaElement(node);
              } else if (node.querySelectorAll) {
                silenceAllMediaElements(node);
              }
            }
          }
        });
        var startObserve = function () {
          if (document.documentElement) {
            obs.observe(document.documentElement, { childList: true, subtree: true });
          }
        };
        if (document.documentElement) startObserve();
        else document.addEventListener('DOMContentLoaded', startObserve, { once: true });
      }
    }
  }

  function setMuted(muted) {
    _audioMuted = !!muted;
    if (_audioMuted) {
      installAudioMuteGuard();
      silenceAllMediaElements(document);
    }
    return _audioMuted;
  }

  function close() {
    var ch = ensureChannel();
    if (ch) {
      try { ch.postMessage({ type: 'sv-close', ts: Date.now() }); } catch (_) {}
    }
    if (isPopupAlive()) {
      try { _popupRef.close(); } catch (_) {}
    }
    _popupRef = null;
    setStatus({ connected: false, mode: 'standby', blanked: false });
  }

  function getStatus() {
    return Object.assign({}, _activeStatus, {
      connected: _connected || isPopupAlive()
    });
  }

  function isConnected() {
    return _connected || isPopupAlive();
  }

  function onStatusChange(callback) {
    if (typeof callback !== 'function') return function () {};
    _statusListeners.add(callback);
    ensureChannel();
    return function () { _statusListeners.delete(callback); };
  }

  function onMessage(callback) {
    if (typeof callback !== 'function') return function () {};
    _messageListeners.add(callback);
    ensureChannel();
    return function () { _messageListeners.delete(callback); };
  }

  function ensureStyles() {
    if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = [
      '.kk-sv-group {',
      '  display: inline-flex;',
      '  align-items: center;',
      '  gap: 0.45rem;',
      '  flex-wrap: nowrap;',
      '}',
      '.kk-sv-btn {',
      '  display: inline-flex;',
      '  align-items: center;',
      '  justify-content: center;',
      '  gap: 0.4rem;',
      '  height: 2.25rem;',
      '  padding: 0 0.8rem;',
      '  border-radius: 0.75rem;',
      '  border: 2.5px solid var(--border-primary);',
      '  box-shadow: var(--shadow-sm);',
      '  background: var(--surface-card);',
      '  color: var(--text-primary);',
      '  font-family: "Fredoka", "Nunito", sans-serif;',
      '  font-size: 0.78rem;',
      '  font-weight: 700;',
      '  letter-spacing: 0.02em;',
      '  line-height: 1;',
      '  white-space: nowrap;',
      '  cursor: pointer;',
      '  transition: transform 0.1s ease, box-shadow 0.1s ease, background 0.15s ease, color 0.15s ease;',
      '}',
      '.kk-sv-btn:hover { transform: translate(-1px, -1px); }',
      '.kk-sv-btn:active { transform: translate(1px, 1px); box-shadow: none; }',
      '.kk-sv-btn--broadcast {',
      '  background: var(--color-green, #00e676);',
      '  color: var(--on-green, #0f172a);',
      '}',
      '.kk-sv-btn--stop {',
      '  background: var(--color-pink, #ff4d8d);',
      '  color: var(--on-pink, #ffffff);',
      '}',
      '.kk-sv-btn--compact {',
      '  height: 2rem;',
      '  padding: 0 0.62rem;',
      '  font-size: 0.72rem;',
      '  border-radius: 0.65rem;',
      '}',
      '.kk-sv-btn--block {',
      '  width: 100%;',
      '  height: 2.7rem;',
      '  font-size: 0.82rem;',
      '}',
      '.kk-sv-btn.is-sent {',
      '  background: var(--cta-bg, var(--color-blue));',
      '  color: var(--cta-ink, var(--on-blue, #ffffff));',
      '}',
      '.kk-sv-dot {',
      '  width: 8px;',
      '  height: 8px;',
      '  border-radius: 9999px;',
      '  background: var(--text-secondary);',
      '  border: 1.5px solid var(--border-primary);',
      '  flex-shrink: 0;',
      '  transition: background 0.15s ease;',
      '}',
      '.kk-sv-dot.is-live {',
      '  background: var(--color-green, #00e676);',
      '  box-shadow: 0 0 0 2px color-mix(in srgb, var(--color-green, #00e676) 35%, transparent);',
      '}',
      '.kk-sv-btn svg { width: 15px; height: 15px; flex-shrink: 0; }'
    ].join('\n');
    document.head.appendChild(style);
  }

  function mount(target, options) {
    var container = typeof target === 'string' ? document.querySelector(target) : target;
    if (!container) return null;
    ensureStyles();
    ensureChannel();

    var opts = options || {};
    var showOpen = opts.showOpen !== false;
    var showBroadcast = opts.showBroadcast !== false;
    var showStop = opts.showStop !== false;
    var showBlank = !!opts.showBlank;
    var compact = !!opts.compact;
    var block = !!opts.block;
    var sizeCls = (compact ? ' kk-sv-btn--compact' : '') + (block ? ' kk-sv-btn--block' : '');

    var wrap = document.createElement('div');
    wrap.className = 'kk-sv-group' + (block ? ' w-full' : '');
    wrap.setAttribute('data-kk-sv-mounted', '1');

    var openLabel = opts.openLabel || 'Student View';
    var broadcastLabel = opts.broadcastLabel || 'Broadcast';
    var stopLabel = opts.stopLabel || 'Stop';
    var html = '';

    if (showOpen) {
      html += '<button type="button" class="kk-sv-btn' + sizeCls + '" data-kk-sv-role="open" title="Open or focus the shared Student View window">' +
        '<span class="kk-sv-dot" data-kk-sv-role="dot"></span>' +
        '<i data-lucide="monitor"></i>' +
        '<span>' + escapeHtml(openLabel) + '</span>' +
        '</button>';
    }

    if (showBroadcast) {
      html += '<button type="button" class="kk-sv-btn kk-sv-btn--broadcast' + sizeCls + '" data-kk-sv-role="broadcast" title="Send this app to the open Student View window">' +
        '<i data-lucide="cast"></i>' +
        '<span data-kk-sv-role="broadcast-label">' + escapeHtml(broadcastLabel) + '</span>' +
        '</button>';
    }

    if (showStop) {
      html += '<button type="button" class="kk-sv-btn kk-sv-btn--stop' + sizeCls + '" data-kk-sv-role="stop" title="Stop broadcasting and return Student View to Standby">' +
        '<i data-lucide="square"></i>' +
        '<span>' + escapeHtml(stopLabel) + '</span>' +
        '</button>';
    }

    if (showBlank) {
      html += '<button type="button" class="kk-sv-btn' + sizeCls + '" data-kk-sv-role="blank" title="Blank/unblank Student View screen">' +
        '<i data-lucide="eye-off"></i>' +
        '</button>';
    }

    wrap.innerHTML = html;
    container.innerHTML = '';
    container.appendChild(wrap);
    refreshIcons(wrap);

    var openBtn = wrap.querySelector('[data-kk-sv-role="open"]');
    var dotEl = wrap.querySelector('[data-kk-sv-role="dot"]');
    var broadcastBtn = wrap.querySelector('[data-kk-sv-role="broadcast"]');
    var broadcastLabelEl = wrap.querySelector('[data-kk-sv-role="broadcast-label"]');
    var stopBtn = wrap.querySelector('[data-kk-sv-role="stop"]');
    var blankBtn = wrap.querySelector('[data-kk-sv-role="blank"]');
    var sentTimer = null;

    function resolvePayload() {
      if (typeof opts.getPayload === 'function') {
        return opts.getPayload() || {};
      }
      return {
        appId: opts.appId || inferAppId(),
        appTitle: opts.appTitle || inferAppTitle(),
        url: opts.url || global.location.href,
        forceReload: !!opts.forceReload
      };
    }

    function flashSent() {
      if (!broadcastBtn || !broadcastLabelEl) return;
      broadcastBtn.classList.add('is-sent');
      broadcastLabelEl.textContent = 'Sent!';
      if (sentTimer) clearTimeout(sentTimer);
      sentTimer = setTimeout(function () {
        broadcastBtn.classList.remove('is-sent');
        broadcastLabelEl.textContent = broadcastLabel;
      }, 1200);
    }

    function onOpenClick() {
      var payload = resolvePayload();
      open({
        url: payload.url,
        appId: payload.appId,
        appTitle: payload.appTitle,
        autoBroadcast: opts.autoBroadcast !== false
      });
      if (typeof opts.onOpen === 'function') opts.onOpen(payload);
      setTimeout(function () { ping(); }, 250);
    }

    function onBroadcastClick() {
      var payload = resolvePayload();
      broadcast(payload).then(function (ok) {
        if (ok) flashSent();
        if (typeof opts.onBroadcast === 'function') opts.onBroadcast(payload, ok);
      });
    }

    function onStopClick() {
      stop();
      if (typeof opts.onStop === 'function') opts.onStop();
    }

    function onBlankClick() {
      toggleBlank();
    }

    function sync() {
      var st = getStatus();
      if (dotEl) {
        dotEl.classList.toggle('is-live', !!st.connected);
      }
      if (openBtn) {
        openBtn.title = st.connected
          ? ('Student View connected' + (st.appTitle ? ' — showing ' + st.appTitle : ''))
          : 'Open or focus the shared Student View window';
      }
      if (stopBtn) {
        stopBtn.disabled = !st.connected;
        stopBtn.style.opacity = st.connected ? '1' : '0.45';
      }
      if (blankBtn) {
        blankBtn.setAttribute('aria-pressed', st.blanked ? 'true' : 'false');
        blankBtn.title = st.blanked ? 'Reveal Student View screen' : 'Blank Student View screen';
      }
    }

    if (openBtn) openBtn.addEventListener('click', onOpenClick);
    if (broadcastBtn) broadcastBtn.addEventListener('click', onBroadcastClick);
    if (stopBtn) stopBtn.addEventListener('click', onStopClick);
    if (blankBtn) blankBtn.addEventListener('click', onBlankClick);

    var controller = {
      el: wrap,
      sync: sync,
      open: onOpenClick,
      broadcast: onBroadcastClick,
      stop: onStopClick,
      destroy: function () {
        if (sentTimer) clearTimeout(sentTimer);
        if (openBtn) openBtn.removeEventListener('click', onOpenClick);
        if (broadcastBtn) broadcastBtn.removeEventListener('click', onBroadcastClick);
        if (stopBtn) stopBtn.removeEventListener('click', onStopClick);
        if (blankBtn) blankBtn.removeEventListener('click', onBlankClick);
        var idx = _mountedControllers.indexOf(controller);
        if (idx !== -1) _mountedControllers.splice(idx, 1);
        if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      }
    };

    _mountedControllers.push(controller);
    sync();
    ping();
    return controller;
  }

  function autoWire(root) {
    if (typeof document === 'undefined' || isPlayerWindow()) return;
    var scope = root || document;

    var mountTargets = scope.querySelectorAll('[data-kk-student-view]');
    for (var i = 0; i < mountTargets.length; i++) {
      var el = mountTargets[i];
      if (el.getAttribute('data-kk-sv-wired') === '1') continue;
      el.setAttribute('data-kk-sv-wired', '1');
      mount(el, {
        appId: el.getAttribute('data-app-id') || undefined,
        appTitle: el.getAttribute('data-app-title') || undefined,
        url: el.getAttribute('data-url') || undefined,
        compact: el.getAttribute('data-compact') === 'true',
        block: el.getAttribute('data-block') === 'true',
        showOpen: el.getAttribute('data-show-open') !== 'false',
        showBroadcast: el.getAttribute('data-show-broadcast') !== 'false',
        showStop: el.getAttribute('data-show-stop') !== 'false',
        showBlank: el.getAttribute('data-show-blank') === 'true'
      });
    }

    var openButtons = scope.querySelectorAll('[data-kk-sv-open]');
    for (var j = 0; j < openButtons.length; j++) {
      (function (btn) {
        if (btn.getAttribute('data-kk-sv-wired') === '1') return;
        btn.setAttribute('data-kk-sv-wired', '1');
        btn.addEventListener('click', function () {
          open({
            appId: btn.getAttribute('data-app-id') || undefined,
            appTitle: btn.getAttribute('data-app-title') || undefined,
            url: btn.getAttribute('data-url') || undefined,
            autoBroadcast: btn.getAttribute('data-auto-broadcast') !== 'false'
          });
        });
      })(openButtons[j]);
    }

    var castButtons = scope.querySelectorAll('[data-kk-sv-broadcast]');
    for (var k = 0; k < castButtons.length; k++) {
      (function (btn) {
        if (btn.getAttribute('data-kk-sv-wired') === '1') return;
        btn.setAttribute('data-kk-sv-wired', '1');
        btn.addEventListener('click', function () {
          broadcast({
            appId: btn.getAttribute('data-app-id') || undefined,
            appTitle: btn.getAttribute('data-app-title') || undefined,
            url: btn.getAttribute('data-url') || undefined
          });
        });
      })(castButtons[k]);
    }

    var stopButtons = scope.querySelectorAll('[data-kk-sv-stop]');
    for (var m = 0; m < stopButtons.length; m++) {
      (function (btn) {
        if (btn.getAttribute('data-kk-sv-wired') === '1') return;
        btn.setAttribute('data-kk-sv-wired', '1');
        btn.addEventListener('click', function () {
          stop();
        });
      })(stopButtons[m]);
    }
  }

  function destroy() {
    while (_mountedControllers.length) {
      var ctrl = _mountedControllers.pop();
      try { ctrl.destroy(); } catch (_) {}
    }
    _statusListeners.clear();
    _messageListeners.clear();
    _pendingPingResolvers.length = 0;
    if (_channel) {
      try { _channel.close(); } catch (_) {}
      _channel = null;
      _listenerAttached = false;
    }
  }

  // Auto-silence audio inside Student View windows to prevent double audio!
  if (typeof window !== 'undefined' && isPlayerWindow()) {
    installAudioMuteGuard();
  }

  // Auto-init channel listener & declarative hooks when DOM is ready (host windows only)
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () {
        if (!isPlayerWindow()) {
          autoWire();
          ping();
        }
      });
    } else if (!isPlayerWindow()) {
      autoWire();
      ping();
    }
  }

  global.KlassKitStudentView = {
    CHANNEL_NAME: CHANNEL_NAME,
    WINDOW_NAME: WINDOW_NAME,
    isPlayerWindow: isPlayerWindow,
    isEmbedded: isEmbedded,
    isSameOriginUrl: isSameOriginUrl,
    normalizeTargetUrl: normalizeTargetUrl,
    getShellUrl: getShellUrl,
    open: open,
    broadcast: broadcast,
    sendLoad: sendLoad,
    sendUpdate: sendUpdate,
    setBlank: setBlank,
    toggleBlank: toggleBlank,
    standby: standby,
    stop: stop,
    isMuted: isMuted,
    setMuted: setMuted,
    close: close,
    ping: ping,
    getStatus: getStatus,
    isConnected: isConnected,
    onStatusChange: onStatusChange,
    onMessage: onMessage,
    mount: mount,
    autoWire: autoWire,
    ensureStyles: ensureStyles,
    destroy: destroy
  };
})(typeof window !== 'undefined' ? window : globalThis);
