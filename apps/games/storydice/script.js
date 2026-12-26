/**
 * Story Dice 3D — Main Application Controller
 * Ties together Three.js sculpted dice, tabletop dioramas, classroom decks,
 * lock-to-keep dice, speaking timer, TTS read aloud, Roll History (with restore),
 * KlassKitSets + Bulk Import, BroadcastChannel sync, and Cloud Persistence.
 */
import {
  STORAGE_KEY,
  THEME_KEY,
  CLOUD_TOOL_KEY,
  SETS_APP_ID,
  DICE_COUNTS,
  CATEGORIES,
  DIE_STYLES,
  SCENES,
  CAMERA_PRESET_ORDER,
  CAMERA_PRESETS,
  STORY_PROMPTS,
  DECKS,
  DECK_ORDER,
  DEFAULT_CUSTOM_WORDS,
  getCategoryPattern,
  getBeatLabel,
  parseCustomEntries,
  escapeHtml
} from './js/config.js';
import { createAudioFX } from './js/audio.js';
import { createSceneController } from './js/scene-controller.js';

const IS_SV_PLAYER = new URLSearchParams(location.search).has('player') || new URLSearchParams(location.search).has('sv');
const REDUCED_MOTION = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const BC_CHANNEL_NAME = 'storydice-sync';
const sdBc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(BC_CHANNEL_NAME) : null;

// --- STATE ---
const state = {
  diceCount: 3,
  mixMode: 'smart',      // 'smart' | 'action' | 'wild'
  deckId: 'classic',     // 'classic' | 'fairytale' | 'scifi' | 'mystery' | 'everyday' | 'custom'
  styleId: 'ivory',      // 'ivory' | 'pastel' | 'wood' | 'chalk'
  sceneId: 'desk',       // 'desk' | 'campfire' | 'clouds' | 'bookshop'
  cameraPreset: 'tabletop',
  showLabels: true,
  soundEnabled: true,
  showPrompt: true,
  promptIndex: 0,
  customTitle: '',
  customSubtitle: '',
  customText: DEFAULT_CUSTOM_WORDS.join('\n'),
  timerDuration: 60,
  timerRemaining: 60,
  timerRunning: false,
  rollHistory: [],
  activeDice: []         // [{ index, categoryId, items[6], faceIndex, locked }]
};

let controller = null;
let audio = null;
let setsLib = null;
let bulkModal = null;
let timerInterval = null;
let syncTimeout = null;
let webglAvailable = true;

// --- DOM REFS ---
const dom = {
  controls: document.getElementById('controls'),
  mount: document.getElementById('three-mount'),
  badgesLayer: document.getElementById('badges-layer'),
  fallback: document.getElementById('webgl-fallback'),
  diceContainer: document.getElementById('dice-container'),
  playerChips: document.getElementById('player-chips'),
  rollBtn: document.getElementById('roll-btn'),
  rollBtnLabel: document.getElementById('roll-btn-label'),
  deckSelector: document.getElementById('deck-selector'),
  deckActiveLabel: document.getElementById('deck-active-label'),
  styleSelector: document.getElementById('style-selector'),
  sceneSelector: document.getElementById('scene-selector'),
  customInput: document.getElementById('custom-words-input'),
  customCountLabel: document.getElementById('custom-count-label'),
  promptToggle: document.getElementById('prompt-toggle'),
  promptBanner: document.getElementById('prompt-banner'),
  promptBannerText: document.getElementById('prompt-banner-text'),
  stageTitleDisplay: document.getElementById('stage-title-display'),
  stageTitleInput: document.getElementById('stage-title-input'),
  stageSubtitleInput: document.getElementById('stage-subtitle-input'),
  camCycleLabel: document.getElementById('cam-cycle-label'),
  btnLabels: document.getElementById('btn-labels'),
  btnSound: document.getElementById('btn-sound'),
  soundIconSlot: document.getElementById('sound-icon-slot'),
  fullscreenIconSlot: document.getElementById('fullscreen-icon-slot'),
  unlockAllBtn: document.getElementById('btn-unlock-all'),
  lockedCountLabel: document.getElementById('locked-count-label'),
  timerSelect: document.getElementById('timer-duration-select'),
  timerPill: document.getElementById('timer-pill'),
  timerDisplay: document.getElementById('timer-display'),
  timerIconSlot: document.getElementById('timer-icon-slot'),
  historyModal: document.getElementById('history-modal'),
  historyContent: document.getElementById('history-content'),
  historyList: document.getElementById('history-list')
};

function notify(msg, type = 'info') {
  if (window.KlassKitModalToast?.toast) {
    window.KlassKitModalToast.toast(msg, type, { duration: 2200 });
  }
}

function refreshIcons(scope) {
  if (!window.lucide?.createIcons) return;
  if (scope) window.lucide.createIcons({ nodes: Array.isArray(scope) ? scope : [scope] });
  else window.lucide.createIcons();
}

function isDarkMode() {
  return document.documentElement.classList.contains('dark');
}

