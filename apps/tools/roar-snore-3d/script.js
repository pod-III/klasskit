/**
 * Voice Meter 3D — Application Controller
 * Pairs the chunky toon Three.js stage (Ember the Dragon 3D) with the full
 * KlassKit classroom suite: mic calibration + 1.6s anti-feedback guard,
 * Demo/Shout mode, decoupled Attention Bell sound & VFX, class timer,
 * star goals & streak rules, fullscreen projection, Hub theme sync & cloud sync.
 */
import * as Config from './js/config.js';
import { createSceneController } from './js/scene.js';
import { createOverlayFx } from './js/fx.js';

const AudioMod = window.RoarAudio;

if (!AudioMod) {
  console.error('Voice Meter 3D: RoarAudio failed to load from ../roar-snore/js/audio.js');
}

const prefs = Config.loadPrefs();

const state = {
  ...prefs,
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

  // Classroom Timer & Star Streak State
  timerRunning: false,
  timerSec: prefs.timerMode === 'countdown' ? prefs.timerInitialSec : 0,
  starNoiseAcc: 0,
  lastStarLossTime: 0
};

let sceneCtrl = null;
let fx = null;
let bellVfxTimer = null;
let starEventTimer = null;
let fsWakeTimer = null;
let cloudSaveTimer = null;
let lastRenderedStarSig = '';
let rafId = null;
let lastTime = performance.now();
let elapsedSec = 0;

const reducedMotionQuery = window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : null;

function el(id) {
  return document.getElementById(id);
}

function renderIcons(rootEl) {
  if (!window.lucide || typeof window.lucide.createIcons !== 'function') return;
  if (rootEl) {
    window.lucide.createIcons({ nodes: [rootEl] });
  } else {
    window.lucide.createIcons();
  }
}

function setSlotIcon(slotId, iconName, classes) {
  const slot = el(slotId);
  if (!slot) return;
  slot.innerHTML = `<i data-lucide="${iconName}" class="${classes}"></i>`;
  renderIcons(slot);
}

function persist() {
  Config.savePrefs(state);
  if (typeof window.saveProgress === 'function') {
    clearTimeout(cloudSaveTimer);
    cloudSaveTimer = setTimeout(() => {
      const payload = Config.buildPayload(state);
      window.saveProgress(Config.CLOUD_KEY, payload).catch(() => {});
    }, 800);
  }
}

function showToast(msg, type = 'info') {
  const stack = el('toastStack');
  if (!stack) return;
  const toast = document.createElement('div');
  let bg = 'var(--color-blue)';
  let fg = 'var(--on-blue)';
  if (type === 'success') {
    bg = 'var(--status-safe)';
    fg = 'var(--status-safe-ink)';
  } else if (type === 'warn') {
    bg = 'var(--status-warn)';
    fg = 'var(--status-warn-ink)';
  } else if (type === 'danger') {
    bg = 'var(--status-danger)';
    fg = 'var(--status-danger-ink)';
  }
  toast.className = 'kk-toast';
  toast.style.background = bg;
  toast.style.color = fg;
  toast.textContent = msg;
  stack.appendChild(toast);
  setTimeout(() => toast.remove(), 2900);
}

function triggerStageShake() {
  const frame = el('stageFrame');
  if (!frame) return;
  frame.classList.remove('anim-stage-shake');
  void frame.offsetWidth;
  frame.classList.add('anim-stage-shake');
}

/* =========================================================================
   PASSIVE KLASSKIT HUB THEME & DARK MODE SYNC
   ========================================================================= */
