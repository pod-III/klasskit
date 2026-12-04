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
    mode: 'quiet', // 'quiet' | 'loud' | 'bouncy'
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

    // Roar Battle Boss State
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

    // Classroom Timer State
    timerRunning: false,
    timerSec: prefs.timerMode === 'countdown' ? prefs.timerInitialSec : 0,

    // Bouncy Alert Cooldown
    lastBouncyAlertTime: 0
  };

  let activeBeastSvg = null;
  let activeBossSvg = null;
  let bellVfxTimer = null;
  let fsWakeTimer = null;
  let rafId = null;
  let lastTime = performance.now();
  let zzzAcc = 0;

  function el(id) {
    return document.getElementById(id);
  }

  function persist() {
    Config.savePrefs(state);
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
      showToast('Bell Sound & VFX are both off in Tools', 'warning');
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
      showToast('Bell VFX previewed', 'info');
    } else if (playSound && playVfx) {
      showToast('Attention Bell rung!', 'info');
    } else if (playSound) {
      showToast('Bell sound rung (VFX off)', 'info');
    } else if (playVfx) {
      showToast('Bell VFX triggered (Sound off)', 'info');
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
    sf.classList.remove('stage-bg-dragon', 'stage-bg-lion', 'stage-bg-tiger', 'stage-bg-battle', 'stage-bg-bouncy');
    if (state.mode === 'bouncy') {
      sf.classList.add('stage-bg-bouncy');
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

    ['dragon', 'lion', 'tiger'].forEach((k) => {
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

  function updateBossHudUI(lvl) {
    if (!lvl) return;
    const hpPct = Math.max(0, Math.min(100, (state.bossHp / state.bossMaxHp) * 100));
    const trailPct = Math.max(hpPct, Math.min(100, (state.bossDisplayTrailHp / state.bossMaxHp) * 100));

    const levelTag = el('bossLevelTag');
    const nameLbl = el('bossNameLabel');
    const phaseBadge = el('bossPhaseBadge');
    const hpReadout = el('bossHpReadout');
    const hpFill = el('bossHpFill');
    const hpTrail = el('bossHpTrail');
    const dockFill = el('loudChargeFill');
    const dockPct = el('loudChargePct');

    if (levelTag) levelTag.textContent = `BOSS ${lvl.level}`;
    if (nameLbl) nameLbl.textContent = lvl.title;
    if (hpReadout) hpReadout.textContent = `${Math.ceil(state.bossHp)} / ${state.bossMaxHp} HP`;
    if (hpFill) hpFill.style.width = `${hpPct.toFixed(1)}%`;
    if (hpTrail) hpTrail.style.width = `${trailPct.toFixed(1)}%`;
    if (dockFill) dockFill.style.width = `${hpPct.toFixed(1)}%`;
    if (dockPct) dockPct.textContent = `${Math.ceil(hpPct)}%`;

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
        phaseBadge.textContent = 'Full Armor';
        phaseBadge.style.background = 'var(--bg-tertiary)';
        phaseBadge.style.color = 'var(--text-primary)';
      }
    }
  }

  function loadBossLevel(idx) {
    state.loudLevelIdx = Math.max(0, Math.min(Config.BOSS_LEVELS.length - 1, Number(idx) || 0));
    const lvl = Config.BOSS_LEVELS[state.loudLevelIdx];
    state.bossMaxHp = lvl.maxHp;
    state.bossHp = lvl.maxHp;
    state.bossDisplayTrailHp = lvl.maxHp;
    state.isAttacking = false;
    state.isRegenerating = false;
    state.bossDefeated = false;
    state.lastAttackTime = performance.now();
    state.bossHitFlash = 0;
    state.lastBossPhase = 0;

    const sel = el('levelSelect');
    if (sel) sel.value = String(state.loudLevelIdx);
    const vOverlay = el('overlayVictory');
    if (vOverlay) vOverlay.classList.add('is-hidden');
    const cStamp = el('stampCrit');
    if (cStamp) cStamp.classList.add('is-hidden');

    mountBoss(lvl);
    setThreshold(lvl.target, false);
    updateBossHudUI(lvl);
    setBanner(`BOSS ${lvl.level}: ROAR ABOVE ${lvl.target} TO ATTACK!`, 'var(--color-blue)', 'var(--on-blue)');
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
    const vTitle = el('victoryTitle');
    const vMsg = el('victoryMessage');
    const btnNext = el('btnNextLevel');
    const vOverlay = el('overlayVictory');

    if (vTitle) vTitle.textContent = isFinal ? 'All 10 Bosses Defeated!' : `${lvl.title} K.O.!`;
    if (vMsg) {
      vMsg.textContent = isFinal
        ? 'Unstoppable class roar! You conquered every boss monster! +1 Class Star!'
        : `Awesome sonic roar! +1 Class Star earned!`;
    }
    if (btnNext) btnNext.textContent = isFinal ? 'Play Again' : 'Next Boss →';
    if (vOverlay) vOverlay.classList.remove('is-hidden');

    setBanner('BOSS DEFEATED! K.O.!', 'var(--color-orange)', 'var(--on-orange)');
  }

  function setMode(mode) {
    if (!['quiet', 'loud', 'bouncy'].includes(mode)) mode = 'quiet';
    state.mode = mode;
    FxMod.clearParticles();

    ['quiet', 'loud', 'bouncy'].forEach((m) => {
      const tab = el(`tab${m[0].toUpperCase() + m.slice(1)}`);
      if (tab) tab.classList.toggle('active', m === mode);
    });

    const isQuiet = mode === 'quiet';
    const isLoud = mode === 'loud';
    const isBouncy = mode === 'bouncy';

    el('beastSwitcher')?.classList.toggle('is-hidden', !isQuiet);
    el('battleBossInfo')?.classList.toggle('is-hidden', !isLoud);
    el('bouncySwitcher')?.classList.toggle('is-hidden', !isBouncy);
    el('trafficPill')?.classList.toggle('is-hidden', isLoud);
    el('battleQuickActions')?.classList.toggle('is-hidden', !isLoud);
    el('bossHud')?.classList.toggle('is-hidden', !isLoud);

    el('beastStage')?.classList.toggle('is-hidden', !isQuiet);
    el('bossStage')?.classList.toggle('is-hidden', !isLoud);

    el('dockQuietBox')?.classList.toggle('is-hidden', !isQuiet);
    el('dockLoudBox')?.classList.toggle('is-hidden', !isLoud);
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
    } else if (isBouncy) {
      state.threshold = state.quietThreshold;
      FxMod.initBalls(state.ballCount);
      updateThresholdUI();
      setBanner('QUIET ZONE — NICE WORK!', 'var(--status-safe)', 'var(--status-safe-ink)');
    }
  }

  function putBackToSleep() {
    state.quietState = 'sleeping';
    state.wakeUpMeter = 0;
    state.quietStreakSec = 0;
    state.awakeQuietSec = 0;
    zzzAcc = 0;
    el('overlayAwake')?.classList.add('is-hidden');
    el('stampShhh')?.classList.add('is-hidden');
    el('stampRoar')?.classList.add('is-hidden');
    setBanner('ZZZ... DEEP SLEEP', 'var(--status-safe)', 'var(--status-safe-ink)');
    if (activeBeastSvg) {
      ArtMod.updateBeastRig(activeBeastSvg, {
        time: performance.now() * 0.001,
        vol: state.smoothVol,
        threshold: state.threshold,
        quietState: 'sleeping',
        wakeUpMeter: 0
      });
    }
  }

  function triggerBeastWakeUp() {
    state.quietState = 'awake';
    state.wakeUpMeter = 100;
    state.quietStreakSec = 0;
    state.awakeQuietSec = 0;
    FxMod.clearParticles();
    FxMod.spawnParticle('wakeWave');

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
    if (state.mode === 'quiet') putBackToSleep();
    else if (state.mode === 'loud') loadBossLevel(state.loudLevelIdx);
    else if (state.mode === 'bouncy') FxMod.initBalls(state.ballCount);
    showToast('Round reset', 'info');
  }

  /* =========================================================================
     CALIBRATION, DRAGGABLE METER, DRAWER, MODALS & FULLSCREEN
     ========================================================================= */
  function setThreshold(val, shouldSave = true) {
    const clamped = Math.max(10, Math.min(95, Math.round(Number(val))));
    state.threshold = clamped;
    if (state.mode !== 'loud' && shouldSave) {
      state.quietThreshold = clamped;
    }
    updateThresholdUI();
    if (shouldSave) persist();
  }

  function updateThresholdUI() {
    const handle = el('thresholdHandle');
    const fullscreenHandle = el('fullscreenThresholdHandle');
    const prefix = state.mode === 'loud' ? 'ROAR' : 'LIMIT';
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
     CLASS STARS & CLASSROOM TIMER
     ========================================================================= */
  function updateStarUI() {
    const txt = `${state.stars} / ${state.starGoal}`;
    const hTxt = el('headerStarText');
    const dTxt = el('drawerStarReadout');
    if (hTxt) hTxt.textContent = txt;
    if (dTxt) dTxt.textContent = txt;
  }

  function addClassStars(delta) {
    const prev = state.stars;
    state.stars = Math.max(0, state.stars + delta);
    updateStarUI();
    persist();
    if (delta > 0 && prev < state.starGoal && state.stars >= state.starGoal) {
      AudioMod.playSfx('victory', state.sfxEnabled, state.sfxVolume);
      FxMod.spawnConfetti(110);
      const rTxt = el('rewardText');
      if (rTxt) rTxt.textContent = `Amazing job, class! You reached ${state.starGoal} stars!`;
      openModal('modalReward');
    } else if (delta > 0) {
      AudioMod.playSfx('star', state.sfxEnabled, state.sfxVolume);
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
    if (fill) {
      fill.style.width = `${Math.min(100, vol)}%`;
      if (state.mode === 'loud') {
        fill.style.background = vol >= state.threshold ? 'var(--status-warn)' : 'var(--color-blue)';
      } else {
        if (vol >= state.threshold) fill.style.background = 'var(--status-danger)';
        else if (vol >= state.threshold * 0.68) fill.style.background = 'var(--status-warn)';
        else fill.style.background = 'var(--status-safe)';
      }
    }
    const fullscreenFill = el('fullscreenMeterFill');
    if (fullscreenFill) {
      fullscreenFill.style.width = `${Math.min(100, vol)}%`;
      if (state.mode === 'loud') {
        fullscreenFill.style.background = vol >= state.threshold ? 'var(--status-warn)' : 'var(--color-blue)';
      } else if (vol >= state.threshold) {
        fullscreenFill.style.background = 'var(--status-danger)';
      } else if (vol >= state.threshold * 0.68) {
        fullscreenFill.style.background = 'var(--status-warn)';
      } else {
        fullscreenFill.style.background = 'var(--status-safe)';
      }
    }
    const meterReadout = `${Math.round(vol)} / 100`;
    if (readout) readout.textContent = meterReadout;
    const fullscreenReadout = el('fullscreenMeterReadout');
    if (fullscreenReadout) fullscreenReadout.textContent = meterReadout;

    // 5. Mode State Machines
    const isMonitoring = state.micActive || state.testMode || typeof mockVolOverride === 'number';
    const timeSec = now * 0.001;

    if (state.mode === 'quiet') {
      if (state.quietState !== 'awake') {
        const danger = state.threshold;
        const warn = state.threshold * 0.68;

        if (vol >= danger) {
          const excess = (vol - danger) / Math.max(10, 100 - danger);
          state.wakeUpMeter = Math.min(100, state.wakeUpMeter + (40 + excess * 65) * dt);
          state.quietState = 'stirring';
          if (Math.random() < 0.25) FxMod.spawnParticle('sweat');
        } else if (vol >= warn) {
          state.wakeUpMeter = Math.min(100, state.wakeUpMeter + 10 * dt);
          state.quietState = 'stirring';
          if (Math.random() < 0.1) FxMod.spawnParticle('sweat');
        } else {
          state.wakeUpMeter = Math.max(0, state.wakeUpMeter - 24 * dt);
          if (state.wakeUpMeter < 10) state.quietState = 'sleeping';
        }

        if (state.wakeUpMeter >= 100) {
          triggerBeastWakeUp();
        } else if (state.quietState === 'sleeping') {
          if (isMonitoring) {
            state.quietStreakSec += dt;
            if (state.quietStreakSec >= 15) {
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
      } else if (state.autoCalm) {
        if (vol < state.threshold * 0.5) {
          state.awakeQuietSec += dt;
          if (state.awakeQuietSec >= 3.5) putBackToSleep();
        } else {
          state.awakeQuietSec = 0;
        }
      }

      if (activeBeastSvg) {
        ArtMod.updateBeastRig(activeBeastSvg, {
          time: timeSec,
          vol,
          threshold: state.threshold,
          quietState: state.quietState,
          wakeUpMeter: state.wakeUpMeter
        });
      }

      const wakeFill = el('wakeUpFill');
      const streakReadout = el('quietStreakReadout');
      if (wakeFill) wakeFill.style.width = `${Math.round(state.wakeUpMeter)}%`;
      if (streakReadout) {
        streakReadout.textContent = isMonitoring
          ? `★ in ${Math.max(1, Math.ceil(15 - state.quietStreakSec))}s`
          : 'Start Mic';
      }
    } else if (state.mode === 'loud') {
      const lvl = Config.BOSS_LEVELS[state.loudLevelIdx];
      if (!state.bossDefeated && lvl) {
        if (vol >= state.threshold) {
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
          time: timeSec,
          vol,
          hpPct: (state.bossHp / state.bossMaxHp) * 100,
          isAttacking: state.isAttacking,
          isRegenerating: state.isRegenerating,
          isDefeated: state.bossDefeated,
          hitFlash: state.bossHitFlash
        });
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
    }

    // 6. Render HiDPI Canvas Frame
    FxMod.renderFrame({
      mode: state.mode,
      character: state.character,
      bouncyTheme: state.bouncyTheme,
      vol,
      threshold: state.threshold,
      isAttacking: state.isAttacking,
      dt,
      now
    });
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
    el('tabQuiet')?.addEventListener('click', () => setMode('quiet'));
    el('tabLoud')?.addEventListener('click', () => setMode('loud'));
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

    // Character & Bouncy Theme Switchers
    el('beastSwitcher')?.querySelectorAll('[data-beast]').forEach((btn) => {
      btn.addEventListener('click', () => setCharacter(btn.getAttribute('data-beast')));
    });
    el('bouncySwitcher')?.querySelectorAll('[data-btheme]').forEach((btn) => {
      btn.addEventListener('click', () => setBouncyTheme(btn.getAttribute('data-btheme')));
    });

    el('levelSelect')?.addEventListener('change', (e) => selectBossLevel(parseInt(e.target.value, 10)));
    el('btnQuickRematch')?.addEventListener('click', replayBossLevel);
    el('btnQuickNextBoss')?.addEventListener('click', nextBossLevel);
    el('trafficPill')?.addEventListener('click', cycleVoicePreset);

    // Overlays
    el('btnPutBackToSleep')?.addEventListener('click', putBackToSleep);
    el('btnNextLevel')?.addEventListener('click', nextBossLevel);
    el('btnReplayLevel')?.addEventListener('click', replayBossLevel);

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

    // Class Stars
    document.querySelectorAll('[data-stargoal]').forEach((btn) => {
      btn.addEventListener('click', () => setStarGoal(parseInt(btn.getAttribute('data-stargoal'), 10)));
    });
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

    // Hydrate controls from persisted prefs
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

    setCharacter(state.character, false);
    setBouncyTheme(state.bouncyTheme, false);
    setBallCount(state.ballCount, false);
    const alertLabels = { shhh: 'Alert: Shhh!', beep: 'Alert: Beep', off: 'Alert: Off' };
    if (el('btnBouncyAlert')) el('btnBouncyAlert').textContent = alertLabels[state.bouncyAlert] || 'Alert: Shhh!';

    setThreshold(state.threshold, false);
    updateStarUI();
    updateTimerUI();
    updateMicButtonUI();
    setMode('quiet');

    lastTime = performance.now();
    if (!rafId) rafId = global.requestAnimationFrame(mainLoop);
  }

  document.addEventListener('DOMContentLoaded', init);

  global.RoarSnore = {
    state,
    setMode,
    setCharacter,
    loadBossLevel,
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