// --- PERSISTENCE (Local + Cloud backward compatible) ---
function saveLocalState() {
  try {
    const payload = {
      diceCount: state.diceCount,
      mixMode: state.mixMode,
      deckId: state.deckId,
      styleId: state.styleId,
      sceneId: state.sceneId,
      cameraPreset: state.cameraPreset,
      showLabels: state.showLabels,
      soundEnabled: state.soundEnabled,
      showPrompt: state.showPrompt,
      customTitle: state.customTitle,
      customSubtitle: state.customSubtitle,
      customText: state.customText,
      timerDuration: state.timerDuration,
      rollHistory: state.rollHistory.slice(0, 12)
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {}
}

function loadLocalState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const d = JSON.parse(raw);
    if (!d || typeof d !== 'object') return;
    if (DICE_COUNTS.includes(d.diceCount)) state.diceCount = d.diceCount;
    if (['smart', 'action', 'wild'].includes(d.mixMode)) state.mixMode = d.mixMode;
    if (DECK_ORDER.includes(d.deckId)) state.deckId = d.deckId;
    if (DIE_STYLES.some((s) => s.id === d.styleId)) state.styleId = d.styleId;
    if (SCENES.some((s) => s.id === d.sceneId)) state.sceneId = d.sceneId;
    if (CAMERA_PRESETS[d.cameraPreset]) state.cameraPreset = d.cameraPreset;
    if (typeof d.showLabels === 'boolean') state.showLabels = d.showLabels;
    if (typeof d.soundEnabled === 'boolean') state.soundEnabled = d.soundEnabled;
    if (typeof d.showPrompt === 'boolean') state.showPrompt = d.showPrompt;
    if (typeof d.customTitle === 'string') state.customTitle = d.customTitle;
    if (typeof d.customSubtitle === 'string') state.customSubtitle = d.customSubtitle;
    if (typeof d.customText === 'string') state.customText = d.customText;
    if (typeof d.timerDuration === 'number') {
      state.timerDuration = d.timerDuration;
      state.timerRemaining = d.timerDuration;
    }
    if (Array.isArray(d.rollHistory)) state.rollHistory = d.rollHistory.slice(0, 12);
  } catch {}
}

function syncToCloud() {
  saveLocalState();
  if (IS_SV_PLAYER || typeof window.saveProgress !== 'function') return;
  if (syncTimeout) clearTimeout(syncTimeout);
  syncTimeout = setTimeout(async () => {
    try {
      await window.saveProgress(CLOUD_TOOL_KEY, {
        soundEnabled: state.soundEnabled,
        showLabels: state.showLabels,
        diceCount: state.diceCount,
        mixMode: state.mixMode,
        deckId: state.deckId,
        styleId: state.styleId,
        sceneId: state.sceneId,
        rollHistory: state.rollHistory.slice(0, 10)
      });
    } catch {}
  }, 1500);
}

async function loadFromCloud() {
  if (IS_SV_PLAYER || typeof window.loadProgress !== 'function') return;
  try {
    const cloudData = await window.loadProgress(CLOUD_TOOL_KEY);
    if (!cloudData || typeof cloudData !== 'object') return;
    if (typeof cloudData.soundEnabled === 'boolean') state.soundEnabled = cloudData.soundEnabled;
    if (typeof cloudData.showLabels === 'boolean') state.showLabels = cloudData.showLabels;
    if (DICE_COUNTS.includes(cloudData.diceCount)) state.diceCount = cloudData.diceCount;
    if (['smart', 'action', 'wild'].includes(cloudData.mixMode)) state.mixMode = cloudData.mixMode;
    if (DECK_ORDER.includes(cloudData.deckId)) state.deckId = cloudData.deckId;
    if (DIE_STYLES.some((s) => s.id === cloudData.styleId)) state.styleId = cloudData.styleId;
    if (SCENES.some((s) => s.id === cloudData.sceneId)) state.sceneId = cloudData.sceneId;
    if (Array.isArray(cloudData.rollHistory) && cloudData.rollHistory.length) {
      state.rollHistory = cloudData.rollHistory.slice(0, 12);
    }
    audio?.setMuted(!state.soundEnabled);
    syncControlsUI();
    rebuildBoard();
    updateHistoryUI();
  } catch {}
}

// --- DECK POOL HELPERS ---
function getPoolForCategory(categoryId) {
  if (state.deckId === 'custom') {
    const custom = parseCustomEntries(state.customText);
    if (custom.length > 0) {
      const matched = categoryId === 'random' ? custom : custom.filter((x) => x.category === categoryId);
      if (matched.length > 0) return matched;
      return custom;
    }
  }
  const deck = DECKS[state.deckId] || DECKS.classic;
  if (categoryId === 'random') {
    return [
      ...(deck.character || []),
      ...(deck.setting || []),
      ...(deck.object || []),
      ...(deck.action || []),
      ...(deck.twist || [])
    ];
  }
  const list = deck[categoryId];
  if (Array.isArray(list) && list.length > 0) return list;
  return DECKS.classic[categoryId] || DECKS.classic.character;
}

function pickRandomItem(categoryId, avoidLabel = null) {
  const pool = getPoolForCategory(categoryId);
  if (!pool.length) return { icon: 'sparkles', label: 'Story' };
  if (pool.length === 1) return { ...pool[0] };
  let pick = pool[Math.floor(Math.random() * pool.length)];
  for (let tries = 0; tries < 4 && pick.label === avoidLabel; tries++) {
    pick = pool[Math.floor(Math.random() * pool.length)];
  }
  return { ...pick };
}

function buildDiceDescriptors(count) {
  const pattern = getCategoryPattern(count, state.mixMode);
  return pattern.map((categoryId, i) => {
    const items = [];
    for (let f = 0; f < 6; f++) {
      items.push(pickRandomItem(categoryId));
    }
    return {
      index: i,
      categoryId,
      category: CATEGORIES[categoryId] || CATEGORIES.random,
      items,
      faceIndex: 2,
      locked: false
    };
  });
}

function getCurrentRollResults() {
  return state.activeDice.map((d, i) => {
    const item = d.items[d.faceIndex] || { icon: 'sparkles', label: 'Story' };
    const cat = CATEGORIES[d.categoryId] || CATEGORIES.random;
    return {
      icon: item.icon,
      label: item.label,
      category: cat.title,
      categoryId: d.categoryId,
      beat: getBeatLabel(i, state.activeDice.length),
      locked: Boolean(d.locked)
    };
  });
}

