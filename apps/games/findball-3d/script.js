/**
 * Magic Cups 3D — Main ES Module Controller
 * Full parity with legacy Magic Cups (findball) + Three.js 3D arcs, tilt peeks,
 * camera orbit/presets, demand-driven rendering, and synced 3D Broadcast (?player=1).
 */
import {
  THEME_KEY,
  STATS_KEY,
  WORKSPACE_KEY,
  SETS_LIBRARY_KEY,
  SETS_META_KEY,
  CLOUD_TOOL_KEY,
  BROADCAST_CHANNEL,
  CUP_STYLES,
  SCENE_THEMES,
  SHUFFLE_PRESETS,
  PROMPT_PRESETS,
  BALL_COLORS,
  TEAM_COLORS,
  STATUS_META,
  CAMERA_PRESETS,
  CAMERA_ORDER,
  FORMATIONS,
  FORMATION_ORDER
} from './js/config.js';
import { createAudioFX } from './js/audio.js';
import { createSceneController } from './js/scene-controller.js';

const IS_PLAYER_WINDOW = new URLSearchParams(window.location ? window.location.search : '').has('player');
const REDUCED_MOTION = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

const bc = typeof window.BroadcastChannel === 'function'
  ? new window.BroadcastChannel(BROADCAST_CHANNEL)
  : null;

const AudioFX = createAudioFX();

const dom = {};
let sceneCtrl = null;
let labelNodes = [];
let currentOrder = [];
let showLabels = false;
let setsLib = null;
let bulkImportModal = null;
let isHydrating = false;
let saveTimeout = null;
let roundToken = 0;
let feedbackTimer = null;
let emptyRevertTimer = null;
let playerRetryInterval = null;
let playerLoadingEl = null;

function loadStats() {
  try {
    const raw = JSON.parse(localStorage.getItem(STATS_KEY) || '{}');
    return { bestStreak: Math.max(0, parseInt(raw.bestStreak, 10) || 0) };
  } catch {
    return { bestStreak: 0 };
  }
}

function saveStats(bestStreak) {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify({ bestStreak }));
  } catch {}
}

const initialStats = loadStats();

const gameState = {
  formation: 'triangle', // 'triangle' | 'row' | '2x2' | '2x3' | '3x3' | 'circle'
  cupCount: 3,
  ballCount: 1,
  shuffleSpeed: 1.1,
  swapsCount: 10,
  shufflePreset: 'classic',
  isShuffling: false,
  isPlaying: false,
  isRevealed: false,
  phase: 'ready',
  ballPositions: [],
  ballPositionSet: new Set(),
  selectedCupIndex: 1,
  selectedBgIndex: 1,
  ballColorIndex: 0,
  cameraPreset: 'front',
  foundBallsCount: 0,
  hadWrongPickThisRound: false,
  wins: 0,
  streak: 0,
  bestStreak: initialStats.bestStreak,
  teamCount: 1,
  teams: [{ name: 'Solo', score: 0 }],
  activeTeam: 0,
  promptMode: false,
  promptTrigger: 'ball',
  promptsText: PROMPT_PRESETS.speaking,
  promptDeckIndex: 0,
  activePrompt: ''
};

// Expose clean test telemetry getter
Object.defineProperty(window, '__FTB3D_TEST_STATE__', {
  configurable: true,
  get() {
    const tel = sceneCtrl ? sceneCtrl.getTelemetry() : {};
    return {
      isPlaying: gameState.isPlaying,
      isShuffling: gameState.isShuffling,
      isRevealed: gameState.isRevealed,
      phase: gameState.phase,
      formation: gameState.formation,
      cupCount: gameState.cupCount,
      ballCount: gameState.ballCount,
      ballPositions: gameState.ballPositions.slice(),
      foundBallsCount: gameState.foundBallsCount,
      selectedCupIndex: gameState.selectedCupIndex,
      selectedBgIndex: gameState.selectedBgIndex,
      ballColorIndex: gameState.ballColorIndex,
      cameraPreset: gameState.cameraPreset,
      promptMode: gameState.promptMode,
      activePrompt: gameState.activePrompt,
      shuffleSpeed: gameState.shuffleSpeed,
      swapsCount: gameState.swapsCount,
      wins: gameState.wins,
      streak: gameState.streak,
      bestStreak: gameState.bestStreak,
      teamCount: gameState.teamCount,
      currentOrder: currentOrder.slice(),
      cupBounds: sceneCtrl ? sceneCtrl.getCupScreenBounds() : [],
      ...tel
    };
  }
});

function cacheDom() {
  const ids = [
    'main-console', 'controls', 'game-area', 'three-mount', 'labels-layer', 'webgl-fallback',
    'webgl-fallback-msg', 'start-btn', 'peek-btn', 'status-badge', 'status-dot', 'status-text',
    'summary-chip-text', 'cup-count-display', 'ball-count-display', 'btn-cup-minus', 'btn-cup-plus',
    'btn-ball-minus', 'btn-ball-plus', 'speed-slider', 'speed-display', 'swaps-badge',
    'team-mode-select', 'team-scoreboard', 'wins-display', 'streak-display', 'best-streak-display',
    'cup-design-selector', 'cup-style-name', 'bg-selector', 'bg-theme-name',
    'ball-color-selector', 'ball-color-name', 'camera-preset-group', 'cam-cycle-label',
    'formation-group', 'formation-name-label', 'formation-cycle-btn', 'formation-cycle-label', 'row-cup-stepper',
    'prompts-input', 'prompt-mode-toggle', 'prompt-trigger-select', 'prompt-count-label',
    'stage-prompt-pill', 'prompt-pill-label', 'prompt-banner', 'prompt-banner-text',
    'sound-btn', 'sound-icon-slot', 'fullscreen-icon-slot', 'theme-icon-slot',
    'tab-stage', 'tab-prompts', 'btn-open-player', 'student-prompt-banner', 'student-prompt-text',
    'student-round-display', 'player-toolbar'
  ];
  ids.forEach((id) => {
    dom[id] = document.getElementById(id);
  });
}

