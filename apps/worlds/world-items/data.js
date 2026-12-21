/* ==========================================================================
   WORLD ITEMS — 18 PROCEDURAL SURFACES & 200 REALISTIC VECTOR ITEMS
   KlassKit Interactive World & ESL Scene Generator
   ========================================================================== */
(function (global) {
  'use strict';

  const SVG_W = 1000;
  const SVG_H = 650;
  const STORAGE_KEY = 'klasskit_world_items_v2';
  const MODE_KEY = 'kk_world_items_mode';
  const MAX_HISTORY = 30;

  const S = 'stroke="#1a1a1a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';
  const S_THIN = 'stroke="#1a1a1a" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"';
  const S_FINE = 'stroke="#1a1a1a" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"';

  const COLOR_SWATCHES = [
    '#ff6b6b', '#4ecdc4', '#ffd166', '#5c80bc', '#9b72cf',
    '#70c1b3', '#f4a261', '#8ac926', '#ff8fab', '#e5e7eb',
  ];

  const CATEGORIES = [
    'All',
    'Stationery',
    'Food & Drink',
    'Kitchen',
    'Tech & Audio',
    'Travel & Outdoors',
    'Tools & Hardware',
    'Science & Lab',
    'Art & Craft',
    'Home & Everyday',
    'Personal Care',
    'Music & Sports',
  ];

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hashString(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  const _shadeCache = new Map();
  function shadeHex(hex, percent) {
    const key = hex + '|' + percent;
    if (_shadeCache.has(key)) return _shadeCache.get(key);
    let out = hex;
    try {
      const num = parseInt(hex.replace('#', ''), 16);
      const amt = Math.round(2.55 * percent);
      const R = Math.max(0, Math.min(255, (num >> 16) + amt));
      const G = Math.max(0, Math.min(255, ((num >> 8) & 0xff) + amt));
      const B = Math.max(0, Math.min(255, (num & 0xff) + amt));
      out = '#' + (0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1);
    } catch (_) {
      out = hex;
    }
    if (_shadeCache.size > 1024) _shadeCache.clear();
    _shadeCache.set(key, out);
    return out;
  }

  // =========================================================================
  // REALISM SVG HELPERS (highlights, rim light, AO, grain, rivets, ribs)
  // =========================================================================
  const G = {
    glint: (x, y, rx, ry, op = 0.45, rot = -28) =>
      `<ellipse class="wi-glint" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#ffffff" opacity="${op}" transform="rotate(${rot} ${x} ${y})"/>`,
    sheen: (x, y, w, h, rx = 4, op = 0.24) =>
      `<rect class="wi-glint" x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="url(#gTopSheen)" opacity="${op}"/>`,
    ao: (cx, cy, rx, ry, op = 0.16) =>
      `<ellipse class="wi-glint" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#1a1a1a" opacity="${op}"/>`,
    hi: (d, op = 0.45, sw = 2) =>
      `<path class="wi-glint" d="${d}" fill="none" stroke="#ffffff" stroke-width="${sw}" stroke-linecap="round" opacity="${op}"/>`,
    sh: (d, op = 0.22, sw = 3) =>
      `<path class="wi-glint" d="${d}" fill="none" stroke="#1a1a1a" stroke-width="${sw}" stroke-linecap="round" opacity="${op}"/>`,
    bevel: (x, y, w, h, rx = 4) =>
      `<rect class="wi-glint" x="${x + 2}" y="${y + 2}" width="${Math.max(2, w - 4)}" height="${Math.max(2, h * 0.36)}" rx="${Math.max(1, rx - 1)}" fill="#ffffff" opacity="0.22"/><rect class="wi-glint" x="${x + 2}" y="${y + h * 0.68}" width="${Math.max(2, w - 4)}" height="${Math.max(2, h * 0.3)}" rx="${Math.max(1, rx - 1)}" fill="#000000" opacity="0.14"/>`,
    rivet: (x, y, r = 2) =>
      `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#gMetal)" ${S_FINE}/><circle class="wi-glint" cx="${x - r * 0.28}" cy="${y - r * 0.28}" r="${r * 0.35}" fill="#fff" opacity="0.8"/>`,
    ribs: (x1, x2, y, h, step = 4, col = '#1a1a1a', op = 0.22) => {
      let out = '';
      for (let x = x1; x <= x2; x += step) {
        out += `<line x1="${x}" y1="${y}" x2="${x}" y2="${y + h}" stroke="${col}" stroke-width="1.1" opacity="${op}"/>`;
      }
      return out;
    },
    stitch: (d, col = '#ffffff', op = 0.62) =>
      `<path d="${d}" fill="none" stroke="${col}" stroke-width="1.25" stroke-dasharray="3 2.4" opacity="${op}"/>`,
    grain: (y1, y2, step = 8, x1 = 15, x2 = 85, col = '#7a4f28') => {
      let out = '';
      for (let y = y1; y <= y2; y += step) {
        out += `<path d="M${x1} ${y} Q50 ${y + ((y % 3) - 1) * 2.5} ${x2} ${y}" fill="none" stroke="${col}" stroke-width="1.1" opacity="0.32"/>`;
      }
      return out;
    },
    labelBand: (x, y, w, h, text = '', bg = '#fffdf7') =>
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2.2" fill="${bg}" ${S_THIN}/><rect class="wi-glint" x="${x + 1}" y="${y + 1}" width="${Math.max(1, w - 2)}" height="${Math.max(1, h * 0.35)}" rx="1" fill="#fff" opacity="0.28"/>${
        text
          ? `<text x="${x + w / 2}" y="${y + h * 0.69}" text-anchor="middle" font-size="${Math.max(5.5, h * 0.54)}" font-weight="800" fill="#1a1a1a" font-family="Fredoka,sans-serif">${text}</text>`
          : ''
      }`,
  };

  // Single canonical <defs> sprite (mounted once in DOM and embedded on SVG export)
  const SHARED_DEFS = `<defs>
  <filter id="dropShadow" x="-28%" y="-28%" width="156%" height="156%">
    <feDropShadow dx="2" dy="4" stdDeviation="2.6" flood-color="#1a1a1a" flood-opacity="0.16"/>
    <feDropShadow dx="5" dy="9" stdDeviation="5.5" flood-color="#1a1a1a" flood-opacity="0.14"/>
  </filter>
  <linearGradient id="gMetal" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#f8fafc"/><stop offset="32%" stop-color="#e2e8f0"/><stop offset="68%" stop-color="#94a3b8"/><stop offset="100%" stop-color="#475569"/>
  </linearGradient>
  <linearGradient id="gMetalDark" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#64748b"/><stop offset="52%" stop-color="#334155"/><stop offset="100%" stop-color="#0f172a"/>
  </linearGradient>
  <linearGradient id="gWood" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#ecc698"/><stop offset="50%" stop-color="#c9935e"/><stop offset="100%" stop-color="#8b552a"/>
  </linearGradient>
  <linearGradient id="gWoodDark" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#9e6b3f"/><stop offset="55%" stop-color="#6d4323"/><stop offset="100%" stop-color="#3f2410"/>
  </linearGradient>
  <linearGradient id="gGlass" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#ffffff" stop-opacity="0.92"/><stop offset="45%" stop-color="#e0f2fe" stop-opacity="0.72"/><stop offset="100%" stop-color="#7dd3fc" stop-opacity="0.52"/>
  </linearGradient>
  <linearGradient id="gWater" x1="0%" y1="0%" x2="0%" y2="100%">
    <stop offset="0%" stop-color="#7dd3fc" stop-opacity="0.88"/><stop offset="100%" stop-color="#0284c7" stop-opacity="0.82"/>
  </linearGradient>
  <linearGradient id="gBrass" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#fef9c3"/><stop offset="38%" stop-color="#facc15"/><stop offset="76%" stop-color="#ca8a04"/><stop offset="100%" stop-color="#854d0e"/>
  </linearGradient>
  <linearGradient id="gCopper" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#fed7aa"/><stop offset="48%" stop-color="#ea580c"/><stop offset="100%" stop-color="#9a3412"/>
  </linearGradient>
  <linearGradient id="gPaper" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#ffffff"/><stop offset="75%" stop-color="#faf6ec"/><stop offset="100%" stop-color="#e7dfd0"/>
  </linearGradient>
  <linearGradient id="gCeramic" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#ffffff"/><stop offset="65%" stop-color="#f1f5f9"/><stop offset="100%" stop-color="#cbd5e1"/>
  </linearGradient>
  <linearGradient id="gTopSheen" x1="0%" y1="0%" x2="0%" y2="100%">
    <stop offset="0%" stop-color="#ffffff" stop-opacity="0.85"/><stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
  </linearGradient>
  <radialGradient id="gVignette" cx="50%" cy="50%" r="72%">
    <stop offset="55%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity="0.18"/>
  </radialGradient>
</defs>`;

  // Pre-cache static surface SVG markup on first render
  const _surfaceCache = new Map();
  function renderSurfaceMarkup(surf) {
    if (_surfaceCache.has(surf.id)) return _surfaceCache.get(surf.id);
    const svg = surf.render();
    _surfaceCache.set(surf.id, svg);
    return svg;
  }

  // =========================================================================
  // 18 REALISTIC PROCEDURAL SURFACES (1000 x 650)
  // =========================================================================
  const SURFACES = [
    {
      id: 'wooden-desk', name: 'Wooden Study Desk', prompt: "Wooden Study Desk — What's on the desk?", prep: 'on the desk',
      pool: ['laptop', 'notebook', 'pencil', 'sticky_notes', 'coffee_mug', 'headphones', 'ruler', 'ballpoint_pen', 'desk_lamp', 'mouse', 'succulent', 'eyeglasses', 'calculator', 'stapler', 'folder'],
      render() {
        let p = '';
        for (let y = 0; y < 650; y += 82) {
          p += `<line x1="0" y1="${y}" x2="1000" y2="${y}" stroke="#7c4b25" stroke-width="2.4" opacity="0.52"/><path d="M0 ${y + 28} Q480 ${y + 36} 1000 ${y + 24}" stroke="#b87f4d" stroke-width="1.4" fill="none" opacity="0.45"/><path d="M0 ${y + 56} Q360 ${y + 46} 1000 ${y + 60}" stroke="#9b6336" stroke-width="1.2" fill="none" opacity="0.34"/>`;
        }
        return `<rect width="1000" height="650" fill="url(#gWood)"/>${p}<rect x="130" y="88" width="740" height="474" rx="20" fill="#364152" stroke="#1a1a1a" stroke-width="3.5"/><rect x="136" y="94" width="728" height="462" rx="16" fill="none" stroke="#1e293b" stroke-width="2" opacity="0.45"/><rect x="146" y="104" width="708" height="442" rx="13" fill="none" stroke="#94a3b8" stroke-width="1.6" stroke-dasharray="8 6" opacity="0.58"/>`;
      },
    },
    {
      id: 'cafe-table', name: 'Café Table', prompt: "Café Table — What's on the table?", prep: 'on the café table',
      pool: ['espresso_cup', 'croissant', 'coffee_togo', 'donut', 'orange_juice', 'ceramic_plate', 'smartphone', 'sunglasses', 'sealed_envelope', 'sandwich', 'tea_towel', 'ice_cream', 'teapot'],
      render() {
        return `<rect width="1000" height="650" fill="#f3f4f6"/><path d="M40 80 Q280 180 220 390 T340 640 M660 20 Q800 220 690 420 T880 630" stroke="#cbd5e1" stroke-width="4" fill="none" opacity="0.65"/><path d="M220 40 Q420 140 520 300 T780 620" stroke="#e2e8f0" stroke-width="6" fill="none" opacity="0.7"/><rect x="14" y="14" width="972" height="622" rx="26" fill="none" stroke="url(#gBrass)" stroke-width="10"/><rect x="120" y="90" width="760" height="470" rx="18" fill="#efe6d5" stroke="#1a1a1a" stroke-width="2.5"/><rect x="134" y="104" width="732" height="442" rx="12" fill="none" stroke="#d5c6ad" stroke-width="2" stroke-dasharray="10 6"/>`;
      },
    },
    {
      id: 'kitchen-counter', name: 'Kitchen Counter', prompt: "Kitchen Counter — What's on the counter?", prep: 'on the counter',
      pool: ['cutting_board', 'chef_knife', 'mixing_bowl', 'olive_oil', 'tea_towel', 'skillet', 'wooden_spoon', 'whisk', 'tomato', 'garlic', 'carrot', 'broccoli', 'bell_pepper', 'salt_pepper', 'teapot', 'rolling_pin', 'colander', 'oven_mitt', 'avocado', 'lemon'],
      render() {
        let t = '';
        for (let x = 0; x < 1000; x += 64) {
          t += `<rect x="${x}" y="0" width="64" height="48" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="2"/><rect x="${x - 32}" y="48" width="64" height="44" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>`;
        }
        let sp = '';
        const r = mulberry32(44);
        const cols = ['#cbd5e1', '#d6ccc2', '#94a3b8', '#e7e5e4'];
        for (let i = 0; i < 140; i++) {
          sp += `<circle cx="${(r() * 980 + 10).toFixed(0)}" cy="${(r() * 530 + 104).toFixed(0)}" r="${(1.4 + r() * 3.2).toFixed(1)}" fill="${cols[i & 3]}" opacity="0.62"/>`;
        }
        return `<rect width="1000" height="650" fill="#eceae4"/>${t}<rect x="0" y="92" width="1000" height="10" fill="#b8bec4" stroke="#1a1a1a" stroke-width="2"/>${sp}`;
      },
    },
    {
      id: 'classroom-table', name: 'Classroom Table', prompt: "Classroom Table — What's on your desk?", prep: 'on the classroom table',
      pool: ['textbook', 'notebook', 'pencil_case', 'scissors', 'glue_stick', 'eraser', 'sharpener', 'ruler', 'highlighter', 'water_bottle', 'red_apple', 'binder_clip', 'stapler', 'calculator', 'hole_punch', 'folder'],
      render() {
        return `<rect width="1000" height="650" fill="#d9e4ec"/><rect x="28" y="26" width="944" height="598" rx="30" fill="#e5cda8" stroke="#1a1a1a" stroke-width="4"/><rect x="44" y="42" width="912" height="566" rx="22" fill="#f7ecda" stroke="#c9b089" stroke-width="2"/><rect x="220" y="54" width="560" height="14" rx="7" fill="#d8c09c" stroke="#b09671" stroke-width="1.8"/>`;
      },
    },
    {
      id: 'picnic-blanket', name: 'Picnic Blanket', prompt: "Picnic Blanket — What's at the picnic?", prep: 'on the blanket',
      pool: ['sandwich', 'red_apple', 'banana', 'orange_slice', 'strawberry', 'grapes', 'thermos', 'sunglasses', 'hardcover_book', 'rolled_mat', 'enamel_mug', 'camera', 'baseball_cap', 'pizza_slice', 'burger', 'avocado', 'lemon'],
      render() {
        let g = '';
        for (let x = 80; x < 920; x += 64) g += `<rect x="${x}" y="60" width="32" height="530" fill="#e11d48" opacity="0.26"/>`;
        for (let y = 60; y < 590; y += 64) g += `<rect x="80" y="${y}" width="840" height="32" fill="#e11d48" opacity="0.26"/>`;
        return `<rect width="1000" height="650" fill="#5da662"/><rect x="80" y="60" width="840" height="530" rx="14" fill="#fff8ec" stroke="#1a1a1a" stroke-width="3"/>${g}<rect x="80" y="60" width="840" height="530" rx="14" fill="none" stroke="#1a1a1a" stroke-width="3"/>`;
      },
    },
    {
      id: 'art-table', name: 'Art & Craft Table', prompt: "Art & Craft Table — Name the supplies", prep: 'on the art table',
      pool: ['paint_palette', 'paintbrushes', 'colored_pencils', 'watercolor_tin', 'water_jar', 'washi_tape', 'paint_tube', 'sketchbook', 'origami_crane', 'glue_bottle', 'ink_stamp', 'palette_knife', 'pushpins', 'scissors', 'easel', 'crayons_box', 'clay_vase'],
      render() {
        let grid = '';
        for (let x = 80; x <= 920; x += 40) grid += `<line x1="${x}" y1="60" x2="${x}" y2="590" stroke="#99f6e4" stroke-width="0.9" opacity="0.45"/>`;
        for (let y = 60; y <= 590; y += 40) grid += `<line x1="80" y1="${y}" x2="920" y2="${y}" stroke="#99f6e4" stroke-width="0.9" opacity="0.45"/>`;
        return `<rect width="1000" height="650" fill="#e6c8a0"/><rect x="80" y="60" width="840" height="530" rx="10" fill="#0f766e" stroke="#1a1a1a" stroke-width="3"/>${grid}<rect x="80" y="60" width="840" height="530" rx="10" fill="none" stroke="#5eead4" stroke-width="2" opacity="0.6"/>`;
      },
    },
    {
      id: 'science-lab', name: 'Science Lab Bench', prompt: "Science Lab Bench — Identify the equipment", prep: 'on the lab bench',
      pool: ['beaker', 'flask', 'test_tube_rack', 'microscope', 'goggles', 'dropper', 'petri_dish', 'clipboard', 'magnet', 'magnifying_glass', 'burner', 'thermometer', 'mortar_pestle', 'grad_cylinder', 'globe', 'telescope', 'prism'],
      render() {
        let m = '';
        for (let x = 40; x < 980; x += 25) m += `<line x1="${x}" y1="${x % 100 === 0 ? 624 : 634}" x2="${x}" y2="650" stroke="#cbd5e1" stroke-width="1.5"/>`;
        return `<rect width="1000" height="650" fill="#334155"/><rect x="0" y="0" width="1000" height="24" fill="#1e293b" stroke="#1a1a1a" stroke-width="2"/><rect x="0" y="622" width="1000" height="28" fill="#1e293b" stroke="#1a1a1a" stroke-width="2"/>${m}`;
      },
    },
    {
      id: 'grocery-shelf', name: 'Grocery / Pantry Shelf', prompt: "Grocery Shelf — What's on the shelf?", prep: 'on the shelf',
      pool: ['milk_carton', 'cereal_box', 'bread_loaf', 'honey_jar', 'chocolate_bar', 'water_bottle', 'red_apple', 'banana', 'orange_slice', 'coffee_togo', 'olive_oil', 'salt_pepper', 'avocado', 'lemon', 'ramen_bowl'],
      render() {
        let sl = '';
        for (let y = 0; y < 650; y += 64) sl += `<line x1="0" y1="${y}" x2="1000" y2="${y}" stroke="#b07d4f" stroke-width="2.5" opacity="0.5"/>`;
        return `<rect width="1000" height="650" fill="#e8cfa6"/>${sl}<rect x="0" y="596" width="1000" height="54" fill="url(#gMetal)" stroke="#1a1a1a" stroke-width="3"/><rect x="36" y="608" width="130" height="28" rx="4" fill="#fef08a" stroke="#1a1a1a" stroke-width="2"/>`;
      },
    },
    {
      id: 'nightstand', name: 'Bedroom Nightstand', prompt: "Bedroom Nightstand — Before bedtime", prep: 'on the nightstand',
      pool: ['alarm_clock', 'desk_lamp', 'eyeglasses', 'smartphone', 'hardcover_book', 'tissue_box', 'candle_jar', 'wristwatch', 'house_keys', 'wallet', 'lip_balm', 'photo_frame', 'remote_control', 'perfume_bottle', 'piggy_bank'],
      render() {
        return `<rect width="1000" height="650" fill="#e6dccd"/><rect x="85" y="60" width="830" height="530" rx="26" fill="#f7f2ea" stroke="#1a1a1a" stroke-width="3.5"/><rect x="160" y="100" width="680" height="450" rx="14" fill="#ebe2d4" stroke="#c8b9a6" stroke-width="2.5" stroke-dasharray="10 6"/>`;
      },
    },
    {
      id: 'travel-suitcase', name: 'Travel Packing Suitcase', prompt: "Packing Suitcase — What's inside?", prep: 'in the suitcase',
      pool: ['passport', 'boarding_pass', 'folded_map', 'suitcase', 'sunglasses', 'compass', 'camera', 'headphones', 'earbuds_case', 'folded_shirt', 'folded_socks', 'power_bank', 'coiled_cable', 'luggage_tag', 'backpack', 'lantern', 'tent'],
      render() {
        return `<rect width="1000" height="650" fill="#d9b38c"/><rect x="50" y="40" width="900" height="570" rx="30" fill="#2c4364" stroke="#1a1a1a" stroke-width="4"/><rect x="72" y="62" width="856" height="526" rx="20" fill="#edf2f7" stroke="#1a1a1a" stroke-width="2.5"/><line x1="500" y1="62" x2="500" y2="588" stroke="#94a3b8" stroke-width="3" stroke-dasharray="10 7"/><rect x="72" y="210" width="856" height="18" fill="#8b5e3c" stroke="#1a1a1a" stroke-width="2"/><rect x="72" y="422" width="856" height="18" fill="#8b5e3c" stroke="#1a1a1a" stroke-width="2"/>`;
      },
    },
    {
      id: 'hardware-bench', name: 'Hardware Workbench', prompt: "Hardware Workbench — Name the tools", prep: 'on the workbench',
      pool: ['hammer', 'adj_wrench', 'screwdriver', 'tape_measure', 'spirit_level', 'blueprint', 'pliers', 'nails_screws', 'hex_key', 'putty_knife', 'c_clamp', 'duct_tape', 'utility_knife', 'work_gloves', 'handsaw', 'paint_roller', 'padlock'],
      render() {
        let g = '';
        for (let y = 0; y < 650; y += 44) g += `<line x1="0" y1="${y}" x2="1000" y2="${y}" stroke="#a67c52" stroke-width="1.8" opacity="0.48"/>`;
        return `<rect width="1000" height="650" fill="#cfa677"/>${g}<rect x="0" y="0" width="1000" height="44" fill="url(#gMetalDark)" stroke="#1a1a1a" stroke-width="2.5"/>`;
      },
    },
    {
      id: 'bathroom-vanity', name: 'Bathroom Vanity Counter', prompt: "Bathroom Vanity — Morning routine", prep: 'on the vanity',
      pool: ['toothbrush', 'toothpaste', 'soap_dispenser', 'comb', 'hand_mirror', 'bath_towel', 'soap_bar', 'hairbrush', 'lip_balm', 'bandage', 'candle_jar', 'coffee_mug', 'hair_dryer', 'perfume_bottle'],
      render() {
        return `<rect width="1000" height="650" fill="#f1f5f9"/><path d="M90 30 Q260 190 190 420 T300 630 M710 40 Q820 230 740 440 T900 630" stroke="#cbd5e1" stroke-width="3.5" fill="none" opacity="0.65"/><rect x="110" y="100" width="780" height="470" rx="22" fill="#e2e8f0" stroke="#1a1a1a" stroke-width="3"/>`;
      },
    },
    {
      id: 'bakery-board', name: 'Bakery & Brunch Board', prompt: "Bakery & Brunch Board — Name the treats", prep: 'on the board',
      pool: ['croissant', 'donut', 'choc_chip_cookie', 'bread_loaf', 'fried_egg', 'honey_jar', 'sushi_nigiri', 'espresso_cup', 'orange_juice', 'sandwich', 'strawberry', 'ceramic_plate', 'pizza_slice', 'ice_cream', 'ramen_bowl', 'teapot'],
      render() {
        return `<rect width="1000" height="650" fill="#b57e4f"/><rect x="70" y="54" width="860" height="542" rx="18" fill="url(#gPaper)" stroke="#1a1a1a" stroke-width="2.5"/><rect x="86" y="70" width="828" height="510" rx="12" fill="none" stroke="#e2d8c5" stroke-width="2" stroke-dasharray="12 8"/>`;
      },
    },
    {
      id: 'clinic-tray', name: 'First Aid / Clinic Tray', prompt: "Clinic Tray — Name the supplies", prep: 'on the tray',
      pool: ['bandage', 'thermometer', 'goggles', 'dropper', 'clipboard', 'scissors', 'soap_dispenser', 'tissue_box', 'water_bottle', 'flashlight', 'paperclips', 'eraser'],
      render() {
        return `<rect width="1000" height="650" fill="url(#gMetal)"/><rect x="64" y="52" width="872" height="546" rx="34" fill="#e0f2fe" stroke="#1a1a1a" stroke-width="3.5"/><rect x="88" y="76" width="824" height="498" rx="24" fill="#bae6fd" opacity="0.5" stroke="#0284c7" stroke-width="2" stroke-dasharray="8 6"/>`;
      },
    },
    {
      id: 'sewing-table', name: 'Tailor & Sewing Table', prompt: "Tailor & Sewing Table — What's here?", prep: 'on the sewing table',
      pool: ['scissors', 'yarn_ball', 'tape_measure', 'washi_tape', 'folded_shirt', 'folded_socks', 'pushpins', 'bath_towel', 'paperclips', 'pencil', 'ruler', 'notebook', 'oven_mitt'],
      render() {
        return `<rect width="1000" height="650" fill="#f7f1e3"/><rect x="0" y="0" width="1000" height="36" fill="url(#gWood)" stroke="#1a1a1a" stroke-width="2"/><rect x="90" y="76" width="820" height="498" rx="16" fill="#fffdf7" stroke="#1a1a1a" stroke-width="2.5" stroke-dasharray="10 6"/>`;
      },
    },
    {
      id: 'garden-bench', name: 'Garden Potting Bench', prompt: "Garden Potting Bench — Outdoor tools", prep: 'on the potting bench',
      pool: ['succulent', 'work_gloves', 'putty_knife', 'compass', 'carabiner', 'enamel_mug', 'water_bottle', 'magnifying_glass', 'clipboard', 'carrot', 'tomato', 'baseball_cap', 'clay_vase', 'lantern', 'tent'],
      render() {
        let sl = '';
        for (let y = 0; y < 650; y += 72) sl += `<line x1="0" y1="${y}" x2="1000" y2="${y}" stroke="#6b5139" stroke-width="3" opacity="0.55"/>`;
        return `<rect width="1000" height="650" fill="#a98a6d"/>${sl}<rect x="540" y="60" width="410" height="530" rx="14" fill="#94a3b8" opacity="0.55" stroke="#1a1a1a" stroke-width="2.5"/>`;
      },
    },
    {
      id: 'sports-locker', name: 'Sports & Gym Bench', prompt: "Sports Bench — Name the gear", prep: 'on the bench',
      pool: ['soccer_ball', 'basketball', 'tennis_racket', 'shuttlecock', 'dumbbell', 'trophy', 'whistle', 'water_bottle', 'baseball_cap', 'bath_towel', 'smartwatch', 'bandage', 'bicycle_helmet', 'backpack'],
      render() {
        let pl = '';
        for (let y = 140; y < 560; y += 84) pl += `<line x1="60" y1="${y}" x2="940" y2="${y}" stroke="#8c582e" stroke-width="2.6" opacity="0.55"/>`;
        return `<rect width="1000" height="650" fill="#475569"/><rect x="0" y="0" width="1000" height="86" fill="#334155" stroke="#1a1a1a" stroke-width="3"/><rect x="60" y="106" width="880" height="472" rx="18" fill="url(#gWood)" stroke="#1a1a1a" stroke-width="3.5"/>${pl}`;
      },
    },
    {
      id: 'music-studio', name: 'Music Studio Desk', prompt: "Music Studio — What's on the desk?", prep: 'on the studio desk',
      pool: ['ukulele', 'harmonica', 'drumsticks', 'guitar_pick', 'vinyl_record', 'headphones', 'desk_mic', 'bt_speaker', 'notebook', 'coffee_mug', 'game_controller', 'webcam', 'router', 'eyeglasses', 'desk_lamp'],
      render() {
        let wave = '';
        for (let x = 20; x < 980; x += 28) {
          const h = 14 + ((x * 7) % 24);
          wave += `<rect x="${x}" y="${44 - h / 2}" width="10" height="${h}" rx="5" fill="#38bdf8" opacity="0.32"/>`;
        }
        return `<rect width="1000" height="650" fill="#2c3545"/><rect x="0" y="0" width="1000" height="88" fill="#1e293b" stroke="#1a1a1a" stroke-width="3"/>${wave}<rect x="70" y="114" width="860" height="464" rx="18" fill="url(#gWoodDark)" stroke="#1a1a1a" stroke-width="3.5"/>`;
      },
    },
  ];

  // =========================================================================
  // 200 BESPOKE REALISTIC 2.5D ILLUSTRATED SVG ITEMS (11 CATEGORIES)
  // =========================================================================
  const def = (id, name, plural, category, w, h, colorable, defaultColor, article, tags, draw) => ({
    id, name, plural, category, baseW: w, baseH: h, colorable, defaultColor, article, tags,
    searchText: `${name} ${plural} ${category} ${tags}`.toLowerCase(),
    draw,
  });

  const ITEM_CATALOG = [
    // ==================== STATIONERY (22) ====================
    def('pencil', 'pencil', 'pencils', 'Stationery', 98, 28, true, '#fbbf24', 'a', 'wood graphite draw school', (c) => `<polygon points="8,50 26,38 26,62" fill="#f3d5b5" ${S}/><polygon points="8,50 15,45 15,55" fill="#2d3748"/><line x1="15" y1="45" x2="26" y2="45" stroke="#d4a373" stroke-width="1.2"/><rect x="26" y="38" width="52" height="24" fill="${c}" ${S}/><rect x="26" y="38" width="52" height="7" fill="${shadeHex(c, 26)}"/><rect x="26" y="55" width="52" height="7" fill="${shadeHex(c, -22)}"/><rect x="78" y="38" width="11" height="24" fill="url(#gBrass)" ${S}/>${G.ribs(80, 87, 39, 22, 3, '#78350f', 0.35)}<rect x="89" y="39" width="8" height="22" rx="3" fill="#ff8fab" ${S}/>${G.glint(52, 42, 20, 2, 0.4, 0)}`),
    def('notebook', 'notebook', 'notebooks', 'Stationery', 82, 96, true, '#5c80bc', 'a', 'spiral paper write school', (c) => `<rect x="24" y="13" width="60" height="80" rx="5" fill="url(#gPaper)" ${S}/><rect x="20" y="9" width="62" height="80" rx="6" fill="${c}" ${S}/><rect x="20" y="9" width="12" height="80" rx="3" fill="${shadeHex(c, -24)}" ${S}/>${G.bevel(32, 10, 48, 78, 5)}<rect x="69" y="9" width="5" height="80" fill="#1a1a1a" opacity="0.22"/><rect x="38" y="21" width="32" height="17" rx="3" fill="url(#gPaper)" ${S_THIN}/><line x1="42" y1="27" x2="66" y2="27" stroke="#94a3b8" stroke-width="1.5"/><line x1="42" y1="33" x2="60" y2="33" stroke="#94a3b8" stroke-width="1.5"/>${[18, 32, 46, 60, 74].map((y) => `<path d="M12 ${y} C12 ${y - 4} 23 ${y - 4} 23 ${y} C23 ${y + 4} 12 ${y + 4} 12 ${y}" fill="none" stroke="#cbd5e1" stroke-width="3"/><circle cx="22" cy="${y}" r="2.2" fill="#1e293b"/>`).join('')}`),
    def('textbook', 'textbook', 'textbooks', 'Stationery', 116, 80, true, '#4ecdc4', 'a', 'open book read school', (c) => `<rect x="5" y="17" width="90" height="68" rx="6" fill="${shadeHex(c, -18)}" ${S}/><rect x="6" y="14" width="88" height="68" rx="5" fill="${c}" ${S}/><path d="M11 19 H49 V78 H11 Z" fill="url(#gPaper)" ${S}/><path d="M51 19 H89 V78 H51 Z" fill="url(#gPaper)" ${S}/><path d="M49 19 C49 24 44 24 44 19 M51 19 C51 24 56 24 56 19" fill="none" stroke="#cbd5e1" stroke-width="1.4"/><path d="M17 31 H42 M17 40 H42 M17 49 H36 M17 58 H40 M58 31 H82 M58 40 H82" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/><rect x="58" y="49" width="24" height="20" rx="2.5" fill="${shadeHex(c, 22)}" ${S_THIN}/><circle cx="64" cy="56" r="3" fill="#fde047"/><path d="M60 68 L68 58 L75 64 L80 59 L82 68 Z" fill="#16a34a" opacity="0.7"/>`),
    def('hardcover_book', 'hardcover book', 'hardcover books', 'Stationery', 80, 96, true, '#e76f51', 'a', 'read cloth spine novel', (c) => `<rect x="24" y="13" width="58" height="79" rx="4" fill="url(#gPaper)" ${S}/><rect x="21" y="9" width="58" height="80" rx="5" fill="${c}" ${S}/><rect x="21" y="9" width="14" height="80" rx="3" fill="${shadeHex(c, -26)}" ${S}/>${G.bevel(35, 10, 42, 78, 4)}<rect x="21" y="19" width="14" height="3.8" fill="url(#gBrass)"/><rect x="21" y="72" width="14" height="3.8" fill="url(#gBrass)"/><rect x="42" y="23" width="29" height="19" rx="2.5" fill="url(#gPaper)" ${S_THIN}/><line x1="46" y1="30" x2="67" y2="30" stroke="#64748b" stroke-width="1.6"/><line x1="49" y1="36" x2="64" y2="36" stroke="#94a3b8" stroke-width="1.4"/><path d="M60 88 L64 97 L68 88 Z" fill="#dc2626" ${S_THIN}/>`),
    def('sticky_notes', 'sticky notes', 'sticky notes', 'Stationery', 68, 68, true, '#fde047', 'a', 'memo pad post-it', (c) => `<rect x="19" y="19" width="64" height="64" rx="4" fill="${shadeHex(c, -22)}" ${S}/><rect x="16" y="16" width="64" height="64" rx="4" fill="${shadeHex(c, -10)}" ${S}/><rect x="13" y="13" width="64" height="64" rx="4" fill="${c}" ${S}/><rect x="13" y="13" width="64" height="12" rx="3" fill="${shadeHex(c, -14)}" opacity="0.55"/><path d="M58 77 L77 58 L58 58 Z" fill="#fffdf7" ${S}/><path d="M58 77 L77 58" stroke="#1a1a1a" stroke-width="1" opacity="0.25"/><path d="M22 36 H56 M22 47 H48 M22 58 H42" stroke="#1a1a1a" stroke-width="1.8" opacity="0.34"/>`),
    def('ruler', 'ruler', 'rulers', 'Stationery', 116, 34, true, '#e0f2fe', 'a', 'measure cm mm school', (c) => `<rect x="4" y="34" width="92" height="32" rx="4" fill="${c}" opacity="0.9" ${S}/>${G.bevel(4, 34, 92, 32, 4)}<circle cx="13" cy="50" r="3.8" fill="#ffffff" ${S_THIN}/>${Array.from({ length: 13 }, (_, i) => `<line x1="${21 + i * 6}" y1="34" x2="${21 + i * 6}" y2="${i % 2 === 0 ? 48 : 42}" stroke="#1a1a1a" stroke-width="${i % 2 === 0 ? 1.8 : 1.2}"/>`).join('')}${G.glint(54, 49, 24, 3.5, 0.36, 0)}`),
    def('highlighter', 'highlighter', 'highlighters', 'Stationery', 92, 34, true, '#a3e635', 'a', 'marker chisel school', (c) => `<rect x="17" y="37" width="54" height="26" rx="5" fill="${c}" ${S}/>${G.bevel(17, 37, 54, 26, 5)}<rect x="71" y="42" width="16" height="16" rx="3" fill="${shadeHex(c, -24)}" ${S}/>${G.labelBand(28, 42, 30, 16, 'MARK', '#fffdf7')}<path d="M17 42 L6 48 V55 L17 59 Z" fill="#1e293b" ${S_FINE}/><path d="M12 45 L6 48 V55 L12 57 Z" fill="${c}" opacity="0.85"/>`),
    def('ballpoint_pen', 'ballpoint pen', 'ballpoint pens', 'Stationery', 96, 26, true, '#3b82f6', 'a', 'click write office', (c) => `<rect x="14" y="43" width="60" height="14" rx="4" fill="${c}" ${S}/>${G.bevel(14, 43, 60, 14, 4)}<rect x="52" y="43" width="18" height="14" fill="#1e293b" ${S_THIN}/>${G.ribs(54, 67, 44, 12, 3.2, '#64748b', 0.6)}<polygon points="74,43 93,50 74,57" fill="url(#gMetal)" ${S}/><circle cx="93" cy="50" r="1.6" fill="#1a1a1a"/><rect x="18" y="37" width="22" height="5" rx="2" fill="url(#gMetal)" ${S_THIN}/>`),
    def('fountain_pen', 'fountain pen', 'fountain pens', 'Stationery', 98, 28, true, '#1e293b', 'a', 'ink nib luxury write', (c) => `<rect x="14" y="42" width="56" height="16" rx="6" fill="${c}" ${S}/>${G.bevel(14, 42, 56, 16, 6)}<rect x="44" y="42" width="6" height="16" fill="url(#gBrass)" ${S_FINE}/><rect x="65" y="42" width="5" height="16" fill="url(#gBrass)" ${S_FINE}/><polygon points="70,42 94,50 70,58" fill="url(#gBrass)" ${S}/><line x1="80" y1="50" x2="94" y2="50" stroke="#1a1a1a" stroke-width="1.2"/><circle cx="79" cy="50" r="2.2" fill="#1a1a1a"/>`),
    def('scissors', 'scissors', 'scissors', 'Stationery', 88, 80, true, '#ef4444', 'a', 'cut steel blade craft', (c) => `<path d="M26 73 L76 15" stroke="url(#gMetal)" stroke-width="8.5" stroke-linecap="round"/><path d="M26 73 L76 15" ${S} fill="none"/><path d="M74 73 L24 15" stroke="url(#gMetal)" stroke-width="8.5" stroke-linecap="round"/><path d="M74 73 L24 15" ${S} fill="none"/><circle cx="28" cy="74" r="12" fill="none" stroke="${c}" stroke-width="7.5"/><circle cx="28" cy="74" r="12" fill="none" ${S}/><circle cx="72" cy="74" r="12" fill="none" stroke="${c}" stroke-width="7.5"/><circle cx="72" cy="74" r="12" fill="none" ${S}/>${G.rivet(50, 44, 4.2)}`),
    def('glue_stick', 'glue stick', 'glue sticks', 'Stationery', 54, 82, true, '#38bdf8', 'a', 'paste craft school', (c) => `<rect x="33" y="18" width="34" height="68" rx="6" fill="url(#gCeramic)" ${S}/><rect x="33" y="13" width="34" height="23" rx="5" fill="${c}" ${S}/>${G.bevel(33, 13, 34, 23, 5)}${G.labelBand(33, 42, 34, 25, 'GLUE', shadeHex(c, 36))}<rect x="33" y="75" width="34" height="11" rx="4" fill="${shadeHex(c, -22)}" ${S}/>${G.ribs(37, 62, 76, 8, 4, '#fff', 0.35)}`),
    def('eraser', 'eraser', 'erasers', 'Stationery', 68, 48, true, '#ff8fab', 'an', 'rubber sleeve school', (c) => `<rect x="14" y="30" width="72" height="40" rx="7" fill="${c}" ${S}/>${G.bevel(14, 30, 72, 40, 7)}<rect x="44" y="30" width="42" height="40" rx="5" fill="#1e293b" ${S}/>${G.labelBand(48, 38, 32, 24, 'SOFT', '#fffdf7')}`),
    def('sharpener', 'sharpener', 'sharpeners', 'Stationery', 54, 54, false, '#cbd5e1', 'a', 'metal wedge school', () => `<rect x="20" y="24" width="60" height="52" rx="8" fill="url(#gMetal)" ${S}/>${G.bevel(20, 24, 60, 52, 8)}<rect x="35" y="33" width="30" height="34" rx="3" fill="#64748b" ${S_THIN}/><circle cx="50" cy="50" r="8.5" fill="#0f172a"/>${G.rivet(66, 36, 2.8)}`),
    def('pencil_case', 'pencil case', 'pencil cases', 'Stationery', 104, 56, true, '#ff6b9d', 'a', 'zipper canvas school', (c) => `<rect x="8" y="26" width="84" height="48" rx="18" fill="${c}" ${S}/>${G.bevel(8, 26, 84, 48, 18)}${G.stitch('M14 34 H86 M14 66 H86')}<line x1="12" y1="49" x2="88" y2="49" stroke="#1a1a1a" stroke-width="3.2" stroke-dasharray="3.5 2.5"/><rect x="69" y="42" width="15" height="14" rx="3.5" fill="url(#gBrass)" ${S}/><circle cx="76" cy="49" r="2.2" fill="#78350f"/>`),
    def('paperclips', 'paperclips', 'paperclips', 'Stationery', 68, 62, false, '#cbd5e1', 'a', 'chrome wire office', () => `<path d="M26 30 V66 A8 8 0 0 0 42 66 V24 A12 12 0 0 0 18 24 V60" fill="none" stroke="#64748b" stroke-width="5" stroke-linecap="round"/><path d="M26 30 V66 A8 8 0 0 0 42 66 V24 A12 12 0 0 0 18 24 V60" fill="none" stroke="#f1f5f9" stroke-width="2" stroke-linecap="round"/><path d="M58 26 V64 A8 8 0 0 0 74 64 V22 A12 12 0 0 0 50 22 V58" fill="none" stroke="#64748b" stroke-width="5" stroke-linecap="round"/><path d="M58 26 V64 A8 8 0 0 0 74 64 V22 A12 12 0 0 0 50 22 V58" fill="none" stroke="#f1f5f9" stroke-width="2" stroke-linecap="round"/>`),
    def('binder_clip', 'binder clip', 'binder clips', 'Stationery', 60, 64, false, '#1e293b', 'a', 'office clamp metal', () => `<path d="M36 42 V18 A14 14 0 0 1 64 18 V42" fill="none" stroke="url(#gMetal)" stroke-width="4.5"/><polygon points="24,42 76,42 68,80 32,80" fill="url(#gMetalDark)" ${S}/>${G.hi('M30 46 H70', 0.35, 1.8)}<rect x="26" y="72" width="48" height="8" rx="2" fill="#0f172a" opacity="0.35"/>`),
    def('tape_dispenser', 'tape dispenser', 'tape dispensers', 'Stationery', 92, 66, true, '#1e293b', 'a', 'desk cutter office', (c) => `<path d="M12 72 Q12 36 46 36 Q78 36 86 58 V72 Z" fill="${c}" ${S}/>${G.hi('M18 66 Q22 42 48 42', 0.25, 2.4)}<circle cx="44" cy="48" r="18" fill="#fde68a" ${S}/><circle cx="44" cy="48" r="8" fill="#fffdf7" ${S}/><path d="M84 52 L93 56 L84 62 Z" fill="url(#gMetal)" ${S_THIN}/>`),
    def('correction_tape', 'correction tape', 'correction tapes', 'Stationery', 82, 56, true, '#38bdf8', 'a', 'roller white school', (c) => `<rect x="14" y="28" width="66" height="44" rx="18" fill="${c}" opacity="0.9" ${S}/>${G.bevel(14, 28, 66, 44, 18)}<circle cx="38" cy="50" r="11" fill="url(#gCeramic)" ${S_THIN}/><circle cx="62" cy="50" r="9" fill="url(#gCeramic)" ${S_THIN}/><path d="M78 46 L95 50 L78 54 Z" fill="#fffdf7" ${S}/>`),
    def('stapler', 'stapler', 'staplers', 'Stationery', 94, 52, true, '#dc2626', 'a', 'office desk bind', (c) => `<rect x="10" y="60" width="80" height="12" rx="4" fill="url(#gMetalDark)" ${S}/><rect x="14" y="54" width="70" height="8" rx="2" fill="url(#gMetal)" ${S_THIN}/><path d="M14 54 L20 34 Q22 28 32 28 H82 Q88 28 88 38 V52 H14 Z" fill="${c}" ${S}/>${G.bevel(18, 29, 68, 22, 6)}${G.rivet(20, 56, 2.5)}`),
    def('calculator', 'calculator', 'calculators', 'Stationery', 66, 90, true, '#334155', 'a', 'math school office', (c) => `<rect x="18" y="8" width="64" height="84" rx="10" fill="${c}" ${S}/>${G.bevel(18, 8, 64, 84, 10)}<rect x="25" y="16" width="50" height="19" rx="3" fill="#b7e4c7" ${S_THIN}/><text x="70" y="30" text-anchor="end" font-size="11" font-weight="700" fill="#1b4332" font-family="JetBrains Mono,monospace">128.5</text>${[0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((col) => `<rect x="${26 + col * 12.5}" y="${42 + r * 11.5}" width="10" height="9" rx="2" fill="${col === 3 ? '#f97316' : r === 0 ? '#94a3b8' : '#e2e8f0'}" ${S_FINE}/>`).join('')).join('')}`),
    def('hole_punch', 'hole punch', 'hole punches', 'Stationery', 82, 62, true, '#2563eb', 'a', 'office paper desk', (c) => `<rect x="10" y="54" width="80" height="20" rx="5" fill="url(#gMetalDark)" ${S}/><circle cx="28" cy="44" r="11" fill="url(#gMetal)" ${S}/><circle cx="72" cy="44" r="11" fill="url(#gMetal)" ${S}/><path d="M12 40 Q50 18 88 40 L84 54 H16 Z" fill="${c}" ${S}/>${G.bevel(18, 28, 64, 24, 6)}`),
    def('folder', 'folder', 'folders', 'Stationery', 96, 76, true, '#f59e0b', 'a', 'file paper office', (c) => `<path d="M10 22 H40 L48 30 H90 V80 H10 Z" fill="${shadeHex(c, -16)}" ${S}/><rect x="14" y="28" width="72" height="44" rx="2" fill="url(#gPaper)" ${S_THIN}/><path d="M10 34 H90 V82 H10 Z" fill="${c}" ${S}/>${G.bevel(10, 34, 80, 48, 3)}${G.labelBand(28, 48, 44, 18, 'NOTES', '#fffdf7')}`),

    // ==================== FOOD & DRINK (26) ====================
    def('espresso_cup', 'espresso cup', 'espresso cups', 'Food & Drink', 74, 74, true, '#fffdf7', 'an', 'cafe saucer latte', (c) => `<circle cx="48" cy="52" r="34" fill="url(#gCeramic)" ${S}/><circle cx="48" cy="52" r="26" fill="none" stroke="#cbd5e1" stroke-width="2"/>${G.ao(49, 55, 22, 22, 0.14)}<path d="M69 45 Q87 45 87 54 Q87 63 69 63" fill="none" stroke="${c}" stroke-width="6.5"/><path d="M69 45 Q87 45 87 54 Q87 63 69 63" fill="none" ${S}/><circle cx="48" cy="52" r="22" fill="${c}" ${S}/><circle cx="48" cy="52" r="16" fill="#5c3a21" ${S}/><path d="M39 48 Q48 38 57 48 Q48 60 39 48 Z" fill="#f3e5ab" opacity="0.88"/>${G.glint(41, 41, 4.5, 2.5, 0.5)}`),
    def('coffee_togo', 'coffee cup', 'coffee cups', 'Food & Drink', 66, 86, true, '#d4a373', 'a', 'takeaway sleeve cafe', (c) => `<path d="M27 24 H73 L64 88 H36 Z" fill="url(#gCeramic)" ${S}/><path d="M31 44 H69 L66 68 H34 Z" fill="${c}" ${S}/>${G.bevel(32, 44, 36, 24, 2)}<rect x="23" y="15" width="54" height="11" rx="4" fill="url(#gMetalDark)" ${S}/><ellipse cx="50" cy="14" rx="22" ry="4" fill="#475569" ${S_FINE}/>${G.glint(40, 32, 3, 14, 0.45, 0)}`),
    def('croissant', 'croissant', 'croissants', 'Food & Drink', 90, 60, false, '#e09f3e', 'a', 'pastry bakery french', () => `<path d="M11 66 Q18 24 50 22 Q82 24 89 66 Q70 53 50 56 Q30 53 11 66 Z" fill="#e09f3e" ${S}/><path d="M16 62 Q30 48 50 50 Q70 48 84 62" fill="#c27a24" opacity="0.45"/><path d="M31 27 Q36 45 29 58 M50 22 V56 M69 27 Q64 45 71 58" stroke="#9c5a18" stroke-width="2.6" fill="none"/>${G.glint(44, 32, 14, 4, 0.36, -6)}`),
    def('sandwich', 'sandwich', 'sandwiches', 'Food & Drink', 92, 70, false, '#f4d3a1', 'a', 'lunch picnic bread', () => `<polygon points="10,73 50,16 90,73" fill="#c6894d" ${S}/><path d="M14 69 Q50 58 86 69" stroke="#ef4444" stroke-width="5.5" fill="none"/><path d="M15 63 Q34 52 50 58 Q68 51 85 63" stroke="#22c55e" stroke-width="6.5" fill="none"/><polygon points="18,59 50,23 82,59" fill="#fde68a" ${S}/><polygon points="22,55 50,28 78,55" fill="#fffdf7" opacity="0.55"/>`),
    def('red_apple', 'apple', 'apples', 'Food & Drink', 64, 68, true, '#e63946', 'an', 'fruit healthy', (c) => `<path d="M50 27 Q56 9 67 13" stroke="#5c3d28" stroke-width="4" fill="none" stroke-linecap="round"/><ellipse cx="62" cy="21" rx="11" ry="5.5" transform="rotate(-25 62 21)" fill="#4ade80" ${S}/><path d="M50 29 C30 21 17 37 21 60 C25 83 42 89 50 82 C58 89 75 83 79 60 C83 37 70 21 50 29 Z" fill="${c}" ${S}/><path d="M62 32 C76 40 78 68 62 80" fill="${shadeHex(c, -26)}" opacity="0.45"/>${G.glint(33, 46, 6, 11, 0.45)}`),
    def('banana', 'banana', 'bananas', 'Food & Drink', 86, 58, false, '#ffd166', 'a', 'fruit yellow', () => `<path d="M16 28 Q30 78 86 62 Q78 46 66 44 Q42 53 28 21 Z" fill="#ffd166" ${S}/><path d="M22 36 Q42 70 80 58" fill="none" stroke="#eab308" stroke-width="4" opacity="0.5"/><circle cx="21" cy="24" r="4.2" fill="#5c3d28" ${S}/>${G.glint(49, 55, 14, 3, 0.5, -14)}`),
    def('orange_slice', 'orange slice', 'orange slices', 'Food & Drink', 68, 68, false, '#fb923c', 'an', 'citrus fruit', () => `<circle cx="50" cy="50" r="35" fill="#ea580c" ${S}/><circle cx="50" cy="50" r="29" fill="#fef3c7"/><circle cx="50" cy="50" r="24" fill="#fb923c"/>${[0, 45, 90, 135].map((a) => `<line x1="50" y1="25" x2="50" y2="75" stroke="#fef3c7" stroke-width="3" transform="rotate(${a} 50 50)"/>`).join('')}<circle cx="50" cy="50" r="4" fill="#fef3c7"/>`),
    def('strawberry', 'strawberry', 'strawberries', 'Food & Drink', 62, 68, false, '#ef4444', 'a', 'berry fruit', () => `<path d="M50 27 C25 27 21 63 50 85 C79 63 75 27 50 27 Z" fill="#ef4444" ${S}/><path d="M62 34 C72 48 66 72 52 82" fill="#b91c1c" opacity="0.35"/><path d="M35 28 L50 17 L65 28 L56 35 L50 26 L44 35 Z" fill="#22c55e" ${S}/>${[[40, 48], [56, 48], [48, 60], [38, 62], [60, 62], [50, 72], [44, 39], [57, 39]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="1.6" ry="2.4" fill="#fde047"/>`).join('')}`),
    def('grapes', 'grapes', 'grapes', 'Food & Drink', 68, 78, true, '#7c3aed', 'a', 'fruit cluster', (c) => `<path d="M50 22 V10" stroke="#5c3d28" stroke-width="4.2" stroke-linecap="round"/><ellipse cx="60" cy="18" rx="9" ry="5" transform="rotate(-20 60 18)" fill="#4ade80" ${S_THIN}/>${[[38, 34], [50, 34], [62, 34], [42, 48], [58, 48], [50, 48], [44, 62], [56, 62], [50, 74]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="10.2" fill="${c}" ${S}/>${G.glint(x - 3.5, y - 3.5, 2.8, 2, 0.45)}`).join('')}`),
    def('donut', 'donut', 'donuts', 'Food & Drink', 74, 74, true, '#ff8fab', 'a', 'sweet glaze bakery', (c) => `<circle cx="50" cy="50" r="35" fill="#d9a066" ${S}/><path d="M21 44 A29 29 0 0 1 79 44 Q74 62 62 56 Q50 68 38 56 Q26 62 21 44 Z" fill="${c}" ${S}/>${G.hi('M29 36 A22 22 0 0 1 68 32', 0.42, 3)}<circle cx="50" cy="50" r="11" fill="#fffdf7" ${S}/><rect x="35" y="34" width="6" height="2.6" rx="1.3" transform="rotate(24 38 35)" fill="#ffd166"/><rect x="59" y="34" width="6" height="2.6" rx="1.3" transform="rotate(-18 62 35)" fill="#4ecdc4"/><rect x="47" y="25" width="6" height="2.6" rx="1.3" transform="rotate(10 50 26)" fill="#3b82f6"/>`),
    def('orange_juice', 'orange juice', 'orange juices', 'Food & Drink', 62, 86, false, '#fb923c', 'an', 'drink glass ice', () => `<path d="M58 24 L69 6" stroke="#ef4444" stroke-width="4.5" stroke-linecap="round"/><path d="M27 24 H73 L66 87 H34 Z" fill="url(#gGlass)" ${S}/><path d="M31 40 H69 L65 84 H35 Z" fill="#fb923c" opacity="0.92"/><ellipse cx="50" cy="40" rx="19" ry="4" fill="#fdba74"/><rect x="37" y="45" width="12" height="12" rx="2.5" fill="#fff" opacity="0.72" ${S_FINE}/><rect x="51" y="54" width="10" height="10" rx="2" fill="#fff" opacity="0.62" ${S_FINE}/>${G.glint(37, 62, 2.5, 16, 0.55, 0)}`),
    def('water_bottle', 'water bottle', 'water bottles', 'Food & Drink', 54, 90, true, '#4ecdc4', 'a', 'drink plastic sport', (c) => `<rect x="31" y="28" width="38" height="62" rx="12" fill="url(#gGlass)" ${S}/><rect x="33" y="44" width="34" height="44" rx="9" fill="url(#gWater)" opacity="0.7"/><rect x="38" y="13" width="24" height="15" rx="4" fill="${c}" ${S}/>${G.ribs(41, 59, 14, 12, 3.5, '#1a1a1a', 0.25)}${G.labelBand(31, 48, 38, 21, 'H2O', shadeHex(c, 32))}${G.glint(40, 40, 3, 18, 0.6, 0)}`),
    def('milk_carton', 'milk carton', 'milk cartons', 'Food & Drink', 64, 86, false, '#ffffff', 'a', 'dairy grocery', () => `<polygon points="23,32 50,11 77,32" fill="#e2e8f0" ${S}/><rect x="23" y="32" width="54" height="56" rx="4" fill="url(#gCeramic)" ${S}/><line x1="23" y1="32" x2="77" y2="32" stroke="#94a3b8" stroke-width="2"/>${G.labelBand(23, 47, 54, 25, 'MILK', '#60a5fa')}<circle cx="62" cy="21" r="4" fill="#3b82f6" ${S_FINE}/>`),
    def('cereal_box', 'cereal box', 'cereal boxes', 'Food & Drink', 72, 92, true, '#ffd166', 'a', 'breakfast grocery', (c) => `<rect x="20" y="9" width="60" height="82" rx="5" fill="${c}" ${S}/>${G.bevel(20, 9, 60, 82, 5)}<circle cx="50" cy="57" r="19" fill="url(#gCeramic)" ${S}/><circle cx="43" cy="54" r="4.5" fill="#ef4444"/><circle cx="56" cy="58" r="4.5" fill="#f97316"/><circle cx="49" cy="64" r="4" fill="#eab308"/>${G.labelBand(26, 17, 48, 16, 'OATS', '#ef4444')}`),
    def('bread_loaf', 'bread loaf', 'bread loaves', 'Food & Drink', 90, 60, false, '#d99b52', 'a', 'bakery boule', () => `<rect x="11" y="33" width="78" height="40" rx="20" fill="#d99b52" ${S}/><path d="M16 58 Q50 74 84 58" fill="#a66927" opacity="0.4"/><path d="M29 34 L38 49 M49 34 L58 49 M69 34 L76 49" stroke="#8c5319" stroke-width="3.2" stroke-linecap="round"/>${G.glint(42, 39, 18, 4, 0.34, 0)}`),
    def('chocolate_bar', 'chocolate bar', 'chocolate bars', 'Food & Drink', 74, 82, false, '#5c3a21', 'a', 'sweet candy', () => `<rect x="21" y="13" width="58" height="74" rx="4" fill="#5c3a21" ${S}/>${[0, 1].map((r) => [0, 1, 2].map((c) => `<rect x="${25 + c * 17}" y="${17 + r * 14}" width="15" height="12" rx="1.5" fill="#7c4f2d" ${S_FINE}/>`).join('')).join('')}<path d="M21 48 H79 V87 H21 Z" fill="#dc2626" ${S}/><path d="M21 48 L36 37 L50 48 L64 37 L79 48 Z" fill="url(#gMetal)" ${S_THIN}/>`),
    def('honey_jar', 'honey jar', 'honey jars', 'Food & Drink', 64, 76, false, '#f59e0b', 'a', 'sweet glass', () => `<rect x="25" y="28" width="50" height="56" rx="13" fill="#f59e0b" ${S}/>${G.bevel(25, 28, 50, 56, 13)}<rect x="29" y="15" width="42" height="13" rx="4" fill="url(#gBrass)" ${S}/>${G.ribs(33, 67, 17, 9, 4, '#78350f', 0.3)}${G.labelBand(29, 45, 42, 22, 'HONEY', '#fffdf7')}`),
    def('sushi_nigiri', 'sushi', 'sushi', 'Food & Drink', 86, 58, false, '#fb7185', 'a', 'japanese food', () => `<rect x="11" y="34" width="35" height="36" rx="12" fill="url(#gPaper)" ${S}/><path d="M9 38 Q28 21 48 38 Q28 49 9 38 Z" fill="#fb7185" ${S}/><path d="M16 34 Q28 29 40 34" stroke="#ffe4e6" stroke-width="2" fill="none"/><rect x="54" y="34" width="35" height="36" rx="12" fill="url(#gPaper)" ${S}/><path d="M52 38 Q71 21 91 38 Q71 49 52 38 Z" fill="#4ade80" ${S}/>`),
    def('fried_egg', 'fried egg', 'fried eggs', 'Food & Drink', 74, 70, false, '#fbbf24', 'a', 'breakfast', () => `<path d="M28 32 C16 40 16 64 32 74 C48 84 74 78 82 60 C88 44 74 24 54 24 C42 24 34 26 28 32 Z" fill="url(#gCeramic)" ${S}/><circle cx="52" cy="52" r="16.5" fill="#fbbf24" ${S}/><circle cx="52" cy="52" r="12" fill="#f59e0b" opacity="0.45"/>${G.glint(46, 46, 5.5, 3, 0.72)}`),
    def('choc_chip_cookie', 'cookie', 'cookies', 'Food & Drink', 68, 68, false, '#d99b52', 'a', 'dessert sweet', () => `<circle cx="50" cy="50" r="33" fill="#d99b52" ${S}/><circle cx="50" cy="50" r="28" fill="none" stroke="#b57630" stroke-width="2.5" opacity="0.45"/>${[[38, 38], [60, 34], [48, 54], [34, 60], [64, 58], [52, 70]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.2" fill="#4a2e1b"/>${G.glint(x - 1, y - 1, 1.3, 1, 0.35)}`).join('')}`),
    def('pizza_slice', 'pizza slice', 'pizza slices', 'Food & Drink', 84, 78, false, '#facc15', 'a', 'italian cheese food', () => `<path d="M16 26 Q50 12 84 26 L50 88 Z" fill="#d99b52" ${S}/><path d="M18 30 Q50 19 82 30 L50 84 Z" fill="#facc15" ${S}/><circle cx="42" cy="40" r="6" fill="#dc2626" ${S_FINE}/><circle cx="59" cy="44" r="6" fill="#dc2626" ${S_FINE}/><circle cx="49" cy="60" r="5.5" fill="#dc2626" ${S_FINE}/><circle cx="35" cy="27" r="2" fill="#22c55e"/><circle cx="62" cy="31" r="2" fill="#22c55e"/>`),
    def('burger', 'burger', 'burgers', 'Food & Drink', 82, 74, false, '#e09f3e', 'a', 'fast food lunch', () => `<rect x="18" y="60" width="64" height="16" rx="8" fill="#d99b52" ${S}/><rect x="14" y="48" width="72" height="13" rx="6" fill="#5c3a21" ${S}/><path d="M16 48 Q28 40 40 48 Q52 40 64 48 Q76 40 84 48" stroke="#22c55e" stroke-width="5.5" fill="none"/><polygon points="22,47 50,56 78,47" fill="#facc15" ${S_FINE}/><path d="M16 44 C16 18 84 18 84 44 Z" fill="#e09f3e" ${S}/>${[[34, 29], [48, 25], [63, 29], [42, 35], [56, 35]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.3" ry="1.4" fill="#fef3c7"/>`).join('')}`),
    def('ramen_bowl', 'ramen bowl', 'ramen bowls', 'Food & Drink', 86, 74, true, '#dc2626', 'a', 'noodles soup asian', (c) => `<path d="M14 48 Q16 84 50 84 Q84 84 86 48 Z" fill="${c}" ${S}/><ellipse cx="50" cy="48" rx="36" ry="14" fill="#fb923c" ${S}/><path d="M26 48 Q38 40 50 48 T74 48" stroke="#fef08a" stroke-width="4" fill="none"/><circle cx="38" cy="46" r="8" fill="url(#gCeramic)" ${S_FINE}/><circle cx="38" cy="46" r="4" fill="#f59e0b"/><rect x="58" y="39" width="12" height="10" rx="2" fill="#14532d" ${S_FINE}/><line x1="62" y1="42" x2="88" y2="16" stroke="#8b5e3c" stroke-width="3.2" stroke-linecap="round"/><line x1="66" y1="46" x2="92" y2="24" stroke="#8b5e3c" stroke-width="3.2" stroke-linecap="round"/>`),
    def('ice_cream', 'ice cream', 'ice creams', 'Food & Drink', 58, 88, true, '#ff8fab', 'an', 'cone sweet dessert', (c) => `<polygon points="32,50 68,50 50,92" fill="#d99b52" ${S}/><path d="M38 62 L58 62 M43 74 L55 74" stroke="#a66927" stroke-width="1.5"/><circle cx="50" cy="42" r="20" fill="${c}" ${S}/><circle cx="50" cy="24" r="16" fill="#fef3c7" ${S}/>${G.glint(43, 19, 4, 3, 0.6)}<circle cx="50" cy="10" r="4.5" fill="#dc2626" ${S_FINE}/>`),
    def('avocado', 'avocado', 'avocados', 'Food & Drink', 58, 76, false, '#84cc16', 'an', 'fruit green healthy', () => `<path d="M50 14 C34 14 20 42 24 66 C28 86 72 86 76 66 C80 42 66 14 50 14 Z" fill="#166534" ${S}/><path d="M50 20 C37 20 26 44 29 65 C32 80 68 80 71 65 C74 44 63 20 50 20 Z" fill="#bef264"/><circle cx="50" cy="60" r="13" fill="#7c4f28" ${S}/>${G.glint(45, 55, 4, 2.5, 0.45)}`),
    def('lemon', 'lemon', 'lemons', 'Food & Drink', 72, 54, false, '#facc15', 'a', 'citrus fruit yellow', () => `<path d="M12 50 Q24 22 50 22 Q76 22 88 50 Q76 78 50 78 Q24 78 12 50 Z" fill="#facc15" ${S}/><path d="M22 62 Q50 76 78 62" fill="#eab308" opacity="0.38"/>${G.glint(42, 34, 14, 4, 0.45, -8)}`),

    // ==================== KITCHEN (20) ====================
    def('cutting_board', 'cutting board', 'cutting boards', 'Kitchen', 112, 78, false, '#c48f5a', 'a', 'wood chop cook', () => `<rect x="8" y="18" width="84" height="64" rx="10" fill="url(#gWood)" ${S}/><rect x="14" y="24" width="72" height="52" rx="6" fill="none" stroke="#7a4f28" stroke-width="1.8"/><rect x="18" y="38" width="9" height="24" rx="4" fill="#fffdf7" ${S}/>${G.grain(28, 72, 11, 32, 80)}`),
    def('chef_knife', 'chef knife', 'chef knives', 'Kitchen', 98, 36, false, '#cbd5e1', 'a', 'blade steel cook', () => `<rect x="8" y="42" width="33" height="14" rx="4" fill="url(#gWoodDark)" ${S}/>${G.rivet(16, 49, 2.1)}${G.rivet(29, 49, 2.1)}<path d="M41 40 H94 Q78 65 41 58 Z" fill="url(#gMetal)" ${S}/>${G.hi('M46 44 H84', 0.55, 2)}`),
    def('mixing_bowl', 'mixing bowl', 'mixing bowls', 'Kitchen', 84, 72, true, '#4ecdc4', 'a', 'ceramic cook bake', (c) => `<circle cx="50" cy="50" r="37" fill="${c}" ${S}/><circle cx="50" cy="50" r="28" fill="${shadeHex(c, -20)}" ${S}/><circle cx="50" cy="50" r="20" fill="${shadeHex(c, -30)}" opacity="0.35"/>${G.glint(38, 36, 10, 4, 0.42)}`),
    def('olive_oil', 'olive oil', 'olive oil', 'Kitchen', 52, 92, false, '#84cc16', 'an', 'bottle cook glass', () => `<rect x="42" y="13" width="16" height="22" rx="3" fill="#b45309" ${S}/><rect x="27" y="34" width="46" height="54" rx="11" fill="#84cc16" ${S}/>${G.bevel(27, 34, 46, 54, 11)}${G.labelBand(31, 50, 38, 22, 'OIL', '#fef9c3')}${G.glint(36, 42, 3, 12, 0.45, 0)}`),
    def('tea_towel', 'tea towel', 'tea towels', 'Kitchen', 84, 66, true, '#ef4444', 'a', 'linen cloth kitchen', (c) => `<rect x="12" y="22" width="76" height="56" rx="8" fill="url(#gPaper)" ${S}/><rect x="12" y="34" width="76" height="9" fill="${c}"/><rect x="12" y="54" width="76" height="7" fill="${c}"/>${G.stitch('M16 26 H84 M16 74 H84', '#94a3b8', 0.5)}<rect x="12" y="22" width="76" height="56" rx="8" fill="none" ${S}/>`),
    def('skillet', 'skillet', 'skillets', 'Kitchen', 96, 68, false, '#1e293b', 'a', 'pan iron fry cook', () => `<rect x="64" y="44" width="30" height="12" rx="5" fill="url(#gMetalDark)" ${S}/><circle cx="88" cy="50" r="2.8" fill="#fffdf7" ${S_FINE}/><circle cx="42" cy="50" r="33" fill="url(#gMetalDark)" ${S}/><circle cx="42" cy="50" r="25" fill="#1e293b" ${S_THIN}/>${G.glint(31, 39, 9, 4, 0.25)}`),
    def('wooden_spoon', 'wooden spoon', 'wooden spoons', 'Kitchen', 88, 38, false, '#d4a373', 'a', 'stir wood cook', () => `<rect x="8" y="46" width="52" height="8" rx="4" fill="url(#gWood)" ${S}/><ellipse cx="74" cy="50" rx="19" ry="12" fill="url(#gWood)" ${S}/><ellipse cx="75" cy="50" rx="12" ry="7" fill="#8b552a" opacity="0.28"/>`),
    def('whisk', 'whisk', 'whisks', 'Kitchen', 88, 42, false, '#cbd5e1', 'a', 'mix wire bake', () => `<rect x="8" y="44" width="34" height="12" rx="5" fill="#dc2626" ${S}/>${G.bevel(8, 44, 34, 12, 5)}<ellipse cx="66" cy="50" rx="24" ry="14" fill="none" ${S}/><ellipse cx="66" cy="50" rx="24" ry="6" fill="none" ${S}/>`),
    def('ceramic_plate', 'plate', 'plates', 'Kitchen', 86, 86, false, '#ffffff', 'a', 'dish porcelain', () => `<circle cx="50" cy="50" r="39" fill="url(#gCeramic)" ${S}/><circle cx="50" cy="50" r="26" fill="#ffffff" stroke="#cbd5e1" stroke-width="2.5"/>${G.glint(37, 34, 13, 4, 0.65)}`),
    def('salt_pepper', 'salt & pepper', 'shakers', 'Kitchen', 72, 62, false, '#cbd5e1', 'a', 'seasoning glass', () => `<rect x="19" y="28" width="27" height="48" rx="8" fill="url(#gCeramic)" ${S}/><rect x="21" y="18" width="23" height="10" rx="3" fill="url(#gMetal)" ${S}/><rect x="54" y="28" width="27" height="48" rx="8" fill="url(#gMetalDark)" ${S}/><rect x="56" y="18" width="23" height="10" rx="3" fill="url(#gMetal)" ${S}/>`),
    def('measuring_cup', 'measuring cup', 'measuring cups', 'Kitchen', 78, 76, false, '#e0f2fe', 'a', 'glass pour bake', () => `<path d="M22 24 H70 L66 82 H26 Z" fill="url(#gGlass)" ${S}/><path d="M70 36 Q86 36 86 52 Q86 68 68 68" fill="none" stroke="#bae6fd" stroke-width="5"/><path d="M70 36 Q86 36 86 52 Q86 68 68 68" fill="none" ${S}/><path d="M32 40 H44 M32 54 H48 M32 68 H44" stroke="#ef4444" stroke-width="2.2"/>`),
    def('garlic', 'garlic', 'garlic bulbs', 'Kitchen', 60, 64, false, '#f5f0e6', 'a', 'vegetable cook', () => `<path d="M50 18 C46 30 24 44 26 66 C28 82 72 82 74 66 C76 44 54 30 50 18 Z" fill="url(#gPaper)" ${S}/><path d="M50 22 Q42 52 38 76 M50 22 Q58 52 62 76" stroke="#c8beac" stroke-width="1.8" fill="none"/>`),
    def('bell_pepper', 'bell pepper', 'bell peppers', 'Kitchen', 66, 70, true, '#ef4444', 'a', 'vegetable cook', (c) => `<path d="M50 26 V14" stroke="#22c55e" stroke-width="5" stroke-linecap="round"/><path d="M34 32 C20 32 18 68 34 80 C44 84 56 84 66 80 C82 68 80 32 66 32 C58 28 42 28 34 32 Z" fill="${c}" ${S}/><path d="M40 34 Q36 56 42 78 M60 34 Q64 56 58 78" stroke="${shadeHex(c, -26)}" stroke-width="2" fill="none" opacity="0.5"/>${G.glint(33, 47, 5, 10, 0.42)}`),
    def('carrot', 'carrot', 'carrots', 'Kitchen', 86, 50, false, '#f97316', 'a', 'vegetable root', () => `<path d="M74 44 L92 34 M74 50 L94 50 M74 56 L90 66" stroke="#22c55e" stroke-width="5" stroke-linecap="round"/><path d="M12 50 Q44 28 74 36 Q78 50 74 64 Q44 72 12 50 Z" fill="#f97316" ${S}/><path d="M32 42 V54 M48 39 V50 M62 46 V60" stroke="#c2410c" stroke-width="2" opacity="0.55"/>`),
    def('broccoli', 'broccoli', 'broccoli', 'Kitchen', 68, 72, false, '#22c55e', 'a', 'vegetable green', () => `<rect x="40" y="52" width="20" height="32" rx="6" fill="#86efac" ${S}/><circle cx="34" cy="44" r="16" fill="#16a34a" ${S}/><circle cx="66" cy="44" r="16" fill="#16a34a" ${S}/><circle cx="50" cy="30" r="18" fill="#4ade80" ${S}/>`),
    def('tomato', 'tomato', 'tomatoes', 'Kitchen', 64, 62, false, '#ef4444', 'a', 'vegetable red', () => `<ellipse cx="50" cy="54" rx="32" ry="26" fill="#ef4444" ${S}/><path d="M50 28 L38 20 L48 24 L50 14 L52 24 L62 20 Z" fill="#22c55e" ${S}/>${G.glint(36, 44, 6, 4, 0.48)}`),
    def('teapot', 'teapot', 'teapots', 'Kitchen', 86, 76, true, '#38bdf8', 'a', 'tea kettle pour drink', (c) => `<path d="M74 44 Q90 36 90 54 Q90 70 72 68" fill="none" stroke="${c}" stroke-width="6"/><path d="M74 44 Q90 36 90 54 Q90 70 72 68" fill="none" ${S}/><path d="M22 52 L10 38 L22 44 Z" fill="${c}" ${S}/><circle cx="48" cy="56" r="26" fill="${c}" ${S}/>${G.glint(38, 44, 8, 5, 0.42)}<ellipse cx="48" cy="30" rx="14" ry="5" fill="${shadeHex(c, -20)}" ${S}/><circle cx="48" cy="22" r="4.5" fill="url(#gBrass)" ${S}/>`),
    def('rolling_pin', 'rolling pin', 'rolling pins', 'Kitchen', 108, 34, false, '#c48f5a', 'a', 'bake dough wood', () => `<rect x="4" y="43" width="18" height="14" rx="5" fill="url(#gWoodDark)" ${S}/><rect x="78" y="43" width="18" height="14" rx="5" fill="url(#gWoodDark)" ${S}/><rect x="20" y="36" width="60" height="28" rx="6" fill="url(#gWood)" ${S}/>${G.glint(50, 42, 22, 3, 0.35, 0)}`),
    def('colander', 'colander', 'colanders', 'Kitchen', 88, 66, true, '#ef4444', 'a', 'strainer pasta kitchen', (c) => `<rect x="8" y="40" width="14" height="8" rx="4" fill="url(#gMetal)" ${S}/><rect x="78" y="40" width="14" height="8" rx="4" fill="url(#gMetal)" ${S}/><path d="M18 44 Q20 82 50 82 Q80 82 82 44 Z" fill="${c}" ${S}/>${[36, 50, 64].map((x) => `<circle cx="${x}" cy="58" r="2.2" fill="#1a1a1a" opacity="0.45"/><circle cx="${x}" cy="68" r="2.2" fill="#1a1a1a" opacity="0.45"/>`).join('')}<ellipse cx="50" cy="44" rx="32" ry="7" fill="${shadeHex(c, -22)}" ${S}/>`),
    def('oven_mitt', 'oven mitt', 'oven mitts', 'Kitchen', 66, 86, true, '#f97316', 'an', 'bake glove heat kitchen', (c) => `<path d="M30 84 V38 C30 16 70 16 70 38 V84 Z" fill="${c}" ${S}/><path d="M30 56 L18 48 C14 44 18 36 24 38 L34 46" fill="${c}" ${S}/>${G.stitch('M34 74 H66 M36 28 L64 56 M64 28 L36 56', '#fff', 0.42)}<rect x="28" y="76" width="44" height="10" rx="3" fill="${shadeHex(c, -22)}" ${S}/>`),

    // ==================== TECH & AUDIO (20) ====================
    def('laptop', 'laptop', 'laptops', 'Tech & Audio', 132, 98, false, '#cbd5e1', 'a', 'computer screen desk', () => `<rect x="10" y="10" width="80" height="48" rx="5" fill="#1e293b" ${S}/><rect x="16" y="16" width="68" height="36" rx="2" fill="#38bdf8"/><rect x="22" y="34" width="12" height="14" fill="#fff" opacity="0.85"/><rect x="38" y="26" width="12" height="22" fill="#fde047" opacity="0.92"/><rect x="54" y="30" width="12" height="18" fill="#4ade80" opacity="0.92"/><path d="M10 58 H90 L96 86 H4 Z" fill="url(#gMetal)" ${S}/><rect x="18" y="63" width="64" height="10" rx="2" fill="#475569"/><rect x="40" y="76" width="20" height="6" rx="2" fill="#94a3b8"/>`),
    def('smartphone', 'smartphone', 'smartphones', 'Tech & Audio', 52, 84, true, '#1e293b', 'a', 'mobile phone app', (c) => `<rect x="24" y="8" width="52" height="84" rx="10" fill="${c}" ${S}/><rect x="28" y="15" width="44" height="66" rx="5" fill="#38bdf8"/><rect x="42" y="11" width="16" height="3" rx="1.5" fill="#64748b"/>${[[34, 24], [46, 24], [58, 24], [34, 36], [46, 36], [58, 36]].map(([x, y]) => `<rect x="${x}" y="${y}" width="8" height="8" rx="2" fill="#fff" opacity="0.88"/>`).join('')}${G.glint(38, 60, 4, 14, 0.25, -24)}`),
    def('earbuds_case', 'earbuds case', 'earbuds cases', 'Tech & Audio', 68, 62, false, '#ffffff', 'an', 'audio wireless music', () => `<rect x="18" y="28" width="64" height="48" rx="20" fill="url(#gCeramic)" ${S}/><path d="M18 46 H82" stroke="#1a1a1a" stroke-width="2"/><circle cx="38" cy="38" r="6" fill="#e2e8f0" ${S_THIN}/><circle cx="62" cy="38" r="6" fill="#e2e8f0" ${S_THIN}/><circle cx="50" cy="60" r="2.8" fill="#22c55e"/>`),
    def('headphones', 'headphones', 'headphones', 'Tech & Audio', 88, 82, true, '#ff6b9d', 'a', 'audio studio music', (c) => `<path d="M22 58 V46 A28 28 0 0 1 78 46 V58" fill="none" stroke="${c}" stroke-width="9.5" stroke-linecap="round"/><path d="M22 58 V46 A28 28 0 0 1 78 46 V58" fill="none" ${S}/><rect x="12" y="51" width="18" height="31" rx="8" fill="url(#gMetalDark)" ${S}/><rect x="70" y="51" width="18" height="31" rx="8" fill="url(#gMetalDark)" ${S}/>${G.glint(50, 20, 14, 3, 0.35, 0)}`),
    def('mouse', 'mouse', 'mice', 'Tech & Audio', 52, 78, true, '#f1f5f9', 'a', 'wireless computer desk', (c) => `<rect x="28" y="16" width="44" height="68" rx="22" fill="${c}" ${S}/>${G.bevel(28, 16, 44, 68, 22)}<line x1="50" y1="16" x2="50" y2="42" stroke="#1a1a1a" stroke-width="2"/><rect x="46" y="24" width="8" height="14" rx="4" fill="#334155"/>`),
    def('keyboard', 'keyboard', 'keyboards', 'Tech & Audio', 124, 52, false, '#e2e8f0', 'a', 'mechanical keys computer', () => `<rect x="4" y="26" width="92" height="48" rx="6" fill="url(#gMetalDark)" ${S}/>${Array.from({ length: 3 }, (_, r) => Array.from({ length: 8 }, (_, c) => `<rect x="${10 + c * 10.2}" y="${32 + r * 12.5}" width="8.5" height="9.5" rx="2" fill="${r === 0 && c === 0 ? '#ef4444' : r === 2 && c === 7 ? '#3b82f6' : '#f8fafc'}" stroke="#1a1a1a" stroke-width="1"/>`).join('')).join('')}`),
    def('smartwatch', 'smartwatch', 'smartwatches', 'Tech & Audio', 58, 84, true, '#1e293b', 'a', 'wearable time fitness', (c) => `<rect x="38" y="8" width="24" height="84" rx="6" fill="${c}" ${S}/><rect x="28" y="28" width="44" height="44" rx="10" fill="url(#gMetal)" ${S}/><rect x="32" y="32" width="36" height="36" rx="7" fill="#0f172a"/><text x="50" y="55" text-anchor="middle" font-size="11" font-weight="700" fill="#4ade80" font-family="JetBrains Mono,monospace">09:41</text>`),
    def('usb_drive', 'USB drive', 'USB drives', 'Tech & Audio', 78, 34, true, '#3b82f6', 'a', 'storage flash memory', (c) => `<rect x="14" y="36" width="52" height="28" rx="5" fill="${c}" ${S}/>${G.bevel(14, 36, 52, 28, 5)}<rect x="66" y="40" width="22" height="20" rx="2" fill="url(#gMetal)" ${S}/><rect x="72" y="44" width="5" height="5" fill="#1a1a1a"/>`),
    def('coiled_cable', 'charging cable', 'cables', 'Tech & Audio', 76, 72, false, '#e2e8f0', 'a', 'usb cord charger', () => `<circle cx="50" cy="50" r="28" fill="none" stroke="#334155" stroke-width="6"/><circle cx="50" cy="50" r="20" fill="none" stroke="#64748b" stroke-width="5"/><rect x="72" y="42" width="12" height="16" rx="3" fill="url(#gMetal)" ${S_THIN}/>`),
    def('power_adapter', 'power adapter', 'power adapters', 'Tech & Audio', 62, 64, false, '#f8fafc', 'a', 'charger wall plug', () => `<rect x="24" y="32" width="52" height="46" rx="10" fill="url(#gCeramic)" ${S}/><rect x="36" y="14" width="7" height="18" rx="2" fill="url(#gMetal)" ${S_THIN}/><rect x="57" y="14" width="7" height="18" rx="2" fill="url(#gMetal)" ${S_THIN}/>`),
    def('camera', 'camera', 'cameras', 'Tech & Audio', 92, 68, true, '#334155', 'a', 'photo lens travel', (c) => `<rect x="12" y="28" width="76" height="48" rx="8" fill="${c}" ${S}/>${G.bevel(12, 28, 76, 48, 8)}<rect x="36" y="20" width="26" height="10" rx="3" fill="url(#gMetal)" ${S}/><circle cx="50" cy="52" r="18" fill="url(#gMetal)" ${S}/><circle cx="50" cy="52" r="11" fill="#1d4ed8" ${S}/>${G.glint(46, 48, 3.2, 3.2, 0.8)}<circle cx="76" cy="38" r="4" fill="#fde047"/>`),
    def('tablet', 'tablet', 'tablets', 'Tech & Audio', 88, 106, false, '#1e293b', 'a', 'ipad screen tech', () => `<rect x="18" y="8" width="64" height="84" rx="8" fill="url(#gMetalDark)" ${S}/><rect x="24" y="16" width="52" height="68" rx="3" fill="url(#gPaper)"/><rect x="30" y="24" width="40" height="22" rx="3" fill="#38bdf8"/><path d="M30 56 H68 M30 66 H62 M30 74 H54" stroke="#94a3b8" stroke-width="2.5"/>`),
    def('power_bank', 'power bank', 'power banks', 'Tech & Audio', 62, 84, true, '#334155', 'a', 'battery charger travel', (c) => `<rect x="24" y="14" width="52" height="72" rx="10" fill="${c}" ${S}/>${G.bevel(24, 14, 52, 72, 10)}${[36, 44, 52, 60].map((x) => `<circle cx="${x}" cy="26" r="2.2" fill="#4ade80"/>`).join('')}`),
    def('sd_card', 'SD card', 'SD cards', 'Tech & Audio', 52, 64, false, '#1e293b', 'an', 'memory camera storage', () => `<polygon points="26,18 66,18 76,28 76,82 26,82" fill="url(#gMetalDark)" ${S}/>${G.labelBand(32, 36, 38, 32, '64GB', '#38bdf8')}`),
    def('bt_speaker', 'speaker', 'speakers', 'Tech & Audio', 86, 52, true, '#4ecdc4', 'a', 'bluetooth music audio', (c) => `<rect x="12" y="30" width="76" height="40" rx="18" fill="${c}" ${S}/><rect x="24" y="30" width="52" height="40" fill="#1a1a1a" opacity="0.22"/><text x="50" y="54" text-anchor="middle" font-size="14" font-weight="800" fill="#fff">+</text>`),
    def('desk_mic', 'microphone', 'microphones', 'Tech & Audio', 62, 86, false, '#1e293b', 'a', 'podcast audio studio', () => `<rect x="34" y="14" width="32" height="46" rx="16" fill="url(#gMetal)" ${S}/><line x1="34" y1="36" x2="66" y2="36" stroke="#1a1a1a" stroke-width="2"/><path d="M26 42 V52 A24 24 0 0 0 74 52 V42" fill="none" ${S}/><rect x="46" y="74" width="8" height="14" fill="#334155" ${S_THIN}/>`),
    def('game_controller', 'controller', 'controllers', 'Tech & Audio', 96, 62, true, '#334155', 'a', 'game console play', (c) => `<path d="M24 30 H76 Q88 30 90 52 L88 74 Q82 82 72 72 L64 60 H36 L28 72 Q18 82 12 74 L10 52 Q12 30 24 30 Z" fill="${c}" ${S}/><rect x="24" y="42" width="16" height="5" rx="2" fill="#e2e8f0"/><rect x="29.5" y="36.5" width="5" height="16" rx="2" fill="#e2e8f0"/><circle cx="68" cy="39" r="3" fill="#4ade80"/><circle cx="76" cy="46" r="3" fill="#ef4444"/><circle cx="68" cy="53" r="3" fill="#38bdf8"/><circle cx="60" cy="46" r="3" fill="#facc15"/>`),
    def('webcam', 'webcam', 'webcams', 'Tech & Audio', 72, 68, false, '#1e293b', 'a', 'video call camera', () => `<rect x="26" y="64" width="48" height="14" rx="5" fill="#475569" ${S}/><rect x="44" y="54" width="12" height="12" fill="#334155" ${S_THIN}/><rect x="16" y="24" width="68" height="34" rx="16" fill="url(#gMetalDark)" ${S}/><circle cx="50" cy="41" r="11" fill="url(#gMetal)" ${S}/><circle cx="50" cy="41" r="6" fill="#0ea5e9" ${S_THIN}/>${G.glint(48, 38, 2.2, 2.2, 0.8)}`),
    def('router', 'Wi-Fi router', 'Wi-Fi routers', 'Tech & Audio', 98, 66, true, '#f8fafc', 'a', 'internet network wifi', (c) => `<line x1="28" y1="54" x2="22" y2="16" stroke="#334155" stroke-width="5" stroke-linecap="round"/><line x1="72" y1="54" x2="78" y2="16" stroke="#334155" stroke-width="5" stroke-linecap="round"/><rect x="12" y="52" width="76" height="24" rx="7" fill="${c}" ${S}/>${[28, 38, 48, 58].map((x, i) => `<circle cx="${x}" cy="64" r="2.6" fill="${i === 2 ? '#38bdf8' : '#22c55e'}"/>`).join('')}`),
    def('vinyl_record', 'vinyl record', 'vinyl records', 'Tech & Audio', 76, 76, true, '#ec4899', 'a', 'music lp retro studio', (c) => `<circle cx="50" cy="50" r="37" fill="#0f172a" ${S}/><circle cx="50" cy="50" r="30" fill="none" stroke="#334155" stroke-width="1.2"/><circle cx="50" cy="50" r="24" fill="none" stroke="#334155" stroke-width="1.2"/><circle cx="50" cy="50" r="14" fill="${c}" ${S_THIN}/><circle cx="50" cy="50" r="3.5" fill="#fffdf7"/>${G.glint(36, 36, 12, 3, 0.28, -45)}`),

    // ==================== TRAVEL & OUTDOORS (20) ====================
    def('passport', 'passport', 'passports', 'Travel & Outdoors', 68, 84, true, '#1d4ed8', 'a', 'id trip airport', (c) => `<rect x="20" y="12" width="60" height="76" rx="6" fill="${c}" ${S}/>${G.bevel(20, 12, 60, 76, 6)}<circle cx="50" cy="48" r="14" fill="none" stroke="url(#gBrass)" stroke-width="2.5"/><path d="M36 48 H64 M50 34 V62" stroke="url(#gBrass)" stroke-width="1.6"/>`),
    def('boarding_pass', 'boarding pass', 'boarding passes', 'Travel & Outdoors', 98, 50, false, '#fffdf7', 'a', 'flight ticket airport', () => `<rect x="6" y="28" width="88" height="44" rx="6" fill="url(#gPaper)" ${S}/><rect x="6" y="28" width="88" height="12" rx="4" fill="#2563eb" ${S}/><line x1="66" y1="28" x2="66" y2="72" stroke="#1a1a1a" stroke-width="2" stroke-dasharray="4 3"/>${[18, 24, 30, 36, 42].map((x) => `<rect x="${x}" y="48" width="3" height="16" fill="#1a1a1a"/>`).join('')}`),
    def('folded_map', 'map', 'maps', 'Travel & Outdoors', 90, 74, false, '#fef3c7', 'a', 'guide travel', () => `<polygon points="10,20 36,12 64,22 90,14 90,82 64,90 36,80 10,88" fill="#fef3c7" ${S}/><line x1="36" y1="12" x2="36" y2="80" stroke="#1a1a1a" stroke-width="1.8"/><line x1="64" y1="22" x2="64" y2="90" stroke="#1a1a1a" stroke-width="1.8"/><path d="M18 58 Q48 36 82 54" stroke="#ef4444" stroke-width="3" fill="none" stroke-dasharray="5 4"/><circle cx="72" cy="50" r="4.5" fill="#ef4444" ${S_THIN}/>`),
    def('suitcase', 'suitcase', 'suitcases', 'Travel & Outdoors', 86, 92, true, '#3b82f6', 'a', 'luggage bag travel', (c) => `<rect x="38" y="10" width="24" height="14" rx="4" fill="none" ${S}/><rect x="18" y="22" width="64" height="68" rx="10" fill="${c}" ${S}/>${G.bevel(18, 22, 64, 68, 10)}<line x1="34" y1="22" x2="34" y2="90" stroke="${shadeHex(c, -22)}" stroke-width="3"/><line x1="66" y1="22" x2="66" y2="90" stroke="${shadeHex(c, -22)}" stroke-width="3"/>`),
    def('sunglasses', 'sunglasses', 'sunglasses', 'Travel & Outdoors', 94, 44, true, '#1a1a1a', 'a', 'summer shades beach', (c) => `<rect x="10" y="34" width="34" height="24" rx="10" fill="${c}" ${S}/><rect x="56" y="34" width="34" height="24" rx="10" fill="${c}" ${S}/><path d="M44 42 Q50 36 56 42" fill="none" ${S}/>${G.glint(24, 42, 8, 3, 0.42)}${G.glint(70, 42, 8, 3, 0.42)}`),
    def('compass', 'compass', 'compasses', 'Travel & Outdoors', 68, 68, false, '#eab308', 'a', 'navigation hiking', () => `<circle cx="50" cy="50" r="35" fill="url(#gBrass)" ${S}/><circle cx="50" cy="50" r="25" fill="url(#gPaper)" ${S}/><polygon points="50,27 57,50 50,54 43,50" fill="#ef4444" ${S_THIN}/><polygon points="50,73 57,50 50,46 43,50" fill="#334155" ${S_THIN}/>`),
    def('thermos', 'thermos', 'thermoses', 'Travel & Outdoors', 56, 90, true, '#2563eb', 'a', 'flask bottle camping', (c) => `<rect x="30" y="26" width="40" height="64" rx="10" fill="${c}" ${S}/>${G.bevel(30, 26, 40, 64, 10)}<rect x="32" y="14" width="36" height="14" rx="4" fill="url(#gMetal)" ${S}/>${G.glint(40, 48, 3, 18, 0.42, 0)}`),
    def('whistle', 'whistle', 'whistles', 'Travel & Outdoors', 72, 50, false, '#cbd5e1', 'a', 'metal sport coach', () => `<circle cx="42" cy="52" r="20" fill="url(#gMetal)" ${S}/><rect x="52" y="38" width="32" height="16" rx="4" fill="url(#gMetal)" ${S}/>${G.glint(36, 42, 6, 3, 0.55)}`),
    def('binoculars', 'binoculars', 'binoculars', 'Travel & Outdoors', 86, 74, false, '#1e293b', 'a', 'outdoor zoom safari', () => `<rect x="18" y="22" width="26" height="58" rx="8" fill="url(#gMetalDark)" ${S}/><rect x="56" y="22" width="26" height="58" rx="8" fill="url(#gMetalDark)" ${S}/><rect x="40" y="42" width="20" height="16" fill="#334155" ${S}/><circle cx="31" cy="70" r="8" fill="#0ea5e9" ${S_THIN}/><circle cx="69" cy="70" r="8" fill="#0ea5e9" ${S_THIN}/>`),
    def('rolled_mat', 'picnic mat', 'picnic mats', 'Travel & Outdoors', 92, 50, true, '#ef4444', 'a', 'camping blanket', (c) => `<rect x="10" y="30" width="80" height="40" rx="14" fill="${c}" ${S}/><ellipse cx="82" cy="50" rx="8" ry="20" fill="url(#gPaper)" ${S}/><rect x="32" y="30" width="8" height="40" fill="url(#gWoodDark)"/><rect x="60" y="30" width="8" height="40" fill="url(#gWoodDark)"/>`),
    def('baseball_cap', 'baseball cap', 'baseball caps', 'Travel & Outdoors', 88, 68, true, '#3b82f6', 'a', 'hat sun sport', (c) => `<path d="M18 58 A32 32 0 0 1 82 58 Z" fill="${c}" ${S}/><path d="M16 58 Q50 76 84 58 Z" fill="${shadeHex(c, -22)}" ${S}/><circle cx="50" cy="26" r="4" fill="${shadeHex(c, -25)}" ${S_THIN}/>`),
    def('umbrella', 'umbrella', 'umbrellas', 'Travel & Outdoors', 96, 42, true, '#ec4899', 'an', 'rain folded weather', (c) => `<path d="M12 50 L74 42 V58 Z" fill="${c}" ${S}/><rect x="74" y="46" width="16" height="8" rx="4" fill="url(#gWood)" ${S}/>`),
    def('flashlight', 'flashlight', 'flashlights', 'Travel & Outdoors', 90, 42, false, '#334155', 'a', 'torch light camping', () => `<rect x="12" y="42" width="54" height="18" rx="4" fill="url(#gMetalDark)" ${S}/><polygon points="66,36 86,32 86,68 66,64" fill="url(#gMetal)" ${S}/><ellipse cx="86" cy="50" rx="4" ry="16" fill="#fef08a"/>`),
    def('carabiner', 'carabiner', 'carabiners', 'Travel & Outdoors', 56, 78, true, '#f97316', 'a', 'climbing clip hike', (c) => `<path d="M50 14 C72 14 78 38 72 62 C68 78 58 86 48 86 C34 86 24 72 28 52 C32 32 38 14 50 14 Z" fill="none" stroke="${c}" stroke-width="10"/><path d="M50 14 C72 14 78 38 72 62 C68 78 58 86 48 86 C34 86 24 72 28 52 C32 32 38 14 50 14 Z" fill="none" ${S}/>`),
    def('enamel_mug', 'enamel mug', 'enamel mugs', 'Travel & Outdoors', 72, 72, true, '#ef4444', 'an', 'camping cup drink', (c) => `<path d="M70 40 Q86 40 86 52 Q86 64 70 64" fill="none" stroke="${c}" stroke-width="6"/><path d="M70 40 Q86 40 86 52 Q86 64 70 64" fill="none" ${S}/><rect x="22" y="28" width="48" height="54" rx="10" fill="${c}" ${S}/><ellipse cx="46" cy="28" rx="24" ry="7" fill="url(#gCeramic)" ${S}/>`),
    def('luggage_tag', 'luggage tag', 'luggage tags', 'Travel & Outdoors', 74, 48, true, '#b45309', 'a', 'bag name travel', (c) => `<path d="M12 32 H70 L88 50 L70 68 H12 Z" fill="${c}" ${S}/><circle cx="72" cy="50" r="4" fill="#fffdf7" ${S_THIN}/>${G.labelBand(20, 40, 38, 20, 'TAG', '#fffdf7')}`),
    def('tent', 'tent', 'tents', 'Travel & Outdoors', 98, 74, true, '#22c55e', 'a', 'camping outdoor nature', (c) => `<polygon points="10,78 50,18 90,78" fill="${c}" ${S}/><polygon points="50,18 90,78 50,78" fill="${shadeHex(c, -20)}" ${S}/><polygon points="38,78 50,48 62,78" fill="#1e293b" ${S_THIN}/>`),
    def('lantern', 'lantern', 'lanterns', 'Travel & Outdoors', 58, 86, true, '#eab308', 'a', 'camping light outdoor', (c) => `<path d="M34 24 A16 16 0 0 1 66 24" fill="none" stroke="#334155" stroke-width="4"/><rect x="28" y="34" width="44" height="40" rx="8" fill="#fef08a" ${S}/><rect x="24" y="24" width="52" height="12" rx="4" fill="${c}" ${S}/><rect x="24" y="72" width="52" height="14" rx="4" fill="${c}" ${S}/><path d="M50 42 Q58 54 50 64 Q42 54 50 42 Z" fill="#f97316"/>`),
    def('backpack', 'backpack', 'backpacks', 'Travel & Outdoors', 78, 92, true, '#ef4444', 'a', 'bag school travel', (c) => `<path d="M38 18 V12 A12 12 0 0 1 62 12 V18" fill="none" stroke="#334155" stroke-width="5"/><rect x="20" y="18" width="60" height="72" rx="18" fill="${c}" ${S}/>${G.bevel(20, 18, 60, 72, 18)}<rect x="28" y="50" width="44" height="28" rx="8" fill="${shadeHex(c, -18)}" ${S}/><rect x="34" y="58" width="32" height="3" fill="url(#gBrass)"/>`),
    def('bicycle_helmet', 'helmet', 'helmets', 'Travel & Outdoors', 84, 62, true, '#38bdf8', 'a', 'bike safety sport', (c) => `<path d="M12 62 C12 24 88 24 88 62 Z" fill="${c}" ${S}/><rect x="26" y="42" width="12" height="8" rx="4" fill="#0f172a"/><rect x="46" y="36" width="14" height="8" rx="4" fill="#0f172a"/><rect x="66" y="44" width="10" height="8" rx="4" fill="#0f172a"/><rect x="10" y="60" width="80" height="8" rx="4" fill="url(#gMetalDark)" ${S}/>`),

    // ==================== TOOLS & HARDWARE (17) ====================
    def('hammer', 'hammer', 'hammers', 'Tools & Hardware', 94, 70, false, '#c48f5a', 'a', 'claw nail tool', () => `<rect x="44" y="34" width="12" height="56" rx="5" fill="url(#gWood)" ${S}/><path d="M22 18 H68 Q80 20 82 32 Q66 28 58 34 H22 Z" fill="url(#gMetal)" ${S}/>`),
    def('adj_wrench', 'wrench', 'wrenches', 'Tools & Hardware', 92, 42, false, '#cbd5e1', 'a', 'spanner fix tool', () => `<path d="M24 44 H76 A12 12 0 1 1 76 56 H24 A12 12 0 1 1 24 44 Z" fill="url(#gMetal)" ${S}/>`),
    def('screwdriver', 'screwdriver', 'screwdrivers', 'Tools & Hardware', 94, 34, true, '#f97316', 'a', 'fix tool', (c) => `<rect x="10" y="38" width="36" height="24" rx="8" fill="${c}" ${S}/>${G.ribs(16, 40, 40, 20, 6, '#1a1a1a', 0.25)}<rect x="46" y="47" width="40" height="6" fill="url(#gMetal)" ${S}/><rect x="84" y="45" width="8" height="10" fill="#64748b" ${S}/>`),
    def('tape_measure', 'tape measure', 'tape measures', 'Tools & Hardware', 74, 70, true, '#facc15', 'a', 'measure tool', (c) => `<rect x="18" y="24" width="54" height="52" rx="16" fill="${c}" ${S}/>${G.bevel(18, 24, 54, 52, 16)}<circle cx="45" cy="50" r="12" fill="#1e293b"/><rect x="72" y="64" width="18" height="10" fill="url(#gMetal)" ${S}/>`),
    def('spirit_level', 'spirit level', 'spirit levels', 'Tools & Hardware', 108, 32, false, '#facc15', 'a', 'bubble straight tool', () => `<rect x="6" y="38" width="88" height="24" rx="4" fill="#facc15" ${S}/><rect x="38" y="42" width="24" height="16" rx="3" fill="#bef264" ${S_THIN}/><circle cx="50" cy="50" r="4" fill="#fffdf7"/>`),
    def('blueprint', 'blueprint', 'blueprints', 'Tools & Hardware', 102, 72, false, '#2563eb', 'a', 'plan paper build', () => `<rect x="10" y="18" width="80" height="64" rx="5" fill="#2563eb" ${S}/><rect x="18" y="26" width="64" height="48" fill="none" stroke="#93c5fd" stroke-width="1.8"/><line x1="48" y1="26" x2="48" y2="74" stroke="#93c5fd" stroke-width="1.8"/>`),
    def('pliers', 'pliers', 'pliers', 'Tools & Hardware', 86, 60, true, '#ef4444', 'a', 'grip cut tool', (c) => `<path d="M18 76 Q32 52 50 48 L78 36" fill="none" stroke="${c}" stroke-width="8" stroke-linecap="round"/><path d="M18 24 Q32 48 50 52 L78 64" fill="none" stroke="${c}" stroke-width="8" stroke-linecap="round"/>${G.rivet(50, 50, 5.5)}`),
    def('nails_screws', 'nails & screws', 'nails', 'Tools & Hardware', 68, 60, false, '#94a3b8', 'a', 'hardware metal', () => `<rect x="24" y="26" width="6" height="44" rx="2" fill="url(#gMetal)" ${S_THIN}/><rect x="46" y="26" width="6" height="44" rx="2" fill="url(#gMetal)" ${S_THIN}/><rect x="68" y="26" width="6" height="44" rx="2" fill="url(#gMetal)" ${S_THIN}/>`),
    def('hex_key', 'hex key', 'hex keys', 'Tools & Hardware', 74, 48, false, '#64748b', 'a', 'allen tool', () => `<path d="M22 24 V66 H82" fill="none" stroke="#475569" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><path d="M22 24 V66 H82" fill="none" ${S}/>`),
    def('putty_knife', 'putty knife', 'putty knives', 'Tools & Hardware', 92, 50, false, '#cbd5e1', 'a', 'scrape tool', () => `<rect x="10" y="42" width="38" height="16" rx="5" fill="url(#gWood)" ${S}/><polygon points="48,44 90,26 90,74 48,56" fill="url(#gMetal)" ${S}/>`),
    def('c_clamp', 'C-clamp', 'C-clamps', 'Tools & Hardware', 72, 82, false, '#475569', 'a', 'metal hold tool', () => `<path d="M68 20 H26 V80 H68" fill="none" stroke="#475569" stroke-width="12" stroke-linejoin="round"/><path d="M68 20 H26 V80 H68" fill="none" ${S}/><line x1="68" y1="34" x2="68" y2="86" stroke="url(#gMetal)" stroke-width="5"/>`),
    def('duct_tape', 'duct tape', 'duct tape', 'Tools & Hardware', 68, 68, false, '#94a3b8', 'a', 'roll gray tool', () => `<circle cx="50" cy="50" r="34" fill="url(#gMetal)" ${S}/><circle cx="50" cy="50" r="15" fill="#fffdf7" ${S}/>`),
    def('utility_knife', 'utility knife', 'utility knives', 'Tools & Hardware', 90, 34, true, '#f97316', 'a', 'cutter tool', (c) => `<rect x="12" y="38" width="60" height="24" rx="6" fill="${c}" ${S}/><polygon points="72,42 92,42 84,58 72,58" fill="url(#gMetal)" ${S}/>`),
    def('work_gloves', 'work gloves', 'work gloves', 'Tools & Hardware', 80, 84, false, '#e6ccb2', 'a', 'hand safety tool', () => `<path d="M30 84 V44 A6 6 0 0 1 42 44 V34 A6 6 0 0 1 54 34 V38 A6 6 0 0 1 66 38 V52 L76 46 A6 6 0 0 1 82 56 L68 84 Z" fill="#e6ccb2" ${S}/>`),
    def('handsaw', 'handsaw', 'handsaws', 'Tools & Hardware', 110, 48, false, '#cbd5e1', 'a', 'cut wood tool', () => `<polygon points="34,36 96,42 96,54 34,64" fill="url(#gMetal)" ${S}/><rect x="8" y="30" width="28" height="38" rx="6" fill="url(#gWood)" ${S}/><rect x="15" y="40" width="12" height="18" rx="4" fill="#fffdf7" ${S_THIN}/>`),
    def('paint_roller', 'paint roller', 'paint rollers', 'Tools & Hardware', 86, 78, true, '#38bdf8', 'a', 'paint wall tool', (c) => `<rect x="18" y="16" width="64" height="22" rx="10" fill="${c}" ${S}/><path d="M82 27 H90 V48 L50 56 V68" fill="none" stroke="url(#gMetal)" stroke-width="5"/><rect x="42" y="64" width="16" height="28" rx="6" fill="url(#gWoodDark)" ${S}/>`),
    def('padlock', 'padlock', 'padlocks', 'Tools & Hardware', 60, 76, false, '#eab308', 'a', 'lock security brass', () => `<path d="M32 42 V28 A18 18 0 0 1 68 28 V42" fill="none" stroke="url(#gMetal)" stroke-width="8"/><path d="M32 42 V28 A18 18 0 0 1 68 28 V42" fill="none" ${S}/><rect x="22" y="40" width="56" height="44" rx="8" fill="url(#gBrass)" ${S}/><circle cx="50" cy="59" r="5.5" fill="#1a1a1a"/><rect x="47.5" y="62" width="5" height="11" rx="2" fill="#1a1a1a"/>`),

    // ==================== SCIENCE & LAB (17) ====================
    def('beaker', 'beaker', 'beakers', 'Science & Lab', 64, 78, false, '#38bdf8', 'a', 'glass lab chemistry', () => `<path d="M24 20 H76 L72 84 H28 Z" fill="url(#gGlass)" ${S}/><rect x="30" y="50" width="40" height="31" rx="2" fill="url(#gWater)"/><path d="M32 36 H44 M32 50 H48 M32 64 H44" stroke="#1a1a1a" stroke-width="2"/>`),
    def('flask', 'flask', 'flasks', 'Science & Lab', 68, 82, true, '#a855f7', 'a', 'erlenmeyer lab', (c) => `<rect x="42" y="14" width="16" height="24" fill="url(#gGlass)" ${S}/><polygon points="42,38 20,84 80,84 58,38" fill="url(#gGlass)" ${S}/><polygon points="31,62 22,82 78,82 69,62" fill="${c}" opacity="0.82"/>`),
    def('test_tube_rack', 'test tubes', 'test tubes', 'Science & Lab', 90, 74, false, '#d4a373', 'a', 'lab stand chemistry', () => `<rect x="20" y="18" width="12" height="58" rx="6" fill="#ff6b9d" ${S}/><rect x="44" y="18" width="12" height="58" rx="6" fill="#a3e635" ${S}/><rect x="68" y="18" width="12" height="58" rx="6" fill="#38bdf8" ${S}/><rect x="10" y="66" width="80" height="12" rx="4" fill="url(#gWood)" ${S}/>`),
    def('microscope', 'microscope', 'microscopes', 'Science & Lab', 80, 92, false, '#f1f5f9', 'a', 'biology lab science', () => `<rect x="22" y="76" width="56" height="12" rx="4" fill="url(#gMetalDark)" ${S}/><path d="M62 76 V34 Q62 20 44 20" fill="none" stroke="url(#gMetal)" stroke-width="10" stroke-linecap="round"/><rect x="32" y="16" width="16" height="36" rx="4" transform="rotate(20 40 34)" fill="url(#gCeramic)" ${S}/><rect x="24" y="56" width="38" height="6" rx="2" fill="#1a1a1a"/>`),
    def('goggles', 'safety goggles', 'safety goggles', 'Science & Lab', 88, 50, false, '#bae6fd', 'a', 'eye lab safety', () => `<rect x="12" y="30" width="76" height="40" rx="16" fill="url(#gGlass)" ${S}/><path d="M44 68 L50 56 L56 68" fill="#1a1a1a"/>${G.glint(32, 42, 10, 4, 0.55)}`),
    def('dropper', 'dropper', 'droppers', 'Science & Lab', 78, 36, false, '#ef4444', 'a', 'pipet lab', () => `<rect x="12" y="40" width="24" height="20" rx="10" fill="#ef4444" ${S}/><polygon points="36,44 86,48 86,52 36,56" fill="url(#gGlass)" ${S}/>`),
    def('petri_dish', 'petri dish', 'petri dishes', 'Science & Lab', 68, 68, false, '#4ade80', 'a', 'agar lab biology', () => `<circle cx="50" cy="50" r="32" fill="url(#gGlass)" ${S}/><circle cx="42" cy="46" r="8" fill="#4ade80" opacity="0.75"/><circle cx="60" cy="58" r="6" fill="#facc15" opacity="0.8"/>`),
    def('clipboard', 'clipboard', 'clipboards', 'Science & Lab', 76, 90, false, '#c48f5a', 'a', 'data lab notes', () => `<rect x="16" y="16" width="68" height="74" rx="6" fill="url(#gWood)" ${S}/><rect x="24" y="26" width="52" height="56" rx="3" fill="url(#gPaper)" ${S}/><rect x="36" y="10" width="28" height="14" rx="4" fill="url(#gMetal)" ${S}/>`),
    def('magnet', 'magnet', 'magnets', 'Science & Lab', 68, 72, false, '#ef4444', 'a', 'physics lab', () => `<path d="M24 26 V56 A26 26 0 0 0 76 56 V26" fill="none" stroke="#ef4444" stroke-width="14"/><rect x="17" y="18" width="14" height="12" fill="url(#gMetal)" ${S_THIN}/><rect x="69" y="18" width="14" height="12" fill="url(#gMetal)" ${S_THIN}/>`),
    def('magnifying_glass', 'magnifying glass', 'magnifying glasses', 'Science & Lab', 78, 78, false, '#bae6fd', 'a', 'lens look detective', () => `<line x1="60" y1="60" x2="86" y2="86" stroke="url(#gWoodDark)" stroke-width="10" stroke-linecap="round"/><circle cx="42" cy="42" r="26" fill="url(#gGlass)" ${S}/>${G.glint(34, 32, 8, 4, 0.6)}`),
    def('burner', 'spirit lamp', 'spirit lamps', 'Science & Lab', 64, 74, false, '#eab308', 'a', 'lab heat flame', () => `<ellipse cx="50" cy="70" rx="28" ry="18" fill="url(#gBrass)" ${S}/><rect x="44" y="34" width="12" height="18" fill="#fffdf7" ${S_THIN}/><path d="M50 12 Q60 28 50 36 Q40 28 50 12 Z" fill="#f97316" ${S_THIN}/>`),
    def('thermometer', 'thermometer', 'thermometers', 'Science & Lab', 88, 36, false, '#f8fafc', 'a', 'temp lab clinic', () => `<rect x="12" y="38" width="46" height="24" rx="6" fill="url(#gCeramic)" ${S}/><rect x="58" y="47" width="32" height="6" fill="url(#gMetal)" ${S}/><text x="35" y="54" text-anchor="middle" font-size="9" font-weight="700" fill="#1a1a1a" font-family="JetBrains Mono,monospace">24.5°</text>`),
    def('mortar_pestle', 'mortar & pestle', 'mortars', 'Science & Lab', 74, 70, false, '#94a3b8', 'a', 'grind lab', () => `<path d="M18 46 Q18 82 50 82 Q82 82 82 46 Z" fill="url(#gMetal)" ${S}/><rect x="54" y="18" width="12" height="44" rx="6" transform="rotate(28 60 40)" fill="url(#gCeramic)" ${S}/>`),
    def('grad_cylinder', 'graduated cylinder', 'cylinders', 'Science & Lab', 48, 96, false, '#38bdf8', 'a', 'measure lab', () => `<rect x="38" y="10" width="24" height="72" rx="4" fill="url(#gGlass)" ${S}/><rect x="40" y="46" width="20" height="34" fill="url(#gWater)"/><rect x="26" y="80" width="48" height="10" rx="3" fill="url(#gMetal)" ${S}/>`),
    def('globe', 'globe', 'globes', 'Science & Lab', 74, 88, false, '#38bdf8', 'a', 'earth geography school', () => `<rect x="34" y="78" width="32" height="10" rx="4" fill="url(#gWoodDark)" ${S}/><path d="M50 78 V68" stroke="url(#gBrass)" stroke-width="6"/><path d="M26 22 A30 30 0 0 1 74 64" fill="none" stroke="url(#gBrass)" stroke-width="5"/><circle cx="50" cy="44" r="24" fill="#38bdf8" ${S}/><path d="M36 32 Q46 38 42 52 Q36 56 30 46 Z M56 30 Q68 38 64 56 Q56 54 58 42 Z" fill="#4ade80"/>${G.glint(41, 32, 6, 4, 0.45)}`),
    def('telescope', 'telescope', 'telescopes', 'Science & Lab', 96, 68, true, '#3b82f6', 'a', 'stars space astronomy', (c) => `<line x1="50" y1="54" x2="30" y2="86" stroke="#334155" stroke-width="5" stroke-linecap="round"/><line x1="50" y1="54" x2="70" y2="86" stroke="#334155" stroke-width="5" stroke-linecap="round"/><polygon points="14,50 86,26 92,42 18,62" fill="${c}" ${S}/><rect x="82" y="24" width="12" height="20" rx="2" transform="rotate(-18 88 34)" fill="url(#gMetal)" ${S}/>`),
    def('prism', 'prism', 'prisms', 'Science & Lab', 76, 68, false, '#e0f2fe', 'a', 'light rainbow physics', () => `<polygon points="50,14 14,80 86,80" fill="url(#gGlass)" ${S}/><line x1="58" y1="48" x2="94" y2="40" stroke="#ef4444" stroke-width="3"/><line x1="60" y1="52" x2="94" y2="50" stroke="#facc15" stroke-width="3"/><line x1="62" y1="56" x2="94" y2="60" stroke="#22c55e" stroke-width="3"/><line x1="64" y1="60" x2="94" y2="70" stroke="#3b82f6" stroke-width="3"/>`),

    // ==================== ART & CRAFT (17) ====================
    def('paint_palette', 'paint palette', 'paint palettes', 'Art & Craft', 94, 76, false, '#e3b888', 'a', 'art wood paint', () => `<path d="M50 14 C22 14 10 34 12 56 C14 78 34 86 58 84 C74 82 88 70 86 56 C84 46 72 48 68 42 C64 34 82 28 76 18 C70 12 60 14 50 14 Z" fill="url(#gWood)" ${S}/>${[[30, 34, '#ff6b6b'], [48, 28, '#ffd166'], [28, 54, '#4ecdc4'], [42, 68, '#5c80bc'], [64, 68, '#9b72cf']].map(([x, y, col]) => `<circle cx="${x}" cy="${y}" r="6.5" fill="${col}" ${S_THIN}/>${G.glint(x - 2, y - 2, 2, 1.5, 0.55)}`).join('')}<circle cx="62" cy="38" r="5" fill="#fff"/>`),
    def('paintbrushes', 'paintbrushes', 'paintbrushes', 'Art & Craft', 88, 62, false, '#e09f3e', 'a', 'art brush', () => `<rect x="10" y="28" width="60" height="8" rx="4" fill="#ef4444" ${S_THIN}/><rect x="10" y="46" width="60" height="8" rx="4" fill="#3b82f6" ${S_THIN}/><rect x="10" y="64" width="60" height="8" rx="4" fill="#eab308" ${S_THIN}/><path d="M70 28 Q88 26 88 32 Q88 38 70 36 Z" fill="#1a1a1a"/><path d="M70 46 Q88 44 88 50 Q88 56 70 54 Z" fill="#4ecdc4"/><path d="M70 64 Q88 62 88 68 Q88 74 70 72 Z" fill="#f97316"/>`),
    def('colored_pencils', 'colored pencils', 'colored pencils', 'Art & Craft', 84, 78, false, '#ff6b6b', 'a', 'draw crayons art', () => `${['#ff6b6b', '#ffd166', '#4ade80', '#38bdf8', '#a855f7'].map((col, i) => `<rect x="${14 + i * 15}" y="28" width="12" height="58" rx="2" fill="${col}" ${S_THIN}/><polygon points="${14 + i * 15},28 ${20 + i * 15},12 ${26 + i * 15},28" fill="#f3d5b5" ${S_THIN}/>`).join('')}`),
    def('watercolor_tin', 'watercolor tin', 'watercolor tins', 'Art & Craft', 96, 68, false, '#f8fafc', 'a', 'paint box art', () => `<rect x="10" y="22" width="80" height="56" rx="6" fill="url(#gCeramic)" ${S}/>${['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#6366f1', '#a855f7', '#ec4899'].map((col, i) => `<rect x="${16 + (i % 4) * 17.5}" y="${30 + Math.floor(i / 4) * 20}" width="14" height="14" rx="2" fill="${col}" ${S_THIN}/>`).join('')}`),
    def('water_jar', 'water jar', 'water jars', 'Art & Craft', 64, 78, false, '#7dd3fc', 'a', 'mason glass art', () => `<rect x="26" y="20" width="48" height="66" rx="10" fill="url(#gGlass)" ${S}/><rect x="29" y="42" width="42" height="41" rx="7" fill="url(#gWater)"/><ellipse cx="50" cy="20" rx="24" ry="7" fill="url(#gCeramic)" ${S}/>`),
    def('washi_tape', 'washi tape', 'washi tapes', 'Art & Craft', 76, 56, true, '#ff8fab', 'a', 'craft decor', (c) => `<circle cx="34" cy="50" r="22" fill="${c}" ${S}/><circle cx="34" cy="50" r="10" fill="#fffdf7" ${S}/><circle cx="68" cy="50" r="20" fill="#4ecdc4" ${S}/><circle cx="68" cy="50" r="9" fill="#fffdf7" ${S}/>`),
    def('yarn_ball', 'yarn ball', 'yarn balls', 'Art & Craft', 70, 70, true, '#ec4899', 'a', 'knit wool craft', (c) => `<circle cx="50" cy="50" r="30" fill="${c}" ${S}/><path d="M26 42 Q50 28 74 42 M24 56 Q50 70 76 56 M36 24 Q50 50 64 76" stroke="#fff" stroke-width="2" fill="none" opacity="0.5"/>`),
    def('paint_tube', 'paint tube', 'paint tubes', 'Art & Craft', 82, 38, true, '#3b82f6', 'a', 'acrylic art', (c) => `<polygon points="14,34 74,40 74,60 14,66" fill="url(#gMetal)" ${S}/><rect x="26" y="40" width="32" height="20" fill="${c}"/><rect x="74" y="44" width="12" height="12" rx="2" fill="${c}" ${S}/>`),
    def('sketchbook', 'sketchbook', 'sketchbooks', 'Art & Craft', 90, 74, true, '#f8fafc', 'a', 'draw pad art', (c) => `<rect x="12" y="18" width="76" height="64" rx="6" fill="${c}" ${S}/><rect x="12" y="18" width="76" height="12" rx="4" fill="#ff9f43" ${S}/><path d="M26 58 Q44 38 62 56 T78 48" stroke="#64748b" stroke-width="2.2" fill="none"/>`),
    def('origami_crane', 'origami crane', 'origami cranes', 'Art & Craft', 76, 68, true, '#fde047', 'a', 'paper fold craft', (c) => `<polygon points="50,14 20,66 50,54 80,66" fill="${c}" ${S}/><polygon points="50,14 80,66 50,82" fill="${shadeHex(c, -16)}" ${S}/>`),
    def('glue_bottle', 'glue bottle', 'glue bottles', 'Art & Craft', 56, 84, false, '#fffdf7', 'a', 'craft orange', () => `<rect x="28" y="34" width="44" height="54" rx="10" fill="url(#gCeramic)" ${S}/><polygon points="40,34 50,12 60,34" fill="#f97316" ${S}/>${G.labelBand(32, 50, 36, 22, 'GLUE', '#f97316')}`),
    def('ink_stamp', 'ink stamp', 'ink stamps', 'Art & Craft', 74, 60, false, '#d4a373', 'a', 'craft wood office', () => `<rect x="14" y="44" width="42" height="30" rx="5" fill="url(#gMetalDark)" ${S}/><circle cx="72" cy="36" r="10" fill="url(#gWood)" ${S}/><rect x="58" y="56" width="28" height="16" rx="3" fill="url(#gWood)" ${S}/>`),
    def('palette_knife', 'palette knife', 'palette knives', 'Art & Craft', 88, 34, false, '#cbd5e1', 'a', 'paint mix art', () => `<rect x="10" y="44" width="38" height="12" rx="4" fill="url(#gWood)" ${S}/><polygon points="48,50 68,36 92,50 68,64" fill="url(#gMetal)" ${S}/>`),
    def('pushpins', 'pushpins', 'pushpins', 'Art & Craft', 62, 56, false, '#ef4444', 'a', 'thumbtack board', () => `${[[30, 36, '#ef4444'], [56, 30, '#3b82f6'], [44, 60, '#22c55e'], [70, 58, '#facc15']].map(([x, y, col]) => `<circle cx="${x}" cy="${y}" r="8" fill="${col}" ${S_THIN}/>${G.glint(x - 2, y - 2, 2.2, 1.5, 0.5)}`).join('')}`),
    def('easel', 'easel', 'easels', 'Art & Craft', 80, 96, false, '#c48f5a', 'an', 'art paint canvas', () => `<line x1="50" y1="12" x2="26" y2="90" stroke="url(#gWoodDark)" stroke-width="6" stroke-linecap="round"/><line x1="50" y1="12" x2="74" y2="90" stroke="url(#gWoodDark)" stroke-width="6" stroke-linecap="round"/><rect x="22" y="22" width="56" height="44" rx="3" fill="url(#gPaper)" ${S}/><path d="M26 56 L42 38 L56 52 L66 44 L74 56 Z" fill="#4ade80"/><circle cx="64" cy="34" r="5" fill="#fde047"/>`),
    def('crayons_box', 'crayons box', 'crayons boxes', 'Art & Craft', 74, 82, true, '#facc15', 'a', 'draw school art', (c) => `${['#ef4444', '#f97316', '#22c55e', '#3b82f6'].map((col, i) => `<rect x="${26 + i * 12}" y="14" width="10" height="30" rx="2" fill="${col}" ${S_FINE}/>`).join('')}<rect x="20" y="34" width="60" height="54" rx="5" fill="${c}" ${S}/>${G.labelBand(26, 48, 48, 24, 'WAX', '#ef4444')}`),
    def('clay_vase', 'clay vase', 'clay vases', 'Art & Craft', 64, 86, true, '#ea580c', 'a', 'pottery ceramic art', (c) => `<path d="M36 18 H64 L58 34 C76 48 76 80 56 88 H44 C24 80 24 48 42 34 Z" fill="${c}" ${S}/><ellipse cx="50" cy="18" rx="14" ry="4" fill="${shadeHex(c, -24)}" ${S}/>${G.glint(39, 54, 4, 12, 0.35)}`),

    // ==================== HOME & EVERYDAY (17) ====================
    def('alarm_clock', 'alarm clock', 'alarm clocks', 'Home & Everyday', 78, 82, true, '#ff6b6b', 'an', 'bedroom time morning', (c) => `<circle cx="26" cy="24" r="12" fill="url(#gBrass)" ${S}/><circle cx="74" cy="24" r="12" fill="url(#gBrass)" ${S}/><circle cx="50" cy="54" r="30" fill="${c}" ${S}/><circle cx="50" cy="54" r="22" fill="url(#gPaper)" ${S}/><line x1="50" y1="54" x2="50" y2="38" ${S}/><line x1="50" y1="54" x2="62" y2="54" ${S}/>`),
    def('desk_lamp', 'desk lamp', 'desk lamps', 'Home & Everyday', 84, 86, true, '#ff9f43', 'a', 'light desk study', (c) => `<ellipse cx="50" cy="82" rx="26" ry="8" fill="url(#gMetalDark)" ${S}/><path d="M50 78 L66 48 L44 26" fill="none" stroke="url(#gMetal)" stroke-width="6" stroke-linecap="round"/><polygon points="22,38 48,14 60,28 34,50" fill="${c}" ${S}/>`),
    def('eyeglasses', 'eyeglasses', 'eyeglasses', 'Home & Everyday', 90, 42, true, '#334155', 'a', 'read vision glasses', (c) => `<circle cx="28" cy="50" r="18" fill="url(#gGlass)" stroke="${c}" stroke-width="5"/><circle cx="72" cy="50" r="18" fill="url(#gGlass)" stroke="${c}" stroke-width="5"/><path d="M46 50 H54" stroke="${c}" stroke-width="5"/>`),
    def('tissue_box', 'tissue box', 'tissue boxes', 'Home & Everyday', 88, 68, true, '#93c5fd', 'a', 'home paper bedroom', (c) => `<rect x="14" y="42" width="72" height="38" rx="8" fill="${c}" ${S}/><ellipse cx="50" cy="42" rx="18" ry="6" fill="#1e293b"/><path d="M38 42 Q42 14 54 18 Q62 22 60 42 Z" fill="url(#gPaper)" ${S}/>`),
    def('succulent', 'succulent', 'succulents', 'Home & Everyday', 68, 72, false, '#4ade80', 'a', 'plant pot home', () => `<polygon points="28,54 72,54 66,86 34,86" fill="url(#gCopper)" ${S}/><rect x="24" y="48" width="52" height="10" rx="4" fill="#ea580c" ${S}/><circle cx="50" cy="36" r="18" fill="#4ade80" ${S}/><circle cx="50" cy="36" r="10" fill="#86efac" ${S_THIN}/>`),
    def('house_keys', 'keys', 'keys', 'Home & Everyday', 74, 72, false, '#eab308', 'a', 'ring door home', () => `<circle cx="34" cy="36" r="14" fill="none" stroke="url(#gMetal)" stroke-width="6"/><rect x="40" y="42" width="38" height="10" rx="3" transform="rotate(35 40 42)" fill="url(#gBrass)" ${S}/><rect x="24" y="46" width="36" height="10" rx="3" transform="rotate(70 24 46)" fill="url(#gMetal)" ${S}/>`),
    def('coffee_mug', 'mug', 'mugs', 'Home & Everyday', 72, 74, true, '#ff9f43', 'a', 'cup coffee desk', (c) => `<path d="M70 40 Q86 40 86 52 Q86 64 70 64" fill="none" stroke="${c}" stroke-width="7"/><path d="M70 40 Q86 40 86 52 Q86 64 70 64" fill="none" ${S}/><rect x="22" y="28" width="48" height="54" rx="10" fill="${c}" ${S}/>${G.bevel(22, 28, 48, 54, 10)}<ellipse cx="46" cy="28" rx="24" ry="7" fill="#5c3a21" ${S}/>`),
    def('coaster', 'coaster', 'coasters', 'Home & Everyday', 62, 62, false, '#d4a373', 'a', 'cork mat drink', () => `<circle cx="50" cy="50" r="32" fill="url(#gWood)" ${S}/><circle cx="50" cy="50" r="22" fill="none" stroke="#8b5e3c" stroke-width="2" stroke-dasharray="5 4"/>`),
    def('candle_jar', 'candle', 'candles', 'Home & Everyday', 58, 76, false, '#fef08a', 'a', 'amber glass home', () => `<rect x="26" y="34" width="48" height="52" rx="10" fill="#fde68a" ${S}/><path d="M50 12 Q60 26 50 34 Q40 26 50 12 Z" fill="#f97316" ${S_THIN}/>${G.labelBand(30, 52, 40, 20, 'SOY', '#fffdf7')}`),
    def('wristwatch', 'watch', 'watches', 'Home & Everyday', 56, 84, true, '#334155', 'a', 'strap time', (c) => `<rect x="38" y="10" width="24" height="80" rx="6" fill="${c}" ${S}/><circle cx="50" cy="50" r="20" fill="url(#gMetal)" ${S}/><circle cx="50" cy="50" r="14" fill="url(#gPaper)" ${S}/><line x1="50" y1="50" x2="50" y2="40" ${S}/><line x1="50" y1="50" x2="58" y2="50" ${S}/>`),
    def('wallet', 'wallet', 'wallets', 'Home & Everyday', 78, 62, true, '#8b5e3c', 'a', 'leather money', (c) => `<rect x="14" y="24" width="72" height="52" rx="10" fill="${c}" ${S}/>${G.stitch('M18 29 H82 M18 71 H82')}<rect x="56" y="42" width="32" height="16" rx="5" fill="${shadeHex(c, -22)}" ${S}/><circle cx="64" cy="50" r="3" fill="url(#gBrass)"/>`),
    def('photo_frame', 'photo frame', 'photo frames', 'Home & Everyday', 78, 84, false, '#c48f5a', 'a', 'picture wood home', () => `<rect x="16" y="14" width="68" height="72" rx="4" fill="url(#gWood)" ${S}/><rect x="26" y="24" width="48" height="52" fill="#bae6fd" ${S_THIN}/><polygon points="26,76 46,48 64,66 74,56 74,76" fill="#22c55e"/><circle cx="60" cy="36" r="6" fill="#fde047"/>`),
    def('playing_cards', 'playing cards', 'playing cards', 'Home & Everyday', 78, 76, false, '#fffdf7', 'a', 'game deck fun', () => `<rect x="16" y="22" width="44" height="60" rx="5" transform="rotate(-12 38 52)" fill="url(#gPaper)" ${S}/><rect x="38" y="18" width="44" height="60" rx="5" transform="rotate(8 60 48)" fill="url(#gPaper)" ${S}/><text x="60" y="54" text-anchor="middle" font-size="22" fill="#ef4444">A</text>`),
    def('sealed_envelope', 'envelope', 'envelopes', 'Home & Everyday', 92, 62, false, '#fef3c7', 'a', 'letter mail post', () => `<rect x="10" y="24" width="80" height="52" rx="4" fill="#fef3c7" ${S}/><polyline points="10,24 50,54 90,24" fill="none" ${S}/><circle cx="50" cy="54" r="8" fill="#ef4444" ${S_THIN}/>`),
    def('piggy_bank', 'piggy bank', 'piggy banks', 'Home & Everyday', 82, 68, true, '#ff8fab', 'a', 'money save coin', (c) => `<ellipse cx="50" cy="52" rx="30" ry="23" fill="${c}" ${S}/><rect x="32" y="68" width="10" height="12" rx="3" fill="${c}" ${S}/><rect x="58" y="68" width="10" height="12" rx="3" fill="${c}" ${S}/><ellipse cx="22" cy="52" rx="7" ry="10" fill="${shadeHex(c, -14)}" ${S}/><rect x="44" y="34" width="14" height="4" rx="2" fill="#1a1a1a"/><circle cx="34" cy="46" r="2.6" fill="#1a1a1a"/>`),
    def('remote_control', 'remote control', 'remote controls', 'Home & Everyday', 44, 92, false, '#1e293b', 'a', 'tv button home', () => `<rect x="30" y="10" width="40" height="80" rx="8" fill="url(#gMetalDark)" ${S}/><circle cx="40" cy="22" r="4" fill="#ef4444"/><circle cx="50" cy="42" r="10" fill="#475569" ${S_FINE}/>${[0, 1, 2].map((r) => [0, 1, 2].map((col) => `<rect x="${37 + col * 9}" y="${58 + r * 8}" width="6" height="5" rx="1" fill="#cbd5e1"/>`).join('')).join('')}`),
    def('chess_piece', 'chess piece', 'chess pieces', 'Home & Everyday', 54, 88, false, '#f8fafc', 'a', 'game king board', () => `<rect x="28" y="76" width="44" height="12" rx="4" fill="url(#gCeramic)" ${S}/><polygon points="36,76 42,36 58,36 64,76" fill="url(#gCeramic)" ${S}/><circle cx="50" cy="28" r="11" fill="url(#gCeramic)" ${S}/><path d="M50 8 V20 M44 14 H56" stroke="#1a1a1a" stroke-width="3.2" stroke-linecap="round"/>`),

    // ==================== PERSONAL CARE & CLOTHING (14) ====================
    def('toothbrush', 'toothbrush', 'toothbrushes', 'Personal Care', 88, 32, true, '#38bdf8', 'a', 'bath clean teeth', (c) => `<rect x="10" y="46" width="78" height="10" rx="5" fill="${c}" ${S}/><rect x="64" y="34" width="20" height="12" rx="2" fill="url(#gCeramic)" ${S}/>${G.ribs(67, 81, 35, 10, 3.5, '#94a3b8', 0.45)}`),
    def('toothpaste', 'toothpaste', 'toothpaste', 'Personal Care', 84, 42, true, '#3b82f6', 'a', 'bath mint teeth', (c) => `<polygon points="16,36 74,42 74,58 16,64" fill="url(#gCeramic)" ${S}/><rect x="26" y="42" width="34" height="16" fill="${c}"/><rect x="74" y="44" width="12" height="12" rx="2" fill="${c}" ${S}/>`),
    def('soap_dispenser', 'soap dispenser', 'soap dispensers', 'Personal Care', 60, 88, true, '#4ecdc4', 'a', 'wash pump bath', (c) => `<rect x="28" y="34" width="44" height="54" rx="12" fill="${c}" ${S}/>${G.bevel(28, 34, 44, 54, 12)}<rect x="44" y="20" width="12" height="14" fill="url(#gMetal)" ${S}/><rect x="34" y="14" width="32" height="8" rx="4" fill="url(#gMetal)" ${S}/>`),
    def('comb', 'comb', 'combs', 'Personal Care', 86, 38, true, '#ff9f43', 'a', 'hair bath', (c) => `<rect x="12" y="34" width="76" height="14" rx="4" fill="${c}" ${S}/>${Array.from({ length: 9 }, (_, i) => `<line x1="${18 + i * 8}" y1="48" x2="${18 + i * 8}" y2="66" stroke="${c}" stroke-width="4" stroke-linecap="round"/>`).join('')}`),
    def('hand_mirror', 'hand mirror', 'hand mirrors', 'Personal Care', 64, 88, true, '#ff8fab', 'a', 'bath glass', (c) => `<rect x="44" y="58" width="12" height="32" rx="5" fill="${c}" ${S}/><circle cx="50" cy="36" r="24" fill="${c}" ${S}/><circle cx="50" cy="36" r="18" fill="url(#gGlass)" ${S}/>${G.glint(43, 29, 7, 3, 0.6)}`),
    def('bath_towel', 'towel', 'towels', 'Personal Care', 92, 64, true, '#93c5fd', 'a', 'folded cotton bath', (c) => `<rect x="14" y="34" width="72" height="36" rx="10" fill="${c}" ${S}/><rect x="14" y="48" width="72" height="8" fill="#fffdf7" opacity="0.6"/>`),
    def('soap_bar', 'soap bar', 'soap bars', 'Personal Care', 68, 48, true, '#f9a8d4', 'a', 'wash bath clean', (c) => `<rect x="18" y="30" width="64" height="40" rx="18" fill="${c}" ${S}/><rect x="26" y="36" width="48" height="28" rx="12" fill="none" stroke="#fff" stroke-width="2" opacity="0.5"/>`),
    def('lip_balm', 'lip balm', 'lip balms', 'Personal Care', 46, 72, true, '#ef4444', 'a', 'care tube', (c) => `<rect x="38" y="24" width="24" height="58" rx="8" fill="${c}" ${S}/><rect x="38" y="24" width="24" height="22" rx="6" fill="url(#gCeramic)" ${S}/>`),
    def('hairbrush', 'hairbrush', 'hairbrushes', 'Personal Care', 62, 86, true, '#9b72cf', 'a', 'bath hair', (c) => `<rect x="44" y="56" width="12" height="32" rx="5" fill="${c}" ${S}/><ellipse cx="50" cy="34" rx="20" ry="24" fill="${c}" ${S}/><ellipse cx="50" cy="34" rx="14" ry="18" fill="#334155"/>`),
    def('folded_shirt', 'folded shirt', 'folded shirts', 'Personal Care', 96, 86, true, '#4ecdc4', 'a', 'clothes travel', (c) => `<rect x="14" y="18" width="72" height="68" rx="8" fill="${c}" ${S}/><path d="M36 18 L50 32 L64 18" fill="#fffdf7" ${S}/>`),
    def('folded_socks', 'socks', 'socks', 'Personal Care', 76, 68, true, '#facc15', 'a', 'clothes pair', (c) => `<rect x="18" y="28" width="26" height="48" rx="10" fill="${c}" ${S}/><rect x="52" y="28" width="26" height="48" rx="10" fill="${shadeHex(c, -12)}" ${S}/>`),
    def('bandage', 'bandage', 'bandages', 'Personal Care', 82, 36, false, '#f3d5b5', 'a', 'first aid clinic', () => `<rect x="12" y="36" width="76" height="28" rx="12" fill="#f3d5b5" ${S}/><rect x="36" y="36" width="28" height="28" fill="url(#gPaper)" ${S_THIN}/>`),
    def('hair_dryer', 'hair dryer', 'hair dryers', 'Personal Care', 86, 74, true, '#ff6b9d', 'a', 'bath hair morning', (c) => `<rect x="46" y="50" width="14" height="36" rx="5" transform="rotate(14 53 68)" fill="url(#gMetalDark)" ${S}/><rect x="16" y="24" width="60" height="30" rx="14" fill="${c}" ${S}/><polygon points="74,28 92,22 92,56 74,50" fill="url(#gMetalDark)" ${S}/>${G.glint(40, 32, 12, 3, 0.4)}`),
    def('perfume_bottle', 'perfume bottle', 'perfume bottles', 'Personal Care', 60, 82, true, '#f9a8d4', 'a', 'scent glass vanity', (c) => `<rect x="26" y="38" width="48" height="46" rx="12" fill="url(#gGlass)" ${S}/><rect x="30" y="50" width="40" height="30" rx="8" fill="${c}" opacity="0.65"/><rect x="40" y="24" width="20" height="14" rx="2" fill="url(#gBrass)" ${S}/><rect x="44" y="14" width="12" height="10" rx="3" fill="url(#gMetal)" ${S}/>${G.glint(36, 56, 3, 12, 0.55, 0)}`),

    // ==================== MUSIC & SPORTS (10) ====================
    def('soccer_ball', 'soccer ball', 'soccer balls', 'Music & Sports', 76, 76, false, '#ffffff', 'a', 'football sport ball', () => `<circle cx="50" cy="50" r="35" fill="url(#gCeramic)" ${S}/><polygon points="50,36 62,45 57,59 43,59 38,45" fill="#1a1a1a"/><line x1="50" y1="36" x2="50" y2="16" stroke="#1a1a1a" stroke-width="2.2"/><line x1="62" y1="45" x2="80" y2="38" stroke="#1a1a1a" stroke-width="2.2"/><line x1="57" y1="59" x2="68" y2="78" stroke="#1a1a1a" stroke-width="2.2"/><line x1="43" y1="59" x2="32" y2="78" stroke="#1a1a1a" stroke-width="2.2"/><line x1="38" y1="45" x2="20" y2="38" stroke="#1a1a1a" stroke-width="2.2"/>${G.glint(36, 30, 9, 5, 0.55)}`),
    def('basketball', 'basketball', 'basketballs', 'Music & Sports', 76, 76, false, '#f97316', 'a', 'sport ball gym', () => `<circle cx="50" cy="50" r="35" fill="#f97316" ${S}/><line x1="15" y1="50" x2="85" y2="50" stroke="#1a1a1a" stroke-width="2.2"/><line x1="50" y1="15" x2="50" y2="85" stroke="#1a1a1a" stroke-width="2.2"/><path d="M24 26 Q42 50 24 74 M76 26 Q58 50 76 74" fill="none" stroke="#1a1a1a" stroke-width="2.2"/>${G.glint(36, 32, 8, 4, 0.35)}`),
    def('tennis_racket', 'tennis racket', 'tennis rackets', 'Music & Sports', 78, 98, true, '#22c55e', 'a', 'sport court game', (c) => `<rect x="44" y="64" width="12" height="30" rx="4" fill="#1e293b" ${S}/><ellipse cx="50" cy="36" rx="26" ry="30" fill="none" stroke="${c}" stroke-width="6"/><ellipse cx="50" cy="36" rx="26" ry="30" fill="none" ${S}/>${[36, 46, 54, 64].map((x) => `<line x1="${x}" y1="12" x2="${x}" y2="60" stroke="#cbd5e1" stroke-width="1.4"/>`).join('')}${[20, 30, 40, 50].map((y) => `<line x1="28" y1="${y}" x2="72" y2="${y}" stroke="#cbd5e1" stroke-width="1.4"/>`).join('')}`),
    def('shuttlecock', 'shuttlecock', 'shuttlecocks', 'Music & Sports', 60, 74, false, '#fffdf7', 'a', 'badminton sport', () => `<polygon points="24,18 76,18 60,62 40,62" fill="url(#gPaper)" ${S}/><line x1="36" y1="18" x2="44" y2="62" stroke="#94a3b8" stroke-width="1.8"/><line x1="50" y1="18" x2="50" y2="62" stroke="#94a3b8" stroke-width="1.8"/><line x1="64" y1="18" x2="56" y2="62" stroke="#94a3b8" stroke-width="1.8"/><circle cx="50" cy="70" r="11" fill="url(#gCeramic)" ${S}/><rect x="38" y="58" width="24" height="5" fill="#dc2626"/>`),
    def('dumbbell', 'dumbbell', 'dumbbells', 'Music & Sports', 92, 48, true, '#334155', 'a', 'gym weight fitness', (c) => `<rect x="26" y="45" width="48" height="10" fill="url(#gMetal)" ${S}/><rect x="12" y="28" width="16" height="44" rx="5" fill="${c}" ${S}/><rect x="72" y="28" width="16" height="44" rx="5" fill="${c}" ${S}/>`),
    def('trophy', 'trophy', 'trophies', 'Music & Sports', 74, 88, false, '#facc15', 'a', 'award cup sport win', () => `<path d="M26 24 Q12 24 16 44 Q20 54 34 52 M74 24 Q88 24 84 44 Q80 54 66 52" fill="none" stroke="url(#gBrass)" stroke-width="6"/><path d="M26 16 H74 L66 54 Q50 68 34 54 Z" fill="url(#gBrass)" ${S}/><rect x="44" y="60" width="12" height="14" fill="url(#gBrass)" ${S}/><rect x="30" y="74" width="40" height="14" rx="3" fill="url(#gWoodDark)" ${S}/>${G.glint(40, 32, 4, 10, 0.55)}`),
    def('ukulele', 'ukulele', 'ukuleles', 'Music & Sports', 66, 104, false, '#d99b52', 'a', 'guitar music instrument', () => `<rect x="45" y="10" width="10" height="44" fill="url(#gWoodDark)" ${S}/><rect x="41" y="6" width="18" height="12" rx="3" fill="url(#gWoodDark)" ${S}/><ellipse cx="50" cy="64" rx="22" ry="18" fill="url(#gWood)" ${S}/><ellipse cx="50" cy="78" rx="26" ry="16" fill="url(#gWood)" ${S}/><circle cx="50" cy="66" r="8" fill="#3f2410" ${S_THIN}/><rect x="42" y="80" width="16" height="5" rx="2" fill="#3f2410"/>`),
    def('harmonica', 'harmonica', 'harmonicas', 'Music & Sports', 96, 36, false, '#cbd5e1', 'a', 'music blues instrument', () => `<rect x="8" y="36" width="84" height="28" rx="8" fill="url(#gMetal)" ${S}/><rect x="14" y="42" width="72" height="10" rx="2" fill="#1e293b"/>${Array.from({ length: 8 }, (_, i) => `<rect x="${18 + i * 8.5}" y="44" width="5" height="6" rx="1" fill="url(#gBrass)"/>`).join('')}${G.glint(50, 58, 28, 2.5, 0.5, 0)}`),
    def('drumsticks', 'drumsticks', 'drumsticks', 'Music & Sports', 96, 56, false, '#d4a373', 'a', 'music drum wood', () => `<line x1="12" y1="74" x2="86" y2="24" stroke="url(#gWood)" stroke-width="6.5" stroke-linecap="round"/><line x1="12" y1="74" x2="86" y2="24" ${S}/><circle cx="88" cy="22" r="5" fill="url(#gWood)" ${S_THIN}/><line x1="14" y1="26" x2="86" y2="74" stroke="url(#gWood)" stroke-width="6.5" stroke-linecap="round"/><line x1="14" y1="26" x2="86" y2="74" ${S}/><circle cx="88" cy="76" r="5" fill="url(#gWood)" ${S_THIN}/>`),
    def('guitar_pick', 'guitar pick', 'guitar picks', 'Music & Sports', 52, 58, true, '#a855f7', 'a', 'music guitar rock', (c) => `<path d="M50 18 C20 18 16 42 50 86 C84 42 80 18 50 18 Z" fill="${c}" ${S}/>${G.glint(40, 34, 7, 4, 0.45)}<circle cx="50" cy="40" r="5" fill="#fffdf7" opacity="0.45"/>`),
  ];

  // O(1) lookup maps
  const ITEM_MAP = new Map(ITEM_CATALOG.map((i) => [i.id, i]));
  const SURFACE_MAP = new Map(SURFACES.map((s) => [s.id, s]));
  const ITEM_IDS = ITEM_CATALOG.map((i) => i.id);

  global.WorldItemsData = {
    SVG_W,
    SVG_H,
    STORAGE_KEY,
    MODE_KEY,
    MAX_HISTORY,
    COLOR_SWATCHES,
    CATEGORIES,
    SHARED_DEFS,
    SURFACES,
    ITEM_CATALOG,
    ITEM_MAP,
    SURFACE_MAP,
    ITEM_IDS,
    mulberry32,
    hashString,
    shadeHex,
    renderSurfaceMarkup,
  };
})(window);
