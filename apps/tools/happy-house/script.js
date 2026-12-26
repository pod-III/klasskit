/* =========================================================
 * KlassKit tool: Happy House — Konva.js Living Classroom Diorama
 * Auth guard runs via requireAuth() from /supabase.js;
 * theme tokens come from js/theme-init.js + tailwind.generated.css.
 * Visuals & interactive animations are powered by Konva.js (HappyHouseScene).
 * ========================================================= */
(function () {
  'use strict';

  const C = window.HappyHouseConfig;
  const Audio = window.HappyHouseAudio;
  const FX = window.HappyHouseFX;

  let scene = null;
  let state = {
    students: [],
    weather: 'sunny',
    soundOn: true,
    rechargeSec: 60,
    goalText: C.DEFAULT_GOAL,
    activeClassName: 'My Class'
  };

  let savedClasses = [];
  let undoStack = [];
  let rechargeTimerId = null;
  let quietTimerId = null;
  let quietRemaining = 0;
  let activePopoverId = null;
  let dragCtx = null;
  let resizeRaf = 0;
  const alertedReadyIds = new Set();
  const dom = {};

  const HTML_ESCAPE_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, m => HTML_ESCAPE_MAP[m]);
  }

  function toast(msg, type = 'info') {
    if (window.KlassKitModalToast && typeof KlassKitModalToast.toast === 'function') {
      KlassKitModalToast.toast(msg, type);
    }
  }

  async function confirmDialog(title, message, opts = {}) {
    if (window.KlassKitModalToast && typeof KlassKitModalToast.confirm === 'function') {
      return KlassKitModalToast.confirm(title, message, opts);
    }
    return window.confirm(message);
  }

  function refreshIcons(scopeEl) {
    if (!window.lucide || typeof lucide.createIcons !== 'function') return;
    try {
      lucide.createIcons(scopeEl && scopeEl instanceof Element ? { root: scopeEl } : undefined);
    } catch (_) {}
  }

  function playTone(name) {
    Audio.playTone(name, state.soundOn);
  }

  // =========================================================
  // STATE, NORMALIZATION & BACKWARD-COMPATIBLE MIGRATION
  // =========================================================
  function getZoneContainerKey(student) {
    if (student.zone === 'house') return student.room === 'loft' ? 'loft' : 'living';
    if (student.zone === 'recharge') return 'recharge';
    return 'yard';
  }

  function normalizeStudent(s, idx) {
    const zone = s.zone === 'house' || s.zone === 'recharge' ? s.zone : 'yard';
    const room = s.room === 'loft' ? 'loft' : 'living';
    return {
      id: s.id || ('s_' + idx + '_' + Date.now()),
      name: String(s.name || 'Student').trim() || 'Student',
      zone,
      room,
      species: C.SPECIES.includes(s.species) ? s.species : C.SPECIES[idx % C.SPECIES.length],
      colorIdx: typeof s.colorIdx === 'number' && Number.isFinite(s.colorIdx)
        ? Math.abs(Math.floor(s.colorIdx)) % C.BUDDY_COLORS.length
        : idx % C.BUDDY_COLORS.length,
      accessory: C.ACCESSORIES.includes(s.accessory) ? s.accessory : 'none',
      rechargeAt: zone === 'recharge' ? (s.rechargeAt || Date.now()) : null,
      cheers: typeof s.cheers === 'number' && s.cheers > 0 ? Math.floor(s.cheers) : 0,
      stamps: s.stamps && typeof s.stamps === 'object' ? { ...s.stamps } : {},
      spotX: typeof s.spotX === 'number' && Number.isFinite(s.spotX) ? s.spotX : null,
      spotY: typeof s.spotY === 'number' && Number.isFinite(s.spotY) ? s.spotY : null
    };
  }

  function pickSlot(zoneKey, excludeId) {
    const templates = C.SLOT_TEMPLATES[zoneKey] || C.SLOT_TEMPLATES.living;
    const occupied = state.students.filter(s => s.id !== excludeId && getZoneContainerKey(s) === zoneKey);

    let best = templates[occupied.length % templates.length];
    let bestMinDist = -1;
    for (let i = 0; i < templates.length; i++) {
      const cand = templates[i];
      let minDist = Infinity;
      for (let j = 0; j < occupied.length; j++) {
        const o = occupied[j];
        const ox = o.spotX !== null ? o.spotX : 50;
        const oy = o.spotY !== null ? o.spotY : 60;
        const d = (cand.x - ox) * (cand.x - ox) + (cand.y - oy) * (cand.y - oy);
        if (d < minDist) minDist = d;
      }
      if (minDist > bestMinDist) {
        bestMinDist = minDist;
        best = cand;
      }
    }
    return { x: best.x, y: best.y };
  }

  function ensureAllSpots() {
    for (let i = 0; i < state.students.length; i++) {
      const s = state.students[i];
      if (s.spotX === null || s.spotY === null) {
        const slot = pickSlot(getZoneContainerKey(s), s.id);
        s.spotX = slot.x;
        s.spotY = slot.y;
      }
    }
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(C.STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        state.weather = C.WEATHER_META[parsed.weather] ? parsed.weather : 'sunny';
        state.soundOn = typeof parsed.soundOn === 'boolean' ? parsed.soundOn : true;
        state.rechargeSec = [30, 60, 90, 120].includes(Number(parsed.rechargeSec)) ? Number(parsed.rechargeSec) : 60;
        state.goalText = typeof parsed.goalText === 'string' && parsed.goalText.trim()
          ? parsed.goalText.trim().slice(0, 42)
          : C.DEFAULT_GOAL;
        state.activeClassName = typeof parsed.activeClassName === 'string' && parsed.activeClassName.trim()
          ? parsed.activeClassName.trim().slice(0, 32)
          : 'My Class';
        const list = Array.isArray(parsed.students) ? parsed.students : C.DEFAULT_STUDENTS;
        state.students = list.map(normalizeStudent);
      } else {
        state.students = C.DEFAULT_STUDENTS.map(normalizeStudent);
      }
    } catch (_) {
      state.students = C.DEFAULT_STUDENTS.map(normalizeStudent);
    }

    ensureAllSpots();

    try {
      const rawClasses = localStorage.getItem(C.CLASSES_KEY);
      if (rawClasses) {
        const parsedClasses = JSON.parse(rawClasses);
        if (Array.isArray(parsedClasses)) {
          savedClasses = parsedClasses.filter(c => c && typeof c.name === 'string' && Array.isArray(c.students));
        }
      }
    } catch (_) {
      savedClasses = [];
    }
  }

  function saveState() {
    try {
      localStorage.setItem(C.STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function saveClassesList() {
    try {
      localStorage.setItem(C.CLASSES_KEY, JSON.stringify(savedClasses));
    } catch (_) {}
  }

  function getSceneState() {
    const total = state.students.length;
    const houseCount = state.students.filter(s => s.zone === 'house').length;
    return {
      weather: state.weather,
      warmth: total ? houseCount / total : 0,
      isFullHouse: total > 0 && houseCount === total,
      isPresenting: dom.world.classList.contains('is-presenting'),
      rechargeSec: state.rechargeSec,
      students: state.students
    };
  }

  function pushUndo(label) {
    undoStack.push({
      label,
      students: state.students.map(s => ({ ...s, stamps: { ...(s.stamps || {}) } }))
    });
    if (undoStack.length > C.MAX_UNDO) undoStack.shift();
    syncUndoButton();
  }

  function undoLastMove() {
    if (undoStack.length === 0) return;
    const prev = undoStack.pop();
    state.students = prev.students;
    alertedReadyIds.clear();
    closePopover();
    saveState();
    playTone('undo');
    if (scene) scene.syncStudents(state.students);
    renderAllBuddyProxies();
    renderCountsAndAtmosphere();
    syncUndoButton();
    syncRechargeTicker();
    toast(`Undid: ${prev.label}`, 'info');
  }

  function syncUndoButton() {
    if (dom.undoBtn) dom.undoBtn.disabled = undoStack.length === 0;
  }

  // =========================================================
  // LAYOUT ALIGNMENT (Syncs DOM Overlay & Hitboxes to Konva!)
  // =========================================================
  function applyRect(el, r) {
    if (!el || !r) return;
    el.style.left = `${Math.round(r.x)}px`;
    el.style.top = `${Math.round(r.y)}px`;
    el.style.width = `${Math.round(r.w)}px`;
    el.style.height = `${Math.round(r.h)}px`;
  }

  function applyOverlayLayout(layout) {
    if (!layout) return;
    if (layout.compact) {
      dom.world.style.height = `${layout.H}px`;
      dom.konvaMount.style.height = `${layout.H}px`;
    } else {
      dom.world.style.height = '';
      dom.konvaMount.style.height = '';
    }

    applyRect(dom.zoneLoft, layout.house.loft);
    applyRect(dom.zoneLiving, layout.house.living);
    applyRect(dom.zoneYard, layout.yard);
    applyRect(dom.zoneRecharge, layout.recharge);

    // Gazebo roof & interior inside #zoneRecharge
    dom.gazeboRoofBar.style.height = `${Math.round(layout.recharge.roofH)}px`;
    applyRect(dom.gazeboInterior, {
      x: layout.recharge.interior.x - layout.recharge.x,
      y: layout.recharge.interior.y - layout.recharge.y,
      w: layout.recharge.interior.w,
      h: layout.recharge.interior.h
    });

    // Hit props aligned pixel-for-pixel to Konva drawings
    const orb = layout.skyOrb;
    const orbHit = orb.r * 2 + 24;
    applyRect(dom.skyOrbBtn, { x: orb.cx - orbHit / 2, y: orb.cy - orbHit / 2, w: orbHit, h: orbHit });

    applyRect(dom.frontDoorBtn, {
      x: layout.house.door.x - layout.house.living.x - 18,
      y: layout.house.door.y - layout.house.living.y,
      w: layout.house.door.w + 22,
      h: layout.house.door.h + 4
    });

    applyRect(dom.mailboxBtn, {
      x: layout.yard.mailbox.x - layout.yard.x,
      y: layout.yard.mailbox.y - layout.yard.y,
      w: layout.yard.mailbox.w,
      h: layout.yard.mailbox.h
    });

    // Wall Goal Banner & Progress Strip inside Living Room
    dom.editGoalBtn.style.left = `${Math.round(layout.house.goalBanner.x - layout.house.living.x)}px`;
    dom.editGoalBtn.style.top = `${Math.round(layout.house.goalBanner.y - layout.house.living.y)}px`;
    dom.editGoalBtn.style.maxWidth = `${Math.round(layout.house.goalBanner.maxW)}px`;

    dom.roomProgressStrip.style.left = `${Math.round(layout.house.progressBar.x - layout.house.living.x)}px`;
    dom.roomProgressStrip.style.top = `${Math.round(layout.house.progressBar.y - layout.house.living.y - 6)}px`;

    // Re-position all buddy proxies smoothly
    updateAllBuddyProxyCoords(layout);
  }

  // =========================================================
  // THEME, WEATHER & ATMOSPHERE
  // =========================================================
  function applyThemeUI() {
    const isDark = document.documentElement.classList.contains('dark');
    dom.modeToggle.innerHTML = isDark
      ? '<i data-lucide="sun" class="w-4 h-4"></i>'
      : '<i data-lucide="moon" class="w-4 h-4"></i>';
    dom.soundToggle.innerHTML = state.soundOn
      ? '<i data-lucide="volume-2" class="w-4 h-4"></i>'
      : '<i data-lucide="volume-x" class="w-4 h-4"></i>';
    refreshIcons(dom.modeToggle);
    refreshIcons(dom.soundToggle);
  }

  function renderWeather() {
    dom.world.classList.remove('is-sunny', 'is-breezy', 'is-rainy');
    dom.world.classList.add(`is-${state.weather}`);

    dom.weatherBtns.forEach(btn => {
      const active = btn.dataset.weather === state.weather;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    const showQuiet = state.weather === 'rainy';
    dom.quietTimerBtn.classList.toggle('hidden', !showQuiet);
    if (!showQuiet) stopQuietTimer();

    if (scene) {
      const l = scene.refreshAll(getSceneState(), { rebuildWorld: true, syncBuddies: false });
      applyOverlayLayout(l);
    }
  }

  function renderCountsAndAtmosphere() {
    let houseCount = 0;
    let yardCount = 0;
    let rechargeCount = 0;
    let totalCheers = 0;

    for (let i = 0; i < state.students.length; i++) {
      const s = state.students[i];
      if (s.zone === 'house') houseCount++;
      else if (s.zone === 'recharge') rechargeCount++;
      else yardCount++;
      totalCheers += s.cheers || 0;
    }

    const total = state.students.length;
    const isFullHouse = total > 0 && houseCount === total;
    const ratio = total ? houseCount / total : 0;
    const pct = Math.round(ratio * 100);

    dom.world.style.setProperty('--house-warmth', ratio.toFixed(2));
    dom.world.classList.toggle('party-mode', isFullHouse);

    dom.activeClassBadge.textContent = state.activeClassName;
    dom.houseCountBadge.textContent = `${houseCount} / ${total}`;
    dom.presentCountText.textContent = `${houseCount} / ${total} Home`;
    dom.yardCountBadge.textContent = String(yardCount);
    dom.rechargeCountBadge.textContent = String(rechargeCount);
    dom.totalCheersBadge.textContent = `★ ${totalCheers}`;
    dom.houseProgressBar.style.width = `${pct}%`;
    dom.houseProgressWrap.setAttribute('aria-valuenow', String(pct));

    dom.callNextBtn.disabled = yardCount === 0;
    dom.yardEmptyHint.classList.toggle('hidden', yardCount > 0);
    dom.rechargeEmptyHint.classList.toggle('hidden', rechargeCount > 0);
    dom.rechargeDurationSelect.value = String(state.rechargeSec);

    dom.partyStatusHint.textContent = isFullHouse
      ? `🎉 ${state.goalText.toUpperCase()}`
      : `Goal: ${total - houseCount} left → ${state.goalText}`;

    if (scene) scene.updateWarmthAndAtmosphere(ratio, isFullHouse);
  }

  // =========================================================
  // TRANSPARENT ACCESSIBLE BUDDY PROXIES (Synced to Konva!)
  // =========================================================
  function getZoneElement(zoneKey) {
    if (zoneKey === 'loft') return dom.zoneLoft;
    if (zoneKey === 'living') return dom.zoneLiving;
    if (zoneKey === 'recharge') return dom.gazeboInterior;
    return dom.zoneYard;
  }

  function buddyLabel(student) {
    const place = student.zone === 'house' ? 'Inside Happy House' : (student.zone === 'recharge' ? 'Calm Corner' : 'The Yard');
    return `${student.name} — ${place}`;
  }

  function positionBuddyProxy(el, student, layout) {
    if (!layout) return;
    const size = layout.buddySize || 62;
    const hitW = Math.round(size * 0.96);
    const hitH = Math.round(size * 1.18);
    el.style.width = `${hitW}px`;
    el.style.height = `${hitH}px`;
    el.style.left = `${student.spotX}%`;
    el.style.top = `${student.spotY}%`;
  }

  function updateAllBuddyProxyCoords(layout) {
    state.students.forEach(s => {
      const el = document.querySelector(`.hh-buddy[data-student-id="${CSS.escape(s.id)}"]`);
      if (el) positionBuddyProxy(el, s, layout);
    });
  }

  function buildBuddyProxy(student) {
    const el = document.createElement('div');
    el.className = 'hh-buddy';
    el.dataset.studentId = student.id;
    el.setAttribute('role', 'button');
    el.setAttribute('tabindex', '0');
    el.setAttribute('aria-label', buddyLabel(student));
    el.innerHTML = `<button type="button" class="hh-more-btn" data-action="menu" aria-label="Shout-out menu for ${escapeHtml(student.name)}" title="Shout-out &amp; move">⋯</button>`;
    if (scene) positionBuddyProxy(el, student, scene.getLayout());
    return el;
  }

  function renderAllBuddyProxies() {
    document.querySelectorAll('.hh-buddy').forEach(n => n.remove());
    const buckets = { loft: [], living: [], yard: [], recharge: [] };
    for (let i = 0; i < state.students.length; i++) {
      const s = state.students[i];
      buckets[getZoneContainerKey(s)].push(buildBuddyProxy(s));
    }
    Object.keys(buckets).forEach(key => {
      const list = buckets[key];
      if (!list.length) return;
      const frag = document.createDocumentFragment();
      for (let i = 0; i < list.length; i++) frag.appendChild(list[i]);
      getZoneElement(key).appendChild(frag);
    });
  }

  function syncSingleBuddyProxy(student) {
    let el = document.querySelector(`.hh-buddy[data-student-id="${CSS.escape(student.id)}"]`);
    const targetParent = getZoneElement(getZoneContainerKey(student));
    if (!el) {
      el = buildBuddyProxy(student);
      targetParent.appendChild(el);
    } else {
      if (el.parentElement !== targetParent) targetParent.appendChild(el);
      el.setAttribute('aria-label', buddyLabel(student));
      const menuBtn = el.querySelector('.hh-more-btn');
      if (menuBtn) menuBtn.setAttribute('aria-label', `Shout-out menu for ${student.name}`);
      if (scene) positionBuddyProxy(el, student, scene.getLayout());
    }
    return el;
  }

  // =========================================================
  // RECHARGE READY ALERT CHECK (Konva draws 60fps ring arc!)
  // =========================================================
  function checkRechargeReady() {
    if (document.hidden) return;
    const now = Date.now();
    const dur = state.rechargeSec || 60;
    let anyActive = false;

    for (let i = 0; i < state.students.length; i++) {
      const s = state.students[i];
      if (s.zone !== 'recharge') continue;
      anyActive = true;
      const elapsed = s.rechargeAt ? Math.max(0, Math.floor((now - s.rechargeAt) / 1000)) : 0;
      if (elapsed >= dur && !alertedReadyIds.has(s.id)) {
        alertedReadyIds.add(s.id);
        playTone('ready');
        const el = dom.gazeboInterior.querySelector(`.hh-buddy[data-student-id="${CSS.escape(s.id)}"]`);
        FX.spawnSpeechBubble(el, 'Recharged! ✨', 'var(--green)', 'var(--on-green)', 1800);
        if (scene) scene.triggerBuddyCheer(s.id);
        toast(`${s.name} is recharged and ready!`, 'success');
      }
    }

    if (!anyActive) stopRechargeTicker();
  }

  function syncRechargeTicker() {
    const has = state.students.some(s => s.zone === 'recharge');
    if (has && !rechargeTimerId) rechargeTimerId = window.setInterval(checkRechargeReady, 1000);
    else if (!has && rechargeTimerId) stopRechargeTicker();
  }

  function stopRechargeTicker() {
    if (rechargeTimerId) {
      window.clearInterval(rechargeTimerId);
      rechargeTimerId = null;
    }
  }

  // =========================================================
  // QUIET 10s BREATHING CUE (Rainy Mode)
  // =========================================================
  function stopQuietTimer() {
    if (quietTimerId) {
      window.clearInterval(quietTimerId);
      quietTimerId = null;
    }
    quietRemaining = 0;
    dom.quietTimerBtn.classList.remove('is-running');
    dom.quietTimerLabel.textContent = `${C.QUIET_SECONDS}s Cue`;
  }

  function toggleQuietTimer() {
    if (quietTimerId) {
      stopQuietTimer();
      return;
    }
    quietRemaining = C.QUIET_SECONDS;
    dom.quietTimerBtn.classList.add('is-running');
    dom.quietTimerLabel.textContent = `${quietRemaining}s…`;
    playTone('weather');
    quietTimerId = window.setInterval(() => {
      if (document.hidden) return;
      quietRemaining -= 1;
      if (quietRemaining <= 0) {
        stopQuietTimer();
        playTone('ready');
        toast('Quiet reset complete — ready to go!', 'success');
      } else {
        dom.quietTimerLabel.textContent = `${quietRemaining}s…`;
      }
    }, 1000);
  }

  // =========================================================
  // CORE ACTIONS
  // =========================================================
  function moveStudent(id, zoneKey, opts = {}) {
    const student = state.students.find(s => s.id === id);
    if (!student) return;

    const targetZone = (zoneKey === 'loft' || zoneKey === 'living') ? 'house' : zoneKey;
    const targetRoom = zoneKey === 'loft' ? 'loft' : (zoneKey === 'living' ? 'living' : student.room);
    const sameSpot = student.zone === targetZone && (targetZone !== 'house' || student.room === targetRoom);

    if (!opts.skipUndo && (!sameSpot || opts.customPos)) {
      pushUndo(`Moved ${student.name}`);
    }

    const wasOutside = student.zone !== 'house';
    student.zone = targetZone;
    if (targetZone === 'house') student.room = targetRoom;
    student.rechargeAt = targetZone === 'recharge' ? Date.now() : null;
    if (targetZone !== 'recharge') alertedReadyIds.delete(id);

    if (opts.customPos) {
      const yBounds = zoneKey === 'recharge' ? [60, 88]
        : (zoneKey === 'loft' ? [52, 88]
        : (zoneKey === 'yard' ? [34, 90] : [42, 90]));
      student.spotX = Math.max(9, Math.min(91, opts.customPos.x));
      student.spotY = Math.max(yBounds[0], Math.min(yBounds[1], opts.customPos.y));
    } else if (!sameSpot) {
      const slot = pickSlot(zoneKey, student.id);
      student.spotX = slot.x;
      student.spotY = slot.y;
    }

    saveState();
    const el = syncSingleBuddyProxy(student);
    if (scene) {
      scene.syncStudents(state.students, { instant: Boolean(opts.instant) });
      if (opts.spotlight) scene.triggerBuddySpotlight(id);
    }
    renderCountsAndAtmosphere();
    syncRechargeTicker();

    if (targetZone === 'house' && wasOutside) {
      const allHome = state.students.length > 0 && state.students.every(s => s.zone === 'house');
      if (scene) {
        const anchor = scene.getBuddyAnchor(id);
        if (anchor) scene.spawnSparkles(anchor.x, anchor.y - anchor.size * 0.5, allHome ? 14 : 7);
      }
      if (allHome) {
        playTone('party');
        if (scene) scene.launchConfetti(64);
        toast(`Full House! ${state.goalText}`, 'success');
      } else if (opts.spotlight) {
        playTone('pick');
        FX.spawnSpeechBubble(el, 'Hi! ✨', 'var(--green)', 'var(--on-green)');
      } else {
        playTone('happy');
        FX.spawnSpeechBubble(el, 'Home! 🏡', 'var(--orange)', 'var(--on-orange)');
      }
    } else if (targetZone === 'recharge' && !sameSpot) {
      playTone('recharge');
      FX.spawnSpeechBubble(el, 'Recharge… 😌', 'var(--blue)', 'var(--on-blue)');
    }
  }

  function cheerBuddy(id, el) {
    const student = state.students.find(s => s.id === id);
    if (!student) return;
    if (student.zone === 'yard') {
      moveStudent(id, 'living');
      return;
    }
    if (student.zone === 'recharge') {
      moveStudent(id, student.room || 'living');
      return;
    }

    student.cheers = (student.cheers || 0) + 1;
    saveState();

    if (scene) {
      scene.updateBuddyCheer(id, student.cheers);
      scene.triggerBuddyCheer(id);
    }
    renderCountsAndAtmosphere();
    playTone('cheer');
    FX.spawnSpeechBubble(el, C.CHEER_LINES[Math.floor(Math.random() * C.CHEER_LINES.length)]);
  }

  function giveStamp(id, stampId) {
    const student = state.students.find(s => s.id === id);
    const stamp = C.STAMPS.find(st => st.id === stampId);
    if (!student || !stamp) return;

    student.stamps = student.stamps || {};
    student.stamps[stampId] = (student.stamps[stampId] || 0) + 1;
    student.cheers = (student.cheers || 0) + 1;
    saveState();

    const el = syncSingleBuddyProxy(student);
    if (scene) {
      scene.syncStudents(state.students);
      scene.triggerBuddyCheer(id);
    }
    renderCountsAndAtmosphere();
    playTone('stamp');
    FX.spawnSpeechBubble(el, `${stamp.emoji} ${stamp.label}!`, stamp.tone, stamp.onTone, 1650);
    closePopover();
  }

  function cycleAccessory(id) {
    const student = state.students.find(s => s.id === id);
    if (!student) return;
    const idx = C.ACCESSORIES.indexOf(student.accessory || 'none');
    student.accessory = C.ACCESSORIES[(idx + 1) % C.ACCESSORIES.length];
    saveState();
    if (scene) {
      scene.syncStudents(state.students);
      scene.triggerBuddyCheer(id);
    }
    playTone('weather');
    toast(`${student.name}: ${C.ACCESSORY_LABELS[student.accessory]}`, 'info');
  }

  function callNextRandom() {
    const yard = state.students.filter(s => s.zone === 'yard');
    if (yard.length === 0) return;
    const pick = yard[Math.floor(Math.random() * yard.length)];
    const targetRoom = Math.random() < 0.35 ? 'loft' : 'living';
    moveStudent(pick.id, targetRoom, { spotlight: true });
  }

  function setWeather(weather) {
    if (!C.WEATHER_META[weather] || state.weather === weather) return;
    state.weather = weather;
    saveState();
    playTone('weather');
    renderWeather();
  }

  function togglePresentMode(force) {
    const next = typeof force === 'boolean' ? force : !dom.world.classList.contains('is-presenting');
    dom.world.classList.toggle('is-presenting', next);
    if (next) closePopover();
    if (scene) {
      const l = scene.refreshAll(getSceneState(), { rebuildWorld: true, syncBuddies: true, instant: true });
      applyOverlayLayout(l);
    }
  }

  // =========================================================
  // UNIFIED POINTER DRAG-AND-DROP (Routed straight to Konva!)
  // =========================================================
  function onStagePointerDown(e) {
    if (e.button !== 0) return;
    const menuBtn = e.target.closest('button[data-action="menu"]');
    if (menuBtn) {
      e.stopPropagation();
      const buddyEl = menuBtn.closest('.hh-buddy');
      if (buddyEl) openPopover(buddyEl.dataset.studentId, menuBtn);
      return;
    }

    const buddyEl = e.target.closest('.hh-buddy[data-student-id]');
    if (!buddyEl) return;

    closePopover();
    const id = buddyEl.dataset.studentId;
    dragCtx = {
      id,
      el: buddyEl,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      moved: false
    };
    try { buddyEl.setPointerCapture(e.pointerId); } catch (_) {}
  }

  function cancelDrag() {
    if (!dragCtx) return;
    const ctx = dragCtx;
    dragCtx = null;
    ctx.el.classList.remove('is-dragging');
    if (scene) {
      scene.endBuddyDrag(ctx.id);
      scene.syncStudents(state.students);
    }
  }

  function onStagePointerMove(e) {
    if (!dragCtx || e.pointerId !== dragCtx.pointerId) return;
    const dx = e.clientX - dragCtx.startX;
    const dy = e.clientY - dragCtx.startY;
    if (!dragCtx.moved && Math.hypot(dx, dy) < 6) return;

    if (!dragCtx.moved) {
      dragCtx.moved = true;
      dragCtx.el.classList.add('is-dragging');
      if (scene) scene.startBuddyDrag(dragCtx.id, e.clientX, e.clientY);
    } else if (scene) {
      scene.updateBuddyDrag(e.clientX, e.clientY);
    }
  }

  function onStagePointerUp(e) {
    if (!dragCtx || e.pointerId !== dragCtx.pointerId) return;
    const ctx = dragCtx;
    dragCtx = null;
    ctx.el.classList.remove('is-dragging');

    if (!ctx.moved) {
      cheerBuddy(ctx.id, ctx.el);
      return;
    }

    const box = dom.konvaMount.getBoundingClientRect();
    const lx = e.clientX - box.left;
    const ly = e.clientY - box.top;
    const dzKey = scene ? scene.findDropZoneAtPoint(lx, ly) : null;
    if (scene) scene.endBuddyDrag(ctx.id);

    if (!dzKey) {
      if (scene) scene.syncStudents(state.students);
      return;
    }

    const layout = scene.getLayout();
    const r = dzKey === 'loft' ? layout.house.loft
      : (dzKey === 'living' ? layout.house.living
      : (dzKey === 'recharge' ? layout.recharge.interior : layout.yard));
    const xPct = ((lx - r.x) / r.w) * 100;
    const yPct = ((ly - r.y) / r.h) * 100;
    moveStudent(ctx.id, dzKey, { customPos: { x: xPct, y: yPct }, instant: true });
  }

  // =========================================================
  // POSITIVE STAMP & QUICK MOVE POPOVER
  // =========================================================
  function openPopover(studentId, anchorEl) {
    const student = state.students.find(s => s.id === studentId);
    if (!student) return;
    activePopoverId = studentId;
    dom.popoverBuddyName.textContent = student.name;

    const r = anchorEl.getBoundingClientRect();
    const popW = 214;
    const popH = 228;
    let left = r.left + r.width / 2 - popW / 2;
    let top = r.bottom + 8;
    left = Math.max(10, Math.min(window.innerWidth - popW - 10, left));
    if (top + popH > window.innerHeight - 10) top = Math.max(10, r.top - popH - 8);

    dom.stampPopover.style.left = `${left}px`;
    dom.stampPopover.style.top = `${top}px`;
    dom.stampPopover.classList.remove('hidden');
    refreshIcons(dom.stampPopover);
    const firstStamp = dom.popoverStamps.querySelector('button');
    if (firstStamp) firstStamp.focus({ preventScroll: true });
  }

  function closePopover() {
    activePopoverId = null;
    dom.stampPopover.classList.add('hidden');
  }

  // =========================================================
  // ROSTER & SAVED CLASSES MODAL
  // =========================================================
  function updateRosterPreview() {
    const lines = dom.rosterTextarea.value.split('\n').map(n => n.trim()).filter(Boolean);
    dom.rosterCountPreview.textContent = `${lines.length} ${lines.length === 1 ? 'student' : 'students'}`;
  }

  function renderSavedClasses() {
    if (savedClasses.length === 0) {
      dom.savedClassesList.innerHTML = `<span class="text-[11px] font-bold text-[var(--ink-muted)] italic">Save this roster to switch between classes in one click.</span>`;
      return;
    }
    dom.savedClassesList.innerHTML = savedClasses.map((cls, idx) => {
      const active = cls.name === state.activeClassName ? 'is-active' : '';
      return `<span class="class-chip ${active}" data-class-idx="${idx}">
        <button type="button" data-action="load-class" data-class-idx="${idx}" class="cursor-pointer">${escapeHtml(cls.name)}</button>
        <button type="button" data-action="delete-class" data-class-idx="${idx}" class="class-chip-del cursor-pointer" aria-label="Delete ${escapeHtml(cls.name)}" title="Delete class">×</button>
      </span>`;
    }).join('');
  }

  function openRosterModal() {
    closePopover();
    dom.rosterTextarea.value = state.students.map(s => s.name).join('\n');
    dom.goalInput.value = state.goalText;
    updateRosterPreview();
    renderSavedClasses();
    dom.rosterModal.classList.remove('hidden');
    dom.rosterModal.classList.add('flex');
    window.setTimeout(() => dom.rosterTextarea.focus(), 40);
  }

  function closeRosterModal() {
    dom.rosterModal.classList.add('hidden');
    dom.rosterModal.classList.remove('flex');
  }

  function applyRosterNames(names, goalVal) {
    const buckets = new Map();
    for (let i = 0; i < state.students.length; i++) {
      const s = state.students[i];
      const key = s.name.toLowerCase();
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(s);
    }

    pushUndo('Updated roster');
    state.students = names.map((name, i) => {
      const key = name.toLowerCase();
      const queue = buckets.get(key);
      const prev = queue && queue.length ? queue.shift() : null;
      if (prev) return { ...prev, name };
      return {
        id: 's_' + Date.now() + '_' + i,
        name,
        zone: 'yard',
        room: 'living',
        species: C.SPECIES[i % C.SPECIES.length],
        colorIdx: i % C.BUDDY_COLORS.length,
        accessory: C.ACCESSORIES[i % C.ACCESSORIES.length],
        rechargeAt: null,
        cheers: 0,
        stamps: {},
        spotX: null,
        spotY: null
      };
    });

    ensureAllSpots();
    if (typeof goalVal === 'string') {
      state.goalText = goalVal.trim().slice(0, 42) || C.DEFAULT_GOAL;
    }

    alertedReadyIds.clear();
    saveState();
    if (scene) {
      const l = scene.refreshAll(getSceneState(), { rebuildWorld: false, syncBuddies: true, forceRebuild: true, instant: true });
      applyOverlayLayout(l);
    }
    renderAllBuddyProxies();
    renderCountsAndAtmosphere();
    syncRechargeTicker();
  }

  function syncActiveClassSnapshot() {
    const idx = savedClasses.findIndex(c => c.name === state.activeClassName);
    if (idx === -1) return;
    savedClasses[idx] = {
      name: state.activeClassName,
      goalText: state.goalText,
      students: state.students.map(s => ({
        name: s.name,
        species: s.species,
        colorIdx: s.colorIdx,
        accessory: s.accessory
      }))
    };
    saveClassesList();
  }

  function editGoalInline() {
    if (typeof window.showInputModal === 'function') {
      showInputModal({
        title: 'Full House Reward Goal',
        description: 'What does the class earn when every buddy is inside the Happy House?',
        placeholder: C.DEFAULT_GOAL,
        defaultValue: state.goalText,
        confirmText: 'Save Goal',
        icon: 'award',
        onConfirm: (val) => {
          state.goalText = String(val || '').trim().slice(0, 42) || C.DEFAULT_GOAL;
          saveState();
          renderCountsAndAtmosphere();
          toast('Class goal updated!', 'success');
        }
      });
      return;
    }
    openRosterModal();
  }

  // =========================================================
  // DOM CACHE & EVENT WIRING
  // =========================================================
  function cacheDom() {
    const ids = [
      'hhWorld', 'hhKonvaMount', 'skyOrbBtn', 'activeClassBadge', 'houseCountBadge', 'totalCheersBadge',
      'quietTimerBtn', 'quietTimerLabel', 'callNextBtn', 'celebrateAllBtn', 'undoBtn',
      'openRosterBtn', 'presentBtn', 'presentExitBtn', 'presentCountText',
      'modeToggle', 'soundToggle', 'resetAllBtn',
      'dioramaStage', 'zoneLoft', 'zoneLiving', 'zoneYard', 'zoneRecharge',
      'gazeboRoofBar', 'gazeboInterior', 'roomProgressStrip',
      'houseProgressWrap', 'houseProgressBar', 'editGoalBtn', 'partyStatusHint',
      'frontDoorBtn', 'mailboxBtn', 'yardCountBadge', 'yardEmptyHint',
      'rechargeCountBadge', 'rechargeDurationSelect', 'rechargeEmptyHint',
      'stampPopover', 'popoverBuddyName', 'popoverStamps', 'closePopoverBtn', 'cycleAccessoryBtn',
      'rosterModal', 'closeRosterBtn', 'cancelRosterBtn', 'saveRosterBtn',
      'shuffleBuddiesBtn', 'rosterTextarea', 'rosterCountPreview', 'goalInput',
      'savedClassesList', 'saveAsNewClassBtn'
    ];
    ids.forEach(id => { dom[id] = document.getElementById(id); });
    dom.world = dom.hhWorld;
    dom.konvaMount = dom.hhKonvaMount;
    dom.weatherBtns = document.querySelectorAll('.weather-btn');

    dom.popoverStamps.innerHTML = C.STAMPS.map(st =>
      `<button type="button" data-stamp="${st.id}" class="hh-pop-btn" style="background:${st.tone}; color:${st.onTone};">${st.emoji} ${st.label}</button>`
    ).join('');
  }

  function handleResize() {
    if (resizeRaf) window.cancelAnimationFrame(resizeRaf);
    resizeRaf = window.requestAnimationFrame(() => {
      resizeRaf = 0;
      closePopover();
      if (scene) {
        const l = scene.refreshAll(getSceneState(), { rebuildWorld: true, syncBuddies: true, instant: true });
        applyOverlayLayout(l);
      }
    });
  }

  function bindEvents() {
    // Pointer DnD on stage overlay routed directly to Konva
    dom.dioramaStage.addEventListener('pointerdown', onStagePointerDown);
    window.addEventListener('pointermove', onStagePointerMove);
    window.addEventListener('pointerup', onStagePointerUp);
    window.addEventListener('pointercancel', cancelDrag);
    window.addEventListener('resize', handleResize);

    // Subtle Konva hover reactions on buddy proxies
    dom.dioramaStage.addEventListener('pointerover', (e) => {
      const b = e.target.closest('.hh-buddy[data-student-id]');
      if (b && scene) scene.setBuddyHover(b.dataset.studentId, true);
    });
    dom.dioramaStage.addEventListener('pointerout', (e) => {
      const b = e.target.closest('.hh-buddy[data-student-id]');
      if (b && !b.contains(e.relatedTarget) && scene) scene.setBuddyHover(b.dataset.studentId, false);
    });

    // Keyboard activation on focused buddies
    dom.dioramaStage.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const buddy = e.target.closest('.hh-buddy[data-student-id]');
      if (buddy && e.target === buddy) {
        e.preventDefault();
        cheerBuddy(buddy.dataset.studentId, buddy);
      }
    });

    // Right-click context menu opens stamp popover
    dom.dioramaStage.addEventListener('contextmenu', (e) => {
      const buddy = e.target.closest('.hh-buddy[data-student-id]');
      if (!buddy) return;
      e.preventDefault();
      openPopover(buddy.dataset.studentId, buddy);
    });

    // Interactive props synced to Konva animations
    dom.frontDoorBtn.addEventListener('pointerenter', () => scene && scene.setDoorHover(true));
    dom.frontDoorBtn.addEventListener('pointerleave', () => scene && scene.setDoorHover(false));
    dom.frontDoorBtn.addEventListener('click', () => {
      playTone('doorbell');
      if (scene) scene.triggerDoorbellFX();
      FX.spawnWorldToastBubble(dom.zoneLiving, 86, 48, 'Ding-dong! Welcome! 🔔');
    });

    dom.mailboxBtn.addEventListener('click', () => {
      playTone('mailbox');
      if (scene) scene.triggerMailboxFX();
      const note = C.AFFIRMATIONS[Math.floor(Math.random() * C.AFFIRMATIONS.length)];
      FX.spawnWorldToastBubble(dom.zoneYard, 26, 28, note, 2800);
    });

    dom.skyOrbBtn.addEventListener('pointerenter', () => scene && scene.setSunHover(true));
    dom.skyOrbBtn.addEventListener('pointerleave', () => scene && scene.setSunHover(false));
    dom.skyOrbBtn.addEventListener('click', () => {
      const order = ['sunny', 'breezy', 'rainy'];
      const next = order[(order.indexOf(state.weather) + 1) % order.length];
      setWeather(next);
    });

    dom.editGoalBtn.addEventListener('click', editGoalInline);

    // HUD controls
    dom.weatherBtns.forEach(btn => btn.addEventListener('click', () => setWeather(btn.dataset.weather)));
    dom.quietTimerBtn.addEventListener('click', toggleQuietTimer);
    dom.callNextBtn.addEventListener('click', callNextRandom);
    dom.undoBtn.addEventListener('click', undoLastMove);
    dom.presentBtn.addEventListener('click', () => togglePresentMode(true));
    dom.presentExitBtn.addEventListener('click', () => togglePresentMode(false));

    dom.celebrateAllBtn.addEventListener('click', () => {
      const anyOut = state.students.some(s => s.zone !== 'house');
      if (!anyOut && state.students.length > 0) {
        playTone('party');
        if (scene) scene.launchConfetti(64);
        return;
      }
      pushUndo('All Home');
      const targetLoft = Math.min(10, Math.round(state.students.length * 0.34));
      state.students.forEach((s, i) => {
        s.zone = 'house';
        s.room = i < targetLoft ? 'loft' : 'living';
        s.rechargeAt = null;
        s.spotX = null;
        s.spotY = null;
      });
      ensureAllSpots();
      alertedReadyIds.clear();
      saveState();
      if (scene) scene.syncStudents(state.students);
      renderAllBuddyProxies();
      renderCountsAndAtmosphere();
      syncRechargeTicker();
      playTone('party');
      if (scene) scene.launchConfetti(68);
      toast(`Full House! ${state.goalText}`, 'success');
    });

    dom.modeToggle.addEventListener('click', () => {
      const nextDark = !document.documentElement.classList.contains('dark');
      if (window.KlassKitTheme && typeof KlassKitTheme.applyMode === 'function') {
        KlassKitTheme.applyMode(nextDark);
      } else {
        document.documentElement.classList.toggle('dark', nextDark);
      }
      try { localStorage.setItem('theme_happy-house', nextDark ? 'dark' : 'light'); } catch (_) {}
      applyThemeUI();
    });

    dom.soundToggle.addEventListener('click', () => {
      state.soundOn = !state.soundOn;
      saveState();
      applyThemeUI();
      toast(state.soundOn ? 'Sound on' : 'Sound muted', 'info');
    });

    dom.rechargeDurationSelect.addEventListener('change', (e) => {
      state.rechargeSec = Number(e.target.value) || 60;
      saveState();
      if (scene) scene.refreshAll(getSceneState(), { rebuildWorld: false, syncBuddies: false });
    });

    dom.resetAllBtn.addEventListener('click', async () => {
      const anyActive = state.students.some(s => s.zone !== 'yard' || s.cheers > 0);
      if (!anyActive && state.weather === 'sunny') return;
      if (!anyActive) {
        setWeather('sunny');
        return;
      }
      const ok = await confirmDialog(
        'Start a New Round?',
        'Send every buddy back to The Yard and clear cheer stars for this round?',
        { confirmText: 'Start New Round', cancelText: 'Keep Current', variant: 'primary' }
      );
      if (!ok) return;
      pushUndo('New Round');
      state.students.forEach(s => {
        s.zone = 'yard';
        s.rechargeAt = null;
        s.cheers = 0;
        s.stamps = {};
        s.spotX = null;
        s.spotY = null;
      });
      ensureAllSpots();
      state.weather = 'sunny';
      alertedReadyIds.clear();
      saveState();
      renderWeather();
      if (scene) scene.syncStudents(state.students);
      renderAllBuddyProxies();
      renderCountsAndAtmosphere();
      syncRechargeTicker();
      toast('Fresh round started — everyone’s in The Yard!', 'info');
    });

    // Popover events
    dom.closePopoverBtn.addEventListener('click', closePopover);
    dom.stampPopover.addEventListener('click', (e) => {
      if (!activePopoverId) return;
      const stampBtn = e.target.closest('button[data-stamp]');
      if (stampBtn) {
        giveStamp(activePopoverId, stampBtn.dataset.stamp);
        return;
      }
      const moveBtn = e.target.closest('button[data-pop-move]');
      if (moveBtn) {
        moveStudent(activePopoverId, moveBtn.dataset.popMove);
        closePopover();
        return;
      }
    });
    dom.cycleAccessoryBtn.addEventListener('click', () => {
      if (activePopoverId) cycleAccessory(activePopoverId);
    });
    document.addEventListener('pointerdown', (e) => {
      if (activePopoverId && !dom.stampPopover.contains(e.target) && !e.target.closest('.hh-more-btn')) {
        closePopover();
      }
    });

    // Roster Modal events
    dom.openRosterBtn.addEventListener('click', openRosterModal);
    dom.closeRosterBtn.addEventListener('click', closeRosterModal);
    dom.cancelRosterBtn.addEventListener('click', closeRosterModal);
    dom.rosterModal.addEventListener('click', (e) => {
      if (e.target === dom.rosterModal) closeRosterModal();
    });
    dom.rosterTextarea.addEventListener('input', updateRosterPreview);

    dom.shuffleBuddiesBtn.addEventListener('click', () => {
      state.students.forEach(s => {
        s.species = C.SPECIES[Math.floor(Math.random() * C.SPECIES.length)];
        s.colorIdx = Math.floor(Math.random() * C.BUDDY_COLORS.length);
        s.accessory = C.ACCESSORIES[Math.floor(Math.random() * C.ACCESSORIES.length)];
      });
      saveState();
      syncActiveClassSnapshot();
      if (scene) scene.syncStudents(state.students, { forceRebuild: true, instant: true });
      playTone('weather');
      toast('Mixed up everyone’s buddies & accessories!', 'info');
    });

    dom.saveRosterBtn.addEventListener('click', () => {
      const names = dom.rosterTextarea.value.split('\n').map(n => n.trim()).filter(Boolean);
      if (names.length === 0) {
        toast('Please enter at least one student name.', 'warning');
        dom.rosterTextarea.focus();
        return;
      }
      applyRosterNames(names, dom.goalInput.value);
      syncActiveClassSnapshot();
      closeRosterModal();
      toast(`Saved ${names.length} ${names.length === 1 ? 'student' : 'students'}!`, 'success');
    });

    dom.saveAsNewClassBtn.addEventListener('click', () => {
      const names = dom.rosterTextarea.value.split('\n').map(n => n.trim()).filter(Boolean);
      if (names.length === 0) {
        toast('Add at least one student name first.', 'warning');
        return;
      }
      const doSave = (rawName) => {
        const name = String(rawName || '').trim().slice(0, 32);
        if (!name) return;
        applyRosterNames(names, dom.goalInput.value);
        state.activeClassName = name;
        const snap = {
          name,
          goalText: state.goalText,
          students: state.students.map(s => ({
            name: s.name,
            species: s.species,
            colorIdx: s.colorIdx,
            accessory: s.accessory
          }))
        };
        const idx = savedClasses.findIndex(c => c.name.toLowerCase() === name.toLowerCase());
        if (idx >= 0) savedClasses[idx] = snap;
        else savedClasses.push(snap);
        saveState();
        saveClassesList();
        renderSavedClasses();
        renderCountsAndAtmosphere();
        toast(`Saved class "${name}"!`, 'success');
      };

      if (typeof window.showInputModal === 'function') {
        showInputModal({
          title: 'Save Class Roster',
          description: 'Give this class a short name so you can switch back anytime.',
          placeholder: 'e.g. Grade 3A',
          confirmText: 'Save Class',
          icon: 'folder-plus',
          onConfirm: doSave
        });
      } else {
        const name = window.prompt('Class name (e.g. Grade 3A):');
        if (name) doSave(name);
      }
    });

    dom.savedClassesList.addEventListener('click', (e) => {
      const loadBtn = e.target.closest('button[data-action="load-class"]');
      if (loadBtn) {
        const cls = savedClasses[Number(loadBtn.dataset.classIdx)];
        if (!cls) return;
        pushUndo(`Switched to ${cls.name}`);
        state.activeClassName = cls.name;
        state.goalText = cls.goalText || C.DEFAULT_GOAL;
        state.students = cls.students.map((s, i) => normalizeStudent({ ...s, zone: 'yard', cheers: 0, stamps: {}, spotX: null, spotY: null }, i));
        ensureAllSpots();
        dom.rosterTextarea.value = state.students.map(s => s.name).join('\n');
        dom.goalInput.value = state.goalText;
        updateRosterPreview();
        saveState();
        renderSavedClasses();
        if (scene) scene.syncStudents(state.students, { forceRebuild: true, instant: true });
        renderAllBuddyProxies();
        renderCountsAndAtmosphere();
        syncRechargeTicker();
        toast(`Loaded "${cls.name}"`, 'info');
        return;
      }

      const delBtn = e.target.closest('button[data-action="delete-class"]');
      if (delBtn) {
        const idx = Number(delBtn.dataset.classIdx);
        const cls = savedClasses[idx];
        if (!cls) return;
        savedClasses.splice(idx, 1);
        saveClassesList();
        renderSavedClasses();
        toast(`Removed "${cls.name}"`, 'info');
      }
    });

    // Global keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      const inputModal = document.getElementById('universalInputModal');
      if (inputModal && !inputModal.classList.contains('hidden')) return;
      const confirmModal = document.getElementById('kk-confirm-modal');
      if (confirmModal && !confirmModal.classList.contains('hidden')) return;

      if (e.key === 'Escape') {
        if (!dom.rosterModal.classList.contains('hidden')) { closeRosterModal(); return; }
        if (activePopoverId) { closePopover(); return; }
        if (dom.world.classList.contains('is-presenting')) { togglePresentMode(false); return; }
      }
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!dom.rosterModal.classList.contains('hidden')) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        undoLastMove();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      switch (e.key.toLowerCase()) {
        case '1': setWeather('sunny'); break;
        case '2': setWeather('breezy'); break;
        case '3': setWeather('rainy'); break;
        case 'm': dom.soundToggle.click(); break;
        case 'r': callNextRandom(); break;
        case 'f': togglePresentMode(); break;
        default: break;
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) checkRechargeReady();
    });
    window.addEventListener('beforeunload', () => {
      stopRechargeTicker();
      stopQuietTimer();
      if (scene) scene.destroy();
    });

    // Live 10-theme + dark mode repaint in Konva!
    const obs = new MutationObserver(() => {
      applyThemeUI();
      if (scene) {
        const l = scene.refreshAll(getSceneState(), { rebuildWorld: true, syncBuddies: true, themeChanged: true, instant: true });
        applyOverlayLayout(l);
      }
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
  }

  async function boot() {
    cacheDom();
    if (typeof requireAuth === 'function') {
      await requireAuth();
    }
    loadState();

    // Initialize full-viewport Konva.js living diorama
    scene = window.HappyHouseScene.create(dom.konvaMount, {
      onAmbientTap: (prop) => playTone(prop)
    });
    window.HappyHouseSceneInstance = scene;

    const layout = scene.init();
    applyOverlayLayout(layout);

    bindEvents();
    applyThemeUI();
    renderWeather();
    renderCountsAndAtmosphere();
    scene.syncStudents(state.students, { instant: true, forceRebuild: true });
    renderAllBuddyProxies();
    syncUndoButton();
    syncRechargeTicker();
    refreshIcons();

    // Refresh Konva text metrics once custom webfonts finish loading
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (scene) scene.refreshAll(getSceneState(), { rebuildWorld: true, syncBuddies: true, forceRebuild: true, instant: true });
      }).catch(() => {});
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
