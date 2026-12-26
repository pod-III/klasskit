/**
 * Voice Meter 3D — Configuration, Constants & LocalStorage Persistence
 */

export const STORAGE_KEY = 'klasskit_roar_snore_3d_v1';
export const CLOUD_KEY = 'roar-snore-3d';

export const VOICE_PRESETS = {
  silent:  { name: 'Silent',  threshold: 22, color: 'green' },
  whisper: { name: 'Whisper', threshold: 40, color: 'green' },
  group:   { name: 'Group',   threshold: 60, color: 'yellow' },
  active:  { name: 'Active',  threshold: 78, color: 'red' }
};

/**
 * Beast Registry Metadata (all 6 guardian beasts).
 */
export const BEAST_META = {
  dragon: { key: 'dragon', name: 'Ember the Dragon',  short: 'Ember', habitat: 'Starlit Cavern',   icon: 'flame',    implemented: true },
  lion:   { key: 'lion',   name: 'Leo the Lion',      short: 'Leo',   habitat: 'Twilight Savanna', icon: 'crown',    implemented: true },
  tiger:  { key: 'tiger',  name: 'Kira the Tiger',    short: 'Kira',  habitat: 'Bamboo Shrine',    icon: 'zap',      implemented: true },
  owl:    { key: 'owl',    name: 'Luna the Moon Owl', short: 'Luna',  habitat: 'Moonlit Hollow',   icon: 'feather',  implemented: true },
  fox:    { key: 'fox',    name: 'Pip the Star Fox',  short: 'Pip',   habitat: 'Sakura Clearing',  icon: 'sparkles', implemented: true },
  kraken: { key: 'kraken', name: 'Ollie the Kraken',  short: 'Ollie', habitat: 'Coral Lagoon',     icon: 'waves',    implemented: true }
};

export const BEAST_KEYS = Object.keys(BEAST_META);

export const BOSS_LEVELS = [
  { level: 1,  title: 'Grumble Blob',       archetype: 'slime',   variant: 0, target: 42, maxHp: 100, dpsBase: 32, dpsBonus: 36, regenRate: 3 },
  { level: 2,  title: 'Rumble Imp',         archetype: 'goblin',  variant: 0, target: 48, maxHp: 120, dpsBase: 30, dpsBonus: 38, regenRate: 4 },
  { level: 3,  title: 'Frost Stomper',      archetype: 'yeti',    variant: 0, target: 54, maxHp: 145, dpsBase: 28, dpsBonus: 40, regenRate: 5 },
  { level: 4,  title: 'Cinder Crusher',     archetype: 'golem',   variant: 0, target: 60, maxHp: 170, dpsBase: 27, dpsBonus: 42, regenRate: 6 },
  { level: 5,  title: 'Volt-Bot 9000',      archetype: 'mecha',   variant: 0, target: 64, maxHp: 190, dpsBase: 26, dpsBonus: 44, regenRate: 6 },
  { level: 6,  title: 'Gloom Phantom',      archetype: 'phantom', variant: 0, target: 68, maxHp: 215, dpsBase: 25, dpsBonus: 45, regenRate: 7 },
  { level: 7,  title: 'Storm Wyvern',       archetype: 'shadow',  variant: 0, target: 72, maxHp: 240, dpsBase: 25, dpsBonus: 46, regenRate: 7 },
  { level: 8,  title: 'King Mega-Slime',    archetype: 'slime',   variant: 1, target: 75, maxHp: 265, dpsBase: 24, dpsBonus: 48, regenRate: 8 },
  { level: 9,  title: 'Warlord Snarl',      archetype: 'goblin',  variant: 1, target: 78, maxHp: 290, dpsBase: 24, dpsBonus: 49, regenRate: 9 },
  { level: 10, title: 'Blizzard Titan',     archetype: 'yeti',    variant: 1, target: 82, maxHp: 320, dpsBase: 23, dpsBonus: 50, regenRate: 10 },
  { level: 11, title: 'Volcano Colossus',   archetype: 'golem',   variant: 1, target: 86, maxHp: 355, dpsBase: 22, dpsBonus: 52, regenRate: 11 },
  { level: 12, title: 'Supernova Overlord', archetype: 'shadow',  variant: 1, target: 90, maxHp: 400, dpsBase: 22, dpsBonus: 56, regenRate: 12 }
];

