/* ============================================================================
   DETECTIVE STORIES — KLASSKIT CLASSROOM GAME ENGINE
   Refactored with delegated events, word-boundary Smart Matcher, Student View
   (?player) BroadcastChannel sync, KlassKitSets, and KlassKitBulkImport.
   ============================================================================ */

(function () {
  'use strict';

  const APP_ID = 'detective-stories';
  const STORAGE_KEY = 'klasskit_detective-stories_v1';
  const SETS_LIBRARY_KEY = 'klasskit_detective-stories_sets_v1';
  const SETS_META_KEY = 'klasskit_detective-stories_v1__meta';
  const SFX_KEY = 'sound_detective-stories';
  const BC_NAME = 'klasskit_detective-stories';
  const IS_PLAYER = new URLSearchParams(location.search).has('player');

  const DATA = window.DETECTIVE_STORIES_DATA || {
    QUESTION_STARTERS: [],
    DEFAULT_CASES: [],
    BULK_IMPORT_TEMPLATE: '',
    AI_PROMPT_TEMPLATE: ''
  };

  const DEFAULT_CASE_IDS = new Set(DATA.DEFAULT_CASES.map((c) => c.id));
  const TEAM_DEFAULTS = [
    { key: 'A', name: 'Team A' },
    { key: 'B', name: 'Team B' },
    { key: 'C', name: 'Team C' },
    { key: 'D', name: 'Team D' }
  ];

  const VERDICT_META = {
    YES: { label: 'YES', short: 'YES', cls: 'stamp-yes', sfx: 'yes' },
    NO: { label: 'NO', short: 'NO', cls: 'stamp-no', sfx: 'no' },
    IRRELEVANT: { label: 'IRRELEVANT', short: 'IRREL.', cls: 'stamp-irrelevant', sfx: 'irrelevant' },
    SOLVED: { label: 'SOLVED!', short: 'SOLVED!', cls: 'stamp-solved', sfx: 'solved' }
  };

  const NON_YES_NO_RE = /^(why|what|who|how|where|when|which|whose)\b/i;
  const NEGATION_RE = /\b(not|no|never|isn't|aren't|wasn't|weren't|didn't|doesn't|don't|can't|couldn't|wouldn't|haven't|hasn't|hadn't)\b/i;
  const ESCAPE_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const ESCAPE_RE = /[&<>"']/g;
  const REGEX_CACHE = new Map();

  // ==========================================================================
  // STATE
  // ==========================================================================
  function createDefaultState() {
    return {
      activeTab: 'host', // 'host' | 'ai' | 'library'
      activeCaseId: DATA.DEFAULT_CASES[0]?.id || 'case-1',
      focusBoard: false,
      cases: deepClone(DATA.DEFAULT_CASES),
      ratings: {},
      solved: {},
      revealedClues: {},
      answerRevealed: {},
      questionLogs: {},
      aiLogs: {},
      aiStrictMode: true,
      showStarters: true,
      scoringEnabled: true,
      activeTeam: 'A',
      teamOrder: ['A', 'B'],
      teams: {
        A: { name: 'Team A', score: 0, questions: 0 },
        B: { name: 'Team B', score: 0, questions: 0 }
      },
      filters: {
        cefr: 'All',
        genre: 'All',
        status: 'All',
        origin: 'All',
        search: ''
      }
    };
  }

  let state = loadState();
  let sfxEnabled = loadSfxPref();
  let timerDuration = 300;
  let timerSeconds = 300;
  let timerRunning = false;
  let timerInterval = null;
  let saveTimer = null;
  let searchTimer = null;
  let stampTimeout = null;
  let bc = null;
  let setsController = null;
  let bulkImporter = null;
  let lastPlayerFlashKey = '';

  // Cached shell elements
  const dom = {};

  function deepClone(val) {
    return JSON.parse(JSON.stringify(val));
  }

  function escapeHtml(str) {
    return String(str ?? '').replace(ESCAPE_RE, (ch) => ESCAPE_MAP[ch]);
  }

  function slugify(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'custom-case';
  }

  function loadSfxPref() {
    try {
      const v = localStorage.getItem(SFX_KEY);
      return v === null ? true : v !== '0' && v !== 'false';
    } catch (_) {
      return true;
    }
  }

  function saveSfxPref() {
    try {
      localStorage.setItem(SFX_KEY, sfxEnabled ? '1' : '0');
    } catch (_) {}
  }

  function normalizeCase(raw, fallbackIdx = 0) {
    if (!raw || typeof raw !== 'object') return null;
    const title = String(raw.title || '').trim() || `Untitled Mystery ${fallbackIdx + 1}`;
    const premise = String(raw.premise || '').trim();
    const answer = String(raw.answer || '').trim();
    if (!premise || !answer) return null;

    const rawClues = Array.isArray(raw.clues) ? raw.clues : [];
    const clues = [0, 1, 2].map((i) => String(rawClues[i] || '').trim() || 'Think carefully about every word in the story.');
    const toList = (v) => (Array.isArray(v) ? v : String(v || '').split(','))
      .map((s) => String(s).trim().toLowerCase())
      .filter(Boolean);

    return {
      id: String(raw.id || `custom-${Date.now()}-${fallbackIdx}`),
      slug: String(raw.slug || slugify(title)),
      title,
      cefr: ['A1', 'A2', 'B1', 'B2'].includes(String(raw.cefr || '').toUpperCase())
        ? String(raw.cefr).toUpperCase()
        : 'A2',
      genre: String(raw.genre || '').trim() || 'Everyday',
      minutes: Math.max(2, Math.min(25, parseInt(raw.minutes, 10) || 6)),
      origin: raw.origin === 'Imported' ? 'Imported' : 'Human-Written',
      rating: Number.isFinite(Number(raw.rating)) ? Math.max(1, Math.min(5, Number(raw.rating))) : 4.5,
      premise,
      clues,
      answer,
      nudge: String(raw.nudge || '').trim(),
      yesTerms: toList(raw.yesTerms),
      noTerms: toList(raw.noTerms),
      solvedTerms: toList(raw.solvedTerms)
    };
  }

  function loadState() {
    const base = createDefaultState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return base;

      const cases = Array.isArray(parsed.cases) && parsed.cases.length
        ? parsed.cases.map((c, i) => normalizeCase(c, i)).filter(Boolean)
        : base.cases;
      const validCases = cases.length ? cases : base.cases;

      const mergedTeams = { ...base.teams, ...(parsed.teams || {}) };
      const teamOrder = Array.isArray(parsed.teamOrder) && parsed.teamOrder.length >= 2
        ? parsed.teamOrder.filter((k) => mergedTeams[k]).slice(0, 4)
        : Object.keys(mergedTeams).slice(0, 4);

      const safeTeamOrder = teamOrder.length >= 2 ? teamOrder : ['A', 'B'];
      const activeTeam = safeTeamOrder.includes(parsed.activeTeam) ? parsed.activeTeam : safeTeamOrder[0];

      return {
        ...base,
        ...parsed,
        cases: validCases,
        activeCaseId: validCases.some((c) => c.id === parsed.activeCaseId) ? parsed.activeCaseId : validCases[0].id,
        teams: mergedTeams,
        teamOrder: safeTeamOrder,
        activeTeam,
        filters: { ...base.filters, ...(parsed.filters || {}) },
        showStarters: typeof parsed.showStarters === 'boolean'
          ? parsed.showStarters
          : (typeof parsed.showBuilderBar === 'boolean' ? parsed.showBuilderBar : true)
      };
    } catch (_) {
      return base;
    }
  }

  function flushSave() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function scheduleSave() {
    if (IS_PLAYER) return;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(flushSave, 180);
  }

  function saveState(opts = {}) {
    if (IS_PLAYER) return;
    if (opts.immediate) flushSave();
    else scheduleSave();
    if (opts.broadcast !== false) broadcastSnapshot(opts.flashVerdict || null);
    if (opts.dirtySets && setsController) {
      try { setsController.markDirty(); } catch (_) {}
    }
  }

  // ==========================================================================
  // NOTIFICATIONS & MODALS (uses shared KlassKitModalToast / input-modal)
  // ==========================================================================
  function toast(msg, type = 'info') {
    if (window.KlassKitModalToast && typeof window.KlassKitModalToast.toast === 'function') {
      window.KlassKitModalToast.toast(msg, type);
      return;
    }
    if (typeof window.showToast === 'function') {
      window.showToast(msg, type);
    }
  }

  async function askConfirm(title, message, options = {}) {
    if (window.KlassKitModalToast && typeof window.KlassKitModalToast.confirm === 'function') {
      return window.KlassKitModalToast.confirm(title, message, options);
    }
    if (typeof window.showConfirmModal === 'function') {
      return window.showConfirmModal({
        title,
        description: message,
        confirmText: options.confirmText || 'Confirm',
        cancelText: options.cancelText || 'Cancel'
      });
    }
    return true;
  }

  function refreshIcons(root) {
    if (!window.lucide || typeof window.lucide.createIcons !== 'function') return;
    if (root && root.querySelectorAll) {
      const nodes = root.querySelectorAll('[data-lucide]');
      if (!nodes.length) return;
      try {
        window.lucide.createIcons({ icons: window.lucide.icons, nameAttr: 'data-lucide', attrs: {}, root });
        return;
      } catch (_) {}
    }
    window.lucide.createIcons();
  }

  function openModal(html) {
    if (!dom.modalRoot || !dom.modalContent) return;
    dom.modalContent.innerHTML = html;
    dom.modalRoot.classList.remove('hidden');
    refreshIcons(dom.modalContent);
  }

  function closeModal() {
    if (!dom.modalRoot) return;
    dom.modalRoot.classList.add('hidden');
    if (dom.modalContent) dom.modalContent.innerHTML = '';
  }

  // ==========================================================================
  // LAZY WEB AUDIO SFX (auto-muted inside ?player Student View)
  // ==========================================================================
  const SFX = {
    ctx: null,
    ensure() {
      if (IS_PLAYER || !sfxEnabled) return null;
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    },
    tone(freq, dur, type = 'sine', vol = 0.1, delay = 0) {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    },
    click() { this.tone(540, 0.045, 'triangle', 0.055); },
    yes() { this.tone(523.25, 0.11, 'triangle', 0.11, 0); this.tone(659.25, 0.17, 'triangle', 0.11, 0.08); },
    no() { this.tone(215, 0.14, 'sawtooth', 0.075, 0); this.tone(170, 0.19, 'sawtooth', 0.075, 0.09); },
    irrelevant() { this.tone(360, 0.08, 'sine', 0.09, 0); this.tone(395, 0.09, 'sine', 0.07, 0.07); },
    clue() { this.tone(440, 0.08, 'triangle', 0.09, 0); this.tone(587.33, 0.14, 'triangle', 0.09, 0.07); },
    solved() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this.tone(f, i === 3 ? 0.34 : 0.14, 'triangle', 0.12, i * 0.095);
      });
    },
    timerDone() {
      this.tone(880, 0.16, 'square', 0.07, 0);
      this.tone(880, 0.16, 'square', 0.07, 0.24);
      this.tone(1046.5, 0.3, 'square', 0.07, 0.48);
    }
  };

  // ==========================================================================
  // STAMP FLASH & CONFETTI CELEBRATION
  // ==========================================================================
  function triggerStampFlash(verdict) {
    const meta = VERDICT_META[verdict];
    if (!meta || !dom.stampFlash || !dom.stampFlashPill) return;
    dom.stampFlashPill.textContent = meta.label;
    dom.stampFlashPill.className = `stamp-flash-pill ${meta.cls}`;
    dom.stampFlash.classList.remove('is-showing');
    void dom.stampFlash.offsetWidth; // restart animation cleanly
    dom.stampFlash.classList.add('is-showing');
    if (stampTimeout) clearTimeout(stampTimeout);
    stampTimeout = setTimeout(() => {
      dom.stampFlash.classList.remove('is-showing');
    }, 1000);
  }

  function triggerConfetti() {
    if (!dom.confettiLayer) return;
    const colors = ['var(--color-blue)', 'var(--color-green)', 'var(--color-pink)', 'var(--color-orange)'];
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 36; i++) {
      const piece = document.createElement('span');
      piece.className = 'confetti-piece';
      piece.style.left = `${(Math.random() * 100).toFixed(1)}%`;
      piece.style.background = colors[i % colors.length];
      piece.style.setProperty('--drift', `${Math.round((Math.random() - 0.5) * 220)}px`);
      piece.style.setProperty('--spin', `${Math.round(360 + Math.random() * 540)}deg`);
      piece.style.setProperty('--dur', `${(1.3 + Math.random() * 0.9).toFixed(2)}s`);
      piece.style.setProperty('--delay', `${(Math.random() * 0.25).toFixed(2)}s`);
      frag.appendChild(piece);
    }
    dom.confettiLayer.replaceChildren(frag);
    setTimeout(() => {
      if (dom.confettiLayer) dom.confettiLayer.replaceChildren();
    }, 2600);
  }

  // ==========================================================================
  // STUDENT VIEW (?player) BROADCAST CHANNEL SYNC (ZERO SPOILERS)
  // ==========================================================================
  function getPublicPayload(flashVerdict = null) {
    const c = getActiveCase();
    const clues = getRevealedClues(c.id);
    const answerOpen = !!state.answerRevealed[c.id];
    return {
      type: 'ds-state',
      caseId: c.id,
      title: c.title,
      cefr: c.cefr,
      genre: c.genre,
      minutes: c.minutes,
      premise: c.premise,
      solved: !!state.solved[c.id],
      revealedClues: c.clues.map((text, idx) => (clues[idx] ? text : null)),
      answer: answerOpen ? c.answer : null,
      scoringEnabled: state.scoringEnabled,
      activeTeam: state.activeTeam,
      teamOrder: state.teamOrder,
      teams: state.teams,
      log: (state.questionLogs[c.id] || []).slice(-18),
      timerSeconds,
      timerRunning,
      flashVerdict,
      flashKey: flashVerdict ? `${Date.now()}-${Math.random()}` : ''
    };
  }

  function initBroadcastChannel() {
    if (typeof BroadcastChannel === 'undefined') return;
    bc = new BroadcastChannel(BC_NAME);
    bc.addEventListener('message', (ev) => {
      const msg = ev.data;
      if (!msg || typeof msg !== 'object') return;
      if (!IS_PLAYER && msg.type === 'ds-player-ready') {
        broadcastSnapshot();
      } else if (IS_PLAYER && msg.type === 'ds-state') {
        applyPlayerSnapshot(msg);
      }
    });
    if (IS_PLAYER) {
      bc.postMessage({ type: 'ds-player-ready' });
    }
  }

  function broadcastSnapshot(flashVerdict = null) {
    if (IS_PLAYER || !bc) return;
    bc.postMessage(getPublicPayload(flashVerdict));
  }

  let playerData = null;

  function applyPlayerSnapshot(msg) {
    playerData = msg;
    timerSeconds = Number.isFinite(msg.timerSeconds) ? msg.timerSeconds : timerSeconds;
    updateTimerUI();
    renderPlayerView();
    if (msg.flashVerdict && msg.flashKey && msg.flashKey !== lastPlayerFlashKey) {
      lastPlayerFlashKey = msg.flashKey;
      triggerStampFlash(msg.flashVerdict);
      if (msg.flashVerdict === 'SOLVED') triggerConfetti();
    }
  }

  // ==========================================================================
  // TIMER
  // ==========================================================================
  function formatTime(sec) {
    const safe = Math.max(0, Math.floor(sec));
    return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
  }

  function updateTimerUI() {
    if (dom.timerDisplay) dom.timerDisplay.textContent = formatTime(timerSeconds);
    if (dom.timerToggle) {
      const desired = timerRunning ? 'pause' : 'play';
      if (dom.timerToggle.dataset.iconState !== desired) {
        dom.timerToggle.dataset.iconState = desired;
        dom.timerToggle.innerHTML = `<i data-lucide="${desired}" class="w-3.5 h-3.5"></i>`;
        refreshIcons(dom.timerToggle);
      }
    }
  }

  function stopTimer() {
    timerRunning = false;
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
    updateTimerUI();
    broadcastSnapshot();
  }

  function toggleTimer() {
    if (timerSeconds <= 0) {
      toast('Choose a timer length first.', 'warning');
      return;
    }
    if (timerRunning) {
      stopTimer();
      return;
    }
    SFX.click();
    timerRunning = true;
    timerInterval = setInterval(() => {
      timerSeconds -= 1;
      if (timerSeconds <= 0) {
        timerSeconds = 0;
        stopTimer();
        SFX.timerDone();
        toast('Time is up!', 'warning');
      } else {
        updateTimerUI();
        broadcastSnapshot();
      }
    }, 1000);
    updateTimerUI();
    broadcastSnapshot();
  }

  // ==========================================================================
  // CASE & TEAM HELPERS
  // ==========================================================================
  function getActiveCase() {
    return state.cases.find((c) => c.id === state.activeCaseId) || state.cases[0];
  }

  function getActiveCaseIndex() {
    const idx = state.cases.findIndex((c) => c.id === state.activeCaseId);
    return idx >= 0 ? idx : 0;
  }

  function getRevealedClues(caseId) {
    if (!Array.isArray(state.revealedClues[caseId])) {
      state.revealedClues[caseId] = [false, false, false];
    }
    return state.revealedClues[caseId];
  }

  function getCaseRating(c) {
    return state.ratings[c.id] || Math.round(c.rating || 4);
  }

  function getTeam(key) {
    return state.teams[key] || { name: `Team ${key}`, score: 0, questions: 0 };
  }

  function switchToCase(caseId, tab = null) {
    if (!state.cases.some((c) => c.id === caseId)) return;
    state.activeCaseId = caseId;
    if (tab) state.activeTab = tab;
    SFX.click();
    saveState({ immediate: true });
    render();
  }

  function stepCase(delta) {
    if (!state.cases.length) return;
    const idx = (getActiveCaseIndex() + delta + state.cases.length) % state.cases.length;
    switchToCase(state.cases[idx].id);
  }

  function addTeam() {
    const next = TEAM_DEFAULTS.find((t) => !state.teamOrder.includes(t.key));
    if (!next) return;
    state.teamOrder.push(next.key);
    state.teams[next.key] = { name: next.name, score: 0, questions: 0 };
    SFX.click();
    saveState({ immediate: true });
    render();
  }

  function removeTeam(key) {
    if (state.teamOrder.length <= 2) return;
    state.teamOrder = state.teamOrder.filter((k) => k !== key);
    if (!state.teamOrder.includes(state.activeTeam)) state.activeTeam = state.teamOrder[0];
    SFX.click();
    saveState({ immediate: true });
    render();
  }

  // ==========================================================================
  // SMART MATCHER (100% OFFLINE WORD-BOUNDARY ENGINE — ZERO AI / NO NETWORK)
  // ==========================================================================
  function getPhraseRegex(term) {
    if (REGEX_CACHE.has(term)) return REGEX_CACHE.get(term);
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`\\b${escaped}\\b`, 'i');
    REGEX_CACHE.set(term, re);
    return re;
  }

  function scoreTermList(question, terms = []) {
    let score = 0;
    for (let i = 0; i < terms.length; i++) {
      const clean = String(terms[i] || '').trim().toLowerCase();
      if (!clean) continue;
      if (getPhraseRegex(clean).test(question)) {
        score += clean.includes(' ') ? 3 : 2;
      } else if (clean.length >= 4 && !clean.includes(' ')) {
        // Gentle prefix match for simple plurals/tenses (e.g., "fish" -> "fishes", "melt" -> "melted")
        const stem = clean.slice(0, Math.max(4, clean.length - 1));
        if (getPhraseRegex(`${stem}[a-z]{0,3}`).test(question)) {
          score += 1;
        }
      }
    }
    return score;
  }

  function evaluateOffline(mystery, question) {
    const cleanQ = question.trim().toLowerCase();
    const hasNegation = NEGATION_RE.test(cleanQ);
    const wordCount = cleanQ.split(/\s+/).length;

    const sSolved = scoreTermList(cleanQ, mystery.solvedTerms);
    let sYes = scoreTermList(cleanQ, mystery.yesTerms);
    let sNo = scoreTermList(cleanQ, mystery.noTerms);

    if (sSolved >= 3 || (sSolved >= 2 && wordCount >= 3 && sNo === 0 && !hasNegation)) {
      return { verdict: 'SOLVED', engine: 'Smart Matcher (Offline)' };
    }

    // Simple flip when question is phrased negatively ("Was he NOT driving?")
    if (hasNegation && (sYes > 0 || sNo > 0)) {
      const tmp = sYes;
      sYes = sNo;
      sNo = tmp;
    }

    if (sNo > sYes && sNo >= 2) {
      return { verdict: 'NO', engine: 'Smart Matcher (Offline)' };
    }
    if (sYes > sNo && sYes >= 2) {
      return { verdict: 'YES', engine: 'Smart Matcher (Offline)' };
    }
    if (sYes > 0 && sNo === 0) {
      return { verdict: 'YES', engine: 'Smart Matcher (Offline)' };
    }
    if (sNo > 0 && sYes === 0) {
      return { verdict: 'NO', engine: 'Smart Matcher (Offline)' };
    }
    return { verdict: 'IRRELEVANT', engine: 'Smart Matcher (Offline)' };
  }

  function evaluateQuestion(mystery, question) {
    const result = evaluateOffline(mystery, question);
    if (!state.aiStrictMode && result.verdict === 'IRRELEVANT' && mystery.nudge) {
      result.nudge = mystery.nudge;
    }
    return result;
  }

  // ==========================================================================
  // SHARED COMPONENTS: KlassKitSets & KlassKitBulkImport
  // ==========================================================================
  function initSharedComponents() {
    if (window.KlassKitSets && typeof window.KlassKitSets.create === 'function') {
      try {
        setsController = window.KlassKitSets.create({
          appId: APP_ID,
          cloudToolKey: 'detective_stories',
          accentColor: 'blue',
          unitLabel: 'case',
          unitLabelPlural: 'cases',
          title: 'Case Packs',
          storageKey: STORAGE_KEY,
          libraryKey: SETS_LIBRARY_KEY,
          metaKey: SETS_META_KEY,
          onToast: toast,
          getWorkspace: () => ({ ...state }),
          applyWorkspace: (payload) => {
            const incoming = Array.isArray(payload) ? payload : payload?.cases;
            if (!Array.isArray(incoming) || !incoming.length) return;
            const normalized = incoming.map((c, i) => normalizeCase(c, i)).filter(Boolean);
            if (!normalized.length) return;
            state.cases = normalized;
            state.activeCaseId = normalized.some((c) => c.id === payload?.activeCaseId)
              ? payload.activeCaseId
              : normalized[0].id;
            saveState({ immediate: true });
            render();
          },
          getSetMeta: (rec) => {
            const list = rec?.cases || rec?.data?.cases || [];
            return Array.isArray(list) ? `${list.length} ${list.length === 1 ? 'case' : 'cases'}` : '';
          }
        });
        setsController.initLocal?.();
        setsController.syncFromCloud?.();
      } catch (_) {
        setsController = null;
      }
    }

    if (window.KlassKitBulkImport && typeof window.KlassKitBulkImport.create === 'function') {
      bulkImporter = window.KlassKitBulkImport.create({
        title: 'Paste Mystery Cases',
        subtitle: 'Add one or more ESL Yes/No mysteries separated by ---',
        accentColor: 'orange',
        unitLabel: 'case',
        unitLabelPlural: 'cases',
        placeholder: DATA.BULK_IMPORT_TEMPLATE,
        template: DATA.AI_PROMPT_TEMPLATE,
        guideItems: [
          { label: 'TITLE:', desc: 'Short classroom-friendly mystery name' },
          { label: 'PREMISE:', desc: '2–3 sentences students hear (no spoilers)' },
          { label: 'CLUE 1–3:', desc: 'Three helpful progressive clues' },
          { label: 'ANSWER:', desc: 'Full solution behind the locked curtain' },
          { label: 'YES / NO / SOLVED:', desc: 'Comma-separated keywords for Solo Practice' }
        ],
        tips: [
          'Separate multiple cases with --- on its own line.',
          'Use Copy Template to paste new cases quickly (everything runs 100% offline).'
        ],
        parse: parseBulkCasesText,
        onImport: (parsed) => {
          if (!parsed.length) {
            toast('Please check the format — each case needs TITLE, PREMISE, and ANSWER.', 'warning');
            return;
          }
          state.cases = [...parsed, ...state.cases];
          state.activeCaseId = parsed[0].id;
          state.activeTab = 'library';
          saveState({ immediate: true, dirtySets: true });
          toast(`Added ${parsed.length} new ${parsed.length === 1 ? 'case' : 'cases'}!`, 'success');
          render();
        }
      });
    }
  }

  function parseBulkCasesText(text) {
    const blocks = String(text || '')
      .split(/^\s*---+\s*$/m)
      .map((b) => b.trim())
      .filter(Boolean);
    const results = [];
    blocks.forEach((block, idx) => {
      const fields = { clues: ['', '', ''] };
      block.split(/\r?\n/).forEach((line) => {
        const m = line.match(/^([A-Za-z0-9 ]+):\s*(.+)$/);
        if (!m) return;
        const k = m[1].trim().toUpperCase();
        const v = m[2].trim();
        if (k === 'TITLE') fields.title = v;
        else if (k === 'CEFR') fields.cefr = v;
        else if (k === 'GENRE') fields.genre = v;
        else if (k === 'MINUTES' || k === 'MINS') fields.minutes = v;
        else if (k === 'PREMISE' || k === 'STORY') fields.premise = v;
        else if (k === 'CLUE 1' || k === 'CLUE1') fields.clues[0] = v;
        else if (k === 'CLUE 2' || k === 'CLUE2') fields.clues[1] = v;
        else if (k === 'CLUE 3' || k === 'CLUE3') fields.clues[2] = v;
        else if (k === 'ANSWER' || k === 'SOLUTION') fields.answer = v;
        else if (k === 'NUDGE' || k === 'HINT') fields.nudge = v;
        else if (k === 'YES') fields.yesTerms = v;
        else if (k === 'NO') fields.noTerms = v;
        else if (k === 'SOLVED') fields.solvedTerms = v;
      });
      const norm = normalizeCase({ ...fields, origin: 'Imported' }, idx);
      if (norm) results.push(norm);
    });
    return results;
  }

  // ==========================================================================
  // RENDERING HELPERS
  // ==========================================================================
  function syncTabButtons() {
    document.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === state.activeTab);
    });
  }

  function renderRatingButtons(caseId, current) {
    return [1, 2, 3, 4, 5].map((n) => `
      <button type="button" data-action="rate" data-case-id="${escapeHtml(caseId)}" data-val="${n}"
              class="w-6 h-6 rounded-lg flex items-center justify-center border border-line transition-transform hover:scale-110 ${n <= current ? 'kk-fill-orange' : 'bg-surface-muted text-ink-muted'}"
              title="Rate ${n} / 5" aria-label="Rate ${n} out of 5">
        <i data-lucide="award" class="w-3.5 h-3.5"></i>
      </button>
    `).join('');
  }

  // ==========================================================================
  // VIEW 1: CLASS HOST (1366x768 two-column classroom stage)
  // ==========================================================================
  function renderHostView() {
    const c = getActiveCase();
    const caseIdx = getActiveCaseIndex();
    const clues = getRevealedClues(c.id);
    const isSolved = !!state.solved[c.id];
    const answerOpen = !!state.answerRevealed[c.id];
    const log = state.questionLogs[c.id] || [];
    const rating = getCaseRating(c);

    return `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-3.5 h-full min-h-0 ${state.focusBoard ? 'is-focus-board' : ''}">
        <!-- LEFT / DOMINANT STAGE: THE CASE BOARD -->
        <section class="ds-host-main lg:col-span-7 flex flex-col min-h-0">
          <div class="ds-card p-3.5 lg:p-4 flex flex-col gap-3 h-full min-h-0 lg:overflow-y-auto pane-scroll">
            <!-- Case Navigation & Badges -->
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-1.5 mb-1.5">
                  <span class="ds-badge bg-surface-muted text-ink">#${caseIdx + 1}/${state.cases.length}</span>
                  <span class="ds-badge kk-fill-blue">${escapeHtml(c.cefr)}</span>
                  <span class="ds-badge bg-surface-muted text-ink">${escapeHtml(c.genre)}</span>
                  <span class="ds-badge bg-card text-ink"><i data-lucide="clock" class="w-3 h-3"></i>${c.minutes}m</span>
                  ${isSolved ? '<span class="ds-badge stamp-solved"><i data-lucide="check-circle-2" class="w-3 h-3"></i>SOLVED</span>' : ''}
                </div>
                <h1 class="font-display font-bold uppercase text-xl lg:text-2xl leading-tight text-ink truncate">${escapeHtml(c.title)}</h1>
              </div>

              <div class="flex items-center gap-1 shrink-0">
                <button type="button" data-action="prev-case" class="ds-btn-sm kk-fill-card w-8 h-8" title="Previous case" aria-label="Previous case">
                  <i data-lucide="chevron-left" class="w-4 h-4"></i>
                </button>
                <button type="button" data-action="next-case" class="ds-btn-sm kk-fill-card w-8 h-8" title="Next case" aria-label="Next case">
                  <i data-lucide="chevron-right" class="w-4 h-4"></i>
                </button>
                <button type="button" data-action="random-case" class="ds-btn-sm kk-fill-orange w-8 h-8" title="Pick a random case" aria-label="Pick a random case">
                  <i data-lucide="shuffle" class="w-3.5 h-3.5"></i>
                </button>
                <button type="button" data-action="toggle-focus" class="hidden lg:inline-flex ds-btn-sm ${state.focusBoard ? 'kk-fill-blue' : 'kk-fill-card'} px-2.5 h-8 text-[11px] uppercase" title="Expand board for reading aloud">
                  <i data-lucide="${state.focusBoard ? 'columns-2' : 'expand'}" class="w-3.5 h-3.5"></i>
                  <span>${state.focusBoard ? 'Show Panel' : 'Focus'}</span>
                </button>
              </div>
            </div>

            <!-- Premise Card (Projector-readable) -->
            <div class="ds-surface p-3.5 lg:p-4 flex flex-col gap-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="font-mono text-[11px] font-bold uppercase tracking-wider text-ink-muted">Read Aloud — Case Mystery</span>
                <div class="flex items-center gap-1.5">
                  <div class="hidden sm:flex items-center gap-1" title="Class Rating">
                    ${renderRatingButtons(c.id, rating)}
                  </div>
                  <button type="button" data-action="host-peek" class="ds-btn-sm kk-fill-pink px-2.5 py-1 text-[11px] uppercase">
                    <i data-lucide="eye-off" class="w-3.5 h-3.5"></i> Host Peek
                  </button>
                </div>
              </div>
              <p class="ds-premise-text text-ink">${escapeHtml(c.premise)}</p>
            </div>

            <!-- 3 Progressive Clue Cards -->
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              ${c.clues.map((clueText, i) => `
                <div class="ds-card-sm p-3 flex flex-col justify-between gap-2 ${clues[i] ? 'bg-card' : 'bg-surface-muted'}">
                  <div class="flex items-center justify-between">
                    <span class="font-mono text-[11px] font-bold uppercase text-ink">Clue ${i + 1}</span>
                    <i data-lucide="${clues[i] ? 'unlock' : 'lock'}" class="w-3.5 h-3.5 ${clues[i] ? 'text-green-ink' : 'text-ink-muted'}"></i>
                  </div>
                  ${clues[i]
                    ? `<p class="text-sm font-bold leading-snug text-ink">${escapeHtml(clueText)}</p>`
                    : `<button type="button" data-action="reveal-clue" data-index="${i}" class="ds-btn-sm kk-fill-orange w-full py-2 text-xs uppercase">
                         Reveal Clue ${i + 1}${state.scoringEnabled ? ' (-10)' : ''}
                       </button>`
                  }
                </div>
              `).join('')}
            </div>

            <!-- Answer Curtain -->
            <div class="mt-auto pt-1">
              ${answerOpen ? `
                <div class="ds-card-sm kk-fill-green p-3.5 ds-pop">
                  <div class="flex items-center justify-between gap-2 mb-1">
                    <span class="font-display font-bold uppercase text-sm flex items-center gap-1.5">
                      <i data-lucide="check-circle-2" class="w-4 h-4"></i> Final Solution
                    </span>
                    <div class="flex items-center gap-1.5">
                      <button type="button" data-action="reset-case" class="ds-btn-sm kk-fill-card px-2 py-1 text-[11px] uppercase">Replay</button>
                      <button type="button" data-action="hide-answer" class="ds-btn-sm kk-fill-card px-2 py-1 text-[11px] uppercase">Hide</button>
                    </div>
                  </div>
                  <p class="text-base font-extrabold leading-snug">${escapeHtml(c.answer)}</p>
                </div>
              ` : `
                <div class="ds-curtain p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div class="flex items-center gap-2.5">
                    <div class="w-9 h-9 rounded-xl bg-card border-2 border-line flex items-center justify-center shrink-0 text-ink">
                      <i data-lucide="shield-alert" class="w-4 h-4"></i>
                    </div>
                    <div>
                      <div class="font-display font-bold uppercase text-sm text-ink">Answer Curtain Locked</div>
                      <div class="text-xs font-bold text-ink-muted">Safe for projectors — reveals only when you click.</div>
                    </div>
                  </div>
                  <div class="flex items-center gap-2 shrink-0">
                    <button type="button" data-action="reset-case" class="ds-btn-sm kk-fill-card px-2.5 py-2 text-xs uppercase" title="Reset clues and question log">
                      <i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i>
                    </button>
                    <button type="button" data-action="reveal-answer" class="ds-btn kk-fill-blue px-3.5 py-2 text-xs">
                      <i data-lucide="eye" class="w-4 h-4"></i> Reveal Solution
                    </button>
                  </div>
                </div>
              `}
            </div>
          </div>
        </section>

        <!-- RIGHT PANEL: TEAMS + LIVE Q&A STAMPS -->
        <aside class="ds-host-side lg:col-span-5 flex flex-col gap-3 min-h-0">
          <!-- Team Scoreboard -->
          <div class="ds-card p-3 shrink-0">
            <div class="flex flex-wrap items-center justify-between gap-1.5 mb-2">
              <div class="flex items-center gap-1.5">
                <span class="font-display font-bold uppercase text-sm text-ink">Teams</span>
                <button type="button" data-action="toggle-scoring" class="ds-badge cursor-pointer ${state.scoringEnabled ? 'kk-fill-green' : 'bg-surface-muted text-ink'}">
                  Scores: ${state.scoringEnabled ? 'ON' : 'OFF'}
                </button>
                ${state.teamOrder.length < 4 ? `
                  <button type="button" data-action="add-team" class="ds-btn-sm kk-fill-card px-1.5 py-0.5 text-[10px] uppercase" title="Add team (max 4)">
                    <i data-lucide="plus" class="w-3 h-3"></i>
                  </button>
                ` : ''}
              </div>
              <div class="flex items-center gap-1">
                <button type="button" data-action="reset-scores" class="ds-btn-sm kk-fill-card px-2 py-1 text-[10px] uppercase" title="Reset team scores">
                  <i data-lucide="rotate-ccw" class="w-3 h-3"></i>
                </button>
                <button type="button" data-action="switch-turn" class="ds-btn-sm kk-fill-card px-2 py-1 text-[11px] uppercase">
                  <i data-lucide="arrow-left-right" class="w-3.5 h-3.5"></i> Turn
                </button>
              </div>
            </div>

            <div class="grid ${state.teamOrder.length >= 3 ? 'grid-cols-2' : 'grid-cols-2'} gap-2">
              ${state.teamOrder.map((key) => {
                const t = getTeam(key);
                const active = state.activeTeam === key;
                return `
                  <div class="ds-team-card p-2 ${active ? 'is-turn' : ''}">
                    <div class="flex items-center justify-between gap-1 mb-0.5">
                      <input type="text" data-team-name="${escapeHtml(key)}" value="${escapeHtml(t.name)}"
                             placeholder="Team ${escapeHtml(key)}" aria-label="Team ${escapeHtml(key)} name"
                             class="bg-transparent font-display font-bold text-xs uppercase text-ink w-full outline-none truncate" />
                      ${active
                        ? '<button type="button" data-action="select-team" data-team="' + escapeHtml(key) + '" class="ds-badge kk-fill-blue text-[9px] px-1.5 py-0.5 shrink-0">TURN</button>'
                        : `<button type="button" data-action="select-team" data-team="${escapeHtml(key)}" class="text-[9px] font-mono font-bold uppercase text-ink-muted hover:text-ink shrink-0">SET</button>`
                      }
                      ${state.teamOrder.length > 2 ? `
                        <button type="button" data-action="remove-team" data-team="${escapeHtml(key)}" class="text-ink-muted hover:text-ink p-0.5 shrink-0" title="Remove team" aria-label="Remove team">
                          <i data-lucide="x" class="w-3 h-3"></i>
                        </button>
                      ` : ''}
                    </div>
                    <div class="flex items-center justify-between">
                      <span class="font-mono font-bold text-lg leading-none text-ink">${t.score}</span>
                      <span class="font-mono text-[10px] font-bold text-ink-muted">${t.questions} Qs</span>
                    </div>
                    <div class="flex items-center gap-1 mt-1.5">
                      <button type="button" data-action="score" data-team="${escapeHtml(key)}" data-delta="10" class="ds-btn-sm kk-fill-green flex-1 py-0.5 text-[10px]">+10</button>
                      <button type="button" data-action="score" data-team="${escapeHtml(key)}" data-delta="-10" class="ds-btn-sm kk-fill-pink flex-1 py-0.5 text-[10px]">-10</button>
                      <button type="button" data-action="score" data-team="${escapeHtml(key)}" data-delta="100" class="ds-btn-sm kk-fill-blue flex-1 py-0.5 text-[10px]">+100</button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <!-- Live Q&A Stamps & Question Log -->
          <div class="ds-card p-3 flex flex-col gap-2 flex-1 min-h-0">
            <div class="flex items-center justify-between">
              <span class="font-display font-bold uppercase text-sm text-ink">Live Q&amp;A Stamps</span>
              <button type="button" data-action="toggle-starters" class="text-[11px] font-bold text-ink-muted hover:text-ink flex items-center gap-1">
                <i data-lucide="message-square-plus" class="w-3.5 h-3.5"></i>
                ${state.showStarters ? 'Hide' : 'Show'} Starters
              </button>
            </div>

            ${state.showStarters ? `
              <div class="flex flex-wrap gap-1">
                ${DATA.QUESTION_STARTERS.slice(0, 6).map((s) => `
                  <button type="button" data-action="starter" data-target="host-q-input" data-text="${escapeHtml(s)}"
                          class="ds-badge bg-surface-muted text-ink cursor-pointer hover:opacity-80">
                    ${escapeHtml(s)}...?
                  </button>
                `).join('')}
              </div>
            ` : ''}

            <input id="host-q-input" type="text" class="ds-input py-2 text-sm" placeholder="Type student's Yes/No question (optional)..." autocomplete="off" />

            <div class="grid grid-cols-4 gap-1.5">
              <button type="button" data-action="stamp" data-verdict="YES" class="ds-btn stamp-yes py-2 text-xs">YES</button>
              <button type="button" data-action="stamp" data-verdict="NO" class="ds-btn stamp-no py-2 text-xs">NO</button>
              <button type="button" data-action="stamp" data-verdict="IRRELEVANT" class="ds-btn stamp-irrelevant py-2 text-[11px]" title="Not relevant to the mystery">IRREL.</button>
              <button type="button" data-action="stamp" data-verdict="SOLVED" class="ds-btn stamp-solved py-2 text-xs">SOLVED!</button>
            </div>

            <div class="flex items-center justify-between pt-0.5">
              <span class="font-mono text-[10px] font-bold uppercase text-ink-muted">Question Log (${log.length})</span>
              ${log.length ? '<button type="button" data-action="clear-log" class="text-[10px] font-bold uppercase text-ink-muted hover:text-ink">Clear Log</button>' : ''}
            </div>

            <div class="flex-1 min-h-[110px] overflow-y-auto pane-scroll flex flex-col gap-1.5 pr-1">
              ${log.length === 0
                ? '<div class="ds-surface p-3.5 text-center text-xs font-bold text-ink-muted">No questions stamped yet. Ask a Yes/No question and stamp the answer!</div>'
                : log.slice().reverse().map((entry) => `
                  <div class="ds-surface px-2.5 py-2 flex items-center justify-between gap-2 ds-pop">
                    <div class="min-w-0 flex items-center gap-2">
                      <span class="ds-badge text-[10px] px-2 py-0.5 shrink-0 ${VERDICT_META[entry.verdict]?.cls || 'stamp-irrelevant'}">${escapeHtml(VERDICT_META[entry.verdict]?.short || entry.verdict)}</span>
                      <span class="text-xs font-bold text-ink truncate">${escapeHtml(entry.text)}</span>
                    </div>
                    <button type="button" data-action="del-log" data-id="${escapeHtml(entry.id)}" class="p-1 text-ink-muted hover:text-ink shrink-0" title="Remove entry" aria-label="Remove entry">
                      <i data-lucide="x" class="w-3.5 h-3.5"></i>
                    </button>
                  </div>
                `).join('')
              }
            </div>
          </div>
        </aside>
      </div>
    `;
  }

  // ==========================================================================
  // VIEW 2: SOLO PRACTICE (100% Offline Zero-Spoiler Keyword Host)
  // ==========================================================================
  function renderAiView() {
    const c = getActiveCase();
    const clues = getRevealedClues(c.id);
    const log = state.aiLogs[c.id] || [];
    const isSolved = !!state.solved[c.id];
    const nextClueIndex = clues.findIndex((v) => !v);

    return `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-3.5 h-full min-h-0">
        <!-- Left: Mystery & Controls -->
        <section class="lg:col-span-5 flex flex-col min-h-0 lg:overflow-y-auto pane-scroll">
          <div class="ds-card p-3.5 lg:p-4 flex flex-col gap-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-1.5">
                <span class="ds-badge kk-fill-blue">${escapeHtml(c.cefr)}</span>
                <span class="ds-badge bg-surface-muted text-ink">${escapeHtml(c.genre)}</span>
                ${isSolved ? '<span class="ds-badge stamp-solved"><i data-lucide="check-circle-2" class="w-3 h-3"></i>SOLVED</span>' : ''}
              </div>
              <span class="ds-badge bg-card text-ink">
                <i data-lucide="cpu" class="w-3 h-3"></i>
                Offline Matcher
              </span>
            </div>

            <div class="flex items-center justify-between gap-2">
              <h1 class="font-display font-bold uppercase text-xl leading-tight text-ink truncate">${escapeHtml(c.title)}</h1>
              <div class="flex items-center gap-1 shrink-0">
                <button type="button" data-action="prev-case" class="ds-btn-sm kk-fill-card w-7 h-7" aria-label="Previous case"><i data-lucide="chevron-left" class="w-4 h-4"></i></button>
                <button type="button" data-action="next-case" class="ds-btn-sm kk-fill-card w-7 h-7" aria-label="Next case"><i data-lucide="chevron-right" class="w-4 h-4"></i></button>
              </div>
            </div>

            <div class="ds-surface p-3.5">
              <p class="ds-premise-text text-ink" style="font-size: clamp(1rem, 1.15vw + 0.5rem, 1.25rem);">${escapeHtml(c.premise)}</p>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <button type="button" data-action="toggle-ai-strict" class="ds-btn-sm flex-1 px-3 py-2 text-xs uppercase ${state.aiStrictMode ? 'kk-fill-green' : 'kk-fill-orange'}">
                <i data-lucide="shield-check" class="w-3.5 h-3.5"></i>
                Strict Host: ${state.aiStrictMode ? 'ON (No Hints)' : 'Hints ON'}
              </button>
            </div>

            <div class="flex flex-col gap-2">
              <button type="button" data-action="ai-reveal-clue" ${nextClueIndex === -1 ? 'disabled' : ''} class="ds-btn kk-fill-orange w-full py-2 text-xs">
                <i data-lucide="lightbulb" class="w-4 h-4"></i>
                ${nextClueIndex === -1 ? 'All 3 Clues Revealed' : `Need a Clue? (${nextClueIndex + 1}/3)`}
              </button>
              ${c.clues.map((txt, i) => (clues[i] ? `
                <div class="ds-surface p-2.5 text-xs font-bold text-ink flex items-start gap-2">
                  <span class="ds-badge kk-fill-orange text-[10px] px-1.5 py-0.5 shrink-0">C${i + 1}</span>
                  <span>${escapeHtml(txt)}</span>
                </div>
              ` : '')).join('')}
            </div>
          </div>
        </section>

        <!-- Right: Zero-Spoiler Chat -->
        <section class="lg:col-span-7 flex flex-col min-h-0">
          <div class="ds-card p-3.5 lg:p-4 flex flex-col gap-2.5 flex-1 min-h-[380px]">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2 text-ink">
                <i data-lucide="cpu" class="w-5 h-5"></i>
                <span class="font-display font-bold uppercase text-base">Zero-Spoiler Solo Host</span>
              </div>
              ${log.length ? '<button type="button" data-action="ai-clear" class="text-[11px] font-bold uppercase text-ink-muted hover:text-ink">Start Fresh</button>' : ''}
            </div>

            <div id="ai-log-scroll" class="flex-1 min-h-0 overflow-y-auto pane-scroll flex flex-col gap-2 pr-1">
              ${log.length === 0 ? `
                <div class="ds-surface p-6 text-center flex flex-col items-center gap-2 my-auto">
                  <i data-lucide="help-circle" class="w-8 h-8 text-ink-muted"></i>
                  <div class="font-display font-bold uppercase text-sm text-ink">Ask a Yes / No Question</div>
                  <p class="text-xs font-bold text-ink-muted max-w-md">
                    In Strict Host mode, every question gets stamped <strong>YES</strong>, <strong>NO</strong>, <strong>IRRELEVANT</strong>, or <strong>SOLVED!</strong> — zero spoiler leaks.
                  </p>
                </div>
              ` : log.map((item) => `
                <div class="ds-surface p-3 flex flex-col gap-1 ds-pop">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-sm font-extrabold text-ink">${escapeHtml(item.text)}</span>
                    <span class="ds-badge shrink-0 ${VERDICT_META[item.verdict]?.cls || 'stamp-irrelevant'}">${escapeHtml(VERDICT_META[item.verdict]?.label || item.verdict)}</span>
                  </div>
                  ${item.nudge ? `<div class="text-xs font-bold italic text-ink-muted">Hint: ${escapeHtml(item.nudge)}</div>` : ''}
                  ${item.warning ? `<div class="text-xs font-bold text-orange-ink">${escapeHtml(item.warning)}</div>` : ''}
                </div>
              `).join('')}
            </div>

            <div class="flex flex-wrap gap-1.5">
              ${DATA.QUESTION_STARTERS.slice(0, 5).map((s) => `
                <button type="button" data-action="starter" data-target="ai-q-input" data-text="${escapeHtml(s)}"
                        class="ds-badge bg-surface-muted text-ink cursor-pointer hover:opacity-80">
                  ${escapeHtml(s)}...?
                </button>
              `).join('')}
            </div>

            <form id="ai-form" class="flex items-center gap-2">
              <input id="ai-q-input" type="text" class="ds-input py-2 text-sm" placeholder="Ask a Yes/No question (e.g., Did they break something?)" autocomplete="off" />
              <button type="submit" id="ai-submit-btn" class="ds-btn kk-fill-blue px-5 py-2 text-sm shrink-0">Ask</button>
            </form>
          </div>
        </section>
      </div>
    `;
  }

  // ==========================================================================
  // VIEW 3: CASE LIBRARY (Filterable Catalog + Case Packs + Paste Cases)
  // ==========================================================================
  function getFilteredCases() {
    const f = state.filters;
    const query = f.search.trim().toLowerCase();
    return state.cases.filter((c) => {
      if (f.cefr !== 'All' && c.cefr !== f.cefr) return false;
      if (f.genre !== 'All' && c.genre !== f.genre) return false;
      const solved = !!state.solved[c.id];
      if (f.status === 'Solved' && !solved) return false;
      if (f.status === 'Unsolved' && solved) return false;
      const isCustom = !DEFAULT_CASE_IDS.has(c.id);
      if (f.origin === 'Starter' && isCustom) return false;
      if (f.origin === 'Custom' && !isCustom) return false;
      if (query) {
        const hay = `${c.title} ${c.premise} ${c.genre}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }

  function renderLibraryGridHtml() {
    const filtered = getFilteredCases();
    if (!filtered.length) {
      return `
        <div class="ds-card p-8 text-center">
          <div class="font-display font-bold uppercase text-lg text-ink">No Matching Cases</div>
          <p class="text-sm font-bold text-ink-muted mt-1">Try clearing a filter or create a new mystery with + New Case.</p>
        </div>
      `;
    }
    return `
      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
        ${filtered.map((c, idx) => {
          const solved = !!state.solved[c.id];
          const isCustom = !DEFAULT_CASE_IDS.has(c.id);
          const rating = getCaseRating(c);
          return `
            <article class="ds-card p-4 flex flex-col justify-between gap-3">
              <div class="flex flex-col gap-2">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="ds-badge bg-surface-muted text-ink">#${idx + 1}</span>
                    <span class="ds-badge kk-fill-blue">${escapeHtml(c.cefr)}</span>
                    <span class="ds-badge bg-surface-muted text-ink">${escapeHtml(c.genre)}</span>
                    <span class="ds-badge bg-card text-ink">${c.minutes}m</span>
                  </div>
                  ${solved ? '<span class="ds-badge stamp-solved"><i data-lucide="check" class="w-3 h-3"></i>Solved</span>' : ''}
                </div>
                <h2 class="font-display font-bold uppercase text-lg leading-snug text-ink">${escapeHtml(c.title)}</h2>
                <p class="text-xs font-bold line-clamp-3 leading-relaxed text-ink-muted">${escapeHtml(c.premise)}</p>
              </div>
              <div class="flex flex-col gap-2 pt-2 border-t-2 border-line-muted">
                <div class="flex items-center justify-between text-[11px] font-bold text-ink-muted">
                  <span class="flex items-center gap-1"><i data-lucide="${c.origin === 'Imported' ? 'clipboard-paste' : 'shield-check'}" class="w-3.5 h-3.5"></i>${escapeHtml(c.origin)}</span>
                  <span class="flex items-center gap-1 font-mono text-ink"><i data-lucide="award" class="w-3.5 h-3.5 text-orange-ink"></i>${rating}/5</span>
                </div>
                <div class="flex items-center gap-2">
                  <button type="button" data-action="play-host" data-case-id="${escapeHtml(c.id)}" class="ds-btn-sm kk-fill-blue flex-1 py-2 text-xs uppercase">
                    <i data-lucide="presentation" class="w-3.5 h-3.5"></i> Host
                  </button>
                  <button type="button" data-action="play-ai" data-case-id="${escapeHtml(c.id)}" class="ds-btn-sm kk-fill-green flex-1 py-2 text-xs uppercase">
                    <i data-lucide="cpu" class="w-3.5 h-3.5"></i> Solo
                  </button>
                  <button type="button" data-action="edit-case" data-case-id="${escapeHtml(c.id)}" class="ds-btn-sm kk-fill-card p-2" title="${isCustom ? 'Edit custom case' : 'Edit or duplicate case'}" aria-label="Edit case">
                    <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                  </button>
                </div>
              </div>
            </article>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderLibraryView() {
    const f = state.filters;
    const genres = ['All', ...new Set(state.cases.map((c) => c.genre))];

    return `
      <div class="flex flex-col gap-3 h-full min-h-0">
        <div class="ds-card p-3 flex flex-wrap items-center gap-2 shrink-0">
          <div class="flex-1 min-w-[180px]">
            <input id="lib-search" type="text" value="${escapeHtml(f.search)}" class="ds-input py-1.5 text-sm" placeholder="Search title, story, or genre..." />
          </div>
          <select id="lib-cefr" class="ds-input w-auto py-1.5 text-xs font-mono" aria-label="Filter by level">
            ${['All', 'A1', 'A2', 'B1', 'B2'].map((v) => `<option value="${v}" ${f.cefr === v ? 'selected' : ''}>Level: ${v}</option>`).join('')}
          </select>
          <select id="lib-genre" class="ds-input w-auto py-1.5 text-xs font-mono" aria-label="Filter by genre">
            ${genres.map((g) => `<option value="${escapeHtml(g)}" ${f.genre === g ? 'selected' : ''}>${g === 'All' ? 'Topic: All' : escapeHtml(g)}</option>`).join('')}
          </select>
          <select id="lib-status" class="ds-input w-auto py-1.5 text-xs font-mono" aria-label="Filter by status">
            ${['All', 'Solved', 'Unsolved'].map((v) => `<option value="${v}" ${f.status === v ? 'selected' : ''}>Status: ${v}</option>`).join('')}
          </select>
          <select id="lib-origin" class="ds-input w-auto py-1.5 text-xs font-mono" aria-label="Filter by pack">
            ${['All', 'Starter', 'Custom'].map((v) => `<option value="${v}" ${f.origin === v ? 'selected' : ''}>Pack: ${v}</option>`).join('')}
          </select>
          <button type="button" data-action="open-bulk" class="ds-btn-sm kk-fill-card px-2.5 py-1.5 text-xs uppercase">
            <i data-lucide="clipboard-paste" class="w-3.5 h-3.5"></i> Paste Cases
          </button>
          <button type="button" data-action="open-sets" class="ds-btn-sm kk-fill-card px-2.5 py-1.5 text-xs uppercase">
            <i data-lucide="folder-open" class="w-3.5 h-3.5"></i> Case Packs
          </button>
          <button type="button" data-action="random-case" class="ds-btn-sm kk-fill-orange px-2.5 py-1.5 text-xs uppercase">
            <i data-lucide="shuffle" class="w-3.5 h-3.5"></i> Surprise Me
          </button>
        </div>

        <div id="library-grid-wrap" class="flex-1 min-h-0 overflow-y-auto pane-scroll pr-1 pb-3">
          ${renderLibraryGridHtml()}
        </div>
      </div>
    `;
  }

  function renderLibraryGridOnly() {
    const wrap = document.getElementById('library-grid-wrap');
    if (!wrap) return;
    wrap.innerHTML = renderLibraryGridHtml();
    refreshIcons(wrap);
  }

  // ==========================================================================
  // VIEW 4: STUDENT VIEW (?player) — SPOILER-FREE PROJECTOR MIRROR
  // ==========================================================================
  function renderPlayerView() {
    const p = playerData || getPublicPayload();
    if (!dom.workspace) return;
    const revealedClues = Array.isArray(p.revealedClues) ? p.revealedClues : [null, null, null];
    const order = Array.isArray(p.teamOrder) ? p.teamOrder : ['A', 'B'];
    const log = Array.isArray(p.log) ? p.log : [];

    dom.workspace.innerHTML = `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 h-full min-h-0">
        <section class="lg:col-span-8 flex flex-col gap-3 min-h-0">
          <div class="ds-card p-5 lg:p-6 flex flex-col gap-4 h-full min-h-0 overflow-y-auto pane-scroll">
            <div class="flex flex-wrap items-center gap-2">
              <span class="ds-badge kk-fill-blue text-xs">${escapeHtml(p.cefr)}</span>
              <span class="ds-badge bg-surface-muted text-ink text-xs">${escapeHtml(p.genre)}</span>
              <span class="ds-badge bg-card text-ink text-xs"><i data-lucide="clock" class="w-3.5 h-3.5"></i>${p.minutes}m</span>
              ${p.solved ? '<span class="ds-badge stamp-solved text-xs"><i data-lucide="check-circle-2" class="w-3.5 h-3.5"></i>CASE SOLVED!</span>' : ''}
            </div>
            <h1 class="font-display font-bold uppercase text-2xl lg:text-4xl leading-tight text-ink">${escapeHtml(p.title)}</h1>
            <div class="ds-surface p-5 lg:p-6">
              <p class="ds-player-premise text-ink">${escapeHtml(p.premise)}</p>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              ${revealedClues.map((txt, i) => `
                <div class="ds-card-sm p-3.5 ${txt ? 'bg-card' : 'bg-surface-muted'}">
                  <div class="flex items-center justify-between mb-1.5">
                    <span class="font-mono text-xs font-bold uppercase text-ink">Clue ${i + 1}</span>
                    <i data-lucide="${txt ? 'unlock' : 'lock'}" class="w-4 h-4 ${txt ? 'text-green-ink' : 'text-ink-muted'}"></i>
                  </div>
                  ${txt
                    ? `<p class="text-base font-extrabold leading-snug text-ink">${escapeHtml(txt)}</p>`
                    : '<p class="text-sm font-bold text-ink-muted italic">Locked</p>'
                  }
                </div>
              `).join('')}
            </div>

            ${p.answer ? `
              <div class="ds-card-sm kk-fill-green p-4 lg:p-5 ds-pop mt-auto">
                <div class="font-display font-bold uppercase text-base flex items-center gap-2 mb-1">
                  <i data-lucide="check-circle-2" class="w-5 h-5"></i> Final Solution
                </div>
                <p class="text-lg lg:text-xl font-extrabold leading-relaxed">${escapeHtml(p.answer)}</p>
              </div>
            ` : ''}
          </div>
        </section>

        <aside class="lg:col-span-4 flex flex-col gap-3 min-h-0">
          ${p.scoringEnabled !== false ? `
            <div class="ds-card p-3.5 shrink-0">
              <div class="font-display font-bold uppercase text-sm text-ink mb-2">Scoreboard</div>
              <div class="grid grid-cols-2 gap-2">
                ${order.map((key) => {
                  const t = (p.teams && p.teams[key]) || { name: `Team ${key}`, score: 0, questions: 0 };
                  const isTurn = p.activeTeam === key;
                  return `
                    <div class="ds-team-card p-2.5 ${isTurn ? 'is-turn' : ''}">
                      <div class="flex items-center justify-between gap-1 mb-1">
                        <span class="font-display font-bold text-xs uppercase text-ink truncate">${escapeHtml(t.name)}</span>
                        ${isTurn ? '<span class="ds-badge kk-fill-blue text-[9px] px-1.5 py-0.5">TURN</span>' : ''}
                      </div>
                      <div class="font-mono font-bold text-2xl leading-none text-ink">${t.score}</div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          ` : ''}

          <div class="ds-card p-3.5 flex flex-col gap-2 flex-1 min-h-0">
            <div class="font-display font-bold uppercase text-sm text-ink">Class Clues Log (${log.length})</div>
            <div class="flex-1 min-h-0 overflow-y-auto pane-scroll flex flex-col gap-1.5">
              ${log.length === 0
                ? '<div class="ds-surface p-4 text-center text-sm font-bold text-ink-muted">Ask a Yes/No question to start!</div>'
                : log.slice().reverse().map((entry) => `
                  <div class="ds-surface px-3 py-2 flex items-center gap-2">
                    <span class="ds-badge text-[10px] px-2 py-0.5 shrink-0 ${VERDICT_META[entry.verdict]?.cls || 'stamp-irrelevant'}">${escapeHtml(VERDICT_META[entry.verdict]?.short || entry.verdict)}</span>
                    <span class="text-sm font-bold text-ink truncate">${escapeHtml(entry.text)}</span>
                  </div>
                `).join('')
              }
            </div>
          </div>
        </aside>
      </div>
    `;
    refreshIcons(dom.workspace);
  }

  // ==========================================================================
  // MODALS: HOST PEEK & CASE MAKER (+ Backup / Restore)
  // ==========================================================================
  function openHostPeekModal() {
    const c = getActiveCase();
    openModal(`
      <div class="flex items-center justify-between gap-2 mb-3">
        <div class="flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-xl kk-fill-pink border-2 border-line flex items-center justify-center shrink-0">
            <i data-lucide="eye-off" class="w-5 h-5"></i>
          </div>
          <div>
            <h2 class="font-display font-bold uppercase text-lg leading-none text-ink">Secret Host View</h2>
            <p class="text-xs font-bold text-pink-ink mt-0.5">Look away from the projector before opening!</p>
          </div>
        </div>
        <button type="button" data-action="close-modal" class="ds-btn-sm kk-fill-card p-2" aria-label="Close">
          <i data-lucide="x" class="w-4 h-4"></i>
        </button>
      </div>
      <div class="flex flex-col gap-3">
        <div class="ds-surface p-3.5">
          <div class="font-mono text-[10px] font-bold uppercase text-ink-muted mb-1">Full Solution</div>
          <p class="text-base font-extrabold leading-relaxed text-ink">${escapeHtml(c.answer)}</p>
        </div>
        <div class="ds-surface p-3.5">
          <div class="font-mono text-[10px] font-bold uppercase text-ink-muted mb-1">Teacher Hint</div>
          <p class="text-sm font-bold text-ink">${escapeHtml(c.nudge || 'Ask students to question their first assumption.')}</p>
        </div>
        <div class="ds-surface p-3.5">
          <div class="font-mono text-[10px] font-bold uppercase text-ink-muted mb-1">All 3 Clues</div>
          <ol class="list-decimal list-inside text-sm font-bold text-ink space-y-1">
            ${c.clues.map((cl) => `<li>${escapeHtml(cl)}</li>`).join('')}
          </ol>
        </div>
      </div>
    `);
  }

  function openCaseMakerModal(editId = null) {
    const existing = editId ? state.cases.find((c) => c.id === editId) : null;
    const isEdit = !!existing;
    openModal(`
      <div class="flex items-center justify-between gap-2 mb-3">
        <h2 class="font-display font-bold uppercase text-lg text-ink">${isEdit ? 'Edit Mystery Case' : 'Case Maker — New Mystery'}</h2>
        <button type="button" data-action="close-modal" class="ds-btn-sm kk-fill-card p-2" aria-label="Close">
          <i data-lucide="x" class="w-4 h-4"></i>
        </button>
      </div>
      <form id="case-maker-form" class="flex flex-col gap-2.5 text-sm">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label class="font-mono text-[10px] font-bold uppercase text-ink-muted">Title</label>
            <input name="title" value="${escapeHtml(existing?.title || '')}" class="ds-input py-2 text-sm" placeholder="Untitled Mystery" />
          </div>
          <div class="grid grid-cols-3 gap-2">
            <div>
              <label class="font-mono text-[10px] font-bold uppercase text-ink-muted">Level</label>
              <select name="cefr" class="ds-input py-2 text-xs font-mono">
                ${['A1', 'A2', 'B1', 'B2'].map((v) => `<option value="${v}" ${(existing?.cefr || 'A2') === v ? 'selected' : ''}>${v}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="font-mono text-[10px] font-bold uppercase text-ink-muted">Mins</label>
              <input name="minutes" type="number" min="2" max="25" value="${existing?.minutes || 6}" class="ds-input py-2 text-xs font-mono" />
            </div>
            <div>
              <label class="font-mono text-[10px] font-bold uppercase text-ink-muted">Source</label>
              <select name="origin" class="ds-input py-2 text-xs">
                <option value="Human-Written" ${(existing?.origin || 'Human-Written') === 'Human-Written' ? 'selected' : ''}>Human</option>
                <option value="Imported" ${existing?.origin === 'Imported' ? 'selected' : ''}>Imported</option>
              </select>
            </div>
          </div>
        </div>
        <div>
          <label class="font-mono text-[10px] font-bold uppercase text-ink-muted">Topic</label>
          <input name="genre" value="${escapeHtml(existing?.genre || '')}" class="ds-input py-2 text-sm" placeholder="Everyday" />
        </div>
        <div>
          <label class="font-mono text-[10px] font-bold uppercase text-ink-muted">Mystery Story (Read aloud to class)</label>
          <textarea name="premise" required rows="3" class="ds-input py-2 text-sm" placeholder="Write a short, surprising situation without giving away the answer..."></textarea>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div>
            <label class="font-mono text-[10px] font-bold uppercase text-ink-muted">Clue 1</label>
            <input name="clue1" value="${escapeHtml(existing?.clues?.[0] || '')}" class="ds-input py-2 text-xs" placeholder="First gentle clue" />
          </div>
          <div>
            <label class="font-mono text-[10px] font-bold uppercase text-ink-muted">Clue 2</label>
            <input name="clue2" value="${escapeHtml(existing?.clues?.[1] || '')}" class="ds-input py-2 text-xs" placeholder="Second clue" />
          </div>
          <div>
            <label class="font-mono text-[10px] font-bold uppercase text-ink-muted">Clue 3</label>
            <input name="clue3" value="${escapeHtml(existing?.clues?.[2] || '')}" class="ds-input py-2 text-xs" placeholder="Big final clue" />
          </div>
        </div>
        <div>
          <label class="font-mono text-[10px] font-bold uppercase text-ink-muted">Full Solution</label>
          <textarea name="answer" required rows="2" class="ds-input py-2 text-sm" placeholder="Explain the clever answer..."></textarea>
        </div>
        <div>
          <label class="font-mono text-[10px] font-bold uppercase text-ink-muted">Teacher Hint (optional)</label>
          <input name="nudge" value="${escapeHtml(existing?.nudge || '')}" class="ds-input py-2 text-xs" placeholder="Short spoiler-free nudge for stuck classes" />
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div>
            <label class="font-mono text-[10px] font-bold uppercase text-ink-muted">YES Words (commas)</label>
            <input name="yesTerms" value="${escapeHtml((existing?.yesTerms || []).join(', '))}" class="ds-input py-2 text-xs" placeholder="e.g. fish, bowl, water" />
          </div>
          <div>
            <label class="font-mono text-[10px] font-bold uppercase text-ink-muted">NO Words (commas)</label>
            <input name="noTerms" value="${escapeHtml((existing?.noTerms || []).join(', '))}" class="ds-input py-2 text-xs" placeholder="e.g. cat, dog, cup" />
          </div>
          <div>
            <label class="font-mono text-[10px] font-bold uppercase text-ink-muted">Solved Phrases (commas)</label>
            <input name="solvedTerms" value="${escapeHtml((existing?.solvedTerms || []).join(', '))}" class="ds-input py-2 text-xs" placeholder="e.g. goldfish, fishbowl" />
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t-2 border-line-muted">
          <div class="flex flex-wrap items-center gap-1.5">
            <button type="button" data-action="export-backup" class="ds-btn-sm kk-fill-card px-2.5 py-1.5 text-xs uppercase">Save Backup</button>
            <label class="ds-btn-sm kk-fill-card px-2.5 py-1.5 text-xs uppercase cursor-pointer">
              Load Backup
              <input id="studio-import-input" type="file" accept=".json" class="hidden" />
            </label>
            <button type="button" data-action="open-bulk" class="ds-btn-sm kk-fill-card px-2.5 py-1.5 text-xs uppercase">Paste Cases</button>
            <button type="button" data-action="restore-starters" class="ds-btn-sm bg-surface-muted text-ink px-2.5 py-1.5 text-xs uppercase">Starter Cases</button>
          </div>
          <div class="flex items-center gap-2">
            ${isEdit ? `<button type="button" data-action="delete-case" data-case-id="${escapeHtml(existing.id)}" class="ds-btn-sm kk-fill-pink px-3 py-2 text-xs uppercase">Delete</button>` : ''}
            <button type="submit" data-edit-id="${escapeHtml(existing?.id || '')}" class="ds-btn kk-fill-green px-4 py-2 text-xs">
              ${isEdit ? 'Save Case' : 'Create Case'}
            </button>
          </div>
        </div>
      </form>
    `);

    const form = document.getElementById('case-maker-form');
    if (form && existing) {
      form.elements.premise.value = existing.premise || '';
      form.elements.answer.value = existing.answer || '';
    }
  }

  function exportBackupFile() {
    const blob = new Blob([JSON.stringify(state.cases, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'klasskit-detective-stories.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Backup saved (.json)!', 'success');
  }

  // ==========================================================================
  // RENDER DISPATCH
  // ==========================================================================
  function render() {
    if (IS_PLAYER) {
      renderPlayerView();
      return;
    }
    syncTabButtons();
    if (!dom.workspace) return;
    if (state.activeTab === 'host') dom.workspace.innerHTML = renderHostView();
    else if (state.activeTab === 'ai') dom.workspace.innerHTML = renderAiView();
    else dom.workspace.innerHTML = renderLibraryView();
    refreshIcons(dom.workspace);
  }

  // ==========================================================================
  // VERDICT STAMPING
  // ==========================================================================
  function stampHostVerdict(verdict) {
    const meta = VERDICT_META[verdict];
    if (!meta) return;
    const c = getActiveCase();
    const qInput = document.getElementById('host-q-input');
    const text = qInput?.value.trim() || `(Stamped: ${meta.label})`;

    if (!state.questionLogs[c.id]) state.questionLogs[c.id] = [];
    state.questionLogs[c.id].push({
      id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      text,
      verdict,
      team: state.activeTeam,
      ts: Date.now()
    });

    if (state.scoringEnabled) {
      const team = getTeam(state.activeTeam);
      team.questions += 1;
      if (verdict === 'SOLVED') team.score += 100;
      state.teams[state.activeTeam] = team;
    }

    if (verdict === 'SOLVED') {
      state.solved[c.id] = true;
      state.answerRevealed[c.id] = true;
      triggerConfetti();
      toast(`${getTeam(state.activeTeam).name} solved the case!`, 'success');
    }

    SFX[meta.sfx]?.();
    triggerStampFlash(verdict);
    saveState({ immediate: true, flashVerdict: verdict });
    render();
    document.getElementById('host-q-input')?.focus();
  }

  // ==========================================================================
  // DELEGATED ACTION HANDLER (Single Listener, Zero Re-Bind Leaks)
  // ==========================================================================
  async function handleAction(action, el) {
    const c = getActiveCase();

    switch (action) {
      case 'close-modal':
        closeModal();
        return;
      case 'prev-case':
        stepCase(-1);
        return;
      case 'next-case':
        stepCase(1);
        return;
      case 'random-case': {
        const pool = state.cases.filter((item) => item.id !== state.activeCaseId);
        const list = pool.length ? pool : state.cases;
        const pick = list[Math.floor(Math.random() * list.length)];
        if (pick) {
          switchToCase(pick.id, 'host');
          toast(`Loaded: ${pick.title}`, 'info');
        }
        return;
      }
      case 'toggle-focus':
        state.focusBoard = !state.focusBoard;
        SFX.click();
        saveState({ immediate: true });
        render();
        return;
      case 'rate': {
        const id = el.dataset.caseId;
        state.ratings[id] = parseInt(el.dataset.val, 10) || 4;
        SFX.click();
        saveState();
        render();
        return;
      }
      case 'host-peek':
        SFX.click();
        openHostPeekModal();
        return;
      case 'reveal-clue': {
        const idx = parseInt(el.dataset.index, 10);
        const clues = getRevealedClues(c.id);
        if (idx >= 0 && idx < 3 && !clues[idx]) {
          clues[idx] = true;
          if (state.scoringEnabled && state.teams[state.activeTeam]) {
            state.teams[state.activeTeam].score -= 10;
          }
          SFX.clue();
          saveState({ immediate: true });
          render();
        }
        return;
      }
      case 'reveal-answer':
        state.answerRevealed[c.id] = true;
        SFX.solved();
        saveState({ immediate: true });
        render();
        return;
      case 'hide-answer':
        state.answerRevealed[c.id] = false;
        SFX.click();
        saveState({ immediate: true });
        render();
        return;
      case 'reset-case': {
        const ok = await askConfirm('Reset this case?', 'This locks all 3 clues, hides the solution, and clears this case’s question log.', { confirmText: 'Reset Case' });
        if (!ok) return;
        state.revealedClues[c.id] = [false, false, false];
        state.answerRevealed[c.id] = false;
        state.solved[c.id] = false;
        state.questionLogs[c.id] = [];
        SFX.click();
        saveState({ immediate: true });
        render();
        return;
      }
      case 'toggle-scoring':
        state.scoringEnabled = !state.scoringEnabled;
        SFX.click();
        saveState({ immediate: true });
        render();
        return;
      case 'add-team':
        addTeam();
        return;
      case 'remove-team':
        removeTeam(el.dataset.team);
        return;
      case 'select-team':
        if (state.teamOrder.includes(el.dataset.team)) {
          state.activeTeam = el.dataset.team;
          SFX.click();
          saveState({ immediate: true });
          render();
        }
        return;
      case 'switch-turn': {
        const curIdx = state.teamOrder.indexOf(state.activeTeam);
        state.activeTeam = state.teamOrder[(curIdx + 1) % state.teamOrder.length];
        SFX.click();
        saveState({ immediate: true });
        render();
        return;
      }
      case 'reset-scores': {
        const ok = await askConfirm('Reset team scores?', 'Set every team back to 0 points and 0 questions.', { confirmText: 'Reset Scores' });
        if (!ok) return;
        state.teamOrder.forEach((k) => {
          if (state.teams[k]) {
            state.teams[k].score = 0;
            state.teams[k].questions = 0;
          }
        });
        SFX.click();
        saveState({ immediate: true });
        render();
        return;
      }
      case 'score': {
        const key = el.dataset.team;
        const delta = parseInt(el.dataset.delta, 10) || 0;
        if (state.teams[key]) {
          state.teams[key].score += delta;
          SFX.click();
          saveState({ immediate: true });
          render();
        }
        return;
      }
      case 'toggle-starters':
        state.showStarters = !state.showStarters;
        SFX.click();
        saveState();
        render();
        return;
      case 'starter': {
        const inp = document.getElementById(el.dataset.target);
        if (inp) {
          inp.value = el.dataset.text || '';
          inp.focus();
          SFX.click();
        }
        return;
      }
      case 'stamp':
        stampHostVerdict(el.dataset.verdict);
        return;
      case 'del-log': {
        state.questionLogs[c.id] = (state.questionLogs[c.id] || []).filter((e) => e.id !== el.dataset.id);
        SFX.click();
        saveState({ immediate: true });
        render();
        return;
      }
      case 'clear-log': {
        const ok = await askConfirm('Clear question log?', 'Remove all stamped questions for this case?', { confirmText: 'Clear Log' });
        if (!ok) return;
        state.questionLogs[c.id] = [];
        SFX.click();
        saveState({ immediate: true });
        render();
        return;
      }
      case 'toggle-ai-strict':
        state.aiStrictMode = !state.aiStrictMode;
        SFX.click();
        saveState();
        render();
        return;
      case 'ai-reveal-clue': {
        const clues = getRevealedClues(c.id);
        const nextIdx = clues.findIndex((v) => !v);
        if (nextIdx >= 0) {
          clues[nextIdx] = true;
          SFX.clue();
          saveState({ immediate: true });
          render();
        }
        return;
      }
      case 'ai-clear':
        state.aiLogs[c.id] = [];
        SFX.click();
        saveState();
        render();
        return;
      case 'play-host':
        switchToCase(el.dataset.caseId, 'host');
        return;
      case 'play-ai':
        switchToCase(el.dataset.caseId, 'ai');
        return;
      case 'edit-case':
        SFX.click();
        openCaseMakerModal(el.dataset.caseId);
        return;
      case 'open-bulk':
        closeModal();
        if (bulkImporter && typeof bulkImporter.open === 'function') {
          bulkImporter.open();
        } else {
          toast('Paste Cases modal is still loading.', 'warning');
        }
        return;
      case 'open-sets':
        if (setsController && typeof setsController.openLibrary === 'function') {
          setsController.openLibrary();
        } else {
          toast('Case Packs library is available after sign-in.', 'info');
        }
        return;
      case 'export-backup':
        exportBackupFile();
        return;
      case 'restore-starters': {
        const ok = await askConfirm('Restore starter cases?', 'Replace the current list with the 10 built-in starter mysteries?', { confirmText: 'Restore' });
        if (!ok) return;
        state.cases = deepClone(DATA.DEFAULT_CASES);
        state.activeCaseId = state.cases[0].id;
        closeModal();
        SFX.click();
        saveState({ immediate: true, dirtySets: true });
        toast('Restored 10 starter cases.', 'success');
        render();
        return;
      }
      case 'delete-case': {
        const ok = await askConfirm('Delete this case?', 'This removes the mystery from your current list.', { confirmText: 'Delete', variant: 'danger' });
        if (!ok) return;
        const id = el.dataset.caseId;
        state.cases = state.cases.filter((item) => item.id !== id);
        if (!state.cases.length) state.cases = deepClone(DATA.DEFAULT_CASES);
        if (state.activeCaseId === id) state.activeCaseId = state.cases[0].id;
        closeModal();
        SFX.click();
        saveState({ immediate: true, dirtySets: true });
        toast('Case removed.', 'info');
        render();
        return;
      }
    }
  }

  function handleAiSubmit(form) {
    const inp = form.querySelector('#ai-q-input');
    const text = inp?.value.trim();
    if (!text) return;

    const c = getActiveCase();
    if (!state.aiLogs[c.id]) state.aiLogs[c.id] = [];

    if (NON_YES_NO_RE.test(text)) {
      state.aiLogs[c.id].push({
        id: `ai-${Date.now()}`,
        text,
        verdict: 'IRRELEVANT',
        warning: 'Try a Yes/No question starting with Did..., Was..., or Is...?'
      });
      SFX.irrelevant();
      saveState();
      render();
      return;
    }

    const submitBtn = form.querySelector('#ai-submit-btn');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = '...';
    }

    const res = evaluateQuestion(c, text);
    state.aiLogs[c.id].push({
      id: `ai-${Date.now()}`,
      text,
      verdict: res.verdict,
      nudge: res.nudge || '',
      warning: res.warning || ''
    });

    const meta = VERDICT_META[res.verdict] || VERDICT_META.IRRELEVANT;
    SFX[meta.sfx]?.();
    triggerStampFlash(res.verdict);

    if (res.verdict === 'SOLVED') {
      state.solved[c.id] = true;
      triggerConfetti();
      toast('You solved the mystery!', 'success');
    }

    saveState({ immediate: true });
    render();
    const sc = document.getElementById('ai-log-scroll');
    if (sc) sc.scrollTop = sc.scrollHeight;
  }

  function handleCaseMakerSubmit(form) {
    const fd = new FormData(form);
    const editId = form.querySelector('button[type="submit"]')?.dataset.editId || '';
    const existing = editId ? state.cases.find((item) => item.id === editId) : null;
    const rawTitle = String(fd.get('title') || '').trim();
    const rawGenre = String(fd.get('genre') || '').trim();

    const obj = normalizeCase({
      id: existing ? existing.id : `custom-${Date.now()}`,
      slug: slugify(rawTitle || 'Untitled Mystery'),
      title: rawTitle || 'Untitled Mystery',
      cefr: fd.get('cefr'),
      genre: rawGenre || 'Everyday',
      minutes: fd.get('minutes'),
      origin: fd.get('origin'),
      rating: existing ? existing.rating : 5,
      premise: fd.get('premise'),
      clues: [fd.get('clue1'), fd.get('clue2'), fd.get('clue3')],
      answer: fd.get('answer'),
      nudge: fd.get('nudge'),
      yesTerms: fd.get('yesTerms'),
      noTerms: fd.get('noTerms'),
      solvedTerms: fd.get('solvedTerms')
    });

    if (!obj) {
      toast('Please fill in both the Mystery Story and Full Solution.', 'warning');
      return;
    }

    if (existing) {
      const idx = state.cases.findIndex((item) => item.id === existing.id);
      if (idx >= 0) state.cases[idx] = obj;
      toast('Case updated!', 'success');
    } else {
      state.cases.unshift(obj);
      state.activeCaseId = obj.id;
      toast('New case created!', 'success');
    }

    closeModal();
    SFX.yes();
    saveState({ immediate: true, dirtySets: true });
    render();
  }

  function bindGlobalListeners() {
    // Delegated click handler for workspace & modal
    const clickHandler = (ev) => {
      const actionEl = ev.target.closest('[data-action]');
      if (!actionEl) return;
      handleAction(actionEl.dataset.action, actionEl);
    };
    dom.workspace?.addEventListener('click', clickHandler);
    dom.modalContent?.addEventListener('click', clickHandler);

    // Close modal on backdrop click
    dom.modalRoot?.addEventListener('click', (ev) => {
      if (ev.target === dom.modalRoot) closeModal();
    });

    // Delegated form submissions
    const submitHandler = (ev) => {
      if (ev.target.id === 'ai-form') {
        ev.preventDefault();
        handleAiSubmit(ev.target);
      } else if (ev.target.id === 'case-maker-form') {
        ev.preventDefault();
        handleCaseMakerSubmit(ev.target);
      }
    };
    dom.workspace?.addEventListener('submit', submitHandler);
    dom.modalContent?.addEventListener('submit', submitHandler);

    // Delegated input / change handlers (no focus loss on search!)
    dom.workspace?.addEventListener('input', (ev) => {
      const t = ev.target;
      if (t.id === 'lib-search') {
        state.filters.search = t.value;
        if (searchTimer) clearTimeout(searchTimer);
        searchTimer = setTimeout(() => {
          renderLibraryGridOnly();
          scheduleSave();
        }, 90);
      } else if (t.dataset.teamName) {
        const key = t.dataset.teamName;
        if (state.teams[key]) {
          state.teams[key].name = t.value.trim() || `Team ${key}`;
          scheduleSave();
          broadcastSnapshot();
        }
      }
    });

    dom.workspace?.addEventListener('change', (ev) => {
      const t = ev.target;
      if (t.id === 'lib-cefr') {
        state.filters.cefr = t.value;
        renderLibraryGridOnly();
        scheduleSave();
      } else if (t.id === 'lib-genre') {
        state.filters.genre = t.value;
        renderLibraryGridOnly();
        scheduleSave();
      } else if (t.id === 'lib-status') {
        state.filters.status = t.value;
        renderLibraryGridOnly();
        scheduleSave();
      } else if (t.id === 'lib-origin') {
        state.filters.origin = t.value;
        renderLibraryGridOnly();
        scheduleSave();
      }
    });

    // Backup JSON file import
    dom.modalContent?.addEventListener('change', (ev) => {
      if (ev.target.id !== 'studio-import-input') return;
      const file = ev.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const arr = JSON.parse(String(reader.result));
          if (!Array.isArray(arr) || !arr.length) throw new Error('Invalid');
          const clean = arr.map((item, i) => normalizeCase(item, i)).filter(Boolean);
          if (!clean.length) throw new Error('Empty');
          state.cases = clean;
          state.activeCaseId = clean[0].id;
          closeModal();
          SFX.yes();
          saveState({ immediate: true, dirtySets: true });
          toast(`Loaded ${clean.length} cases from backup!`, 'success');
          render();
        } catch (_) {
          toast('That file could not be read. Please choose a valid backup (.json).', 'error');
        }
      };
      reader.readAsText(file);
    });

    // Header mode tabs
    document.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeTab = btn.dataset.tab;
        SFX.click();
        saveState();
        render();
      });
    });

    // Timer controls
    dom.timerSelect?.addEventListener('change', () => {
      stopTimer();
      timerDuration = parseInt(dom.timerSelect.value, 10) || 0;
      timerSeconds = timerDuration;
      updateTimerUI();
      SFX.click();
      broadcastSnapshot();
    });
    dom.timerToggle?.addEventListener('click', toggleTimer);
    dom.timerReset?.addEventListener('click', () => {
      stopTimer();
      timerSeconds = timerDuration;
      updateTimerUI();
      SFX.click();
      broadcastSnapshot();
    });

    // SFX mute toggle
    const syncSfxIcon = () => {
      if (!dom.sfxToggle) return;
      dom.sfxToggle.innerHTML = `<i data-lucide="${sfxEnabled ? 'volume-2' : 'volume-x'}" class="w-4 h-4"></i>`;
      refreshIcons(dom.sfxToggle);
    };
    dom.sfxToggle?.addEventListener('click', () => {
      sfxEnabled = !sfxEnabled;
      saveSfxPref();
      syncSfxIcon();
      if (sfxEnabled) SFX.click();
    });
    syncSfxIcon();

    // Fullscreen toggle
    const syncFsIcon = () => {
      if (!dom.fullscreenBtn) return;
      dom.fullscreenBtn.innerHTML = `<i data-lucide="${document.fullscreenElement ? 'minimize-2' : 'maximize-2'}" class="w-4 h-4"></i>`;
      refreshIcons(dom.fullscreenBtn);
    };
    dom.fullscreenBtn?.addEventListener('click', () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
    });
    document.addEventListener('fullscreenchange', syncFsIcon);

    // New Case button
    dom.newCaseBtn?.addEventListener('click', () => {
      SFX.click();
      openCaseMakerModal(null);
    });

    // Keyboard shortcuts (Escape closes modal, F toggles fullscreen when not typing)
    document.addEventListener('keydown', (ev) => {
      const tag = ev.target?.tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (ev.key === 'Escape' && dom.modalRoot && !dom.modalRoot.classList.contains('hidden')) {
        closeModal();
        return;
      }
      if (!typing && !ev.ctrlKey && !ev.metaKey && !ev.altKey && (ev.key === 'f' || ev.key === 'F')) {
        ev.preventDefault();
        dom.fullscreenBtn?.click();
      }
    });

    // Clean teardown
    window.addEventListener('pagehide', () => {
      if (timerInterval) clearInterval(timerInterval);
      if (saveTimer) flushSave();
      if (bc) {
        try { bc.close(); } catch (_) {}
      }
    });
  }

  function applyUrlCaseParam() {
    const params = new URLSearchParams(location.search);
    const paramSlug = params.get('case');
    const hashSlug = location.hash.startsWith('#case=') ? decodeURIComponent(location.hash.slice(6)) : '';
    const slug = paramSlug || hashSlug;
    if (!slug) return;
    const found = state.cases.find((c) => c.slug === slug || c.id === slug);
    if (found) {
      state.activeCaseId = found.id;
      state.activeTab = 'host';
    }
  }

  // ==========================================================================
  // INIT
  // ==========================================================================
  function init() {
    dom.workspace = document.getElementById('workspace');
    dom.modalRoot = document.getElementById('modal-root');
    dom.modalContent = document.getElementById('modal-content');
    dom.stampFlash = document.getElementById('stamp-flash');
    dom.stampFlashPill = document.getElementById('stamp-flash-pill');
    dom.confettiLayer = document.getElementById('confetti-layer');
    dom.timerSelect = document.getElementById('timer-select');
    dom.timerDisplay = document.getElementById('timer-display');
    dom.timerToggle = document.getElementById('timer-toggle');
    dom.timerReset = document.getElementById('timer-reset');
    dom.sfxToggle = document.getElementById('sfx-toggle');
    dom.fullscreenBtn = document.getElementById('fullscreen-btn');
    dom.newCaseBtn = document.getElementById('new-case-btn');
    dom.headerSubtitle = document.getElementById('header-subtitle');

    if (IS_PLAYER) {
      document.documentElement.classList.add('player-mode');
      if (dom.headerSubtitle) dom.headerSubtitle.textContent = 'Student View';
      initBroadcastChannel();
      renderPlayerView();
      return;
    }

    applyUrlCaseParam();
    initBroadcastChannel();
    initSharedComponents();
    bindGlobalListeners();
    updateTimerUI();
    render();
    broadcastSnapshot();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
