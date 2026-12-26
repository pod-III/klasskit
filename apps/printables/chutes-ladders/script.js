(function () {
    'use strict';

    // ============================
    // PRESETS, PALETTES & CONSTANTS
    // ============================
    const PRESETS = {
        past_simple: {
            title: 'Past Simple Slides & Ladders',
            subtitle: 'Roll the die, move your counter, and say the past simple form of the verb!',
            prompts: [
                'go | went', 'eat | ate', 'see | saw', 'buy | bought',
                'take | took', 'make | made', 'come | came', 'give | gave',
                'find | found', 'write | wrote', 'drink | drank', 'sleep | slept',
                'run | ran', 'read | read (/red/)', 'speak | spoke', 'have | had',
                'do | did', 'fly | flew', 'swim | swam', 'drive | drove',
                'sing | sang', 'think | thought', 'know | knew', 'wear | wore',
                'draw | drew', 'teach | taught', 'catch | caught', 'win | won',
                'begin | began', 'break | broke', 'bring | brought', 'build | built',
                'choose | chose', 'feel | felt', 'forget | forgot', 'get | got',
                'hear | heard', 'keep | kept', 'leave | left', 'meet | met',
                'pay | paid', 'put | put', 'ride | rode', 'send | sent',
                'sit | sat', 'stand | stood'
            ]
        },
        speaking: {
            title: 'Talk & Climb Board Game',
            subtitle: 'Land on a square and speak in full sentences to answer the prompt!',
            prompts: [
                'Name 3 animals', 'Favorite food?', 'What did you eat today?', 'Spell your name',
                'Name 3 colors', 'Describe your best friend', 'Favorite movie?', 'Count 10 to 1',
                'How is the weather?', 'Name 3 sports', 'Your dream job?', 'Ask a friend a question',
                'Weekend activity', 'Name 3 countries', 'What are you wearing?', 'Say a tongue twister',
                'Favorite subject?', 'Name 3 fruits', 'What makes you happy?', 'Act like an animal!',
                'Favorite season?', 'Name 3 jobs', 'Wake up time?', 'Describe your room',
                'Favorite superhero?', 'Name 3 drinks', 'Sing 1 line of a song', 'Yesterday evening?',
                'Favorite holiday?', 'Name 3 hobbies', 'Cats or dogs? Why?', 'Say 3 adjectives',
                'Favorite book?', 'Name 3 vehicles', 'What can you cook?', 'Tell a quick joke',
                'Beach or mountains?', 'Name 3 clothes', 'Favorite ice cream?', 'Say 3 action verbs',
                'Your lucky number?', 'Name 3 body parts', 'Pizza or burger?', 'Describe your teacher',
                'Morning or night?', 'Name 3 places in town'
            ]
        },
        opposites: {
            title: 'Opposites Slides & Ladders',
            subtitle: 'Say the opposite word when you land on a square!',
            prompts: [
                'hot | cold', 'big | small', 'fast | slow', 'happy | sad',
                'tall | short', 'old | young', 'heavy | light', 'loud | quiet',
                'clean | dirty', 'hard | soft', 'rich | poor', 'early | late',
                'open | closed', 'full | empty', 'day | night', 'bright | dark',
                'strong | weak', 'wet | dry', 'near | far', 'easy | difficult',
                'safe | dangerous', 'cheap | expensive', 'wide | narrow', 'deep | shallow',
                'brave | shy', 'polite | rude', 'sweet | sour', 'sharp | dull',
                'smooth | rough', 'thick | thin', 'tight | loose', 'wild | tame',
                'noisy | peaceful', 'active | lazy', 'ancient | modern', 'bitter | sweet',
                'clever | silly', 'fresh | stale', 'giant | tiny', 'honest | dishonest',
                'indoor | outdoor', 'kind | mean', 'major | minor', 'north | south',
                'push | pull', 'win | lose'
            ]
        },
        phonics: {
            title: 'Phonics Sound Race',
            subtitle: 'Blend the sounds and read each word aloud! Use it in a short sentence for bonus praise.',
            prompts: [
                'cat', 'dog', 'sun', 'hat',
                'pig', 'bed', 'cup', 'fox',
                'ship | sh-i-p', 'chat | ch-a-t', 'thin | th-i-n', 'frog | fr-o-g',
                'clap | cl-a-p', 'star | st-ar', 'tree | tr-ee', 'cake | a_e',
                'bike | i_e', 'home | o_e', 'cube | u_e', 'rain | ai',
                'boat | oa', 'moon | oo', 'book | short oo', 'bird | ir',
                'corn | or', 'car | ar', 'cloud | ou', 'cow | ow',
                'coin | oi', 'boy | oy', 'snow | ow', 'play | ay',
                'blue | ue', 'night | igh', 'duck | ck', 'ring | ng',
                'lamp | mp', 'tent | nt', 'gift | ft', 'desk | sk',
                'drum | dr', 'swim | sw', 'plum | pl', 'crab | cr',
                'skip | sk', 'smile | sm'
            ]
        },
        grammar_fix: {
            title: 'Grammar Fix-It Challenge',
            subtitle: 'Spot the mistake in the sentence and say it correctly!',
            prompts: [
                'She go to school. | She goes to school.',
                'I am have a dog. | I have a dog.',
                'Yesterday I eat pizza. | Yesterday I ate pizza.',
                'He do not like milk. | He does not like milk.',
                'They is playing. | They are playing.',
                'Look at those mouses! | Look at those mice!',
                'Do she live here? | Does she live here?',
                'I have two sister. | I have two sisters.',
                'We was very tired. | We were very tired.',
                'Can he swims fast? | Can he swim fast?',
                'This book is more good. | This book is better.',
                'She didn\'t went home. | She didn\'t go home.',
                'There is three cats. | There are three cats.',
                'He don\'t has a pen. | He doesn\'t have a pen.',
                'I like listen to music. | I like listening to music.',
                'My birthday is in Monday. | My birthday is on Monday.',
                'She is tall than me. | She is taller than me.',
                'I didn\'t saw him. | I didn\'t see him.',
                'We going to the park. | We are going to the park.',
                'He study English daily. | He studies English daily.',
                'I has three apples. | I have three apples.',
                'Why you are crying? | Why are you crying?',
                'They didn\'t played. | They didn\'t play.',
                'Give the ball to I. | Give the ball to me.',
                'The childs are happy. | The children are happy.',
                'She work at a bank. | She works at a bank.',
                'It rain yesterday. | It rained yesterday.',
                'Do you went there? | Did you go there?',
                'I am agree with you. | I agree with you.',
                'He is good in math. | He is good at math.'
            ]
        },
        classic: {
            title: 'Slides & Ladders',
            subtitle: 'Roll the die and race to the top! Climb ladders up and slide down slides.',
            prompts: []
        }
    };

    // Playful Isometric Vector palette anchors
    const ISO = {
        teal: '#1EB2B8',      // Primary: Bright Teal
        sky: '#4FC3F7',       // Secondary: Sky Blue
        pink: '#F46197',      // Accent: Candy Pink
        shadow: '#5A6B9C',    // Shadow: Slate Shadow Blue
        bg: '#F7F7F5',        // Background: Warm Cream
        white: '#FFFFFF',
        yellow: '#FFD166',
        coral: '#FF9472',
        purple: '#8E7CE6'
    };

    // Candy-bright linear gradient pairs for lineless isometric tiles
    const ISO_TILE_GRADS = {
        vibrant: [
            ['#DFF7F8', '#C3F0F4'], // soft teal-sky
            ['#E3F5FE', '#CEEBFB'], // sky-ice
            ['#FDE6EF', '#FBD3E3'], // candy pink tint
            ['#FFF5D9', '#FFE8B6'], // sunny cream
            ['#ECE8FD', '#DDD5FB'], // lavender sky
            ['#E2F8F0', '#C5F0E3']  // mint breeze
        ],
        pastel: [
            ['#F4FBFB', '#E5F5F7'],
            ['#F2F9FE', '#E4F3FD'],
            ['#FEF2F6', '#FCE5ED'],
            ['#FFFAEB', '#FFF2D1'],
            ['#F6F3FE', '#ECE6FC'],
            ['#F2FBF7', '#E3F6EE']
        ],
        jungle: [
            ['#E0F7EE', '#C4EFE2'],
            ['#FFF6DC', '#FFE9BA'],
            ['#DDF5F6', '#BFECEF'],
            ['#EAF9E6', '#D2F2CE'],
            ['#E5F5FE', '#CCEAFD'],
            ['#FEF2E6', '#FDE2C8']
        ],
        ocean: [
            ['#E1F6FD', '#C2EBFA'],
            ['#E0F5F6', '#BEEBEF'],
            ['#ECE8FE', '#DAD3FC'],
            ['#E6F9FB', '#CCF2F6'],
            ['#E4F2FE', '#CAE5FD'],
            ['#F0ECFE', '#E2DCFC']
        ],
        bw: [
            ['#FFFFFF', '#F4F4F6'],
            ['#FFFFFF', '#ECEEF2'],
            ['#FFFFFF', '#F4F4F6'],
            ['#FFFFFF', '#ECEEF2'],
            ['#FFFFFF', '#F4F4F6'],
            ['#FFFFFF', '#ECEEF2']
        ]
    };

    const ISO_LINK_GRADS = [
        ['#F46197', '#FFD166'], // pink-to-yellow
        ['#4FC3F7', '#8E7CE6'], // cyan-to-purple
        ['#FF9472', '#F46197'], // orange-to-magenta
        ['#1EB2B8', '#4FC3F7']  // teal-to-sky
    ];

    function hexToRgba(hex, alpha) {
        const clean = hex.replace('#', '');
        const n = parseInt(clean, 16);
        const r = (n >> 16) & 255;
        const g = (n >> 8) & 255;
        const b = n & 255;
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }

    const PLAYER_COLORS = [
        { name: 'Team 1', color: '#F46197', light: '#FDE6EF', label: 'P1' },
        { name: 'Team 2', color: '#4FC3F7', light: '#E3F5FE', label: 'P2' },
        { name: 'Team 3', color: '#1EB2B8', light: '#DFF7F8', label: 'P3' },
        { name: 'Team 4', color: '#FF9472', light: '#FFEDE6', label: 'P4' },
        { name: 'Team 5', color: '#8E7CE6', light: '#ECE8FD', label: 'P5' },
        { name: 'Team 6', color: '#FFD166', light: '#FFF5D9', label: 'P6' }
    ];

    // Kept for compatibility with any references expecting solid hexes
    const TILE_PALETTES = {
        vibrant: ['#DFF7F8', '#E3F5FE', '#FDE6EF', '#FFF5D9', '#ECE8FD', '#E2F8F0'],
        pastel: ['#F4FBFB', '#F2F9FE', '#FEF2F6', '#FFFAEB', '#F6F3FE', '#F2FBF7'],
        jungle: ['#E0F7EE', '#FFF6DC', '#DDF5F6', '#EAF9E6', '#E5F5FE', '#FEF2E6'],
        ocean: ['#E1F6FD', '#E0F5F6', '#ECE8FE', '#E6F9FB', '#E4F2FE', '#F0ECFE'],
        bw: ['#FFFFFF', '#F4F4F6', '#FFFFFF', '#ECEEF2', '#FFFFFF', '#F4F4F6']
    };

    const SNAKE_PALETTES = [
        { body: '#F46197', end: '#FFD166', belly: '#FFFFFF', pattern: 'rgba(255,255,255,0.65)', cheek: '#FFE0EC' },
        { body: '#4FC3F7', end: '#8E7CE6', belly: '#FFFFFF', pattern: 'rgba(255,255,255,0.65)', cheek: '#F46197' },
        { body: '#1EB2B8', end: '#4FC3F7', belly: '#FFFFFF', pattern: 'rgba(255,255,255,0.65)', cheek: '#FFD166' },
        { body: '#FF9472', end: '#F46197', belly: '#FFFFFF', pattern: 'rgba(255,255,255,0.65)', cheek: '#FFF3B0' }
    ];

    const BONUS_TYPES = {
        plus2: {
            code: '+2',
            tag: '[+2]',
            badge: '+2 BONUS',
            title: 'Boost Forward +2!',
            desc: 'Move ahead 2 extra squares!',
            bg: '#1EB2B8',
            fg: '#FFFFFF'
        },
        back2: {
            code: '-2',
            tag: '[-2]',
            badge: 'BACK 2',
            title: 'Slip Back 2 Squares!',
            desc: 'Step back 2 squares!',
            bg: '#F46197',
            fg: '#FFFFFF'
        },
        roll_again: {
            code: 'ROLL',
            tag: '[ROLL]',
            badge: 'ROLL AGAIN',
            title: 'Bonus Free Roll!',
            desc: 'Take an extra die roll!',
            bg: '#FFD166',
            fg: '#5A6B9C'
        },
        skip: {
            code: 'SKIP',
            tag: '[SKIP]',
            badge: 'REST 1',
            title: 'Pause Next Turn',
            desc: 'Rest for 1 turn next round.',
            bg: '#4FC3F7',
            fg: '#FFFFFF'
        }
    };

    const WS_STORAGE_KEY = 'klasskit_chutes_ladders_v1';
    const SETS_STORAGE_KEY = 'klasskit_chutes_ladders_sets_v1';
    const CLOUD_TOOL_KEY = 'chutes-ladders';
    const THEME_KEY = 'theme_chutes-ladders';

    // ============================
    // APP STATE
    // ============================
    const state = {
        cols: 6,
        rows: 5,
        totalTiles: 30,
        slideStyle: 'snakes',      // 'chutes' | 'snakes' | 'mixed'
        colorTheme: 'vibrant',     // 'vibrant' | 'pastel' | 'jungle' | 'ocean' | 'bw'
        ladderCount: 4,
        chuteCount: 4,
        orient: 'portrait',
        textScale: 1,
        title: '',
        subtitle: '',
        prompts: [],               // [{ prompt, answer, special, raw }]
        links: [],                 // [{ from, to, type: 'ladder'|'chute', variant: 'chute'|'snake' }]
        bonusTiles: {},            // { [tileNum]: 'plus2' | 'back2' | 'roll_again' | 'skip' }
        showPathArrows: true,
        bonusTilesEnabled: false,
        printCutouts: true,
        fullBoardPrint: true,
        boardBackground: 'grass',
        challengeMode: false,
        roll6ExtraTurn: true,
        exactFinish: false,
        showAnswers: false,
        editLinksMode: false,
        editLinkStart: null,
        focusMode: false,
        zoom: 1,
        soundOn: true,
        playerCount: 2,
        players: [],               // [{ id, name, color, light, label, pos, skipTurns }]
        currentTurn: 0,
        isRolling: false,
        winner: null,
        history: [],               // undo snapshots
        activeSetId: null,
        savedPlayerNames: null,
        savedSets: [],
        lastSelectedTile: 1,
        activeTab: 'prompts'
    };

    let chutesSetsLib = null;
    let liveInputTimer = null;
    let hasSavedLinks = false;
    let hasSavedBonusTiles = false;
    let printingAsKey = false;
    let pendingChallenge = null; // { playerIdx, prevPos, landedTile, rolledSix, linkAfter, specialAfter }
    let modalEditingTile = null;
    let modalTimerInterval = null;
    let modalTimerRemaining = 15;
    let modalTimerRunning = false;

    function hydrateIcons(root) {
        if (typeof lucide === 'undefined' || typeof lucide.createIcons !== 'function') return;
        try {
            lucide.createIcons(root && root !== document ? { root } : undefined);
        } catch (e) {
            lucide.createIcons();
        }
    }

    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function escapeXml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&apos;');
    }

    // ============================
    // SOUND ENGINE (Tone.js)
    // ============================
    let synth = null;
    function ensureAudio() {
        if (!state.soundOn || typeof Tone === 'undefined') return null;
        try {
            if (Tone.context && Tone.context.state !== 'running') {
                Tone.start();
            }
            if (!synth) {
                synth = new Tone.PolySynth(Tone.Synth, {
                    oscillator: { type: 'triangle' },
                    envelope: { attack: 0.01, decay: 0.12, sustain: 0.05, release: 0.2 }
                }).toDestination();
                synth.volume.value = -10;
            }
            return synth;
        } catch (e) {
            return null;
        }
    }

    function playSound(type) {
        const s = ensureAudio();
        if (!s) return;
        try {
            const now = Tone.now();
            if (type === 'pop') {
                s.triggerAttackRelease('C5', '32n', now);
            } else if (type === 'hop') {
                s.triggerAttackRelease('E5', '32n', now);
            } else if (type === 'tick') {
                s.triggerAttackRelease('A5', '64n', now);
            } else if (type === 'dice') {
                s.triggerAttackRelease('G4', '32n', now);
                s.triggerAttackRelease('B4', '32n', now + 0.07);
                s.triggerAttackRelease('D5', '32n', now + 0.14);
            } else if (type === 'ladder' || type === 'bonus') {
                ['C5', 'E5', 'G5', 'C6'].forEach((n, i) => s.triggerAttackRelease(n, '16n', now + i * 0.075));
            } else if (type === 'chute' || type === 'wrong') {
                ['G5', 'E5', 'C5', 'G4'].forEach((n, i) => s.triggerAttackRelease(n, '16n', now + i * 0.075));
            } else if (type === 'win') {
                ['C5', 'E5', 'G5', 'C6', 'E6'].forEach((n, i) => s.triggerAttackRelease(n, '8n', now + i * 0.09));
            }
        } catch (e) {}
    }

    // ============================
    // TOAST & MODAL HELPERS
    // ============================
    function showToast(msg, type = 'info') {
        const container = document.getElementById('toast-container');
        if (!container) return;
        while (container.children.length >= 3) {
            container.firstElementChild.remove();
        }
        const colors = {
            info: 'bg-blue text-on-blue',
            success: 'bg-green text-on-green',
            warning: 'bg-orange text-on-orange',
            error: 'bg-pink text-on-pink'
        };
        const icons = {
            success: 'check-circle',
            error: 'alert-circle',
            info: 'info',
            warning: 'alert-triangle'
        };
        const el = document.createElement('div');
        el.className = `pointer-events-auto px-5 py-3 rounded-2xl border-[3px] border-line shadow-hard font-extrabold text-xs uppercase tracking-wider flex items-center gap-2 animate-pop-in ${colors[type] || colors.info}`;
        el.innerHTML = `<i data-lucide="${icons[type] || 'info'}" class="w-4 h-4 shrink-0"></i><span></span>`;
        el.querySelector('span').textContent = msg;
        container.appendChild(el);
        hydrateIcons(el);
        setTimeout(() => {
            el.style.opacity = '0';
            el.style.transform = 'translateY(10px)';
            el.style.transition = 'all 0.25s ease';
            setTimeout(() => el.remove(), 260);
        }, 2500);
    }

    function openModal(id) {
        const el = document.getElementById(id);
        if (!el) return;
        el.classList.remove('hidden');
        el.classList.add('flex');
    }

    function closeModal(id) {
        const el = document.getElementById(id);
        if (!el) return;
        el.classList.add('hidden');
        el.classList.remove('flex');
    }

    // ============================
    // BOARD GEOMETRY & PARSING
    // ============================
    function getBoardMetrics() {
        const cols = state.cols;
        const rows = state.rows;
        const cellW = state.orient === 'landscape' ? 148 : 140;
        const cellH = state.orient === 'landscape' ? 110 : 124;
        const padX = 16;
        const padY = 16;
        const boardW = cols * cellW;
        const boardH = rows * cellH;
        return {
            cols,
            rows,
            cellW,
            cellH,
            padX,
            padY,
            boardW,
            boardH,
            svgW: boardW + padX * 2,
            svgH: boardH + padY * 2
        };
    }

    function getTileCoords(tileNum, cols, rows) {
        const idx = tileNum - 1;
        const rowFromBottom = Math.floor(idx / cols);
        const rowFromTop = rows - 1 - rowFromBottom;
        const colInRow = idx % cols;
        const col = (rowFromBottom % 2 === 0) ? colInRow : (cols - 1 - colInRow);
        return { col, row: rowFromTop, rowFromBottom };
    }

    function getTileCenter(tileNum, cols, rows, cellW, cellH, padX, padY) {
        const { col, row } = getTileCoords(tileNum, cols, rows);
        return {
            x: padX + col * cellW + cellW / 2,
            y: padY + row * cellH + cellH / 2,
            col,
            row
        };
    }

    function getTokenOffset(idx, totalPlayers) {
        if (totalPlayers <= 2) {
            return [{ dx: -26, dy: 26 }, { dx: 26, dy: 26 }][idx] || { dx: 0, dy: 26 };
        }
        if (totalPlayers <= 4) {
            return [
                { dx: -26, dy: 26 },
                { dx: 26, dy: 26 },
                { dx: -26, dy: -22 },
                { dx: 26, dy: -22 }
            ][idx % 4];
        }
        return [
            { dx: -36, dy: 26 },
            { dx: 0, dy: 26 },
            { dx: 36, dy: 26 },
            { dx: -36, dy: -22 },
            { dx: 0, dy: -22 },
            { dx: 36, dy: -22 }
        ][idx % 6];
    }

    function parsePromptTag(text) {
        const str = String(text || '').trim();
        const match = str.match(/^\[(\+2|-2|ROLL|SKIP)\]\s*(.*)$/i);
        if (!match) return { cleanPrompt: str, special: null };
        const rawTag = match[1].toUpperCase();
        const map = {
            '+2': 'plus2',
            '-2': 'back2',
            'ROLL': 'roll_again',
            'SKIP': 'skip'
        };
        return {
            cleanPrompt: match[2].trim(),
            special: map[rawTag] || null
        };
    }

    function parsePromptsInput() {
        const inp = document.getElementById('prompt-input');
        const raw = inp ? inp.value.trim() : '';
        if (!raw) return [];
        const lines = raw.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
        return lines.map(line => {
            const parts = line.split('|');
            const parsedTag = parsePromptTag(parts[0] || '');
            return {
                prompt: parsedTag.cleanPrompt,
                answer: parts.length > 1 ? parts.slice(1).join('|').trim() : '',
                special: parsedTag.special,
                raw: line
            };
        });
    }

    function shuffleArray(arr) {
        const a = arr.slice();
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    function getEffectiveSpecial(num) {
        if (num <= 1 || num >= state.totalTiles) return null;
        if (state.prompts.length > 0) {
            const obj = state.prompts[(num - 2) % state.prompts.length];
            if (obj && obj.special) return obj.special;
        }
        return state.bonusTiles[num] || null;
    }

    // ============================
    // LINK & BONUS GENERATOR
    // ============================
    function segmentsIntersect(a, b, c, d) {
        const ccw = (p1, p2, p3) => (p3.y - p1.y) * (p2.x - p1.x) > (p2.y - p1.y) * (p3.x - p1.x);
        return (ccw(a, c, d) !== ccw(b, c, d)) && (ccw(a, b, c) !== ccw(a, b, d));
    }

    function generateBalancedLinks() {
        const N = state.totalTiles;
        const cols = state.cols;
        const rows = state.rows;
        const used = new Set([1, N]);
        const links = [];

        const coordFor = (n) => {
            const c = getTileCoords(n, cols, rows);
            return { x: c.col + 0.5, y: c.row + 0.5, ...c };
        };

        const placeLinksOfType = (type, count) => {
            const maxRowSpan = Math.max(2, Math.floor(rows * 0.65));
            const maxColSpan = Math.max(2, Math.ceil(cols * 0.55));
            for (let idx = 0; idx < count; idx++) {
                let bestCandidate = null;
                let bestScore = Infinity;

                for (let attempt = 0; attempt < 90; attempt++) {
                    const a = 2 + Math.floor(Math.random() * (N - 3));
                    const b = 2 + Math.floor(Math.random() * (N - 3));
                    if (a === b) continue;
                    const lo = Math.min(a, b);
                    const hi = Math.max(a, b);
                    if (used.has(lo) || used.has(hi)) continue;

                    const cLo = coordFor(lo);
                    const cHi = coordFor(hi);
                    const rowDiff = cLo.row - cHi.row; // positive because cHi is higher (smaller rowFromTop)
                    const colDiff = Math.abs(cHi.col - cLo.col);
                    if (rowDiff < 1 || rowDiff > maxRowSpan || colDiff > maxColSpan) continue;

                    // Count intersections with existing links
                    let crossings = 0;
                    for (const existing of links) {
                        const eA = coordFor(existing.from);
                        const eB = coordFor(existing.to);
                        if (segmentsIntersect(cLo, cHi, eA, eB)) crossings++;
                    }
                    const score = crossings * 100 + Math.abs(rowDiff - 2) * 3 + Math.abs(colDiff - 1);
                    if (score < bestScore) {
                        bestScore = score;
                        bestCandidate = { lo, hi };
                        if (crossings === 0 && attempt > 15) break;
                    }
                }

                if (bestCandidate) {
                    const from = type === 'ladder' ? bestCandidate.lo : bestCandidate.hi;
                    const to = type === 'ladder' ? bestCandidate.hi : bestCandidate.lo;
                    let variant = 'ladder';
                    if (type === 'chute') {
                        if (state.slideStyle === 'snakes') variant = 'snake';
                        else if (state.slideStyle === 'mixed') variant = (idx % 2 === 0) ? 'chute' : 'snake';
                        else variant = 'chute';
                    }
                    used.add(bestCandidate.lo);
                    used.add(bestCandidate.hi);
                    links.push({ from, to, type, variant });
                }
            }
        };

        placeLinksOfType('ladder', state.ladderCount);
        placeLinksOfType('chute', state.chuteCount);
        state.links = links;
        if (state.bonusTilesEnabled) {
            generateBonusTiles();
        }
    }

    function applySlideStyleToExistingLinks() {
        let chuteIdx = 0;
        state.links.forEach(l => {
            if (l.type === 'chute') {
                if (state.slideStyle === 'chutes') l.variant = 'chute';
                else if (state.slideStyle === 'snakes') l.variant = 'snake';
                else l.variant = (chuteIdx % 2 === 0) ? 'chute' : 'snake';
                chuteIdx++;
            }
        });
    }

    function generateBonusTiles() {
        state.bonusTiles = {};
        if (!state.bonusTilesEnabled) return;

        const N = state.totalTiles;
        const occupied = new Set([1, N]);
        state.links.forEach(l => {
            occupied.add(l.from);
            occupied.add(l.to);
        });

        const available = [];
        for (let n = 3; n <= N - 2; n++) {
            if (!occupied.has(n)) available.push(n);
        }

        const typesPool = ['plus2', 'roll_again', 'back2', 'skip'];
        const targetCount = Math.min(available.length, N >= 42 ? 4 : (N >= 30 ? 3 : 2));
        const picked = shuffleArray(available).slice(0, targetCount);
        picked.forEach((tileNum, idx) => {
            state.bonusTiles[tileNum] = typesPool[idx % typesPool.length];
        });
    }

    // ============================
    // TEXT WRAPPING & BEZIER MATH
    // ============================
    function wrapTextLines(text, maxCharsPerLine) {
        const clean = String(text || '').trim();
        if (!clean) return [];
        const words = clean.split(/\s+/);
        const lines = [];
        let current = '';

        for (const w of words) {
            if (!current) {
                current = w;
            } else if ((current + ' ' + w).length <= maxCharsPerLine) {
                current += ' ' + w;
            } else {
                lines.push(current);
                current = w;
            }
        }
        if (current) lines.push(current);
        return lines;
    }

    function fitTileText(text, cols, cellW, maxLines) {
        const scale = Number(state.textScale) || 1;
        const baseFont = +((cols >= 8 ? 13.5 : (cols >= 7 ? 14.5 : 15.5)) * scale).toFixed(1);
        const fontCandidates = [baseFont, +Math.max(8.5, baseFont - 2).toFixed(1), +Math.max(8, baseFont - 3.8).toFixed(1)];

        for (const fSize of fontCandidates) {
            const maxChars = Math.max(8, Math.floor((cellW - 20) / (fSize * 0.56)));
            const allLines = wrapTextLines(text, maxChars);
            if (allLines.length <= maxLines) {
                return { lines: allLines, fontSize: fSize };
            }
        }

        const smallestFont = fontCandidates[fontCandidates.length - 1];
        const maxChars = Math.max(8, Math.floor((cellW - 20) / (smallestFont * 0.56)));
        const allLines = wrapTextLines(text, maxChars);
        if (allLines.length > maxLines) {
            const clipped = allLines.slice(0, maxLines);
            const overflowTail = allLines.slice(maxLines - 1).join(' ');
            clipped[maxLines - 1] = overflowTail.slice(0, Math.max(4, maxChars - 1)) + '…';
            return { lines: clipped, fontSize: smallestFont };
        }
        return { lines: allLines, fontSize: smallestFont };
    }

    function getChuteGeometry(x1, y1, x2, y2, idx) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy);
        if (len < 10) return null;
        const ux = dx / len;
        const uy = dy / len;
        const px = -uy;
        const py = ux;

        const trim = 20;
        const p0 = { x: x1 + ux * trim, y: y1 + uy * trim };
        const p3 = { x: x2 - ux * trim, y: y2 - uy * trim };
        const sway = Math.min(48, len * 0.23) * (idx % 2 === 0 ? 1 : -1);
        const p1 = {
            x: p0.x + (p3.x - p0.x) * 0.33 + px * sway,
            y: p0.y + (p3.y - p0.y) * 0.33 + py * sway
        };
        const p2 = {
            x: p0.x + (p3.x - p0.x) * 0.66 - px * sway,
            y: p0.y + (p3.y - p0.y) * 0.66 - py * sway
        };
        return { p0, p1, p2, p3, len };
    }

    function cubicBezierPoint(p0, p1, p2, p3, t) {
        const mt = 1 - t;
        const mt2 = mt * mt;
        const t2 = t * t;
        return {
            x: mt2 * mt * p0.x + 3 * mt2 * t * p1.x + 3 * mt * t2 * p2.x + t2 * t * p3.x,
            y: mt2 * mt * p0.y + 3 * mt2 * t * p1.y + 3 * mt * t2 * p2.y + t2 * t * p3.y
        };
    }

    function cubicBezierTangent(p0, p1, p2, p3, t) {
        const mt = 1 - t;
        return {
            x: 3 * mt * mt * (p1.x - p0.x) + 6 * mt * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x),
            y: 3 * mt * mt * (p1.y - p0.y) + 6 * mt * t * (p2.y - p1.y) + 3 * t * t * (p3.y - p2.y)
        };
    }

    // ============================
    // SVG BOARD RENDERER (PLAYFUL ISOMETRIC VECTOR + THIN OUTLINES)
    // ============================
    function buildLadderSVG(x1, y1, x2, y2, idx, isBW) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy);
        if (len < 10) return '';
        const ux = dx / len;
        const uy = dy / len;
        const px = -uy;
        const py = ux;

        const halfW = 14;
        const trim = 18;
        const sx = x1 + ux * trim;
        const sy = y1 + uy * trim;
        const ex = x2 - ux * trim;
        const ey = y2 - uy * trim;
        const effLen = Math.max(20, len - trim * 2);

        const l1x1 = sx + px * halfW, l1y1 = sy + py * halfW;
        const l1x2 = ex + px * halfW, l1y2 = ey + py * halfW;
        const l2x1 = sx - px * halfW, l2y1 = sy - py * halfW;
        const l2x2 = ex - px * halfW, l2y2 = ey - py * halfW;

        const rungsCount = Math.max(3, Math.floor(effLen / 24));
        const shadowCol = isBW ? 'rgba(90,107,156,0.22)' : 'rgba(90,107,156,0.34)';
        const outlineCol = isBW ? '#475569' : ISO.shadow;
        const railPaint = isBW ? '#CBD5E1' : 'url(#iso-ladder-rail)';
        const rungPaint = isBW ? '#E2E8F0' : 'url(#iso-ladder-rung)';

        let shadowRungs = '';
        let rungs = '';
        let joints = '';
        for (let i = 1; i <= rungsCount; i++) {
            const t = i / (rungsCount + 1);
            const rx = sx + (ex - sx) * t;
            const ry = sy + (ey - sy) * t;
            const rx1 = rx + px * (halfW - 0.5), ry1 = ry + py * (halfW - 0.5);
            const rx2 = rx - px * (halfW - 0.5), ry2 = ry - py * (halfW - 0.5);
            shadowRungs += `<line x1="${(rx1 + 4).toFixed(1)}" y1="${(ry1 + 5).toFixed(1)}" x2="${(rx2 + 4).toFixed(1)}" y2="${(ry2 + 5).toFixed(1)}" stroke="${shadowCol}" stroke-width="9" stroke-linecap="round"/>`;
            rungs += `
                <line x1="${rx1.toFixed(1)}" y1="${ry1.toFixed(1)}" x2="${rx2.toFixed(1)}" y2="${ry2.toFixed(1)}" stroke="${outlineCol}" stroke-width="10.4" stroke-linecap="round"/>
                <line x1="${rx1.toFixed(1)}" y1="${ry1.toFixed(1)}" x2="${rx2.toFixed(1)}" y2="${ry2.toFixed(1)}" stroke="${rungPaint}" stroke-width="7.4" stroke-linecap="round"/>
                <line x1="${(rx1 - ux * 1.3).toFixed(1)}" y1="${(ry1 - uy * 1.3).toFixed(1)}" x2="${(rx2 - ux * 1.3).toFixed(1)}" y2="${(ry2 - uy * 1.3).toFixed(1)}" stroke="rgba(255,255,255,0.62)" stroke-width="1.8" stroke-linecap="round"/>
            `;
            [1, -1].forEach(side => {
                const jx = rx + px * halfW * side;
                const jy = ry + py * halfW * side;
                joints += `<circle cx="${jx.toFixed(1)}" cy="${jy.toFixed(1)}" r="2.6" fill="#FFFFFF" stroke="${outlineCol}" stroke-width="1.2"/>`;
            });
        }

        const bx = sx + ux * 12, by = sy + uy * 12;
        const chev1 = `M ${(bx + px * 5.2 - ux * 3.5).toFixed(1)},${(by + py * 5.2 - uy * 3.5).toFixed(1)} L ${(bx + ux * 4.5).toFixed(1)},${(by + uy * 4.5).toFixed(1)} L ${(bx - px * 5.2 - ux * 3.5).toFixed(1)},${(by - py * 5.2 - uy * 3.5).toFixed(1)}`;
        const bx2 = bx - ux * 6.5, by2 = by - uy * 6.5;
        const chev2 = `M ${(bx2 + px * 4.5 - ux * 3).toFixed(1)},${(by2 + py * 4.5 - uy * 3).toFixed(1)} L ${(bx2 + ux * 3.8).toFixed(1)},${(by2 + uy * 3.8).toFixed(1)} L ${(bx2 - px * 4.5 - ux * 3).toFixed(1)},${(by2 - py * 4.5 - uy * 3).toFixed(1)}`;

        return `
            <g class="link-group" data-link-idx="${idx}" opacity="0.97">
                ${shadowRungs}
                <line x1="${(l1x1 + 4).toFixed(1)}" y1="${(l1y1 + 5).toFixed(1)}" x2="${(l1x2 + 4).toFixed(1)}" y2="${(l1y2 + 5).toFixed(1)}" stroke="${shadowCol}" stroke-width="12" stroke-linecap="round"/>
                <line x1="${(l2x1 + 4).toFixed(1)}" y1="${(l2y1 + 5).toFixed(1)}" x2="${(l2x2 + 4).toFixed(1)}" y2="${(l2y2 + 5).toFixed(1)}" stroke="${shadowCol}" stroke-width="12" stroke-linecap="round"/>
                ${rungs}
                <line x1="${l1x1.toFixed(1)}" y1="${l1y1.toFixed(1)}" x2="${l1x2.toFixed(1)}" y2="${l1y2.toFixed(1)}" stroke="${outlineCol}" stroke-width="12.2" stroke-linecap="round"/>
                <line x1="${l1x1.toFixed(1)}" y1="${l1y1.toFixed(1)}" x2="${l1x2.toFixed(1)}" y2="${l1y2.toFixed(1)}" stroke="${railPaint}" stroke-width="9" stroke-linecap="round"/>
                <line x1="${l2x1.toFixed(1)}" y1="${l2y1.toFixed(1)}" x2="${l2x2.toFixed(1)}" y2="${l2y2.toFixed(1)}" stroke="${outlineCol}" stroke-width="12.2" stroke-linecap="round"/>
                <line x1="${l2x1.toFixed(1)}" y1="${l2y1.toFixed(1)}" x2="${l2x2.toFixed(1)}" y2="${l2y2.toFixed(1)}" stroke="${railPaint}" stroke-width="9" stroke-linecap="round"/>
                <line x1="${(l1x1 - px * 1.6).toFixed(1)}" y1="${(l1y1 - py * 1.6).toFixed(1)}" x2="${(l1x2 - px * 1.6).toFixed(1)}" y2="${(l1y2 - py * 1.6).toFixed(1)}" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round"/>
                <line x1="${(l2x1 - px * 1.6).toFixed(1)}" y1="${(l2y1 - py * 1.6).toFixed(1)}" x2="${(l2x2 - px * 1.6).toFixed(1)}" y2="${(l2y2 - py * 1.6).toFixed(1)}" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round"/>
                ${joints}
                <path d="${chev1}" fill="none" stroke="${outlineCol}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity="0.45"/>
                <path d="${chev1}" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="${chev2}" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" opacity="0.82"/>
            </g>
        `;
    }

    function buildChuteSVG(x1, y1, x2, y2, idx, variant, isBW) {
        const geom = getChuteGeometry(x1, y1, x2, y2, idx);
        if (!geom) return '';
        const { p0, p1, p2, p3 } = geom;
        const pathD = `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} C ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}, ${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`;
        const shadowCol = isBW ? 'rgba(90,107,156,0.22)' : 'rgba(90,107,156,0.34)';
        const outlineCol = isBW ? '#475569' : ISO.shadow;

        if (variant === 'snake') {
            const pal = isBW
                ? { body: '#CBD5E1', cheek: '#94A3B8' }
                : SNAKE_PALETTES[idx % SNAKE_PALETTES.length];
            const fillBody = isBW ? '#CBD5E1' : `url(#iso-link-${idx % ISO_LINK_GRADS.length})`;
            const headAngle = Math.atan2(p1.y - p0.y, p1.x - p0.x) * 180 / Math.PI - 90;

            const steps = 28;
            const leftPts = [];
            const rightPts = [];
            const markings = [];
            const sheenPts = [];
            for (let i = 0; i <= steps; i++) {
                const t = i / steps;
                const pt = cubicBezierPoint(p0, p1, p2, p3, t);
                const tan = cubicBezierTangent(p0, p1, p2, p3, t);
                const mag = Math.hypot(tan.x, tan.y) || 1;
                const nx = -tan.y / mag;
                const ny = tan.x / mag;
                let radius = 11.2 * (1 - t * 0.82);
                if (t < 0.14) radius *= (0.82 + (t / 0.14) * 0.18);
                else if (t < 0.42) radius *= 1.06;
                leftPts.push(`${(pt.x + nx * radius).toFixed(1)},${(pt.y + ny * radius).toFixed(1)}`);
                rightPts.unshift(`${(pt.x - nx * radius).toFixed(1)},${(pt.y - ny * radius).toFixed(1)}`);
                sheenPts.push(`${(pt.x + nx * (radius * 0.42)).toFixed(1)},${(pt.y + ny * (radius * 0.42)).toFixed(1)}`);

                if (i >= 3 && i <= steps - 4 && i % 3 === 0) {
                    const ang = (Math.atan2(tan.y, tan.x) * 180 / Math.PI).toFixed(1);
                    const rx = Math.max(2, radius * 0.48).toFixed(1);
                    const ry = Math.max(1.5, radius * 0.34).toFixed(1);
                    markings.push(`<ellipse cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" rx="${rx}" ry="${ry}" transform="rotate(${ang} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)})" fill="rgba(255,255,255,0.68)"/>`);
                }
            }
            const polyPoints = leftPts.concat(rightPts).join(' ');
            const sheenD = 'M ' + sheenPts.join(' L ');

            return `
                <g class="link-group" data-link-idx="${idx}" opacity="0.97">
                    <polygon points="${polyPoints}" transform="translate(4 5)" fill="${shadowCol}"/>
                    <polygon points="${polyPoints}" fill="${fillBody}" stroke="${outlineCol}" stroke-width="1.8" stroke-linejoin="round"/>
                    ${markings.join('')}
                    <path d="${sheenD}" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2.4" stroke-linecap="round"/>
                    <g transform="translate(${p0.x.toFixed(1)} ${p0.y.toFixed(1)}) rotate(${headAngle.toFixed(1)})">
                        <path d="M 0,-12 Q 2,-18 0,-22.5 L -4.2,-27 M 0,-22.5 L 4.2,-27" fill="none" stroke="${isBW ? '#475569' : ISO.pink}" stroke-width="2.4" stroke-linecap="round"/>
                        <rect x="-9.5" y="-9.5" width="24" height="26" rx="12" fill="${shadowCol}"/>
                        <rect x="-12" y="-13" width="24" height="26" rx="12" fill="${pal.body}" stroke="${outlineCol}" stroke-width="1.8"/>
                        <rect x="-10.5" y="-11.5" width="21" height="23" rx="10.5" fill="none" stroke="#FFFFFF" stroke-width="1.8" opacity="0.72"/>
                        <circle cx="-6.8" cy="3.8" r="2.7" fill="${pal.cheek}" opacity="${isBW ? '0.5' : '0.92'}"/>
                        <circle cx="6.8" cy="3.8" r="2.7" fill="${pal.cheek}" opacity="${isBW ? '0.5' : '0.92'}"/>
                        <circle cx="-2.4" cy="-9" r="1" fill="${outlineCol}" opacity="0.65"/>
                        <circle cx="2.4" cy="-9" r="1" fill="${outlineCol}" opacity="0.65"/>
                        <circle cx="-4.3" cy="-3.2" r="3.6" fill="#FFFFFF" stroke="${outlineCol}" stroke-width="1.1"/>
                        <circle cx="4.3" cy="-3.2" r="3.6" fill="#FFFFFF" stroke="${outlineCol}" stroke-width="1.1"/>
                        <circle cx="-4.3" cy="-3.9" r="1.7" fill="${outlineCol}"/>
                        <circle cx="4.3" cy="-3.9" r="1.7" fill="${outlineCol}"/>
                        <circle cx="-5.0" cy="-4.6" r="0.7" fill="#FFFFFF"/>
                        <circle cx="3.6" cy="-4.6" r="0.7" fill="#FFFFFF"/>
                    </g>
                </g>
            `;
        }

        const fillSlide = isBW ? '#CBD5E1' : `url(#iso-link-${idx % ISO_LINK_GRADS.length})`;
        const capCol = isBW ? '#94A3B8' : ISO_LINK_GRADS[idx % ISO_LINK_GRADS.length][0];
        const endCol = isBW ? '#CBD5E1' : ISO_LINK_GRADS[idx % ISO_LINK_GRADS.length][1];

        // Direction chevrons along slide lane
        let slideChevrons = '';
        [0.24, 0.5, 0.76].forEach(t => {
            const pt = cubicBezierPoint(p0, p1, p2, p3, t);
            const tan = cubicBezierTangent(p0, p1, p2, p3, t);
            const ang = (Math.atan2(tan.y, tan.x) * 180 / Math.PI).toFixed(1);
            slideChevrons += `<path d="M -3,-4 L 2.5,0 L -3,4" transform="translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)}) rotate(${ang})" fill="none" stroke="${outlineCol}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" opacity="0.58"/>`;
        });

        return `
            <g class="link-group" data-link-idx="${idx}" opacity="0.97">
                <path d="${pathD}" transform="translate(4 5)" fill="none" stroke="${shadowCol}" stroke-width="25" stroke-linecap="round"/>
                <path d="${pathD}" fill="none" stroke="${outlineCol}" stroke-width="25.6" stroke-linecap="round"/>
                <path d="${pathD}" fill="none" stroke="${fillSlide}" stroke-width="22.4" stroke-linecap="round"/>
                <path d="${pathD}" fill="none" stroke="${outlineCol}" stroke-width="13.2" stroke-linecap="round" opacity="0.22"/>
                <path d="${pathD}" fill="none" stroke="rgba(255,255,255,0.82)" stroke-width="11" stroke-linecap="round"/>
                <path d="${pathD}" fill="none" stroke="rgba(255,255,255,0.9)" stroke-width="2" stroke-dasharray="5 12" stroke-linecap="round"/>
                ${slideChevrons}
                <circle cx="${p0.x.toFixed(1)}" cy="${p0.y.toFixed(1)}" r="9" fill="${capCol}" stroke="${outlineCol}" stroke-width="1.8"/>
                <circle cx="${p0.x.toFixed(1)}" cy="${p0.y.toFixed(1)}" r="5.8" fill="none" stroke="#FFFFFF" stroke-width="2"/>
                <circle cx="${p3.x.toFixed(1)}" cy="${p3.y.toFixed(1)}" r="7" fill="#FFFFFF" stroke="${outlineCol}" stroke-width="1.7"/>
                <circle cx="${p3.x.toFixed(1)}" cy="${p3.y.toFixed(1)}" r="3.4" fill="${endCol}"/>
            </g>
        `;
    }

    function buildPathArrowSVG(num, totalTiles, cols, rows, cellW, cellH, padX, padY) {
        if (num >= totalTiles) return '';
        const c1 = getTileCoords(num, cols, rows);
        const c2 = getTileCoords(num + 1, cols, rows);
        const bx = padX + c1.col * cellW;
        const by = padY + c1.row * cellH;
        const nx = padX + c2.col * cellW;
        const ny = padY + c2.row * cellH;
        const mx = (bx + nx) / 2 + cellW / 2;
        const my = (by + ny) / 2 + cellH / 2;

        let path = '';
        if (c2.row < c1.row) {
            path = `M ${mx - 4.5},${my + 2.5} L ${mx},${my - 3.5} L ${mx + 4.5},${my + 2.5}`;
        } else if (c2.col > c1.col) {
            path = `M ${mx - 2.5},${my - 4} L ${mx + 3.5},${my} L ${mx - 2.5},${my + 4}`;
        } else {
            path = `M ${mx + 2.5},${my - 4} L ${mx - 3.5},${my} L ${mx + 2.5},${my + 4}`;
        }

        return `
            <circle cx="${(mx + 1.8).toFixed(1)}" cy="${(my + 2.2).toFixed(1)}" r="8" fill="rgba(90,107,156,0.34)"/>
            <circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="8" fill="#FFFFFF" stroke="${ISO.shadow}" stroke-width="1.35"/>
            <path d="${path}" fill="none" stroke="${ISO.teal}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        `;
    }

    function buildBoardSVG({ forPrint = false, showAnswers = false } = {}) {
        const m = getBoardMetrics();
        const { cols, rows, cellW, cellH, padX, padY, boardW, boardH, svgW, svgH } = m;
        const N = state.totalTiles;
        const isBW = state.colorTheme === 'bw';
        const gradList = ISO_TILE_GRADS[state.colorTheme] || ISO_TILE_GRADS.vibrant;
        const outlineCol = isBW ? '#475569' : ISO.shadow;

        const linkFromMap = new Map();
        state.links.forEach(l => linkFromMap.set(l.from, l));

        let tilesSVG = '';
        let labelsSVG = '';
        let arrowsSVG = '';

        for (let num = 1; num <= N; num++) {
            const { col, row } = getTileCoords(num, cols, rows);
            const x = padX + col * cellW;
            const y = padY + row * cellH;
            const gradIdx = (num - 1) % gradList.length;

            let fill = `url(#iso-tile-${gradIdx})`;
            if (num === 1) fill = isBW ? '#E2E8F0' : 'url(#iso-start)';
            if (num === N) fill = isBW ? '#E2E8F0' : 'url(#iso-finish)';

            const isSelectedStart = !forPrint && state.editLinksMode && state.editLinkStart === num;
            const inset = 4.5;
            const rx = x + inset;
            const ry = y + inset;
            const rw = cellW - inset * 2;
            const rh = cellH - inset * 2;

            const isEnd = num === 1 || num === N;
            const textCol = (isEnd && !isBW) ? '#FFFFFF' : ISO.shadow;

            let promptObj = null;
            if (num > 1 && num < N && state.prompts.length > 0) {
                promptObj = state.prompts[(num - 2) % state.prompts.length];
            }
            const specialType = getEffectiveSpecial(num);
            const specialMeta = specialType ? BONUS_TYPES[specialType] : null;
            const hasAnswerRow = Boolean(showAnswers && promptObj && promptObj.answer);

            const badgeBg = '#FFFFFF';
            const badgeText = num === 1 ? (isBW ? '#334155' : ISO.teal) : (num === N ? (isBW ? '#334155' : ISO.pink) : ISO.shadow);

            let contentSVG = '';
            if (num === 1) {
                let checkers = '';
                for (let r = 0; r < 2; r++) {
                    for (let c = 0; c < 4; c++) {
                        checkers += `<rect x="${rx + rw - 32 + c * 6}" y="${ry + 8 + r * 6}" width="6" height="6" fill="${(r + c) % 2 === 0 ? '#FFFFFF' : (isBW ? '#94A3B8' : 'rgba(90,107,156,0.55)')}"/>`;
                    }
                }
                contentSVG = `
                    <g opacity="0.9">${checkers}</g>
                    <text x="${rx + rw / 2}" y="${ry + rh / 2 + 6}" text-anchor="middle" font-family="Montserrat, sans-serif" font-weight="700" font-size="18.5" letter-spacing="0.06em" fill="${textCol}">START</text>
                    <text x="${rx + rw / 2}" y="${ry + rh / 2 + 21}" text-anchor="middle" font-family="Montserrat, sans-serif" font-weight="700" font-size="7.5" letter-spacing="0.1em" fill="${isBW ? '#64748B' : 'rgba(255,255,255,0.92)'}">ROLL TO BEGIN</text>
                `;
            } else if (num === N) {
                contentSVG = `
                    <circle cx="${rx + rw / 2 - 18}" cy="${ry + 24}" r="2" fill="#FFFFFF" opacity="0.85"/>
                    <circle cx="${rx + rw / 2 + 19}" cy="${ry + 27}" r="1.6" fill="#FFFFFF" opacity="0.85"/>
                    <polygon points="${rx + rw / 2},${ry + 16} ${rx + rw / 2 + 4},${ry + 25} ${rx + rw / 2 + 13},${ry + 26} ${rx + rw / 2 + 6.5},${ry + 32.5} ${rx + rw / 2 + 8},${ry + 41.5} ${rx + rw / 2},${ry + 37} ${rx + rw / 2 - 8},${ry + 41.5} ${rx + rw / 2 - 6.5},${ry + 32.5} ${rx + rw / 2 - 13},${ry + 26} ${rx + rw / 2 - 4},${ry + 25}" fill="${isBW ? '#FFFFFF' : ISO.yellow}" stroke="${outlineCol}" stroke-width="1.3" stroke-linejoin="round"/>
                    <text x="${rx + rw / 2}" y="${ry + rh / 2 + 16}" text-anchor="middle" font-family="Montserrat, sans-serif" font-weight="700" font-size="18" letter-spacing="0.05em" fill="${textCol}">FINISH</text>
                    <text x="${rx + rw / 2}" y="${ry + rh / 2 + 30}" text-anchor="middle" font-family="Montserrat, sans-serif" font-weight="700" font-size="7.5" letter-spacing="0.14em" fill="${isBW ? '#64748B' : 'rgba(255,255,255,0.92)'}">WINNER</text>
                `;
            } else if (promptObj && promptObj.prompt) {
                const maxLines = hasAnswerRow ? 2 : (specialMeta ? 2 : 3);
                const fitted = fitTileText(promptObj.prompt, cols, cellW, maxLines);
                const lineH = fitted.fontSize + 2.5;
                const centerShift = hasAnswerRow ? -8 : 6;
                const startY = ry + rh / 2 + centerShift - ((fitted.lines.length - 1) * lineH) / 2;

                contentSVG = fitted.lines.map((ln, idx) =>
                    `<text x="${rx + rw / 2}" y="${(startY + idx * lineH).toFixed(1)}" text-anchor="middle" font-family="Nunito, sans-serif" font-weight="800" font-size="${fitted.fontSize}" fill="${isBW ? '#334155' : '#3B4A73'}" paint-order="stroke" stroke="rgba(255,255,255,0.92)" stroke-width="4" stroke-linejoin="round">${escapeXml(ln)}</text>`
                ).join('');

                if (hasAnswerRow) {
                    const ansMax = cols >= 8 ? 14 : 16;
                    const ansClip = promptObj.answer.length > ansMax ? promptObj.answer.slice(0, ansMax - 1) + '…' : promptObj.answer;
                    contentSVG += `
                        <rect x="${rx + 8}" y="${ry + rh - 22}" width="${rw - 16}" height="17" rx="8.5" fill="${isBW ? '#334155' : ISO.shadow}"/>
                        <text x="${rx + rw / 2}" y="${ry + rh - 10}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-weight="700" font-size="10" fill="${isBW ? '#FFFFFF' : ISO.yellow}">${escapeXml(ansClip)}</text>
                    `;
                }
            } else {
                contentSVG = `
                    <text x="${rx + rw / 2}" y="${ry + rh / 2 + 12}" text-anchor="middle" font-family="Montserrat, sans-serif" font-weight="700" font-size="31" fill="${ISO.shadow}" opacity="0.22">${num}</text>
                `;
            }

            const link = linkFromMap.get(num);
            let topRightBadges = '';
            if (link) {
                const lBg = link.type === 'ladder' ? (isBW ? '#FFFFFF' : ISO.teal) : (isBW ? '#E2E8F0' : ISO.pink);
                const lFg = isBW ? '#334155' : '#FFFFFF';
                const arrow = link.type === 'ladder' ? '▲' : '▼';
                topRightBadges = `
                    <rect x="${rx + rw - 38}" y="${ry + 8}" width="34" height="17" rx="7" fill="rgba(90,107,156,0.34)"/>
                    <rect x="${rx + rw - 40}" y="${ry + 6}" width="34" height="17" rx="7" fill="${lBg}" stroke="#FFFFFF" stroke-width="2.2"/>
                    <rect x="${rx + rw - 40.6}" y="${ry + 5.4}" width="35.2" height="18.2" rx="7.6" fill="none" stroke="${outlineCol}" stroke-width="1.2"/>
                    <text x="${rx + rw - 23}" y="${ry + 18}" text-anchor="middle" font-family="Montserrat, sans-serif" font-weight="700" font-size="9.5" fill="${lFg}">${arrow}${link.to}</text>
                `;
            } else if (specialMeta) {
                const sBg = isBW ? '#E2E8F0' : specialMeta.bg;
                const sFg = isBW ? '#334155' : specialMeta.fg;
                const bwW = specialMeta.badge.length > 7 ? 62 : 52;
                topRightBadges = `
                    <rect x="${rx + rw - bwW - 4}" y="${ry + 8}" width="${bwW}" height="17" rx="7" fill="rgba(90,107,156,0.34)"/>
                    <rect x="${rx + rw - bwW - 6}" y="${ry + 6}" width="${bwW}" height="17" rx="7" fill="${sBg}" stroke="#FFFFFF" stroke-width="2.2"/>
                    <rect x="${rx + rw - bwW - 6.6}" y="${ry + 5.4}" width="${bwW + 1.2}" height="18.2" rx="7.6" fill="none" stroke="${outlineCol}" stroke-width="1.2"/>
                    <text x="${rx + rw - bwW / 2 - 6}" y="${ry + 18}" text-anchor="middle" font-family="Montserrat, sans-serif" font-weight="700" font-size="8" letter-spacing="0.04em" fill="${sFg}">${escapeXml(specialMeta.badge)}</text>
                `;
            }

            const tileStroke = isSelectedStart ? ISO.pink : (isEnd ? outlineCol : (isBW ? '#64748B' : 'rgba(90,107,156,0.52)'));
            const tileStrokeW = isSelectedStart ? 3.5 : (isEnd ? 1.8 : 1.4);

            tilesSVG += `
                <g class="board-tile" data-tile="${num}">
                    <rect x="${rx + 2.5}" y="${ry + 3.5}" width="${rw}" height="${rh}" rx="12" fill="${isBW ? '#CBD5E1' : 'rgba(90,107,156,0.30)'}"/>
                    <rect class="tile-rect" x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="12" fill="${fill}" stroke="${tileStroke}" stroke-width="${tileStrokeW}"/>
                    <line x1="${rx + 12}" y1="${ry + 2.5}" x2="${rx + rw - 12}" y2="${ry + 2.5}" stroke="rgba(255,255,255,0.65)" stroke-width="2" stroke-linecap="round"/>
                    <rect x="${rx + 8}" y="${ry + 8}" width="24" height="17" rx="7" fill="rgba(90,107,156,0.30)"/>
                    <rect x="${rx + 6}" y="${ry + 6}" width="24" height="17" rx="7" fill="${badgeBg}" stroke="#FFFFFF" stroke-width="2"/>
                    <rect x="${rx + 5.4}" y="${ry + 5.4}" width="25.2" height="18.2" rx="7.6" fill="none" stroke="${outlineCol}" stroke-width="1.2"/>
                    <text x="${rx + 18}" y="${ry + 18}" text-anchor="middle" font-family="Montserrat, sans-serif" font-weight="700" font-size="10.5" fill="${badgeText}">${num}</text>
                    ${topRightBadges}
                </g>
            `;
            labelsSVG += `<g pointer-events="none">${contentSVG}</g>`;

            if (state.showPathArrows && num < N) {
                arrowsSVG += buildPathArrowSVG(num, N, cols, rows, cellW, cellH, padX, padY);
            }
        }

        let linksSVG = '';
        state.links.forEach((link, idx) => {
            const p1 = getTileCenter(link.from, cols, rows, cellW, cellH, padX, padY);
            const p2 = getTileCenter(link.to, cols, rows, cellW, cellH, padX, padY);
            if (link.type === 'ladder') {
                linksSVG += buildLadderSVG(p1.x, p1.y, p2.x, p2.y, idx, isBW);
            } else {
                linksSVG += buildChuteSVG(p1.x, p1.y, p2.x, p2.y, idx, link.variant, isBW);
            }
        });

        let pulseSVG = '';
        if (!forPrint && state.lastSelectedTile >= 1 && state.lastSelectedTile <= N && !state.editLinksMode) {
            const hc = getTileCoords(state.lastSelectedTile, cols, rows);
            const hx = padX + hc.col * cellW;
            const hy = padY + hc.row * cellH;
            pulseSVG = `<rect x="${hx + 4.5}" y="${hy + 4.5}" width="${cellW - 9}" height="${cellH - 9}" rx="12" fill="none" stroke="${ISO.sky}" stroke-width="3.2" pointer-events="none"/>`;
        }

        let tokensSVG = '';
        if (!forPrint) {
            const pCount = state.players.length;
            state.players.forEach((p, idx) => {
                const center = getTileCenter(p.pos, cols, rows, cellW, cellH, padX, padY);
                const off = getTokenOffset(idx, pCount);
                const isTurn = idx === state.currentTurn && !state.winner;
                const tx = center.x + off.dx;
                const ty = center.y + off.dy;
                tokensSVG += `
                    <g class="token-group" data-player-id="${p.id}" transform="translate(${tx.toFixed(1)} ${ty.toFixed(1)})">
                        ${isTurn ? `<circle class="turn-halo" cx="0" cy="0" r="21.5" fill="none" stroke="${p.color}" stroke-width="3" stroke-dasharray="5 4" opacity="0.95"/>` : ''}
                        <circle cx="3" cy="4" r="15.5" fill="${ISO.shadow}" opacity="0.55"/>
                        <circle cx="0" cy="0" r="15" fill="${p.color}" stroke="#FFFFFF" stroke-width="3"/>
                        <circle cx="0" cy="0" r="16.2" fill="none" stroke="${outlineCol}" stroke-width="1.35"/>
                        <text x="0" y="4" text-anchor="middle" font-family="Montserrat, sans-serif" font-weight="700" font-size="11" fill="#FFFFFF">${escapeXml(p.label)}</text>
                    </g>
                `;
            });
        }

        const tileGradDefs = gradList.map(([c1, c2], i) => `
            <linearGradient id="iso-tile-${i}" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="${c1}"/>
                <stop offset="100%" stop-color="${c2}"/>
            </linearGradient>
        `).join('');

        const linkGradDefs = ISO_LINK_GRADS.map(([c1, c2], i) => `
            <linearGradient id="iso-link-${i}" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="${c1}"/>
                <stop offset="100%" stop-color="${c2}"/>
            </linearGradient>
        `).join('');

        return `
            <svg viewBox="0 0 ${svgW} ${svgH}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Slides and Ladders board with ${N} tiles" xmlns="http://www.w3.org/2000/svg" class="${state.editLinksMode && !forPrint ? 'edit-mode' : ''}">
                <defs>
                    ${tileGradDefs}
                    ${linkGradDefs}
                    <linearGradient id="iso-start" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="${ISO.teal}"/>
                        <stop offset="100%" stop-color="${ISO.sky}"/>
                    </linearGradient>
                    <linearGradient id="iso-finish" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="${ISO.pink}"/>
                        <stop offset="100%" stop-color="${ISO.yellow}"/>
                    </linearGradient>
                    <linearGradient id="iso-ladder-rail" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stop-color="${ISO.sky}"/>
                        <stop offset="100%" stop-color="${ISO.teal}"/>
                    </linearGradient>
                    <linearGradient id="iso-ladder-rung" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stop-color="${ISO.yellow}"/>
                        <stop offset="100%" stop-color="${ISO.coral}"/>
                    </linearGradient>
                </defs>
                <rect x="0" y="0" width="${svgW}" height="${svgH}" rx="18" fill="${ISO.bg}"/>
                <rect x="${padX - 4}" y="${padY - 2}" width="${boardW + 14}" height="${boardH + 14}" rx="18" fill="${isBW ? '#CBD5E1' : ISO.shadow}" opacity="${isBW ? '0.45' : '0.34'}"/>
                <rect x="${padX - 7}" y="${padY - 7}" width="${boardW + 14}" height="${boardH + 14}" rx="18" fill="#FFFFFF" stroke="${outlineCol}" stroke-width="1.8"/>
                <g id="tiles-layer">${tilesSVG}</g>
                <g id="arrows-layer" pointer-events="none">${arrowsSVG}</g>
                <g id="links-layer" opacity="0.97">${linksSVG}</g>
                <g id="labels-layer">${labelsSVG}</g>
                <g id="pulse-layer">${pulseSVG}</g>
                <g id="tokens-layer">${tokensSVG}</g>
            </svg>
        `;
    }

    // ============================
    // KONVA.JS BOARD RENDERER (ON-SCREEN)
    // ============================
    class KonvaBoardRenderer {
        constructor(containerId) {
            this.container = document.getElementById(containerId);
            this.stage = null;
            this.layers = {};
            this.tokenGroups = new Map();
            this.baseW = 0;
            this.baseH = 0;
            this.currentScale = 1;
            this._fitRafId = null;
        }

        init(baseW, baseH) {
            if (this.stage) this.stage.destroy();
            this.container.innerHTML = '';
            this.baseW = baseW;
            this.baseH = baseH;

            this.stage = new Konva.Stage({
                container: this.container,
                width: baseW,
                height: baseH
            });

            this.layers = {
                bg: new Konva.Layer(),
                tiles: new Konva.Layer(),
                links: new Konva.Layer(),
                tokens: new Konva.Layer()
            };

            Object.values(this.layers).forEach(layer => this.stage.add(layer));
        }

        fitToViewport() {
            if (!this.stage || !this.baseW || !this.baseH) return;
            if (!this.container || this.container.clientWidth < 50) return;
            const availW = Math.max(220, this.container.clientWidth - 24);
            const availH = Math.max(180, this.container.clientHeight - 88);
            const fitScale = Math.min(availW / this.baseW, availH / this.baseH, 1.35);
            const finalScale = Math.max(0.25, fitScale * state.zoom);
            this.currentScale = finalScale;

            this.stage.width(Math.round(this.baseW * finalScale));
            this.stage.height(Math.round(this.baseH * finalScale));
            this.stage.scale({ x: finalScale, y: finalScale });
            this.stage.batchDraw();
        }

        scheduleFitToViewport() {
            if (this._fitRafId !== null) return;
            this._fitRafId = requestAnimationFrame(() => {
                this._fitRafId = null;
                this.fitToViewport();
            });
        }

        render({ showTokens = true, showAnswers = state.showAnswers, forceBW = false } = {}) {
            const m = getBoardMetrics();
            const { cols, rows, cellW, cellH, padX, padY, boardW, boardH, svgW, svgH } = m;
            const N = state.totalTiles;
            const isBW = forceBW || state.colorTheme === 'bw';

            if (!this.stage || this.baseW !== svgW || this.baseH !== svgH) {
                this.init(svgW, svgH);
            }

            Object.values(this.layers).forEach(l => {
                l.clearCache();
                l.destroyChildren();
            });
            this.tokenGroups.clear();

            // 1. ENVIRONMENT BACKGROUND LAYER
            this._renderEnvironment(padX, padY, boardW, boardH, isBW);

            // 2. TILES LAYER
            const linkFromMap = new Map(state.links.map(l => [l.from, l]));
            for (let num = 1; num <= N; num++) {
                const { col, row } = getTileCoords(num, cols, rows);
                const x = padX + col * cellW;
                const y = padY + row * cellH;
                this._renderTile(num, x, y, cellW, cellH, linkFromMap.get(num), isBW, showAnswers);
            }

            // 3. PATH ARROWS
            if (state.showPathArrows) {
                for (let num = 1; num < N; num++) {
                    this._renderPathConnector(num, N, cols, rows, cellW, cellH, padX, padY, isBW);
                }
            }

            // 4. ILLUSTRATED LADDERS, SNAKES & SLIDES LAYER
            let snakeCounter = 0;
            state.links.forEach((link, idx) => {
                const p1 = getTileCenter(link.from, cols, rows, cellW, cellH, padX, padY);
                const p2 = getTileCenter(link.to, cols, rows, cellW, cellH, padX, padY);
                if (link.type === 'ladder') {
                    this._renderIllustratedLadder(p1, p2, idx, isBW);
                } else if (link.variant === 'snake') {
                    this._renderIllustratedSnake(p1, p2, idx, snakeCounter++, isBW);
                } else {
                    this._renderIllustratedSlide(p1, p2, idx, isBW);
                }
            });

            // 5. TOKENS LAYER
            if (showTokens) {
                state.players.forEach((player, idx) => {
                    const center = getTileCenter(player.pos, cols, rows, cellW, cellH, padX, padY);
                    const off = getTokenOffset(idx, state.players.length);
                    const isTurn = idx === state.currentTurn && !state.winner;
                    this._renderToken(player, center.x + off.dx, center.y + off.dy, isTurn);
                });
            }

            this.fitToViewport();
        }

        // -----------------------------------------------------
        // A. BOARD ENVIRONMENTS (Playful Isometric Vector + Thin Outlines)
        // -----------------------------------------------------
        _renderEnvironment(padX, padY, boardW, boardH, isBW) {
            const stageW = this.baseW || (boardW + padX * 2);
            const stageH = this.baseH || (boardH + padY * 2);
            const outlineCol = isBW ? '#475569' : ISO.shadow;

            // Warm Cream clean background
            this.layers.bg.add(new Konva.Rect({
                x: 0,
                y: 0,
                width: stageW,
                height: stageH,
                cornerRadius: 18,
                fill: isBW ? '#FFFFFF' : ISO.bg,
                listening: false
            }));

            // Solid Slate Shadow Blue offset drop shadow beneath board tray (no blur!)
            this.layers.bg.add(new Konva.Rect({
                x: padX - 2,
                y: padY,
                width: boardW + 14,
                height: boardH + 14,
                cornerRadius: 18,
                fill: isBW ? '#CBD5E1' : ISO.shadow,
                opacity: isBW ? 0.45 : 0.36,
                listening: false
            }));

            // Framed board tray with thin crisp Slate Shadow Blue outline
            const bgTrayTints = {
                grass: ['#EEFAF6', '#FFFFFF'],
                road: ['#ECF5FC', '#FFFFFF'],
                wood: ['#FFF7E8', '#FFFFFF'],
                paper: ['#FFFFFF', '#FFFFFF']
            };
            const [t1, t2] = isBW ? ['#FFFFFF', '#FFFFFF'] : (bgTrayTints[state.boardBackground] || bgTrayTints.grass);
            this.layers.bg.add(new Konva.Rect({
                x: padX - 7,
                y: padY - 7,
                width: boardW + 14,
                height: boardH + 14,
                cornerRadius: 18,
                fillLinearGradientStartPoint: { x: 0, y: 0 },
                fillLinearGradientEndPoint: { x: boardW + 14, y: boardH + 14 },
                fillLinearGradientColorStops: [0, t1, 1, t2],
                stroke: outlineCol,
                strokeWidth: 1.8,
                listening: false
            }));

            // Subtle corner rivets / decorative dots on the tray frame
            if (!isBW && state.boardBackground !== 'paper') {
                const dotCol = state.boardBackground === 'grass' ? ISO.teal
                    : (state.boardBackground === 'road' ? ISO.sky : ISO.yellow);
                [
                    [padX - 1, padY - 1],
                    [padX + boardW + 1, padY - 1],
                    [padX - 1, padY + boardH + 1],
                    [padX + boardW + 1, padY + boardH + 1]
                ].forEach(([cx, cy]) => {
                    this.layers.bg.add(new Konva.Circle({
                        x: cx, y: cy, radius: 2.2,
                        fill: dotCol, stroke: outlineCol, strokeWidth: 0.9,
                        listening: false
                    }));
                });
            }
        }

        // -----------------------------------------------------
        // B. CANDY-GRADIENT ISOMETRIC TILES + THIN OUTLINES
        // -----------------------------------------------------
        _renderTile(num, x, y, cellW, cellH, link, isBW, showAnswers) {
            const N = state.totalTiles;
            const outlineCol = isBW ? '#475569' : ISO.shadow;
            const gradList = isBW ? ISO_TILE_GRADS.bw : (ISO_TILE_GRADS[state.colorTheme] || ISO_TILE_GRADS.vibrant);
            let [c1, c2] = gradList[(num - 1) % gradList.length];
            if (num === 1) [c1, c2] = isBW ? ['#E2E8F0', '#E2E8F0'] : [ISO.teal, ISO.sky];
            if (num === N) [c1, c2] = isBW ? ['#E2E8F0', '#E2E8F0'] : [ISO.pink, ISO.yellow];

            const inset = 4.5;
            const rx = x + inset;
            const ry = y + inset;
            const rw = cellW - inset * 2;
            const rh = cellH - inset * 2;

            const isSelectedStart = state.editLinksMode && state.editLinkStart === num;
            const isLastSelected = !state.editLinksMode && state.lastSelectedTile === num;
            const isEnd = num === 1 || num === N;

            const tileStroke = isSelectedStart ? ISO.pink
                : (isLastSelected ? ISO.sky : (isEnd ? outlineCol : (isBW ? '#64748B' : 'rgba(90,107,156,0.52)')));
            const tileStrokeW = isSelectedStart ? 3.5 : (isLastSelected ? 3 : (isEnd ? 1.8 : 1.4));

            const group = new Konva.Group({ x: rx, y: ry });

            // Solid muted Slate Shadow Blue offset shadow (zero blur!)
            group.add(new Konva.Rect({
                x: 2.5,
                y: 3.5,
                width: rw,
                height: rh,
                cornerRadius: 12,
                fill: isBW ? '#CBD5E1' : 'rgba(90, 107, 156, 0.30)',
                listening: false
            }));

            // Main gradient tile slab with thin Slate Shadow Blue outline
            const rect = new Konva.Rect({
                width: rw,
                height: rh,
                cornerRadius: 12,
                fillLinearGradientStartPoint: { x: 0, y: 0 },
                fillLinearGradientEndPoint: { x: rw, y: rh },
                fillLinearGradientColorStops: [0, c1, 1, c2],
                stroke: tileStroke,
                strokeWidth: tileStrokeW
            });
            group.add(rect);

            // Soft top sheen highlight (cheerful even lighting)
            if (!isBW) {
                group.add(new Konva.Line({
                    points: [12, 2.5, rw - 12, 2.5],
                    stroke: 'rgba(255, 255, 255, 0.68)',
                    strokeWidth: 2,
                    lineCap: 'round',
                    listening: false
                }));
            }

            // Number Badge (Top Left — rounded square with white border + thin outer hairline + offset shadow)
            const badgeTextCol = num === 1
                ? (isBW ? '#334155' : ISO.teal)
                : (num === N ? (isBW ? '#334155' : ISO.pink) : ISO.shadow);

            group.add(new Konva.Rect({
                x: 8, y: 8, width: 24, height: 17, cornerRadius: 7,
                fill: 'rgba(90, 107, 156, 0.30)',
                listening: false
            }));
            group.add(new Konva.Rect({
                x: 6, y: 6, width: 24, height: 17, cornerRadius: 7,
                fill: '#FFFFFF',
                stroke: '#FFFFFF', strokeWidth: 2,
                listening: false
            }));
            group.add(new Konva.Rect({
                x: 5.4, y: 5.4, width: 25.2, height: 18.2, cornerRadius: 7.6,
                fill: 'transparent',
                stroke: outlineCol, strokeWidth: 1.2,
                listening: false
            }));
            group.add(new Konva.Text({
                x: 6, y: 9.2, width: 24, align: 'center',
                text: String(num),
                fontFamily: 'Montserrat, sans-serif', fontStyle: 'bold', fontSize: 10.2,
                fill: badgeTextCol,
                listening: false
            }));

            // Link / Bonus Badge (Top Right — framed signage badge)
            const special = getEffectiveSpecial(num);
            if (link) {
                const isLadder = link.type === 'ladder';
                group.add(new Konva.Rect({
                    x: rw - 38, y: 8, width: 34, height: 17, cornerRadius: 7,
                    fill: 'rgba(90, 107, 156, 0.34)',
                    listening: false
                }));
                group.add(new Konva.Rect({
                    x: rw - 40, y: 6, width: 34, height: 17, cornerRadius: 7,
                    fill: isLadder ? (isBW ? '#FFFFFF' : ISO.teal) : (isBW ? '#E2E8F0' : ISO.pink),
                    stroke: '#FFFFFF', strokeWidth: 2.2,
                    listening: false
                }));
                group.add(new Konva.Rect({
                    x: rw - 40.6, y: 5.4, width: 35.2, height: 18.2, cornerRadius: 7.6,
                    fill: 'transparent',
                    stroke: outlineCol, strokeWidth: 1.2,
                    listening: false
                }));
                group.add(new Konva.Text({
                    x: rw - 40, y: 9.5, width: 34, align: 'center',
                    text: `${isLadder ? '▲' : '▼'}${link.to}`,
                    fontFamily: 'Montserrat, sans-serif', fontStyle: 'bold', fontSize: 9.2,
                    fill: isBW ? '#334155' : '#FFFFFF',
                    listening: false
                }));
            } else if (special && BONUS_TYPES[special]) {
                const meta = BONUS_TYPES[special];
                const bw = meta.badge.length > 7 ? 62 : 52;
                group.add(new Konva.Rect({
                    x: rw - bw - 4, y: 8, width: bw, height: 17, cornerRadius: 7,
                    fill: 'rgba(90, 107, 156, 0.34)',
                    listening: false
                }));
                group.add(new Konva.Rect({
                    x: rw - bw - 6, y: 6, width: bw, height: 17, cornerRadius: 7,
                    fill: isBW ? '#E2E8F0' : meta.bg,
                    stroke: '#FFFFFF', strokeWidth: 2.2,
                    listening: false
                }));
                group.add(new Konva.Rect({
                    x: rw - bw - 6.6, y: 5.4, width: bw + 1.2, height: 18.2, cornerRadius: 7.6,
                    fill: 'transparent',
                    stroke: outlineCol, strokeWidth: 1.2,
                    listening: false
                }));
                group.add(new Konva.Text({
                    x: rw - bw - 6, y: 10, width: bw, align: 'center',
                    text: meta.badge,
                    fontFamily: 'Montserrat, sans-serif', fontStyle: 'bold', fontSize: 7.8,
                    fill: isBW ? '#334155' : meta.fg,
                    listening: false
                }));
            }

            // Tile Center Content
            const promptObj = (num > 1 && num < N && state.prompts.length > 0)
                ? state.prompts[(num - 2) % state.prompts.length]
                : null;

            if (num === 1) {
                for (let r = 0; r < 2; r++) {
                    for (let c = 0; c < 4; c++) {
                        group.add(new Konva.Rect({
                            x: rw - 32 + c * 6,
                            y: 8 + r * 6,
                            width: 6, height: 6,
                            fill: (r + c) % 2 === 0 ? '#FFFFFF' : (isBW ? '#94A3B8' : 'rgba(90,107,156,0.52)'),
                            opacity: 0.9,
                            listening: false
                        }));
                    }
                }
                group.add(new Konva.Text({
                    x: 4, y: rh / 2 - 11, width: rw - 8, align: 'center',
                    text: 'START',
                    fontFamily: 'Montserrat, sans-serif', fontStyle: 'bold', fontSize: 18,
                    letterSpacing: 1.2,
                    fill: isBW ? '#334155' : '#FFFFFF',
                    listening: false
                }));
                group.add(new Konva.Text({
                    x: 4, y: rh / 2 + 11, width: rw - 8, align: 'center',
                    text: 'ROLL TO BEGIN',
                    fontFamily: 'Montserrat, sans-serif', fontStyle: 'bold', fontSize: 7.5,
                    letterSpacing: 0.9,
                    fill: isBW ? '#64748B' : 'rgba(255,255,255,0.92)',
                    listening: false
                }));
            } else if (num === N) {
                group.add(new Konva.Circle({ x: rw / 2 - 18, y: 24, radius: 2, fill: '#FFFFFF', opacity: 0.85, listening: false }));
                group.add(new Konva.Circle({ x: rw / 2 + 19, y: 27, radius: 1.6, fill: '#FFFFFF', opacity: 0.85, listening: false }));
                group.add(new Konva.Star({
                    x: rw / 2, y: 29, numPoints: 5, innerRadius: 5.5, outerRadius: 12,
                    fill: isBW ? '#FFFFFF' : ISO.yellow, stroke: outlineCol, strokeWidth: 1.3,
                    listening: false
                }));
                group.add(new Konva.Text({
                    x: 4, y: rh / 2 + 1, width: rw - 8, align: 'center',
                    text: 'FINISH',
                    fontFamily: 'Montserrat, sans-serif', fontStyle: 'bold', fontSize: 17.5,
                    letterSpacing: 1.1,
                    fill: isBW ? '#334155' : '#FFFFFF',
                    listening: false
                }));
                group.add(new Konva.Text({
                    x: 4, y: rh / 2 + 21, width: rw - 8, align: 'center',
                    text: 'WINNER',
                    fontFamily: 'Montserrat, sans-serif', fontStyle: 'bold', fontSize: 7.5,
                    letterSpacing: 1.4,
                    fill: isBW ? '#64748B' : 'rgba(255,255,255,0.92)',
                    listening: false
                }));
            } else if (promptObj && promptObj.prompt) {
                const hasAns = Boolean(showAnswers && promptObj.answer);
                group.add(new Konva.Text({
                    x: 8, y: 28, width: rw - 16,
                    height: hasAns ? rh - 52 : rh - 34,
                    align: 'center', verticalAlign: 'middle',
                    text: promptObj.prompt,
                    fontFamily: 'Nunito, sans-serif', fontStyle: '800',
                    fontSize: +((state.cols >= 8 ? 12.2 : (state.cols >= 7 ? 13.2 : 14.2)) * (Number(state.textScale) || 1)).toFixed(1),
                    lineHeight: 1.15,
                    fill: isBW ? '#334155' : '#3B4A73',
                    stroke: 'rgba(255,255,255,0.92)',
                    strokeWidth: 3.5,
                    fillAfterStrokeEnabled: true,
                    ellipsis: true,
                    listening: false
                }));

                if (hasAns) {
                    group.add(new Konva.Rect({
                        x: 8, y: rh - 22, width: rw - 16, height: 17, cornerRadius: 8.5,
                        fill: isBW ? '#334155' : ISO.shadow,
                        listening: false
                    }));
                    group.add(new Konva.Text({
                        x: 10, y: rh - 18.5, width: rw - 20, align: 'center',
                        text: promptObj.answer,
                        fontFamily: 'JetBrains Mono, monospace', fontStyle: 'bold', fontSize: 10,
                        fill: isBW ? '#FFFFFF' : ISO.yellow, ellipsis: true,
                        listening: false
                    }));
                }
            } else {
                group.add(new Konva.Text({
                    x: 0, y: rh / 2 - 15, width: rw, align: 'center',
                    text: String(num),
                    fontFamily: 'Montserrat, sans-serif', fontStyle: 'bold', fontSize: 31,
                    fill: ISO.shadow, opacity: 0.22,
                    listening: false
                }));
            }

            group.on('mouseenter', () => {
                document.body.style.cursor = state.editLinksMode ? 'crosshair' : 'pointer';
                rect.stroke(ISO.sky);
                rect.strokeWidth(3);
                this.layers.tiles.batchDraw();
            });
            group.on('mouseleave', () => {
                document.body.style.cursor = 'default';
                rect.stroke(tileStroke);
                rect.strokeWidth(tileStrokeW);
                this.layers.tiles.batchDraw();
            });
            group.on('click tap', () => {
                handleKonvaTileClick(num);
            });

            this.layers.tiles.add(group);
        }

        _renderPathConnector(num, totalTiles, cols, rows, cellW, cellH, padX, padY, isBW) {
            const c1 = getTileCoords(num, cols, rows);
            const c2 = getTileCoords(num + 1, cols, rows);
            const mx = (padX + c1.col * cellW + padX + c2.col * cellW) / 2 + cellW / 2;
            const my = (padY + c1.row * cellH + padY + c2.row * cellH) / 2 + cellH / 2;
            const outlineCol = isBW ? '#475569' : ISO.shadow;

            let pts = [];
            if (c2.row < c1.row) pts = [mx - 4.5, my + 2.5, mx, my - 3.5, mx + 4.5, my + 2.5];
            else if (c2.col > c1.col) pts = [mx - 2.5, my - 4, mx + 3.5, my, mx - 2.5, my + 4];
            else pts = [mx + 2.5, my - 4, mx - 3.5, my, mx + 2.5, my + 4];

            // Solid Slate Shadow Blue offset shadow + white pill with thin outline
            this.layers.links.add(new Konva.Circle({
                x: mx + 1.8, y: my + 2.2, radius: 8,
                fill: 'rgba(90, 107, 156, 0.34)',
                listening: false
            }));
            this.layers.links.add(new Konva.Circle({
                x: mx, y: my, radius: 8,
                fill: '#FFFFFF',
                stroke: outlineCol, strokeWidth: 1.35,
                listening: false
            }));
            this.layers.links.add(new Konva.Line({
                points: pts, stroke: isBW ? '#475569' : ISO.teal, strokeWidth: 2.2,
                lineCap: 'round', lineJoin: 'round',
                listening: false
            }));
        }

        // -----------------------------------------------------
        // C. POLISHED ISOMETRIC LADDERS (THIN OUTLINES + JOINT CAPS)
        // -----------------------------------------------------
        _renderIllustratedLadder(p1, p2, idx, isBW) {
            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const len = Math.hypot(dx, dy);
            if (len < 16) return;

            const ux = dx / len, uy = dy / len;
            const px = -uy, py = ux;
            const halfW = 14;
            const trim = 18;
            const sx = p1.x + ux * trim, sy = p1.y + uy * trim;
            const ex = p2.x - ux * trim, ey = p2.y - uy * trim;
            const effLen = Math.max(24, len - trim * 2);
            const rungs = Math.max(3, Math.floor(effLen / 24));
            const shadowCol = isBW ? 'rgba(90,107,156,0.22)' : 'rgba(90,107,156,0.34)';
            const outlineCol = isBW ? '#475569' : ISO.shadow;

            const shape = new Konva.Shape({
                sceneFunc: (ctx, konvaShape) => {
                    const drawRail = (side, ox = 0, oy = 0) => {
                        ctx.beginPath();
                        ctx.moveTo(sx + px * halfW * side + ox, sy + py * halfW * side + oy);
                        ctx.lineTo(ex + px * halfW * side + ox, ey + py * halfW * side + oy);
                    };

                    const drawRung = (t, ox = 0, oy = 0) => {
                        const rx = sx + (ex - sx) * t + ox;
                        const ry = sy + (ey - sy) * t + oy;
                        ctx.beginPath();
                        ctx.moveTo(rx + px * (halfW - 0.5), ry + py * (halfW - 0.5));
                        ctx.lineTo(rx - px * (halfW - 0.5), ry - py * (halfW - 0.5));
                    };

                    ctx.lineCap = 'round';
                    ctx.lineJoin = 'round';

                    // 1. Solid Slate Shadow Blue offset drop shadow (zero blur!)
                    ctx.strokeStyle = shadowCol;
                    for (let i = 1; i <= rungs; i++) {
                        drawRung(i / (rungs + 1), 4, 5);
                        ctx.lineWidth = 9;
                        ctx.stroke();
                    }
                    [1, -1].forEach(side => {
                        drawRail(side, 4, 5);
                        ctx.lineWidth = 12;
                        ctx.stroke();
                    });

                    // 2. Thin Outlined Gradient Rungs (Yellow -> Coral)
                    for (let i = 1; i <= rungs; i++) {
                        const t = i / (rungs + 1);
                        const rx = sx + (ex - sx) * t;
                        const ry = sy + (ey - sy) * t;
                        drawRung(t);
                        ctx.strokeStyle = outlineCol;
                        ctx.lineWidth = 10.4;
                        ctx.stroke();

                        if (isBW) {
                            ctx.strokeStyle = '#E2E8F0';
                        } else {
                            const rg = ctx.createLinearGradient(rx + px * halfW, ry + py * halfW, rx - px * halfW, ry - py * halfW);
                            rg.addColorStop(0, ISO.yellow);
                            rg.addColorStop(1, ISO.coral);
                            ctx.strokeStyle = rg;
                        }
                        ctx.lineWidth = 7.4;
                        ctx.stroke();

                        ctx.beginPath();
                        ctx.moveTo(rx + px * (halfW - 2.5) - ux * 1.3, ry + py * (halfW - 2.5) - uy * 1.3);
                        ctx.lineTo(rx - px * (halfW - 2.5) - ux * 1.3, ry - py * (halfW - 2.5) - uy * 1.3);
                        ctx.strokeStyle = 'rgba(255,255,255,0.62)';
                        ctx.lineWidth = 1.8;
                        ctx.stroke();
                    }

                    // 3. Thin Outlined Gradient Side Rails (Sky Blue -> Bright Teal)
                    [1, -1].forEach(side => {
                        drawRail(side);
                        ctx.strokeStyle = outlineCol;
                        ctx.lineWidth = 12.2;
                        ctx.stroke();

                        if (isBW) {
                            ctx.strokeStyle = '#CBD5E1';
                        } else {
                            const g = ctx.createLinearGradient(
                                sx + px * halfW * side, sy + py * halfW * side,
                                ex + px * halfW * side, ey + py * halfW * side
                            );
                            g.addColorStop(0, ISO.sky);
                            g.addColorStop(1, ISO.teal);
                            ctx.strokeStyle = g;
                        }
                        ctx.lineWidth = 9;
                        ctx.stroke();

                        ctx.beginPath();
                        ctx.moveTo(sx + px * (halfW * side - 1.6), sy + py * (halfW * side - 1.6));
                        ctx.lineTo(ex + px * (halfW * side - 1.6), ey + py * (halfW * side - 1.6));
                        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
                        ctx.lineWidth = 2;
                        ctx.stroke();
                    });

                    // 4. Crisp Joint Collars / Pins where rungs meet rails
                    for (let i = 1; i <= rungs; i++) {
                        const t = i / (rungs + 1);
                        const rx = sx + (ex - sx) * t;
                        const ry = sy + (ey - sy) * t;
                        [1, -1].forEach(side => {
                            const jx = rx + px * halfW * side;
                            const jy = ry + py * halfW * side;
                            ctx.beginPath();
                            ctx.arc(jx, jy, 2.6, 0, Math.PI * 2);
                            ctx.fillStyle = '#FFFFFF';
                            ctx.fill();
                            ctx.lineWidth = 1.2;
                            ctx.strokeStyle = outlineCol;
                            ctx.stroke();
                        });
                    }

                    // 5. Double Climb-Up Chevron near base
                    const baseX = sx + ux * 12;
                    const baseY = sy + uy * 12;
                    ctx.beginPath();
                    ctx.moveTo(baseX + px * 5.2 - ux * 3.5, baseY + py * 5.2 - uy * 3.5);
                    ctx.lineTo(baseX + ux * 4.5, baseY + uy * 4.5);
                    ctx.lineTo(baseX - px * 5.2 - ux * 3.5, baseY - py * 5.2 - uy * 3.5);
                    ctx.strokeStyle = hexToRgba(outlineCol, 0.45);
                    ctx.lineWidth = 4;
                    ctx.stroke();
                    ctx.strokeStyle = '#FFFFFF';
                    ctx.lineWidth = 2.2;
                    ctx.stroke();

                    const baseX2 = baseX - ux * 6.5;
                    const baseY2 = baseY - uy * 6.5;
                    ctx.beginPath();
                    ctx.moveTo(baseX2 + px * 4.5 - ux * 3, baseY2 + py * 4.5 - uy * 3);
                    ctx.lineTo(baseX2 + ux * 3.8, baseY2 + uy * 3.8);
                    ctx.lineTo(baseX2 - px * 4.5 - ux * 3, baseY2 - py * 4.5 - uy * 3);
                    ctx.strokeStyle = 'rgba(255,255,255,0.82)';
                    ctx.lineWidth = 1.8;
                    ctx.stroke();

                    ctx.fillStrokeShape(konvaShape);
                },
                hitFunc: (ctx, konvaShape) => {
                    ctx.beginPath();
                    ctx.moveTo(sx, sy);
                    ctx.lineTo(ex, ey);
                    ctx.lineWidth = 36;
                    ctx.strokeShape(konvaShape);
                },
                listening: state.editLinksMode
            });

            this._bindLinkHoverAndDelete(shape, idx);
            this.layers.links.add(shape);
        }

        // -----------------------------------------------------
        // D1. POLISHED EXPRESSIVE GRADIENT SNAKES (THIN OUTLINES)
        // -----------------------------------------------------
        _renderIllustratedSnake(p1, p2, idx, snakeColorIdx, isBW) {
            const geom = getChuteGeometry(p1.x, p1.y, p2.x, p2.y, idx);
            if (!geom) return;
            const { p0, p1: c1, p2: c2, p3 } = geom;

            const pal = isBW
                ? { body: '#CBD5E1', end: '#CBD5E1', cheek: '#94A3B8' }
                : SNAKE_PALETTES[snakeColorIdx % SNAKE_PALETTES.length];
            const shadowCol = isBW ? 'rgba(90,107,156,0.22)' : 'rgba(90,107,156,0.34)';
            const outlineCol = isBW ? '#475569' : ISO.shadow;

            const steps = 40;
            const spine = [];
            const leftHull = [];
            const rightHull = [];

            for (let i = 0; i <= steps; i++) {
                const t = i / steps;
                const pt = cubicBezierPoint(p0, c1, c2, p3, t);
                const tan = cubicBezierTangent(p0, c1, c2, p3, t);
                const mag = Math.hypot(tan.x, tan.y) || 1;
                const nx = -tan.y / mag;
                const ny = tan.x / mag;

                let radius = 11.2 * (1 - t * 0.82);
                if (t < 0.14) radius *= (0.82 + (t / 0.14) * 0.18);
                else if (t < 0.42) radius *= 1.06;

                spine.push({ x: pt.x, y: pt.y, nx, ny, radius, t, angle: Math.atan2(tan.y, tan.x) });
                leftHull.push({ x: pt.x + nx * radius, y: pt.y + ny * radius });
                rightHull.unshift({ x: pt.x - nx * radius, y: pt.y - ny * radius });
            }

            const hullPoints = leftHull.concat(rightHull);
            const headTan = cubicBezierTangent(p0, c1, c2, p3, 0);
            const headAngle = Math.atan2(headTan.y, headTan.x) - Math.PI / 2;

            const shape = new Konva.Shape({
                sceneFunc: (ctx, konvaShape) => {
                    const traceHull = (ox = 0, oy = 0) => {
                        ctx.beginPath();
                        hullPoints.forEach((pt, i) => {
                            if (i === 0) ctx.moveTo(pt.x + ox, pt.y + oy);
                            else ctx.lineTo(pt.x + ox, pt.y + oy);
                        });
                        ctx.closePath();
                    };

                    // 1. Solid Slate Shadow Blue offset shadow (zero blur!)
                    traceHull(4, 5);
                    ctx.fillStyle = shadowCol;
                    ctx.fill();

                    // 2. Candy Gradient Body Fill + Oval Dorsal Markings + Gloss Sheen
                    ctx.save();
                    traceHull();
                    if (isBW) {
                        ctx.fillStyle = '#CBD5E1';
                    } else {
                        const g = ctx.createLinearGradient(p0.x, p0.y, p3.x, p3.y);
                        g.addColorStop(0, pal.body);
                        g.addColorStop(1, pal.end);
                        ctx.fillStyle = g;
                    }
                    ctx.fill();
                    ctx.clip();

                    for (let i = 4; i < spine.length - 5; i += 4) {
                        const s = spine[i];
                        ctx.beginPath();
                        ctx.ellipse(s.x, s.y, Math.max(2, s.radius * 0.48), Math.max(1.5, s.radius * 0.34), s.angle, 0, Math.PI * 2);
                        ctx.fillStyle = 'rgba(255,255,255,0.68)';
                        ctx.fill();
                    }

                    ctx.beginPath();
                    spine.forEach((s, i) => {
                        const hx = s.x + s.nx * (s.radius * 0.42);
                        const hy = s.y + s.ny * (s.radius * 0.42);
                        if (i === 0) ctx.moveTo(hx, hy);
                        else ctx.lineTo(hx, hy);
                    });
                    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
                    ctx.lineWidth = 2.4;
                    ctx.lineCap = 'round';
                    ctx.stroke();
                    ctx.restore();

                    // 3. Crisp Thin Slate Shadow Blue Body Contour
                    traceHull();
                    ctx.lineWidth = 1.8;
                    ctx.lineJoin = 'round';
                    ctx.strokeStyle = outlineCol;
                    ctx.stroke();

                    // 4. Expressive Capsule Head (thin outline + inner white rim)
                    ctx.save();
                    ctx.translate(p0.x, p0.y);
                    ctx.rotate(headAngle);

                    // Forked pink tongue
                    ctx.beginPath();
                    ctx.moveTo(0, -12);
                    ctx.quadraticCurveTo(2, -18, 0, -22.5);
                    ctx.lineTo(-4.2, -27);
                    ctx.moveTo(0, -22.5);
                    ctx.lineTo(4.2, -27);
                    ctx.strokeStyle = isBW ? '#475569' : ISO.pink;
                    ctx.lineWidth = 2.4;
                    ctx.lineCap = 'round';
                    ctx.stroke();

                    // Offset shadow
                    ctx.beginPath();
                    ctx.roundRect(-9.5, -9.5, 24, 26, 12);
                    ctx.fillStyle = shadowCol;
                    ctx.fill();

                    // Capsule head with thin Slate Shadow Blue outline
                    ctx.beginPath();
                    ctx.roundRect(-12, -13, 24, 26, 12);
                    ctx.fillStyle = pal.body;
                    ctx.fill();
                    ctx.lineWidth = 1.8;
                    ctx.strokeStyle = outlineCol;
                    ctx.stroke();

                    // Subtle inner white rim highlight
                    ctx.beginPath();
                    ctx.roundRect(-10.5, -11.5, 21, 23, 10.5);
                    ctx.lineWidth = 1.8;
                    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
                    ctx.stroke();

                    // Soft cheek dots
                    if (!isBW) {
                        [-6.8, 6.8].forEach(cx => {
                            ctx.beginPath();
                            ctx.arc(cx, 3.8, 2.7, 0, Math.PI * 2);
                            ctx.fillStyle = pal.cheek;
                            ctx.fill();
                        });
                    }

                    // Tiny nostrils
                    [-2.4, 2.4].forEach(nx => {
                        ctx.beginPath();
                        ctx.arc(nx, -9, 1, 0, Math.PI * 2);
                        ctx.fillStyle = hexToRgba(outlineCol, 0.65);
                        ctx.fill();
                    });

                    // Friendly eyes + sparkle dot
                    [-4.3, 4.3].forEach(ex => {
                        ctx.beginPath();
                        ctx.arc(ex, -3.2, 3.6, 0, Math.PI * 2);
                        ctx.fillStyle = '#FFFFFF';
                        ctx.fill();
                        ctx.lineWidth = 1.1;
                        ctx.strokeStyle = outlineCol;
                        ctx.stroke();

                        ctx.beginPath();
                        ctx.arc(ex, -3.9, 1.7, 0, Math.PI * 2);
                        ctx.fillStyle = outlineCol;
                        ctx.fill();

                        ctx.beginPath();
                        ctx.arc(ex - 0.7, -4.6, 0.7, 0, Math.PI * 2);
                        ctx.fillStyle = '#FFFFFF';
                        ctx.fill();
                    });

                    ctx.restore();
                    ctx.fillStrokeShape(konvaShape);
                },
                hitFunc: (ctx, konvaShape) => {
                    ctx.beginPath();
                    ctx.moveTo(p0.x, p0.y);
                    ctx.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, p3.x, p3.y);
                    ctx.lineWidth = 34;
                    ctx.strokeShape(konvaShape);
                },
                listening: state.editLinksMode
            });

            this._bindLinkHoverAndDelete(shape, idx);
            this.layers.links.add(shape);
        }

        // -----------------------------------------------------
        // D2. POLISHED PLAYGROUND RIBBON SLIDES (THIN OUTLINES + CHEVRONS)
        // -----------------------------------------------------
        _renderIllustratedSlide(p1, p2, idx, isBW) {
            const geom = getChuteGeometry(p1.x, p1.y, p2.x, p2.y, idx);
            if (!geom) return;
            const { p0, p1: c1, p2: c2, p3 } = geom;

            const [colA, colB] = ISO_LINK_GRADS[idx % ISO_LINK_GRADS.length];
            const shadowCol = isBW ? 'rgba(90,107,156,0.22)' : 'rgba(90,107,156,0.34)';
            const outlineCol = isBW ? '#475569' : ISO.shadow;

            const shape = new Konva.Shape({
                sceneFunc: (ctx, konvaShape) => {
                    const traceCurve = (ox = 0, oy = 0) => {
                        ctx.beginPath();
                        ctx.moveTo(p0.x + ox, p0.y + oy);
                        ctx.bezierCurveTo(c1.x + ox, c1.y + oy, c2.x + ox, c2.y + oy, p3.x + ox, p3.y + oy);
                    };

                    ctx.lineCap = 'round';

                    // Solid Slate Shadow Blue offset shadow (zero blur!)
                    traceCurve(4, 5);
                    ctx.strokeStyle = shadowCol;
                    ctx.lineWidth = 25;
                    ctx.stroke();

                    // Thin Slate Shadow Blue outer contour
                    traceCurve();
                    ctx.strokeStyle = outlineCol;
                    ctx.lineWidth = 25.6;
                    ctx.stroke();

                    // Smooth candy gradient outer rails
                    traceCurve();
                    if (isBW) {
                        ctx.strokeStyle = '#CBD5E1';
                    } else {
                        const g = ctx.createLinearGradient(p0.x, p0.y, p3.x, p3.y);
                        g.addColorStop(0, colA);
                        g.addColorStop(1, colB);
                        ctx.strokeStyle = g;
                    }
                    ctx.lineWidth = 22.4;
                    ctx.stroke();

                    // Subtle recessed rail bevel
                    traceCurve();
                    ctx.strokeStyle = hexToRgba(outlineCol, 0.22);
                    ctx.lineWidth = 13.2;
                    ctx.stroke();

                    // Glossy white inner chute bed
                    traceCurve();
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
                    ctx.lineWidth = 11;
                    ctx.stroke();

                    // Subtle dashed speed line
                    ctx.save();
                    traceCurve();
                    ctx.setLineDash([5, 12]);
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
                    ctx.lineWidth = 2;
                    ctx.stroke();
                    ctx.restore();

                    // Direction chevrons along the slide
                    [0.24, 0.5, 0.76].forEach(t => {
                        const pt = cubicBezierPoint(p0, c1, c2, p3, t);
                        const tan = cubicBezierTangent(p0, c1, c2, p3, t);
                        const ang = Math.atan2(tan.y, tan.x);
                        ctx.save();
                        ctx.translate(pt.x, pt.y);
                        ctx.rotate(ang);
                        ctx.beginPath();
                        ctx.moveTo(-3, -4);
                        ctx.lineTo(2.5, 0);
                        ctx.lineTo(-3, 4);
                        ctx.strokeStyle = hexToRgba(outlineCol, 0.58);
                        ctx.lineWidth = 1.8;
                        ctx.lineCap = 'round';
                        ctx.lineJoin = 'round';
                        ctx.stroke();
                        ctx.restore();
                    });

                    // Polished entry cap
                    ctx.beginPath();
                    ctx.arc(p0.x, p0.y, 9, 0, Math.PI * 2);
                    ctx.fillStyle = isBW ? '#94A3B8' : colA;
                    ctx.fill();
                    ctx.lineWidth = 1.8;
                    ctx.strokeStyle = outlineCol;
                    ctx.stroke();

                    ctx.beginPath();
                    ctx.arc(p0.x, p0.y, 5.8, 0, Math.PI * 2);
                    ctx.lineWidth = 2;
                    ctx.strokeStyle = '#FFFFFF';
                    ctx.stroke();

                    // Polished exit landing pad
                    ctx.beginPath();
                    ctx.arc(p3.x, p3.y, 7, 0, Math.PI * 2);
                    ctx.fillStyle = '#FFFFFF';
                    ctx.fill();
                    ctx.lineWidth = 1.7;
                    ctx.strokeStyle = outlineCol;
                    ctx.stroke();

                    ctx.beginPath();
                    ctx.arc(p3.x, p3.y, 3.4, 0, Math.PI * 2);
                    ctx.fillStyle = isBW ? '#CBD5E1' : colB;
                    ctx.fill();

                    ctx.fillStrokeShape(konvaShape);
                },
                hitFunc: (ctx, konvaShape) => {
                    ctx.beginPath();
                    ctx.moveTo(p0.x, p0.y);
                    ctx.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, p3.x, p3.y);
                    ctx.lineWidth = 32;
                    ctx.strokeShape(konvaShape);
                },
                listening: state.editLinksMode
            });

            this._bindLinkHoverAndDelete(shape, idx);
            this.layers.links.add(shape);
        }

        _bindLinkHoverAndDelete(node, idx) {
            node.on('mouseenter', () => {
                if (!state.editLinksMode) return;
                document.body.style.cursor = 'pointer';
                node.opacity(0.72);
                this.layers.links.batchDraw();
            });
            node.on('mouseleave', () => {
                if (!state.editLinksMode) return;
                document.body.style.cursor = 'crosshair';
                node.opacity(1);
                this.layers.links.batchDraw();
            });
            node.on('click tap', (e) => {
                if (!state.editLinksMode) return;
                e.cancelBubble = true;
                deleteBoardLink(idx);
            });
        }

        _renderToken(player, x, y, isTurn) {
            const group = new Konva.Group({ x, y, listening: false });
            if (isTurn) {
                group.add(new Konva.Circle({
                    radius: 21.5, stroke: player.color, strokeWidth: 3, dash: [5, 4], opacity: 0.95,
                    listening: false
                }));
            }
            // Solid muted Slate Shadow Blue offset drop shadow (zero blur!)
            group.add(new Konva.Circle({
                x: 3, y: 4, radius: 15.5,
                fill: ISO.shadow, opacity: 0.55,
                listening: false
            }));
            // Thick white framed circular token + thin Slate Shadow Blue outer hairline
            group.add(new Konva.Circle({
                radius: 15, fill: player.color, stroke: '#FFFFFF', strokeWidth: 3,
                listening: false
            }));
            group.add(new Konva.Circle({
                radius: 16.2, fill: 'transparent', stroke: ISO.shadow, strokeWidth: 1.35,
                listening: false
            }));
            group.add(new Konva.Text({
                x: -15, y: -5.5, width: 30, align: 'center',
                text: player.label, fontFamily: 'Montserrat, sans-serif', fontStyle: 'bold', fontSize: 11, fill: '#FFFFFF',
                listening: false
            }));
            this.tokenGroups.set(player.id, group);
            this.layers.tokens.add(group);
        }

        setTokenPosition(playerIdx, x, y) {
            const player = state.players[playerIdx];
            const group = player ? this.tokenGroups.get(player.id) : null;
            if (!group) return;
            group.position({ x, y });
            this.layers.tokens.batchDraw();
        }

        exportSnapshotDataURL({ showTokens = false, showAnswers = false, forceBW = false, pixelRatio = 3 } = {}) {
            const canToggleTokens = !(!this.stage || showAnswers !== state.showAnswers || Boolean(forceBW))
                && Boolean(this.layers.tokens && typeof this.layers.tokens.visible === 'function');
            if (canToggleTokens) {
                this.layers.tokens.visible(showTokens);
            } else {
                this.render({ showTokens, showAnswers, forceBW });
            }

            const prevW = this.stage.width();
            const prevH = this.stage.height();
            const prevScale = this.stage.scale();

            this.stage.width(this.baseW);
            this.stage.height(this.baseH);
            this.stage.scale({ x: 1, y: 1 });
            this.stage.draw();

            const dataUrl = this.stage.toDataURL({ pixelRatio });

            this.stage.width(prevW);
            this.stage.height(prevH);
            this.stage.scale(prevScale);
            if (canToggleTokens) {
                this.layers.tokens.visible(true);
                this.stage.batchDraw();
            } else {
                this.render({ showTokens: true, showAnswers: state.showAnswers, forceBW: false });
            }
            return dataUrl;
        }

        animateToken(playerIdx, pointAtT, durationMs) {
            return new Promise((resolve) => {
                const player = state.players[playerIdx];
                const group = player ? this.tokenGroups.get(player.id) : null;
                if (!group) { resolve(); return; }

                const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
                const anim = new Konva.Animation((frame) => {
                    const rawT = Math.min(1, (frame ? frame.time : 0) / Math.max(16, durationMs));
                    const pt = pointAtT(easeInOut(rawT), rawT);
                    group.position({ x: pt.x, y: pt.y });
                    if (rawT >= 1) {
                        anim.stop();
                        resolve();
                    }
                }, this.layers.tokens);
                anim.start();
            });
        }
    }

    const konvaBoard = (typeof Konva !== 'undefined')
        ? new KonvaBoardRenderer('svg-wrapper')
        : null;

    function setBoardRendering(isRendering) {
        const bobber = document.getElementById('board-render-bobber');
        if (!bobber) return;
        bobber.classList.toggle('hidden', !isRendering);
        bobber.classList.toggle('flex', Boolean(isRendering));
    }

    function updateZoomUI() {
        const wrapper = document.getElementById('svg-wrapper');
        const zoomReset = document.getElementById('zoom-reset');
        if (konvaBoard) {
            konvaBoard.fitToViewport();
        } else if (wrapper) {
            wrapper.style.transform = `scale(${state.zoom})`;
        }
        if (zoomReset) zoomReset.textContent = `${Math.round(state.zoom * 100)}%`;
    }

    function renderBoard() {
        const wrapper = document.getElementById('svg-wrapper');
        if (!wrapper) return;

        setBoardRendering(true);
        const zoomReset = document.getElementById('zoom-reset');
        if (konvaBoard) {
            konvaBoard.render({ showTokens: true, showAnswers: state.showAnswers });
        } else {
            wrapper.innerHTML = buildBoardSVG({ forPrint: false, showAnswers: state.showAnswers });
            wrapper.style.transform = `scale(${state.zoom})`;
        }
        if (zoomReset) {
            zoomReset.textContent = `${Math.round(state.zoom * 100)}%`;
        }

        updateBoardStatsUI();
        setBoardRendering(false);
        if (clUiMode === 'quick') {
            preparePrint(clPreviewAsKey);
        }
    }

    function deleteBoardLink(idx) {
        const removed = state.links.splice(idx, 1)[0];
        if (!removed) return;
        playSound('pop');
        const label = removed.type === 'ladder' ? 'Ladder' : (removed.variant === 'snake' ? 'Snake' : 'Slide');
        showToast(`Removed ${label} (#${removed.from} to #${removed.to})`, 'warning');
        renderBoard();
        persistState();
    }

    function handleKonvaTileClick(num) {
        if (clInlineEditMode) {
            inlineEditTilePrompt(num);
            return;
        }
        handleTileClick(num);
    }

    async function inlineEditTilePrompt(num) {
        const inp = document.getElementById('prompt-input');
        if (!inp || !Number.isFinite(num)) return;
        const lines = inp.value.split('\n');
        const idx = Math.max(0, num - 1);
        const cur = lines[idx] || '';
        const next = typeof showInputModal === 'function'
            ? await new Promise((resolve) => {
                let settled = false;
                showInputModal({
                    title: `Edit Square #${num}`,
                    description: 'Update the prompt for this square (use | for answer):',
                    defaultValue: cur,
                    placeholder: 'e.g. go -> went | went',
                    confirmText: 'Save',
                    onConfirm: (val) => { settled = true; resolve(val); },
                    onCancel: () => { if (!settled) resolve(null); }
                });
            })
            : window.prompt(`Square #${num}:`, cur);
        if (next === null || next === undefined) return;
        while (lines.length <= idx) lines.push('');
        lines[idx] = next.trim();
        inp.value = lines.join('\n');
        inp.dispatchEvent(new Event('input'));
        buildBoard({ keepLinks: true, preserveBonus: true });
    }

    function updateBoardStatsUI() {
        const ladderCount = state.links.filter(l => l.type === 'ladder').length;
        const chuteCount = state.links.filter(l => l.type === 'chute').length;
        let bonusCount = 0;
        for (let n = 2; n < state.totalTiles; n++) {
            if (getEffectiveSpecial(n)) bonusCount++;
        }
        document.getElementById('stat-ladders').textContent = ladderCount;
        document.getElementById('stat-chutes').textContent = chuteCount;
        const chutesLabel = document.getElementById('stat-chutes-label');
        if (chutesLabel) {
            chutesLabel.textContent = state.slideStyle === 'snakes'
                ? 'Snakes'
                : (state.slideStyle === 'mixed' ? 'Slides & Snakes' : 'Slides');
        }
        document.getElementById('stat-bonus').textContent = bonusCount;
        document.getElementById('tile-count-badge').textContent = `${state.totalTiles} tiles`;
    }

    function updateTokenPositionImmediate(playerIdx, x, y) {
        const p = state.players[playerIdx];
        if (!p) return;
        if (konvaBoard && konvaBoard.stage) {
            konvaBoard.setTokenPosition(playerIdx, x, y);
            return;
        }
        const g = document.querySelector(`#svg-wrapper svg .token-group[data-player-id="${p.id}"]`);
        if (g) {
            g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
        }
    }

    function animateTokenAlong(playerIdx, pointAtT, durationMs) {
        if (konvaBoard && konvaBoard.stage) {
            return konvaBoard.animateToken(playerIdx, pointAtT, durationMs);
        }
        return new Promise((resolve) => {
            const p = state.players[playerIdx];
            const g = p ? document.querySelector(`#svg-wrapper svg .token-group[data-player-id="${p.id}"]`) : null;
            if (!g) {
                resolve();
                return;
            }
            const start = performance.now();
            const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

            const frame = (now) => {
                const rawT = Math.min(1, (now - start) / Math.max(16, durationMs));
                const t = easeInOut(rawT);
                const pt = pointAtT(t, rawT);
                g.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
                if (rawT < 1) {
                    requestAnimationFrame(frame);
                } else {
                    resolve();
                }
            };
            requestAnimationFrame(frame);
        });
    }

    // ============================
    // TILE INTERACTION & LINK EDITING
    // ============================
    function handleTileClick(num) {
        if (state.isRolling) return;

        if (state.editLinksMode) {
            if (num === 1 || num === state.totalTiles) {
                showToast('Cannot attach a ladder or slide to START or FINISH.', 'warning');
                return;
            }
            if (state.editLinkStart === null) {
                const occupiedAsDest = state.links.some(l => l.to === num);
                if (occupiedAsDest) {
                    showToast(`Square #${num} is already a link landing spot. Pick another start square.`, 'warning');
                    return;
                }
                state.editLinkStart = num;
                playSound('pop');
                document.getElementById('edit-links-hint').textContent = `Start: #${num}. Now click destination square (different from #${num}).`;
                renderBoard();
            } else if (state.editLinkStart === num) {
                state.editLinkStart = null;
                document.getElementById('edit-links-hint').textContent = 'Click START square, then END square (low to high = Ladder, high to low = Slide).';
                renderBoard();
            } else {
                const from = state.editLinkStart;
                const to = num;
                const destIsStartOfAnother = state.links.some(l => l.from === to);
                if (destIsStartOfAnother) {
                    showToast(`Destination #${to} already starts another link — avoid chain loops.`, 'warning');
                    return;
                }
                const type = from < to ? 'ladder' : 'chute';
                state.links = state.links.filter(l => l.from !== from);
                const existingChutes = state.links.filter(l => l.type === 'chute').length;
                let variant = 'ladder';
                if (type === 'chute') {
                    if (state.slideStyle === 'snakes') variant = 'snake';
                    else if (state.slideStyle === 'mixed') variant = (existingChutes % 2 === 0) ? 'chute' : 'snake';
                    else variant = 'chute';
                }
                state.links.push({ from, to, type, variant });
                state.editLinkStart = null;
                playSound(type === 'ladder' ? 'ladder' : 'chute');
                showToast(`Added ${type === 'ladder' ? 'Ladder' : 'Slide'}: #${from} to #${to}`, 'success');
                document.getElementById('edit-links-hint').textContent = 'Click START square, then END square (low to high = Ladder, high to low = Slide).';
                renderBoard();
                persistState();
            }
            return;
        }

        state.lastSelectedTile = num;
        updateActivePromptCard(num);
        openTileInspectModal(num);
    }

    // ============================
    // PROMPT CARD, SPOTLIGHT & TIMER
    // ============================
    function getTilePromptData(num) {
        if (num === 1) return { prompt: 'START — Roll the die to begin your adventure!', answer: '', special: null };
        if (num === state.totalTiles) return { prompt: 'FINISH! You reached the top and won the game!', answer: '', special: null };
        const special = getEffectiveSpecial(num);
        if (state.prompts.length === 0) {
            return {
                prompt: special ? BONUS_TYPES[special].title : `Square #${num} — Classic board space!`,
                answer: '',
                special
            };
        }
        const obj = state.prompts[(num - 2) % state.prompts.length];
        return {
            prompt: obj.prompt || (special ? BONUS_TYPES[special].title : `Square #${num}`),
            answer: obj.answer || '',
            special
        };
    }

    function updateActivePromptCard(num, linkNote = '') {
        const data = getTilePromptData(num);
        document.getElementById('card-tile-label').textContent = `Square #${num}`;
        document.getElementById('card-prompt-text').textContent = data.prompt || `Square #${num}`;

        const badge = document.getElementById('card-link-badge');
        const noteText = linkNote || (data.special ? BONUS_TYPES[data.special].badge : '');
        if (noteText) {
            badge.textContent = noteText;
            badge.classList.remove('bg-green', 'text-on-green', 'bg-pink', 'text-on-pink', 'bg-orange', 'text-on-orange', 'bg-blue', 'text-on-blue', 'hidden');
            if (noteText.includes('Ladder') || noteText.includes('+2')) {
                badge.classList.add('bg-green', 'text-on-green');
            } else if (noteText.includes('ROLL')) {
                badge.classList.add('bg-orange', 'text-on-orange');
            } else if (noteText.includes('REST')) {
                badge.classList.add('bg-blue', 'text-on-blue');
            } else {
                badge.classList.add('bg-pink', 'text-on-pink');
            }
        } else {
            badge.classList.add('hidden');
        }

        const ansRow = document.getElementById('card-answer-row');
        const ansText = document.getElementById('card-answer-text');
        const revBtn = document.getElementById('card-reveal-btn');
        if (data.answer) {
            ansRow.classList.remove('hidden');
            ansRow.classList.add('flex');
            ansText.textContent = `Answer: ${data.answer}`;
            ansText.classList.toggle('hidden', !state.showAnswers);
            revBtn.classList.toggle('hidden', state.showAnswers);
        } else {
            ansRow.classList.add('hidden');
            ansRow.classList.remove('flex');
        }
    }

    function stopSpotlightTimer() {
        clearInterval(modalTimerInterval);
        modalTimerInterval = null;
        modalTimerRunning = false;
        const label = document.getElementById('modal-timer-label');
        if (label) label.textContent = 'Start 15s Timer';
    }

    function resetSpotlightTimer(seconds = 15) {
        stopSpotlightTimer();
        modalTimerRemaining = seconds;
        const disp = document.getElementById('modal-timer-display');
        const bar = document.getElementById('modal-timer-bar');
        if (disp) disp.textContent = `${seconds}s`;
        if (bar) {
            bar.style.width = '100%';
            bar.classList.remove('bg-pink', 'bg-orange');
            bar.classList.add('bg-green');
        }
    }

    function toggleSpotlightTimer() {
        if (modalTimerRunning) {
            stopSpotlightTimer();
            const label = document.getElementById('modal-timer-label');
            if (label) label.textContent = `Resume (${modalTimerRemaining}s)`;
            return;
        }
        if (modalTimerRemaining <= 0) {
            modalTimerRemaining = 15;
        }
        modalTimerRunning = true;
        const label = document.getElementById('modal-timer-label');
        if (label) label.textContent = 'Pause Timer';
        playSound('pop');

        modalTimerInterval = setInterval(() => {
            modalTimerRemaining = Math.max(0, modalTimerRemaining - 1);
            const disp = document.getElementById('modal-timer-display');
            const bar = document.getElementById('modal-timer-bar');
            if (disp) disp.textContent = `${modalTimerRemaining}s`;
            if (bar) {
                const pct = Math.round((modalTimerRemaining / 15) * 100);
                bar.style.width = `${pct}%`;
                bar.classList.remove('bg-green', 'bg-orange', 'bg-pink');
                if (modalTimerRemaining <= 3) bar.classList.add('bg-pink');
                else if (modalTimerRemaining <= 7) bar.classList.add('bg-orange');
                else bar.classList.add('bg-green');
            }
            if (modalTimerRemaining > 0 && modalTimerRemaining <= 3) {
                playSound('tick');
            }
            if (modalTimerRemaining <= 0) {
                stopSpotlightTimer();
                playSound('chute');
                if (label) label.textContent = 'Time Up! Restart';
            }
        }, 1000);
    }

    function configureTileModalCommon(num) {
        const data = getTilePromptData(num);
        modalEditingTile = num;
        resetSpotlightTimer(15);

        document.getElementById('modal-view-pane').classList.remove('hidden');
        document.getElementById('modal-edit-pane').classList.add('hidden');
        document.getElementById('modal-tile-num').textContent = num;
        document.getElementById('modal-tile-title').textContent =
            num === 1 ? 'Start Square' : (num === state.totalTiles ? 'Finish Square' : 'Square Prompt');
        document.getElementById('modal-tile-sub').textContent =
            data.special ? BONUS_TYPES[data.special].title : 'Classroom Spotlight';
        document.getElementById('modal-prompt-text').textContent = data.prompt;

        const editBtn = document.getElementById('modal-edit-tile-btn');
        editBtn.classList.toggle('hidden', num <= 1 || num >= state.totalTiles);

        const ansBox = document.getElementById('modal-answer-box');
        const revBtn = document.getElementById('modal-reveal-btn');
        document.getElementById('modal-answer-val').textContent = data.answer || '';

        if (data.answer) {
            ansBox.classList.toggle('hidden', !state.showAnswers);
            revBtn.classList.toggle('hidden', state.showAnswers);
        } else {
            ansBox.classList.add('hidden');
            revBtn.classList.add('hidden');
        }
    }

    function openTileInspectModal(num) {
        pendingChallenge = null;
        configureTileModalCommon(num);

        const teamPill = document.getElementById('modal-team-pill');
        teamPill.classList.add('hidden');

        const link = state.links.find(l => l.from === num);
        const special = getEffectiveSpecial(num);
        const linkPrev = document.getElementById('modal-link-preview');
        linkPrev.classList.remove('bg-green/20', 'bg-pink/20', 'bg-orange/20', 'text-ink', 'inline-flex');
        if (link) {
            linkPrev.textContent = link.type === 'ladder'
                ? `Ladder on this square: #${link.from} climbs to #${link.to}`
                : `Slide on this square: #${link.from} goes down to #${link.to}`;
            linkPrev.classList.add(link.type === 'ladder' ? 'bg-green/20' : 'bg-pink/20', 'inline-flex');
            linkPrev.classList.remove('hidden');
        } else if (special) {
            linkPrev.textContent = `${BONUS_TYPES[special].badge}: ${BONUS_TYPES[special].desc}`;
            linkPrev.classList.add('bg-orange/20', 'inline-flex');
            linkPrev.classList.remove('hidden');
        } else {
            linkPrev.classList.add('hidden');
        }

        document.getElementById('modal-inspect-actions').classList.remove('hidden');
        document.getElementById('modal-inspect-actions').classList.add('flex');
        const challActions = document.getElementById('modal-challenge-actions');
        challActions.classList.add('hidden');
        challActions.classList.remove('flex');

        openModal('tileModal');
        playSound('pop');
    }

    function openChallengeModal(challengeCtx) {
        pendingChallenge = challengeCtx;
        const { playerIdx, landedTile, linkAfter, specialAfter } = challengeCtx;
        const player = state.players[playerIdx];
        configureTileModalCommon(landedTile);

        const teamPill = document.getElementById('modal-team-pill');
        teamPill.textContent = `${player.name} landed on #${landedTile}`;
        teamPill.style.backgroundColor = player.light;
        teamPill.style.color = '#1e293b';
        teamPill.classList.remove('hidden');

        const linkPrev = document.getElementById('modal-link-preview');
        linkPrev.classList.remove('bg-green/20', 'bg-pink/20', 'bg-orange/20', 'inline-flex');
        const correctBtn = document.getElementById('modal-correct-btn');
        const missBtn = document.getElementById('modal-miss-btn');

        if (linkAfter && linkAfter.type === 'ladder') {
            linkPrev.textContent = `Answer correctly to climb Ladder #${linkAfter.from} to #${linkAfter.to}!`;
            linkPrev.classList.add('bg-green/20', 'inline-flex');
            linkPrev.classList.remove('hidden');
            correctBtn.innerHTML = `<i data-lucide="arrow-up-right" class="w-4 h-4"></i> Climb to #${linkAfter.to}`;
            missBtn.innerHTML = `<i data-lucide="x-circle" class="w-4 h-4"></i> Miss (Step Back)`;
        } else if (linkAfter && linkAfter.type === 'chute') {
            linkPrev.textContent = `Answer correctly to stay safe! Miss & slide down to #${linkAfter.to}!`;
            linkPrev.classList.add('bg-pink/20', 'inline-flex');
            linkPrev.classList.remove('hidden');
            correctBtn.innerHTML = `<i data-lucide="shield-check" class="w-4 h-4"></i> Dodge Slide!`;
            missBtn.innerHTML = `<i data-lucide="trending-down" class="w-4 h-4"></i> Miss (Slide #${linkAfter.to})`;
        } else if (specialAfter) {
            linkPrev.textContent = `${BONUS_TYPES[specialAfter].badge}: ${BONUS_TYPES[specialAfter].desc}`;
            linkPrev.classList.add('bg-orange/20', 'inline-flex');
            linkPrev.classList.remove('hidden');
            correctBtn.innerHTML = `<i data-lucide="check-circle-2" class="w-4 h-4"></i> Correct!`;
            missBtn.innerHTML = `<i data-lucide="x-circle" class="w-4 h-4"></i> Miss (Step Back)`;
        } else {
            linkPrev.classList.add('hidden');
            correctBtn.innerHTML = `<i data-lucide="check-circle-2" class="w-4 h-4"></i> Correct (Stay)`;
            missBtn.innerHTML = `<i data-lucide="x-circle" class="w-4 h-4"></i> Miss (Step Back)`;
        }
        hydrateIcons(correctBtn);
        hydrateIcons(missBtn);

        document.getElementById('modal-inspect-actions').classList.add('hidden');
        document.getElementById('modal-inspect-actions').classList.remove('flex');
        const challActions = document.getElementById('modal-challenge-actions');
        challActions.classList.remove('hidden');
        challActions.classList.add('flex');

        openModal('tileModal');
    }

    function openInlineTileEditor() {
        if (!modalEditingTile || modalEditingTile <= 1 || modalEditingTile >= state.totalTiles) return;
        stopSpotlightTimer();
        const data = getTilePromptData(modalEditingTile);
        const promptObj = state.prompts.length > 0 ? state.prompts[(modalEditingTile - 2) % state.prompts.length] : null;
        const prefixTag = data.special ? `${BONUS_TYPES[data.special].tag} ` : '';
        document.getElementById('modal-edit-prompt').value = promptObj ? `${prefixTag}${promptObj.prompt}` : '';
        document.getElementById('modal-edit-answer').value = promptObj ? (promptObj.answer || '') : '';
        document.getElementById('modal-view-pane').classList.add('hidden');
        document.getElementById('modal-edit-pane').classList.remove('hidden');
        document.getElementById('modal-edit-prompt').focus();
    }

    function saveInlineTileEdit() {
        if (!modalEditingTile || modalEditingTile <= 1 || modalEditingTile >= state.totalTiles) return;
        const newPromptRaw = document.getElementById('modal-edit-prompt').value.trim();
        const newAnsRaw = document.getElementById('modal-edit-answer').value.trim();

        const inp = document.getElementById('prompt-input');
        const lines = inp.value.trim() ? inp.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean) : [];
        const targetIdx = modalEditingTile - 2;
        while (lines.length <= targetIdx) {
            lines.push(`Square #${lines.length + 2}`);
        }
        lines[targetIdx] = newAnsRaw ? `${newPromptRaw || `Square #${modalEditingTile}`} | ${newAnsRaw}` : (newPromptRaw || `Square #${modalEditingTile}`);
        inp.value = lines.join('\n');

        buildBoard({ keepLinks: true, preserveBonus: true });
        configureTileModalCommon(modalEditingTile);
        updateActivePromptCard(modalEditingTile);
        playSound('pop');
        showToast(`Updated Square #${modalEditingTile}`, 'success');
    }

    function closeTileModal() {
        stopSpotlightTimer();
        if (pendingChallenge) {
            const ctx = pendingChallenge;
            pendingChallenge = null;
            closeModal('tileModal');
            // Neutral safe fallback when dismissed via X or Esc
            finalizeTurnProgression(ctx.playerIdx, ctx.rolledSix, false);
            return;
        }
        closeModal('tileModal');
    }

    // ============================
    // PLAYERS, RULES & GAMEPLAY
    // ============================
    function initPlayers(count, { names = null, skipRender = false } = {}) {
        state.playerCount = Math.min(6, Math.max(2, count));
        state.players = [];
        for (let i = 0; i < state.playerCount; i++) {
            const preset = PLAYER_COLORS[i];
            const customName = Array.isArray(names) && typeof names[i] === 'string' && names[i].trim()
                ? names[i].trim()
                : preset.name;
            state.players.push({
                id: i,
                name: customName,
                color: preset.color,
                light: preset.light,
                label: preset.label,
                pos: 1,
                skipTurns: 0
            });
        }
        state.currentTurn = 0;
        state.winner = null;
        state.history = [];
        updateUndoButtonUI();
        if (!skipRender) {
            renderPlayersUI();
            renderBoard();
        }
    }

    function updateTurnBadge() {
        const badge = document.getElementById('turn-badge');
        if (!badge) return;
        if (state.winner) {
            badge.textContent = `${state.winner.name} Wins!`;
        } else {
            badge.textContent = `${state.players[state.currentTurn]?.name || 'Team 1'}'s Turn`;
        }
    }

    function updatePlayerStatsUI() {
        const list = document.getElementById('players-list');
        if (!list) return;
        const cards = list.querySelectorAll('[data-player-card]');
        if (cards.length !== state.players.length) {
            renderPlayersUI();
            return;
        }
        state.players.forEach((p, idx) => {
            const card = cards[idx];
            const isTurn = idx === state.currentTurn && !state.winner;
            card.className = `p-2 rounded-xl border-2 transition-all space-y-1 ${
                isTurn
                    ? 'border-line bg-orange/15 shadow-hard-sm scale-[1.01]'
                    : 'border-line-muted bg-surface-muted'
            }`;
            const posEl = card.querySelector('[data-player-pos]');
            if (posEl) posEl.textContent = `${p.pos}/${state.totalTiles}`;
            const skipBadge = card.querySelector('[data-player-skip]');
            if (skipBadge) skipBadge.classList.toggle('hidden', !(p.skipTurns > 0));
        });
        updateTurnBadge();
    }

    function renderPlayersUI() {
        const list = document.getElementById('players-list');
        if (!list) return;

        const frag = document.createDocumentFragment();
        state.players.forEach((p, idx) => {
            const isTurn = idx === state.currentTurn && !state.winner;
            const card = document.createElement('div');
            card.setAttribute('data-player-card', String(idx));
            card.className = `p-2 rounded-xl border-2 transition-all space-y-1 ${
                isTurn
                    ? 'border-line bg-orange/15 shadow-hard-sm scale-[1.01]'
                    : 'border-line-muted bg-surface-muted'
            }`;
            card.innerHTML = `
                <div class="flex items-center gap-1.5">
                    <span class="w-6 h-6 rounded-full border-2 border-line text-white font-heading font-bold text-[10px] flex items-center justify-center shrink-0" style="background:${p.color}">${escapeHtml(p.label)}</span>
                    <input type="text" data-player-name="${idx}" value="${escapeHtml(p.name)}" aria-label="Team ${idx + 1} name"
                        class="flex-1 min-w-0 bg-transparent text-xs font-extrabold text-ink focus:outline-none truncate">
                    <span data-player-skip class="${p.skipTurns > 0 ? '' : 'hidden '}px-1 py-0.5 rounded bg-blue text-on-blue text-[8px] font-title font-bold uppercase shrink-0">SKIP</span>
                </div>
                <div class="flex items-center justify-between gap-1 pl-0.5">
                    <span class="text-[10px] font-bold text-ink-muted">Sq. <span data-player-pos class="text-ink font-mono">${p.pos}/${state.totalTiles}</span></span>
                    <div class="flex items-center gap-0.5">
                        <button type="button" data-nudge="${idx}" data-delta="-1" title="Step back 1 square"
                            class="px-1.5 py-0.5 rounded bg-card border border-line-muted text-[9px] font-mono font-bold hover:bg-pink hover:text-on-pink transition-colors">-1</button>
                        <button type="button" data-nudge="${idx}" data-delta="1" title="Step forward 1 square"
                            class="px-1.5 py-0.5 rounded bg-card border border-line-muted text-[9px] font-mono font-bold hover:bg-green hover:text-on-green transition-colors">+1</button>
                    </div>
                </div>
            `;
            frag.appendChild(card);
        });
        list.replaceChildren(frag);

        document.querySelectorAll('.pcount-btn').forEach(btn => {
            const c = Number(btn.dataset.pcount);
            btn.className = `pcount-btn px-2 py-0.5 rounded-md border-2 border-line text-[10px] font-extrabold transition-colors ${
                c === state.playerCount ? 'bg-blue text-on-blue' : 'bg-card text-ink'
            }`;
        });
        updateTurnBadge();
    }

    function updateRulesUI() {
        const applyBtn = (id, active, activeBg) => {
            const btn = document.getElementById(id);
            if (!btn) return;
            btn.setAttribute('aria-pressed', String(active));
            btn.classList.remove('bg-blue', 'text-on-blue', 'bg-green', 'text-on-green', 'bg-orange', 'text-on-orange', 'bg-card', 'text-ink');
            if (active) {
                btn.classList.add(...activeBg.split(' '));
            } else {
                btn.classList.add('bg-card', 'text-ink');
            }
        };
        applyBtn('rule-challenge-btn', state.challengeMode, 'bg-green text-on-green');
        applyBtn('rule-roll6-btn', state.roll6ExtraTurn, 'bg-blue text-on-blue');
        applyBtn('rule-exact-btn', state.exactFinish, 'bg-orange text-on-orange');
    }

    function pushHistory() {
        state.history.push({
            players: state.players.map(p => ({ ...p })),
            currentTurn: state.currentTurn,
            winnerId: state.winner ? state.winner.id : null,
            lastSelectedTile: state.lastSelectedTile,
            statusMsg: document.getElementById('game-status-msg')?.textContent || ''
        });
        if (state.history.length > 20) state.history.shift();
        updateUndoButtonUI();
    }

    function updateUndoButtonUI() {
        const btn = document.getElementById('undo-move-btn');
        if (btn) btn.disabled = state.history.length === 0 || state.isRolling;
    }

    function undoLastMove() {
        if (state.isRolling || state.history.length === 0) return;
        const snap = state.history.pop();
        state.players = snap.players.map(p => ({ ...p }));
        state.currentTurn = snap.currentTurn;
        state.winner = snap.winnerId !== null ? (state.players.find(p => p.id === snap.winnerId) || null) : null;
        state.lastSelectedTile = snap.lastSelectedTile || 1;
        document.getElementById('game-status-msg').textContent = snap.statusMsg || 'Undid last move.';
        closeModal('winModal');
        updateActivePromptCard(state.lastSelectedTile);
        renderPlayersUI();
        renderBoard();
        updateUndoButtonUI();
        playSound('pop');
        showToast('Reverted last move', 'info');
    }

    function nudgePlayer(idx, delta) {
        if (state.isRolling || !state.players[idx]) return;
        const p = state.players[idx];
        const nextPos = Math.max(1, Math.min(state.totalTiles, p.pos + delta));
        if (nextPos === p.pos) return;
        pushHistory();
        p.pos = nextPos;
        if (p.pos >= state.totalTiles) {
            state.winner = p;
        } else if (state.winner && state.winner.id === p.id) {
            state.winner = null;
        }
        state.lastSelectedTile = p.pos;
        updateActivePromptCard(p.pos);
        updatePlayerStatsUI();
        renderBoard();
        playSound('hop');
        if (state.winner) triggerVictory(p);
    }

    function renderDiceFace(val) {
        const pipsMap = {
            1: [[50, 50]],
            2: [[28, 28], [72, 72]],
            3: [[28, 28], [50, 50], [72, 72]],
            4: [[28, 28], [72, 28], [28, 72], [72, 72]],
            5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
            6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]]
        };
        const pips = pipsMap[val] || pipsMap[1];
        const color = val === 6 ? '#ff4785' : '#1e293b';
        document.getElementById('dice-face').innerHTML = `
            <svg viewBox="0 0 100 100" class="w-10 h-10">
                ${pips.map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="10.5" fill="${color}"/>`).join('')}
            </svg>
        `;
    }

    function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

    async function animateHopStep(playerIdx, fromTile, toTile) {
        const m = getBoardMetrics();
        const off = getTokenOffset(playerIdx, state.players.length);
        const a = getTileCenter(fromTile, m.cols, m.rows, m.cellW, m.cellH, m.padX, m.padY);
        const b = getTileCenter(toTile, m.cols, m.rows, m.cellW, m.cellH, m.padX, m.padY);
        const pStart = { x: a.x + off.dx, y: a.y + off.dy };
        const pEnd = { x: b.x + off.dx, y: b.y + off.dy };

        await animateTokenAlong(playerIdx, (t) => ({
            x: pStart.x + (pEnd.x - pStart.x) * t,
            y: pStart.y + (pEnd.y - pStart.y) * t - 16 * Math.sin(Math.PI * t)
        }), 200);
        playSound('hop');
    }

    async function animateLinkTravel(playerIdx, link, linkIdx) {
        const m = getBoardMetrics();
        const off = getTokenOffset(playerIdx, state.players.length);
        const p1 = getTileCenter(link.from, m.cols, m.rows, m.cellW, m.cellH, m.padX, m.padY);
        const p2 = getTileCenter(link.to, m.cols, m.rows, m.cellW, m.cellH, m.padX, m.padY);

        if (link.type === 'ladder') {
            playSound('ladder');
            const start = { x: p1.x + off.dx, y: p1.y + off.dy };
            const end = { x: p2.x + off.dx, y: p2.y + off.dy };
            await animateTokenAlong(playerIdx, (t) => ({
                x: start.x + (end.x - start.x) * t,
                y: start.y + (end.y - start.y) * t
            }), 520);
        } else {
            playSound('chute');
            const geom = getChuteGeometry(p1.x, p1.y, p2.x, p2.y, Math.max(0, linkIdx));
            if (geom) {
                const startPt = { x: p1.x + off.dx, y: p1.y + off.dy };
                const endPt = { x: p2.x + off.dx, y: p2.y + off.dy };
                await animateTokenAlong(playerIdx, (t) => {
                    const curve = cubicBezierPoint(geom.p0, geom.p1, geom.p2, geom.p3, t);
                    // Blend offset smoothly at ends so token settles into slot cleanly
                    const blend = Math.sin(Math.PI * t);
                    return {
                        x: (1 - blend) * (startPt.x + (endPt.x - startPt.x) * t) + blend * curve.x,
                        y: (1 - blend) * (startPt.y + (endPt.y - startPt.y) * t) + blend * curve.y
                    };
                }, 620);
            }
        }
    }

    function advanceActiveTurnIndex() {
        const total = state.players.length;
        for (let guard = 0; guard < total + 1; guard++) {
            state.currentTurn = (state.currentTurn + 1) % total;
            const nextP = state.players[state.currentTurn];
            if (nextP.skipTurns > 0) {
                nextP.skipTurns--;
                showToast(`${nextP.name} skips this turn!`, 'info');
            } else {
                break;
            }
        }
    }

    function triggerVictory(player) {
        state.winner = player;
        playSound('win');
        document.getElementById('game-status-msg').textContent = `${player.name} reached #${state.totalTiles} and won!`;
        showToast(`${player.name} wins the game!`, 'success');
        if (typeof confetti === 'function') {
            confetti({ particleCount: 95, spread: 75, origin: { y: 0.6 } });
        }
        document.getElementById('win-player-name').textContent = `${player.name} Wins!`;
        document.getElementById('win-stats-text').textContent = `Reached finish square #${state.totalTiles} with ${state.players.length} teams playing.`;
        openModal('winModal');
        renderPlayersUI();
        renderBoard();
    }

    async function applySpecialTileEffect(playerIdx, specialType) {
        const player = state.players[playerIdx];
        const statusMsg = document.getElementById('game-status-msg');
        let extraTurn = false;

        if (!specialType) return { extraTurn };

        if (specialType === 'plus2') {
            playSound('bonus');
            const target = Math.min(state.totalTiles, player.pos + 2);
            showToast(`${player.name}: +2 Boost!`, 'success');
            statusMsg.textContent = `${player.name} boosted forward +2 to #${target}!`;
            for (let s = player.pos + 1; s <= target; s++) {
                await animateHopStep(playerIdx, player.pos, s);
                player.pos = s;
                updatePlayerStatsUI();
            }
        } else if (specialType === 'back2') {
            playSound('wrong');
            const target = Math.max(1, player.pos - 2);
            showToast(`${player.name}: Slip back to #${target}!`, 'warning');
            statusMsg.textContent = `${player.name} slipped back to #${target}!`;
            for (let s = player.pos - 1; s >= target; s--) {
                await animateHopStep(playerIdx, player.pos, s);
                player.pos = s;
                updatePlayerStatsUI();
            }
        } else if (specialType === 'roll_again') {
            playSound('bonus');
            extraTurn = true;
            showToast(`${player.name}: Free Bonus Roll!`, 'success');
            statusMsg.textContent = `${player.name} gets an extra roll!`;
        } else if (specialType === 'skip') {
            playSound('wrong');
            player.skipTurns += 1;
            showToast(`${player.name} will skip their next turn.`, 'warning');
            statusMsg.textContent = `${player.name} must rest next turn.`;
        }
        return { extraTurn };
    }

    function finalizeTurnProgression(playerIdx, rolledSix, bonusExtraTurn) {
        const player = state.players[playerIdx];
        const statusMsg = document.getElementById('game-status-msg');

        state.lastSelectedTile = player.pos;
        state.isRolling = false;
        document.getElementById('roll-dice-btn').disabled = false;

        if (player.pos >= state.totalTiles) {
            updateUndoButtonUI();
            triggerVictory(player);
            return;
        }

        if (bonusExtraTurn || (state.roll6ExtraTurn && rolledSix)) {
            if (state.roll6ExtraTurn && rolledSix && !bonusExtraTurn) {
                showToast(`${player.name} rolled a 6 — Bonus Turn!`, 'info');
                statusMsg.textContent = `Rolled 6! ${player.name} rolls again.`;
            }
            // Keep state.currentTurn on same team
        } else {
            advanceActiveTurnIndex();
        }

        updateUndoButtonUI();
        renderPlayersUI();
        renderBoard();
    }

    async function resolveChallengeOutcome(isCorrect) {
        if (!pendingChallenge) return;
        const ctx = pendingChallenge;
        pendingChallenge = null;
        stopSpotlightTimer();
        closeModal('tileModal');

        const { playerIdx, prevPos, rolledSix, linkAfter, specialAfter } = ctx;
        const player = state.players[playerIdx];
        const statusMsg = document.getElementById('game-status-msg');
        let bonusTurn = false;
        let linkNote = '';

        state.isRolling = true;
        document.getElementById('roll-dice-btn').disabled = true;

        if (isCorrect) {
            playSound('bonus');
            if (linkAfter && linkAfter.type === 'ladder') {
                const idx = state.links.indexOf(linkAfter);
                await sleep(160);
                await animateLinkTravel(playerIdx, linkAfter, idx);
                player.pos = linkAfter.to;
                linkNote = `Ladder #${linkAfter.from} to #${linkAfter.to}`;
                statusMsg.textContent = `${player.name} answered right & climbed to #${linkAfter.to}!`;
                showToast(`${player.name} climbed Ladder #${linkAfter.from} to #${linkAfter.to}!`, 'success');
            } else if (linkAfter && linkAfter.type === 'chute') {
                linkNote = `Safe from Slide #${linkAfter.from}!`;
                statusMsg.textContent = `${player.name} dodged Slide #${linkAfter.from}!`;
                showToast(`${player.name} answered correctly & dodged the slide!`, 'success');
            } else {
                statusMsg.textContent = `${player.name} answered correctly on #${player.pos}!`;
            }

            if (specialAfter) {
                const res = await applySpecialTileEffect(playerIdx, specialAfter);
                if (res.extraTurn) bonusTurn = true;
            }
        } else {
            playSound('wrong');
            if (linkAfter && linkAfter.type === 'chute') {
                const idx = state.links.indexOf(linkAfter);
                await sleep(160);
                await animateLinkTravel(playerIdx, linkAfter, idx);
                player.pos = linkAfter.to;
                linkNote = `Slide #${linkAfter.from} to #${linkAfter.to}`;
                statusMsg.textContent = `${player.name} missed & slid to #${linkAfter.to}!`;
                showToast(`${player.name} slid down to #${linkAfter.to}!`, 'warning');
            } else if (player.pos > prevPos) {
                const target = Math.max(1, prevPos);
                statusMsg.textContent = `${player.name} missed — stepping back to #${target}.`;
                await animateHopStep(playerIdx, player.pos, target);
                player.pos = target;
            }
        }

        updateActivePromptCard(player.pos, linkNote);
        finalizeTurnProgression(playerIdx, rolledSix, bonusTurn);
    }

    async function rollDice() {
        if (state.isRolling || pendingChallenge) return;
        if (state.winner) {
            resetGameCounters({ silent: true });
        }

        pushHistory();
        state.isRolling = true;
        updateUndoButtonUI();
        const rollBtn = document.getElementById('roll-dice-btn');
        const diceEl = document.getElementById('dice-face');
        rollBtn.disabled = true;
        diceEl.classList.add('dice-rolling');
        playSound('dice');

        let finalVal = 1;
        for (let i = 0; i < 8; i++) {
            finalVal = 1 + Math.floor(Math.random() * 6);
            renderDiceFace(finalVal);
            await sleep(50);
        }
        diceEl.classList.remove('dice-rolling');

        const playerIdx = state.currentTurn;
        const player = state.players[playerIdx];
        const prevPos = player.pos;
        const statusMsg = document.getElementById('game-status-msg');
        statusMsg.textContent = `${player.name} rolled a ${finalVal}!`;

        // Build step-by-step path (handles Exact Finish bounce-back cleanly!)
        const steps = [];
        if (state.exactFinish && prevPos + finalVal > state.totalTiles) {
            let cur = prevPos;
            for (let k = 0; k < finalVal; k++) {
                if (cur < state.totalTiles && k < (state.totalTiles - prevPos)) {
                    cur++;
                } else {
                    cur = Math.max(1, cur - 1);
                }
                steps.push(cur);
            }
        } else {
            const target = Math.min(state.totalTiles, prevPos + finalVal);
            for (let s = prevPos + 1; s <= target; s++) {
                steps.push(s);
            }
        }

        for (const nextTile of steps) {
            await animateHopStep(playerIdx, player.pos, nextTile);
            player.pos = nextTile;
            updatePlayerStatsUI();
        }

        const landedTile = player.pos;
        state.lastSelectedTile = landedTile;
        const hitLink = state.links.find(l => l.from === landedTile) || null;
        const hitSpecial = getEffectiveSpecial(landedTile);
        const promptObj = getTilePromptData(landedTile);
        const hasPromptToCheck = landedTile > 1 && landedTile < state.totalTiles && state.prompts.length > 0 && Boolean(promptObj.prompt);

        if (state.challengeMode && hasPromptToCheck) {
            updateActivePromptCard(landedTile);
            renderBoard();
            state.isRolling = false;
            rollBtn.disabled = true; // Held until challenge resolves
            openChallengeModal({
                playerIdx,
                prevPos,
                landedTile,
                rolledSix: finalVal === 6,
                linkAfter: hitLink,
                specialAfter: hitSpecial
            });
            return;
        }

        // Standard Automated Mode
        let linkNote = '';
        let bonusTurn = false;
        if (hitLink) {
            const linkIdx = state.links.indexOf(hitLink);
            await sleep(200);
            await animateLinkTravel(playerIdx, hitLink, linkIdx);
            player.pos = hitLink.to;
            if (hitLink.type === 'ladder') {
                linkNote = `Ladder #${hitLink.from} to #${hitLink.to}`;
                statusMsg.textContent = `${player.name} climbed Ladder to #${hitLink.to}!`;
                showToast(`${player.name} climbed Ladder #${hitLink.from} to #${hitLink.to}!`, 'success');
            } else {
                linkNote = `Slide #${hitLink.from} to #${hitLink.to}`;
                statusMsg.textContent = `${player.name} slid down to #${hitLink.to}!`;
                showToast(`${player.name} slid down #${hitLink.from} to #${hitLink.to}!`, 'warning');
            }
            updatePlayerStatsUI();
        }

        const postLinkSpecial = getEffectiveSpecial(player.pos);
        if (postLinkSpecial) {
            await sleep(140);
            const eff = await applySpecialTileEffect(playerIdx, postLinkSpecial);
            if (eff.extraTurn) bonusTurn = true;
        }

        updateActivePromptCard(player.pos, linkNote);
        finalizeTurnProgression(playerIdx, finalVal === 6, bonusTurn);
    }

    function resetGameCounters({ silent = false } = {}) {
        if (state.isRolling) return;
        pendingChallenge = null;
        closeModal('winModal');
        closeModal('tileModal');
        state.players.forEach(p => {
            p.pos = 1;
            p.skipTurns = 0;
        });
        state.currentTurn = 0;
        state.winner = null;
        state.history = [];
        state.lastSelectedTile = 1;
        document.getElementById('game-status-msg').textContent = 'Counters reset! Press Roll or Spacebar.';
        document.getElementById('roll-dice-btn').disabled = false;
        updateUndoButtonUI();
        updateActivePromptCard(1);
        renderPlayersUI();
        renderBoard();
        if (!silent) playSound('pop');
    }

    // ============================
    // PERSISTENCE & CLOUD SYNC
    // ============================
    function getWorkspaceData() {
        return {
            updatedAt: Date.now(),
            gridSize: `${state.cols}x${state.rows}`,
            slideStyle: state.slideStyle,
            colorTheme: state.colorTheme,
            ladderCount: state.ladderCount,
            chuteCount: state.chuteCount,
            orient: state.orient,
            textScale: state.textScale,
            title: document.getElementById('custom-title').value,
            subtitle: document.getElementById('custom-subtitle').value,
            promptsRaw: document.getElementById('prompt-input').value,
            shufflePrompts: document.getElementById('shuffle-prompts').checked,
            showPathArrows: state.showPathArrows,
            bonusTilesEnabled: state.bonusTilesEnabled,
            bonusTiles: { ...state.bonusTiles },
            printCutouts: state.printCutouts,
            fullBoardPrint: state.fullBoardPrint,
            boardBackground: state.boardBackground,
            fullBoardDefaultV2: true,
            challengeMode: state.challengeMode,
            roll6ExtraTurn: state.roll6ExtraTurn,
            exactFinish: state.exactFinish,
            links: state.links.map(l => ({ ...l })),
            playerCount: state.playerCount,
            playerNames: state.players.length ? state.players.map(p => p.name) : (state.savedPlayerNames || null),
            activeSetId: chutesSetsLib ? chutesSetsLib.getActiveId() : state.activeSetId
        };
    }

    function applyWorkspaceData(data) {
        if (!data || typeof data !== 'object') return;
        if (data.gridSize && /^\d+x\d+$/.test(data.gridSize)) {
            const [c, r] = data.gridSize.split('x').map(Number);
            if (c >= 4 && r >= 4) {
                state.cols = c;
                state.rows = r;
                state.totalTiles = c * r;
                const gridRadio = document.querySelector(`input[name="grid-size"][value="${data.gridSize}"]`);
                if (gridRadio) gridRadio.checked = true;
            }
        }
        if (data.slideStyle) {
            state.slideStyle = data.slideStyle;
            const sRadio = document.querySelector(`input[name="slide-style"][value="${data.slideStyle}"]`);
            if (sRadio) sRadio.checked = true;
        }
        if (data.colorTheme) {
            state.colorTheme = data.colorTheme;
            const cRadio = document.querySelector(`input[name="color-theme"][value="${data.colorTheme}"]`);
            if (cRadio) cRadio.checked = true;
        }
        if (typeof data.ladderCount === 'number') {
            state.ladderCount = Math.max(0, Math.min(8, data.ladderCount));
            document.getElementById('ladder-count').value = state.ladderCount;
            document.getElementById('ladder-count-val').textContent = state.ladderCount;
        }
        if (typeof data.chuteCount === 'number') {
            state.chuteCount = Math.max(0, Math.min(8, data.chuteCount));
            document.getElementById('chute-count').value = state.chuteCount;
            document.getElementById('chute-count-val').textContent = state.chuteCount;
        }
        if (data.orient) {
            state.orient = data.orient === 'landscape' ? 'landscape' : 'portrait';
            syncOrientControls(state.orient);
        }
        if (typeof data.textScale === 'number' && Number.isFinite(data.textScale)) {
            state.textScale = Math.max(0.8, Math.min(1.4, +data.textScale.toFixed(2)));
            const tsEl = document.getElementById('tile-text-scale');
            const tsVal = document.getElementById('tile-text-scale-val');
            if (tsEl) tsEl.value = state.textScale;
            if (tsVal) tsVal.textContent = `${Math.round(state.textScale * 100)}%`;
        }
        if (typeof data.title === 'string') document.getElementById('custom-title').value = data.title;
        if (typeof data.subtitle === 'string') document.getElementById('custom-subtitle').value = data.subtitle;
        if (typeof data.promptsRaw === 'string') document.getElementById('prompt-input').value = data.promptsRaw;
        if (typeof data.shufflePrompts === 'boolean') document.getElementById('shuffle-prompts').checked = data.shufflePrompts;
        if (typeof data.showPathArrows === 'boolean') {
            state.showPathArrows = data.showPathArrows;
            document.getElementById('toggle-path-arrows').checked = data.showPathArrows;
        }
        if (typeof data.bonusTilesEnabled === 'boolean') {
            state.bonusTilesEnabled = data.bonusTilesEnabled;
            document.getElementById('toggle-bonus-tiles').checked = data.bonusTilesEnabled;
        }
        if (data.bonusTiles && typeof data.bonusTiles === 'object') {
            state.bonusTiles = { ...data.bonusTiles };
            hasSavedBonusTiles = true;
        }
        if (typeof data.printCutouts === 'boolean') {
            state.printCutouts = data.printCutouts;
            document.getElementById('toggle-print-cutouts').checked = data.printCutouts;
        }
        state.fullBoardPrint = data.fullBoardDefaultV2
            ? Boolean(data.fullBoardPrint)
            : true;
        const fullBoardToggleEl = document.getElementById('toggle-full-board-print');
        if (fullBoardToggleEl) fullBoardToggleEl.checked = state.fullBoardPrint;
        if (['grass', 'road', 'wood', 'paper'].includes(data.boardBackground)) {
            state.boardBackground = data.boardBackground;
            document.getElementById('board-background').value = state.boardBackground;
        }
        if (typeof data.challengeMode === 'boolean') state.challengeMode = data.challengeMode;
        if (typeof data.roll6ExtraTurn === 'boolean') state.roll6ExtraTurn = data.roll6ExtraTurn;
        if (typeof data.exactFinish === 'boolean') state.exactFinish = data.exactFinish;

        if (Array.isArray(data.links)) {
            state.links = data.links.map(l => ({ ...l }));
            hasSavedLinks = true;
        }
        if (typeof data.playerCount === 'number') state.playerCount = Math.min(6, Math.max(2, data.playerCount));
        if (Array.isArray(data.playerNames)) state.savedPlayerNames = data.playerNames.slice();
        if (data.activeSetId !== undefined) state.activeSetId = data.activeSetId;
        updateRulesUI();
        const qInput = document.getElementById('ws-quick-input');
        const pInput = document.getElementById('prompt-input');
        if (qInput && pInput) qInput.value = pInput.value;
        updatePromptCountPill();
    }

    let localPersistTimer = null;
    function persistState() {
        if (chutesSetsLib) {
            chutesSetsLib.markDirty();
        } else {
            clearTimeout(localPersistTimer);
            localPersistTimer = setTimeout(() => {
                try { localStorage.setItem(WS_STORAGE_KEY, JSON.stringify(getWorkspaceData())); } catch (e) {}
            }, 250);
        }
    }

    function getSeedSets() {
        return [
            {
                id: 'seed_past_simple',
                name: 'Past Simple Review (30)',
                isSeed: true,
                updatedAt: Date.now() - 86400000,
                gridSize: '6x5',
                slideStyle: 'snakes',
                colorTheme: 'vibrant',
                ladderCount: 4,
                chuteCount: 4,
                orient: 'portrait',
                title: PRESETS.past_simple.title,
                subtitle: PRESETS.past_simple.subtitle,
                promptsRaw: PRESETS.past_simple.prompts.join('\n')
            },
            {
                id: 'seed_speaking',
                name: 'Speaking Warm-Up (25)',
                isSeed: true,
                updatedAt: Date.now() - 172800000,
                gridSize: '5x5',
                slideStyle: 'snakes',
                colorTheme: 'pastel',
                ladderCount: 4,
                chuteCount: 4,
                orient: 'portrait',
                title: PRESETS.speaking.title,
                subtitle: PRESETS.speaking.subtitle,
                promptsRaw: PRESETS.speaking.prompts.join('\n')
            }
        ];
    }

    function initSetsLibrary() {
        if (!window.KlassKitSets) return null;
        return window.KlassKitSets.create({
            id: 'cl-sets-library',
            appId: 'chutes-ladders',
            title: 'My Library',
            accentColor: 'blue',
            unitLabel: 'board',
            unitLabelPlural: 'boards',
            untitledLabel: 'Untitled Board',
            mountBar: '#sets-library-slot',
            storageKey: WS_STORAGE_KEY,
            libraryKey: SETS_STORAGE_KEY,
            cloudToolKey: CLOUD_TOOL_KEY,
            useToolSetsTable: true,
            getWorkspace: () => getWorkspaceData(),
            deserializeSet: (rec) => ({
                ...rec,
                title: rec.sheetTitle ?? rec.title ?? rec.name ?? ''
            }),
            getSetMeta: (s) => `${s.gridSize || '6x5'} · ${s.slideStyle || 'snakes'}`,
            seedSets: getSeedSets,
            applyWorkspace(data, ctx) {
                if (!data || typeof data !== 'object') return;
                state.savedPlayerNames = null;
                hasSavedLinks = Array.isArray(data.links);
                hasSavedBonusTiles = Boolean(data.bonusTiles && typeof data.bonusTiles === 'object');
                applyWorkspaceData(data);
                state.activeSetId = chutesSetsLib ? chutesSetsLib.getActiveId() : (data.activeSetId ?? null);
                initPlayers(state.playerCount, { names: state.savedPlayerNames, skipRender: true });
                applyPage();
                buildBoard({ keepLinks: hasSavedLinks, preserveBonus: hasSavedBonusTiles, skipPersist: true });
                updatePromptCountPill();
                if (ctx && ctx.source === 'library') {
                    playSound('pop');
                }
            },
            createBlankWorkspace() {
                state.activeSetId = null;
                state.savedPlayerNames = null;
                hasSavedLinks = false;
                hasSavedBonusTiles = false;
                document.getElementById('custom-title').value = '';
                document.getElementById('custom-subtitle').value = '';
                state.title = '';
                state.subtitle = '';
                document.getElementById('prompt-input').value = '';
                const qInput = document.getElementById('ws-quick-input');
                if (qInput) qInput.value = '';
                const qCount = document.getElementById('ws-quick-count');
                if (qCount) qCount.textContent = '0 items';
                updatePromptCountPill();
                buildBoard({ keepLinks: false, skipPersist: true });
            },
            onToast: (msg, type) => showToast(msg, type)
        });
    }

    // ============================
    // BUILD / PRESETS / CLEANUP
    // ============================
    function updatePromptCountPill() {
        const parsed = parsePromptsInput();
        const pill = document.getElementById('prompt-count-pill');
        if (pill) pill.textContent = parsed.length === 0 ? 'Classic (blank)' : `${parsed.length} prompt${parsed.length === 1 ? '' : 's'}`;
        const qCount = document.getElementById('ws-quick-count');
        if (qCount) qCount.textContent = `${parsed.length} item${parsed.length === 1 ? '' : 's'}`;
    }

    function buildBoard({ keepLinks = false, preserveBonus = false, skipPersist = false } = {}) {
        state.title = document.getElementById('custom-title').value.trim();
        state.subtitle = document.getElementById('custom-subtitle').value.trim();

        let parsed = parsePromptsInput();
        if (document.getElementById('shuffle-prompts').checked && parsed.length > 1) {
            parsed = shuffleArray(parsed);
        }
        state.prompts = parsed;

        if (!keepLinks) {
            generateBalancedLinks();
        } else {
            state.links = state.links.filter(l => l.from > 1 && l.from < state.totalTiles && l.to > 1 && l.to < state.totalTiles);
            applySlideStyleToExistingLinks();
        }

        if (!preserveBonus) {
            generateBonusTiles();
        } else {
            // Trim bonus tiles out of range or conflicting with links
            const nextBonus = {};
            const occupied = new Set([1, state.totalTiles]);
            state.links.forEach(l => { occupied.add(l.from); occupied.add(l.to); });
            Object.entries(state.bonusTiles).forEach(([k, v]) => {
                const n = Number(k);
                if (n > 1 && n < state.totalTiles && !occupied.has(n)) nextBonus[n] = v;
            });
            state.bonusTiles = nextBonus;
        }

        state.players.forEach(p => { if (p.pos > state.totalTiles) p.pos = 1; });
        state.lastSelectedTile = Math.min(state.totalTiles, Math.max(1, state.lastSelectedTile));
        updatePromptCountPill();
        renderPlayersUI();
        renderBoard();
        updateActivePromptCard(state.lastSelectedTile);
        if (!skipPersist) persistState();
    }

    function loadPreset(key) {
        const p = PRESETS[key];
        if (!p) return;
        document.getElementById('prompt-input').value = p.prompts.join('\n');
        document.getElementById('custom-title').value = p.title || '';
        document.getElementById('custom-subtitle').value = p.subtitle || '';
        const qInput = document.getElementById('ws-quick-input');
        if (qInput) qInput.value = p.prompts.join('\n');
        state.activeSetId = null;
        if (chutesSetsLib) chutesSetsLib.detachActiveSet();
        buildBoard({ keepLinks: false });
        playSound('pop');
        showToast(`Loaded "${p.title}"`, 'info');
    }

    function cleanPromptsInput() {
        const inp = document.getElementById('prompt-input');
        const lines = inp.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
        if (lines.length === 0) {
            showToast('Nothing to clean', 'info');
            return;
        }
        const seen = new Set();
        const cleaned = [];
        for (const l of lines) {
            if (!seen.has(l)) {
                seen.add(l);
                cleaned.push(l);
            }
        }
        const removed = lines.length - cleaned.length;
        inp.value = cleaned.join('\n');
        buildBoard({ keepLinks: true, preserveBonus: true });
        playSound('pop');
        showToast(removed > 0 ? `Cleaned! Removed ${removed} duplicate${removed > 1 ? 's' : ''}` : `Formatted ${cleaned.length} prompts cleanly`, 'success');
    }

    // ============================
    // PRINT A4 & PNG / SVG EXPORTS
    // ============================
    function syncOrientControls(orient) {
        const safe = orient === 'landscape' ? 'landscape' : 'portrait';
        const radio = document.querySelector(`input[name="page-orient"][value="${safe}"]`);
        if (radio) radio.checked = true;
        document.getElementById('ws-dock-portrait')?.classList.toggle('is-active', safe === 'portrait');
        document.getElementById('ws-dock-landscape')?.classList.toggle('is-active', safe === 'landscape');
        document.getElementById('ws-quick-portrait')?.setAttribute('aria-pressed', safe === 'portrait' ? 'true' : 'false');
        document.getElementById('ws-quick-landscape')?.setAttribute('aria-pressed', safe === 'landscape' ? 'true' : 'false');
    }

    function applyPage() {
        document.documentElement.setAttribute('data-orient', state.orient);
        syncOrientControls(state.orient);
        const styleEl = document.getElementById('page-style');
        if (styleEl) styleEl.textContent = `@page { size: A4 ${state.orient}; margin: 0; }`;
    }

    let printSnapshotCache = { key: '', dataUrl: '' };

    function printSnapshotKey(isKey, pixelRatio = 1.5) {
        return JSON.stringify([
            isKey, pixelRatio, state.cols, state.rows, state.orient, state.totalTiles,
            state.textScale, state.links, state.prompts, state.bonusTiles,
            state.colorTheme, state.boardBackground, state.showPathArrows
        ]);
    }

    function preparePrint(isKey = false, { highRes = false } = {}) {
        applyPage();
        const printAreaEl = document.getElementById('print-area');
        if (printAreaEl) {
            printAreaEl.classList.toggle('print-full-board', Boolean(state.fullBoardPrint) && !isKey);
            printAreaEl.dataset.boardBackground = state.boardBackground;
        }

        const title = document.getElementById('custom-title').value.trim();
        const subtitle = document.getElementById('custom-subtitle').value.trim();
        document.getElementById('print-heading').textContent = isKey
            ? (title ? `${title} — ANSWER KEY` : 'ANSWER KEY')
            : title;
        document.getElementById('print-subheading').textContent = isKey
            ? 'Teacher Reference Sheet with square answers and ladder/slide routes.'
            : subtitle;

        const boardContainer = document.getElementById('print-svg-container');
        if (konvaBoard && konvaBoard.stage) {
            const pixelRatio = highRes ? 3 : 1.5;
            const snapKey = printSnapshotKey(isKey, pixelRatio);
            if (printSnapshotCache.key !== snapKey) {
                printSnapshotCache = {
                    key: snapKey,
                    dataUrl: konvaBoard.exportSnapshotDataURL({
                        showTokens: false,
                        showAnswers: isKey,
                        pixelRatio
                    })
                };
            }
            boardContainer.innerHTML = `<img src="${printSnapshotCache.dataUrl}" alt="Slides and Ladders game board" style="width:100%;height:100%;object-fit:contain;display:block;">`;
        } else {
            boardContainer.innerHTML = buildBoardSVG({ forPrint: true, showAnswers: isKey });
        }

        const cutoutStrip = document.getElementById('print-cutout-strip');
        if (!isKey && state.printCutouts) {
            const isBW = state.colorTheme === 'bw';
            const badges = PLAYER_COLORS.slice(0, state.playerCount).map(pc =>
                `<span class="cutout-token" style="background:${isBW ? '#ffffff' : pc.light}; color:#1e293b;">${pc.label}</span>`
            ).join('');
            cutoutStrip.innerHTML = `
                <span style="font-size:8pt; font-weight:800;">Cut-Out Counters (${state.playerCount} Players):</span>
                <div style="display:flex; gap:6px; align-items:center;">${badges}</div>
            `;
            cutoutStrip.classList.remove('hidden');
        } else {
            cutoutStrip.innerHTML = '';
            cutoutStrip.classList.add('hidden');
        }

        const keyGrid = document.getElementById('print-key-grid');
        const items = [];
        if (isKey) {
            if (state.prompts.length > 0) {
                for (let n = 2; n < state.totalTiles; n++) {
                    const obj = state.prompts[(n - 2) % state.prompts.length];
                    if (obj && obj.answer) {
                        items.push(`<div><b>#${n}:</b> ${escapeHtml(obj.prompt)} &rarr; <span style="color:#00a84f">${escapeHtml(obj.answer)}</span></div>`);
                    }
                }
            }
            state.links.forEach(l => {
                const arrow = l.type === 'ladder' ? 'Ladder Up' : 'Slide Down';
                items.push(`<div><b>${arrow}:</b> #${l.from} &rarr; #${l.to}</div>`);
            });
        }
        if (isKey && items.length > 0) {
            keyGrid.innerHTML = items.join('');
            keyGrid.classList.remove('hidden');
        } else {
            keyGrid.innerHTML = '';
            keyGrid.classList.add('hidden');
        }
    }

    function triggerPrint(isKey = false) {
        printingAsKey = isKey;
        preparePrint(isKey, { highRes: true });
        setTimeout(() => window.print(), 80);
    }

    function buildStandalonePosterSVG() {
        const m = getBoardMetrics();
        const title = document.getElementById('custom-title').value.trim();
        const subtitle = document.getElementById('custom-subtitle').value.trim();
        const hasHeader = Boolean(title || subtitle);
        const headerH = hasHeader ? (subtitle ? 74 : 52) : 12;
        const footerH = 32;
        const totalW = m.svgW;
        const totalH = headerH + m.svgH + footerH;
        const innerSvg = buildBoardSVG({ forPrint: true, showAnswers: state.showAnswers });
        const innerBody = innerSvg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
        const headerSvg = hasHeader ? `
    ${title ? `<text x="20" y="36" font-family="Fredoka, sans-serif" font-weight="700" font-size="26" fill="#1e293b">${escapeXml(title.toUpperCase())}</text>` : ''}
    ${subtitle ? `<text x="20" y="${title ? 57 : 32}" font-family="Nunito, sans-serif" font-weight="700" font-size="13" fill="#475569">${escapeXml(subtitle)}</text>` : ''}
    <line x1="20" y1="${headerH - 7}" x2="${totalW - 20}" y2="${headerH - 7}" stroke="#1e293b" stroke-width="3"/>` : '';

        return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}">
    <rect x="0" y="0" width="${totalW}" height="${totalH}" fill="#ffffff"/>${headerSvg}
    <g transform="translate(0 ${headerH})">${innerBody}</g>
    <text x="20" y="${totalH - 12}" font-family="Nunito, sans-serif" font-weight="700" font-size="11" fill="#475569">START at 1 -&gt; FINISH at ${state.totalTiles} | Ladders go UP | Slides &amp; Snakes go DOWN</text>
    <g transform="translate(${totalW - 20}, ${totalH - 12})">
        <text x="0" y="0" text-anchor="end" font-family="Nunito, sans-serif" font-weight="700" font-size="11.5" fill="#64748b">Made with <tspan font-family="Fredoka, sans-serif" font-weight="700" fill="#1e293b">KlassKit</tspan></text>
    </g>