function syncWebsiteTheme() {
  try {
    localStorage.removeItem('theme_roar-snore-3d');
  } catch {
    // ignore
  }
  const docEl = document.documentElement;
  let dark = docEl.classList.contains('dark');
  let colorTheme = docEl.dataset.colorTheme || localStorage.getItem('klasskit_colorTheme') || 'classic';

  try {
    if (window.parent && window.parent !== window && window.parent.document?.documentElement) {
      const pDoc = window.parent.document.documentElement;
      dark = pDoc.classList.contains('dark');
      colorTheme = pDoc.dataset.colorTheme || colorTheme;
    } else if (!localStorage.getItem('theme_hub') && window.matchMedia) {
      dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
  } catch {
    // Cross-origin parent fallback
  }

  docEl.classList.toggle('dark', dark);
  docEl.dataset.colorTheme = colorTheme;
}

/* =========================================================================
   MICROPHONE & AUDIO
   ========================================================================= */
function updateMicButtonUI() {
  const btn = el('btnMic');
  const dot = el('micDot');
  const lbl = el('micLabel');
  const fsBtn = el('btnFsMic');
  const fsDot = el('fsMicDot');
  const fsLbl = el('fsMicLabel');

  if (btn && dot && lbl) {
    btn.classList.toggle('kk-solid-green', !state.micActive);
    btn.classList.toggle('kk-solid-danger', state.micActive);
    dot.classList.toggle('active', state.micActive);
    lbl.textContent = state.micActive ? 'STOP MIC' : 'START MIC';
  }
  if (fsBtn && fsDot && fsLbl) {
    fsBtn.classList.toggle('kk-solid-green', !state.micActive);
    fsBtn.classList.toggle('kk-solid-danger', state.micActive);
    fsDot.classList.toggle('active', state.micActive);
    fsLbl.textContent = state.micActive ? 'Stop' : 'Mic';
  }
}

async function startMic() {
  if (!AudioMod) return;
  const res = await AudioMod.startMic(state.micDeviceId);
  if (res.ok) {
    state.micActive = true;
    state.micDeviceId = res.deviceId || '';
    await AudioMod.populateMicDevices(el('micDeviceSelect'), state.micDeviceId);
    updateMicButtonUI();
    showToast('Microphone active!', 'success');
  } else {
    state.micActive = false;
    updateMicButtonUI();
    showToast('Mic blocked or unavailable — use Demo mode.', 'warn');
  }
}

function stopMic() {
  if (AudioMod) AudioMod.stopMic();
  state.micActive = false;
  updateMicButtonUI();
}

async function toggleMic() {
  if (state.micActive) stopMic();
  else await startMic();
}

async function changeMicDevice(deviceId) {
  state.micDeviceId = deviceId;
  if (state.micActive) {
    stopMic();
    await startMic();
  }
}

/* =========================================================================
   DECOUPLED ATTENTION BELL (SOUND & VFX)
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

  clearTimeout(bellVfxTimer);
  overlay.innerHTML = '';
  overlay.classList.remove('is-hidden');

  if (style === 'screen-pulse') {
    const frame = document.createElement('div');
    frame.className = 'bell-vfx-screen-frame';
    const pill = document.createElement('div');
    pill.className = 'bell-vfx-minimal-pill';
    pill.innerHTML = '<i data-lucide="bell-ring" class="w-4 h-4"></i><span>Eyes on Teacher!</span>';
    overlay.appendChild(frame);
    overlay.appendChild(pill);
    renderIcons(overlay);
  } else if (style === 'minimal-badge') {
    const pill = document.createElement('div');
    pill.className = 'bell-vfx-minimal-pill';
    pill.innerHTML = '<i data-lucide="bell-ring" class="w-4 h-4"></i><span>Attention, Class!</span>';
    overlay.appendChild(pill);
    renderIcons(overlay);
  } else {
    const card = document.createElement('div');
    card.className = 'bell-vfx-card';
    card.innerHTML = `
      <div class="bell-vfx-icon-swing">
        <i data-lucide="bell-ring" class="w-8 h-8"></i>
      </div>
      <div class="font-heading text-xl font-bold uppercase tracking-tight">Attention!</div>
      <div class="text-xs font-extrabold uppercase opacity-75">Eyes on Teacher</div>
    `;
    overlay.appendChild(card);
    renderIcons(overlay);
    if (fx) fx.triggerBellRings();
  }

  bellVfxTimer = setTimeout(hideBellVfxOverlay, 1650);
}

function triggerAttentionBell(options = { sound: true, vfx: true, forceVfx: false }) {
  const doSound = Boolean(options.sound) && state.bellSoundEnabled;
  const doVfx = Boolean(options.forceVfx) || (Boolean(options.vfx) && state.bellVfxEnabled);

  if (!doSound && !doVfx) {
    showToast('Attention Bell sound & visual are both muted in Tools.', 'warn');
    return;
  }

  if (doSound && AudioMod) {
    AudioMod.playBell(state.bellTone, state.bellVolume);
  }
  if (doVfx) {
    showBellVfxOverlay(state.bellVfxStyle);
  }
}

function triggerBellVfxOnly() {
  triggerAttentionBell({ sound: false, vfx: true, forceVfx: true });
}

function playClassroomCue(cue) {
  if (!AudioMod) return;
  if (cue === 'applause') {
    AudioMod.playSfx('applause', true, state.sfxVolume);
    if (fx) fx.spawnConfetti(55);
    showToast('Applause!', 'success');
  } else if (cue === 'levelup') {
    AudioMod.playSfx('levelup', true, state.sfxVolume);
    if (fx) fx.spawnConfetti(60);
    showToast('Level up!', 'success');
  } else if (cue === 'shhh') {
    AudioMod.playSfx('shhh', true, state.sfxVolume);
    showToast('Soft Shhh cue played.', 'info');
  }
}

/* =========================================================================
   BEAST METADATA & QUIET BEAST STATE
   ========================================================================= */
function getBeastMeta() {
  return Config.BEAST_META[state.character] || Config.BEAST_META.dragon;
}

function updateHabitatBackdrop() {
  const frame = el('stageFrame');
  if (!frame) return;
  Config.BEAST_KEYS.forEach((k) => frame.classList.remove(`stage-bg-${k}`));
  frame.classList.add(`stage-bg-${state.character}`);
}

function updateBeastSwitcherUI() {
  document.querySelectorAll('#beastSwitcher [data-beast]').forEach((btn) => {
    const active = btn.dataset.beast === state.character;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

function setCharacter(charKey, shouldSave = true) {
  if (!Config.BEAST_META[charKey]?.implemented) return;
  state.character = charKey;
  updateBeastSwitcherUI();
  updateHabitatBackdrop();
  if (sceneCtrl) {
    sceneCtrl.mountBeast(charKey);
    sceneCtrl.resetView();
  }
  const meta = getBeastMeta();
  if (state.quietState === 'awake') {
    if (el('awakeMessage')) el('awakeMessage').textContent = `You woke ${meta.name}!`;
    setBanner(`ROAR! ${meta.short.toUpperCase()} IS AWAKE!`, 'var(--status-danger)', 'var(--status-danger-ink)');
  }
  if (shouldSave) persist();
}

function setBanner(text, bg, color) {
  const banner = el('statusBanner');
  if (!banner) return;
  if (banner.textContent !== text) banner.textContent = text;
  if (banner.style.background !== bg) banner.style.background = bg;
  if (banner.style.color !== color) banner.style.color = color;
}

function putBackToSleep(preservePause = true) {
  state.quietState = 'sleeping';
  state.wakeUpMeter = 0;
  state.awakeQuietSec = 0;
  state.quietStreakSec = 0;
  state.starNoiseAcc = 0;
  el('overlayAwake')?.classList.add('is-hidden');
  el('stampRoar')?.classList.add('is-hidden');
  el('stampShhh')?.classList.add('is-hidden');
  setBanner('ZZZ... DEEP SLEEP', 'var(--status-safe)', 'var(--status-safe-ink)');
  if (!preservePause && state.testMode) {
    const slider = el('sliderTestVol');
    if (slider) slider.value = '0';
    state.holdShout = false;
  }
}

function triggerBeastWakeUp(now = performance.now()) {
  if (state.quietState === 'awake') return;
  const meta = getBeastMeta();
  state.quietState = 'awake';
  state.awakeQuietSec = 0;
  state.starNoiseAcc = 0;
  handleSilenceFailure(now, true);
  if (el('awakeMessage')) el('awakeMessage').textContent = `You woke ${meta.name}!`;
  el('overlayAwake')?.classList.remove('is-hidden');
  el('stampRoar')?.classList.remove('is-hidden');
  el('stampShhh')?.classList.add('is-hidden');
  setBanner(`ROAR! ${meta.short.toUpperCase()} IS AWAKE!`, 'var(--status-danger)', 'var(--status-danger-ink)');
  triggerStageShake();
  if (AudioMod && state.alertSound !== 'none') {
    AudioMod.playSfx(state.alertSound, state.sfxEnabled, state.sfxVolume, { character: state.character });
  }
}

function resetCurrentRound() {
  putBackToSleep(false);
  showToast(`${getBeastMeta().short} is back to sleep!`, 'info');
}

/* =========================================================================
   THRESHOLD, PRESETS & CALIBRATION
   ========================================================================= */
function setThreshold(val, shouldSave = true) {
  const clamped = Math.max(10, Math.min(95, Math.round(Number(val) || 60)));
  state.threshold = clamped;
  state.quietThreshold = clamped;
  updateThresholdUI();
  if (shouldSave) persist();
}

function updateThresholdUI() {
  const labelText = `LIMIT ${state.threshold}`;
  const handle = el('thresholdHandle');
  if (handle) {
    handle.style.left = `${state.threshold}%`;
    handle.setAttribute('data-label', labelText);
  }
  const fsHandle = el('fullscreenThresholdHandle');
  if (fsHandle) {
    fsHandle.style.left = `${state.threshold}%`;
    fsHandle.setAttribute('data-label', labelText);
  }
  const slider = el('sliderThresh');
  if (slider) slider.value = String(state.threshold);
  const lbl = el('lblThreshVal');
  if (lbl) lbl.textContent = String(state.threshold);

  const green = el('tlGreen');
  const yellow = el('tlYellow');
  const red = el('tlRed');
  const tLbl = el('trafficLabel');
  if (green && yellow && red && tLbl) {
    green.classList.remove('on');
    yellow.classList.remove('on');
    red.classList.remove('on');
    if (state.threshold <= 42) {
      green.classList.add('on');
      tLbl.textContent = `${state.threshold <= 28 ? 'Silent' : 'Whisper'} (${state.threshold})`;
    } else if (state.threshold <= 68) {
      yellow.classList.add('on');
      tLbl.textContent = `Group (${state.threshold})`;
    } else {
      red.classList.add('on');
      tLbl.textContent = `Active (${state.threshold})`;
    }
  }
}

function applyVoicePreset(key) {
  const p = Config.VOICE_PRESETS[key];
  if (!p) return;
  setThreshold(p.threshold);
  showToast(`Voice preset: ${p.name} (${p.threshold})`, 'info');
}

function cycleVoicePreset() {
  const order = ['silent', 'whisper', 'group', 'active'];
  const curIdx = order.findIndex((k) => Math.abs(Config.VOICE_PRESETS[k].threshold - state.threshold) < 8);
  applyVoicePreset(order[(curIdx + 1) % order.length]);
}

function setMicGain(val) {
  const num = Number(val);
  state.micGain = num / 100;
  if (el('lblGainVal')) el('lblGainVal').textContent = `${state.micGain.toFixed(1)}x`;
  persist();
}

function setSmoothing(val, shouldSave = true) {
  const lvl = Math.max(1, Math.min(3, Number(val) || 2));
  state.smoothingLevel = lvl;
  const labels = { 1: 'Fast', 2: 'Medium', 3: 'Smooth' };
  if (el('lblSmoothVal')) el('lblSmoothVal').textContent = labels[lvl];
  if (shouldSave) persist();
}

function setSfxVolume(val, shouldSave = true) {
  const pct = Math.max(10, Math.min(100, Math.round(Number(val) || 80)));
  state.sfxVolume = pct / 100;
  if (el('lblSfxVol')) el('lblSfxVol').textContent = `${pct}%`;
  if (shouldSave) persist();
}

function setBellVolume(val, shouldSave = true) {
  const pct = Math.max(10, Math.min(100, Math.round(Number(val) || 90)));
  state.bellVolume = pct / 100;
  if (el('lblBellVol')) el('lblBellVol').textContent = `${pct}%`;
  if (shouldSave) persist();
}

/* =========================================================================
   DEMO MODE, DRAWER, MODALS & FULLSCREEN
   ========================================================================= */
function toggleTestMode() {
  state.testMode = !state.testMode;
  el('testBar')?.classList.toggle('is-hidden', !state.testMode);
  const btn = el('btnTestMode');
  if (btn) btn.classList.toggle('kk-solid-orange', state.testMode);
  if (!state.testMode) {
    state.holdShout = false;
    const slider = el('sliderTestVol');
    if (slider) slider.value = '0';
  }
}

function setHoldShout(active) {
  state.holdShout = Boolean(active);
}

function toggleDrawer(open) {
  const backdrop = el('drawerBackdrop');
  if (!backdrop) return;
  const shouldOpen = typeof open === 'boolean' ? open : backdrop.classList.contains('is-hidden');
  backdrop.classList.toggle('is-hidden', !shouldOpen);
}

function openModal(id) {
  el(id)?.classList.remove('is-hidden');
}

function closeModal(id) {
  el(id)?.classList.add('is-hidden');
}

function wakeFullscreenControls() {
  const bar = el('fullscreenControls');
  if (!bar || !document.body.classList.contains('fullscreen-stage')) return;
  bar.classList.add('controls-awake');
  clearTimeout(fsWakeTimer);
  fsWakeTimer = setTimeout(() => {
    bar.classList.remove('controls-awake');
  }, 2400);
}

function toggleFullscreen(forceFocus) {
  const currentlyFs = document.body.classList.contains('fullscreen-stage');
  const nextFs = typeof forceFocus === 'boolean' ? forceFocus : !currentlyFs;

  document.body.classList.toggle('fullscreen-stage', nextFs);
  el('fullscreenControls')?.classList.toggle('is-hidden', !nextFs);
  setSlotIcon('fullscreenIconSlot', nextFs ? 'minimize-2' : 'maximize-2', 'w-4 h-4');

  if (nextFs) {
    wakeFullscreenControls();
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  } else {
    clearTimeout(fsWakeTimer);
    el('fullscreenControls')?.classList.remove('controls-awake');
    if (document.exitFullscreen && document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  }
  if (sceneCtrl) sceneCtrl.resize();
}

/* =========================================================================
   CLASS STAR GOAL, STREAK RULES & HIGH-VISIBILITY STAGE STAR HUD
   ========================================================================= */
function formatStarDuration(sec) {
  const s = Math.max(1, Math.round(Number(sec) || 15));
  if (s >= 60 && s % 60 === 0) return `${s / 60}m`;
  if (s > 60) {
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${String(r).padStart(2, '0')}`;
  }
  return `${s}s`;
}

function flashStageStarEvent(label, kind = 'earn') {
  const hud = el('stageStarHud');
  const tag = el('stageStarEventTag');
  if (tag) {
    tag.textContent = label;
    tag.className = `star-event-tag kind-${kind}`;
  }
  if (hud) {
    hud.classList.remove('star-hud-earn', 'star-hud-break');
    void hud.offsetWidth;
    hud.classList.add(kind === 'break' ? 'star-hud-break' : 'star-hud-earn');
  }
  clearTimeout(starEventTimer);
  starEventTimer = setTimeout(() => {
    tag?.classList.add('is-hidden');
    hud?.classList.remove('star-hud-earn', 'star-hud-break');
  }, 1500);
}

function renderStageStarProgress(isMonitoring, isNoisyPause = false) {
  const interval = Math.max(5, Number(state.starIntervalSec) || 15);
  const progress = Math.max(0, Math.min(interval, state.quietStreakSec));
  const fill = el('stageStarProgressFill');
  const nextTxt = el('stageStarNextText');
  const intPill = el('stageStarIntervalPill');

  if (fill) {
    fill.style.width = `${Math.min(100, (progress / interval) * 100).toFixed(1)}%`;
    fill.style.background = isNoisyPause
      ? 'linear-gradient(90deg, #EF4444, #F97316)'
      : 'linear-gradient(90deg, #F59E0B, #FDE047)';
  }
  if (intPill) intPill.textContent = `${formatStarDuration(interval)} / ★`;
  if (nextTxt) {
    if (!isMonitoring) {
      nextTxt.textContent = 'Start Mic';
    } else if (isNoisyPause) {
      nextTxt.textContent = state.starBreakMode === 'pause' ? 'Paused (Loud!)' : 'Too Loud!';
    } else {
      nextTxt.textContent = `Next ★ in ${formatStarDuration(Math.max(1, Math.ceil(interval - progress)))}`;
    }
  }
}

function updateStarUI() {
  const txt = `${state.stars} / ${state.starGoal}`;
  if (el('headerStarText')) el('headerStarText').textContent = txt;
  if (el('drawerStarReadout')) el('drawerStarReadout').textContent = txt;
  if (el('stageStarCount')) el('stageStarCount').textContent = txt;
  if (el('drawerStarIntervalReadout')) {
    el('drawerStarIntervalReadout').textContent = formatStarDuration(state.starIntervalSec);
  }
  if (el('inputStarSec') && document.activeElement !== el('inputStarSec')) {
    el('inputStarSec').value = String(state.starIntervalSec);
  }
  if (el('selectStarBreakMode')) el('selectStarBreakMode').value = state.starBreakMode;
  if (el('chkShowStageStars')) el('chkShowStageStars').checked = state.showStageStars !== false;

  const hud = el('stageStarHud');
  if (hud) hud.classList.toggle('is-hidden', state.showStageStars === false);

  const badge = el('stageStarRuleBadge');
  if (badge) {
    if (state.starBreakMode === 'lose-star') {
      badge.textContent = 'Strict -1 ★';
      badge.className = 'star-rule-pill rule-danger';
    } else if (state.starBreakMode === 'reset-streak') {
      badge.textContent = 'Reset Streak';
      badge.className = 'star-rule-pill rule-danger';
    } else {
      badge.textContent = 'Pause Only';
      badge.className = 'star-rule-pill rule-safe';
    }
  }

  const iconsWrap = el('stageStarIcons');
  if (iconsWrap) {
    const goal = Math.max(1, Math.min(20, state.starGoal));
    const filled = Math.max(0, Math.min(goal, state.stars % state.starGoal === 0 && state.stars > 0 ? goal : state.stars % goal));
    const sig = `${goal}:${filled}`;
    if (sig !== lastRenderedStarSig) {
      lastRenderedStarSig = sig;
      let html = '';
      for (let i = 0; i < goal; i++) {
        html += `<span class="stage-star-slot${i < filled ? ' filled' : ''}"><i data-lucide="star" class="w-4 h-4"></i></span>`;
      }
      iconsWrap.innerHTML = html;
      renderIcons(iconsWrap);
    }
  }
  renderStageStarProgress(state.micActive, false);
}

function handleSilenceFailure(now = performance.now(), hardFail = false) {
  if (state.starBreakMode === 'pause') return false;
  const hadStreak = state.quietStreakSec > 1.2;

  if (state.starBreakMode === 'lose-star') {
    state.quietStreakSec = 0;
    const cooldownMs = hardFail ? 1200 : 3200;
    if (state.stars > 0 && (now - state.lastStarLossTime) >= cooldownMs) {
      state.stars = Math.max(0, state.stars - 1);
      state.lastStarLossTime = now;
      updateStarUI();
      persist();
      flashStageStarEvent('-1 ★ STREAK', 'break');
      if (fx) fx.spawnStarBreak();
      if (AudioMod) AudioMod.playSfx('starBreak', state.sfxEnabled, state.sfxVolume);
      showToast('Too loud! -1 Class Star', 'danger');
      return true;
    }
    if (hadStreak) {
      flashStageStarEvent('STREAK RESET', 'break');
    }
    return false;
  }

  // Default: reset-streak
  state.quietStreakSec = 0;
  if (hadStreak) {
    flashStageStarEvent('STREAK RESET', 'break');
    showToast('Too loud! Star streak reset.', 'warn');
    return true;
  }
  return false;
}

function setStarInterval(seconds, shouldSave = true) {
  const clamped = Math.max(5, Math.min(600, Math.round(Number(seconds) || 15)));
  state.starIntervalSec = clamped;
  state.quietStreakSec = 0;
  updateStarUI();
  if (shouldSave) persist();
  showToast(`Star reward pace set to ${formatStarDuration(clamped)}`, 'info');
}

function setStarBreakMode(mode, shouldSave = true) {
  if (!Config.STAR_BREAK_MODES[mode]) return;
  state.starBreakMode = mode;
  updateStarUI();
  if (shouldSave) persist();
}

function setShowStageStars(show, shouldSave = true) {
  state.showStageStars = Boolean(show);
  updateStarUI();
  if (shouldSave) persist();
}

function addClassStars(delta) {
  const prev = state.stars;
  state.stars = Math.max(0, Math.min(999, state.stars + delta));
  updateStarUI();
  persist();

  if (delta > 0 && state.stars > prev) {
    flashStageStarEvent(`+${delta} ★`, 'earn');
    if (fx) fx.spawnStarBurst();
    if (AudioMod) AudioMod.playSfx('star', state.sfxEnabled, state.sfxVolume);
    if (state.stars % state.starGoal === 0) {
      if (el('rewardText')) el('rewardText').textContent = `Class reached ${state.stars} Stars! Amazing teamwork!`;
      openModal('modalReward');
      if (fx) fx.spawnConfetti(95);
      if (AudioMod) AudioMod.playSfx('victory', state.sfxEnabled, state.sfxVolume);
    }
  } else if (delta < 0 && state.stars < prev) {
    flashStageStarEvent(`${delta} ★`, 'break');
    if (fx) fx.spawnStarBreak();
  }
}

function setStarGoal(goal) {
  state.starGoal = Math.max(1, Math.round(Number(goal) || 10));
  updateStarUI();
  persist();
}

function confirmResetStars() {
  state.stars = 0;
  state.quietStreakSec = 0;
  updateStarUI();
  persist();
  closeModal('modalResetStars');
  showToast('Class stars reset to 0.', 'info');
}

/* =========================================================================
   CLASSROOM TIMER
   ========================================================================= */
function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function updateTimerUI() {
  const formatted = formatTime(state.timerSec);
  if (el('headerTimerText')) el('headerTimerText').textContent = formatted;
  if (el('drawerTimerReadout')) el('drawerTimerReadout').textContent = formatted;
  el('btnTimerPill')?.classList.toggle('running', state.timerRunning);
  if (el('btnTimerModeToggle')) {
    el('btnTimerModeToggle').textContent = `Mode: ${state.timerMode === 'countdown' ? 'Countdown' : 'Stopwatch'}`;
  }
}

function setTimerPreset(seconds) {
  state.timerMode = 'countdown';
  state.timerInitialSec = seconds;
  state.timerSec = seconds;
  state.timerRunning = false;
  if (el('inputTimerMin')) el('inputTimerMin').value = String(Math.floor(seconds / 60));
  if (el('inputTimerSec')) el('inputTimerSec').value = String(seconds % 60);
  updateTimerUI();
  persist();
}

function applyCustomTimer() {
  const m = Math.max(0, Math.min(99, parseInt(el('inputTimerMin')?.value || '0', 10) || 0));
  const s = Math.max(0, Math.min(59, parseInt(el('inputTimerSec')?.value || '0', 10) || 0));
  const total = Math.max(5, m * 60 + s);
  setTimerPreset(total);
  showToast(`Timer set to ${formatTime(total)}`, 'info');
}

function toggleTimerMode() {
  state.timerMode = state.timerMode === 'countdown' ? 'stopwatch' : 'countdown';
  state.timerRunning = false;
  state.timerSec = state.timerMode === 'countdown' ? state.timerInitialSec : 0;
  updateTimerUI();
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
   MAIN SIMULATION LOOP
   ========================================================================= */
function stepSimulation(dt, now) {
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
          if (fx) fx.spawnConfetti(80);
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
  if (guardBadge && AudioMod) {
    guardBadge.classList.toggle('is-hidden', !AudioMod.isMicGuarded(now));
  }

  // 3. Volume Read & Smoothing
  const micVol = AudioMod ? AudioMod.readMicVolume(state.micGain) : 0;
  const testVol = state.testMode
    ? (state.holdShout ? 96 : parseFloat(el('sliderTestVol')?.value || '0'))
    : 0;
  state.rawVol = Math.max(micVol, testVol);
  const alpha = state.smoothingLevel === 1 ? 0.42 : state.smoothingLevel === 2 ? 0.22 : 0.11;
  state.smoothVol += (state.rawVol - state.smoothVol) * alpha;
  const vol = state.smoothVol;

  // 4. Sound Meter UI
  let meterBg = 'var(--status-safe)';
  if (vol >= state.threshold) meterBg = 'var(--status-danger)';
  else if (vol >= state.threshold * 0.68) meterBg = 'var(--status-warn)';

  const fill = el('meterFill');
  if (fill) {
    fill.style.width = `${Math.min(100, vol)}%`;
    fill.style.background = meterBg;
  }
  const fsFill = el('fullscreenMeterFill');
  if (fsFill) {
    fsFill.style.width = `${Math.min(100, vol)}%`;
    fsFill.style.background = meterBg;
  }
  const meterText = `${Math.round(vol)} / 100`;
  if (el('meterReadout')) el('meterReadout').textContent = meterText;
  if (el('fullscreenMeterReadout')) el('fullscreenMeterReadout').textContent = meterText;

  // 5. Quiet Beast State Machine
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
      if (fx && Math.random() < 0.2) fx.spawnSweat();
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
      if (fx && Math.random() < 0.08) fx.spawnSweat();
    } else {
      state.starNoiseAcc = 0;
      state.wakeUpMeter = Math.max(0, state.wakeUpMeter - 24 * dt);
      if (state.wakeUpMeter < 10) state.quietState = 'sleeping';
    }

    if (state.wakeUpMeter >= 100) {
      triggerBeastWakeUp(now);
    } else if (state.quietState === 'sleeping') {
      if (state.micActive) {
        state.quietStreakSec += dt;
        if (state.quietStreakSec >= starInterval) {
          state.quietStreakSec = 0;
          addClassStars(1);
          if (fx) fx.spawnConfetti(28);
          showToast('Quiet Streak! +1 Class Star', 'success');
        }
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

  const wakeFill = el('wakeUpFill');
  if (wakeFill) wakeFill.style.width = `${Math.round(state.wakeUpMeter)}%`;

  const streakReadout = el('quietStreakReadout');
  if (streakReadout) {
    streakReadout.textContent = !state.micActive
      ? 'Start Mic'
      : (isQuietPausedByNoise && state.starBreakMode === 'pause')
        ? 'Paused'
        : `★ in ${formatStarDuration(Math.max(1, Math.ceil(starInterval - state.quietStreakSec)))}`;
  }
  renderStageStarProgress(state.micActive, isQuietPausedByNoise);

  // 6. Render 3D Scene & 2D Overlay FX
  if (!document.hidden) {
    elapsedSec += dt;
    if (sceneCtrl) {
      sceneCtrl.render({
        dt,
        elapsed: elapsedSec,
        state: state.quietState,
        meter: state.wakeUpMeter,
        vol,
        threshold: state.threshold,
        reducedMotion: Boolean(reducedMotionQuery?.matches)
      });
    }
    if (fx) fx.step(dt);
  }
}

function mainLoop(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  stepSimulation(dt, now);
  rafId = window.requestAnimationFrame(mainLoop);
}

/* =========================================================================
   EVENT BINDINGS
   ========================================================================= */
function bindMeterTrackDrag(trackEl) {
  if (!trackEl) return;
  let dragging = false;
  const updateFromClientX = (clientX) => {
    const rect = trackEl.getBoundingClientRect();
    if (!rect.width) return;
    const pct = Math.max(10, Math.min(95, ((clientX - rect.left) / rect.width) * 100));
    setThreshold(pct, false);
  };
  trackEl.addEventListener('pointerdown', (e) => {
    dragging = true;
    try {
      trackEl.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    updateFromClientX(e.clientX);
  });
  trackEl.addEventListener('pointermove', (e) => {
    if (dragging) updateFromClientX(e.clientX);
  });
  const end = () => {
    if (!dragging) return;
    dragging = false;
    persist();
  };
  trackEl.addEventListener('pointerup', end);
  trackEl.addEventListener('pointercancel', end);
}

function bindEvents() {
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) lastTime = performance.now();
  });

  el('btnTimerPill')?.addEventListener('click', toggleTimerQuick);
  el('btnAddStarQuick')?.addEventListener('click', () => addClassStars(1));
  el('btnStageStarAdd')?.addEventListener('click', () => addClassStars(1));
  el('btnFullscreen')?.addEventListener('click', () => toggleFullscreen());
  el('btnFsExit')?.addEventListener('click', () => toggleFullscreen(false));
  el('btnFsMic')?.addEventListener('click', toggleMic);
  el('btnFsBell')?.addEventListener('click', () => triggerAttentionBell());
  el('btnOpenDrawer')?.addEventListener('click', () => toggleDrawer(true));
  el('btnCloseDrawer')?.addEventListener('click', () => toggleDrawer(false));
  el('btnOpenHelp')?.addEventListener('click', () => openModal('modalHelp'));
  el('btnCloseHelp')?.addEventListener('click', () => closeModal('modalHelp'));

  el('btnResetView')?.addEventListener('click', () => {
    if (sceneCtrl) sceneCtrl.resetView();
  });

  el('trafficPill')?.addEventListener('click', cycleVoicePreset);
  el('btnPutBackToSleep')?.addEventListener('click', () => putBackToSleep(true));

  document.querySelectorAll('#beastSwitcher [data-beast]').forEach((btn) => {
    btn.addEventListener('click', () => setCharacter(btn.dataset.beast));
  });

  el('btnMic')?.addEventListener('click', toggleMic);
  el('btnDockBell')?.addEventListener('click', () => triggerAttentionBell());
  el('btnTestMode')?.addEventListener('click', toggleTestMode);
  el('btnDockReset')?.addEventListener('click', resetCurrentRound);

  const shoutBtn = el('btnHoldShout');
  if (shoutBtn) {
    shoutBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try {
        shoutBtn.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      setHoldShout(true);
    });
    shoutBtn.addEventListener('pointerup', () => setHoldShout(false));
    shoutBtn.addEventListener('pointercancel', () => setHoldShout(false));
    shoutBtn.addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        setHoldShout(true);
      }
    });
    shoutBtn.addEventListener('keyup', () => setHoldShout(false));
    shoutBtn.addEventListener('blur', () => setHoldShout(false));
  }

  bindMeterTrackDrag(el('meterTrack'));
  bindMeterTrackDrag(el('fullscreenMeterTrack'));

  // Attention Bell drawer settings
  el('chkBellSound')?.addEventListener('change', (e) => {
    state.bellSoundEnabled = e.target.checked;
    persist();
  });
  el('selectBellTone')?.addEventListener('change', (e) => {
    state.bellTone = e.target.value;
    persist();
  });
  el('sliderBellVol')?.addEventListener('input', (e) => setBellVolume(e.target.value, false));
  el('sliderBellVol')?.addEventListener('change', (e) => setBellVolume(e.target.value, true));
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

  // Presets & Calibration
  document.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => applyVoicePreset(btn.dataset.preset));
  });
  el('micDeviceSelect')?.addEventListener('change', (e) => changeMicDevice(e.target.value));
  el('sliderGain')?.addEventListener('input', (e) => setMicGain(e.target.value));
  el('sliderThresh')?.addEventListener('input', (e) => setThreshold(e.target.value, false));
  el('sliderThresh')?.addEventListener('change', (e) => setThreshold(e.target.value, true));
  el('sliderSmooth')?.addEventListener('input', (e) => setSmoothing(e.target.value, false));
  el('sliderSmooth')?.addEventListener('change', (e) => setSmoothing(e.target.value, true));
  el('chkAutoCalm')?.addEventListener('change', (e) => {
    state.autoCalm = e.target.checked;
    persist();
  });
  el('chkSfx')?.addEventListener('change', (e) => {
    state.sfxEnabled = e.target.checked;
    persist();
  });
  el('sliderSfxVol')?.addEventListener('input', (e) => setSfxVolume(e.target.value, false));
  el('sliderSfxVol')?.addEventListener('change', (e) => setSfxVolume(e.target.value, true));
  el('selectAlertSound')?.addEventListener('change', (e) => {
    state.alertSound = e.target.value;
    persist();
  });

  // Timer
  document.querySelectorAll('[data-timerpreset]').forEach((btn) => {
    btn.addEventListener('click', () => setTimerPreset(Number(btn.dataset.timerpreset)));
  });
  el('btnApplyCustomTimer')?.addEventListener('click', applyCustomTimer);
  el('btnTimerModeToggle')?.addEventListener('click', toggleTimerMode);
  el('btnTimerStartPause')?.addEventListener('click', toggleTimerQuick);
  el('btnTimerReset')?.addEventListener('click', resetTimer);
  el('chkTimerCelebrate')?.addEventListener('change', (e) => {
    state.timerCelebrate = e.target.checked;
    persist();
  });

  // Stars & streak rules
  document.querySelectorAll('[data-stargoal]').forEach((btn) => {
    btn.addEventListener('click', () => setStarGoal(btn.dataset.stargoal));
  });
  document.querySelectorAll('[data-starsec]').forEach((btn) => {
    btn.addEventListener('click', () => setStarInterval(btn.dataset.starsec));
  });
  el('btnApplyStarSec')?.addEventListener('click', () => setStarInterval(el('inputStarSec')?.value));
  el('selectStarBreakMode')?.addEventListener('change', (e) => setStarBreakMode(e.target.value));
  el('chkShowStageStars')?.addEventListener('change', (e) => setShowStageStars(e.target.checked));
  el('btnDrawerStarAdd')?.addEventListener('click', () => addClassStars(1));
  el('btnDrawerStarSub')?.addEventListener('click', () => addClassStars(-1));
  el('btnDrawerStarReset')?.addEventListener('click', () => openModal('modalResetStars'));
  el('btnConfirmResetStars')?.addEventListener('click', confirmResetStars);
  el('btnCancelResetStars')?.addEventListener('click', () => closeModal('modalResetStars'));
  el('btnCloseReward')?.addEventListener('click', () => closeModal('modalReward'));

  // Soundboard
  document.querySelectorAll('[data-cue]').forEach((btn) => {
    btn.addEventListener('click', () => playClassroomCue(btn.dataset.cue));
  });

  // Backdrop dismiss
  ['drawerBackdrop', 'modalHelp', 'modalResetStars', 'modalReward'].forEach((id) => {
    el(id)?.addEventListener('click', (e) => {
      if (e.target.id === id) {
        if (id === 'drawerBackdrop') toggleDrawer(false);
        else closeModal(id);
      }
    });
  });

  // Wake fullscreen floating controls on activity
  ['mousemove', 'pointerdown', 'touchstart'].forEach((evt) => {
    window.addEventListener(evt, () => {
      if (document.body.classList.contains('fullscreen-stage')) wakeFullscreenControls();
    }, { passive: true });
  });

  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && document.body.classList.contains('fullscreen-stage')) {
      toggleFullscreen(false);
    }
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    const k = e.key.toLowerCase();
    if (k === 'escape') {
      if (!el('drawerBackdrop')?.classList.contains('is-hidden')) toggleDrawer(false);
      else if (!el('modalHelp')?.classList.contains('is-hidden')) closeModal('modalHelp');
      else if (!el('modalResetStars')?.classList.contains('is-hidden')) closeModal('modalResetStars');
      else if (!el('modalReward')?.classList.contains('is-hidden')) closeModal('modalReward');
      else if (document.body.classList.contains('fullscreen-stage')) toggleFullscreen(false);
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      toggleMic();
    } else if (k === 'f') {
      toggleFullscreen();
    } else if (k === 'b') {
      triggerAttentionBell();
    } else if (k === 'r') {
      resetCurrentRound();
    } else if (k === 's') {
      toggleDrawer();
    } else if (['1', '2', '3', '4', '5', '6'].includes(k)) {
      const targetKey = Config.BEAST_KEYS[Number(k) - 1];
      if (targetKey) setCharacter(targetKey);
    }
  });

  // Passive Hub theme sync listeners
  window.addEventListener('message', (e) => {
    if (e.origin !== window.location.origin) return;
    if (e.data?.type === 'klasskit:theme-sync') {
      document.documentElement.classList.toggle('dark', Boolean(e.data.dark));
      if (e.data.colorTheme) document.documentElement.dataset.colorTheme = e.data.colorTheme;
    }
  });
  window.addEventListener('storage', (e) => {
    if (e.key === 'theme_hub' || e.key === 'klasskit_colorTheme') syncWebsiteTheme();
  });

  window.addEventListener('beforeunload', () => {
    if (rafId) window.cancelAnimationFrame(rafId);
    if (fx) fx.dispose();
    if (sceneCtrl) sceneCtrl.dispose();
  });
}

function hydrateControlsFromState() {
  if (el('chkBellSound')) el('chkBellSound').checked = Boolean(state.bellSoundEnabled);
  if (el('selectBellTone')) el('selectBellTone').value = state.bellTone;
  if (el('sliderBellVol')) el('sliderBellVol').value = String(Math.round(state.bellVolume * 100));
  if (el('lblBellVol')) el('lblBellVol').textContent = `${Math.round(state.bellVolume * 100)}%`;

  if (el('chkBellVfx')) el('chkBellVfx').checked = Boolean(state.bellVfxEnabled);
  if (el('selectBellVfxStyle')) el('selectBellVfxStyle').value = state.bellVfxStyle;

  if (el('sliderGain')) el('sliderGain').value = String(Math.round(state.micGain * 100));
  if (el('lblGainVal')) el('lblGainVal').textContent = `${state.micGain.toFixed(1)}x`;
  if (el('sliderSmooth')) el('sliderSmooth').value = String(state.smoothingLevel);
  setSmoothing(state.smoothingLevel, false);

  if (el('chkAutoCalm')) el('chkAutoCalm').checked = Boolean(state.autoCalm);
  if (el('chkSfx')) el('chkSfx').checked = Boolean(state.sfxEnabled);
  if (el('sliderSfxVol')) el('sliderSfxVol').value = String(Math.round(state.sfxVolume * 100));
  if (el('lblSfxVol')) el('lblSfxVol').textContent = `${Math.round(state.sfxVolume * 100)}%`;
  if (el('selectAlertSound')) el('selectAlertSound').value = state.alertSound;

  if (el('inputTimerMin')) el('inputTimerMin').value = String(Math.floor(state.timerInitialSec / 60));
  if (el('inputTimerSec')) el('inputTimerSec').value = String(state.timerInitialSec % 60);
  if (el('chkTimerCelebrate')) el('chkTimerCelebrate').checked = Boolean(state.timerCelebrate);

  updateBeastSwitcherUI();
  updateHabitatBackdrop();
  updateThresholdUI();
  updateTimerUI();
  updateStarUI();
  updateMicButtonUI();
}

function showWebglFallback(message) {
  const box = el('webglFallback');
  const msg = el('webglFallbackMsg');
  if (msg && message) msg.textContent = message;
  box?.classList.remove('is-hidden');
}

function hideWebglFallback() {
  el('webglFallback')?.classList.add('is-hidden');
}

async function init() {
  if (typeof window.requireAuth === 'function') {
    await window.requireAuth();
  }

  syncWebsiteTheme();
  renderIcons();

  // Merge cloud progress if available
  if (typeof window.loadProgress === 'function') {
    try {
      const cloudRaw = await window.loadProgress(Config.CLOUD_KEY);
      if (cloudRaw && typeof cloudRaw === 'object') {
        Object.assign(state, Config.sanitizePrefs({ ...state, ...cloudRaw }));
        state.threshold = state.quietThreshold;
        state.timerSec = state.timerMode === 'countdown' ? state.timerInitialSec : 0;
        Config.savePrefs(state);
      }
    } catch {
      // Keep local prefs on cloud error
    }
  }

  fx = createOverlayFx(el('fxCanvas'), el('stageFrame'));

  const mountEl = el('threeMount');
  if (mountEl) {
    sceneCtrl = createSceneController(mountEl, {
      onError: () => showWebglFallback('WebGL could not start on this device. Switch to Voice Meter 2D anytime.'),
      onContextLost: () => showWebglFallback('The 3D graphics context was lost. Refresh the page or switch to Voice Meter 2D.'),
      onContextRestored: () => hideWebglFallback()
    });
    if (sceneCtrl) {
      sceneCtrl.mountBeast(state.character);
    }
  }

  hydrateControlsFromState();
  bindEvents();

  if (AudioMod) {
    AudioMod.populateMicDevices(el('micDeviceSelect'), state.micDeviceId).catch(() => {});
  }

  document.body.classList.remove('opacity-0');
  lastTime = performance.now();
  rafId = window.requestAnimationFrame(mainLoop);
}

// Public / automated test hook
window.RoarSnore3D = {
  state,
  setDemoVolume(v) {
    if (!state.testMode) toggleTestMode();
    const clamped = Math.max(0, Math.min(100, Number(v) || 0));
    const slider = el('sliderTestVol');
    if (slider) slider.value = String(clamped);
    state.rawVol = clamped;
    state.smoothVol = clamped;
  },
  triggerWakeUp: () => triggerBeastWakeUp(performance.now()),
  putBackToSleep: () => putBackToSleep(true),
  resetView: () => sceneCtrl?.resetView(),
  setYaw: (yaw) => sceneCtrl?.setYaw(yaw),
  getYaw: () => sceneCtrl?.getYaw() ?? 0,
  triggerBell: (opts) => triggerAttentionBell(opts),
  addStar: (n = 1) => addClassStars(n),
  setCharacter,
  toggleDrawer,
  toggleFullscreen
};

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
