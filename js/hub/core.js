// KlassKit Hub — Core Config, State, Storage, Audio, Theme & Tooltips

// ============================================
// REFACTORED script.js - KlassKit Hub
// Optimized for performance, reduced redundancy
// ============================================

// --- CONSTANTS & CONFIG ---
const CONFIG = {
  helpUrl: "https://forms.gle/VRqg4f3KFHoJXFUu9",
  dataSource: "games.json",
  maxRecentGames: 5,
  maxTabs: 20,
  debounceDelay: 300,
  loadTimeout: 5000,
  storageKeys: {
    theme: "theme_hub",
    colorTheme: "klasskit_colorTheme",
    recent: "recentGameIds",
    sound: "soundMuted",
    favorites: "favoriteGames",
    tabs: "openTabs",
    tabGroups: "tabGroups",
    pinned: "pinnedGameIds",
    homeView: "klasskit_homeView",
    viewMode: "klasskit_viewMode",
    lastReadAnn: "klasskit_lastReadAnn",
    recentCollapsed: "klasskit_recentCollapsed",
    mostUsedCollapsed: "klasskit_mostUsedCollapsed",
    timerVisible: "klasskit_timerVisible",
    timerPosition: "klasskit_timerPosition",
    timerDuration: "klasskit_timerDuration",
    librarySort: "klasskit_librarySort",
    reduceMotion: "klasskit_reduceMotion",
    defaultHome: "klasskit_defaultHome",
    showRecent: "klasskit_showRecent",
    autoExpandGroup: "klasskit_autoExpandGroup",
    tabHistory: "kk_tab_history"
  }
};

const HUB_STORAGE_KEY_SET = new Set(Object.values(CONFIG.storageKeys));

// --- UTILITIES ---
const Utils = {
  escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  debounce(fn, delay) {
    let timer;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), delay);
    };
  },

  getColorClass(colorName, prefix = 'bg') {
    const baseColor = colorName.replace('text-', '').split('-')[0];
    const colorMap = {
      pink: `${prefix}-pink`,
      orange: `${prefix}-orange`,
      green: `${prefix}-green`,
      blue: `${prefix}-blue`,
      red: `${prefix}-red-500`,
      slate: `${prefix}-slate-500`
    };
    return colorMap[baseColor] || `${prefix}-dark dark:${prefix}-slate-700`;
  },

  renderAppIcon(gameOrIcon, className = 'w-5 h-5', { alt = '', decorative = true } = {}) {
    const iconVal = typeof gameOrIcon === 'string'
      ? gameOrIcon
      : (gameOrIcon?.iconImage || gameOrIcon?.icon || 'box');
    const isImage = /^(?:\.?\/|https?:\/\/|data:image\/)/.test(iconVal)
      || /\.(?:webp|png|jpe?g|svg|gif)$/i.test(iconVal);
    if (isImage) {
      const safeSrc = this.escapeHtml(iconVal);
      const safeAlt = decorative ? '' : this.escapeHtml(alt || gameOrIcon?.title || '');
      const aria = decorative ? 'aria-hidden="true"' : '';
      return `<img src="${safeSrc}" alt="${safeAlt}" class="${className} object-contain select-none pointer-events-none" loading="lazy" decoding="async" draggable="false" ${aria}>`;
    }
    const safeIcon = this.escapeHtml(iconVal);
    const aria = decorative ? 'aria-hidden="true"' : '';
    return `<i data-lucide="${safeIcon}" class="${className}" ${aria}></i>`;
  },

  _iconRefreshPending: false,
  _pendingContainers: new Set(),
  refreshIcons(container) {
    this._pendingContainers.add(container || document);
    if (this._iconRefreshPending) return;
    this._iconRefreshPending = true;
    requestAnimationFrame(() => {
      this._iconRefreshPending = false;
      const containers = Array.from(this._pendingContainers);
      this._pendingContainers.clear();
      if (!window.lucide?.createIcons) return;
      if (containers.includes(document)) {
        window.lucide.createIcons();
      } else {
        containers.forEach(c => {
          if (c && typeof c.querySelectorAll === 'function') {
            window.lucide.createIcons({ root: c });
          }
        });
      }
    });
  }
};