</svg>`;
    }

    function getSafeExportBase() {
        const raw = document.getElementById('custom-title').value.trim() || 'slides-and-ladders';
        return raw.toLowerCase().replace(/[^a-z0-9-_]+/g, '-').replace(/^-|-$/g, '') || 'slides-and-ladders';
    }

    function exportBoardSVG() {
        const svgStr = buildStandalonePosterSVG();
        const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${getSafeExportBase()}.svg`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 500);
        showToast('Saved game board image!', 'success');
    }

    function exportBoardPNG() {
        if (konvaBoard && konvaBoard.stage) {
            const m = getBoardMetrics();
            const title = document.getElementById('custom-title').value.trim();
            const subtitle = document.getElementById('custom-subtitle').value.trim();
            const hasHeader = Boolean(title || subtitle);
            const headerH = hasHeader ? (subtitle ? 74 : 52) : 12;
            const footerH = 32;
            const totalW = m.svgW;
            const totalH = headerH + m.svgH + footerH;
            const boardImg = new Image();
            boardImg.onload = () => {
                const scale = 2;
                const canvas = document.createElement('canvas');
                canvas.width = totalW * scale;
                canvas.height = totalH * scale;
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.scale(scale, scale);
                if (hasHeader) {
                    if (title) {
                        ctx.fillStyle = '#1e293b';
                        ctx.font = '700 26px Fredoka, sans-serif';
                        ctx.fillText(title.toUpperCase(), 20, 36);
                    }
                    if (subtitle) {
                        ctx.fillStyle = '#475569';
                        ctx.font = '700 13px Nunito, sans-serif';
                        ctx.fillText(subtitle, 20, title ? 57 : 32);
                    }
                    ctx.strokeStyle = '#1e293b';
                    ctx.lineWidth = 3;
                    ctx.beginPath();
                    ctx.moveTo(20, headerH - 7);
                    ctx.lineTo(totalW - 20, headerH - 7);
                    ctx.stroke();
                }
                ctx.drawImage(boardImg, 0, headerH, m.svgW, m.svgH);
                ctx.fillStyle = '#475569';
                ctx.font = '700 11px Nunito, sans-serif';
                ctx.fillText(`START at 1 -> FINISH at ${state.totalTiles} | Ladders go UP | Slides & Snakes go DOWN`, 20, totalH - 12);
                ctx.textAlign = 'right';
                ctx.fillStyle = '#64748b';
                ctx.font = '700 11.5px Nunito, sans-serif';
                ctx.fillText('Made with KlassKit', totalW - 20, totalH - 12);
                canvas.toBlob((pngBlob) => {
                    if (!pngBlob) return;
                    const pngUrl = URL.createObjectURL(pngBlob);
                    const a = document.createElement('a');
                    a.href = pngUrl;
                    a.download = `${getSafeExportBase()}.png`;
                    a.click();
                    setTimeout(() => URL.revokeObjectURL(pngUrl), 500);
                    showToast('Downloaded Hi-Res PNG!', 'success');
                }, 'image/png');
            };
            boardImg.src = konvaBoard.exportSnapshotDataURL({
                showTokens: false,
                showAnswers: state.showAnswers,
                pixelRatio: 3
            });
            return;
        }
        const svgStr = buildStandalonePosterSVG();
        const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => {
            const scale = 2;
            const canvas = document.createElement('canvas');
            canvas.width = img.width * scale;
            canvas.height = img.height * scale;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.scale(scale, scale);
            ctx.drawImage(img, 0, 0);
            URL.revokeObjectURL(url);
            canvas.toBlob((pngBlob) => {
                if (!pngBlob) return;
                const pngUrl = URL.createObjectURL(pngBlob);
                const a = document.createElement('a');
                a.href = pngUrl;
                a.download = `${getSafeExportBase()}.png`;
                a.click();
                setTimeout(() => URL.revokeObjectURL(pngUrl), 500);
                showToast('Downloaded Hi-Res PNG!', 'success');
            }, 'image/png');
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            showToast('Could not render PNG in this browser.', 'error');
        };
        img.src = url;
    }

    // ============================
    // TOGGLES & UI HELPERS
    // ============================
    function switchSidebarTab(tabId) {
        state.activeTab = tabId;
        ['prompts', 'board'].forEach(t => {
            const panel = document.getElementById(`tab-panel-${t}`);
            if (panel) panel.classList.toggle('hidden', t !== tabId);
            const tabBtn = document.querySelector(`[data-sidebar-tab="${t}"]`);
            if (tabBtn) {
                tabBtn.classList.toggle('active', t === tabId);
                tabBtn.setAttribute('aria-selected', String(t === tabId));
            }
        });
    }

    function setEditLinksMode(on) {
        state.editLinksMode = on;
        state.editLinkStart = null;
        const btn = document.getElementById('edit-links-btn');
        const iconWrap = document.getElementById('edit-links-icon');
        const banner = document.getElementById('edit-links-banner');
        btn.setAttribute('aria-pressed', String(on));
        btn.classList.toggle('bg-card/85', !on);
        btn.classList.toggle('text-ink', !on);
        btn.classList.toggle('bg-orange', on);
        btn.classList.toggle('text-on-orange', on);
        if (iconWrap) {
            iconWrap.classList.toggle('text-orange-ink', !on);
            iconWrap.classList.toggle('text-on-orange', on);
        }
        banner.classList.toggle('hidden', !on);
        banner.classList.toggle('flex', on);
        document.getElementById('edit-links-hint').textContent = 'Click START square, then END square (low to high = Ladder, high to low = Slide). Click any link to delete.';
        renderBoard();
    }

    function toggleAnswerOverlay() {
        state.showAnswers = !state.showAnswers;
        const btn = document.getElementById('answer-toggle-btn');
        btn.setAttribute('aria-pressed', String(state.showAnswers));
        btn.classList.toggle('bg-card/85', !state.showAnswers);
        btn.classList.toggle('bg-orange', state.showAnswers);
        btn.classList.toggle('text-on-orange', state.showAnswers);
        btn.classList.toggle('text-orange-ink', !state.showAnswers);
        renderBoard();
        updateActivePromptCard(state.lastSelectedTile);
        playSound('pop');
        showToast(state.showAnswers ? 'Teacher Answers visible' : 'Teacher Answers hidden', 'info');
    }

    function toggleSmartboardFocusMode(forceState) {
        state.focusMode = typeof forceState === 'boolean' ? forceState : !state.focusMode;
        const consoleEl = document.getElementById('main-console');
        const btn = document.getElementById('fullscreen-stage-btn');
        if (consoleEl) consoleEl.classList.toggle('stage-focus-mode', state.focusMode);
        if (btn) {
            btn.setAttribute('aria-pressed', String(state.focusMode));
            btn.innerHTML = `<i data-lucide="${state.focusMode ? 'minimize-2' : 'maximize-2'}" class="w-4 h-4"></i>`;
            btn.classList.toggle('bg-blue', state.focusMode);
            btn.classList.toggle('text-on-blue', state.focusMode);
            btn.classList.toggle('bg-card/85', !state.focusMode);
            btn.classList.toggle('text-blue-ink', !state.focusMode);
            hydrateIcons(btn);
        }
        if (state.focusMode) {
            try {
                if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
                    document.documentElement.requestFullscreen().catch(() => {});
                }
            } catch (e) {}
        } else {
            try {
                if (document.exitFullscreen && document.fullscreenElement) {
                    document.exitFullscreen().catch(() => {});
                }
            } catch (e) {}
        }
    }

    function applySoundUI() {
        const btn = document.getElementById('sound-btn');
        const onIcon = document.getElementById('sound-icon-on');
        const offIcon = document.getElementById('sound-icon-off');
        btn.setAttribute('aria-pressed', String(state.soundOn));
        onIcon.classList.toggle('hidden', !state.soundOn);
        onIcon.classList.toggle('inline-flex', state.soundOn);
        offIcon.classList.toggle('hidden', state.soundOn);
        offIcon.classList.toggle('inline-flex', !state.soundOn);
        btn.classList.toggle('bg-green/20', state.soundOn);
        btn.classList.toggle('bg-surface-muted', !state.soundOn);
    }

    function initSoundState() {
        try {
            if (localStorage.getItem('soundMuted') === 'true') {
                state.soundOn = false;
                applySoundUI();
            }
        } catch (e) {}
    }

    function syncThemeButtonAria() {
        const isDark = document.documentElement.classList.contains('dark');
        document.getElementById('theme-btn')?.setAttribute('aria-pressed', String(isDark));
    }

    // ============================
    // INITIALIZATION & EVENTS
    // ============================
    window.addEventListener('beforeprint', () => preparePrint(printingAsKey, { highRes: true }));
    window.addEventListener('afterprint', () => {
        printingAsKey = clPreviewAsKey;
        preparePrint(clPreviewAsKey);
    });

    const CL_QC_MODE_KEY = 'kk_cl_qc_mode';
    let clUiMode = 'quick';
    let clPreviewAsKey = false;

    function setClQuickCollapsed(collapsed) {
        const consoleEl = document.getElementById('main-console');
        if (!consoleEl) return;
        consoleEl.classList.toggle('kk-quick-collapsed', Boolean(collapsed));
        setTimeout(() => window.__kkWorksheetView?.fit?.(), 60);
    }

    window.openQuickEditor = function () {
        window.setUiMode('quick', true);
        setClQuickCollapsed(false);
        const qInput = document.getElementById('ws-quick-input');
        setTimeout(() => qInput?.focus(), 40);
    };

    window.setUiMode = function (mode, persist = true) {
        clUiMode = mode === 'custom' ? 'custom' : 'quick';
        const consoleEl = document.getElementById('main-console');
        if (consoleEl) {
            consoleEl.classList.toggle('kk-qc-quick', clUiMode === 'quick');
            consoleEl.classList.toggle('kk-qc-custom', clUiMode === 'custom');
        }
        document.getElementById('btn-qc-quick')?.classList.toggle('active', clUiMode === 'quick');
        document.getElementById('btn-qc-custom')?.classList.toggle('active', clUiMode === 'custom');

        const qInput = document.getElementById('ws-quick-input');
        const pInput = document.getElementById('prompt-input');
        if (clUiMode === 'custom') {
            if (persist && qInput && pInput && qInput.value.trim() && qInput.value !== pInput.value) {
                pInput.value = qInput.value;
                pInput.dispatchEvent(new Event('input'));
            }
            consoleEl?.classList.remove('kk-quick-collapsed');
        } else {
            if (qInput && pInput) qInput.value = pInput.value;
            updatePromptCountPill();
            setClQuickCollapsed(false);
        }
        if (persist) {
            try { localStorage.setItem(CL_QC_MODE_KEY, clUiMode); } catch (e) { /* ignore */ }
        }
        const dockCustom = document.getElementById('ws-dock-custom');
        if (dockCustom) {
            const isCustom = clUiMode === 'custom';
            dockCustom.title = isCustom ? 'Switch to Quick mode' : 'Open Custom settings & control panel';
            dockCustom.innerHTML = isCustom
                ? '<i data-lucide="zap" class="w-3.5 h-3.5"></i><span>Quick</span>'
                : '<i data-lucide="sliders-horizontal" class="w-3.5 h-3.5"></i><span>Settings</span>';
            window.lucide?.createIcons?.({ root: dockCustom });
        }
        setTimeout(() => window.__kkWorksheetView?.fit?.(), 60);
    };

    window.openCustomSettings = function () {
        window.setUiMode('custom', true);
        document.getElementById('sidebar')?.classList.remove('hidden-panel-mobile', 'hidden-panel-desktop');
        setTimeout(() => window.__kkWorksheetView?.fit?.(), 80);
    };

    window.toggleDockQuickCustom = function () {
        if (clUiMode === 'custom') window.setUiMode('quick', true);
        else window.openCustomSettings();
    };

    window.createNewQuickSet = function () {
        if (chutesSetsLib && typeof chutesSetsLib.createNew === 'function') {
            chutesSetsLib.createNew();
        } else {
            document.querySelector('#sets-library-slot [data-kk-bar="new-set"], #sets-library-slot [data-kk-inline-action="new"]')?.click();
        }
    };

    window.openQuickSetsLibrary = function () {
        if (chutesSetsLib && typeof chutesSetsLib.openLibrary === 'function') {
            chutesSetsLib.openLibrary();
        } else {
            document.querySelector('#sets-library-slot [data-kk-bar="open-library"], #sets-library-slot [data-kk-inline-action="manage"]')?.click();
        }
    };

    function clConfirmModal(title, message, confirmText = 'Yes, Replace') {
        return new Promise((resolve) => {
            let modal = document.getElementById('kk-qc-confirm-modal');
            if (!modal) {
                modal = document.createElement('div');
                modal.id = 'kk-qc-confirm-modal';
                modal.className = 'no-print hidden fixed inset-0 bg-oled/65 backdrop-blur-md z-[550] items-center justify-center p-4';
                modal.innerHTML = `
                    <div class="bg-card w-full max-w-sm rounded-[2rem] border-4 border-line shadow-hard animate-pop-in overflow-hidden">
                        <div class="p-6 text-center">
                            <div class="w-16 h-16 rounded-2xl bg-pink/15 flex items-center justify-center border-[3px] border-line mx-auto mb-4">
                                <i data-lucide="alert-triangle" class="w-8 h-8 text-pink"></i>
                            </div>
                            <h3 data-kk-cm="title" class="text-xl font-heading font-bold text-ink mb-2"></h3>
                            <p data-kk-cm="msg" class="text-sm text-ink-muted mb-6"></p>
                            <div class="flex gap-3">
                                <button type="button" data-kk-cm="yes" class="flex-1 btn-chunky bg-pink text-on-pink py-3 rounded-2xl font-bold"></button>
                                <button type="button" data-kk-cm="no" class="flex-1 btn-chunky bg-surface-muted text-ink py-3 rounded-2xl font-bold">Cancel</button>
                            </div>
                        </div>
                    </div>`;
                document.body.appendChild(modal);
                if (window.lucide) window.lucide.createIcons({ root: modal });
            }
            modal.querySelector('[data-kk-cm="title"]').textContent = title;
            modal.querySelector('[data-kk-cm="msg"]').textContent = message;
            const yesBtn = modal.querySelector('[data-kk-cm="yes"]');
            const noBtn = modal.querySelector('[data-kk-cm="no"]');
            yesBtn.textContent = confirmText;
            modal.classList.remove('hidden');
            modal.classList.add('flex');
            const done = (val) => {
                modal.classList.add('hidden');
                modal.classList.remove('flex');
                yesBtn.onclick = null;
                noBtn.onclick = null;
                modal.onclick = null;
                resolve(val);
            };
            yesBtn.onclick = () => done(true);
            noBtn.onclick = () => done(false);
            modal.onclick = (e) => { if (e.target === modal) done(false); };
        });
    }

    window.loadQuickExample = async function () {
        const qInput = document.getElementById('ws-quick-input');
        const pInput = document.getElementById('prompt-input');
        if (qInput && qInput.value.trim()) {
            const ok = await clConfirmModal('Load Example?', 'Loading an example will replace your current square prompts. Continue?', 'Load Example');
            if (!ok) return;
        }
        loadPreset('speaking');
        if (qInput && pInput) qInput.value = pInput.value;
    };

    let clInlineEditMode = false;
    window.toggleClInlineEdit = function () {
        clInlineEditMode = !clInlineEditMode;
        const btn = document.getElementById('ws-inline-edit-btn');
        const consoleEl = document.getElementById('main-console');
        if (btn) {
            btn.classList.toggle('is-active', clInlineEditMode);
            btn.setAttribute('aria-pressed', clInlineEditMode ? 'true' : 'false');
        }
        consoleEl?.classList.toggle('kk-inline-editing', clInlineEditMode);
    };

    window.setWorksheetOrient = function (orient) {
        state.orient = orient === 'landscape' ? 'landscape' : 'portrait';
        applyPage();
        renderBoard();
        persistState();
        window.__kkWorksheetView?.fit?.();
    };

    window.toggleWorksheetAnswerKey = function () {
        clPreviewAsKey = !clPreviewAsKey;
        printingAsKey = clPreviewAsKey;
        const btn = document.getElementById('ws-dock-key');
        if (btn) {
            btn.classList.toggle('is-active', clPreviewAsKey);
            btn.setAttribute('aria-pressed', clPreviewAsKey ? 'true' : 'false');
        }
        preparePrint(clPreviewAsKey);
        window.__kkWorksheetView?.fit?.();
    };

    window.printCurrentWorksheet = function () {
        triggerPrint(clPreviewAsKey);
    };

    window.openPromptsPrintModal = function () {
        if (!window.KlassKitPromptsPrint) return;
        const source = (Array.isArray(state.prompts) && state.prompts.length) ? state.prompts : parsePromptsInput();
        const items = source.map((p, idx) => {
            let tag = '';
            let tagTone = 'blue';
            if (p && p.special) {
                if (p.special === 'plus2') {
                    tag = '+2';
                    tagTone = 'green';
                } else if (p.special === 'back2') {
                    tag = '-2';
                    tagTone = 'pink';
                } else if (p.special === 'roll_again') {
                    tag = 'ROLL AGAIN';
                    tagTone = 'orange';
                } else if (p.special === 'skip') {
                    tag = 'SKIP TURN';
                    tagTone = 'blue';
                }
            }
            return {
                badge: `#${idx + 2}`,
                tag,
                tagTone,
                text: (p && (p.prompt || p.raw)) || '',
                answer: (p && p.answer) || ''
            };
        });
        const baseTitle = document.getElementById('custom-title')?.value.trim() || 'Slides & Ladders';
        window.KlassKitPromptsPrint.open({
            title: baseTitle,
            modalTitle: 'Print Square Prompts',
            unitLabelPlural: 'Prompts',
            footerNote: `${baseTitle} · Slides & Ladders`,
            showTagOptionLabel: 'Show action tags (e.g. +2, ROLL, SKIP)',
            items
        });
    };

    document.addEventListener('DOMContentLoaded', () => {
        syncThemeButtonAria();
        initSoundState();
        document.body.classList.remove('opacity-0');

        chutesSetsLib = initSetsLibrary();
        const bootData = chutesSetsLib ? chutesSetsLib.initLocal() : null;
        if (bootData && bootData.workspace) {
            applyWorkspaceData(bootData.workspace);
            state.activeSetId = chutesSetsLib.getActiveId();
        } else {
            document.getElementById('prompt-input').value = PRESETS.past_simple.prompts.join('\n');
        }

        let savedClMode = 'quick';
        try {
            const raw = localStorage.getItem(CL_QC_MODE_KEY);
            if (raw === 'custom' || raw === 'quick') savedClMode = raw;
        } catch (e) { /* ignore */ }
        clUiMode = savedClMode;

        applyPage();
        renderDiceFace(6);
        initPlayers(state.playerCount, { names: state.savedPlayerNames, skipRender: true });
        updatePromptCountPill();
        hydrateIcons(document);
        chutesSetsLib?.renderBar();

        requestAnimationFrame(() => {
            buildBoard({ keepLinks: hasSavedLinks, preserveBonus: hasSavedBonusTiles, skipPersist: true });
            updateActivePromptCard(1);
        });

        const qInput = document.getElementById('ws-quick-input');
        const pInput = document.getElementById('prompt-input');
        qInput?.addEventListener('input', () => {
            if (pInput) {
                pInput.value = qInput.value;
                pInput.dispatchEvent(new Event('input'));
            }
        });
        qInput?.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                document.getElementById('ws-quick-build-btn')?.click();
            }
        });
        document.getElementById('ws-quick-collapse-btn')?.addEventListener('click', () => setClQuickCollapsed(true));
        document.getElementById('ws-quick-build-btn')?.addEventListener('click', () => {
            if (qInput && pInput) {
                pInput.value = qInput.value;
                pInput.dispatchEvent(new Event('input'));
            }
            buildBoard({ keepLinks: false, preserveBonus: false });
            preparePrint(clPreviewAsKey);
            setTimeout(() => window.__kkWorksheetView?.fit?.(), 60);
        });

        // Quick Sheet Controls ↔ Custom Studio bidirectional sync
        const syncClQuickControls = () => {
            const gSize = document.querySelector('input[name="grid-size"]:checked')?.value || '6x5';
            document.querySelectorAll('[data-cl-qsize]').forEach((b) => {
                const on = b.getAttribute('data-cl-qsize') === gSize;
                b.classList.toggle('active', on);
                b.setAttribute('aria-pressed', on ? 'true' : 'false');
            });
            const sStyle = document.querySelector('input[name="slide-style"]:checked')?.value || 'snakes';
            document.querySelectorAll('[data-cl-qstyle]').forEach((b) => {
                const on = b.getAttribute('data-cl-qstyle') === sStyle;
                b.classList.toggle('active', on);
                b.setAttribute('aria-pressed', on ? 'true' : 'false');
            });
            const qArrows = document.getElementById('q-path-arrows');
            const cArrows = document.getElementById('toggle-path-arrows');
            if (qArrows && cArrows) qArrows.checked = cArrows.checked;
            const qBonus = document.getElementById('q-bonus-tiles');
            const cBonus = document.getElementById('toggle-bonus-tiles');
            if (qBonus && cBonus) qBonus.checked = cBonus.checked;
        };
        document.querySelectorAll('[data-cl-qsize]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const val = btn.getAttribute('data-cl-qsize');
                const radio = document.querySelector(`input[name="grid-size"][value="${val}"]`);
                if (radio) {
                    radio.checked = true;
                    radio.dispatchEvent(new Event('change', { bubbles: true }));
                }
                syncClQuickControls();
                setTimeout(() => window.__kkWorksheetView?.fit?.(), 60);
            });
        });
        document.querySelectorAll('[data-cl-qstyle]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const val = btn.getAttribute('data-cl-qstyle');
                const radio = document.querySelector(`input[name="slide-style"][value="${val}"]`);
                if (radio) {
                    radio.checked = true;
                    radio.dispatchEvent(new Event('change', { bubbles: true }));
                }
                syncClQuickControls();
                setTimeout(() => window.__kkWorksheetView?.fit?.(), 60);
            });
        });
        document.getElementById('q-path-arrows')?.addEventListener('change', (e) => {
            const target = document.getElementById('toggle-path-arrows');
            if (target) {
                target.checked = e.target.checked;
                target.dispatchEvent(new Event('change', { bubbles: true }));
            }
        });
        document.getElementById('q-bonus-tiles')?.addEventListener('change', (e) => {
            const target = document.getElementById('toggle-bonus-tiles');
            if (target) {
                target.checked = e.target.checked;
                target.dispatchEvent(new Event('change', { bubbles: true }));
            }
        });
        document.querySelectorAll('input[name="grid-size"], input[name="slide-style"], #toggle-path-arrows, #toggle-bonus-tiles').forEach((inp) => {
            inp.addEventListener('change', syncClQuickControls);
        });
        syncClQuickControls();

        // Konva board: refit on viewport resize & re-render once webfonts settle
        if (konvaBoard) {
            const boardEl = document.getElementById('svg-wrapper');
            if (boardEl && typeof ResizeObserver !== 'undefined') {
                new ResizeObserver(() => konvaBoard.scheduleFitToViewport()).observe(boardEl);
            }
            window.addEventListener('resize', () => konvaBoard.scheduleFitToViewport());
            if (document.fonts && document.fonts.ready) {
                document.fonts.ready.then(() => {
                    try { konvaBoard.render({ showTokens: true, showAnswers: state.showAnswers }); } catch (e) {}
                });
            }
        } else {
            document.getElementById('svg-wrapper')?.addEventListener('click', (e) => {
                if (state.editLinksMode) {
                    const linkGroup = e.target.closest('.link-group');
                    if (linkGroup) {
                        e.stopPropagation();
                        deleteBoardLink(Number(linkGroup.dataset.linkIdx));
                        return;
                    }
                }
                const tile = e.target.closest('.board-tile[data-tile]');
                if (tile) handleTileClick(Number(tile.dataset.tile));
            });
        }

        // Delegated listeners for player team list
        const playersListEl = document.getElementById('players-list');
        playersListEl?.addEventListener('input', (e) => {
            const inp = e.target.closest('input[data-player-name]');
            if (!inp) return;
            const idx = Number(inp.dataset.playerName);
            if (!state.players[idx]) return;
            state.players[idx].name = inp.value || `Team ${idx + 1}`;
            state.savedPlayerNames = state.players.map(p => p.name);
            updateTurnBadge();
            persistState();
        });
        playersListEl?.addEventListener('click', (e) => {
            const btn = e.target.closest('button[data-nudge]');
            if (!btn) return;
            nudgePlayer(Number(btn.dataset.nudge), Number(btn.dataset.delta));
        });
        document.getElementById('ws-dock-portrait')?.classList.toggle('is-active', state.orient === 'portrait');
        document.getElementById('ws-dock-landscape')?.classList.toggle('is-active', state.orient === 'landscape');
        window.setUiMode(savedClMode, false);

        if (chutesSetsLib) {
            chutesSetsLib.syncFromCloud().catch(() => {});
        }

        // Dark mode toggle
        document.getElementById('theme-btn').addEventListener('click', () => {
            const isDark = document.documentElement.classList.toggle('dark');
            document.getElementById('theme-btn').setAttribute('aria-pressed', String(isDark));
            try {
                localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
                localStorage.setItem('klasskit-theme', isDark ? 'dark' : 'light');
            } catch (e) {}
            playSound('pop');
        });

        // Sound toggle (persists soundMuted)
        document.getElementById('sound-btn').addEventListener('click', () => {
            state.soundOn = !state.soundOn;
            try { localStorage.setItem('soundMuted', String(!state.soundOn)); } catch (e) {}
            applySoundUI();
            if (state.soundOn) playSound('pop');
        });

        // Sidebar tabs
        document.querySelectorAll('[data-sidebar-tab]').forEach(btn => {
            btn.addEventListener('click', () => switchSidebarTab(btn.dataset.sidebarTab));
        });

        // Sidebar collapse & mobile close
        const sidebar = document.getElementById('sidebar');
        document.getElementById('toggle-sidebar-btn').addEventListener('click', () => {
            if (state.focusMode) {
                toggleSmartboardFocusMode(false);
                return;
            }
            if (window.innerWidth < 768) {
                sidebar.classList.toggle('hidden-panel-mobile');
            } else {
                sidebar.classList.toggle('hidden-panel-desktop');
            }
        });
        document.getElementById('mobile-close-panel').addEventListener('click', () => {
            sidebar.classList.add('hidden-panel-mobile');
        });

        // Grid size radios
        document.querySelectorAll('input[name="grid-size"]').forEach(r => {
            r.addEventListener('change', (e) => {
                const [c, rows] = e.target.value.split('x').map(Number);
                state.cols = c;
                state.rows = rows;
                state.totalTiles = c * rows;
                buildBoard({ keepLinks: false });
                playSound('pop');
            });
        });

        // Slide style radios
        document.querySelectorAll('input[name="slide-style"]').forEach(r => {
            r.addEventListener('change', (e) => {
                state.slideStyle = e.target.value;
                applySlideStyleToExistingLinks();
                renderBoard();
                persistState();
                playSound('pop');
            });
        });

        // Color theme radios
        document.querySelectorAll('input[name="color-theme"]').forEach(r => {
            r.addEventListener('change', (e) => {
                state.colorTheme = e.target.value;
                renderBoard();
                persistState();
                playSound('pop');
            });
        });

        // Sliders
        document.getElementById('ladder-count').addEventListener('input', (e) => {
            state.ladderCount = Number(e.target.value);
            document.getElementById('ladder-count-val').textContent = state.ladderCount;
            generateBalancedLinks();
            renderBoard();
            persistState();
        });
        document.getElementById('chute-count').addEventListener('input', (e) => {
            state.chuteCount = Number(e.target.value);
            document.getElementById('chute-count-val').textContent = state.chuteCount;
            generateBalancedLinks();
            renderBoard();
            persistState();
        });

        // Link toolbar buttons
        document.getElementById('shuffle-links-btn').addEventListener('click', () => {
            generateBalancedLinks();
            renderBoard();
            persistState();
            playSound('pop');
            showToast('Generated fresh ladders & slides!', 'info');
        });
        document.getElementById('clear-links-btn').addEventListener('click', () => {
            state.links = [];
            renderBoard();
            persistState();
            playSound('pop');
            showToast('Cleared all ladders & slides', 'info');
        });
        document.getElementById('edit-links-btn').addEventListener('click', () => setEditLinksMode(!state.editLinksMode));
        document.getElementById('sidebar-edit-links-btn').addEventListener('click', () => setEditLinksMode(!state.editLinksMode));
        document.getElementById('done-edit-links-btn').addEventListener('click', () => setEditLinksMode(false));

        // Board feature checkboxes
        document.getElementById('toggle-path-arrows').addEventListener('change', (e) => {
            state.showPathArrows = e.target.checked;
            renderBoard();
            persistState();
        });
        document.getElementById('toggle-bonus-tiles').addEventListener('change', (e) => {
            state.bonusTilesEnabled = e.target.checked;
            generateBonusTiles();
            renderBoard();
            persistState();
        });
        document.getElementById('toggle-print-cutouts').addEventListener('change', (e) => {
            state.printCutouts = e.target.checked;
            persistState();
            preparePrint(false);
        });
        document.getElementById('toggle-full-board-print')?.addEventListener('change', (e) => {
            state.fullBoardPrint = e.target.checked;
            persistState();
            preparePrint(false);
        });
        document.getElementById('board-background')?.addEventListener('change', (e) => {
            state.boardBackground = e.target.value;
            persistState();
            preparePrint(false);
        });

        // Answer toggle, Smartboard Focus, Reset
        document.getElementById('answer-toggle-btn').addEventListener('click', toggleAnswerOverlay);
        document.getElementById('fullscreen-stage-btn').addEventListener('click', () => toggleSmartboardFocusMode());
        document.getElementById('reset-game-btn').addEventListener('click', () => resetGameCounters());
        document.getElementById('undo-move-btn').addEventListener('click', undoLastMove);

        // Classroom Rules Strip
        document.getElementById('rule-challenge-btn').addEventListener('click', () => {
            state.challengeMode = !state.challengeMode;
            updateRulesUI();
            persistState();
            playSound('pop');
            showToast(state.challengeMode ? 'Check Answer mode ON' : 'Check Answer mode OFF', 'info');
        });
        document.getElementById('rule-roll6-btn').addEventListener('click', () => {
            state.roll6ExtraTurn = !state.roll6ExtraTurn;
            updateRulesUI();
            persistState();
            playSound('pop');
        });
        document.getElementById('rule-exact-btn').addEventListener('click', () => {
            state.exactFinish = !state.exactFinish;
            updateRulesUI();
            persistState();
            playSound('pop');
        });

        // Presets
        document.getElementById('svg-wrapper')?.addEventListener('click', async (e) => {
            if (!clInlineEditMode) return;
            const tile = e.target.closest('.board-tile[data-tile]');
            if (!tile) return;
            e.stopImmediatePropagation();
            e.preventDefault();
            const num = parseInt(tile.dataset.tile, 10);
            if (!Number.isFinite(num)) return;
            await inlineEditTilePrompt(num);
        }, true);

        document.querySelectorAll('.preset-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                const inp = document.getElementById('prompt-input');
                if (inp && inp.value.trim()) {
                    const ok = await clConfirmModal('Load Example?', 'Loading this preset will replace your current prompts. Continue?', 'Load Preset');
                    if (!ok) return;
                }
                loadPreset(btn.dataset.preset);
            });
        });

        // Clean, Tag Chips & Clear Prompts
        document.getElementById('clean-prompts-btn').addEventListener('click', cleanPromptsInput);
        document.querySelectorAll('[data-insert-tag]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const tag = btn.dataset.insertTag;
                const inp = document.getElementById('prompt-input');
                if (!inp || !tag) return;
                const val = inp.value;
                const pos = typeof inp.selectionStart === 'number' ? inp.selectionStart : val.length;
                const lineStart = val.lastIndexOf('\n', Math.max(0, pos - 1)) + 1;
                const prefix = tag + ' ';
                inp.value = val.slice(0, lineStart) + prefix + val.slice(lineStart);
                const nextPos = lineStart + prefix.length;
                inp.focus();
                inp.setSelectionRange(nextPos, nextPos);
                updatePromptCountPill();
                buildBoard({ keepLinks: true, preserveBonus: true });
                playSound('pop');
            });
        });
        document.getElementById('clear-prompts-btn').addEventListener('click', () => {
            document.getElementById('prompt-input').value = '';
            buildBoard({ keepLinks: true, preserveBonus: true });
            playSound('pop');
        });

        // Live sync title/subtitle/prompts to board
        document.getElementById('custom-title').addEventListener('input', () => {
            persistState();
            if (clUiMode === 'quick') preparePrint(clPreviewAsKey);
        });
        document.getElementById('custom-subtitle').addEventListener('input', () => {
            persistState();
            if (clUiMode === 'quick') preparePrint(clPreviewAsKey);
        });
        document.getElementById('prompt-input').addEventListener('input', () => {
            const qEl = document.getElementById('ws-quick-input');
            const pEl = document.getElementById('prompt-input');
            if (qEl && pEl && document.activeElement !== qEl) qEl.value = pEl.value;
            updatePromptCountPill();
            persistState();
            clearTimeout(liveInputTimer);
            liveInputTimer = setTimeout(() => {
                buildBoard({ keepLinks: true, preserveBonus: true });
            }, 180);
        });
        document.getElementById('shuffle-prompts').addEventListener('change', () => buildBoard({ keepLinks: true, preserveBonus: true }));

        // Build CTA
        document.getElementById('build-btn').addEventListener('click', () => {
            buildBoard({ keepLinks: false });
            playSound('ladder');
            showToast('Board rebuilt with fresh links!', 'success');
        });

        // Orientation, Text Size, Print, & Export
        const textScaleInput = document.getElementById('tile-text-scale');
        const textScaleVal = document.getElementById('tile-text-scale-val');
        let textScaleRaf = 0;
        textScaleInput?.addEventListener('input', (e) => {
            state.textScale = Math.max(0.8, Math.min(1.4, Number(e.target.value) || 1));
            if (textScaleVal) textScaleVal.textContent = `${Math.round(state.textScale * 100)}%`;
            if (textScaleRaf) cancelAnimationFrame(textScaleRaf);
            textScaleRaf = requestAnimationFrame(() => {
                textScaleRaf = 0;
                renderBoard();
                if (clUiMode === 'custom') preparePrint(clPreviewAsKey);
                persistState();
            });
        });

        document.querySelectorAll('input[name="page-orient"]').forEach(r => {
            r.addEventListener('change', (e) => {
                window.setWorksheetOrient(e.target.value);
            });
        });
        document.getElementById('print-handout-btn').addEventListener('click', () => triggerPrint(false));
        document.getElementById('print-key-btn').addEventListener('click', () => triggerPrint(true));
        document.getElementById('export-png-btn').addEventListener('click', exportBoardPNG);
        document.getElementById('export-svg-btn').addEventListener('click', exportBoardSVG);

        // Zoom controls
        document.getElementById('zoom-in').addEventListener('click', () => {
            state.zoom = Math.min(1.6, +(state.zoom + 0.1).toFixed(2));
            updateZoomUI();
        });
        document.getElementById('zoom-out').addEventListener('click', () => {
            state.zoom = Math.max(0.6, +(state.zoom - 0.1).toFixed(2));
            updateZoomUI();
        });
        document.getElementById('zoom-reset').addEventListener('click', () => {
            state.zoom = 1;
            updateZoomUI();
        });

        // Player count buttons
        document.querySelectorAll('.pcount-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                if (state.isRolling || pendingChallenge) return;
                const prevNames = state.players.map(p => p.name);
                initPlayers(Number(btn.dataset.pcount), { names: prevNames });
                state.savedPlayerNames = state.players.map(p => p.name);
                persistState();
                playSound('pop');
            });
        });

        // Dice Roll
        document.getElementById('roll-dice-btn').addEventListener('click', rollDice);
        document.getElementById('dice-face').addEventListener('click', rollDice);

        // Prompt Card actions
        document.getElementById('card-reveal-btn').addEventListener('click', () => {
            document.getElementById('card-answer-text').classList.remove('hidden');
            document.getElementById('card-reveal-btn').classList.add('hidden');
            playSound('pop');
        });
        document.getElementById('card-spotlight-btn').addEventListener('click', () => {
            openTileInspectModal(state.lastSelectedTile || 1);
        });

        // Tile Spotlight & Challenge Modal
        const tileModal = document.getElementById('tileModal');
        document.getElementById('tile-modal-close').addEventListener('click', closeTileModal);
        document.getElementById('tile-modal-ok').addEventListener('click', closeTileModal);
        tileModal.addEventListener('click', (e) => { if (e.target === tileModal) closeTileModal(); });
        document.getElementById('modal-reveal-btn').addEventListener('click', () => {
            document.getElementById('modal-answer-box').classList.remove('hidden');
            document.getElementById('modal-reveal-btn').classList.add('hidden');
            playSound('pop');
        });
        document.getElementById('modal-timer-btn').addEventListener('click', toggleSpotlightTimer);
        document.getElementById('modal-correct-btn').addEventListener('click', () => resolveChallengeOutcome(true));
        document.getElementById('modal-miss-btn').addEventListener('click', () => resolveChallengeOutcome(false));
        document.getElementById('modal-edit-tile-btn').addEventListener('click', openInlineTileEditor);
        document.getElementById('modal-edit-cancel').addEventListener('click', () => {
            document.getElementById('modal-edit-pane').classList.add('hidden');
            document.getElementById('modal-view-pane').classList.remove('hidden');
        });
        document.getElementById('modal-edit-save').addEventListener('click', saveInlineTileEdit);

        // Victory Modal
        document.getElementById('win-play-again-btn').addEventListener('click', () => resetGameCounters());
        document.getElementById('win-rematch-shuffle-btn').addEventListener('click', () => {
            generateBalancedLinks();
            persistState();
            resetGameCounters();
        });
        document.getElementById('win-close-btn').addEventListener('click', () => closeModal('winModal'));
        document.getElementById('winModal').addEventListener('click', (e) => {
            if (e.target === document.getElementById('winModal')) closeModal('winModal');
        });

        // Help Modal
        const helpModal = document.getElementById('helpModal');
        document.getElementById('help-btn').addEventListener('click', () => openModal('helpModal'));
        document.getElementById('help-close-btn').addEventListener('click', () => closeModal('helpModal'));
        document.getElementById('help-got-it-btn').addEventListener('click', () => closeModal('helpModal'));
        helpModal.addEventListener('click', (e) => { if (e.target === helpModal) closeModal('helpModal'); });

        // Bulk Import Modal
        const chutesBulkModal = window.KlassKitBulkImport ? window.KlassKitBulkImport.create({
            id: 'chutes-bulk-import-overlay',
            title: 'Paste Board Prompts',
            subtitle: 'Printable & interactive board game — copy AI template or paste prompts',
            accentColor: 'blue',
            unitLabel: 'prompt',
            unitLabelPlural: 'prompts',
            confirmText: 'Build Board',
            guideItems: [
                { label: 'Title & Guide', syntax: '## Past Tense Adventure\n? Say the past verb!', color: 'blue', desc: 'Optional board title (##) and instructions (?).' },
                { label: 'Prompt / Key', syntax: 'go | went\n[+2] Name 3 fruits!', color: 'green', desc: 'One prompt per line; add | answer or [+2]/[-2]/[ROLL]/[SKIP] tags.' },
                { label: 'Comments', syntax: '// or # Unit 5 Review', color: 'orange', desc: 'Lines starting with // or single # are ignored.' }
            ],
            tips: [
                '<strong>Board Size:</strong> 15–30 prompts fill a standard Slides &amp; Ladders sheet without repeating.',
                '<strong>Bonus Tags:</strong> Prefix any line with <code>[+2]</code>, <code>[-2]</code>, <code>[ROLL]</code>, or <code>[SKIP]</code> for special tiles.'
            ],
            placeholder: '## Irregular Past Race\n? Say the past tense of the verb before moving on!\ngo | went\neat | ate\nsee | saw\n[+2] take | took\nbuy | bought',
            template: `// ============================================================
//  KLASSKIT SLIDES & LADDERS BOARD GAME TEMPLATE
//  Generates a printable & smartboard Snakes/Slides & Ladders game board.
//  Lines starting with // or single # are ignored comments.
// ============================================================
//
// Format:
// ## Board Title          (optional heading)
// ? Instructions          (optional student directions)
// Prompt | Teacher Key    (one square prompt per line; "| Answer" is optional)
// Optional special square prefixes: [+2], [-2], [ROLL], [SKIP]
// Recommended: 15–30 prompts per board.

## Speaking & Grammar Ladder
? Roll the die, answer the square, and climb the ladders!
go | went
see | saw
make | made
write | wrote
[+2] Name 3 animals
eat | ate
buy | bought
take | took
come | came
speak | spoke
read | read
[ROLL] Say one hobby you like
drink | drank
sleep | slept
swim | swam
run | ran
fly | flew`,
            sample: '## Irregular Verbs Challenge\n? Change each verb to Past Simple to stay on the square!\ngo | went\neat | ate\nsee | saw\nbuy | bought\n[+2] take | took\ncome | came\nwrite | wrote\nspeak | spoke\nread | read\n[ROLL] drink | drank\nsleep | slept\nswim | swam\nrun | ran\nfly | flew',
            options: [
                { id: 'append', label: 'Append to current square prompts', defaultChecked: false },
                { id: 'newLinks', label: 'Generate new random Ladders & Slides', defaultChecked: false }
            ],
            parse(rawText) {
                const rawLines = String(rawText || '').replace(/\r\n?/g, '\n').split('\n');
                let title = '';
                let subtitle = '';
                const items = [];

                for (const line of rawLines) {
                    const t = line.trim();
                    if (!t || t.startsWith('//')) continue;
                    if (t.startsWith('##')) { title = t.slice(2).trim(); continue; }
                    if (t.startsWith('?')) { subtitle = t.slice(1).trim(); continue; }
                    if (t.startsWith('#')) continue;
                    const cleaned = t.replace(/^(?:[-*•]|\d+[.)])\s+/, '').trim();
                    if (cleaned) items.push(cleaned);
                }

                return {
                    items,
                    title,
                    subtitle,
                    warnings: [],
                    badges: items.map((line, i) => {
                        const [qRaw, a] = line.split('|').map((s) => s.trim());
                        const parsed = parsePromptTag(qRaw);
                        return {
                            tag: `#${i + 2}${parsed.special ? ` ${BONUS_TYPES[parsed.special].code}` : ''}`,
                            label: a ? `${parsed.cleanPrompt} -> ${a}` : parsed.cleanPrompt,
                            tone: parsed.special ? 'orange' : (a ? 'blue' : 'slate')
                        };
                    })
                };
            },
            onCopyTemplate: () => showToast('Template copied — paste into any AI or editor!', 'success'),
            onImport(result, opts) {
                const items = result.items || [];
                if (!items.length) return false;
                const isAppend = Boolean(opts && opts.append);
                if (isAppend) {
                    if (result.title) document.getElementById('custom-title').value = result.title;
                    if (result.subtitle) document.getElementById('custom-subtitle').value = result.subtitle;
                } else {
                    document.getElementById('custom-title').value = result.title || '';
                    document.getElementById('custom-subtitle').value = result.subtitle || '';
                }
                const inp = document.getElementById('prompt-input');
                if (isAppend && inp.value.trim()) {
                    inp.value = inp.value.trim() + '\n' + items.join('\n');
                } else {
                    inp.value = items.join('\n');
                }
                updatePromptCountPill();
                buildBoard({ keepLinks: !(opts && opts.newLinks), preserveBonus: true });
                playSound('pop');
                showToast(`Imported ${items.length} square prompt(s)`, 'success');
                return true;
            }
        }) : null;

        document.getElementById('bulk-import-btn')?.addEventListener('click', () => chutesBulkModal?.open());

        // Global Keyboard Shortcuts
        document.addEventListener('keydown', (e) => {
            const bulkOverlay = document.getElementById('chutes-bulk-import-overlay');
            const isBulkOpen = Boolean(bulkOverlay && bulkOverlay.classList.contains('open'));
            const isSetsOverlayOpen = Boolean(document.querySelector('.kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open'));
            const isTileOpen = !document.getElementById('tileModal').classList.contains('hidden');
            const isWinOpen = !document.getElementById('winModal').classList.contains('hidden');
            const isHelpOpen = !document.getElementById('helpModal').classList.contains('hidden');
            const isInputModalOpen = !document.getElementById('universalInputModal')?.classList.contains('hidden');

            if (e.key === 'Escape') {
                if (isSetsOverlayOpen || isInputModalOpen) return;
                if (isTileOpen) { closeTileModal(); return; }
                if (isWinOpen) { closeModal('winModal'); return; }
                if (isHelpOpen) { closeModal('helpModal'); return; }
                if (state.editLinksMode) { setEditLinksMode(false); return; }
                if (state.focusMode) { toggleSmartboardFocusMode(false); return; }
                return;
            }

            if (isBulkOpen || isSetsOverlayOpen || isTileOpen || isWinOpen || isHelpOpen || isInputModalOpen) {
                return;
            }

            const tag = (document.activeElement?.tagName || '').toLowerCase();
            if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
            if (e.ctrlKey || e.metaKey || e.altKey) return;

            const lower = e.key.toLowerCase();
            if (e.code === 'Space') {
                e.preventDefault();
                rollDice();
            } else if (lower === 'z') {
                e.preventDefault();
                undoLastMove();
            } else if (lower === 'e') {
                e.preventDefault();
                setEditLinksMode(!state.editLinksMode);
            } else if (lower === 'a') {
                e.preventDefault();
                toggleAnswerOverlay();
            } else if (lower === 'f') {
                e.preventDefault();
                toggleSmartboardFocusMode();
            }
        });
    });

    // Expose internal test helpers safely on window for debugging if needed
    window.__chutesDebug = {
        state,
        wrapTextLines,
        fitTileText,
        generateBalancedLinks,
        buildBoardSVG,
        getBoardMetrics,
        parsePromptTag,
        konvaBoard
    };
})();