// --- BOARD & CHIPS RENDERING ---
function rebuildBoard() {
  state.activeDice = buildDiceDescriptors(state.diceCount);
  if (controller) {
    controller.setScene(state.sceneId, isDarkMode());
    controller.buildDiceSet(state.activeDice, {
      labels: state.showLabels,
      styleId: state.styleId
    });
  }
  renderStoryChips();
  updateUnlockButton();
  broadcastState();
}

function renderStoryChips() {
  const results = getCurrentRollResults();
  if (dom.diceContainer) {
    dom.diceContainer.innerHTML = results.map((item, idx) => {
      const cat = CATEGORIES[item.categoryId] || CATEGORIES.random;
      return `
        <div class="story-chip ${cat.badgeClass} ${item.locked ? 'is-locked' : ''}" role="button" tabindex="0"
          data-die-chip="${idx}" title="${item.locked ? 'Click to unlock' : 'Click to lock & keep'} ${escapeHtml(item.label)}">
          ${item.locked ? '<span class="chip-lock-dot" aria-label="Locked"><i data-lucide="lock" class="w-2.5 h-2.5"></i></span>' : ''}
          <span class="chip-beat flex items-center gap-1">
            <span class="w-2 h-2 rounded-full cat-dot-${cat.id} border border-line inline-block"></span>
            ${escapeHtml(item.beat)}
          </span>
          <i data-lucide="${escapeHtml(item.icon)}" class="chip-icon w-5 h-5"></i>
          <span class="chip-label label-text ${state.showLabels ? '' : 'hidden'}">${escapeHtml(item.label)}</span>
        </div>
      `;
    }).join('');
    dom.diceContainer.querySelectorAll('[data-die-chip]').forEach((el) => {
      const idx = Number(el.getAttribute('data-die-chip'));
      el.addEventListener('click', () => toggleDieLock(idx));
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleDieLock(idx);
        }
      });
    });
    refreshIcons(dom.diceContainer);
  }

  if (dom.playerChips) {
    dom.playerChips.innerHTML = results.map((item) => {
      const cat = CATEGORIES[item.categoryId] || CATEGORIES.random;
      return `
        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border-2 border-line bg-card text-xs font-heading font-bold text-ink">
          <i data-lucide="${escapeHtml(item.icon)}" class="w-3.5 h-3.5 cat-${cat.id}-text"></i>
          ${state.showLabels ? `<span>${escapeHtml(item.label)}</span>` : ''}
        </span>
      `;
    }).join('');
    refreshIcons(dom.playerChips);
  }
}

function renderLockBadges(badges) {
  if (!dom.badgesLayer) return;
  const locked = (badges || []).filter((b) => b.visible && b.locked);
  dom.badgesLayer.innerHTML = locked.map((b) => `
    <div class="lock-badge" style="left:${b.x.toFixed(1)}px; top:${b.y.toFixed(1)}px;">
      <i data-lucide="lock" class="w-3 h-3"></i>
      <span>Keep</span>
    </div>
  `).join('');
  if (locked.length) refreshIcons(dom.badgesLayer);
}

function updateUnlockButton() {
  const count = state.activeDice.filter((d) => d.locked).length;
  if (!dom.unlockAllBtn || !dom.lockedCountLabel) return;
  dom.lockedCountLabel.textContent = String(count);
  dom.unlockAllBtn.classList.toggle('is-hidden', count === 0);
}

// --- CORE ACTIONS ---
function rollAll() {
  if (controller?.isRolling) return;
  const unlocked = state.activeDice.filter((d) => !d.locked);
  if (unlocked.length === 0) {
    notify('All dice are locked! Click a die to unlock it.', 'info');
    return;
  }

  audio?.ensureCtx();
  audio?.playShake();
  setRollBusy(true);

  const targets = unlocked.map((d) => {
    const faceIndex = Math.floor(Math.random() * 6);
    const prev = d.items[d.faceIndex]?.label;
    const newItem = pickRandomItem(d.categoryId, prev);
    d.items[faceIndex] = newItem;
    d.faceIndex = faceIndex;
    return { index: d.index, faceIndex, newItem };
  });

  if (controller && webglAvailable) {
    controller.rollDice(targets);
  } else {
    finalizeRoll();
  }
}

function rollSingleDie(idx) {
  if (controller?.isRolling) return;
  const d = state.activeDice[idx];
  if (!d) return;
  if (d.locked) {
    d.locked = false;
    controller?.setDieLocked(idx, false);
    updateUnlockButton();
  }
  audio?.ensureCtx();
  audio?.playShake();
  setRollBusy(true);
  const faceIndex = Math.floor(Math.random() * 6);
  const newItem = pickRandomItem(d.categoryId, d.items[d.faceIndex]?.label);
  d.items[faceIndex] = newItem;
  d.faceIndex = faceIndex;
  if (controller && webglAvailable) {
    controller.rollDice([{ index: idx, faceIndex, newItem }]);
  } else {
    finalizeRoll();
  }
}

function finalizeRoll() {
  setRollBusy(false);
  audio?.playSettle();
  renderStoryChips();
  const results = getCurrentRollResults();
  saveToHistory(results);
  broadcastState(results);
}

function setRollBusy(busy) {
  if (!dom.rollBtn) return;
  dom.rollBtn.disabled = busy;
  if (dom.rollBtnLabel) {
    dom.rollBtnLabel.textContent = busy ? 'ROLLING...' : 'ROLL';
  }
}

