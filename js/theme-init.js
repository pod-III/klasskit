/**
 * KlassKit Early Theme Initializer, Migration, Dynamic SVG Favicon & Live Sync
 * Runs synchronously in <head> before first paint to prevent theme flash,
 * and keeps cross-tab & embedded iframes synchronized.
 */
(function (global) {
  var scriptEl = document.currentScript;
  var appKey = scriptEl ? scriptEl.getAttribute('data-theme-key') : null;

  var DEFAULT_THEME = 'nusantara';

  var LEGACY_THEME_MAP = {
    classic: 'rainbow',
    legacy: 'rainbow',
    pastel: 'berry-pop',
    botanical: 'sunset-coral',
    oceanic: 'cobalt-lime',
    monochrome: 'paper'
  };

  var THEMES = [
    {
      id: 'nusantara',
      label: 'Nusantara',
      tagline: 'Batik Indigo & Emas (Default)',
      swatches: ['#26468F', '#E5A229', '#C95B34', '#FAF7F0'],
      light: {
        bg: '#FAF7F0',
        ruler: '#26468F',
        pencil: '#E5A229',
        pencilLower: '#1B3168',
        eraser: '#C95B34',
        wood: '#F3E7CE',
        tip: '#152039',
        stripe: 'rgba(255,255,255,0.35)',
        stroke: '#152039',
        shadow: '#1B3168',
        themeColor: '#26468f'
      },
      dark: {
        bg: '#15223D',
        ruler: '#5C86DA',
        pencil: '#F0B43A',
        pencilLower: '#3B62B8',
        eraser: '#E0724A',
        wood: '#F3E7CE',
        tip: '#0C1324',
        stripe: 'rgba(255,255,255,0.32)',
        stroke: '#0C1324',
        shadow: '#000000',
        themeColor: '#0c1324'
      }
    },
    {
      id: 'rainbow',
      label: 'Rainbow',
      tagline: 'Classic Colorful KlassKit',
      swatches: ['#ff4785', '#ff7e33', '#00d063', '#1ea7fd'],
      light: {
        bg: '#FFFFFF',
        ruler: '#FF8A1E',
        pencil: '#00D063',
        pencilLower: '#1EA7FD',
        eraser: '#FF4785',
        wood: '#E2E8F0',
        tip: '#1E293B',
        stripe: 'rgba(255,255,255,0.35)',
        stroke: '#1E293B',
        shadow: '#1E293B',
        themeColor: '#1ea7fd'
      },
      dark: {
        bg: '#0F172A',
        ruler: '#FF8A1E',
        pencil: '#00D063',
        pencilLower: '#1EA7FD',
        eraser: '#FF4785',
        wood: '#E2E8F0',
        tip: '#020617',
        stripe: 'rgba(255,255,255,0.35)',
        stroke: '#020617',
        shadow: '#000000',
        themeColor: '#020617'
      }
    },
    {
      id: 'sunset-coral',
      label: 'Sunset Coral',
      tagline: 'Warm Editorial',
      swatches: ['#d43f35', '#e5a135', '#b85612', '#fff8ee'],
      light: {
        bg: '#FFF3DE',
        ruler: '#F05A4F',
        pencil: '#E5A135',
        pencilLower: '#F9B886',
        eraser: '#A84359',
        wood: '#FAD6B8',
        tip: '#1F242D',
        stripe: 'rgba(255,255,255,0.30)',
        stroke: '#1F242D',
        shadow: '#1F242D',
        themeColor: '#d43f35'
      },
      dark: {
        bg: '#2B211C',
        ruler: '#F05A4F',
        pencil: '#E5A135',
        pencilLower: '#F9B886',
        eraser: '#A84359',
        wood: '#FAD6B8',
        tip: '#14110F',
        stripe: 'rgba(255,255,255,0.30)',
        stroke: '#14110F',
        shadow: '#000000',
        themeColor: '#14110f'
      }
    },
    {
      id: 'berry-pop',
      label: 'Berry Pop',
      tagline: 'Expressive & High-Energy',
      swatches: ['#c0267d', '#6b2158', '#f472b6', '#faf5ff'],
      light: {
        bg: '#F3E8FF',
        ruler: '#C0267D',
        pencil: '#6B2158',
        pencilLower: '#F4A5C2',
        eraser: '#FF4D8D',
        wood: '#F9D2DF',
        tip: '#2D102A',
        stripe: 'rgba(255,255,255,0.28)',
        stroke: '#2D102A',
        shadow: '#7C3A6D',
        themeColor: '#c0267d'
      },
      dark: {
        bg: '#2A132A',
        ruler: '#C0267D',
        pencil: '#6B2158',
        pencilLower: '#F4A5C2',
        eraser: '#FF4D8D',
        wood: '#F9D2DF',
        tip: '#120812',
        stripe: 'rgba(255,255,255,0.28)',
        stroke: '#120812',
        shadow: '#000000',
        themeColor: '#120812'
      }
    },
    {
      id: 'solaris-gold',
      label: 'Solaris Gold',
      tagline: 'High-Contrast Command',
      swatches: ['#facc15', '#18181b', '#f59e0b', '#f8f9fa'],
      light: {
        bg: '#18181B',
        ruler: '#FACC15',
        pencil: '#F59E0B',
        pencilLower: '#F59E0B',
        eraser: '#F97316',
        wood: '#FDE68A',
        tip: '#09090B',
        stripe: 'rgba(255,255,255,0.65)',
        stroke: '#09090B',
        shadow: '#000000',
        themeColor: '#facc15'
      },
      dark: {
        bg: '#18181B',
        ruler: '#FACC15',
        pencil: '#F59E0B',
        pencilLower: '#F59E0B',
        eraser: '#F97316',
        wood: '#FDE68A',
        tip: '#09090B',
        stripe: 'rgba(255,255,255,0.65)',
        stroke: '#09090B',
        shadow: '#000000',
        themeColor: '#0b0b0d'
      }
    },
    {
      id: 'cobalt-lime',
      label: 'Cobalt & Lime',
      tagline: 'Fresh Modern SaaS',
      swatches: ['#a3e635', '#0f294a', '#38bdf8', '#f4f8fb'],
      light: {
        bg: '#0F294A',
        ruler: '#A3E635',
        pencil: '#38BDF8',
        pencilLower: '#38BDF8',
        eraser: '#FB7185',
        wood: '#E7C8A0',
        tip: '#081220',
        stripe: 'rgba(255,255,255,0.65)',
        stroke: '#081220',
        shadow: '#040B14',
        themeColor: '#0f294a'
      },
      dark: {
        bg: '#0B1F3A',
        ruler: '#A3E635',
        pencil: '#38BDF8',
        pencilLower: '#38BDF8',
        eraser: '#FB7185',
        wood: '#E7C8A0',
        tip: '#050C16',
        stripe: 'rgba(255,255,255,0.65)',
        stroke: '#050C16',
        shadow: '#000000',
        themeColor: '#081220'
      }
    },
    {
      id: 'paper',
      label: 'B&W Paper',
      tagline: 'Ink & Worksheet Minimal',
      swatches: ['#111111', '#52525b', '#d4d4d8', '#faf9f6'],
      light: {
        bg: '#FAF9F6',
        ruler: '#FAF9F6',
        pencil: '#FAF9F6',
        pencilLower: '#FAF9F6',
        eraser: '#FAF9F6',
        wood: '#FAF9F6',
        tip: 'transparent',
        stripe: 'transparent',
        stroke: '#111111',
        shadow: '#3F3F3C',
        themeColor: '#faf9f6'
      },
      dark: {
        bg: '#1B1B1E',
        ruler: '#1B1B1E',
        pencil: '#1B1B1E',
        pencilLower: '#1B1B1E',
        eraser: '#1B1B1E',
        wood: '#1B1B1E',
        tip: 'transparent',
        stripe: 'transparent',
        stroke: '#FAF9F6',
        shadow: '#52525B',
        themeColor: '#111113'
      }
    },
    {
      id: 'earthy',
      label: 'Earthy',
      tagline: 'Warm Parchment & Terracotta',
      swatches: ['#4D6B45', '#A84A32', '#C9963B', '#EFE8D8'],
      light: {
        bg: '#EFE8D8',
        ruler: '#4D6B45',
        pencil: '#C9963B',
        pencilLower: '#A84A32',
        eraser: '#A84A32',
        wood: '#F8F4EA',
        tip: '#2B2118',
        stripe: 'rgba(255,255,255,0.35)',
        stroke: '#2B2118',
        shadow: '#2B2118',
        themeColor: '#EFE8D8'
      },
      dark: {
        bg: '#1C1713',
        ruler: '#5E8554',
        pencil: '#DCA84B',
        pencilLower: '#C75B3F',
        eraser: '#C75B3F',
        wood: '#F4EDE1',
        tip: '#120F0C',
        stripe: 'rgba(255,255,255,0.35)',
        stroke: '#4A3B2E',
        shadow: '#000000',
        themeColor: '#120F0C'
      }
    },
    {
      id: 'sky',
      label: 'Sky',
      tagline: 'Airy & High-Energy',
      swatches: ['#1DA1F2', '#FFE066', '#8BA3E3', '#F2F8FD'],
      light: {
        bg: '#FFFFFF',
        ruler: '#1DA1F2',
        pencil: '#8BA3E3',
        pencilLower: '#1DA1F2',
        eraser: '#FFE066',
        wood: '#F2F8FD',
        tip: '#1E2D42',
        stripe: 'rgba(255,255,255,0.45)',
        stroke: '#1E2D42',
        shadow: '#1E2D42',
        themeColor: '#F2F8FD'
      },
      dark: {
        bg: '#111D30',
        ruler: '#38BDF8',
        pencil: '#818CF8',
        pencilLower: '#38BDF8',
        eraser: '#FACC15',
        wood: '#F0F6FC',
        tip: '#09111E',
        stripe: 'rgba(255,255,255,0.45)',
        stroke: '#2D4566',
        shadow: '#03070D',
        themeColor: '#09111E'
      }
    },
    {
      id: 'forest',
      label: 'Forest',
      tagline: 'Botanical & Calm',
      swatches: ['#183B2B', '#108A4E', '#B5CE4B', '#F4F1E4'],
      light: {
        bg: '#F4F1E4',
        ruler: '#183B2B',
        pencil: '#108A4E',
        pencilLower: '#4A8C3C',
        eraser: '#B5CE4B',
        wood: '#FAF8F0',
        tip: '#183B2B',
        stripe: 'rgba(255,255,255,0.35)',
        stroke: '#183B2B',
        shadow: '#183B2B',
        themeColor: '#F4F1E4'
      },
      dark: {
        bg: '#122118',
        ruler: '#108A4E',
        pencil: '#C5DE59',
        pencilLower: '#4A8C3C',
        eraser: '#C5DE59',
        wood: '#ECF5EE',
        tip: '#0A140E',
        stripe: 'rgba(255,255,255,0.35)',
        stroke: '#2B5740',
        shadow: '#030805',
        themeColor: '#0A140E'
      }
    }
  ];

  THEMES.sort(function (a, b) {
    if (a.id === DEFAULT_THEME) return -1;
    if (b.id === DEFAULT_THEME) return 1;
    return Number(a.label.includes(' ')) - Number(b.label.includes(' '));
  });

  function isValidThemeId(id) {
    for (var i = 0; i < THEMES.length; i++) {
      if (THEMES[i].id === id) return true;
    }
    return false;
  }

  function getThemeConfig(id) {
    for (var i = 0; i < THEMES.length; i++) {
      if (THEMES[i].id === id) return THEMES[i];
    }
    return THEMES[0];
  }

  function readStored(key) {
    if (!key) return null;
    try {
      var raw = localStorage.getItem(key);
      if (raw == null) return null;
      try {
        return JSON.parse(raw);
      } catch (e) {
        return raw;
      }
    } catch (e) {
      return null;
    }
  }

  function writeStored(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {}
  }

  function normalizeThemeId(raw, persistMigration) {
    if (!raw || typeof raw !== 'string') return DEFAULT_THEME;
    if (Object.prototype.hasOwnProperty.call(LEGACY_THEME_MAP, raw)) {
      var mapped = LEGACY_THEME_MAP[raw];
      if (persistMigration) writeStored('klasskit_colorTheme', mapped);
      return mapped;
    }
    return isValidThemeId(raw) ? raw : DEFAULT_THEME;
  }

  function getColorTheme() {
    return normalizeThemeId(readStored('klasskit_colorTheme'), true);
  }

  function buildLogoSvg(palette, includeTileBg) {
    var p = palette || {
      bg: 'var(--logo-bg)',
      ruler: 'var(--logo-ruler)',
      pencil: 'var(--logo-pencil)',
      pencilLower: 'var(--logo-pencil-lower)',
      eraser: 'var(--logo-eraser)',
      wood: 'var(--logo-wood)',
      tip: 'var(--logo-tip, var(--logo-stroke))',
      stripe: 'var(--logo-stripe)',
      stroke: 'var(--logo-stroke)',
      shadow: 'var(--logo-shadow)'
    };
    var tile = includeTileBg
      ? '<rect x="0" y="0" width="100" height="100" rx="22" fill="' + p.bg + '"/>'
      : '';
    var kLayers =
      '<g transform="translate(2.8 2.8)" fill="' + p.shadow + '" stroke="' + p.shadow + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">' +
      '<rect x="9" y="4.5" width="26" height="89.5" rx="4.2"/>' +
      '<path d="M52.3 41.7 L83 72.4 L89.04 94 L67.44 87.96 L36.74 57.26 Z"/>' +
      '<path d="M24 52.94 L69.22 7.72 A11 11 0 0 1 84.78 23.28 L24 84.06 Z"/>' +
      '</g>' +
      '<g stroke-linejoin="round" stroke-linecap="round">' +
      '<path d="M52.3 41.7 L83 72.4 L67.44 87.96 L36.74 57.26 Z" fill="' + p.pencilLower + '" stroke="' + p.stroke + '" stroke-width="3"/>' +
      '<path d="M53.73 57.27 L74.23 77.77 L76.71 75.29 L56.21 54.79 Z" fill="' + p.stripe + '"/>' +
      '<path d="M83 72.4 L89.04 94 L67.44 87.96 Z" fill="' + p.wood + '"/>' +
      '<path d="M86.75 85.79 L89.04 94 L80.84 91.7 Z" fill="' + p.tip + '"/>' +
      '<path d="M83 72.4 L89.04 94 L67.44 87.96 Z" fill="none" stroke="' + p.stroke + '" stroke-width="3"/>' +
      '<path d="M24 52.94 L65.83 11.12 L81.38 26.67 L24 84.06 Z" fill="' + p.pencil + '" stroke="' + p.stroke + '" stroke-width="3"/>' +
      '<path d="M35.07 51.07 L68.82 17.32 L71.3 19.79 L37.55 53.54 Z" fill="' + p.stripe + '"/>' +
      '<path d="M65.83 11.12 L69.22 7.72 A11 11 0 0 1 84.78 23.28 L81.38 26.67 Z" fill="' + p.eraser + '" stroke="' + p.stroke + '" stroke-width="3"/>' +
      '<rect x="9" y="4.5" width="26" height="89.5" rx="4.2" fill="' + p.ruler + '" stroke="' + p.stroke + '" stroke-width="3"/>' +
      '<path d="M9 13 H19.2 M9 22.05 H14.8 M9 31.1 H19.2 M9 40.15 H14.8 M9 49.2 H19.2 M9 58.25 H14.8 M9 67.3 H19.2 M9 76.35 H14.8 M9 85.4 H19.2" stroke="' + p.stroke + '" stroke-width="3" fill="none"/>' +
      '</g>';
    var inner = includeTileBg
      ? '<g transform="translate(9 9) scale(0.82)">' + kLayers + '</g>'
      : kLayers;
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">' +
      tile +
      inner +
      '</svg>'
    );
  }

  function updateFaviconAndMeta(themeId, isDark) {
    if (!document || !document.head) return;
    var resolvedId = normalizeThemeId(themeId || getColorTheme(), false);
    var resolvedDark = typeof isDark === 'boolean'
      ? isDark
      : document.documentElement.classList.contains('dark');
    var cfg = getThemeConfig(resolvedId);
    var pal = resolvedDark ? cfg.dark : cfg.light;

    var metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme && pal.themeColor) {
      metaTheme.setAttribute('content', pal.themeColor);
    }

    var svg = buildLogoSvg(pal, true);
    var href = 'data:image/svg+xml,' + encodeURIComponent(svg);
    var iconLink = document.querySelector('link[data-kk-favicon="1"]');
    if (!iconLink) {
      iconLink = document.querySelector('link[rel="icon"][type="image/svg+xml"]');
    }
    if (!iconLink) {
      iconLink = document.createElement('link');
      iconLink.rel = 'icon';
      iconLink.type = 'image/svg+xml';
      document.head.appendChild(iconLink);
    }
    iconLink.setAttribute('data-kk-favicon', '1');
    iconLink.setAttribute('href', href);

    var svgLinks = document.querySelectorAll('link[rel="icon"][type="image/svg+xml"]');
    for (var i = 0; i < svgLinks.length; i++) {
      if (svgLinks[i] !== iconLink) {
        svgLinks[i].parentNode.removeChild(svgLinks[i]);
      }
    }
  }

  function dispatchThemeChange(themeId, isDark) {
    try {
      global.dispatchEvent(new CustomEvent('klasskit:theme-change', {
        detail: { themeId: themeId, isDark: isDark }
      }));
    } catch (e) {}
  }

  function applyMode(overrideDark, skipFavicon) {
    var isDark;
    if (typeof overrideDark === 'boolean') {
      isDark = overrideDark;
    } else {
      var appTheme = readStored(appKey);
      var hubTheme = readStored('theme_hub');
      var resolved = appTheme || hubTheme;
      isDark = resolved === 'dark' || (
        resolved !== 'light' &&
        Boolean(global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)').matches)
      );
    }
    document.documentElement.classList.toggle('dark', Boolean(isDark));
    if (!skipFavicon) {
      updateFaviconAndMeta(getColorTheme(), Boolean(isDark));
    }
    return Boolean(isDark);
  }

  function applyColorTheme(overrideTheme, skipFavicon) {
    var raw = overrideTheme !== undefined ? overrideTheme : readStored('klasskit_colorTheme');
    var themeId = normalizeThemeId(raw, overrideTheme === undefined);
    if (themeId && themeId !== DEFAULT_THEME) {
      document.documentElement.setAttribute('data-theme', themeId);
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    if (!skipFavicon) {
      updateFaviconAndMeta(themeId, document.documentElement.classList.contains('dark'));
    }
    return themeId;
  }

  function setDark(isDark) {
    var nextDark = Boolean(isDark);
    writeStored('theme_hub', nextDark ? 'dark' : 'light');
    applyMode(nextDark);
    dispatchThemeChange(getColorTheme(), nextDark);
    return nextDark;
  }

  function setColorTheme(themeId) {
    var valid = normalizeThemeId(themeId, false);
    writeStored('klasskit_colorTheme', valid);
    applyColorTheme(valid);
    dispatchThemeChange(valid, document.documentElement.classList.contains('dark'));
    return valid;
  }

  function migrateLegacyTheme(migrateKey) {
    if (!migrateKey) return;
    if (readStored('theme_hub')) return;
    var legacy = readStored(migrateKey);
    if (legacy === 'dark' || legacy === 'light') {
      writeStored('theme_hub', legacy);
    }
  }

  migrateLegacyTheme(scriptEl ? scriptEl.getAttribute('data-migrate-theme') : null);

  var initialDark = applyMode(undefined, true);
  var initialTheme = applyColorTheme(undefined, true);
  updateFaviconAndMeta(initialTheme, initialDark);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      updateFaviconAndMeta(getColorTheme(), document.documentElement.classList.contains('dark'));
    });
  }

  global.addEventListener('storage', function (e) {
    if (e.key === 'theme_hub' || (appKey && e.key === appKey)) {
      var nextDark = applyMode();
      dispatchThemeChange(getColorTheme(), nextDark);
    } else if (e.key === 'klasskit_colorTheme') {
      var nextTheme = applyColorTheme();
      dispatchThemeChange(nextTheme, document.documentElement.classList.contains('dark'));
    }
  });

  global.addEventListener('message', function (e) {
    if (e.origin !== global.location.origin || !e.data || e.data.type !== 'klasskit:theme-sync') return;
    if (typeof e.data.dark === 'boolean') applyMode(e.data.dark);
    if (e.data.colorTheme !== undefined) applyColorTheme(e.data.colorTheme);
    dispatchThemeChange(getColorTheme(), document.documentElement.classList.contains('dark'));
  });

  global.KlassKitTheme = {
    DEFAULT_THEME: DEFAULT_THEME,
    LEGACY_THEME_MAP: LEGACY_THEME_MAP,
    THEMES: THEMES,
    normalizeThemeId: normalizeThemeId,
    getColorTheme: getColorTheme,
    applyMode: applyMode,
    setDark: setDark,
    applyColorTheme: applyColorTheme,
    setColorTheme: setColorTheme,
    buildLogoSvg: buildLogoSvg,
    updateFaviconAndMeta: updateFaviconAndMeta
  };
})(window);
