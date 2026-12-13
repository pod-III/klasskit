/* ============================================================================
   LESSON PLANNER PRO — Live Teach Mode Stage Pacer & Countdown Timer
   ============================================================================ */
(function (global) {
  'use strict';

  var liveState = {
    open: false,
    plan: null,
    clockTimes: [],
    stageIndex: 0,
    totalSeconds: 300,
    remainingSeconds: 300,
    running: false,
    chimeEnabled: true,
    autoAdvance: false,
    chimeFired: false,
    intervalId: null,
    audioCtx: null
  };

  function $(id) {
    return typeof document !== 'undefined' ? document.getElementById(id) : null;
  }

  function esc(str) {
    return global.LPData ? global.LPData.esc(str) : String(str == null ? '' : str);
  }

  function refreshIcons(root) {
    if (global.lucide && typeof global.lucide.createIcons === 'function') {
      try {
        if (root && root !== document) global.lucide.createIcons({ root: root });
        else global.lucide.createIcons();
      } catch (e) {
        global.lucide.createIcons();
      }
    }
  }

  function setSlotIcon(slotId, iconName, cls) {
    var slot = $(slotId);
    if (!slot) return;
    slot.innerHTML = '<i data-lucide="' + esc(iconName) + '" class="' + esc(cls || 'w-4 h-4') + '"></i>';
    refreshIcons(slot);
  }

  function formatSeconds(sec) {
    var negative = sec < 0;
    var abs = Math.abs(Math.round(sec));
    var mins = Math.floor(abs / 60);
    var rem = abs % 60;
    var formatted = String(mins).padStart(2, '0') + ':' + String(rem).padStart(2, '0');
    return negative ? '-' + formatted : formatted;
  }

  function formatProcedureWithHighlights(text) {
    if (!text) return 'No detailed procedure written for this stage yet.';
    var tokens = String(text).split(/(\[[^\[\]]{2,40}\])/g);
    return tokens.map(function (tok) {
      if (/^\[[^\[\]]{2,40}\]$/.test(tok)) {
        return '<span class="live-proc-highlight">' + esc(tok.slice(1, -1)) + '</span>';
      }
      return esc(tok);
    }).join('').replace(/\n/g, '<br>');
  }

  function playChime() {
    if (!liveState.chimeEnabled) return;
    var Ctx = global.AudioContext || global.webkitAudioContext;
    if (!Ctx) return;
    try {
      if (!liveState.audioCtx) liveState.audioCtx = new Ctx();
      var ctx = liveState.audioCtx;
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') ctx.resume();
      var now = ctx.currentTime;
      [659.25, 880, 1046.5].forEach(function (freq, idx) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.12);
        gain.gain.setValueAtTime(0.001, now + idx * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.12 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.12);
        osc.stop(now + idx * 0.12 + 0.3);
      });
    } catch (e) { /* headless or blocked audio */ }
  }

  function stopTicker() {
    if (liveState.intervalId) {
      clearInterval(liveState.intervalId);
      liveState.intervalId = null;
    }
    liveState.running = false;
  }

  function startTicker() {
    if (liveState.intervalId) return;
    liveState.running = true;
    liveState.intervalId = setInterval(tick, 1000);
  }

  function computeTotalRemainingSeconds() {
    if (!liveState.plan || !Array.isArray(liveState.plan.stages)) return 0;
    var futureSec = 0;
    for (var i = liveState.stageIndex + 1; i < liveState.plan.stages.length; i++) {
      futureSec += Math.max(0, parseInt(liveState.plan.stages[i].timing, 10) || 0) * 60;
    }
    return Math.max(0, liveState.remainingSeconds) + futureSec;
  }

  function renderStageStrip() {
    var strip = $('liveStageStrip');
    if (!strip || !liveState.plan || !Array.isArray(liveState.plan.stages)) return;
    strip.innerHTML = liveState.plan.stages.map(function (st, idx) {
      var cls = 'live-stage-pill';
      if (idx === liveState.stageIndex) cls += ' is-current';
      else if (idx < liveState.stageIndex) cls += ' is-done';
      return '<button type="button" data-live-stage-idx="' + idx + '" class="' + cls + '" title="' + esc(st.type) + ' (' + (parseInt(st.timing, 10) || 0) + 'm)">' +
        '#' + (idx + 1) + ' ' + esc(st.type) + ' (' + (parseInt(st.timing, 10) || 0) + 'm)' +
      '</button>';
    }).join('');
  }

  function renderAutoAdvanceBtn() {
    var btn = $('liveAutoAdvanceBtn');
    if (!btn) return;
    btn.classList.toggle('lp-solid-green', liveState.autoAdvance);
    btn.setAttribute('aria-pressed', liveState.autoAdvance ? 'true' : 'false');
    var span = btn.querySelector('span');
    if (span) span.textContent = liveState.autoAdvance ? 'Auto-Next: On' : 'Auto-Next: Off';
  }

  function renderTimerOnly() {
    var timerEl = $('liveTimerDisplay');
    var statusEl = $('liveTimerStatus');
    var barEl = $('liveStageProgressBar');
    var remEl = $('liveLessonRemaining');

    if (timerEl) {
      timerEl.textContent = formatSeconds(liveState.remainingSeconds);
      timerEl.classList.toggle('is-overtime', liveState.remainingSeconds < 0);
    }
    if (statusEl) {
      if (liveState.remainingSeconds < 0) {
        statusEl.textContent = 'Overtime by ' + formatSeconds(liveState.remainingSeconds).slice(1);
      } else if (liveState.remainingSeconds === 0) {
        statusEl.textContent = 'Time is up!';
      } else {
        statusEl.textContent = liveState.running ? 'Timer Running' : 'Paused';
      }
    }
    if (barEl) {
      var pct = liveState.totalSeconds > 0
        ? Math.max(0, Math.min(100, Math.round(((liveState.totalSeconds - Math.max(0, liveState.remainingSeconds)) / liveState.totalSeconds) * 100)))
        : 100;
      barEl.style.width = pct + '%';
    }
    if (remEl) {
      var totalRemMins = Math.ceil(computeTotalRemainingSeconds() / 60);
      remEl.textContent = 'Lesson Left: ' + totalRemMins + 'm';
    }
    setSlotIcon('livePlayIconSlot', liveState.running ? 'pause' : 'play', 'w-5 h-5');
    var playLbl = $('livePlayLabel');
    if (playLbl) playLbl.textContent = liveState.running ? 'Pause' : 'Start';
  }

  function renderStage() {
    var plan = liveState.plan;
    if (!plan || !plan.stages || !plan.stages.length) return;

    var idx = liveState.stageIndex;
    var stage = plan.stages[idx];
    var total = plan.stages.length;
    var clock = liveState.clockTimes[idx] || { start: '--:--', end: '--:--' };

    var lessonTitleEl = $('liveLessonTitle');
    if (lessonTitleEl) lessonTitleEl.textContent = plan.title || plan.classCode || 'Live Teach Session';

    var countEl = $('liveStageCounter');
    if (countEl) countEl.textContent = 'Stage ' + (idx + 1) + ' of ' + total;

    var typeEl = $('liveStageType');
    if (typeEl) typeEl.textContent = stage.type;

    var windowEl = $('liveClockWindow');
    if (windowEl) windowEl.textContent = clock.start + ' - ' + clock.end + ' (' + (stage.timing || 0) + 'm)';

    var showcaseEl = $('liveShowcaseBadge');
    if (showcaseEl) showcaseEl.classList.toggle('is-hidden', !stage.showcase);

    var intsEl = $('liveStageInteractions');
    if (intsEl) {
      intsEl.innerHTML = (stage.interactions || []).map(function (p) {
        return '<span class="lp-badge lp-solid-green">' + esc(p) + '</span>';
      }).join('');
    }

    var aimEl = $('liveStageAimBox');
    if (aimEl) {
      if (stage.stageAim && stage.stageAim.trim()) {
        aimEl.textContent = 'Stage Aim: ' + stage.stageAim.trim();
        aimEl.classList.remove('is-hidden');
      } else {
        aimEl.classList.add('is-hidden');
      }
    }

    var procEl = $('liveStageProcedure');
    if (procEl) procEl.innerHTML = formatProcedureWithHighlights(stage.procedure);

    var matsEl = $('liveStageMaterials');
    if (matsEl) {
      var bracketed = global.LPCoach ? global.LPCoach.extractBrackets(stage.procedure) : [];
      var combined = [];
      var seen = {};
      (stage.materials || []).concat(bracketed).forEach(function (m) {
        var key = String(m || '').trim().toLowerCase();
        if (key && !seen[key]) {
          seen[key] = true;
          combined.push(String(m).trim());
        }
      });
      matsEl.innerHTML = combined.length
        ? combined.map(function (m) {
            return '<span class="live-mat-pill">' + esc(m) + '</span>';
          }).join('')
        : '<span class="lp-hint">No stage-specific props needed.</span>';
    }

    var ccqEl = $('liveCcqPeek');
    if (ccqEl) {
      if (plan.ccqs && plan.ccqs.trim()) {
        ccqEl.textContent = 'CCQs / ICQs: ' + plan.ccqs.trim();
        ccqEl.classList.remove('is-hidden');
      } else {
        ccqEl.classList.add('is-hidden');
      }
    }

    var nextEl = $('liveNextPreview');
    if (nextEl) {
      var nextStage = plan.stages[idx + 1];
      nextEl.textContent = nextStage
        ? 'Up Next: ' + nextStage.type + ' (' + (nextStage.timing || 0) + 'm)'
        : 'Final Stage of Lesson';
    }

    var prevBtn = $('livePrevStageBtn');
    var nextBtn = $('liveNextStageBtn');
    if (prevBtn) prevBtn.disabled = idx <= 0;
    if (nextBtn) nextBtn.disabled = idx >= total - 1;

    setSlotIcon('liveChimeIconSlot', liveState.chimeEnabled ? 'volume-2' : 'volume-x', 'w-4 h-4');
    renderAutoAdvanceBtn();
    renderStageStrip();
    renderTimerOnly();
  }

  function loadStageIntoTimer(idx, autoContinue) {
    if (!liveState.plan || !liveState.plan.stages.length) return;
    var maxIdx = liveState.plan.stages.length - 1;
    liveState.stageIndex = Math.max(0, Math.min(idx, maxIdx));
    var mins = Math.max(1, parseInt(liveState.plan.stages[liveState.stageIndex].timing, 10) || 1);
    liveState.totalSeconds = mins * 60;
    liveState.remainingSeconds = liveState.totalSeconds;
    liveState.chimeFired = false;
    if (!autoContinue) stopTicker();
    renderStage();
  }

  function tick() {
    liveState.remainingSeconds -= 1;
    if (liveState.remainingSeconds === 0 && !liveState.chimeFired) {
      liveState.chimeFired = true;
      playChime();
      if (liveState.autoAdvance && liveState.plan && liveState.stageIndex < liveState.plan.stages.length - 1) {
        loadStageIntoTimer(liveState.stageIndex + 1, true);
        return;
      }
    }
    renderTimerOnly();
  }

  function bindStripOnce() {
    var strip = $('liveStageStrip');
    if (!strip || strip.dataset.bound === '1') return;
    strip.dataset.bound = '1';
    strip.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-live-stage-idx]');
      if (!btn) return;
      var idx = parseInt(btn.getAttribute('data-live-stage-idx'), 10);
      if (!isNaN(idx)) goToStage(idx);
    });
  }

  function open(plan, startIdx) {
    if (!plan || !Array.isArray(plan.stages) || !plan.stages.length) return false;
    liveState.plan = JSON.parse(JSON.stringify(plan));
    liveState.clockTimes = global.LPCoach ? global.LPCoach.computeClockTimes(liveState.plan) : [];
    liveState.open = true;
    bindStripOnce();
    var modal = $('liveTeachModal');
    if (modal) modal.classList.add('open');
    loadStageIntoTimer(typeof startIdx === 'number' ? startIdx : 0, false);
    refreshIcons(modal);
    return true;
  }

  function close() {
    stopTicker();
    liveState.open = false;
    var modal = $('liveTeachModal');
    if (modal) modal.classList.remove('open');
  }

  function isOpen() {
    return liveState.open;
  }

  function togglePlay() {
    if (!liveState.open) return;
    if (liveState.running) stopTicker();
    else startTicker();
    renderTimerOnly();
  }

  function resetCurrentStage() {
    if (!liveState.open) return;
    stopTicker();
    liveState.remainingSeconds = liveState.totalSeconds;
    liveState.chimeFired = false;
    renderTimerOnly();
  }

  function adjustMinutes(delta) {
    if (!liveState.open) return;
    var secDelta = (parseInt(delta, 10) || 0) * 60;
    liveState.totalSeconds = Math.max(60, liveState.totalSeconds + secDelta);
    liveState.remainingSeconds += secDelta;
    if (liveState.remainingSeconds > 0) liveState.chimeFired = false;
    renderTimerOnly();
  }

  function prevStage() {
    if (!liveState.open || liveState.stageIndex <= 0) return;
    loadStageIntoTimer(liveState.stageIndex - 1, false);
  }

  function nextStage() {
    if (!liveState.open || !liveState.plan) return;
    if (liveState.stageIndex < liveState.plan.stages.length - 1) {
      loadStageIntoTimer(liveState.stageIndex + 1, false);
    }
  }

  function goToStage(idx) {
    if (!liveState.open) return;
    loadStageIntoTimer(idx, false);
  }

  function toggleChime() {
    liveState.chimeEnabled = !liveState.chimeEnabled;
    setSlotIcon('liveChimeIconSlot', liveState.chimeEnabled ? 'volume-2' : 'volume-x', 'w-4 h-4');
  }

  function toggleAutoAdvance() {
    liveState.autoAdvance = !liveState.autoAdvance;
    renderAutoAdvanceBtn();
  }

  function getSnapshot() {
    return {
      open: liveState.open,
      stageIndex: liveState.stageIndex,
      totalSeconds: liveState.totalSeconds,
      remainingSeconds: liveState.remainingSeconds,
      running: liveState.running,
      chimeEnabled: liveState.chimeEnabled,
      autoAdvance: liveState.autoAdvance,
      chimeFired: liveState.chimeFired
    };
  }

  global.LPLiveTeach = {
    open: open,
    close: close,
    isOpen: isOpen,
    goToStage: goToStage,
    prevStage: prevStage,
    nextStage: nextStage,
    togglePlay: togglePlay,
    resetCurrentStage: resetCurrentStage,
    adjustMinutes: adjustMinutes,
    toggleChime: toggleChime,
    toggleAutoAdvance: toggleAutoAdvance,
    tick: tick,
    formatSeconds: formatSeconds,
    getSnapshot: getSnapshot
  };
})(typeof window !== 'undefined' ? window : globalThis);