// --- STATE MANAGEMENT ---
const State = {
  games: [],
  gameMap: new Map(), // O(1) lookup by ID
  activeGame: null,
  metadata: null,
  userProfile: null,
  filters: { category: 'all', searchTerm: '', difficulty: 'all', quickFilter: 'all', sort: 'az', tags: [] },

  isPro() {
    return this.userProfile?.role === 'pro' || this.userProfile?.role === 'admin';
  },

  isAdmin() {
    return this.userProfile?.role === 'admin';
  },

  setGames(data) {
    const gamesList = data.games || data;
    this.games = gamesList.sort((a, b) => a.title.localeCompare(b.title));
    // Build lookup map
    this.gameMap.clear();
    for (const game of this.games) {
      this.gameMap.set(game.id, game);
    }
    if (data.metadata) this.metadata = data.metadata;
  },

  getFilteredGames() {
    const { category, searchTerm, difficulty, tags } = this.filters;
    const searchLower = searchTerm.toLowerCase().trim();
    const tagSet = tags.length > 0 ? new Set(tags) : null;

    const filtered = this.games.filter(game => {
      if (game.active === false) return false;

      // Privilege Check: Hide pro games if user is not pro
      if (game.pro && !this.isPro()) return false;

      // Admin Check: Hide admin-only games if user is not admin
      if (game.adminOnly && !this.isAdmin()) return false;

      const matchesCategory = category === 'all' ||
        (category === 'featured' ? game.featured === true : game.category === category);
      if (!matchesCategory) return false;

      if (difficulty !== 'all' && game.difficulty && game.difficulty !== difficulty) return false;
      if (tagSet && !game.tags?.some(tag => tagSet.has(tag))) return false;

      if (!searchLower) return true;

      const title = game.title.toLowerCase();
      const description = (game.description || "").toLowerCase();
      const cat = game.category.toLowerCase();

      return title.includes(searchLower) ||
        description.includes(searchLower) ||
        cat.includes(searchLower) ||
        (searchLower === 'new' && game.new) ||
        game.tags?.some(tag => tag.toLowerCase().includes(searchLower));
    });

    if (!searchLower) {
      return filtered.sort((a, b) => a.title.localeCompare(b.title));
    }

    const scoreMap = new Map();
    for (const game of filtered) {
      scoreMap.set(game.id, this._searchScore(game, searchLower));
    }

    return filtered.sort((a, b) => {
      const scoreDiff = scoreMap.get(b.id) - scoreMap.get(a.id);
      if (scoreDiff !== 0) return scoreDiff;
      return a.title.localeCompare(b.title);
    });
  },

  _searchScore(game, term) {
    const title = game.title.toLowerCase();
    let score = 0;
    if (title === term) score += 100;
    else if (title.startsWith(term)) score += 80;
    else if (title.includes(term)) score += 60;
    if ((game.description || '').toLowerCase().includes(term)) score += 40;
    if (game.category.toLowerCase().includes(term)) score += 30;
    if (game.tags?.some(tag => tag.toLowerCase().includes(term))) score += 20;
    return score;
  },

  getGameById(id) {
    return this.gameMap.get(id) || null;
  }
};

