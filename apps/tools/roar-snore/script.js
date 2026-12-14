/**
 * Roar & Snore — Application Controller
 * Integrates Passive Website Theme Sync, Quiet Beast, Roar Battle (Boss Monsters),
 * Bouncy Lab, Monster-Only Fullscreen, and Separated Attention Bell Sound + VFX.
 */
(function (global) {
  'use strict';

  const Config = global.RoarConfig;
  const AudioMod = global.RoarAudio;
  const ArtMod = global.RoarArt;
  const FxMod = global.RoarFx;

  if (!Config || !AudioMod || !ArtMod || !FxMod) {
    console.error('Roar & Snore modules failed to load.');
    return;
  }

  const prefs = Config.loadPrefs();

  const state = {
    ...prefs,
    mode: prefs.mode || 'quiet', // 'quiet' | 'loud' | 'gauge' | 'bouncy'
    micActive: false,
    micDeviceId: '',
    rawVol: 0,
    smoothVol: 0,
    threshold: prefs.quietThreshold,
    testMode: false,
    holdShout: false,

    // Quiet Beast State
    quietState: 'sleeping', // 'sleeping' | 'stirring' | 'awake'
    wakeUpMeter: 0,
    quietStreakSec: 0,
    awakeQuietSec: 0,

    // Roar Battle & Speech Pacing State
    bossHp: 100,
    bossMaxHp: 100,
    bossDisplayTrailHp: 100,
    isAttacking: false,
    isRegenerating: false,
    bossDefeated: false,
    lastAttackTime: 0,
    lastHitSfxTime: 0,
    lastDmgNumTime: 0,
    bossHitFlash: 0,
    lastBossPhase: 0,
    activeSpeechSec: 0,
    targetSpeechSec: 0,
    speechGraceSec: 0,

    // Studio Voice Gauge State
    gaugePeakVol: 0,
    gaugeQuietStreakSec: 0,
    gaugeOverLimitCount: 0,
    gaugeOverLimitActive: false,
    gaugeComplete: false,

    // Classroom Timer & Star Streak State
    timerRunning: false,
    timerSec: prefs.timerMode === 'countdown' ? prefs.timerInitialSec : 0,
    starNoiseAcc: 0,
    lastStarLossTime: 0,

    // Bouncy Alert Cooldown
    lastBouncyAlertTime: 0
  };

  let activeBeastSvg = null;
  let activeBossSvg = null;
  let bellVfxTimer = null;
  let starEventTimer = null;
  let fsWakeTimer = null;
  let autoNextBossTimer = null;
  let autoNextBossCountdownTimer = null;
  let lastRenderedStarSig = '';
  let rafId = null;
  let lastTime = performance.now();
  let lastBeastRigMs = 0;
  let zzzAcc = 0;

  function el(id) {
    return document.getElementById(id);
  }

  let cloudSaveTimer = null;

  function persist() {
    Config.savePrefs(state);
    if (typeof global.saveProgress === 'function') {
      clearTimeout(cloudSaveTimer);
      cloudSaveTimer = setTimeout(() => {
        const payload = Config.buildPayload(state);
        global.saveProgress('roar-snore', payload).catch(() => {});
      }, 800);
    }
  }

  function renderIcons(rootEl) {
    if (!global.lucide || typeof global.lucide.createIcons !== 'function') return;
    if (rootEl) {
      global.lucide.createIcons({ nodes: [rootEl] });
    } else {
      global.lucide.createIcons();
    }
  }

  function setSlotIcon(slotId, iconName, classes) {
    const slot = el(slotId);
    if (!slot) return;
    slot.innerHTML = `<i data-lucide="${iconName}" class="${classes}"></i>`;
    renderIcons(slot);
  }

  function showToast(msg, type = 'info') {
    const stack = el('toastStack');
    if (!stack) return;
    const toast = document.createElement('div');
    const clsMap = {
      success: 'kk-solid-green',
      info: 'kk-solid-blue',
      warning: 'kk-solid-orange',
      error: 'kk-solid-pink'
    };
    toast.className = `kk-toast ${clsMap[type] || 'kk-solid-blue'}`;
    toast.textContent = msg;
    stack.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 2500);
  }

  function triggerStageShake() {
    const sf = el('stageFrame');
    if (!sf) return;
    sf.classList.remove('anim-stage-shake');
    void sf.offsetWidth;
    sf.classList.add('anim-stage-shake');
  }

  /* =========================================================================
     PASSIVE WEBSITE THEME SYNC
     ========================================================================= */
  function syncWebsiteTheme() {
    try {
      localStorage.removeItem('theme_roar-snore');
    } catch (e) {}
    if (global.KlassKitTheme) {
      if (typeof global.KlassKitTheme.applyMode === 'function') {
        global.KlassKitTheme.applyMode();
      }
      if (typeof global.KlassKitTheme.applyColorTheme === 'function') {
        global.KlassKitTheme.applyColorTheme();
      }
    }
    FxMod.refreshThemeColors();
  }

  global.addEventListener('klasskit:theme-change', () => {
    FxMod.refreshThemeColors();
  });

  global.addEventListener('storage', (e) => {
    if (e.key === 'theme_hub' || e.key === 'klasskit_colorTheme') {
      syncWebsiteTheme();
    }
  });

  /* =========================================================================
     MICROPHONE & AUDIO CONTROLS
     ========================================================================= */
  function updateMicButtonUI() {
    const btn = el('btnMic');
    const dot = el('micDot');
    const lbl = el('micLabel');
    const fsBtn = el('btnFsMic');
    const fsDot = el('fsMicDot');
    const fsLbl = el('fsMicLabel');

    if (state.micActive) {
      if (btn) btn.className = 'btn-chunky kk-solid-danger mic-btn-main';
      if (dot) dot.classList.add('active');
      if (lbl) lbl.textContent = 'LISTENING';

      if (fsBtn) fsBtn.className = 'btn-chunky kk-solid-danger px-3 py-1.5 text-xs';
      if (fsDot) fsDot.classList.add('active');
      if (fsLbl) fsLbl.textContent = 'Live';
    } else {
      if (btn) btn.className = 'btn-chunky kk-solid-green mic-btn-main';
      if (dot) dot.classList.remove('active');
      if (lbl) lbl.textContent = 'START MIC';

      if (fsBtn) fsBtn.className = 'btn-chunky kk-solid-green px-3 py-1.5 text-xs';
      if (fsDot) fsDot.classList.remove('active');
      if (fsLbl) fsLbl.textContent = 'Mic';
    }
  }

  async function startMic() {
    const res = await AudioMod.startMic(state.micDeviceId);
    if (res.ok) {
      state.micDeviceId = res.deviceId || '';
      state.micActive = true;
      updateMicButtonUI();
      await AudioMod.populateMicDevices(el('micDeviceSelect'), state.micDeviceId);
      showToast('Microphone listening!', 'success');
    } else {
      state.micActive = false;
      updateMicButtonUI();
      if (!state.testMode) toggleTestMode();
      showToast('Mic unavailable — Demo Mode enabled', 'warning');
    }
  }

  function stopMic() {
    AudioMod.stopMic();
    state.micActive = false;
    updateMicButtonUI();
  }

  async function toggleMic() {
    if (state.micActive) stopMic();
    else await startMic();
  }

  async function changeMicDevice(deviceId) {
    state.micDeviceId = deviceId || '';
    if (state.micActive) {
      stopMic();
      await startMic();
    }
  }

  /* =========================================================================
     DEDICATED ATTENTION BELL & SEPARATED BELL VFX
     ========================================================================= */
  function hideBellVfxOverlay() {
    const overlay = el('bellVfxOverlay');
    if (!overlay) return;
    overlay.classList.add('is-hidden');
    overlay.innerHTML = '';
  }

  function showBellVfxOverlay(style = state.bellVfxStyle) {
    const overlay = el('bellVfxOverlay');
    if (!overlay) return;

    if (bellVfxTimer) {
      clearTimeout(bellVfxTimer);
      bellVfxTimer = null;
    }

    if (style === 'screen-pulse') {
      overlay.innerHTML = `
        <div class="bell-vfx-screen-frame"></div>
        <div class="bell-vfx-minimal-pill">
          <i data-lucide="bell-ring" class="w-4 h-4"></i>
          <span>Attention Please!</span>
        </div>
      `;
    } else if (style === 'minimal-badge') {
      overlay.innerHTML = `
        <div class="bell-vfx-minimal-pill">
          <i data-lucide="bell-ring" class="w-4 h-4"></i>
          <span>Eyes &amp; Ears Up!</span>
        </div>
      `;
    } else {
      overlay.innerHTML = `
        <div class="bell-vfx-card">
          <div class="bell-vfx-icon-swing">
            <i data-lucide="bell-ring" class="w-8 h-8"></i>
          </div>
          <div class="font-heading text-xl font-bold uppercase tracking-wider">Eyes &amp; Ears Up!</div>
        </div>
      `;
    }

    overlay.classList.remove('is-hidden');
    renderIcons(overlay);

    bellVfxTimer = setTimeout(() => {
      hideBellVfxOverlay();
      bellVfxTimer = null;
    }, 1750);
  }

  function triggerAttentionBell(options = { sound: true, vfx: true, forceVfx: false }) {
    const playSound = options.sound !== false && state.bellSoundEnabled;
    const playVfx = options.forceVfx || (options.vfx !== false && state.bellVfxEnabled);

    if (!playSound && !playVfx) {
      showToast('Bell sound & visual effect are both off in Tools', 'warning');
      return { soundPlayed: false, vfxPlayed: false };
    }

    if (playSound) {
      AudioMod.playBell(state.bellTone, state.bellVolume);
    }

    if (playVfx) {
      FxMod.triggerBellVfx(state.bellVfxStyle);
      showBellVfxOverlay(state.bellVfxStyle);
    }

    if (options.forceVfx && !playSound) {
      showToast('Bell visual effect previewed', 'info');
    } else if (playSound && playVfx) {
      showToast('Attention Bell rung!', 'info');
    } else if (playSound) {
      showToast('Bell sound rung (visual off)', 'info');
    } else if (playVfx) {
      showToast('Bell visual effect shown (sound off)', 'info');
    }

    return { soundPlayed: playSound, vfxPlayed: playVfx };
  }

  function triggerBellVfxOnly() {
    return triggerAttentionBell({ sound: false, vfx: true, forceVfx: true });
  }

  function playClassroomCue(cue) {
    if (cue === 'bell') {
      return triggerAttentionBell();
    }
    AudioMod.playSfx(cue, state.sfxEnabled, state.sfxVolume, { character: state.character });
    const labels = {
      shhh: 'Shhh cue played',
      applause: 'Applause!',
      levelup: 'Level Up fanfare!'
    };
    showToast(labels[cue] || 'Sound cue played', 'info');
    return true;
  }

  /* =========================================================================
     CHARACTER & BOSS STAGE RENDERING + MODES
     ========================================================================= */
  function getBeastDisplayName() {
    return (Config.BEAST_META[state.character] && Config.BEAST_META[state.character].name) || 'Ember the Dragon';
  }

  function mountBeast(charKey) {
    const wrapper = el('beastWrapper');
    if (!wrapper) return;
    wrapper.innerHTML = ArtMod.renderBeastSvg(charKey);
    activeBeastSvg = el('svgBeastActive');
    ArtMod.updateBeastRig(activeBeastSvg, {
      character: state.character,
      time: performance.now() * 0.001,
      vol: state.smoothVol,
      threshold: state.threshold,
      quietState: state.quietState,
      wakeUpMeter: state.wakeUpMeter
    });
  }

  function mountBoss(lvl) {
    const wrapper = el('bossWrapper');
    if (!wrapper || !lvl) return;
    wrapper.innerHTML = ArtMod.renderBossSvg(lvl.archetype, lvl.variant);
    activeBossSvg = el('svgBossActive');
    ArtMod.updateBossRig(activeBossSvg, {
      archetype: lvl.archetype,
      variant: lvl.variant,
      time: performance.now() * 0.001,
      vol: state.smoothVol,
      hpPct: 100,
      isAttacking: false,
      isRegenerating: false,
      isDefeated: false,
      hitFlash: 0
    });
  }

  function updateStageBackdrop() {
    const sf = el('stageFrame');
    if (!sf) return;
    sf.classList.remove(
      'stage-bg-dragon', 'stage-bg-lion', 'stage-bg-tiger',
      'stage-bg-owl', 'stage-bg-fox', 'stage-bg-kraken',
      'stage-bg-battle', 'stage-bg-gauge', 'stage-bg-bouncy'
    );
    if (state.mode === 'bouncy') {
      sf.classList.add('stage-bg-bouncy');
    } else if (state.mode === 'gauge') {
      sf.classList.add('stage-bg-gauge');
    } else if (state.mode === 'loud') {
      sf.classList.add('stage-bg-battle');
    } else {
      sf.classList.add(`stage-bg-${state.character}`);
    }
  }

  function setBanner(text, bg, color) {
    const banner = el('statusBanner');
    if (!banner) return;
    banner.textContent = text;
    banner.style.background = bg;
    banner.style.color = color;
  }

  function setCharacter(charKey, shouldSave = true) {
    if (!Config.BEAST_META[charKey]) charKey = 'dragon';
    state.character = charKey;
    FxMod.clearParticles();

    Object.keys(Config.BEAST_META).forEach((k) => {
      const cap = k[0].toUpperCase() + k.slice(1);
      const btn = el(`sub${cap}`);
      if (btn) btn.classList.toggle('active', k === charKey);
    });

    mountBeast(charKey);
    updateStageBackdrop();
    if (shouldSave) persist();
  }

  function initBossLevels() {
    const sel = el('levelSelect');
    if (!sel) return;
    sel.innerHTML = '';
    Config.BOSS_LEVELS.forEach((lvl, idx) => {
      const opt = document.createElement('option');
      opt.value = String(idx);
      opt.textContent = `BOSS ${lvl.level}: ${lvl.title}`;
      sel.appendChild(opt);
    });
  }

  function clearAutoNextBossTimer() {
    if (autoNextBossTimer) {
      clearTimeout(autoNextBossTimer);
      autoNextBossTimer = null;
    }
    if (autoNextBossCountdownTimer) {
      clearInterval(autoNextBossCountdownTimer);
      autoNextBossCountdownTimer = null;
    }
  }

  function getBattleTargetSeconds() {
    if (String(state.battleDuration) === 'custom') {
      return Math.max(5, Math.min(3600, Math.round(Number(state.battleCustomSec) || 90)));
    }
    return Config.BATTLE_DURATIONS[String(state.battleDuration)]?.seconds || 0;
  }

  function syncBattleTimeUI() {
    const durKey = String(state.battleDuration || 'quick');
    const targetSec = getBattleTargetSeconds();

    const durSel = el('battleDurationSelect');
    if (durSel) {
      let customOpt = durSel.querySelector('option[value="custom"]');
      if (durKey === 'custom') {
        if (!customOpt) {
          customOpt = document.createElement('option');
          customOpt.value = 'custom';
          durSel.appendChild(customOpt);
        }
        customOpt.textContent = `Custom (${formatTime(targetSec)})`;
      } else if (customOpt) {
        customOpt.remove();
      }
      durSel.value = durKey;
    }

    const readout = el('drawerBattleTimeReadout');
    if (readout) {
      readout.textContent = targetSec > 0 ? formatTime(targetSec) : 'Burst';
    }

    const inputMin = el('inputBattleMin');
    const inputSec = el('inputBattleSec');
    const displaySec = targetSec > 0 ? targetSec : state.battleCustomSec;
    if (inputMin) inputMin.value = String(Math.floor(displaySec / 60));
    if (inputSec) inputSec.value = String(displaySec % 60);

    document.querySelectorAll('[data-battledur]').forEach((btn) => {
      btn.classList.toggle('kk-solid-blue', btn.getAttribute('data-battledur') === durKey);
    });
    document.querySelectorAll('[data-battlesec]').forEach((btn) => {
      const secVal = parseInt(btn.getAttribute('data-battlesec'), 10);
      btn.classList.toggle('kk-solid-blue', durKey === 'custom' && targetSec === secVal);
    });

    if (el('chkAutoNextBoss')) el('chkAutoNextBoss').checked = Boolean(state.autoNextBoss);
    if (el('inputAutoNextDelay')) el('inputAutoNextDelay').value = String(state.autoNextBossDelaySec);
  }

  function updateBossHudUI(lvl) {
    if (!lvl) return;
    const hpPct = Math.max(0, Math.min(100, (state.bossHp / state.bossMaxHp) * 100));
    const trailPct = Math.max(hpPct, Math.min(100, (state.bossDisplayTrailHp / state.bossMaxHp) * 100));

    const levelTag = el('bossLevelTag');
    const nameLbl = el('bossNameLabel');
    const speechTag = el('bossSpeechTimerTag');
    const phaseBadge = el('bossPhaseBadge');
    const hpReadout = el('bossHpReadout');
    const hpFill = el('bossHpFill');
    const hpTrail = el('bossHpTrail');
    const dockLbl = el('loudChargeLabel');
    const dockFill = el('loudChargeFill');
    const dockPct = el('loudChargePct');

    if (levelTag) levelTag.textContent = `BOSS ${lvl.level}`;
    if (nameLbl) nameLbl.textContent = lvl.title;

    if (speechTag) {
      const isSpeech = state.mode === 'loud' && state.targetSpeechSec > 0;
      speechTag.classList.toggle('is-hidden', !isSpeech);
      if (isSpeech) {
        speechTag.textContent = `${formatTime(state.activeSpeechSec)} / ${formatTime(state.targetSpeechSec)}`;
      }
    }

    if (hpReadout) hpReadout.textContent = `${Math.ceil(state.bossHp)} / ${state.bossMaxHp} HP`;
    if (hpFill) hpFill.style.width = `${hpPct.toFixed(1)}%`;
    if (hpTrail) hpTrail.style.width = `${trailPct.toFixed(1)}%`;
    if (dockFill) dockFill.style.width = `${hpPct.toFixed(1)}%`;

    if (dockLbl) {
      dockLbl.textContent = state.targetSpeechSec > 0 ? 'Speech Battle' : 'Boss HP Remaining';
    }
    if (dockPct) {
      dockPct.textContent = state.targetSpeechSec > 0
        ? `${formatTime(state.activeSpeechSec)} / ${formatTime(state.targetSpeechSec)}`
        : `${Math.ceil(hpPct)}%`;
    }

    if (phaseBadge) {
      if (state.bossDefeated || hpPct <= 0) {
        phaseBadge.textContent = 'K.O.!';
        phaseBadge.style.background = '#FACC15';
        phaseBadge.style.color = '#0F172A';
      } else if (state.isRegenerating) {
        phaseBadge.textContent = 'Shield Regen';
        phaseBadge.style.background = '#38BDF8';
        phaseBadge.style.color = '#0F172A';
      } else if (hpPct <= 33) {
        phaseBadge.textContent = 'Critical!';
        phaseBadge.style.background = '#EF4444';
        phaseBadge.style.color = '#FFFFFF';
      } else if (hpPct <= 66) {
        phaseBadge.textContent = 'Cracking!';
        phaseBadge.style.background = '#F59E0B';
        phaseBadge.style.color = '#0F172A';
      } else {
        phaseBadge.textContent = state.targetSpeechSec > 0 ? 'Endurance' : 'Full Armor';
        phaseBadge.style.background = 'var(--bg-tertiary)';
        phaseBadge.style.color = 'var(--text-primary)';
      }
    }
  }

  function loadBossLevel(idx) {
    clearAutoNextBossTimer();
    state.loudLevelIdx = Math.max(0, Math.min(Config.BOSS_LEVELS.length - 1, Number(idx) || 0));
    const lvl = Config.BOSS_LEVELS[state.loudLevelIdx];
    const targetSec = getBattleTargetSeconds();

    state.bossMaxHp = lvl.maxHp;
    state.bossHp = lvl.maxHp;
    state.bossDisplayTrailHp = lvl.maxHp;
    state.isAttacking = false;
    state.isRegenerating = false;
    state.bossDefeated = false;
    state.lastAttackTime = performance.now();
    state.bossHitFlash = 0;
    state.lastBossPhase = 0;
    state.targetSpeechSec = targetSec;
    state.activeSpeechSec = 0;
    state.speechGraceSec = 0;

    const sel = el('levelSelect');
    if (sel) sel.value = String(state.loudLevelIdx);
    syncBattleTimeUI();
    const vOverlay = el('overlayVictory');
    if (vOverlay) vOverlay.classList.add('is-hidden');
    const cStamp = el('stampCrit');
    if (cStamp) cStamp.classList.add('is-hidden');

    mountBoss(lvl);
    const targetVal = targetSec > 0 ? state.speechThreshold : lvl.target;
    setThreshold(targetVal, false);
    updateBossHudUI(lvl);
    if (targetSec > 0) {
      setBanner(`BOSS ${lvl.level}: SPEAK ABOVE ${targetVal} (${formatTime(targetSec)})!`, 'var(--color-blue)', 'var(--on-blue)');
    } else {
      setBanner(`BOSS ${lvl.level}: ROAR ABOVE ${targetVal} TO ATTACK!`, 'var(--color-blue)', 'var(--on-blue)');
    }
  }

  function setBattleDuration(durKey, shouldSave = true) {
    const key = String(durKey || 'quick');
    if (key === 'custom') {
      state.battleDuration = 'custom';
    } else {
      state.battleDuration = Config.BATTLE_DURATIONS[key] ? key : 'quick';
      const presetSec = Config.BATTLE_DURATIONS[state.battleDuration]?.seconds || 0;
      if (presetSec > 0) state.battleCustomSec = presetSec;
    }
    if (state.mode === 'loud') {
      loadBossLevel(state.loudLevelIdx);
    } else {
      syncBattleTimeUI();
    }
    if (shouldSave) persist();
  }

  function setBattleCustomTime(seconds, shouldSave = true) {
    const parsed = Number(seconds);
    const clamped = Number.isFinite(parsed) ? Math.max(5, Math.min(3600, Math.round(parsed))) : 90;
    const matchingPreset = Object.keys(Config.BATTLE_DURATIONS).find(
      (k) => Config.BATTLE_DURATIONS[k].seconds === clamped
    );
    state.battleCustomSec = clamped;
    state.battleDuration = matchingPreset || 'custom';
    if (state.mode === 'loud') {
      loadBossLevel(state.loudLevelIdx);
    } else {
      syncBattleTimeUI();
    }
    if (shouldSave) {
      persist();
      showToast(`Boss battle time set to ${formatTime(clamped)}`, 'info');
    }
  }

  function setAutoNextBoss(enabled, shouldSave = true) {
    state.autoNextBoss = Boolean(enabled);
    if (!state.autoNextBoss) {
      clearAutoNextBossTimer();
    }
    syncBattleTimeUI();
    if (shouldSave) {
      persist();
      showToast(state.autoNextBoss ? 'Auto-Next Boss enabled' : 'Auto-Next Boss disabled', 'info');
    }
  }

  function setAutoNextBossDelay(seconds, shouldSave = true) {
    const parsed = Number(seconds);
    state.autoNextBossDelaySec = Number.isFinite(parsed) ? Math.max(1, Math.min(30, Math.round(parsed))) : 3;
    syncBattleTimeUI();
    if (shouldSave) persist();
  }

  function selectBossLevel(idx) {
    loadBossLevel(idx);
    persist();
  }

  function replayBossLevel() {
    loadBossLevel(state.loudLevelIdx);
  }

  function nextBossLevel() {
    const nextIdx = state.loudLevelIdx < Config.BOSS_LEVELS.length - 1 ? state.loudLevelIdx + 1 : 0;
    loadBossLevel(nextIdx);
    persist();
  }

  function triggerBossDefeat() {
    if (state.bossDefeated) return;
    state.bossDefeated = true;
    state.bossHp = 0;
    state.isAttacking = false;
    state.isRegenerating = false;

    const cStamp = el('stampCrit');
    if (cStamp) cStamp.classList.add('is-hidden');

    const lvl = Config.BOSS_LEVELS[state.loudLevelIdx];
    updateBossHudUI(lvl);

    if (activeBossSvg) {
      ArtMod.updateBossRig(activeBossSvg, {
        archetype: lvl.archetype,
        variant: lvl.variant,
        time: performance.now() * 0.001,
        vol: state.smoothVol,
        hpPct: 0,
        isAttacking: false,
        isRegenerating: false,
        isDefeated: true,
        hitFlash: 0
      });
    }

    AudioMod.playSfx('bossKo', state.sfxEnabled, state.sfxVolume);
    FxMod.spawnBossKoBurst();
    triggerStageShake();
    addClassStars(1);

    const isFinal = state.loudLevelIdx === Config.BOSS_LEVELS.length - 1;
    const isSpeech = state.targetSpeechSec > 0;
    const totalBosses = Config.BOSS_LEVELS.length;
    const vTitle = el('victoryTitle');
    const vMsg = el('victoryMessage');
    const btnNext = el('btnNextLevel');
    const btnReplay = el('btnReplayLevel');
    const vOverlay = el('overlayVictory');

    if (vTitle) {
      vTitle.textContent = isSpeech
        ? `${formatTime(state.targetSpeechSec)} Speech Victory!`
        : isFinal
          ? `All ${totalBosses} Bosses Defeated!`
          : `${lvl.title} K.O.!`;
    }
    if (vMsg) {
      vMsg.textContent = isSpeech
        ? `Fantastic steady voice projection! ${lvl.title} defeated! +1 Class Star!`
        : isFinal
          ? 'Unstoppable class roar! You conquered every boss monster! +1 Class Star!'
          : 'Awesome sonic roar! +1 Class Star earned!';
    }
    if (btnNext) btnNext.textContent = isFinal ? 'Play Again' : 'Next Boss →';
    if (btnReplay) btnReplay.textContent = 'Rematch';
    if (vOverlay) vOverlay.classList.remove('is-hidden');

    setBanner('BOSS DEFEATED! K.O.!', 'var(--color-orange)', 'var(--on-orange)');

    clearAutoNextBossTimer();
    if (state.autoNextBoss) {
      let remaining = Math.max(1, Math.round(Number(state.autoNextBossDelaySec) || 3));
      const baseLabel = isFinal ? 'Play Again' : 'Next Boss';
      if (btnNext) btnNext.textContent = `${baseLabel} (${remaining}s) →`;
      autoNextBossCountdownTimer = setInterval(() => {
        remaining -= 1;
        if (remaining > 0 && btnNext) {
          btnNext.textContent = `${baseLabel} (${remaining}s) →`;
        }
      }, 1000);
      autoNextBossTimer = setTimeout(() => {
        clearAutoNextBossTimer();
        if (state.mode === 'loud' && state.bossDefeated) {
          nextBossLevel();
        }
      }, remaining * 1000);
    }
  }

  /* =========================================================================
     STUDIO VOICE GAUGE CONTROLLER (TEENAGER / MATURE MODE)
     ========================================================================= */
  function resetGaugeSession() {
    const durCfg = Config.GAUGE_DURATIONS[String(state.gaugeDuration)] || Config.GAUGE_DURATIONS['120'];
    state.activeSpeechSec = 0;
    state.speechGraceSec = 0;
    state.targetSpeechSec = durCfg.seconds;
    state.gaugePeakVol = 0;
    state.gaugeQuietStreakSec = 0;
    state.gaugeOverLimitCount = 0;
    state.gaugeOverLimitActive = false;
    state.gaugeComplete = false;

    el('overlayVictory')?.classList.add('is-hidden');
    el('btnGaugeProjection')?.classList.toggle('active', state.gaugeSubMode === 'projection');
    el('btnGaugeQuiet')?.classList.toggle('active', state.gaugeSubMode === 'quiet');
    el('gaugeDurationSelect')?.classList.toggle('is-hidden', state.gaugeSubMode !== 'projection');
    if (el('gaugeDurationSelect')) el('gaugeDurationSelect').value = String(state.gaugeDuration);

    const isProj = state.gaugeSubMode === 'projection';
    setThreshold(isProj ? state.speechThreshold : state.quietThreshold, false);

    if (el('dockGaugeLabel')) el('dockGaugeLabel').textContent = isProj ? 'Speech Progress' : 'Quiet Calm Streak';
    if (el('dockGaugeFill')) {
      el('dockGaugeFill').style.width = '0%';
      el('dockGaugeFill').style.background = isProj ? '#10B981' : 'var(--color-blue)';
    }
    if (el('dockGaugeReadout')) {
      el('dockGaugeReadout').textContent = isProj ? `00:00 / ${formatTime(state.targetSpeechSec)}` : 'Start Mic';
    }
    if (el('gaugePeakReadout')) el('gaugePeakReadout').textContent = '0';
    if (el('gaugeStatLabel')) el('gaugeStatLabel').textContent = isProj ? 'SPOKEN:' : 'OVER LIMIT:';
    if (el('gaugeStatValue')) {
      el('gaugeStatValue').textContent = isProj ? `00:00 / ${formatTime(state.targetSpeechSec)}` : '0';
    }

    setBanner(
      isProj ? `SPEAK ABOVE ${state.threshold} — 00:00 / ${formatTime(state.targetSpeechSec)}` : 'QUIET ZONE — ON TARGET',
      isProj ? 'var(--color-blue)' : 'var(--status-safe)',
      isProj ? 'var(--on-blue)' : 'var(--status-safe-ink)'
    );
  }

  function setGaugeSubMode(sub, shouldSave = true) {
    state.gaugeSubMode = sub === 'quiet' ? 'quiet' : 'projection';
    if (state.mode === 'gauge') {
      resetGaugeSession();
    } else {
      el('btnGaugeProjection')?.classList.toggle('active', state.gaugeSubMode === 'projection');
      el('btnGaugeQuiet')?.classList.toggle('active', state.gaugeSubMode === 'quiet');
      el('gaugeDurationSelect')?.classList.toggle('is-hidden', state.gaugeSubMode !== 'projection');
    }
    if (shouldSave) persist();
  }

  function setGaugeDuration(durKey, shouldSave = true) {
    const key = String(durKey || '120');
    state.gaugeDuration = Config.GAUGE_DURATIONS[key] ? key : '120';
    if (state.mode === 'gauge') {
      resetGaugeSession();
    } else if (el('gaugeDurationSelect')) {
      el('gaugeDurationSelect').value = state.gaugeDuration;
    }
    if (shouldSave) persist();
  }

  function extendGaugeDuration(extraSec = 60) {
    state.targetSpeechSec = Math.max(state.targetSpeechSec, state.activeSpeechSec) + extraSec;
    state.gaugeComplete = false;
    el('overlayVictory')?.classList.add('is-hidden');
    setBanner(`EXTENDED — ${formatTime(state.activeSpeechSec)} / ${formatTime(state.targetSpeechSec)}`, 'var(--color-blue)', 'var(--on-blue)');
  }

  function triggerGaugeVictory() {
    if (state.gaugeComplete) return;
    state.gaugeComplete = true;
    state.activeSpeechSec = state.targetSpeechSec;

    AudioMod.playSfx('victory', state.sfxEnabled, state.sfxVolume);
    FxMod.spawnConfetti(90);
    addClassStars(1);

    const vTitle = el('victoryTitle');
    const vMsg = el('victoryMessage');
    const btnNext = el('btnNextLevel');
    const btnReplay = el('btnReplayLevel');
    const vOverlay = el('overlayVictory');

    if (vTitle) vTitle.textContent = 'Presentation Goal Complete!';
    if (vMsg) {
      vMsg.textContent = `Clear voice projection sustained for ${formatTime(state.targetSpeechSec)}! +1 Class Star earned!`;
    }
    if (btnNext) btnNext.textContent = '+1 Min Bonus';
    if (btnReplay) btnReplay.textContent = 'Restart';
    if (vOverlay) vOverlay.classList.remove('is-hidden');

    setBanner(`SPEECH COMPLETE — ${formatTime(state.targetSpeechSec)}`, 'var(--status-safe)', 'var(--status-safe-ink)');
  }

  function setMode(mode, shouldSave = true) {
    if (!['quiet', 'loud', 'gauge', 'bouncy'].includes(mode)) mode = 'quiet';
    clearAutoNextBossTimer();
    state.mode = mode;
    if (shouldSave) persist();
    FxMod.clearParticles();

    ['quiet', 'loud', 'gauge', 'bouncy'].forEach((m) => {
      const tab = el(`tab${m[0].toUpperCase() + m.slice(1)}`);
      if (tab) tab.classList.toggle('active', m === mode);
    });

    const isQuiet = mode === 'quiet';
    const isLoud = mode === 'loud';
    const isGauge = mode === 'gauge';
    const isBouncy = mode === 'bouncy';

    el('beastSwitcher')?.classList.toggle('is-hidden', !isQuiet);
    el('battleBossInfo')?.classList.toggle('is-hidden', !isLoud);
    el('gaugeControls')?.classList.toggle('is-hidden', !isGauge);
    el('bouncySwitcher')?.classList.toggle('is-hidden', !isBouncy);
    el('trafficPill')?.classList.toggle('is-hidden', isLoud);
    el('battleQuickActions')?.classList.toggle('is-hidden', !isLoud);
    el('bossHud')?.classList.toggle('is-hidden', !isLoud);
    el('gaugeTelemetryStrip')?.classList.toggle('is-hidden', !isGauge);

    el('beastStage')?.classList.toggle('is-hidden', !isQuiet);
    el('bossStage')?.classList.toggle('is-hidden', !isLoud);

    el('dockQuietBox')?.classList.toggle('is-hidden', !isQuiet);
    el('dockLoudBox')?.classList.toggle('is-hidden', !isLoud);
    el('dockGaugeBox')?.classList.toggle('is-hidden', !isGauge);
    el('dockBouncyBox')?.classList.toggle('is-hidden', !isBouncy);

    el('overlayAwake')?.classList.add('is-hidden');
    el('overlayVictory')?.classList.add('is-hidden');
    el('stampShhh')?.classList.add('is-hidden');
    el('stampRoar')?.classList.add('is-hidden');
    el('stampCrit')?.classList.add('is-hidden');

    updateStageBackdrop();

    if (isQuiet) {
      state.threshold = state.quietThreshold;
      putBackToSleep();
      updateThresholdUI();
    } else if (isLoud) {
      loadBossLevel(state.loudLevelIdx);
    } else if (isGauge) {
      resetGaugeSession();
    } else if (isBouncy) {
      state.threshold = state.quietThreshold;
      FxMod.initBalls(state.ballCount);
      updateThresholdUI();
      setBanner('QUIET ZONE — NICE WORK!', 'var(--status-safe)', 'var(--status-safe-ink)');
    }
  }

  function putBackToSleep(preservePause = true) {
    state.quietState = 'sleeping';
    state.wakeUpMeter = 0;
    if (!preservePause || state.starBreakMode !== 'pause') {
      state.quietStreakSec = 0;
    }
    state.starNoiseAcc = 0;
    state.awakeQuietSec = 0;
    zzzAcc = 0;
    el('overlayAwake')?.classList.add('is-hidden');
    el('stampShhh')?.classList.add('is-hidden');
    el('stampRoar')?.classList.add('is-hidden');
    setBanner('ZZZ... DEEP SLEEP', 'var(--status-safe)', 'var(--status-safe-ink)');
    if (activeBeastSvg) {
      ArtMod.updateBeastRig(activeBeastSvg, {
        character: state.character,
        time: performance.now() * 0.001,
        vol: state.smoothVol,
        threshold: state.threshold,
        quietState: 'sleeping',
        wakeUpMeter: 0
      });
    }
  }

  function triggerBeastWakeUp(now = performance.now()) {
    state.quietState = 'awake';
    state.wakeUpMeter = 100;
    state.starNoiseAcc = 0;
    state.awakeQuietSec = 0;
    FxMod.clearParticles();
    FxMod.spawnParticle('wakeWave');

    handleSilenceFailure(now, true);

    AudioMod.playSfx(state.alertSound, state.sfxEnabled, state.sfxVolume, { character: state.character });
    triggerStageShake();

    el('stampShhh')?.classList.add('is-hidden');
    el('stampRoar')?.classList.remove('is-hidden');
    const msgEl = el('awakeMessage');
    if (msgEl) msgEl.textContent = `You woke ${getBeastDisplayName()}!`;
    el('overlayAwake')?.classList.remove('is-hidden');
    setBanner('ROAR! YOU WOKE IT!', '#EF4444', '#FFFFFF');
  }

  function setBouncyTheme(theme, shouldSave = true) {
    if (theme === 'emojis') theme = 'faces';
    state.bouncyTheme = theme;
    ['Balls', 'Faces', 'Bubbles', 'Eyes', 'Abc'].forEach((t) => {
      el(`bTheme${t}`)?.classList.toggle('active', t.toLowerCase() === theme);
    });
    if (shouldSave) persist();
  }

  function setBallCount(n, shouldSave = true) {
    state.ballCount = Number(n) || 30;
    [15, 30, 50].forEach((cnt) => {
      el(`btnBalls${cnt}`)?.classList.toggle('kk-solid-orange', cnt === state.ballCount);
    });
    FxMod.initBalls(state.ballCount);
    if (shouldSave) persist();
  }

  function cycleBouncyAlert() {
    const order = ['shhh', 'beep', 'off'];
    const next = order[(order.indexOf(state.bouncyAlert) + 1) % order.length];
    state.bouncyAlert = next;
    const labels = { shhh: 'Alert: Shhh!', beep: 'Alert: Beep', off: 'Alert: Off' };
    const btn = el('btnBouncyAlert');
    if (btn) btn.textContent = labels[next];
    persist();
  }

  function resetCurrentRound() {
    FxMod.clearParticles();
    state.quietStreakSec = 0;
    state.gaugeQuietStreakSec = 0;
    state.starNoiseAcc = 0;
    if (state.mode === 'quiet') putBackToSleep(false);
    else if (state.mode === 'loud') loadBossLevel(state.loudLevelIdx);
    else if (state.mode === 'gauge') resetGaugeSession();
    else if (state.mode === 'bouncy') FxMod.initBalls(state.ballCount);
    showToast('Round reset', 'info');
  }

  /* =========================================================================
     CALIBRATION, DRAGGABLE METER, DRAWER, MODALS & FULLSCREEN
     ========================================================================= */
  function isTargetThresholdMode() {
    return (
      (state.mode === 'loud' && state.battleDuration !== 'quick') ||
      (state.mode === 'gauge' && state.gaugeSubMode === 'projection')
    );
  }

  function setThreshold(val, shouldSave = true) {
    const clamped = Math.max(10, Math.min(95, Math.round(Number(val))));
    state.threshold = clamped;
    if (shouldSave) {
      if (isTargetThresholdMode()) {
        state.speechThreshold = clamped;
      } else if (state.mode !== 'loud') {
        state.quietThreshold = clamped;
      }
    }
    updateThresholdUI();
    if (shouldSave) persist();
  }

  function updateThresholdUI() {
    const handle = el('thresholdHandle');
    const fullscreenHandle = el('fullscreenThresholdHandle');
    const prefix = state.mode === 'loud'
      ? (state.targetSpeechSec > 0 ? 'TARGET' : 'ROAR')
      : (state.mode === 'gauge' && state.gaugeSubMode === 'projection')
        ? 'TARGET'
        : 'LIMIT';
    if (handle) {
      handle.style.left = `${state.threshold}%`;
      handle.setAttribute('data-label', `${prefix} ${state.threshold}`);
    }
    if (fullscreenHandle) {
      fullscreenHandle.style.left = `${state.threshold}%`;
      fullscreenHandle.setAttribute('data-label', `${prefix} ${state.threshold}`);
    }
    const slider = el('sliderThresh');
    const lbl = el('lblThreshVal');
    if (slider) slider.value = String(state.threshold);
    if (lbl) lbl.textContent = String(state.threshold);

    let preset = Config.VOICE_PRESETS.active;
    if (state.threshold <= 28) preset = Config.VOICE_PRESETS.silent;
    else if (state.threshold <= 48) preset = Config.VOICE_PRESETS.whisper;
    else if (state.threshold <= 68) preset = Config.VOICE_PRESETS.group;

    const tlLbl = el('trafficLabel');
    if (tlLbl) tlLbl.textContent = `${preset.name} (${state.threshold})`;
    el('tlGreen')?.classList.toggle('on', preset.color === 'green');
    el('tlYellow')?.classList.toggle('on', preset.color === 'yellow');
    el('tlRed')?.classList.toggle('on', preset.color === 'red');
  }

  function applyVoicePreset(key) {
    const p = Config.VOICE_PRESETS[key];
    if (!p) return;
    setThreshold(p.threshold, true);
    showToast(`Preset: ${p.name} (${p.threshold})`, 'info');
  }

  function cycleVoicePreset() {
    const keys = ['silent', 'whisper', 'group', 'active'];
    const curIdx = state.threshold <= 28 ? 0 : state.threshold <= 48 ? 1 : state.threshold <= 68 ? 2 : 3;
    applyVoicePreset(keys[(curIdx + 1) % keys.length]);
  }

  function setMicGain(val) {
    state.micGain = Number(val) / 100;
    const lbl = el('lblGainVal');
    if (lbl) lbl.textContent = `${state.micGain.toFixed(1)}x`;
    persist();
  }

  function setSmoothing(val, shouldSave = true) {
    state.smoothingLevel = Number(val);
    const names = { 1: 'Low (Fast)', 2: 'Medium', 3: 'High (Smooth)' };
    const lbl = el('lblSmoothVal');
    if (lbl) lbl.textContent = names[state.smoothingLevel] || 'Medium';
    if (shouldSave) persist();
  }

  function setSfxVolume(val, shouldSave = true) {
    state.sfxVolume = Number(val) / 100;
    const lbl = el('lblSfxVol');
    if (lbl) lbl.textContent = `${val}%`;
    if (shouldSave) persist();
  }

  function setBellVolume(val, shouldSave = true) {
    state.bellVolume = Number(val) / 100;
    const lbl = el('lblBellVol');
    if (lbl) lbl.textContent = `${val}%`;
    if (shouldSave) persist();
  }

  function toggleTestMode() {
    state.testMode = !state.testMode;
    el('testBar')?.classList.toggle('is-hidden', !state.testMode);
    el('btnTestMode')?.classList.toggle('kk-solid-orange', state.testMode);
  }

  function setHoldShout(active) {
    state.holdShout = Boolean(active);
  }

  function toggleDrawer(open) {
    el('drawerBackdrop')?.classList.toggle('is-hidden', !open);
  }

  function openModal(id) {
    el(id)?.classList.remove('is-hidden');
  }

  function closeModal(id) {
    el(id)?.classList.add('is-hidden');
  }

  function wakeFullscreenControls() {
    const ctrl = el('fullscreenControls');
    if (!ctrl || !document.body.classList.contains('fullscreen-stage')) return;
    ctrl.classList.add('controls-awake');
    if (fsWakeTimer) clearTimeout(fsWakeTimer);
    fsWakeTimer = setTimeout(() => {
      ctrl.classList.remove('controls-awake');
      fsWakeTimer = null;
    }, 2400);
  }

  function toggleFullscreen(forceFocus) {
    const isFocus = document.body.classList.contains('fullscreen-stage');
    const nextFocus = typeof forceFocus === 'boolean' ? forceFocus : !isFocus;
    document.body.classList.toggle('fullscreen-stage', nextFocus);
    el('fullscreenControls')?.classList.toggle('is-hidden', !nextFocus);
    setSlotIcon('fullscreenIconSlot', nextFocus ? 'minimize-2' : 'maximize-2', 'w-4 h-4');

    if (nextFocus) {
      wakeFullscreenControls();
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } else {
      if (fsWakeTimer) {
        clearTimeout(fsWakeTimer);
        fsWakeTimer = null;
      }
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    }
    setTimeout(() => FxMod.resize(el('stageFrame')), 60);
  }

  /* =========================================================================
     CLASS STARS, STREAK RULES & CLASSROOM TIMER
     ========================================================================= */
  function formatStarDuration(sec) {
    const s = Math.max(0, Math.round(Number(sec) || 0));
    if (s < 60) return `${s}s`;
    const m = Math.floor(s / 60);
    const r = s % 60;
    return r === 0 ? `${m}m` : `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function flashStageStarEvent(label, kind = 'earn') {
    const hud = el('stageStarHud');
    const tag = el('stageStarEventTag');
    if (tag) {
      tag.textContent = label;
      tag.className = `star-event-tag ${kind === 'break' ? 'kind-break' : 'kind-earn'}`;
      tag.classList.remove('is-hidden');
    }
    if (hud) {
      hud.classList.remove('star-hud-earn', 'star-hud-break');
      void hud.offsetWidth;
      hud.classList.add(kind === 'break' ? 'star-hud-break' : 'star-hud-earn');
    }
    if (starEventTimer) clearTimeout(starEventTimer);
    starEventTimer = setTimeout(() => {
      tag?.classList.add('is-hidden');
      hud?.classList.remove('star-hud-earn', 'star-hud-break');
      starEventTimer = null;
    }, 1700);
  }

  function renderStageStarProgress(isMonitoring, isNoisyPause = false) {
    const fill = el('stageStarProgressFill');
    const nextTxt = el('stageStarNextText');
    if (!fill || !nextTxt) return;

    if (state.mode === 'quiet' || (state.mode === 'gauge' && state.gaugeSubMode === 'quiet')) {
      const elapsed = state.mode === 'gauge' ? state.gaugeQuietStreakSec : state.quietStreakSec;
      const interval = Math.max(5, Number(state.starIntervalSec) || 15);
      const pct = Math.max(0, Math.min(100, (elapsed / interval) * 100));
      const rem = Math.max(1, Math.ceil(interval - elapsed));
      fill.style.width = `${pct.toFixed(1)}%`;
      nextTxt.textContent = !isMonitoring
        ? 'Start Mic'
        : (isNoisyPause && state.starBreakMode === 'pause')
          ? 'Paused (Loud)'
          : `Next ★ in ${formatStarDuration(rem)}`;
    } else if (state.mode === 'loud') {
      const pct = state.targetSpeechSec > 0
        ? (state.activeSpeechSec / Math.max(1, state.targetSpeechSec)) * 100
        : (100 - (state.bossHp / Math.max(1, state.bossMaxHp)) * 100);
      fill.style.width = `${Math.max(0, Math.min(100, pct)).toFixed(1)}%`;
      nextTxt.textContent = 'Defeat Boss = +1 ★';
    } else if (state.mode === 'gauge' && state.gaugeSubMode === 'projection') {
      const pct = (state.activeSpeechSec / Math.max(1, state.targetSpeechSec)) * 100;
      fill.style.width = `${Math.max(0, Math.min(100, pct)).toFixed(1)}%`;
      nextTxt.textContent = 'Speech Goal = +1 ★';
    } else {
      fill.style.width = '0%';
      nextTxt.textContent = 'Quiet Lab Monitor';
    }
  }

  function updateStarUI() {
    const txt = `${state.stars} / ${state.starGoal}`;
    const hTxt = el('headerStarText');
    const dTxt = el('drawerStarReadout');
    const sTxt = el('stageStarCount');
    if (hTxt) hTxt.textContent = txt;
    if (dTxt) dTxt.textContent = txt;
    if (sTxt) sTxt.textContent = txt;

    const stageHud = el('stageStarHud');
    if (stageHud) {
      stageHud.classList.toggle('is-hidden', !state.showStageStars);
    }

    const ruleBadge = el('stageStarRuleBadge');
    if (ruleBadge) {
      if (state.starBreakMode === 'pause') {
        ruleBadge.textContent = 'Paused';
        ruleBadge.className = 'star-rule-pill rule-safe';
      } else if (state.starBreakMode === 'lose-star') {
        ruleBadge.textContent = '-1★ Risk';
        ruleBadge.className = 'star-rule-pill rule-danger';
      } else {
        ruleBadge.textContent = 'Strict';
        ruleBadge.className = 'star-rule-pill';
      }
    }

    const durStr = formatStarDuration(state.starIntervalSec);
    if (el('stageStarIntervalPill')) el('stageStarIntervalPill').textContent = `${durStr} / ★`;
    if (el('drawerStarIntervalReadout')) el('drawerStarIntervalReadout').textContent = durStr;
    if (el('inputStarSec')) el('inputStarSec').value = String(state.starIntervalSec);

    document.querySelectorAll('[data-starsec]').forEach((btn) => {
      const val = parseInt(btn.getAttribute('data-starsec'), 10);
      btn.classList.toggle('kk-solid-blue', val === state.starIntervalSec);
    });

    const iconsEl = el('stageStarIcons');
    if (iconsEl) {
      const slotCount = state.starGoal <= 10 ? state.starGoal : 10;
      const filledCount = state.starGoal <= 10
        ? Math.min(slotCount, state.stars)
        : state.stars >= state.starGoal
          ? 10
          : state.stars > 0
            ? Math.max(1, Math.min(9, Math.round((state.stars / state.starGoal) * 10)))
            : 0;
      const sig = `${slotCount}:${filledCount}`;
      if (sig !== lastRenderedStarSig) {
        lastRenderedStarSig = sig;
        let markup = '';
        for (let i = 0; i < slotCount; i++) {
          markup += `<span class="stage-star-slot ${i < filledCount ? 'filled' : ''}"><i data-lucide="star" class="w-4 h-4"></i></span>`;
        }
        iconsEl.innerHTML = markup;
        renderIcons(iconsEl);
      }
    }
  }

  function handleSilenceFailure(now = performance.now(), hardFail = false) {
    if (state.starBreakMode === 'pause') return false;

    const activeKey = state.mode === 'gauge' ? 'gaugeQuietStreakSec' : 'quietStreakSec';
    const hadProgress = state[activeKey] >= 0.4;
    state[activeKey] = 0;

    if (state.starBreakMode === 'reset-streak') {
      if (hadProgress || hardFail) {
        flashStageStarEvent('STREAK BROKEN!', 'break');
        FxMod.spawnStarBreak();
        AudioMod.playSfx('starBreak', state.sfxEnabled, state.sfxVolume);
      }
      return true;
    }

    if (state.starBreakMode === 'lose-star') {
      if (hardFail && state.stars > 0 && now - state.lastStarLossTime >= 3500) {
        state.stars = Math.max(0, state.stars - 1);
        state.lastStarLossTime = now;
        updateStarUI();
        persist();
        flashStageStarEvent('-1 ★ BROKEN!', 'break');
        FxMod.spawnStarBreak();
        AudioMod.playSfx('starBreak', state.sfxEnabled, state.sfxVolume);
        showToast('Silence broken! -1 Class Star', 'warning');
      } else if (hadProgress || hardFail) {
        flashStageStarEvent('STREAK BROKEN!', 'break');
        FxMod.spawnStarBreak();
        AudioMod.playSfx('starBreak', state.sfxEnabled, state.sfxVolume);
      }
      return true;
    }
    return false;
  }

  function setStarInterval(seconds, shouldSave = true) {
    const parsed = Number(seconds);
    const next = Number.isFinite(parsed) ? Math.max(5, Math.min(600, Math.round(parsed))) : 15;
    state.starIntervalSec = next;
    state.quietStreakSec = Math.min(state.quietStreakSec, Math.max(0, next - 1));
    state.gaugeQuietStreakSec = Math.min(state.gaugeQuietStreakSec, Math.max(0, next - 1));
    updateStarUI();
    if (shouldSave) {
      persist();
      showToast(`Time per star set to ${formatStarDuration(next)}`, 'info');
    }
  }

  function setStarBreakMode(mode, shouldSave = true) {
    if (!Config.STAR_BREAK_MODES[mode]) mode = 'reset-streak';
    state.starBreakMode = mode;
    if (el('selectStarBreakMode')) el('selectStarBreakMode').value = mode;
    updateStarUI();
    if (shouldSave) {
      persist();
      showToast(`Noise rule: ${Config.STAR_BREAK_MODES[mode]}`, 'info');
    }
  }

  function setShowStageStars(show, shouldSave = true) {
    state.showStageStars = Boolean(show);
    if (el('chkShowStageStars')) el('chkShowStageStars').checked = state.showStageStars;
    updateStarUI();
    if (shouldSave) persist();
  }

  function addClassStars(delta) {
    const prev = state.stars;
    state.stars = Math.max(0, state.stars + delta);
    updateStarUI();
    persist();
    if (delta > 0 && prev < state.starGoal && state.stars >= state.starGoal) {
      AudioMod.playSfx('victory', state.sfxEnabled, state.sfxVolume);
      FxMod.spawnConfetti(110);
      flashStageStarEvent('GOAL REACHED! ★', 'earn');
      const rTxt = el('rewardText');
      if (rTxt) rTxt.textContent = `Amazing job, class! You reached ${state.starGoal} stars!`;
      openModal('modalReward');
    } else if (delta > 0) {
      AudioMod.playSfx('star', state.sfxEnabled, state.sfxVolume);
      FxMod.spawnStarBurst();
      flashStageStarEvent(`+${delta} ★`, 'earn');
    } else if (delta < 0) {
      flashStageStarEvent(`${delta} ★`, 'break');
    }
  }

  function setStarGoal(goal) {
    state.starGoal = Number(goal) || 10;
    updateStarUI();
    persist();
    showToast(`Star goal set to ${state.starGoal}`, 'info');
  }

  function confirmResetStars() {
    state.stars = 0;
    state.quietStreakSec = 0;
    state.gaugeQuietStreakSec = 0;
    updateStarUI();
    persist();
    closeModal('modalResetStars');
    showToast('Class stars reset', 'info');
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = String(Math.floor(s / 60)).padStart(2, '0');
    const r = String(s % 60).padStart(2, '0');
    return `${m}:${r}`;
  }

  function updateTimerUI() {
    const str = formatTime(state.timerSec);
    const hTimer = el('headerTimerText');
    const dTimer = el('drawerTimerReadout');
    const pill = el('btnTimerPill');
    if (hTimer) hTimer.textContent = str;
    if (dTimer) dTimer.textContent = str;
    if (pill) pill.classList.toggle('running', state.timerRunning);
  }

  function setTimerPreset(seconds) {
    const parsed = Number(seconds);
    const safeSeconds = Number.isFinite(parsed) ? parsed : 180;
    state.timerInitialSec = Math.max(5, Math.min(5999, Math.round(safeSeconds)));
    state.timerSec = state.timerMode === 'countdown' ? state.timerInitialSec : 0;
    state.timerRunning = false;
    const minIn = el('inputTimerMin');
    const secIn = el('inputTimerSec');
    if (minIn) minIn.value = String(Math.floor(state.timerInitialSec / 60));
    if (secIn) secIn.value = String(state.timerInitialSec % 60);
    updateTimerUI();
    persist();
  }

  function applyCustomTimer() {
    const parsedMin = parseInt(el('inputTimerMin')?.value || '0', 10);
    const parsedSec = parseInt(el('inputTimerSec')?.value || '0', 10);
    const m = Number.isFinite(parsedMin) ? Math.max(0, Math.min(99, parsedMin)) : 0;
    const s = Number.isFinite(parsedSec) ? Math.max(0, Math.min(59, parsedSec)) : 0;
    const total = m * 60 + s;
    setTimerPreset(total);
    showToast(`Timer set to ${formatTime(state.timerInitialSec)}`, 'info');
  }

  function toggleTimerMode() {
    state.timerMode = state.timerMode === 'countdown' ? 'stopwatch' : 'countdown';
    const btn = el('btnTimerModeToggle');
    if (btn) btn.textContent = state.timerMode === 'countdown' ? 'Mode: Countdown' : 'Mode: Stopwatch';
    resetTimer();
    persist();
  }

  function toggleTimerQuick() {
    state.timerRunning = !state.timerRunning;
    updateTimerUI();
  }

  function resetTimer() {
    state.timerRunning = false;
    state.timerSec = state.timerMode === 'countdown' ? state.timerInitialSec : 0;
    updateTimerUI();
  }

  /* =========================================================================
     60FPS STATE MACHINE STEPPER & LOOP
     ========================================================================= */
  function stepSimulation(dt, now, mockVolOverride = null) {
    // 1. Timer Tick
    if (state.timerRunning) {
      if (state.timerMode === 'countdown') {
        state.timerSec -= dt;
        if (state.timerSec <= 0) {
          state.timerSec = 0;
          state.timerRunning = false;
          triggerAttentionBell();
          if (state.timerCelebrate) {
            if (state.micActive) stopMic();
            FxMod.spawnConfetti(80);
            showToast('Time is up! Great work!', 'success');
          }
        }
      } else {
        state.timerSec += dt;
      }
      updateTimerUI();
    }

    // 2. SFX Guard Badge
    const guardBadge = el('sfxGuardBadge');
    if (guardBadge) guardBadge.classList.toggle('is-hidden', !AudioMod.isMicGuarded(now));

    // 3. Volume Read & Smoothing
    let vol;
    if (typeof mockVolOverride === 'number') {
      state.rawVol = mockVolOverride;
      state.smoothVol = mockVolOverride;
      vol = mockVolOverride;
    } else {
      const micVol = AudioMod.readMicVolume(state.micGain);
      const testVol = state.testMode
        ? (state.holdShout ? 96 : parseFloat(el('sliderTestVol')?.value || '0'))
        : 0;
      state.rawVol = Math.max(micVol, testVol);
      const alpha = state.smoothingLevel === 1 ? 0.42 : state.smoothingLevel === 2 ? 0.22 : 0.11;
      state.smoothVol += (state.rawVol - state.smoothVol) * alpha;
      vol = state.smoothVol;
    }

    // 4. Sound Meter Update
    const fill = el('meterFill');
    const readout = el('meterReadout');
    const isProjMeter = state.mode === 'loud' || (state.mode === 'gauge' && state.gaugeSubMode === 'projection');
    const getMeterColor = () => {
      if (state.mode === 'gauge' && state.gaugeSubMode === 'projection') {
        return vol >= state.threshold ? 'var(--status-safe)' : 'var(--color-blue)';
      }
      if (state.mode === 'loud') {
        return vol >= state.threshold ? 'var(--status-warn)' : 'var(--color-blue)';
      }
      if (vol >= state.threshold) return 'var(--status-danger)';
      if (vol >= state.threshold * 0.68) return 'var(--status-warn)';
      return 'var(--status-safe)';
    };
    const meterBg = getMeterColor();
    if (fill) {
      fill.style.width = `${Math.min(100, vol)}%`;
      fill.style.background = meterBg;
    }
    const fullscreenFill = el('fullscreenMeterFill');
    if (fullscreenFill) {
      fullscreenFill.style.width = `${Math.min(100, vol)}%`;
      fullscreenFill.style.background = meterBg;
    }
    void isProjMeter;
    const meterReadout = `${Math.round(vol)} / 100`;
    if (readout) readout.textContent = meterReadout;
    const fullscreenReadout = el('fullscreenMeterReadout');
    if (fullscreenReadout) fullscreenReadout.textContent = meterReadout;

    // 5. Mode State Machines
    const isMicOn = Boolean(state.micActive);
    const timeSec = now * 0.001;

    if (state.mode === 'quiet') {
      const starInterval = Math.max(5, Number(state.starIntervalSec) || 15);
      let isQuietPausedByNoise = false;

      if (state.quietState !== 'awake') {
        const danger = state.threshold;
        const warn = state.threshold * 0.68;

        if (vol >= danger) {
          isQuietPausedByNoise = true;
          const excess = (vol - danger) / Math.max(10, 100 - danger);
          state.wakeUpMeter = Math.min(100, state.wakeUpMeter + (40 + excess * 65) * dt);
          state.quietState = 'stirring';
          if (Math.random() < 0.25) FxMod.spawnParticle('sweat');
          state.starNoiseAcc += dt;
          if (state.starNoiseAcc >= 0.55) {
            state.starNoiseAcc = 0;
            handleSilenceFailure(now, false);
          }
        } else if (vol >= warn) {
          isQuietPausedByNoise = true;
          state.starNoiseAcc = 0;
          state.wakeUpMeter = Math.min(100, state.wakeUpMeter + 10 * dt);
          state.quietState = 'stirring';
          if (Math.random() < 0.1) FxMod.spawnParticle('sweat');
        } else {
          state.starNoiseAcc = 0;
          state.wakeUpMeter = Math.max(0, state.wakeUpMeter - 24 * dt);
          if (state.wakeUpMeter < 10) state.quietState = 'sleeping';
        }

        if (state.wakeUpMeter >= 100) {
          triggerBeastWakeUp(now);
        } else if (state.quietState === 'sleeping') {
          if (isMicOn) {
            state.quietStreakSec += dt;
            if (state.quietStreakSec >= starInterval) {
              state.quietStreakSec = 0;
              addClassStars(1);
              FxMod.spawnConfetti(28);
              showToast('Quiet Streak! +1 Class Star', 'success');
            }
          }
          zzzAcc += dt;
          if (zzzAcc > 1.1) {
            zzzAcc = 0;
            FxMod.spawnParticle('zzz');
          }
          el('stampShhh')?.classList.add('is-hidden');
          setBanner('ZZZ... DEEP SLEEP', 'var(--status-safe)', 'var(--status-safe-ink)');
        } else {
          el('stampShhh')?.classList.remove('is-hidden');
          setBanner('SHHH! STIRRING...', 'var(--status-warn)', 'var(--status-warn-ink)');
        }
      } else {
        isQuietPausedByNoise = true;
        if (state.autoCalm) {
          if (vol < state.threshold * 0.5) {
            state.awakeQuietSec += dt;
            if (state.awakeQuietSec >= 3.5) putBackToSleep(true);
          } else {
            state.awakeQuietSec = 0;
          }
        }
      }

      if (activeBeastSvg && !document.hidden) {
        const isCalmSleep = state.quietState === 'sleeping' && state.wakeUpMeter < 2;
        if (!isCalmSleep || (now - lastBeastRigMs) >= 41.6) {
          lastBeastRigMs = now;
          ArtMod.updateBeastRig(activeBeastSvg, {
            character: state.character,
            time: timeSec,
            vol,
            threshold: state.threshold,
            quietState: state.quietState,
            wakeUpMeter: state.wakeUpMeter
          });
        }
      }

      const wakeFill = el('wakeUpFill');
      const streakReadout = el('quietStreakReadout');
      if (wakeFill) wakeFill.style.width = `${Math.round(state.wakeUpMeter)}%`;
      if (streakReadout) {
        streakReadout.textContent = !isMicOn
          ? 'Start Mic'
          : (isQuietPausedByNoise && state.starBreakMode === 'pause')
            ? 'Paused'
            : `★ in ${formatStarDuration(Math.max(1, Math.ceil(starInterval - state.quietStreakSec)))}`;
      }
      renderStageStarProgress(isMicOn, isQuietPausedByNoise);
    } else if (state.mode === 'loud') {
      const lvl = Config.BOSS_LEVELS[state.loudLevelIdx];
      if (!state.bossDefeated && lvl) {
        if (state.targetSpeechSec > 0) {
          // Long-Duration Speech Battle Pacing (1-5 Min)
          if (vol >= state.threshold) {
            state.speechGraceSec = 0.35;
          } else {
            state.speechGraceSec = Math.max(0, state.speechGraceSec - dt);
          }

          if (state.speechGraceSec > 0) {
            const excess = Math.max(0, Math.min(1, (vol - state.threshold) / Math.max(10, 100 - state.threshold)));
            const paceMult = vol >= state.threshold ? (1 + Math.min(0.12, excess * 0.12)) : 1.0;
            state.activeSpeechSec = Math.min(state.targetSpeechSec, state.activeSpeechSec + dt * paceMult);
            state.bossHp = Math.max(0, state.bossMaxHp * (1 - state.activeSpeechSec / state.targetSpeechSec));
            state.isAttacking = true;
            state.isRegenerating = false;
            state.lastAttackTime = now;
            state.bossHitFlash = 0.85;

            const isCrit = excess > 0.6;
            el('stampCrit')?.classList.toggle('is-hidden', !isCrit);

            if (now - state.lastHitSfxTime >= 420) {
              AudioMod.playSfx('battleHit', state.sfxEnabled, state.sfxVolume, { isCrit });
              state.lastHitSfxTime = now;
            }
            if (now - state.lastDmgNumTime >= 360) {
              const approxDmg = Math.max(1, Math.round((state.bossMaxHp / state.targetSpeechSec) * 0.36 * paceMult));
              FxMod.spawnDamageNumber(approxDmg, isCrit);
              state.lastDmgNumTime = now;
            }

            const hpPct = (state.bossHp / state.bossMaxHp) * 100;
            const phase = hpPct <= 33 ? 2 : hpPct <= 66 ? 1 : 0;
            if (phase > state.lastBossPhase) {
              state.lastBossPhase = phase;
              triggerStageShake();
            }

            setBanner(
              `SPEECH ATTACK — ${formatTime(state.activeSpeechSec)} / ${formatTime(state.targetSpeechSec)}`,
              'var(--color-orange)',
              'var(--on-orange)'
            );

            if (state.bossHp <= 0 || state.activeSpeechSec >= state.targetSpeechSec) {
              triggerBossDefeat();
            }
          } else {
            // Natural breathing pauses DO NOT regenerate boss HP in speech endurance mode
            state.isAttacking = false;
            state.isRegenerating = false;
            el('stampCrit')?.classList.add('is-hidden');
            setBanner(
              `PAUSED — SPEAK ABOVE ${state.threshold} (${formatTime(state.activeSpeechSec)} / ${formatTime(state.targetSpeechSec)})`,
              'var(--color-blue)',
              'var(--on-blue)'
            );
          }
        } else if (vol >= state.threshold) {
          // Arcade Burst (~8s)
          const excess = Math.min(1, (vol - state.threshold) / Math.max(10, 100 - state.threshold));
          const dps = lvl.dpsBase + excess * lvl.dpsBonus;
          state.bossHp = Math.max(0, state.bossHp - dps * dt);
          state.isAttacking = true;
          state.isRegenerating = false;
          state.lastAttackTime = now;
          state.bossHitFlash = 1;

          const isCrit = excess > 0.55;
          el('stampCrit')?.classList.toggle('is-hidden', !isCrit);

          if (now - state.lastHitSfxTime >= 280) {
            AudioMod.playSfx('battleHit', state.sfxEnabled, state.sfxVolume, { isCrit });
            state.lastHitSfxTime = now;
          }
          if (now - state.lastDmgNumTime >= 220) {
            FxMod.spawnDamageNumber(Math.max(1, Math.round(dps * 0.25)), isCrit);
            state.lastDmgNumTime = now;
          }

          const hpPct = (state.bossHp / state.bossMaxHp) * 100;
          const phase = hpPct <= 33 ? 2 : hpPct <= 66 ? 1 : 0;
          if (phase > state.lastBossPhase) {
            state.lastBossPhase = phase;
            triggerStageShake();
          }

          setBanner(isCrit ? 'MEGA SONIC ROAR!!' : `ATTACKING! KEEP ABOVE ${state.threshold}!`, 'var(--color-orange)', 'var(--on-orange)');

          if (state.bossHp <= 0) {
            triggerBossDefeat();
          }
        } else {
          state.isAttacking = false;
          el('stampCrit')?.classList.add('is-hidden');

          if (now - state.lastAttackTime > 1500 && state.bossHp < state.bossMaxHp) {
            state.isRegenerating = true;
            state.bossHp = Math.min(state.bossMaxHp, state.bossHp + lvl.regenRate * dt);
            state.bossDisplayTrailHp = Math.max(state.bossDisplayTrailHp, state.bossHp);
          } else {
            state.isRegenerating = false;
          }
          setBanner(`BOSS ${lvl.level}: ROAR ABOVE ${state.threshold} TO ATTACK!`, 'var(--color-blue)', 'var(--on-blue)');
        }
      }

      if (state.bossDisplayTrailHp > state.bossHp) {
        state.bossDisplayTrailHp = Math.max(state.bossHp, state.bossDisplayTrailHp - state.bossMaxHp * 0.38 * dt);
      } else {
        state.bossDisplayTrailHp = state.bossHp;
      }
      state.bossHitFlash = Math.max(0, state.bossHitFlash - dt * 5.2);

      if (lvl) updateBossHudUI(lvl);

      if (activeBossSvg && lvl) {
        ArtMod.updateBossRig(activeBossSvg, {
          archetype: lvl.archetype,
          variant: lvl.variant,
          time: timeSec,
          vol,
          hpPct: (state.bossHp / state.bossMaxHp) * 100,
          isAttacking: state.isAttacking,
          isRegenerating: state.isRegenerating,
          isDefeated: state.bossDefeated,
          hitFlash: state.bossHitFlash
        });
      }
    } else if (state.mode === 'gauge') {
      state.gaugePeakVol = Math.max(state.gaugePeakVol, Math.round(vol));
      if (el('gaugePeakReadout')) el('gaugePeakReadout').textContent = String(state.gaugePeakVol);

      if (state.gaugeSubMode === 'projection') {
        if (!state.gaugeComplete) {
          if (vol >= state.threshold) {
            state.speechGraceSec = 0.35;
          } else {
            state.speechGraceSec = Math.max(0, state.speechGraceSec - dt);
          }

          if (state.speechGraceSec > 0) {
            state.activeSpeechSec = Math.min(state.targetSpeechSec, state.activeSpeechSec + dt);
            setBanner(
              `PROJECTING — ${formatTime(state.activeSpeechSec)} / ${formatTime(state.targetSpeechSec)}`,
              'var(--status-safe)',
              'var(--status-safe-ink)'
            );
          } else {
            setBanner(
              `SPEAK ABOVE ${state.threshold} — ${formatTime(state.activeSpeechSec)} / ${formatTime(state.targetSpeechSec)}`,
              'var(--color-blue)',
              'var(--on-blue)'
            );
          }

          const pct = (state.activeSpeechSec / Math.max(1, state.targetSpeechSec)) * 100;
          if (el('dockGaugeFill')) el('dockGaugeFill').style.width = `${Math.min(100, pct).toFixed(1)}%`;
          const timeStr = `${formatTime(state.activeSpeechSec)} / ${formatTime(state.targetSpeechSec)}`;
          if (el('dockGaugeReadout')) el('dockGaugeReadout').textContent = timeStr;
          if (el('gaugeStatValue')) el('gaugeStatValue').textContent = timeStr;

          if (state.activeSpeechSec >= state.targetSpeechSec) {
            triggerGaugeVictory();
          }
        }
      } else {
        // Teenager-friendly Quiet Study Limit mode (Zero comic stamps)
        const starInterval = Math.max(5, Number(state.starIntervalSec) || 15);
        const danger = state.threshold;
        const warn = state.threshold * 0.68;
        let isGaugeNoisy = false;

        if (vol >= danger) {
          isGaugeNoisy = true;
          if (!state.gaugeOverLimitActive) {
            state.gaugeOverLimitActive = true;
            state.gaugeOverLimitCount++;
          }
          state.starNoiseAcc += dt;
          if (state.starNoiseAcc >= 0.55) {
            state.starNoiseAcc = 0;
            handleSilenceFailure(now, true);
          }
          setBanner('OVER NOISE LIMIT — LOWER VOICE', 'var(--status-danger)', 'var(--status-danger-ink)');
          if (state.bouncyAlert !== 'off' && now - state.lastBouncyAlertTime > 2400) {
            AudioMod.playSfx(state.bouncyAlert, state.sfxEnabled, state.sfxVolume);
            state.lastBouncyAlertTime = now;
          }
        } else if (vol >= warn) {
          isGaugeNoisy = true;
          state.starNoiseAcc = 0;
          state.gaugeOverLimitActive = false;
          setBanner('APPROACHING LIMIT', 'var(--status-warn)', 'var(--status-warn-ink)');
        } else {
          state.starNoiseAcc = 0;
          state.gaugeOverLimitActive = false;
          if (isMicOn) {
            state.gaugeQuietStreakSec += dt;
            if (state.gaugeQuietStreakSec >= starInterval) {
              state.gaugeQuietStreakSec = 0;
              addClassStars(1);
              showToast('Quiet Focus Streak! +1 Class Star', 'success');
            }
          }
          setBanner('QUIET ZONE — ON TARGET', 'var(--status-safe)', 'var(--status-safe-ink)');
        }

        const streakPct = (state.gaugeQuietStreakSec / starInterval) * 100;
        if (el('dockGaugeFill')) el('dockGaugeFill').style.width = `${Math.min(100, streakPct).toFixed(1)}%`;
        if (el('dockGaugeReadout')) {
          el('dockGaugeReadout').textContent = !isMicOn
            ? 'Start Mic'
            : (isGaugeNoisy && state.starBreakMode === 'pause')
              ? 'Paused'
              : `★ in ${formatStarDuration(Math.max(1, Math.ceil(starInterval - state.gaugeQuietStreakSec)))}`;
        }
        if (el('gaugeStatValue')) el('gaugeStatValue').textContent = String(state.gaugeOverLimitCount);
        renderStageStarProgress(isMicOn, isGaugeNoisy);
      }
      if (state.gaugeSubMode === 'projection') {
        renderStageStarProgress(isMicOn, false);
      }
    } else if (state.mode === 'bouncy') {
      const tooLoud = vol >= state.threshold;
      el('stampShhh')?.classList.toggle('is-hidden', !tooLoud);
      if (tooLoud) {
        setBanner('TOO LOUD! SHHH!', 'var(--status-danger)', 'var(--status-danger-ink)');
        if (state.bouncyAlert !== 'off' && now - state.lastBouncyAlertTime > 2200) {
          AudioMod.playSfx(state.bouncyAlert, state.sfxEnabled, state.sfxVolume);
          state.lastBouncyAlertTime = now;
        }
      } else {
        setBanner('QUIET ZONE — NICE WORK!', 'var(--status-safe)', 'var(--status-safe-ink)');
      }
      renderStageStarProgress(isMicOn, false);
    }

    if (state.mode === 'loud') {
      renderStageStarProgress(isMicOn, false);
    }

    // 6. Render HiDPI Canvas Frame (skip when tab is hidden)
    if (!document.hidden) {
      const isFullscreen = document.body.classList.contains('fullscreen-stage');
      const spectrumBands = state.mode === 'gauge' ? AudioMod.readFrequencyBands(24, state.micGain) : null;
      FxMod.renderFrame({
        mode: state.mode,
        character: state.character,
        bouncyTheme: state.bouncyTheme,
        vol,
        threshold: state.threshold,
        isAttacking: state.isAttacking,
        isFullscreen,
        gaugeSubMode: state.gaugeSubMode,
        activeSpeechSec: state.activeSpeechSec,
        targetSpeechSec: state.targetSpeechSec,
        spectrumBands,
        dt,
        now
      });
    }
  }

  function mainLoop(now) {
    const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    stepSimulation(dt, now);
    rafId = global.requestAnimationFrame(mainLoop);
  }

  /* =========================================================================
     DOM EVENT BINDINGS
     ========================================================================= */
  function bindEvents() {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) lastTime = performance.now();
    });
    el('tabQuiet')?.addEventListener('click', () => setMode('quiet'));
    el('tabLoud')?.addEventListener('click', () => setMode('loud'));
    el('tabGauge')?.addEventListener('click', () => setMode('gauge'));
    el('tabBouncy')?.addEventListener('click', () => setMode('bouncy'));

    el('btnTimerPill')?.addEventListener('click', toggleTimerQuick);
    el('btnAddStarQuick')?.addEventListener('click', () => addClassStars(1));
    el('btnFullscreen')?.addEventListener('click', () => toggleFullscreen());
    el('btnOpenDrawer')?.addEventListener('click', () => toggleDrawer(true));
    el('btnCloseDrawer')?.addEventListener('click', () => toggleDrawer(false));
    el('btnOpenHelp')?.addEventListener('click', () => openModal('modalHelp'));
    el('btnCloseHelp')?.addEventListener('click', () => closeModal('modalHelp'));

    // Fullscreen corner pill actions
    el('btnFsMic')?.addEventListener('click', toggleMic);
    el('btnFsBell')?.addEventListener('click', () => triggerAttentionBell());
    el('btnFsExit')?.addEventListener('click', () => toggleFullscreen(false));
    document.addEventListener('mousemove', wakeFullscreenControls, { passive: true });
    document.addEventListener('touchstart', wakeFullscreenControls, { passive: true });

    // Character, Battle Duration, Studio Gauge & Bouncy Switchers
    el('beastSwitcher')?.querySelectorAll('[data-beast]').forEach((btn) => {
      btn.addEventListener('click', () => setCharacter(btn.getAttribute('data-beast')));
    });
    el('gaugeControls')?.querySelectorAll('[data-gaugesub]').forEach((btn) => {
      btn.addEventListener('click', () => setGaugeSubMode(btn.getAttribute('data-gaugesub')));
    });
    el('gaugeDurationSelect')?.addEventListener('change', (e) => setGaugeDuration(e.target.value));
    el('bouncySwitcher')?.querySelectorAll('[data-btheme]').forEach((btn) => {
      btn.addEventListener('click', () => setBouncyTheme(btn.getAttribute('data-btheme')));
    });

    el('levelSelect')?.addEventListener('change', (e) => selectBossLevel(parseInt(e.target.value, 10)));
    el('battleDurationSelect')?.addEventListener('change', (e) => setBattleDuration(e.target.value));
    el('btnQuickRematch')?.addEventListener('click', replayBossLevel);
    el('btnQuickNextBoss')?.addEventListener('click', nextBossLevel);
    el('trafficPill')?.addEventListener('click', cycleVoicePreset);

    // Overlays
    el('btnPutBackToSleep')?.addEventListener('click', putBackToSleep);
    el('btnNextLevel')?.addEventListener('click', () => {
      if (state.mode === 'gauge') extendGaugeDuration(60);
      else nextBossLevel();
    });
    el('btnReplayLevel')?.addEventListener('click', () => {
      if (state.mode === 'gauge') resetGaugeSession();
      else replayBossLevel();
    });

    // Bottom Control Dock
    el('btnMic')?.addEventListener('click', toggleMic);
    el('btnBouncyAlert')?.addEventListener('click', cycleBouncyAlert);
    el('dockBouncyBox')?.querySelectorAll('[data-ballcount]').forEach((btn) => {
      btn.addEventListener('click', () => setBallCount(parseInt(btn.getAttribute('data-ballcount'), 10)));
    });
    el('btnDockBell')?.addEventListener('click', () => triggerAttentionBell());
    el('btnTestMode')?.addEventListener('click', toggleTestMode);
    el('btnDockReset')?.addEventListener('click', resetCurrentRound);

    const holdBtn = el('btnHoldShout');
    if (holdBtn) {
      holdBtn.addEventListener('mousedown', () => setHoldShout(true));
      holdBtn.addEventListener('mouseup', () => setHoldShout(false));
      holdBtn.addEventListener('mouseleave', () => setHoldShout(false));
      holdBtn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        setHoldShout(true);
      });
      holdBtn.addEventListener('touchend', () => setHoldShout(false));
      holdBtn.addEventListener('touchcancel', () => setHoldShout(false));
    }

    // Draggable Sound Meter
    [el('meterTrack'), el('fullscreenMeterTrack')].forEach((track) => {
      if (!track) return;
      let dragging = false;
      const updateFromClientX = (clientX) => {
        const rect = track.getBoundingClientRect();
        if (!rect.width) return;
        const pct = ((clientX - rect.left) / rect.width) * 100;
        setThreshold(pct);
      };
      track.addEventListener('mousedown', (e) => {
        dragging = true;
        updateFromClientX(e.clientX);
      });
      global.addEventListener('mousemove', (e) => {
        if (dragging) updateFromClientX(e.clientX);
      });
      global.addEventListener('mouseup', () => {
        dragging = false;
      });
      track.addEventListener('touchstart', (e) => {
        dragging = true;
        if (e.touches && e.touches[0]) updateFromClientX(e.touches[0].clientX);
      }, { passive: true });
      global.addEventListener('touchmove', (e) => {
        if (dragging && e.touches && e.touches[0]) updateFromClientX(e.touches[0].clientX);
      }, { passive: true });
      global.addEventListener('touchend', () => {
        dragging = false;
      });
    });

    // Backdrop dismiss
    el('drawerBackdrop')?.addEventListener('click', (e) => {
      if (e.target === el('drawerBackdrop')) toggleDrawer(false);
    });
    ['modalHelp', 'modalResetStars', 'modalReward'].forEach((id) => {
      el(id)?.addEventListener('click', (e) => {
        if (e.target === el(id)) closeModal(id);
      });
    });

    // Dedicated Attention Bell Settings (Separated Sound & VFX)
    el('chkBellSound')?.addEventListener('change', (e) => {
      state.bellSoundEnabled = e.target.checked;
      persist();
    });
    el('selectBellTone')?.addEventListener('change', (e) => {
      state.bellTone = e.target.value;
      persist();
    });
    el('sliderBellVol')?.addEventListener('input', (e) => setBellVolume(e.target.value));
    el('chkBellVfx')?.addEventListener('change', (e) => {
      state.bellVfxEnabled = e.target.checked;
      persist();
    });
    el('selectBellVfxStyle')?.addEventListener('change', (e) => {
      state.bellVfxStyle = e.target.value;
      persist();
    });
    el('btnTestBellNow')?.addEventListener('click', () => triggerAttentionBell());
    el('btnTestBellVfxOnly')?.addEventListener('click', triggerBellVfxOnly);

    // Drawer Voice Presets
    document.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => applyVoicePreset(btn.getAttribute('data-preset')));
    });

    // Audio & Mic Calibration
    el('micDeviceSelect')?.addEventListener('change', (e) => changeMicDevice(e.target.value));
    el('sliderGain')?.addEventListener('input', (e) => setMicGain(e.target.value));
    el('sliderThresh')?.addEventListener('input', (e) => setThreshold(e.target.value));
    el('sliderSmooth')?.addEventListener('input', (e) => setSmoothing(e.target.value));
    el('chkAutoCalm')?.addEventListener('change', (e) => {
      state.autoCalm = e.target.checked;
      persist();
    });
    el('chkSfx')?.addEventListener('change', (e) => {
      state.sfxEnabled = e.target.checked;
      persist();
    });
    el('sliderSfxVol')?.addEventListener('input', (e) => setSfxVolume(e.target.value));
    el('selectAlertSound')?.addEventListener('change', (e) => {
      state.alertSound = e.target.value;
      persist();
    });

    // Roar Battle Boss Setup
    el('chkAutoNextBoss')?.addEventListener('change', (e) => setAutoNextBoss(e.target.checked, true));
    el('inputAutoNextDelay')?.addEventListener('change', (e) => setAutoNextBossDelay(e.target.value, true));
    document.querySelectorAll('[data-battledur]').forEach((btn) => {
      btn.addEventListener('click', () => setBattleDuration(btn.getAttribute('data-battledur'), true));
    });
    document.querySelectorAll('[data-battlesec]').forEach((btn) => {
      btn.addEventListener('click', () => setBattleCustomTime(parseInt(btn.getAttribute('data-battlesec'), 10), true));
    });
    el('btnApplyBattleTime')?.addEventListener('click', () => {
      const parsedMin = parseInt(el('inputBattleMin')?.value || '0', 10);
      const parsedSec = parseInt(el('inputBattleSec')?.value || '0', 10);
      const m = Number.isFinite(parsedMin) ? Math.max(0, Math.min(60, parsedMin)) : 0;
      const s = Number.isFinite(parsedSec) ? Math.max(0, Math.min(59, parsedSec)) : 0;
      setBattleCustomTime(m * 60 + s, true);
    });

    // Timer
    document.querySelectorAll('[data-timerpreset]').forEach((btn) => {
      btn.addEventListener('click', () => setTimerPreset(parseInt(btn.getAttribute('data-timerpreset'), 10)));
    });
    el('btnApplyCustomTimer')?.addEventListener('click', applyCustomTimer);
    el('btnTimerModeToggle')?.addEventListener('click', toggleTimerMode);
    el('btnTimerStartPause')?.addEventListener('click', toggleTimerQuick);
    el('btnTimerReset')?.addEventListener('click', resetTimer);
    el('chkTimerCelebrate')?.addEventListener('change', (e) => {
      state.timerCelebrate = e.target.checked;
      persist();
    });

    // Class Stars & Streak Rules
    document.querySelectorAll('[data-stargoal]').forEach((btn) => {
      btn.addEventListener('click', () => setStarGoal(parseInt(btn.getAttribute('data-stargoal'), 10)));
    });
    document.querySelectorAll('[data-starsec]').forEach((btn) => {
      btn.addEventListener('click', () => setStarInterval(parseInt(btn.getAttribute('data-starsec'), 10)));
    });
    el('btnApplyStarSec')?.addEventListener('click', () => {
      const val = parseInt(el('inputStarSec')?.value || '15', 10);
      setStarInterval(val, true);
    });
    el('selectStarBreakMode')?.addEventListener('change', (e) => setStarBreakMode(e.target.value, true));
    el('chkShowStageStars')?.addEventListener('change', (e) => setShowStageStars(e.target.checked, true));
    el('btnStageStarAdd')?.addEventListener('click', () => addClassStars(1));
    el('btnDrawerStarAdd')?.addEventListener('click', () => addClassStars(1));
    el('btnDrawerStarSub')?.addEventListener('click', () => addClassStars(-1));
    el('btnDrawerStarReset')?.addEventListener('click', () => openModal('modalResetStars'));
    el('btnConfirmResetStars')?.addEventListener('click', confirmResetStars);
    el('btnCancelResetStars')?.addEventListener('click', () => closeModal('modalResetStars'));
    el('btnCloseReward')?.addEventListener('click', () => closeModal('modalReward'));

    // Teacher Soundboard
    document.querySelectorAll('[data-cue]').forEach((btn) => {
      btn.addEventListener('click', () => playClassroomCue(btn.getAttribute('data-cue')));
    });

    // Layered ESC & Keyboard Shortcuts
    global.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const modalIds = ['modalReward', 'modalResetStars', 'modalHelp'];
        for (const id of modalIds) {
          if (el(id) && !el(id).classList.contains('is-hidden')) {
            closeModal(id);
            return;
          }
        }
        if (el('drawerBackdrop') && !el('drawerBackdrop').classList.contains('is-hidden')) {
          toggleDrawer(false);
          return;
        }
        if (document.body.classList.contains('fullscreen-stage')) {
          toggleFullscreen(false);
          return;
        }
      }

      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        toggleMic();
      } else if (e.key === '1') {
        setMode('quiet');
      } else if (e.key === '2') {
        setMode('loud');
      } else if (e.key === '3') {
        setMode('gauge');
      } else if (e.key === '4') {
        setMode('bouncy');
      } else if (e.key.toLowerCase() === 'f') {
        toggleFullscreen();
      } else if (e.key.toLowerCase() === 'b') {
        triggerAttentionBell();
      } else if (e.key.toLowerCase() === 'r') {
        resetCurrentRound();
      } else if (e.key.toLowerCase() === 's') {
        const isOpen = el('drawerBackdrop') && !el('drawerBackdrop').classList.contains('is-hidden');
        toggleDrawer(!isOpen);
      }
    });

    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement && document.body.classList.contains('fullscreen-stage')) {
        toggleFullscreen(false);
      }
    });

    global.addEventListener('pagehide', stopMic);
    global.addEventListener('resize', () => FxMod.resize(el('stageFrame')));
  }

  function hydrateControlsFromState() {
    if (el('chkBellSound')) el('chkBellSound').checked = state.bellSoundEnabled;
    if (el('selectBellTone')) el('selectBellTone').value = state.bellTone;
    if (el('sliderBellVol')) el('sliderBellVol').value = String(Math.round(state.bellVolume * 100));
    setBellVolume(Math.round(state.bellVolume * 100), false);
    if (el('chkBellVfx')) el('chkBellVfx').checked = state.bellVfxEnabled;
    if (el('selectBellVfxStyle')) el('selectBellVfxStyle').value = state.bellVfxStyle;

    if (el('sliderGain')) el('sliderGain').value = String(Math.round(state.micGain * 100));
    if (el('lblGainVal')) el('lblGainVal').textContent = `${state.micGain.toFixed(1)}x`;
    if (el('sliderSmooth')) el('sliderSmooth').value = String(state.smoothingLevel);
    setSmoothing(state.smoothingLevel, false);
    if (el('sliderSfxVol')) el('sliderSfxVol').value = String(Math.round(state.sfxVolume * 100));
    setSfxVolume(Math.round(state.sfxVolume * 100), false);

    if (el('chkAutoCalm')) el('chkAutoCalm').checked = state.autoCalm;
    if (el('chkSfx')) el('chkSfx').checked = state.sfxEnabled;
    if (el('selectAlertSound')) el('selectAlertSound').value = state.alertSound;
    if (el('chkTimerCelebrate')) el('chkTimerCelebrate').checked = state.timerCelebrate;
    if (el('inputTimerMin')) el('inputTimerMin').value = String(Math.floor(state.timerInitialSec / 60));
    if (el('inputTimerSec')) el('inputTimerSec').value = String(state.timerInitialSec % 60);
    if (el('btnTimerModeToggle')) {
      el('btnTimerModeToggle').textContent = state.timerMode === 'countdown' ? 'Mode: Countdown' : 'Mode: Stopwatch';
    }

    syncBattleTimeUI();
    if (el('gaugeDurationSelect')) el('gaugeDurationSelect').value = String(state.gaugeDuration);
    if (el('selectStarBreakMode')) el('selectStarBreakMode').value = state.starBreakMode;
    if (el('chkShowStageStars')) el('chkShowStageStars').checked = state.showStageStars;
    setCharacter(state.character, false);
    setBouncyTheme(state.bouncyTheme, false);
    setBallCount(state.ballCount, false);
    const alertLabels = { shhh: 'Alert: Shhh!', beep: 'Alert: Beep', off: 'Alert: Off' };
    if (el('btnBouncyAlert')) el('btnBouncyAlert').textContent = alertLabels[state.bouncyAlert] || 'Alert: Shhh!';

    state.threshold = state.mode === 'loud' || (state.mode === 'gauge' && state.gaugeSubMode === 'projection')
      ? state.speechThreshold
      : state.quietThreshold;
    setThreshold(state.threshold, false);
    updateStarUI();
    renderStageStarProgress(false, false);
    updateTimerUI();
    updateMicButtonUI();
    setMode(state.mode, false);
  }

  /* =========================================================================
     INITIALIZATION
     ========================================================================= */
  async function init() {
    if (typeof global.requireAuth === 'function') {
      await global.requireAuth();
    }
    syncWebsiteTheme();
    document.body.classList.remove('opacity-0');

    FxMod.init(el('fxCanvas'), el('stageFrame'));
    initBossLevels();
    renderIcons();
    bindEvents();

    hydrateControlsFromState();

    // Hydrate cloud-synced settings if authenticated (non-sandbox)
    if (typeof global.loadProgress === 'function' && typeof global.isSandbox === 'function' && !global.isSandbox()) {
      try {
        const cloudRaw = await global.loadProgress('roar-snore');
        if (cloudRaw && typeof cloudRaw === 'object') {
          const cloudPrefs = Config.sanitizePrefs(cloudRaw);
          Object.assign(state, cloudPrefs);
          if (!state.timerRunning) {
            state.timerSec = state.timerMode === 'countdown' ? state.timerInitialSec : 0;
          }
          Config.savePrefs(state);
          hydrateControlsFromState();
        }
      } catch (e) {
        console.warn('Cloud settings load skipped:', e);
      }
    }

    lastTime = performance.now();
    if (!rafId) rafId = global.requestAnimationFrame(mainLoop);
  }

  document.addEventListener('DOMContentLoaded', init);

  global.RoarSnore = {
    state,
    setMode,
    setCharacter,
    loadBossLevel,
    setBattleDuration,
    setBattleCustomTime,
    setAutoNextBoss,
    setAutoNextBossDelay,
    setGaugeSubMode,
    setGaugeDuration,
    setStarInterval,
    setStarBreakMode,
    setShowStageStars,
    resetCurrentRound,
    triggerAttentionBell,
    triggerBellVfxOnly,
    toggleFullscreen,
    putBackToSleep,
    triggerBossDefeat,
    stepSimulation,
    setThreshold,
    addClassStars,
    toggleDrawer
  };
})(window);