function escapeHTML(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function refreshIcons(root) {
  if (!window.lucide || typeof window.lucide.createIcons !== 'function') return;
  if (root) window.lucide.createIcons({ root });
  else window.lucide.createIcons();
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Crisp flat-vector SVG silhouettes for all 10 3D cup picker buttons
function cupIconSVG(style) {
  const b = style.bg;
  const a = style.accent;
  const r = style.rim;
  switch (style.id) {
    case 1: // Star Cup
      return `<svg viewBox="0 0 64 64" class="w-9 h-9" aria-hidden="true">
        <path d="M18 14 L46 14 L52 54 L12 54 Z" fill="${b}" stroke="#4B5B8F" stroke-width="2.5" stroke-linejoin="round"/>
        <ellipse cx="32" cy="54" rx="22" ry="4" fill="${r}" stroke="#4B5B8F" stroke-width="2"/>
        <path d="M32 23 l3 6 6.5 1-4.8 4.6 1.2 6.4-5.9-3.1-5.9 3.1 1.2-6.4-4.8-4.6 6.5-1z" fill="#F7CE46" stroke="#4B5B8F" stroke-width="1.5"/>
        <circle cx="21" cy="40" r="3" fill="${a}"/>
        <circle cx="44" cy="36" r="2.6" fill="#54BDF4"/>
      </svg>`;
    case 2: // Traffic Cone
      return `<svg viewBox="0 0 64 64" class="w-9 h-9" aria-hidden="true">
        <rect x="8" y="47" width="48" height="9" rx="3" fill="${r}" stroke="#4B5B8F" stroke-width="2.5"/>
        <path d="M27 12 L37 12 L48 48 L16 48 Z" fill="${b}" stroke="#4B5B8F" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M22.5 27 L41.5 27 L44.5 37 L19.5 37 Z" fill="${a}" stroke="#4B5B8F" stroke-width="2"/>
      </svg>`;
    case 3: // Party Hat
      return `<svg viewBox="0 0 64 64" class="w-9 h-9" aria-hidden="true">
        <path d="M32 15 L52 55 L12 55 Z" fill="${b}" stroke="#4B5B8F" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M32 15 L37 55 L27 55 Z" fill="#7AB95C"/>
        <path d="M32 15 L27 55 L12 55 Z" fill="#F4AA44"/>
        <path d="M32 15 L52 55 L37 55 Z" fill="#5AA2D8"/>
        <path d="M32 15 L52 55 L12 55 Z" fill="none" stroke="#4B5B8F" stroke-width="2.5" stroke-linejoin="round"/>
        <circle cx="32" cy="12" r="7" fill="${a}" stroke="#4B5B8F" stroke-width="2.5"/>
      </svg>`;
    case 4: // Magic Hat
      return `<svg viewBox="0 0 64 64" class="w-9 h-9" aria-hidden="true">
        <path d="M18 14 L46 14 L43 49 L21 49 Z" fill="${b}" stroke="#4B5B8F" stroke-width="2.5" stroke-linejoin="round"/>
        <rect x="20.5" y="38" width="23" height="9" fill="${a}" stroke="#4B5B8F" stroke-width="2"/>
        <ellipse cx="32" cy="49" rx="24" ry="6" fill="${b}" stroke="#4B5B8F" stroke-width="2.5"/>
        <circle cx="38" cy="42.5" r="4" fill="${r}" stroke="#4B5B8F" stroke-width="1.5"/>
      </svg>`;
    case 5: // Flower Pot
      return `<svg viewBox="0 0 64 64" class="w-9 h-9" aria-hidden="true">
        <path d="M18 15 L46 15 L52 53 L12 53 Z" fill="${b}" stroke="#4B5B8F" stroke-width="2.5" stroke-linejoin="round"/>
        <rect x="13" y="29" width="38" height="9" rx="3" fill="${a}" stroke="#4B5B8F" stroke-width="2"/>
        <circle cx="26" cy="45" r="5" fill="${r}" stroke="#4B5B8F" stroke-width="1.5"/>
        <circle cx="26" cy="45" r="2" fill="#F7D154"/>
      </svg>`;
    case 6: // Gift Box
      return `<svg viewBox="0 0 64 64" class="w-9 h-9" aria-hidden="true">
        <rect x="12" y="22" width="40" height="32" rx="4" fill="${b}" stroke="#4B5B8F" stroke-width="2.5"/>
        <rect x="10" y="20" width="44" height="10" rx="3" fill="#F9D98F" stroke="#4B5B8F" stroke-width="2.5"/>
        <rect x="27" y="20" width="10" height="34" fill="${a}" stroke="#4B5B8F" stroke-width="2"/>
        <path d="M32 20 C22 8, 13 12, 20 20 Z" fill="${a}" stroke="#4B5B8F" stroke-width="2"/>
        <path d="M32 20 C42 8, 51 12, 44 20 Z" fill="${a}" stroke="#4B5B8F" stroke-width="2"/>
      </svg>`;
    case 7: // Metal Barrel
      return `<svg viewBox="0 0 64 64" class="w-9 h-9" aria-hidden="true">
        <rect x="15" y="13" width="34" height="41" rx="5" fill="${b}" stroke="#4B5B8F" stroke-width="2.5"/>
        <line x1="15" y1="26" x2="49" y2="26" stroke="${r}" stroke-width="3"/>
        <line x1="15" y1="41" x2="49" y2="41" stroke="${r}" stroke-width="3"/>
        <rect x="25" y="28" width="14" height="11" rx="2" fill="${a}" stroke="#4B5B8F" stroke-width="1.8"/>
      </svg>`;
    case 8: // Waffle Cone
      return `<svg viewBox="0 0 64 64" class="w-9 h-9" aria-hidden="true">
        <path d="M32 10 L51 54 L13 54 Z" fill="${b}" stroke="#4B5B8F" stroke-width="2.5" stroke-linejoin="round"/>
        <line x1="25" y1="26" x2="43" y2="54" stroke="${a}" stroke-width="2"/>
        <line x1="39" y1="26" x2="21" y2="54" stroke="${a}" stroke-width="2"/>
        <rect x="14" y="42" width="36" height="5" rx="2.5" fill="${a}" stroke="#4B5B8F" stroke-width="1.8"/>
      </svg>`;
    case 9: // Gold Chalice
      return `<svg viewBox="0 0 64 64" class="w-9 h-9" aria-hidden="true">
        <path d="M16 14 Q32 22 48 14 L42 22 L22 22 Z" fill="${b}" stroke="#4B5B8F" stroke-width="2.2" stroke-linejoin="round"/>
        <rect x="27" y="21" width="10" height="12" rx="2" fill="${b}" stroke="#4B5B8F" stroke-width="2.2"/>
        <path d="M12 54 Q14 33 32 33 Q50 33 52 54 Z" fill="${b}" stroke="#4B5B8F" stroke-width="2.5"/>
        <circle cx="32" cy="45" r="4.5" fill="${a}" stroke="#4B5B8F" stroke-width="1.5"/>
        <circle cx="21" cy="46" r="3" fill="${r}" stroke="#4B5B8F" stroke-width="1.3"/>
        <circle cx="43" cy="46" r="3" fill="${r}" stroke="#4B5B8F" stroke-width="1.3"/>
      </svg>`;
    default: // Teacup
      return `<svg viewBox="0 0 64 64" class="w-9 h-9" aria-hidden="true">
        <path d="M44 33 C55 33, 55 46, 45 46" fill="none" stroke="${b}" stroke-width="6" stroke-linecap="round"/>
        <path d="M44 33 C55 33, 55 46, 45 46" fill="none" stroke="#4B5B8F" stroke-width="2.5" stroke-linecap="round"/>
        <rect x="20" y="18" width="20" height="6" rx="2" fill="${b}" stroke="#4B5B8F" stroke-width="2.2"/>
        <path d="M10 51 Q11 23 30 23 Q49 23 50 51 Z" fill="${b}" stroke="#4B5B8F" stroke-width="2.5"/>
        <path d="M13 36 L47 36" stroke="${a}" stroke-width="4"/>
      </svg>`;
  }
}

// --- THEME, SOUND & FULLSCREEN ---
function syncThemeIcon() {
  const isDark = document.documentElement.classList.contains('dark');
  if (sceneCtrl) sceneCtrl.setMood(isDark);
  if (!dom['theme-icon-slot']) return;
  dom['theme-icon-slot'].innerHTML = `<i data-lucide="${isDark ? 'sun' : 'moon'}" class="w-4 h-4 ${isDark ? 'text-orange' : ''}"></i>`;
  refreshIcons(dom['theme-icon-slot']);
}

function toggleTheme() {
  const nextDark = !document.documentElement.classList.contains('dark');
  if (window.KlassKitTheme && typeof window.KlassKitTheme.applyMode === 'function') {
    window.KlassKitTheme.applyMode(nextDark);
  } else {
    document.documentElement.classList.toggle('dark', nextDark);
  }
  try {
    localStorage.setItem(THEME_KEY, nextDark ? 'dark' : 'light');
  } catch {}
  syncThemeIcon();
}

function syncSoundIcon() {
  if (dom['sound-btn']) dom['sound-btn'].setAttribute('aria-pressed', String(!AudioFX.muted));
  if (!dom['sound-icon-slot']) return;
  dom['sound-icon-slot'].innerHTML = `<i data-lucide="${AudioFX.muted ? 'volume-x' : 'volume-2'}" class="w-4 h-4 ${AudioFX.muted ? 'text-ink-muted' : 'text-green-ink'}"></i>`;
  refreshIcons(dom['sound-icon-slot']);
}

function toggleSound() {
  AudioFX.setMuted(!AudioFX.muted);
  syncSoundIcon();
  if (!AudioFX.muted) AudioFX.playLift();
}

function syncFullscreenIcon() {
  const isFs = Boolean(document.fullscreenElement || document.body.classList.contains('is-stage-fullscreen'));
  if (!dom['fullscreen-icon-slot']) return;
  dom['fullscreen-icon-slot'].innerHTML = `<i data-lucide="${isFs ? 'minimize-2' : 'maximize-2'}" class="w-4 h-4"></i>`;
  refreshIcons(dom['fullscreen-icon-slot']);
}

async function toggleFullscreen() {
  if (document.fullscreenElement) {
    try { await document.exitFullscreen(); } catch {}
    document.body.classList.remove('is-stage-fullscreen');
  } else {
    try {
      await document.documentElement.requestFullscreen();
      document.body.classList.add('is-stage-fullscreen');
    } catch {
      document.body.classList.toggle('is-stage-fullscreen');
    }
  }
  syncFullscreenIcon();
  sceneCtrl?.resize();
}

// --- FLOATING PROJECTED 3D CUP LABELS ---
function syncLabelNodes() {
  const layer = dom['labels-layer'];
  if (!layer) return;
  labelNodes = [];
  const frag = document.createDocumentFragment();
  for (let id = 0; id < gameState.cupCount; id++) {
    const pill = document.createElement('div');
    pill.className = 'cup-pill opacity-0';
    pill.dataset.cupId = String(id);
    pill.textContent = `Cup ${id + 1}`;
    frag.appendChild(pill);
    labelNodes.push(pill);
  }
  layer.replaceChildren(frag);
  updateLabelsByPosition();
}

function updateLabelsByPosition() {
  const isRow = gameState.formation === 'row';
  currentOrder.forEach((cupId, slotIdx) => {
    const pill = labelNodes[cupId];
    if (!pill) return;
    pill.textContent = isRow ? `Cup ${slotIdx + 1}` : `${slotIdx + 1}`;
    pill.classList.toggle('is-compact', !isRow);
  });
}

function setLabelsVisible(visible) {
  showLabels = Boolean(visible);
  labelNodes.forEach((pill) => {
    pill.classList.toggle('opacity-100', showLabels);
    pill.classList.toggle('opacity-0', !showLabels);
  });
}

function positionLabelNodes(projectedList) {
  projectedList.forEach((item) => {
    const pill = labelNodes[item.id];
    if (!pill) return;
    if (!item.visible) {
      pill.style.visibility = 'hidden';
      return;
    }
    pill.style.visibility = 'visible';
    pill.style.transform = `translate3d(${item.x.toFixed(1)}px, ${item.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
  });
}

// --- BROADCAST CHANNEL (3D STUDENT VIEW SYNC) ---
function broadcastFullState() {
  if (!bc || IS_PLAYER_WINDOW) return;
  bc.postMessage({
    type: 'state-update',
    gameState: {
      formation: gameState.formation,
      cupCount: gameState.cupCount,
      ballCount: gameState.ballCount,
      isShuffling: gameState.isShuffling,
      isPlaying: gameState.isPlaying,
      isRevealed: gameState.isRevealed,
      phase: gameState.phase,
      ballPositions: gameState.ballPositions,
      selectedCupIndex: gameState.selectedCupIndex,
      selectedBgIndex: gameState.selectedBgIndex,
      ballColorIndex: gameState.ballColorIndex,
      cameraPreset: gameState.cameraPreset,
      foundBallsCount: gameState.foundBallsCount,
      promptMode: gameState.promptMode,
      activePrompt: gameState.activePrompt
    },
    currentOrder: currentOrder.slice(),
    cupStates: sceneCtrl ? sceneCtrl.getCupStates() : [],
    statusState: dom['status-text']?.textContent || 'READY'
  });
}

function broadcastSwapTween(payload) {
  if (!bc || IS_PLAYER_WINDOW) return;
  bc.postMessage({ type: 'swap-tween', ...payload });
}

function setupStudentReceiver() {
  if (!bc || !IS_PLAYER_WINDOW) return;
  bc.onmessage = ({ data }) => {
    if (!data) return;

    if (playerRetryInterval) {
      clearInterval(playerRetryInterval);
      playerRetryInterval = null;
    }
    playerLoadingEl?.remove();
    playerLoadingEl = null;

    if (data.type === 'swap-tween') {
      if (Array.isArray(data.nextOrder)) currentOrder = data.nextOrder.slice();
      sceneCtrl?.animateSwap(data.cupIdA, data.cupIdB, data.slotA, data.slotB, data.durationMs, {
        hop: data.hop,
        arcDir: data.arcDir
      });
      return;
    }

    if (data.type === 'orbit-tween') {
      if (Array.isArray(data.nextOrder)) currentOrder = data.nextOrder.slice();
      sceneCtrl?.animateOrbitRotate(data.steps, data.durationMs);
      return;
    }

    if (data.type !== 'state-update') return;
    const gs = data.gameState;
    const nextFormation = FORMATIONS[gs.formation] ? gs.formation : 'triangle';
    const needsRebuild =
      nextFormation !== gameState.formation ||
      gs.cupCount !== gameState.cupCount ||
      gs.selectedCupIndex !== gameState.selectedCupIndex ||
      gs.ballColorIndex !== gameState.ballColorIndex;
    const needsScene = gs.selectedBgIndex !== gameState.selectedBgIndex;
    const needsCam = gs.cameraPreset !== gameState.cameraPreset;

    gameState.formation = nextFormation;
    gameState.cupCount = gs.cupCount;
    gameState.ballCount = gs.ballCount;
    gameState.isShuffling = gs.isShuffling;
    gameState.isPlaying = gs.isPlaying;
    gameState.isRevealed = gs.isRevealed;
    gameState.ballPositions = gs.ballPositions;
    gameState.ballPositionSet = new Set(gs.ballPositions);
    gameState.selectedCupIndex = gs.selectedCupIndex;
    gameState.selectedBgIndex = gs.selectedBgIndex;
    gameState.ballColorIndex = gs.ballColorIndex;
    gameState.cameraPreset = gs.cameraPreset || 'front';
    gameState.activePrompt = gs.activePrompt || '';

    if (Array.isArray(data.currentOrder) && data.currentOrder.length === gs.cupCount) {
      currentOrder = data.currentOrder.slice();
    }

    if (needsScene) sceneCtrl?.setScene(gameState.selectedBgIndex);
    if (needsRebuild) {
      sceneCtrl?.rebuildCups(gameState.cupCount, gameState.selectedCupIndex, gameState.ballColorIndex, currentOrder, {
        formation: gameState.formation
      });
      syncLabelNodes();
    } else if (!gameState.isShuffling) {
      sceneCtrl?.syncCupOrderImmediate(currentOrder);
    }
    if (needsCam) sceneCtrl?.setCameraPreset(gameState.cameraPreset, { glide: true });

    if (Array.isArray(data.cupStates)) {
      data.cupStates.forEach((cs) => {
        sceneCtrl?.setCupBallVisible(cs.id, cs.ballVisible, cs.found);
        sceneCtrl?.setCupLift(cs.id, cs.lifted, false);
      });
    }

    const visibleLabels = gs.isPlaying && !gs.isShuffling;
    updateLabelsByPosition();
    setLabelsVisible(visibleLabels);

    if (dom['student-round-display']) dom['student-round-display'].textContent = data.statusState || 'READY';
    if (dom['student-prompt-banner'] && dom['student-prompt-text']) {
      if (gs.activePrompt) {
        dom['student-prompt-text'].textContent = gs.activePrompt;
        dom['student-prompt-banner'].classList.remove('is-hidden');
      } else {
        dom['student-prompt-banner'].classList.add('is-hidden');
      }
    }
  };
}

// --- WORKSPACE, SETS & PERSISTENCE ---
function getPromptList() {
  return String(gameState.promptsText || '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
}

function updatePromptCountLabel() {
  if (!dom['prompt-count-label']) return;
  const count = getPromptList().length;
  dom['prompt-count-label'].textContent = `${count} ${count === 1 ? 'card' : 'cards'}`;
}

function findMatchingPresetKey(speed, swaps) {
  for (const [key, preset] of Object.entries(SHUFFLE_PRESETS)) {
    if (Math.abs(preset.speed - speed) < 0.05 && preset.swaps === swaps) return key;
  }
  return 'custom';
}

function syncPresetButtons() {
  document.querySelectorAll('[data-shuffle-preset]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.shufflePreset === gameState.shufflePreset);
  });
}

function syncCameraPresetUI() {
  const preset = CAMERA_PRESETS[gameState.cameraPreset] || CAMERA_PRESETS.front;
  if (dom['cam-cycle-label']) dom['cam-cycle-label'].textContent = preset.label;
  document.querySelectorAll('[data-camera-preset]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.cameraPreset === preset.key);
  });
}

function syncFormationUI() {
  const f = FORMATIONS[gameState.formation] || FORMATIONS.triangle;
  const isRow = gameState.formation === 'row';
  document.querySelectorAll('[data-formation]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.formation === gameState.formation);
  });
  dom['row-cup-stepper']?.classList.toggle('opacity-45', !isRow);
  if (dom['formation-name-label']) {
    dom['formation-name-label'].textContent = `${f.label} (${gameState.cupCount})`;
  }
  if (dom['formation-cycle-label']) {
    dom['formation-cycle-label'].textContent = f.short;
  }
}

function updateSummaryChip() {
  if (!dom['summary-chip-text']) return;
  const speedLabel = SHUFFLE_PRESETS[gameState.shufflePreset]?.label || `${gameState.shuffleSpeed.toFixed(1)}x`;
  const ballWord = gameState.ballCount === 1 ? 'Ball' : 'Balls';
  const f = FORMATIONS[gameState.formation] || FORMATIONS.triangle;
  if (gameState.formation === 'row') {
    const cupWord = gameState.cupCount === 1 ? 'Cup' : 'Cups';
    dom['summary-chip-text'].textContent = `${gameState.cupCount} ${cupWord} • ${gameState.ballCount} ${ballWord} • ${speedLabel}`;
    return;
  }
  dom['summary-chip-text'].textContent = `${f.label} (${gameState.cupCount}) • ${gameState.ballCount} ${ballWord} • ${speedLabel}`;
}

function normalizeWorkspace(ws) {
  const formation = FORMATIONS[ws?.formation] ? ws.formation : 'triangle';
  const f = FORMATIONS[formation];
  const cupCount = f.count !== null
    ? f.count
    : Math.min(8, Math.max(2, parseInt(ws?.cupCount, 10) || 3));
  const ballCount = Math.min(cupCount - 1, Math.max(1, parseInt(ws?.ballCount, 10) || 1));
  const shuffleSpeed = Math.min(2.5, Math.max(0.5, Number(ws?.shuffleSpeed) || 1.1));
  const swapsCount = Math.min(24, Math.max(4, parseInt(ws?.swapsCount, 10) || 10));
  const cameraPreset = CAMERA_PRESETS[ws?.cameraPreset] ? ws.cameraPreset : 'front';
  return {
    formation,
    cupCount,
    ballCount,
    shuffleSpeed,
    swapsCount,
    selectedCupIndex: Math.min(10, Math.max(1, parseInt(ws?.selectedCupIndex, 10) || 1)),
    selectedBgIndex: Math.min(6, Math.max(1, parseInt(ws?.selectedBgIndex, 10) || 1)),
    ballColorIndex: Math.min(BALL_COLORS.length - 1, Math.max(0, parseInt(ws?.ballColorIndex, 10) || 0)),
    cameraPreset,
    promptMode: Boolean(ws?.promptMode),
    promptTrigger: ws?.promptTrigger === 'every' ? 'every' : 'ball',
    promptsText: typeof ws?.promptsText === 'string' && ws.promptsText.trim()
      ? ws.promptsText
      : PROMPT_PRESETS.speaking,
    teamCount: Math.min(4, Math.max(1, parseInt(ws?.teamCount, 10) || 1))
  };
}

function getWorkspace() {
  return normalizeWorkspace({
    formation: gameState.formation,
    cupCount: gameState.cupCount,
    ballCount: gameState.ballCount,
    shuffleSpeed: gameState.shuffleSpeed,
    swapsCount: gameState.swapsCount,
    selectedCupIndex: gameState.selectedCupIndex,
    selectedBgIndex: gameState.selectedBgIndex,
    ballColorIndex: gameState.ballColorIndex,
    cameraPreset: gameState.cameraPreset,
    promptMode: dom['prompt-mode-toggle'] ? dom['prompt-mode-toggle'].checked : gameState.promptMode,
    promptTrigger: dom['prompt-trigger-select'] ? dom['prompt-trigger-select'].value : gameState.promptTrigger,
    promptsText: dom['prompts-input'] ? dom['prompts-input'].value : gameState.promptsText,
    teamCount: dom['team-mode-select'] ? dom['team-mode-select'].value : gameState.teamCount
  });
}

function applyWorkspace(raw) {
  const wasHydrating = isHydrating;
  isHydrating = true;
  try {
    const ws = normalizeWorkspace(raw);
    gameState.formation = ws.formation;
    gameState.cupCount = ws.cupCount;
    gameState.ballCount = ws.ballCount;
    gameState.shuffleSpeed = ws.shuffleSpeed;
    gameState.swapsCount = ws.swapsCount;
    gameState.shufflePreset = findMatchingPresetKey(ws.shuffleSpeed, ws.swapsCount);
    gameState.selectedCupIndex = ws.selectedCupIndex;
    gameState.selectedBgIndex = ws.selectedBgIndex;
    gameState.ballColorIndex = ws.ballColorIndex;
    gameState.cameraPreset = ws.cameraPreset;
    gameState.promptMode = ws.promptMode;
    gameState.promptTrigger = ws.promptTrigger;
    gameState.promptsText = ws.promptsText;
    gameState.teamCount = ws.teamCount;

    if (dom['prompts-input']) dom['prompts-input'].value = ws.promptsText;
    if (dom['prompt-mode-toggle']) dom['prompt-mode-toggle'].checked = ws.promptMode;
    if (dom['prompt-trigger-select']) dom['prompt-trigger-select'].value = ws.promptTrigger;
    if (dom['speed-slider']) dom['speed-slider'].value = String(Math.round(ws.shuffleSpeed * 10));
    if (dom['team-mode-select']) dom['team-mode-select'].value = String(ws.teamCount);

    resetTeamsState();
    syncFormationUI();
    updateStepperUI();
    updateSpeedSetting(true);
    syncPresetButtons();
    syncCameraPresetUI();
    syncPromptPillUI();
    updatePromptCountLabel();
    highlightSelectedDesign(gameState.selectedCupIndex);
    highlightSelectedBg(gameState.selectedBgIndex);
    highlightSelectedBallColor(gameState.ballColorIndex);
    updateSummaryChip();

    if (!gameState.isPlaying) {
      currentOrder = Array.from({ length: gameState.cupCount }, (_, i) => i);
      sceneCtrl?.setScene(gameState.selectedBgIndex);
      sceneCtrl?.rebuildCups(gameState.cupCount, gameState.selectedCupIndex, gameState.ballColorIndex, currentOrder, {
        formation: gameState.formation
      });
      sceneCtrl?.setCameraPreset(gameState.cameraPreset, { glide: false });
      syncLabelNodes();
      setLabelsVisible(false);
    }
  } finally {
    isHydrating = wasHydrating;
  }
}

function triggerSave() {
  if (isHydrating) return;
  if (setsLib) {
    setsLib.markDirty();
    setsLib.flush();
  }
  if (saveTimeout) clearTimeout(saveTimeout);
  saveTimeout = setTimeout(() => {
    if (setsLib) {
      setsLib.syncNow();
    } else {
      try {
        localStorage.setItem(WORKSPACE_KEY, JSON.stringify(getWorkspace()));
      } catch {}
    }
  }, 900);
}

// --- DRAWER & TABS ---
function switchDrawerTab(tab) {
  document.querySelectorAll('[data-drawer-tab]').forEach((btn) => {
    const active = btn.dataset.drawerTab === tab;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  dom['tab-stage']?.classList.toggle('is-hidden', tab !== 'stage');
  dom['tab-prompts']?.classList.toggle('is-hidden', tab !== 'prompts');
}

function toggleControlPanel(forceHide = null) {
  const controls = dom['controls'];
  if (!controls) return;
  const shouldHide = forceHide === true
    ? true
    : (forceHide === false ? false : !controls.classList.contains('is-collapsed'));
  controls.classList.toggle('is-collapsed', shouldHide);
  setTimeout(() => sceneCtrl?.resize(), 270);
}

// --- STAGE SETUP CONTROLS ---
function setFormation(formKey) {
  if (gameState.isPlaying || !FORMATIONS[formKey]) return;
  gameState.formation = formKey;
  const f = FORMATIONS[formKey];
  gameState.cupCount = f.count !== null
    ? f.count
    : Math.min(8, Math.max(2, gameState.cupCount > 8 ? 3 : gameState.cupCount));
  if (gameState.ballCount >= gameState.cupCount) gameState.ballCount = gameState.cupCount - 1;
  currentOrder = Array.from({ length: gameState.cupCount }, (_, i) => i);
  syncFormationUI();
  updateStepperUI();
  updateSummaryChip();
  sceneCtrl?.rebuildCups(gameState.cupCount, gameState.selectedCupIndex, gameState.ballColorIndex, currentOrder, {
    formation: gameState.formation
  });
  sceneCtrl?.setCameraPreset(gameState.cameraPreset, { glide: true });
  syncLabelNodes();
  setLabelsVisible(false);
  broadcastFullState();
  triggerSave();
}

function cycleFormation() {
  if (gameState.isPlaying) return;
  const idx = FORMATION_ORDER.indexOf(gameState.formation);
  const next = FORMATION_ORDER[(idx + 1) % FORMATION_ORDER.length];
  setFormation(next);
}

function changeCups(delta) {
  if (gameState.isPlaying || gameState.formation !== 'row') return;
  const next = gameState.cupCount + delta;
  if (next >= 2 && next <= 8) {
    gameState.cupCount = next;
    if (gameState.ballCount >= gameState.cupCount) gameState.ballCount = gameState.cupCount - 1;
    currentOrder = Array.from({ length: gameState.cupCount }, (_, i) => i);
    syncFormationUI();
    updateStepperUI();
    updateSummaryChip();
    sceneCtrl?.rebuildCups(gameState.cupCount, gameState.selectedCupIndex, gameState.ballColorIndex, currentOrder, {
      formation: 'row'
    });
    syncLabelNodes();
    setLabelsVisible(false);
    broadcastFullState();
    triggerSave();
  }
}

function changeBalls(delta) {
  if (gameState.isPlaying) return;
  const next = gameState.ballCount + delta;
  if (next >= 1 && next < gameState.cupCount) {
    gameState.ballCount = next;
    updateStepperUI();
    updateSummaryChip();
    broadcastFullState();
    triggerSave();
  }
}

function updateStepperUI() {
  const isRow = gameState.formation === 'row';
  if (dom['cup-count-display']) dom['cup-count-display'].textContent = String(gameState.cupCount);
  if (dom['ball-count-display']) dom['ball-count-display'].textContent = String(gameState.ballCount);
  if (dom['btn-cup-minus']) dom['btn-cup-minus'].disabled = !isRow || gameState.cupCount <= 2;
  if (dom['btn-cup-plus']) dom['btn-cup-plus'].disabled = !isRow || gameState.cupCount >= 8;
  if (dom['btn-ball-minus']) dom['btn-ball-minus'].disabled = gameState.ballCount <= 1;
  if (dom['btn-ball-plus']) dom['btn-ball-plus'].disabled = gameState.ballCount >= gameState.cupCount - 1;
}

function updateSpeedSetting(skipSave = false) {
  const slider = dom['speed-slider'];
  if (!slider) return;
  const speedFactor = (parseInt(slider.value, 10) || 11) / 10;
  gameState.shuffleSpeed = speedFactor;
  if (!skipSave) {
    gameState.shufflePreset = findMatchingPresetKey(speedFactor, gameState.swapsCount);
    syncPresetButtons();
  }
  if (dom['speed-display']) dom['speed-display'].textContent = `${speedFactor.toFixed(1)}x`;
  if (dom['swaps-badge']) dom['swaps-badge'].textContent = `${gameState.swapsCount} moves`;
  updateSummaryChip();
  if (!skipSave) triggerSave();
}

function applyShufflePreset(key) {
  const preset = SHUFFLE_PRESETS[key];
  if (!preset || gameState.isPlaying) return;
  gameState.shufflePreset = key;
  gameState.shuffleSpeed = preset.speed;
  gameState.swapsCount = preset.swaps;
  if (dom['speed-slider']) dom['speed-slider'].value = String(Math.round(preset.speed * 10));
  syncPresetButtons();
  updateSpeedSetting(true);
  triggerSave();
}

function setCameraPreset(presetKey) {
  const key = CAMERA_PRESETS[presetKey] ? presetKey : 'front';
  gameState.cameraPreset = key;
  syncCameraPresetUI();
  sceneCtrl?.setCameraPreset(key, { glide: true });
  broadcastFullState();
  triggerSave();
}

function cycleCameraPreset() {
  const idx = CAMERA_ORDER.indexOf(gameState.cameraPreset);
  const next = CAMERA_ORDER[(idx + 1) % CAMERA_ORDER.length];
  setCameraPreset(next);
}

function resetCameraView() {
  sceneCtrl?.resetCamera(true);
}

// --- TEAMS & STATS HUD ---
function resetTeamsState() {
  gameState.teams = Array.from({ length: gameState.teamCount }, (_, i) => ({
    name: gameState.teamCount === 1 ? 'Solo' : `Team ${i + 1}`,
    score: 0
  }));
  gameState.activeTeam = 0;
  renderTeamScoreboard();
}

function resetScores() {
  gameState.wins = 0;
  gameState.streak = 0;
  gameState.teams.forEach((t) => { t.score = 0; });
  gameState.activeTeam = 0;
  updateWinsHud();
  renderTeamScoreboard();
}

function setTeamCount(val) {
  if (gameState.isShuffling) return;
  gameState.teamCount = Math.min(4, Math.max(1, parseInt(val, 10) || 1));
  resetTeamsState();
  triggerSave();
}

function renderTeamScoreboard() {
  const board = dom['team-scoreboard'];
  if (!board) return;
  const show = gameState.teamCount > 1;
  board.classList.toggle('is-hidden', !show);
  if (!show) return;

  const frag = document.createDocumentFragment();
  gameState.teams.forEach((team, idx) => {
    const chip = document.createElement('div');
    chip.role = 'button';
    chip.tabIndex = 0;
    chip.dataset.teamIdx = String(idx);
    chip.className = `ftb-team-chip ${idx === gameState.activeTeam ? 'is-active-turn' : ''}`;
    chip.innerHTML = `
      <span>${escapeHTML(team.name)}</span>
      <span class="sticker ${TEAM_COLORS[idx % TEAM_COLORS.length]} px-2 py-0.5 rounded-lg text-xs">${team.score}</span>
      <button type="button" class="team-adj-btn" data-team-adj="-1" data-team-idx="${idx}" aria-label="Subtract point from ${escapeHTML(team.name)}" title="-1 point">−</button>
      <button type="button" class="team-adj-btn" data-team-adj="1" data-team-idx="${idx}" aria-label="Add point to ${escapeHTML(team.name)}" title="+1 point">+</button>
    `;
    frag.appendChild(chip);
  });
  board.replaceChildren(frag);
}

function updateWinsHud() {
  if (dom['wins-display']) dom['wins-display'].textContent = String(gameState.wins);
  if (dom['streak-display']) dom['streak-display'].textContent = String(gameState.streak);
  if (dom['best-streak-display']) dom['best-streak-display'].textContent = String(gameState.bestStreak);
}

// --- CUP, SCENE & BALL PICKERS ---
const LEGACY_ASSET_VER = 'v=8';

function renderDesignSelector() {
  const selector = dom['cup-design-selector'];
  if (!selector) return;
  const frag = document.createDocumentFragment();
  CUP_STYLES.forEach((style) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = `cup-select-${style.id}`;
    btn.dataset.cupDesign = String(style.id);
    btn.className = 'picker-card-btn';
    btn.title = style.name;
    btn.setAttribute('aria-label', style.name);
    btn.innerHTML = `
      <div class="w-full aspect-[4/5] bg-canvas rounded-lg flex items-center justify-center overflow-hidden">
        <img src="../findball/cups/cup-${style.id}.webp?${LEGACY_ASSET_VER}" class="w-[86%] h-[86%] object-contain" alt="${escapeHTML(style.name)}" draggable="false" loading="lazy" />
      </div>
    `;
    frag.appendChild(btn);
  });
  selector.replaceChildren(frag);
  highlightSelectedDesign(gameState.selectedCupIndex);
}

function highlightSelectedDesign(index) {
  const style = CUP_STYLES[index - 1] || CUP_STYLES[0];
  if (dom['cup-style-name']) dom['cup-style-name'].textContent = style.name;
  Array.from(dom['cup-design-selector']?.children || []).forEach((btn) => {
    btn.classList.toggle('is-selected', btn.dataset.cupDesign === String(index));
  });
}

function selectCupDesign(index) {
  if (gameState.isPlaying) return;
  gameState.selectedCupIndex = index;
  highlightSelectedDesign(index);
  sceneCtrl?.rebuildCups(gameState.cupCount, index, gameState.ballColorIndex, currentOrder, {
    formation: gameState.formation
  });
  syncLabelNodes();
  setLabelsVisible(false);
  broadcastFullState();
  triggerSave();
}

function renderBgSelector() {
  const selector = dom['bg-selector'];
  if (!selector) return;
  const frag = document.createDocumentFragment();
  SCENE_THEMES.forEach((theme) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = `bg-select-${theme.id}`;
    btn.dataset.bgIndex = String(theme.id);
    btn.className = 'picker-card-btn';
    btn.title = theme.name;
    btn.setAttribute('aria-label', theme.name);
    btn.innerHTML = `
      <div class="w-full aspect-[16/10] bg-canvas rounded-lg overflow-hidden border border-line-muted">
        <img src="../findball/bg/bg-${theme.id}.webp?${LEGACY_ASSET_VER}" class="w-full h-full object-cover object-bottom" alt="${escapeHTML(theme.name)}" draggable="false" loading="lazy" />
      </div>
      <span class="block text-[10px] font-heading font-bold text-ink truncate mt-1 leading-tight">${escapeHTML(theme.name)}</span>
    `;
    frag.appendChild(btn);
  });
  selector.replaceChildren(frag);
  highlightSelectedBg(gameState.selectedBgIndex);
}

function highlightSelectedBg(index) {
  const meta = SCENE_THEMES[index - 1] || SCENE_THEMES[0];
  if (dom['bg-theme-name']) dom['bg-theme-name'].textContent = meta.name;
  Array.from(dom['bg-selector']?.children || []).forEach((btn) => {
    btn.classList.toggle('is-selected', btn.dataset.bgIndex === String(index));
  });
}

function selectBg(index) {
  if (gameState.isPlaying) return;
  gameState.selectedBgIndex = index;
  highlightSelectedBg(index);
  sceneCtrl?.setScene(index);
  broadcastFullState();
  triggerSave();
}

function renderBallColorPicker() {
  const selector = dom['ball-color-selector'];
  if (!selector) return;
  const frag = document.createDocumentFragment();
  BALL_COLORS.forEach((color, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = `ball-color-select-${i}`;
    btn.dataset.ballIndex = String(i);
    btn.className = 'ball-swatch';
    btn.title = color.name;
    btn.setAttribute('aria-label', `${color.name} ball`);
    btn.innerHTML = `<div class="ball-swatch-inner" style="background:${color.value}; box-shadow: inset 3px 3px 0 ${color.light}, inset -3px -3px 0 ${color.dark};"></div>`;
    frag.appendChild(btn);
  });
  selector.replaceChildren(frag);
  highlightSelectedBallColor(gameState.ballColorIndex);
}

function highlightSelectedBallColor(index) {
  if (dom['ball-color-name']) dom['ball-color-name'].textContent = BALL_COLORS[index]?.name || 'Orange';
  Array.from(dom['ball-color-selector']?.children || []).forEach((btn, i) => {
    btn.classList.toggle('active', i === index);
  });
}

function selectBallColor(index) {
  if (gameState.isPlaying) return;
  gameState.ballColorIndex = index;
  highlightSelectedBallColor(index);
  sceneCtrl?.setBallColor(index);
  broadcastFullState();
  triggerSave();
}

// --- CHALLENGE CARDS ---
function syncPromptPillUI() {
  if (dom['prompt-pill-label']) dom['prompt-pill-label'].textContent = `Cards: ${gameState.promptMode ? 'ON' : 'OFF'}`;
  if (dom['stage-prompt-pill']) {
    dom['stage-prompt-pill'].classList.toggle('bg-orange', gameState.promptMode);
    dom['stage-prompt-pill'].classList.toggle('text-on-orange', gameState.promptMode);
    dom['stage-prompt-pill'].classList.toggle('bg-card', !gameState.promptMode);
    dom['stage-prompt-pill'].classList.toggle('text-ink', !gameState.promptMode);
  }
}

function togglePromptQuick() {
  gameState.promptMode = !gameState.promptMode;
  if (dom['prompt-mode-toggle']) dom['prompt-mode-toggle'].checked = gameState.promptMode;
  syncPromptPillUI();
  triggerSave();
}

function applyPromptPreset(key) {
  const text = PROMPT_PRESETS[key];
  if (!text) return;
  gameState.promptsText = text;
  gameState.promptMode = true;
  gameState.promptDeckIndex = 0;
  if (dom['prompts-input']) dom['prompts-input'].value = text;
  if (dom['prompt-mode-toggle']) dom['prompt-mode-toggle'].checked = true;
  syncPromptPillUI();
  updatePromptCountLabel();
  triggerSave();
}

function showNextPrompt() {
  const list = getPromptList();
  if (!gameState.promptMode || list.length === 0) return;
  const promptText = list[gameState.promptDeckIndex % list.length];
  gameState.promptDeckIndex = (gameState.promptDeckIndex + 1) % list.length;
  gameState.activePrompt = promptText;

  if (dom['prompt-banner-text']) dom['prompt-banner-text'].textContent = promptText;
  if (dom['prompt-banner']) {
    dom['prompt-banner'].classList.remove('is-hidden');
    refreshIcons(dom['prompt-banner']);
  }
}

function dismissPromptBanner() {
  gameState.activePrompt = '';
  dom['prompt-banner']?.classList.add('is-hidden');
  broadcastFullState();
}

function speakActivePrompt() {
  if (!gameState.activePrompt) return;
  if (!('speechSynthesis' in window) || typeof window.SpeechSynthesisUtterance !== 'function') return;
  try {
    window.speechSynthesis.cancel();
    const utter = new window.SpeechSynthesisUtterance(gameState.activePrompt);
    utter.lang = 'en-US';
    utter.rate = 0.96;
    window.speechSynthesis.speak(utter);
  } catch {}
}

function setupBulkImport() {
  if (!window.KlassKitBulkImport || typeof window.KlassKitBulkImport.create !== 'function') return;
  bulkImportModal = window.KlassKitBulkImport.create({
    id: 'ftb3d-bulk-import',
    title: 'Paste Questions',
    subtitle: 'Add speaking or grammar cards revealed under cups',
    accentColor: 'orange',
    unitLabel: 'card',
    unitLabelPlural: 'cards',
    guideItems: [
      { label: 'One Per Line', syntax: 'Name 3 wild animals.\nSay a past tense sentence.', color: 'orange', desc: 'Each line becomes a Challenge Card shown when lifting cups.' }
    ],
    options: [
      { id: 'replaceExisting', label: 'Replace current question list', defaultChecked: true }
    ],
    placeholder: 'Name 3 wild animals.\nSay a past tense sentence.\nSpell the word ELEPHANT.',
    template: PROMPT_PRESETS.speaking,
    sample: PROMPT_PRESETS.speaking,
    parse(rawText) {
      const items = String(rawText || '').split('\n').map((s) => s.trim()).filter(Boolean);
      const warnings = [];
      if (rawText.trim() && items.length === 0) warnings.push('Please add at least 1 question line.');
      const badges = items.length ? [{ label: 'Cards Ready', meta: `${items.length}`, tone: 'orange' }] : [];
      return { items, warnings, badges };
    },
    onImport(result, opts) {
      if (!result || !result.items || !result.items.length) return;
      const joined = result.items.join('\n');
      const nextText = (opts && opts.replaceExisting) || !gameState.promptsText.trim()
        ? joined
        : `${gameState.promptsText.trim()}\n${joined}`;
      gameState.promptsText = nextText;
      gameState.promptMode = true;
      gameState.promptDeckIndex = 0;
      if (dom['prompts-input']) dom['prompts-input'].value = nextText;
      if (dom['prompt-mode-toggle']) dom['prompt-mode-toggle'].checked = true;
      syncPromptPillUI();
      updatePromptCountLabel();
      triggerSave();
    }
  });
}

function openBulkImport() {
  bulkImportModal?.open();
}

// --- STATUS & CONTROLS ---
function updateStatus(state, customMsg = '') {
  gameState.phase = state;
  const badge = dom['status-badge'];
  const dot = dom['status-dot'];
  const text = dom['status-text'];
  if (!badge || !dot || !text) return;

  const meta = STATUS_META[state] || STATUS_META.ready;
  badge.className = `px-3 py-1 rounded-full border-2 border-line text-[11px] sm:text-xs font-heading font-bold uppercase tracking-wider flex items-center gap-2 shrink-0 transition-colors ${meta.badge}`;
  dot.className = `w-2.5 h-2.5 rounded-full shrink-0 ${meta.dot}`;

  if (state === 'guessing' && gameState.teamCount > 1) {
    text.textContent = `${gameState.teams[gameState.activeTeam].name.toUpperCase()} • PICK A CUP`;
  } else {
    text.textContent = customMsg || meta.text;
  }
}

function setStartBtnMode(mode) {
  const btn = dom['start-btn'];
  if (!btn) return;
  const base = 'btn-chunky px-5 sm:px-7 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl text-sm sm:text-base tracking-wider flex items-center justify-center gap-2 min-w-[156px] sm:min-w-[180px]';
  if (mode === 'start') {
    btn.className = `${base} bg-green text-on-green`;
    btn.innerHTML = '<i data-lucide="play" class="w-4 h-4 sm:w-5 sm:h-5"></i><span>Start Game</span>';
    btn.disabled = false;
  } else if (mode === 'shuffling') {
    btn.className = `${base} bg-surface-muted text-ink-muted`;
    btn.innerHTML = '<i data-lucide="loader-2" class="w-4 h-4 sm:w-5 sm:h-5 animate-spin"></i><span>Shuffling...</span>';
    btn.disabled = true;
  } else if (mode === 'reset') {
    btn.className = `${base} bg-pink text-on-pink`;
    btn.innerHTML = '<i data-lucide="rotate-ccw" class="w-4 h-4 sm:w-5 sm:h-5"></i><span>Reset Round</span>';
    btn.disabled = false;
  } else if (mode === 'next') {
    btn.className = `${base} bg-green text-on-green`;
    btn.innerHTML = '<i data-lucide="play" class="w-4 h-4 sm:w-5 sm:h-5"></i><span>Next Round</span>';
    btn.disabled = false;
  }
  refreshIcons(btn);
}

function toggleSetupControls(enable) {
  document.querySelectorAll('.btn-stepper').forEach((btn) => { btn.disabled = !enable; });
  if (enable) updateStepperUI();

  if (dom['speed-slider']) {
    dom['speed-slider'].disabled = !enable;
    dom['speed-slider'].style.opacity = enable ? '1' : '0.5';
  }
  if (dom['team-mode-select']) {
    dom['team-mode-select'].disabled = !enable;
    dom['team-mode-select'].style.opacity = enable ? '1' : '0.5';
  }
  document.querySelectorAll('#cup-design-selector button, #bg-selector button, #ball-color-selector .ball-swatch, [data-shuffle-preset], [data-formation]').forEach((btn) => {
    btn.disabled = !enable;
    btn.classList.toggle('opacity-50', !enable);
  });
  if (dom['formation-cycle-btn']) dom['formation-cycle-btn'].disabled = !enable;
}

function feedbackFlash(type) {
  const area = dom['game-area'];
  if (!area) return;
  const cls = type === 'good' ? 'flash-good' : 'flash-bad';
  area.classList.remove('flash-good', 'flash-bad');
  area.classList.add(cls);
  if (feedbackTimer) clearTimeout(feedbackTimer);
  feedbackTimer = setTimeout(() => area.classList.remove(cls), 280);
}

// --- CORE 3D GAME LOOP ---
async function startGame() {
  if (gameState.isShuffling || gameState.isPlaying || !sceneCtrl) return;
  const token = ++roundToken;

  AudioFX.ensureCtx();
  dismissPromptBanner();
  gameState.isPlaying = true;
  gameState.isShuffling = true;
  gameState.isRevealed = false;
  gameState.foundBallsCount = 0;
  gameState.hadWrongPickThisRound = false;
  toggleSetupControls(false);
  setStartBtnMode('shuffling');
  dom['peek-btn']?.classList.add('is-hidden');
  updateStatus('watch');
  toggleControlPanel(true);

  // Smoothly recenter camera to active preset so tracking is always fair
  sceneCtrl.setCameraPreset(gameState.cameraPreset, { glide: true });

  // Place balls randomly
  const available = Array.from({ length: gameState.cupCount }, (_, i) => i);
  gameState.ballPositions = [];
  for (let i = 0; i < gameState.ballCount; i++) {
    const idx = Math.floor(Math.random() * available.length);
    gameState.ballPositions.push(available.splice(idx, 1)[0]);
  }
  gameState.ballPositionSet = new Set(gameState.ballPositions);

  currentOrder = Array.from({ length: gameState.cupCount }, (_, i) => i);
  sceneCtrl.resetAllCupsState(currentOrder);
  setLabelsVisible(false);

  // Lift winning cups with backward tilt peek so whole class sees the hidden ball inside
  AudioFX.playLift();
  gameState.ballPositions.forEach((cupId) => {
    sceneCtrl.setCupBallVisible(cupId, true, false);
    sceneCtrl.setCupLift(cupId, true, false);
  });
  broadcastFullState();
  await wait(REDUCED_MOTION ? 420 : 980);
  if (token !== roundToken) return;

  // Lower cups back down onto the tabletop
  gameState.ballPositions.forEach((cupId) => {
    sceneCtrl.setCupLift(cupId, false, false);
  });
  broadcastFullState();
  await wait(REDUCED_MOTION ? 140 : 420);
  if (token !== roundToken) return;
  AudioFX.playSetDown();

  // Keep ball hidden during shuffle (stays inside cup.root, invisible until lifted)
  gameState.ballPositions.forEach((cupId) => {
    sceneCtrl.setCupBallVisible(cupId, false, false);
  });

  // Execute true 3D arc swaps
  updateStatus('shuffling');
  await performShuffle(token);
  if (token !== roundToken) return;

  gameState.isShuffling = false;
  updateLabelsByPosition();
  setLabelsVisible(true);
  updateStatus('guessing');
  setStartBtnMode('reset');
  dom['peek-btn']?.classList.remove('is-hidden');
  broadcastFullState();
}

async function performShuffle(token) {
  const swaps = gameState.swapsCount || 10;
  const speedMs = Math.max(145, Math.round(390 / (gameState.shuffleSpeed || 1)));
  let lastPairKey = '';

  for (let n = 0; n < swaps; n++) {
    if (token !== roundToken) return;

    // Mix smooth orbital rotations into Triangle & Circle Carousel shuffles!
    const canOrbit = gameState.formation === 'circle' || gameState.formation === 'triangle';
    if (canOrbit && n % 3 === 1) {
      const steps = gameState.formation === 'circle'
        ? (Math.random() < 0.5 ? 1 : -1) * (gameState.shuffleSpeed >= 1.6 ? 2 : 1)
        : (Math.random() < 0.5 ? 1 : -1);
      const nSlots = currentOrder.length;
      const nextOrder = new Array(nSlots);
      for (let s = 0; s < nSlots; s++) {
        nextOrder[(s + steps + nSlots * 4) % nSlots] = currentOrder[s];
      }
      currentOrder = nextOrder;
      AudioFX.playWhoosh(gameState.shuffleSpeed * 0.9);
      bc?.postMessage({
        type: 'orbit-tween',
        steps,
        durationMs: REDUCED_MOTION ? 75 : Math.round(speedMs * 1.15),
        nextOrder: currentOrder.slice()
      });
      await sceneCtrl.animateOrbitRotate(steps, REDUCED_MOTION ? 75 : Math.round(speedMs * 1.15));
      if (token !== roundToken) return;
      if (!REDUCED_MOTION) await wait(20);
      continue;
    }

    let slotA = 0;
    let slotB = 1;
    for (let attempt = 0; attempt < 6; attempt++) {
      slotA = Math.floor(Math.random() * gameState.cupCount);
      slotB = Math.floor(Math.random() * gameState.cupCount);
      while (slotA === slotB) slotB = Math.floor(Math.random() * gameState.cupCount);
      const key = slotA < slotB ? `${slotA}-${slotB}` : `${slotB}-${slotA}`;
      if (gameState.cupCount <= 2 || key !== lastPairKey) {
        lastPairKey = key;
        break;
      }
    }

    const cupIdA = currentOrder[slotA];
    const cupIdB = currentOrder[slotB];
    // Swap logical order immediately
    currentOrder[slotA] = cupIdB;
    currentOrder[slotB] = cupIdA;

    const hop = gameState.shuffleSpeed >= 1.7 && n % 3 === 0;
    const arcDir = n % 2 === 0 ? 1 : -1;

    AudioFX.playWhoosh(gameState.shuffleSpeed);
    broadcastSwapTween({
      cupIdA,
      cupIdB,
      slotA,
      slotB,
      durationMs: REDUCED_MOTION ? 75 : speedMs,
      hop,
      arcDir,
      nextOrder: currentOrder.slice()
    });

    await sceneCtrl.animateSwap(cupIdA, cupIdB, slotA, slotB, REDUCED_MOTION ? 75 : speedMs, {
      hop,
      arcDir
    });
    if (token !== roundToken) return;
    if (!REDUCED_MOTION) await wait(20);
  }
}

function handleCupClick(cupId) {
  if (!gameState.isPlaying || gameState.isShuffling || !sceneCtrl) return;
  const states = sceneCtrl.getCupStates();
  if (!states[cupId] || states[cupId].lifted) return;

  const token = roundToken;
  sceneCtrl.clearHover();
  sceneCtrl.playCupSquish(cupId);
  AudioFX.playLift();

  setTimeout(() => {
    if (token !== roundToken) return;
    const isBall = gameState.ballPositionSet.has(cupId);
    if (isBall) sceneCtrl.setCupBallVisible(cupId, true, true);
    sceneCtrl.setCupLift(cupId, true, false);
    feedbackFlash(isBall ? 'good' : 'bad');

    if (isBall) {
      gameState.foundBallsCount++;
      if (gameState.teamCount > 1) {
        gameState.teams[gameState.activeTeam].score += 1;
        renderTeamScoreboard();
      }
      if (gameState.promptMode) showNextPrompt();

      if (gameState.foundBallsCount >= gameState.ballCount) {
        AudioFX.playWin();
        gameState.wins++;
        gameState.streak = gameState.hadWrongPickThisRound ? 1 : gameState.streak + 1;
        if (gameState.streak > gameState.bestStreak) {
          gameState.bestStreak = gameState.streak;
          saveStats(gameState.bestStreak);
        }
        updateWinsHud();
        updateStatus('win');
        setLabelsVisible(false);
        setStartBtnMode('next');
        dom['peek-btn']?.classList.add('is-hidden');
        // In Row mode lift remaining cups for classic closure; in multi-axis formations keep empty cups down so the winning ball pops!
        if (gameState.formation === 'row') {
          for (let i = 0; i < gameState.cupCount; i++) {
            sceneCtrl.setCupLift(i, true, false);
          }
        }
        if (typeof window.confetti === 'function' && !REDUCED_MOTION) {
          window.confetti({ particleCount: 110, spread: 70, origin: { y: 0.62 } });
        }
      } else {
        AudioFX.playFound();
        const remaining = gameState.ballCount - gameState.foundBallsCount;
        updateStatus('progress', `${gameState.foundBallsCount} FOUND • ${remaining} LEFT`);
      }
    } else {
      AudioFX.playEmpty();
      gameState.hadWrongPickThisRound = true;
      gameState.streak = 0;
      updateWinsHud();
      if (gameState.promptMode && gameState.promptTrigger === 'every') showNextPrompt();
      if (gameState.teamCount > 1) {
        gameState.activeTeam = (gameState.activeTeam + 1) % gameState.teams.length;
        renderTeamScoreboard();
      }
      updateStatus('empty');
      if (emptyRevertTimer) clearTimeout(emptyRevertTimer);
      emptyRevertTimer = setTimeout(() => {
        if (token === roundToken && gameState.isPlaying && !gameState.isRevealed && gameState.foundBallsCount < gameState.ballCount) {
          updateStatus('guessing');
        }
      }, 1050);
    }
    broadcastFullState();
  }, REDUCED_MOTION ? 10 : 90);
}

function revealAllCups() {
  if (!gameState.isPlaying || gameState.isShuffling || !sceneCtrl) return;
  AudioFX.playReveal();
  gameState.isRevealed = true;
  for (let i = 0; i < gameState.cupCount; i++) {
    if (gameState.ballPositionSet.has(i)) sceneCtrl.setCupBallVisible(i, true, true);
    sceneCtrl.setCupLift(i, true, false);
  }
  dom['peek-btn']?.classList.add('is-hidden');
  if (gameState.foundBallsCount < gameState.ballCount) {
    updateStatus('revealed');
    setLabelsVisible(false);
    setStartBtnMode('next');
  }
  broadcastFullState();
}

function resetGame() {
  roundToken++;
  if (emptyRevertTimer) clearTimeout(emptyRevertTimer);
  if (feedbackTimer) clearTimeout(feedbackTimer);
  dom['game-area']?.classList.remove('flash-good', 'flash-bad');

  gameState.isPlaying = false;
  gameState.isShuffling = false;
  gameState.isRevealed = false;
  gameState.ballPositions = [];
  gameState.ballPositionSet.clear();
  gameState.foundBallsCount = 0;
  gameState.activePrompt = '';
  dom['prompt-banner']?.classList.add('is-hidden');
  dom['peek-btn']?.classList.add('is-hidden');

  currentOrder = Array.from({ length: gameState.cupCount }, (_, i) => i);
  sceneCtrl?.resetAllCupsState(currentOrder);
  setLabelsVisible(false);
  toggleSetupControls(true);
  setStartBtnMode('start');
  updateStatus('ready');
  broadcastFullState();
}

function handleStartBtnClick() {
  if (gameState.isShuffling) return;
  if (!gameState.isPlaying) startGame();
  else resetGame();
}

// --- EVENT BINDINGS ---
function bindEvents() {
  dom['start-btn']?.addEventListener('click', handleStartBtnClick);

  dom['cup-design-selector']?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cup-design]');
    if (!btn) return;
    selectCupDesign(parseInt(btn.dataset.cupDesign, 10));
  });

  dom['bg-selector']?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-bg-index]');
    if (!btn) return;
    selectBg(parseInt(btn.dataset.bgIndex, 10));
  });

  dom['ball-color-selector']?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-ball-index]');
    if (!btn) return;
    selectBallColor(parseInt(btn.dataset.ballIndex, 10));
  });

  dom['camera-preset-group']?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-camera-preset]');
    if (!btn) return;
    setCameraPreset(btn.dataset.cameraPreset);
  });

  dom['formation-group']?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-formation]');
    if (!btn) return;
    setFormation(btn.dataset.formation);
  });

  dom['team-scoreboard']?.addEventListener('click', (e) => {
    const adjBtn = e.target.closest('[data-team-adj]');
    if (adjBtn) {
      e.stopPropagation();
      const idx = parseInt(adjBtn.dataset.teamIdx, 10);
      const delta = parseInt(adjBtn.dataset.teamAdj, 10);
      if (gameState.teams[idx]) {
        gameState.teams[idx].score = Math.max(0, gameState.teams[idx].score + delta);
        renderTeamScoreboard();
      }
      return;
    }
    const chip = e.target.closest('[data-team-idx]');
    if (!chip) return;
    gameState.activeTeam = parseInt(chip.dataset.teamIdx, 10);
    renderTeamScoreboard();
    if (gameState.isPlaying && !gameState.isShuffling && !gameState.isRevealed && gameState.foundBallsCount < gameState.ballCount) {
      updateStatus('guessing');
    }
  });

  dom['speed-slider']?.addEventListener('input', () => updateSpeedSetting(false));
  dom['team-mode-select']?.addEventListener('change', (e) => setTeamCount(e.target.value));

  dom['prompts-input']?.addEventListener('input', (e) => {
    gameState.promptsText = e.target.value;
    updatePromptCountLabel();
    triggerSave();
  });
  dom['prompt-mode-toggle']?.addEventListener('change', (e) => {
    gameState.promptMode = e.target.checked;
    syncPromptPillUI();
    triggerSave();
  });
  dom['prompt-trigger-select']?.addEventListener('change', (e) => {
    gameState.promptTrigger = e.target.value === 'every' ? 'every' : 'ball';
    triggerSave();
  });

  dom['btn-open-player']?.addEventListener('click', () => {
    if (window.KlassKitStudentView) {
      window.KlassKitStudentView.broadcast({
        appId: 'findball-3d',
        appTitle: 'Magic Cups 3D',
        url: location.href
      });
      return;
    }
    window.open(
      `${window.location.pathname}?player=1`,
      'find-the-ball-3d-student-view',
      'width=1280,height=800,menubar=no,toolbar=no,location=no,status=no'
    );
  });

  window.addEventListener('klasskit:theme-change', syncThemeIcon);
  document.addEventListener('fullscreenchange', syncFullscreenIcon);

  document.addEventListener('keydown', (e) => {
    const inputModal = document.getElementById('universalInputModal');
    const isAlertOpen = inputModal && !inputModal.classList.contains('hidden');
    const isBulkOpen = bulkImportModal && bulkImportModal.overlay && bulkImportModal.overlay.classList.contains('open');
    const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;
    if (isBulkOpen || isAlertOpen || e.ctrlKey || e.metaKey || e.altKey) return;

    const key = e.key.toLowerCase();
    if (key === 'f') {
      e.preventDefault();
      toggleFullscreen();
    } else if (key === 'v') {
      e.preventDefault();
      resetCameraView();
    } else if (key === 'escape' && dom['controls'] && !dom['controls'].classList.contains('is-collapsed')) {
      toggleControlPanel(true);
    } else if (key === 'r' && gameState.isPlaying && !gameState.isShuffling) {
      e.preventDefault();
      resetGame();
    } else if (key === 'p' && gameState.isPlaying && !gameState.isShuffling && !gameState.isRevealed) {
      e.preventDefault();
      revealAllCups();
    } else if (e.key === ' ' && tag !== 'BUTTON') {
      e.preventDefault();
      if (!gameState.isPlaying) startGame();
      else if (gameState.foundBallsCount >= gameState.ballCount || gameState.isRevealed) resetGame();
    } else if (gameState.isPlaying && !gameState.isShuffling && /^[1-9]$/.test(e.key)) {
      const posIdx = parseInt(e.key, 10) - 1;
      const targetCupId = currentOrder[posIdx];
      if (typeof targetCupId === 'number') {
        e.preventDefault();
        handleCupClick(targetCupId);
      }
    }
  });

  window.addEventListener('beforeunload', () => {
    roundToken++;
    if (saveTimeout) clearTimeout(saveTimeout);
    if (feedbackTimer) clearTimeout(feedbackTimer);
    if (emptyRevertTimer) clearTimeout(emptyRevertTimer);
    if (playerRetryInterval) clearInterval(playerRetryInterval);
    try { window.speechSynthesis?.cancel(); } catch {}
    try { bc?.close(); } catch {}
    AudioFX.dispose();
    sceneCtrl?.dispose();
  });
}

function showWebGLFallback(msg) {
  dom['webgl-fallback']?.classList.remove('is-hidden');
  if (dom['webgl-fallback-msg'] && msg) dom['webgl-fallback-msg'].textContent = msg;
}

function initSceneController() {
  if (!dom['three-mount']) return;
  sceneCtrl = createSceneController(dom['three-mount'], {
    reducedMotion: REDUCED_MOTION,
    isInteractive: () => !IS_PLAYER_WINDOW && gameState.isPlaying && !gameState.isShuffling,
    onCupPick: (cupId) => handleCupClick(cupId),
    onCupHover: () => {
      if (!AudioFX.muted) AudioFX.playTick();
    },
    onLabelsUpdate: (list) => positionLabelNodes(list),
    onError: () => showWebGLFallback('Unable to initialize WebGL on this device. You can switch to the classic 2D version anytime.'),
    onContextLost: () => showWebGLFallback('3D graphics context paused. Restore or reload to continue.'),
    onContextRestored: () => dom['webgl-fallback']?.classList.add('is-hidden')
  });
  if (sceneCtrl) {
    sceneCtrl.setMood(document.documentElement.classList.contains('dark'));
  }
}

// --- INIT ---
async function init() {
  cacheDom();

  if (IS_PLAYER_WINDOW) {
    document.documentElement.classList.add('player-mode');
    document.title = 'Broadcast | Magic Cups 3D';
    ['controls', 'btn-open-player', 'command-center', 'quick-tools', 'stage-hud', 'prompt-banner'].forEach((id) => {
      document.getElementById(id)?.classList.add('is-hidden');
    });
    dom['player-toolbar']?.classList.remove('is-hidden');

    currentOrder = Array.from({ length: gameState.cupCount }, (_, i) => i);
    initSceneController();
    syncLabelNodes();
    setLabelsVisible(false);
    setupStudentReceiver();
    refreshIcons();

    playerLoadingEl = document.createElement('div');
    playerLoadingEl.id = 'player-loading';
    playerLoadingEl.className = 'fixed top-4 right-4 z-[9999] flex items-center gap-2 px-4 py-2 glass-pill rounded-full';
    playerLoadingEl.innerHTML = '<span class="font-heading font-bold text-xs text-ink-muted uppercase tracking-widest">Connecting to teacher...</span>';
    document.body.appendChild(playerLoadingEl);

    const ping = () => bc?.postMessage({ type: 'player-ready' });
    ping();
    playerRetryInterval = setInterval(ping, 1500);
    return;
  }

  if (typeof window.requireAuth === 'function') {
    try { await window.requireAuth(); } catch {}
  }

  syncThemeIcon();
  syncSoundIcon();
  syncFullscreenIcon();
  renderDesignSelector();
  renderBgSelector();
  renderBallColorPicker();
  setupBulkImport();
  initSceneController();
  bindEvents();

  if (bc) {
    bc.onmessage = (evt) => {
      if (evt.data?.type === 'player-ready') broadcastFullState();
    };
  }

  if (window.KlassKitSets && typeof window.KlassKitSets.create === 'function') {
    setsLib = window.KlassKitSets.create({
      id: 'findball-3d',
      appId: 'findball-3d',
      title: 'Saved Question Sets',
      accentColor: 'orange',
      unitLabel: 'set',
      unitLabelPlural: 'sets',
      untitledLabel: 'Untitled Set',
      unsavedSessionLabel: 'Unsaved Session',
      mountBar: '#sets-library-slot',
      inlineLibrary: true,
      enableCtrlS: true,
      storageKey: WORKSPACE_KEY,
      libraryKey: SETS_LIBRARY_KEY,
      metaKey: SETS_META_KEY,
      cloudToolKey: CLOUD_TOOL_KEY,
      useToolSetsTable: true,
      getWorkspace,
      serializeSet: (ws) => normalizeWorkspace(ws),
      deserializeSet: (rec) => normalizeWorkspace(rec),
      getSetMeta: (rec) => {
        const n = normalizeWorkspace(rec);
        const count = String(n.promptsText || '').split('\n').filter((s) => s.trim()).length;
        return `${n.cupCount} cups • ${count} cards`;
      },
      isWorkspacePristine: () => false,
      applyWorkspace,
      createBlankWorkspace: () => applyWorkspace({}),
      parseCloudPayload: (raw) => {
        if (!raw || typeof raw !== 'object') return {};
        if (raw.workspace || Array.isArray(raw.sets) || raw.meta || raw.deletedIds) {
          return {
            workspace: raw.workspace ? normalizeWorkspace(raw.workspace) : null,
            sets: Array.isArray(raw.sets) ? raw.sets : [],
            meta: raw.meta,
            deletedIds: raw.deletedIds
          };
        }
        return {};
      },
      buildCloudPayload: ({ workspace, sets, meta, deletedIds, useToolSetsTable }) => {
        const ws = normalizeWorkspace(workspace);
        const base = {
          cupCount: ws.cupCount,
          ballCount: ws.ballCount,
          shuffleSpeed: ws.shuffleSpeed,
          selectedCupIndex: ws.selectedCupIndex,
          selectedBgIndex: ws.selectedBgIndex,
          ballColorIndex: ws.ballColorIndex,
          workspace: ws,
          meta,
          deletedIds
        };
        return useToolSetsTable ? base : { ...base, sets };
      }
    });

    isHydrating = true;
    try {
      const boot = setsLib.initLocal();
      applyWorkspace(boot?.workspace || {});
      setsLib.renderBar();
      await setsLib.syncFromCloud();
    } finally {
      isHydrating = false;
    }
  } else {
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(WORKSPACE_KEY) || 'null');
    } catch {}
    applyWorkspace(saved || {});
  }

  updateStatus('ready');
  updateWinsHud();
  updateSummaryChip();
  refreshIcons();
}

// Export public API for inline onclick attributes
window.switchDrawerTab = switchDrawerTab;
window.toggleControlPanel = toggleControlPanel;
window.changeCups = changeCups;
window.changeBalls = changeBalls;
window.applyShufflePreset = applyShufflePreset;
window.setCameraPreset = setCameraPreset;
window.cycleCameraPreset = cycleCameraPreset;
window.resetCameraView = resetCameraView;
window.setFormation = setFormation;
window.cycleFormation = cycleFormation;
window.setTeamCount = setTeamCount;
window.resetScores = resetScores;
window.toggleTheme = toggleTheme;
window.toggleSound = toggleSound;
window.toggleFullscreen = toggleFullscreen;
window.togglePromptQuick = togglePromptQuick;
window.applyPromptPreset = applyPromptPreset;
window.openBulkImport = openBulkImport;
window.speakActivePrompt = speakActivePrompt;
window.dismissPromptBanner = dismissPromptBanner;
window.revealAllCups = revealAllCups;
window.startGame = startGame;
window.resetGame = resetGame;

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