// --- STORAGE ---
const Storage = {
  _cache: new Map(),

  invalidate(key) {
    if (key) this._cache.delete(key);
    else this._cache.clear();
  },

  get(key, fallback = null) {
    if (this._cache.has(key)) {
      const cached = this._cache.get(key);
      return cached === undefined ? fallback : cached;
    }
    try {
      const item = localStorage.getItem(key);
      if (item === null) {
        this._cache.set(key, undefined);
        return fallback;
      }
      const parsed = JSON.parse(item);
      this._cache.set(key, parsed);
      return parsed;
    } catch (error) {
      console.warn(`Storage read error for "${key}":`, error);
      return fallback;
    }
  },

  set(key, value) {
    try {
      const serialized = JSON.stringify(value);
      if (localStorage.getItem(key) === serialized) {
        this._cache.set(key, value);
        return true;
      }
      localStorage.setItem(key, serialized);
      this._cache.set(key, value);
      if (key === CONFIG.storageKeys.pinned && typeof PinnedGames !== 'undefined') {
        PinnedGames.invalidate?.();
      }

      // If this is a hub key, trigger a cloud save in background
      if (HUB_STORAGE_KEY_SET.has(key)) {
        this.triggerCloudSave();
      }
      return true;
    } catch (error) {
      console.error(`Storage write error for "${key}":`, error);
      return false;
    }
  },

  remove(key) {
    try {
      localStorage.removeItem(key);
      this._cache.delete(key);
      if (key === CONFIG.storageKeys.pinned && typeof PinnedGames !== 'undefined') {
        PinnedGames.invalidate?.();
      }
      if (HUB_STORAGE_KEY_SET.has(key)) {
        this.triggerCloudSave();
      }
    } catch (error) {
      console.error(`Storage remove error for "${key}":`, error);
    }
  },

  _saveTimeout: null,
  cancelPendingCloudSave() {
    if (this._saveTimeout) {
      clearTimeout(this._saveTimeout);
      this._saveTimeout = null;
    }
  },
  triggerCloudSave() {
    if (this._saveTimeout) clearTimeout(this._saveTimeout);
    this._saveTimeout = setTimeout(async () => {
      if (typeof isSandbox === 'function' && isSandbox()) return;
      const user = await getUser();
      if (!user) return;

      const hubState = {};
      Object.keys(CONFIG.storageKeys).forEach(keyName => {
        const key = CONFIG.storageKeys[keyName];
        const val = this.get(key);
        if (val !== null) hubState[key] = val;
      });

      console.log('[CloudPersistence] Saving hub state...', hubState);
      await saveProgress('klasskit_hub', hubState);
    }, 2000); // Debounce to avoid excessive writes
  },

  async syncWithCloud() {
    if (typeof isSandbox === 'function' && isSandbox()) return false;
    const user = await getUser();
    if (!user) return false;

    console.log('[CloudPersistence] Syncing with cloud...');
    const cloudHubState = await loadProgress('klasskit_hub');
    let changed = false;

    if (cloudHubState) {
      console.log('[CloudPersistence] Found cloud state:', cloudHubState);
      Object.keys(cloudHubState).forEach(key => {
        const localVal = localStorage.getItem(key);
        const cloudVal = JSON.stringify(cloudHubState[key]);
        if (localVal !== cloudVal) {
          localStorage.setItem(key, cloudVal);
          this._cache.set(key, cloudHubState[key]);
          changed = true;
        }
      });
      if (changed && typeof PinnedGames !== 'undefined') {
        PinnedGames.invalidate?.();
      }
    }

    // Preserve legacy Rainbow theme for existing accounts active in the past 30 days
    // that haven't explicitly saved a theme preference yet.
    const themeKey = CONFIG.storageKeys.colorTheme;
    const hasCloudTheme = Boolean(cloudHubState && cloudHubState[themeKey]);
    const hasLocalTheme = Boolean(localStorage.getItem(themeKey));
    if (!hasCloudTheme && !hasLocalTheme && typeof db !== 'undefined') {
      try {
        const { data: latestProgress } = await db
          .from('user_progress')
          .select('updated_at')
          .eq('user_id', user.id)
          .order('updated_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        const updatedAtMs = latestProgress?.updated_at ? Date.parse(latestProgress.updated_at) : NaN;
        const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
        if (Number.isFinite(updatedAtMs) && (Date.now() - updatedAtMs) <= thirtyDaysMs) {
          localStorage.setItem(themeKey, JSON.stringify('rainbow'));
          this._cache.set(themeKey, 'rainbow');
          this.triggerCloudSave();
          changed = true;
        }
      } catch (err) {
        console.warn('[CloudPersistence] Legacy theme check skipped:', err);
      }
    }

    return changed;
  }
};

// AudioEngine lives in ./js/hub/audio.js (semantic Web Audio engine)

// --- THEME ---
const Theme = {
  colorThemes: (window.KlassKitTheme?.THEMES || [
    {
      id: 'nusantara',
      label: 'Nusantara',
      tagline: 'Batik Indigo & Emas (Default)',
      swatches: ['#26468F', '#E5A229', '#C95B34', '#FAF7F0']
    },
    {
      id: 'rainbow',
      label: 'Rainbow',
      tagline: 'Classic Colorful KlassKit',
      swatches: ['#ff4785', '#ff7e33', '#00d063', '#1ea7fd']
    },
    {
      id: 'sunset-coral',
      label: 'Sunset Coral',
      tagline: 'Warm Editorial',
      swatches: ['#d43f35', '#e5a135', '#b85612', '#fff8ee']
    },
    {
      id: 'berry-pop',
      label: 'Berry Pop',
      tagline: 'Expressive & High-Energy',
      swatches: ['#c0267d', '#6b2158', '#f472b6', '#faf5ff']
    },
    {
      id: 'solaris-gold',
      label: 'Solaris Gold',
      tagline: 'High-Contrast Command',
      swatches: ['#facc15', '#18181b', '#f59e0b', '#f8f9fa']
    },
    {
      id: 'cobalt-lime',
      label: 'Cobalt & Lime',
      tagline: 'Crisp & Modern',
      swatches: ['#a3e635', '#0f294a', '#38bdf8', '#f4f8fb']
    },
    {
      id: 'paper',
      label: 'B&W Paper',
      tagline: 'Ink & Worksheet Minimal',
      swatches: ['#111111', '#52525b', '#d4d4d8', '#faf9f6']
    },
    {
      id: 'earthy',
      label: 'Earthy',
      tagline: 'Warm Parchment & Terracotta',
      swatches: ['#4D6B45', '#A84A32', '#C9963B', '#EFE8D8']
    },
    {
      id: 'sky',
      label: 'Sky',
      tagline: 'Airy & High-Energy',
      swatches: ['#1DA1F2', '#FFE066', '#8BA3E3', '#F2F8FD']
    },
    {
      id: 'forest',
      label: 'Forest',
      tagline: 'Botanical & Calm',
      swatches: ['#183B2B', '#108A4E', '#B5CE4B', '#F4F1E4']
    }
  ]).map(({ id, label, tagline, swatches }) => ({ id, label, tagline, swatches }))
    .sort((a, b) => {
      const def = window.KlassKitTheme?.DEFAULT_THEME || 'nusantara';
      if (a.id === def) return -1;
      if (b.id === def) return 1;
      return Number(a.label.includes(' ')) - Number(b.label.includes(' '));
    }),

  _transitionTimers: {
    settle: null,
    hide: null,
    raf1: null,
    raf2: null
  },

  _cancelPendingTransition() {
    const t = this._transitionTimers;
    if (t.settle) { clearTimeout(t.settle); t.settle = null; }
    if (t.hide) { clearTimeout(t.hide); t.hide = null; }
    if (t.raf1) { cancelAnimationFrame(t.raf1); t.raf1 = null; }
    if (t.raf2) { cancelAnimationFrame(t.raf2); t.raf2 = null; }
  },

  _getThemeMeta(themeId, isDark) {
    const themes = window.KlassKitTheme?.THEMES || this.colorThemes || [];
    const found = themes.find(t => t.id === themeId) || themes[0];
    return {
      label: found?.label || 'Theme',
      modeLabel: isDark ? 'Blackboard Mode' : 'Daylight Mode',
      swatches: Array.isArray(found?.swatches) ? found.swatches.slice(0, 3) : []
    };
  },

  _runWithLoader(meta, applyFn) {
    const loader = document.getElementById('hub-theme-loader');
    if (!loader) {
      applyFn();
      return;
    }

    this._cancelPendingTransition();

    const titleEl = document.getElementById('hub-theme-loader-title');
    const subtitleEl = document.getElementById('hub-theme-loader-subtitle');
    const swatchesEl = document.getElementById('hub-theme-loader-swatches');

    if (titleEl) titleEl.textContent = `Applying ${meta.label}…`;
    if (subtitleEl) subtitleEl.textContent = `${meta.modeLabel} · Loading your activities`;
    if (swatchesEl) {
      swatchesEl.innerHTML = '';
      (meta.swatches || []).forEach((hex) => {
        const dot = document.createElement('span');
        dot.className = 'w-3 h-3 rounded-full border-[1.5px] border-line inline-block';
        dot.style.backgroundColor = hex;
        swatchesEl.appendChild(dot);
      });
    }

    const root = document.documentElement;
    root.classList.add('theme-switching');
    loader.classList.remove('hidden', 'is-fading');
    loader.setAttribute('aria-hidden', 'false');

    applyFn();

    const reducedMotion = root.classList.contains('reduce-motion') ||
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
    const minWaitMs = reducedMotion ? 40 : 280;
    const fadeMs = reducedMotion ? 20 : 210;

    let framesDone = false;
    let timerDone = false;

    const finish = () => {
      if (!framesDone || !timerDone) return;
      root.classList.remove('theme-switching');
      loader.classList.add('is-fading');
      loader.setAttribute('aria-hidden', 'true');
      this._transitionTimers.hide = setTimeout(() => {
        loader.classList.add('hidden');
        loader.classList.remove('is-fading');
        this._transitionTimers.hide = null;
      }, fadeMs);
    };

    this._transitionTimers.raf1 = requestAnimationFrame(() => {
      this._transitionTimers.raf1 = null;
      this._transitionTimers.raf2 = requestAnimationFrame(() => {
        this._transitionTimers.raf2 = null;
        framesDone = true;
        finish();
      });
    });

    this._transitionTimers.settle = setTimeout(() => {
      this._transitionTimers.settle = null;
      timerDone = true;
      finish();
    }, minWaitMs);
  },

  load() {
    if (window.KlassKitTheme?.applyMode) {
      window.KlassKitTheme.applyMode(undefined, true);
    } else {
      const saved = Storage.get(CONFIG.storageKeys.theme);
      const isDark = saved === 'dark' || (saved !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      document.documentElement.classList.toggle('dark', isDark);
    }
    this.loadColorTheme();
    this.syncAllIframes();
    window.ThemePicker?.sync?.();
  },

  setDark(isDark) {
    const nextDark = Boolean(isDark);
    const currentDark = document.documentElement.classList.contains('dark');
    const apply = () => {
      Storage.set(CONFIG.storageKeys.theme, nextDark ? 'dark' : 'light');
      if (window.KlassKitTheme?.setDark) {
        window.KlassKitTheme.setDark(nextDark);
      } else {
        document.documentElement.classList.toggle('dark', nextDark);
      }
      this.syncAllIframes();
      window.SettingsModal?.syncControls?.();
    };

    if (nextDark === currentDark) {
      apply();
      return;
    }

    this._runWithLoader(this._getThemeMeta(this.getColorTheme(), nextDark), apply);
  },

  toggle() {
    this.setDark(!document.documentElement.classList.contains('dark'));
    AudioEngine.click();
  },

  getColorTheme() {
    const fallback = window.KlassKitTheme?.DEFAULT_THEME || 'nusantara';
    const saved = Storage.get(CONFIG.storageKeys.colorTheme, fallback);
    if (window.KlassKitTheme?.normalizeThemeId) {
      const normalized = window.KlassKitTheme.normalizeThemeId(saved, false);
      if (saved && normalized !== saved) {
        Storage.set(CONFIG.storageKeys.colorTheme, normalized);
      }
      return normalized;
    }
    return this.colorThemes.some(t => t.id === saved) ? saved : fallback;
  },

  loadColorTheme() {
    const themeId = this.getColorTheme();
    const defaultTheme = window.KlassKitTheme?.DEFAULT_THEME || 'nusantara';
    if (window.KlassKitTheme?.applyColorTheme) {
      window.KlassKitTheme.applyColorTheme(themeId);
    } else if (themeId === defaultTheme) {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', themeId);
    }
  },

  setColorTheme(themeId) {
    const fallback = window.KlassKitTheme?.DEFAULT_THEME || 'nusantara';
    const valid = window.KlassKitTheme?.normalizeThemeId
      ? window.KlassKitTheme.normalizeThemeId(themeId, false)
      : (this.colorThemes.some(t => t.id === themeId) ? themeId : fallback);
    const current = this.getColorTheme();

    const apply = () => {
      Storage.set(CONFIG.storageKeys.colorTheme, valid);
      if (window.KlassKitTheme?.setColorTheme) {
        window.KlassKitTheme.setColorTheme(valid);
      } else {
        this.loadColorTheme();
      }
      this.syncAllIframes();
      window.SettingsModal?.syncControls?.();
      window.ThemePicker?.sync?.();
    };

    if (valid === current) {
      apply();
      return;
    }

    const isDark = document.documentElement.classList.contains('dark');
    this._runWithLoader(this._getThemeMeta(valid, isDark), apply);
  },

  syncToIframe(iframe) {
    if (!iframe) return;
    const isDark = document.documentElement.classList.contains('dark');
    const colorTheme = this.getColorTheme();
    const defaultTheme = window.KlassKitTheme?.DEFAULT_THEME || 'nusantara';
    try {
      const root = iframe.contentDocument?.documentElement;
      if (root) {
        root.classList.toggle('dark', isDark);
        if (colorTheme === defaultTheme) {
          root.removeAttribute('data-theme');
        } else {
          root.setAttribute('data-theme', colorTheme);
        }
      }
    } catch (_) {}
    try {
      iframe.contentWindow?.postMessage(
        { type: 'klasskit:theme-sync', dark: isDark, colorTheme },
        window.location.origin
      );
    } catch (_) {}
  },

  syncAllIframes() {
    document.querySelectorAll('#tab-content-area iframe, #myspace-iframe').forEach(iframe => {
      this.syncToIframe(iframe);
    });
  }
};

// --- HUB SETTINGS (EXTENSIBLE REGISTRY) ---
const HubSettings = {
  defaults: {
    reduceMotion: false,
    defaultHome: 'auto',
    librarySort: 'az',
    showRecent: true,
    autoExpandGroup: true
  },

  get(key) {
    const fallback = Object.prototype.hasOwnProperty.call(this.defaults, key) ? this.defaults[key] : null;
    const storageKey = CONFIG.storageKeys[key];
    if (!storageKey) return fallback;
    const val = Storage.get(storageKey, fallback);
    return val === null || val === undefined ? fallback : val;
  },

  set(key, value) {
    const storageKey = CONFIG.storageKeys[key];
    if (!storageKey) return false;
    const saved = Storage.set(storageKey, value);
    this.applySetting(key);
    return saved;
  },

  applySetting(key) {
    if (key === 'reduceMotion') {
      if (document.body) {
        document.body.classList.toggle('hub-reduce-motion', Boolean(this.get('reduceMotion')));
      }
    } else if (key === 'librarySort') {
      const savedSort = this.get('librarySort');
      if (savedSort && State?.filters) {
        State.filters.sort = savedSort;
      }
      if (typeof LibraryFilters !== 'undefined' && LibraryFilters.syncToolbarUI) {
        LibraryFilters.syncToolbarUI();
      }
      if (typeof ViewManager !== 'undefined' && ViewManager.renderAllGrids) {
        ViewManager.renderAllGrids();
      }
    } else if (key === 'showRecent') {
      if (typeof RecentGames !== 'undefined' && RecentGames.render) {
        RecentGames.render();
      }
    }
    window.SettingsModal?.syncControls?.();
  },

  applyAll({ render = true } = {}) {
    if (document.body) {
      document.body.classList.toggle('hub-reduce-motion', Boolean(this.get('reduceMotion')));
    }
    const savedSort = this.get('librarySort');
    if (savedSort && State?.filters) {
      State.filters.sort = savedSort;
    }
    if (render) {
      if (typeof RecentGames !== 'undefined' && RecentGames.render) {
        RecentGames.render();
      }
      if (typeof ViewManager !== 'undefined' && ViewManager.renderAllGrids) {
        ViewManager.renderAllGrids();
      }
    }
    if (typeof LibraryFilters !== 'undefined' && LibraryFilters.syncToolbarUI) {
      LibraryFilters.syncToolbarUI();
    }
    window.SettingsModal?.syncControls?.();
  },

  resetAll() {
    Object.keys(this.defaults).forEach(key => {
      const storageKey = CONFIG.storageKeys[key];
      if (storageKey) Storage.set(storageKey, this.defaults[key]);
    });
    if (State?.filters) {
      State.filters.quickFilter = 'all';
      State.filters.difficulty = 'all';
      State.filters.sort = this.defaults.librarySort;
    }
    if (typeof ViewMode !== 'undefined' && ViewMode.set) {
      ViewMode.set('icons');
    }
    if (typeof Theme !== 'undefined' && Theme.setColorTheme) {
      Theme.setColorTheme(window.KlassKitTheme?.DEFAULT_THEME || 'nusantara');
    }
    Storage.set(CONFIG.storageKeys.timerDuration, 300);
    if (typeof Timer !== 'undefined' && !Timer.running && Timer.setDuration) {
      Timer.setDuration(300);
    }
    this.applyAll();
    if (typeof UI !== 'undefined' && UI.showToast) {
      UI.showToast('Hub settings reset to defaults', 'success');
    }
  },

  sections: [
    {
      id: 'appearance',
      label: 'Appearance',
      icon: 'sun',
      color: 'blue',
      description: 'Customize colors, card layout, and animations.',
      controls: [
        {
          id: 'dark-mode',
          type: 'toggle',
          label: 'Blackboard Dark Mode',
          description: 'High-contrast dark mode designed for projectors and dim classrooms.',
          get: () => document.documentElement.classList.contains('dark'),
          set: (val) => Theme.setDark(Boolean(val))
        },
        {
          id: 'color-theme',
          type: 'palette',
          label: 'Color Theme',
          description: 'Pick a color theme for buttons, backgrounds, and logos across KlassKit.',
          options: Theme.colorThemes,
          get: () => Theme.getColorTheme(),
          set: (val) => Theme.setColorTheme(val)
        },
        {
          id: 'view-mode',
          type: 'segmented',
          label: 'Default Library Layout',
          description: 'Choose how activities are displayed across library pages.',
          options: [
            { value: 'cards', label: 'Cards', icon: 'layout-grid' },
            { value: 'icons', label: 'Icons', icon: 'grip' },
            { value: 'list', label: 'List', icon: 'list' }
          ],
          get: () => (typeof ViewMode !== 'undefined' ? ViewMode.current : 'icons'),
          set: (val) => {
            if (typeof ViewMode !== 'undefined' && ViewMode.set) ViewMode.set(val);
          }
        },
        {
          id: 'reduce-motion',
          type: 'toggle',
          label: 'Reduce Card Tilt & Motion',
          description: 'Disable 3D card tilt and entrance motion effects in the library.',
          get: () => Boolean(HubSettings.get('reduceMotion')),
          set: (val) => HubSettings.set('reduceMotion', Boolean(val))
        }
      ]
    },
    {
      id: 'library',
      label: 'Library & Tabs',
      icon: 'layout-grid',
      color: 'green',
      description: 'Control startup view, default sorting, and workspace tab group behavior.',
      controls: [
        {
          id: 'default-home',
          type: 'select',
          label: 'Default Startup View',
          description: 'Choose which Hub page opens first when launching KlassKit.',
          options: [
            { value: 'auto', label: 'Smart Auto (Remember Last)' },
            { value: 'landing', label: 'Hub Home' },
            { value: 'library-all', label: 'All Activities' },
            { value: 'library-game', label: 'Classroom Games' },
            { value: 'library-tool', label: 'Teaching Tools' },
            { value: 'library-printable', label: 'Printables' }
          ],
          get: () => HubSettings.get('defaultHome'),
          set: (val) => HubSettings.set('defaultHome', val)
        },
        {
          id: 'library-sort',
          type: 'select',
          label: 'Default Library Sort',
          description: 'Default ordering applied to activity grids.',
          options: [
            { value: 'az', label: 'Name (A–Z)' },
            { value: 'za', label: 'Name (Z–A)' },
            { value: 'recent', label: 'Recently Used' },
            { value: 'pinned', label: 'Pinned First' }
          ],
          get: () => HubSettings.get('librarySort'),
          set: (val) => HubSettings.set('librarySort', val)
        },
        {
          id: 'show-recent',
          type: 'toggle',
          label: 'Show Recently Used Bar',
          description: 'Display quick resume pills above your pinned activities.',
          get: () => HubSettings.get('showRecent') !== false,
          set: (val) => HubSettings.set('showRecent', Boolean(val))
        },
        {
          id: 'auto-expand-group',
          type: 'toggle',
          label: 'Auto-Expand Collapsed Tab Groups',
          description: 'Automatically expand a collapsed tab group when dropping a tab into it.',
          get: () => HubSettings.get('autoExpandGroup') !== false,
          set: (val) => HubSettings.set('autoExpandGroup', Boolean(val))
        }
      ]
    },
    {
      id: 'audio',
      label: 'Audio & Timer',
      icon: 'volume-2',
      color: 'orange',
      description: 'Manage Hub sound effects and default universal countdown timer.',
      controls: [
        {
          id: 'ui-sound',
          type: 'toggle',
          label: 'Hub UI Sound Effects',
          description: 'Play subtle tactile audio feedback when clicking Hub controls.',
          silentSelect: true,
          get: () => !AudioEngine.muted,
          set: (val) => {
            const shouldMute = !val;
            if (AudioEngine.muted !== shouldMute) AudioEngine.toggle();
          }
        },
        {
          id: 'sound-volume',
          type: 'segmented',
          label: 'Sound Volume',
          description: 'Overall loudness for Hub UI sounds and the countdown timer.',
          options: [
            { value: '0.35', label: 'Low' },
            { value: '0.7', label: 'Med' },
            { value: '1', label: 'High' }
          ],
          get: () => {
            const v = AudioEngine.volume ?? 0.7;
            if (v <= 0.5) return '0.35';
            if (v >= 0.85) return '1';
            return '0.7';
          },
          set: (val) => {
            AudioEngine.setVolume(parseFloat(val));
          }
        },
        {
          id: 'sound-profile',
          type: 'segmented',
          label: 'Sound Feel',
          description: 'Tune button clicks and navigation cues to your classroom speakers.',
          options: [
            { value: 'soft', label: 'Soft' },
            { value: 'crisp', label: 'Crisp' },
            { value: 'playful', label: 'Playful' }
          ],
          get: () => AudioEngine.profile || 'soft',
          set: (val) => {
            AudioEngine.setProfile(val);
          }
        },
        {
          id: 'timer-alarm',
          type: 'segmented',
          label: 'Timer Alarm Sound',
          description: 'Select the sound played when the floating timer finishes.',
          silentSelect: true,
          options: [
            { value: 'chime', label: 'Chime' },
            { value: 'bell', label: 'Bell' },
            { value: 'gong', label: 'Gong' },
            { value: 'arcade', label: 'Arcade' },
            { value: 'beep', label: 'Beep' }
          ],
          get: () => AudioEngine.timerAlarm || 'chime',
          set: (val) => {
            AudioEngine.setTimerAlarm(val, true);
          }
        },
        {
          id: 'timer-tick',
          type: 'toggle',
          label: 'Last 5s Countdown Tick',
          description: 'Play a soft woodblock tick during the final 5 seconds.',
          get: () => Boolean(AudioEngine.timerTick),
          set: (val) => {
            AudioEngine.setTimerTick(val);
          }
        },
        {
          id: 'timer-duration',
          type: 'segmented',
          label: 'Default Timer Preset',
          description: 'Initial duration when opening the floating workspace timer.',
          options: [
            { value: '60', label: '1m' },
            { value: '120', label: '2m' },
            { value: '180', label: '3m' },
            { value: '300', label: '5m' },
            { value: '600', label: '10m' }
          ],
          get: () => String(Storage.get(CONFIG.storageKeys.timerDuration, 300) || 300),
          set: (val) => {
            const secs = parseInt(val, 10) || 300;
            Storage.set(CONFIG.storageKeys.timerDuration, secs);
            if (typeof Timer !== 'undefined' && !Timer.running && Timer.setDuration) {
              Timer.setDuration(secs);
            }
          }
        }
      ]
    },
    {
      id: 'data',
      label: 'Data & Controls',
      icon: 'database',
      color: 'pink',
      description: 'Manage your saved pictures, open activity tabs, and Hub preferences.',
      controls: [
        {
          id: 'manage-media',
          type: 'action',
          label: 'Picture Library & Storage',
          description: 'Browse or tidy up your saved pictures.',
          buttonLabel: 'Manage',
          icon: 'folder-kanban',
          tone: 'blue',
          onClick: () => {
            window.SettingsModal?.close?.();
            if (typeof MediaManager !== 'undefined' && MediaManager.open) MediaManager.open();
          }
        },
        {
          id: 'clear-recent',
          type: 'action',
          label: 'Clear Recent Activities',
          description: 'Remove quick-resume chips from the Recently Used bar.',
          buttonLabel: 'Clear',
          icon: 'clock',
          tone: 'orange',
          onClick: () => {
            if (typeof RecentGames !== 'undefined' && RecentGames.clear) RecentGames.clear();
            if (typeof UI !== 'undefined' && UI.showToast) UI.showToast('Recent activities cleared', 'success');
          }
        },
        {
          id: 'ungroup-tabs',
          type: 'action',
          label: 'Ungroup All Workspace Tabs',
          description: 'Keep all open activity tabs running while removing tab groups.',
          buttonLabel: 'Ungroup',
          icon: 'folder-minus',
          tone: 'slate',
          onClick: () => {
            if (typeof TabManager !== 'undefined' && TabManager.ungroupAllTabs) TabManager.ungroupAllTabs();
          }
        },
        {
          id: 'reset-settings',
          type: 'action',
          label: 'Reset Hub Settings',
          description: 'Restore layout, sort, timer preset, and workspace preferences to defaults.',
          buttonLabel: 'Reset',
          icon: 'rotate-ccw',
          tone: 'pink',
          onClick: async () => {
            const ok = typeof showConfirmModal === 'function'
              ? await showConfirmModal('Reset all Hub settings to their defaults?', {
                  title: 'Reset Settings?',
                  confirmText: 'Reset',
                  cancelText: 'Keep',
                  icon: 'rotate-ccw',
                  iconColor: 'red'
                })
              : true;
            if (ok) HubSettings.resetAll();
          }
        }
      ]
    }
  ],

  registerSection(sectionDef) {
    if (!sectionDef || !sectionDef.id) return;
    const existing = this.sections.find(s => s.id === sectionDef.id);
    if (existing) {
      Object.assign(existing, {
        ...sectionDef,
        controls: Array.isArray(sectionDef.controls) ? sectionDef.controls : existing.controls
      });
    } else {
      this.sections.push({
        icon: 'sliders-horizontal',
        color: 'blue',
        description: '',
        controls: [],
        ...sectionDef
      });
    }
    window.SettingsModal?.renderNav?.();
    window.SettingsModal?.renderControls?.();
  },

  registerControl(sectionId, controlDef) {
    if (!sectionId || !controlDef || !controlDef.id) return;
    let section = this.sections.find(s => s.id === sectionId);
    if (!section) {
      section = {
        id: sectionId,
        label: sectionId.charAt(0).toUpperCase() + sectionId.slice(1),
        icon: 'sliders-horizontal',
        color: 'blue',
        description: '',
        controls: []
      };
      this.sections.push(section);
      window.SettingsModal?.renderNav?.();
    }
    const existingIdx = section.controls.findIndex(c => c.id === controlDef.id);
    if (existingIdx >= 0) {
      section.controls[existingIdx] = controlDef;
    } else {
      section.controls.push(controlDef);
    }
    window.SettingsModal?.renderControls?.();
  }
};
window.HubSettings = HubSettings;

// --- UI ---
const FloatingTooltip = {
  el: null,
  _lastTouchTime: 0,
  _visible: false,
  _width: 0,
  _height: 0,

  init() {
    if (this.el) return;
    this.el = document.createElement('div');
    this.el.id = 'floating-tooltip';
    // Use tailwind classes for the Soft Brutalist look
    this.el.className = 'fixed top-0 left-0 pointer-events-none z-[9999] opacity-0 transition-opacity duration-200 px-3 py-2 bg-ink text-canvas text-xs font-black rounded-xl border-2 border-line shadow-hard-sm uppercase tracking-widest whitespace-nowrap';
    document.body.appendChild(this.el);

    this.setupListeners();
  },

  setupListeners() {
    document.addEventListener('touchstart', () => {
      this._lastTouchTime = Date.now();
      this.hide();
    }, { passive: true });

    document.addEventListener('mouseover', (e) => {
      if (Date.now() - this._lastTouchTime < 600) return;
      const target = e.target.closest('[data-title]');
      // Only for side-panel elements as requested
      if (target && (target.closest('#side-panel') || target.closest('#game-modal') || target.classList.contains('side-panel-tab'))) {
        const title = target.getAttribute('data-title');
        if (title) {
          this.show(title, e.clientX, e.clientY);
          return;
        }
      }

      if (this._visible) {
        this.hide();
      }
    });

    document.addEventListener('focusin', (e) => {
      const target = e.target.closest('[data-title]');
      if (target && (target.closest('#side-panel') || target.closest('#game-modal') || target.classList.contains('side-panel-tab'))) {
        const title = target.getAttribute('data-title');
        if (title) {
          const rect = target.getBoundingClientRect();
          this.show(title, rect.right, rect.top + rect.height / 2);
        }
      }
    });

    document.addEventListener('focusout', () => this.hide());

    document.addEventListener('mousemove', (e) => {
      if (this._visible) {
        this.move(e.clientX, e.clientY);
      }
    }, { passive: true });

    document.addEventListener('mouseout', (e) => {
      if (this._visible && !e.relatedTarget) {
        this.hide();
      }
    });

    // Hide on any interaction that might change the DOM or focus
    document.addEventListener('mousedown', () => this.hide());
    window.addEventListener('blur', () => this.hide());
    window.addEventListener('scroll', () => {
      if (this._visible) this.hide();
    }, true);
  },

  show(text, x, y) {
    if (this.el.textContent !== text) {
      this.el.textContent = text;
      const rect = this.el.getBoundingClientRect();
      this._width = rect.width;
      this._height = rect.height;
    }
    this.move(x, y);
    if (!this._visible) {
      this._visible = true;
      this.el.classList.add('opacity-100');
    }
  },

  move(x, y) {
    const offsetX = 20;
    const offsetY = -10;
    let finalX = x + offsetX;
    let finalY = y + offsetY;

    if (finalX + this._width > window.innerWidth) {
      finalX = x - this._width - offsetX;
    }
    if (finalY + this._height > window.innerHeight) {
      finalY = window.innerHeight - this._height - 10;
    }

    this.el.style.transform = `translate3d(${finalX}px, ${finalY}px, 0)`;
  },

  hide() {
    if (!this._visible) return;
    this._visible = false;
    this.el.classList.remove('opacity-100');
  }
};

window.HubStorage = Storage;