function toggleDieLock(idx) {
  if (controller?.isRolling) return;
  const d = state.activeDice[idx];
  if (!d) return;
  d.locked = !d.locked;
  audio?.playLock(d.locked);
  controller?.setDieLocked(idx, d.locked);
  renderStoryChips();
  updateUnlockButton();
  broadcastState();
}

function unlockAllDice() {
  state.activeDice.forEach((d) => {
    d.locked = false;
    controller?.setDieLocked(d.index, false);
  });
  audio?.playLock(false);
  renderStoryChips();
  updateUnlockButton();
  broadcastState();
}

function setDiceCount(n) {
  if (!DICE_COUNTS.includes(n)) return;
  state.diceCount = n;
  DICE_COUNTS.forEach((num) => {
    const btn = document.getElementById(`mode-${num}`);
    if (!btn) return;
    btn.classList.toggle('active', num === n);
  });
  audio?.playClick();
  rebuildBoard();
  syncToCloud();
}

function selectDeck(deckId) {
  if (!DECK_ORDER.includes(deckId)) return;
  state.deckId = deckId;
  syncControlsUI();
  audio?.playClick();
  rebuildBoard();
  syncToCloud();
}

function setMixMode(mode) {
  if (!['smart', 'action', 'wild'].includes(mode)) return;
  state.mixMode = mode;
  syncControlsUI();
  audio?.playClick();
  rebuildBoard();
  syncToCloud();
}

function selectDieStyle(styleId) {
  if (!DIE_STYLES.some((s) => s.id === styleId)) return;
  state.styleId = styleId;
  syncControlsUI();
  audio?.playClick();
  controller?.updateDieAppearance({ styleId: state.styleId, labels: state.showLabels });
  syncToCloud();
  broadcastState();
}

function selectScene(sceneId) {
  if (!SCENES.some((s) => s.id === sceneId)) return;
  state.sceneId = sceneId;
  syncControlsUI();
  audio?.playClick();
  controller?.setScene(state.sceneId, isDarkMode());
  syncToCloud();
  broadcastState();
}

function cycleCameraPreset() {
  const cur = CAMERA_PRESET_ORDER.indexOf(state.cameraPreset);
  const next = CAMERA_PRESET_ORDER[(cur + 1) % CAMERA_PRESET_ORDER.length];
  setCameraPreset(next);
}

function setCameraPreset(presetKey, instant = false) {
  const preset = CAMERA_PRESETS[presetKey] || CAMERA_PRESETS.tabletop;
  state.cameraPreset = preset.id;
  if (dom.camCycleLabel) dom.camCycleLabel.textContent = preset.label;
  controller?.setCameraPreset(preset.id, instant);
  broadcastState();
}

function toggleLabels() {
  state.showLabels = !state.showLabels;
  syncLabelsButton();
  controller?.updateDieAppearance({ styleId: state.styleId, labels: state.showLabels });
  renderStoryChips();
  audio?.playClick();
  syncToCloud();
  broadcastState();
}

function syncLabelsButton() {
  if (!dom.btnLabels) return;
  dom.btnLabels.setAttribute('aria-pressed', String(state.showLabels));
  if (state.showLabels) {
    dom.btnLabels.classList.add('bg-green', 'text-on-green');
    dom.btnLabels.classList.remove('bg-card', 'text-ink');
  } else {
    dom.btnLabels.classList.add('bg-card', 'text-ink');
    dom.btnLabels.classList.remove('bg-green', 'text-on-green');
  }
}

function toggleSound() {
  state.soundEnabled = !state.soundEnabled;
  audio?.setMuted(!state.soundEnabled);
  syncSoundButton();
  if (state.soundEnabled) audio?.playClick();
  syncToCloud();
}

function syncSoundButton() {
  if (!dom.btnSound || !dom.soundIconSlot) return;
  dom.btnSound.setAttribute('aria-pressed', String(state.soundEnabled));
  dom.soundIconSlot.innerHTML = state.soundEnabled
    ? '<i data-lucide="volume-2" class="w-4 h-4 text-green-ink"></i>'
    : '<i data-lucide="volume-x" class="w-4 h-4 text-danger-ink"></i>';
  refreshIcons(dom.soundIconSlot);
}

function toggleTheme() {
  const dark = document.documentElement.classList.toggle('dark');
  try {
    localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
  } catch {}
  controller?.setScene(state.sceneId, dark);
  broadcastState();
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
}

function toggleControlPanel(forceClose) {
  if (!dom.controls) return;
  const shouldCollapse = typeof forceClose === 'boolean'
    ? forceClose
    : !dom.controls.classList.contains('is-collapsed');
  dom.controls.classList.toggle('is-collapsed', shouldCollapse);
}

function switchDrawerTab(tab) {
  const isStage = tab === 'stage';
  document.getElementById('tab-stage')?.classList.toggle('is-hidden', !isStage);
  document.getElementById('tab-custom')?.classList.toggle('is-hidden', isStage);
  document.querySelectorAll('[data-drawer-tab]').forEach((btn) => {
    const active = btn.getAttribute('data-drawer-tab') === tab;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });
}

// --- STORY TITLE, SUBTITLE (Fallback to Placeholder) & CHALLENGE PROMPT ---
function syncBannerText() {
  const titleFallback = dom.stageTitleInput?.getAttribute('placeholder') || 'Story Dice';
  const subFallback = dom.stageSubtitleInput?.getAttribute('placeholder') || 'Roll and weave every icon into your story!';
  const titleText = state.customTitle.trim() || titleFallback;
  if (dom.stageTitleDisplay) dom.stageTitleDisplay.textContent = titleText;

  if (dom.promptBanner) {
    dom.promptBanner.classList.toggle('is-hidden', !state.showPrompt);
  }
  if (dom.promptBannerText) {
    const text = state.customSubtitle.trim()
      ? state.customSubtitle.trim()
      : (state.promptIndex > 0 ? STORY_PROMPTS[(state.promptIndex - 1) % STORY_PROMPTS.length] : subFallback);
    dom.promptBannerText.textContent = text;
  }
}

