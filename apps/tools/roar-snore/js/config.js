/**
 * Roar & Snore — Configuration, Constants & LocalStorage Persistence
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'klasskit_roar_snore_v3';

  const VOICE_PRESETS = {
    silent:  { name: 'Silent',  threshold: 22, color: 'green' },
    whisper: { name: 'Whisper', threshold: 40, color: 'green' },
    group:   { name: 'Group',   threshold: 60, color: 'yellow' },
    active:  { name: 'Active',  threshold: 78, color: 'red' }
  };

  const BEAST_META = {
    dragon: { key: 'dragon', name: 'Ember the Dragon', short: 'Ember', habitat: 'Starlit Cavern',   icon: 'flame' },
    lion:   { key: 'lion',   name: 'Leo the Lion',     short: 'Leo',   habitat: 'Twilight Savanna', icon: 'crown' },
    tiger:  { key: 'tiger',  name: 'Kira the Tiger',   short: 'Kira',  habitat: 'Bamboo Shrine',    icon: 'zap' },
    owl:    { key: 'owl',    name: 'Luna the Moon Owl',short: 'Luna',  habitat: 'Moonlit Hollow',   icon: 'feather' },
    fox:    { key: 'fox',    name: 'Pip the Star Fox', short: 'Pip',   habitat: 'Sakura Clearing',  icon: 'sparkles' },
    kraken: { key: 'kraken', name: 'Ollie the Kraken', short: 'Ollie', habitat: 'Coral Lagoon',     icon: 'waves' }
  };

  const BOSS_LEVELS = [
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

  const BATTLE_DURATIONS = {
    quick: { key: 'quick', label: 'Arcade Burst (~8s)', seconds: 0 },
    '60':  { key: '60',    label: '1 Min Speech',       seconds: 60 },
    '120': { key: '120',   label: '2 Min Speech',       seconds: 120 },
    '180': { key: '180',   label: '3 Min Speech',       seconds: 180 },
    '300': { key: '300',   label: '5 Min Speech',       seconds: 300 }
  };

  const GAUGE_DURATIONS = {
    '30':  { key: '30',  label: '30s Drill',    seconds: 30 },
    '60':  { key: '60',  label: '1 Min Speech', seconds: 60 },
    '120': { key: '120', label: '2 Min Speech', seconds: 120 },
    '180': { key: '180', label: '3 Min Speech', seconds: 180 },
    '300': { key: '300', label: '5 Min Speech', seconds: 300 }
  };

  const BELL_TONES = {
    classic: 'Classic Desk Bell',
    double:  'Double Attention Ding',
    chime:   'Warm Classroom Chime'
  };

  const BELL_VFX_STYLES = {
    'ripple-banner': 'Golden Rings + Ringing Bell',
    'screen-pulse':  'Full-Stage Attention Glow',
    'minimal-badge': 'Subtle Top Bell Pill'
  };

  const STAR_INTERVAL_PRESETS = [15, 30, 60, 120, 180, 300];

  const STAR_BREAK_MODES = {
    'pause':        'Keep Progress (Pause on Noise)',
    'reset-streak': 'Reset Streak to 0 on Noise',
    'lose-star':    'Break Streak & Lose 1 Star'
  };

  const DEFAULT_PREFS = {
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
    bouncyTheme: 'balls',
    bouncyAlert: 'shhh',
    ballCount: 30,
    loudLevelIdx: 0,
    battleDuration: 'quick',
    battleCustomSec: 90,
    autoNextBoss: false,
    autoNextBossDelaySec: 3,
    gaugeSubMode: 'projection',
    gaugeDuration: '120',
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

  function sanitizePrefs(raw) {
    const merged = { ...DEFAULT_PREFS };
    if (raw && typeof raw === 'object') {
      Object.assign(merged, raw);
    }

    if (!['quiet', 'loud', 'gauge', 'bouncy'].includes(merged.mode)) {
      merged.mode = DEFAULT_PREFS.mode;
    }

    if (!BEAST_META[merged.character]) {
      merged.character = DEFAULT_PREFS.character;
    }

    if (merged.bouncyTheme === 'emojis') {
      merged.bouncyTheme = 'faces';
    }
    if (!['balls', 'faces', 'bubbles', 'eyes', 'abc'].includes(merged.bouncyTheme)) {
      merged.bouncyTheme = DEFAULT_PREFS.bouncyTheme;
    }
    if (!['shhh', 'beep', 'off'].includes(merged.bouncyAlert)) {
      merged.bouncyAlert = DEFAULT_PREFS.bouncyAlert;
    }
    if (![15, 30, 50].includes(Number(merged.ballCount))) {
      merged.ballCount = DEFAULT_PREFS.ballCount;
    } else {
      merged.ballCount = Number(merged.ballCount);
    }

    merged.micGain = clampNum(merged.micGain, 0.5, 3.0, DEFAULT_PREFS.micGain);
    merged.quietThreshold = Math.round(clampNum(merged.quietThreshold, 10, 95, DEFAULT_PREFS.quietThreshold));
    merged.speechThreshold = Math.round(clampNum(merged.speechThreshold, 10, 95, DEFAULT_PREFS.speechThreshold));
    merged.smoothingLevel = Math.round(clampNum(merged.smoothingLevel, 1, 3, DEFAULT_PREFS.smoothingLevel));
    merged.sfxVolume = clampNum(merged.sfxVolume, 0.1, 1.0, DEFAULT_PREFS.sfxVolume);
    merged.stars = Math.max(0, Math.round(clampNum(merged.stars, 0, 999, DEFAULT_PREFS.stars)));
    merged.starGoal = Math.max(1, Math.round(clampNum(merged.starGoal, 1, 100, DEFAULT_PREFS.starGoal)));
    merged.starIntervalSec = Math.round(clampNum(merged.starIntervalSec, 5, 600, DEFAULT_PREFS.starIntervalSec));
    if (!STAR_BREAK_MODES[merged.starBreakMode]) {
      merged.starBreakMode = DEFAULT_PREFS.starBreakMode;
    }
    merged.showStageStars = merged.showStageStars !== false;
    merged.loudLevelIdx = Math.round(clampNum(merged.loudLevelIdx, 0, BOSS_LEVELS.length - 1, DEFAULT_PREFS.loudLevelIdx));
    merged.timerInitialSec = Math.max(5, Math.round(clampNum(merged.timerInitialSec, 5, 5999, DEFAULT_PREFS.timerInitialSec)));
    merged.timerMode = merged.timerMode === 'stopwatch' ? 'stopwatch' : 'countdown';

    if (String(merged.battleDuration) === 'custom') {
      merged.battleDuration = 'custom';
    } else if (!BATTLE_DURATIONS[String(merged.battleDuration)]) {
      merged.battleDuration = DEFAULT_PREFS.battleDuration;
    } else {
      merged.battleDuration = String(merged.battleDuration);
    }
    merged.battleCustomSec = Math.max(5, Math.min(3600, Math.round(clampNum(merged.battleCustomSec, 5, 3600, DEFAULT_PREFS.battleCustomSec))));
    merged.autoNextBoss = Boolean(merged.autoNextBoss);
    merged.autoNextBossDelaySec = Math.max(1, Math.min(30, Math.round(clampNum(merged.autoNextBossDelaySec, 1, 30, DEFAULT_PREFS.autoNextBossDelaySec))));
    if (!['projection', 'quiet'].includes(merged.gaugeSubMode)) {
      merged.gaugeSubMode = DEFAULT_PREFS.gaugeSubMode;
    }
    if (!GAUGE_DURATIONS[String(merged.gaugeDuration)]) {
      merged.gaugeDuration = DEFAULT_PREFS.gaugeDuration;
    } else {
      merged.gaugeDuration = String(merged.gaugeDuration);
    }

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

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        return sanitizePrefs(JSON.parse(raw));
      }
    } catch (e) {
      // Ignore storage read/parse errors and return sanitized defaults.
    }
    return sanitizePrefs(null);
  }

  function buildPayload(state) {
    return {
      mode: ['quiet', 'loud', 'gauge', 'bouncy'].includes(state.mode) ? state.mode : DEFAULT_PREFS.mode,
      character: state.character,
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
      bouncyTheme: state.bouncyTheme,
      bouncyAlert: state.bouncyAlert,
      ballCount: state.ballCount,
      loudLevelIdx: state.loudLevelIdx,
      battleDuration: String(state.battleDuration || 'quick'),
      battleCustomSec: Math.max(5, Math.min(3600, Math.round(Number(state.battleCustomSec) || DEFAULT_PREFS.battleCustomSec))),
      autoNextBoss: Boolean(state.autoNextBoss),
      autoNextBossDelaySec: Math.max(1, Math.min(30, Math.round(Number(state.autoNextBossDelaySec) || DEFAULT_PREFS.autoNextBossDelaySec))),
      gaugeSubMode: state.gaugeSubMode || 'projection',
      gaugeDuration: String(state.gaugeDuration || '120'),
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

  function savePrefs(state) {
    if (!state || typeof state !== 'object') return false;
    const payload = buildPayload(state);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      return true;
    } catch (e) {
      return false;
    }
  }

  global.RoarConfig = {
    STORAGE_KEY,
    VOICE_PRESETS,
    BEAST_META,
    BOSS_LEVELS,
    BATTLE_DURATIONS,
    GAUGE_DURATIONS,
    BELL_TONES,
    BELL_VFX_STYLES,
    STAR_INTERVAL_PRESETS,
    STAR_BREAK_MODES,
    DEFAULT_PREFS,
    sanitizePrefs,
    buildPayload,
    loadPrefs,
    savePrefs
  };
})(window);