export const BATTLE_DURATIONS = {
  quick: { key: 'quick', label: 'Arcade Burst (~8s)', seconds: 0 },
  '60':  { key: '60',    label: '1 Min Speech',       seconds: 60 },
  '120': { key: '120',   label: '2 Min Speech',       seconds: 120 },
  '180': { key: '180',   label: '3 Min Speech',       seconds: 180 },
  '300': { key: '300',   label: '5 Min Speech',       seconds: 300 }
};

export const BELL_TONES = {
  classic: 'Classic Desk Bell',
  double:  'Double Attention Ding',
  chime:   'Warm Classroom Chime'
};

export const BELL_VFX_STYLES = {
  'ripple-banner': 'Golden Rings + Ringing Bell',
  'screen-pulse':  'Full-Stage Attention Glow',
  'minimal-badge': 'Subtle Top Bell Pill'
};

export const STAR_INTERVAL_PRESETS = [15, 30, 60, 120, 180, 300];

export const STAR_BREAK_MODES = {
  'pause':        'Keep Progress (Pause on Noise)',
  'reset-streak': 'Reset Streak to 0 on Noise',
  'lose-star':    'Break Streak & Lose 1 Star'
};

export const DEFAULT_PREFS = {
  mode: 'quiet',
  character: 'dragon',
  micGain: 1.2,
  quietThreshold: 60,
  speechThreshold: 42,
  smoothingLevel: 2,
  sfxVolume: 0.8,
  stars: 0,
  starGoal: 10,
  starIntervalSec: 15,
  starBreakMode: 'reset-streak',
  showStageStars: true,
  autoCalm: true,
  sfxEnabled: true,
  alertSound: 'roar',
  loudLevelIdx: 0,
  battleDuration: 'quick',
  battleCustomSec: 90,
  autoNextBoss: false,
  autoNextBossDelaySec: 3,
  timerMode: 'countdown',
  timerInitialSec: 180,
  timerCelebrate: true,
  bellSoundEnabled: true,
  bellTone: 'classic',
  bellVolume: 0.9,
  bellVfxEnabled: true,
  bellVfxStyle: 'ripple-banner'
};

