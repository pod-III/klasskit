function refreshIcons(root) {
    if (typeof lucide === 'undefined' || !lucide.createIcons) return;
    if (root) {
        lucide.createIcons({ root });
    } else {
        lucide.createIcons();
    }
}

function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    const icon = type === 'success' ? 'check-circle' : type === 'warning' ? 'alert-circle' : 'x-circle';
    toast.innerHTML = `<i data-lucide="${icon}" class="w-4 h-4"></i><span>${message}</span>`;
    container.appendChild(toast);
    refreshIcons(toast);
    setTimeout(() => {
        toast.style.animation = 'toast-out 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards';
        setTimeout(() => toast.remove(), 400);
    }, 3000);
}

const ClassTallyApp = (function () {
    let modalCallback = null;
    let timerInterval = null;
    let rankingDebounceTimeout = null;

    // --- Standardized Sets Library + Read-only Legacy Migration ---
    const DB_NAME = 'ClassTallyDB';
    const DB_VER = 1;
    const STATE_STORE = 'game_state';
    const SETS_STORE = 'class_sets';
    let ctSetsLib = null;
    let ctInitializing = true;
    let ctApplyingWorkspace = false;

    function normalizeStudentsList(list) {
        return (Array.isArray(list) ? list : []).map(s => ({
            ...s,
            cardColor: s?.cardColor || '#1EB2B8',
            avatar: s?.avatar || '😀',
            goodLogs: Array.isArray(s?.goodLogs) ? s.goodLogs : [],
            badLogs: Array.isArray(s?.badLogs) ? s.badLogs : [],
            isAbsent: Boolean(s?.isAbsent)
        }));
    }

    const PIV_GRADIENT_MAP = {
        '#1EB2B8': 'linear-gradient(155deg, #1EB2B8 0%, #4FC3F7 100%)',
        '#4FC3F7': 'linear-gradient(155deg, #4FC3F7 0%, #9B72F2 100%)',
        '#F46197': 'linear-gradient(155deg, #F46197 0%, #FFD166 100%)',
        '#FF8E53': 'linear-gradient(155deg, #FF8E53 0%, #F46197 100%)',
        '#FFD166': 'linear-gradient(155deg, #FFD166 0%, #FF8E53 100%)',
        '#38D9C0': 'linear-gradient(155deg, #38D9C0 0%, #1EB2B8 100%)',
        '#9B72F2': 'linear-gradient(155deg, #9B72F2 0%, #F46197 100%)',
        '#6E8EFB': 'linear-gradient(155deg, #6E8EFB 0%, #4FC3F7 100%)',
        '#FF6B8B': 'linear-gradient(155deg, #FF6B8B 0%, #FFA36C 100%)',
        '#5A6B9C': 'linear-gradient(155deg, #5A6B9C 0%, #4FC3F7 100%)',
        '#26C6DA': 'linear-gradient(155deg, #26C6DA 0%, #80DEEA 100%)',
        '#7ED957': 'linear-gradient(155deg, #7ED957 0%, #38D9C0 100%)',
        '#FF85C0': 'linear-gradient(155deg, #FF85C0 0%, #B388FF 100%)',
        '#B388FF': 'linear-gradient(155deg, #B388FF 0%, #7C4DFF 100%)',
        '#5C6BC0': 'linear-gradient(155deg, #5C6BC0 0%, #9B72F2 100%)',
        '#3949AB': 'linear-gradient(155deg, #3949AB 0%, #26C6DA 100%)',
        '#10B981': 'linear-gradient(155deg, #10B981 0%, #38D9C0 100%)',
        '#2E9E6E': 'linear-gradient(155deg, #2E9E6E 0%, #7ED957 100%)',
        '#FF7043': 'linear-gradient(155deg, #FF7043 0%, #FFD166 100%)',
        '#E63963': 'linear-gradient(155deg, #E63963 0%, #FF8E53 100%)',
        '#D946B8': 'linear-gradient(155deg, #D946B8 0%, #F46197 100%)',
        '#F4E04D': 'linear-gradient(155deg, #F4E04D 0%, #7ED957 100%)',
        '#A47148': 'linear-gradient(155deg, #A47148 0%, #FFD166 100%)',
        '#37416B': 'linear-gradient(155deg, #37416B 0%, #6E8EFB 100%)',
        // Legacy saved palette mappings
        '#3B82F6': 'linear-gradient(155deg, #4FC3F7 0%, #6E8EFB 100%)',
        '#0EA5E9': 'linear-gradient(155deg, #4FC3F7 0%, #1EB2B8 100%)',
        '#06B6D4': 'linear-gradient(155deg, #26C6DA 0%, #4FC3F7 100%)',
        '#14B8A6': 'linear-gradient(155deg, #1EB2B8 0%, #38D9C0 100%)',
        '#22C55E': 'linear-gradient(155deg, #38D9C0 0%, #7ED957 100%)',
        '#84CC16': 'linear-gradient(155deg, #7ED957 0%, #FFD166 100%)',
        '#EAB308': 'linear-gradient(155deg, #FFD166 0%, #FF8E53 100%)',
        '#F97316': 'linear-gradient(155deg, #FF8E53 0%, #F46197 100%)',
        '#EF4444': 'linear-gradient(155deg, #FF6B8B 0%, #FF8E53 100%)',
        '#FDA4AF': 'linear-gradient(155deg, #FF8EB0 0%, #FFD166 100%)',
        '#EC4899': 'linear-gradient(155deg, #F46197 0%, #FF8E53 100%)',
        '#D946EF': 'linear-gradient(155deg, #D972F2 0%, #F46197 100%)',
        '#A855F7': 'linear-gradient(155deg, #9B72F2 0%, #F46197 100%)',
        '#8B5CF6': 'linear-gradient(155deg, #9B72F2 0%, #4FC3F7 100%)',
        '#64748B': 'linear-gradient(155deg, #5A6B9C 0%, #8FA0CC 100%)',
        '#0F172A': 'linear-gradient(155deg, #3A4975 0%, #5A6B9C 100%)',
        '#FFFFFF': 'linear-gradient(155deg, #E8F4FA 0%, #FDECF3 100%)'
    };

    function shiftHexColor(hex, amount) {
        const clean = String(hex).replace('#', '');
        if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '#4FC3F7';
        const r = Math.max(0, Math.min(255, parseInt(clean.slice(0, 2), 16) + amount));
        const g = Math.max(0, Math.min(255, parseInt(clean.slice(2, 4), 16) + amount));
        const b = Math.max(0, Math.min(255, parseInt(clean.slice(4, 6), 16) + amount));
        const toHex = n => n.toString(16).padStart(2, '0');
        return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
    }

    function getCardGradient(hex) {
        if (!hex) return getCardGradient('#1EB2B8');
        const key = String(hex).toUpperCase();
        const base = key === '#FFFFFF' ? '#EEF2F9' : key;
        const clean = base.replace('#', '');
        if (/^[0-9A-F]{6}$/.test(clean)) {
            const top = shiftHexColor(base, 14);
            const bottom = shiftHexColor(base, -20);
            return `linear-gradient(155deg, ${top} 0%, ${base} 55%, ${bottom} 100%)`;
        }
        return `linear-gradient(155deg, ${hex} 0%, ${hex} 100%)`;
    }

    function renderStickerChips(s) {
        const goodCount = s.goodLogs.length;
        const badCount = s.badLogs.length;
        if (goodCount === 0 && badCount === 0) {
            return '<span class="text-[11px] font-bold self-center w-full text-center mt-2 uppercase tracking-wider opacity-45" style="color: var(--piv-ink-muted);">No stickers yet</span>';
        }
        const goodHtml = s.goodLogs.map(e => `<span onclick="event.stopPropagation(); ClassTallyApp.Student.removeLastPoint(${s.id},'good')" class="tally-item select-none cursor-pointer">${e}</span>`).join('');
        const badHtml = s.badLogs.map(e => `<span onclick="event.stopPropagation(); ClassTallyApp.Student.removeLastPoint(${s.id},'bad')" class="tally-item select-none grayscale opacity-80 hover:opacity-100 cursor-pointer">${e}</span>`).join('');
        return goodHtml + badHtml;
    }

    function readLegacyClassTallyIDB() {
        if (typeof indexedDB === 'undefined') return Promise.resolve({ sets: [], workspace: null });
        return new Promise((resolve) => {
            try {
                const req = indexedDB.open(DB_NAME, DB_VER);
                req.onupgradeneeded = (e) => {
                    const db = e.target.result;
                    if (!db.objectStoreNames.contains(STATE_STORE)) db.createObjectStore(STATE_STORE);
                    if (!db.objectStoreNames.contains(SETS_STORE)) db.createObjectStore(SETS_STORE, { keyPath: 'id', autoIncrement: true });
                };
                req.onsuccess = () => {
                    const db = req.result;
                    const out = { sets: [], workspace: null };
                    const tasks = [];
                    if (db.objectStoreNames.contains(SETS_STORE)) {
                        tasks.push(new Promise((res) => {
                            try {
                                const tx = db.transaction(SETS_STORE, 'readonly');
                                const r = tx.objectStore(SETS_STORE).getAll();
                                r.onsuccess = () => { out.sets = r.result || []; res(); };
                                r.onerror = () => res();
                            } catch (_) { res(); }
                        }));
                    }
                    if (db.objectStoreNames.contains(STATE_STORE)) {
                        tasks.push(new Promise((res) => {
                            try {
                                const tx = db.transaction(STATE_STORE, 'readonly');
                                const r = tx.objectStore(STATE_STORE).getAll();
                                r.onsuccess = () => { out.workspace = (r.result && r.result[0]) || null; res(); };
                                r.onerror = () => res();
                            } catch (_) { res(); }
                        }));
                    }
                    Promise.all(tasks).then(() => {
                        try { db.close(); } catch (_) {}
                        resolve(out);
                    });
                };
                req.onerror = () => resolve({ sets: [], workspace: null });
            } catch (_) {
                resolve({ sets: [], workspace: null });
            }
        });
    }

    function normalizeClassSetRecord(s, fallbackPrefix = 'ct') {
        if (!s || typeof s !== 'object') return null;
        const inner = (s.data && typeof s.data === 'object') ? s.data : s;
        const students = normalizeStudentsList(inner.students || s.students);
        const good = inner.good || s.good || '⭐️';
        const bad = inner.bad || s.bad || '⚠️';
        const title = String(s.title || s.name || 'Untitled Class').trim() || 'Untitled Class';
        const ts = s.lastUsed || s.updatedAt || s.updated || s.createdAt || Date.now();
        return {
            ...s,
            id: s.id !== undefined && s.id !== null ? s.id : `${fallbackPrefix}_${Date.now()}`,
            title,
            name: title,
            students,
            good,
            bad,
            createdAt: s.createdAt || ts,
            updatedAt: s.updatedAt || ts,
            lastUsed: s.lastUsed || ts,
            usageCount: s.usageCount || 0
        };
    }

    const State = {
        students: [],
        rules: [],
        className: 'Class Tally',
        modalView: 'type',
        soundEnabled: true,
        isGoodDropdownOpen: false,
        isBadDropdownOpen: false,
        currentGood: '⭐️',
        currentBad: '⚠️',
        currentStrokeColor: '#2B3759',
        currentStrokeWidth: 14,
        currentCardColor: '#1EB2B8',
        currentAvatar: '😀',
        activeAvatarCategory: 'all',
        timerSeconds: 0,
        isPicking: false,
        cardSize: 1,
        isAutoFit: true,
        showRankings: false,
        editingStudentId: null,
        showAbsent: false,
        viewMode: 'grid', // grid, list
        isLiveRanking: false,

        // NEW STATE PROPERTY FOR NON-REPEATING PICKER
        pickedQueue: [],

        CARD_COLORS: [
            { name: 'Crimson Rose', hex: '#E63963', bg: 'bg-[#E63963]' },
            { name: 'Coral', hex: '#FF6B8B', bg: 'bg-[#FF6B8B]' },
            { name: 'Tangerine', hex: '#FF7043', bg: 'bg-[#FF7043]' },
            { name: 'Peach Orange', hex: '#FF8E53', bg: 'bg-[#FF8E53]' },
            { name: 'Sunny Yellow', hex: '#FFD166', bg: 'bg-[#FFD166]' },
            { name: 'Lemon Fizz', hex: '#F4E04D', bg: 'bg-[#F4E04D]' },
            { name: 'Lime Pop', hex: '#7ED957', bg: 'bg-[#7ED957]' },
            { name: 'Emerald', hex: '#10B981', bg: 'bg-[#10B981]' },
            { name: 'Forest', hex: '#2E9E6E', bg: 'bg-[#2E9E6E]' },
            { name: 'Mint Pop', hex: '#38D9C0', bg: 'bg-[#38D9C0]' },
            { name: 'Bright Teal', hex: '#1EB2B8', bg: 'bg-[#1EB2B8]' },
            { name: 'Aqua', hex: '#26C6DA', bg: 'bg-[#26C6DA]' },
            { name: 'Sky Blue', hex: '#4FC3F7', bg: 'bg-[#4FC3F7]' },
            { name: 'Periwinkle', hex: '#6E8EFB', bg: 'bg-[#6E8EFB]' },
            { name: 'Royal Indigo', hex: '#5C6BC0', bg: 'bg-[#5C6BC0]' },
            { name: 'Ocean Navy', hex: '#3949AB', bg: 'bg-[#3949AB]' },
            { name: 'Lavender', hex: '#B388FF', bg: 'bg-[#B388FF]' },
            { name: 'Berry Purple', hex: '#9B72F2', bg: 'bg-[#9B72F2]' },
            { name: 'Berry Magenta', hex: '#D946B8', bg: 'bg-[#D946B8]' },
            { name: 'Candy Pink', hex: '#F46197', bg: 'bg-[#F46197]' },
            { name: 'Bubblegum', hex: '#FF85C0', bg: 'bg-[#FF85C0]' },
            { name: 'Cocoa Warm', hex: '#A47148', bg: 'bg-[#A47148]' },
            { name: 'Slate Blue', hex: '#5A6B9C', bg: 'bg-[#5A6B9C]' },
            { name: 'Midnight', hex: '#37416B', bg: 'bg-[#37416B]' },
        ],

        AVATAR_CATEGORIES: [
            { id: 'all', label: 'All' },
            { id: 'faces', label: 'Faces', items: [
                '😀', '😄', '😁', '😆', '😂', '🤣', '😊', '😇', '🙂', '😉', '😌', '😍',
                '🥰', '😘', '😋', '😛', '😜', '🤪', '😎', '🤓', '🧐', '🤩', '🥳', '🤠',
                '😺', '😸', '😹', '😻', '😴', '🤔', '🤭', '🤫', '🫡', '🥹', '🤗', '😲'
            ]},
            { id: 'animals', label: 'Animals', items: [
                '🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐻‍❄️', '🐨', '🐯', '🦁',
                '🐮', '🐷', '🐸', '🐵', '🐒', '🐔', '🐧', '🐦', '🐤', '🦆', '🦅', '🦉',
                '🦩', '🦚', '🦜', '🐺', '🦝', '🦥', '🦦', '🦔', '🦇', '🐴', '🦄', '🐝',
                '🐛', '🦋', '🐞', '🐢', '🐍', '🦎', '🦖', '🦕', '🐙', '🦑', '🦀', '🐬',
                '🐳', '🦈', '🐊', '🐘', '🦒', '🦓', '🦘', '🦙'
            ]},
            { id: 'fantasy', label: 'Fantasy', items: [
                '🤖', '👾', '👽', '👻', '💀', '🤡', '👹', '👺', '🧞', '🧚', '🧙', '🧝',
                '🧛', '🧜', '🦸', '🦹', '🧑‍🚀', '🥷', '👑', '🔮', '🪄', '🐉', '🐲', '⚔️',
                '🛡️', '🏴‍☠️'
            ]},
            { id: 'sports', label: 'Play', items: [
                '⚽️', '🏀', '🏈', '⚾️', '🎾', '🏐', '🏉', '🏓', '🏸', '🏒', '🥊', '🥋',
                '🎯', '🎳', '🎮', '🕹️', '🎲', '♟️', '🧩', '🎨', '🎭', '🎬', '🎤', '🎧',
                '🎸', '🎹', '🥁', '🎺', '🎷', '🎻', '🏆', '🥇', '🏅', '🚀', '🛸', '🏎️',
                '🛹', '🚲', '⛵️', '✈️'
            ]},
            { id: 'food', label: 'Food', items: [
                '🍕', '🍔', '🍟', '🌭', '🌮', '🌯', '🥪', '🍿', '🥨', '🧀', '🥚', '🥞',
                '🧇', '🍦', '🍧', '🍨', '🍩', '🍪', '🎂', '🧁', '🍰', '🍫', '🍬', '🍭',
                '🍎', '🍏', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓', '🫐', '🍒', '🍑', '🍍',
                '🥝', '🥑', '🧋', '🧃'
            ]},
            { id: 'nature', label: 'Nature', items: [
                '🌈', '☀️', '🌙', '⭐️', '🌟', '✨', '💫', '⚡️', '🔥', '❄️', '💧', '🌊',
                '☁️', '🌪️', '🌻', '🌸', '🌺', '🌹', '🌷', '🌼', '🍀', '🌿', '🌵', '🌴',
                '🍄', '🍁', '💎', '🎈', '🎉', '🎊', '📚', '✏️', '💡', '🔬', '🔭', '🎵'
            ]},
        ],

        AVATARS: [],

        GOOD_EMOJIS: [
            '⭐️', '🌟', '✨', '💫', '❤️', '🧡', '💛', '💚', '💙', '💜', '🔥', '💯', '🏆', '🥇', '🥈', '🥉',
            '🏅', '🎖️', '🚀', '💎', '🦄', '👑', '🌈', '☀️', '🌻', '🌸', '🌹', '🍀', '🍎', '🍓', '🍒', '🍭',
            '🍬', '🍪', '🍩', '🍦', '🍕', '🍔', '🍟', '🍿', '⚽️', '🏀', '🏈', '⚾️', '🎾', '🏐', '🏉', '🎱',
            '🥊', '🥋', '🎮', '🎯', '🧩', '🎨', '🎬', '🎤', '🎧', '🎸', '🎹', '🥁', '🎺', '🎷', '🎻', '📚',
            '💡', '🔦', '🕯️', '🧱', '🧬', '🔬', '🔭', '📡', '🩺', '💊', '🩹', '🩸', '🦠', '🧼', '🧹', '🧺',
            '🧻', '🚿', '🛁', '🛀', '🧴', '🪒', '🧱', '🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨',
            '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🐔', '🐧', '🐦', '🐤', '🦆', '🦅', '🦉', '🦇', '🐺', '🐗',
            '🐴', '🦄', '🐝', '🐛', '🦋', '🐌', '🐞', '🐜', '🦟', '🦗', '🕷️', '🕸️', '🦂', '🐢', '🐍', '🦎',
            '👍', '👏', '🙌', '🫶', '🤝', '💪', '🙏', '🫡', '🤩', '😍', '🥰', '🥳', '😎', '🤓', '🤠'
        ],
        BAD_EMOJIS: [
            '⚠️', '🛑', '⛔️', '🚫', '📛', '💢', '♨️', '📵', '🔞', '🔇', '🔈', '🔉', '🔊', '🔔', '🔕', '📢',
            '📣', '💤', '💭', '🗯️', '💬', '🕐', '🕑', '🕒', '🕓', '🕔', '🕕', '🕖', '🕗', '🕘', '🕙', '🕚',
            '🕛', '🕜', '🕝', '🕞', '🕟', '🕠', '🕡', '🕢', '🕣', '🕤', '🕥', '🕦', '🕧', '🐢', '🐌', '🙈',
            '🙉', '🙊', '🐵', '🐔', '🐧', '🐦', '🐤', '🦆', '🦅', '🦉', '🦇', '🐺', '🐗', '🐴', '🦄', '🐝',
            '🐛', '🦋', '🐌', '🐞', '🐜', '🦟', '🦗', '🕷️', '🕸️', '🦂', '🐢', '🐍', '🦎', '🦖', '🦕', '🐙',
            '🦑', '🦐', '🦞', '🦀', '🐡', '🐠', '🐟', '🐬', '🐳', '🐋', '🦈', '🐊', '🐅', '🐆', '🦓', '🦍',
            '🦧', '🐘', '🦛', '🦏', '🐪', '🐫', '🦒', '🦘', '🐃', '🐂', '🐄', '🐎', '🐖', '🐏', '🐑', '🦙',
            '🐐', '🦌', '🐕', '🐩', '🦮', '🐕‍🦺', '🐈', '🐈‍⬛', '🐓', '🦃', '🦚', '🦜', '🦢', '🦩', '🕊️',
            '🐇', '🦝', '🦨', '🦡', '🦦', '🦥', '🐁', '🐀', '🐿️', '🦔', '🐾', '🐉', '🐲', '🌵', '🎄', '🌲',
            '🌳', '🌴', '🌱', '🌿', '☘️', '🍀', '🎍', '🎋', '🍃', '🍂', '🍁', '🍄', '🐚', '🌾', '💐', '🌷',
            '🌹', '🥀', '🌺', '🌸', '🌼', '🌻', '🌞', '🌝', '🌛', '🌜', '🌚', '🌕', '🌖', '🌗', '🌘', '🌑',
            '🌒', '🌓', '🌔', '🌙', '🌎', '🌍', '🌏', '🪐', '💫', '⭐️', '🌟', '✨', '⚡️', '☄️', '💥', '🔥',
            '🌪️', '🌈', '☀️', '🌤️', '⛅️', '🌥️', '☁️', '🌦️', '🌧️', '⛈️', '🌩️', '🌨️', '❄️', '☃️', '⛄️',
            '🌬️', '💨', '💧', '💦', '☔️', '☂️', '🌊', '🌫️', '🍏', '🍎', '🍐', '🍊', '🍋', '🍌', '🍉', '🍇',
            '🍓', '🍈', '🍒', '🍑', '🥭', '🍍', '🥥', '🥝', '🍅', '🍆', '🥑', '🥦', '🥬', '🥒', '🥒', '🌶️', '🌽',
            '🥕', '🧄', '🧅', '🥔', '🍠', '🥐', '🥯', '🍞', '🥖', '🥨', '🧀', '🥚', '🍳', '🧈', '🥞', '🧇',
            '🥓', '🥩', '🍗', '🍖', '🦴', '🌭', '🍔', '🍟', '🍕', '🥪', '🥙', '🧆', '🌮', '🌯', '🥗', '🥘',
            '🗑️', '🪫', '🔌', '🔋', '💣', '🧨', '🪓', '🔪', '🗡️', '⚔️', '🛡️', '🚬', '⚰️', '⚱️', '🏺', '🔮',
            '👎', '👊', '🤛', '🤜', '🤚', '🖐️', '✋', '🖖', '🤏', '✌️', '🤞', '🤟', '🤘', '🤙'
        ],
    };

    // Flatten and deduplicate avatar categories into State.AVATARS
    State.AVATARS = Array.from(new Set(
        State.AVATAR_CATEGORIES.flatMap(cat => cat.items || [])
    ));


    // --- TEAMS MODULE ---
    const Teams = {
        generate: () => {
            if (State.students.length < 2) return console.error("Need at least 2 students!");
            const countInput = document.getElementById('team-count');
            let numTeams = parseInt(countInput.value);
            if (isNaN(numTeams) || numTeams < 2) numTeams = 2;
            if (numTeams > State.students.length) numTeams = State.students.length;

            const shuffled = [...State.students].sort(() => 0.5 - Math.random());
            const teams = Array.from({ length: numTeams }, () => []);
            shuffled.forEach((student, index) => teams[index % numTeams].push(student));

            Teams.render(teams);
            Audio.playMilestone();
            confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
        },

        render: (teams) => {
            const container = document.getElementById('team-results');
            const gradients = [
                'linear-gradient(135deg, #1EB2B8 0%, #4FC3F7 100%)',
                'linear-gradient(135deg, #F46197 0%, #FFD166 100%)',
                'linear-gradient(135deg, #4FC3F7 0%, #9B72F2 100%)',
                'linear-gradient(135deg, #FF8E53 0%, #F46197 100%)',
                'linear-gradient(135deg, #38D9C0 0%, #7ED957 100%)'
            ];

            container.innerHTML = teams.map((team, i) => {
                const idx = i % gradients.length;
                const membersHtml = team.map(s => `
                    <div class="flex items-center gap-3 p-3 piv-log-tray mb-2 transform transition-transform hover:scale-[1.02]">
                        <span class="text-2xl filter drop-shadow-sm">${s.avatar || '😀'}</span>
                        ${s.signatureData ? `<img src="${s.signatureData}" class="h-6 w-auto opacity-90" />` : `<span class="font-bold truncate" style="color: var(--piv-ink);">${s.name}</span>`}
                    </div>
                `).join('');

                return `
                    <div class="piv-team-card animate-pop-in" style="animation-delay: ${i * 0.08}s; animation-fill-mode: both;">
                        <div class="px-6 py-4 flex justify-between items-center text-white" style="background: ${gradients[idx]};">
                            <h4 class="font-black text-xl tracking-tight">Team ${i + 1}</h4>
                            <span class="text-xs bg-white px-3 py-1 rounded-full font-black" style="color: var(--piv-ink); box-shadow: 2px 2px 0 rgba(90,107,156,0.35);">${team.length}</span>
                        </div>
                        <div class="p-5">${membersHtml}</div>
                    </div>
                `;
            }).join('');
            refreshIcons(container);
        }
    };

    // --- TIMER MODULE ---
    const Timer = {
        toggle: () => {
            const overlay = document.getElementById('timer-overlay');
            if (overlay.classList.contains('hidden')) {
                overlay.classList.remove('hidden');
                if (State.timerSeconds === 0) Timer.add(5);
            } else {
                overlay.classList.add('hidden');
                Timer.stop();
            }
        },
        add: (m) => { Timer.stop(); State.timerSeconds += m * 60; Timer.updateDisplay(); Timer.start(); },
        reset: () => { Timer.stop(); State.timerSeconds = 0; Timer.updateDisplay(); },
        start: () => {
            if (timerInterval) clearInterval(timerInterval);
            timerInterval = setInterval(() => {
                if (State.timerSeconds > 0) {
                    State.timerSeconds--;
                    Timer.updateDisplay();
                    Audio.playTick();
                }
                else {
                    Timer.stop();
                    Audio.playMilestone();
                    console.error("Time's up! Timer stopped.");
                }
            }, 1000);
        },
        stop: () => { if (timerInterval) clearInterval(timerInterval); timerInterval = null; },
        updateDisplay: () => {
            const m = Math.floor(State.timerSeconds / 60).toString().padStart(2, '0');
            const s = (State.timerSeconds % 60).toString().padStart(2, '0');
            const display = document.getElementById('timer-display');
            if (display) display.textContent = `${m}:${s}`;
        }
    };

    // --- CANVAS DRAWING ---
    const CanvasDraw = {
        canvas: null, ctx: null, isDrawing: false, lastX: 0, lastY: 0, hasDrawn: false,
        init: (id) => {
            CanvasDraw.canvas = document.getElementById(id);
            if (!CanvasDraw.canvas) return;
            CanvasDraw.ctx = CanvasDraw.canvas.getContext('2d');
            CanvasDraw.ctx.lineWidth = State.currentStrokeWidth;
            CanvasDraw.ctx.lineCap = 'round';
            CanvasDraw.ctx.strokeStyle = State.currentStrokeColor;

            ['mousedown', 'mousemove', 'mouseup', 'mouseout'].forEach(evt => CanvasDraw.canvas.addEventListener(evt, e => {
                if (evt === 'mousedown') CanvasDraw.startDraw(e); else if (evt === 'mousemove') CanvasDraw.draw(e); else CanvasDraw.stopDraw();
            }));

            ['touchstart', 'touchmove', 'touchend'].forEach(evt => CanvasDraw.canvas.addEventListener(evt, e => {
                if (evt !== 'touchend') e.preventDefault();
                const touch = e.touches[0];
                if (evt === 'touchstart') CanvasDraw.startDraw(touch); else if (evt === 'touchmove') CanvasDraw.draw(touch); else CanvasDraw.stopDraw();
            }));
            CanvasDraw.updateUISelectors();
        },
        setStrokeColor: (c) => { State.currentStrokeColor = c; if (CanvasDraw.ctx) CanvasDraw.ctx.strokeStyle = c; CanvasDraw.updateUISelectors(); },
        setStrokeWidth: (w) => { State.currentStrokeWidth = w; if (CanvasDraw.ctx) CanvasDraw.ctx.lineWidth = w; CanvasDraw.updateUISelectors(); },
        updateUISelectors: () => {
            document.querySelectorAll('#content-draw button[id^="color-"]').forEach(btn => {
                btn.classList.remove('ring-4', 'ring-offset-2', 'ring-slate-300');
                const hex = State.currentStrokeColor.substring(1).toUpperCase();
                if (btn.id.includes(hex)) {
                    btn.classList.add('ring-4', 'ring-offset-2', 'ring-slate-300');
                }
            });
        },
        resizeObserver: new ResizeObserver(entries => {
            for (let entry of entries) {
                if (!CanvasDraw.canvas) continue;

                const { width, height } = entry.contentRect;
                let imgData = CanvasDraw.hasDrawn ? CanvasDraw.getSignature() : null;

                CanvasDraw.canvas.width = width;
                CanvasDraw.canvas.height = height;

                if (CanvasDraw.ctx) {
                    CanvasDraw.ctx.lineWidth = State.currentStrokeWidth;
                    CanvasDraw.ctx.lineCap = 'round';
                    CanvasDraw.ctx.strokeStyle = State.currentStrokeColor;
                }

                if (imgData) {
                    const img = new Image();
                    img.onload = () => CanvasDraw.ctx.drawImage(img, 0, 0, width, height);
                    img.src = imgData;
                }
            }
        }),
        startDraw: (e) => { CanvasDraw.isDrawing = true;[CanvasDraw.lastX, CanvasDraw.lastY] = CanvasDraw.getCoords(e); CanvasDraw.hasDrawn = true; },
        draw: (e) => {
            if (!CanvasDraw.isDrawing || !CanvasDraw.ctx) return;
            CanvasDraw.ctx.beginPath(); CanvasDraw.ctx.moveTo(CanvasDraw.lastX, CanvasDraw.lastY);
            const [nx, ny] = CanvasDraw.getCoords(e); CanvasDraw.ctx.lineTo(nx, ny); CanvasDraw.ctx.stroke();
            [CanvasDraw.lastX, CanvasDraw.lastY] = [nx, ny];
        },
        stopDraw: () => { CanvasDraw.isDrawing = false; },
        getCoords: (e) => {
            const r = CanvasDraw.canvas.getBoundingClientRect();
            const clientX = e.clientX !== undefined ? e.clientX : (e.targetTouches ? e.targetTouches[0].clientX : 0);
            const clientY = e.clientY !== undefined ? e.clientY : (e.targetTouches ? e.targetTouches[0].clientY : 0);
            return [clientX - r.left, clientY - r.top];
        },
        clear: () => {
            if (!CanvasDraw.ctx) return;
            CanvasDraw.ctx.clearRect(0, 0, CanvasDraw.canvas.width, CanvasDraw.canvas.height);
            CanvasDraw.hasDrawn = false;
        },
        getSignature: () => CanvasDraw.canvas.toDataURL('image/png')
    };

    document.addEventListener('DOMContentLoaded', () => {
        const canvas = document.getElementById('signature-canvas');
        if (canvas) {
            const rect = canvas.getBoundingClientRect();
            canvas.width = rect.width;
            canvas.height = rect.height;
        }
    });

    // --- AUDIO (REPLACEMENT) ---
    const Audio = {
        ctx: null,
        init: () => {
            if (!Audio.ctx) {
                Audio.ctx = new (window.AudioContext || window.webkitAudioContext)();
            }
        },
        playTone: (freq, type, duration) => {
            if (!State.soundEnabled) return;
            Audio.init();
            if (Audio.ctx.state === 'suspended') Audio.ctx.resume();

            const osc = Audio.ctx.createOscillator();
            const gain = Audio.ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, Audio.ctx.currentTime);

            gain.gain.setValueAtTime(0, Audio.ctx.currentTime);
            gain.gain.linearRampToValueAtTime(0.1, Audio.ctx.currentTime + 0.01);
            gain.gain.linearRampToValueAtTime(0, Audio.ctx.currentTime + duration);

            osc.connect(gain);
            gain.connect(Audio.ctx.destination);
            osc.start();
            osc.stop(Audio.ctx.currentTime + duration + 0.05);
        },
        playGood: () => { if (!State.soundEnabled) return; Audio.playTone(880, 'sine', 0.1); setTimeout(() => Audio.playTone(1320, 'sine', 0.15), 100); },
        playBad: () => { if (!State.soundEnabled) return; Audio.playTone(150, 'sawtooth', 0.3); },
        playMilestone: () => { if (!State.soundEnabled) return;[523, 659, 784, 1046].forEach((f, i) => setTimeout(() => Audio.playTone(f, 'triangle', 0.2), i * 80)); },
        playTick: () => { if (!State.soundEnabled) return; Audio.playTone(800, 'square', 0.05); },
        playMassAction: (t) => { if (!State.soundEnabled) return; if (t === 'good') Audio.playMilestone(); else Audio.playBad(); }
    };

    // --- PERSISTENCE ---
    const Persistence = {
        getWorkspaceData: () => ({
            students: State.students,
            sound: State.soundEnabled,
            good: State.currentGood,
            bad: State.currentBad,
            pickedQueue: State.pickedQueue,
            cardSize: State.cardSize,
            isAutoFit: State.isAutoFit,
            showAbsent: State.showAbsent,
            viewMode: State.viewMode
        }),
        applyWorkspaceData: (o, ctx = {}) => {
            ctApplyingWorkspace = true;
            try {
                if (o && typeof o === 'object') {
                    State.students = normalizeStudentsList(o.students || []);
                    if (o.sound !== undefined) State.soundEnabled = o.sound;
                    if (o.good) State.currentGood = o.good;
                    if (o.bad) State.currentBad = o.bad;
                    State.pickedQueue = ctx && ctx.source === 'library' ? [] : (Array.isArray(o.pickedQueue) ? o.pickedQueue : []);
                    if (o.cardSize !== undefined) State.cardSize = o.cardSize || 1;
                    if (o.isAutoFit !== undefined) State.isAutoFit = !!o.isAutoFit;
                    if (o.showAbsent !== undefined) State.showAbsent = !!o.showAbsent;
                    if (o.viewMode) State.viewMode = o.viewMode;
                } else {
                    State.students = [];
                    State.pickedQueue = [];
                }
                const studentIds = State.students.map(s => s.id);
                State.pickedQueue = State.pickedQueue.filter(id => studentIds.includes(id));
                if (State.pickedQueue.length > State.students.length) State.pickedQueue = [];
                State.showRankings = false;

                if (!ctInitializing) {
                    UI.initEmojiPickers();
                    UI.updateViewModeUI();
                    UI.updateAutoFitUI();
                    UI.updateShowAbsentUI();
                    const soundBtn = document.getElementById('btn-sound');
                    if (soundBtn) soundBtn.innerHTML = State.soundEnabled ? '<i data-lucide="volume-2" class="w-4 h-4"></i>' : '<i data-lucide="volume-x" class="w-4 h-4 text-[#F46197]"></i>';
                    UI.render();
                    if (State.isAutoFit) UI.calculateAutoFitScale();
                    else UI.setCardSize(State.cardSize);
                }
            } finally {
                ctApplyingWorkspace = false;
            }
        },
        save: () => {
            if (ctInitializing || ctApplyingWorkspace || !ctSetsLib) return;
            ctSetsLib.markDirty();
        },
        initSets: async () => {
            ctSetsLib = window.KlassKitSets.create({
                id: 'class-tally-sets',
                appId: 'class-tally',
                title: 'My Classes',
                accentColor: 'blue',
                unitLabel: 'class',
                unitLabelPlural: 'classes',
                untitledLabel: 'Untitled Class',
                unsavedSessionLabel: 'Unsaved Class',
                mountBar: '#sets-library-slot',
                barVariant: 'inline',
                themeClass: 'ct-sets-theme',
                storageKey: 'klasskit_class_tally_workspace_v1',
                libraryKey: 'klasskit_class_tally_sets_v1',
                cloudToolKey: 'class_tally',
                useToolSetsTable: true,
                prepareCloudSet: (s) => normalizeClassSetRecord(s) || s,
                hydrateCloudSet: (s) => normalizeClassSetRecord(s) || s,
                enableCtrlS: true,
                onToast: showToast,
                getWorkspace: () => Persistence.getWorkspaceData(),
                applyWorkspace: (ws, ctx) => Persistence.applyWorkspaceData(ws, ctx),
                createBlankWorkspace: () => Persistence.applyWorkspaceData({
                    students: [],
                    sound: State.soundEnabled,
                    good: State.currentGood,
                    bad: State.currentBad,
                    pickedQueue: [],
                    cardSize: State.cardSize,
                    isAutoFit: State.isAutoFit,
                    showAbsent: false,
                    viewMode: State.viewMode
                }, { source: 'blank' }),
                isWorkspacePristine: (ws) => !ws || !Array.isArray(ws.students) || ws.students.length === 0,
                serializeSet: (ws) => ({
                    students: normalizeStudentsList(ws?.students || []),
                    good: ws?.good || State.currentGood || '⭐️',
                    bad: ws?.bad || State.currentBad || '⚠️'
                }),
                deserializeSet: (rec) => {
                    const inner = (rec && rec.data && typeof rec.data === 'object') ? rec.data : (rec || {});
                    return {
                        students: normalizeStudentsList(inner.students || rec?.students || []),
                        good: inner.good || rec?.good || '⭐️',
                        bad: inner.bad || rec?.bad || '⚠️'
                    };
                },
                getSetMeta: (rec) => {
                    const inner = (rec && rec.data && typeof rec.data === 'object') ? rec.data : (rec || {});
                    const count = Array.isArray(inner.students) ? inner.students.length : (Array.isArray(rec?.students) ? rec.students.length : 0);
                    return `${count} student${count === 1 ? '' : 's'}`;
                },
                legacyImport: async ({ currentSets, currentWorkspace, deletedIds }) => {
                    const deleted = (deletedIds && typeof deletedIds === 'object' && !Array.isArray(deletedIds)) ? deletedIds : {};
                    const existingIds = new Set((currentSets || []).map(s => String(s.id)));
                    const importedSets = [];
                    let legacyWs = null;

                    // 1. Non-destructive read from IndexedDB ClassTallyDB
                    const idbData = await readLegacyClassTallyIDB();
                    for (let i = 0; i < (idbData.sets || []).length; i++) {
                        const raw = idbData.sets[i];
                        if (!raw || typeof raw !== 'object') continue;
                        const id = raw.id != null ? `legacy-ct-idb-${raw.id}` : `legacy-ct-idb-${i}`;
                        if (deleted[id] || existingIds.has(id)) continue;
                        const norm = normalizeClassSetRecord({ ...raw, id }, 'legacy-ct-idb');
                        if (norm) {
                            importedSets.push(norm);
                            existingIds.add(id);
                        }
                    }

                    // 2. Non-destructive read from prog_class_tally_sets localStorage key
                    try {
                        const rawSets = localStorage.getItem('prog_class_tally_sets');
                        if (rawSets) {
                            const parsedSets = JSON.parse(rawSets);
                            const arr = Array.isArray(parsedSets) ? parsedSets : (Array.isArray(parsedSets?.sets) ? parsedSets.sets : []);
                            for (let i = 0; i < arr.length; i++) {
                                const raw = arr[i];
                                if (!raw || typeof raw !== 'object') continue;
                                const id = raw.id != null ? String(raw.id) : `legacy-ct-ls-${i}`;
                                if (deleted[id] || existingIds.has(id)) continue;
                                const norm = normalizeClassSetRecord({ ...raw, id }, 'legacy-ct-ls');
                                if (norm) {
                                    importedSets.push(norm);
                                    existingIds.add(id);
                                }
                            }
                        }
                    } catch (_) {}

                    // 3. Non-destructive read from legacy workspace localStorage keys
                    if (!currentWorkspace) {
                        for (const k of ['class_tally_v1', 'klasskit_tally_v5', 'klasskit_tally_v4_state', 'prog_class_tally']) {
                            try {
                                const raw = localStorage.getItem(k);
                                if (raw) {
                                    const parsed = JSON.parse(raw);
                                    if (parsed && typeof parsed === 'object') {
                                        legacyWs = parsed;
                                        break;
                                    }
                                }
                            } catch (_) {}
                        }
                        if (!legacyWs && idbData.workspace && typeof idbData.workspace === 'object') {
                            legacyWs = idbData.workspace;
                        }
                    }

                    if (!importedSets.length && !legacyWs) return null;
                    return { sets: importedSets, workspace: legacyWs };
                },
                cloudAdapter: {
                    loadAll: async () => {
                        let wsRaw = null;
                        let setsRaw = null;
                        try {
                            [wsRaw, setsRaw] = await Promise.all([
                                loadProgress('class_tally'),
                                loadProgress('class_tally_sets')
                            ]);
                        } catch (_) {}

                        const rawList = Array.isArray(setsRaw)
                            ? setsRaw
                            : (setsRaw && Array.isArray(setsRaw.sets) ? setsRaw.sets : []);
                        const sets = rawList.map((s, idx) => normalizeClassSetRecord(s, `cloud-ct-${idx}`)).filter(Boolean);
                        const meta = (setsRaw && !Array.isArray(setsRaw) && setsRaw.meta) ? setsRaw.meta : (wsRaw?.activeSetId ? { id: wsRaw.activeSetId } : null);
                        const deletedIds = (setsRaw && !Array.isArray(setsRaw) && setsRaw.deletedIds && typeof setsRaw.deletedIds === 'object' && !Array.isArray(setsRaw.deletedIds))
                            ? setsRaw.deletedIds
                            : {};
                        return {
                            workspace: (wsRaw && typeof wsRaw === 'object') ? wsRaw : null,
                            sets,
                            meta,
                            deletedIds
                        };
                    },
                    saveWorkspace: async (ws, { id, title, unsaved, deletedIds, sets, useToolSetsTable }) => {
                        const libPayload = {
                            meta: { id: id ?? null, title, unsaved: !!unsaved, updated: Date.now() },
                            deletedIds: deletedIds || {}
                        };
                        if (!useToolSetsTable) {
                            libPayload.sets = (sets || []).map(s => {
                                const norm = normalizeClassSetRecord(s);
                                return {
                                    ...norm,
                                    data: {
                                        students: norm.students || [],
                                        good: norm.good || '⭐️',
                                        bad: norm.bad || '⚠️'
                                    }
                                };
                            });
                        }
                        await Promise.all([
                            saveProgress('class_tally', { ...(ws || {}), activeSetId: id ?? null, updatedAt: Date.now() }),
                            saveProgress('class_tally_sets', libPayload)
                        ]);
                    }
                }
            });

            const boot = ctSetsLib.initLocal();
            if (boot && boot.workspace) {
                Persistence.applyWorkspaceData(boot.workspace, { source: 'local' });
            } else {
                State.students = normalizeStudentsList(State.students);
            }
            ctSetsLib.renderBar();
            await ctSetsLib.runLegacyImport();
            await ctSetsLib.syncFromCloud();
        }
    };

    // --- STUDENT LOGIC ---
    const Student = {
        addTyped: () => {
            const nameInput = document.getElementById('student-name-input');
            const canvas = document.getElementById('signature-canvas');
            const name = nameInput.value.trim();
            const view = State.modalView;

            if (view === 'type' && !name) {
                nameInput.focus();
                nameInput.classList.add('animate-shake', 'ring-2', 'ring-red-500', 'border-red-500');
                setTimeout(() => nameInput.classList.remove('animate-shake', 'ring-2', 'ring-red-500', 'border-red-500'), 500);
                return;
            }
            if (view === 'draw' && !CanvasDraw.hasDrawn) {
                canvas.classList.add('animate-shake', 'border-red-500', 'ring-2', 'ring-red-500');
                setTimeout(() => canvas.classList.remove('animate-shake', 'border-red-500', 'ring-2', 'ring-red-500'), 500);
                return;
            }

            // --- EDIT MODE ---
            if (State.editingStudentId) {
                const s = State.students.find(x => x.id === State.editingStudentId);
                if (s) {
                    s.name = view === 'type' ? name : (s.name || 'Artist');
                    s.signatureData = view === 'draw' ? CanvasDraw.getSignature() : null;
                    s.avatar = State.currentAvatar;
                    s.cardColor = State.currentCardColor;
                }
                State.editingStudentId = null;
                State.showRankings = false;
                document.getElementById('student-name-input').value = '';
                UI.hideStudentModal();
                CanvasDraw.clear();
                Persistence.save();
                UI.render();
                Audio.playGood();
                return;
            }

            // --- CREATE MODE ---
            const newStudent = {
                id: Date.now(),
                name: view === 'type' ? name : 'Artist',
                signatureData: view === 'draw' ? CanvasDraw.getSignature() : null,
                avatar: State.currentAvatar,
                goodLogs: [], badLogs: [],
                cardColor: State.currentCardColor,
                isAbsent: false
            };
            State.students.push(newStudent);
            State.showRankings = false;
            document.getElementById('student-name-input').value = '';
            UI.hideStudentModal();
            CanvasDraw.clear();
            Persistence.save();
            UI.render();
            Audio.playGood();
        },
        remove: (id) => UI.showConfirmationModal('Remove Student?', 'Are you sure you want to delete this student data?', 'Delete', (y) => {
            if (y) {
                State.students = State.students.filter(s => s.id !== id);
                // Remove from the pickedQueue as well
                State.pickedQueue = State.pickedQueue.filter(queueId => queueId !== id);
                State.showRankings = false;
                Persistence.save();
                UI.render();
            }
        }),

        addPoint: (id, type) => {
            const s = State.students.find(x => x.id === id); if (!s) return;
            if (type === 'good') {
                s.goodLogs.push(State.currentGood); Audio.playGood();
                if (s.goodLogs.length % 5 === 0) { UI.celebrate(id); Audio.playMilestone(); }
            } else {
                s.badLogs.push(State.currentBad); Audio.playBad();
                const card = document.getElementById(`card-${id}`);
                if (card) { card.classList.remove('animate-shake'); void card.offsetWidth; card.classList.add('animate-shake'); }
            }
            Persistence.save();
            UI.updateCardLogs(id);
            
            if (State.viewMode === 'list' && State.isLiveRanking) {
                if (rankingDebounceTimeout) clearTimeout(rankingDebounceTimeout);
                rankingDebounceTimeout = setTimeout(() => {
                    UI.render({ animate: false, useFlip: true });
                }, 1200);
            }
        },

        removeLastPoint: (id, type) => {
            const s = State.students.find(x => x.id === id); if (!s) return;
            if (type === 'good' && s.goodLogs.length > 0) s.goodLogs.pop();
            else if (type === 'bad' && s.badLogs.length > 0) s.badLogs.pop();
            Persistence.save();
            UI.updateCardLogs(id);

            if (State.viewMode === 'list' && State.isLiveRanking) {
                if (rankingDebounceTimeout) clearTimeout(rankingDebounceTimeout);
                rankingDebounceTimeout = setTimeout(() => {
                    UI.render({ animate: false, useFlip: true });
                }, 1200);
            }
        },

        emptyScore: (id) => {
            const s = State.students.find(x => x.id === id); if (!s) return;
            const total = s.goodLogs.length + s.badLogs.length;
            if (total === 0) return;
            UI.showConfirmationModal(
                'Reset Score?',
                `This will clear all ${total} point(s) for ${s.name}. This cannot be undone.`,
                'Reset',
                (yes) => {
                    if (yes) {
                        s.goodLogs = [];
                        s.badLogs = [];
                        Persistence.save();
                        UI.updateCardLogs(id);

                        if (State.viewMode === 'list' && State.isLiveRanking) {
                            if (rankingDebounceTimeout) clearTimeout(rankingDebounceTimeout);
                            rankingDebounceTimeout = setTimeout(() => {
                                UI.render({ animate: false, useFlip: true });
                            }, 1200);
                        }
                        Audio.playTick();
                    }
                }
            );
        },

        editStudent: (id) => {
            const s = State.students.find(x => x.id === id); if (!s) return;
            State.editingStudentId = id;
            UI.showStudentModal(id);
        },

        addBulk: () => {
            const input = document.getElementById('bulk-import-input').value;
            if (!input.trim()) return;
            const names = [];
            input.split(/\r?\n/).forEach((rawLine) => {
                const t = rawLine.trim();
                if (!t || t.startsWith('//') || t.startsWith('#')) return;
                t.split(',').forEach((part) => {
                    const cleaned = part.trim()
                        .replace(/^[-*•]\s+/, '')
                        .replace(/^\d+[.)\]]\s+/, '')
                        .trim();
                    if (cleaned) names.push(cleaned);
                });
            });
            if (names.length === 0) return;

            names.forEach(name => {
                State.students.push({
                    id: Date.now() + Math.floor(Math.random() * 10000),
                    name: name,
                    signatureData: null,
                    avatar: State.AVATARS[Math.floor(Math.random() * State.AVATARS.length)], // Random avatar
                    goodLogs: [], badLogs: [],
                    cardColor: State.CARD_COLORS[Math.floor(Math.random() * State.CARD_COLORS.length)].hex, // Random color
                    isAbsent: false
                });
            });

            document.getElementById('bulk-import-input').value = '';
            State.showRankings = false;
            UI.hideBulkImportModal();
            Persistence.save();
            UI.render();
            Audio.playGood();
            showToast(`Imported ${names.length} student${names.length === 1 ? '' : 's'}!`, 'success');
        },

        toggleAbsent: (id) => {
            const s = State.students.find(x => x.id === id);
            if (!s) return;
            s.isAbsent = !s.isAbsent;
            Persistence.save();
            UI.render();
            Audio.playTick();
        },

        // MODIFIED: NON-REPEATING PICK RANDOM LOGIC
        pickRandom: () => {
            if (State.students.length === 0) return console.error("Class is empty. Add students first.");

            // Filter available students (NOT absent)
            const activeStudents = State.students.filter(s => !s.isAbsent);
            if (activeStudents.length === 0) {
                showToast("No active students to pick!", "warning");
                return;
            }

            if (State.isPicking) return;

            // 1. Reset queue if all active students have been picked
            if (State.pickedQueue.length >= activeStudents.length) {
                console.log("All active students picked. Resetting queue.");
                State.pickedQueue = [];
            }

            // 2. Identify available students (those not in the current queue AND not absent)
            const availableStudents = activeStudents.filter(
                s => !State.pickedQueue.includes(s.id)
            );

            if (availableStudents.length === 0) {
                // Should only happen if the length check above was exactly equal but no available student was found (a safeguard)
                State.pickedQueue = [];
                return Student.pickRandom(); // Try again with a fresh queue
            }

            // 3. Select a random student from the available list
            const randomIndex = Math.floor(Math.random() * availableStudents.length);
            const selectedStudent = availableStudents[randomIndex];

            // 4. Update the queue with the selected student's ID and save
            State.pickedQueue.push(selectedStudent.id);
            Persistence.save();
            // End of non-repeating logic

            State.isPicking = true;
            document.querySelectorAll('.app-panel').forEach(el => el.classList.remove('card-highlight'));

            let i = 0, delay = 50;
            const loop = () => {
                // Highlight random students for a spin effect (using the full student list for visual variability)
                document.querySelectorAll('.app-panel').forEach(el => el.classList.remove('card-highlight'));

                const rS = State.students[Math.floor(Math.random() * State.students.length)];
                const card = document.getElementById(`card-${rS.id}`);

                if (card) { card.classList.add('card-highlight'); Audio.playTick(); }

                i++;
                if (i < 25) {
                    delay *= 1.1;
                    setTimeout(loop, delay);
                }
                else {
                    // Final reveal logic: focus on the determined selectedStudent
                    const finalCard = document.getElementById(`card-${selectedStudent.id}`);
                    document.querySelectorAll('.app-panel').forEach(el => el.classList.remove('card-highlight')); // Clear last highlight

                    if (finalCard) {
                        finalCard.classList.add('card-highlight');
                        finalCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        setTimeout(() => {
                            Audio.playMilestone();
                            const rect = finalCard.getBoundingClientRect();
                            confetti({
                                particleCount: 60,
                                spread: 70,
                                origin: {
                                    x: (rect.left + rect.width / 2) / window.innerWidth,
                                    y: (rect.top + rect.height / 2) / window.innerHeight
                                }
                            });
                            State.isPicking = false;
                        }, 300);
                    } else {
                        State.isPicking = false;
                    }
                }
            };
            loop();
        },
        addAllGood: () => UI.showConfirmationModal('Reward Class', `Give +1 ${State.currentGood} to everyone?`, 'Yes', (y) => { if (y) { State.students.forEach(s => s.goodLogs.push(State.currentGood)); Persistence.save(); UI.render(); Audio.playMassAction('good'); confetti(); } }),
        addAllBad: () => UI.showConfirmationModal('Warn Class', `Give +1 ${State.currentBad} to everyone?`, 'Yes', (y) => { if (y) { State.students.forEach(s => s.badLogs.push(State.currentBad)); Persistence.save(); UI.render(); Audio.playMassAction('bad'); } }),
        clearAll: () => UI.showConfirmationModal('Reset All', 'Delete all students and their data?', 'Delete All', (y) => { if (y) { State.students = []; State.pickedQueue = []; State.showRankings = false; Persistence.save(); UI.render(); } }),
        clearAllScores: () => {
            if (State.students.length === 0) return;
            UI.showConfirmationModal(
                'Reset All Scores?',
                'This will clear all stars and warnings for every student in the class. This action cannot be undone.',
                'Reset Scores',
                (confirmed) => {
                    if (!confirmed) return;
                    State.students.forEach(s => {
                        s.goodLogs = [];
                        s.badLogs = [];
                    });
                    State.showRankings = false;
                    Persistence.save();
                    UI.render();
                    Audio.playTick();
                }
            );
        },
        sortByRanking: () => {
            if (State.students.length === 0) return;

            UI.showConfirmationModal(
                'Ready for Rankings? 🏆',
                'Prepare the class! We\'re about to see who\'s leading the tally.',
                'Let\'s Go!',
                (confirmed) => {
                    if (!confirmed) return;

                    State.students.sort((a, b) => {
                        const aStars = a.goodLogs.length;
                        const bStars = b.goodLogs.length;
                        if (aStars !== bStars) return bStars - aStars; // Most to least
                        return a.name.localeCompare(b.name); // Alphabetical fallback
                    });

                    State.showRankings = true;
                    Persistence.save();
                    UI.render({ animate: true });
                    Audio.playMilestone();

                    // Celebrate the top student
                    if (State.students.length > 0) {
                        setTimeout(() => {
                            const topStudentId = State.students[0].id;
                            UI.celebrate(topStudentId);
                        }, State.students.length * 50 + 200);
                    }
                }
            );
        },
    };

    // --- UI ---
    const UI = {
        initCardColorPicker: () => {
            document.getElementById('card-color-picker').innerHTML = State.CARD_COLORS.map(c =>
                `<button onclick="ClassTallyApp.UI.setCardColor('${c.hex}')" id="color-btn-${c.hex.substring(1)}" title="${c.name}" aria-label="${c.name}" class="w-9 h-9 rounded-xl hover:scale-110 transition-transform" style="background: ${getCardGradient(c.hex)}; border: 3px solid #FFFFFF; box-shadow: 2.5px 2.5px 0 rgba(90,107,156,0.35);"></button>`
            ).join('');
            UI.updateCardColorPicker();
        },
        setCardColor: (c) => { State.currentCardColor = String(c).toUpperCase(); UI.updateCardColorPicker(); },
        setCustomCardColor: (c) => { State.currentCardColor = String(c).toUpperCase(); UI.updateCardColorPicker(); },
        updateCardColorPicker: () => {
            const current = String(State.currentCardColor || '#1EB2B8').toUpperCase();
            let matchedPreset = null;
            State.CARD_COLORS.forEach(c => {
                const btn = document.getElementById(`color-btn-${c.hex.substring(1)}`);
                const isSelected = c.hex.toUpperCase() === current;
                if (isSelected) matchedPreset = c;
                if (btn) {
                    if (isSelected) {
                        btn.style.transform = 'scale(1.18)';
                        btn.style.boxShadow = '3.5px 3.5px 0 #5A6B9C';
                    } else {
                        btn.style.transform = '';
                        btn.style.boxShadow = '2.5px 2.5px 0 rgba(90,107,156,0.35)';
                    }
                }
            });
            const labelEl = document.getElementById('card-color-label');
            if (labelEl) labelEl.textContent = matchedPreset ? `· ${matchedPreset.name}` : `· Custom (${current})`;
            const customInput = document.getElementById('card-color-custom');
            const customSwatch = document.getElementById('card-color-custom-swatch');
            const customChip = customInput ? customInput.closest('.custom-color-chip') : null;
            if (customInput && /^#[0-9A-F]{6}$/.test(current)) customInput.value = current;
            if (customSwatch) {
                customSwatch.style.background = matchedPreset
                    ? 'conic-gradient(#F46197, #FFD166, #38D9C0, #4FC3F7, #9B72F2, #F46197)'
                    : getCardGradient(current);
            }
            if (customChip) customChip.classList.toggle('active', !matchedPreset);
        },
        initAvatarCategoryTabs: () => {
            const tabsEl = document.getElementById('avatar-category-tabs');
            if (!tabsEl) return;
            tabsEl.innerHTML = State.AVATAR_CATEGORIES.map(cat =>
                `<button type="button" onclick="ClassTallyApp.UI.setAvatarCategory('${cat.id}')" class="avatar-cat-btn ${cat.id === State.activeAvatarCategory ? 'active' : ''}">${cat.label}</button>`
            ).join('');
        },
        setAvatarCategory: (catId) => {
            State.activeAvatarCategory = catId;
            UI.initAvatarCategoryTabs();
            UI.initAvatarPicker();
        },
        initAvatarPicker: () => {
            const cat = State.AVATAR_CATEGORIES.find(c => c.id === State.activeAvatarCategory);
            const list = (cat && cat.items) ? cat.items : State.AVATARS;
            const countBadge = document.getElementById('avatar-count-badge');
            if (countBadge) countBadge.textContent = `(${list.length})`;
            document.getElementById('avatar-picker-grid').innerHTML = list.map(a =>
                `<button type="button" data-avatar="${a}" onclick="ClassTallyApp.UI.setAvatar('${a}')" class="avatar-btn w-10 h-10 text-2xl rounded-xl ${a === State.currentAvatar ? 'selected' : ''}">${a}</button>`
            ).join('');
        },
        setAvatar: (a) => {
            State.currentAvatar = a;
            document.querySelectorAll('#avatar-picker-grid .avatar-btn').forEach(btn => {
                btn.classList.toggle('selected', btn.dataset.avatar === a);
            });
        },
        setModalView: (v) => {
            State.modalView = v;
            document.querySelectorAll('.tab-button').forEach(b => b.classList.remove('active'));
            document.getElementById(`tab-${v}`).classList.add('active');
            document.querySelectorAll('.tab-content').forEach(c => c.style.display = 'none');
            document.getElementById(`content-${v}`).style.display = 'block';

            if (v === 'draw') {
                const canvas = document.getElementById('signature-canvas');
                if (canvas) CanvasDraw.resizeObserver.observe(canvas);
                CanvasDraw.clear();
            }
            else {
                const canvas = document.getElementById('signature-canvas');
                if (canvas) CanvasDraw.resizeObserver.unobserve(canvas);
            }
        },
        showStudentModal: (editId) => {
            const isEdit = !!editId;
            const student = isEdit ? State.students.find(x => x.id === editId) : null;

            // Pre-fill fields if editing
            if (student) {
                State.currentAvatar = student.avatar || '😀';
                State.currentCardColor = student.cardColor || '#1EB2B8';
                document.getElementById('student-name-input').value = student.signatureData ? '' : (student.name || '');
                if (student.signatureData) {
                    UI.setModalView('draw');
                } else {
                    UI.setModalView('type');
                }
            } else {
                State.editingStudentId = null;
                document.getElementById('student-name-input').value = '';
                UI.setModalView('type');
            }

            UI.initCardColorPicker();
            UI.initAvatarCategoryTabs();
            UI.initAvatarPicker();

            // Update modal title & button text
            const titleEl = document.getElementById('modal-student-title');
            const subtitleEl = document.getElementById('modal-student-subtitle');
            const confirmBtn = document.getElementById('btn-add-confirm');
            if (titleEl) titleEl.textContent = isEdit ? 'Edit Student' : 'New Student';
            if (subtitleEl) subtitleEl.textContent = isEdit ? 'Update profile card' : 'Create a profile card';
            if (confirmBtn) {
                confirmBtn.innerHTML = isEdit
                    ? '<i data-lucide="check" class="w-5 h-5"></i> Save Changes'
                    : '<i data-lucide="check" class="w-5 h-5"></i> Create Student';
            }

            document.getElementById('add-student-modal').classList.remove('hidden');
            setTimeout(() => {
                document.getElementById('add-student-modal').classList.remove('opacity-0');
                lucide.createIcons();
            }, 10);
        },
        toggleModalPosition: () => {
            const modal = document.getElementById('add-student-modal');
            const inner = modal.querySelector('.max-w-5xl');
            const icon = document.querySelector('#modal-position-toggle i');
            if (modal.classList.contains('items-center')) {
                modal.classList.remove('items-center', 'p-4');
                modal.classList.add('items-end', 'px-2', 'pt-4', 'pb-0', 'sm:px-4');
                inner.classList.remove('rounded-[2.5rem]');
                inner.classList.add('rounded-t-[2.5rem]', 'rounded-b-none');
                icon.setAttribute('data-lucide', 'arrow-up-to-line');
            } else {
                modal.classList.remove('items-end', 'px-2', 'pt-4', 'pb-0', 'sm:px-4');
                modal.classList.add('items-center', 'p-4');
                inner.classList.remove('rounded-t-[2.5rem]', 'rounded-b-none');
                inner.classList.add('rounded-[2.5rem]');
                icon.setAttribute('data-lucide', 'arrow-down-to-line');
            }
            lucide.createIcons();
        },
        hideStudentModal: () => {
            const canvas = document.getElementById('signature-canvas');
            if (canvas) CanvasDraw.resizeObserver.unobserve(canvas);
            document.getElementById('add-student-modal').classList.add('opacity-0');
            setTimeout(() => document.getElementById('add-student-modal').classList.add('hidden'), 300);
        },
        showTeamModal: () => {
            document.getElementById('team-modal').classList.remove('hidden');
            setTimeout(() => document.getElementById('team-modal').classList.remove('opacity-0'), 10);
        },
        hideTeamModal: () => {
            document.getElementById('team-modal').classList.add('opacity-0');
            setTimeout(() => document.getElementById('team-modal').classList.add('hidden'), 300);
        },
        showConfirmationModal: (t, m, c, cb) => {
            modalCallback = cb;
            document.getElementById('modal-title').textContent = t;
            document.getElementById('modal-message').textContent = m;
            document.getElementById('modal-confirm').textContent = c;
            document.getElementById('confirmation-modal').classList.remove('hidden');
            setTimeout(() => document.getElementById('confirmation-modal').classList.remove('opacity-0'), 10);
        },
        hideModal: () => {
            document.getElementById('confirmation-modal').classList.add('opacity-0');
            setTimeout(() => document.getElementById('confirmation-modal').classList.add('hidden'), 300);
        },
        handleModalAction: (y) => { UI.hideModal(); if (modalCallback) { modalCallback(y); modalCallback = null; } },

        toggleGoodDropdown: (e) => {
            e.stopPropagation();
            const dropdown = document.getElementById('dropdown-good');
            dropdown.classList.toggle('hidden');
            document.getElementById('dropdown-bad')?.classList.add('hidden');
            document.getElementById('dropdown-more')?.classList.add('hidden');
        },
        toggleBadDropdown: (e) => {
            e.stopPropagation();
            const dropdown = document.getElementById('dropdown-bad');
            dropdown.classList.toggle('hidden');
            document.getElementById('dropdown-good')?.classList.add('hidden');
            document.getElementById('dropdown-more')?.classList.add('hidden');
        },
        toggleMoreMenu: (e) => {
            e.stopPropagation();
            const dropdown = document.getElementById('dropdown-more');
            if (dropdown) dropdown.classList.toggle('hidden');
            document.getElementById('dropdown-good')?.classList.add('hidden');
            document.getElementById('dropdown-bad')?.classList.add('hidden');
        },
        closeAllDropdowns: () => {
            document.getElementById('dropdown-good')?.classList.add('hidden');
            document.getElementById('dropdown-bad')?.classList.add('hidden');
            document.getElementById('dropdown-more')?.classList.add('hidden');
        },

        initEmojiPickers: () => {
            document.getElementById('current-good-emoji').textContent = State.currentGood;
            document.getElementById('current-bad-emoji').textContent = State.currentBad;

            const gen = (arr, t) => arr.map(e => {
                const isSelected = (t === 'good' && e === State.currentGood) || (t === 'bad' && e === State.currentBad);
                const selectedClass = isSelected ? 'emoji-grid-selected ring-2 ring-[#1EB2B8]/40' : 'hover:bg-[#4FC3F7]/15 hover:scale-125';
                return `<button onclick="ClassTallyApp.UI.setEmoji('${t}','${e}')" class="w-9 h-9 text-xl transition-all rounded-lg ${selectedClass}">${e}</button>`;
            }).join('');

            document.getElementById('good-picker-grid').innerHTML = gen(State.GOOD_EMOJIS, 'good');
            document.getElementById('bad-picker-grid').innerHTML = gen(State.BAD_EMOJIS, 'bad');
        },
        setEmoji: (t, e) => {
            if (t === 'good') State.currentGood = e; else State.currentBad = e;
            Persistence.save();
            UI.initEmojiPickers();
            UI.render();
            UI.closeAllDropdowns();
        },
        toggleSound: () => {
            State.soundEnabled = !State.soundEnabled;
            const btn = document.getElementById('btn-sound');
            if (btn) {
                btn.innerHTML = State.soundEnabled ? '<i data-lucide="volume-2" class="w-4 h-4"></i>' : '<i data-lucide="volume-x" class="w-4 h-4 text-[#F46197]"></i>';
                refreshIcons(btn);
            }
            Persistence.save();
        },
        toggleTheme: () => {
            const isDark = document.documentElement.classList.toggle('dark');
            localStorage.setItem('theme_class-tally', isDark ? 'dark' : 'light');
        },
        initTheme: () => {
            const saved = localStorage.getItem('theme_class-tally') || 'light';
            if (saved === 'dark') document.documentElement.classList.add('dark');
            else document.documentElement.classList.remove('dark');
        },
        updateFloatingIconsUI: (enabled) => {
            const badge = document.getElementById('floating-icons-status');
            if (!badge) return;
            badge.textContent = enabled ? 'On' : 'Off';
            badge.style.background = enabled ? 'rgba(30, 178, 184, 0.16)' : 'rgba(90, 107, 156, 0.14)';
            badge.style.color = enabled ? 'var(--piv-teal-deep)' : 'var(--piv-ink-muted)';
        },
        toggleFloatingIcons: () => {
            const hidden = document.documentElement.classList.toggle('hide-floating-icons');
            const enabled = !hidden;
            localStorage.setItem('floating_icons_class-tally', enabled ? 'on' : 'off');
            UI.updateFloatingIconsUI(enabled);
        },
        initFloatingIcons: () => {
            const enabled = localStorage.getItem('floating_icons_class-tally') !== 'off';
            document.documentElement.classList.toggle('hide-floating-icons', !enabled);
            UI.updateFloatingIconsUI(enabled);
        },
        showBulkImportModal: () => {
            const modal = document.getElementById('bulk-import-modal');
            if (!modal) return;
            modal.classList.remove('hidden');
            setTimeout(() => modal.classList.remove('opacity-0'), 10);
            refreshIcons(modal);
        },
        hideBulkImportModal: () => {
            const modal = document.getElementById('bulk-import-modal');
            if (!modal) return;
            modal.classList.add('opacity-0');
            setTimeout(() => modal.classList.add('hidden'), 300);
        },
        showManageClassesModal: () => {
            ctSetsLib?.openLibrary();
        },
        hideManageClassesModal: () => {
            UI.hideBulkImportModal();
        },
        toggleSettings: () => { document.getElementById('toolbar').classList.toggle('hidden'); document.getElementById('toolbar').classList.toggle('flex'); },
        toggleShowAbsent: () => {
            State.showAbsent = !State.showAbsent;
            UI.updateShowAbsentUI();
            Persistence.save();
            UI.render();
        },
        updateShowAbsentUI: () => {
            const btn = document.getElementById('btn-show-absent');
            if (btn) {
                btn.classList.toggle('text-[#F46197]', State.showAbsent);
                btn.classList.toggle('text-[var(--piv-ink-muted)]', !State.showAbsent);
                btn.innerHTML = State.showAbsent
                    ? '<i data-lucide="eye-off" class="w-4 h-4"></i>'
                    : '<i data-lucide="eye" class="w-4 h-4"></i>';
                refreshIcons(btn);
            }
        },
        setViewMode: (m) => {
            State.viewMode = m;
            UI.updateViewModeUI();
            Persistence.save();
            UI.render();
        },
        updateViewModeUI: () => {
            ['grid', 'list'].forEach(m => {
                const btn = document.getElementById(`view-${m}`);
                if (btn) {
                    if (State.viewMode === m) {
                        btn.classList.add('piv-toggle-active');
                        btn.classList.remove('text-[var(--piv-ink-muted)]');
                    } else {
                        btn.classList.remove('piv-toggle-active');
                        btn.classList.add('text-[var(--piv-ink-muted)]');
                    }
                }
            });
            
            const container = document.getElementById('grid-container');
            if (container) {
                container.classList.remove('view-grid', 'view-list');
                container.classList.add(`view-${State.viewMode}`);
            }

            // Show/Hide Live Ranking button
            const rankingBtn = document.getElementById('btn-live-ranking');
            if (rankingBtn) {
                if (State.viewMode === 'list') {
                    rankingBtn.classList.remove('hidden');
                    const icon = rankingBtn.querySelector('.ranking-icon');
                    const label = rankingBtn.querySelector('.ranking-label');
                    
                    if (State.isLiveRanking) {
                        rankingBtn.classList.add('piv-toggle-active');
                        if (icon) icon.classList.remove('text-[var(--piv-ink-muted)]');
                        if (label) label.classList.remove('text-[var(--piv-ink-muted)]');
                    } else {
                        rankingBtn.classList.remove('piv-toggle-active');
                        if (icon) icon.classList.add('text-[var(--piv-ink-muted)]');
                        if (label) label.classList.add('text-[var(--piv-ink-muted)]');
                    }
                } else {
                    rankingBtn.classList.add('hidden');
                }
            }
        },
        toggleLiveRanking: () => {
            State.isLiveRanking = !State.isLiveRanking;
            UI.updateViewModeUI();
            UI.render();
            Persistence.save();
        },
        celebrate: (id) => {
            const el = document.getElementById(`card-${id}`);
            if (!el) return;
            const r = el.getBoundingClientRect();
            confetti({ particleCount: 60, spread: 50, origin: { x: (r.left + r.width / 2) / window.innerWidth, y: (r.top + r.height / 2) / window.innerHeight } });
        },

        // CARD RESIZING & AUTO-FIT
        toggleAutoFit: () => {
            State.isAutoFit = !State.isAutoFit;
            UI.updateAutoFitUI();
            if (State.isAutoFit) {
                UI.calculateAutoFitScale();
            } else {
                UI.setCardSize(1); // Reset to default when turning off
            }
            Persistence.save();
        },

        updateAutoFitUI: () => {
            const btn = document.getElementById('btn-autofit');
            if (!btn) return;
            if (State.isAutoFit) {
                btn.classList.add('piv-toggle-active');
                btn.classList.remove('text-[var(--piv-ink-muted)]');
            } else {
                btn.classList.remove('piv-toggle-active');
                btn.classList.add('text-[var(--piv-ink-muted)]');
            }
        },

        updateClassSummary: () => {
            const bar = document.getElementById('class-summary-bar');
            if (!bar) return;
            const active = State.students.filter(s => !s.isAbsent || State.showAbsent);
            if (active.length === 0) {
                bar.classList.add('hidden');
                bar.classList.remove('flex');
                return;
            }
            bar.classList.remove('hidden');
            bar.classList.add('flex');

            const totalGood = active.reduce((sum, s) => sum + s.goodLogs.length, 0);
            const totalBad = active.reduce((sum, s) => sum + s.badLogs.length, 0);

            const countEl = document.getElementById('summary-student-count');
            const goodEl = document.getElementById('summary-good-total');
            const badEl = document.getElementById('summary-bad-total');
            const goodIcon = document.getElementById('summary-good-icon');
            const badIcon = document.getElementById('summary-bad-icon');
            const leaderChip = document.getElementById('summary-leader-chip');
            const leaderName = document.getElementById('summary-leader-name');

            if (countEl) countEl.textContent = active.length;
            if (goodEl) goodEl.textContent = totalGood;
            if (badEl) badEl.textContent = totalBad;
            if (goodIcon) goodIcon.textContent = State.currentGood;
            if (badIcon) badIcon.textContent = State.currentBad;

            if (leaderChip && leaderName) {
                const top = [...active].sort((a, b) => b.goodLogs.length - a.goodLogs.length)[0];
                if (top && top.goodLogs.length > 0) {
                    leaderChip.classList.remove('hidden');
                    leaderName.textContent = `${top.avatar || '😀'} ${top.name}`;
                } else {
                    leaderChip.classList.add('hidden');
                }
            }
        },

        calculateAutoFitScale: () => {
            if (!State.isAutoFit) {
                document.documentElement.style.removeProperty('--grid-cols');
                UI.setCardSize(1);
                return;
            }
            if (State.students.length === 0) {
                UI.setCardSize(1);
                document.documentElement.style.removeProperty('--grid-cols');
                return;
            }

            const appBody = document.getElementById('app-body');
            if (!appBody) return;

            const summaryBar = document.getElementById('class-summary-bar');
            const summaryOffset = (summaryBar && !summaryBar.classList.contains('hidden')) ? (summaryBar.offsetHeight + 14) : 0;
            const isCompactScreen = window.innerWidth <= 1400 || window.innerHeight <= 800;

            // Base dimensions for vertical isometric plaque cards
            const cardBaseWidth = 310;
            const cardBaseHeight = 336;
            const gapBase = isCompactScreen ? 20 : 28;
            const padding = isCompactScreen ? 32 : 52;

            const availableWidth = appBody.clientWidth - padding;
            const availableHeight = Math.max(200, appBody.clientHeight - padding - summaryOffset);
            const count = State.students.length;

            let bestScale = 0.35;
            let bestCols = 1;

            for (let cols = 1; cols <= count; cols++) {
                const rows = Math.ceil(count / cols);
                const totalWidthNeeded = (cols * cardBaseWidth) + ((cols - 1) * gapBase);
                const totalHeightNeeded = (rows * cardBaseHeight) + ((rows - 1) * gapBase);

                const scaleW = availableWidth / totalWidthNeeded;
                const scaleH = availableHeight / totalHeightNeeded;
                const scale = Math.min(scaleW, scaleH);

                if (scale > bestScale) {
                    bestScale = scale;
                    bestCols = cols;
                }
            }

            bestScale = Math.min(Math.max(bestScale, 0.35), 1.15);

            document.documentElement.style.setProperty('--grid-cols', bestCols);
            UI.setCardSize(bestScale);
        },

        setCardSize: (val) => {
            State.cardSize = val;
            document.documentElement.style.setProperty('--card-scale', val);
        },

        updateCardLogs: (id) => {
            const s = State.students.find(x => x.id === id); if (!s) return;
            const cardEl = document.getElementById(`card-${id}`);
            if (!cardEl) return;
            const logContainer = cardEl.querySelector(`.tally-log-container`);
            const goodCounter = cardEl.querySelector(`.good-count`);
            const badCounter = cardEl.querySelector(`.bad-count`);
            const posFill = cardEl.querySelector(`.piv-pos-fill`);
            const negFill = cardEl.querySelector(`.piv-neg-fill`);
            const ratioLabel = cardEl.querySelector(`.piv-ratio-label`);

            const goodCount = s.goodLogs.length;
            const badCount = s.badLogs.length;
            const total = goodCount + badCount;
            const posPct = total > 0 ? Math.round((goodCount / total) * 100) : 0;
            const negPct = total > 0 ? (100 - posPct) : 0;

            if (logContainer) {
                logContainer.innerHTML = renderStickerChips(s);
                logContainer.scrollTop = logContainer.scrollHeight;
            }
            if (goodCounter) goodCounter.textContent = goodCount;
            if (badCounter) badCounter.textContent = badCount;
            if (posFill) posFill.style.width = `${posPct}%`;
            if (negFill) negFill.style.width = `${negPct}%`;
            if (ratioLabel) ratioLabel.textContent = total > 0 ? `${posPct}%` : '—';
            UI.updateClassSummary();
        },

        render: (options = {}) => {
            const animate = options.animate || false;
            const useFlip = options.useFlip || false;
            const container = document.getElementById('grid-container');

            // FLIP ANIMATION: FIRST
            let firstPositions = new Map();
            if (useFlip && container) {
                const cards = container.querySelectorAll(':scope > div');
                cards.forEach(c => {
                    if (c.id) firstPositions.set(c.id, c.getBoundingClientRect());
                });
            }

            // Sorting logic
            let studentsToRender = [...State.students];
            
            if (State.viewMode === 'list' && State.isLiveRanking) {
                // Sort by good logs count (descending), then by name
                studentsToRender.sort((a, b) => {
                    const diff = b.goodLogs.length - a.goodLogs.length;
                    if (diff !== 0) return diff;
                    return a.name.localeCompare(b.name);
                });
            }

            // Filter students based on showAbsent setting
            const visibleStudents = studentsToRender.filter(s => !s.isAbsent || State.showAbsent);

            if (visibleStudents.length === 0) {
                document.getElementById('empty-state').style.display = 'flex';
                container.innerHTML = '';
                UI.updateClassSummary();
                return;
            }
            document.getElementById('empty-state').style.display = 'none';
            UI.updateClassSummary();

            const pickedSet = new Set(State.pickedQueue);

            container.innerHTML = visibleStudents.map((s, index) => {
                const goodCount = s.goodLogs.length;
                const badCount = s.badLogs.length;
                const totalCount = goodCount + badCount;
                const posPct = totalCount > 0 ? Math.round((goodCount / totalCount) * 100) : 0;
                const negPct = totalCount > 0 ? (100 - posPct) : 0;

                const pickedClass = pickedSet.has(s.id) ? 'ring-4 ring-[#4FC3F7]/40 scale-[0.98]' : '';
                const absentClass = s.isAbsent ? 'opacity-45 grayscale blur-[0.5px]' : '';
                const animationClass = animate ? 'animate-pop-in' : '';
                const animationStyle = animate ? `animation-delay: ${index * 0.04}s; animation-fill-mode: both;` : '';

                const cardGradient = getCardGradient(s.cardColor);

                // RANK BADGE (Grid View)
                const rankBadge = (State.showRankings && index < 3) ? `
                    <div class="w-9 h-9 piv-rank-badge flex items-center justify-center pointer-events-none shrink-0">
                         <span class="text-lg filter drop-shadow-sm">${index === 0 ? '🥇' : index === 1 ? '🥈' : '🥉'}</span>
                    </div>
                ` : '';

                if (State.viewMode === 'list') {
                    const rankContent = (State.showRankings || State.isLiveRanking) && index < 3
                        ? `<span class="text-xl">${index === 0 ? '🥇' : index === 1 ? '🥈' : '🥉'}</span>`
                        : `<span class="text-sm font-black">#${index + 1}</span>`;
                    const rankBg = index === 0 ? 'var(--piv-grad-accent)'
                        : index === 1 ? 'var(--piv-grad-sky-purple)'
                        : index === 2 ? 'var(--piv-grad-candy)'
                        : cardGradient;

                    return `
                    <div id="card-${s.id}"
                        class="piv-list-card p-3.5 px-5 flex items-center gap-4 group ${pickedClass} ${absentClass} ${animationClass}" style="${animationStyle}">
                        <!-- Left Gradient Ribbon -->
                        <div class="absolute left-0 top-0 bottom-0 w-3" style="background: ${cardGradient};"></div>

                        <!-- Rank Tile -->
                        <div class="piv-list-rank-tile ml-1" style="background: ${rankBg};">
                            ${rankContent}
                        </div>

                        <!-- Avatar Tile -->
                        <div class="w-14 h-14 piv-avatar-frame flex items-center justify-center text-3xl shrink-0" style="background: ${cardGradient};">
                            <span class="filter drop-shadow-sm">${s.avatar || '😀'}</span>
                        </div>

                        <!-- Name, Progress & Logs -->
                        <div class="flex-1 min-w-0 flex flex-col justify-center gap-1.5">
                            <div class="flex items-center gap-3 flex-wrap">
                                ${s.signatureData
                                    ? `<img src="${s.signatureData}" class="h-9 object-contain" alt="Signature" />`
                                    : `<h3 class="text-2xl sm:text-3xl font-black shrink-0 leading-none cursor-text hover:text-[#1EB2B8] transition-colors" style="color: var(--piv-ink);" onclick="ClassTallyApp.Student.editStudent(${s.id})">${s.name}</h3>`
                                }
                                <div class="flex items-center gap-2">
                                    <span class="piv-score-badge piv-score-good">${State.currentGood}<span class="good-count">${goodCount}</span></span>
                                    <span class="piv-score-badge piv-score-bad">${State.currentBad}<span class="bad-count">${badCount}</span></span>
                                </div>
                                <div class="flex-1 min-w-[60px]"></div>
                                <!-- Logs Display (RTL) -->
                                <div class="tally-log-container flex flex-row-reverse flex-wrap items-center justify-start gap-1.5 pr-2">
                                    ${s.badLogs.slice(0, 8).map(e => `<span onclick="event.stopPropagation(); ClassTallyApp.Student.removeLastPoint(${s.id},'bad')" class="tally-item select-none cursor-pointer grayscale opacity-80 hover:opacity-100">${e}</span>`).join('')}
                                    ${s.goodLogs.slice(0, 18).map(e => `<span onclick="event.stopPropagation(); ClassTallyApp.Student.removeLastPoint(${s.id},'good')" class="tally-item select-none cursor-pointer">${e}</span>`).join('')}
                                    ${totalCount > 26 ? '<span class="text-xs font-black mr-1" style="color: var(--piv-ink-muted);">…</span>' : ''}
                                </div>
                            </div>
                            <div class="flex items-center gap-2 max-w-xs">
                                <div class="piv-progress-track">
                                    <div class="piv-pos-fill" style="width: ${posPct}%;"></div>
                                    <div class="piv-neg-fill" style="width: ${negPct}%;"></div>
                                </div>
                                <span class="piv-ratio-label text-[10px] font-black tabular-nums shrink-0" style="color: var(--piv-ink-muted);">${totalCount > 0 ? `${posPct}%` : '—'}</span>
                            </div>
                        </div>

                        <!-- Actions -->
                        <div class="flex items-center gap-2.5 shrink-0">
                            <button onclick="ClassTallyApp.Student.addPoint(${s.id}, 'good')"
                                data-tooltip="Add ${State.currentGood}"
                                class="w-12 h-12 piv-action-good flex items-center justify-center text-xl">
                                <span class="piv-btn-emoji-chip text-lg">${State.currentGood}</span>
                            </button>
                            <button onclick="ClassTallyApp.Student.addPoint(${s.id}, 'bad')"
                                data-tooltip="Add ${State.currentBad}"
                                class="w-12 h-12 piv-action-bad flex items-center justify-center text-xl">
                                <span class="piv-btn-emoji-chip text-lg">${State.currentBad}</span>
                            </button>

                            <div class="flex items-center gap-0.5 ml-1">
                                <button onclick="ClassTallyApp.Student.toggleAbsent(${s.id})"
                                    data-tooltip="${s.isAbsent ? 'Show Student' : 'Hide Student'}"
                                    class="piv-card-action-btn hover:text-[#FF8E53] hover:bg-[#FF8E53]/10"><i data-lucide="${s.isAbsent ? 'eye' : 'eye-off'}" class="w-4 h-4"></i></button>
                                <button onclick="ClassTallyApp.Student.editStudent(${s.id})"
                                    data-tooltip="Edit Student"
                                    class="piv-card-action-btn hover:text-[#1EB2B8] hover:bg-[#1EB2B8]/10"><i data-lucide="pencil" class="w-4 h-4"></i></button>
                                <button onclick="ClassTallyApp.Student.remove(${s.id})"
                                    data-tooltip="Delete Student"
                                    class="piv-card-action-btn hover:text-[#F46197] hover:bg-[#F46197]/10"><i data-lucide="x" class="w-4 h-4"></i></button>
                            </div>
                        </div>
                    </div>`;
                }

                // Default: REIMAGINED Grid View — Vertical Isometric Collectible Plaque
                return `
                <div id="card-${s.id}"
                    class="app-panel group ${pickedClass} ${absentClass} ${animationClass}" style="${animationStyle}">

                    <!-- Top Vibrant Gradient Canopy with Lineless Isometric Shapes -->
                    <div class="piv-card-canopy" style="background: ${cardGradient};">
                        <svg class="piv-canopy-geo" viewBox="0 0 320 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                            <!-- Soft translucent isometric diamond block -->
                            <polygon points="248,6 292,30 248,54 204,30" fill="#FFFFFF" fill-opacity="0.18"/>
                            <polygon points="204,30 248,54 248,86 204,62" fill="#FFFFFF" fill-opacity="0.10"/>
                            <polygon points="248,54 292,30 292,62 248,86" fill="#2B3759" fill-opacity="0.10"/>
                            <!-- Soft overlapping circles -->
                            <circle cx="48" cy="22" r="28" fill="#FFFFFF" fill-opacity="0.14"/>
                            <circle cx="132" cy="78" r="22" fill="#FFFFFF" fill-opacity="0.12"/>
                            <rect x="148" y="14" width="38" height="14" rx="7" fill="#FFFFFF" fill-opacity="0.22"/>
                        </svg>

                        <!-- Left: Rank Badge -->
                        <div class="relative z-20 flex items-center gap-1.5">
                            ${rankBadge}
                        </div>

                        <!-- Right: Quick Actions Frosted Pill -->
                        <div class="piv-card-actions">
                            <button onclick="ClassTallyApp.Student.toggleAbsent(${s.id})"
                                data-tooltip="${s.isAbsent ? 'Mark Present' : 'Mark Absent'}"
                                class="piv-card-action-btn ${s.isAbsent ? 'text-[#FF8E53]' : ''} hover:text-[#FF8E53] hover:bg-[#FF8E53]/15">
                                <i data-lucide="${s.isAbsent ? 'eye' : 'eye-off'}" class="w-3.5 h-3.5"></i>
                            </button>
                            <button onclick="ClassTallyApp.Student.editStudent(${s.id})"
                                data-tooltip="Edit Name"
                                class="piv-card-action-btn hover:text-[#1EB2B8] hover:bg-[#1EB2B8]/15">
                                <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                            </button>
                            <button onclick="ClassTallyApp.Student.emptyScore(${s.id})"
                                data-tooltip="Reset Score"
                                class="piv-card-action-btn hover:text-[#FF8E53] hover:bg-[#FF8E53]/15">
                                <i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i>
                            </button>
                            <button onclick="ClassTallyApp.Student.remove(${s.id})"
                                data-tooltip="Delete Student"
                                class="piv-card-action-btn hover:text-[#F46197] hover:bg-[#F46197]/15">
                                <i data-lucide="x" class="w-4 h-4"></i>
                            </button>
                        </div>

                        <!-- Bottom curved deck lip -->
                        <div class="piv-canopy-wave"></div>
                    </div>

                    <!-- Card Deck Body -->
                    <div class="flex-1 flex flex-col px-4 pb-3.5 min-h-0 relative z-10" style="background: var(--piv-surface);">

                        <!-- Overlapping Avatar Pedestal + Score Pills Row -->
                        <div class="flex items-end justify-between gap-2 mb-2.5">
                            <div class="piv-avatar-pedestal">
                                <div class="piv-avatar-pedestal-inner" style="background: linear-gradient(160deg, #FFFFFF 0%, #F1F5FA 100%);">
                                    <span class="text-4xl select-none filter drop-shadow-sm">${s.avatar || '😀'}</span>
                                </div>
                                <div class="piv-avatar-floor"></div>
                            </div>

                            <!-- Score Signage Chips -->
                            <div class="flex items-center gap-1.5 mb-1">
                                <div class="piv-score-badge piv-score-good">
                                    <span>${State.currentGood}</span><span class="good-count">${goodCount}</span>
                                </div>
                                <div class="piv-score-badge piv-score-bad">
                                    <span>${State.currentBad}</span><span class="bad-count">${badCount}</span>
                                </div>
                            </div>
                        </div>

                        <!-- Name + Positivity Progress Capsule -->
                        <div class="mb-2.5 px-0.5">
                            <div class="flex items-baseline justify-between gap-2 mb-1">
                                ${s.signatureData
                                    ? `<img src="${s.signatureData}" class="h-10 object-contain -ml-1" alt="Signature" />`
                                    : `<h3 class="text-[1.45rem] font-black truncate tracking-tight leading-tight cursor-text hover:text-[#1EB2B8] transition-colors" style="color: var(--piv-ink);" title="Click to edit name" onclick="ClassTallyApp.Student.editStudent(${s.id})">${s.name}</h3>`
                                }
                                <span class="piv-ratio-label text-[11px] font-black tabular-nums shrink-0" style="color: var(--piv-ink-muted);">${totalCount > 0 ? `${posPct}%` : '—'}</span>
                            </div>
                            <div class="piv-progress-track">
                                <div class="piv-pos-fill" style="width: ${posPct}%;"></div>
                                <div class="piv-neg-fill" style="width: ${negPct}%;"></div>
                            </div>
                        </div>

                        <!-- Recessed Sticker Board Tray -->
                        <div class="flex-1 min-h-0 piv-log-tray p-2 mb-3 relative group/logs overflow-hidden">
                            <div class="custom-scrollbar tally-log-container flex flex-wrap content-start gap-1.5 h-full overflow-y-auto w-full">
                                ${renderStickerChips(s)}
                            </div>
                            <div class="tap-hint absolute bottom-1 right-1.5 text-[8px] font-bold uppercase tracking-widest pointer-events-none opacity-0 group-hover/logs:opacity-100 transition-opacity px-1.5 py-0.5 rounded-md" style="background: var(--piv-surface); color: var(--piv-ink-muted);">Tap to remove</div>
                        </div>

                        <!-- Chunky Candy-Bright Signage Action Buttons -->
                        <div class="flex gap-2.5 h-12 shrink-0">
                            <button onclick="ClassTallyApp.Student.addPoint(${s.id}, 'good')"
                                class="flex-1 piv-action-good flex items-center justify-center gap-2 font-black text-sm uppercase tracking-wide">
                                <span class="piv-btn-emoji-chip text-base">${State.currentGood}</span>
                                <span>Good</span>
                            </button>
                            <button onclick="ClassTallyApp.Student.addPoint(${s.id}, 'bad')"
                                class="flex-1 piv-action-bad flex items-center justify-center gap-2 font-black text-sm uppercase tracking-wide">
                                <span class="piv-btn-emoji-chip text-base">${State.currentBad}</span>
                                <span>Bad</span>
                            </button>
                        </div>
                    </div>
                </div>`;
            }).join('');
            
            // FLIP ANIMATION: LAST + INVERT + PLAY
            if (useFlip && container) {
                const newCards = container.querySelectorAll(':scope > div');
                newCards.forEach(c => {
                    const firstPos = firstPositions.get(c.id);
                    if (firstPos) {
                        const lastPos = c.getBoundingClientRect();
                        const dy = firstPos.top - lastPos.top;
                        const dx = firstPos.left - lastPos.left;
                        if (dx || dy) {
                            c.style.transition = 'none';
                            c.style.transform = `translate(${dx}px, ${dy}px)`;
                            requestAnimationFrame(() => {
                                c.style.transition = 'transform 0.6s cubic-bezier(0.2, 0, 0, 1)';
                                c.style.transform = '';
                            });
                        }
                    }
                });
            }

            // Auto-Fit logic
            if (State.viewMode === 'grid') {
                if (State.isAutoFit) {
                    UI.calculateAutoFitScale();
                } else {
                    UI.setCardSize(1);
                }
            } else {
                document.documentElement.style.removeProperty('--grid-cols');
                UI.setCardSize(1);
            }
            
            refreshIcons(container);
        }
    };

    // --- KEYBOARD ---
    const Keyboard = {
        keys: [
            ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
            ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
            ['Z', 'X', 'C', 'V', 'B', 'N', 'M', '⌫'] // Backspace
        ],
        init: () => {
            const kb = document.getElementById('virtual-keyboard');
            if (!kb) return;
            kb.innerHTML = Keyboard.keys.map((row, i) => `
                <div class="flex justify-center gap-1.5 sm:gap-2 w-full ${i === 1 ? 'px-2 sm:px-4' : i === 2 ? 'px-4 sm:px-8' : ''}">
                    ${row.map(k => `
                        <button onclick="ClassTallyApp.Keyboard.press('${k}')" style="flex: ${k === '⌫' ? '1.5' : '1'};" 
                            class="piv-keycap h-[3.25rem] sm:h-14 font-bold text-lg flex items-center justify-center">
                            ${k === '⌫' ? '<i data-lucide="delete" class="w-5 h-5 pointer-events-none"></i>' : k}
                        </button>
                    `).join('')}
                </div>
            `).join('');

            // Add a space bar row
            kb.innerHTML += `
                <div class="flex justify-center w-full mt-1">
                    <button onclick="ClassTallyApp.Keyboard.press(' ')" style="flex: 1; color: var(--piv-ink-muted);" 
                        class="piv-keycap h-[3.25rem] sm:h-14 font-bold text-sm flex items-center justify-center uppercase tracking-widest">
                        SPACE
                    </button>
                </div>
            `;
        },
        press: (key) => {
            const input = document.getElementById('student-name-input');
            if (key === '⌫') {
                input.value = input.value.slice(0, -1);
            } else {
                // If it is capital letters for names, we might want to auto correct case later or just let them type caps.
                // For a class tally, uppercase names are fine.
                // Let's implement auto-capitalization: 
                // Only capitalize if it's the first letter or after a space
                if (key !== ' ' && key !== '⌫') {
                    if (input.value.length === 0 || input.value.slice(-1) === ' ') {
                        input.value += key.toUpperCase();
                    } else {
                        input.value += key.toLowerCase();
                    }
                } else {
                    input.value += key;
                }
            }
            if (Audio && Audio.playTick && State.soundEnabled) {
                // Play a very subtle sound
                let origVolume = State.soundEnabled;
                // We don't want a loud tick for every keyboard press, so maybe we use a standard browser click or a very quiet sound.
                // Since our audio is basic tone, let's just make it shorter
                // Actually Audio module only checks for State.soundEnabled
            }

            // Re-trigger input event just in case
            input.dispatchEvent(new Event('input', { bubbles: true }));
            // Keep focus (mobile keyboards might pop up if we call input.focus(), so we might NOT to call input.focus() 
            // to prevent the native keyboard from showing up when they use the virtual one.
            // But if we don't, caret might be lost. 
            // A good compromise is just setting the value without focus since the input is visible.
        }
    };

    // --- Tooltip Module ---
    const Tooltip = {
        init: () => {
            const el = document.getElementById('tooltip');
            if (!el) return;

            document.addEventListener('mouseover', (e) => {
                const target = e.target.closest('[data-tooltip]');
                if (target) {
                    const content = target.getAttribute('data-tooltip');
                    el.textContent = content;
                    el.classList.remove('opacity-0', 'scale-95');
                    el.classList.add('opacity-100', 'scale-100');
                    
                    const rect = target.getBoundingClientRect();
                    const tooltipRect = el.getBoundingClientRect();
                    
                    let top = rect.top - tooltipRect.height - 10;
                    let left = rect.left + (rect.width / 2) - (tooltipRect.width / 2);
                    
                    // Keep within screen
                    if (top < 10) top = rect.bottom + 10;
                    if (left < 10) left = 10;
                    if (left + tooltipRect.width > window.innerWidth - 10) {
                        left = window.innerWidth - tooltipRect.width - 10;
                    }
                    
                    el.style.top = `${top}px`;
                    el.style.left = `${left}px`;
                }
            });

            document.addEventListener('mouseout', (e) => {
                const target = e.target.closest('[data-tooltip]');
                if (target) {
                    el.classList.add('opacity-0', 'scale-95');
                    el.classList.remove('opacity-100', 'scale-100');
                }
            });
        }
    };

    return {
        init: async () => {
            UI.initTheme();
            UI.initFloatingIcons();
            await Persistence.initSets();
            ctInitializing = false;
            CanvasDraw.init('signature-canvas');
            UI.initEmojiPickers();
            Keyboard.init();
            Tooltip.init();
            UI.render();
            UI.updateViewModeUI();
            UI.updateAutoFitUI();

            if (State.isAutoFit) {
                UI.calculateAutoFitScale();
            } else {
                UI.setCardSize(State.cardSize);
            }

            // Coalesce ResizeObserver callbacks with requestAnimationFrame to prevent layout thrashing
            let resizeRaf = 0;
            const resizeObserver = new ResizeObserver(() => {
                if (!State.isAutoFit || resizeRaf) return;
                resizeRaf = requestAnimationFrame(() => {
                    resizeRaf = 0;
                    UI.calculateAutoFitScale();
                });
            });
            resizeObserver.observe(document.getElementById('app-body'));

            document.addEventListener('click', UI.closeAllDropdowns);
            const btnSound = document.getElementById('btn-sound');
            if (btnSound) {
                btnSound.innerHTML = State.soundEnabled ? '<i data-lucide="volume-2" class="w-4 h-4"></i>' : '<i data-lucide="volume-x" class="w-4 h-4 text-[#F46197]"></i>';
            }
            refreshIcons();
            UI.updateShowAbsentUI();
        },
        Student, Teams, UI, Timer, CanvasDraw, Keyboard, Tooltip
    };
})();

function hideLoadingScreen() {
    const loader = document.getElementById('piv-loading-screen');
    if (!loader || loader.classList.contains('piv-loading-hidden')) return;
    loader.classList.add('piv-loading-hidden');
    setTimeout(() => loader.remove(), 400);
}

window.onload = async function () {
    try {
        await requireAuth();
        await ClassTallyApp.init();
    } catch (err) {
        console.error('[ClassTally] Init error:', err);
    } finally {
        hideLoadingScreen();
    }
};