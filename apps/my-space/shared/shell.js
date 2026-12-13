/* ============================================
   SHELL.JS — Shared My Space Header, Navigation & Helpers
   Provides unified Soft Brutalism workspace chrome, safe iframe +
   standalone navigation, KlassKitTheme sync, and XSS/date helpers.
   ============================================ */
(function (global) {
  'use strict';

  const APPS = [
    {
      id: 'myspace-home',
      label: 'Dashboard',
      shortLabel: 'Home',
      icon: 'layout-dashboard',
      accent: 'blue',
      path: '/apps/my-space/index.html',
    },
    {
      id: 'schedule',
      label: 'Schedule',
      shortLabel: 'Schedule',
      icon: 'calendar-days',
      accent: 'orange',
      path: '/apps/my-space/schedule/index.html',
    },
    {
      id: 'admin-tracker',
      label: 'Admin',
      shortLabel: 'Admin',
      icon: 'clipboard-check',
      accent: 'blue',
      path: '/apps/my-space/admin-tracker/index.html',
    },
    {
      id: 'my-class',
      label: 'Class',
      shortLabel: 'Class',
      icon: 'users',
      accent: 'green',
      path: '/apps/my-space/class/index.html',
    },
    {
      id: 'tasks',
      label: 'Tasks',
      shortLabel: 'Tasks',
      icon: 'check-square',
      accent: 'pink',
      path: '/apps/my-space/tasks/index.html',
    },
  ];

  const ACCENT_MAP = {
    blue: { bg: 'bg-blue text-on-blue', ink: 'text-blue-ink' },
    orange: { bg: 'bg-orange text-on-orange', ink: 'text-orange-ink' },
    green: { bg: 'bg-green text-on-green', ink: 'text-green-ink' },
    pink: { bg: 'bg-pink text-on-pink', ink: 'text-pink-ink' },
  };

  let _config = {
    appId: 'myspace-home',
    title: 'My Space',
    subtitle: 'KlassKit Workspace',
    icon: 'layout-dashboard',
    accent: 'blue',
    themeKey: 'theme_myspace-home',
    cloudSettingsSection: null,
    onThemeChange: null,
    rightSlotHtml: '',
  };
  let _listenersAttached = false;

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escapeAttr(value) {
    return escapeHtml(value);
  }

  function parseLocalDate(dateStr) {
    if (!dateStr) return null;
    if (dateStr instanceof Date) {
      return new Date(dateStr.getFullYear(), dateStr.getMonth(), dateStr.getDate());
    }
    const str = String(dateStr).trim();
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
    if (match) {
      return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    }
    const parsed = new Date(str);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  function getDayStr(date = new Date()) {
    const d = date instanceof Date ? date : parseLocalDate(date);
    if (!d) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getTokenColor(cssVarName, alpha = 1) {
    if (typeof document === 'undefined') return '';
    const raw = getComputedStyle(document.documentElement)
      .getPropertyValue(cssVarName)
      .trim();
    if (!raw) return '';
    // Space-separated RGB triplet (e.g. "38 70 143")
    if (/^\d+\s+\d+\s+\d+$/.test(raw)) {
      const parts = raw.split(/\s+/);
      return alpha < 1
        ? `rgba(${parts[0]}, ${parts[1]}, ${parts[2]}, ${alpha})`
        : `rgb(${parts[0]}, ${parts[1]}, ${parts[2]})`;
    }
    return raw;
  }

  function isEmbedded() {
    try {
      return global.self !== global.top;
    } catch (_) {
      return true;
    }
  }

  function navigate(appId) {
    const app = APPS.find((a) => a.id === appId);
    if (!app) return;

    if (isEmbedded()) {
      try {
        if (global.parent && global.parent.MySpace && typeof global.parent.MySpace.loadApp === 'function') {
          global.parent.MySpace.loadApp(appId);
          return;
        }
      } catch (_) {
        // Fallback to direct location navigation if parent is inaccessible
      }
    }
    global.location.href = app.path;
  }

  function syncThemeButtonIcon() {
    const btn = document.getElementById('ms-theme-toggle');
    if (!btn) return;
    const isDark = document.documentElement.classList.contains('dark');
    btn.setAttribute('aria-pressed', String(isDark));
    btn.setAttribute('title', isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode');
    btn.innerHTML = `<i data-lucide="${isDark ? 'sun' : 'moon'}" class="w-4 h-4"></i>`;
    if (global.lucide) {
      global.lucide.createIcons({ root: btn });
    }
  }

  function toggleDarkMode(overrideOpts) {
    const opts = overrideOpts && typeof overrideOpts === 'object' ? overrideOpts : {};
    const themeKey = opts.themeKey || _config.themeKey;
    const cloudSection = opts.cloudSettingsSection !== undefined ? opts.cloudSettingsSection : _config.cloudSettingsSection;
    const onThemeChange = typeof opts.onThemeChange === 'function' ? opts.onThemeChange : _config.onThemeChange;

    const nextDark = !document.documentElement.classList.contains('dark');
    if (themeKey) {
      try {
        localStorage.setItem(themeKey, nextDark ? 'dark' : 'light');
      } catch (_) {}
    }

    if (global.KlassKitTheme && typeof global.KlassKitTheme.setDark === 'function') {
      global.KlassKitTheme.setDark(nextDark);
    } else {
      document.documentElement.classList.toggle('dark', nextDark);
    }

    if (isEmbedded()) {
      try {
        if (global.parent && global.parent.Theme && typeof global.parent.Theme.setDark === 'function') {
          global.parent.Theme.setDark(nextDark);
        } else if (global.parent && global.parent.Theme && typeof global.parent.Theme.toggle === 'function') {
          const parentDark = global.parent.document.documentElement.classList.contains('dark');
          if (parentDark !== nextDark) global.parent.Theme.toggle();
        }
      } catch (_) {}
    }

    syncThemeButtonIcon();
    if (typeof onThemeChange === 'function') {
      try {
        onThemeChange(nextDark);
      } catch (_) {}
    }

    if (cloudSection && global.Sync && typeof global.Sync.isCloudMode === 'function' && global.Sync.isCloudMode()) {
      global.Sync.fireCloudSave(async (userId) => {
        await global.Sync.cloudSaveSettings(userId, {
          [cloudSection]: { theme: nextDark ? 'dark' : 'light' },
        });
      });
    }

    return nextDark;
  }

  function setMobileNavOpen(open) {
    const drawer = document.getElementById('ms-mobile-nav');
    const btn = document.getElementById('ms-mobile-nav-btn');
    if (!drawer || !btn) return;
    const next = Boolean(open);
    drawer.classList.toggle('hidden', !next);
    btn.setAttribute('aria-expanded', String(next));
    btn.innerHTML = `<i data-lucide="${next ? 'x' : 'menu'}" class="w-4 h-4"></i>`;
    if (global.lucide) {
      global.lucide.createIcons({ root: btn });
    }
  }

  function toggleMobileNav() {
    const drawer = document.getElementById('ms-mobile-nav');
    if (!drawer) return;
    setMobileNavOpen(drawer.classList.contains('hidden'));
  }

  function renderHeader() {
    let host = document.getElementById('ms-shell-header');
    if (!host) {
      host = document.createElement('div');
      host.id = 'ms-shell-header';
      document.body.insertBefore(host, document.body.firstChild);
    }

    const accent = ACCENT_MAP[_config.accent] || ACCENT_MAP.blue;
    const standalone = !isEmbedded();
    const isDark = document.documentElement.classList.contains('dark');

    const desktopLinksHtml = APPS.map((app) => {
      const active = app.id === _config.appId;
      const appAccent = ACCENT_MAP[app.accent] || ACCENT_MAP.blue;
      return `
        <button type="button"
          data-ms-nav="${escapeAttr(app.id)}"
          ${active ? 'aria-current="page"' : ''}
          class="ms-nav-item ${active ? `is-active ${appAccent.ink}` : ''}">
          <i data-lucide="${escapeAttr(app.icon)}" class="w-3.5 h-3.5 ${active ? appAccent.ink : ''}"></i>
          <span>${escapeHtml(app.label)}</span>
        </button>
      `;
    }).join('');

    const mobileLinksHtml = APPS.map((app) => {
      const active = app.id === _config.appId;
      const appAccent = ACCENT_MAP[app.accent] || ACCENT_MAP.blue;
      return `
        <button type="button"
          data-ms-nav="${escapeAttr(app.id)}"
          ${active ? 'aria-current="page"' : ''}
          class="ms-mobile-nav-item ${active ? 'is-active' : ''}">
          <span class="w-7 h-7 rounded-lg border-2 border-line flex items-center justify-center flex-shrink-0 ${appAccent.bg}">
            <i data-lucide="${escapeAttr(app.icon)}" class="w-3.5 h-3.5"></i>
          </span>
          <span class="truncate">${escapeHtml(app.label)}</span>
        </button>
      `;
    }).join('');

    host.className = 'ms-header-wrap';
    host.innerHTML = `
      <header class="ms-header">
        <div class="ms-header-inner">
          <div class="flex items-center gap-2.5 min-w-0">
            <button type="button"
              id="ms-mobile-nav-btn"
              class="md:hidden ms-icon-btn"
              aria-label="Open Workspace Navigation"
              aria-expanded="false"
              aria-controls="ms-mobile-nav">
              <i data-lucide="menu" class="w-4 h-4"></i>
            </button>

            <div class="ms-brand-icon ${accent.bg}">
              <i data-lucide="${escapeAttr(_config.icon)}" class="w-5 h-5 stroke-[2.5px]"></i>
            </div>

            <div class="min-w-0">
              <h1 class="font-heading font-bold text-base sm:text-lg md:text-xl tracking-tight leading-none text-ink truncate">
                ${escapeHtml(_config.title)}
              </h1>
              <p class="text-[9px] font-extrabold text-ink-muted uppercase tracking-[0.18em] leading-none mt-1 truncate">
                ${escapeHtml(_config.subtitle)}
              </p>
            </div>
          </div>

          <nav class="hidden md:flex ms-nav" aria-label="My Space Workspace">
            ${desktopLinksHtml}
          </nav>

          <div class="flex items-center gap-2 flex-shrink-0">
            ${_config.rightSlotHtml || ''}
            <div id="sync-badge"
              class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border-2 border-line bg-surface-muted text-[10px] font-extrabold uppercase tracking-widest text-ink-muted">
              <i data-lucide="hard-drive" class="w-3.5 h-3.5"></i>
              <span>Local</span>
            </div>
            ${standalone ? `
              <a id="ms-hub-link" href="/hub.html"
                class="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border-2 border-line bg-card text-ink text-[10px] font-heading font-bold uppercase tracking-wider shadow-hard-xs hover:-translate-y-0.5 transition-all"
                title="Back to KlassKit Hub">
                <i data-lucide="home" class="w-3.5 h-3.5 text-blue-ink"></i>
                <span>Hub</span>
              </a>
            ` : ''}
            <button type="button"
              id="ms-theme-toggle"
              class="ms-icon-btn"
              aria-label="Toggle Light/Dark Mode"
              aria-pressed="${String(isDark)}"
              title="${isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}">
              <i data-lucide="${isDark ? 'sun' : 'moon'}" class="w-4 h-4"></i>
            </button>
          </div>
        </div>
      </header>

      <nav id="ms-mobile-nav" class="ms-mobile-nav hidden md:hidden" aria-label="My Space Mobile Navigation">
        <div class="ms-mobile-nav-grid">
          ${mobileLinksHtml}
          ${standalone ? `
            <a href="/hub.html"
              class="ms-mobile-nav-item col-span-2 justify-center bg-card text-ink border-line">
              <i data-lucide="home" class="w-4 h-4 text-blue-ink"></i>
              <span>Back to KlassKit Hub</span>
            </a>
          ` : ''}
        </div>
      </nav>
    `;

    host.querySelectorAll('[data-ms-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setMobileNavOpen(false);
        navigate(btn.getAttribute('data-ms-nav'));
      });
    });

    const mobileBtn = host.querySelector('#ms-mobile-nav-btn');
    if (mobileBtn) {
      mobileBtn.addEventListener('click', toggleMobileNav);
    }

    const themeBtn = host.querySelector('#ms-theme-toggle');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => toggleDarkMode());
    }

    if (global.lucide) {
      global.lucide.createIcons({ root: host });
    }
  }

  function attachGlobalListeners() {
    if (_listenersAttached) return;
    _listenersAttached = true;

    global.addEventListener('klasskit:theme-change', (e) => {
      syncThemeButtonIcon();
      if (typeof _config.onThemeChange === 'function') {
        try {
          _config.onThemeChange(Boolean(e.detail?.isDark ?? document.documentElement.classList.contains('dark')));
        } catch (_) {}
      }
    });

    global.addEventListener('storage', (e) => {
      if (e.key === 'theme_hub' || e.key === 'klasskit_colorTheme' || (_config.themeKey && e.key === _config.themeKey)) {
        syncThemeButtonIcon();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const drawer = document.getElementById('ms-mobile-nav');
        if (drawer && !drawer.classList.contains('hidden')) {
          setMobileNavOpen(false);
        }
      }
    });
  }

  function init(config = {}) {
    _config = { ..._config, ...config };
    renderHeader();
    attachGlobalListeners();
    return global.MySpaceShell;
  }

  global.MySpaceShell = {
    APPS,
    init,
    navigate,
    toggleDarkMode,
    setMobileNavOpen,
    syncThemeButtonIcon,
    escapeHtml,
    escapeAttr,
    parseLocalDate,
    getDayStr,
    getTokenColor,
    isEmbedded,
  };
})(window);