function clampNum(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function sanitizePrefs(raw) {
  const merged = { ...DEFAULT_PREFS };
  if (raw && typeof raw === 'object') {
    Object.assign(merged, raw);
  }

  if (!['quiet', 'loud'].includes(merged.mode)) {
    merged.mode = DEFAULT_PREFS.mode;
  }

  if (!BEAST_META[merged.character]?.implemented) {
    merged.character = DEFAULT_PREFS.character;
  }

  merged.micGain = clampNum(merged.micGain, 0.5, 3.0, DEFAULT_PREFS.micGain);
  merged.quietThreshold = Math.round(clampNum(merged.quietThreshold, 10, 95, DEFAULT_PREFS.quietThreshold));
  merged.speechThreshold = Math.round(clampNum(merged.speechThreshold, 10, 95, DEFAULT_PREFS.speechThreshold));
  merged.smoothingLevel = Math.round(clampNum(merged.smoothingLevel, 1, 3, DEFAULT_PREFS.smoothingLevel));
  merged.sfxVolume = clampNum(merged.sfxVolume, 0.1, 1.0, DEFAULT_PREFS.sfxVolume);
  merged.stars = Math.max(0, Math.round(clampNum(merged.stars, 0, 999, DEFAULT_PREFS.stars)));
  merged.starGoal = Math.max(1, Math.round(clampNum(merged.starGoal, 1, 100, DEFAULT_PREFS.starGoal)));
  merged.starIntervalSec = Math.round(clampNum(merged.starIntervalSec, 5, 600, DEFAULT_PREFS.starIntervalSec));

  merged.loudLevelIdx = Math.round(clampNum(merged.loudLevelIdx, 0, BOSS_LEVELS.length - 1, DEFAULT_PREFS.loudLevelIdx));
  if (String(merged.battleDuration) === 'custom') {
    merged.battleDuration = 'custom';
  } else if (!BATTLE_DURATIONS[String(merged.battleDuration)]) {
    merged.battleDuration = DEFAULT_PREFS.battleDuration;
  } else {
    merged.battleDuration = String(merged.battleDuration);
  }
  merged.battleCustomSec = Math.round(clampNum(merged.battleCustomSec, 5, 3600, DEFAULT_PREFS.battleCustomSec));
  merged.autoNextBoss = Boolean(merged.autoNextBoss);
  merged.autoNextBossDelaySec = Math.round(clampNum(merged.autoNextBossDelaySec, 1, 30, DEFAULT_PREFS.autoNextBossDelaySec));

  if (!STAR_BREAK_MODES[merged.starBreakMode]) {
    merged.starBreakMode = DEFAULT_PREFS.starBreakMode;
  }
  merged.showStageStars = merged.showStageStars !== false;
  merged.timerInitialSec = Math.max(5, Math.round(clampNum(merged.timerInitialSec, 5, 5999, DEFAULT_PREFS.timerInitialSec)));
  merged.timerMode = merged.timerMode === 'stopwatch' ? 'stopwatch' : 'countdown';

  if (!['roar', 'shhh', 'chime', 'none'].includes(merged.alertSound)) {
    merged.alertSound = DEFAULT_PREFS.alertSound;
  }
  if (!BELL_TONES[merged.bellTone]) {
    merged.bellTone = DEFAULT_PREFS.bellTone;
  }
  merged.bellVolume = clampNum(merged.bellVolume, 0.1, 1.0, DEFAULT_PREFS.bellVolume);
  if (!BELL_VFX_STYLES[merged.bellVfxStyle]) {
    merged.bellVfxStyle = DEFAULT_PREFS.bellVfxStyle;
  }

  merged.autoCalm = Boolean(merged.autoCalm);
  merged.sfxEnabled = Boolean(merged.sfxEnabled);
  merged.timerCelebrate = Boolean(merged.timerCelebrate);
  merged.bellSoundEnabled = Boolean(merged.bellSoundEnabled);
  merged.bellVfxEnabled = Boolean(merged.bellVfxEnabled);

  return merged;
}

export function buildPayload(state) {
  return {
    mode: ['quiet', 'loud'].includes(state.mode) ? state.mode : DEFAULT_PREFS.mode,
    character: BEAST_META[state.character]?.implemented ? state.character : DEFAULT_PREFS.character,
    micGain: state.micGain,
    quietThreshold: state.quietThreshold,
    speechThreshold: state.speechThreshold,
    smoothingLevel: state.smoothingLevel,
    sfxVolume: state.sfxVolume,
    stars: state.stars,
    starGoal: state.starGoal,
    starIntervalSec: state.starIntervalSec,
    starBreakMode: state.starBreakMode,
    showStageStars: Boolean(state.showStageStars),
    autoCalm: Boolean(state.autoCalm),
    sfxEnabled: Boolean(state.sfxEnabled),
    alertSound: state.alertSound,
    loudLevelIdx: Math.max(0, Math.min(BOSS_LEVELS.length - 1, Math.round(Number(state.loudLevelIdx) || 0))),
    battleDuration: String(state.battleDuration || 'quick'),
    battleCustomSec: Math.round(clampNum(state.battleCustomSec, 5, 3600, DEFAULT_PREFS.battleCustomSec)),
    autoNextBoss: Boolean(state.autoNextBoss),
    autoNextBossDelaySec: Math.round(clampNum(state.autoNextBossDelaySec, 1, 30, DEFAULT_PREFS.autoNextBossDelaySec)),
    timerMode: state.timerMode,
    timerInitialSec: state.timerInitialSec,
    timerCelebrate: Boolean(state.timerCelebrate),
    bellSoundEnabled: Boolean(state.bellSoundEnabled),
    bellTone: state.bellTone,
    bellVolume: state.bellVolume,
    bellVfxEnabled: Boolean(state.bellVfxEnabled),
    bellVfxStyle: state.bellVfxStyle
  };
}

export function loadPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return sanitizePrefs(JSON.parse(raw));
    }
  } catch {
    // Ignore storage read/parse errors and return sanitized defaults.
  }
  return sanitizePrefs(null);
}

export function savePrefs(state) {
  if (!state || typeof state !== 'object') return false;
  const payload = buildPayload(state);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}
