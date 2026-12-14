/**
 * Weighted Odds Wheel — SpinSuite
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'weighted_odds_library_v2';
  const SESSION_STORAGE_KEY = 'weighted_odds_session';
  const SESSION_KEY = 'weighted_odds_session_state';

  const appState = {
    data: {
      name: '',
      players: [
        { name: 'Alice', weight: 3 },
        { name: 'Bob', weight: 2 },
        { name: 'Charlie', weight: 1 },
        { name: 'Diana', weight: 2 }
      ],
      spinDuration: 5,
      isMuted: false,
      showPercentages: true,
      fairnessMode: false,
      history: []
    },
    activeId: null
  };

  let woSetsLib = null;
  let woInitializing = true;
  let woApplyingWorkspace = false;
  let woResolveSeq = 0;
  let bulkModal = null;
  let studentSync = null;
  let qcCtrl = null;

  let isSpinning = false;
  let currentRotation = 0; // radians
  let currentWinner = -1;
  let winnerModalVisible = false;
  let lastWinnerPayload = null;

  const _imgCache = new Map();

  const optText = (p) => (typeof p === 'object' && p !== null ? String(p.name || p.text || '') : String(p || ''));
  const optImg = (p) => (typeof p === 'object' && p !== null ? String(p.img || '') : '');

  function getTotalWeight() {
    return (appState.data.players || []).reduce((sum, p) => sum + (parseFloat(p.weight) || 0), 0);
  }

  function loadImg(src) {
    if (!src) return Promise.resolve(null);
    if (_imgCache.has(src)) return Promise.resolve(_imgCache.get(src));
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        _imgCache.set(src, img);
        resolve(img);
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  async function resolveOddImages() {
    const seq = ++woResolveSeq;
    if (typeof isSandbox === 'function' && isSandbox()) return;
    const changed = await window.SpinSuite.resolveImages(appState.data.players, 'img');
    if (seq !== woResolveSeq) return;
    if (changed) updateUI();
  }

  // ==================== PERSISTENCE ====================
  function getOddWorkspaceSnapshot() {
    return {
      name: String(appState.data.name || ''),
      players: Array.isArray(appState.data.players) ? [...appState.data.players] : [],
      spinDuration: Number(appState.data.spinDuration || 5),
      isMuted: Boolean(appState.data.isMuted),
      showPercentages: appState.data.showPercentages !== false,
      fairnessMode: Boolean(appState.data.fairnessMode),
      history: Array.isArray(appState.data.history) ? [...appState.data.history] : []
    };
  }

  function applyOddWorkspaceData(ws, ctx = {}) {
    woApplyingWorkspace = true;
    try {
      const cloneItems = (arr) =>
        arr.map((p) =>
          p && typeof p === 'object'
            ? { ...p, weight: p.weight !== undefined && p.weight !== null ? Number(p.weight) : 1 }
            : { name: String(p || ''), weight: 1 }
        );
      if (Array.isArray(ws)) {
        appState.data = {
          name: ctx?.record?.title || '',
          players: cloneItems(ws),
          spinDuration: appState.data.spinDuration || 5,
          isMuted: Boolean(appState.data.isMuted),
          showPercentages: appState.data.showPercentages !== false,
          fairnessMode: Boolean(appState.data.fairnessMode),
          history: []
        };
      } else {
        const d = ws && typeof ws === 'object' ? ws : {};
        appState.data = {
          name: typeof d.name === 'string' ? d.name : (ctx?.record?.title || ''),
          players: Array.isArray(d.players) ? cloneItems(d.players) : [],
          spinDuration:
            ctx?.source === 'library'
              ? Number(appState.data.spinDuration || 5)
              : d.spinDuration !== undefined
                ? Number(d.spinDuration)
                : 5,
          isMuted: ctx?.source === 'library' ? Boolean(appState.data.isMuted) : Boolean(d.isMuted),
          showPercentages: d.showPercentages !== undefined ? Boolean(d.showPercentages) : true,
          fairnessMode: Boolean(d.fairnessMode),
          history: Array.isArray(d.history) ? [...d.history] : []
        };
      }
      window.SpinSuite.sfx.setMuted(Boolean(appState.data.isMuted));
      if (ctx && ctx.record && ctx.record.id !== undefined) {
        appState.activeId = ctx.record.id;
      } else if (ctx && ctx.source === 'blank') {
        appState.activeId = null;
      }
      updateUI();
      resolveOddImages();
    } finally {
      woApplyingWorkspace = false;
    }
  }

  function normalizeOddSetRecord(item, fallbackIdPrefix = 'wo') {
    if (!item || typeof item !== 'object') return null;
    const title = String(item.title || item.name || 'Untitled List').trim() || 'Untitled List';
    const players = Array.isArray(item.players) ? [...item.players] : [];
    const ts = item.lastUsed || item.updatedAt || item.updated || item.createdAt || Date.now();
    return {
      ...item,
      id: item.id !== undefined && item.id !== null ? item.id : `${fallbackIdPrefix}_${Date.now()}`,
      title,
      name: title,
      players,
      createdAt: item.createdAt || ts,
      updatedAt: item.updatedAt || ts,
      lastUsed: item.lastUsed || ts,
      usageCount: item.usageCount || 0
    };
  }

  function onContentChange() {
    if (studentSync) studentSync.broadcastState();
    if (woInitializing || woApplyingWorkspace || !woSetsLib) return;
    try {
      const aid = woSetsLib.getActiveId();
      localStorage.setItem('weighted_odds_activeId', aid !== null && aid !== undefined ? String(aid) : 'null');
    } catch (_) {}
    woSetsLib.markDirty();
  }

  // ==================== UI & CANVAS DRAWING ====================
  function updateUI() {
    renderPlayers();
    renderOddHistory();
    drawWheel();

    const slider = document.getElementById('duration-slider');
    const disp = document.getElementById('duration-display');
    const soundEl = document.getElementById('sound-toggle');
    const pctEl = document.getElementById('show-pct-toggle');
    const fairEl = document.getElementById('fairness-toggle');

    if (slider) slider.value = String(appState.data.spinDuration);
    if (disp) disp.textContent = `${appState.data.spinDuration}s`;
    if (soundEl) soundEl.checked = !appState.data.isMuted;
    if (pctEl) pctEl.checked = appState.data.showPercentages !== false;
    if (fairEl) fairEl.checked = Boolean(appState.data.fairnessMode);
    if (qcCtrl && document.activeElement?.id !== 'ss-quick-textarea') {
      qcCtrl.syncQuickText();
    }
  }

  function drawWheelSync() {
    const canvas = document.getElementById('wheel-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pal = window.SpinSuite.getThemePalette();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 800;
    if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const cx = 400;
    const cy = 400;
    const radius = 374;
    const totalWeight = getTotalWeight();
    const players = appState.data.players || [];

    if (!players.length || totalWeight <= 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = pal.muted;
      ctx.fill();
      ctx.font = '700 30px "Fredoka", sans-serif';
      ctx.fillStyle = pal.inkMuted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ADD WEIGHTED ITEMS', cx, cy);
      return;
    }

    let currentAngle = currentRotation;
    const showPct = appState.data.showPercentages !== false;

    players.forEach((p, i) => {
      const weight = parseFloat(p.weight) || 0;
      if (weight <= 0) return;
      const sliceAngle = (weight / totalWeight) * Math.PI * 2;
      const slot = pal.slots[i % pal.slots.length];

      ctx.fillStyle = slot.bg;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, currentAngle, currentAngle + sliceAngle);
      ctx.closePath();
      ctx.fill();

      ctx.lineWidth = 3.5;
      ctx.strokeStyle = pal.border;
      ctx.stroke();

      const midAngle = currentAngle + sliceAngle / 2;
      const text = optText(p);
      const pctLabel = `${((weight / totalWeight) * 100).toFixed(0)}%`;
      const displayLabel = showPct && sliceAngle > 0.28 ? `${text} (${pctLabel})` : text;
      const truncated = displayLabel.length > 22 ? displayLabel.slice(0, 20) + '…' : displayLabel;

      const imgSrc = optImg(p);
      const img = imgSrc ? _imgCache.get(imgSrc) : null;

      ctx.save();
      ctx.fillStyle = slot.fg;
      const labelRadius = img && sliceAngle > 0.3 ? 235 : 272;
      ctx.translate(cx + Math.cos(midAngle) * labelRadius, cy + Math.sin(midAngle) * labelRadius);
      ctx.rotate(midAngle);

      if (img && sliceAngle > 0.3) {
        const imgX = 48;
        const r = 30;
        ctx.save();
        ctx.beginPath();
        ctx.arc(imgX, 0, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(img, imgX - r, -r, r * 2, r * 2);
        ctx.restore();
        ctx.beginPath();
        ctx.arc(imgX, 0, r + 2, 0, Math.PI * 2);
        ctx.strokeStyle = pal.surface;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      const fontPx = sliceAngle < 0.22 ? 15 : truncated.length > 15 ? 22 : truncated.length > 9 ? 28 : 34;
      ctx.font = `800 ${fontPx}px "Nunito", sans-serif`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(truncated, img && sliceAngle > 0.3 ? 8 : 66, 0);
      ctx.restore();

      // Rim peg
      const pegX = cx + Math.cos(currentAngle) * (radius - 10);
      const pegY = cy + Math.sin(currentAngle) * (radius - 10);
      ctx.beginPath();
      ctx.arc(pegX, pegY, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = pal.surface;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = pal.border;
      ctx.stroke();

      currentAngle += sliceAngle;
    });
  }

  async function drawWheel() {
    await Promise.all((appState.data.players || []).map((p) => loadImg(optImg(p))));
    drawWheelSync();
  }

  function getIndexAtTop(rotRad) {
    const totalWeight = getTotalWeight();
    const players = appState.data.players || [];
    if (!players.length || totalWeight <= 0) return -1;

    const twoPi = Math.PI * 2;
    const positive = ((1.5 * Math.PI - rotRad) % twoPi + twoPi) % twoPi;
    let acc = 0;
    let lastPositiveIdx = -1;

    for (let i = 0; i < players.length; i++) {
      const weight = parseFloat(players[i].weight) || 0;
      if (weight <= 0) continue;
      lastPositiveIdx = i;
      const sliceAngle = (weight / totalWeight) * twoPi;
      if (positive >= acc && positive < acc + sliceAngle) {
        return i;
      }
      acc += sliceAngle;
    }
    return lastPositiveIdx;
  }

  function triggerPointerKick() {
    const pointer = document.getElementById('odd-wheel-pointer');
    if (!pointer) return;
    pointer.classList.remove('is-ticking');
    void pointer.offsetWidth;
    pointer.classList.add('is-ticking');
  }

  // ==================== SPIN PHYSICS ====================
  function animateSpin(fromRad, toRad, durationMs, emitAudio) {
    return new Promise((resolve) => {
      isSpinning = true;
      const startTime = performance.now();
      let lastSlice = -1;

      function step(now) {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / durationMs);
        const eased = 1 - Math.pow(1 - progress, 4);
        currentRotation = fromRad + (toRad - fromRad) * eased;
        drawWheelSync();

        const idx = getIndexAtTop(currentRotation);
        if (idx !== lastSlice) {
          if (emitAudio && lastSlice !== -1) {
            window.SpinSuite.sfx.tick(0.95 + (1 - progress) * 0.25);
            triggerPointerKick();
          }
          lastSlice = idx;
        }

        if (progress < 1) {
          requestAnimationFrame(step);
        } else {
          const twoPi = Math.PI * 2;
          currentRotation = ((toRad % twoPi) + twoPi) % twoPi;
          drawWheelSync();
          isSpinning = false;
          resolve();
        }
      }

      requestAnimationFrame(step);
    });
  }

  async function spin() {
    if (isSpinning) return;
    const totalWeight = getTotalWeight();
    if (!appState.data.players.length || totalWeight <= 0) {
      window.SpinSuite.toast('Add items with weight > 0 first!', 'error');
      return;
    }

    window.SpinSuite.sfx.init();
    closeWinnerModal(true);
    await Promise.all(appState.data.players.map((p) => loadImg(optImg(p))));

    const spinBtn = document.getElementById('spin-btn');
    if (spinBtn) spinBtn.disabled = true;

    const fromRad = currentRotation;
    const extraTurns = 4 + Math.random() * 3;
    const toRad = fromRad + extraTurns * Math.PI * 2 + Math.random() * Math.PI * 2;
    const durationMs = window.SpinSuite.prefersReducedMotion() ? 240 : (Number(appState.data.spinDuration) || 5) * 1000;

    if (studentSync) {
      studentSync.broadcastAction({ type: 'spin-start', fromRad, toRad, durationMs });
    }

    await animateSpin(fromRad, toRad, durationMs, true);

    if (spinBtn) spinBtn.disabled = false;
    finishSpin();
  }

  function finishSpin() {
    const winnerIdx = getIndexAtTop(currentRotation);
    if (winnerIdx < 0) return;

    currentWinner = winnerIdx;
    const winner = appState.data.players[winnerIdx];
    const totalWeight = getTotalWeight();
    const pct = totalWeight > 0 ? ((winner.weight / totalWeight) * 100).toFixed(1) : '0.0';
    const winnerName = optText(winner);
    const winnerImg = optImg(winner);

    lastWinnerPayload = { name: winnerName, img: winnerImg, pct };

    appState.data.history.unshift({
      name: winnerName,
      pct,
      timestamp: Date.now()
    });
    if (appState.data.history.length > 30) appState.data.history.length = 30;

    if (appState.data.fairnessMode && (parseFloat(winner.weight) || 0) > 0.5) {
      const nextWeight = Math.max(0.5, Math.round((parseFloat(winner.weight) / 2) * 10) / 10);
      winner.weight = nextWeight;
      window.SpinSuite.toast(`Fairness Mode: ${winnerName} weight -> ${nextWeight}`, 'info');
    }

    onContentChange();
    if (appState.data.autoHideWinner && appState.data.players.length > 2 && currentWinner >= 0) {
      appState.data.players.splice(currentWinner, 1);
      currentWinner = -1;
      onContentChange();
      updateUI();
    } else {
      renderPlayers();
      renderOddHistory();
      drawWheelSync();
    }

    window.SpinSuite.sfx.win();
    window.SpinSuite.celebrate({ particleCount: 100 });
    showWinnerModal(lastWinnerPayload);
  }

  function showWinnerModal(payload) {
    if (!payload) return;
    const modal = document.getElementById('winner-modal');
    const nameEl = document.getElementById('winner-name');
    const oddsEl = document.getElementById('winner-odds');
    const avatarEl = document.getElementById('winner-avatar');

    if (nameEl) nameEl.textContent = payload.name;
    if (oddsEl) oddsEl.textContent = `${payload.pct}% chance`;
    if (avatarEl) {
      if (payload.img) {
        avatarEl.innerHTML = `<img src="${window.SpinSuite.escapeAttr(payload.img)}" class="w-full h-full object-cover" alt="" />`;
      } else {
        avatarEl.innerHTML = `<i data-lucide="trophy" class="w-9 h-9"></i>`;
        window.SpinSuite.refreshIcons(avatarEl);
      }
    }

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
    winnerModalVisible = false;
    if (!silent && studentSync && !studentSync.isPlayer) {
      studentSync.broadcastState({ immediate: true });
    }
  }

  function removeWinner() {
    if (currentWinner < 0 || currentWinner >= appState.data.players.length) return;
    appState.data.players.splice(currentWinner, 1);
    currentWinner = -1;
    onContentChange();
    updateUI();
    closeWinnerModal();
  }

  function halveWinnerWeight() {
    if (currentWinner < 0 || currentWinner >= appState.data.players.length) return;
    const item = appState.data.players[currentWinner];
    const next = Math.max(0.5, Math.round(((parseFloat(item.weight) || 1) / 2) * 10) / 10);
    item.weight = next;
    onContentChange();
    updateUI();
    closeWinnerModal();
    window.SpinSuite.toast(`${optText(item)} weight set to ${next}`, 'info');
  }

  // ==================== ITEM LIST & WEIGHTS ====================
  function renderPlayers() {
    const list = document.getElementById('player-list');
    const totalWeight = getTotalWeight();
    const pal = window.SpinSuite.getThemePalette();

    const totalEl = document.getElementById('total-weight');
    if (totalEl) totalEl.textContent = totalWeight.toFixed(1);
    if (!list) return;

    if (!appState.data.players.length) {
      list.innerHTML = `<p class="text-xs text-ink-muted italic text-center py-6">No items yet. Add items or use Bulk Import.</p>`;
      return;
    }

    list.innerHTML = appState.data.players
      .map((p, i) => {
        const text = optText(p);
        const img = optImg(p);
        const weight = parseFloat(p.weight) || 0;
        const pct = totalWeight > 0 ? ((weight / totalWeight) * 100).toFixed(1) : '0.0';
        const color = pal.slots[i % pal.slots.length].bg;

        return `
          <div class="ss-chip p-2 space-y-1.5">
            <div class="flex items-center gap-2">
              ${img
                ? `<img src="${window.SpinSuite.escapeAttr(img)}" class="w-7 h-7 rounded-md object-cover border border-line shrink-0" alt="" />`
                : `<span class="w-3 h-3 rounded-full border border-line shrink-0" style="background:${color}"></span>`}
              <button type="button" onclick="renameOddPlayer(${i})" class="flex-1 text-left text-xs font-bold text-ink truncate hover:text-blue-ink" title="Click to rename">
                ${window.SpinSuite.escapeHtml(text)}
              </button>
              <span class="text-[11px] font-mono font-bold text-blue-ink shrink-0">${pct}%</span>
              <button type="button" onclick="removePlayer(${i})" class="text-ink-muted hover:text-pink-ink p-0.5 shrink-0" title="Delete">
                <i data-lucide="x" class="w-3.5 h-3.5"></i>
              </button>
            </div>
            <div class="flex items-center gap-2">
              <div class="flex-1 h-2 rounded-full bg-surface-muted border border-line-muted overflow-hidden">
                <div class="h-full transition-all duration-200" style="width:${pct}%;background:${color}"></div>
              </div>
              <div class="flex items-center gap-1 shrink-0">
                <button type="button" onclick="stepWeight(${i}, -0.5)" class="ss-icon-btn w-6 h-6 text-xs font-mono" aria-label="Decrease weight">-</button>
                <input type="number" min="0" step="0.5" value="${weight}"
                  onchange="updateWeight(${i}, this.value)"
                  class="ss-input w-12 py-0.5 text-center font-mono text-xs" aria-label="Weight for ${window.SpinSuite.escapeAttr(text)}" />
                <button type="button" onclick="stepWeight(${i}, 0.5)" class="ss-icon-btn w-6 h-6 text-xs font-mono" aria-label="Increase weight">+</button>
              </div>
            </div>
          </div>`;
      })
      .join('');
    window.SpinSuite.refreshIcons(list);
  }

  function renderOddHistory() {
    const list = document.getElementById('odd-history-list');
    if (!list) return;
    const hist = appState.data.history || [];
    if (!hist.length) {
      list.innerHTML = `<p class="text-xs text-ink-muted italic text-center py-2">No spins yet...</p>`;
      return;
    }
    list.innerHTML = hist
      .slice(0, 15)
      .map(
        (h) => `
        <div class="ss-chip flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs">
          <span class="font-bold text-ink truncate">${window.SpinSuite.escapeHtml(h.name)}</span>
          <span class="font-mono text-[10px] font-bold text-orange-ink shrink-0">${window.SpinSuite.escapeHtml(h.pct)}%</span>
        </div>`
      )
      .join('');
  }

  function clearOddHistory() {
    appState.data.history = [];
    onContentChange();
    renderOddHistory();
  }

  function addPlayer() {
    const input = document.getElementById('player-input');
    const weightEl = document.getElementById('weight-input');
    const val = input?.value.trim();
    if (!val) return;
    const weight = Math.max(0.5, parseFloat(weightEl?.value) || 1);
    appState.data.players.push({ name: val, img: null, weight });
    input.value = '';
    onContentChange();
    renderPlayers();
    drawWheel();
  }

  async function renameOddPlayer(index) {
    const item = appState.data.players[index];
    const next = await quickPrompt('Rename item:', optText(item));
    if (next === null) return;
    const trimmed = next.trim();
    if (!trimmed) return;
    item.name = trimmed;
    onContentChange();
    renderPlayers();
    drawWheelSync();
  }

  function updateWeight(index, newWeight) {
    const w = parseFloat(newWeight);
    if (!Number.isFinite(w) || w < 0) return;
    appState.data.players[index].weight = Math.round(w * 10) / 10;
    onContentChange();
    renderPlayers();
    drawWheelSync();
  }

  function stepWeight(index, delta) {
    const cur = parseFloat(appState.data.players[index]?.weight) || 0;
    const next = Math.max(0, Math.round((cur + delta) * 10) / 10);
    appState.data.players[index].weight = next;
    onContentChange();
    renderPlayers();
    drawWheelSync();
  }

  function removePlayer(index) {
    appState.data.players.splice(index, 1);
    onContentChange();
    renderPlayers();
    drawWheel();
  }

  function resetWeights() {
    appState.data.players.forEach((p) => { p.weight = 1; });
    onContentChange();
    renderPlayers();
    drawWheelSync();
    window.SpinSuite.toast('All weights equalized to 1', 'info');
  }

  function randomizeWeights() {
    appState.data.players.forEach((p) => { p.weight = Math.floor(Math.random() * 5) + 1; });
    onContentChange();
    renderPlayers();
    drawWheelSync();
    window.SpinSuite.toast('Randomized weights (1–5)', 'info');
  }

  async function addImagePlayers(fileInput) {
    const files = Array.from(fileInput?.files || []);
    if (!files.length) return;
    fileInput.value = '';
    window.SpinSuite.toast(`Adding ${files.length} image${files.length > 1 ? 's' : ''}...`, 'info');
    const setId = appState.activeId ? String(appState.activeId) : 'players';
    const items = await window.SpinSuite.uploadImages(files, 'spinodds', setId);
    items.forEach((item) => appState.data.players.push({ name: item.text, img: item.img, weight: 1 }));
    onContentChange();
    renderPlayers();
    drawWheel();
    window.SpinSuite.toast(`Added ${items.length} image${items.length > 1 ? 's' : ''}`, 'success');
  }

  async function clearAll() {
    const confirmed = await showConfirmModal('Clear current weighted list?', {
      title: 'Clear List?',
      confirmText: 'Clear',
      cancelText: 'Keep',
      icon: 'rotate-ccw',
      iconColor: 'orange'
    });
    if (!confirmed) return;
    appState.data.players = [];
    onContentChange();
    renderPlayers();
    drawWheel();
  }

  async function applyOddPreset(key) {
    const preset = window.SpinSuite.PRESETS[key];
    if (!preset || !Array.isArray(preset.items)) return;
    if ((appState.data.players || []).length > 0) {
      const ok = await window.SpinSuite.showConfirm(
        'Load Preset?',
        `Loading "${preset.label}" will replace your current weighted items.`
      );
      if (!ok) return;
    }
    appState.data.players = preset.items.map((item) =>
      typeof item === 'string'
        ? { name: item, img: null, weight: 1 }
        : { name: item.name, img: null, weight: Number(item.weight) || 1 }
    );
    onContentChange();
    updateUI();
    window.SpinSuite.toast(`Loaded preset: ${preset.label}`, 'success');
  }

  function setupBulkImport() {
    if (!window.KlassKitBulkImport || typeof window.KlassKitBulkImport.create !== 'function') return;
    bulkModal = window.KlassKitBulkImport.create({
      title: 'Bulk Import Weighted Items',
      subtitle: 'Format: "Item, Weight" or "Item: Weight" (defaults to weight 1)',
      accentColor: 'orange',
      unitLabel: 'item',
      unitLabelPlural: 'items',
      guideItems: [
        { label: 'With Weight', syntax: 'Alice, 3', color: 'orange', desc: 'Or "Alice: 3"' },
        { label: 'Equal Weight', syntax: 'Bob', color: 'blue', desc: 'Defaults to 1' }
      ],
      tips: ['Weights can be decimals (e.g. 1.5) or whole numbers.'],
      placeholder: '1 Bonus Star, 4\nLine Leader, 3\nHomework Pass, 1',
      template: window.SpinSuite.PRESETS.rewards.items.map((x) => `${x.name}, ${x.weight}`).join('\n'),
      parse: (text) => {
        const lines = String(text || '')
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        const parsed = lines
          .map((line) => {
            const match = line.match(/^(.+?)\s*[,|:]\s*([0-9]+(?:\.[0-9]+)?)$/);
            if (match) return { name: match[1].trim(), weight: Math.max(0, parseFloat(match[2])) };
            return { name: line, weight: 1 };
          })
          .filter((x) => x.name);
        return {
          items: parsed,
          warnings: parsed.length < 2 ? ['Add at least 2 items for a spin wheel.'] : [],
          badges: [{ label: 'Items', meta: String(parsed.length), colorClass: 'bg-orange/15 text-orange-ink border-line-muted' }]
        };
      },
      onImport: (result) => {
        const existing = appState.data.players;
        appState.data.players = (result.items || []).map((entry) => {
          const found = existing.find((p) => optText(p) === entry.name);
          return { name: entry.name, img: found ? optImg(found) : null, weight: entry.weight };
        });
        onContentChange();
        updateUI();
        window.SpinSuite.toast(`Imported ${appState.data.players.length} items`, 'success');
      }
    });

    document.getElementById('btn-bulk-import')?.addEventListener('click', () => {
      const currentText = appState.data.players.map((p) => `${optText(p)}, ${p.weight ?? 1}`).join('\n');
      bulkModal.open(currentText);
    });
  }

  function updateDuration(val) {
    appState.data.spinDuration = parseFloat(val) || 5;
    const disp = document.getElementById('duration-display');
    if (disp) disp.textContent = `${appState.data.spinDuration}s`;
    onContentChange();
  }

  function toggleMute(force) {
    const toggle = document.getElementById('sound-toggle');
    if (typeof force === 'boolean') {
      appState.data.isMuted = force;
      if (toggle) toggle.checked = !force;
    } else if (toggle) {
      appState.data.isMuted = !toggle.checked;
    }
    window.SpinSuite.sfx.setMuted(Boolean(appState.data.isMuted));
    if (!appState.data.isMuted) window.SpinSuite.sfx.init();
    onContentChange();
  }

  // ==================== INIT ====================
  async function init() {
    await requireAuth();

    studentSync = window.SpinSuite.createStudentSync('spinsuite-odd', {
      title: 'Weighted Odds',
      getState: () => ({
        players: appState.data.players,
        showPercentages: appState.data.showPercentages,
        winnerModalVisible,
        lastWinnerPayload
      }),
      onState: (st) => {
        if (!st) return;
        appState.data.players = Array.isArray(st.players) ? st.players : [];
        appState.data.showPercentages = st.showPercentages !== false;
        drawWheel();
        if (st.winnerModalVisible && st.lastWinnerPayload) {
          showWinnerModal(st.lastWinnerPayload);
        } else {
          closeWinnerModal(true);
        }
      },
      onAction: async (action) => {
        if (!action || action.type !== 'spin-start') return;
        closeWinnerModal(true);
        await animateSpin(action.fromRad, action.toRad, action.durationMs, false);
      }
    });
    studentSync.init();

    window.SpinSuite.initLayout({ onLayoutChange: drawWheelSync });
    window.SpinSuite.mountModeBar('#mode-bar-slot', 'odd', () => ({
      title: appState.data.name || 'Weighted List',
      items: appState.data.players.map((p) => ({ text: optText(p), img: optImg(p), weight: p.weight }))
    }));
    window.SpinSuite.onThemeChange(() => {
      renderPlayers();
      drawWheelSync();
    });

    document.getElementById('theme-toggle-btn')?.addEventListener('click', () => {
      window.SpinSuite.toggleDarkMode();
    });

    document.getElementById('show-pct-toggle')?.addEventListener('change', (e) => {
      appState.data.showPercentages = Boolean(e.target.checked);
      onContentChange();
      drawWheelSync();
    });

    document.getElementById('fairness-toggle')?.addEventListener('change', (e) => {
      appState.data.fairnessMode = Boolean(e.target.checked);
      onContentChange();
    });

    setupBulkImport();

    woSetsLib = window.KlassKitSets.create({
      id: 'weighted-odds-sets',
      appId: 'weighted-odds',
      title: 'My Library',
      accentColor: 'orange',
      unitLabel: 'list',
      unitLabelPlural: 'lists',
      untitledLabel: 'Untitled List',
      unsavedSessionLabel: 'Unsaved List',
      mountBar: '#sets-library-slot',
      storageKey: SESSION_STORAGE_KEY,
      libraryKey: STORAGE_KEY,
      cloudToolKey: STORAGE_KEY,
      useToolSetsTable: true,
      prepareCloudSet: (s) => normalizeOddSetRecord(s) || s,
      hydrateCloudSet: (s) => normalizeOddSetRecord(s) || s,
      enableCtrlS: true,
      onToast: window.SpinSuite.toast,
      getWorkspace: getOddWorkspaceSnapshot,
      applyWorkspace: applyOddWorkspaceData,
      createBlankWorkspace: () =>
        applyOddWorkspaceData(
          {
            name: '',
            players: [],
            spinDuration: appState.data.spinDuration || 5,
            isMuted: Boolean(appState.data.isMuted),
            showPercentages: true,
            fairnessMode: false,
            history: []
          },
          { source: 'blank' }
        ),
      isWorkspacePristine: (ws) => !ws || !Array.isArray(ws.players) || ws.players.length === 0,
      serializeSet: (payload, title) => ({
        name: String(title || payload?.name || 'Untitled List'),
        players: Array.isArray(payload?.players) ? [...payload.players] : []
      }),
      deserializeSet: (rec) => ({
        name: String(rec?.title || rec?.name || ''),
        players: Array.isArray(rec?.players) ? [...rec.players] : []
      }),
      getSetMeta: (rec) => {
        const count = Array.isArray(rec?.players) ? rec.players.length : 0;
        return `${count} item${count === 1 ? '' : 's'}`;
      },
      legacyImport: async ({ currentSets, currentWorkspace }) => {
        let activeId = null;
        let workspace = null;
        try {
          const savedActiveId = localStorage.getItem('weighted_odds_activeId');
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
          const rawList = Array.isArray(libRaw) ? libRaw : libRaw && Array.isArray(libRaw.sets) ? libRaw.sets : [];
          const sets = rawList.map((item, idx) => normalizeOddSetRecord(item, `cloud-wo-${idx}`)).filter(Boolean);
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
              (sets || []).map((s) => normalizeOddSetRecord(s)).filter(Boolean)
            );
          }
          const safeWs = window.SpinSuite.stripDataUrls(ws || getOddWorkspaceSnapshot());
          await Promise.all([
            saveProgress(STORAGE_KEY, libPayload),
            saveProgress(SESSION_KEY, {
              data: safeWs,
              activeId: id ?? null,
              updatedAt: Date.now()
            })
          ]);
        }
      }
    });

    if (!studentSync.isPlayer) {
      const boot = woSetsLib.initLocal();
      if (boot && boot.workspace) {
        applyOddWorkspaceData(boot.workspace, { source: 'local', record: boot.activeSet });
      } else {
        updateUI();
      }
      woSetsLib.renderBar();
      await woSetsLib.runLegacyImport();
      await woSetsLib.syncFromCloud();

      const handoff = window.SpinSuite.consumeHandoff();
      if (handoff && Array.isArray(handoff.items) && handoff.items.length) {
        appState.data.name = handoff.title || 'Imported List';
        appState.data.players = handoff.items.map((item) => ({
          name: item.text || 'Item',
          img: item.img || null,
          weight: Number(item.weight) > 0 ? Number(item.weight) : 1
        }));
        appState.activeId = null;
        woSetsLib.detachActiveSet?.();
        window.SpinSuite.toast(`Loaded ${handoff.items.length} weighted items`, 'success');
      }
    }

    updateUI();

    if (!studentSync.isPlayer) {
      qcCtrl = window.SpinSuite.initQuickCustom({
        modeId: 'odd',
        ctaLabel: 'SPIN ODDS',
        ctaIcon: 'dices',
        ctaColor: 'orange',
        placeholder: 'Item, weight (one per line)...\ne.g. Alice, 3\nBob, 2',
        presetKey: 'rewards',
        getHideWinner: () => Boolean(appState.data.autoHideWinner),
        setHideWinner: (val) => {
          appState.data.autoHideWinner = Boolean(val);
          onContentChange();
        },
        onOpenLibrary: () => woSetsLib?.openLibrary?.(),
        getText: () => appState.data.players.map((p) => `${optText(p)}, ${p.weight ?? 1}`).join('\n'),
        applyText: (text) => {
          const existing = appState.data.players;
          const lines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
          const next = lines
            .map((line) => {
              const m = line.match(/^(.+?)\s*[,|:]\s*([0-9]+(?:\.[0-9]+)?)$/);
              const name = (m ? m[1] : line).trim();
              const weight = m ? Math.max(0, parseFloat(m[2])) : 1;
              const found = existing.find((p) => optText(p) === name);
              return { name, img: found ? optImg(found) : null, weight };
            })
            .filter((x) => x.name);
          const prevSig = existing.map((p) => `${optText(p)},${p.weight ?? 1}`).join('\n');
          const nextSig = next.map((p) => `${p.name},${p.weight}`).join('\n');
          if (prevSig === nextSig) return;
          appState.data.players = next;
          onContentChange();
          updateUI();
        },
        onCta: () => spin(),
        onModeChange: () => drawWheelSync()
      });
    }

    woInitializing = false;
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
      if (modalOpen) closeWinnerModal();
      else spin();
    } else if ((e.key === 'm' || e.key === 'M') && !modalOpen) {
      toggleMute(!appState.data.isMuted);
    } else if ((e.key === 'f' || e.key === 'F') && !modalOpen) {
      window.toggleFocusMode?.();
    } else if (e.key === 'Escape' && modalOpen) {
      closeWinnerModal();
    }
  });

  Object.assign(window, {
    spin,
    closeWinnerModal,
    removeWinner,
    halveWinnerWeight,
    updateDuration,
    toggleMute,
    addPlayer,
    renameOddPlayer,
    updateWeight,
    stepWeight,
    removePlayer,
    resetWeights,
    randomizeWeights,
    addImagePlayers,
    clearAll,
    applyOddPreset,
    clearOddHistory
  });

  window.addEventListener('DOMContentLoaded', init);
})();
