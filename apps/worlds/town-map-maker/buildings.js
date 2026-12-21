/* ==========================================================================
   KLASSKIT TOWN MAP GENERATOR — REALISTIC ARCHITECTURAL SVG ASSETS
   Layered top-down / 2.5D illustrated silhouettes for all 36 catalog
   places plus Train Station, with directional sun lighting, roof textures,
   rooftop mechanical details, shadows, foliage clusters & custom vector art.
   ========================================================================== */
(function (global) {
  'use strict';

  const INK = '#1e293b';
  const SH_SOFT = 'rgba(15,23,42,0.16)';
  const SH_CORE = 'rgba(15,23,42,0.24)';

  function hashVariant(str) {
    let h = 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return Math.abs(h);
  }

  function softRectShadow(x, y, w, h, rx = 4) {
    return `<rect x="${(x + 3.4).toFixed(1)}" y="${(y + 4.4).toFixed(1)}" width="${w}" height="${h}" rx="${rx}" fill="${SH_SOFT}"/>` +
      `<rect x="${(x + 1.8).toFixed(1)}" y="${(y + 2.4).toFixed(1)}" width="${w}" height="${h}" rx="${rx}" fill="${SH_CORE}"/>`;
  }

  function softPathShadow(d) {
    return `<path d="${d}" transform="translate(3.6,4.6)" fill="${SH_SOFT}"/>` +
      `<path d="${d}" transform="translate(1.8,2.5)" fill="${SH_CORE}"/>`;
  }

  function awningStripes(x, y, w, h, count, c1, c2) {
    const sw = w / count;
    let out = '';
    for (let i = 0; i < count; i++) {
      out += `<rect x="${(x + i * sw).toFixed(1)}" y="${y}" width="${(sw + 0.1).toFixed(1)}" height="${h}" fill="${i % 2 === 0 ? c1 : c2}"/>`;
    }
    return `<rect x="${(x + 0.8).toFixed(1)}" y="${(y + 1.6).toFixed(1)}" width="${w}" height="${h}" rx="1.5" fill="rgba(15,23,42,0.22)"/>` +
      `<g>${out}</g>` +
      `<rect x="${x}" y="${y}" width="${w}" height="${(h * 0.35).toFixed(1)}" fill="rgba(255,255,255,0.22)"/>` +
      `<rect x="${x}" y="${(y + h * 0.72).toFixed(1)}" width="${w}" height="${(h * 0.28).toFixed(1)}" fill="rgba(15,23,42,0.12)"/>` +
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.6" fill="none" stroke="${INK}" stroke-width="1.3"/>`;
  }

  function shingleRows(x, y, w, h, count, color = 'rgba(15,23,42,0.16)') {
    const step = h / (count + 1);
    let out = '';
    for (let i = 1; i <= count; i++) {
      const yy = (y + i * step).toFixed(1);
      out += `<line x1="${x}" y1="${yy}" x2="${x + w}" y2="${yy}" stroke="${color}" stroke-width="0.9"/>`;
    }
    return out;
  }

  function hvacUnit(x, y, w = 8, h = 6) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const r = Math.min(w, h) * 0.36;
    return `<rect x="${(x + 1).toFixed(1)}" y="${(y + 1.2).toFixed(1)}" width="${w}" height="${h}" rx="1" fill="rgba(15,23,42,0.25)"/>` +
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1" fill="#e2e8f0" stroke="${INK}" stroke-width="0.9"/>` +
      `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="#334155" stroke="#64748b" stroke-width="0.7"/>` +
      `<line x1="${(cx - r * 0.7).toFixed(1)}" y1="${cy.toFixed(1)}" x2="${(cx + r * 0.7).toFixed(1)}" y2="${cy.toFixed(1)}" stroke="#94a3b8" stroke-width="0.6"/>` +
      `<line x1="${cx.toFixed(1)}" y1="${(cy - r * 0.7).toFixed(1)}" x2="${cx.toFixed(1)}" y2="${(cy + r * 0.7).toFixed(1)}" stroke="#94a3b8" stroke-width="0.6"/>`;
  }

  function skylight(x, y, w, h, rx = 1.5) {
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="#0284c7" stroke="${INK}" stroke-width="1"/>` +
      `<rect x="${(x + 0.8).toFixed(1)}" y="${(y + 0.8).toFixed(1)}" width="${(w - 1.6).toFixed(1)}" height="${(h - 1.6).toFixed(1)}" rx="${Math.max(0.5, rx - 0.5)}" fill="url(#kkGlass)"/>` +
      `<line x1="${(x + w * 0.18).toFixed(1)}" y1="${(y + h - 1).toFixed(1)}" x2="${(x + w * 0.45).toFixed(1)}" y2="${(y + 1).toFixed(1)}" stroke="rgba(255,255,255,0.65)" stroke-width="1.1"/>` +
      `<line x1="${(x + w * 0.42).toFixed(1)}" y1="${(y + h - 1).toFixed(1)}" x2="${(x + w * 0.62).toFixed(1)}" y2="${(y + 1).toFixed(1)}" stroke="rgba(255,255,255,0.35)" stroke-width="0.8"/>`;
  }

  function chimney(x, y, s = 5) {
    return `<rect x="${(x + 1.1).toFixed(1)}" y="${(y + 1.3).toFixed(1)}" width="${s}" height="${s}" rx="0.8" fill="rgba(15,23,42,0.28)"/>` +
      `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="0.8" fill="#b45309" stroke="${INK}" stroke-width="1"/>` +
      `<rect x="${(x + 1).toFixed(1)}" y="${(y + 1).toFixed(1)}" width="${(s - 2).toFixed(1)}" height="${(s - 2).toFixed(1)}" rx="0.4" fill="#334155"/>` +
      `<circle cx="${(x + s / 2).toFixed(1)}" cy="${(y + s / 2).toFixed(1)}" r="${(s * 0.22).toFixed(1)}" fill="#0f172a"/>`;
  }

  function parkedCar(x, y, rot, color) {
    return `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${rot})">
      <rect x="-3.1" y="-5.2" width="6.2" height="10.4" rx="2" fill="rgba(15,23,42,0.26)" transform="translate(0.7,0.9)"/>
      <rect x="-3.1" y="-5.4" width="6.2" height="10.8" rx="2" fill="${color}" stroke="${INK}" stroke-width="0.9"/>
      <rect x="-2.2" y="-3.2" width="4.4" height="2.4" rx="0.7" fill="#0f172a"/>
      <rect x="-2.1" y="1.4" width="4.2" height="1.8" rx="0.6" fill="#1e293b"/>
      <rect x="-2.1" y="-1.1" width="4.2" height="2.8" rx="0.8" fill="rgba(255,255,255,0.28)"/>
      <circle cx="-1.8" cy="-5.1" r="0.6" fill="#fef08a"/>
      <circle cx="1.8" cy="-5.1" r="0.6" fill="#fef08a"/>
    </g>`;
  }

  function treeDot(x, y, r, fill = '#22c55e', hi = '#86efac') {
    const deep = fill === '#16a34a' || fill === '#15803d' ? '#14532d' : '#15803d';
    return `<g>
      <ellipse cx="${(x + r * 0.26).toFixed(1)}" cy="${(y + r * 0.34).toFixed(1)}" rx="${(r * 1.05).toFixed(1)}" ry="${(r * 0.92).toFixed(1)}" fill="rgba(15,23,42,0.2)"/>
      <circle cx="${(x + r * 0.24).toFixed(1)}" cy="${(y + r * 0.2).toFixed(1)}" r="${(r * 0.72).toFixed(1)}" fill="${deep}" stroke="${INK}" stroke-width="1"/>
      <circle cx="${(x - r * 0.22).toFixed(1)}" cy="${(y + r * 0.14).toFixed(1)}" r="${(r * 0.68).toFixed(1)}" fill="${fill}" stroke="${INK}" stroke-width="1"/>
      <circle cx="${(x + r * 0.04).toFixed(1)}" cy="${(y - r * 0.22).toFixed(1)}" r="${(r * 0.68).toFixed(1)}" fill="${fill}" stroke="${INK}" stroke-width="1"/>
      <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r * 0.66).toFixed(1)}" fill="${fill}"/>
      <circle cx="${(x - r * 0.24).toFixed(1)}" cy="${(y - r * 0.26).toFixed(1)}" r="${(r * 0.38).toFixed(1)}" fill="${hi}" fill-opacity="0.88"/>
    </g>`;
  }

  function pineTop(x, y, r, dark = '#14532d', mid = '#15803d', hi = '#4ade80') {
    const pts = [];
    const spikes = 7;
    for (let i = 0; i < spikes * 2; i++) {
      const a = (i * Math.PI) / spikes - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.52;
      pts.push(`${(x + Math.cos(a) * rad).toFixed(1)},${(y + Math.sin(a) * rad).toFixed(1)}`);
    }
    const inner = [];
    for (let i = 0; i < spikes * 2; i++) {
      const a = (i * Math.PI) / spikes - Math.PI / 2 + 0.22;
      const rad = i % 2 === 0 ? r * 0.66 : r * 0.34;
      inner.push(`${(x + Math.cos(a) * rad).toFixed(1)},${(y + Math.sin(a) * rad).toFixed(1)}`);
    }
    return `<g>
      <circle cx="${(x + 2).toFixed(1)}" cy="${(y + 2.6).toFixed(1)}" r="${(r * 0.85).toFixed(1)}" fill="rgba(15,23,42,0.2)"/>
      <polygon points="${pts.join(' ')}" fill="${dark}" stroke="${INK}" stroke-width="1.1" stroke-linejoin="round"/>
      <polygon points="${inner.join(' ')}" fill="${mid}"/>
      <circle cx="${(x - r * 0.14).toFixed(1)}" cy="${(y - r * 0.14).toFixed(1)}" r="${(r * 0.24).toFixed(1)}" fill="${hi}"/>
    </g>`;
  }

  function umbrella(x, y, r, c1, c2) {
    return `<g>
      <circle cx="${(x + 1.5).toFixed(1)}" cy="${(y + 2).toFixed(1)}" r="${r}" fill="rgba(15,23,42,0.22)"/>
      <circle cx="${x}" cy="${y}" r="${r}" fill="${c1}" stroke="${INK}" stroke-width="1.1"/>
      <path d="M ${x} ${y - r} A ${r} ${r} 0 0 1 ${(x + r * 0.71).toFixed(1)} ${(y - r * 0.71).toFixed(1)} L ${x} ${y} Z" fill="${c2}"/>
      <path d="M ${x + r} ${y} A ${r} ${r} 0 0 1 ${(x + r * 0.71).toFixed(1)} ${(y + r * 0.71).toFixed(1)} L ${x} ${y} Z" fill="${c2}"/>
      <path d="M ${x} ${y + r} A ${r} ${r} 0 0 1 ${(x - r * 0.71).toFixed(1)} ${(y + r * 0.71).toFixed(1)} L ${x} ${y} Z" fill="${c2}"/>
      <path d="M ${x - r} ${y} A ${r} ${r} 0 0 1 ${(x - r * 0.71).toFixed(1)} ${(y - r * 0.71).toFixed(1)} L ${x} ${y} Z" fill="${c2}"/>
      <circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${INK}" stroke-width="1.1"/>
      <circle cx="${(x - r * 0.22).toFixed(1)}" cy="${(y - r * 0.22).toFixed(1)}" r="${(r * 0.36).toFixed(1)}" fill="rgba(255,255,255,0.24)"/>
      <circle cx="${x}" cy="${y}" r="1.2" fill="#475569" stroke="${INK}" stroke-width="0.6"/>
    </g>`;
  }

  const SHAPE_RENDERERS = {
    /* ---------- CIVIC & SERVICES ---------- */
    school() {
      const p = 'M -27 -17 H 27 V 17 H 12 V 4 H -12 V 17 H -27 Z';
      return `
        ${softPathShadow(p)}
        <rect x="-12" y="3" width="24" height="14" fill="#e2e8f0" stroke="${INK}" stroke-width="1.1" stroke-opacity="0.45"/>
        <line x1="-12" y1="7.5" x2="12" y2="7.5" stroke="#94a3b8" stroke-width="0.7"/>
        <line x1="-12" y1="12" x2="12" y2="12" stroke="#94a3b8" stroke-width="0.7"/>
        <path d="${p}" fill="#fef3c7" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
        <path d="M -27 -17 H 27 V -2 H -27 Z" fill="#f59e0b" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
        <rect x="-26" y="-9.5" width="52" height="7" fill="rgba(120,53,15,0.18)"/>
        ${shingleRows(-26, -16, 52, 13, 3, 'rgba(120,53,15,0.22)')}
        <line x1="-25" y1="-9.5" x2="25" y2="-9.5" stroke="#fef3c7" stroke-width="2" stroke-linecap="round"/>
        <rect x="-26" y="-3" width="13" height="19" fill="#d97706" stroke="${INK}" stroke-width="1.4"/>
        <rect x="-19.5" y="-2" width="6" height="17" fill="rgba(120,53,15,0.18)"/>
        ${shingleRows(-25, -2, 11, 17, 4, 'rgba(120,53,15,0.2)')}
        <line x1="-19.5" y1="-2" x2="-19.5" y2="15" stroke="#fde68a" stroke-width="1.4"/>
        <rect x="13" y="-3" width="13" height="19" fill="#d97706" stroke="${INK}" stroke-width="1.4"/>
        <rect x="19.5" y="-2" width="6" height="17" fill="rgba(120,53,15,0.18)"/>
        ${shingleRows(14, -2, 11, 17, 4, 'rgba(120,53,15,0.2)')}
        <line x1="19.5" y1="-2" x2="19.5" y2="15" stroke="#fde68a" stroke-width="1.4"/>
        ${skylight(-17, -14, 7, 3.2, 0.8)}
        ${skylight(10, -14, 7, 3.2, 0.8)}
        <circle cx="1.2" cy="-8.2" r="5.5" fill="rgba(15,23,42,0.24)"/>
        <circle cx="0" cy="-9.5" r="5.5" fill="#fffdf8" stroke="${INK}" stroke-width="1.5"/>
        <circle cx="0" cy="-9.5" r="3.6" fill="#f59e0b" stroke="${INK}" stroke-width="0.9"/>
        <circle cx="-0.9" cy="-10.4" r="1.2" fill="#fef08a"/>
        <circle cx="0" cy="10.8" r="1.5" fill="#475569" stroke="${INK}" stroke-width="0.9"/>
        <line x1="0" y1="10.8" x2="6" y2="10.8" stroke="#dc2626" stroke-width="1.8" stroke-linecap="round"/>
        <line x1="0" y1="10.8" x2="5" y2="12" stroke="#f8fafc" stroke-width="0.7"/>`;
    },

    hospital() {
      const p = 'M -11 -21 H 11 V -10 H 29 V 10 H 11 V 21 H -11 V 10 H -29 V -10 H -11 Z';
      return `
        ${softPathShadow(p)}
        <path d="${p}" fill="#f8fafc" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
        <path d="M -10 -20 H 10 V -9 H 28 V 9 H 10 V 20 H -10 V 9 H -28 V -9 H -10 Z" fill="none" stroke="#cbd5e1" stroke-width="2"/>
        <rect x="-26" y="-7" width="14" height="14" rx="1.5" fill="#e2e8f0" stroke="${INK}" stroke-width="1.1"/>
        ${hvacUnit(-24.5, -5.5, 5.5, 4.8)}
        ${hvacUnit(-24.5, 0.7, 5.5, 4.8)}
        <rect x="-17.5" y="-5" width="4" height="10" rx="1" fill="#cbd5e1" stroke="#64748b" stroke-width="0.8"/>
        <circle cx="20" cy="0" r="7.4" fill="#64748b" stroke="${INK}" stroke-width="1.3"/>
        <circle cx="20" cy="0" r="6" fill="none" stroke="#facc15" stroke-width="0.9" stroke-dasharray="2.5 1.8"/>
        <text x="20" y="0.4" dominant-baseline="central" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="8" fill="#f8fafc">H</text>
        <rect x="-3.5" y="-11.5" width="7" height="23" rx="1" fill="rgba(15,23,42,0.16)" transform="translate(0.9,1)"/>
        <rect x="-9.5" y="-3.5" width="19" height="7" rx="1" fill="rgba(15,23,42,0.16)" transform="translate(0.9,1)"/>
        <rect x="-3.5" y="-11.5" width="7" height="23" rx="1" fill="#dc2626" stroke="${INK}" stroke-width="1"/>
        <rect x="-9.5" y="-3.5" width="19" height="7" rx="1" fill="#dc2626" stroke="${INK}" stroke-width="1"/>
        <rect x="-2.8" y="-10.8" width="5.6" height="21.6" rx="0.6" fill="#ef4444"/>
        <rect x="-8.8" y="-2.8" width="17.6" height="5.6" rx="0.6" fill="#ef4444"/>
        <rect x="-7.5" y="15.5" width="15" height="5" rx="1" fill="url(#kkGlass)" stroke="${INK}" stroke-width="1.1"/>
        <line x1="-2.5" y1="15.5" x2="-2.5" y2="20.5" stroke="${INK}" stroke-width="0.7"/>
        <line x1="2.5" y1="15.5" x2="2.5" y2="20.5" stroke="${INK}" stroke-width="0.7"/>
        <rect x="-6" y="-19.5" width="12" height="3.2" rx="0.8" fill="#cbd5e1" stroke="#64748b" stroke-width="0.7"/>`;
    },

    police() {
      return `
        ${softRectShadow(-25, -17, 50, 36, 4)}
        <rect x="-25" y="8" width="50" height="11" rx="2" fill="#94a3b8" stroke="${INK}" stroke-width="1.3"/>
        <line x1="-13" y1="10" x2="-13" y2="18.5" stroke="#f8fafc" stroke-width="1.2"/>
        <line x1="13" y1="10" x2="13" y2="18.5" stroke="#f8fafc" stroke-width="1.2"/>
        ${parkedCar(-19, 13.5, 0, '#1e3a8a')}
        ${parkedCar(19, 13.5, 0, '#f8fafc')}
        <rect x="-25" y="-17" width="50" height="26" rx="3.5" fill="#1e3a8a" stroke="${INK}" stroke-width="2"/>
        <rect x="-21.5" y="-13.5" width="43" height="19" rx="2.5" fill="#3b82f6" stroke="${INK}" stroke-width="1.3"/>
        <rect x="-21.5" y="-4" width="43" height="9.5" rx="1.5" fill="rgba(15,23,42,0.16)"/>
        <line x1="-21" y1="-4" x2="21" y2="-4" stroke="#eff6ff" stroke-width="1.3" stroke-opacity="0.75"/>
        ${hvacUnit(-19, -11.5, 6.5, 5)}
        ${hvacUnit(12.5, -11.5, 6.5, 5)}
        <circle cx="1.2" cy="-3" r="7.2" fill="rgba(15,23,42,0.28)"/>
        <circle cx="0" cy="-4" r="7" fill="#1e3a8a" stroke="${INK}" stroke-width="1.5"/>
        <circle cx="0" cy="-4" r="5.6" fill="#1d4ed8" stroke="#93c5fd" stroke-width="0.7"/>
        <polygon points="0,-8.6 1.7,-5.2 5.4,-4.7 2.7,-2.1 3.4,1.6 0,-0.2 -3.4,1.6 -2.7,-2.1 -5.4,-4.7 -1.7,-5.2" fill="#facc15" stroke="${INK}" stroke-width="0.8"/>
        <rect x="-9" y="6.8" width="18" height="4.2" rx="1" fill="#f8fafc" stroke="${INK}" stroke-width="1.1"/>
        <circle cx="-5.5" cy="8.9" r="1" fill="#ef4444"/>
        <circle cx="5.5" cy="8.9" r="1" fill="#3b82f6"/>`;
    },

    fire() {
      return `
        ${softRectShadow(-27, -18, 54, 37, 4)}
        <rect x="-27" y="9" width="54" height="10" rx="2" fill="#64748b" stroke="${INK}" stroke-width="1.3"/>
        <line x1="-15" y1="10" x2="-15" y2="18.5" stroke="#fde047" stroke-width="1.1" stroke-dasharray="2.5 2"/>
        <line x1="3" y1="10" x2="3" y2="18.5" stroke="#fde047" stroke-width="1.1" stroke-dasharray="2.5 2"/>
        <rect x="-27" y="-18" width="54" height="28" rx="3.5" fill="#991b1b" stroke="${INK}" stroke-width="2"/>
        <rect x="-25" y="-16" width="38" height="24" rx="2.5" fill="#dc2626" stroke="${INK}" stroke-width="1.2"/>
        <rect x="-25" y="-4" width="38" height="12" fill="rgba(15,23,42,0.16)"/>
        <line x1="-24" y1="-4" x2="12" y2="-4" stroke="#fecaca" stroke-width="1.8" stroke-opacity="0.85"/>
        ${shingleRows(-24, -15, 36, 22, 4, 'rgba(69,10,10,0.22)')}
        <rect x="-22" y="6.5" width="14" height="8" rx="1.2" fill="#f8fafc" stroke="${INK}" stroke-width="1.3"/>
        <line x1="-21" y1="9" x2="-9" y2="9" stroke="#dc2626" stroke-width="1.2"/>
        <line x1="-21" y1="11.8" x2="-9" y2="11.8" stroke="#dc2626" stroke-width="1.2"/>
        <rect x="-4" y="6.5" width="14" height="8" rx="1.2" fill="#f8fafc" stroke="${INK}" stroke-width="1.3"/>
        <line x1="-3" y1="9" x2="9" y2="9" stroke="#dc2626" stroke-width="1.2"/>
        <line x1="-3" y1="11.8" x2="9" y2="11.8" stroke="#dc2626" stroke-width="1.2"/>
        <rect x="13" y="-19" width="15" height="18" rx="2.5" fill="#7f1d1d" stroke="${INK}" stroke-width="1.8"/>
        <rect x="15" y="-17" width="11" height="14" rx="1.5" fill="#b91c1c" stroke="#450a0a" stroke-width="0.9"/>
        <circle cx="20.5" cy="-10" r="3.8" fill="#fef08a" stroke="${INK}" stroke-width="1.1"/>
        <circle cx="20.5" cy="-10" r="1.5" fill="#ef4444"/>
        ${hvacUnit(-19, -13.5, 7, 5.5)}
        ${skylight(-6, -13, 12, 4.5, 1)}`;
    },

    library() {
      return `
        ${softRectShadow(-25, -16, 50, 34, 4)}
        <rect x="-15" y="13" width="30" height="5.5" rx="1" fill="#e2e8f0" stroke="${INK}" stroke-width="1.3"/>
        <line x1="-15" y1="15.2" x2="15" y2="15.2" stroke="#94a3b8" stroke-width="0.8"/>
        <line x1="-15" y1="17" x2="15" y2="17" stroke="#94a3b8" stroke-width="0.8"/>
        <rect x="-25" y="-16" width="50" height="31" rx="3.5" fill="#ede9fe" stroke="${INK}" stroke-width="2"/>
        <rect x="-23" y="-14" width="46" height="25" rx="2.5" fill="#6d28d9" stroke="${INK}" stroke-width="1.4"/>
        <polygon points="-23,-14 23,-14 0,-1.5" fill="#7c3aed"/>
        <polygon points="-23,11 23,11 0,-1.5" fill="#5b21b6"/>
        <polygon points="-23,-14 -23,11 0,-1.5" fill="#6d28d9"/>
        <polygon points="23,-14 23,11 0,-1.5" fill="#4c1d95"/>
        <path d="M -23 -14 L 23 11 M -23 11 L 23 -14" stroke="#c4b5fd" stroke-width="1.2" stroke-opacity="0.7"/>
        ${skylight(-14, -9, 28, 15, 7)}
        <line x1="0" y1="-8.5" x2="0" y2="5.5" stroke="#f8fafc" stroke-width="1.6"/>
        <line x1="-13" y1="-1.5" x2="13" y2="-1.5" stroke="#1e293b" stroke-width="1"/>
        <circle cx="-18" cy="14" r="2.2" fill="#cbd5e1" stroke="${INK}" stroke-width="0.9"/>
        <circle cx="18" cy="14" r="2.2" fill="#cbd5e1" stroke="${INK}" stroke-width="0.9"/>`;
    },

    townhall() {
      return `
        ${softRectShadow(-30, -15, 60, 32, 4)}
        <rect x="-16" y="7" width="32" height="10.5" rx="1" fill="#e2e8f0" stroke="${INK}" stroke-width="1.4"/>
        <line x1="-16" y1="10.5" x2="16" y2="10.5" stroke="#94a3b8" stroke-width="0.9"/>
        <line x1="-16" y1="14" x2="16" y2="14" stroke="#94a3b8" stroke-width="0.9"/>
        <rect x="-30" y="-15" width="60" height="27" rx="3.5" fill="#fef3c7" stroke="${INK}" stroke-width="2"/>
        <rect x="-29" y="-14" width="58" height="21" rx="2.5" fill="#b45309" stroke="${INK}" stroke-width="1.5"/>
        <rect x="-26" y="-12" width="14" height="16" rx="1.5" fill="#d97706" stroke="${INK}" stroke-width="1.2"/>
        <rect x="12" y="-12" width="14" height="16" rx="1.5" fill="#d97706" stroke="${INK}" stroke-width="1.2"/>
        ${shingleRows(-25, -11, 12, 14, 3, 'rgba(120,53,15,0.28)')}
        ${shingleRows(13, -11, 12, 14, 3, 'rgba(120,53,15,0.28)')}
        <polygon points="1.4,-16 11.4,-11 11.4,0 1.4,5 -8.6,0 -8.6,-11" fill="rgba(15,23,42,0.26)"/>
        <polygon points="0,-17 10,-12 10,-1 0,4 -10,-1 -10,-12" fill="#f59e0b" stroke="${INK}" stroke-width="1.6"/>
        <polygon points="0,-17 10,-12 0,-6.5 -10,-12" fill="#fde68a" fill-opacity="0.65"/>
        <polygon points="0,-17 10,-12 10,-1 0,-6.5" fill="#d97706" fill-opacity="0.5"/>
        <circle cx="0" cy="-6.5" r="5.5" fill="#fffdf8" stroke="${INK}" stroke-width="1.4"/>
        <circle cx="0" cy="-6.5" r="2.2" fill="#b45309" stroke="${INK}" stroke-width="0.9"/>
        <circle cx="-0.7" cy="-7.2" r="0.8" fill="#fef08a"/>
        ${treeDot(-23, 12, 4.4, '#22c55e')}
        ${treeDot(23, 12, 4.4, '#22c55e')}`;
    },

    postoffice() {
      return `
        ${softRectShadow(-23, -15, 46, 30, 4)}
        <rect x="-23" y="-15" width="46" height="29" rx="3.5" fill="#f0f9ff" stroke="${INK}" stroke-width="2"/>
        <rect x="-22" y="-14" width="44" height="20" rx="2.5" fill="#0284c7" stroke="${INK}" stroke-width="1.5"/>
        <rect x="-22" y="-4" width="44" height="10" rx="1.5" fill="#0369a1"/>
        ${shingleRows(-21, -13, 42, 18, 4, 'rgba(12,74,110,0.3)')}
        <line x1="-21" y1="-4" x2="21" y2="-4" stroke="#bae6fd" stroke-width="1.9" stroke-linecap="round"/>
        <rect x="-8" y="-9.5" width="16" height="10.5" rx="1.2" fill="#fffdf8" stroke="${INK}" stroke-width="1.4"/>
        <path d="M -8 -9 L 0 -3 L 8 -9" fill="none" stroke="#dc2626" stroke-width="1.5" stroke-linejoin="round"/>
        <circle cx="16.5" cy="10.5" r="3.4" fill="#dc2626" stroke="${INK}" stroke-width="1.2"/>
        <rect x="14.5" y="9.8" width="4" height="1.2" rx="0.4" fill="#fffdf8"/>
        ${hvacUnit(-19, 8.2, 6, 4.5)}`;
    },

    busstop() {
      return `
        <rect x="-18" y="4" width="36" height="8.5" rx="2" fill="#fde047" stroke="${INK}" stroke-width="1.4"/>
        <line x1="-15" y1="8.2" x2="15" y2="8.2" stroke="#1e293b" stroke-width="1.5" stroke-dasharray="4 3"/>
        <rect x="-15" y="-10" width="30" height="13.5" rx="4.5" transform="translate(2.2,2.8)" fill="${SH_CORE}"/>
        <rect x="-15" y="-10" width="30" height="13.5" rx="4.5" fill="#0369a1" stroke="${INK}" stroke-width="1.8"/>
        <rect x="-12" y="-7.5" width="24" height="8.5" rx="2.5" fill="url(#kkGlass)" stroke="#e0f2fe" stroke-width="1"/>
        <line x1="-6" y1="-7.5" x2="-6" y2="1" stroke="#0369a1" stroke-width="0.9"/>
        <line x1="6" y1="-7.5" x2="6" y2="1" stroke="#0369a1" stroke-width="0.9"/>
        <rect x="-9" y="1.2" width="18" height="2.4" rx="0.8" fill="#b45309" stroke="${INK}" stroke-width="0.7"/>
        <circle cx="12.5" cy="-7" r="2.6" fill="#facc15" stroke="${INK}" stroke-width="1"/>`;
    },

    station() {
      return `
        ${softRectShadow(-38, -15, 76, 31, 4)}
        <rect x="-38" y="7.5" width="76" height="8.5" rx="1.5" fill="#d6d3d1" stroke="${INK}" stroke-width="1.4"/>
        <line x1="-35" y1="12.8" x2="35" y2="12.8" stroke="#f59e0b" stroke-width="1.7" stroke-dasharray="4 3"/>
        <rect x="-36" y="-15" width="72" height="23.5" rx="3.5" fill="#0369a1" stroke="${INK}" stroke-width="2"/>
        <rect x="-35" y="-3.5" width="70" height="11" rx="1.5" fill="#075985"/>
        ${shingleRows(-34, -14, 68, 21, 4, 'rgba(12,74,110,0.34)')}
        <line x1="-34" y1="-3.5" x2="34" y2="-3.5" stroke="#e0f2fe" stroke-width="2" stroke-linecap="round"/>
        ${skylight(-29, -11, 13, 5, 1)}
        ${skylight(16, -11, 13, 5, 1)}
        <rect x="-11.5" y="-17" width="23" height="28" rx="3" fill="#fef08a" stroke="${INK}" stroke-width="1.8"/>
        <polygon points="-11.5,-3 0,-15 11.5,-3" fill="#0284c7" stroke="${INK}" stroke-width="1.5"/>
        <polygon points="0,-15 11.5,-3 0,-3" fill="#0369a1"/>
        <circle cx="0" cy="3.5" r="4.8" fill="#fffdf8" stroke="${INK}" stroke-width="1.4"/>
        <path d="M 0 3.5 V 0.8 M 0 3.5 L 2.2 4" stroke="${INK}" stroke-width="1.2" stroke-linecap="round"/>`;
    },

    /* ---------- SHOPS & FOOD ---------- */
    supermarket() {
      return `
        ${softRectShadow(-30, -20, 60, 41, 4)}
        <rect x="-30" y="8" width="60" height="13" rx="2" fill="#64748b" stroke="${INK}" stroke-width="1.3"/>
        <line x1="-18" y1="10" x2="-18" y2="20" stroke="#f8fafc" stroke-width="1.2"/>
        <line x1="-6" y1="10" x2="-6" y2="20" stroke="#f8fafc" stroke-width="1.2"/>
        <line x1="6" y1="10" x2="6" y2="20" stroke="#f8fafc" stroke-width="1.2"/>
        <line x1="18" y1="10" x2="18" y2="20" stroke="#f8fafc" stroke-width="1.2"/>
        ${parkedCar(-24, 14.5, 0, '#ef4444')}
        ${parkedCar(0, 14.5, 0, '#38bdf8')}
        ${parkedCar(24, 14.5, 0, '#facc15')}
        <rect x="-30" y="-20" width="60" height="29" rx="3.5" fill="#e2e8f0" stroke="${INK}" stroke-width="2"/>
        <rect x="-27" y="-17" width="54" height="23" rx="2" fill="#16a34a" stroke="${INK}" stroke-width="1.4"/>
        <rect x="-27" y="-17" width="54" height="23" rx="2" fill="url(#kkRoofCorr)" opacity="0.5"/>
        ${skylight(-22, -13, 13, 11, 1.5)}
        ${skylight(8, -13, 13, 11, 1.5)}
        ${hvacUnit(-4.5, -13.5, 9, 6)}
        ${hvacUnit(-4.5, -5.5, 9, 6)}
        <rect x="-10" y="5" width="20" height="5" rx="1.2" fill="#facc15" stroke="${INK}" stroke-width="1.2"/>`;
    },

    bakery() {
      return `
        ${softRectShadow(-22, -16, 44, 33, 5)}
        <rect x="-22" y="-16" width="44" height="28" rx="3.5" fill="#c2410c" stroke="${INK}" stroke-width="2"/>
        <rect x="-22" y="-3" width="44" height="15" rx="2" fill="#9a3412"/>
        ${shingleRows(-21, -15, 42, 26, 5, 'rgba(67,20,7,0.28)')}
        <line x1="-20" y1="-3" x2="20" y2="-3" stroke="#fed7aa" stroke-width="2" stroke-linecap="round"/>
        ${chimney(-15, -12, 6)}
        <circle cx="-12" cy="-14" r="2.1" fill="#f8fafc" fill-opacity="0.55"/>
        <circle cx="-9.5" cy="-16.2" r="1.4" fill="#f8fafc" fill-opacity="0.4"/>
        <path d="M 4 -8.5 A 6 5 0 0 1 16 -8.5 A 4 4 0 0 1 4 -8.5 Z" fill="#fef3c7" stroke="${INK}" stroke-width="1.2"/>
        <path d="M 6 -10 Q 8 -8 10 -10 M 10 -10 Q 12 -8 14 -10" fill="none" stroke="#d97706" stroke-width="0.9"/>
        ${awningStripes(-20, 9, 40, 8, 6, '#f97316', '#fff7ed')}`;
    },

    cafe() {
      return `
        ${softRectShadow(-24, -15, 48, 31, 4)}
        <rect x="-24" y="-15" width="48" height="31" rx="4" fill="#d6d3d1" stroke="${INK}" stroke-width="1.7"/>
        <line x1="-24" y1="-5" x2="24" y2="-5" stroke="#a8a29e" stroke-width="0.7"/>
        <line x1="-24" y1="5" x2="24" y2="5" stroke="#a8a29e" stroke-width="0.7"/>
        <line x1="8" y1="-15" x2="8" y2="16" stroke="#a8a29e" stroke-width="0.7"/>
        <line x1="16" y1="-15" x2="16" y2="16" stroke="#a8a29e" stroke-width="0.7"/>
        <rect x="-24" y="-15" width="30" height="22" rx="3" fill="#78350f" stroke="${INK}" stroke-width="2"/>
        <rect x="-24" y="-4" width="30" height="11" rx="1.5" fill="#451a03" fill-opacity="0.45"/>
        ${shingleRows(-23, -14, 28, 20, 4, 'rgba(28,25,23,0.28)')}
        <line x1="-22" y1="-4" x2="4" y2="-4" stroke="#e7e5e4" stroke-width="1.7" stroke-linecap="round"/>
        ${hvacUnit(-20, -12, 6, 4.5)}
        ${awningStripes(-23, 5, 28, 7.2, 5, '#b45309', '#fef3c7')}
        ${umbrella(15, -5.5, 6.2, '#dc2626', '#fffdf8')}
        ${umbrella(15, 8, 5.5, '#16a34a', '#fffdf8')}`;
    },

    restaurant() {
      return `
        ${softRectShadow(-26, -18, 52, 36, 4)}
        <rect x="-26" y="-18" width="52" height="36" rx="4" fill="#e7e5e4" stroke="${INK}" stroke-width="1.8"/>
        <line x1="8" y1="-18" x2="8" y2="18" stroke="#a8a29e" stroke-width="0.8"/>
        <line x1="17" y1="-18" x2="17" y2="18" stroke="#a8a29e" stroke-width="0.8"/>
        <line x1="8" y1="0" x2="26" y2="0" stroke="#a8a29e" stroke-width="0.8"/>
        <rect x="-26" y="-18" width="34" height="28" rx="3" fill="#be123c" stroke="${INK}" stroke-width="2"/>
        <rect x="-26" y="-4" width="34" height="14" rx="1.5" fill="#881337" fill-opacity="0.4"/>
        ${shingleRows(-25, -17, 32, 26, 5, 'rgba(76,5,25,0.28)')}
        <line x1="-24" y1="-4" x2="6" y2="-4" stroke="#fecdd3" stroke-width="1.9" stroke-linecap="round"/>
        ${chimney(-21, -13, 5)}
        <circle cx="-6" cy="-4" r="5" fill="#fffdf8" stroke="${INK}" stroke-width="1.2"/>
        <circle cx="-6" cy="-4" r="2.2" fill="#fda4af"/>
        ${awningStripes(-24, 7, 30, 7.2, 5, '#e11d48', '#fff1f2')}
        ${umbrella(17, -8, 6.5, '#f59e0b', '#fffdf8')}
        ${umbrella(17, 8, 6.5, '#f59e0b', '#fffdf8')}`;
    },

    pharmacy() {
      return `
        ${softRectShadow(-22, -16, 44, 33, 4)}
        <rect x="-22" y="-16" width="44" height="29" rx="3.5" fill="#0f766e" stroke="${INK}" stroke-width="2"/>
        <rect x="-18" y="-12.5" width="36" height="21.5" rx="2.5" fill="#5eead4" stroke="${INK}" stroke-width="1.3"/>
        <rect x="-18" y="-12.5" width="36" height="10" rx="2" fill="rgba(255,255,255,0.22)"/>
        ${hvacUnit(-16.5, -10.5, 6, 4.5)}
        <rect x="-3" y="-9.5" width="6" height="16" rx="1" fill="#15803d" stroke="${INK}" stroke-width="1"/>
        <rect x="-8" y="-4.5" width="16" height="6" rx="1" fill="#15803d" stroke="${INK}" stroke-width="1"/>
        <rect x="-2.2" y="-8.8" width="4.4" height="14.6" rx="0.6" fill="#22c55e"/>
        <rect x="-7.2" y="-3.8" width="14.4" height="4.4" rx="0.6" fill="#22c55e"/>
        ${awningStripes(-19, 9, 38, 6.8, 6, '#14b8a6', '#f0fdfa')}`;
    },

    bookshop() {
      return `
        ${softRectShadow(-21, -16, 42, 33, 4)}
        <rect x="-21" y="-16" width="42" height="28" rx="3.5" fill="#5b21b6" stroke="${INK}" stroke-width="2"/>
        <rect x="-21" y="-2" width="42" height="14" rx="1.5" fill="#3b0764" fill-opacity="0.35"/>
        ${shingleRows(-20, -15, 40, 26, 5, 'rgba(30,27,75,0.32)')}
        <line x1="-19" y1="-2" x2="19" y2="-2" stroke="#ddd6fe" stroke-width="1.9" stroke-linecap="round"/>
        <rect x="-13" y="-11" width="11" height="14" rx="1.2" fill="#f59e0b" stroke="${INK}" stroke-width="1.2"/>
        <line x1="-10.5" y1="-10" x2="-10.5" y2="2" stroke="#fef3c7" stroke-width="1.2"/>
        <rect x="2" y="-11" width="11" height="14" rx="1.2" fill="#0284c7" stroke="${INK}" stroke-width="1.2"/>
        <line x1="4.5" y1="-10" x2="4.5" y2="2" stroke="#bae6fd" stroke-width="1.2"/>
        ${awningStripes(-19, 9, 38, 6.8, 6, '#7c3aed', '#f5f3ff')}`;
    },

    toyshop() {
      return `
        ${softRectShadow(-22, -16, 44, 33, 6)}
        <rect x="-22" y="-16" width="44" height="28" rx="5.5" fill="#ec4899" stroke="${INK}" stroke-width="2"/>
        <path d="M -22 -12 L 0 -2 L -22 8 Z" fill="#fdf2f8" stroke="${INK}" stroke-width="0.9"/>
        <path d="M 22 -12 L 0 -2 L 22 8 Z" fill="#fdf2f8" stroke="${INK}" stroke-width="0.9"/>
        <path d="M -10 -16 L 0 -2 L 10 -16 Z" fill="#fbcfe8" stroke="${INK}" stroke-width="0.8"/>
        <path d="M -10 12 L 0 -2 L 10 12 Z" fill="#fbcfe8" stroke="${INK}" stroke-width="0.8"/>
        <circle cx="0.8" cy="-1.2" r="6.8" fill="rgba(15,23,42,0.2)"/>
        <circle cx="0" cy="-2" r="6.8" fill="#facc15" stroke="${INK}" stroke-width="1.5"/>
        <circle cx="-1.6" cy="-3.6" r="2.2" fill="#fef9c3"/>
        <circle cx="0" cy="-2" r="2.4" fill="#db2777" stroke="${INK}" stroke-width="0.7"/>
        ${awningStripes(-20, 9, 40, 7, 6, '#f472b6', '#fef08a')}`;
    },

    bank() {
      return `
        ${softRectShadow(-26, -18, 52, 36, 3)}
        <rect x="-26" y="-18" width="52" height="31" rx="2.5" fill="#334155" stroke="${INK}" stroke-width="2"/>
        <rect x="-22" y="-14" width="44" height="23" rx="1.8" fill="#cbd5e1" stroke="${INK}" stroke-width="1.4"/>
        <rect x="-22" y="-14" width="44" height="11.5" rx="1" fill="#e2e8f0"/>
        <line x1="-22" y1="-2.5" x2="22" y2="-2.5" stroke="#475569" stroke-width="1.6"/>
        ${hvacUnit(-19, -11.5, 6.5, 4.8)}
        ${hvacUnit(12.5, -11.5, 6.5, 4.8)}
        <circle cx="0.8" cy="-1.6" r="7" fill="rgba(15,23,42,0.22)"/>
        <circle cx="0" cy="-2.5" r="7" fill="#facc15" stroke="${INK}" stroke-width="1.5"/>
        <circle cx="0" cy="-2.5" r="5.2" fill="#eab308" stroke="#fef08a" stroke-width="0.8"/>
        <text x="0" y="-2.1" dominant-baseline="central" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="8.8" fill="#1e293b">$</text>
        <rect x="-20" y="10.5" width="40" height="7.5" rx="1" fill="#f1f5f9" stroke="${INK}" stroke-width="1.5"/>
        <line x1="-20" y1="13" x2="20" y2="13" stroke="#cbd5e1" stroke-width="0.8"/>
        <circle cx="-14" cy="14.5" r="2.3" fill="#e2e8f0" stroke="${INK}" stroke-width="1"/>
        <circle cx="-5" cy="14.5" r="2.3" fill="#e2e8f0" stroke="${INK}" stroke-width="1"/>
        <circle cx="5" cy="14.5" r="2.3" fill="#e2e8f0" stroke="${INK}" stroke-width="1"/>
        <circle cx="14" cy="14.5" r="2.3" fill="#e2e8f0" stroke="${INK}" stroke-width="1"/>`;
    },

    gasstation() {
      return `
        ${softRectShadow(-27, -17, 54, 34, 4)}
        <rect x="-27" y="-17" width="54" height="34" rx="4" fill="#94a3b8" stroke="${INK}" stroke-width="1.9"/>
        <rect x="-24" y="-14" width="48" height="28" rx="2.5" fill="#cbd5e1" fill-opacity="0.5"/>
        ${parkedCar(-12, 11.5, 90, '#ef4444')}
        <rect x="-22" y="4" width="16" height="4.5" rx="1.2" fill="#475569" stroke="${INK}" stroke-width="1"/>
        <rect x="0" y="4" width="16" height="4.5" rx="1.2" fill="#475569" stroke="${INK}" stroke-width="1"/>
        <rect x="-22" y="-7.5" width="38" height="20" rx="2.5" fill="rgba(15,23,42,0.24)"/>
        <rect x="-24" y="-10" width="38" height="20" rx="2.5" fill="#dc2626" stroke="${INK}" stroke-width="2"/>
        <rect x="-21" y="-7" width="32" height="14" rx="1.5" fill="#fef08a" stroke="${INK}" stroke-width="1.2"/>
        <line x1="-21" y1="-2" x2="11" y2="-2" stroke="rgba(15,23,42,0.12)" stroke-width="1"/>
        <line x1="-21" y1="3" x2="11" y2="3" stroke="rgba(15,23,42,0.12)" stroke-width="1"/>
        <rect x="-15" y="-3" width="6" height="6" rx="1" fill="#ef4444" stroke="${INK}" stroke-width="0.9"/>
        <rect x="-1" y="-3" width="6" height="6" rx="1" fill="#ef4444" stroke="${INK}" stroke-width="0.9"/>
        <rect x="16" y="-14" width="10" height="18" rx="2" fill="#f8fafc" stroke="${INK}" stroke-width="1.5"/>
        <rect x="16" y="-14" width="10" height="4.8" rx="1" fill="#0284c7" stroke="${INK}" stroke-width="1.1"/>
        ${hvacUnit(17.5, -5, 7, 5)}`;
    },

    market() {
      return `
        ${softRectShadow(-29, -21, 58, 42, 6)}
        <rect x="-29" y="-21" width="58" height="42" rx="6" fill="#e7e5e4" stroke="${INK}" stroke-width="2"/>
        <path d="M -26 0 H 26 M 0 -18 V 18" stroke="#cbd5e1" stroke-width="6.5"/>
        <path d="M -26 0 H 26 M 0 -18 V 18" stroke="#94a3b8" stroke-width="0.9" stroke-dasharray="3 3"/>
        <g transform="translate(-14,-10.5)">${awningStripes(-10, -7, 20, 14, 4, '#dc2626', '#fffdf8')}</g>
        <g transform="translate(14,-10.5)">${awningStripes(-10, -7, 20, 14, 4, '#2563eb', '#fffdf8')}</g>
        <g transform="translate(-14,10.5)">${awningStripes(-10, -7, 20, 14, 4, '#16a34a', '#fffdf8')}</g>
        <g transform="translate(14,10.5)">${awningStripes(-10, -7, 20, 14, 4, '#d97706', '#fffdf8')}</g>
        <circle cx="0" cy="0" r="5" fill="#fb923c" stroke="${INK}" stroke-width="1.4"/>
        <circle cx="0" cy="0" r="2.2" fill="#fed7aa"/>`;
    },

    icecream() {
      return `
        ${softRectShadow(-21, -16, 42, 33, 8)}
        <rect x="-21" y="-16" width="42" height="28" rx="7.5" fill="#f9a8d4" stroke="${INK}" stroke-width="2"/>
        <rect x="-18" y="-13" width="36" height="22" rx="5.5" fill="#fce7f3" stroke="#ec4899" stroke-width="1"/>
        <circle cx="0.8" cy="-3.2" r="8.2" fill="rgba(15,23,42,0.18)"/>
        <circle cx="0" cy="-4" r="8.2" fill="#f472b6" stroke="${INK}" stroke-width="1.5"/>
        <circle cx="0" cy="-4" r="5.4" fill="#fff1f2" stroke="${INK}" stroke-width="1.1"/>
        <circle cx="-1.5" cy="-5.5" r="1.8" fill="rgba(255,255,255,0.7)"/>
        <circle cx="0" cy="-4" r="2.4" fill="#e11d48" stroke="${INK}" stroke-width="0.6"/>
        ${awningStripes(-19, 9, 38, 7, 6, '#ec4899', '#fffdf8')}`;
    },

    /* ---------- FUN & CULTURE ---------- */
    park() {
      const p = 'M -30 -18 C -18 -27, 22 -26, 32 -12 C 38 4, 30 22, 14 25 C -8 28, -28 22, -33 6 C -37 -6, -34 -14, -30 -18 Z';
      return `
        ${softPathShadow(p)}
        <path d="${p}" fill="#6ee7b7" stroke="${INK}" stroke-width="2"/>
        <path d="M -27 -15 C -16 -23, 19 -22, 28 -10 C 33 3, 26 18, 12 21 C -7 23, -24 18, -29 5 Z" fill="#86efac" fill-opacity="0.7"/>
        <path d="M -30 2 Q -4 -7, 31 -2 M 0 -23 Q 5 0, -2 24" fill="none" stroke="#d6d3d1" stroke-width="7.2" stroke-linecap="round"/>
        <path d="M -30 2 Q -4 -7, 31 -2 M 0 -23 Q 5 0, -2 24" fill="none" stroke="#fde68a" stroke-width="4.4" stroke-linecap="round"/>
        <ellipse cx="15" cy="11" rx="9" ry="6" fill="#0284c7" stroke="#0c4a6e" stroke-width="1.2"/>
        <ellipse cx="14.5" cy="10.8" rx="6.8" ry="4.2" fill="#38bdf8"/>
        <ellipse cx="13" cy="9.6" rx="3.2" ry="1.6" fill="#bae6fd" fill-opacity="0.8"/>
        <rect x="-11" y="1" width="6" height="2.4" rx="0.6" fill="#92400e" stroke="${INK}" stroke-width="0.6"/>
        ${treeDot(-19, -11, 8.2, '#15803d', '#86efac')}
        ${treeDot(-15, 13, 6.6, '#16a34a', '#86efac')}
        ${treeDot(17, -12, 7.6, '#15803d', '#86efac')}
        ${pineTop(5, -14, 6.2)}
        <circle cx="-8" cy="7" r="1.7" fill="#ec4899"/>
        <circle cx="-3" cy="12" r="1.6" fill="#facc15"/>
        <circle cx="-1" cy="7" r="1.5" fill="#f97316"/>`;
    },

    cinema() {
      return `
        ${softRectShadow(-28, -19, 56, 37, 4)}
        <rect x="-28" y="-19" width="56" height="31" rx="3.5" fill="#1e3a8a" stroke="${INK}" stroke-width="2"/>
        <rect x="-22" y="-14" width="44" height="21" rx="2.5" fill="#2563eb" stroke="${INK}" stroke-width="1.5"/>
        <rect x="-15" y="-9.5" width="30" height="12" rx="1.8" fill="#0f172a" stroke="#facc15" stroke-width="1.5"/>
        <polygon points="-3,-6.8 -3, -0.2 4.5,-3.5" fill="#facc15"/>
        ${hvacUnit(-26.5, -17, 5, 4)}
        ${hvacUnit(21.5, -17, 5, 4)}
        <rect x="-21" y="8.5" width="42" height="9.5" rx="3.5" fill="#fef08a" stroke="${INK}" stroke-width="1.7"/>
        <rect x="-19" y="10.2" width="38" height="6" rx="2" fill="#f59e0b" fill-opacity="0.35"/>
        <circle cx="-14" cy="13.2" r="1.6" fill="#ef4444" stroke="#fff" stroke-width="0.4"/>
        <circle cx="-7" cy="13.2" r="1.6" fill="#ef4444" stroke="#fff" stroke-width="0.4"/>
        <circle cx="0" cy="13.2" r="1.6" fill="#ef4444" stroke="#fff" stroke-width="0.4"/>
        <circle cx="7" cy="13.2" r="1.6" fill="#ef4444" stroke="#fff" stroke-width="0.4"/>
        <circle cx="14" cy="13.2" r="1.6" fill="#ef4444" stroke="#fff" stroke-width="0.4"/>`;
    },

    museum() {
      return `
        ${softRectShadow(-29, -19, 58, 38, 3)}
        <rect x="-29" y="-19" width="58" height="38" rx="3" fill="#e7e5e4" stroke="${INK}" stroke-width="2"/>
        <rect x="-29" y="-19" width="58" height="11" fill="#78716c" stroke="${INK}" stroke-width="1.5"/>
        <rect x="-29" y="-8" width="13" height="27" fill="#a8a29e" stroke="${INK}" stroke-width="1.4"/>
        <rect x="16" y="-8" width="13" height="27" fill="#a8a29e" stroke="${INK}" stroke-width="1.4"/>
        ${shingleRows(-27, -18, 54, 9, 2, 'rgba(41,37,36,0.25)')}
        <polygon points="0,-6 12,6 0,18 -12,6" fill="rgba(15,23,42,0.22)" transform="translate(1.5,1.8)"/>
        <polygon points="0,-6 12,6 0,18 -12,6" fill="#0284c7" stroke="${INK}" stroke-width="1.6"/>
        <polygon points="0,-6 12,6 0,6" fill="#bae6fd"/>
        <polygon points="0,-6 -12,6 0,6" fill="#38bdf8"/>
        <polygon points="0,18 12,6 0,6" fill="#0369a1"/>
        <polygon points="0,18 -12,6 0,6" fill="#0284c7"/>
        <line x1="-12" y1="6" x2="12" y2="6" stroke="${INK}" stroke-width="0.9"/>
        <line x1="0" y1="-6" x2="0" y2="18" stroke="${INK}" stroke-width="0.9"/>
        ${hvacUnit(19, -5, 6.5, 5)}`;
    },

    pool() {
      return `
        ${softRectShadow(-30, -21, 60, 42, 6)}
        <rect x="-30" y="-21" width="60" height="42" rx="6" fill="#f5f5f4" stroke="${INK}" stroke-width="2"/>
        <line x1="-30" y1="-7" x2="30" y2="-7" stroke="#d6d3d1" stroke-width="0.8"/>
        <line x1="-30" y1="7" x2="30" y2="7" stroke="#d6d3d1" stroke-width="0.8"/>
        <rect x="-22" y="-14" width="38" height="28" rx="3.5" fill="#0284c7" stroke="${INK}" stroke-width="1.7"/>
        <rect x="-20" y="-12" width="34" height="24" rx="2.5" fill="#38bdf8"/>
        <rect x="-20" y="-12" width="34" height="24" rx="2.5" fill="url(#kkGlass)" opacity="0.45"/>
        <line x1="-20" y1="-4.5" x2="14" y2="-4.5" stroke="#e0f2fe" stroke-width="1.5" stroke-dasharray="3.5 2.5"/>
        <line x1="-20" y1="4.5" x2="14" y2="4.5" stroke="#e0f2fe" stroke-width="1.5" stroke-dasharray="3.5 2.5"/>
        <rect x="-26.5" y="-2" width="11" height="4" rx="1" fill="#f97316" stroke="${INK}" stroke-width="1.1"/>
        <rect x="-26.5" y="1" width="11" height="1.5" rx="0.4" fill="rgba(15,23,42,0.22)"/>
        ${umbrella(22, -10.5, 5.6, '#e11d48', '#fffdf8')}
        ${umbrella(22, 10.5, 5.6, '#2563eb', '#fffdf8')}`;
    },

    stadium() {
      return `
        ${softRectShadow(-34, -23, 68, 46, 7)}
        <rect x="-34" y="-23" width="68" height="46" rx="7" fill="#64748b" stroke="${INK}" stroke-width="2"/>
        <rect x="-31.5" y="-20.5" width="63" height="41" rx="5" fill="#94a3b8"/>
        <rect x="-30" y="-17" width="60" height="34" rx="2" fill="#16a34a" stroke="#ffffff" stroke-width="1.6"/>
        <rect x="-20" y="-17" width="10" height="34" fill="#22c55e" fill-opacity="0.45"/>
        <rect x="0" y="-17" width="10" height="34" fill="#22c55e" fill-opacity="0.45"/>
        <rect x="20" y="-17" width="10" height="34" fill="#22c55e" fill-opacity="0.45"/>
        <line x1="0" y1="-17" x2="0" y2="17" stroke="#ffffff" stroke-width="1.4"/>
        <circle cx="0" cy="0" r="6" fill="none" stroke="#ffffff" stroke-width="1.4"/>
        <circle cx="0" cy="0" r="1.1" fill="#ffffff"/>
        <rect x="-30" y="-8" width="8" height="16" fill="none" stroke="#ffffff" stroke-width="1.3"/>
        <rect x="22" y="-8" width="8" height="16" fill="none" stroke="#ffffff" stroke-width="1.3"/>
        <rect x="-20" y="-22" width="40" height="3.8" rx="1" fill="#dc2626" stroke="${INK}" stroke-width="0.9"/>
        <rect x="-20" y="18.2" width="40" height="3.8" rx="1" fill="#2563eb" stroke="${INK}" stroke-width="0.9"/>
        <circle cx="-27" cy="-19.5" r="2" fill="#fef08a" stroke="${INK}" stroke-width="0.7"/>
        <circle cx="27" cy="-19.5" r="2" fill="#fef08a" stroke="${INK}" stroke-width="0.7"/>
        <circle cx="-27" cy="19.5" r="2" fill="#fef08a" stroke="${INK}" stroke-width="0.7"/>
        <circle cx="27" cy="19.5" r="2" fill="#fef08a" stroke="${INK}" stroke-width="0.7"/>`;
    },

    hotel() {
      const p = 'M -26 -20 H 26 V 12 H 12 V 20 H -12 V 12 H -26 Z';
      return `
        ${softPathShadow(p)}
        <path d="${p}" fill="#fecaca" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
        <rect x="-24" y="-18" width="48" height="27" rx="2.5" fill="#991b1b" stroke="${INK}" stroke-width="1.5"/>
        <rect x="-21" y="-15" width="42" height="21" rx="2" fill="#b91c1c"/>
        <rect x="-18" y="-13" width="18" height="13.5" rx="2" fill="#0284c7" stroke="${INK}" stroke-width="1.2"/>
        <rect x="-16.5" y="-11.5" width="15" height="10.5" rx="1.4" fill="#38bdf8"/>
        <rect x="-15" y="-10" width="6" height="2.2" rx="1" fill="rgba(255,255,255,0.45)"/>
        <rect x="6" y="-13" width="12" height="13" rx="1.5" fill="#fca5a5" stroke="${INK}" stroke-width="1.1"/>
        ${hvacUnit(8.5, -10.5, 7, 5)}
        <rect x="-9.5" y="10" width="19" height="9" rx="1.8" fill="#facc15" stroke="${INK}" stroke-width="1.3"/>
        <line x1="-9" y1="14.5" x2="9" y2="14.5" stroke="#ca8a04" stroke-width="0.9"/>
        ${treeDot(-20, 15, 3.8, '#16a34a')}
        ${treeDot(20, 15, 3.8, '#16a34a')}`;
    },

    zoo() {
      const p = 'M -27 -16 C -10 -24, 18 -23, 29 -10 C 33 6, 26 20, 6 22 C -14 23, -29 15, -30 -1 Z';
      return `
        ${softPathShadow(p)}
        <path d="${p}" fill="#a3e635" stroke="#78350f" stroke-width="2.4" stroke-dasharray="6 2.6"/>
        <path d="M -22 -2 Q -4 -10, 20 -2 Q 10 10, -14 11 Z" fill="none" stroke="#fde68a" stroke-width="5" stroke-linecap="round"/>
        <ellipse cx="-8" cy="-4" rx="11" ry="7.2" fill="#d97706" fill-opacity="0.26"/>
        <ellipse cx="-9" cy="-4.5" rx="9" ry="5.5" fill="#fde68a"/>
        <circle cx="-11" cy="-5" r="2.2" fill="#78716c" stroke="${INK}" stroke-width="0.8"/>
        <circle cx="-7.5" cy="-3.5" r="1.6" fill="#a8a29e" stroke="${INK}" stroke-width="0.7"/>
        <ellipse cx="14" cy="6" rx="9.5" ry="6.2" fill="#0284c7" stroke="#0c4a6e" stroke-width="1.2"/>
        <ellipse cx="13.5" cy="5.8" rx="7" ry="4.4" fill="#38bdf8"/>
        <ellipse cx="12" cy="4.4" rx="3" ry="1.4" fill="#bae6fd" fill-opacity="0.75"/>
        <rect x="-4" y="9" width="12" height="5" rx="1" fill="#b45309" stroke="${INK}" stroke-width="0.9"/>
        <line x1="-1" y1="9" x2="-1" y2="14" stroke="#78350f" stroke-width="0.7"/>
        <line x1="2" y1="9" x2="2" y2="14" stroke="#78350f" stroke-width="0.7"/>
        <line x1="5" y1="9" x2="5" y2="14" stroke="#78350f" stroke-width="0.7"/>
        ${treeDot(-19, 9.5, 6.2, '#4d7c0f', '#bef264')}
        ${treeDot(15, -10.5, 6.8, '#3f6212', '#a3e635')}
        ${treeDot(0, -14, 4.4, '#65a30d', '#bef264')}`;
    },

    fountain() {
      const oct = '-10,-24 10,-24 24,-10 24,10 10,24 -10,24 -24,10 -24,-10';
      return `
        <polygon points="${oct}" transform="translate(2.6,3.4)" fill="${SH_CORE}"/>
        <polygon points="${oct}" fill="#e2e8f0" stroke="${INK}" stroke-width="2"/>
        <line x1="-22" y1="0" x2="22" y2="0" stroke="#94a3b8" stroke-width="1.4"/>
        <line x1="0" y1="-22" x2="0" y2="22" stroke="#94a3b8" stroke-width="1.4"/>
        <line x1="-16" y1="-16" x2="16" y2="16" stroke="#cbd5e1" stroke-width="1"/>
        <line x1="16" y1="-16" x2="-16" y2="16" stroke="#cbd5e1" stroke-width="1"/>
        <circle cx="0" cy="0" r="14.5" fill="#94a3b8" stroke="${INK}" stroke-width="1.6"/>
        <circle cx="0" cy="0" r="12.2" fill="#0284c7"/>
        <circle cx="0" cy="0" r="9.4" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.1" stroke-dasharray="4 2.8"/>
        <circle cx="0" cy="0" r="5" fill="#f8fafc" stroke="${INK}" stroke-width="1.2"/>
        <circle cx="0" cy="0" r="2.1" fill="#38bdf8"/>
        <circle cx="-0.7" cy="-0.7" r="0.8" fill="#ffffff"/>`;
    },

    ferris() {
      const gondolas = [];
      const cols = ['#ef4444', '#facc15', '#3b82f6', '#22c55e'];
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        const gx = Math.cos(a) * 19;
        const gy = Math.sin(a) * 19;
        gondolas.push(`<line x1="0" y1="0" x2="${gx.toFixed(1)}" y2="${gy.toFixed(1)}" stroke="${INK}" stroke-width="0.95"/>`);
        gondolas.push(`<circle cx="${gx.toFixed(1)}" cy="${gy.toFixed(1)}" r="3.2" fill="${cols[i % 4]}" stroke="${INK}" stroke-width="1.1"/>`);
      }
      return `
        <circle cx="2.5" cy="3.5" r="24" fill="${SH_CORE}"/>
        <circle cx="0" cy="0" r="23" fill="#fef9c3" stroke="${INK}" stroke-width="1.8"/>
        <circle cx="0" cy="0" r="19" fill="none" stroke="#e11d48" stroke-width="3.2"/>
        <circle cx="0" cy="0" r="19" fill="none" stroke="${INK}" stroke-width="1.1"/>
        <circle cx="0" cy="0" r="12" fill="none" stroke="#fb7185" stroke-width="1" stroke-dasharray="3 2"/>
        ${gondolas.join('')}
        <circle cx="0" cy="0" r="5.2" fill="#fde047" stroke="${INK}" stroke-width="1.6"/>
        <circle cx="-1.3" cy="-1.3" r="1.6" fill="#fffdf8"/>`;
    },

    /* ---------- HOMES & NATURE ---------- */
    house(b) {
      const v = hashVariant(b.id) % 3;
      const roof = b.roof || '#ef4444';
      if (v === 1) {
        const p = 'M -17 -14 H 17 V 4 H 3 V 15 H -17 Z';
        return `
          ${softPathShadow(p)}
          <path d="${p}" fill="${roof}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
          <path d="M -16 -5 H 16 V 3 H 2 V 14 H -16 Z" fill="rgba(15,23,42,0.16)"/>
          ${shingleRows(-16, -13, 32, 16, 4, 'rgba(15,23,42,0.18)')}
          ${shingleRows(-16, 3, 18, 11, 3, 'rgba(15,23,42,0.18)')}
          <path d="M -14 -5 H 14 M -7 -12 V 12" stroke="rgba(255,255,255,0.72)" stroke-width="1.9" stroke-linecap="round"/>
          ${chimney(7, -11, 4.4)}
          ${treeDot(10.5, 10, 4.2, '#22c55e', '#86efac')}`;
      }
      if (v === 2) {
        return `
          ${softRectShadow(-17, -14, 34, 28, 3)}
          <rect x="-17" y="-14" width="34" height="28" rx="2.5" fill="${roof}" stroke="${INK}" stroke-width="1.8"/>
          <polygon points="-17,-14 17,-14 7,0 -7,0" fill="rgba(255,255,255,0.16)"/>
          <polygon points="-17,14 17,14 7,0 -7,0" fill="rgba(15,23,42,0.2)"/>
          <polygon points="17,-14 17,14 7,0" fill="rgba(15,23,42,0.12)"/>
          <line x1="-16" y1="-13" x2="-7" y2="0" stroke="rgba(255,255,255,0.45)" stroke-width="1.2"/>
          <line x1="-16" y1="13" x2="-7" y2="0" stroke="${INK}" stroke-width="1" stroke-opacity="0.45"/>
          <line x1="16" y1="-13" x2="7" y2="0" stroke="rgba(255,255,255,0.35)" stroke-width="1.1"/>
          <line x1="16" y1="13" x2="7" y2="0" stroke="${INK}" stroke-width="1" stroke-opacity="0.45"/>
          <line x1="-7" y1="0" x2="7" y2="0" stroke="#fffdf8" stroke-width="2.1" stroke-linecap="round"/>
          ${chimney(6, -9.5, 4.4)}`;
      }
      return `
        ${softRectShadow(-18, -13, 36, 26, 3)}
        <rect x="-18" y="-13" width="36" height="26" rx="2.5" fill="${roof}" stroke="${INK}" stroke-width="1.8"/>
        <rect x="-18" y="-13" width="36" height="13" rx="2" fill="rgba(255,255,255,0.14)"/>
        <rect x="-18" y="0" width="36" height="13" rx="2" fill="rgba(15,23,42,0.19)"/>
        ${shingleRows(-17, -12, 34, 24, 5, 'rgba(15,23,42,0.18)')}
        <line x1="-17" y1="0" x2="17" y2="0" stroke="#fffdf8" stroke-width="2.2" stroke-linecap="round"/>
        ${chimney(-11.5, -9.5, 4.6)}
        ${skylight(6, -9, 6.5, 5, 1)}`;
    },

    apartment() {
      return `
        ${softRectShadow(-23, -19, 46, 38, 4)}
        <rect x="-23" y="-19" width="46" height="38" rx="3.5" fill="#334155" stroke="${INK}" stroke-width="2"/>
        <rect x="-19" y="-15" width="38" height="27" rx="2" fill="#94a3b8" stroke="${INK}" stroke-width="1.2"/>
        <rect x="-14" y="-10" width="16" height="15" rx="1.8" fill="#cbd5e1" stroke="${INK}" stroke-width="1.3"/>
        <rect x="-13" y="-2" width="14" height="6" fill="rgba(15,23,42,0.1)"/>
        ${skylight(-10, -6.5, 8, 7.5, 1)}
        ${hvacUnit(6, -11.5, 9, 6.5)}
        ${hvacUnit(6, -2.5, 9, 6.5)}
        <rect x="-19" y="13" width="11" height="4.2" rx="1" fill="#f8fafc" stroke="${INK}" stroke-width="1"/>
        <rect x="-5" y="13" width="11" height="4.2" rx="1" fill="#f8fafc" stroke="${INK}" stroke-width="1"/>
        <rect x="9" y="13" width="11" height="4.2" rx="1" fill="#f8fafc" stroke="${INK}" stroke-width="1"/>
        <circle cx="-13.5" cy="15.1" r="1.2" fill="#22c55e"/>
        <circle cx="14.5" cy="15.1" r="1.2" fill="#f43f5e"/>`;
    },

    farm() {
      return `
        ${softRectShadow(-29, -21, 58, 42, 6)}
        <rect x="-29" y="-21" width="58" height="42" rx="5.5" fill="#fde047" stroke="${INK}" stroke-width="1.9"/>
        <line x1="2" y1="-17" x2="25" y2="-17" stroke="#ca8a04" stroke-width="3.2" stroke-linecap="round"/>
        <line x1="2" y1="-11" x2="25" y2="-11" stroke="#a16207" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="2" y1="-5" x2="25" y2="-5" stroke="#ca8a04" stroke-width="3.2" stroke-linecap="round"/>
        <line x1="2" y1="1" x2="25" y2="1" stroke="#a16207" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="2" y1="7" x2="25" y2="7" stroke="#ca8a04" stroke-width="3.2" stroke-linecap="round"/>
        <line x1="2" y1="13" x2="25" y2="13" stroke="#a16207" stroke-width="2.2" stroke-linecap="round"/>
        <rect x="-25" y="-14" width="22" height="28" rx="2" fill="rgba(15,23,42,0.22)" transform="translate(1.8,2)"/>
        <rect x="-25" y="-14" width="22" height="28" rx="2" fill="#dc2626" stroke="${INK}" stroke-width="1.9"/>
        <rect x="-14" y="-14" width="11" height="28" fill="rgba(15,23,42,0.16)"/>
        <line x1="-14" y1="-13" x2="-14" y2="13" stroke="#fffdf8" stroke-width="2"/>
        <path d="M -23 -12 L -5 12 M -5 -12 L -23 12" stroke="#fca5a5" stroke-width="1.1"/>
        <circle cx="-14" cy="-16" r="6" fill="#cbd5e1" stroke="${INK}" stroke-width="1.5"/>
        <circle cx="-15.5" cy="-17.5" r="2.2" fill="#f8fafc"/>
        <circle cx="-14" cy="-16" r="1.8" fill="#64748b"/>`;
    },

    windmill() {
      return `
        <circle cx="2.4" cy="3.2" r="14" fill="${SH_CORE}"/>
        <circle cx="0" cy="0" r="11.5" fill="#e7e5e4" stroke="${INK}" stroke-width="1.9"/>
        <circle cx="0" cy="0" r="7.5" fill="#b45309" stroke="${INK}" stroke-width="1.4"/>
        <g transform="rotate(28)">
          <rect x="-2.4" y="-21.5" width="4.8" height="43" rx="1.2" fill="#fef3c7" stroke="${INK}" stroke-width="1.3"/>
          <line x1="-2" y1="-16" x2="2" y2="-16" stroke="#b45309" stroke-width="0.9"/>
          <line x1="-2" y1="-10" x2="2" y2="-10" stroke="#b45309" stroke-width="0.9"/>
          <line x1="-2" y1="10" x2="2" y2="10" stroke="#b45309" stroke-width="0.9"/>
          <line x1="-2" y1="16" x2="2" y2="16" stroke="#b45309" stroke-width="0.9"/>
          <rect x="-21.5" y="-2.4" width="43" height="4.8" rx="1.2" fill="#fef3c7" stroke="${INK}" stroke-width="1.3"/>
          <line x1="-16" y1="-2" x2="-16" y2="2" stroke="#b45309" stroke-width="0.9"/>
          <line x1="-10" y1="-2" x2="-10" y2="2" stroke="#b45309" stroke-width="0.9"/>
          <line x1="10" y1="-2" x2="10" y2="2" stroke="#b45309" stroke-width="0.9"/>
          <line x1="16" y1="-2" x2="16" y2="2" stroke="#b45309" stroke-width="0.9"/>
          <circle cx="0" cy="0" r="3.4" fill="#78350f" stroke="${INK}" stroke-width="1.2"/>
        </g>`;
    },

    pond() {
      return `
        <path d="M -23 -10 C -18 -21, 8 -20, 22 -10 C 30 0, 24 18, 6 19 C -14 21, -30 8, -23 -10 Z" fill="#e9d8a6" stroke="${INK}" stroke-width="1.8"/>
        <path d="M -18 -8 C -14 -16, 6 -15, 17 -7 C 23 1, 18 13, 4 14 C -11 15, -24 6, -18 -8 Z" fill="#0284c7" stroke="#0369a1" stroke-width="1.5"/>
        <path d="M -14 -6 C -11 -12, 4 -11, 13 -5 C 18 1, 14 10, 3 11 C -9 12, -19 4, -14 -6 Z" fill="#38bdf8"/>
        <ellipse cx="-6" cy="-1" rx="7" ry="4" fill="none" stroke="#e0f2fe" stroke-width="1.1"/>
        <ellipse cx="-6" cy="-1" rx="4" ry="2.2" fill="none" stroke="#e0f2fe" stroke-width="0.9" stroke-opacity="0.7"/>
        <path d="M 9 -4 m -3.5 0 a 3.5 3.5 0 1 0 7 0 a 3.5 3.5 0 1 0 -7 0 M 9 -4 L 12.2 -3.2" fill="#16a34a" stroke="${INK}" stroke-width="0.8"/>
        <circle cx="4.5" cy="7.2" r="3" fill="#4ade80" stroke="${INK}" stroke-width="0.8"/>
        <circle cx="4.5" cy="7.2" r="0.9" fill="#f472b6"/>
        <g transform="translate(-7,0) rotate(-18)">
          <ellipse cx="0" cy="0" rx="3.4" ry="2" fill="#f8fafc" stroke="${INK}" stroke-width="0.7"/>
          <circle cx="2.6" cy="0" r="1.4" fill="#15803d"/>
          <polygon points="3.9,-0.5 5.3,0 3.9,0.5" fill="#f59e0b"/>
        </g>`;
    },

    forest() {
      return `
        <ellipse cx="0" cy="2" rx="26" ry="18" fill="#86efac" fill-opacity="0.65" stroke="#15803d" stroke-width="1.3" stroke-dasharray="4 3"/>
        ${treeDot(-14, -7, 8.6, '#15803d', '#4ade80')}
        ${treeDot(6, -10, 7.6, '#16a34a', '#86efac')}
        ${treeDot(15, 4, 8.2, '#15803d', '#4ade80')}
        ${pineTop(-10, 7, 8.8)}
        ${pineTop(7, 5, 7.8)}`;
    },

    garden() {
      return `
        ${softRectShadow(-24, -17, 48, 34, 8)}
        <rect x="-24" y="-17" width="48" height="34" rx="8" fill="#fde68a" stroke="${INK}" stroke-width="1.9"/>
        <rect x="-20" y="-13" width="17" height="10" rx="2.5" fill="#4ade80" stroke="#15803d" stroke-width="1.2"/>
        <rect x="3" y="-13" width="17" height="10" rx="2.5" fill="#4ade80" stroke="#15803d" stroke-width="1.2"/>
        <rect x="-20" y="3" width="17" height="10" rx="2.5" fill="#4ade80" stroke="#15803d" stroke-width="1.2"/>
        <rect x="3" y="3" width="17" height="10" rx="2.5" fill="#4ade80" stroke="#15803d" stroke-width="1.2"/>
        <circle cx="-15" cy="-8" r="2.2" fill="#ec4899" stroke="#9d174d" stroke-width="0.5"/>
        <circle cx="-8" cy="-8" r="2.2" fill="#facc15" stroke="#a16207" stroke-width="0.5"/>
        <circle cx="8" cy="-8" r="2.2" fill="#a855f7" stroke="#581c87" stroke-width="0.5"/>
        <circle cx="15" cy="-8" r="2.2" fill="#f97316" stroke="#9a3412" stroke-width="0.5"/>
        <circle cx="-15" cy="8" r="2.2" fill="#f97316" stroke="#9a3412" stroke-width="0.5"/>
        <circle cx="-8" cy="8" r="2.2" fill="#ec4899" stroke="#9d174d" stroke-width="0.5"/>
        <circle cx="8" cy="8" r="2.2" fill="#facc15" stroke="#a16207" stroke-width="0.5"/>
        <circle cx="15" cy="8" r="2.2" fill="#f43f5e" stroke="#9f1239" stroke-width="0.5"/>
        <circle cx="0" cy="0" r="3.4" fill="#0284c7" stroke="${INK}" stroke-width="1.1"/>
        <circle cx="-0.6" cy="-0.6" r="1.4" fill="#bae6fd"/>`;
    },

    parking() {
      return `
        ${softRectShadow(-26, -17, 52, 34, 4)}
        <rect x="-26" y="-17" width="52" height="34" rx="4" fill="#334155" stroke="${INK}" stroke-width="2"/>
        <rect x="-26" y="-17" width="52" height="34" rx="4" fill="url(#kkAsphalt)" opacity="0.55"/>
        <line x1="-15" y1="-15" x2="-15" y2="-2" stroke="#f8fafc" stroke-width="1.3"/>
        <line x1="-4" y1="-15" x2="-4" y2="-2" stroke="#f8fafc" stroke-width="1.3"/>
        <line x1="7" y1="-15" x2="7" y2="-2" stroke="#f8fafc" stroke-width="1.3"/>
        <line x1="18" y1="-15" x2="18" y2="-2" stroke="#f8fafc" stroke-width="1.3"/>
        <line x1="-15" y1="2" x2="-15" y2="15" stroke="#f8fafc" stroke-width="1.3"/>
        <line x1="-4" y1="2" x2="-4" y2="15" stroke="#f8fafc" stroke-width="1.3"/>
        <line x1="7" y1="2" x2="7" y2="15" stroke="#f8fafc" stroke-width="1.3"/>
        ${parkedCar(-20.5, -8.5, 0, '#ef4444')}
        ${parkedCar(1.5, -8.5, 0, '#38bdf8')}
        ${parkedCar(-9.5, 8.5, 180, '#facc15')}
        ${parkedCar(12.5, -8.5, 0, '#f8fafc')}
        <rect x="11" y="4" width="12" height="11" rx="2.2" fill="#2563eb" stroke="#fff" stroke-width="1.2"/>
        <text x="17" y="9.8" dominant-baseline="central" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="8.5" fill="#fff">P</text>`;
    }
  };

  function renderFallback(b) {
    const hw = b.w / 2;
    const hh = b.h / 2;
    return `
      ${softRectShadow(-hw, -hh, b.w, b.h, 7)}
      <rect x="${-hw}" y="${-hh}" width="${b.w}" height="${b.h}" rx="7" fill="${b.color}" stroke="${INK}" stroke-width="2"/>
      <rect x="${-hw + 3}" y="${-hh + 3}" width="${b.w - 6}" height="${b.h * 0.4}" rx="4" fill="${b.roof}" stroke="${INK}" stroke-width="1.3"/>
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
