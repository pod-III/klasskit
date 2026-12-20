/**
 * KlassKit Card Back (components/card-back.js)
 * Theme-aware, container-query responsive Soft Brutalism card back for card games.
 * Adapts cleanly across portrait, landscape, compact grids, and all 10 KlassKit themes.
 */
(function (global) {
  'use strict';

  var STYLE_ID = 'kk-card-back-styles';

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
      '.kk-cb {',
      '  position: relative;',
      '  width: 100%;',
      '  height: 100%;',
      '  overflow: hidden;',
      '  container-type: size;',
      '  display: flex;',
      '  flex-direction: column;',
      '  align-items: center;',
      '  justify-content: center;',
      '  background-color: var(--bg-primary);',
      '  background-image: radial-gradient(rgb(var(--border-primary-rgb) / 0.16) 1.5px, transparent 1.5px);',
      '  background-size: 16px 16px;',
      '  color: var(--text-primary);',
      '  user-select: none;',
      '}',
      '.dark .kk-cb {',
      '  background-image: radial-gradient(rgb(var(--border-primary-rgb) / 0.34) 1.5px, transparent 1.5px);',
      '}',
      /* Corner diagonal wedges with crisp ink edge */
      '.kk-cb-wedge {',
      '  position: absolute;',
      '  width: clamp(24px, 28cqmin, 56px);',
      '  height: clamp(24px, 28cqmin, 56px);',
      '  pointer-events: none;',
      '  z-index: 1;',
      '}',
      '.kk-cb-wedge--tl { top: 0; left: 0; }',
      '.kk-cb-wedge--br { bottom: 0; right: 0; }',
      '.kk-cb-wedge-fill-tl { fill: var(--color-blue); opacity: 0.92; }',
      '.kk-cb-wedge-fill-br { fill: var(--accent-primary, var(--color-green)); opacity: 0.92; }',
      '.kk-cb-wedge-stroke { stroke: var(--border-primary); stroke-width: 2; vector-effect: non-scaling-stroke; }',
      /* Inner dashed frame */
      '.kk-cb-frame {',
      '  position: absolute;',
      '  inset: clamp(5px, 4.5cqmin, 10px);',
      '  border-radius: clamp(6px, 7cqmin, 12px);',
      '  border: 2px dashed rgb(var(--border-primary-rgb) / 0.32);',
      '  pointer-events: none;',
      '  z-index: 1;',
      '}',
      '.dark .kk-cb-frame {',
      '  border-color: rgb(var(--border-primary-rgb) / 0.55);',
      '}',
      /* Minimal geometric accents in open corners (never collide with wedges) */
      '.kk-cb-geo {',
      '  position: absolute;',
      '  pointer-events: none;',
      '  z-index: 2;',
      '  border: 2px solid var(--border-primary);',
      '  box-sizing: border-box;',
      '}',
      '.kk-cb-geo--sq-tr {',
      '  top: clamp(11px, 11cqmin, 22px);',
      '  right: clamp(11px, 11cqmin, 22px);',
      '  width: clamp(8px, 6cqmin, 12px);',
      '  height: clamp(8px, 6cqmin, 12px);',
      '  border-radius: 3px;',
      '  background: var(--color-pink);',
      '  transform: rotate(15deg);',
      '}',
      '.kk-cb-geo--dot-tr {',
      '  top: clamp(24px, 23cqmin, 42px);',
      '  right: clamp(18px, 18cqmin, 34px);',
      '  width: clamp(6px, 4.2cqmin, 8px);',
      '  height: clamp(6px, 4.2cqmin, 8px);',
      '  border-radius: 9999px;',
      '  background: var(--color-orange);',
      '}',
      '.kk-cb-geo--dot-bl {',
      '  bottom: clamp(11px, 11cqmin, 22px);',
      '  left: clamp(11px, 11cqmin, 22px);',
      '  width: clamp(8px, 6cqmin, 12px);',
      '  height: clamp(8px, 6cqmin, 12px);',
      '  border-radius: 9999px;',
      '  background: var(--color-orange);',
      '}',
      '.kk-cb-geo--sq-bl {',
      '  bottom: clamp(24px, 23cqmin, 42px);',
      '  left: clamp(18px, 18cqmin, 34px);',
      '  width: clamp(6px, 4.2cqmin, 8px);',
      '  height: clamp(6px, 4.2cqmin, 8px);',
      '  border-radius: 2px;',
      '  background: var(--color-blue);',
      '  transform: rotate(-18deg);',
      '}',
      /* Center stack: badge + wordmark pill */
      '.kk-cb-center {',
      '  position: relative;',
      '  z-index: 3;',
      '  display: flex;',
      '  flex-direction: column;',
      '  align-items: center;',
      '  justify-content: center;',
      '  gap: clamp(4px, 5.5cqmin, 11px);',
      '  padding: 6cqmin;',
      '  max-width: 100%;',
      '  max-height: 100%;',
      '}',
      '.kk-cb-badge {',
      '  position: relative;',
      '  width: clamp(34px, 44cqmin, 92px);',
      '  height: clamp(34px, 44cqmin, 92px);',
      '  padding: clamp(5px, 6.2cqmin, 13px);',
      '  border-radius: clamp(10px, 11cqmin, 22px);',
      '  background: var(--surface-card);',
      '  border: clamp(2px, 1.8cqmin, 3px) solid var(--border-primary);',
      '  box-shadow: 3px 3px 0 var(--shadow-color), inset 0 2px 0 rgb(255 255 255 / 0.45);',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: center;',
      '  transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.16s ease;',
      '  flex-shrink: 0;',
      '}',
      '.dark .kk-cb-badge {',
      '  box-shadow: 3px 3px 0 var(--shadow-color), inset 0 1px 0 rgb(255 255 255 / 0.1);',
      '}',
      '.kk-cb-badge svg {',
      '  width: 100%;',
      '  height: 100%;',
      '  display: block;',
      '}',
      '.kk-cb-qmark {',
      '  font-family: "Fredoka", sans-serif;',
      '  font-weight: 700;',
      '  font-size: clamp(20px, 28cqmin, 56px);',
      '  line-height: 1;',
      '  color: var(--color-orange);',
      '  text-shadow: 2px 2px 0 var(--border-primary);',
      '}',
      '.kk-cb-pill {',
      '  display: inline-flex;',
      '  align-items: center;',
      '  justify-content: center;',
      '  padding: clamp(2px, 1.8cqmin, 4px) clamp(7px, 7cqmin, 14px);',
      '  border-radius: clamp(6px, 4.5cqmin, 9px);',
      '  background: var(--accent-primary, var(--color-green));',
      '  color: var(--accent-primary-ink, var(--on-green));',
      '  border: 2px solid var(--border-primary);',
      '  box-shadow: 2px 2px 0 var(--shadow-color);',
      '  font-family: "Fredoka", sans-serif;',
      '  font-weight: 700;',
      '  font-size: clamp(7.5px, 6.8cqmin, 12.5px);',
      '  line-height: 1.05;',
      '  letter-spacing: 0.13em;',
      '  text-transform: uppercase;',
      '  white-space: nowrap;',
      '  flex-shrink: 0;',
      '}',
      /* Corner number or ? badge */
      '.kk-cb-corner {',
      '  position: absolute;',
      '  top: clamp(5px, 4.5cqmin, 9px);',
      '  left: clamp(5px, 4.5cqmin, 9px);',
      '  z-index: 4;',
      '  min-width: clamp(19px, 14cqmin, 26px);',
      '  height: clamp(19px, 14cqmin, 26px);',
      '  padding: 0 clamp(4px, 3cqmin, 6px);',
      '  border-radius: clamp(6px, 4cqmin, 8px);',
      '  background: var(--surface-card);',
      '  color: var(--text-primary);',
      '  border: 2px solid var(--border-primary);',
      '  box-shadow: 2px 2px 0 var(--shadow-color);',
      '  font-family: "Fredoka", sans-serif;',
      '  font-weight: 700;',
      '  font-size: clamp(10px, 7.5cqmin, 13px);',
      '  line-height: 1;',
      '  display: inline-flex;',
      '  align-items: center;',
      '  justify-content: center;',
      '  pointer-events: none;',
      '}',
      '.kk-cb-corner--q {',
      '  background: var(--color-blue);',
      '  color: var(--on-blue);',
      '}',
      /* Missing variant (Memory Card — What's Missing?) */
      '.kk-cb--missing {',
      '  background-color: var(--bg-primary);',
      '  background-image:',
      '    radial-gradient(rgb(var(--color-orange-rgb) / 0.22) 1.5px, transparent 1.5px),',
      '    linear-gradient(135deg, rgb(var(--color-orange-rgb) / 0.14), rgb(var(--color-orange-rgb) / 0.08));',
      '  background-size: 16px 16px, 100% 100%;',
      '}',
      '.kk-cb--missing .kk-cb-wedge-fill-tl,',
      '.kk-cb--missing .kk-cb-wedge-fill-br {',
      '  fill: var(--color-orange);',
      '}',
      '.kk-cb--missing .kk-cb-frame {',
      '  border-color: var(--color-orange);',
      '  opacity: 0.72;',
      '}',
      '.kk-cb--missing .kk-cb-badge {',
      '  border-color: var(--color-orange);',
      '  animation: kk-cb-pulse 2s ease-in-out infinite;',
      '}',
      '.kk-cb--missing .kk-cb-pill {',
      '  background: var(--color-orange);',
      '  color: var(--on-orange);',
      '}',
      '.kk-cb--missing .kk-cb-corner--q {',
      '  background: var(--color-orange);',
      '  color: var(--on-orange);',
      '}',
      '@keyframes kk-cb-pulse {',
      '  0%, 100% { transform: scale(1); }',
      '  50% { transform: scale(1.045); }',
      '}',
      /* Subtle tactile hover lift inside game cards */
      '.game-card:hover:not(.matched):not(.flipped) .kk-cb-badge,',
      '.memory-card-shell:hover:not(.is-locked) .kk-cb-badge,',
      '.fc-card:hover:not(.focused) .kk-cb-badge {',
      '  transform: translate(-1px, -2px) rotate(-1.5deg);',
      '  box-shadow: 4px 4px 0 var(--shadow-color);',
      '}',
      /* Keep card back razor-sharp on compact/tiny cards */
      '@container (max-height: 118px) or (max-width: 118px) {',
      '  .kk-cb-geo { display: none; }',
      '  .kk-cb-badge { box-shadow: 2px 2px 0 var(--shadow-color); }',
      '  .kk-cb-pill { box-shadow: 1.5px 1.5px 0 var(--shadow-color); letter-spacing: 0.08em; }',
      '}',
      '@container (max-height: 88px) or (max-width: 92px) {',
      '  .kk-cb-pill { display: none; }',
      '  .kk-cb-wedge { width: 22px; height: 22px; }',
      '}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function getLogoSvg() {
    if (global.KlassKitTheme && typeof global.KlassKitTheme.buildLogoSvg === 'function') {
      return global.KlassKitTheme.buildLogoSvg(null, false);
    }
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">' +
      '<g transform="translate(2.8 2.8)" fill="var(--logo-shadow)" stroke="var(--logo-shadow)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">' +
      '<rect x="9" y="4.5" width="26" height="89.5" rx="4.2"/>' +
      '<path d="M52.3 41.7 L83 72.4 L89.04 94 L67.44 87.96 L36.74 57.26 Z"/>' +
      '<path d="M24 52.94 L69.22 7.72 A11 11 0 0 1 84.78 23.28 L24 84.06 Z"/>' +
      '</g>' +
      '<g stroke-linejoin="round" stroke-linecap="round">' +
      '<path d="M52.3 41.7 L83 72.4 L67.44 87.96 L36.74 57.26 Z" fill="var(--logo-pencil-lower)" stroke="var(--logo-stroke)" stroke-width="3"/>' +
      '<path d="M83 72.4 L89.04 94 L67.44 87.96 Z" fill="var(--logo-wood)"/>' +
      '<path d="M86.75 85.79 L89.04 94 L80.84 91.7 Z" fill="var(--logo-tip, var(--logo-stroke))"/>' +
      '<path d="M83 72.4 L89.04 94 L67.44 87.96 Z" fill="none" stroke="var(--logo-stroke)" stroke-width="3"/>' +
      '<path d="M24 52.94 L65.83 11.12 L81.38 26.67 L24 84.06 Z" fill="var(--logo-pencil)" stroke="var(--logo-stroke)" stroke-width="3"/>' +
      '<path d="M65.83 11.12 L69.22 7.72 A11 11 0 0 1 84.78 23.28 L81.38 26.67 Z" fill="var(--logo-eraser)" stroke="var(--logo-stroke)" stroke-width="3"/>' +
      '<rect x="9" y="4.5" width="26" height="89.5" rx="4.2" fill="var(--logo-ruler)" stroke="var(--logo-stroke)" stroke-width="3"/>' +
      '<path d="M9 13 H19.2 M9 22.05 H14.8 M9 31.1 H19.2 M9 40.15 H14.8 M9 49.2 H19.2 M9 58.25 H14.8 M9 67.3 H19.2 M9 76.35 H14.8 M9 85.4 H19.2" stroke="var(--logo-stroke)" stroke-width="3" fill="none"/>' +
      '</g>' +
      '</svg>'
    );
  }

  /**
   * Returns HTML markup for the responsive KlassKit card back.
   * @param {object} [options]
   * @param {'default'|'question'|'missing'} [options.variant='default']
   * @param {number|string} [options.number] - Optional corner index badge (e.g. 1..24)
   * @param {string} [options.label] - Wordmark pill text (defaults to 'KLASSKIT' or 'MISSING!')
   * @param {boolean} [options.showPill=true] - Whether to render the bottom wordmark pill
   * @param {boolean} [options.showCornerQuestion=false] - Force '?' corner badge
   */
  function render(options) {
    ensureStyles();
    var opts = options || {};
    var variant = opts.variant || 'default';
    var hasNumber = opts.number !== undefined && opts.number !== null && opts.number !== '';
    var showCornerQ = Boolean(opts.showCornerQuestion) || variant === 'question' || variant === 'missing';
    var hasCorner = hasNumber || showCornerQ;
    var showPill = opts.showPill !== false;
    var pillText = opts.label !== undefined
      ? opts.label
      : (variant === 'missing' ? 'Missing!' : 'KlassKit');

    var classes = ['kk-cb'];
    if (variant === 'missing') classes.push('kk-cb--missing');
    else if (variant === 'question') classes.push('kk-cb--question');
    if (hasCorner) classes.push('kk-cb--has-corner');

    var cornerHtml = '';
    if (hasNumber) {
      cornerHtml = '<span class="kk-cb-corner">' + escapeHtml(opts.number) + '</span>';
    } else if (showCornerQ) {
      cornerHtml = '<span class="kk-cb-corner kk-cb-corner--q">?</span>';
    }

    var badgeInner = variant === 'missing'
      ? '<span class="kk-cb-qmark" aria-hidden="true">?</span>'
      : getLogoSvg();

    return (
      '<div class="' + classes.join(' ') + '" aria-hidden="true">' +
        '<svg class="kk-cb-wedge kk-cb-wedge--tl" viewBox="0 0 100 100" preserveAspectRatio="none">' +
          '<path d="M0 0 L100 0 L0 100 Z" class="kk-cb-wedge-fill-tl"/>' +
          '<line x1="100" y1="0" x2="0" y2="100" class="kk-cb-wedge-stroke"/>' +
        '</svg>' +
        '<svg class="kk-cb-wedge kk-cb-wedge--br" viewBox="0 0 100 100" preserveAspectRatio="none">' +
          '<path d="M100 100 L0 100 L100 0 Z" class="kk-cb-wedge-fill-br"/>' +
          '<line x1="0" y1="100" x2="100" y2="0" class="kk-cb-wedge-stroke"/>' +
        '</svg>' +
        '<span class="kk-cb-frame"></span>' +
        '<span class="kk-cb-geo kk-cb-geo--sq-tr"></span>' +
        '<span class="kk-cb-geo kk-cb-geo--dot-tr"></span>' +
        '<span class="kk-cb-geo kk-cb-geo--dot-bl"></span>' +
        '<span class="kk-cb-geo kk-cb-geo--sq-bl"></span>' +
        cornerHtml +
        '<div class="kk-cb-center">' +
          '<div class="kk-cb-badge">' + badgeInner + '</div>' +
          (showPill && pillText ? '<span class="kk-cb-pill">' + escapeHtml(pillText) + '</span>' : '') +
        '</div>' +
      '</div>'
    );
  }

  ensureStyles();

  global.KlassKitCardBack = {
    ensureStyles: ensureStyles,
    render: render
  };
})(typeof window !== 'undefined' ? window : globalThis);
