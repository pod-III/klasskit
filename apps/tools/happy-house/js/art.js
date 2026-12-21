/* Happy House 2.0 — Illustrated Cutaway Dollhouse & Expressive Buddy SVG Art */
window.HappyHouseArt = (function () {
  'use strict';

  const { BUDDY_COLORS } = window.HappyHouseConfig;

  function buildHeadTop(sp, p, ink) {
    switch (sp) {
      case 'bear':
        return `<circle cx="28" cy="24" r="11" fill="${p.body}" stroke="${ink}" stroke-width="3.2"/>
          <circle cx="28" cy="24" r="5" fill="${p.belly}"/>
          <circle cx="72" cy="24" r="11" fill="${p.body}" stroke="${ink}" stroke-width="3.2"/>
          <circle cx="72" cy="24" r="5" fill="${p.belly}"/>`;
      case 'bunny':
        return `<ellipse cx="36" cy="18" rx="7" ry="15" transform="rotate(-10 36 18)" fill="${p.body}" stroke="${ink}" stroke-width="3.2"/>
          <ellipse cx="36" cy="18" rx="3" ry="9" transform="rotate(-10 36 18)" fill="${p.belly}"/>
          <ellipse cx="64" cy="18" rx="7" ry="15" transform="rotate(10 64 18)" fill="${p.body}" stroke="${ink}" stroke-width="3.2"/>
          <ellipse cx="64" cy="18" rx="3" ry="9" transform="rotate(10 64 18)" fill="${p.belly}"/>`;
      case 'sprout':
        return `<path d="M50 26 Q50 14 50 10" stroke="${ink}" stroke-width="3.2" stroke-linecap="round"/>
          <path d="M50 16 Q34 4 30 16 Q40 24 50 16 Z" fill="#4ADE80" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>
          <path d="M50 14 Q66 2 70 14 Q60 22 50 14 Z" fill="#86EFAC" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>`;
      case 'dino':
        return `<polygon points="36,27 42,11 49,25" fill="${p.accent}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
          <polygon points="48,25 56,9 63,26" fill="${p.accent}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
          <polygon points="60,28 70,15 73,32" fill="${p.accent}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>`;
      case 'star':
        return `<line x1="50" y1="26" x2="50" y2="14" stroke="${ink}" stroke-width="3.2"/>
          <polygon points="50,3 53,10 61,11 55,16 57,23 50,19 43,23 45,16 39,11 47,10" fill="#FDE047" stroke="${ink}" stroke-width="2.6" stroke-linejoin="round"/>`;
      case 'frog':
        return `<circle cx="34" cy="27" r="10" fill="${p.body}" stroke="${ink}" stroke-width="3.2"/>
          <circle cx="66" cy="27" r="10" fill="${p.body}" stroke="${ink}" stroke-width="3.2"/>`;
      case 'owl':
        return `<path d="M24 30 L20 14 L38 24" fill="${p.accent}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
          <path d="M76 30 L80 14 L62 24" fill="${p.accent}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>`;
      default:
        return `<polygon points="24,38 22,12 42,26" fill="${p.body}" stroke="${ink}" stroke-width="3.2" stroke-linejoin="round"/>
          <polygon points="26,33 25,19 37,27" fill="${p.belly}"/>
          <polygon points="76,38 78,12 58,26" fill="${p.body}" stroke="${ink}" stroke-width="3.2" stroke-linejoin="round"/>
          <polygon points="74,33 75,19 63,27" fill="${p.belly}"/>`;
    }
  }

  function renderAccessory(acc, ink) {
    switch (acc) {
      case 'party-hat':
        return `<g transform="translate(0,-3)">
          <polygon points="36,28 50,2 64,28" fill="var(--pink)" stroke="${ink}" stroke-width="2.6" stroke-linejoin="round"/>
          <line x1="41" y1="20" x2="59" y2="20" stroke="#FDE047" stroke-width="2.6" stroke-linecap="round"/>
          <circle cx="50" cy="2" r="4" fill="#FDE047" stroke="${ink}" stroke-width="2"/>
        </g>`;
      case 'bow':
        return `<g transform="translate(65,24) rotate(14)">
          <path d="M0 0 C-9 -8 -11 7 0 2 Z" fill="var(--pink)" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"/>
          <path d="M0 0 C9 -8 11 7 0 2 Z" fill="var(--pink)" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"/>
          <circle cx="0" cy="1" r="3" fill="#FDE047" stroke="${ink}" stroke-width="1.8"/>
        </g>`;
      case 'crown':
        return `<g transform="translate(0,-2)">
          <polygon points="34,27 36,12 44,20 50,9 56,20 64,12 66,27" fill="#FDE047" stroke="${ink}" stroke-width="2.5" stroke-linejoin="round"/>
          <circle cx="50" cy="21" r="2.2" fill="var(--pink)"/>
        </g>`;
      case 'glasses':
        return `<g>
          <circle cx="39" cy="49" r="9" fill="rgba(255,255,255,0.28)" stroke="${ink}" stroke-width="2.6"/>
          <circle cx="61" cy="49" r="9" fill="rgba(255,255,255,0.28)" stroke="${ink}" stroke-width="2.6"/>
          <line x1="48" y1="49" x2="52" y2="49" stroke="${ink}" stroke-width="2.6"/>
        </g>`;
      case 'scarf':
        return `<g>
          <path d="M27 65 Q50 72 73 65 L71 73 Q50 79 29 73 Z" fill="var(--orange)" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
          <path d="M58 70 L64 84 L55 83 L52 72 Z" fill="var(--orange)" stroke="${ink}" stroke-width="2.3" stroke-linejoin="round"/>
        </g>`;
      case 'leaf':
        return `<g transform="translate(64,21) rotate(-18)">
          <path d="M0 7 Q9 -6 17 2 Q8 12 0 7 Z" fill="#4ADE80" stroke="${ink}" stroke-width="2.1" stroke-linejoin="round"/>
          <line x1="1" y1="7" x2="14" y2="3" stroke="${ink}" stroke-width="1.3"/>
        </g>`;
      default:
        return '';
    }
  }

  function renderBuddySVG(student, mood) {
    const p = BUDDY_COLORS[(student.colorIdx || 0) % BUDDY_COLORS.length];
    const ink = 'var(--line)';
    const headTop = buildHeadTop(student.species || 'cat', p, ink);
    const acc = student.accessory || 'none';
    const isBehindHat = acc === 'party-hat' || acc === 'crown';
    const accSvg = renderAccessory(acc, ink);

    let arms;
    let face;
    if (mood === 'happy') {
      arms = `
        <path class="arm-l" d="M24 55 Q10 42 15 34" fill="none" stroke="${ink}" stroke-width="6.5" stroke-linecap="round"/>
        <path class="arm-l" d="M24 55 Q10 42 15 34" fill="none" stroke="${p.body}" stroke-width="3" stroke-linecap="round"/>
        <path class="arm-r" d="M76 55 Q90 42 85 34" fill="none" stroke="${ink}" stroke-width="6.5" stroke-linecap="round"/>
        <path class="arm-r" d="M76 55 Q90 42 85 34" fill="none" stroke="${p.body}" stroke-width="3" stroke-linecap="round"/>`;
      face = `
        <g class="char-eyes">
          <path d="M34 49 Q39 42 44 49" fill="none" stroke="${ink}" stroke-width="3.2" stroke-linecap="round"/>
          <path d="M56 49 Q61 42 66 49" fill="none" stroke="${ink}" stroke-width="3.2" stroke-linecap="round"/>
        </g>
        <ellipse cx="32" cy="56" rx="4.5" ry="2.8" fill="#FB7185" opacity="0.65"/>
        <ellipse cx="68" cy="56" rx="4.5" ry="2.8" fill="#FB7185" opacity="0.65"/>
        <path d="M41 55 Q50 67 59 55 Z" fill="#FB7185" stroke="${ink}" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M43 56 Q50 58 57 56" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>`;
    } else if (mood === 'yard') {
      arms = `
        <path d="M24 58 Q15 64 18 72" fill="none" stroke="${ink}" stroke-width="6.5" stroke-linecap="round"/>
        <path d="M24 58 Q15 64 18 72" fill="none" stroke="${p.body}" stroke-width="3" stroke-linecap="round"/>
        <path d="M76 58 Q85 64 82 72" fill="none" stroke="${ink}" stroke-width="6.5" stroke-linecap="round"/>
        <path d="M76 58 Q85 64 82 72" fill="none" stroke="${p.body}" stroke-width="3" stroke-linecap="round"/>`;
      face = `
        <g class="char-eyes">
          <circle cx="39" cy="49" r="4.2" fill="${ink}"/>
          <circle cx="37.6" cy="47.5" r="1.4" fill="#FFFFFF"/>
          <circle cx="61" cy="49" r="4.2" fill="${ink}"/>
          <circle cx="59.6" cy="47.5" r="1.4" fill="#FFFFFF"/>
        </g>
        <ellipse cx="32" cy="56" rx="4" ry="2.4" fill="#FB7185" opacity="0.45"/>
        <ellipse cx="68" cy="56" rx="4" ry="2.4" fill="#FB7185" opacity="0.45"/>
        <path d="M44 56 Q50 61 56 56" fill="none" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>`;
    } else {
      arms = `
        <path d="M24 60 Q18 68 26 71" fill="none" stroke="${ink}" stroke-width="6.5" stroke-linecap="round"/>
        <path d="M24 60 Q18 68 26 71" fill="none" stroke="${p.body}" stroke-width="3" stroke-linecap="round"/>
        <path d="M76 60 Q82 68 74 71" fill="none" stroke="${ink}" stroke-width="6.5" stroke-linecap="round"/>
        <path d="M76 60 Q82 68 74 71" fill="none" stroke="${p.body}" stroke-width="3" stroke-linecap="round"/>`;
      face = `
        <path d="M34 50 Q39 54 44 50" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>
        <path d="M56 50 Q61 54 66 50" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>
        <circle cx="50" cy="59" r="2.6" fill="${ink}"/>`;
    }

    const animClass = mood === 'happy' ? 'char-happy' : (mood === 'yard' ? 'char-yard' : 'char-calm');
    const delay = (((student.colorIdx || 0) * 0.23) % 1.4).toFixed(2);

    return `<svg viewBox="0 0 100 100" class="hh-buddy-svg ${animClass}" style="animation-delay:${delay}s" aria-hidden="true">
      <ellipse cx="50" cy="91" rx="22" ry="5" fill="var(--line)" opacity="0.16"/>
      <ellipse cx="38" cy="84" rx="7.5" ry="5" fill="${p.accent}" stroke="${ink}" stroke-width="3"/>
      <ellipse cx="62" cy="84" rx="7.5" ry="5" fill="${p.accent}" stroke="${ink}" stroke-width="3"/>
      ${arms}
      ${headTop}
      ${isBehindHat ? accSvg : ''}
      <rect x="22" y="25" width="56" height="58" rx="26" fill="${p.body}" stroke="${ink}" stroke-width="3.4"/>
      <ellipse cx="50" cy="69" rx="16" ry="11" fill="${p.belly}"/>
      ${face}
      ${!isBehindHat ? accSvg : ''}
    </svg>`;
  }

  return { renderBuddySVG };
})();
