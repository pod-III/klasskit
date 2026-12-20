/**
 * KlassKit Theme Picker (components/theme-picker.js)
 * Reusable Soft Brutalism 10-theme palette selector dropdown.
 * Relies on window.KlassKitTheme (js/theme-init.js) and semantic tokens (css/base.css).
 */
(function (global) {
  'use strict';

  var STYLE_ID = 'kk-theme-picker-styles';

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function ensureStyles() {
    if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = [
      '.kk-tp-wrap {',
      '  position: relative;',
      '  display: inline-flex;',
      '  align-items: center;',
      '  flex-shrink: 0;',
      '}',
      '.kk-tp-trigger {',
      '  position: relative;',
      '  width: 2.25rem;',
      '  height: 2.25rem;',
      '  padding: 0;',
      '  border-radius: 0.75rem;',
      '  background: var(--surface-card);',
      '  color: var(--text-primary);',
      '  display: inline-flex;',
      '  align-items: center;',
      '  justify-content: center;',
      '  cursor: pointer;',
      '}',
      '.kk-tp-trigger:hover { color: var(--blue-ink); }',
      '.kk-tp-dot {',
      '  position: absolute;',
      '  bottom: -2px;',
      '  right: -2px;',
      '  width: 11px;',
      '  height: 11px;',
      '  border-radius: 9999px;',
      '  border: 2px solid var(--surface-card);',
      '  background: var(--cta-bg, var(--color-blue));',
      '  box-shadow: 0 0 0 1px var(--border-primary);',
      '  pointer-events: none;',
      '}',
      '.kk-tp-menu {',
      '  position: absolute;',
      '  top: calc(100% + 0.55rem);',
      '  right: 0;',
      '  width: 16.5rem;',
      '  max-width: calc(100vw - 1.5rem);',
      '  padding: 0.6rem;',
      '  border-radius: var(--radius-xl, 1.25rem);',
      '  background: var(--surface-overlay, var(--surface-card));',
      '  backdrop-filter: blur(14px);',
      '  -webkit-backdrop-filter: blur(14px);',
      '  border: 3px solid var(--border-primary);',
      '  box-shadow: var(--shadow-md);',
      '  z-index: 120;',
      '  display: none;',
      '}',
      '.kk-tp-menu.is-open {',
      '  display: block;',
      '  animation: kk-tp-pop 0.14s cubic-bezier(0.22, 1, 0.36, 1);',
      '}',
      '.kk-tp-menu--left { right: auto; left: 0; }',
      '@keyframes kk-tp-pop {',
      '  from { opacity: 0.45; transform: translateY(-5px) scale(0.98); }',
      '  to { opacity: 1; transform: translateY(0) scale(1); }',
      '}',
      '.kk-tp-header {',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: space-between;',
      '  padding: 0.15rem 0.45rem 0.45rem;',
      '  margin-bottom: 0.35rem;',
      '  border-bottom: 2px solid var(--border-secondary);',
      '}',
      '.kk-tp-title {',
      '  font-family: "Fredoka", sans-serif;',
      '  font-size: 0.72rem;',
      '  font-weight: 700;',
      '  text-transform: uppercase;',
      '  letter-spacing: 0.08em;',
      '  color: var(--text-primary);',
      '}',
      '.kk-tp-count {',
      '  font-size: 0.62rem;',
      '  font-weight: 800;',
      '  text-transform: uppercase;',
      '  letter-spacing: 0.06em;',
      '  color: var(--text-secondary);',
      '}',
      '.kk-tp-list {',
      '  display: flex;',
      '  flex-direction: column;',
      '  gap: 0.3rem;',
      '  max-height: min(65vh, 22rem);',
      '  overflow-y: auto;',
      '  padding-right: 0.15rem;',
      '}',
      '.kk-tp-item {',
      '  width: 100%;',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: space-between;',
      '  gap: 0.6rem;',
      '  padding: 0.45rem 0.55rem;',
      '  border-radius: 0.75rem;',
      '  border: 2px solid transparent;',
      '  background: transparent;',
      '  color: var(--text-primary);',
      '  text-align: left;',
      '  cursor: pointer;',
      '  transition: background-color 0.12s ease, border-color 0.12s ease, transform 0.12s ease;',
      '}',
      '.kk-tp-item:hover {',
      '  background: var(--bg-tertiary);',
      '  border-color: var(--border-secondary);',
      '}',
      '.kk-tp-item.is-active {',
      '  background: var(--bg-tertiary);',
      '  border-color: var(--border-primary);',
      '  box-shadow: var(--shadow-sm);',
      '}',
      '.kk-tp-item:focus-visible {',
      '  outline: 3px solid var(--color-blue);',
      '  outline-offset: 1px;',
      '}',
      '.kk-tp-item-left {',
      '  display: flex;',
      '  align-items: center;',
      '  gap: 0.55rem;',
      '  min-width: 0;',
      '}',
      '.kk-tp-swatches {',
      '  display: inline-flex;',
      '  align-items: center;',
      '  flex-shrink: 0;',
      '}',
      '.kk-tp-swatch {',
      '  width: 0.85rem;',
      '  height: 0.85rem;',
      '  border-radius: 9999px;',
      '  border: 1.5px solid var(--border-primary);',
      '  display: inline-block;',
      '}',
      '.kk-tp-swatch + .kk-tp-swatch { margin-left: -0.28rem; }',
      '.kk-tp-label {',
      '  display: block;',
      '  font-family: "Fredoka", sans-serif;',
      '  font-size: 0.76rem;',
      '  font-weight: 700;',
      '  line-height: 1.15;',
      '  color: var(--text-primary);',
      '  white-space: nowrap;',
      '  overflow: hidden;',
      '  text-overflow: ellipsis;',
      '}',
      '.kk-tp-tagline {',
      '  display: block;',
      '  font-size: 0.62rem;',
      '  font-weight: 700;',
      '  line-height: 1.2;',
      '  color: var(--text-secondary);',
      '  white-space: nowrap;',
      '  overflow: hidden;',
      '  text-overflow: ellipsis;',
      '}',
      '.kk-tp-check {',
      '  width: 1.2rem;',
      '  height: 1.2rem;',
      '  border-radius: 9999px;',
      '  display: inline-flex;',
      '  align-items: center;',
      '  justify-content: center;',
      '  flex-shrink: 0;',
      '  opacity: 0;',
      '  background: var(--color-green);',
      '  color: var(--on-green);',
      '  border: 1.5px solid var(--border-primary);',
      '  transition: opacity 0.12s ease;',
      '}',
      '.kk-tp-item.is-active .kk-tp-check { opacity: 1; }',
      '.kk-tp-text { min-width: 0; }'
    ].join('\n');
    document.head.appendChild(style);
  }

  function refreshIcons(root) {
    if (global.lucide && typeof global.lucide.createIcons === 'function') {
      try {
        global.lucide.createIcons(root ? { root: root } : undefined);
      } catch (e) {
        global.lucide.createIcons();
      }
    }
  }

  function getThemes() {
    return (global.KlassKitTheme && Array.isArray(global.KlassKitTheme.THEMES))
      ? global.KlassKitTheme.THEMES
      : [];
  }

  function getActiveThemeId() {
    if (global.KlassKitTheme && typeof global.KlassKitTheme.getColorTheme === 'function') {
      return global.KlassKitTheme.getColorTheme();
    }
    return (global.KlassKitTheme && global.KlassKitTheme.DEFAULT_THEME) || 'nusantara';
  }

  function setActiveThemeId(id) {
    if (global.KlassKitTheme && typeof global.KlassKitTheme.setColorTheme === 'function') {
      return global.KlassKitTheme.setColorTheme(id);
    }
    try {
      localStorage.setItem('klasskit_colorTheme', JSON.stringify(id));
    } catch (e) {}
    return id;
  }

  var instanceSeq = 0;

  function mount(target, options) {
    if (typeof document === 'undefined') return null;
    var container = typeof target === 'string' ? document.querySelector(target) : target;
    if (!container) return null;

    ensureStyles();

    var opts = options || {};
    var id = opts.id || ('kk-theme-picker-' + (++instanceSeq));
    var menuId = id + '-menu';
    var align = opts.align === 'left' ? 'left' : 'right';
    var closeOnSelect = Boolean(opts.closeOnSelect);
    var onChange = typeof opts.onChange === 'function' ? opts.onChange : null;

    var wrap = document.createElement('div');
    wrap.className = 'kk-tp-wrap';
    wrap.id = id;

    var triggerClass = opts.triggerClass
      ? ('kk-tp-trigger-custom ' + opts.triggerClass)
      : 'btn-chunky kk-tp-trigger';

    var trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = triggerClass;
    trigger.setAttribute('data-kk-tp-trigger', '1');
    trigger.setAttribute('aria-label', 'Change color theme');
    trigger.setAttribute('aria-haspopup', 'true');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-controls', menuId);
    trigger.title = 'Change color theme';
    trigger.innerHTML =
      '<i data-lucide="palette" class="w-4 h-4" aria-hidden="true"></i>' +
      '<span class="kk-tp-dot" aria-hidden="true"></span>';

    var menu = document.createElement('div');
    menu.id = menuId;
    menu.className = 'kk-tp-menu' + (align === 'left' ? ' kk-tp-menu--left' : '');
    menu.setAttribute('role', 'menu');
    menu.setAttribute('aria-label', 'Color themes');

    var themes = getThemes();
    menu.innerHTML =
      '<div class="kk-tp-header">' +
        '<span class="kk-tp-title">Color Theme</span>' +
        '<span class="kk-tp-count">' + themes.length + ' Themes</span>' +
      '</div>' +
      '<div class="kk-tp-list" data-role="list"></div>';

    var listEl = menu.querySelector('[data-role="list"]');
    var dotEl = trigger.querySelector('.kk-tp-dot');

    function renderItems() {
      var list = getThemes();
      var current = getActiveThemeId();
      var html = '';
      for (var i = 0; i < list.length; i++) {
        var t = list[i];
        var isActive = t.id === current;
        var swatches = (t.swatches || []).slice(0, 3);
        var dotsHtml = '';
        for (var j = 0; j < swatches.length; j++) {
          dotsHtml += '<span class="kk-tp-swatch" style="background-color:' + escapeHtml(swatches[j]) + '"></span>';
        }
        html +=
          '<button type="button" role="menuitemradio" aria-checked="' + String(isActive) + '" ' +
            'data-theme-id="' + escapeHtml(t.id) + '" ' +
            'class="kk-tp-item' + (isActive ? ' is-active' : '') + '">' +
            '<span class="kk-tp-item-left">' +
              '<span class="kk-tp-swatches" aria-hidden="true">' + dotsHtml + '</span>' +
              '<span class="kk-tp-text">' +
                '<span class="kk-tp-label">' + escapeHtml(t.label) + '</span>' +
                '<span class="kk-tp-tagline">' + escapeHtml(t.tagline || '') + '</span>' +
              '</span>' +
            '</span>' +
            '<span class="kk-tp-check" aria-hidden="true">' +
              '<i data-lucide="check" class="w-3 h-3"></i>' +
            '</span>' +
          '</button>';
      }
      listEl.innerHTML = html;
      refreshIcons(listEl);
      syncDot();
    }

    function syncDot() {
      if (!dotEl) return;
      var current = getActiveThemeId();
      var list = getThemes();
      var found = null;
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === current) {
          found = list[i];
          break;
        }
      }
      if (found && found.swatches && found.swatches[0]) {
        dotEl.style.backgroundColor = found.swatches[0];
      }
    }

    function sync() {
      var current = getActiveThemeId();
      var items = listEl.querySelectorAll('button[data-theme-id]');
      if (!items.length) {
        renderItems();
        return;
      }
      for (var i = 0; i < items.length; i++) {
        var btn = items[i];
        var isActive = btn.getAttribute('data-theme-id') === current;
        btn.classList.toggle('is-active', isActive);
        btn.setAttribute('aria-checked', String(isActive));
      }
      syncDot();
    }

    function setOpen(nextOpen) {
      var open = Boolean(nextOpen);
      menu.classList.toggle('is-open', open);
      trigger.setAttribute('aria-expanded', String(open));
      if (open) {
        sync();
        var activeBtn = listEl.querySelector('.kk-tp-item.is-active');
        if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
          activeBtn.scrollIntoView({ block: 'nearest' });
        }
      }
    }

    function isOpen() {
      return menu.classList.contains('is-open');
    }

    function onTriggerClick(e) {
      e.stopPropagation();
      setOpen(!isOpen());
    }

    function onListClick(e) {
      var btn = e.target.closest('button[data-theme-id]');
      if (!btn) return;
      e.stopPropagation();
      var themeId = btn.getAttribute('data-theme-id');
      var applied = setActiveThemeId(themeId);
      sync();
      if (onChange) onChange(applied);
      if (closeOnSelect) setOpen(false);
    }

    function onDocClick(e) {
      if (isOpen() && !wrap.contains(e.target)) {
        setOpen(false);
      }
    }

    function onDocKeydown(e) {
      if (e.key === 'Escape' && isOpen()) {
        setOpen(false);
        trigger.focus();
      }
    }

    function onThemeEvent() {
      sync();
    }

    trigger.addEventListener('click', onTriggerClick);
    listEl.addEventListener('click', onListClick);
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onDocKeydown);
    global.addEventListener('klasskit:theme-change', onThemeEvent);

    wrap.appendChild(trigger);
    wrap.appendChild(menu);
    container.innerHTML = '';
    container.appendChild(wrap);

    renderItems();
    refreshIcons(trigger);

    return {
      el: wrap,
      open: function () { setOpen(true); },
      close: function () { setOpen(false); },
      toggle: function () { setOpen(!isOpen()); },
      sync: sync,
      destroy: function () {
        trigger.removeEventListener('click', onTriggerClick);
        listEl.removeEventListener('click', onListClick);
        document.removeEventListener('click', onDocClick);
        document.removeEventListener('keydown', onDocKeydown);
        global.removeEventListener('klasskit:theme-change', onThemeEvent);
        if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      }
    };
  }

  function autoMount() {
    if (typeof document === 'undefined') return;
    var nodes = document.querySelectorAll('[data-kk-theme-picker]');
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      if (node.dataset.kkThemePickerMounted === '1') continue;
      node.dataset.kkThemePickerMounted = '1';
      mount(node, {
        align: node.getAttribute('data-align') || 'right',
        closeOnSelect: node.getAttribute('data-close-on-select') === 'true'
      });
    }
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', autoMount);
    } else {
      autoMount();
    }
  }

  global.KlassKitThemePicker = {
    mount: mount,
    autoMount: autoMount,
    ensureStyles: ensureStyles
  };
})(typeof window !== 'undefined' ? window : globalThis);
