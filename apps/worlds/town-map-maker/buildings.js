/* ==========================================================================
   KLASSKIT TOWN MAP GENERATOR — ARCHITECTURAL SVG BUILDING SHAPES
   Distinct top-down / 2.5D illustrated silhouettes for all 36 catalog
   places plus Train Station, with crisp Soft Brutalist ink outlines.
   ========================================================================== */
(function (global) {
  'use strict';

  const INK = '#1e293b';
  const SH = 'rgba(30,41,59,0.22)';

  function hashVariant(str) {
    let h = 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return Math.abs(h);
  }

  function awningStripes(x, y, w, h, count, c1, c2) {
    const sw = w / count;
    let out = '';
    for (let i = 0; i < count; i++) {
      out += `<rect x="${(x + i * sw).toFixed(1)}" y="${y}" width="${sw.toFixed(1)}" height="${h}" fill="${i % 2 === 0 ? c1 : c2}"/>`;
    }
    return `<g>${out}</g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="none" stroke="${INK}" stroke-width="1.4"/>`;
  }

  function treeDot(x, y, r, fill = '#22c55e', hi = '#86efac') {
    return `<circle cx="${(x + 1.4).toFixed(1)}" cy="${(y + 1.8).toFixed(1)}" r="${r}" fill="rgba(30,41,59,0.16)"/>` +
      `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${INK}" stroke-width="1.4"/>` +
      `<circle cx="${(x - r * 0.28).toFixed(1)}" cy="${(y - r * 0.28).toFixed(1)}" r="${(r * 0.34).toFixed(1)}" fill="${hi}"/>`;
  }

  function umbrella(x, y, r, c1, c2) {
    return `<circle cx="${(x + 1.2).toFixed(1)}" cy="${(y + 1.5).toFixed(1)}" r="${r}" fill="rgba(30,41,59,0.18)"/>` +
      `<circle cx="${x}" cy="${y}" r="${r}" fill="${c1}" stroke="${INK}" stroke-width="1.2"/>` +
      `<path d="M ${x} ${y - r} A ${r} ${r} 0 0 1 ${x + r} ${y} L ${x} ${y} Z" fill="${c2}"/>` +
      `<path d="M ${x} ${y + r} A ${r} ${r} 0 0 1 ${x - r} ${y} L ${x} ${y} Z" fill="${c2}"/>` +
      `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${INK}" stroke-width="1.2"/>` +
      `<circle cx="${x}" cy="${y}" r="1.2" fill="${INK}"/>`;
  }

  const SHAPE_RENDERERS = {
    /* ---------- CIVIC & SERVICES ---------- */
    school(b) {
      // U-shaped campus with sunny pitched wings, courtyard & bell cupola
      return `
        <path d="M -27 -17 H 27 V 17 H 12 V 4 H -12 V 17 H -27 Z" transform="translate(2.8,3.2)" fill="${SH}"/>
        <path d="M -12 3 H 12 V 17 H -12 Z" fill="#fef3c7" stroke="${INK}" stroke-width="1.2" stroke-opacity="0.35"/>
        <path d="M -27 -17 H 27 V 17 H 12 V 4 H -12 V 17 H -27 Z" fill="#fef3c7" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M -27 -17 H 27 V -2 H -27 Z" fill="#f59e0b" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
        <line x1="-25" y1="-9.5" x2="25" y2="-9.5" stroke="#fef3c7" stroke-width="2" stroke-linecap="round"/>
        <rect x="-26" y="-3" width="13" height="19" fill="#d97706" stroke="${INK}" stroke-width="1.5"/>
        <line x1="-19.5" y1="-2" x2="-19.5" y2="15" stroke="#fde68a" stroke-width="1.4"/>
        <rect x="13" y="-3" width="13" height="19" fill="#d97706" stroke="${INK}" stroke-width="1.5"/>
        <line x1="19.5" y1="-2" x2="19.5" y2="15" stroke="#fde68a" stroke-width="1.4"/>
        <circle cx="0" cy="-9.5" r="5.5" fill="#fffdf8" stroke="${INK}" stroke-width="1.7"/>
        <circle cx="0" cy="-9.5" r="2.2" fill="#f59e0b" stroke="${INK}" stroke-width="1.2"/>
        <circle cx="0" cy="10.5" r="1.6" fill="#ef4444" stroke="${INK}" stroke-width="1"/>
        <line x1="0" y1="10.5" x2="5" y2="10.5" stroke="#ef4444" stroke-width="1.4"/>`;
    },

    hospital() {
      // Cross-shaped white medical campus with bold red cross & helipad
      return `
        <path d="M -11 -21 H 11 V -10 H 29 V 10 H 11 V 21 H -11 V 10 H -29 V -10 H -11 Z" transform="translate(2.8,3.2)" fill="${SH}"/>
        <path d="M -11 -21 H 11 V -10 H 29 V 10 H 11 V 21 H -11 V 10 H -29 V -10 H -11 Z" fill="#f8fafc" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
        <rect x="-25" y="-6" width="14" height="12" rx="2" fill="#e2e8f0" stroke="${INK}" stroke-width="1.2"/>
        <circle cx="20" cy="0" r="6.5" fill="#cbd5e1" stroke="${INK}" stroke-width="1.3"/>
        <text x="20" y="0.5" dominant-baseline="central" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="8" fill="#1e293b">H</text>
        <rect x="-3.5" y="-12" width="7" height="24" rx="1.2" fill="#ef4444" stroke="${INK}" stroke-width="1.2"/>
        <rect x="-10" y="-3.5" width="20" height="7" rx="1.2" fill="#ef4444"/>
        <rect x="-3.5" y="-12" width="7" height="24" rx="1.2" fill="#ef4444"/>
        <rect x="-10" y="-3.5" width="20" height="7" rx="1.2" fill="none" stroke="${INK}" stroke-width="1.2"/>
        <rect x="-7" y="16" width="14" height="5" fill="#38bdf8" stroke="${INK}" stroke-width="1.2"/>`;
    },

    police() {
      // Stepped civic station with patrol apron & star badge dome
      return `
        <path d="M -25 -15 H 25 V 17 H -25 Z" transform="translate(2.6,3)" fill="${SH}"/>
        <rect x="-25" y="9" width="50" height="10" rx="2" fill="#cbd5e1" stroke="${INK}" stroke-width="1.4"/>
        <line x1="-15" y1="11" x2="-15" y2="18" stroke="#f8fafc" stroke-width="1.5"/>
        <line x1="15" y1="11" x2="15" y2="18" stroke="#f8fafc" stroke-width="1.5"/>
        <rect x="-25" y="-17" width="50" height="27" rx="4" fill="#1d4ed8" stroke="${INK}" stroke-width="2.2"/>
        <rect x="-21" y="-13" width="42" height="19" rx="3" fill="#60a5fa" stroke="${INK}" stroke-width="1.5"/>
        <path d="M -21 -3.5 H 21" stroke="#eff6ff" stroke-width="1.5" stroke-opacity="0.7"/>
        <circle cx="0" cy="-3.5" r="7" fill="#1e3a8a" stroke="${INK}" stroke-width="1.7"/>
        <polygon points="0,-8.5 1.8,-5 5.6,-4.5 2.8,-1.8 3.5,2 0,0.2 -3.5,2 -2.8,-1.8 -5.6,-4.5 -1.8,-5" fill="#facc15" stroke="${INK}" stroke-width="0.9"/>
        <rect x="-9" y="8" width="18" height="4" rx="1" fill="#f8fafc" stroke="${INK}" stroke-width="1.2"/>`;
    },

    fire() {
      // Wide bay building with twin garage doors & corner hose tower
      return `
        <path d="M -27 -17 H 27 V 17 H -27 Z" transform="translate(2.6,3)" fill="${SH}"/>
        <rect x="-27" y="10" width="54" height="9" rx="2" fill="#94a3b8" stroke="${INK}" stroke-width="1.4"/>
        <rect x="-27" y="-18" width="54" height="29" rx="4" fill="#dc2626" stroke="${INK}" stroke-width="2.2"/>
        <line x1="-25" y1="-3.5" x2="14" y2="-3.5" stroke="#fecaca" stroke-width="2" stroke-opacity="0.8"/>
        <rect x="-22" y="7" width="14" height="8" rx="1.5" fill="#f8fafc" stroke="${INK}" stroke-width="1.5"/>
        <line x1="-21" y1="10" x2="-9" y2="10" stroke="#ef4444" stroke-width="1.5"/>
        <rect x="-4" y="7" width="14" height="8" rx="1.5" fill="#f8fafc" stroke="${INK}" stroke-width="1.5"/>
        <line x1="-3" y1="10" x2="9" y2="10" stroke="#ef4444" stroke-width="1.5"/>
        <rect x="13" y="-19" width="15" height="17" rx="3" fill="#991b1b" stroke="${INK}" stroke-width="2"/>
        <circle cx="20.5" cy="-10.5" r="3.8" fill="#fef08a" stroke="${INK}" stroke-width="1.2"/>
        <rect x="-19" y="-12" width="18" height="5" rx="1.5" fill="#facc15" stroke="${INK}" stroke-width="1.2"/>`;
    },

    library() {
      // Classical arched-skylight civic building with front steps
      return `
        <path d="M -25 -17 H 25 V 17 H -25 Z" transform="translate(2.6,3)" fill="${SH}"/>
        <rect x="-25" y="-16" width="50" height="32" rx="4" fill="#ede9fe" stroke="${INK}" stroke-width="2.2"/>
        <rect x="-14" y="13" width="28" height="5" fill="#cbd5e1" stroke="${INK}" stroke-width="1.4"/>
        <line x1="-10" y1="13" x2="-10" y2="18" stroke="${INK}" stroke-width="1"/>
        <line x1="0" y1="13" x2="0" y2="18" stroke="${INK}" stroke-width="1"/>
        <line x1="10" y1="13" x2="10" y2="18" stroke="${INK}" stroke-width="1"/>
        <path d="M -23 -14 H 23 V 11 H -23 Z" fill="#7c3aed" stroke="${INK}" stroke-width="1.6"/>
        <path d="M -22 -13 L 22 10 M -22 10 L 22 -13" stroke="#5b21b6" stroke-width="1.3" stroke-opacity="0.5"/>
        <rect x="-14" y="-9" width="28" height="15" rx="7" fill="#bae6fd" stroke="${INK}" stroke-width="1.7"/>
        <line x1="0" y1="-8.5" x2="0" y2="5.5" stroke="#fff" stroke-width="1.8"/>
        <line x1="-12" y1="-1.5" x2="12" y2="-1.5" stroke="#1e293b" stroke-width="1.1"/>`;
    },

    townhall() {
      // Grand symmetrical civic hall with octagonal clock dome & twin lawns
      return `
        <path d="M -30 -18 H 30 V 18 H -30 Z" transform="translate(2.8,3.2)" fill="${SH}"/>
        <rect x="-30" y="-15" width="60" height="30" rx="4" fill="#fef3c7" stroke="${INK}" stroke-width="2.2"/>
        <rect x="-30" y="-15" width="60" height="22" rx="3" fill="#d97706" stroke="${INK}" stroke-width="1.8"/>
        <rect x="-26" y="-12" width="14" height="16" rx="2" fill="#f59e0b" stroke="${INK}" stroke-width="1.3"/>
        <rect x="12" y="-12" width="14" height="16" rx="2" fill="#f59e0b" stroke="${INK}" stroke-width="1.3"/>
        <rect x="-15" y="7" width="30" height="10" fill="#e2e8f0" stroke="${INK}" stroke-width="1.5"/>
        <line x1="-15" y1="10.5" x2="15" y2="10.5" stroke="${INK}" stroke-width="1"/>
        <line x1="-15" y1="14" x2="15" y2="14" stroke="${INK}" stroke-width="1"/>
        <polygon points="0,-17 10,-12 10,-1 0,4 -10,-1 -10,-12" fill="#fde68a" stroke="${INK}" stroke-width="1.8"/>
        <circle cx="0" cy="-6.5" r="6" fill="#fffdf8" stroke="${INK}" stroke-width="1.6"/>
        <circle cx="0" cy="-6.5" r="2.2" fill="#b45309" stroke="${INK}" stroke-width="1"/>
        ${treeDot(-23, 12, 4.2, '#22c55e')}
        ${treeDot(23, 12, 4.2, '#22c55e')}`;
    },

    postoffice() {
      // Cozy gabled blue roof office with envelope badge & red postbox
      return `
        <path d="M -23 -16 H 23 V 16 H -23 Z" transform="translate(2.5,2.8)" fill="${SH}"/>
        <rect x="-23" y="-15" width="46" height="29" rx="4" fill="#f0f9ff" stroke="${INK}" stroke-width="2.1"/>
        <rect x="-23" y="-15" width="46" height="21" rx="3" fill="#0284c7" stroke="${INK}" stroke-width="1.7"/>
        <line x1="-21" y1="-4.5" x2="21" y2="-4.5" stroke="#bae6fd" stroke-width="2"/>
        <rect x="-8" y="-10" width="16" height="11" rx="1.5" fill="#fffdf8" stroke="${INK}" stroke-width="1.5"/>
        <path d="M -8 -9 L 0 -3 L 8 -9" fill="none" stroke="#ef4444" stroke-width="1.6" stroke-linejoin="round"/>
        <circle cx="16" cy="11" r="3.5" fill="#ef4444" stroke="${INK}" stroke-width="1.3"/>`;
    },

    busstop() {
      // Compact roadside shelter canopy with glass bay & painted road strip
      return `
        <rect x="-17" y="4" width="34" height="8" rx="2" fill="#fde047" stroke="${INK}" stroke-width="1.5"/>
        <rect x="-15" y="-10" width="30" height="14" rx="5" transform="translate(2,2.4)" fill="${SH}"/>
        <rect x="-15" y="-10" width="30" height="14" rx="5" fill="#0284c7" stroke="${INK}" stroke-width="2"/>
        <rect x="-12" y="-7" width="24" height="8" rx="3" fill="#bae6fd" stroke="#fff" stroke-width="1.2"/>
        <line x1="-8" y1="6" x2="8" y2="6" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
        <circle cx="12" cy="-7" r="2.6" fill="#facc15" stroke="${INK}" stroke-width="1.1"/>`;
    },

    station() {
      // Historic long railway terminal parallel to track with clock gable
      return `
        <rect x="-38" y="-15" width="76" height="30" rx="4" transform="translate(2.8,3)" fill="${SH}"/>
        <rect x="-38" y="8" width="76" height="8" rx="1.5" fill="#d6d3d1" stroke="${INK}" stroke-width="1.5"/>
        <line x1="-35" y1="12" x2="35" y2="12" stroke="#f59e0b" stroke-width="1.6" stroke-dasharray="4 4"/>
        <rect x="-36" y="-15" width="72" height="24" rx="4" fill="#0284c7" stroke="${INK}" stroke-width="2.2"/>
        <line x1="-34" y1="-3" x2="34" y2="-3" stroke="#e0f2fe" stroke-width="2.1"/>
        <rect x="-12" y="-17" width="24" height="28" rx="4" fill="#fef08a" stroke="${INK}" stroke-width="2"/>
        <polygon points="-12,-3 0,-14 12,-3" fill="#0369a1" stroke="${INK}" stroke-width="1.6"/>
        <circle cx="0" cy="3" r="4.5" fill="#fffdf8" stroke="${INK}" stroke-width="1.5"/>
        <path d="M 0 3 V 0.5 M 0 3 L 2.2 3.5" stroke="${INK}" stroke-width="1.2" stroke-linecap="round"/>`;
    },

    /* ---------- SHOPS & FOOD ---------- */
    supermarket() {
      // Big-box corrugated store with skylights & striped front parking
      return `
        <rect x="-30" y="-20" width="60" height="40" rx="4" transform="translate(2.8,3.2)" fill="${SH}"/>
        <rect x="-30" y="9" width="60" height="12" rx="2" fill="#94a3b8" stroke="${INK}" stroke-width="1.4"/>
        <line x1="-18" y1="11" x2="-18" y2="20" stroke="#f8fafc" stroke-width="1.4"/>
        <line x1="-6" y1="11" x2="-6" y2="20" stroke="#f8fafc" stroke-width="1.4"/>
        <line x1="6" y1="11" x2="6" y2="20" stroke="#f8fafc" stroke-width="1.4"/>
        <line x1="18" y1="11" x2="18" y2="20" stroke="#f8fafc" stroke-width="1.4"/>
        <rect x="-30" y="-20" width="60" height="30" rx="4" fill="#f0fdf4" stroke="${INK}" stroke-width="2.2"/>
        <rect x="-27" y="-17" width="54" height="24" rx="2.5" fill="#16a34a" stroke="${INK}" stroke-width="1.6"/>
        <line x1="-16" y1="-16" x2="-16" y2="6" stroke="#15803d" stroke-width="1.6"/>
        <line x1="-5" y1="-16" x2="-5" y2="6" stroke="#15803d" stroke-width="1.6"/>
        <line x1="6" y1="-16" x2="6" y2="6" stroke="#15803d" stroke-width="1.6"/>
        <line x1="17" y1="-16" x2="17" y2="6" stroke="#15803d" stroke-width="1.6"/>
        <rect x="-22" y="-12" width="12" height="12" rx="2" fill="#bbf7d0" stroke="${INK}" stroke-width="1.2"/>
        <rect x="8" y="-12" width="12" height="12" rx="2" fill="#bbf7d0" stroke="${INK}" stroke-width="1.2"/>
        <rect x="-10" y="6" width="20" height="5" rx="1.5" fill="#facc15" stroke="${INK}" stroke-width="1.3"/>`;
    },

    bakery() {
      // Warm brick shop with scalloped striped awning & oven chimney
      return `
        <rect x="-22" y="-16" width="44" height="32" rx="5" transform="translate(2.5,2.8)" fill="${SH}"/>
        <rect x="-22" y="-16" width="44" height="28" rx="4" fill="#c2410c" stroke="${INK}" stroke-width="2.2"/>
        <line x1="-20" y1="-3" x2="20" y2="-3" stroke="#fdba74" stroke-width="2"/>
        <circle cx="-12" cy="-10" r="4" fill="#475569" stroke="${INK}" stroke-width="1.4"/>
        <circle cx="-12" cy="-10" r="1.7" fill="#1e293b"/>
        <path d="M 4 -8 A 6 5 0 0 1 16 -8 A 4 4 0 0 1 4 -8 Z" fill="#fef3c7" stroke="${INK}" stroke-width="1.3"/>
        ${awningStripes(-20, 9, 40, 8, 6, '#f97316', '#fff7ed')}`;
    },

    cafe() {
      // Corner bistro with striped awning & outdoor patio umbrellas
      return `
        <rect x="-24" y="-15" width="48" height="31" rx="4" transform="translate(2.4,2.8)" fill="${SH}"/>
        <rect x="-24" y="-15" width="48" height="31" rx="4" fill="#e7e5e4" stroke="${INK}" stroke-width="1.7"/>
        <rect x="-24" y="-15" width="30" height="22" rx="3" fill="#78350f" stroke="${INK}" stroke-width="2.1"/>
        <line x1="-22" y1="-4" x2="4" y2="-4" stroke="#d6d3d1" stroke-width="1.8"/>
        ${awningStripes(-23, 5, 28, 7, 5, '#b45309', '#fef3c7')}
        ${umbrella(15, -5, 6.2, '#ef4444', '#fffdf8')}
        ${umbrella(15, 8, 5.5, '#22c55e', '#fffdf8')}`;
    },

    restaurant() {
      // Gabled wine-red bistro with patio pergola & twin umbrellas
      return `
        <rect x="-26" y="-18" width="52" height="36" rx="4" transform="translate(2.5,2.8)" fill="${SH}"/>
        <rect x="-26" y="-18" width="52" height="36" rx="4" fill="#fef2f2" stroke="${INK}" stroke-width="1.8"/>
        <rect x="-26" y="-18" width="34" height="28" rx="3" fill="#be123c" stroke="${INK}" stroke-width="2.2"/>
        <line x1="-24" y1="-4" x2="6" y2="-4" stroke="#fecdd3" stroke-width="2"/>
        <circle cx="-9" cy="-4" r="5" fill="#fffdf8" stroke="${INK}" stroke-width="1.3"/>
        <circle cx="-9" cy="-4" r="2.2" fill="#fda4af"/>
        ${awningStripes(-24, 7, 30, 7, 5, '#e11d48', '#fff1f2')}
        ${umbrella(17, -7, 6.5, '#f59e0b', '#fffdf8')}
        ${umbrella(17, 7, 6.5, '#f59e0b', '#fffdf8')}`;
    },

    pharmacy() {
      // Crisp teal shop with bold green cross parapet
      return `
        <rect x="-22" y="-16" width="44" height="32" rx="4" transform="translate(2.5,2.8)" fill="${SH}"/>
        <rect x="-22" y="-16" width="44" height="29" rx="4" fill="#0f766e" stroke="${INK}" stroke-width="2.2"/>
        <rect x="-18" y="-12" width="36" height="21" rx="2.5" fill="#99f6e4" stroke="${INK}" stroke-width="1.4"/>
        <rect x="-3" y="-9.5" width="6" height="16" rx="1" fill="#16a34a" stroke="${INK}" stroke-width="1"/>
        <rect x="-8" y="-4.5" width="16" height="6" rx="1" fill="#16a34a"/>
        <rect x="-3" y="-9.5" width="6" height="16" rx="1" fill="#16a34a"/>
        ${awningStripes(-19, 9, 38, 6.5, 6, '#14b8a6', '#f0fdfa')}`;
    },

    bookshop() {
      // Narrow cozy gable storefront with skylights & book awning
      return `
        <rect x="-21" y="-16" width="42" height="32" rx="4" transform="translate(2.4,2.8)" fill="${SH}"/>
        <rect x="-21" y="-16" width="42" height="28" rx="4" fill="#5b21b6" stroke="${INK}" stroke-width="2.2"/>
        <line x1="-19" y1="-2" x2="19" y2="-2" stroke="#ddd6fe" stroke-width="2"/>
        <rect x="-13" y="-11" width="11" height="14" rx="1.5" fill="#f59e0b" stroke="${INK}" stroke-width="1.3"/>
        <rect x="2" y="-11" width="11" height="14" rx="1.5" fill="#38bdf8" stroke="${INK}" stroke-width="1.3"/>
        ${awningStripes(-19, 9, 38, 6.5, 6, '#7c3aed', '#f5f3ff')}`;
    },

    toyshop() {
      // Playful circus-striped pink & cream tent roof with pennant corner
      return `
        <rect x="-22" y="-16" width="44" height="32" rx="6" transform="translate(2.5,2.8)" fill="${SH}"/>
        <rect x="-22" y="-16" width="44" height="28" rx="6" fill="#ec4899" stroke="${INK}" stroke-width="2.2"/>
        <path d="M -22 -12 L 0 -2 L -22 8 Z" fill="#fdf2f8" stroke="${INK}" stroke-width="1"/>
        <path d="M 22 -12 L 0 -2 L 22 8 Z" fill="#fdf2f8" stroke="${INK}" stroke-width="1"/>
        <circle cx="0" cy="-2" r="7" fill="#facc15" stroke="${INK}" stroke-width="1.6"/>
        <circle cx="0" cy="-2" r="2.6" fill="#db2777"/>
        ${awningStripes(-20, 9, 40, 7, 6, '#f472b6', '#fef08a')}`;
    },

    bank() {
      // Neoclassical stone vault building with columned portico & steps
      return `
        <rect x="-26" y="-18" width="52" height="36" rx="3" transform="translate(2.6,3)" fill="${SH}"/>
        <rect x="-26" y="-18" width="52" height="31" rx="3" fill="#475569" stroke="${INK}" stroke-width="2.2"/>
        <rect x="-22" y="-14" width="44" height="23" rx="2" fill="#cbd5e1" stroke="${INK}" stroke-width="1.5"/>
        <line x1="-22" y1="-2.5" x2="22" y2="-2.5" stroke="#334155" stroke-width="1.5"/>
        <circle cx="0" cy="-2.5" r="7" fill="#facc15" stroke="${INK}" stroke-width="1.6"/>
        <text x="0" y="-2" dominant-baseline="central" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="9" fill="#1e293b">$</text>
        <rect x="-20" y="11" width="40" height="7" fill="#f1f5f9" stroke="${INK}" stroke-width="1.6"/>
        <circle cx="-14" cy="14.5" r="2.2" fill="#e2e8f0" stroke="${INK}" stroke-width="1.1"/>
        <circle cx="-5" cy="14.5" r="2.2" fill="#e2e8f0" stroke="${INK}" stroke-width="1.1"/>
        <circle cx="5" cy="14.5" r="2.2" fill="#e2e8f0" stroke="${INK}" stroke-width="1.1"/>
        <circle cx="14" cy="14.5" r="2.2" fill="#e2e8f0" stroke="${INK}" stroke-width="1.1"/>`;
    },

    gasstation() {
      // Concrete forecourt, red/yellow canopy over twin fuel islands & kiosk
      return `
        <rect x="-27" y="-17" width="54" height="34" rx="4" fill="#cbd5e1" stroke="${INK}" stroke-width="2"/>
        <rect x="-22" y="4" width="16" height="5" rx="1.5" fill="#475569" stroke="${INK}" stroke-width="1"/>
        <rect x="0" y="4" width="16" height="5" rx="1.5" fill="#475569" stroke="${INK}" stroke-width="1"/>
        <rect x="-24" y="-10" width="38" height="20" rx="3" transform="translate(2.4,2.8)" fill="${SH}"/>
        <rect x="-24" y="-10" width="38" height="20" rx="3" fill="#dc2626" stroke="${INK}" stroke-width="2.1"/>
        <rect x="-21" y="-7" width="32" height="14" rx="2" fill="#fef08a" stroke="${INK}" stroke-width="1.3"/>
        <rect x="-15" y="-3" width="6" height="6" rx="1" fill="#ef4444" stroke="${INK}" stroke-width="1"/>
        <rect x="-1" y="-3" width="6" height="6" rx="1" fill="#ef4444" stroke="${INK}" stroke-width="1"/>
        <rect x="16" y="-14" width="10" height="18" rx="2" fill="#f8fafc" stroke="${INK}" stroke-width="1.7"/>
        <rect x="16" y="-14" width="10" height="5" rx="1" fill="#0284c7" stroke="${INK}" stroke-width="1.2"/>`;
    },

    market() {
      // Open cobblestone plaza with 4 colorful striped market stalls
      return `
        <rect x="-29" y="-21" width="58" height="42" rx="6" transform="translate(2.5,2.8)" fill="${SH}"/>
        <rect x="-29" y="-21" width="58" height="42" rx="6" fill="#fef3c7" stroke="${INK}" stroke-width="2.1"/>
        <path d="M -25 0 H 25 M 0 -17 V 17" stroke="#d6d3d1" stroke-width="6"/>
        <g transform="translate(-14,-10)">${awningStripes(-10, -7, 20, 14, 4, '#ef4444', '#fffdf8')}</g>
        <g transform="translate(14,-10)">${awningStripes(-10, -7, 20, 14, 4, '#3b82f6', '#fffdf8')}</g>
        <g transform="translate(-14,10)">${awningStripes(-10, -7, 20, 14, 4, '#22c55e', '#fffdf8')}</g>
        <g transform="translate(14,10)">${awningStripes(-10, -7, 20, 14, 4, '#f59e0b', '#fffdf8')}</g>
        <circle cx="0" cy="0" r="5" fill="#fb923c" stroke="${INK}" stroke-width="1.5"/>`;
    },

    icecream() {
      // Pastel parlor with scalloped pink awning & swirly cone roof sign
      return `
        <rect x="-21" y="-16" width="42" height="32" rx="8" transform="translate(2.4,2.8)" fill="${SH}"/>
        <rect x="-21" y="-16" width="42" height="28" rx="8" fill="#fbcfe8" stroke="${INK}" stroke-width="2.2"/>
        <circle cx="0" cy="-4" r="8.5" fill="#f472b6" stroke="${INK}" stroke-width="1.7"/>
        <circle cx="0" cy="-4" r="5.5" fill="#fff1f2" stroke="${INK}" stroke-width="1.2"/>
        <circle cx="0" cy="-4" r="2.5" fill="#ef4444"/>
        ${awningStripes(-19, 9, 38, 7, 6, '#ec4899', '#fffdf8')}`;
    },

    /* ---------- FUN & CULTURE ---------- */
    park() {
      // Organic curved lawn with winding pebble paths, mini pond & tree cluster
      return `
        <path d="M -30 -18 C -18 -27, 22 -26, 32 -12 C 38 4, 30 22, 14 25 C -8 28, -28 22, -33 6 C -37 -6, -34 -14, -30 -18 Z" transform="translate(2.5,3)" fill="${SH}"/>
        <path d="M -30 -18 C -18 -27, 22 -26, 32 -12 C 38 4, 30 22, 14 25 C -8 28, -28 22, -33 6 C -37 -6, -34 -14, -30 -18 Z" fill="#86efac" stroke="${INK}" stroke-width="2.2"/>
        <path d="M -29 2 Q -4 -6, 30 -2 M 0 -22 Q 4 0, -2 24" fill="none" stroke="#fde68a" stroke-width="6.5" stroke-linecap="round"/>
        <path d="M -29 2 Q -4 -6, 30 -2 M 0 -22 Q 4 0, -2 24" fill="none" stroke="#e9d8a6" stroke-width="4" stroke-linecap="round"/>
        <ellipse cx="15" cy="11" rx="8.5" ry="5.5" fill="#38bdf8" stroke="${INK}" stroke-width="1.4"/>
        ${treeDot(-19, -11, 8, '#16a34a')}
        ${treeDot(-15, 13, 6.5, '#22c55e')}
        ${treeDot(17, -12, 7.5, '#16a34a')}
        ${treeDot(6, -15, 5, '#4ade80')}
        <circle cx="-8" cy="3" r="1.8" fill="#f472b6"/>
        <circle cx="-2" cy="11" r="1.8" fill="#facc15"/>`;
    },

    cinema() {
      // Art-deco stepped dark blue theatre with glowing marquee canopy
      return `
        <rect x="-28" y="-19" width="56" height="36" rx="4" transform="translate(2.6,3)" fill="${SH}"/>
        <rect x="-28" y="-19" width="56" height="31" rx="4" fill="#1e3a8a" stroke="${INK}" stroke-width="2.2"/>
        <rect x="-22" y="-14" width="44" height="21" rx="3" fill="#3b82f6" stroke="${INK}" stroke-width="1.6"/>
        <rect x="-15" y="-9" width="30" height="11" rx="2" fill="#0f172a" stroke="#facc15" stroke-width="1.5"/>
        <polygon points="-3,-6.5 -3, -0.5 4,-3.5" fill="#facc15"/>
        <rect x="-21" y="9" width="42" height="9" rx="4" fill="#fef08a" stroke="${INK}" stroke-width="1.8"/>
        <circle cx="-14" cy="13.5" r="1.6" fill="#ef4444"/>
        <circle cx="-7" cy="13.5" r="1.6" fill="#ef4444"/>
        <circle cx="0" cy="13.5" r="1.6" fill="#ef4444"/>
        <circle cx="7" cy="13.5" r="1.6" fill="#ef4444"/>
        <circle cx="14" cy="13.5" r="1.6" fill="#ef4444"/>`;
    },

    museum() {
      // Classical gallery wings framing a gleaming glass pyramid skylight
      return `
        <rect x="-29" y="-19" width="58" height="38" rx="3" transform="translate(2.8,3)" fill="${SH}"/>
        <rect x="-29" y="-19" width="58" height="38" rx="3" fill="#e7e5e4" stroke="${INK}" stroke-width="2.2"/>
        <rect x="-29" y="-19" width="58" height="11" fill="#78716c" stroke="${INK}" stroke-width="1.7"/>
        <rect x="-29" y="-8" width="13" height="27" fill="#a8a29e" stroke="${INK}" stroke-width="1.6"/>
        <rect x="16" y="-8" width="13" height="27" fill="#a8a29e" stroke="${INK}" stroke-width="1.6"/>
        <polygon points="0,-6 12,6 0,18 -12,6" fill="#38bdf8" stroke="${INK}" stroke-width="1.7"/>
        <polygon points="0,-6 12,6 0,6" fill="#bae6fd"/>
        <line x1="-12" y1="6" x2="12" y2="6" stroke="${INK}" stroke-width="1.1"/>
        <line x1="0" y1="-6" x2="0" y2="18" stroke="${INK}" stroke-width="1.1"/>`;
    },

    pool() {
      // Tiled pool deck with swimming lanes, diving board & beach umbrella
      return `
        <rect x="-30" y="-21" width="60" height="42" rx="6" transform="translate(2.5,2.8)" fill="${SH}"/>
        <rect x="-30" y="-21" width="60" height="42" rx="6" fill="#fef3c7" stroke="${INK}" stroke-width="2.1"/>
        <rect x="-22" y="-14" width="38" height="28" rx="4" fill="#38bdf8" stroke="${INK}" stroke-width="1.8"/>
        <line x1="-20" y1="-5" x2="14" y2="-5" stroke="#e0f2fe" stroke-width="1.5" stroke-dasharray="4 3"/>
        <line x1="-20" y1="4" x2="14" y2="4" stroke="#e0f2fe" stroke-width="1.5" stroke-dasharray="4 3"/>
        <rect x="-26" y="-2" width="10" height="4" rx="1" fill="#f97316" stroke="${INK}" stroke-width="1.2"/>
        ${umbrella(22, -10, 5.5, '#f43f5e', '#fffdf8')}
        ${umbrella(22, 10, 5.5, '#3b82f6', '#fffdf8')}`;
    },

    stadium() {
      // Lush soccer pitch with white field markings, center circle & bleachers
      return `
        <rect x="-34" y="-23" width="68" height="46" rx="6" transform="translate(2.5,3)" fill="${SH}"/>
        <rect x="-34" y="-23" width="68" height="46" rx="6" fill="#94a3b8" stroke="${INK}" stroke-width="2.2"/>
        <rect x="-30" y="-17" width="60" height="34" rx="2" fill="#22c55e" stroke="#ffffff" stroke-width="1.7"/>
        <rect x="-20" y="-17" width="10" height="34" fill="#16a34a" fill-opacity="0.4"/>
        <rect x="0" y="-17" width="10" height="34" fill="#16a34a" fill-opacity="0.4"/>
        <rect x="20" y="-17" width="10" height="34" fill="#16a34a" fill-opacity="0.4"/>
        <line x1="0" y1="-17" x2="0" y2="17" stroke="#ffffff" stroke-width="1.6"/>
        <circle cx="0" cy="0" r="6" fill="none" stroke="#ffffff" stroke-width="1.6"/>
        <rect x="-30" y="-8" width="8" height="16" fill="none" stroke="#ffffff" stroke-width="1.4"/>
        <rect x="22" y="-8" width="8" height="16" fill="none" stroke="#ffffff" stroke-width="1.4"/>
        <rect x="-18" y="-22" width="36" height="3.5" rx="1" fill="#ef4444" stroke="${INK}" stroke-width="0.9"/>
        <rect x="-18" y="18.5" width="36" height="3.5" rx="1" fill="#3b82f6" stroke="${INK}" stroke-width="0.9"/>`;
    },

    hotel() {
      // Multi-wing tower with rooftop pool terrace & entrance canopy
      return `
        <path d="M -26 -20 H 26 V 12 H 12 V 20 H -12 V 12 H -26 Z" transform="translate(2.8,3.2)" fill="${SH}"/>
        <path d="M -26 -20 H 26 V 12 H 12 V 20 H -12 V 12 H -26 Z" fill="#fecaca" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
        <rect x="-24" y="-18" width="48" height="26" rx="3" fill="#b91c1c" stroke="${INK}" stroke-width="1.7"/>
        <rect x="-18" y="-13" width="18" height="13" rx="2" fill="#38bdf8" stroke="${INK}" stroke-width="1.4"/>
        <rect x="6" y="-13" width="13" height="13" rx="2" fill="#fca5a5" stroke="${INK}" stroke-width="1.3"/>
        <rect x="-9" y="10" width="18" height="9" rx="2" fill="#facc15" stroke="${INK}" stroke-width="1.4"/>
        ${treeDot(-20, 15, 3.8, '#16a34a')}
        ${treeDot(20, 15, 3.8, '#16a34a')}`;
    },

    zoo() {
      // Organic fenced safari enclosure with dirt trail, pond & foliage
      return `
        <path d="M -27 -16 C -10 -24, 18 -23, 29 -10 C 33 6, 26 20, 6 22 C -14 23, -29 15, -30 -1 Z" transform="translate(2.4,2.8)" fill="${SH}"/>
        <path d="M -27 -16 C -10 -24, 18 -23, 29 -10 C 33 6, 26 20, 6 22 C -14 23, -29 15, -30 -1 Z" fill="#bef264" stroke="#78350f" stroke-width="2.6" stroke-dasharray="6 3"/>
        <ellipse cx="-8" cy="-4" rx="11" ry="7" fill="#fde68a" stroke="#d97706" stroke-width="1.2"/>
        <ellipse cx="14" cy="6" rx="9" ry="6" fill="#38bdf8" stroke="${INK}" stroke-width="1.4"/>
        ${treeDot(-18, 9, 6, '#65a30d', '#a3e635')}
        ${treeDot(15, -10, 6.5, '#4d7c0f', '#a3e635')}
        <text x="-8" y="-3" dominant-baseline="central" text-anchor="middle" font-size="11">🦁</text>`;
    },

    fountain() {
      // Octagonal stone plaza with radiating paving & sparkling tiered fountain
      return `
        <polygon points="-10,-24 10,-24 24,-10 24,10 10,24 -10,24 -24,10 -24,-10" transform="translate(2.4,2.8)" fill="${SH}"/>
        <polygon points="-10,-24 10,-24 24,-10 24,10 10,24 -10,24 -24,10 -24,-10" fill="#e2e8f0" stroke="${INK}" stroke-width="2.1"/>
        <line x1="-22" y1="0" x2="22" y2="0" stroke="#94a3b8" stroke-width="1.6"/>
        <line x1="0" y1="-22" x2="0" y2="22" stroke="#94a3b8" stroke-width="1.6"/>
        <circle cx="0" cy="0" r="14" fill="#0284c7" stroke="${INK}" stroke-width="1.9"/>
        <circle cx="0" cy="0" r="10" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.3" stroke-dasharray="4 3"/>
        <circle cx="0" cy="0" r="4.8" fill="#f8fafc" stroke="${INK}" stroke-width="1.4"/>
        <circle cx="0" cy="0" r="1.8" fill="#38bdf8"/>`;
    },

    ferris() {
      // Iconic circular carnival wheel with spokes, gondolas & plaza pad
      const gondolas = [];
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const gx = Math.cos(a) * 19;
        const gy = Math.sin(a) * 19;
        const cols = ['#ef4444', '#facc15', '#3b82f6', '#22c55e'];
        gondolas.push(`<line x1="0" y1="0" x2="${gx.toFixed(1)}" y2="${gy.toFixed(1)}" stroke="${INK}" stroke-width="1.2"/>`);
        gondolas.push(`<circle cx="${gx.toFixed(1)}" cy="${gy.toFixed(1)}" r="3.8" fill="${cols[i % 4]}" stroke="${INK}" stroke-width="1.3"/>`);
      }
      return `
        <circle cx="2" cy="3" r="24" fill="${SH}"/>
        <circle cx="0" cy="0" r="23" fill="#fef9c3" stroke="${INK}" stroke-width="1.8"/>
        <circle cx="0" cy="0" r="19" fill="none" stroke="#e11d48" stroke-width="3.2"/>
        <circle cx="0" cy="0" r="19" fill="none" stroke="${INK}" stroke-width="1.2"/>
        ${gondolas.join('')}
        <circle cx="0" cy="0" r="5" fill="#fde047" stroke="${INK}" stroke-width="1.8"/>`;
    },

    /* ---------- HOMES & NATURE ---------- */
    house(b) {
      const v = hashVariant(b.id) % 3;
      const roof = b.roof || '#ef4444';
      if (v === 1) {
        // L-shaped cottage with patio hedge
        return `
          <path d="M -17 -14 H 17 V 4 H 3 V 15 H -17 Z" transform="translate(2.2,2.6)" fill="${SH}"/>
          <path d="M -17 -14 H 17 V 4 H 3 V 15 H -17 Z" fill="${roof}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
          <path d="M -14 -5 H 14 M -7 -12 V 12" stroke="rgba(255,255,255,0.65)" stroke-width="1.8" stroke-linecap="round"/>
          <circle cx="10" cy="10" r="4.2" fill="#4ade80" stroke="${INK}" stroke-width="1.3"/>`;
      }
      if (v === 2) {
        // Hip-roof bungalow with chimney & front path
        return `
          <rect x="-17" y="-14" width="34" height="28" rx="3" transform="translate(2.2,2.6)" fill="${SH}"/>
          <rect x="-17" y="-14" width="34" height="28" rx="3" fill="${roof}" stroke="${INK}" stroke-width="2"/>
          <line x1="-16" y1="-13" x2="-7" y2="0" stroke="${INK}" stroke-width="1.2" stroke-opacity="0.5"/>
          <line x1="-16" y1="13" x2="-7" y2="0" stroke="${INK}" stroke-width="1.2" stroke-opacity="0.5"/>
          <line x1="16" y1="-13" x2="7" y2="0" stroke="${INK}" stroke-width="1.2" stroke-opacity="0.5"/>
          <line x1="16" y1="13" x2="7" y2="0" stroke="${INK}" stroke-width="1.2" stroke-opacity="0.5"/>
          <line x1="-7" y1="0" x2="7" y2="0" stroke="#fffdf8" stroke-width="2.2" stroke-linecap="round"/>
          <rect x="6" y="-9" width="4.5" height="4.5" fill="#94a3b8" stroke="${INK}" stroke-width="1.2"/>`;
      }
      // Classic gabled cottage with ridge & chimney
      return `
        <rect x="-18" y="-13" width="36" height="26" rx="3" transform="translate(2.2,2.6)" fill="${SH}"/>
        <rect x="-18" y="-13" width="36" height="26" rx="3" fill="${roof}" stroke="${INK}" stroke-width="2"/>
        <rect x="-18" y="0" width="36" height="13" rx="2" fill="rgba(0,0,0,0.12)"/>
        <line x1="-17" y1="0" x2="17" y2="0" stroke="#fffdf8" stroke-width="2.2" stroke-linecap="round"/>
        <rect x="-11" y="-9" width="5" height="5" fill="#e2e8f0" stroke="${INK}" stroke-width="1.2"/>`;
    },

    apartment() {
      // Stepped flat-roof block with balconies, penthouse & skylight
      return `
        <rect x="-23" y="-19" width="46" height="38" rx="4" transform="translate(2.8,3.2)" fill="${SH}"/>
        <rect x="-23" y="-19" width="46" height="38" rx="4" fill="#475569" stroke="${INK}" stroke-width="2.2"/>
        <rect x="-19" y="-15" width="38" height="27" rx="2.5" fill="#94a3b8" stroke="${INK}" stroke-width="1.4"/>
        <rect x="-14" y="-10" width="16" height="15" rx="2" fill="#cbd5e1" stroke="${INK}" stroke-width="1.5"/>
        <rect x="-10" y="-6" width="8" height="7" rx="1" fill="#bae6fd" stroke="${INK}" stroke-width="1.1"/>
        <rect x="6" y="-11" width="9" height="9" rx="1.5" fill="#e2e8f0" stroke="${INK}" stroke-width="1.2"/>
        <circle cx="10.5" cy="-6.5" r="2.6" fill="#64748b"/>
        <rect x="-19" y="13" width="11" height="4" rx="1" fill="#f8fafc" stroke="${INK}" stroke-width="1"/>
        <rect x="-5" y="13" width="11" height="4" rx="1" fill="#f8fafc" stroke="${INK}" stroke-width="1"/>
        <rect x="9" y="13" width="11" height="4" rx="1" fill="#f8fafc" stroke="${INK}" stroke-width="1"/>`;
    },

    farm() {
      // Furrowed golden crop rows + red X-braced barn + cylindrical silo
      return `
        <rect x="-29" y="-21" width="58" height="42" rx="6" transform="translate(2.5,2.8)" fill="${SH}"/>
        <rect x="-29" y="-21" width="58" height="42" rx="6" fill="#fde047" stroke="${INK}" stroke-width="2"/>
        <line x1="2" y1="-17" x2="25" y2="-17" stroke="#ca8a04" stroke-width="3" stroke-linecap="round"/>
        <line x1="2" y1="-9" x2="25" y2="-9" stroke="#ca8a04" stroke-width="3" stroke-linecap="round"/>
        <line x1="2" y1="-1" x2="25" y2="-1" stroke="#ca8a04" stroke-width="3" stroke-linecap="round"/>
        <line x1="2" y1="7" x2="25" y2="7" stroke="#ca8a04" stroke-width="3" stroke-linecap="round"/>
        <line x1="2" y1="15" x2="25" y2="15" stroke="#ca8a04" stroke-width="3" stroke-linecap="round"/>
        <rect x="-25" y="-14" width="22" height="28" rx="2.5" fill="#dc2626" stroke="${INK}" stroke-width="2"/>
        <line x1="-14" y1="-13" x2="-14" y2="13" stroke="#fffdf8" stroke-width="2"/>
        <path d="M -23 -12 L -5 12 M -5 -12 L -23 12" stroke="#fca5a5" stroke-width="1.2"/>
        <circle cx="-14" cy="-16" r="6" fill="#e2e8f0" stroke="${INK}" stroke-width="1.7"/>
        <circle cx="-14" cy="-16" r="2.2" fill="#94a3b8"/>`;
    },

    windmill() {
      // Round stone tower with 4 angled wooden lattice windmill sails
      return `
        <circle cx="2" cy="2.8" r="14" fill="${SH}"/>
        <circle cx="0" cy="0" r="11" fill="#f5f5f4" stroke="${INK}" stroke-width="2"/>
        <circle cx="0" cy="0" r="6.5" fill="#d97706" stroke="${INK}" stroke-width="1.6"/>
        <g transform="rotate(28)">
          <rect x="-2.4" y="-21" width="4.8" height="42" rx="1.5" fill="#fef3c7" stroke="${INK}" stroke-width="1.4"/>
          <rect x="-21" y="-2.4" width="42" height="4.8" rx="1.5" fill="#fef3c7" stroke="${INK}" stroke-width="1.4"/>
          <circle cx="0" cy="0" r="3.4" fill="#92400e" stroke="${INK}" stroke-width="1.3"/>
        </g>`;
    },

    pond() {
      // Organic kidney-shaped duck pond with sandy bank, lily pads & duck
      return `
        <path d="M -23 -10 C -18 -21, 8 -20, 22 -10 C 30 0, 24 18, 6 19 C -14 21, -30 8, -23 -10 Z" fill="#e9d8a6" stroke="${INK}" stroke-width="1.9"/>
        <path d="M -18 -8 C -14 -16, 6 -15, 17 -7 C 23 1, 18 13, 4 14 C -11 15, -24 6, -18 -8 Z" fill="#38bdf8" stroke="#0284c7" stroke-width="1.8"/>
        <ellipse cx="-6" cy="-2" rx="7" ry="4" fill="none" stroke="#bae6fd" stroke-width="1.3"/>
        <circle cx="9" cy="-4" r="3.5" fill="#22c55e" stroke="${INK}" stroke-width="1"/>
        <circle cx="5" cy="7" r="3" fill="#4ade80" stroke="${INK}" stroke-width="1"/>
        <text x="-7" y="1" dominant-baseline="central" text-anchor="middle" font-size="10">🦆</text>`;
    },

    forest() {
      // Natural cluster of layered pine & round trees (no boxy card!)
      return `
        <ellipse cx="0" cy="2" rx="26" ry="18" fill="#86efac" fill-opacity="0.7" stroke="#16a34a" stroke-width="1.5" stroke-dasharray="4 3"/>
        ${treeDot(-14, -7, 9, '#15803d', '#4ade80')}
        ${treeDot(6, -10, 8, '#16a34a', '#86efac')}
        ${treeDot(15, 4, 8.5, '#15803d', '#4ade80')}
        ${treeDot(-5, 9, 8.5, '#16a34a', '#86efac')}
        <polygon points="-20,14 -11,-4 -2,14" fill="#14532d" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
        <polygon points="0,6 8,-10 16,6" fill="#166534" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`;
    },

    garden() {
      // Parterre flower beds with gravel cross path & vibrant flower dots
      return `
        <rect x="-24" y="-17" width="48" height="34" rx="8" fill="#fde68a" stroke="${INK}" stroke-width="2"/>
        <rect x="-20" y="-13" width="17" height="10" rx="3" fill="#86efac" stroke="${INK}" stroke-width="1.3"/>
        <rect x="3" y="-13" width="17" height="10" rx="3" fill="#86efac" stroke="${INK}" stroke-width="1.3"/>
        <rect x="-20" y="3" width="17" height="10" rx="3" fill="#86efac" stroke="${INK}" stroke-width="1.3"/>
        <rect x="3" y="3" width="17" height="10" rx="3" fill="#86efac" stroke="${INK}" stroke-width="1.3"/>
        <circle cx="-15" cy="-8" r="2.2" fill="#ec4899"/>
        <circle cx="-8" cy="-8" r="2.2" fill="#facc15"/>
        <circle cx="8" cy="-8" r="2.2" fill="#a855f7"/>
        <circle cx="15" cy="-8" r="2.2" fill="#f97316"/>
        <circle cx="-15" cy="8" r="2.2" fill="#f97316"/>
        <circle cx="-8" cy="8" r="2.2" fill="#ec4899"/>
        <circle cx="8" cy="8" r="2.2" fill="#facc15"/>
        <circle cx="15" cy="8" r="2.2" fill="#f43f5e"/>
        <circle cx="0" cy="0" r="3" fill="#38bdf8" stroke="${INK}" stroke-width="1.2"/>`;
    },

    parking() {
      // Asphalt lot with stall lines, tiny parked cars & blue P badge
      return `
        <rect x="-26" y="-17" width="52" height="34" rx="4" fill="#475569" stroke="${INK}" stroke-width="2.1"/>
        <line x1="-15" y1="-15" x2="-15" y2="-2" stroke="#f8fafc" stroke-width="1.4"/>
        <line x1="-4" y1="-15" x2="-4" y2="-2" stroke="#f8fafc" stroke-width="1.4"/>
        <line x1="7" y1="-15" x2="7" y2="-2" stroke="#f8fafc" stroke-width="1.4"/>
        <line x1="18" y1="-15" x2="18" y2="-2" stroke="#f8fafc" stroke-width="1.4"/>
        <line x1="-15" y1="2" x2="-15" y2="15" stroke="#f8fafc" stroke-width="1.4"/>
        <line x1="-4" y1="2" x2="-4" y2="15" stroke="#f8fafc" stroke-width="1.4"/>
        <line x1="7" y1="2" x2="7" y2="15" stroke="#f8fafc" stroke-width="1.4"/>
        <rect x="-22" y="-13" width="5.5" height="9.5" rx="1.8" fill="#ef4444" stroke="${INK}" stroke-width="1"/>
        <rect x="-1" y="-13" width="5.5" height="9.5" rx="1.8" fill="#38bdf8" stroke="${INK}" stroke-width="1"/>
        <rect x="-12" y="4" width="5.5" height="9.5" rx="1.8" fill="#facc15" stroke="${INK}" stroke-width="1"/>
        <rect x="11" y="4" width="12" height="11" rx="2.5" fill="#2563eb" stroke="#fff" stroke-width="1.3"/>
        <text x="17" y="9.8" dominant-baseline="central" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="8.5" fill="#fff">P</text>`;
    }
  };

  function renderFallback(b) {
    const hw = b.w / 2;
    const hh = b.h / 2;
    return `
      <rect x="${-hw + 2.5}" y="${-hh + 3}" width="${b.w}" height="${b.h}" rx="7" fill="${SH}"/>
      <rect x="${-hw}" y="${-hh}" width="${b.w}" height="${b.h}" rx="7" fill="${b.color}" stroke="${INK}" stroke-width="2.2"/>
      <rect x="${-hw + 3}" y="${-hh + 3}" width="${b.w - 6}" height="${b.h * 0.4}" rx="4" fill="${b.roof}" stroke="${INK}" stroke-width="1.4"/>
      <text x="0" y="${(b.h * 0.14).toFixed(1)}" dominant-baseline="central" text-anchor="middle" font-size="16">${b.icon || '📍'}</text>`;
  }

  function renderBuilding(b, isSelected) {
    const renderer = SHAPE_RENDERERS[b.type];
    const body = renderer ? renderer(b) : renderFallback(b);
    const hw = b.w / 2 + 5;
    const hh = b.h / 2 + 5;
    const selRing = isSelected
      ? `<rect x="${(-hw).toFixed(1)}" y="${(-hh).toFixed(1)}" width="${(hw * 2).toFixed(1)}" height="${(hh * 2).toFixed(1)}" rx="12" fill="rgba(59,130,246,0.16)" stroke="#3b82f6" stroke-width="3" stroke-dasharray="6 4"/>`
      : '';
    return selRing + body;
  }

  global.TownMapShapes = { renderBuilding };
})(window);
