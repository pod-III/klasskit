/**
 * Multi-Spin Picker (1–3 Wheels) — SpinSuite
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'multispin_library_v2';
  const SESSION_STORAGE_KEY = 'multispin_session';
  const SESSION_KEY = 'multispin_session_state';

  const appState = {
    data: {
      name: '',
      wheels: [
        { name: 'Wheel A', label: 'Category A', options: ['Option 1', 'Option 2', 'Option 3', 'Option 4'] },
        { name: 'Wheel B', label: 'Category B', options: ['Choice A', 'Choice B', 'Choice C', 'Choice D'] },
        { name: 'Wheel C', label: 'Category C', options: ['Red', 'Green', 'Blue', 'Gold'] }
      ],
      activeWheelCount: 1,
      history: [],
      totalSpins: 0
    },
    activeId: null
  };

  let msSetsLib = null;
  let msInitializing = true;
  let msApplyingWorkspace = false;
  let bulkModal = null;
  let studentSync = null;
  let qcCtrl = null;

  let currentConfigWheel = 0;
  let spinDuration = 5;
  let isMuted = false;
  let autoRemoveWinner = false;
  let sessionHidden = [new Set(), new Set(), new Set()];
  let lastWinners = [];
  let winnerModalVisible = false;

  const wheelStates = [
    { startAngle: 0, arc: 0, isSpinning: false, lastTickSlice: -1 },
    { startAngle: 0, arc: 0, isSpinning: false, lastTickSlice: -1 },
    { startAngle: 0, arc: 0, isSpinning: false, lastTickSlice: -1 }
  ];

  const _imgCache = new Map();

  function optText(opt) {
    return opt && typeof opt === 'object' ? String(opt.text || '') : String(opt || '');
  }

  function optImg(opt) {
    return opt && typeof opt === 'object' ? String(opt.img || '') : '';
  }

  function makeOpt(text, img = '') {
    return { text: String(text || ''), img: String(img || '') };
  }

  function migrateOptions(wheels) {
    return (Array.isArray(wheels) ? wheels : []).map((w, idx) => ({
      name: w?.name || `Wheel ${String.fromCharCode(65 + idx)}`,
      label: w?.label || w?.name || `Category ${String.fromCharCode(65 + idx)}`,
      options: (w?.options || []).map((o) =>
        o && typeof o === 'object' ? makeOpt(o.text ?? o.name ?? '', o.img || '') : makeOpt(o, '')
      )
    }));
  }

  function defaultBlankWheels() {
    return migrateOptions([
      { name: 'Wheel A', label: 'Category A', options: [] },
      { name: 'Wheel B', label: 'Category B', options: [] },
      { name: 'Wheel C', label: 'Category C', options: [] }
    ]);
  }

  function getActiveOptions(wheelIndex) {
    const opts = appState.data.wheels[wheelIndex]?.options || [];
    const hidden = sessionHidden[wheelIndex] || new Set();
    return opts
      .map((opt, origIndex) => ({ opt, origIndex }))
      .filter((entry) => !hidden.has(entry.origIndex));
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

  async function resolveWheelImages() {
    if (typeof isSandbox === 'function' && isSandbox()) return;
    let anyChanged = false;
    for (const w of appState.data.wheels) {
      const changed = await window.SpinSuite.resolveImages(w.options, 'img');
      if (changed) anyChanged = true;
    }
    if (anyChanged) {
      try {
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(appState.data));
      } catch (_) {}
      renderItemsList();
      drawAllWheels();
    }
  }

  // ==================== PERSISTENCE ====================
  function getWheelWorkspaceSnapshot() {
    return {
      name: String(appState.data.name || ''),
      wheels: migrateOptions(JSON.parse(JSON.stringify(appState.data.wheels || []))),
      activeWheelCount: Number(appState.data.activeWheelCount || 1),
      history: Array.isArray(appState.data.history) ? [...appState.data.history] : [],
      totalSpins: Number(appState.data.totalSpins || 0)
    };
  }

  function ensureThreeWheels(wheels) {
    const base = defaultBlankWheels();
    for (let i = 0; i < 3; i++) {
      if (wheels[i]) base[i] = wheels[i];
    }
    return base;
  }

  function applyWheelWorkspaceData(ws, ctx = {}) {
    msApplyingWorkspace = true;
    try {
      sessionHidden = [new Set(), new Set(), new Set()];
      if (Array.isArray(ws)) {
        appState.data = {
          name: ctx?.record?.title || '',
          wheels: ensureThreeWheels(migrateOptions(ws)),
          activeWheelCount: Math.min(3, Math.max(1, ws.length || 1)),
          history: [],
          totalSpins: 0
        };
      } else {
        const d = ws && typeof ws === 'object' ? ws : {};
        const wheels = Array.isArray(d.wheels) && d.wheels.length
          ? ensureThreeWheels(migrateOptions(d.wheels))
          : defaultBlankWheels();
        appState.data = {
          name: typeof d.name === 'string' ? d.name : (ctx?.record?.title || ''),
          wheels,
          activeWheelCount: window.SpinSuite.clamp(Number(d.activeWheelCount || (ctx?.source === 'library' ? 2 : 1)), 1, 3),
          history: Array.isArray(d.history) ? [...d.history] : [],
          totalSpins: Number(d.totalSpins || 0)
        };
      }
      if (ctx && ctx.record && ctx.record.id !== undefined) {
        appState.activeId = ctx.record.id;
      } else if (ctx && ctx.source === 'blank') {
        appState.activeId = null;
      }
      updateUI();
      resolveWheelImages();
    } finally {
      msApplyingWorkspace = false;
    }
  }

  function normalizeWheelSetRecord(item, fallbackIdPrefix = 'ms') {
    if (!item || typeof item !== 'object') return null;
    const title = String(item.title || item.name || 'Untitled Wheel').trim() || 'Untitled Wheel';
    const wheels = Array.isArray(item.wheels)
      ? ensureThreeWheels(migrateOptions(item.wheels))
      : defaultBlankWheels();
    const ts = item.lastUsed || item.updatedAt || item.updated || item.createdAt || Date.now();
    return {
      ...item,
      id: item.id !== undefined && item.id !== null ? item.id : `${fallbackIdPrefix}_${Date.now()}`,
      title,
      name: title,
      wheels,
      activeWheelCount: window.SpinSuite.clamp(Number(item.activeWheelCount || 2), 1, 3),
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
    if (msInitializing || msApplyingWorkspace || !msSetsLib) return;
    try {
      const aid = msSetsLib.getActiveId();
      localStorage.setItem('multispin_activeId', aid !== null && aid !== undefined ? String(aid) : 'null');
    } catch (_) {}
    msSetsLib.markDirty();
  }

  // ==================== UI UPDATES ====================
  function updateSessionRemovedUI() {
    const totalHidden = sessionHidden.reduce((sum, s) => sum + s.size, 0);
    const pill = document.getElementById('session-removed-pill');
    const countEl = document.getElementById('session-removed-count');
    if (countEl) countEl.textContent = String(totalHidden);
    if (pill) pill.classList.toggle('hidden', totalHidden === 0);
  }

  function updateUI() {
    updateWheelCountUI();
    updateConfigTabs();
    renderItemsList();
    updateHistoryDisplay();
    updateStats();
    updateSessionRemovedUI();

    const disp = document.getElementById('duration-display');
    const slider = document.getElementById('duration-slider');
    if (disp) disp.textContent = `${spinDuration}s`;
    if (slider) slider.value = String(spinDuration);
    if (qcCtrl && document.activeElement?.id !== 'ss-quick-textarea') {
      qcCtrl.syncQuickText();
    }
  }

  function setWheelCount(count) {
    appState.data.activeWheelCount = window.SpinSuite.clamp(Number(count) || 1, 1, 3);
    updateWheelCountUI();
    updateConfigTabs();
    onContentChange();
  }

  function updateWheelCountUI() {
    const count = appState.data.activeWheelCount;
    for (let i = 1; i <= 3; i++) {
      const btn = document.getElementById(`count-${i}`);
      if (btn) btn.classList.toggle('active', i === count);
    }
    document.querySelectorAll('[data-quick-wcount]').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.getAttribute('data-quick-wcount')) === count);
    });
    const container = document.getElementById('wheels-container');
    if (container) {
      container.className = `wheels-grid count-${count}`;
      renderWheels();
    }
    if (qcCtrl && document.activeElement?.id !== 'ss-quick-textarea') {
      qcCtrl.syncQuickText();
    }
  }

  function renderWheels() {
    const container = document.getElementById('wheels-container');
    if (!container) return;

    const count = appState.data.activeWheelCount;
    container.innerHTML = '';

    for (let i = 0; i < count; i++) {
      const wheel = appState.data.wheels[i];
      const label = wheel.label || wheel.name || `Wheel ${String.fromCharCode(65 + i)}`;
      const wrapper = document.createElement('div');
      wrapper.className = 'wheel-wrapper';
      wrapper.innerHTML = `
        <div class="wheel-container w-full h-full">
          <div id="wheel-pointer-${i}" class="wheel-pointer" aria-hidden="true">
            <svg class="wheel-pointer-svg" viewBox="0 0 34 40">
              <polygon points="17,38 3,6 31,6" fill="var(--color-orange)" stroke="var(--border-primary)" stroke-width="3.5" stroke-linejoin="round" />
              <circle cx="17" cy="9" r="4" fill="var(--surface-card)" stroke="var(--border-primary)" stroke-width="2.5" />
            </svg>
          </div>
          <canvas id="wheel-canvas-${i}" class="wheel-canvas w-full h-full"></canvas>
          <button type="button" onclick="spinSingleWheel(${i})" title="Spin Wheel ${String.fromCharCode(65 + i)}"
            class="btn-chunky wheel-center-btn w-11 h-11 md:w-14 md:h-14 rounded-full bg-card text-ink flex items-center justify-center z-10 text-xs md:text-sm">
            ${String.fromCharCode(65 + i)}
          </button>
        </div>
        <div id="wheel-stage-label-${i}" class="mt-2 font-heading font-bold text-xs sm:text-sm uppercase tracking-wider text-ink-muted truncate max-w-full px-2">
          ${window.SpinSuite.escapeHtml(label)}
        </div>
      `;
      container.appendChild(wrapper);
      requestAnimationFrame(() => drawWheel(i));
    }
    window.SpinSuite.refreshIcons(container);
  }

  function updateConfigTabs() {
    const count = appState.data.activeWheelCount;
    for (let i = 0; i < 3; i++) {
      const tab = document.getElementById(`config-tab-${i}`);
      if (tab) tab.classList.toggle('hidden', i >= count);
    }
    if (currentConfigWheel >= count) {
      switchConfigWheel(0);
    } else {
      syncLabelInput();
    }
  }

  function syncLabelInput() {
    const input = document.getElementById('wheel-label-input');
    if (input && appState.data.wheels[currentConfigWheel]) {
      input.value = appState.data.wheels[currentConfigWheel].label || appState.data.wheels[currentConfigWheel].name || '';
    }
  }

  function switchConfigWheel(index) {
    currentConfigWheel = index;
    for (let i = 0; i < 3; i++) {
      const tab = document.getElementById(`config-tab-${i}`);
      if (tab) tab.classList.toggle('active', i === index);
    }
    syncLabelInput();
    renderItemsList();
  }

  // ==================== CANVAS RENDERING ====================
  function renderWheelFrame(index, loadedImgs) {
    const canvas = document.getElementById(`wheel-canvas-${index}`);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pal = window.SpinSuite.getThemePalette();
    const activeEntries = getActiveOptions(index);
    const state = wheelStates[index];

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 600;
    if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const cx = 300;
    const cy = 300;
    const outsideRadius = 278;
    const textRadius = 195;
    const imgRadius = 212;
    const imgSize = 52;

    state.arc = (Math.PI * 2) / (activeEntries.length || 1);

    if (activeEntries.length === 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, outsideRadius, 0, Math.PI * 2);
      ctx.fillStyle = pal.muted;
      ctx.fill();
      ctx.font = '700 24px "Fredoka", sans-serif';
      ctx.fillStyle = pal.inkMuted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ADD 2+ ITEMS', cx, cy - 10);
      ctx.font = '700 14px "Nunito", sans-serif';
      ctx.fillText('Use the right panel or presets', cx, cy + 20);
      return;
    }

    for (let i = 0; i < activeEntries.length; i++) {
      const entry = activeEntries[i];
      const opt = entry.opt;
      const angle = state.startAngle + i * state.arc;
      const slot = pal.slots[i % pal.slots.length];

      ctx.fillStyle = slot.bg;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, outsideRadius, angle, angle + state.arc, false);
      ctx.closePath();
      ctx.fill();

      ctx.lineWidth = 3;
      ctx.strokeStyle = pal.border;
      ctx.stroke();

      const midAngle = angle + state.arc / 2;
      const img = loadedImgs ? loadedImgs[i] : (_imgCache.get(optImg(opt)) || null);
      const rawText = optText(opt);
      const displayText = rawText.length > 18 ? rawText.slice(0, 16) + '…' : rawText;

      if (img) {
        const imgX = cx + Math.cos(midAngle) * imgRadius;
        const imgY = cy + Math.sin(midAngle) * imgRadius;
        const r = imgSize / 2;
        ctx.save();
        ctx.beginPath();
        ctx.arc(imgX, imgY, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(img, imgX - r, imgY - r, imgSize, imgSize);
        ctx.restore();

        ctx.beginPath();
        ctx.arc(imgX, imgY, r + 2, 0, Math.PI * 2);
        ctx.strokeStyle = pal.surface;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        if (displayText) {
          ctx.save();
          ctx.fillStyle = slot.fg;
          ctx.translate(cx + Math.cos(midAngle) * (textRadius - 32), cy + Math.sin(midAngle) * (textRadius - 32));
          ctx.rotate(midAngle);
          const fs = Math.max(11, Math.min(16, Math.floor((state.arc * outsideRadius) / (displayText.length * 0.8 + 1.5))));
          ctx.font = `800 ${fs}px "Nunito", sans-serif`;
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(displayText, 22, 0);
          ctx.restore();
        }
      } else {
        ctx.save();
        ctx.fillStyle = slot.fg;
        ctx.translate(cx + Math.cos(midAngle) * textRadius, cy + Math.sin(midAngle) * textRadius);
        ctx.rotate(midAngle);
        const fs = Math.max(12, Math.min(24, Math.floor((state.arc * outsideRadius) / (Math.max(1, displayText.length) * 0.65 + 1.4))));
        ctx.font = `800 ${fs}px "Nunito", sans-serif`;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(displayText, 55, 0);
        ctx.restore();
      }

      // Rim peg at slice boundary
      const pegX = cx + Math.cos(angle) * (outsideRadius - 8);
      const pegY = cy + Math.sin(angle) * (outsideRadius - 8);
      ctx.beginPath();
      ctx.arc(pegX, pegY, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = pal.surface;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = pal.border;
      ctx.stroke();
    }
  }

  async function drawWheel(index) {
    const activeEntries = getActiveOptions(index);
    const loadedImgs = await Promise.all(activeEntries.map((e) => loadImg(optImg(e.opt))));
    renderWheelFrame(index, loadedImgs);
  }

  function drawAllWheels() {
    for (let i = 0; i < appState.data.activeWheelCount; i++) {
      drawWheel(i);
    }
  }

  function triggerPointerKick(index) {
    const pointer = document.getElementById(`wheel-pointer-${index}`);
    if (!pointer) return;
    pointer.classList.remove('is-ticking');
    void pointer.offsetWidth;
    pointer.classList.add('is-ticking');
  }

  function computeWinnerIndex(index) {
    const activeEntries = getActiveOptions(index);
    if (!activeEntries.length) return -1;
    const state = wheelStates[index];
    const twoPi = Math.PI * 2;
    const normAngle = ((1.5 * Math.PI - state.startAngle) % twoPi + twoPi) % twoPi;
    return Math.floor(normAngle / state.arc) % activeEntries.length;
  }

  // ==================== SPIN PHYSICS ====================
  function animateWheelSpin(index, fromAngle, toAngle, durationMs, emitAudio) {
    return new Promise((resolve) => {
      const state = wheelStates[index];
      const activeEntries = getActiveOptions(index);
      if (!activeEntries.length) {
        state.isSpinning = false;
        resolve();
        return;
      }
      state.arc = (Math.PI * 2) / activeEntries.length;
      state.isSpinning = true;
      state.lastTickSlice = -1;

      const startTime = performance.now();
      const twoPi = Math.PI * 2;

      function step(now) {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / durationMs);
        const eased = 1 - Math.pow(1 - progress, 4);
        state.startAngle = fromAngle + (toAngle - fromAngle) * eased;
        renderWheelFrame(index, null);

        const norm = ((1.5 * Math.PI - state.startAngle) % twoPi + twoPi) % twoPi;
        const currentSlice = Math.floor(norm / state.arc) % activeEntries.length;
        if (currentSlice !== state.lastTickSlice) {
          if (state.lastTickSlice !== -1) {
            triggerPointerKick(index);
            if (emitAudio) {
              window.SpinSuite.sfx.tick(0.95 + (1 - progress) * 0.25);
            }
          }
          state.lastTickSlice = currentSlice;
        }

        if (progress < 1) {
          requestAnimationFrame(step);
        } else {
          state.startAngle = ((toAngle % twoPi) + twoPi) % twoPi;
          renderWheelFrame(index, null);
          state.isSpinning = false;
          resolve();
        }
      }

      requestAnimationFrame(step);
    });
  }

  async function spinIndices(indices) {
    if (wheelStates.some((s) => s.isSpinning)) return;
    for (const i of indices) {
      if (getActiveOptions(i).length < 2) {
        window.SpinSuite.toast(`Wheel ${String.fromCharCode(65 + i)} needs at least 2 active items!`, 'error');
        return;
      }
    }

    window.SpinSuite.sfx.init();
    closeWinnerModal(true);

    for (const i of indices) {
      const active = getActiveOptions(i);
      await Promise.all(active.map((e) => loadImg(optImg(e.opt))));
    }

    const btn = document.getElementById('spinBtn');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<i data-lucide="loader-2" class="w-5 h-5 animate-spin"></i><span>SPINNING...</span>`;
      window.SpinSuite.refreshIcons(btn);
    }

    const durationMs = window.SpinSuite.prefersReducedMotion() ? 240 : spinDuration * 1000;
    const plan = indices.map((i) => {
      const fromAngle = wheelStates[i].startAngle;
      const extraTurns = 4 + Math.random() * 3;
      const randomOffset = Math.random() * Math.PI * 2;
      const toAngle = fromAngle + extraTurns * Math.PI * 2 + randomOffset;
      return { index: i, fromAngle, toAngle, durationMs };
    });

    if (studentSync) {
      studentSync.broadcastAction({ type: 'spin-start', plan });
    }

    await Promise.all(plan.map((p, idx) => animateWheelSpin(p.index, p.fromAngle, p.toAngle, p.durationMs, idx === 0)));

    showResults(indices);

    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `<i data-lucide="dices" class="w-5 h-5"></i><span>SPIN ALL</span>`;
      window.SpinSuite.refreshIcons(btn);
    }
  }

  function spinAll() {
    const count = appState.data.activeWheelCount;
    const indices = [];
    for (let i = 0; i < count; i++) indices.push(i);
    spinIndices(indices);
  }

  function spinSingleWheel(index) {
    spinIndices([index]);
  }

  function showResults(indices) {
    const pal = window.SpinSuite.getThemePalette();
    const winners = [];

    for (const i of indices) {
      const activeEntries = getActiveOptions(i);
      const activeIdx = computeWinnerIndex(i);
      if (activeIdx < 0 || !activeEntries[activeIdx]) continue;
      const entry = activeEntries[activeIdx];
      winners.push({
        wheelIndex: i,
        origIndex: entry.origIndex,
        item: entry.opt,
        color: pal.slots[activeIdx % pal.slots.length].bg,
        fg: pal.slots[activeIdx % pal.slots.length].fg,
        label: appState.data.wheels[i].label || appState.data.wheels[i].name
      });
    }

    if (!winners.length) return;
    lastWinners = winners;

    window.SpinSuite.sfx.win();
    window.SpinSuite.celebrate({ particleCount: 140 });

    if (autoRemoveWinner) {
      winners.forEach((w) => {
        if (getActiveOptions(w.wheelIndex).length > 1) {
          sessionHidden[w.wheelIndex].add(w.origIndex);
        }
      });
      updateSessionRemovedUI();
      renderItemsList();
      drawAllWheels();
    }

    renderWinnerModal(winners);

    appState.data.totalSpins++;
    const historyWinners = winners.map((w) => ({
      wheelIndex: w.wheelIndex,
      label: w.label,
      item: { text: optText(w.item), img: '' }
    }));
    appState.data.history.unshift({ winners: historyWinners, timestamp: Date.now() });
    if (appState.data.history.length > 50) appState.data.history.length = 50;

    onContentChange();
    updateHistoryDisplay();
    updateStats();
  }

  function renderWinnerModal(winners) {
    const container = document.getElementById('results-container');
    if (!container) return;

    const escapeHtml = window.SpinSuite.escapeHtml;
    const isPlayer = Boolean(studentSync && studentSync.isPlayer);

    container.innerHTML = winners
      .map((w) => {
        const text = optText(w.item);
        const img = optImg(w.item);
        const wheelLabel = w.label || `Wheel ${String.fromCharCode(65 + w.wheelIndex)}`;
        const removeBtnHtml = (!isPlayer && !autoRemoveWinner && getActiveOptions(w.wheelIndex).length > 1)
          ? `<button type="button" onclick="hideWinnerFromWheel(${w.wheelIndex}, ${w.origIndex}, this)"
               class="ss-seg-btn px-2.5 py-1 text-[11px] mt-2 inline-flex items-center gap-1">
               <i data-lucide="eye-off" class="w-3 h-3"></i><span>Hide from Wheel</span>
             </button>`
          : '';

        if (img) {
          return `
            <div class="ss-card overflow-hidden text-left">
              <div class="relative">
                <img src="${window.SpinSuite.escapeAttr(img)}" class="w-full h-44 object-cover" alt="${window.SpinSuite.escapeAttr(text)}" />
                <span class="absolute top-2.5 left-2.5 text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full border-2 border-line shadow-hard-xs"
                  style="background:${w.color};color:${w.fg}">${escapeHtml(wheelLabel)}</span>
              </div>
              <div class="p-3.5 text-center">
                <p class="font-heading font-bold text-xl text-ink">${escapeHtml(text || 'Image Choice')}</p>
                ${removeBtnHtml}
              </div>
            </div>`;
        }

        return `
          <div class="ss-section p-4 flex flex-col items-center gap-1.5">
            <div class="w-12 h-12 rounded-2xl border-2 border-line shadow-hard-sm flex items-center justify-center font-heading font-bold text-xl"
              style="background:${w.color};color:${w.fg}">
              ${String.fromCharCode(65 + w.wheelIndex)}
            </div>
            <p class="text-[10px] text-ink-muted font-black uppercase tracking-widest">${escapeHtml(wheelLabel)}</p>
            <p class="font-heading font-bold text-2xl text-ink break-words">${escapeHtml(text)}</p>
            ${removeBtnHtml}
          </div>`;
      })
      .join('');

    const combinedBar = document.getElementById('combined-result-bar');
    const combinedTextEl = document.getElementById('combined-result-text');
    if (combinedBar && combinedTextEl) {
      if (winners.length > 1) {
        const joined = winners.map((w) => optText(w.item) || '(image)').join('  •  ');
        combinedTextEl.textContent = joined;
        combinedBar.classList.remove('hidden');
      } else {
        combinedBar.classList.add('hidden');
      }
    }

    const modal = document.getElementById('winner-modal');
    if (modal) {
      modal.classList.remove('hidden');
      requestAnimationFrame(() => modal.classList.add('active'));
      winnerModalVisible = true;
    }
    window.SpinSuite.refreshIcons(container);
    if (studentSync && !studentSync.isPlayer) {
      studentSync.broadcastState({ immediate: true });
    }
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

  function hideWinnerFromWheel(wheelIndex, origIndex, btnEl) {
    if (getActiveOptions(wheelIndex).length <= 1) {
      window.SpinSuite.toast('Keep at least 1 active item on the wheel.', 'warning');
      return;
    }
    sessionHidden[wheelIndex].add(origIndex);
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.textContent = 'Hidden';
    }
    updateSessionRemovedUI();
    renderItemsList();
    drawWheel(wheelIndex);
    if (studentSync) studentSync.broadcastState({ immediate: true });
    window.SpinSuite.toast('Hidden for this session', 'info');
  }

  function restoreAllHidden() {
    sessionHidden = [new Set(), new Set(), new Set()];
    window.SpinSuite.sfx.undo();
    updateSessionRemovedUI();
    renderItemsList();
    drawAllWheels();
    if (studentSync) studentSync.broadcastState({ immediate: true });
    window.SpinSuite.toast('All items restored!', 'success');
  }

  // ==================== CONFIG & ITEMS LIST ====================
  function renderItemsList() {
    const list = document.getElementById('items-list');
    const options = appState.data.wheels[currentConfigWheel]?.options || [];
    const hidden = sessionHidden[currentConfigWheel] || new Set();
    const pal = window.SpinSuite.getThemePalette();

    const countEl = document.getElementById('current-wheel-count');
    if (countEl) countEl.textContent = String(options.length);

    if (list) {
      if (options.length === 0) {
        list.innerHTML = `<p class="text-xs text-ink-muted italic text-center py-6">No slices yet. Add text, images, or Bulk Import.</p>`;
      } else {
        list.innerHTML = options
          .map((opt, i) => {
            const text = optText(opt);
            const img = optImg(opt);
            const isHidden = hidden.has(i);
            const color = pal.slots[i % pal.slots.length].bg;
            const escText = window.SpinSuite.escapeHtml(text || '(no label)');

            return `
              <div class="ss-chip flex items-center gap-2 px-2.5 py-1.5 text-xs ${isHidden ? 'opacity-50' : ''}">
                ${img
                  ? `<img src="${window.SpinSuite.escapeAttr(img)}" class="w-7 h-7 rounded-md object-cover border border-line shrink-0" alt="" />`
                  : `<span class="w-3 h-3 rounded-full border border-line shrink-0" style="background:${color}"></span>`}
                <span class="flex-1 truncate font-bold text-ink ${isHidden ? 'line-through' : ''}">${escText}</span>
                <button type="button" onclick="toggleOptionHidden(${currentConfigWheel}, ${i})" class="text-ink-muted hover:text-orange-ink p-0.5" title="${isHidden ? 'Restore slice' : 'Hide for session'}">
                  <i data-lucide="${isHidden ? 'eye-off' : 'eye'}" class="w-3.5 h-3.5"></i>
                </button>
                <button type="button" onclick="renameOption(${currentConfigWheel}, ${i})" class="text-ink-muted hover:text-blue-ink p-0.5" title="Rename">
                  <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                </button>
                ${img
                  ? `<button type="button" onclick="clearOptionImage(${currentConfigWheel}, ${i})" class="text-ink-muted hover:text-orange-ink p-0.5" title="Remove Image">
                       <i data-lucide="image-off" class="w-3.5 h-3.5"></i>
                     </button>`
                  : ''}
                <button type="button" onclick="removeOption(${i})" class="text-ink-muted hover:text-pink-ink p-0.5" title="Delete">
                  <i data-lucide="x" class="w-3.5 h-3.5"></i>
                </button>
              </div>`;
          })
          .join('');
      }
      window.SpinSuite.refreshIcons(list);
    }

    const total = appState.data.wheels.reduce((sum, w) => sum + (w.options?.length || 0), 0);
    const totalEl = document.getElementById('total-items');
    if (totalEl) totalEl.textContent = String(total);
  }

  function toggleOptionHidden(wheelIdx, optIdx) {
    const set = sessionHidden[wheelIdx];
    if (!set) return;
    if (set.has(optIdx)) set.delete(optIdx);
    else set.add(optIdx);
    updateSessionRemovedUI();
    renderItemsList();
    drawWheel(wheelIdx);
    if (studentSync) studentSync.broadcastState();
  }

  function addOption() {
    const input = document.getElementById('option-input');
    const val = input?.value.trim();
    if (!val) return;
    appState.data.wheels[currentConfigWheel].options.push(makeOpt(val, ''));
    input.value = '';
    onContentChange();
    renderItemsList();
    drawWheel(currentConfigWheel);
  }

  async function addImageOptions(fileInput) {
    const files = Array.from(fileInput?.files || []);
    if (!files.length) return;
    fileInput.value = '';

    window.SpinSuite.toast(`Adding ${files.length} image${files.length > 1 ? 's' : ''}...`, 'info');
    const wheelIdx = currentConfigWheel;
    const setId = appState.activeId ? String(appState.activeId) : 'session';
    const items = await window.SpinSuite.uploadImages(files, 'multispin', setId);

    items.forEach((item) => appState.data.wheels[wheelIdx].options.push(makeOpt(item.text, item.img)));
    onContentChange();
    renderItemsList();
    drawWheel(wheelIdx);
    window.SpinSuite.toast(`Added ${items.length} image${items.length > 1 ? 's' : ''}`, 'success');
  }

  async function renameOption(wheelIdx, optIdx) {
    const opt = appState.data.wheels[wheelIdx].options[optIdx];
    const current = optText(opt);
    const newName = await quickPrompt('Rename slice:', current);
    if (newName === null) return;
    const trimmed = newName.trim();
    if (!trimmed) return;
    if (opt && typeof opt === 'object') {
      opt.text = trimmed;
    } else {
      appState.data.wheels[wheelIdx].options[optIdx] = makeOpt(trimmed, '');
    }
    onContentChange();
    renderItemsList();
    drawWheel(wheelIdx);
  }

  function removeOption(index) {
    const wheel = appState.data.wheels[currentConfigWheel];
    const opt = wheel.options[index];
    const img = optImg(opt);
    if (img && !img.startsWith('data:') && typeof deleteMediaFromUrl === 'function') {
      deleteMediaFromUrl(img).catch(() => {});
    }
    wheel.options.splice(index, 1);

    // Re-index sessionHidden set cleanly
    const nextHidden = new Set();
    sessionHidden[currentConfigWheel].forEach((idx) => {
      if (idx < index) nextHidden.add(idx);
      else if (idx > index) nextHidden.add(idx - 1);
    });
    sessionHidden[currentConfigWheel] = nextHidden;

    onContentChange();
    updateSessionRemovedUI();
    renderItemsList();
    drawWheel(currentConfigWheel);
  }

  function clearOptionImage(wheelIdx, optIdx) {
    const opt = appState.data.wheels[wheelIdx].options[optIdx];
    const img = optImg(opt);
    if (img && !img.startsWith('data:') && typeof deleteMediaFromUrl === 'function') {
      deleteMediaFromUrl(img).catch(() => {});
    }
    if (opt && typeof opt === 'object') opt.img = '';
    else appState.data.wheels[wheelIdx].options[optIdx] = makeOpt(opt, '');
    onContentChange();
    renderItemsList();
    drawWheel(wheelIdx);
  }

  function shuffleCurrentWheel() {
    const wheel = appState.data.wheels[currentConfigWheel];
    if (!wheel || wheel.options.length < 2) return;
    wheel.options = window.SpinSuite.shuffleArray(wheel.options);
    sessionHidden[currentConfigWheel].clear();
    window.SpinSuite.sfx.riffle();
    onContentChange();
    updateSessionRemovedUI();
    renderItemsList();
    drawWheel(currentConfigWheel);
    window.SpinSuite.toast('Slices shuffled!', 'success');
  }

  async function clearCurrentWheel() {
    const confirmed = await showConfirmModal('Clear all items from this wheel?', {
      title: 'Clear Wheel?',
      confirmText: 'Clear',
      cancelText: 'Keep',
      icon: 'trash-2',
      iconColor: 'red'
    });
    if (!confirmed) return;
    appState.data.wheels[currentConfigWheel].options = [];
    sessionHidden[currentConfigWheel].clear();
    onContentChange();
    updateSessionRemovedUI();
    renderItemsList();
    drawWheel(currentConfigWheel);
  }

  // ==================== BULK IMPORT & PRESETS ====================
  function parseBulkWheelText(text) {
    const raw = String(text || '').trim();
    if (!raw) return { items: [], warnings: ['Paste at least 1 item or ## Wheel A / B / C sections.'], badges: [], sections: [] };

    const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const hasSectionHeaders = lines.some((l) => /^##\s+/i.test(l));

    if (hasSectionHeaders) {
      const sections = [];
      let current = null;
      for (const line of lines) {
        const headerMatch = line.match(/^##\s+(.+)$/);
        if (headerMatch) {
          if (current) sections.push(current);
          current = { label: headerMatch[1].trim(), items: [] };
        } else {
          if (!current) current = { label: appState.data.wheels[0].label || 'Wheel A', items: [] };
          const parts = line.split(/[,;]+/).map((s) => s.trim()).filter(Boolean);
          current.items.push(...parts);
        }
      }
      if (current) sections.push(current);
      const nonEmpty = sections.filter((s) => s.items.length > 0).slice(0, 3);
      const totalItems = nonEmpty.reduce((sum, s) => sum + s.items.length, 0);
      return {
        items: nonEmpty.flatMap((s) => s.items),
        sections: nonEmpty,
        warnings: nonEmpty.some((s) => s.items.length < 2) ? ['Each wheel needs at least 2 items to spin.'] : [],
        badges: [
          { label: 'Wheels', meta: String(nonEmpty.length), colorClass: 'bg-blue/15 text-blue-ink border-line-muted' },
          { label: 'Total Items', meta: String(totalItems), colorClass: 'bg-green/15 text-green-ink border-line-muted' }
        ]
      };
    }

    const flatItems = raw.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
    return {
      items: flatItems,
      sections: [{ label: null, items: flatItems }],
      warnings: flatItems.length < 2 ? ['Add at least 2 items so the wheel can spin.'] : [],
      badges: [
        { label: `Wheel ${String.fromCharCode(65 + currentConfigWheel)}`, meta: `${flatItems.length} items`, colorClass: 'bg-pink/15 text-pink-ink border-line-muted' }
      ]
    };
  }

  function setupBulkImport() {
    if (!window.KlassKitBulkImport || typeof window.KlassKitBulkImport.create !== 'function') return;
    bulkModal = window.KlassKitBulkImport.create({
      title: 'Bulk Import Wheel Slices',
      subtitle: 'Paste items for the active wheel, or use ## Headings for multiple wheels',
      accentColor: 'blue',
      unitLabel: 'slice',
      unitLabelPlural: 'slices',
      guideItems: [
        { label: 'Single Wheel', syntax: 'One item per line', color: 'blue', desc: 'Updates active wheel' },
        { label: 'Multi-Wheel', syntax: '## Wheel Label', color: 'pink', desc: 'Fills Wheels A, B, C' }
      ],
      tips: [
        'Matching slice names automatically preserve their attached images.',
        'Use <b>## Subject</b> / <b>## Verb</b> / <b>## Object</b> to populate 2 or 3 wheels at once.'
      ],
      placeholder: '## Subject\nI\nMy friend\nThe robot\n\n## Verb\neat\ndraw\nexplore',
      template: '## Subject\nI\nMy friend\nThe teacher\nOur class\n\n## Time\nEvery morning\nYesterday\nRight now\nNext week\n\n## Action\neat noodles\nread a comic\nplay soccer\ndraw a dragon',
      parse: parseBulkWheelText,
      onImport: (result) => {
        const sections = result?.sections || [];
        if (!sections.length) return;

        if (sections.length === 1 && !sections[0].label) {
          const idx = currentConfigWheel;
          const existing = appState.data.wheels[idx].options;
          appState.data.wheels[idx].options = sections[0].items.map((t) => {
            const found = existing.find((e) => optText(e) === t);
            return found ? found : makeOpt(t, '');
          });
          sessionHidden[idx].clear();
        } else {
          sections.slice(0, 3).forEach((sec, idx) => {
            const existing = appState.data.wheels[idx].options;
            if (sec.label) appState.data.wheels[idx].label = sec.label;
            appState.data.wheels[idx].options = sec.items.map((t) => {
              const found = existing.find((e) => optText(e) === t);
              return found ? found : makeOpt(t, '');
            });
            sessionHidden[idx].clear();
          });
          appState.data.activeWheelCount = window.SpinSuite.clamp(sections.length, 1, 3);
        }

        onContentChange();
        updateUI();
        window.SpinSuite.toast(`Imported ${result.items.length} slices!`, 'success');
      }
    });

    document.getElementById('btn-bulk-import')?.addEventListener('click', () => {
      const currentText = appState.data.wheels[currentConfigWheel].options.map(optText).join('\n');
      bulkModal.open(currentText);
    });
  }

  async function applyWheelPreset(key) {
    const preset = window.SpinSuite.PRESETS[key];
    if (!preset) return;
    const hasExisting = appState.data.wheels
      .slice(0, appState.data.activeWheelCount || 1)
      .some((w) => Array.isArray(w.options) && w.options.length > 0);
    if (hasExisting) {
      const ok = await window.SpinSuite.showConfirm(
        'Load Preset?',
        `Loading "${preset.label}" will replace your current wheel items.`
      );
      if (!ok) return;
    }
    sessionHidden = [new Set(), new Set(), new Set()];
    if (Array.isArray(preset.wheels)) {
      appState.data.wheels = ensureThreeWheels(migrateOptions(preset.wheels));
      appState.data.activeWheelCount = window.SpinSuite.clamp(preset.wheels.length, 1, 3);
    } else if (Array.isArray(preset.items)) {
      appState.data.wheels[0] = {
        name: 'Wheel A',
        label: preset.title || 'Class List',
        options: preset.items.map((t) => makeOpt(t, ''))
      };
      appState.data.activeWheelCount = 1;
      currentConfigWheel = 0;
    }
    onContentChange();
    updateUI();
    qcCtrl?.syncQuickText();
    window.SpinSuite.toast(`Loaded preset: ${preset.label}`, 'success');
  }

  // ==================== SETTINGS & HISTORY ====================
  function updateDuration(val) {
    spinDuration = parseFloat(val) || 5;
    try { localStorage.setItem('multispin_spinDuration', String(spinDuration)); } catch (_) {}
    onContentChange();
    const el = document.getElementById('duration-display');
    if (el) el.textContent = `${spinDuration}s`;
  }

  function toggleMute(force) {
    isMuted = typeof force === 'boolean' ? force : !isMuted;
    window.SpinSuite.sfx.setMuted(isMuted);
    const st = document.getElementById('sound-toggle');
    if (st) st.checked = !isMuted;
    try { localStorage.setItem('multispin_isMuted', String(isMuted)); } catch (_) {}
    onContentChange();
  }

  function updateHistoryDisplay() {
    const list = document.getElementById('history-list');
    const countEl = document.getElementById('history-count');
    const hist = appState.data.history || [];
    if (countEl) countEl.textContent = `${hist.length} spin${hist.length !== 1 ? 's' : ''}`;
    if (!list) return;

    if (hist.length === 0) {
      list.innerHTML = `<p class="text-xs text-ink-muted text-center py-3 italic">No spins yet...</p>`;
      return;
    }

    list.innerHTML = hist
      .slice(0, 20)
      .map((h, i) => {
        const label = (h.winners || []).map((w) => optText(w.item) || '(image)').join(' • ');
        const time = window.SpinSuite.formatTime(h.timestamp);
        return `
          <div class="ss-chip flex items-center gap-2 px-2.5 py-1.5 group">
            <div class="flex-1 min-w-0">
              <p class="font-bold text-[11px] text-ink truncate">${window.SpinSuite.escapeHtml(label)}</p>
              <p class="text-[9px] text-ink-muted font-mono">${window.SpinSuite.escapeHtml(time)}</p>
            </div>
            <button type="button" onclick="removeHistoryEntry(${i})" class="text-ink-muted hover:text-pink-ink shrink-0" title="Remove">
              <i data-lucide="x" class="w-3 h-3"></i>
            </button>
          </div>`;
      })
      .join('');
    window.SpinSuite.refreshIcons(list);
  }

  function removeHistoryEntry(index) {
    appState.data.history.splice(index, 1);
    onContentChange();
    updateHistoryDisplay();
  }

  function updateStats() {
    const el = document.getElementById('total-spins');
    if (el) el.textContent = String(appState.data.totalSpins || 0);
  }

  async function clearHistory() {
    const confirmed = await showConfirmModal('Clear spin history?', {
      title: 'Clear History?',
      confirmText: 'Clear',
      cancelText: 'Keep',
      icon: 'history',
      iconColor: 'orange'
    });
    if (!confirmed) return;
    appState.data.history = [];
    appState.data.totalSpins = 0;
    onContentChange();
    updateHistoryDisplay();
    updateStats();
  }

  // ==================== INIT ====================
  async function init() {
    await requireAuth();

    const savedDuration = localStorage.getItem('multispin_spinDuration');
    if (savedDuration) spinDuration = parseFloat(savedDuration) || 5;
    const savedMuted = localStorage.getItem('multispin_isMuted');
    if (savedMuted !== null) isMuted = savedMuted === 'true';
    window.SpinSuite.sfx.setMuted(isMuted);

    studentSync = window.SpinSuite.createStudentSync('spinsuite-wheel', {
      title: 'Multi-Spin Picker',
      getState: () => ({
        wheels: appState.data.wheels,
        activeWheelCount: appState.data.activeWheelCount,
        hidden: sessionHidden.map((s) => Array.from(s)),
        winnerModalVisible,
        lastWinners
      }),
      onState: (st) => {
        if (!st) return;
        appState.data.wheels = ensureThreeWheels(migrateOptions(st.wheels || []));
        appState.data.activeWheelCount = window.SpinSuite.clamp(Number(st.activeWheelCount || 1), 1, 3);
        sessionHidden = (st.hidden || [[], [], []]).map((arr) => new Set(arr));
        updateWheelCountUI();
        if (st.winnerModalVisible && Array.isArray(st.lastWinners) && st.lastWinners.length) {
          renderWinnerModal(st.lastWinners);
        } else {
          closeWinnerModal(true);
        }
      },
      onAction: async (action) => {
        if (!action || action.type !== 'spin-start' || !Array.isArray(action.plan)) return;
        closeWinnerModal(true);
        await Promise.all(
          action.plan.map((p) => animateWheelSpin(p.index, p.fromAngle, p.toAngle, p.durationMs, false))
        );
      }
    });
    studentSync.init();

    window.SpinSuite.initLayout({ onLayoutChange: drawAllWheels });
    window.SpinSuite.mountModeBar('#mode-bar-slot', 'wheel', () => ({
      title: appState.data.name || appState.data.wheels[currentConfigWheel]?.label || '',
      items: (appState.data.wheels[currentConfigWheel]?.options || []).map((o) => ({
        text: optText(o),
        img: optImg(o)
      }))
    }));
    window.SpinSuite.onThemeChange(drawAllWheels);

    document.getElementById('theme-toggle-btn')?.addEventListener('click', () => {
      window.SpinSuite.toggleDarkMode();
    });

    const labelInput = document.getElementById('wheel-label-input');
    labelInput?.addEventListener('input', (e) => {
      const val = e.target.value;
      appState.data.wheels[currentConfigWheel].label = val;
      const stageLabel = document.getElementById(`wheel-stage-label-${currentConfigWheel}`);
      if (stageLabel) stageLabel.textContent = val || appState.data.wheels[currentConfigWheel].name;
      onContentChange();
    });

    document.getElementById('btn-copy-winner')?.addEventListener('click', () => {
      const txt = document.getElementById('combined-result-text')?.textContent || '';
      if (!txt) return;
      navigator.clipboard?.writeText(txt).then(() => {
        window.SpinSuite.toast('Copied result to clipboard!', 'success');
      }).catch(() => {});
    });

    const removeToggle = document.getElementById('remove-winner-toggle');
    removeToggle?.addEventListener('change', (e) => {
      autoRemoveWinner = Boolean(e.target.checked);
    });

    const soundToggle = document.getElementById('sound-toggle');
    if (soundToggle) {
      soundToggle.checked = !isMuted;
      soundToggle.addEventListener('change', (e) => {
        toggleMute(!e.target.checked);
        if (!isMuted) window.SpinSuite.sfx.init();
      });
    }

    setupBulkImport();

    msSetsLib = window.KlassKitSets.create({
      id: 'multispin-sets',
      appId: 'multispin',
      title: 'My Library',
      accentColor: 'blue',
      unitLabel: 'wheel',
      unitLabelPlural: 'wheels',
      untitledLabel: 'Untitled Wheel',
      unsavedSessionLabel: 'Unsaved Wheel',
      mountBar: '#sets-library-slot',
      storageKey: SESSION_STORAGE_KEY,
      libraryKey: STORAGE_KEY,
      cloudToolKey: STORAGE_KEY,
      useToolSetsTable: true,
      prepareCloudSet: (s) => normalizeWheelSetRecord(s) || s,
      hydrateCloudSet: (s) => normalizeWheelSetRecord(s) || s,
      enableCtrlS: true,
      onToast: window.SpinSuite.toast,
      getWorkspace: getWheelWorkspaceSnapshot,
      applyWorkspace: applyWheelWorkspaceData,
      createBlankWorkspace: () =>
        applyWheelWorkspaceData(
          {
            name: '',
            wheels: defaultBlankWheels(),
            activeWheelCount: 1,
            history: [],
            totalSpins: 0
          },
          { source: 'blank' }
        ),
      isWorkspacePristine: (ws) => !ws || !Array.isArray(ws.wheels) || ws.wheels.every((w) => !w?.options?.length),
      serializeSet: (payload, title) => ({
        name: String(title || payload?.name || 'Untitled Wheel'),
        wheels: ensureThreeWheels(migrateOptions(payload?.wheels || appState.data.wheels || [])),
        activeWheelCount: Number(payload?.activeWheelCount || appState.data.activeWheelCount || 1),
        history: Array.isArray(payload?.history) ? [...payload.history] : [],
        totalSpins: Number(payload?.totalSpins || 0)
      }),
      deserializeSet: (rec) => ({
        name: String(rec?.title || rec?.name || ''),
        wheels: Array.isArray(rec?.wheels) ? ensureThreeWheels(migrateOptions(rec.wheels)) : defaultBlankWheels(),
        activeWheelCount: Number(rec?.activeWheelCount || 2),
        history: Array.isArray(rec?.history) ? [...rec.history] : [],
        totalSpins: Number(rec?.totalSpins || 0)
      }),
      getSetMeta: (rec) => {
        const active = Array.isArray(rec?.wheels)
          ? rec.wheels.filter((w) => Array.isArray(w?.options) && w.options.length > 0).length
          : 0;
        return `${active} active wheel${active === 1 ? '' : 's'}`;
      },
      legacyImport: async ({ currentSets, currentWorkspace }) => {
        let activeId = null;
        let workspace = null;
        try {
          const savedActiveId = localStorage.getItem('multispin_activeId');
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
            if (sessRaw.spinDuration !== undefined) {
              spinDuration = Number(sessRaw.spinDuration) || 5;
              try { localStorage.setItem('multispin_spinDuration', String(spinDuration)); } catch (_) {}
            }
            if (sessRaw.isMuted !== undefined) {
              isMuted = Boolean(sessRaw.isMuted);
              window.SpinSuite.sfx.setMuted(isMuted);
              try { localStorage.setItem('multispin_isMuted', String(isMuted)); } catch (_) {}
            }
          }
          const rawList = Array.isArray(libRaw) ? libRaw : libRaw && Array.isArray(libRaw.sets) ? libRaw.sets : [];
          const sets = rawList.map((item, idx) => normalizeWheelSetRecord(item, `cloud-ms-${idx}`)).filter(Boolean);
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
          const rawWs = sessRaw && sessRaw.data ? sessRaw.data : sessRaw && sessRaw.wheels ? sessRaw : null;
          const workspace =
            rawWs && typeof rawWs === 'object' ? { ...rawWs, wheels: ensureThreeWheels(migrateOptions(rawWs.wheels || [])) } : null;
          return { sets, workspace, meta, deletedIds };
        },
        saveWorkspace: async (ws, { id, title, unsaved, deletedIds, sets, useToolSetsTable }) => {
          const libPayload = {
            meta: { id: id ?? null, title, unsaved: !!unsaved, updated: Date.now() },
            deletedIds: deletedIds || {}
          };
          if (!useToolSetsTable) {
            libPayload.sets = window.SpinSuite.stripDataUrls(
              (sets || []).map((s) => normalizeWheelSetRecord(s)).filter(Boolean)
            );
          }
          const safeWs = window.SpinSuite.stripDataUrls(ws || getWheelWorkspaceSnapshot());
          await Promise.all([
            saveProgress(STORAGE_KEY, libPayload),
            saveProgress(SESSION_KEY, {
              data: safeWs,
              activeId: id ?? null,
              spinDuration,
              isMuted,
              updatedAt: Date.now()
            })
          ]);
        }
      }
    });

    if (!studentSync.isPlayer) {
      const boot = msSetsLib.initLocal();
      if (boot && boot.workspace) {
        applyWheelWorkspaceData(boot.workspace, { source: 'local', record: boot.activeSet });
      } else {
        updateUI();
      }
      msSetsLib.renderBar();
      await msSetsLib.runLegacyImport();
      await msSetsLib.syncFromCloud();
      await resolveWheelImages();

      const handoff = window.SpinSuite.consumeHandoff();
      if (handoff && Array.isArray(handoff.items) && handoff.items.length) {
        appState.data.wheels[0] = {
          name: 'Wheel A',
          label: handoff.title || 'Imported List',
          options: handoff.items.map((item) => makeOpt(item.text, item.img))
        };
        appState.data.activeWheelCount = 1;
        appState.activeId = null;
        msSetsLib.detachActiveSet?.();
        sessionHidden = [new Set(), new Set(), new Set()];
        window.SpinSuite.toast(`Loaded ${handoff.items.length} items into Wheel A`, 'success');
      }
    }

    updateUI();
    if (soundToggle) soundToggle.checked = !isMuted;

    if (!studentSync.isPlayer) {
      qcCtrl = window.SpinSuite.initQuickCustom({
        modeId: 'wheel',
        ctaLabel: 'SPIN',
        ctaIcon: 'dices',
        ctaColor: 'pink',
        placeholder: 'One item per line...\ne.g. Alya\nBudi\nCitra',
        presetKey: 'roster',
        hideDefaultSample: true,
        getHideWinner: () => Boolean(appState.data.removeAfterSpin),
        setHideWinner: (val) => {
          appState.data.removeAfterSpin = Boolean(val);
          const toggle = document.getElementById('remove-toggle');
          if (toggle) toggle.checked = appState.data.removeAfterSpin;
          onContentChange();
        },
        getHiddenCount: () => sessionHidden.slice(0, appState.data.activeWheelCount || 1).reduce((s, set) => s + set.size, 0),
        onRestoreHidden: () => restoreAllSession(),
        onOpenLibrary: () => msSetsLib?.openLibrary?.(),
        extraControlsHtml: `
          <div class="flex items-center justify-between gap-2">
            <span class="text-[11px] font-black text-ink-muted uppercase tracking-wider shrink-0">Wheels</span>
            <div class="flex items-center gap-1 flex-1">
              <button type="button" id="btn-quick-w-remove" class="ss-icon-btn w-7 h-7 shrink-0" title="Remove Wheel" aria-label="Remove Wheel">
                <i data-lucide="minus" class="w-3.5 h-3.5"></i>
              </button>
              <div class="grid grid-cols-3 gap-1 flex-1">
                <button type="button" data-quick-wcount="1" class="ss-seg-btn py-1 text-[11px]">1</button>
                <button type="button" data-quick-wcount="2" class="ss-seg-btn py-1 text-[11px]">2</button>
                <button type="button" data-quick-wcount="3" class="ss-seg-btn py-1 text-[11px]">3</button>
              </div>
              <button type="button" id="btn-quick-w-add" class="ss-icon-btn w-7 h-7 shrink-0" title="Add Wheel" aria-label="Add Wheel">
                <i data-lucide="plus" class="w-3.5 h-3.5"></i>
              </button>
            </div>
            <select id="quick-example-select" class="ss-select px-2 py-1 text-[11px] font-bold shrink-0" aria-label="Load Example">
              <option value="">Example...</option>
              <option value="roster">Roster</option>
              <option value="grammar3">Grammar (3W)</option>
              <option value="story3">Story (3W)</option>
            </select>
          </div>
        `,
        onMountQuickControls: (el) => {
          el.querySelectorAll('[data-quick-wcount]').forEach((btn) => {
            btn.classList.toggle('active', Number(btn.getAttribute('data-quick-wcount')) === (appState.data.activeWheelCount || 1));
            btn.addEventListener('click', () => setWheelCount(Number(btn.getAttribute('data-quick-wcount'))));
          });
          el.querySelector('#btn-quick-w-remove')?.addEventListener('click', () => {
            setWheelCount(Math.max(1, (appState.data.activeWheelCount || 1) - 1));
          });
          el.querySelector('#btn-quick-w-add')?.addEventListener('click', () => {
            setWheelCount(Math.min(3, (appState.data.activeWheelCount || 1) + 1));
          });
          const exSel = el.querySelector('#quick-example-select');
          exSel?.addEventListener('change', async () => {
            const key = exSel.value;
            exSel.value = '';
            if (key) await applyWheelPreset(key);
          });
          window.SpinSuite.refreshIcons(el);
        },
        getText: () => {
          const count = appState.data.activeWheelCount || 1;
          if (count === 1) {
            return (appState.data.wheels[0]?.options || []).map(optText).join('\n');
          }
          return appState.data.wheels
            .slice(0, count)
            .map((w, i) => `## ${w.label || w.name || `Wheel ${String.fromCharCode(65 + i)}`}\n${(w.options || []).map(optText).join('\n')}`)
            .join('\n\n');
        },
        applyText: (text) => {
          const parsed = parseBulkWheelText(text);
          const sections = parsed.sections || [];
          if (sections.length === 1 && !sections[0].label) {
            const existing = appState.data.wheels[0].options;
            appState.data.wheels[0].options = sections[0].items.map((t) => {
              const found = existing.find((e) => optText(e) === t);
              return found ? found : makeOpt(t, '');
            });
            sessionHidden[0].clear();
          } else if (sections.length > 0) {
            sections.slice(0, 3).forEach((sec, idx) => {
              const existing = appState.data.wheels[idx].options;
              if (sec.label) appState.data.wheels[idx].label = sec.label;
              appState.data.wheels[idx].options = sec.items.map((t) => {
                const found = existing.find((e) => optText(e) === t);
                return found ? found : makeOpt(t, '');
              });
              sessionHidden[idx].clear();
            });
            appState.data.activeWheelCount = window.SpinSuite.clamp(sections.length, 1, 3);
          } else {
            appState.data.wheels[0].options = [];
            sessionHidden[0].clear();
          }
          onContentChange();
          updateUI();
        },
        onCta: () => spinAll(),
        onModeChange: () => drawAllWheels()
      });
    }

    msInitializing = false;
    window.SpinSuite.refreshIcons();
    if (studentSync && !studentSync.isPlayer) studentSync.broadcastState({ immediate: true });
  }

  window.addEventListener('keydown', (e) => {
    if (studentSync && studentSync.isPlayer) return;
    if (document.querySelector('.kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open, .kk-import-overlay.open')) return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    const modal = document.getElementById('winner-modal');
    const modalOpen = modal && !modal.classList.contains('hidden');

    if (e.code === 'Space') {
      e.preventDefault();
      if (modalOpen) closeWinnerModal();
      else spinAll();
    } else if ((e.key === 'm' || e.key === 'M') && !modalOpen) {
      toggleMute();
    } else if ((e.key === 'f' || e.key === 'F') && !modalOpen) {
      window.toggleFocusMode?.();
    } else if (e.key === 'Escape' && modalOpen) {
      closeWinnerModal();
    }
  });

  // Expose inline handlers
  Object.assign(window, {
    setWheelCount,
    switchConfigWheel,
    spinAll,
    spinSingleWheel,
    closeWinnerModal,
    hideWinnerFromWheel,
    restoreAllHidden,
    updateDuration,
    addOption,
    addImageOptions,
    renameOption,
    removeOption,
    clearOptionImage,
    toggleOptionHidden,
    shuffleCurrentWheel,
    clearCurrentWheel,
    applyWheelPreset,
    removeHistoryEntry,
    clearHistory
  });

  window.addEventListener('DOMContentLoaded', init);
})();