function nextStoryPrompt() {
  state.customSubtitle = '';
  if (dom.stageSubtitleInput) dom.stageSubtitleInput.value = '';
  state.promptIndex = (state.promptIndex % STORY_PROMPTS.length) + 1;
  syncBannerText();
  audio?.playClick();
  saveLocalState();
}

function speakCurrentRoll() {
  if (!('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const words = getCurrentRollResults().map((r) => r.label).join(', ');
    const utter = new SpeechSynthesisUtterance(words);
    utter.rate = 0.92;
    window.speechSynthesis.speak(utter);
  } catch {}
}

// --- SPEAKING TIMER ---
function formatClock(sec) {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function syncTimerUI() {
  if (!dom.timerPill || !dom.timerDisplay || !dom.timerIconSlot) return;
  dom.timerPill.classList.toggle('is-hidden', state.timerDuration <= 0);
  dom.timerDisplay.textContent = formatClock(state.timerRemaining);
  dom.timerIconSlot.innerHTML = state.timerRunning
    ? '<i data-lucide="pause" class="w-4 h-4"></i>'
    : '<i data-lucide="timer" class="w-4 h-4"></i>';
  refreshIcons(dom.timerIconSlot);
}

function toggleSpeakingTimer() {
  if (state.timerDuration <= 0) return;
  if (state.timerRunning) {
    clearInterval(timerInterval);
    timerInterval = null;
    state.timerRunning = false;
  } else {
    if (state.timerRemaining <= 0) state.timerRemaining = state.timerDuration;
    state.timerRunning = true;
    audio?.playClick();
    timerInterval = setInterval(() => {
      state.timerRemaining -= 1;
      if (state.timerRemaining <= 0) {
        state.timerRemaining = 0;
        clearInterval(timerInterval);
        timerInterval = null;
        state.timerRunning = false;
        audio?.playTimerEnd();
        notify("Time's up! Wrap up your story!", 'success');
      }
      syncTimerUI();
    }, 1000);
  }
  syncTimerUI();
}

function resetSpeakingTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
  state.timerRunning = false;
  state.timerRemaining = state.timerDuration;
  syncTimerUI();
}

// --- ROLL HISTORY (with Restore!) ---
function saveToHistory(rollArray) {
  state.rollHistory.unshift(rollArray.map((item) => ({ ...item })));
  if (state.rollHistory.length > 12) state.rollHistory.pop();
  updateHistoryUI();
  syncToCloud();
}

function restoreRoll(histIndex) {
  const saved = state.rollHistory[histIndex];
  if (!saved || !saved.length) return;
  state.diceCount = DICE_COUNTS.includes(saved.length) ? saved.length : state.diceCount;
  DICE_COUNTS.forEach((num) => {
    document.getElementById(`mode-${num}`)?.classList.toggle('active', num === state.diceCount);
  });

  state.activeDice = saved.map((entry, idx) => {
    const catId = entry.categoryId || 'random';
    const items = Array.from({ length: 6 }, () => pickRandomItem(catId));
    items[2] = { icon: entry.icon || 'sparkles', label: entry.label || 'Story' };
    return {
      index: idx,
      categoryId: catId,
      category: CATEGORIES[catId] || CATEGORIES.random,
      items,
      faceIndex: 2,
      locked: false
    };
  });

  if (controller) {
    controller.buildDiceSet(state.activeDice, { labels: state.showLabels, styleId: state.styleId });
  }
  renderStoryChips();
  updateUnlockButton();
  toggleHistory();
  notify('Restored saved roll!', 'success');
  broadcastState();
}

function updateHistoryUI() {
  if (!dom.historyList) return;
  if (!state.rollHistory.length) {
    dom.historyList.innerHTML = '<p class="text-center font-body text-ink-muted font-bold mt-4">No rolls yet. Roll the 3D dice to build your story!</p>';
    return;
  }

  dom.historyList.innerHTML = state.rollHistory.map((roll, index) => {
    const num = state.rollHistory.length - index;
    const chips = roll.map((item) => {
      const cat = CATEGORIES[item.categoryId] || CATEGORIES.random;
      return `
        <span class="inline-flex items-center gap-1.5 bg-surface-muted px-2.5 py-1.5 rounded-xl border-2 border-line-muted text-xs">
          <i data-lucide="${escapeHtml(item.icon)}" class="w-4 h-4 cat-${cat.id}-text"></i>
          <span class="font-heading font-bold text-ink uppercase">${escapeHtml(item.label)}</span>
        </span>
      `;
    }).join('');
    return `
      <div class="bg-card p-3.5 rounded-2xl border-2 border-line shadow-hard-sm mb-3 flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2 min-w-0">
          <span class="bg-ink text-canvas font-mono font-bold px-2 py-0.5 rounded-lg text-xs border border-line">#${num}</span>
          <div class="flex flex-wrap gap-1.5">${chips}</div>
        </div>
        <button type="button" data-restore-roll="${index}" class="btn-chunky bg-surface-muted text-ink px-3 h-8 rounded-xl text-[11px] gap-1 shrink-0">
          <i data-lucide="rotate-ccw" class="w-3.5 h-3.5 text-blue-ink"></i>
          <span>Restore</span>
        </button>
      </div>
    `;
  }).join('');

  dom.historyList.querySelectorAll('[data-restore-roll]').forEach((btn) => {
    btn.addEventListener('click', () => restoreRoll(Number(btn.getAttribute('data-restore-roll'))));
  });
  refreshIcons(dom.historyList);
}

function toggleHistory() {
  if (!dom.historyModal || !dom.historyContent) return;
  if (dom.historyModal.classList.contains('hidden')) {
    updateHistoryUI();
    dom.historyModal.classList.remove('hidden');
    requestAnimationFrame(() => {
      dom.historyModal.classList.remove('opacity-0');
      dom.historyContent.classList.remove('scale-95');
    });
  } else {
    dom.historyModal.classList.add('opacity-0');
    dom.historyContent.classList.add('scale-95');
    setTimeout(() => dom.historyModal.classList.add('hidden'), 200);
  }
}

async function clearHistory() {
  if (!state.rollHistory.length) return;
  let ok = true;
  if (typeof window.showConfirmModal === 'function') {
    ok = await window.showConfirmModal({
      title: 'Clear Roll History?',
      description: 'This removes all saved story rolls from this device.',
      confirmText: 'Clear All',
      cancelText: 'Keep'
    });
  }
  if (!ok) return;
  state.rollHistory = [];
  updateHistoryUI();
  syncToCloud();
  notify('Roll history cleared', 'info');
}

// --- CUSTOM DECK & SHARED COMPONENTS ---
function updateCustomCount() {
  const entries = parseCustomEntries(state.customText);
  if (dom.customCountLabel) {
    dom.customCountLabel.textContent = `${entries.length} ${entries.length === 1 ? 'item' : 'items'}`;
  }
}

function loadSampleCustomDeck() {
  state.customText = DEFAULT_CUSTOM_WORDS.join('\n');
  if (dom.customInput) dom.customInput.value = state.customText;
  updateCustomCount();
  selectDeck('custom');
  setsLib?.markDirty?.();
  notify('Sample custom deck loaded!', 'success');
}

function initSharedComponents() {
  // KlassKitSets for saveable custom story word decks
  if (window.KlassKitSets?.create) {
    setsLib = window.KlassKitSets.create({
      appId: SETS_APP_ID,
      cloudToolKey: 'story_dice_sets',
      useToolSetsTable: true,
      accentColor: 'orange',
      unitLabel: 'word',
      unitLabelPlural: 'words',
      title: 'Story Dice Deck',
      storageKey: 'kk_storydice_active_set',
      libraryKey: 'kk_storydice_sets_library',
      metaKey: 'kk_storydice_sets_meta',
      mountTo: document.getElementById('sets-library-slot'),
      onToast: notify,
      getData: () => ({ text: state.customText, deckId: 'custom' }),
      setData: (payload) => {
        if (payload && typeof payload.text === 'string') {
          state.customText = payload.text;
          if (dom.customInput) dom.customInput.value = state.customText;
          updateCustomCount();
          if (state.deckId === 'custom') rebuildBoard();
        }
      },
      getDefaultData: () => ({ text: DEFAULT_CUSTOM_WORDS.join('\n'), deckId: 'custom' }),
      summarizeSet: (payload) => {
        const count = parseCustomEntries(payload?.text || '').length;
        return `${count} ${count === 1 ? 'word' : 'words'}`;
      }
    });
    setsLib.initLocal?.();
    setsLib.syncFromCloud?.();
  }

  // KlassKitBulkImport for pasting custom story lists
  if (window.KlassKitBulkImport?.create) {
    bulkModal = window.KlassKitBulkImport.create({
      id: 'storydice-bulk-import',
      title: 'Paste Story Words',
      subtitle: 'Add words with optional categories (character, setting, object, action, twist).',
      accentColor: 'orange',
      unitLabel: 'item',
      unitLabelPlural: 'items',
      placeholder: 'Dragon | character\nTreehouse | setting\nMagic Hat | object\nEscape | action\nSudden Storm | twist',
      template: DEFAULT_CUSTOM_WORDS.join('\n'),
      parse: (text) => {
        const items = parseCustomEntries(text);
        return {
          items,
          preview: items.map((x) => `${x.label} (${x.category})`),
          warnings: items.length === 0 ? ['Enter at least one word per line.'] : []
        };
      },
      onImport: (result) => {
        const lines = (result?.items || []).map((x) => `${x.label} | ${x.category}`);
        if (!lines.length) return;
        state.customText = lines.join('\n');
        if (dom.customInput) dom.customInput.value = state.customText;
        updateCustomCount();
        selectDeck('custom');
        setsLib?.markDirty?.();
        notify(`Imported ${lines.length} story words!`, 'success');
      }
    });
  }
}

function openBulkImport() {
  bulkModal?.open?.();
}

// --- SYNC CONTROLS UI ---
function buildDynamicSelectors() {
  if (dom.deckSelector) {
    dom.deckSelector.innerHTML = DECK_ORDER.map((id) => {
      if (id === 'custom') {
        return `
          <button type="button" class="deck-card" data-deck="custom">
            <div class="deck-title">Custom Deck</div>
            <div class="deck-desc">Your own words &amp; sets</div>
          </button>
        `;
      }
      const d = DECKS[id];
      return `
        <button type="button" class="deck-card" data-deck="${d.id}">
          <div class="deck-title">${escapeHtml(d.name)}</div>
          <div class="deck-desc">${escapeHtml(d.desc)}</div>
        </button>
      `;
    }).join('');
    dom.deckSelector.querySelectorAll('[data-deck]').forEach((btn) => {
      btn.addEventListener('click', () => selectDeck(btn.getAttribute('data-deck')));
    });
  }

  if (dom.styleSelector) {
    dom.styleSelector.innerHTML = DIE_STYLES.map((s) => `
      <button type="button" class="seg-pill-btn" data-style="${s.id}">${escapeHtml(s.name)}</button>
    `).join('');
    dom.styleSelector.querySelectorAll('[data-style]').forEach((btn) => {
      btn.addEventListener('click', () => selectDieStyle(btn.getAttribute('data-style')));
    });
  }

  if (dom.sceneSelector) {
    dom.sceneSelector.innerHTML = SCENES.map((s) => `
      <button type="button" class="seg-pill-btn" data-scene="${s.id}">${escapeHtml(s.name)}</button>
    `).join('');
    dom.sceneSelector.querySelectorAll('[data-scene]').forEach((btn) => {
      btn.addEventListener('click', () => selectScene(btn.getAttribute('data-scene')));
    });
  }

  document.querySelectorAll('#mix-group [data-mix]').forEach((btn) => {
    btn.addEventListener('click', () => setMixMode(btn.getAttribute('data-mix')));
  });
}

function syncControlsUI() {
  DICE_COUNTS.forEach((num) => {
    document.getElementById(`mode-${num}`)?.classList.toggle('active', num === state.diceCount);
  });

  document.querySelectorAll('[data-deck]').forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-deck') === state.deckId));
  if (dom.deckActiveLabel) {
    dom.deckActiveLabel.textContent = state.deckId === 'custom' ? 'Custom Deck' : (DECKS[state.deckId]?.name || 'Classic Mix');
  }

  document.querySelectorAll('#mix-group [data-mix]').forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-mix') === state.mixMode));
  document.querySelectorAll('[data-style]').forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-style') === state.styleId));
  document.querySelectorAll('[data-scene]').forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-scene') === state.sceneId));

  if (dom.camCycleLabel) dom.camCycleLabel.textContent = CAMERA_PRESETS[state.cameraPreset]?.label || 'Tabletop';
  if (dom.promptToggle) dom.promptToggle.checked = state.showPrompt;
  if (dom.stageTitleInput) dom.stageTitleInput.value = state.customTitle;
  if (dom.stageSubtitleInput) dom.stageSubtitleInput.value = state.customSubtitle;
  if (dom.customInput) dom.customInput.value = state.customText;
  if (dom.timerSelect) dom.timerSelect.value = String(state.timerDuration);

  syncLabelsButton();
  syncSoundButton();
  syncBannerText();
  syncTimerUI();
  updateCustomCount();
}

// --- BROADCAST CHANNEL SYNC ---
function broadcastState(explicitItems) {
  if (!sdBc || IS_SV_PLAYER) return;
  try {
    const items = explicitItems || getCurrentRollResults();
    sdBc.postMessage({
      type: 'state-update',
      diceCount: state.diceCount,
      showLabels: state.showLabels,
      styleId: state.styleId,
      sceneId: state.sceneId,
      cameraPreset: state.cameraPreset,
      isDark: isDarkMode(),
      items
    });
  } catch {}
}

function wireBroadcast() {
  if (!sdBc) return;
  if (IS_SV_PLAYER) {
    let retryId = null;
    sdBc.onmessage = (evt) => {
      const d = evt?.data;
      if (!d || d.type !== 'state-update') return;
      if (retryId) { clearInterval(retryId); retryId = null; }
      if (typeof d.isDark === 'boolean') {
        document.documentElement.classList.toggle('dark', d.isDark);
      }
      if (d.sceneId && d.sceneId !== state.sceneId) state.sceneId = d.sceneId;
      if (d.styleId && d.styleId !== state.styleId) state.styleId = d.styleId;
      if (typeof d.showLabels === 'boolean') state.showLabels = d.showLabels;
      if (d.cameraPreset && d.cameraPreset !== state.cameraPreset) {
        state.cameraPreset = d.cameraPreset;
        controller?.setCameraPreset(d.cameraPreset, true);
      }
      if (Array.isArray(d.items) && d.items.length) {
        const countChanged = d.items.length !== state.activeDice.length;
        state.diceCount = d.items.length;
        state.activeDice = d.items.map((item, idx) => {
          const catId = item.categoryId || 'random';
          const faces = Array.from({ length: 6 }, () => ({ icon: item.icon || 'sparkles', label: item.label || 'Story' }));
          return {
            index: idx,
            categoryId: catId,
            category: CATEGORIES[catId] || CATEGORIES.random,
            items: faces,
            faceIndex: 2,
            locked: Boolean(item.locked)
          };
        });
        if (controller) {
          controller.setScene(state.sceneId, isDarkMode());
          if (countChanged) {
            controller.buildDiceSet(state.activeDice, { labels: state.showLabels, styleId: state.styleId });
          } else {
            controller.landInstant(state.activeDice.map((die) => ({
              index: die.index,
              faceIndex: 2,
              item: die.items[2],
              category: die.category
            })));
            controller.updateDieAppearance({ styleId: state.styleId, labels: state.showLabels });
            state.activeDice.forEach((die) => controller.setDieLocked(die.index, die.locked));
          }
        }
        renderStoryChips();
      }
    };
    const ping = () => { try { sdBc.postMessage({ type: 'player-ready' }); } catch {} };
    ping();
    retryId = setInterval(ping, 700);
  } else {
    sdBc.onmessage = (evt) => {
      if (evt?.data?.type === 'player-ready') broadcastState();
    };
    document.querySelectorAll('[data-kk-sv-broadcast]').forEach((btn) => {
      btn.addEventListener('click', () => setTimeout(() => broadcastState(), 300));
    });
  }
}

// --- KEYBOARD SHORTCUTS ---
function wireKeyboard() {
  window.addEventListener('keydown', (e) => {
    if (IS_SV_PLAYER) return;
    const tag = (e.target?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) return;

    const k = e.key.toLowerCase();
    if (e.code === 'Space' || k === 'r') {
      e.preventDefault();
      rollAll();
    } else if (k === 'l') {
      toggleLabels();
    } else if (k === 'm') {
      toggleSound();
    } else if (k === 'v') {
      cycleCameraPreset();
    } else if (k === 'h') {
      toggleHistory();
    } else if (k === 'f') {
      toggleFullscreen();
    } else if (k === 'u') {
      unlockAllDice();
    } else if (k === 'escape') {
      if (dom.historyModal && !dom.historyModal.classList.contains('hidden')) toggleHistory();
      else toggleControlPanel(true);
    } else if (['1', '3', '5', '6', '9'].includes(k)) {
      setDiceCount(Number(k));
    }
  });
}

// --- INPUT LISTENERS ---
function wireInputs() {
  dom.promptToggle?.addEventListener('change', (e) => {
    state.showPrompt = Boolean(e.target.checked);
    syncBannerText();
    saveLocalState();
  });

  dom.timerSelect?.addEventListener('change', (e) => {
    state.timerDuration = Number(e.target.value) || 0;
    resetSpeakingTimer();
    saveLocalState();
  });

  dom.stageTitleInput?.addEventListener('input', (e) => {
    state.customTitle = e.target.value;
    syncBannerText();
    saveLocalState();
  });

  dom.stageSubtitleInput?.addEventListener('input', (e) => {
    state.customSubtitle = e.target.value;
    syncBannerText();
    saveLocalState();
  });

  let customDebounce = null;
  dom.customInput?.addEventListener('input', (e) => {
    state.customText = e.target.value;
    updateCustomCount();
    setsLib?.markDirty?.();
    if (customDebounce) clearTimeout(customDebounce);
    customDebounce = setTimeout(() => {
      saveLocalState();
      if (state.deckId === 'custom') rebuildBoard();
    }, 350);
  });

  dom.historyModal?.addEventListener('click', (e) => {
    if (e.target === dom.historyModal) toggleHistory();
  });

  document.addEventListener('fullscreenchange', () => {
    if (!dom.fullscreenIconSlot) return;
    dom.fullscreenIconSlot.innerHTML = document.fullscreenElement
      ? '<i data-lucide="minimize-2" class="w-4 h-4"></i>'
      : '<i data-lucide="maximize-2" class="w-4 h-4"></i>';
    refreshIcons(dom.fullscreenIconSlot);
  });
}

// --- EXPOSE WINDOW GLOBALS (for inline handlers & tests) ---
Object.assign(window, {
  rollAll,
  rollSingleDie,
  setDiceCount,
  selectDeck,
  selectDieStyle,
  selectScene,
  cycleCameraPreset,
  toggleLabels,
  toggleSound,
  toggleTheme,
  toggleFullscreen,
  toggleHistory,
  clearHistory,
  toggleControlPanel,
  switchDrawerTab,
  unlockAllDice,
  nextStoryPrompt,
  speakCurrentRoll,
  toggleSpeakingTimer,
  resetSpeakingTimer,
  loadSampleCustomDeck,
  openBulkImport
});

// Lightweight read-only debug/test state
Object.defineProperty(window, '__STORYDICE_TEST_STATE__', {
  get() {
    return {
      isRolling: Boolean(controller?.isRolling),
      diceCount: state.diceCount,
      deckId: state.deckId,
      mixMode: state.mixMode,
      styleId: state.styleId,
      sceneId: state.sceneId,
      cameraPreset: state.cameraPreset,
      showLabels: state.showLabels,
      lockedCount: state.activeDice.filter((d) => d.locked).length,
      yaw: controller?.yaw ?? 0,
      pitch: controller?.pitch ?? 0,
      webglAvailable
    };
  }
});

// --- BOOTSTRAP ---
async function boot() {
  audio = createAudioFX();
  loadLocalState();
  audio.setMuted(!state.soundEnabled);

  buildDynamicSelectors();
  syncControlsUI();
  wireInputs();
  wireKeyboard();
  wireBroadcast();

  // Initialize Three.js Flat-Vector Stage
  if (dom.mount) {
    controller = createSceneController(dom.mount, {
      reducedMotion: REDUCED_MOTION,
      onError: (err) => {
        console.warn('Story Dice 3D WebGL unavailable:', err);
        webglAvailable = false;
        dom.fallback?.classList.remove('is-hidden');
      },
      onDieClick: (idx, { shiftKey }) => {
        if (shiftKey) rollSingleDie(idx);
        else toggleDieLock(idx);
      },
      onBounce: (intensity) => audio?.playBounce(intensity),
      onRollComplete: () => finalizeRoll(),
      onBadgesUpdate: (badges) => renderLockBadges(badges)
    });
  }

  // Initial dice layout & icons (ensure lucide icons are available for CanvasTextures)
  rebuildBoard();
  if (controller) controller.setCameraPreset(state.cameraPreset, true);
  refreshIcons();

  // Re-render fonts cleanly onto dice faces once Fredoka finishes loading
  if (document.fonts?.ready) {
    document.fonts.ready.then(() => {
      controller?.updateDieAppearance({ styleId: state.styleId, labels: state.showLabels });
    }).catch(() => {});
  }

  // Non-blocking Auth Guard + Cloud Sync + Shared Libraries
  if (!IS_SV_PLAYER) {
    try {
      if (typeof window.requireAuth === 'function') {
        await window.requireAuth();
      }
    } catch {}
    initSharedComponents();
    await loadFromCloud();
  }

  updateHistoryUI();
  window.addEventListener('beforeunload', () => {
    controller?.dispose();
    audio?.dispose();
  });
}

boot();
