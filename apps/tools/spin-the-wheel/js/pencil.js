/**
 * Class Spinner (5 Pointer Skins + Drag-Flick Physics) — SpinSuite
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'class_spinner_library_v2';
  const SESSION_STORAGE_KEY = 'class_spinner_session';
  const SESSION_KEY = 'class_spinner_session_state';

  const appState = {
    data: {
      name: '',
      players: [],
      history: [],
      totalSpins: 0
    },
    activeId: null
  };

  let csSetsLib = null;
  let csInitializing = true;
  let csApplyingWorkspace = false;
  let csResolveSeq = 0;
  let bulkModal = null;
  let studentSync = null;
  let qcCtrl = null;

  let currentSpinnerType = 'pencil';
  let eliminatedIndices = new Set();
  let autoHideWinner = false;
  try {
    autoHideWinner = localStorage.getItem('class_spinner_autoHide') === 'true';
  } catch (_) {}
  let currentRotation = 0;
  let isSpinning = false;
  let isMuted = false;
  let spinDuration = 4;
  let lastWinner = null;
  let winnerModalVisible = false;

  const optText = (p) => (typeof p === 'object' && p !== null ? String(p.name || p.text || '') : String(p || ''));
  const optImg = (p) => (typeof p === 'object' && p !== null ? String(p.img || '') : '');

  function getSpinnerSVGs() {
    return {
      pencil: `<svg viewBox="0 0 400 400" class="w-[74%] h-[74%] pointer-events-none">
        <defs>
          <linearGradient id="pencilBarrel" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="var(--color-orange)" />
            <stop offset="50%" stop-color="var(--color-green)" />
            <stop offset="100%" stop-color="var(--color-orange)" />
          </linearGradient>
        </defs>
        <path d="M178 338 H222 V358 C222 372 178 372 178 358 V338 Z" fill="var(--color-pink)" stroke="var(--border-primary)" stroke-width="5" />
        <rect x="176" y="308" width="48" height="30" fill="var(--bg-tertiary)" stroke="var(--border-primary)" stroke-width="5" />
        <rect x="178" y="92" width="44" height="216" fill="url(#pencilBarrel)" stroke="var(--border-primary)" stroke-width="5" />
        <path d="M178 92 L200 32 L222 92 Z" fill="var(--surface-card)" stroke="var(--border-primary)" stroke-width="5" stroke-linejoin="round" />
        <path d="M200 32 L191 56 H209 Z" fill="var(--border-primary)" />
        <circle cx="200" cy="200" r="10" fill="var(--surface-card)" stroke="var(--border-primary)" stroke-width="4" />
      </svg>`,

      marker: `<svg viewBox="0 0 400 400" class="w-[74%] h-[74%] pointer-events-none">
        <path d="M188 32 L212 32 L216 66 H184 Z" fill="var(--color-pink)" stroke="var(--border-primary)" stroke-width="5" stroke-linejoin="round" />
        <rect x="174" y="66" width="52" height="54" rx="8" fill="var(--color-blue)" stroke="var(--border-primary)" stroke-width="5" />
        <rect x="170" y="116" width="60" height="236" rx="10" fill="var(--surface-card)" stroke="var(--border-primary)" stroke-width="5" />
        <rect x="182" y="136" width="36" height="170" rx="6" fill="var(--color-blue)" opacity="0.85" />
        <rect x="176" y="346" width="48" height="20" rx="5" fill="var(--bg-tertiary)" stroke="var(--border-primary)" stroke-width="4" />
        <circle cx="200" cy="200" r="10" fill="var(--surface-card)" stroke="var(--border-primary)" stroke-width="4" />
      </svg>`,

      finger: `<svg viewBox="0 0 400 400" class="w-[74%] h-[74%] pointer-events-none">
        <path d="M162 204 V50 C162 32 198 32 198 50 V182" fill="var(--surface-card)" stroke="var(--border-primary)" stroke-width="5" stroke-linejoin="round" />
        <path d="M170 52 C170 43 190 43 190 52 V68 H170 Z" fill="var(--color-pink)" stroke="var(--border-primary)" stroke-width="3.5" />
        <rect x="198" y="168" width="28" height="58" rx="14" fill="var(--surface-card)" stroke="var(--border-primary)" stroke-width="5" />
        <rect x="226" y="176" width="27" height="54" rx="13" fill="var(--surface-card)" stroke="var(--border-primary)" stroke-width="5" />
        <rect x="253" y="188" width="25" height="48" rx="12" fill="var(--surface-card)" stroke="var(--border-primary)" stroke-width="5" />
        <path d="M148 214 H278 V270 C278 298 254 316 226 316 H172 C152 316 142 296 142 272 V230 C142 220 144 214 148 214 Z" fill="var(--surface-card)" stroke="var(--border-primary)" stroke-width="5" stroke-linejoin="round" />
        <path d="M132 214 C132 190 166 190 168 214 L172 248 C174 264 146 270 136 254 C131 244 132 226 132 214 Z" fill="var(--surface-card)" stroke="var(--border-primary)" stroke-width="5" stroke-linejoin="round" />
        <rect x="158" y="316" width="102" height="46" rx="12" fill="var(--color-blue)" stroke="var(--border-primary)" stroke-width="5" />
        <circle cx="200" cy="200" r="10" fill="var(--color-orange)" stroke="var(--border-primary)" stroke-width="4" />
      </svg>`,

      bottle: `<svg viewBox="0 0 400 400" class="w-[74%] h-[74%] pointer-events-none">
        <rect x="180" y="28" width="40" height="26" rx="6" fill="var(--color-pink)" stroke="var(--border-primary)" stroke-width="5" />
        <path d="M184 54 H216 V112 L252 164 V348 C252 362 240 370 226 370 H174 C160 370 148 362 148 348 V164 L184 112 Z" fill="var(--color-green)" stroke="var(--border-primary)" stroke-width="5" stroke-linejoin="round" />
        <rect x="150" y="200" width="100" height="92" fill="var(--surface-card)" stroke="var(--border-primary)" stroke-width="4.5" />
        <line x1="168" y1="230" x2="232" y2="230" stroke="var(--border-primary)" stroke-width="5" stroke-linecap="round" />
        <line x1="178" y1="256" x2="222" y2="256" stroke="var(--color-orange)" stroke-width="5" stroke-linecap="round" />
        <circle cx="200" cy="200" r="10" fill="var(--surface-card)" stroke="var(--border-primary)" stroke-width="4" />
      </svg>`,

      arrow: `<svg viewBox="0 0 400 400" class="w-[74%] h-[74%] pointer-events-none">
        <path d="M200 28 L254 128 H220 V356 H180 V128 H146 Z" fill="var(--color-pink)" stroke="var(--border-primary)" stroke-width="5" stroke-linejoin="round" />
        <circle cx="200" cy="200" r="11" fill="var(--surface-card)" stroke="var(--border-primary)" stroke-width="4" />
      </svg>`
    };
  }

  function setSpinnerType(type) {
    const svgs = getSpinnerSVGs();
    const safeType = svgs[type] ? type : 'pencil';
    currentSpinnerType = safeType;
    const wrapper = document.getElementById('spinner-wrapper');
    if (wrapper) wrapper.innerHTML = svgs[safeType];

    document.querySelectorAll('.spinner-option').forEach((el) => el.classList.remove('active'));
    document.getElementById(`spinner-${safeType}`)?.classList.add('active');
    document.querySelectorAll('[data-quick-spinner]').forEach((el) => {
      el.classList.toggle('active', el.getAttribute('data-quick-spinner') === safeType);
    });

    try { localStorage.setItem('class_spinner_type', safeType); } catch (_) {}
    onContentChange();
  }

  // ==================== PERSISTENCE ====================
  function getPencilWorkspaceSnapshot() {
    return {
      name: String(appState.data.name || ''),
      players: Array.isArray(appState.data.players) ? [...appState.data.players] : [],
      history: Array.isArray(appState.data.history) ? [...appState.data.history] : [],
      totalSpins: Number(appState.data.totalSpins || 0)
    };
  }

  async function resolvePencilImages() {
    const seq = ++csResolveSeq;
    if (typeof isSandbox === 'function' && isSandbox()) return;
    const changedA = await window.SpinSuite.resolveImages(appState.data.players, 'img');
    const changedB = await window.SpinSuite.resolveImages(appState.data.history, 'img');
    if (seq !== csResolveSeq) return;
    if (changedA || changedB) updateUI();
  }

  function applyPencilWorkspaceData(ws, ctx = {}) {
    csApplyingWorkspace = true;
    try {
      const cloneItems = (arr) => arr.map((item) => (item && typeof item === 'object' ? { ...item } : item));
      if (Array.isArray(ws)) {
        appState.data = {
          name: ctx?.record?.title || '',
          players: cloneItems(ws),
          history: [],
          totalSpins: 0
        };
      } else {
        const d = ws && typeof ws === 'object' ? ws : {};
        appState.data = {
          name: typeof d.name === 'string' ? d.name : (ctx?.record?.title || ''),
          players: Array.isArray(d.players) ? cloneItems(d.players) : [],
          history: Array.isArray(d.history) ? cloneItems(d.history) : [],
          totalSpins: Number(d.totalSpins || 0)
        };
      }
      if (ctx && ctx.record && ctx.record.id !== undefined) {
        appState.activeId = ctx.record.id;
      } else if (ctx && ctx.source === 'blank') {
        appState.activeId = null;
      }
      if (ctx && (ctx.source === 'library' || ctx.source === 'blank')) {
        eliminatedIndices.clear();
      }
      updateUI();
      resolvePencilImages();
    } finally {
      csApplyingWorkspace = false;
    }
  }

  function normalizePencilSetRecord(item, fallbackIdPrefix = 'cs') {
    if (!item || typeof item !== 'object') return null;
    const title = String(item.title || item.name || 'Untitled List').trim() || 'Untitled List';
    const ts = item.lastUsed || item.updatedAt || item.updated || item.createdAt || Date.now();
    return {
      ...item,
      id: item.id !== undefined && item.id !== null ? item.id : `${fallbackIdPrefix}_${Date.now()}`,
      title,
      name: title,
      players: Array.isArray(item.players) ? [...item.players] : [],
      history: Array.isArray(item.history) ? [...item.history] : [],
      totalSpins: Number(item.totalSpins || 0),
      createdAt: item.createdAt || ts,
      updatedAt: item.updatedAt || ts,
      lastUsed: item.lastUsed || ts,
      usageCount: item.usageCount || 0
    };
  }

  function onContentChange() {
    if (studentSync) studentSync.broadcastState();
    if (csInitializing || csApplyingWorkspace || !csSetsLib) return;
    try {
      const aid = csSetsLib.getActiveId();
      localStorage.setItem('class_spinner_activeId', aid !== null && aid !== undefined ? String(aid) : 'null');
    } catch (_) {}
    csSetsLib.markDirty();
  }

  // ==================== UI RENDERING ====================
  function updateUI() {
    renderPlayers();
    renderPlayerChips();
    updateHistoryDisplay();
    updateStats();

    const disp = document.getElementById('duration-display');
    const slider = document.getElementById('duration-slider');
    if (disp) disp.textContent = `${spinDuration}s`;
    if (slider) slider.value = String(spinDuration);
    if (qcCtrl && document.activeElement?.id !== 'ss-quick-textarea') {
      qcCtrl.syncQuickText();
    }
  }

  function getActivePlayers() {
    return appState.data.players
      .map((p, i) => ({ raw: p, name: optText(p), img: optImg(p), originalIndex: i }))
      .filter((p) => !eliminatedIndices.has(p.originalIndex));
  }

  function renderPlayers() {
    const board = document.getElementById('game-board');
    const container = document.getElementById('players-container');
    if (!board || !container) return;

    container.innerHTML = '';
    const activePlayers = getActivePlayers();
    const total = appState.data.players.length;
    const activeCount = activePlayers.length;

    const pill = document.getElementById('active-pill');
    if (pill) pill.textContent = `Active: ${activeCount} / ${total}`;
    const chipBadge = document.getElementById('active-chip-badge');
    if (chipBadge) chipBadge.textContent = `${activeCount} active`;
    const restoreBtn = document.getElementById('restore-btn');
    if (restoreBtn) restoreBtn.classList.toggle('hidden', eliminatedIndices.size === 0);

    if (activeCount < 1) {
      container.innerHTML = `
        <div class="absolute inset-0 flex flex-col items-center justify-center p-6 text-center pointer-events-auto">
          <div class="ss-card p-5 max-w-xs space-y-3 z-30">
            <p class="font-heading font-bold text-base text-ink">${total === 0 ? 'Add students to begin' : 'All students picked!'}</p>
            <p class="text-xs font-bold text-ink-muted">${total === 0 ? 'Use the right panel or load a sample roster below.' : 'Restore eliminated students to spin again.'}</p>
            ${total === 0
              ? `<button type="button" onclick="applyPencilPreset('roster')" class="btn-chunky bg-blue text-on-blue px-4 py-2 rounded-xl text-xs w-full">Load 12 Sample Students</button>`
              : `<button type="button" onclick="resetSession()" class="btn-chunky bg-green text-on-green px-4 py-2 rounded-xl text-xs w-full">Restore All (${total})</button>`}
          </div>
        </div>`;
      return;
    }

    const pal = window.SpinSuite.getThemePalette();
    const boardSize = board.clientWidth || 440;
    const radius = (boardSize / 2) * 0.8;
    const isDense = activeCount > 14;

    activePlayers.forEach((player, index) => {
      const angleDeg = (360 / activeCount) * index;
      const angleRad = (angleDeg - 90) * (Math.PI / 180);
      const x = Math.cos(angleRad) * radius;
      const y = Math.sin(angleRad) * radius;
      const slot = pal.slots[player.originalIndex % pal.slots.length];

      const label = document.createElement('div');
      label.className = 'player-bubble absolute flex flex-col items-center justify-center -translate-x-1/2 -translate-y-1/2 pointer-events-none';
      label.style.left = `calc(50% + ${x}px)`;
      label.style.top = `calc(50% + ${y}px)`;
      label.dataset.index = String(player.originalIndex);

      if (player.img) {
        const sizeCls = isDense ? 'w-10 h-10' : 'w-12 h-12 sm:w-14 sm:h-14';
        label.innerHTML = `
          <div class="bubble-pill ${sizeCls} rounded-full overflow-hidden border-2 border-line shadow-hard-sm bg-card">
            <img src="${window.SpinSuite.escapeAttr(player.img)}" class="w-full h-full object-cover" alt="${window.SpinSuite.escapeAttr(player.name)}" />
          </div>
          <div class="mt-1 text-[10px] font-heading font-bold text-ink bg-card border border-line px-1.5 py-0.5 rounded-md truncate max-w-[88px] shadow-hard-xs">
            ${window.SpinSuite.escapeHtml(player.name)}
          </div>`;
      } else {
        const pillCls = isDense ? 'text-[11px] px-2 py-1 max-w-[96px]' : 'text-xs sm:text-sm px-3 py-1.5 max-w-[130px]';
        label.innerHTML = `
          <div class="bubble-pill ${pillCls} border-2 border-line rounded-xl shadow-hard-sm font-heading font-bold truncate"
            style="background:${slot.bg};color:${slot.fg}">
            ${window.SpinSuite.escapeHtml(player.name)}
          </div>`;
      }
      container.appendChild(label);
    });
  }

  function renderPlayerChips() {
    const list = document.getElementById('player-list-chips');
    const countEl = document.getElementById('player-count');
    if (countEl) countEl.textContent = String(appState.data.players.length);
    if (!list) return;

    if (appState.data.players.length === 0) {
      list.innerHTML = `<p class="text-xs text-ink-muted italic text-center py-6">No students yet. Add names or use Bulk Import.</p>`;
      return;
    }

    const pal = window.SpinSuite.getThemePalette();
    list.innerHTML = appState.data.players
      .map((p, i) => {
        const text = optText(p);
        const img = optImg(p);
        const isElim = eliminatedIndices.has(i);
        const slot = pal.slots[i % pal.slots.length];

        return `
          <div class="ss-chip flex items-center gap-2 px-2.5 py-1.5 ${isElim ? 'opacity-50' : ''}">
            ${img
              ? `<img src="${window.SpinSuite.escapeAttr(img)}" class="w-6 h-6 rounded-md object-cover border border-line shrink-0" alt="" />`
              : `<div class="w-6 h-6 rounded-md border border-line flex items-center justify-center text-[10px] font-heading font-bold shrink-0" style="background:${slot.bg};color:${slot.fg}">${window.SpinSuite.escapeHtml(text.charAt(0).toUpperCase() || '?')}</div>`}
            <span class="flex-1 text-xs font-bold text-ink truncate ${isElim ? 'line-through' : ''}">${window.SpinSuite.escapeHtml(text)}</span>
            <button type="button" onclick="toggleEliminated(${i})" class="text-ink-muted hover:text-orange-ink p-0.5" title="${isElim ? 'Restore' : 'Hide for session'}">
              <i data-lucide="${isElim ? 'eye-off' : 'eye'}" class="w-3.5 h-3.5"></i>
            </button>
            <button type="button" onclick="renamePlayer(${i})" class="text-ink-muted hover:text-blue-ink p-0.5" title="Rename">
              <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
            </button>
            <button type="button" onclick="removePlayer(${i})" class="text-ink-muted hover:text-pink-ink p-0.5" title="Delete">
              <i data-lucide="x" class="w-3.5 h-3.5"></i>
            </button>
          </div>`;
      })
      .join('');
    window.SpinSuite.refreshIcons(list);
  }

  // ==================== PLAYER MANAGEMENT ====================
  function addPlayer() {
    const input = document.getElementById('player-input-inline');
    const name = input?.value.trim();
    if (!name) return;
    appState.data.players.push({ name, img: null });
    input.value = '';
    onContentChange();
    updateUI();
  }

  async function renamePlayer(index) {
    const item = appState.data.players[index];
    const current = optText(item);
    const next = await quickPrompt('Rename item:', current);
    if (next === null) return;
    const trimmed = next.trim();
    if (!trimmed) return;
    if (item && typeof item === 'object') item.name = trimmed;
    else appState.data.players[index] = { name: trimmed, img: null };
    onContentChange();
    updateUI();
  }

  function toggleEliminated(index) {
    if (eliminatedIndices.has(index)) eliminatedIndices.delete(index);
    else eliminatedIndices.add(index);
    updateUI();
    if (studentSync) studentSync.broadcastState();
  }

  function removePlayer(index) {
    appState.data.players.splice(index, 1);
    const nextElim = new Set();
    eliminatedIndices.forEach((idx) => {
      if (idx < index) nextElim.add(idx);
      else if (idx > index) nextElim.add(idx - 1);
    });
    eliminatedIndices = nextElim;
    onContentChange();
    updateUI();
  }

  async function addImagePlayers(fileInput) {
    const files = Array.from(fileInput?.files || []);
    if (!files.length) return;
    fileInput.value = '';
    window.SpinSuite.toast(`Adding ${files.length} image${files.length > 1 ? 's' : ''}...`, 'info');
    const setId = appState.activeId ? String(appState.activeId) : 'players';
    const items = await window.SpinSuite.uploadImages(files, 'classspin', setId);
    items.forEach((item) => appState.data.players.push({ name: item.text, img: item.img }));
    onContentChange();
    updateUI();
    window.SpinSuite.toast(`Added ${items.length} image${items.length > 1 ? 's' : ''}`, 'success');
  }

  function shufflePlayers() {
    if (appState.data.players.length < 2) return;
    appState.data.players = window.SpinSuite.shuffleArray(appState.data.players);
    eliminatedIndices.clear();
    window.SpinSuite.sfx.riffle();
    onContentChange();
    updateUI();
    window.SpinSuite.toast('Roster shuffled!', 'success');
  }

  async function clearAll() {
    const confirmed = await showConfirmModal('Clear all students from this list?', {
      title: 'Clear List?',
      confirmText: 'Clear',
      cancelText: 'Keep',
      icon: 'trash-2',
      iconColor: 'red'
    });
    if (!confirmed) return;
    appState.data.players = [];
    eliminatedIndices.clear();
    onContentChange();
    updateUI();
  }

  async function applyPencilPreset(key) {
    const preset = window.SpinSuite.PRESETS[key];
    if (!preset || !Array.isArray(preset.items)) return;
    if ((appState.data.players || []).length > 0) {
      const ok = await window.SpinSuite.showConfirm(
        'Load Preset?',
        `Loading "${preset.label}" will replace your current student list.`
      );
      if (!ok) return;
    }
    appState.data.players = preset.items.map((name) => ({ name, img: null }));
    eliminatedIndices.clear();
    onContentChange();
    updateUI();
    window.SpinSuite.toast(`Loaded preset: ${preset.label}`, 'success');
  }

  function setupBulkImport() {
    if (!window.KlassKitBulkImport || typeof window.KlassKitBulkImport.create !== 'function') return;
    bulkModal = window.KlassKitBulkImport.create({
      title: 'Bulk Import Students / Items',
      subtitle: 'Paste one student or prompt per line (or comma-separated)',
      accentColor: 'blue',
      unitLabel: 'item',
      unitLabelPlural: 'items',
      guideItems: [
        { label: 'One per line', syntax: 'Alya\nBudi\nCitra', color: 'blue', desc: 'Preserves existing images if names match' }
      ],
      tips: ['Paste directly from a class spreadsheet or chat list.'],
      placeholder: 'Alya\nBudi\nCitra\nDimas',
      template: window.SpinSuite.PRESETS.roster.items.join('\n'),
      parse: (text) => {
        const items = String(text || '')
          .split(/[\n,]+/)
          .map((s) => s.trim())
          .filter(Boolean);
        return {
          items,
          warnings: items.length === 0 ? ['Enter at least 1 item.'] : [],
          badges: [{ label: 'Items', meta: String(items.length), colorClass: 'bg-blue/15 text-blue-ink border-line-muted' }]
        };
      },
      onImport: (result) => {
        const existing = appState.data.players;
        appState.data.players = (result.items || []).map((name) => {
          const match = existing.find((p) => optText(p) === name);
          return match ? match : { name, img: null };
        });
        eliminatedIndices.clear();
        onContentChange();
        updateUI();
        window.SpinSuite.toast(`Updated ${appState.data.players.length} items`, 'success');
      }
    });

    document.getElementById('btn-bulk-import')?.addEventListener('click', () => {
      bulkModal.open(appState.data.players.map(optText).join('\n'));
    });
  }

  // ==================== rAF PHYSICS SPIN + DRAG-FLICK ====================
  function animatePointerSpin(fromDeg, toDeg, durationMs, emitAudio) {
    return new Promise((resolve) => {
      const wrapper = document.getElementById('spinner-wrapper');
      const activePlayers = getActivePlayers();
      const count = activePlayers.length;
      if (!wrapper || count < 1) {
        resolve();
        return;
      }

      isSpinning = true;
      const startTime = performance.now();
      const segmentSize = 360 / count;
      let lastSweepIdx = -1;

      function clearSweeps() {
        document.querySelectorAll('.player-bubble.is-sweeping').forEach((el) => el.classList.remove('is-sweeping'));
      }

      function step(now) {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / durationMs);
        const eased = 1 - Math.pow(1 - progress, 4);
        currentRotation = fromDeg + (toDeg - fromDeg) * eased;
        wrapper.style.transform = `rotate(${currentRotation}deg)`;

        const norm = ((currentRotation % 360) + 360) % 360;
        const sweepIdx = Math.round(norm / segmentSize) % count;

        if (sweepIdx !== lastSweepIdx) {
          clearSweeps();
          const activeEntry = activePlayers[sweepIdx];
          if (activeEntry) {
            const bubble = document.querySelector(`.player-bubble[data-index="${activeEntry.originalIndex}"]`);
            bubble?.classList.add('is-sweeping');
          }
          if (emitAudio && lastSweepIdx !== -1) {
            window.SpinSuite.sfx.tick(0.95 + (1 - progress) * 0.25);
          }
          lastSweepIdx = sweepIdx;
        }

        if (progress < 1) {
          requestAnimationFrame(step);
        } else {
          clearSweeps();
          currentRotation = ((toDeg % 360) + 360) % 360;
          wrapper.style.transform = `rotate(${currentRotation}deg)`;
          isSpinning = false;
          resolve();
        }
      }

      requestAnimationFrame(step);
    });
  }

  async function spin(flickDeltaDeg = null) {
    const activePlayers = getActivePlayers();
    if (isSpinning) return;
    if (activePlayers.length < 1) {
      window.SpinSuite.toast('Need at least 1 active student!', 'error');
      return;
    }

    window.SpinSuite.sfx.init();
    closeWinnerModal(true);
    document.querySelectorAll('.player-bubble').forEach((el) => el.classList.remove('is-winner'));

    const spinBtn = document.getElementById('spin-btn');
    if (spinBtn) spinBtn.disabled = true;

    const fromDeg = currentRotation;
    const direction = typeof flickDeltaDeg === 'number' && flickDeltaDeg < 0 ? -1 : 1;
    const extraTurns = 4 + Math.random() * 3;
    const toDeg = fromDeg + direction * (extraTurns * 360 + Math.random() * 360);
    const durationMs = window.SpinSuite.prefersReducedMotion() ? 240 : spinDuration * 1000;

    if (studentSync) {
      studentSync.broadcastAction({ type: 'spin-start', fromDeg, toDeg, durationMs });
    }

    await animatePointerSpin(fromDeg, toDeg, durationMs, true);

    if (spinBtn) spinBtn.disabled = false;
    determineWinner(currentRotation);
  }

  function determineWinner(angle) {
    const activePlayers = getActivePlayers();
    const count = activePlayers.length;
    if (!count) return;

    const segmentSize = 360 / count;
    const norm = ((angle % 360) + 360) % 360;
    const winningIndex = Math.round(norm / segmentSize) % count;
    const winner = activePlayers[winningIndex];

    lastWinner = {
      name: winner.name,
      img: winner.img || null,
      index: winner.originalIndex,
      angle: norm,
      timestamp: Date.now()
    };

    const bubble = document.querySelector(`.player-bubble[data-index="${winner.originalIndex}"]`);
    bubble?.classList.add('is-winner');

    appState.data.totalSpins++;
    appState.data.history.unshift({
      name: lastWinner.name,
      img: lastWinner.img && !lastWinner.img.startsWith('data:') ? lastWinner.img : null,
      index: lastWinner.index,
      timestamp: lastWinner.timestamp
    });
    if (appState.data.history.length > 80) appState.data.history.length = 80;

    if (autoHideWinner && lastWinner) {
      eliminatedIndices.add(lastWinner.index);
      updateUI();
    }
    onContentChange();
    updateHistoryDisplay();
    updateStats();
    window.SpinSuite.sfx.win();
    window.SpinSuite.celebrate({ particleCount: 90 });

    setTimeout(() => showWinnerModal(lastWinner), 200);
  }

  function showWinnerModal(winner) {
    const modal = document.getElementById('winner-modal');
    if (!modal || !winner) return;

    const nameEl = document.getElementById('winner-name');
    const avatarEl = document.getElementById('winner-avatar');
    const classEl = document.getElementById('winner-class');
    const removeBtn = document.getElementById('remove-btn');

    if (nameEl) nameEl.textContent = winner.name;
    if (avatarEl) {
      if (winner.img) {
        avatarEl.innerHTML = `<img src="${window.SpinSuite.escapeAttr(winner.img)}" class="w-full h-full object-cover" alt="" />`;
      } else {
        avatarEl.textContent = winner.name.charAt(0).toUpperCase() || '?';
      }
    }
    if (classEl) classEl.textContent = appState.data.name || 'Active Class List';
    if (removeBtn) {
      const autoOn = Boolean(document.getElementById('remove-winner-toggle')?.checked);
      removeBtn.classList.toggle('hidden', !autoOn);
    }

    modal.classList.remove('hidden');
    requestAnimationFrame(() => modal.classList.add('active'));
    winnerModalVisible = true;
    if (studentSync && !studentSync.isPlayer) studentSync.broadcastState({ immediate: true });
  }

  function closeWinnerModal(silent = false) {
    const modal = document.getElementById('winner-modal');
    if (!modal || modal.classList.contains('hidden')) return;
    modal.classList.remove('active');
    setTimeout(() => modal.classList.add('hidden'), 200);
    winnerModalVisible = false;
    document.querySelectorAll('.player-bubble').forEach((el) => el.classList.remove('is-winner'));
    if (!silent && studentSync && !studentSync.isPlayer) {
      studentSync.broadcastState({ immediate: true });
    }
  }

  function resetSession() {
    eliminatedIndices.clear();
    window.SpinSuite.sfx.undo();
    updateUI();
    if (studentSync) studentSync.broadcastState({ immediate: true });
    window.SpinSuite.toast('All students restored!', 'info');
  }

  function removeWinnerAndContinue() {
    if (lastWinner) {
      eliminatedIndices.add(lastWinner.index);
      updateUI();
      window.SpinSuite.toast(`Removed ${lastWinner.name} for this round`, 'info');
    }
    closeWinnerModal();
  }

  // ==================== HISTORY & SETTINGS ====================
  function updateDuration(val) {
    spinDuration = parseFloat(val) || 4;
    const disp = document.getElementById('duration-display');
    if (disp) disp.textContent = `${spinDuration}s`;
    try { localStorage.setItem('class_spinner_spinDuration', String(spinDuration)); } catch (_) {}
    onContentChange();
  }

  function toggleMute(force) {
    isMuted = typeof force === 'boolean' ? force : !isMuted;
    window.SpinSuite.sfx.setMuted(isMuted);
    const st = document.getElementById('sound-toggle');
    if (st) st.checked = !isMuted;
    try { localStorage.setItem('class_spinner_isMuted', String(isMuted)); } catch (_) {}
    onContentChange();
  }

  function updateHistoryDisplay() {
    const count = appState.data.history.length;
    const countEl = document.getElementById('history-count');
    const badge = document.getElementById('history-badge');
    if (countEl) countEl.textContent = `${count} spin${count !== 1 ? 's' : ''}`;
    if (badge) {
      badge.textContent = String(count);
      badge.classList.toggle('hidden', count === 0);
    }
  }

  function openHistoryModal() {
    const history = appState.data.history || [];
    const modal = document.getElementById('history-modal');
    if (!modal) return;

    const total = history.length;
    const unique = new Set(history.map((h) => h.name)).size;
    const freq = {};
    history.forEach((h) => {
      freq[h.name] = (freq[h.name] || 0) + 1;
    });
    const top = total > 0 ? Object.entries(freq).sort((a, b) => b[1] - a[1])[0][0] : '—';

    document.getElementById('hm-total').textContent = String(total);
    document.getElementById('hm-unique').textContent = String(unique);
    document.getElementById('hm-top').textContent = top;
    document.getElementById('history-modal-count').textContent = String(total);

    const list = document.getElementById('history-modal-list');
    const pal = window.SpinSuite.getThemePalette();

    if (total === 0) {
      list.innerHTML = `<p class="text-sm text-ink-muted text-center py-8 italic">No spins yet...</p>`;
    } else {
      list.innerHTML = history
        .map((item, i) => {
          const spinNum = total - i;
          const slot = pal.slots[(item.index || 0) % pal.slots.length];
          return `
            <div class="ss-chip flex items-center gap-3 p-2.5 group">
              <div class="text-[11px] font-mono font-bold text-ink-muted w-7 text-right shrink-0">#${spinNum}</div>
              ${item.img
                ? `<img src="${window.SpinSuite.escapeAttr(item.img)}" class="w-9 h-9 rounded-full object-cover border-2 border-line shrink-0" alt="" />`
                : `<div class="w-9 h-9 rounded-full border-2 border-line flex items-center justify-center text-sm font-heading font-bold shrink-0" style="background:${slot.bg};color:${slot.fg}">${window.SpinSuite.escapeHtml((item.name || '?').charAt(0).toUpperCase())}</div>`}
              <div class="flex-1 min-w-0">
                <p class="font-bold text-sm text-ink truncate">${window.SpinSuite.escapeHtml(item.name)}</p>
                <p class="text-[10px] text-ink-muted font-mono">${window.SpinSuite.escapeHtml(window.SpinSuite.formatTime(item.timestamp))}</p>
              </div>
              <span class="text-[10px] font-mono font-bold text-ink-muted bg-surface-muted border border-line-muted px-2 py-0.5 rounded-md">
                ${freq[item.name]}×
              </span>
              <button type="button" onclick="deleteHistoryEntry(${i})" class="text-ink-muted hover:text-pink-ink p-1" title="Delete">
                <i data-lucide="x" class="w-3.5 h-3.5"></i>
              </button>
            </div>`;
        })
        .join('');
    }

    modal.classList.remove('hidden');
    requestAnimationFrame(() => modal.classList.add('active'));
    window.SpinSuite.refreshIcons(modal);
  }

  function closeHistoryModal() {
    const modal = document.getElementById('history-modal');
    if (!modal || modal.classList.contains('hidden')) return;
    modal.classList.remove('active');
    setTimeout(() => modal.classList.add('hidden'), 200);
  }

  function deleteHistoryEntry(index) {
    appState.data.history.splice(index, 1);
    appState.data.totalSpins = Math.max(0, appState.data.totalSpins - 1);
    onContentChange();
    updateHistoryDisplay();
    updateStats();
    openHistoryModal();
  }

  function updateStats() {
    const el = document.getElementById('total-spins-footer');
    if (el) el.textContent = String(appState.data.totalSpins || 0);
  }

  async function clearHistory() {
    const confirmed = await showConfirmModal('Clear spin history for this list?', {
      title: 'Clear History?',
      confirmText: 'Clear',
      cancelText: 'Keep',
      icon: 'rotate-ccw',
      iconColor: 'orange'
    });
    if (!confirmed) return;
    appState.data.history = [];
    appState.data.totalSpins = 0;
    onContentChange();
    updateHistoryDisplay();
    updateStats();
    window.SpinSuite.toast('History cleared', 'info');
    const modal = document.getElementById('history-modal');
    if (modal && !modal.classList.contains('hidden')) openHistoryModal();
  }

  function setupPointerDragFlick() {
    const board = document.getElementById('game-board');
    const wrapper = document.getElementById('spinner-wrapper');
    if (!board || !wrapper) return;

    let dragging = false;
    let startAngle = 0;
    let lastAngle = 0;
    let totalMoved = 0;
    let lastDelta = 0;

    function pointerAngleDeg(clientX, clientY) {
      const rect = board.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      return (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
    }

    wrapper.addEventListener('pointerdown', (e) => {
      if (isSpinning || (studentSync && studentSync.isPlayer)) return;
      dragging = true;
      totalMoved = 0;
      lastDelta = 0;
      startAngle = pointerAngleDeg(e.clientX, e.clientY);
      lastAngle = startAngle;
      wrapper.setPointerCapture?.(e.pointerId);
    });

    wrapper.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const ang = pointerAngleDeg(e.clientX, e.clientY);
      let delta = ang - lastAngle;
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;
      currentRotation += delta;
      totalMoved += Math.abs(delta);
      lastDelta = delta;
      lastAngle = ang;
      wrapper.style.transform = `rotate(${currentRotation}deg)`;
    });

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      if (totalMoved < 6) {
        spin(1);
      } else {
        spin(lastDelta >= 0 ? 1 : -1);
      }
    };

    wrapper.addEventListener('pointerup', endDrag);
    wrapper.addEventListener('pointercancel', endDrag);
  }

  // ==================== INIT ====================
  async function init() {
    await requireAuth();

    const savedType = localStorage.getItem('class_spinner_type') || 'pencil';
    const savedDuration = localStorage.getItem('class_spinner_spinDuration');
    if (savedDuration) spinDuration = parseFloat(savedDuration) || 4;
    const savedMuted = localStorage.getItem('class_spinner_isMuted');
    if (savedMuted !== null) isMuted = savedMuted === 'true';
    window.SpinSuite.sfx.setMuted(isMuted);

    studentSync = window.SpinSuite.createStudentSync('spinsuite-pencil', {
      title: 'Class Spinner',
      getState: () => ({
        players: appState.data.players,
        eliminated: Array.from(eliminatedIndices),
        spinnerType: currentSpinnerType,
        winnerModalVisible,
        lastWinner
      }),
      onState: (st) => {
        if (!st) return;
        appState.data.players = Array.isArray(st.players) ? st.players : [];
        eliminatedIndices = new Set(Array.isArray(st.eliminated) ? st.eliminated : []);
        if (st.spinnerType && st.spinnerType !== currentSpinnerType) {
          setSpinnerType(st.spinnerType);
        }
        renderPlayers();
        if (st.winnerModalVisible && st.lastWinner) {
          showWinnerModal(st.lastWinner);
        } else {
          closeWinnerModal(true);
        }
      },
      onAction: async (action) => {
        if (!action || action.type !== 'spin-start') return;
        closeWinnerModal(true);
        await animatePointerSpin(action.fromDeg, action.toDeg, action.durationMs, false);
      }
    });
    studentSync.init();

    window.SpinSuite.initLayout({ onLayoutChange: renderPlayers });
    window.SpinSuite.mountModeBar('#mode-bar-slot', 'pencil', () => ({
      title: appState.data.name || 'Class List',
      items: appState.data.players.map((p) => ({ text: optText(p), img: optImg(p) }))
    }));
    window.SpinSuite.onThemeChange(() => {
      renderPlayers();
      renderPlayerChips();
    });

    document.getElementById('theme-toggle-btn')?.addEventListener('click', () => {
      window.SpinSuite.toggleDarkMode();
    });

    const soundToggle = document.getElementById('sound-toggle');
    if (soundToggle) {
      soundToggle.checked = !isMuted;
      soundToggle.addEventListener('change', (e) => {
        toggleMute(!e.target.checked);
        if (!isMuted) window.SpinSuite.sfx.init();
      });
    }

    setSpinnerType(savedType);
    setupBulkImport();
    setupPointerDragFlick();

    csSetsLib = window.KlassKitSets.create({
      id: 'class-spinner-sets',
      appId: 'class-spinner',
      title: 'My Library',
      accentColor: 'green',
      unitLabel: 'list',
      unitLabelPlural: 'lists',
      untitledLabel: 'Untitled List',
      unsavedSessionLabel: 'Unsaved List',
      mountBar: '#sets-library-slot',
      storageKey: SESSION_STORAGE_KEY,
      libraryKey: STORAGE_KEY,
      cloudToolKey: STORAGE_KEY,
      useToolSetsTable: true,
      prepareCloudSet: (s) => normalizePencilSetRecord(s) || s,
      hydrateCloudSet: (s) => normalizePencilSetRecord(s) || s,
      enableCtrlS: true,
      onToast: window.SpinSuite.toast,
      getWorkspace: getPencilWorkspaceSnapshot,
      applyWorkspace: applyPencilWorkspaceData,
      createBlankWorkspace: () =>
        applyPencilWorkspaceData({ name: '', players: [], history: [], totalSpins: 0 }, { source: 'blank' }),
      isWorkspacePristine: (ws) => !ws || !Array.isArray(ws.players) || ws.players.length === 0,
      serializeSet: (payload, title) => ({
        name: String(title || payload?.name || 'Untitled List'),
        players: Array.isArray(payload?.players) ? [...payload.players] : [],
        history: Array.isArray(payload?.history) ? [...payload.history] : [],
        totalSpins: Number(payload?.totalSpins || 0)
      }),
      deserializeSet: (rec) => ({
        name: String(rec?.title || rec?.name || ''),
        players: Array.isArray(rec?.players) ? [...rec.players] : [],
        history: Array.isArray(rec?.history) ? [...rec.history] : [],
        totalSpins: Number(rec?.totalSpins || 0)
      }),
      getSetMeta: (rec) => {
        const count = Array.isArray(rec?.players) ? rec.players.length : 0;
        return `${count} student${count === 1 ? '' : 's'}`;
      },
      legacyImport: async ({ currentSets, currentWorkspace }) => {
        let activeId = null;
        let workspace = null;
        try {
          const savedActiveId = localStorage.getItem('class_spinner_activeId');
          if (savedActiveId && savedActiveId !== 'null' && savedActiveId !== 'undefined') {
            const match = (currentSets || []).find((s) => String(s.id) === String(savedActiveId));
            if (match) {
              activeId = match.id;
              if (!currentWorkspace) workspace = match;
            }
          }
        } catch (_) {}
        if (!activeId && !workspace) return null;
        return { activeId, workspace };
      },
      cloudAdapter: {
        loadAll: async () => {
          let libRaw = null;
          let sessRaw = null;
          try {
            [libRaw, sessRaw] = await Promise.all([loadProgress(STORAGE_KEY), loadProgress(SESSION_KEY)]);
          } catch (_) {}
          if (sessRaw) {
            if (sessRaw.spinnerType) {
              localStorage.setItem('class_spinner_type', sessRaw.spinnerType);
              setSpinnerType(sessRaw.spinnerType);
            }
            if (sessRaw.spinDuration !== undefined) {
              spinDuration = Number(sessRaw.spinDuration) || 4;
            }
            if (sessRaw.isMuted !== undefined) {
              isMuted = Boolean(sessRaw.isMuted);
              window.SpinSuite.sfx.setMuted(isMuted);
            }
          }
          const rawList = Array.isArray(libRaw) ? libRaw : libRaw && Array.isArray(libRaw.sets) ? libRaw.sets : [];
          const sets = rawList.map((item, idx) => normalizePencilSetRecord(item, `cloud-cs-${idx}`)).filter(Boolean);
          const meta =
            libRaw && !Array.isArray(libRaw) && libRaw.meta
              ? libRaw.meta
              : sessRaw?.activeId != null
                ? { id: sessRaw.activeId }
                : null;
          const deletedIds =
            libRaw && !Array.isArray(libRaw) && libRaw.deletedIds && typeof libRaw.deletedIds === 'object' && !Array.isArray(libRaw.deletedIds)
              ? libRaw.deletedIds
              : {};
          const workspace = sessRaw && sessRaw.data ? sessRaw.data : sessRaw && sessRaw.players ? sessRaw : null;
          return { sets, workspace, meta, deletedIds };
        },
        saveWorkspace: async (ws, { id, title, unsaved, deletedIds, sets, useToolSetsTable }) => {
          const libPayload = {
            meta: { id: id ?? null, title, unsaved: !!unsaved, updated: Date.now() },
            deletedIds: deletedIds || {}
          };
          if (!useToolSetsTable) {
            libPayload.sets = window.SpinSuite.stripDataUrls(
              (sets || []).map((s) => normalizePencilSetRecord(s)).filter(Boolean)
            );
          }
          const safeWs = window.SpinSuite.stripDataUrls(ws || getPencilWorkspaceSnapshot());
          await Promise.all([
            saveProgress(STORAGE_KEY, libPayload),
            saveProgress(SESSION_KEY, {
              data: safeWs,
              activeId: id ?? null,
              spinnerType: currentSpinnerType || 'pencil',
              spinDuration,
              isMuted,
              updatedAt: Date.now()
            })
          ]);
        }
      }
    });

    if (!studentSync.isPlayer) {
      const boot = csSetsLib.initLocal();
      if (boot && boot.workspace) {
        applyPencilWorkspaceData(boot.workspace, { source: 'local', record: boot.activeSet });
      } else {
        updateUI();
      }
      csSetsLib.renderBar();
      await csSetsLib.runLegacyImport();
      await csSetsLib.syncFromCloud();

      const handoff = window.SpinSuite.consumeHandoff();
      if (handoff && Array.isArray(handoff.items) && handoff.items.length) {
        appState.data.name = handoff.title || 'Imported List';
        appState.data.players = handoff.items.map((item) => ({ name: item.text || 'Item', img: item.img || null }));
        eliminatedIndices.clear();
        appState.activeId = null;
        csSetsLib.detachActiveSet?.();
        window.SpinSuite.toast(`Loaded ${handoff.items.length} items into Class Spinner`, 'success');
      }
    }

    updateUI();
    if (soundToggle) soundToggle.checked = !isMuted;

    if (!studentSync.isPlayer) {
      qcCtrl = window.SpinSuite.initQuickCustom({
        modeId: 'pencil',
        ctaLabel: 'SPIN',
        ctaIcon: 'rotate-cw',
        ctaColor: 'blue',
        placeholder: 'One student per line...\ne.g. Alya\nBudi\nCitra',
        presetKey: 'roster',
        getHideWinner: () => autoHideWinner,
        setHideWinner: (val) => {
          autoHideWinner = Boolean(val);
          try { localStorage.setItem('class_spinner_autoHide', String(autoHideWinner)); } catch (_) {}
        },
        getHiddenCount: () => eliminatedIndices.size,
        onRestoreHidden: () => resetSession(),
        onOpenLibrary: () => csSetsLib?.openLibrary?.(),
        extraControlsHtml: `
          <div class="flex items-center justify-between gap-2">
            <span class="text-[11px] font-black text-ink-muted uppercase tracking-wider shrink-0">Marker</span>
            <div class="grid grid-cols-3 gap-1.5 flex-1">
              <button type="button" data-quick-spinner="pencil" class="ss-seg-btn py-1 text-[11px] flex items-center justify-center gap-1">
                <span>✏️</span><span>Pencil</span>
              </button>
              <button type="button" data-quick-spinner="finger" class="ss-seg-btn py-1 text-[11px] flex items-center justify-center gap-1">
                <span>👆</span><span>Finger</span>
              </button>
              <button type="button" data-quick-spinner="bottle" class="ss-seg-btn py-1 text-[11px] flex items-center justify-center gap-1">
                <span>🍾</span><span>Bottle</span>
              </button>
            </div>
          </div>
        `,
        onMountQuickControls: (el) => {
          el.querySelectorAll('[data-quick-spinner]').forEach((btn) => {
            btn.classList.toggle('active', btn.getAttribute('data-quick-spinner') === currentSpinnerType);
            btn.addEventListener('click', () => {
              setSpinnerType(btn.getAttribute('data-quick-spinner'));
            });
          });
        },
        getText: () => appState.data.players.map(optText).join('\n'),
        applyText: (text) => {
          const existing = appState.data.players;
          const names = String(text || '').split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
          const prevNames = existing.map(optText).join('\n');
          const nextNames = names.join('\n');
          if (prevNames === nextNames) return;
          appState.data.players = names.map((name) => {
            const match = existing.find((p) => optText(p) === name);
            return match ? match : { name, img: null };
          });
          eliminatedIndices.clear();
          onContentChange();
          updateUI();
        },
        onCta: () => spin(),
        onModeChange: () => renderPlayers()
      });
    }

    csInitializing = false;
    window.SpinSuite.refreshIcons();
    if (studentSync && !studentSync.isPlayer) studentSync.broadcastState({ immediate: true });
  }

  window.addEventListener('keydown', (e) => {
    if (studentSync && studentSync.isPlayer) return;
    if (document.querySelector('.kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open, .kk-import-overlay.open')) return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;

    const winnerOpen = !document.getElementById('winner-modal')?.classList.contains('hidden');
    const histOpen = !document.getElementById('history-modal')?.classList.contains('hidden');

    if (e.code === 'Space') {
      e.preventDefault();
      if (winnerOpen) closeWinnerModal();
      else if (!histOpen) spin();
    } else if ((e.key === 'm' || e.key === 'M') && !winnerOpen && !histOpen) {
      toggleMute();
    } else if ((e.key === 'r' || e.key === 'R') && !winnerOpen && !histOpen) {
      resetSession();
    } else if ((e.key === 'f' || e.key === 'F') && !winnerOpen && !histOpen) {
      window.toggleFocusMode?.();
    } else if (e.key === 'Escape') {
      closeWinnerModal();
      closeHistoryModal();
    }
  });

  Object.assign(window, {
    setSpinnerType,
    spin,
    closeWinnerModal,
    removeWinnerAndContinue,
    resetSession,
    clearAll,
    addPlayer,
    renamePlayer,
    removePlayer,
    toggleEliminated,
    addImagePlayers,
    shufflePlayers,
    applyPencilPreset,
    updateDuration,
    openHistoryModal,
    closeHistoryModal,
    deleteHistoryEntry,
    clearHistory
  });

  window.addEventListener('DOMContentLoaded', init);
})();
