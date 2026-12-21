/* ==========================================================================
   TRACING MAKER — Modular Engine (SVG Print, Fun Modes, Smartboard Pen 2.0)
   ========================================================================== */
(function () {
    'use strict';

    // ----------------------------
    // CONSTANTS & KEYS (Backward-Compatible)
    // ----------------------------
    const WS_STORAGE_KEY = 'klasskit_tracing_maker_v1';
    const SETS_STORAGE_KEY = 'klasskit_tracing_maker_sets_v1';
    const CLOUD_TOOL_KEY = 'tracing-maker';
    const THEME_KEY = 'theme_tracing-maker';
    const MODE_KEY = 'kk_tracing-maker_mode';

    const DEFAULT_TITLE = 'Tracing Practice';
    const DEFAULT_SUBTITLE = 'Trace neatly along the lines, then write on your own!';

    const FONT_STACKS = {
        primary: "'Andika', 'Quicksand', sans-serif",
        print: "'Quicksand', 'Nunito', sans-serif",
        rounded: "'Fredoka', 'Quicksand', sans-serif",
        cursive: "'Caveat', cursive"
    };

    const FONT_WIDTH_FACTORS = {
        primary: 0.57,
        print: 0.58,
        rounded: 0.56,
        cursive: 0.48
    };

    const RAINBOW_INK = ['#ff4785', '#ff7e33', '#eab308', '#00b858', '#1ea7fd', '#9333ea'];

    const PALETTES = {
        bw: {
            accent: '#1e293b',
            topLine: '#64748b',
            midLine: '#94a3b8',
            baseLine: '#1e293b',
            descLine: '#cbd5e1',
            dot: '#1e293b',
            boxFill: '#f8fafc',
            cardBg: '#ffffff',
            roadOuter: '#475569',
            roadFill: '#f1f5f9',
            funColors: ['#334155', '#475569', '#1e293b', '#64748b', '#334155', '#475569'],
            rainbowFills: ['#ffffff', '#f8fafc', '#ffffff', '#f8fafc']
        },
        classic: {
            accent: '#2563eb',
            topLine: '#60a5fa',
            midLine: '#f87171',
            baseLine: '#2563eb',
            descLine: '#93c5fd',
            dot: '#16a34a',
            boxFill: '#eff6ff',
            cardBg: '#f8fafc',
            roadOuter: '#334155',
            roadFill: '#e2e8f0',
            funColors: ['#2563eb', '#dc2626', '#16a34a', '#ea580c', '#7c3aed', '#0891b2'],
            rainbowFills: ['#eff6ff', '#fef2f2', '#f0fdf4', '#fff7ed']
        },
        rainbow: {
            accent: '#ff4785',
            topLine: '#94a3b8',
            midLine: '#f472b6',
            baseLine: '#1e293b',
            descLine: '#cbd5e1',
            dot: '#00c85e',
            boxFill: '#fdf4ff',
            cardBg: '#fafafa',
            roadOuter: '#475569',
            roadFill: '#f1f5f9',
            funColors: ['#ff4785', '#ff7e33', '#00b858', '#1ea7fd', '#a855f7', '#06b6d4'],
            rainbowFills: ['#fef9c3', '#e0f2fe', '#fce7f3', '#dcfce7']
        },
        color: {
            accent: '#1ea7fd',
            topLine: '#94a3b8',
            midLine: '#ff7e33',
            baseLine: '#1e293b',
            descLine: '#cbd5e1',
            dot: '#00c85e',
            boxFill: '#f0f9ff',
            cardBg: '#f8fafc',
            roadOuter: '#334155',
            roadFill: '#e2e8f0',
            funColors: ['#ff7e33', '#1ea7fd', '#ff4785', '#00b858', '#a855f7', '#06b6d4'],
            rainbowFills: ['#fef9c3', '#e0f2fe', '#fce7f3', '#dcfce7']
        }
    };

    const FUN_PAIR_THEMES = {
        animals: [
            { start: '🐶', end: '🦴', label: 'Puppy' },
            { start: '🐱', end: '🐟', label: 'Kitty' },
            { start: '🐰', end: '🥕', label: 'Bunny' },
            { start: '🐻', end: '🍯', label: 'Bear' },
            { start: '🐸', end: '🪷', label: 'Frog' },
            { start: '🐧', end: '❄️', label: 'Penguin' }
        ],
        space: [
            { start: '🚀', end: '🪐', label: 'Rocket' },
            { start: '🛸', end: '⭐', label: 'UFO' },
            { start: '🚗', end: '🏁', label: 'Race Car' },
            { start: '🚂', end: '🚉', label: 'Train' },
            { start: '⛵', end: '🏝️', label: 'Sailboat' },
            { start: '✈️', end: '☁️', label: 'Plane' }
        ],
        ocean: [
            { start: '🐢', end: '🐚', label: 'Turtle' },
            { start: '🐙', end: '⚓', label: 'Octopus' },
            { start: '🐳', end: '🌊', label: 'Whale' },
            { start: '🐠', end: '🪸', label: 'Fish' },
            { start: '🦀', end: '🏖️', label: 'Crab' },
            { start: '🐬', end: '🌈', label: 'Dolphin' }
        ],
        nature: [
            { start: '🐝', end: '🍯', label: 'Bee' },
            { start: '🦋', end: '🌸', label: 'Butterfly' },
            { start: '🐞', end: '🍃', label: 'Ladybug' },
            { start: '🐌', end: '🍄', label: 'Snail' },
            { start: '🐦', end: '🪺', label: 'Bird' },
            { start: '🐛', end: '🍎', label: 'Caterpillar' }
        ]
    };
    FUN_PAIR_THEMES.mixed = [
        FUN_PAIR_THEMES.nature[0],
        FUN_PAIR_THEMES.space[0],
        FUN_PAIR_THEMES.animals[0],
        FUN_PAIR_THEMES.space[2],
        FUN_PAIR_THEMES.nature[1],
        FUN_PAIR_THEMES.animals[4],
        FUN_PAIR_THEMES.ocean[0],
        FUN_PAIR_THEMES.animals[2]
    ];

    const PATH_CYCLE = ['zigzag', 'waves', 'hills', 'castle', 'loops', 'stairs', 'bumps', 'slant'];

    const SHAPES = [
        { id: 'circle', name: 'circle', d: 'M 50 12 A 38 38 0 1 1 49.9 12 Z', sx: 50, sy: 12, ang: 0 },
        { id: 'square', name: 'square', d: 'M 18 18 H 82 V 82 H 18 Z', sx: 18, sy: 18, ang: 0 },
        { id: 'triangle', name: 'triangle', d: 'M 50 14 L 86 82 H 14 Z', sx: 50, sy: 14, ang: 62 },
        { id: 'star', name: 'star', d: 'M 50 10 L 61 36 L 89 38 L 67 57 L 74 86 L 50 70 L 26 86 L 33 57 L 11 38 L 39 36 Z', sx: 50, sy: 10, ang: 66 },
        { id: 'heart', name: 'heart', d: 'M 50 84 C 24 64 12 46 12 31 C 12 18 22 10 34 10 C 42 10 47 15 50 22 C 53 15 58 10 66 10 C 78 10 88 18 88 31 C 88 46 76 64 50 84 Z', sx: 50, sy: 22, ang: -45 },
        { id: 'diamond', name: 'diamond', d: 'M 50 10 L 84 50 L 50 90 L 16 50 Z', sx: 50, sy: 10, ang: 50 },
        { id: 'oval', name: 'oval', d: 'M 50 18 A 40 32 0 1 1 49.9 18 Z', sx: 50, sy: 18, ang: 0 },
        { id: 'rectangle', name: 'rectangle', d: 'M 10 26 H 90 V 74 H 10 Z', sx: 10, sy: 26, ang: 0 },
        { id: 'hexagon', name: 'hexagon', d: 'M 30 14 H 70 L 90 50 L 70 86 H 30 L 10 50 Z', sx: 30, sy: 14, ang: 0 },
        { id: 'spiral', name: 'spiral', d: 'M 50 50 C 50 44 58 44 58 50 C 58 61 41 61 41 49 C 41 34 67 34 67 51 C 67 72 31 72 31 48 C 31 23 78 23 78 52 C 78 82 20 82 20 46', sx: 50, sy: 50, ang: -35 }
    ];
    const SHAPE_BY_NAME = new Map(SHAPES.map((s) => [s.name, s]));

    const PRESETS = {
        cvc: {
            mode: 'rows',
            title: 'CVC Word Tracing',
            subtitle: 'Trace each word carefully, then try writing it neatly!',
            fontSize: 48,
            lines: ['cat', 'dog', 'sun', 'hat', 'pig', 'bus']
        },
        abc_upper: {
            mode: 'rows',
            title: 'Uppercase Letters A–H',
            subtitle: 'Start at the green dot and trace each capital letter neatly.',
            fontSize: 52,
            lines: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']
        },
        abc_lower: {
            mode: 'rows',
            title: 'Lowercase Letters a–h',
            subtitle: 'Keep small letters under the dashed middle line!',
            fontSize: 52,
            lines: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
        },
        abc_all: {
            mode: 'rows',
            title: 'Alphabet A–Z Packet',
            subtitle: 'Trace each letter neatly from A to Z!',
            fontSize: 50,
            lines: ['A a', 'B b', 'C c', 'D d', 'E e', 'F f', 'G g', 'H h', 'I i', 'J j', 'K k', 'L l', 'M m', 'N n', 'O o', 'P p', 'Q q', 'R r', 'S s', 'T t', 'U u', 'V v', 'W w', 'X x', 'Y y', 'Z z']
        },
        numbers: {
            mode: 'rows',
            title: 'Number Tracing 1–10',
            subtitle: 'Trace each number and count aloud as you write!',
            fontSize: 48,
            lines: ['1  2  3  4  5', '6  7  8  9  10', 'one', 'two', 'three', 'four']
        },
        sight: {
            mode: 'rows',
            title: 'Sight Words Practice',
            subtitle: 'Read, trace, and write each sight word!',
            fontSize: 44,
            lines: ['the', 'and', 'see', 'like', 'play', 'jump', 'look', 'come']
        },
        sentences: {
            mode: 'rows',
            title: 'Sentence Tracing',
            subtitle: 'Remember finger spaces and full stops!',
            fontSize: 34,
            lines: ['I like apples.', 'The cat is big.', 'My dog can run.', 'We go to school.', 'It is a sunny day.']
        },
        fun_paths: {
            mode: 'fun',
            funSubmode: 'paths',
            title: 'Fun Path Tracing!',
            subtitle: 'Help each friend follow the path all the way to the goal!',
            fontSize: 44,
            lines: ['bee', 'rocket', 'puppy', 'car', 'butterfly', 'frog']
        },
        shapes: {
            mode: 'fun',
            funSubmode: 'shapes',
            title: 'Pre-Writing Shapes',
            subtitle: 'Start at the green dot and trace each shape carefully!',
            fontSize: 38,
            lines: ['circle', 'square', 'triangle', 'star', 'heart', 'diamond']
        },
        trace_draw: {
            mode: 'fun',
            funSubmode: 'draw',
            title: 'Trace & Draw!',
            subtitle: 'Trace the word on the line, then draw a picture in the box!',
            fontSize: 40,
            lines: ['cat', 'sun', 'tree', 'fish']
        },
        name_mats: {
            mode: 'fun',
            funSubmode: 'name',
            title: 'My Name Practice Mat',
            subtitle: 'Rainbow trace, box, find, and write your name!',
            fontSize: 46,
            lines: ['Maya', 'Leo', 'Hana', 'Budi']
        }
    };

    const NAME_DECOYS = ['Sam', 'Mia', 'Max', 'Eva', 'Ben', 'Zoe', 'Eli', 'Lia', 'Kai', 'Nora', 'Toby', 'Sara', 'Omar', 'Lina'];

    const DEFAULT_STATE = {
        uiMode: 'quick',
        mode: 'rows',
        funSubmode: 'paths',
        comboWarmup: 'paths',
        pathPattern: 'mixed',
        pathTheme: 'mixed',
        pathTrack: 'line',
        pathArrows: true,
        cloudStyle: 'fluffy',
        shapeLabels: true,
        nameWordHunt: true,
        pairSeed: 0,
        shapeSeed: 0,
        fontSize: 46,
        fontFamily: 'print',
        traceStyle: 'dashed',
        letterSpacing: 1.5,
        guideStyle: '3line',
        repeatMode: 'auto',
        startDots: true,
        strokeArrows: false,
        extraBlankRow: false,
        fingerSpaces: false,
        showNameDate: true,
        showStarsFooter: true,
        palette: 'color',
        darkness: 55,
        orient: 'portrait',
        borderFrame: 'none',
        autoPaginate: true,
        caseMode: 'keep',
        title: '',
        subtitle: '',
        lines: PRESETS.cvc.lines.slice(),
        activePage: 0,
        zoom: 1,
        penActive: false,
        penTool: 'pen',
        penColor: '#ff4785',
        penSize: 7,
        soundOn: true,
        activeSetId: null
    };

    const state = { ...DEFAULT_STATE };
    const dom = {};
    const inkByPage = new Map();
    let tracingSetsLib = null;
    let tracingBulkModal = null;
    let resizeObserver = null;
    let renderRaf = 0;
    let persistTimer = 0;
    let demoRaf = 0;
    let demoActive = false;
    let audioCtx = null;
    let rainbowHue = 0;
    let drawing = false;
    let currentStroke = null;
    let cachedPages = [{ type: 'rows', items: PRESETS.cvc.lines.slice() }];

    // ----------------------------
    // UTILITIES
    // ----------------------------
    const escapeXml = (str) => String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const parseLines = (raw) => {
        const out = [];
        const parts = String(raw || '').split(/\r?\n/);
        for (let i = 0; i < parts.length; i++) {
            const trimmed = parts[i].trim();
            if (trimmed) out.push(trimmed);
        }
        return out;
    };

    const transformCase = (text) => {
        if (state.caseMode === 'upper') return text.toUpperCase();
        if (state.caseMode === 'lower') return text.toLowerCase();
        return text;
    };

    const shuffleArray = (arr, seed) => {
        const copy = arr.slice();
        let s = (seed + 1) * 9301 + 49297;
        for (let i = copy.length - 1; i > 0; i--) {
            s = (s * 9301 + 49297) % 233280;
            const j = Math.floor((s / 233280) * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
    };

    function hydrateIcons(root) {
        if (typeof lucide === 'undefined') return;
        try {
            lucide.createIcons(root ? { root } : undefined);
        } catch (e) {
            lucide.createIcons();
        }
    }

    function setRadioVal(name, val) {
        const el = document.querySelector(`input[name="${name}"][value="${val}"]`);
        if (el) el.checked = true;
    }

    function notify(msg, type = 'info') {
        if (window.KlassKitModalToast && typeof window.KlassKitModalToast.toast === 'function') {
            window.KlassKitModalToast.toast(msg, type);
            return;
        }
        if (typeof window.showToast === 'function') {
            window.showToast(msg, type);
        }
    }

    // ----------------------------
    // LIGHTWEIGHT WEB AUDIO (Zero Tone.js CDN)
    // ----------------------------
    function isAudioMuted() {
        if (!state.soundOn) return true;
        if (window.KlassKitStudentView && typeof window.KlassKitStudentView.isMuted === 'function' && window.KlassKitStudentView.isMuted()) {
            return true;
        }
        return false;
    }

    function getAudioCtx() {
        if (isAudioMuted()) return null;
        if (!audioCtx) {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return null;
            try { audioCtx = new Ctx(); } catch (e) { return null; }
        }
        if (audioCtx.state === 'suspended') {
            audioCtx.resume().catch(() => {});
        }
        return audioCtx;
    }

    function playTone(freq, dur = 0.08, type = 'triangle', gainVal = 0.08, delay = 0) {
        const ctx = getAudioCtx();
        if (!ctx) return;
        try {
            const now = ctx.currentTime + delay;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, now);
            gain.gain.setValueAtTime(gainVal, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + dur + 0.01);
        } catch (e) {}
    }

    const playPop = () => playTone(659, 0.075, 'triangle', 0.07);
    const playSparkle = () => {
        playTone(784, 0.09, 'sine', 0.07, 0);
        playTone(1046, 0.14, 'triangle', 0.06, 0.055);
    };
    const playComplete = () => {
        playTone(523, 0.1, 'triangle', 0.07, 0);
        playTone(659, 0.1, 'triangle', 0.07, 0.08);
        playTone(784, 0.2, 'triangle', 0.08, 0.16);
    };

    function applySoundUI() {
        if (dom.soundIconOn) dom.soundIconOn.classList.toggle('hidden', !state.soundOn);
        if (dom.soundIconOff) dom.soundIconOff.classList.toggle('hidden', state.soundOn);
        if (dom.soundBtn) dom.soundBtn.setAttribute('aria-pressed', String(state.soundOn));
    }

    function initSoundState() {
        try {
            state.soundOn = localStorage.getItem('soundMuted') !== 'true';
        } catch (e) {
            state.soundOn = true;
        }
        applySoundUI();
    }

    // ----------------------------
    // SVG RENDERING PRIMITIVES
    // ----------------------------
    const getFontStack = () => FONT_STACKS[state.fontFamily] || FONT_STACKS.print;
    const getPalette = () => PALETTES[state.palette] || PALETTES.color;

    function getTraceTextAttrs(styleOverride, scaffoldStep = 0) {
        const style = styleOverride || state.traceStyle;
        const alpha = (state.darkness / 100).toFixed(2);
        const ink = `rgba(30, 41, 59, ${alpha})`;
        const faint = `rgba(30, 41, 59, ${(state.darkness / 245).toFixed(2)})`;

        if (style === 'scaffold') {
            if (scaffoldStep === 0) return 'fill="#1e293b" stroke="none"';
            if (scaffoldStep === 1) return `fill="${faint}" stroke="${ink}" stroke-width="1.6" stroke-dasharray="4 3.5" stroke-linecap="round"`;
            if (scaffoldStep === 2) return `fill="none" stroke="${ink}" stroke-width="1.4" stroke-dasharray="2.5 4.5" stroke-linecap="round"`;
            return 'fill="none" stroke="none"';
        }
        if (style === 'dotted') {
            return `fill="${faint}" stroke="${ink}" stroke-width="1.8" stroke-dasharray="1.4 4.2" stroke-linecap="round"`;
        }
        if (style === 'hollow') {
            return 'fill="#ffffff" stroke="#1e293b" stroke-width="2" stroke-linejoin="round"';
        }
        return `fill="${faint}" stroke="${ink}" stroke-width="1.7" stroke-dasharray="5 3.5" stroke-linecap="round"`;
    }

    function renderTraceGlyphs(text, baseAttrs, colorOffset = 0) {
        const display = state.fingerSpaces ? text.replace(/ /g, ' · ') : text;
        if (state.palette !== 'rainbow' || baseAttrs.includes('fill="none" stroke="none"')) {
            return escapeXml(display);
        }
        const alpha = Math.min(1, state.darkness / 100 + 0.12).toFixed(2);
        let out = '';
        let cIdx = colorOffset;
        for (let i = 0; i < display.length; i++) {
            const ch = display[i];
            if (ch === ' ' || ch === '·') {
                out += escapeXml(ch);
                continue;
            }
            const col = RAINBOW_INK[cIdx % RAINBOW_INK.length];
            cIdx++;
            if (state.traceStyle === 'hollow') {
                out += `<tspan fill="#ffffff" stroke="${col}" stroke-opacity="${alpha}">${escapeXml(ch)}</tspan>`;
            } else {
                out += `<tspan stroke="${col}" stroke-opacity="${alpha}" fill="${col}" fill-opacity="0.14">${escapeXml(ch)}</tspan>`;
            }
        }
        return out;
    }

    function renderStartCue(x, y, pal, r = 3.6) {
        let out = '';
        if (state.startDots) {
            out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${pal.dot}"/>`;
        }
        if (state.strokeArrows) {
            const ax = x + r + 2;
            out += `<path d="M ${ax.toFixed(1)} ${(y - 3.2).toFixed(1)} L ${(ax + 4.5).toFixed(1)} ${y.toFixed(1)} L ${ax.toFixed(1)} ${(y + 3.2).toFixed(1)}" fill="none" stroke="${pal.dot}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`;
        }
        return out;
    }

    function buildFunPathD(pattern, x1, x2, cy, amp) {
        const w = x2 - x1;
        if (pattern === 'zigzag') {
            const steps = 10;
            const dx = w / steps;
            let d = `M ${x1} ${cy}`;
            for (let i = 1; i <= steps; i++) {
                const px = x1 + i * dx;
                const py = i === steps ? cy : (i % 2 === 1 ? cy - amp : cy + amp);
                d += ` L ${px.toFixed(1)} ${py.toFixed(1)}`;
            }
            return d;
        }
        if (pattern === 'waves') {
            const cycles = 4;
            const cw = w / cycles;
            let d = `M ${x1} ${cy}`;
            for (let i = 0; i < cycles; i++) {
                const sx = x1 + i * cw;
                d += ` C ${(sx + cw * 0.25).toFixed(1)} ${(cy - amp * 1.4).toFixed(1)}, ${(sx + cw * 0.25).toFixed(1)} ${(cy - amp * 1.4).toFixed(1)}, ${(sx + cw * 0.5).toFixed(1)} ${cy}`;
                d += ` C ${(sx + cw * 0.75).toFixed(1)} ${(cy + amp * 1.4).toFixed(1)}, ${(sx + cw * 0.75).toFixed(1)} ${(cy + amp * 1.4).toFixed(1)}, ${(sx + cw).toFixed(1)} ${cy}`;
            }
            return d;
        }
        if (pattern === 'hills') {
            const hops = 5;
            const hw = w / hops;
            const base = cy + amp * 0.55;
            let d = `M ${x1} ${base}`;
            for (let i = 0; i < hops; i++) {
                const sx = x1 + i * hw;
                d += ` Q ${(sx + hw / 2).toFixed(1)} ${(cy - amp * 1.55).toFixed(1)} ${(sx + hw).toFixed(1)} ${base}`;
            }
            return d;
        }
        if (pattern === 'castle') {
            const segs = 5;
            const sw = w / segs;
            const top = cy - amp * 0.8;
            const bot = cy + amp * 0.8;
            let d = `M ${x1} ${bot}`;
            for (let i = 0; i < segs; i++) {
                const sx = x1 + i * sw;
                d += ` L ${(sx + sw * 0.25).toFixed(1)} ${bot} L ${(sx + sw * 0.25).toFixed(1)} ${top} L ${(sx + sw * 0.75).toFixed(1)} ${top} L ${(sx + sw * 0.75).toFixed(1)} ${bot} L ${(sx + sw).toFixed(1)} ${bot}`;
            }
            return d;
        }
        if (pattern === 'stairs') {
            const steps = 4;
            const sw = w / steps;
            const rise = (amp * 1.6) / steps;
            const startY = cy + amp * 0.75;
            let d = `M ${x1} ${startY.toFixed(1)}`;
            for (let i = 0; i < steps; i++) {
                const sx = x1 + i * sw;
                const y1 = startY - i * rise;
                const y2 = y1 - rise;
                d += ` L ${(sx + sw * 0.5).toFixed(1)} ${y1.toFixed(1)} L ${(sx + sw * 0.5).toFixed(1)} ${y2.toFixed(1)} L ${(sx + sw).toFixed(1)} ${y2.toFixed(1)}`;
            }
            return d;
        }
        if (pattern === 'bumps') {
            const hops = 7;
            const hw = w / hops;
            const base = cy + amp * 0.35;
            let d = `M ${x1} ${base}`;
            for (let i = 0; i < hops; i++) {
                const sx = x1 + i * hw;
                d += ` A ${(hw / 2).toFixed(1)} ${(amp * 0.95).toFixed(1)} 0 0 1 ${(sx + hw).toFixed(1)} ${base}`;
            }
            return d;
        }
        if (pattern === 'slant') {
            const segs = 6;
            const sw = w / segs;
            const top = cy - amp * 0.85;
            const bot = cy + amp * 0.85;
            let d = `M ${x1} ${bot}`;
            for (let i = 0; i < segs; i++) {
                const sx = x1 + i * sw;
                d += ` L ${(sx + sw * 0.45).toFixed(1)} ${top} L ${(sx + sw * 0.7).toFixed(1)} ${bot} L ${(sx + sw).toFixed(1)} ${bot}`;
            }
            return d;
        }
        // Default: curly loops
        const loops = 5;
        const lw = w / loops;
        const base = cy + amp * 0.45;
        let d = `M ${x1} ${base}`;
        for (let i = 0; i < loops; i++) {
            const sx = x1 + i * lw;
            const mx = sx + lw * 0.5;
            d += ` C ${(sx + lw * 0.85).toFixed(1)} ${base}, ${(mx + lw * 0.25).toFixed(1)} ${(cy - amp * 1.35).toFixed(1)}, ${mx.toFixed(1)} ${(cy - amp * 1.35).toFixed(1)}`;
            d += ` C ${(mx - lw * 0.25).toFixed(1)} ${(cy - amp * 1.35).toFixed(1)}, ${(sx + lw * 0.15).toFixed(1)} ${base}, ${(sx + lw).toFixed(1)} ${base}`;
        }
        return d;
    }

    function buildFluffyCloudPath(cx, cy, w, h) {
        // Clamp to a cheerful landscape cloud aspect ratio so tall grid cells stay fluffy, not stretched
        const cw = w * 0.94;
        const ch = Math.min(h * 0.86, cw * 0.56);
        const l = cx - cw / 2;
        const r = cx + cw / 2;
        const t = cy - ch / 2;
        const b = cy + ch * 0.44;
        const yMid = t + ch * 0.56;
        return [
            `M ${(l + cw * 0.16).toFixed(1)} ${b.toFixed(1)}`,
            `C ${(l - cw * 0.02).toFixed(1)} ${b.toFixed(1)}, ${(l - cw * 0.02).toFixed(1)} ${yMid.toFixed(1)}, ${(l + cw * 0.12).toFixed(1)} ${(yMid - ch * 0.14).toFixed(1)}`,
            `C ${(l + cw * 0.10).toFixed(1)} ${(t + ch * 0.08).toFixed(1)}, ${(l + cw * 0.30).toFixed(1)} ${(t - ch * 0.02).toFixed(1)}, ${(cx - cw * 0.11).toFixed(1)} ${(t + ch * 0.13).toFixed(1)}`,
            `C ${(cx - cw * 0.02).toFixed(1)} ${(t - ch * 0.12).toFixed(1)}, ${(cx + cw * 0.18).toFixed(1)} ${(t - ch * 0.10).toFixed(1)}, ${(cx + cw * 0.22).toFixed(1)} ${(t + ch * 0.15).toFixed(1)}`,
            `C ${(r - cw * 0.14).toFixed(1)} ${(t + ch * 0.07).toFixed(1)}, ${(r - cw * 0.02).toFixed(1)} ${(t + ch * 0.24).toFixed(1)}, ${(r - cw * 0.10).toFixed(1)} ${(yMid - ch * 0.10).toFixed(1)}`,
            `C ${(r + cw * 0.02).toFixed(1)} ${(yMid + ch * 0.04).toFixed(1)}, ${(r + cw * 0.02).toFixed(1)} ${b.toFixed(1)}, ${(r - cw * 0.16).toFixed(1)} ${b.toFixed(1)}`,
            'Z'
        ].join(' ');
    }

    function renderBorderFrameSVG(W, H, pal) {
        const frame = state.borderFrame;
        if (frame === 'none') return '';
        const strokeCol = state.palette === 'bw' ? '#334155' : pal.accent;
        if (frame === 'solid') {
            return `<rect x="16" y="16" width="${W - 32}" height="${H - 32}" rx="18" fill="none" stroke="${strokeCol}" stroke-width="5"/>`;
        }
        if (frame === 'dotted') {
            return `<rect x="18" y="18" width="${W - 36}" height="${H - 36}" rx="20" fill="none" stroke="${strokeCol}" stroke-width="4" stroke-dasharray="2 12" stroke-linecap="round"/>`;
        }
        if (frame === 'checks') {
            let out = `<rect x="16" y="16" width="${W - 32}" height="${H - 32}" fill="none" stroke="#1e293b" stroke-width="2"/>`;
            const step = 28;
            for (let x = 16; x < W - 24; x += step * 2) {
                const sw = Math.min(step, W - 16 - x);
                out += `<rect x="${x}" y="10" width="${sw}" height="6" fill="${strokeCol}"/>`;
                out += `<rect x="${x + step}" y="${H - 16}" width="${Math.min(step, Math.max(0, W - 16 - (x + step)))}" height="6" fill="${strokeCol}"/>`;
            }
            for (let y = 16; y < H - 24; y += step * 2) {
                const sh = Math.min(step, H - 16 - y);
                out += `<rect x="10" y="${y}" width="6" height="${sh}" fill="${strokeCol}"/>`;
                out += `<rect x="${W - 16}" y="${y + step}" width="6" height="${Math.min(step, Math.max(0, H - 16 - (y + step)))}" fill="${strokeCol}"/>`;
            }
            return out;
        }
        if (frame === 'wavy') {
            let top = `M 24 18`;
            let bot = `M 24 ${H - 18}`;
            const seg = 34;
            const countX = Math.floor((W - 48) / seg);
            for (let i = 0; i < countX; i++) {
                const sx = 24 + i * seg;
                top += ` Q ${(sx + seg / 2).toFixed(1)} ${i % 2 === 0 ? 8 : 28} ${(sx + seg).toFixed(1)} 18`;
                bot += ` Q ${(sx + seg / 2).toFixed(1)} ${i % 2 === 0 ? H - 8 : H - 28} ${(sx + seg).toFixed(1)} ${H - 18}`;
            }
            return `<path d="${top}" fill="none" stroke="${strokeCol}" stroke-width="3" stroke-linecap="round"/><path d="${bot}" fill="none" stroke="${strokeCol}" stroke-width="3" stroke-linecap="round"/>`;
        }
        if (frame === 'stars') {
            let out = '';
            const count = Math.floor((W - 80) / 72);
            for (let i = 0; i <= count; i++) {
                const x = 40 + (i * (W - 80)) / Math.max(1, count);
                out += `<text x="${x.toFixed(1)}" y="24" text-anchor="middle" font-size="14" fill="${strokeCol}">★</text>`;
                out += `<text x="${x.toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="14" fill="${strokeCol}">★</text>`;
            }
            return out;
        }
        return '';
    }

    function renderLinedRowSVG(text, x, y, width, rowH, fontSize, pal, fontStack, isBlank = false, forceRepeat = null) {
        const topY = y + rowH * 0.16;
        const midY = y + rowH * 0.48;
        const baseY = y + rowH * 0.78;
        const descY = y + rowH * 0.94;
        let svg = '';

        if (state.guideStyle === '3line' || state.guideStyle === '4line') {
            svg += `<line x1="${x}" y1="${topY.toFixed(1)}" x2="${x + width}" y2="${topY.toFixed(1)}" stroke="${pal.topLine}" stroke-width="1.6"/>`;
            svg += `<line x1="${x}" y1="${midY.toFixed(1)}" x2="${x + width}" y2="${midY.toFixed(1)}" stroke="${pal.midLine}" stroke-width="1.5" stroke-dasharray="6 5"/>`;
            svg += `<line x1="${x}" y1="${baseY.toFixed(1)}" x2="${x + width}" y2="${baseY.toFixed(1)}" stroke="${pal.baseLine}" stroke-width="2.1"/>`;
            if (state.guideStyle === '4line') {
                svg += `<line x1="${x}" y1="${descY.toFixed(1)}" x2="${x + width}" y2="${descY.toFixed(1)}" stroke="${pal.descLine}" stroke-width="1.3" stroke-dasharray="3 4"/>`;
            }
        } else if (state.guideStyle === 'single') {
            svg += `<line x1="${x}" y1="${baseY.toFixed(1)}" x2="${x + width}" y2="${baseY.toFixed(1)}" stroke="${pal.baseLine}" stroke-width="2.1"/>`;
        } else if (state.guideStyle === 'boxes') {
            return renderLetterBoxesRowSVG(text, x, y, width, rowH, fontSize, pal, fontStack, isBlank, forceRepeat);
        }

        if (isBlank || !text) {
            if (isBlank && state.startDots) {
                svg += `<circle cx="${(x + 8).toFixed(1)}" cy="${(midY - fontSize * 0.08).toFixed(1)}" r="3" fill="${pal.dot}" opacity="0.55"/>`;
            }
            return svg;
        }

        const charFactor = FONT_WIDTH_FACTORS[state.fontFamily] || 0.58;
        const ls = Number(state.letterSpacing) || 0;
        const wordW = Math.max(fontSize * 0.85, text.length * (fontSize * charFactor + ls * 0.8));
        const gapW = Math.max(26, fontSize * 0.65);
        const maxFit = Math.max(1, Math.floor((width + gapW) / (wordW + gapW)));
        const targetRep = forceRepeat !== null ? forceRepeat : (state.repeatMode === 'auto' ? maxFit : Number(state.repeatMode));
        const reps = Math.min(maxFit, Math.max(1, targetRep));
        const stepW = reps > 1 ? Math.min(wordW + gapW * 1.4, (width - wordW - 12) / (reps - 1)) : 0;

        for (let r = 0; r < reps; r++) {
            const tx = x + 10 + r * stepW;
            if (tx + wordW * 0.55 > x + width) break;
            if (state.traceStyle === 'scaffold' && r >= 3) break;
            const attrs = getTraceTextAttrs(null, Math.min(3, r));
            svg += `<text x="${tx.toFixed(1)}" y="${(baseY - 2).toFixed(1)}" font-family="${fontStack}" font-weight="700" font-size="${fontSize}" letter-spacing="${ls}" ${attrs}>${renderTraceGlyphs(text, attrs, r)}</text>`;
            svg += renderStartCue(tx - 4, midY - fontSize * 0.12, pal, 3.2);
        }
        return svg;
    }

    function renderLetterBoxesRowSVG(text, x, y, width, rowH, fontSize, pal, fontStack, isBlank = false, forceRepeat = null) {
        let svg = '';
        const boxSize = Math.min(rowH * 0.84, Math.max(34, fontSize * 1.12));
        const gap = 8;
        const count = Math.floor((width + gap) / (boxSize + gap));
        const boxY = y + (rowH - boxSize) / 2;
        const chars = isBlank ? [] : text.replace(/\s+/g, ' ').split('');
        const repeatUnit = chars.length > 0 ? [...chars, ' '] : [];
        const repLimit = forceRepeat !== null ? forceRepeat : (state.repeatMode === 'auto' ? 99 : Number(state.repeatMode));

        for (let i = 0; i < count; i++) {
            const bx = x + i * (boxSize + gap);
            svg += `<rect x="${bx.toFixed(1)}" y="${boxY.toFixed(1)}" width="${boxSize.toFixed(1)}" height="${boxSize.toFixed(1)}" rx="8" fill="${pal.boxFill}" stroke="${pal.topLine}" stroke-width="1.8"/>`;
            svg += `<line x1="${bx.toFixed(1)}" y1="${(boxY + boxSize * 0.52).toFixed(1)}" x2="${(bx + boxSize).toFixed(1)}" y2="${(boxY + boxSize * 0.52).toFixed(1)}" stroke="${pal.midLine}" stroke-width="1.2" stroke-dasharray="4 4"/>`;
            if (!isBlank && repeatUnit.length > 0) {
                const ch = repeatUnit[i % repeatUnit.length];
                const repIdx = Math.floor(i / repeatUnit.length);
                if (repIdx < repLimit && ch && ch !== ' ') {
                    const attrs = getTraceTextAttrs(null, Math.min(3, repIdx));
                    svg += `<text x="${(bx + boxSize / 2).toFixed(1)}" y="${(boxY + boxSize * 0.74).toFixed(1)}" text-anchor="middle" font-family="${fontStack}" font-weight="700" font-size="${(boxSize * 0.65).toFixed(1)}" ${attrs}>${renderTraceGlyphs(ch, attrs, i)}</text>`;
                    if (state.startDots && !(state.traceStyle === 'scaffold' && repIdx >= 3)) {
                        svg += `<circle cx="${(bx + boxSize * 0.24).toFixed(1)}" cy="${(boxY + boxSize * 0.24).toFixed(1)}" r="3.1" fill="${pal.dot}"/>`;
                    }
                }
            }
        }
        return svg;
    }

    function renderFunPathsBlock(startY, blockH, count, lines, offsetIdx, W, marginX, contentW, pal) {
        const rowH = blockH / count;
        const amp = Math.min(26, rowH * 0.26);
        const themeList = FUN_PAIR_THEMES[state.pathTheme] || FUN_PAIR_THEMES.mixed;
        const pairs = state.pairSeed > 0 ? shuffleArray(themeList, state.pairSeed) : themeList;
        const isRoad = state.pathTrack === 'road';
        let out = '';

        for (let i = 0; i < count; i++) {
            const globalIdx = offsetIdx + i;
            const pair = pairs[globalIdx % pairs.length];
            const cy = startY + i * rowH + rowH / 2;
            const pat = state.pathPattern === 'mixed' ? PATH_CYCLE[globalIdx % PATH_CYCLE.length] : state.pathPattern;
            const strokeCol = pal.funColors[globalIdx % pal.funColors.length];
            const pathX1 = marginX + 68;
            const pathX2 = W - marginX - 68;
            const d = buildFunPathD(pat, pathX1, pathX2, cy, amp);

            out += `<rect x="${marginX}" y="${(startY + i * rowH + 6).toFixed(1)}" width="${contentW}" height="${(rowH - 12).toFixed(1)}" rx="16" fill="${pal.cardBg}" stroke="#cbd5e1" stroke-width="1.5"/>`;
            out += `<circle cx="${marginX + 34}" cy="${cy.toFixed(1)}" r="23" fill="#ffffff" stroke="#1e293b" stroke-width="2.5"/>`;
            out += `<text x="${marginX + 34}" y="${(cy + 8.5).toFixed(1)}" text-anchor="middle" font-size="23">${pair.start}</text>`;
            out += `<circle cx="${W - marginX - 34}" cy="${cy.toFixed(1)}" r="23" fill="#ffffff" stroke="#1e293b" stroke-width="2.5"/>`;
            out += `<text x="${W - marginX - 34}" y="${(cy + 8.5).toFixed(1)}" text-anchor="middle" font-size="23">${pair.end}</text>`;

            if (isRoad) {
                const roadW = Math.min(26, Math.max(18, rowH * 0.24));
                out += `<path d="${d}" fill="none" stroke="${pal.roadOuter}" stroke-width="${roadW}" stroke-linecap="round" stroke-linejoin="round"/>`;
                out += `<path d="${d}" fill="none" stroke="${pal.roadFill}" stroke-width="${roadW - 4}" stroke-linecap="round" stroke-linejoin="round"/>`;
                out += `<path class="kk-demo-path" data-demo-color="${strokeCol}" d="${d}" fill="none" stroke="${strokeCol}" stroke-width="2.8" stroke-dasharray="8 8" stroke-linecap="round" stroke-linejoin="round" opacity="${Math.min(1, state.darkness / 100 + 0.2).toFixed(2)}"/>`;
            } else {
                out += `<path class="kk-demo-path" data-demo-color="${strokeCol}" d="${d}" fill="none" stroke="${strokeCol}" stroke-width="3.8" stroke-dasharray="9 8" stroke-linecap="round" stroke-linejoin="round" opacity="${Math.min(1, state.darkness / 100 + 0.15).toFixed(2)}"/>`;
            }

            if (state.startDots) {
                out += `<circle cx="${pathX1}" cy="${cy.toFixed(1)}" r="5" fill="${pal.dot}" stroke="#1e293b" stroke-width="1.5"/>`;
            }
            if (state.pathArrows) {
                out += `<path d="M ${(pathX1 + 10).toFixed(1)} ${(cy - 5).toFixed(1)} L ${(pathX1 + 17).toFixed(1)} ${cy.toFixed(1)} L ${(pathX1 + 10).toFixed(1)} ${(cy + 5).toFixed(1)}" fill="none" stroke="${pal.dot}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
            }
            const label = lines[i] ? transformCase(lines[i]) : '';
            if (label) {
                out += `<text x="${marginX + 74}" y="${(startY + i * rowH + 22).toFixed(1)}" font-family="Fredoka, sans-serif" font-weight="600" font-size="12" fill="#64748b">${escapeXml(label)}</text>`;
            }
        }
        return out;
    }

    function pickShapesList(lines, count) {
        const matched = [];
        const used = new Set();
        for (const raw of lines) {
            const key = raw.trim().toLowerCase();
            const found = SHAPE_BY_NAME.get(key);
            if (found && !used.has(found.id)) {
                matched.push(found);
                used.add(found.id);
            }
        }
        const pool = state.shapeSeed > 0 ? shuffleArray(SHAPES, state.shapeSeed) : SHAPES;
        const result = matched.slice();
        for (const s of pool) {
            if (result.length >= count) break;
            if (!used.has(s.id)) result.push(s);
        }
        return result.slice(0, count);
    }

    function renderShapesBlock(startY, blockH, cols, rows, lines, W, marginX, contentW, pal, fontStack) {
        const count = cols * rows;
        const list = pickShapesList(lines, count);
        const cellW = contentW / cols;
        const cellH = blockH / rows;
        const dash = state.traceStyle === 'dotted' ? '2 7' : (state.traceStyle === 'hollow' ? 'none' : '10 7');
        const alpha = Math.min(1, state.darkness / 100 + 0.16).toFixed(2);
        let out = '';

        for (let i = 0; i < count; i++) {
            const r = Math.floor(i / cols);
            const c = i % cols;
            const sh = list[i % list.length];
            const bx = marginX + c * cellW + 8;
            const by = startY + r * cellH + 8;
            const bw = cellW - 16;
            const bh = cellH - 16;
            const strokeCol = pal.funColors[i % pal.funColors.length];
            const fill = pal.rainbowFills[i % pal.rainbowFills.length];
            const labelH = state.shapeLabels ? 38 : 10;
            const shapeBox = Math.min(bw - 32, bh - labelH - 22);
            const scale = shapeBox / 100;
            const tx = bx + (bw - shapeBox) / 2;
            const ty = by + 12 + (bh - labelH - 12 - shapeBox) / 2;

            out += `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="22" fill="${fill}" stroke="#1e293b" stroke-width="2.5"/>`;
            out += `<g transform="translate(${tx.toFixed(1)}, ${ty.toFixed(1)}) scale(${scale.toFixed(3)})">`;
            out += `<path class="kk-demo-path" data-demo-color="${strokeCol}" d="${sh.d}" fill="#ffffff" fill-opacity="0.7" stroke="${strokeCol}" stroke-width="${(3.8 / scale).toFixed(2)}" ${dash !== 'none' ? `stroke-dasharray="${(dash.split(' ').map(Number).map((v) => (v / scale).toFixed(1)).join(' '))}"` : ''} stroke-linecap="round" stroke-linejoin="round" opacity="${alpha}"/>`;
            if (state.startDots) {
                out += `<circle cx="${sh.sx}" cy="${sh.sy}" r="${(5 / scale).toFixed(2)}" fill="${pal.dot}" stroke="#1e293b" stroke-width="${(1.4 / scale).toFixed(2)}"/>`;
            }
            out += `</g>`;

            if (state.shapeLabels) {
                const nameText = transformCase(sh.name);
                const fs = Math.min(state.fontSize * 0.72, 30);
                const attrs = getTraceTextAttrs();
                out += `<text x="${(bx + bw / 2).toFixed(1)}" y="${(by + bh - 12).toFixed(1)}" text-anchor="middle" font-family="${fontStack}" font-weight="700" font-size="${fs.toFixed(1)}" letter-spacing="1.5" ${attrs}>${renderTraceGlyphs(nameText, attrs, i)}</text>`;
            }
        }
        return out;
    }

    function renderTraceDrawBlock(startY, blockH, lines, isLand, marginX, contentW, pal, fontStack) {
        const cols = 2;
        const rows = Math.max(1, Math.min(isLand ? 2 : 3, Math.ceil(lines.length / cols)));
        const cellW = contentW / cols;
        const cellH = blockH / rows;
        let out = '';

        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const idx = r * cols + c;
                if (idx >= lines.length && lines.length > 0) continue;
                const word = transformCase(lines[idx] || '');
                const bx = marginX + c * cellW + 8;
                const by = startY + r * cellH + 8;
                const bw = cellW - 16;
                const bh = cellH - 16;
                const fill = pal.rainbowFills[idx % pal.rainbowFills.length];
                const topRowH = Math.min(82, bh * 0.34);

                out += `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="20" fill="#ffffff" stroke="#1e293b" stroke-width="2.5"/>`;
                out += `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${topRowH.toFixed(1)}" rx="18" fill="${fill}" stroke="#1e293b" stroke-width="2"/>`;

                const rowFs = Math.min(state.fontSize, topRowH * 0.56);
                out += renderLinedRowSVG(word, bx + 14, by + 6, bw - 28, topRowH - 10, rowFs, pal, fontStack, !word, 1);

                const drawX = bx + 14;
                const drawY = by + topRowH + 10;
                const drawW = bw - 28;
                const drawH = bh - topRowH - 22;
                out += `<rect x="${drawX.toFixed(1)}" y="${drawY.toFixed(1)}" width="${drawW.toFixed(1)}" height="${drawH.toFixed(1)}" rx="14" fill="${pal.cardBg}" stroke="#94a3b8" stroke-width="2" stroke-dasharray="7 6"/>`;
                out += `<text x="${(drawX + 14).toFixed(1)}" y="${(drawY + 22).toFixed(1)}" font-family="Fredoka, sans-serif" font-weight="600" font-size="12.5" fill="#94a3b8">Draw it!</text>`;
                // Mini pencil doodle (vector, no emoji risk)
                const px = drawX + drawW - 26;
                const py = drawY + 14;
                out += `<g transform="translate(${px.toFixed(1)}, ${py.toFixed(1)}) rotate(-38)" opacity="0.5">
                    <rect x="0" y="0" width="14" height="5" rx="1" fill="${pal.accent}" stroke="#64748b" stroke-width="1"/>
                    <polygon points="14,0 19,2.5 14,5" fill="#f8fafc" stroke="#64748b" stroke-width="1"/>
                </g>`;
            }
        }
        return out;
    }

    function buildWordHuntList(target) {
        const clean = target.trim();
        const chars = clean.split('');
        const reversed = chars.length > 2 ? chars.slice().reverse().join('') : clean + 'a';
        const swapped = chars.length > 2
            ? chars[1] + chars[0] + chars.slice(2).join('')
            : chars[0] + 'o';
        const seed = clean.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
        const decoysPool = NAME_DECOYS.filter((d) => d.toLowerCase() !== clean.toLowerCase());
        const shuffledDecoys = shuffleArray(decoysPool, seed);

        const candidates = [clean, clean, clean, swapped !== clean ? swapped : shuffledDecoys[3], reversed !== clean ? reversed : shuffledDecoys[4], shuffledDecoys[0], shuffledDecoys[1], shuffledDecoys[2]];
        return shuffleArray(candidates.map((w) => transformCase(w)), seed + 7).slice(0, 8);
    }

    function renderNameMatSVG(rawName, bodyStartY, availH, W, marginX, contentW, isLand, pal, fontStack) {
        const name = transformCase(rawName || 'Maya');
        let out = '';

        const renderSectionLabel = (lx, ly, num, text, col) => `
            <circle cx="${lx + 11}" cy="${ly - 5}" r="11" fill="${col}" stroke="#1e293b" stroke-width="2"/>
            <text x="${lx + 11}" y="${ly - 0.5}" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="12" fill="#1e293b">${num}</text>
            <text x="${lx + 28}" y="${ly}" font-family="Fredoka, sans-serif" font-weight="700" font-size="14" fill="#1e293b">${text}</text>
        `;

        if (isLand) {
            const leftW = contentW * 0.52;
            const rightX = marginX + leftW + 20;
            const rightW = contentW - leftW - 20;

            // Left Top: Rainbow It!
            const rH = availH * 0.44;
            out += `<rect x="${marginX}" y="${bodyStartY}" width="${leftW.toFixed(1)}" height="${rH.toFixed(1)}" rx="22" fill="${pal.rainbowFills[0]}" stroke="#1e293b" stroke-width="2.5"/>`;
            out += renderSectionLabel(marginX + 16, bodyStartY + 26, '1', 'Rainbow trace 3 times!', '#fde047');
            const bigFs = Math.min(state.fontSize * 2.1, rH * 0.54, (leftW - 40) / Math.max(2, name.length * 0.62));
            const hAttrs = getTraceTextAttrs('hollow');
            out += `<text x="${(marginX + leftW / 2).toFixed(1)}" y="${(bodyStartY + rH * 0.7).toFixed(1)}" text-anchor="middle" font-family="${fontStack}" font-weight="700" font-size="${bigFs.toFixed(1)}" letter-spacing="4" ${hAttrs}>${renderTraceGlyphs(name, hAttrs, 0)}</text>`;
            for (let k = 0; k < 3; k++) {
                out += `<circle cx="${(marginX + leftW - 26 - k * 24).toFixed(1)}" cy="${(bodyStartY + 22).toFixed(1)}" r="8" fill="#ffffff" stroke="#1e293b" stroke-width="2"/>`;
            }

            // Left Bottom: Trace It & Write It
            const tY = bodyStartY + rH + 14;
            const tH = availH - rH - 14;
            out += `<rect x="${marginX}" y="${tY.toFixed(1)}" width="${leftW.toFixed(1)}" height="${tH.toFixed(1)}" rx="22" fill="#ffffff" stroke="#1e293b" stroke-width="2.5"/>`;
            out += renderSectionLabel(marginX + 16, tY + 26, '2', 'Trace it, then write it!', '#bae6fd');
            const innerH = (tH - 44) / 2;
            const lfs = Math.min(state.fontSize, innerH * 0.6);
            out += renderLinedRowSVG(name, marginX + 16, tY + 34, leftW - 32, innerH, lfs, pal, fontStack, false, 2);
            out += renderLinedRowSVG('', marginX + 16, tY + 34 + innerH, leftW - 32, innerH, lfs, pal, fontStack, true);

            // Right Top: Box It!
            const bH = availH * 0.44;
            out += `<rect x="${rightX.toFixed(1)}" y="${bodyStartY}" width="${rightW.toFixed(1)}" height="${bH.toFixed(1)}" rx="22" fill="${pal.rainbowFills[1]}" stroke="#1e293b" stroke-width="2.5"/>`;
            out += renderSectionLabel(rightX + 16, bodyStartY + 26, '3', 'Spell it in boxes!', '#bbf7d0');
            const boxRowH = (bH - 48) / 2;
            out += renderLetterBoxesRowSVG(name, rightX + 16, bodyStartY + 38, rightW - 32, boxRowH, Math.min(state.fontSize, boxRowH * 0.72), pal, fontStack, false, 1);
            out += renderLetterBoxesRowSVG('', rightX + 16, bodyStartY + 38 + boxRowH, rightW - 32, boxRowH, Math.min(state.fontSize, boxRowH * 0.72), pal, fontStack, true);

            // Right Bottom: Find & Circle (or Extra Blank Write)
            const fY = bodyStartY + bH + 14;
            const fH = availH - bH - 14;
            out += `<rect x="${rightX.toFixed(1)}" y="${fY.toFixed(1)}" width="${rightW.toFixed(1)}" height="${fH.toFixed(1)}" rx="22" fill="${pal.rainbowFills[2]}" stroke="#1e293b" stroke-width="2.5"/>`;
            if (state.nameWordHunt) {
                out += renderSectionLabel(rightX + 16, fY + 26, '4', 'Find & circle your name!', '#fbcfe8');
                const pills = buildWordHuntList(name);
                const cols = 4;
                const pW = (rightW - 44) / cols;
                const pH = (fH - 56) / 2;
                pills.forEach((p, idx) => {
                    const pr = Math.floor(idx / cols);
                    const pc = idx % cols;
                    const px = rightX + 14 + pc * (pW + 5);
                    const py = fY + 40 + pr * (pH + 6);
                    out += `<rect x="${px.toFixed(1)}" y="${py.toFixed(1)}" width="${pW.toFixed(1)}" height="${(pH - 6).toFixed(1)}" rx="14" fill="#ffffff" stroke="#1e293b" stroke-width="2"/>`;
                    out += `<text x="${(px + pW / 2).toFixed(1)}" y="${(py + pH / 2 + 5).toFixed(1)}" text-anchor="middle" font-family="${fontStack}" font-weight="700" font-size="${Math.min(22, pW * 0.25).toFixed(1)}" fill="#1e293b">${escapeXml(p)}</text>`;
                });
            } else {
                out += renderSectionLabel(rightX + 16, fY + 26, '4', 'Write it all by yourself!', '#fbcfe8');
                out += renderLinedRowSVG('', rightX + 16, fY + 40, rightW - 32, (fH - 50) / 2, lfs, pal, fontStack, true);
                out += renderLinedRowSVG('', rightX + 16, fY + 40 + (fH - 50) / 2, rightW - 32, (fH - 50) / 2, lfs, pal, fontStack, true);
            }
            return out;
        }

        // Portrait 5-Band Hero Mat
        const gap = 14;
        const h1 = availH * 0.25;
        const h2 = availH * 0.16;
        const h3 = availH * 0.20;
        const h4 = state.nameWordHunt ? availH * 0.18 : 0;
        const h5 = availH - h1 - h2 - h3 - h4 - gap * (state.nameWordHunt ? 4 : 3);

        // 1. Rainbow Name Poster
        let cy = bodyStartY;
        out += `<rect x="${marginX}" y="${cy.toFixed(1)}" width="${contentW}" height="${h1.toFixed(1)}" rx="24" fill="${pal.rainbowFills[0]}" stroke="#1e293b" stroke-width="2.5"/>`;
        out += renderSectionLabel(marginX + 18, cy + 28, '1', 'Rainbow trace with 3 colors!', '#fde047');
        for (let k = 0; k < 3; k++) {
            out += `<circle cx="${(W - marginX - 28 - k * 26).toFixed(1)}" cy="${(cy + 23).toFixed(1)}" r="8.5" fill="#ffffff" stroke="#1e293b" stroke-width="2"/>`;
        }
        const bigFs = Math.min(state.fontSize * 2.25, h1 * 0.58, (contentW - 60) / Math.max(2, name.length * 0.62));
        const hAttrs = getTraceTextAttrs('hollow');
        out += `<text x="${W / 2}" y="${(cy + h1 * 0.72).toFixed(1)}" text-anchor="middle" font-family="${fontStack}" font-weight="700" font-size="${bigFs.toFixed(1)}" letter-spacing="5" ${hAttrs}>${renderTraceGlyphs(name, hAttrs, 0)}</text>`;

        // 2. Trace It!
        cy += h1 + gap;
        out += `<rect x="${marginX}" y="${cy.toFixed(1)}" width="${contentW}" height="${h2.toFixed(1)}" rx="20" fill="#ffffff" stroke="#1e293b" stroke-width="2.5"/>`;
        out += renderSectionLabel(marginX + 18, cy + 25, '2', 'Trace carefully along the lines', '#bae6fd');
        const tFs = Math.min(state.fontSize, (h2 - 38) * 0.66);
        out += renderLinedRowSVG(name, marginX + 18, cy + 32, contentW - 36, h2 - 42, tFs, pal, fontStack, false);

        // 3. Box It!
        cy += h2 + gap;
        out += `<rect x="${marginX}" y="${cy.toFixed(1)}" width="${contentW}" height="${h3.toFixed(1)}" rx="20" fill="${pal.rainbowFills[1]}" stroke="#1e293b" stroke-width="2.5"/>`;
        out += renderSectionLabel(marginX + 18, cy + 25, '3', 'Trace inside the boxes, then copy!', '#bbf7d0');
        const boxRowH = (h3 - 42) / 2;
        out += renderLetterBoxesRowSVG(name, marginX + 18, cy + 34, contentW - 36, boxRowH, Math.min(state.fontSize, boxRowH * 0.72), pal, fontStack, false, 1);
        out += renderLetterBoxesRowSVG('', marginX + 18, cy + 34 + boxRowH, contentW - 36, boxRowH, Math.min(state.fontSize, boxRowH * 0.72), pal, fontStack, true);

        // 4. Find & Circle!
        if (state.nameWordHunt) {
            cy += h3 + gap;
            out += `<rect x="${marginX}" y="${cy.toFixed(1)}" width="${contentW}" height="${h4.toFixed(1)}" rx="20" fill="${pal.rainbowFills[2]}" stroke="#1e293b" stroke-width="2.5"/>`;
            out += renderSectionLabel(marginX + 18, cy + 25, '4', 'Find & circle your name!', '#fbcfe8');
            const pills = buildWordHuntList(name);
            const cols = 4;
            const pGap = 10;
            const pW = (contentW - 36 - pGap * (cols - 1)) / cols;
            const pH = (h4 - 50) / 2;
            pills.forEach((p, idx) => {
                const pr = Math.floor(idx / cols);
                const pc = idx % cols;
                const px = marginX + 18 + pc * (pW + pGap);
                const py = cy + 36 + pr * (pH + 6);
                out += `<rect x="${px.toFixed(1)}" y="${py.toFixed(1)}" width="${pW.toFixed(1)}" height="${(pH - 6).toFixed(1)}" rx="16" fill="#ffffff" stroke="#1e293b" stroke-width="2"/>`;
                out += `<text x="${(px + pW / 2).toFixed(1)}" y="${(py + pH / 2 + 5).toFixed(1)}" text-anchor="middle" font-family="${fontStack}" font-weight="700" font-size="${Math.min(24, pW * 0.22).toFixed(1)}" fill="#1e293b">${escapeXml(p)}</text>`;
            });
            cy += h4 + gap;
        } else {
            cy += h3 + gap;
        }

        // 5. Write It Yourself!
        const lastNum = state.nameWordHunt ? '5' : '4';
        out += `<rect x="${marginX}" y="${cy.toFixed(1)}" width="${contentW}" height="${h5.toFixed(1)}" rx="20" fill="#ffffff" stroke="#1e293b" stroke-width="2.5"/>`;
        out += renderSectionLabel(marginX + 18, cy + 25, lastNum, 'Now write it by yourself!', '#fed7aa');
        out += renderLinedRowSVG('', marginX + 18, cy + 34, contentW - 36, h5 - 46, tFs, pal, fontStack, true);

        return out;
    }

    // ----------------------------
    // PAGINATION & FULL SVG BUILDER
    // ----------------------------
    function getLayoutMetrics() {
        const isLand = state.orient === 'landscape';
        const W = isLand ? 1123 : 794;
        const H = isLand ? 794 : 1123;
        const marginX = state.borderFrame === 'none' ? 44 : 52;
        const marginTop = state.borderFrame === 'none' ? 36 : 42;
        const contentW = W - marginX * 2;
        const headerH = 88;
        const footerH = state.showStarsFooter ? 52 : 36;
        const bodyStartY = marginTop + headerH;
        const availH = H - bodyStartY - footerH - (state.borderFrame === 'none' ? 14 : 24);
        return { isLand, W, H, marginX, marginTop, contentW, headerH, footerH, bodyStartY, availH };
    }

    function computePages() {
        const m = getLayoutMetrics();
        const activeLines = state.lines;

        if (state.mode === 'fun' && state.funSubmode === 'name') {
            const names = activeLines.length > 0 ? activeLines : ['Maya'];
            return names.map((n, i) => ({ type: 'name', items: [n], pageNum: i + 1 }));
        }

        if (state.mode === 'fun') {
            if (state.funSubmode === 'paths') {
                const cap = m.isLand ? 4 : 6;
                if (!state.autoPaginate || activeLines.length <= cap) {
                    return [{ type: 'paths', items: activeLines, offset: 0, count: cap }];
                }
                const pages = [];
                for (let i = 0; i < activeLines.length; i += cap) {
                    pages.push({ type: 'paths', items: activeLines.slice(i, i + cap), offset: i, count: cap });
                }
                return pages;
            }
            if (state.funSubmode === 'clouds') {
                const cols = m.isLand ? 3 : 2;
                const cap = cols * (m.isLand ? 3 : 4);
                const list = activeLines.length > 0 ? activeLines : ['cat', 'dog', 'sun', 'hat'];
                if (!state.autoPaginate || list.length <= cap) {
                    return [{ type: 'clouds', items: list }];
                }
                const pages = [];
                for (let i = 0; i < list.length; i += cap) {
                    pages.push({ type: 'clouds', items: list.slice(i, i + cap) });
                }
                return pages;
            }
            if (state.funSubmode === 'rainbow') {
                const cap = m.isLand ? 3 : 4;
                const list = activeLines.length > 0 ? activeLines : ['sun', 'cat', 'star'];
                if (!state.autoPaginate || list.length <= cap) {
                    return [{ type: 'rainbow', items: list.slice(0, cap) }];
                }
                const pages = [];
                for (let i = 0; i < list.length; i += cap) {
                    pages.push({ type: 'rainbow', items: list.slice(i, i + cap) });
                }
                return pages;
            }
            if (state.funSubmode === 'shapes') {
                const cap = 6;
                return [{ type: 'shapes', items: activeLines, cap }];
            }
            if (state.funSubmode === 'draw') {
                const cap = m.isLand ? 4 : 6;
                const list = activeLines.length > 0 ? activeLines : ['cat', 'sun', 'tree', 'fish'];
                if (!state.autoPaginate || list.length <= cap) {
                    return [{ type: 'draw', items: list.slice(0, cap) }];
                }
                const pages = [];
                for (let i = 0; i < list.length; i += cap) {
                    pages.push({ type: 'draw', items: list.slice(i, i + cap) });
                }
                return pages;
            }
        }

        // Rows or Combo
        const rowTargetH = Math.max(58, state.fontSize * 1.65);
        const usableH = state.mode === 'combo' ? m.availH * 0.62 - 14 : m.availH;
        const maxRows = Math.max(2, Math.floor(usableH / rowTargetH));
        const unit = state.extraBlankRow ? 2 : 1;
        const itemsPerPage = Math.max(1, Math.floor(maxRows / unit));

        if (!state.autoPaginate || activeLines.length === 0 || activeLines.length <= itemsPerPage) {
            return [{ type: state.mode, items: activeLines, maxRows, offset: 0 }];
        }
        const pages = [];
        for (let i = 0; i < activeLines.length; i += itemsPerPage) {
            pages.push({ type: state.mode, items: activeLines.slice(i, i + itemsPerPage), maxRows, offset: i });
        }
        return pages;
    }

    function buildWorksheetSVG(pageIndex = 0) {
        const m = getLayoutMetrics();
        const { isLand, W, H, marginX, marginTop, contentW, bodyStartY, availH } = m;
        const pal = getPalette();
        const fontStack = getFontStack();
        const page = cachedPages[pageIndex] || cachedPages[0];
        const totalPages = cachedPages.length;

        const effectiveTitle = state.title.trim() || DEFAULT_TITLE;
        const effectiveSubtitle = state.subtitle.trim() || DEFAULT_SUBTITLE;

        let body = `<rect x="0" y="0" width="${W}" height="${H}" fill="#ffffff"/>`;
        body += renderBorderFrameSVG(W, H, pal);

        // Unified Header
        const titleMaxX = state.showNameDate ? W - marginX - 220 : W - marginX;
        const titleStr = page.type === 'name' && !state.title.trim()
            ? `${transformCase(page.items[0])}'s Name Mat`
            : effectiveTitle;
        const titleFs = titleStr.length > 26 ? 26 : 31;

        body += `<g id="ws-header">
            <text x="${marginX}" y="${marginTop + 31}" font-family="Fredoka, sans-serif" font-weight="700" font-size="${titleFs}" fill="#1e293b">${escapeXml(titleStr.toUpperCase())}</text>
            <text x="${marginX}" y="${marginTop + 54}" font-family="Nunito, sans-serif" font-weight="700" font-size="13" fill="#475569">${escapeXml(effectiveSubtitle)}</text>`;

        if (state.showNameDate && titleMaxX > marginX + 180) {
            body += `
            <text x="${W - marginX - 208}" y="${marginTop + 22}" font-family="Nunito, sans-serif" font-weight="800" font-size="12.5" fill="#1e293b">Name:</text>
            <line x1="${W - marginX - 162}" y1="${marginTop + 24}" x2="${W - marginX}" y2="${marginTop + 24}" stroke="#1e293b" stroke-width="2"/>
            <text x="${W - marginX - 208}" y="${marginTop + 49}" font-family="Nunito, sans-serif" font-weight="800" font-size="12.5" fill="#1e293b">Date:</text>
            <line x1="${W - marginX - 162}" y1="${marginTop + 51}" x2="${W - marginX}" y2="${marginTop + 51}" stroke="#1e293b" stroke-width="2"/>`;
        }
        body += `<line x1="${marginX}" y1="${marginTop + 70}" x2="${W - marginX}" y2="${marginTop + 70}" stroke="#1e293b" stroke-width="3.5" stroke-linecap="round"/>
        </g>`;

        // Body Content by Mode
        if (page.type === 'paths') {
            body += renderFunPathsBlock(bodyStartY, availH, page.count, page.items, page.offset || 0, W, marginX, contentW, pal);
        } else if (page.type === 'clouds') {
            const cols = isLand ? 3 : 2;
            const list = page.items;
            const rows = Math.min(isLand ? 3 : 4, Math.max(2, Math.ceil(list.length / cols)));
            const cellW = contentW / cols;
            const cellH = availH / rows;
            const fs = Math.min(state.fontSize, cellH * 0.40);
            const attrs = getTraceTextAttrs();

            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    const idx = r * cols + c;
                    if (idx >= list.length && rows > 1 && list.length > cols) continue;
                    const word = transformCase(list[idx % list.length]);
                    const cx = marginX + c * cellW + cellW / 2;
                    const cy = bodyStartY + r * cellH + cellH / 2;
                    const bw = cellW - 22;
                    const bh = cellH - 22;
                    const fill = pal.rainbowFills[idx % pal.rainbowFills.length];

                    if (state.cloudStyle === 'fluffy') {
                        const cloudD = buildFluffyCloudPath(cx, cy, bw, bh);
                        body += `<path d="${cloudD}" fill="${fill}" stroke="#1e293b" stroke-width="2.8" stroke-dasharray="10 6" stroke-linecap="round"/>`;
                    } else {
                        const stoneH = Math.min(bh, bw * 0.62);
                        body += `<rect x="${(cx - bw / 2).toFixed(1)}" y="${(cy - stoneH / 2).toFixed(1)}" width="${bw.toFixed(1)}" height="${stoneH.toFixed(1)}" rx="34" fill="${fill}" stroke="#1e293b" stroke-width="2.8" stroke-dasharray="10 6"/>`;
                    }
                    body += `<text x="${cx.toFixed(1)}" y="${(cy + fs * 0.32).toFixed(1)}" text-anchor="middle" font-family="${fontStack}" font-weight="700" font-size="${fs.toFixed(1)}" letter-spacing="${state.letterSpacing}" ${attrs}>${renderTraceGlyphs(word, attrs, idx)}</text>`;
                    if (state.startDots) {
                        body += `<circle cx="${(cx - bw * 0.30).toFixed(1)}" cy="${(cy + 2).toFixed(1)}" r="4.5" fill="${pal.dot}"/>`;
                    }
                }
            }
        } else if (page.type === 'rainbow') {
            const list = page.items;
            const count = Math.max(1, list.length);
            const cardH = availH / count;
            const fs = Math.min(state.fontSize * 1.75, cardH * 0.56);
            const attrs = getTraceTextAttrs(state.traceStyle === 'dashed' ? 'hollow' : state.traceStyle);

            for (let i = 0; i < count; i++) {
                const y = bodyStartY + i * cardH + 8;
                const h = cardH - 16;
                const fill = pal.rainbowFills[i % pal.rainbowFills.length];
                const word = transformCase(list[i]);
                body += `<rect x="${marginX}" y="${y.toFixed(1)}" width="${contentW}" height="${h.toFixed(1)}" rx="24" fill="${fill}" stroke="#1e293b" stroke-width="2.8"/>`;
                body += `<text x="${marginX + 20}" y="${(y + 26).toFixed(1)}" font-family="Fredoka, sans-serif" font-weight="700" font-size="13" fill="#475569">Trace 3 times with different colors!</text>`;
                for (let k = 0; k < 3; k++) {
                    body += `<circle cx="${(W - marginX - 28 - k * 24).toFixed(1)}" cy="${(y + 21).toFixed(1)}" r="8" fill="#ffffff" stroke="#1e293b" stroke-width="2"/>`;
                }
                body += `<text x="${W / 2}" y="${(y + h * 0.72).toFixed(1)}" text-anchor="middle" font-family="${fontStack}" font-weight="700" font-size="${fs.toFixed(1)}" letter-spacing="${Math.max(3, state.letterSpacing)}" ${attrs}>${renderTraceGlyphs(word, attrs, i)}</text>`;
            }
        } else if (page.type === 'shapes') {
            const cols = isLand ? 3 : 2;
            const rows = isLand ? 2 : 3;
            body += renderShapesBlock(bodyStartY, availH, cols, rows, page.items, W, marginX, contentW, pal, fontStack);
        } else if (page.type === 'draw') {
            body += renderTraceDrawBlock(bodyStartY, availH, page.items, isLand, marginX, contentW, pal, fontStack);
        } else if (page.type === 'name') {
            body += renderNameMatSVG(page.items[0], bodyStartY, availH, W, marginX, contentW, isLand, pal, fontStack);
        } else if (page.type === 'combo') {
            const topH = availH * 0.36;
            const botY = bodyStartY + topH + 14;
            const botH = availH - topH - 14;

            if (state.comboWarmup === 'shapes') {
                body += renderShapesBlock(bodyStartY, topH, 3, 1, page.items, W, marginX, contentW, pal, fontStack);
            } else if (state.comboWarmup === 'rainbow') {
                const word = transformCase(page.items[0] || 'sun');
                const fill = pal.rainbowFills[0];
                const attrs = getTraceTextAttrs('hollow');
                const fs = Math.min(state.fontSize * 1.9, topH * 0.56);
                body += `<rect x="${marginX}" y="${bodyStartY}" width="${contentW}" height="${topH.toFixed(1)}" rx="24" fill="${fill}" stroke="#1e293b" stroke-width="2.6"/>`;
                body += `<text x="${marginX + 20}" y="${bodyStartY + 26}" font-family="Fredoka, sans-serif" font-weight="700" font-size="13" fill="#475569">Warm-Up: Rainbow trace the word!</text>`;
                body += `<text x="${W / 2}" y="${(bodyStartY + topH * 0.72).toFixed(1)}" text-anchor="middle" font-family="${fontStack}" font-weight="700" font-size="${fs.toFixed(1)}" letter-spacing="5" ${attrs}>${renderTraceGlyphs(word, attrs, 0)}</text>`;
            } else {
                body += renderFunPathsBlock(bodyStartY, topH, 2, page.items, page.offset || 0, W, marginX, contentW, pal);
            }

            const maxRows = page.maxRows || 4;
            const actualRowH = botH / maxRows;
            let rowIdx = 0;
            for (let i = 0; i < page.items.length && rowIdx < maxRows; i++) {
                body += renderLinedRowSVG(transformCase(page.items[i]), marginX, botY + rowIdx * actualRowH, contentW, actualRowH, state.fontSize, pal, fontStack, false);
                rowIdx++;
                if (state.extraBlankRow && rowIdx < maxRows) {
                    body += renderLinedRowSVG('', marginX, botY + rowIdx * actualRowH, contentW, actualRowH, state.fontSize, pal, fontStack, true);
                    rowIdx++;
                }
            }
            while (rowIdx < maxRows) {
                body += renderLinedRowSVG('', marginX, botY + rowIdx * actualRowH, contentW, actualRowH, state.fontSize, pal, fontStack, true);
                rowIdx++;
            }
        } else {
            // Standard handwriting rows (supports completely blank lined paper too!)
            const maxRows = page.maxRows || 6;
            const actualRowH = availH / maxRows;
            let rowIdx = 0;
            for (let i = 0; i < page.items.length && rowIdx < maxRows; i++) {
                body += renderLinedRowSVG(transformCase(page.items[i]), marginX, bodyStartY + rowIdx * actualRowH, contentW, actualRowH, state.fontSize, pal, fontStack, false);
                rowIdx++;
                if (state.extraBlankRow && rowIdx < maxRows) {
                    body += renderLinedRowSVG('', marginX, bodyStartY + rowIdx * actualRowH, contentW, actualRowH, state.fontSize, pal, fontStack, true);
                    rowIdx++;
                }
            }
            while (rowIdx < maxRows) {
                body += renderLinedRowSVG('', marginX, bodyStartY + rowIdx * actualRowH, contentW, actualRowH, state.fontSize, pal, fontStack, true);
                rowIdx++;
            }
        }

        // Unified Footer (NO <circle> inside branded <g> — required by print-handouts.spec.js)
        const fy = state.borderFrame === 'none' ? H - 20 : H - 28;
        const pageTag = totalPages > 1 ? ` · Page ${pageIndex + 1} of ${totalPages}` : '';
        const leftFooterNote = state.showStarsFooter
            ? `Color the stars when you finish:  ☆  ☆  ☆  ☆  ☆${pageTag}`
            : `Tracing Practice Worksheet${pageTag}`;

        body += `
            <line x1="${marginX}" y1="${fy - 22}" x2="${W - marginX}" y2="${fy - 22}" stroke="#cbd5e1" stroke-width="1.8" stroke-dasharray="5 5"/>
            <text x="${marginX}" y="${fy}" font-family="${state.showStarsFooter ? 'Fredoka' : 'Nunito'}, sans-serif" font-weight="${state.showStarsFooter ? '600' : '700'}" font-size="${state.showStarsFooter ? '13' : '11.5'}" fill="#475569">${escapeXml(leftFooterNote)}</text>
            <g transform="translate(${W - marginX}, ${fy})">
                <text x="0" y="0" text-anchor="end" font-family="Nunito, sans-serif" font-weight="700" font-size="11.5" fill="#64748b">Made with <tspan font-family="Fredoka, sans-serif" font-weight="700" fill="#1e293b">KlassKit</tspan></text>
            </g>
        `;

        return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Printable tracing worksheet">${body}</svg>`;
    }

    // ----------------------------
    // PREVIEW SIZING & RENDER BATCHING
    // ----------------------------
    function sizePaperFrame() {
        if (!dom.paper || !dom.previewArea) return;
        const padX = 48;
        const padY = state.penActive ? 196 : 148;
        const availW = Math.max(160, dom.previewArea.clientWidth - padX);
        const availH = Math.max(160, dom.previewArea.clientHeight - padY);
        const ratio = state.orient === 'landscape' ? (297 / 210) : (210 / 297);

        let w = availW;
        let h = w / ratio;
        if (h > availH) {
            h = availH;
            w = h * ratio;
        }
        dom.paper.style.width = `${Math.floor(w)}px`;
        dom.paper.style.height = `${Math.floor(h)}px`;

        const dpr = window.devicePixelRatio || 1;
        const newW = Math.floor(w * dpr);
        const newH = Math.floor(h * dpr);
        if (dom.canvas.width !== newW || dom.canvas.height !== newH) {
            dom.canvas.width = newW;
            dom.canvas.height = newH;
        }
        redrawInk();
    }

    function applyPageOrient() {
        document.documentElement.setAttribute('data-orient', state.orient);
        if (dom.pageStyle) {
            dom.pageStyle.textContent = `@page { size: A4 ${state.orient}; margin: 0; }`;
        }
    }

    function syncAllUIControls() {
        // Quick / Custom Console classes
        const isQuick = state.uiMode === 'quick';
        dom.console.classList.toggle('kk-qc-quick', isQuick);
        dom.console.classList.toggle('kk-qc-custom', !isQuick);
        dom.btnQcQuick.classList.toggle('active', isQuick);
        dom.btnQcCustom.classList.toggle('active', !isQuick);

        // Quick mode chips
        dom.quickModeChips.querySelectorAll('[data-quick-mode]').forEach((b) => {
            b.classList.toggle('is-active', b.dataset.quickMode === state.mode);
        });
        dom.quickFunChips.classList.toggle('hidden', state.mode !== 'fun');
        dom.quickFunChips.querySelectorAll('[data-quick-fun]').forEach((b) => {
            b.classList.toggle('is-active', b.dataset.quickFun === state.funSubmode);
        });

        // Orientation buttons in Quick & Dock
        dom.quickOrientGroup.querySelectorAll('[data-quick-orient]').forEach((b) => {
            b.classList.toggle('active', b.dataset.quickOrient === state.orient);
        });
        dom.wsDockOrientLabel.textContent = state.orient === 'landscape' ? 'Landscape' : 'Portrait';

        // Font size sync
        dom.quickFontSize.value = String(state.fontSize);
        dom.quickFontVal.textContent = `${state.fontSize}px`;
        dom.fontSizeSlider.value = String(state.fontSize);
        dom.fontSizeVal.textContent = `${state.fontSize} px`;
        dom.darknessVal.textContent = `${state.darkness}%`;

        // Case chips
        dom.caseGroup.querySelectorAll('[data-case]').forEach((b) => {
            b.classList.toggle('is-active', b.dataset.case === state.caseMode);
        });

        // Show/hide mode-specific sidebar options
        const isFun = state.mode === 'fun';
        const isCombo = state.mode === 'combo';
        dom.funOptionsBox.classList.toggle('hidden', state.mode === 'rows');
        dom.funSubmodeRow.classList.toggle('hidden', !isFun);
        dom.comboWarmupRow.classList.toggle('hidden', !isCombo);
        dom.funPathOptions.classList.toggle('hidden', !((isFun && state.funSubmode === 'paths') || (isCombo && state.comboWarmup === 'paths')));
        dom.funCloudOptions.classList.toggle('hidden', !(isFun && state.funSubmode === 'clouds'));
        dom.funShapeOptions.classList.toggle('hidden', !((isFun && state.funSubmode === 'shapes') || (isCombo && state.comboWarmup === 'shapes')));
        dom.funNameOptions.classList.toggle('hidden', !(isFun && state.funSubmode === 'name'));
        dom.rowControlsBox.classList.toggle('hidden', isFun && (state.funSubmode === 'paths' || state.funSubmode === 'shapes'));

        // Mode & count pills
        const modeLabel = isFun ? state.funSubmode.charAt(0).toUpperCase() + state.funSubmode.slice(1) : (isCombo ? 'Combo' : 'Rows');
        dom.sheetModePill.textContent = modeLabel;
        const unit = isFun && state.funSubmode === 'name' ? 'name' : 'row';
        const countText = `${state.lines.length} ${unit}${state.lines.length === 1 ? '' : 's'}`;
        dom.lineCountPill.textContent = countText;
        dom.wsQuickCount.textContent = countText;

        // Stats
        dom.statOrient.textContent = state.orient === 'landscape' ? 'Landscape' : 'Portrait';
        dom.statFontsize.textContent = `${state.fontSize} px`;
        dom.statPages.textContent = String(cachedPages.length);

        // Quick Theme Slot visible only in Quick mode (Custom has picker inside sidebar header)
        if (dom.quickThemeSlot) dom.quickThemeSlot.classList.toggle('hidden', !isQuick);
        if (dom.quickTopHelpBtn) dom.quickTopHelpBtn.classList.toggle('hidden', !isQuick);

        // Demo button enabled only when paths or shapes are shown
        const hasDemoPaths = (isFun && (state.funSubmode === 'paths' || state.funSubmode === 'shapes'))
            || (isCombo && (state.comboWarmup === 'paths' || state.comboWarmup === 'shapes'));
        dom.demoBtn.classList.toggle('opacity-50', !hasDemoPaths);
        dom.sidebarDemoBtn.classList.toggle('opacity-50', !hasDemoPaths);
    }

    function updatePagerUI() {
        const total = cachedPages.length;
        if (state.activePage >= total) state.activePage = Math.max(0, total - 1);
        dom.pagePager.classList.toggle('hidden', total <= 1);
        dom.pageIndicator.textContent = `${state.activePage + 1} / ${total}`;
        dom.pagePrevBtn.disabled = state.activePage <= 0;
        dom.pageNextBtn.disabled = state.activePage >= total - 1;
    }

    function renderSheet({ skipPersist = false } = {}) {
        stopDemo(true);
        state.lines = parseLines(dom.traceInput.value);
        state.title = dom.customTitle.value;
        state.subtitle = dom.customSubtitle.value;

        cachedPages = computePages();
        updatePagerUI();
        syncAllUIControls();

        applyPageOrient();
        sizePaperFrame();
        dom.svgPreview.innerHTML = buildWorksheetSVG(state.activePage);
        dom.sheetStage.style.transform = `scale(${state.zoom})`;
        dom.zoomReset.textContent = `${Math.round(state.zoom * 100)}%`;

        if (!skipPersist) schedulePersist();
    }

    function scheduleRender(opts) {
        if (renderRaf) return;
        renderRaf = requestAnimationFrame(() => {
            renderRaf = 0;
            renderSheet(opts);
        });
    }

    // ----------------------------
    // ANIMATED TRACE DEMO
    // ----------------------------
    function stopDemo(silent = false) {
        if (demoRaf) {
            cancelAnimationFrame(demoRaf);
            demoRaf = 0;
        }
        demoActive = false;
        if (dom.demoOverlay) dom.demoOverlay.innerHTML = '';
        if (dom.demoBtn) {
            dom.demoBtn.classList.remove('is-demo-active');
            dom.demoBtn.setAttribute('aria-pressed', 'false');
            dom.demoBtn.querySelector('span').textContent = 'Demo';
        }
        if (dom.sidebarDemoBtn) {
            const label = dom.sidebarDemoBtn.querySelector('span');
            if (label) label.textContent = 'Play Demo';
        }
        if (!silent) playPop();
    }

    function toggleDemo() {
        if (demoActive) {
            stopDemo(false);
            return;
        }
        const previewSvg = dom.svgPreview.querySelector('svg');
        const paths = previewSvg ? Array.from(previewSvg.querySelectorAll('.kk-demo-path')) : [];
        if (paths.length === 0) {
            notify('Switch to Paths or Shapes to play the stroke demo!', 'info');
            return;
        }
        const vb = previewSvg.getAttribute('viewBox') || '0 0 794 1123';
        dom.demoOverlay.setAttribute('viewBox', vb);
        dom.demoOverlay.setAttribute('preserveAspectRatio', 'xMidYMid meet');
        dom.demoOverlay.innerHTML = `
            <circle id="demo-ring" r="18" fill="#ffffff" fill-opacity="0.55" stroke="#1e293b" stroke-width="3" cx="-50" cy="-50"/>
            <circle id="demo-dot" r="9.5" fill="#ff4785" stroke="#ffffff" stroke-width="2.5" cx="-50" cy="-50"/>
        `;
        const dot = dom.demoOverlay.querySelector('#demo-dot');
        const ring = dom.demoOverlay.querySelector('#demo-ring');
        const meta = paths.map((p) => {
            const ctm = p.getCTM();
            const svgCtm = previewSvg.getCTM();
            let matrix = null;
            if (ctm && svgCtm && typeof DOMMatrix === 'function') {
                try { matrix = svgCtm.inverse().multiply(ctm); } catch (e) {}
            }
            return {
                el: p,
                len: p.getTotalLength(),
                color: p.dataset.demoColor || '#ff4785',
                matrix
            };
        }).filter((item) => item.len > 0);

        if (!meta.length) return;
        demoActive = true;
        dom.demoBtn.classList.add('is-demo-active');
        dom.demoBtn.setAttribute('aria-pressed', 'true');
        dom.demoBtn.querySelector('span').textContent = 'Stop';
        const sideLabel = dom.sidebarDemoBtn.querySelector('span');
        if (sideLabel) sideLabel.textContent = 'Stop Demo';
        playPop();

        let pIdx = 0;
        let segStart = performance.now();
        const durMs = 2400;

        const tick = (now) => {
            if (!demoActive) return;
            const current = meta[pIdx];
            const t = Math.min(1, (now - segStart) / durMs);
            const pt = current.el.getPointAtLength(current.len * t);
            let x = pt.x;
            let y = pt.y;
            if (current.matrix && typeof DOMPoint === 'function') {
                const tp = new DOMPoint(x, y).matrixTransform(current.matrix);
                x = tp.x;
                y = tp.y;
            }
            dot.setAttribute('cx', x.toFixed(1));
            dot.setAttribute('cy', y.toFixed(1));
            dot.setAttribute('fill', current.color);
            ring.setAttribute('cx', x.toFixed(1));
            ring.setAttribute('cy', y.toFixed(1));

            if (t >= 1) {
                pIdx++;
                if (pIdx >= meta.length) {
                    stopDemo(true);
                    playComplete();
                    notify('Stroke demo finished!', 'success');
                    return;
                }
                segStart = now;
            }
            demoRaf = requestAnimationFrame(tick);
        };
        demoRaf = requestAnimationFrame(tick);
    }

    // ----------------------------
    // SMARTBOARD PEN 2.0 (Normalized Vector Strokes)
    // ----------------------------
    function getPageStrokes() {
        let list = inkByPage.get(state.activePage);
        if (!list) {
            list = [];
            inkByPage.set(state.activePage, list);
        }
        return list;
    }

    function drawStar(ctx, cx, cy, outerR, color) {
        const innerR = outerR * 0.48;
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
            const ang = -Math.PI / 2 + (i * Math.PI) / 5;
            const r = i % 2 === 0 ? outerR : innerR;
            const x = cx + Math.cos(ang) * r;
            const y = cy + Math.sin(ang) * r;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fillStyle = color === 'rainbow' ? RAINBOW_INK[Math.floor(Math.random() * RAINBOW_INK.length)] : color;
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = Math.max(1.5, outerR * 0.14);
        ctx.lineJoin = 'round';
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }

    function redrawInk() {
        const ctx = dom.canvas.getContext('2d');
        const dpr = window.devicePixelRatio || 1;
        const w = dom.canvas.width / dpr;
        const h = dom.canvas.height / dpr;
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);

        const strokes = inkByPage.get(state.activePage) || [];
        for (const s of strokes) {
            if (s.tool === 'stamp') {
                drawStar(ctx, s.nx * w, s.ny * h, s.size, s.color);
                continue;
            }
            if (!s.points || s.points.length === 0) continue;
            ctx.save();
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.lineWidth = s.tool === 'eraser' ? s.size * 2.6 : (s.tool === 'highlighter' ? s.size * 2.4 : s.size);

            if (s.tool === 'eraser') {
                ctx.globalCompositeOperation = 'destination-out';
                ctx.strokeStyle = 'rgba(0,0,0,1)';
            } else if (s.tool === 'highlighter') {
                ctx.globalAlpha = 0.34;
                ctx.strokeStyle = s.color === 'rainbow' ? '#facc15' : s.color;
            } else {
                ctx.strokeStyle = s.color;
            }

            if (s.color === 'rainbow' && s.tool === 'pen') {
                let hue = s.hueStart || 0;
                for (let i = 1; i < s.points.length; i++) {
                    hue = (hue + 6) % 360;
                    ctx.beginPath();
                    ctx.strokeStyle = `hsl(${hue}, 92%, 52%)`;
                    ctx.moveTo(s.points[i - 1].nx * w, s.points[i - 1].ny * h);
                    ctx.lineTo(s.points[i].nx * w, s.points[i].ny * h);
                    ctx.stroke();
                }
            } else {
                ctx.beginPath();
                ctx.moveTo(s.points[0].nx * w, s.points[0].ny * h);
                for (let i = 1; i < s.points.length; i++) {
                    ctx.lineTo(s.points[i].nx * w, s.points[i].ny * h);
                }
                if (s.points.length === 1) ctx.lineTo(s.points[0].nx * w + 0.2, s.points[0].ny * h);
                ctx.stroke();
            }
            ctx.restore();
        }
        ctx.restore();
    }

    function setPenActive(on) {
        state.penActive = Boolean(on);
        dom.canvas.classList.toggle('pointer-events-none', !state.penActive);
        dom.canvas.style.cursor = state.penActive ? (state.penTool === 'stamp' ? 'copy' : 'crosshair') : 'default';
        dom.penToolbar.classList.toggle('hidden', !state.penActive);
        dom.drawToggleBtn.classList.toggle('is-pen-active', state.penActive);
        dom.drawToggleBtn.setAttribute('aria-pressed', String(state.penActive));
        sizePaperFrame();
        playPop();
    }

    function clearInk({ silent = false, allPages = false } = {}) {
        if (allPages) inkByPage.clear();
        else inkByPage.delete(state.activePage);
        redrawInk();
        if (!silent) playPop();
    }

    function undoInk() {
        const list = inkByPage.get(state.activePage);
        if (!list || list.length === 0) return;
        list.pop();
        redrawInk();
        playPop();
    }

    function initPenCanvas() {
        const getNormPos = (e) => {
            const rect = dom.canvas.getBoundingClientRect();
            return {
                nx: Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width))),
                ny: Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)))
            };
        };

        dom.canvas.addEventListener('pointerdown', (e) => {
            if (!state.penActive) return;
            const pos = getNormPos(e);
            const strokes = getPageStrokes();
            if (state.penTool === 'stamp') {
                const col = state.penColor === 'rainbow' ? RAINBOW_INK[Math.floor(Math.random() * RAINBOW_INK.length)] : state.penColor;
                strokes.push({ tool: 'stamp', color: col, size: Math.max(14, state.penSize * 2.2), nx: pos.nx, ny: pos.ny });
                redrawInk();
                playSparkle();
                return;
            }
            drawing = true;
            dom.canvas.setPointerCapture(e.pointerId);
            currentStroke = {
                tool: state.penTool,
                color: state.penColor,
                size: state.penSize,
                hueStart: rainbowHue,
                points: [pos]
            };
            strokes.push(currentStroke);
            redrawInk();
        });

        dom.canvas.addEventListener('pointermove', (e) => {
            if (!drawing || !state.penActive || !currentStroke) return;
            currentStroke.points.push(getNormPos(e));
            if (currentStroke.color === 'rainbow') rainbowHue = (rainbowHue + 6) % 360;
            redrawInk();
        });

        const endStroke = () => {
            drawing = false;
            currentStroke = null;
        };
        dom.canvas.addEventListener('pointerup', endStroke);
        dom.canvas.addEventListener('pointercancel', endStroke);
    }

    // ----------------------------
    // PRINT & EXPORTS (SVG + 2× PNG)
    // ----------------------------
    function preparePrint() {
        applyPageOrient();
        cachedPages = computePages();
        dom.printArea.innerHTML = cachedPages.map((_, i) => `<div class="print-page">${buildWorksheetSVG(i)}</div>`).join('');
    }

    function triggerPrint() {
        preparePrint();
        setTimeout(() => window.print(), 90);
    }

    function getExportSlug() {
        const base = state.title.trim() || `${state.mode}-${state.mode === 'fun' ? state.funSubmode : 'sheet'}`;
        return base.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'tracing-sheet';
    }

    function downloadSVG() {
        const svgStr = buildWorksheetSVG(state.activePage);
        const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${getExportSlug()}.svg`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 500);
        playPop();
        notify('Saved crisp SVG file!', 'success');
    }

    function downloadPNG() {
        const m = getLayoutMetrics();
        const scale = 2;
        const svgStr = buildWorksheetSVG(state.activePage);
        const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => {
            try {
                const c = document.createElement('canvas');
                c.width = m.W * scale;
                c.height = m.H * scale;
                const ctx = c.getContext('2d');
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, c.width, c.height);
                ctx.drawImage(img, 0, 0, c.width, c.height);
                c.toBlob((pngBlob) => {
                    if (!pngBlob) {
                        notify('Could not export PNG — try Save SVG instead.', 'error');
                        return;
                    }
                    const pUrl = URL.createObjectURL(pngBlob);
                    const a = document.createElement('a');
                    a.href = pUrl;
                    a.download = `${getExportSlug()}.png`;
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    setTimeout(() => URL.revokeObjectURL(pUrl), 500);
                    playPop();
                    notify('Saved crisp PNG image!', 'success');
                }, 'image/png');
            } catch (err) {
                notify('Could not export PNG — try Save SVG instead.', 'error');
            } finally {
                URL.revokeObjectURL(url);
            }
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            notify('Could not export PNG — try Save SVG instead.', 'error');
        };
        img.src = url;
    }

    // ----------------------------
    // PERSISTENCE & SETS LIBRARY
    // ----------------------------
    function getWorkspaceData() {
        return {
            mode: state.mode,
            funSubmode: state.funSubmode,
            comboWarmup: state.comboWarmup,
            pathPattern: state.pathPattern,
            pathTheme: state.pathTheme,
            pathTrack: state.pathTrack,
            pathArrows: state.pathArrows,
            cloudStyle: state.cloudStyle,
            shapeLabels: state.shapeLabels,
            nameWordHunt: state.nameWordHunt,
            pairSeed: state.pairSeed,
            shapeSeed: state.shapeSeed,
            fontSize: state.fontSize,
            fontFamily: state.fontFamily,
            traceStyle: state.traceStyle,
            letterSpacing: state.letterSpacing,
            guideStyle: state.guideStyle,
            repeatMode: state.repeatMode,
            startDots: state.startDots,
            strokeArrows: state.strokeArrows,
            extraBlankRow: state.extraBlankRow,
            fingerSpaces: state.fingerSpaces,
            showNameDate: state.showNameDate,
            showStarsFooter: state.showStarsFooter,
            palette: state.palette,
            darkness: state.darkness,
            orient: state.orient,
            borderFrame: state.borderFrame,
            autoPaginate: state.autoPaginate,
            caseMode: state.caseMode,
            penColor: state.penColor,
            penSize: state.penSize,
            title: dom.customTitle.value,
            subtitle: dom.customSubtitle.value,
            linesRaw: dom.traceInput.value,
            activeSetId: tracingSetsLib ? tracingSetsLib.getActiveId() : null
        };
    }

    function applyWorkspaceData(data) {
        if (!data || typeof data !== 'object') return;
        const assignStr = (key, allowed) => {
            if (data[key] && (!allowed || allowed.includes(data[key]))) state[key] = data[key];
        };
        assignStr('mode', ['rows', 'fun', 'combo']);
        assignStr('funSubmode', ['paths', 'clouds', 'rainbow', 'shapes', 'draw', 'name']);
        assignStr('comboWarmup', ['paths', 'shapes', 'rainbow']);
        assignStr('pathPattern');
        assignStr('pathTheme');
        assignStr('pathTrack', ['line', 'road']);
        assignStr('cloudStyle', ['fluffy', 'stones']);
        assignStr('fontFamily', ['primary', 'print', 'rounded', 'cursive']);
        assignStr('traceStyle', ['dashed', 'dotted', 'hollow', 'scaffold']);
        assignStr('guideStyle', ['3line', '4line', 'single', 'boxes', 'none']);
        assignStr('palette', ['color', 'classic', 'rainbow', 'bw']);
        assignStr('orient', ['portrait', 'landscape']);
        assignStr('borderFrame', ['none', 'dotted', 'wavy', 'stars', 'checks', 'solid']);
        assignStr('caseMode', ['keep', 'upper', 'lower']);

        ['pathArrows', 'shapeLabels', 'nameWordHunt', 'startDots', 'strokeArrows', 'extraBlankRow', 'fingerSpaces', 'showNameDate', 'showStarsFooter', 'autoPaginate'].forEach((k) => {
            if (typeof data[k] === 'boolean') state[k] = data[k];
        });
        if (typeof data.fontSize === 'number') state.fontSize = Math.max(24, Math.min(76, data.fontSize));
        if (typeof data.darkness === 'number') state.darkness = Math.max(20, Math.min(90, data.darkness));
        if (typeof data.letterSpacing === 'number') state.letterSpacing = data.letterSpacing;
        if (typeof data.pairSeed === 'number') state.pairSeed = data.pairSeed;
        if (typeof data.shapeSeed === 'number') state.shapeSeed = data.shapeSeed;
        if (data.repeatMode !== undefined) state.repeatMode = String(data.repeatMode);
        if (data.penColor) state.penColor = data.penColor;
        if (typeof data.penSize === 'number') state.penSize = Math.max(3, Math.min(20, data.penSize));
        if (data.activeSetId !== undefined) state.activeSetId = data.activeSetId;

        // Sync inputs
        setRadioVal('trace-mode', state.mode);
        setRadioVal('fun-submode', state.funSubmode);
        setRadioVal('combo-warmup', state.comboWarmup);
        setRadioVal('path-track', state.pathTrack);
        setRadioVal('cloud-style', state.cloudStyle);
        setRadioVal('font-family', state.fontFamily);
        setRadioVal('trace-style', state.traceStyle);
        setRadioVal('letter-spacing', String(state.letterSpacing));
        setRadioVal('sheet-palette', state.palette);
        setRadioVal('page-orient', state.orient);
        setRadioVal('border-frame', state.borderFrame);

        dom.pathPattern.value = state.pathPattern;
        dom.pathTheme.value = state.pathTheme;
        dom.guideStyle.value = state.guideStyle;
        dom.repeatMode.value = state.repeatMode;
        dom.fontSizeSlider.value = String(state.fontSize);
        dom.quickFontSize.value = String(state.fontSize);
        dom.darknessSlider.value = String(state.darkness);
        dom.penSizeSlider.value = String(state.penSize);
        dom.penSizeVal.textContent = String(state.penSize);

        dom.pathArrows.checked = state.pathArrows;
        dom.shapeLabels.checked = state.shapeLabels;
        dom.nameWordHunt.checked = state.nameWordHunt;
        dom.startDots.checked = state.startDots;
        dom.strokeArrows.checked = state.strokeArrows;
        dom.extraBlankRow.checked = state.extraBlankRow;
        dom.fingerSpaces.checked = state.fingerSpaces;
        dom.showNameDate.checked = state.showNameDate;
        dom.showStarsFooter.checked = state.showStarsFooter;
        dom.autoPaginate.checked = state.autoPaginate;

        dom.penColors.querySelectorAll('.pen-swatch').forEach((b) => {
            b.classList.toggle('is-active', b.dataset.penColor === state.penColor);
        });

        dom.customTitle.value = typeof data.title === 'string' ? data.title : '';
        dom.customSubtitle.value = typeof data.subtitle === 'string' ? data.subtitle : '';
        const raw = typeof data.linesRaw === 'string' ? data.linesRaw : '';
        dom.traceInput.value = raw;
        dom.wsQuickInput.value = raw;
    }

    function persistNow() {
        if (persistTimer) {
            clearTimeout(persistTimer);
            persistTimer = 0;
        }
        if (tracingSetsLib) {
            tracingSetsLib.markDirty();
        } else {
            try { localStorage.setItem(WS_STORAGE_KEY, JSON.stringify(getWorkspaceData())); } catch (e) {}
        }
    }

    function schedulePersist() {
        if (persistTimer) clearTimeout(persistTimer);
        persistTimer = setTimeout(persistNow, 250);
    }

    function setUiMode(mode) {
        state.uiMode = mode === 'custom' ? 'custom' : 'quick';
        dom.console.classList.remove('kk-quick-collapsed');
        try { localStorage.setItem(MODE_KEY, state.uiMode); } catch (e) {}
        syncAllUIControls();
        setTimeout(sizePaperFrame, 280);
    }

    function setStudioTab(tab) {
        ['content', 'style', 'page'].forEach((t) => {
            const panel = document.getElementById(`studio-tab-${t}`);
            if (panel) panel.classList.toggle('hidden', t !== tab);
        });
        dom.studioTabs.querySelectorAll('[data-studio-tab]').forEach((b) => {
            const active = b.dataset.studioTab === tab;
            b.classList.toggle('is-active', active);
            b.setAttribute('aria-selected', String(active));
        });
    }

    function syncTextInputs(value, source) {
        if (source !== dom.traceInput) dom.traceInput.value = value;
        if (source !== dom.wsQuickInput) dom.wsQuickInput.value = value;
    }

    function createNewBlankSet() {
        dom.customTitle.value = '';
        dom.customSubtitle.value = '';
        syncTextInputs('', null);
        state.activePage = 0;
        if (tracingSetsLib) tracingSetsLib.detachActiveSet();
        clearInk({ silent: true, allPages: true });
        renderSheet();
        playPop();
        notify('Started a blank tracing sheet!', 'info');
    }

    function loadPreset(key) {
        const p = PRESETS[key];
        if (!p) return;
        state.mode = p.mode || 'rows';
        setRadioVal('trace-mode', state.mode);
        if (p.funSubmode) {
            state.funSubmode = p.funSubmode;
            setRadioVal('fun-submode', p.funSubmode);
        }
        state.fontSize = p.fontSize || 46;
        dom.fontSizeSlider.value = String(state.fontSize);
        dom.quickFontSize.value = String(state.fontSize);
        dom.customTitle.value = p.title || '';
        dom.customSubtitle.value = p.subtitle || '';
        syncTextInputs(p.lines.join('\n'), null);
        state.activePage = 0;
        if (tracingSetsLib) tracingSetsLib.detachActiveSet();
        clearInk({ silent: true, allPages: true });
        renderSheet();
        playPop();
        notify(`Loaded "${p.title}" pack`, 'info');
    }

    function loadQuickExample() {
        const modeMap = {
            paths: 'fun_paths',
            clouds: 'cvc',
            rainbow: 'cvc',
            shapes: 'shapes',
            draw: 'trace_draw',
            name: 'name_mats'
        };
        if (state.mode === 'fun') loadPreset(modeMap[state.funSubmode] || 'fun_paths');
        else if (state.mode === 'combo') loadPreset('cvc');
        else loadPreset('cvc');
    }

    function getSeedSets() {
        return [
            {
                id: 'seed_cvc',
                name: 'CVC Words (Primary)',
                isSeed: true,
                updatedAt: Date.now() - 86400000,
                mode: 'rows',
                fontSize: 48,
                traceStyle: 'dashed',
                guideStyle: '3line',
                title: PRESETS.cvc.title,
                subtitle: PRESETS.cvc.subtitle,
                linesRaw: PRESETS.cvc.lines.join('\n')
            },
            {
                id: 'seed_shapes',
                name: 'Pre-Writing Shapes',
                isSeed: true,
                updatedAt: Date.now() - 120000000,
                mode: 'fun',
                funSubmode: 'shapes',
                fontSize: 38,
                title: PRESETS.shapes.title,
                subtitle: PRESETS.shapes.subtitle,
                linesRaw: PRESETS.shapes.lines.join('\n')
            },
            {
                id: 'seed_names',
                name: 'Class Name Mats',
                isSeed: true,
                updatedAt: Date.now() - 172800000,
                mode: 'fun',
                funSubmode: 'name',
                fontSize: 46,
                title: PRESETS.name_mats.title,
                subtitle: PRESETS.name_mats.subtitle,
                linesRaw: PRESETS.name_mats.lines.join('\n')
            }
        ];
    }

    function initSetsLibrary() {
        if (!window.KlassKitSets) return null;
        return window.KlassKitSets.create({
            id: 'tracing-sets-library',
            appId: 'tracing-maker',
            title: 'My Library',
            accentColor: 'blue',
            unitLabel: 'sheet',
            unitLabelPlural: 'sheets',
            untitledLabel: 'Untitled Sheet',
            mountBar: '#sets-library-slot',
            storageKey: WS_STORAGE_KEY,
            libraryKey: SETS_STORAGE_KEY,
            cloudToolKey: CLOUD_TOOL_KEY,
            useToolSetsTable: true,
            getWorkspace: getWorkspaceData,
            deserializeSet: (rec) => ({
                ...rec,
                title: rec.sheetTitle ?? rec.title ?? rec.name ?? ''
            }),
            getSetMeta: (s) => `${s.mode === 'fun' ? (s.funSubmode || 'fun') : (s.mode || 'rows')} · ${s.fontSize || 46}px`,
            seedSets: getSeedSets,
            applyWorkspace(data, ctx) {
                if (!data || typeof data !== 'object') return;
                applyWorkspaceData(data);
                state.activePage = 0;
                clearInk({ silent: true, allPages: true });
                renderSheet({ skipPersist: true });
                if (ctx && ctx.source === 'library') playPop();
            },
            createBlankWorkspace() {
                dom.customTitle.value = '';
                dom.customSubtitle.value = '';
                syncTextInputs('', null);
                state.activePage = 0;
                clearInk({ silent: true, allPages: true });
                renderSheet({ skipPersist: true });
            },
            onToast: notify
        });
    }

    function initBulkImport() {
        if (!window.KlassKitBulkImport) return null;
        return window.KlassKitBulkImport.create({
            id: 'tracing-bulk-import-overlay',
            title: 'Paste Tracing Lines',
            subtitle: 'Copy the AI template or paste your word, sentence, or name list',
            accentColor: 'orange',
            unitLabel: 'line',
            unitLabelPlural: 'lines',
            confirmText: 'Build Sheet',
            guideItems: [
                { label: 'Title & Guide', syntax: '## Short A Words\n? Trace carefully!', color: 'blue', desc: 'Optional heading (##) and instructions (?).' },
                { label: 'One Per Line', syntax: 'cat\ndog\nMy cat can run.', color: 'orange', desc: 'Each line becomes a row, card, or Name Mat.' },
                { label: 'Comments', syntax: '// or # Phonics Week 2', color: 'green', desc: 'Lines starting with // or # are ignored.' }
            ],
            tips: [
                '<strong>Auto-Pages:</strong> Lists longer than 1 page split cleanly into multi-page A4 packets!',
                '<strong>Name Mats:</strong> Switch to <b>Fun → Name Mat</b> to print one personalized mat per student.'
            ],
            placeholder: '## CVC Short Vowel Practice\n? Start at the green dot and trace neatly!\ncat\nhat\nbat\nsun\nrun\nbus',
            template: `// KLASSKIT TRACING MAKER TEMPLATE\n// ## Title  (optional)\n// ? Instructions  (optional)\n// One word, sentence, number sequence, or student name per line.\n\n## Phonics Tracing Practice\n? Trace each word along the dotted lines, then write it yourself!\nmap\nnap\ncap\ntap\nlap\ngap`,
            sample: '## Simple Sentences\n? Remember finger spaces and full stops!\nI see a cat.\nWe like apples.\nThe sun is hot.\nMy dog can run.\nJump up high!',
            options: [{ id: 'append', label: 'Append to current lines', defaultChecked: false }],
            onCopyTemplate: () => notify('Template copied!', 'success'),
            parse(rawText) {
                const rawLines = String(rawText || '').replace(/\r\n/g, '\n').split('\n');
                let title = '';
                let subtitle = '';
                const items = [];
                const warnings = [];
                for (const line of rawLines) {
                    const t = line.trim();
                    if (!t) continue;
                    if (t.startsWith('##')) { title = t.slice(2).trim(); continue; }
                    if (t.startsWith('?')) { subtitle = t.slice(1).trim(); continue; }
                    if (t.startsWith('#') || t.startsWith('//')) continue;
                    const clean = t.split('|')[0].trim();
                    if (clean) items.push(clean);
                }
                if (items.length > 12 && !state.autoPaginate) {
                    warnings.push(`${items.length} lines may crowd one A4 page. Enable multi-page splitting in Page tab.`);
                }
                return {
                    items,
                    title,
                    subtitle,
                    warnings,
                    badges: items.slice(0, 24).map((l, i) => ({ tag: `R${i + 1}`, label: l, tone: 'orange' }))
                };
            },
            onImport(result, opts) {
                const items = result.items || [];
                if (!items.length) return false;
                const append = Boolean(opts && opts.append && dom.traceInput.value.trim());

                // Sync title & subtitle: when replacing, always clear stale values if omitted
                if (!append) {
                    dom.customTitle.value = result.title || '';
                    dom.customSubtitle.value = result.subtitle || '';
                    syncTextInputs(items.join('\n'), null);
                    if (tracingSetsLib) tracingSetsLib.detachActiveSet();
                } else {
                    if (result.title) dom.customTitle.value = result.title;
                    if (result.subtitle) dom.customSubtitle.value = result.subtitle;
                    syncTextInputs(`${dom.traceInput.value.trim()}\n${items.join('\n')}`, null);
                }
                state.activePage = 0;
                clearInk({ silent: true, allPages: true });
                renderSheet();
                playPop();
                notify(`Imported ${items.length} tracing line${items.length === 1 ? '' : 's'}!`, 'success');
                return true;
            }
        });
    }

    // ----------------------------
    // EVENT WIRING (Delegated)
    // ----------------------------
    function cacheDOM() {
        const byId = (id) => document.getElementById(id);
        Object.assign(dom, {
            console: byId('game-console'),
            sidebar: byId('sidebar'),
            previewArea: byId('previewArea'),
            sheetStage: byId('sheet-stage'),
            paper: byId('a4-paper'),
            svgPreview: byId('svg-preview'),
            canvas: byId('draw-canvas'),
            demoOverlay: byId('demo-overlay'),
            printArea: byId('print-area'),
            pageStyle: byId('page-style'),
            // Quick / Custom pill & Quick controls
            btnQcQuick: byId('btn-qc-quick'),
            btnQcCustom: byId('btn-qc-custom'),
            quickCollapseBtn: byId('ws-quick-collapse-btn'),
            wsDockEditQuick: byId('ws-dock-edit-quick'),
            wsDockCustom: byId('ws-dock-custom'),
            wsDockOrientBtn: byId('ws-dock-orient-btn'),
            wsDockOrientLabel: byId('ws-dock-orient-label'),
            quickModeChips: byId('quick-mode-chips'),
            quickFunChips: byId('quick-fun-chips'),
            quickOrientGroup: byId('quick-orient-group'),
            quickFontSize: byId('quick-font-size'),
            quickFontVal: byId('quick-font-val'),
            wsQuickInput: byId('ws-quick-input'),
            wsQuickCount: byId('ws-quick-count'),
            wsQuickNewBtn: byId('ws-quick-new-btn'),
            wsQuickExampleBtn: byId('ws-quick-example-btn'),
            wsQuickLibraryBtn: byId('ws-quick-library-btn'),
            wsQuickBulkBtn: byId('ws-quick-bulk-btn'),
            wsQuickPrintBtn: byId('ws-quick-print-btn'),
            quickThemeSlot: byId('quick-theme-slot'),
            quickTopHelpBtn: byId('quick-top-help-btn'),
            // Sidebar header & tabs
            soundBtn: byId('sound-btn'),
            soundIconOn: byId('sound-icon-on'),
            soundIconOff: byId('sound-icon-off'),
            themeBtn: byId('theme-btn'),
            helpBtn: byId('help-btn'),
            mobileClosePanel: byId('mobile-close-panel'),
            toggleSidebarBtn: byId('toggle-sidebar-btn'),
            studioTabs: byId('studio-tabs'),
            // Sidebar Content tab
            sheetModePill: byId('sheet-mode-pill'),
            funOptionsBox: byId('fun-options-box'),
            funSubmodeRow: byId('fun-submode-row'),
            comboWarmupRow: byId('combo-warmup-row'),
            funPathOptions: byId('fun-path-options'),
            funCloudOptions: byId('fun-cloud-options'),
            funShapeOptions: byId('fun-shape-options'),
            funNameOptions: byId('fun-name-options'),
            pathPattern: byId('path-pattern'),
            pathTheme: byId('path-theme'),
            pathArrows: byId('path-arrows'),
            shufflePairsBtn: byId('shuffle-pairs-btn'),
            shapeLabels: byId('shape-labels'),
            shuffleShapesBtn: byId('shuffle-shapes-btn'),
            nameWordHunt: byId('name-word-hunt'),
            starterPacksGroup: byId('starter-packs-group'),
            traceInput: byId('trace-input'),
            lineCountPill: byId('line-count-pill'),
            shuffleLinesBtn: byId('shuffle-lines-btn'),
            clearInputBtn: byId('clear-input-btn'),
            caseGroup: byId('case-transform-group'),
            newSetBtn: byId('new-set-btn'),
            bulkImportBtn: byId('bulk-import-btn'),
            rebuildBtn: byId('rebuild-btn'),
            // Style tab
            fontSizeSlider: byId('font-size-slider'),
            fontSizeVal: byId('font-size-val'),
            fontPresetBtns: byId('font-preset-btns'),
            rowControlsBox: byId('row-controls-box'),
            guideStyle: byId('guide-style'),
            repeatMode: byId('repeat-mode'),
            startDots: byId('start-dots'),
            strokeArrows: byId('stroke-arrows'),
            extraBlankRow: byId('extra-blank-row'),
            fingerSpaces: byId('finger-spaces'),
            darknessSlider: byId('darkness-slider'),
            darknessVal: byId('darkness-val'),
            // Page tab
            customTitle: byId('custom-title'),
            customSubtitle: byId('custom-subtitle'),
            showNameDate: byId('show-name-date'),
            showStarsFooter: byId('show-stars-footer'),
            autoPaginate: byId('auto-paginate'),
            statOrient: byId('stat-orient'),
            statFontsize: byId('stat-fontsize'),
            statPages: byId('stat-pages'),
            sidebarSvgBtn: byId('sidebar-svg-btn'),
            sidebarPngBtn: byId('sidebar-png-btn'),
            sidebarPrintBtn: byId('sidebar-print-btn'),
            sidebarDemoBtn: byId('sidebar-demo-btn'),
            // Stage dock, pager, zoom, pen
            pagePager: byId('page-pager'),
            pagePrevBtn: byId('page-prev-btn'),
            pageNextBtn: byId('page-next-btn'),
            pageIndicator: byId('page-indicator'),
            drawToggleBtn: byId('draw-toggle-btn'),
            demoBtn: byId('demo-trace-btn'),
            downloadSvgBtn: byId('download-svg-btn'),
            downloadPngBtn: byId('download-png-btn'),
            printBtn: byId('print-btn'),
            zoomOut: byId('zoom-out'),
            zoomReset: byId('zoom-reset'),
            zoomIn: byId('zoom-in'),
            penToolbar: byId('pen-toolbar'),
            penToolsGroup: byId('pen-tools-group'),
            penColors: byId('pen-colors'),
            penSizeSlider: byId('pen-size-slider'),
            penSizeVal: byId('pen-size-val'),
            undoInkBtn: byId('undo-ink-btn'),
            clearInkBtn: byId('clear-ink-btn'),
            closePenBtn: byId('close-pen-btn'),
            // Help modal
            helpModal: byId('helpModal'),
            helpCloseBtn: byId('help-close-btn'),
            helpGotItBtn: byId('help-got-it-btn')
        });
    }

    function bindEvents() {
        // Quick / Custom Mode Switching
        dom.btnQcQuick.addEventListener('click', () => { setUiMode('quick'); playPop(); });
        dom.btnQcCustom.addEventListener('click', () => { setUiMode('custom'); playPop(); });
        dom.wsDockCustom.addEventListener('click', () => { setUiMode('custom'); playPop(); });
        dom.quickCollapseBtn.addEventListener('click', () => {
            dom.console.classList.add('kk-quick-collapsed');
            setTimeout(sizePaperFrame, 220);
        });
        dom.wsDockEditQuick.addEventListener('click', () => {
            dom.console.classList.remove('kk-quick-collapsed');
            setTimeout(sizePaperFrame, 220);
        });

        // Sidebar Toggle
        dom.toggleSidebarBtn.addEventListener('click', () => {
            if (state.uiMode === 'quick') {
                dom.console.classList.toggle('kk-quick-collapsed');
            } else if (window.innerWidth < 768) {
                dom.sidebar.classList.toggle('hidden-panel-mobile');
            } else {
                dom.sidebar.classList.toggle('hidden-panel-desktop');
            }
            setTimeout(sizePaperFrame, 300);
        });
        dom.mobileClosePanel.addEventListener('click', () => dom.sidebar.classList.add('hidden-panel-mobile'));

        // Studio Sub-Tabs (delegated)
        dom.studioTabs.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-studio-tab]');
            if (btn) setStudioTab(btn.dataset.studioTab);
        });

        // Sound & Dark Mode
        dom.soundBtn.addEventListener('click', () => {
            state.soundOn = !state.soundOn;
            try { localStorage.setItem('soundMuted', String(!state.soundOn)); } catch (e) {}
            applySoundUI();
            if (state.soundOn) playPop();
        });
        dom.themeBtn.addEventListener('click', () => {
            const nextDark = !document.documentElement.classList.contains('dark');
            if (window.KlassKitTheme && typeof window.KlassKitTheme.setDark === 'function') {
                window.KlassKitTheme.setDark(nextDark);
            } else {
                document.documentElement.classList.toggle('dark', nextDark);
            }
            try {
                localStorage.setItem(THEME_KEY, nextDark ? 'dark' : 'light');
                localStorage.setItem('klasskit-theme', nextDark ? 'dark' : 'light');
            } catch (e) {}
            dom.themeBtn.setAttribute('aria-pressed', String(nextDark));
            playPop();
        });

        // Quick Essentials Bar
        dom.wsQuickNewBtn.addEventListener('click', createNewBlankSet);
        dom.newSetBtn.addEventListener('click', createNewBlankSet);
        dom.wsQuickExampleBtn.addEventListener('click', loadQuickExample);
        dom.wsQuickLibraryBtn.addEventListener('click', () => tracingSetsLib?.openLibrary());
        dom.wsQuickBulkBtn.addEventListener('click', () => tracingBulkModal?.open());
        dom.bulkImportBtn.addEventListener('click', () => tracingBulkModal?.open());
        dom.wsQuickPrintBtn.addEventListener('click', triggerPrint);

        // Quick Mode / Fun / Orient (delegated)
        dom.quickModeChips.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-quick-mode]');
            if (!btn) return;
            state.mode = btn.dataset.quickMode;
            setRadioVal('trace-mode', state.mode);
            state.activePage = 0;
            clearInk({ silent: true, allPages: true });
            renderSheet();
            playPop();
        });
        dom.quickFunChips.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-quick-fun]');
            if (!btn) return;
            state.funSubmode = btn.dataset.quickFun;
            setRadioVal('fun-submode', state.funSubmode);
            state.activePage = 0;
            clearInk({ silent: true, allPages: true });
            renderSheet();
            playPop();
        });
        dom.quickOrientGroup.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-quick-orient]');
            if (!btn) return;
            state.orient = btn.dataset.quickOrient;
            setRadioVal('page-orient', state.orient);
            clearInk({ silent: true, allPages: true });
            renderSheet();
            playPop();
        });
        dom.wsDockOrientBtn.addEventListener('click', () => {
            state.orient = state.orient === 'portrait' ? 'landscape' : 'portrait';
            setRadioVal('page-orient', state.orient);
            clearInk({ silent: true, allPages: true });
            renderSheet();
            playPop();
        });

        // Font size sliders (synced)
        const handleFontInput = (val) => {
            state.fontSize = Number(val);
            dom.fontSizeSlider.value = String(state.fontSize);
            dom.quickFontSize.value = String(state.fontSize);
            scheduleRender();
        };
        dom.fontSizeSlider.addEventListener('input', (e) => handleFontInput(e.target.value));
        dom.quickFontSize.addEventListener('input', (e) => handleFontInput(e.target.value));
        dom.fontPresetBtns.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-size]');
            if (!btn) return;
            handleFontInput(btn.dataset.size);
            playPop();
        });

        // Delegated radio changes inside sidebar
        const radioMap = {
            'trace-mode': (v) => { state.mode = v; state.activePage = 0; clearInk({ silent: true, allPages: true }); playPop(); },
            'fun-submode': (v) => { state.funSubmode = v; state.activePage = 0; clearInk({ silent: true, allPages: true }); playPop(); },
            'combo-warmup': (v) => { state.comboWarmup = v; playPop(); },
            'path-track': (v) => { state.pathTrack = v; playPop(); },
            'cloud-style': (v) => { state.cloudStyle = v; playPop(); },
            'font-family': (v) => { state.fontFamily = v; playPop(); },
            'trace-style': (v) => { state.traceStyle = v; playPop(); },
            'letter-spacing': (v) => { state.letterSpacing = Number(v); },
            'sheet-palette': (v) => { state.palette = v; playPop(); },
            'page-orient': (v) => { state.orient = v; clearInk({ silent: true, allPages: true }); playPop(); },
            'border-frame': (v) => { state.borderFrame = v; playPop(); }
        };
        dom.sidebar.addEventListener('change', (e) => {
            const t = e.target;
            if (t.type === 'radio' && radioMap[t.name]) {
                radioMap[t.name](t.value);
                renderSheet();
            }
        });

        // Selects & Checkboxes
        dom.pathPattern.addEventListener('change', (e) => { state.pathPattern = e.target.value; renderSheet(); });
        dom.pathTheme.addEventListener('change', (e) => { state.pathTheme = e.target.value; renderSheet(); });
        dom.guideStyle.addEventListener('change', (e) => { state.guideStyle = e.target.value; renderSheet(); });
        dom.repeatMode.addEventListener('change', (e) => { state.repeatMode = e.target.value; renderSheet(); });

        const checkMap = [
            [dom.pathArrows, 'pathArrows'],
            [dom.shapeLabels, 'shapeLabels'],
            [dom.nameWordHunt, 'nameWordHunt'],
            [dom.startDots, 'startDots'],
            [dom.strokeArrows, 'strokeArrows'],
            [dom.extraBlankRow, 'extraBlankRow'],
            [dom.fingerSpaces, 'fingerSpaces'],
            [dom.showNameDate, 'showNameDate'],
            [dom.showStarsFooter, 'showStarsFooter'],
            [dom.autoPaginate, 'autoPaginate']
        ];
        checkMap.forEach(([el, key]) => {
            el.addEventListener('change', (e) => {
                state[key] = e.target.checked;
                renderSheet();
            });
        });

        dom.darknessSlider.addEventListener('input', (e) => {
            state.darkness = Number(e.target.value);
            scheduleRender();
        });

        // Textareas & Header inputs
        dom.wsQuickInput.addEventListener('input', (e) => {
            syncTextInputs(e.target.value, e.target);
            scheduleRender();
        });
        dom.traceInput.addEventListener('input', (e) => {
            syncTextInputs(e.target.value, e.target);
            scheduleRender();
        });
        dom.customTitle.addEventListener('input', () => scheduleRender());
        dom.customSubtitle.addEventListener('input', () => scheduleRender());

        // Shuffle / Clear / Case / Packs
        dom.shufflePairsBtn.addEventListener('click', () => { state.pairSeed++; renderSheet(); playPop(); });
        dom.shuffleShapesBtn.addEventListener('click', () => { state.shapeSeed++; renderSheet(); playPop(); });
        dom.shuffleLinesBtn.addEventListener('click', () => {
            const lines = parseLines(dom.traceInput.value);
            if (lines.length < 2) return;
            syncTextInputs(shuffleArray(lines, Date.now() & 0xffff).join('\n'), null);
            renderSheet();
            playPop();
        });
        dom.clearInputBtn.addEventListener('click', () => {
            syncTextInputs('', null);
            state.activePage = 0;
            renderSheet();
            playPop();
        });
        dom.rebuildBtn.addEventListener('click', () => {
            renderSheet();
            playPop();
            notify('Tracing sheet updated!', 'success');
        });
        dom.caseGroup.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-case]');
            if (!btn) return;
            state.caseMode = btn.dataset.case;
            renderSheet();
            playPop();
        });
        dom.starterPacksGroup.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-preset]');
            if (btn) loadPreset(btn.dataset.preset);
        });

        // Pagination
        dom.pagePrevBtn.addEventListener('click', () => {
            if (state.activePage > 0) { state.activePage--; renderSheet({ skipPersist: true }); playPop(); }
        });
        dom.pageNextBtn.addEventListener('click', () => {
            if (state.activePage < cachedPages.length - 1) { state.activePage++; renderSheet({ skipPersist: true }); playPop(); }
        });

        // Exports & Print
        dom.printBtn.addEventListener('click', triggerPrint);
        dom.sidebarPrintBtn.addEventListener('click', triggerPrint);
        dom.downloadSvgBtn.addEventListener('click', downloadSVG);
        dom.sidebarSvgBtn.addEventListener('click', downloadSVG);
        dom.downloadPngBtn.addEventListener('click', downloadPNG);
        dom.sidebarPngBtn.addEventListener('click', downloadPNG);

        // Demo & Zoom
        dom.demoBtn.addEventListener('click', toggleDemo);
        dom.sidebarDemoBtn.addEventListener('click', toggleDemo);
        dom.zoomIn.addEventListener('click', () => {
            state.zoom = Math.min(1.5, +(state.zoom + 0.1).toFixed(2));
            dom.sheetStage.style.transform = `scale(${state.zoom})`;
            dom.zoomReset.textContent = `${Math.round(state.zoom * 100)}%`;
        });
        dom.zoomOut.addEventListener('click', () => {
            state.zoom = Math.max(0.6, +(state.zoom - 0.1).toFixed(2));
            dom.sheetStage.style.transform = `scale(${state.zoom})`;
            dom.zoomReset.textContent = `${Math.round(state.zoom * 100)}%`;
        });
        dom.zoomReset.addEventListener('click', () => {
            state.zoom = 1;
            dom.sheetStage.style.transform = 'scale(1)';
            dom.zoomReset.textContent = '100%';
        });

        // Smartboard Pen Controls (delegated)
        dom.drawToggleBtn.addEventListener('click', () => setPenActive(!state.penActive));
        dom.closePenBtn.addEventListener('click', () => setPenActive(false));
        dom.undoInkBtn.addEventListener('click', undoInk);
        dom.clearInkBtn.addEventListener('click', () => clearInk());
        dom.penToolsGroup.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-pen-tool]');
            if (!btn) return;
            state.penTool = btn.dataset.penTool;
            dom.penToolsGroup.querySelectorAll('[data-pen-tool]').forEach((b) => {
                b.classList.toggle('is-active', b === btn);
            });
            dom.canvas.style.cursor = state.penTool === 'stamp' ? 'copy' : 'crosshair';
            playPop();
        });
        dom.penColors.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-pen-color]');
            if (!btn) return;
            state.penColor = btn.dataset.penColor;
            dom.penColors.querySelectorAll('.pen-swatch').forEach((b) => {
                b.classList.toggle('is-active', b === btn);
            });
            if (state.penTool === 'eraser') {
                state.penTool = 'pen';
                dom.penToolsGroup.querySelectorAll('[data-pen-tool]').forEach((b) => {
                    b.classList.toggle('is-active', b.dataset.penTool === 'pen');
                });
            }
            schedulePersist();
        });
        dom.penSizeSlider.addEventListener('input', (e) => {
            state.penSize = Number(e.target.value);
            dom.penSizeVal.textContent = String(state.penSize);
            schedulePersist();
        });

        // Help Modal
        const openHelp = () => dom.helpModal.classList.remove('hidden');
        const closeHelp = () => dom.helpModal.classList.add('hidden');
        dom.helpBtn.addEventListener('click', openHelp);
        dom.quickTopHelpBtn.addEventListener('click', openHelp);
        dom.helpCloseBtn.addEventListener('click', closeHelp);
        dom.helpGotItBtn.addEventListener('click', closeHelp);
        dom.helpModal.addEventListener('click', (e) => { if (e.target === dom.helpModal) closeHelp(); });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.code === 'Escape') {
                if (document.querySelector('.kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open')) return;
                closeHelp();
                if (demoActive) stopDemo(true);
            } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && state.penActive && !e.target.matches('input, textarea')) {
                e.preventDefault();
                undoInk();
            }
        });

        // Lifecycle, Print & Resize Cleanup
        window.addEventListener('beforeprint', preparePrint);
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                if (demoActive) stopDemo(true);
                persistNow();
            }
        });
        window.addEventListener('pagehide', () => {
            persistNow();
            stopDemo(true);
            if (renderRaf) cancelAnimationFrame(renderRaf);
            if (resizeObserver) resizeObserver.disconnect();
        });

        if (typeof ResizeObserver === 'function' && dom.previewArea) {
            resizeObserver = new ResizeObserver(() => sizePaperFrame());
            resizeObserver.observe(dom.previewArea);
        } else {
            window.addEventListener('resize', sizePaperFrame);
        }
    }

    // ----------------------------
    // BOOT
    // ----------------------------
    function boot() {
        cacheDOM();
        initSoundState();
        dom.themeBtn.setAttribute('aria-pressed', String(document.documentElement.classList.contains('dark')));

        try {
            const savedMode = localStorage.getItem(MODE_KEY);
            if (savedMode === 'custom' || savedMode === 'quick') state.uiMode = savedMode;
        } catch (e) {}

        // Initialize local workspace & bind controls synchronously so interactions never race auth
        tracingSetsLib = initSetsLibrary();
        tracingBulkModal = initBulkImport();

        const initResult = tracingSetsLib ? tracingSetsLib.initLocal() : null;
        if (initResult && initResult.workspace) {
            applyWorkspaceData(initResult.workspace);
        } else {
            // Empty default title & subtitle so placeholders show cleanly; ready-to-print sample words!
            dom.customTitle.value = '';
            dom.customSubtitle.value = '';
            syncTextInputs(PRESETS.cvc.lines.join('\n'), null);
        }

        initPenCanvas();
        bindEvents();
        renderSheet({ skipPersist: true });
        hydrateIcons();
        if (window.KlassKitThemePicker && typeof window.KlassKitThemePicker.autoMount === 'function') {
            window.KlassKitThemePicker.autoMount();
        }
        tracingSetsLib?.renderBar();
        document.body.classList.remove('opacity-0');

        // Run auth guard + cloud sync cleanly
        if (typeof window.requireAuth === 'function') {
            Promise.resolve()
                .then(() => window.requireAuth())
                .then(() => {
                    if (tracingSetsLib) tracingSetsLib.syncFromCloud().catch(() => {});
                })
                .catch(() => {});
        } else if (tracingSetsLib) {
            tracingSetsLib.syncFromCloud().catch(() => {});
        }
    }

    window.TracingMaker = {
        renderSheet,
        buildWorksheetSVG,
        downloadSVG,
        downloadPNG,
        loadPreset,
        createNewBlankSet,
        setUiMode,
        getState: () => ({ ...state })
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
})();
