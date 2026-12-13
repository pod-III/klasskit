/**
 * Elimination Grid (Battle Royale + Auto-Battle + Batch + Undo) — SpinSuite
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'elimgrid_library_v2';
  const SESSION_STORAGE_KEY = 'elimgrid_session';
  const SESSION_KEY = 'elimgrid_session_state';

  const appState = {
    data: {
      name: '',
      participants: ['Alice', 'Bob', 'Charlie', 'Diana', 'Evan', 'Fiona'],
      eliminatedIndices: [],
      totalEliminations: 0
    },
    activeId: null
  };

  let egSetsLib = null;
  let egInitializing = true;
  let egApplyingWorkspace = false;
  let egResolveSeq = 0;
  let bulkModal = null;
  let studentSync = null;
  let qcCtrl = null;

  let isAnimating = false;
  let autoBattleActive = false;
  let autoBattleToken = 0;
  let battleSpeed = 'classic'; // 'fast' | 'classic' | 'dramatic'
  let batchSize = '1'; // '1' | '3' | 'half'
  let isMuted = false;

  let highlightedIndex = -1;
  let shakingIndices = [];
  let hideEliminatedCards = false;
  let winnerModalVisible = false;
  let lastChampion = null;

  const optText = (p) => (typeof p === 'object' && p !== null ? String(p.name || p.text || '') : String(p || ''));
  const optImg = (p) => (typeof p === 'object' && p !== null ? String(p.img || '') : '');

  function getAvailableIndices() {
    return appState.data.participants
      .map((_, i) => i)
      .filter((i) => !appState.data.eliminatedIndices.includes(i));
  }

  async function resolveElimImages() {
    const seq = ++egResolveSeq;
    if (typeof isSandbox === 'function' && isSandbox()) return;
    const changed = await window.SpinSuite.resolveImages(appState.data.participants, 'img');
    if (seq !== egResolveSeq) return;
    if (changed) updateUI();
  }

  // ==================== PERSISTENCE ====================
  function getElimWorkspaceSnapshot() {
    return {
      name: String(appState.data.name || ''),
      participants: [...(appState.data.participants || [])],
      eliminatedIndices: [...(appState.data.eliminatedIndices || [])],
      totalEliminations: Number(appState.data.totalEliminations || 0)
    };
  }

  function applyElimWorkspaceData(ws, ctx = {}) {
    egApplyingWorkspace = true;
    try {
      stopAutoBattle();
      const cloneItems = (arr) => arr.map((p) => (p && typeof p === 'object' ? { ...p } : p));
      if (Array.isArray(ws)) {
        appState.data = {
          name: ctx?.record?.title || '',
          participants: cloneItems(ws),
          eliminatedIndices: [],
          totalEliminations: 0
        };
      } else {
        const d = ws && typeof ws === 'object' ? ws : {};
        appState.data = {
          name: typeof d.name === 'string' ? d.name : (ctx?.record?.title || ''),
          participants: Array.isArray(d.participants) ? cloneItems(d.participants) : [],
          eliminatedIndices: ctx?.source === 'library' ? [] : (Array.isArray(d.eliminatedIndices) ? [...d.eliminatedIndices] : []),
          totalEliminations: ctx?.source === 'library' ? 0 : Number(d.totalEliminations || 0)
        };
      }
      if (ctx && ctx.record && ctx.record.id !== undefined) {
        appState.activeId = ctx.record.id;
      } else if (ctx && ctx.source === 'blank') {
        appState.activeId = null;
      }
      updateUI();
      resolveElimImages();
    } finally {
      egApplyingWorkspace = false;
    }
  }

  function normalizeElimSetRecord(item, fallbackIdPrefix = 'eg') {
    if (!item || typeof item !== 'object') return null;
    const title = String(item.title || item.name || 'Untitled List').trim() || 'Untitled List';
    const participants = Array.isArray(item.participants) ? [...item.participants] : [];
    const ts = item.lastUsed || item.updatedAt || item.updated || item.createdAt || Date.now();
    return {
      ...item,
      id: item.id !== undefined && item.id !== null ? item.id : `${fallbackIdPrefix}_${Date.now()}`,
      title,
      name: title,
      participants,
      createdAt: item.createdAt || ts,
      updatedAt: item.updatedAt || ts,
      lastUsed: item.lastUsed || ts,
      usageCount: item.usageCount || 0
    };
  }

  function readLegacyElimGridIDB() {
    if (typeof indexedDB === 'undefined') return Promise.resolve([]);
    return new Promise((resolve) => {
      try {
        const req = indexedDB.open('ElimGridDB_v3');
        req.onsuccess = (event) => {
          const db = event.target.result;
          if (!db.objectStoreNames.contains('sets')) {
            db.close();
            resolve([]);
            return;
          }
          const tx = db.transaction('sets', 'readonly');
          const getAll = tx.objectStore('sets').getAll();
          getAll.onsuccess = () => {
            const res = getAll.result || [];
            db.close();
            resolve(res);
          };
          getAll.onerror = () => {
            db.close();
            resolve([]);
          };
        };
        req.onerror = () => resolve([]);
      } catch (_) {
        resolve([]);
      }
    });
  }

  function onContentChange() {
    if (studentSync) studentSync.broadcastState();
    if (egInitializing || egApplyingWorkspace || !egSetsLib) return;
    try {
      const aid = egSetsLib.getActiveId();
      localStorage.setItem('elimgrid_activeId', aid !== null && aid !== undefined ? String(aid) : 'null');
    } catch (_) {}
    egSetsLib.markDirty();
  }

  // ==================== UI RENDERING ====================
  function updateUI() {
    renderGrid();
    renderList();
    updateStats();
    if (qcCtrl && document.activeElement?.id !== 'ss-quick-textarea') {
      qcCtrl.syncQuickText();
    }
  }

  function applyAutoFitGrid(grid, count) {
    if (!grid) return;
    const isNarrow = window.innerWidth < 640;
    let cols = 2;
    if (isNarrow) {
      cols = count <= 1 ? 1 : count <= 6 ? 2 : 3;
    } else {
      if (count <= 1) cols = 1;
      else if (count <= 4) cols = 2;
      else if (count <= 9) cols = 3;
      else if (count <= 16) cols = 4;
      else if (count <= 25) cols = 5;
      else cols = 6;
    }
    const rows = Math.max(1, Math.ceil(count / cols));
    grid.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
    if (count <= 25) {
      grid.className = 'grid gap-3 w-full h-full';
      grid.style.gridTemplateRows = `repeat(${rows}, minmax(0, 1fr))`;
      grid.style.gridAutoRows = '';
    } else {
      grid.className = 'grid gap-2.5 w-full min-h-full pb-4';
      grid.style.gridTemplateRows = '';
      grid.style.gridAutoRows = 'minmax(92px, 1fr)';
    }
  }

  function renderGrid() {
    const grid = document.getElementById('game-grid');
    const emptyState = document.getElementById('empty-state');
    if (!grid) return;

    grid.innerHTML = '';
    const list = appState.data.participants || [];
    if (list.length === 0) {
      grid.style.gridTemplateColumns = '';
      grid.style.gridTemplateRows = '';
      emptyState?.classList.remove('hidden');
      updateStats();
      window.SpinSuite.refreshIcons();
      return;
    }

    emptyState?.classList.add('hidden');
    const visibleList = hideEliminatedCards
      ? list.filter((_, i) => !appState.data.eliminatedIndices.includes(i))
      : list;
    applyAutoFitGrid(grid, Math.max(1, visibleList.length));
    const pal = window.SpinSuite.getThemePalette();

    list.forEach((p, i) => {
      const name = optText(p);
      const img = optImg(p);
      const elimPos = appState.data.eliminatedIndices.indexOf(i);
      const isEliminated = elimPos !== -1;
      if (hideEliminatedCards && isEliminated) return;
      const isHighlighted = i === highlightedIndex;
      const isShaking = shakingIndices.includes(i);
      const slot = pal.slots[i % pal.slots.length];

      const card = document.createElement('button');
      card.type = 'button';
      card.id = `card-${i}`;
      card.className = `elim-card relative overflow-hidden min-h-[72px] h-full w-full flex flex-col items-center justify-center text-center cursor-pointer select-none ${
        isEliminated ? 'is-eliminated' : ''
      } ${isHighlighted ? 'is-highlight' : ''} ${isShaking ? 'is-shaking' : ''}`;
      card.onclick = () => manualToggle(i);

      const fontSize = name.length > 14 ? 'text-xs sm:text-sm' : name.length > 8 ? 'text-sm sm:text-base' : 'text-base sm:text-lg';
      const badgeHtml = isEliminated
        ? `<span class="px-2 py-0.5 rounded-full bg-pink text-on-pink border-2 border-line font-mono font-black text-[10px] shadow-hard-xs">#${elimPos + 1} OUT</span>`
        : '';

      if (img) {
        card.innerHTML = `
          <img src="${window.SpinSuite.escapeAttr(img)}" class="absolute inset-0 w-full h-full object-cover" alt="${window.SpinSuite.escapeAttr(name)}" />
          <div class="relative z-10 w-full text-center font-heading font-bold text-ink text-xs px-2 py-1 bg-card border-t-2 border-line mt-auto truncate">
            ${window.SpinSuite.escapeHtml(name)}
          </div>
          <div class="elimination-mark gap-1">
            <i data-lucide="x" class="w-10 h-10 text-pink-ink stroke-[3]"></i>
            ${badgeHtml}
          </div>`;
      } else {
        card.innerHTML = `
          <span class="absolute top-2 left-2 w-2.5 h-2.5 rounded-full border border-line" style="background:${slot.bg}"></span>
          <div class="p-3 font-heading font-bold text-ink break-words w-full leading-tight ${fontSize}">
            ${window.SpinSuite.escapeHtml(name)}
          </div>
          <div class="elimination-mark gap-1">
            <i data-lucide="x" class="w-10 h-10 text-pink-ink stroke-[3]"></i>
            ${badgeHtml}
          </div>`;
      }

      grid.appendChild(card);
    });

    updateStats();
    window.SpinSuite.refreshIcons(grid);
  }

  function renderList() {
    const list = document.getElementById('optionsList');
    if (!list) return;
    const participants = appState.data.participants || [];
    if (!participants.length) {
      list.innerHTML = `<p class="text-xs text-ink-muted italic text-center py-6">No contenders yet. Add names or use Bulk Import.</p>`;
      return;
    }

    const pal = window.SpinSuite.getThemePalette();
    list.innerHTML = participants
      .map((p, i) => {
        const text = optText(p);
        const img = optImg(p);
        const isElim = appState.data.eliminatedIndices.includes(i);
        const slot = pal.slots[i % pal.slots.length];

        return `
          <div class="ss-chip flex items-center gap-2 px-2.5 py-1.5 ${isElim ? 'opacity-50' : ''}">
            ${img
              ? `<img src="${window.SpinSuite.escapeAttr(img)}" class="w-6 h-6 rounded-md object-cover border border-line shrink-0" alt="" />`
              : `<div class="w-6 h-6 rounded-md border border-line flex items-center justify-center text-[10px] font-heading font-bold shrink-0" style="background:${slot.bg};color:${slot.fg}">${window.SpinSuite.escapeHtml(text.charAt(0).toUpperCase() || '?')}</div>`}
            <button type="button" onclick="renameParticipant(${i})" class="flex-1 text-left text-xs font-bold text-ink truncate hover:text-blue-ink ${isElim ? 'line-through' : ''}">
              ${window.SpinSuite.escapeHtml(text)}
            </button>
            <button type="button" onclick="removeParticipant(${i})" class="text-ink-muted hover:text-pink-ink p-0.5 shrink-0" title="Remove">
              <i data-lucide="x" class="w-3.5 h-3.5"></i>
            </button>
          </div>`;
      })
      .join('');
    window.SpinSuite.refreshIcons(list);
  }

  function updateStats() {
    const total = appState.data.participants.length;
    const remaining = Math.max(0, total - appState.data.eliminatedIndices.length);

    const remEl = document.getElementById('remainingCount');
    const totEl = document.getElementById('totalCount');
    if (remEl) remEl.textContent = String(remaining);
    if (totEl) totEl.textContent = String(total);

    const bar = document.getElementById('progressBar');
    if (bar) {
      const pct = total === 0 ? 0 : (remaining / total) * 100;
      bar.style.width = `${pct}%`;
      bar.className = `h-full transition-all duration-300 ${pct > 50 ? 'bg-blue' : pct > 20 ? 'bg-orange' : 'bg-pink'}`;
    }

    const elimBtn = document.getElementById('eliminateBtn');
    if (elimBtn) elimBtn.disabled = remaining <= 1 || isAnimating;

    const autoBtn = document.getElementById('autoBattleBtn');
    if (autoBtn) {
      autoBtn.disabled = remaining <= 1 && !autoBattleActive;
      autoBtn.innerHTML = autoBattleActive
        ? `<i data-lucide="pause" class="w-4 h-4"></i><span>PAUSE BATTLE</span>`
        : `<i data-lucide="play" class="w-4 h-4"></i><span>AUTO BATTLE</span>`;
      window.SpinSuite.refreshIcons(autoBtn);
    }

    const undoBtn = document.getElementById('undoElimBtn');
    if (undoBtn) undoBtn.disabled = appState.data.eliminatedIndices.length === 0 || isAnimating;
  }

  // ==================== ACTIONS ====================
  function setBattleSpeed(speed) {
    battleSpeed = speed;
    ['fast', 'classic', 'dramatic'].forEach((s) => {
      document.getElementById(`speed-${s}`)?.classList.toggle('active', s === speed);
    });
  }

  function setBatchSize(size) {
    batchSize = size;
    ['1', '3', 'half'].forEach((s) => {
      document.getElementById(`batch-${s}`)?.classList.toggle('active', s === size);
    });
  }

  function addOption() {
    const input = document.getElementById('optionInput');
    const name = input?.value.trim();
    if (!name) return;
    appState.data.participants.push({ name, img: null });
    input.value = '';
    onContentChange();
    updateUI();
  }

  async function renameParticipant(index) {
    const item = appState.data.participants[index];
    const next = await quickPrompt('Rename contender:', optText(item));
    if (next === null) return;
    const trimmed = next.trim();
    if (!trimmed) return;
    if (item && typeof item === 'object') item.name = trimmed;
    else appState.data.participants[index] = { name: trimmed, img: null };
    onContentChange();
    updateUI();
  }

  function removeParticipant(index) {
    appState.data.participants.splice(index, 1);
    appState.data.eliminatedIndices = appState.data.eliminatedIndices
      .filter((i) => i !== index)
      .map((i) => (i > index ? i - 1 : i));
    onContentChange();
    updateUI();
  }

  async function addImageOptions(fileInput) {
    const files = Array.from(fileInput?.files || []);
    if (!files.length) return;
    fileInput.value = '';
    window.SpinSuite.toast(`Adding ${files.length} image${files.length > 1 ? 's' : ''}...`, 'info');
    const setId = appState.activeId ? String(appState.activeId) : 'participants';
    const items = await window.SpinSuite.uploadImages(files, 'elimgrid', setId);
    items.forEach((item) => appState.data.participants.push({ name: item.text, img: item.img }));
    onContentChange();
    updateUI();
    window.SpinSuite.toast(`Added ${items.length} image${items.length > 1 ? 's' : ''}`, 'success');
  }

  function shuffleParticipants() {
    if (appState.data.participants.length < 2 || isAnimating) return;
    appState.data.participants = window.SpinSuite.shuffleArray(appState.data.participants);
    appState.data.eliminatedIndices = [];
    window.SpinSuite.sfx.riffle();
    onContentChange();
    updateUI();
    window.SpinSuite.toast('Contenders shuffled!', 'success');
  }

  async function clearAll() {
    stopAutoBattle();
    const confirmed = await showConfirmModal('Clear all contenders from the grid?', {
      title: 'Clear Grid?',
      confirmText: 'Clear',
      cancelText: 'Keep',
      icon: 'trash-2',
      iconColor: 'red'
    });
    if (!confirmed) return;
    appState.data.participants = [];
    appState.data.eliminatedIndices = [];
    onContentChange();
    updateUI();
  }

  function resetGrid() {
    stopAutoBattle();
    appState.data.eliminatedIndices = [];
    highlightedIndex = -1;
    shakingIndices = [];
    const sb = document.getElementById('sunburst');
    if (sb) sb.style.opacity = '0';
    closeWinnerModal(true);
    window.SpinSuite.sfx.undo();
    renderGrid();
    renderList();
    onContentChange();
  }

  function manualToggle(index) {
    if (isAnimating || (studentSync && studentSync.isPlayer)) return;
    const pos = appState.data.eliminatedIndices.indexOf(index);
    if (pos === -1) {
      if (getAvailableIndices().length <= 1) {
        window.SpinSuite.toast('At least 1 survivor must remain!', 'warning');
        return;
      }
      appState.data.eliminatedIndices.push(index);
    } else {
      appState.data.eliminatedIndices.splice(pos, 1);
    }
    onContentChange();
    updateUI();
    checkWinner();
  }

  function undoLastElimination() {
    if (isAnimating || !appState.data.eliminatedIndices.length) return;
    stopAutoBattle();
    const revivedIdx = appState.data.eliminatedIndices.pop();
    const revivedName = optText(appState.data.participants[revivedIdx]);
    closeWinnerModal(true);
    const sb = document.getElementById('sunburst');
    if (sb) sb.style.opacity = '0';
    window.SpinSuite.sfx.undo();
    onContentChange();
    updateUI();
    window.SpinSuite.toast(`Revived ${revivedName}`, 'info');
  }

  async function applyElimPreset(key) {
    stopAutoBattle();
    const preset = window.SpinSuite.PRESETS[key];
    if (!preset || !Array.isArray(preset.items)) return;
    if ((appState.data.participants || []).length > 0) {
      const ok = await window.SpinSuite.showConfirm(
        'Load Preset?',
        `Loading "${preset.label}" will replace your current contenders.`
      );
      if (!ok) return;
    }
    appState.data.participants = preset.items.map((name) => ({ name, img: null }));
    appState.data.eliminatedIndices = [];
    onContentChange();
    updateUI();
    window.SpinSuite.toast(`Loaded preset: ${preset.label}`, 'success');
  }

  function setupBulkImport() {
    if (!window.KlassKitBulkImport || typeof window.KlassKitBulkImport.create !== 'function') return;
    bulkModal = window.KlassKitBulkImport.create({
      title: 'Bulk Import Contenders',
      subtitle: 'Paste one contender per line (or comma-separated)',
      accentColor: 'pink',
      unitLabel: 'contender',
      unitLabelPlural: 'contenders',
      guideItems: [
        { label: 'One per line', syntax: 'Alice\nBob\nCharlie', color: 'pink', desc: 'Preserves images on matching names' }
      ],
      tips: ['Minimum 2 contenders recommended for an Elimination Grid battle.'],
      placeholder: 'Alice\nBob\nCharlie\nDiana',
      template: window.SpinSuite.PRESETS.roster.items.join('\n'),
      parse: (text) => {
        const items = String(text || '')
          .split(/[\n,]+/)
          .map((s) => s.trim())
          .filter(Boolean);
        return {
          items,
          warnings: items.length < 2 ? ['Add at least 2 contenders for elimination rounds.'] : [],
          badges: [{ label: 'Contenders', meta: String(items.length), colorClass: 'bg-pink/15 text-pink-ink border-line-muted' }]
        };
      },
      onImport: (result) => {
        const existing = appState.data.participants;
        appState.data.participants = (result.items || []).map((name) => {
          const found = existing.find((p) => optText(p) === name);
          return found ? found : { name, img: null };
        });
        appState.data.eliminatedIndices = [];
        onContentChange();
        updateUI();
        window.SpinSuite.toast(`Updated ${appState.data.participants.length} contenders`, 'success');
      }
    });

    document.getElementById('btn-bulk-import')?.addEventListener('click', () => {
      bulkModal.open(appState.data.participants.map(optText).join('\n'));
    });
  }

  // ==================== ELIMINATION ANIMATION ====================
  function getSweepTimings() {
    if (window.SpinSuite.prefersReducedMotion()) {
      return { rounds: 3, delay: 25, mult: 1.05, shakeMs: 50 };
    }
    if (battleSpeed === 'fast') return { rounds: 7, delay: 32, mult: 1.07, shakeMs: 220 };
    if (battleSpeed === 'dramatic') return { rounds: 18, delay: 55, mult: 1.09, shakeMs: 500 };
    return { rounds: 12, delay: 42, mult: 1.08, shakeMs: 360 };
  }

  function computeEliminationCount(availableLen) {
    const maxAllowed = Math.max(0, availableLen - 1);
    if (maxAllowed === 0) return 0;
    if (batchSize === '3') return Math.min(3, maxAllowed);
    if (batchSize === 'half') return Math.min(Math.max(1, Math.floor(availableLen / 2)), maxAllowed);
    return 1;
  }

  async function triggerElimination() {
    const available = getAvailableIndices();
    if (available.length <= 1 || isAnimating) return;

    const toEliminate = computeEliminationCount(available.length);
    if (!toEliminate) return;

    isAnimating = true;
    window.SpinSuite.sfx.init();
    updateStats();

    const timings = getSweepTimings();
    let delay = timings.delay;
    let lastIdx = -1;

    for (let i = 0; i < timings.rounds; i++) {
      let pick = available[Math.floor(Math.random() * available.length)];
      if (available.length > 1 && pick === lastIdx) {
        pick = available[(available.indexOf(pick) + 1) % available.length];
      }
      if (lastIdx !== -1) document.getElementById(`card-${lastIdx}`)?.classList.remove('is-highlight');
      const card = document.getElementById(`card-${pick}`);
      card?.classList.add('is-highlight');
      highlightedIndex = pick;
      lastIdx = pick;
      window.SpinSuite.sfx.tick(1 + i * 0.02);
      if (studentSync && !studentSync.isPlayer) studentSync.broadcastState();
      await new Promise((r) => setTimeout(r, delay));
      delay *= timings.mult;
    }

    const pool = window.SpinSuite.shuffleArray(available.filter((idx) => idx !== lastIdx));
    const victims = [lastIdx, ...pool].slice(0, toEliminate);

    document.getElementById(`card-${lastIdx}`)?.classList.remove('is-highlight');
    highlightedIndex = -1;
    shakingIndices = victims;
    victims.forEach((v) => document.getElementById(`card-${v}`)?.classList.add('is-shaking'));
    if (studentSync && !studentSync.isPlayer) studentSync.broadcastState();

    await new Promise((r) => setTimeout(r, timings.shakeMs));

    window.SpinSuite.sfx.boom();
    shakingIndices = [];
    victims.forEach((v) => {
      if (!appState.data.eliminatedIndices.includes(v)) {
        appState.data.eliminatedIndices.push(v);
        appState.data.totalEliminations++;
      }
    });

    isAnimating = false;
    onContentChange();
    updateUI();
    checkWinner();
  }

  function checkWinner() {
    const available = getAvailableIndices();
    if (available.length === 1 && appState.data.participants.length > 1) {
      stopAutoBattle();
      const winnerIdx = available[0];
      setTimeout(() => declareWinner(winnerIdx), window.SpinSuite.prefersReducedMotion() ? 40 : 240);
    }
  }

  function declareWinner(index) {
    const item = appState.data.participants[index];
    if (!item) return;

    const winnerName = optText(item);
    const winnerImg = optImg(item);
    const roundsSurvived = appState.data.eliminatedIndices.length;
    lastChampion = { name: winnerName, img: winnerImg, roundsSurvived };

    window.SpinSuite.sfx.win();
    window.SpinSuite.celebrate({ particleCount: 160 });

    showWinnerModal(lastChampion);
  }

  function showWinnerModal(champ) {
    if (!champ) return;
    const sb = document.getElementById('sunburst');
    if (sb) sb.style.opacity = '0.65';

    const nameEl = document.getElementById('winner-name-display');
    const statEl = document.getElementById('winner-survival-stat');
    const avatarEl = document.getElementById('winner-avatar-box');

    if (nameEl) nameEl.textContent = champ.name;
    if (statEl) statEl.textContent = `Outlasted ${champ.roundsSurvived} contender${champ.roundsSurvived === 1 ? '' : 's'}!`;
    if (avatarEl) {
      if (champ.img) {
        avatarEl.innerHTML = `<img src="${window.SpinSuite.escapeAttr(champ.img)}" class="w-full h-full object-cover" alt="" />`;
      } else {
        avatarEl.innerHTML = `<i data-lucide="trophy" class="w-9 h-9"></i>`;
        window.SpinSuite.refreshIcons(avatarEl);
      }
    }

    const modal = document.getElementById('winner-modal');
    if (modal) {
      modal.classList.remove('hidden');
      requestAnimationFrame(() => modal.classList.add('active'));
      winnerModalVisible = true;
    }
    if (studentSync && !studentSync.isPlayer) studentSync.broadcastState({ immediate: true });
  }

  function closeWinnerModal(silent = false) {
    const modal = document.getElementById('winner-modal');
    if (!modal || modal.classList.contains('hidden')) return;
    modal.classList.remove('active');
    setTimeout(() => modal.classList.add('hidden'), 200);
    const sb = document.getElementById('sunburst');
    if (sb) sb.style.opacity = '0';
    winnerModalVisible = false;
    if (!silent && studentSync && !studentSync.isPlayer) studentSync.broadcastState({ immediate: true });
  }

  function stopAutoBattle() {
    autoBattleActive = false;
    autoBattleToken++;
    updateStats();
  }

  async function toggleAutoBattle() {
    if (autoBattleActive) {
      stopAutoBattle();
      return;
    }
    const available = getAvailableIndices();
    if (available.length <= 1) {
      window.SpinSuite.toast('Reset the grid or add contenders first!', 'warning');
      return;
    }

    autoBattleActive = true;
    const token = ++autoBattleToken;
    updateStats();

    while (autoBattleActive && token === autoBattleToken && getAvailableIndices().length > 1) {
      await triggerElimination();
      if (!autoBattleActive || token !== autoBattleToken || getAvailableIndices().length <= 1) break;
      await new Promise((r) => setTimeout(r, window.SpinSuite.prefersReducedMotion() ? 60 : 450));
    }

    if (token === autoBattleToken) {
      autoBattleActive = false;
      updateStats();
    }
  }

  function toggleMute(force) {
    isMuted = typeof force === 'boolean' ? force : !isMuted;
    window.SpinSuite.sfx.setMuted(isMuted);
    if (!isMuted) window.SpinSuite.sfx.init();
    const icon = document.getElementById('muteIcon');
    if (icon) icon.setAttribute('data-lucide', isMuted ? 'volume-x' : 'volume-2');
    window.SpinSuite.refreshIcons();
    onContentChange();
  }

  // ==================== INIT ====================
  async function init() {
    await requireAuth();

    studentSync = window.SpinSuite.createStudentSync('spinsuite-elim', {
      title: 'Elimination Grid',
      getState: () => ({
        participants: appState.data.participants,
        eliminatedIndices: appState.data.eliminatedIndices,
        highlightedIndex,
        shakingIndices,
        winnerModalVisible,
        lastChampion
      }),
      onState: (st) => {
        if (!st) return;
        appState.data.participants = Array.isArray(st.participants) ? st.participants : [];
        appState.data.eliminatedIndices = Array.isArray(st.eliminatedIndices) ? st.eliminatedIndices : [];
        highlightedIndex = typeof st.highlightedIndex === 'number' ? st.highlightedIndex : -1;
        shakingIndices = Array.isArray(st.shakingIndices) ? st.shakingIndices : [];
        renderGrid();
        if (st.winnerModalVisible && st.lastChampion) {
          showWinnerModal(st.lastChampion);
        } else {
          closeWinnerModal(true);
        }
      }
    });
    studentSync.init();

    window.SpinSuite.initLayout({});
    window.SpinSuite.mountModeBar('#mode-bar-slot', 'elim', () => ({
      title: appState.data.name || 'Elimination Roster',
      items: appState.data.participants.map((p) => ({ text: optText(p), img: optImg(p) }))
    }));
    window.SpinSuite.onThemeChange(updateUI);

    document.getElementById('theme-toggle-btn')?.addEventListener('click', () => {
      window.SpinSuite.toggleDarkMode();
    });

    setupBulkImport();

    egSetsLib = window.KlassKitSets.create({
      id: 'elimgrid-sets',
      appId: 'elimgrid',
      title: 'My Library',
      accentColor: 'pink',
      unitLabel: 'list',
      unitLabelPlural: 'lists',
      untitledLabel: 'Untitled List',
      unsavedSessionLabel: 'Unsaved List',
      mountBar: '#sets-library-slot',
      storageKey: SESSION_STORAGE_KEY,
      libraryKey: STORAGE_KEY,
      cloudToolKey: STORAGE_KEY,
      useToolSetsTable: true,
      prepareCloudSet: (s) => normalizeElimSetRecord(s) || s,
      hydrateCloudSet: (s) => normalizeElimSetRecord(s) || s,
      enableCtrlS: true,
      onToast: window.SpinSuite.toast,
      getWorkspace: getElimWorkspaceSnapshot,
      applyWorkspace: applyElimWorkspaceData,
      createBlankWorkspace: () =>
        applyElimWorkspaceData({ name: '', participants: [], eliminatedIndices: [], totalEliminations: 0 }, { source: 'blank' }),
      isWorkspacePristine: (ws) => !ws || !Array.isArray(ws.participants) || ws.participants.length === 0,
      serializeSet: (payload, title) => ({
        name: String(title || payload?.name || 'Untitled List'),
        participants: Array.isArray(payload?.participants) ? [...payload.participants] : []
      }),
      deserializeSet: (rec) => ({
        name: String(rec?.title || rec?.name || ''),
        participants: Array.isArray(rec?.participants) ? [...rec.participants] : [],
        eliminatedIndices: [],
        totalEliminations: 0
      }),
      getSetMeta: (rec) => {
        const count = Array.isArray(rec?.participants) ? rec.participants.length : 0;
        return `${count} contender${count === 1 ? '' : 's'}`;
      },
      legacyImport: async ({ currentSets, currentWorkspace, deletedIds }) => {
        const deleted = deletedIds && typeof deletedIds === 'object' && !Array.isArray(deletedIds) ? deletedIds : {};
        const existingIds = new Set((currentSets || []).map((s) => String(s.id)));
        const existingNames = new Set((currentSets || []).map((s) => String(s.title || s.name || '').toLowerCase()));
        const importedSets = [];

        const idbItems = await readLegacyElimGridIDB();
        for (let i = 0; i < idbItems.length; i++) {
          const item = idbItems[i];
          if (!item || typeof item !== 'object') continue;
          const id = `legacy-eg-idb-${item.id ?? i}`;
          const nameKey = String(item.name || 'Legacy Set').trim().toLowerCase();
          if (deleted[id] || existingIds.has(id) || (nameKey && existingNames.has(nameKey))) continue;
          const norm = normalizeElimSetRecord({ ...item, id, name: item.name || 'Legacy Set' }, 'legacy-eg-idb');
          if (norm) {
            importedSets.push(norm);
            existingIds.add(id);
            existingNames.add(nameKey);
          }
        }

        try {
          const legacyCloud = await loadProgress('elimination_picker_data');
          if (legacyCloud && Array.isArray(legacyCloud.sets)) {
            for (let i = 0; i < legacyCloud.sets.length; i++) {
              const item = legacyCloud.sets[i];
              if (!item || typeof item !== 'object') continue;
              const id = `legacy-eg-cloud-${item.id ?? i}`;
              const nameKey = String(item.name || 'Cloud Set').trim().toLowerCase();
              if (deleted[id] || existingIds.has(id) || (nameKey && existingNames.has(nameKey))) continue;
              const norm = normalizeElimSetRecord({ ...item, id, name: item.name || 'Cloud Set' }, 'legacy-eg-cloud');
              if (norm) {
                importedSets.push(norm);
                existingIds.add(id);
                existingNames.add(nameKey);
              }
            }
          }
        } catch (_) {}

        let activeId = null;
        let workspace = null;
        try {
          const savedActiveId = localStorage.getItem('elimgrid_activeId');
          if (savedActiveId && savedActiveId !== 'null' && savedActiveId !== 'undefined') {
            const match = [...(currentSets || []), ...importedSets].find((s) => String(s.id) === String(savedActiveId));
            if (match) {
              activeId = match.id;
              if (!currentWorkspace) workspace = match;
            }
          }
        } catch (_) {}

        if (!importedSets.length && !activeId && !workspace) return null;
        return { sets: importedSets, activeId, workspace };
      },
      cloudAdapter: {
        loadAll: async () => {
          let libRaw = null;
          let sessRaw = null;
          try {
            [libRaw, sessRaw] = await Promise.all([loadProgress(STORAGE_KEY), loadProgress(SESSION_KEY)]);
          } catch (_) {}
          if (sessRaw && sessRaw.isMuted !== undefined) {
            isMuted = Boolean(sessRaw.isMuted);
            window.SpinSuite.sfx.setMuted(isMuted);
          }
          const rawList = Array.isArray(libRaw) ? libRaw : libRaw && Array.isArray(libRaw.sets) ? libRaw.sets : [];
          const sets = rawList.map((item, idx) => normalizeElimSetRecord(item, `cloud-eg-${idx}`)).filter(Boolean);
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
          const workspace = sessRaw && sessRaw.data ? sessRaw.data : sessRaw && sessRaw.participants ? sessRaw : null;
          return { sets, workspace, meta, deletedIds };
        },
        saveWorkspace: async (ws, { id, title, unsaved, deletedIds, sets, useToolSetsTable }) => {
          const libPayload = {
            meta: { id: id ?? null, title, unsaved: !!unsaved, updated: Date.now() },
            deletedIds: deletedIds || {}
          };
          if (!useToolSetsTable) {
            libPayload.sets = window.SpinSuite.stripDataUrls(
              (sets || []).map((s) => normalizeElimSetRecord(s)).filter(Boolean)
            );
          }
          const safeWs = window.SpinSuite.stripDataUrls(ws || getElimWorkspaceSnapshot());
          await Promise.all([
            saveProgress(STORAGE_KEY, libPayload),
            saveProgress(SESSION_KEY, {
              data: safeWs,
              activeId: id ?? null,
              isMuted,
              updatedAt: Date.now()
            })
          ]);
        }
      }
    });

    if (!studentSync.isPlayer) {
      const boot = egSetsLib.initLocal();
      if (boot && boot.workspace) {
        applyElimWorkspaceData(boot.workspace, { source: 'local', record: boot.activeSet });
      } else {
        updateUI();
      }
      egSetsLib.renderBar();
      await egSetsLib.runLegacyImport();
      await egSetsLib.syncFromCloud();

      const handoff = window.SpinSuite.consumeHandoff();
      if (handoff && Array.isArray(handoff.items) && handoff.items.length) {
        appState.data.name = handoff.title || 'Imported Contenders';
        appState.data.participants = handoff.items.map((item) => ({ name: item.text || 'Contender', img: item.img || null }));
        appState.data.eliminatedIndices = [];
        appState.activeId = null;
        egSetsLib.detachActiveSet?.();
        window.SpinSuite.toast(`Loaded ${handoff.items.length} contenders`, 'success');
      }
    }

    updateUI();
    const muteIcon = document.getElementById('muteIcon');
    if (muteIcon) muteIcon.setAttribute('data-lucide', isMuted ? 'volume-x' : 'volume-2');

    if (!studentSync.isPlayer) {
      qcCtrl = window.SpinSuite.initQuickCustom({
        modeId: 'elim',
        ctaLabel: 'ELIMINATE',
        ctaIcon: 'flame',
        ctaColor: 'pink',
        placeholder: 'One contender per line...\ne.g. Alice\nBob\nCharlie',
        presetKey: 'roster',
        getHideWinner: () => hideEliminatedCards,
        setHideWinner: (val) => {
          hideEliminatedCards = Boolean(val);
          renderGrid();
        },
        getHiddenCount: () => (appState.data.eliminatedIndices || []).length,
        onRestoreHidden: () => resetGrid(),
        onOpenLibrary: () => egSetsLib?.openLibrary?.(),
        getText: () => appState.data.participants.map(optText).join('\n'),
        applyText: (text) => {
          const existing = appState.data.participants;
          const names = String(text || '').split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
          const prevSig = existing.map(optText).join('\n');
          const nextSig = names.join('\n');
          if (prevSig === nextSig) return;
          appState.data.participants = names.map((name) => {
            const found = existing.find((p) => optText(p) === name);
            return found ? found : { name, img: null };
          });
          appState.data.eliminatedIndices = [];
          onContentChange();
          updateUI();
        },
        onCta: () => triggerElimination(),
        onModeChange: () => renderGrid()
      });
    }

    egInitializing = false;
    window.SpinSuite.refreshIcons();
    if (studentSync && !studentSync.isPlayer) studentSync.broadcastState({ immediate: true });
  }

  window.addEventListener('keydown', (e) => {
    if (studentSync && studentSync.isPlayer) return;
    if (document.querySelector('.kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open, .kk-import-overlay.open')) return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;

    const modalOpen = !document.getElementById('winner-modal')?.classList.contains('hidden');
    if (e.code === 'Space') {
      e.preventDefault();
      if (modalOpen) resetGrid();
      else triggerElimination();
    } else if ((e.key === 'z' || e.key === 'Z') && !modalOpen) {
      undoLastElimination();
    } else if ((e.key === 'r' || e.key === 'R') && !modalOpen) {
      resetGrid();
    } else if ((e.key === 'm' || e.key === 'M') && !modalOpen) {
      toggleMute();
    } else if ((e.key === 'f' || e.key === 'F') && !modalOpen) {
      window.toggleFocusMode?.();
    } else if (e.key === 'Escape' && modalOpen) {
      closeWinnerModal();
    }
  });

  Object.assign(window, {
    setBattleSpeed,
    setBatchSize,
    triggerElimination,
    toggleAutoBattle,
    undoLastElimination,
    resetGrid,
    clearAll,
    addOption,
    renameParticipant,
    removeParticipant,
    addImageOptions,
    shuffleParticipants,
    applyElimPreset,
    toggleMute,
    closeWinnerModal
  });

  window.addEventListener('DOMContentLoaded', init);
})();
