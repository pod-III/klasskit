function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    const icon = type === 'success' ? 'check-circle' : type === 'warning' ? 'alert-circle' : 'x-circle';
    toast.innerHTML = `<i data-lucide="${icon}" class="w-4 h-4"></i><span>${message}</span>`;
    container.appendChild(toast);
    lucide.createIcons();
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
            cardColor: s?.cardColor || '#3B82F6',
            avatar: s?.avatar || '😀',
            goodLogs: Array.isArray(s?.goodLogs) ? s.goodLogs : [],
            badLogs: Array.isArray(s?.badLogs) ? s.badLogs : [],
            isAbsent: Boolean(s?.isAbsent)
        }));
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
        currentStrokeColor: '#0f172a',
        currentStrokeWidth: 14,
        currentCardColor: '#3B82F6',
        currentAvatar: '😀',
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
            { name: 'Blue', hex: '#3B82F6', bg: 'bg-blue-500' },
            { name: 'Sky', hex: '#0EA5E9', bg: 'bg-sky-500' },
            { name: 'Cyan', hex: '#06B6D4', bg: 'bg-cyan-500' },
            { name: 'Teal', hex: '#14B8A6', bg: 'bg-teal-500' },
            { name: 'Green', hex: '#22C55E', bg: 'bg-green-500' },
            { name: 'Lime', hex: '#84CC16', bg: 'bg-lime-500' },
            { name: 'Yellow', hex: '#EAB308', bg: 'bg-yellow-500' },
            { name: 'Orange', hex: '#F97316', bg: 'bg-orange-500' },
            { name: 'Red', hex: '#EF4444', bg: 'bg-red-500' },
            { name: 'Rose', hex: '#FDA4AF', bg: 'bg-rose-300' },
            { name: 'Pink', hex: '#EC4899', bg: 'bg-pink-500' },
            { name: 'Fuchsia', hex: '#D946EF', bg: 'bg-fuchsia-500' },
            { name: 'Purple', hex: '#A855F7', bg: 'bg-purple-500' },
            { name: 'Violet', hex: '#8B5CF6', bg: 'bg-violet-500' },
            { name: 'Slate', hex: '#64748B', bg: 'bg-slate-500' },
            { name: 'Black', hex: '#0F172A', bg: 'bg-slate-900' },
            { name: 'White', hex: '#FFFFFF', bg: 'bg-white' },
        ],

        AVATARS: [
            '😀', '😎', '🤩', '🥳', '🤠', '🤓', '😇', '😂', '😴', '🤔',
            '🐶', '🐱', '🦊', '🦁', '🐸', '🐼', '🐨', '🐯', '🦄', '🦖', '🐢', '🐙', '🦉', '🦋', '🐝', '🦈',
            '🤖', '👾', '👽', '👻', '💀', '🤡', '👹', '🧞',
            '🌈', '🔥', '⚡️', '🌟', '💎', '🚀', '🛸', '🏎️', '⚽️', '🏀', '🎮', '🎨', '🎸',
            '🍕', '🍔', '🍟', '🍦', '🍩', '🍪', '🍎', '🍓',
            '🐒', '🦥', '🦩', '🦕', '🦔'
        ],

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
            const colors = ['border-blue-500', 'border-pink-500', 'border-green-500', 'border-orange-500', 'border-purple-500'];
            const bgColors = ['bg-blue-50', 'bg-pink-50', 'bg-green-50', 'bg-orange-50', 'bg-purple-50'];
            const textColors = ['text-blue-600', 'text-pink-600', 'text-green-600', 'text-orange-600', 'text-purple-600'];

            container.innerHTML = teams.map((team, i) => {
                const idx = i % colors.length;
                const membersHtml = team.map(s => `
                    <div class="flex items-center gap-3 p-3 bg-white rounded-xl border border-slate-100 shadow-sm mb-2 transform transition-transform hover:scale-[1.01]">
                        <span class="text-2xl filter drop-shadow-sm">${s.avatar || '😀'}</span>
                        ${s.signatureData ? `<img src="${s.signatureData}" class="h-6 w-auto opacity-90" />` : `<span class="font-bold text-slate-700 truncate">${s.name}</span>`}
                    </div>
                `).join('');

                return `
                    <div class="rounded-[2rem] border-t-[8px] ${colors[idx]} ${bgColors[idx]} p-6 shadow-sm animate-pop-in hover:shadow-lg transition-shadow bg-white" style="animation-delay: ${i * 0.1}s; animation-fill-mode: both;">
                        <h4 class="font-black text-xl mb-5 ${textColors[idx]} flex justify-between items-center">
                            Team ${i + 1}
                            <span class="text-xs bg-white px-3 py-1 rounded-full font-bold shadow-sm text-slate-400 border border-slate-100 ring-1 ring-slate-50">${team.length}</span>
                        </h4>
                        <div>${membersHtml}</div>
                    </div>
                `;
            }).join('');
            lucide.createIcons();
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
                    if (soundBtn) soundBtn.innerHTML = State.soundEnabled ? '<i data-lucide="volume-2" class="w-5 h-5"></i>' : '<i data-lucide="volume-x" class="w-5 h-5 text-red-400"></i>';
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
                `<button onclick="ClassTallyApp.UI.setCardColor('${c.hex}')" id="color-btn-${c.hex.substring(1)}" class="w-10 h-10 rounded-full ${c.bg} hover:scale-110 transition-transform shadow-sm ring-offset-2"></button>`
            ).join('');
            UI.updateCardColorPicker();
        },
        setCardColor: (c) => { State.currentCardColor = c; UI.updateCardColorPicker(); },
        updateCardColorPicker: () => {
            State.CARD_COLORS.forEach(c => {
                const btn = document.getElementById(`color-btn-${c.hex.substring(1)}`);
                if (btn) {
                    if (c.hex === State.currentCardColor) { btn.classList.add('ring-4', 'ring-slate-300'); }
                    else { btn.classList.remove('ring-4', 'ring-slate-300'); }
                }
            });
        },
        initAvatarPicker: () => {
            document.getElementById('avatar-picker-grid').innerHTML = State.AVATARS.map(a =>
                `<button onclick="ClassTallyApp.UI.setAvatar('${a}')" class="avatar-btn w-10 h-10 text-2xl rounded-xl border border-slate-100 bg-white hover:bg-slate-50 ${a === State.currentAvatar ? 'selected' : ''}">${a}</button>`
            ).join('');
        },
        setAvatar: (a) => { State.currentAvatar = a; UI.initAvatarPicker(); },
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
                State.currentCardColor = student.cardColor || '#3B82F6';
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

        // CARD RESIZING
        setCardSize: (val) => {
            State.cardSize = val;
            document.documentElement.style.setProperty('--card-scale', val);
            Persistence.save();
        },

        toggleGoodDropdown: (e) => {
            e.stopPropagation();
            const dropdown = document.getElementById('dropdown-good');
            dropdown.classList.toggle('hidden');
            document.getElementById('dropdown-bad').classList.add('hidden');
        },
        toggleBadDropdown: (e) => {
            e.stopPropagation();
            const dropdown = document.getElementById('dropdown-bad');
            dropdown.classList.toggle('hidden');
            document.getElementById('dropdown-good').classList.add('hidden');
        },
        closeAllDropdowns: () => {
            document.getElementById('dropdown-good').classList.add('hidden');
            document.getElementById('dropdown-bad').classList.add('hidden');
        },

        initEmojiPickers: () => {
            document.getElementById('current-good-emoji').textContent = State.currentGood;
            document.getElementById('current-bad-emoji').textContent = State.currentBad;

            const gen = (arr, t) => arr.map(e => {
                const isSelected = (t === 'good' && e === State.currentGood) || (t === 'bad' && e === State.currentBad);
                const selectedClass = isSelected ? 'emoji-grid-selected ring-2 ring-brand-blue/30' : 'hover:bg-slate-50 hover:scale-125';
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
            document.getElementById('btn-sound').innerHTML = State.soundEnabled ? '<i data-lucide="volume-2" class="w-5 h-5"></i>' : '<i data-lucide="volume-x" class="w-5 h-5 text-red-400"></i>';
            lucide.createIcons(); Persistence.save();
        },
        toggleTheme: () => {
            const isDark = document.documentElement.classList.toggle('dark');
            localStorage.setItem('theme_class-tally', isDark ? 'dark' : 'light');
            lucide.createIcons();
        },
        initTheme: () => {
            const saved = localStorage.getItem('theme_class-tally') || 'light';
            if (saved === 'dark') document.documentElement.classList.add('dark');
            else document.documentElement.classList.remove('dark');
        },
        showBulkImportModal: () => {
            const modal = document.getElementById('bulk-import-modal');
            if (!modal) return;
            modal.classList.remove('hidden');
            setTimeout(() => modal.classList.remove('opacity-0'), 10);
            lucide.createIcons();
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
            const btn = document.getElementById('btn-show-absent');
            if (btn) {
                btn.classList.toggle('text-brand-orange', State.showAbsent);
                btn.classList.toggle('text-slate-400', !State.showAbsent);
                btn.innerHTML = State.showAbsent
                    ? '<i data-lucide="eye-off" class="w-5 h-5"></i>'
                    : '<i data-lucide="eye" class="w-5 h-5"></i>';
            }
            Persistence.save();
            UI.render();
            lucide.createIcons();
        },
        updateShowAbsentUI: () => {
            const btn = document.getElementById('btn-show-absent');
            if (btn) {
                btn.classList.toggle('text-brand-orange', State.showAbsent);
                btn.classList.toggle('text-slate-400', !State.showAbsent);
                btn.innerHTML = State.showAbsent 
                    ? '<i data-lucide="eye-off" class="w-5 h-5"></i>' 
                    : '<i data-lucide="eye" class="w-5 h-5"></i>';
            }
            lucide.createIcons();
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
                        btn.classList.add('bg-brand-blue', 'text-white', 'border-brand-blue');
                        btn.classList.remove('text-slate-400');
                    } else {
                        btn.classList.remove('bg-brand-blue', 'text-white', 'border-brand-blue');
                        btn.classList.add('text-slate-400');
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
                        rankingBtn.classList.add('border-brand-blue', 'ring-2', 'ring-brand-blue/10');
                        if (icon) icon.classList.replace('text-slate-400', 'text-brand-blue');
                        if (label) label.classList.replace('text-slate-500', 'text-brand-blue');
                    } else {
                        rankingBtn.classList.remove('border-brand-blue', 'ring-2', 'ring-brand-blue/10');
                        if (icon) icon.classList.replace('text-brand-blue', 'text-slate-400');
                        if (label) label.classList.replace('text-brand-blue', 'text-slate-500');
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
                btn.classList.add('bg-brand-blue', 'text-white', 'border-brand-blue');
                btn.classList.remove('text-slate-500', 'border-slate-100');
            } else {
                btn.classList.remove('bg-brand-blue', 'text-white', 'border-brand-blue');
                btn.classList.add('text-slate-500', 'border-slate-100');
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

            // Base dimensions
            const cardBaseWidth = 360;
            const cardBaseHeight = 320; // Increased from 256 for "longer" cards
            const gapBase = 24; 
            const padding = 48; // generous padding for safe containment

            const availableWidth = appBody.clientWidth - padding;
            const availableHeight = appBody.clientHeight - padding;
            const count = State.students.length;

            let bestScale = 0.3;
            let bestCols = 1;

            // Try different column counts (from 1 to count) to find the best fit
            for (let cols = 1; cols <= count; cols++) {
                const rows = Math.ceil(count / cols);
                const totalWidthNeeded = (cols * cardBaseWidth) + ((cols - 1) * gapBase);
                const totalHeightNeeded = (rows * cardBaseHeight) + ((rows - 1) * gapBase);

                const scaleW = availableWidth / totalWidthNeeded;
                const scaleH = availableHeight / totalHeightNeeded;

                // We want to fit within BOTH width and height
                const scale = Math.min(scaleW, scaleH);

                if (scale > bestScale) {
                    bestScale = scale;
                    bestCols = cols;
                }
            }

            // Constrain scale to reasonable limits
            bestScale = Math.min(Math.max(bestScale, 0.3), 1.2);

            // Explicitly set the number of columns to prevent auto-fill overflow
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

            if (logContainer) {
                logContainer.innerHTML = `
                    ${s.goodLogs.map((e, i) => `<span onclick="event.stopPropagation(); ClassTallyApp.Student.removeLastPoint(${s.id},'good')" class="tally-item text-xl select-none hover:opacity-50 drop-shadow-sm cursor-pointer">${e}</span>`).join('')}
                    ${s.badLogs.map(e => `<span onclick="event.stopPropagation(); ClassTallyApp.Student.removeLastPoint(${s.id},'bad')" class="tally-item text-lg grayscale opacity-80 hover:opacity-100 drop-shadow-sm cursor-pointer">${e}</span>`).join('')}
                    ${s.goodLogs.length === 0 && s.badLogs.length === 0 ? '<span class="text-xs text-slate-300 font-bold self-center w-full text-center mt-2 uppercase tracking-wide opacity-50">Empty</span>' : ''}
                `;
                logContainer.scrollTop = logContainer.scrollHeight;
            }
            if (goodCounter) goodCounter.textContent = s.goodLogs.length;
            if (badCounter) badCounter.textContent = s.badLogs.length;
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
                return;
            }
            document.getElementById('empty-state').style.display = 'none';

            container.innerHTML = visibleStudents.map((s, index) => {
                const goodCount = s.goodLogs.length;
                const badCount = s.badLogs.length;

                // Common classes/styles
                const pickedClass = State.pickedQueue.includes(s.id) ? 'ring-4 ring-brand-blue/30 scale-[0.98]' : '';
                const absentClass = s.isAbsent ? 'opacity-40 grayscale blur-[1px]' : '';
                const animationClass = animate ? 'animate-pop-in' : '';
                const animationStyle = animate ? `animation-delay: ${index * 0.05}s; animation-fill-mode: both;` : '';
                
                // RANK BADGE
                const rankBadge = (State.showRankings && index < 3) ? `
                    <div class="absolute -top-2 -left-2 z-30 w-10 h-10 flex items-center justify-center pointer-events-none drop-shadow-lg animate-pop-in">
                         <span class="text-2xl">${index === 0 ? '🥇' : index === 1 ? '🥈' : '🥉'}</span>
                    </div>
                ` : '';

                if (State.viewMode === 'list') {
                    return `
                    <div id="card-${s.id}" 
                        class="bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-[1.5rem] p-4 px-6 flex items-center gap-6 transition-all hover:border-brand-blue group relative overflow-hidden min-h-[96px] ${pickedClass} ${absentClass} ${animationClass}" style="${animationStyle}">
                        <!-- Color Accent -->
                        <div class="absolute left-0 top-0 bottom-0 w-2.5" style="background-color: ${s.cardColor}"></div>
                        
                        <!-- Avatar -->
                        <div class="w-14 h-14 rounded-2xl bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-3xl shrink-0 border border-black/5 shadow-inner" style="background-color: ${s.cardColor}15">
                            ${s.avatar || '😀'}
                        </div>

                        <!-- Name & Logs -->
                        <div class="flex-1 min-w-0 flex flex-col justify-center">
                            <div class="flex items-center gap-4 flex-wrap">
                                <h3 class="text-4xl font-black text-slate-800 dark:text-white shrink-0 leading-tight">${s.name}</h3>
                                
                                <div class="flex-1"></div>

                                <!-- Logs Display (RTL) -->
                                <div class="tally-log-container flex flex-row-reverse flex-wrap items-center justify-start gap-2 pr-4">
                                    ${s.badLogs.slice(0, 10).map(e => `<span onclick="event.stopPropagation(); ClassTallyApp.Student.removeLastPoint(${s.id},'bad')" class="tally-item select-none cursor-pointer hover:opacity-50 grayscale opacity-80 hover:opacity-100 text-9xl leading-none">${e}</span>`).join('')}
                                    ${s.goodLogs.slice(0, 25).map(e => `<span onclick="event.stopPropagation(); ClassTallyApp.Student.removeLastPoint(${s.id},'good')" class="tally-item select-none cursor-pointer hover:opacity-50 text-9xl leading-none">${e}</span>`).join('')}
                                    ${goodCount + badCount > 35 ? '<span class="text-sm text-slate-400 font-black mr-2">...</span>' : ''}
                                </div>
                            </div>
                        </div>

                        <!-- Counters & Actions -->
                        <div class="flex items-center gap-5">
                             <div class="hidden sm:flex flex-col items-end gap-0.5 px-4 border-r border-slate-100 dark:border-slate-800">
                                <span class="text-xs font-black text-brand-green uppercase tracking-tighter">${State.currentGood} ${goodCount}</span>
                                <span class="text-xs font-black text-brand-pink uppercase tracking-tighter">${State.currentBad} ${badCount}</span>
                             </div>

                             <div class="flex items-center gap-2">
                                <button onclick="ClassTallyApp.Student.addPoint(${s.id}, 'good')" 
                                    data-tooltip="Add ${State.currentGood}"
                                    class="w-12 h-12 rounded-2xl border-2 border-brand-green/20 text-brand-green hover:bg-brand-green hover:text-white transition-all flex items-center justify-center font-bold btn-chunky shadow-sm hover:shadow-brand-green/20 text-xl">${State.currentGood}</button>
                                <button onclick="ClassTallyApp.Student.addPoint(${s.id}, 'bad')" 
                                    data-tooltip="Add ${State.currentBad}"
                                    class="w-12 h-12 rounded-2xl border-2 border-brand-pink/20 text-brand-pink hover:bg-brand-pink hover:text-white transition-all flex items-center justify-center font-bold btn-chunky shadow-sm hover:shadow-brand-pink/20 text-xl">${State.currentBad}</button>
                             </div>

                             <div class="flex items-center gap-0.5 ml-1">
                                <button onclick="ClassTallyApp.Student.toggleAbsent(${s.id})" 
                                    data-tooltip="${s.isAbsent ? 'Show Student' : 'Hide Student'}"
                                    class="p-1.5 text-slate-300 hover:text-brand-orange transition-colors"><i data-lucide="${s.isAbsent ? 'eye' : 'eye-off'}" class="w-4 h-4"></i></button>
                                <button onclick="ClassTallyApp.Student.editStudent(${s.id})" 
                                    data-tooltip="Edit Student"
                                    class="p-1.5 text-slate-300 hover:text-brand-blue transition-colors"><i data-lucide="pencil" class="w-4 h-4"></i></button>
                                <button onclick="ClassTallyApp.Student.remove(${s.id})" 
                                    data-tooltip="Delete Student"
                                    class="p-1.5 text-slate-300 hover:text-red-400 transition-colors"><i data-lucide="x" class="w-4 h-4"></i></button>
                             </div>
                        </div>
                    </div>`;
                }

                // Default: Grid (Normal) View
                return `
                <div id="card-${s.id}" 
                    class="app-panel rounded-[2rem] flex flex-row relative overflow-hidden bg-white hover:border-slate-200 group transition-all duration-300 ${pickedClass} ${absentClass} ${animationClass}" style="${animationStyle}">
                    ${rankBadge}
                    
                    <div class="w-32 sm:w-40 flex-none relative flex flex-col items-center justify-center p-2 transition-colors duration-300 border-r border-black/5" style="background-color: ${s.cardColor}; background-image: radial-gradient(circle, rgba(255,255,255,0.15) 2px, transparent 2.5px); background-size: 14px 14px;">
                        <div class="absolute inset-0 bg-gradient-to-b from-black/0 to-black/10"></div>
                        
                        <div class="w-24 h-24 rounded-full bg-white p-1.5 shadow-xl ring-4 ring-white/20 relative z-10 mb-4 transform group-hover:scale-105 transition-transform duration-300">
                             <div class="w-full h-full rounded-full bg-slate-50 flex items-center justify-center text-5xl select-none overflow-hidden">
                                <span class="filter drop-shadow-sm group-hover:scale-110 transition-transform duration-500 block">${s.avatar || '😀'}</span>
                            </div>
                        </div>

                        <!-- Numeric Counters -->
                        <div class="flex gap-2 relative z-10">
                            <div class="bg-white/90 backdrop-blur-sm px-2 py-0.5 rounded-full text-xs font-black text-brand-green flex items-center gap-1 shadow-sm">
                                <span>${State.currentGood}</span><span class="good-count">${s.goodLogs.length}</span>
                            </div>
                            <div class="bg-white/90 backdrop-blur-sm px-2 py-0.5 rounded-full text-xs font-black text-brand-pink flex items-center gap-1 shadow-sm">
                                <span>${State.currentBad}</span><span class="bad-count">${s.badLogs.length}</span>
                            </div>
                        </div>
                    </div>

                    <div class="flex-1 flex flex-col p-4 min-w-0 justify-between relative bg-gradient-to-br from-white to-slate-50">
                        <div class="flex justify-between items-start mb-2 pl-1 pt-1">
                            <div class="flex-1 min-w-0 pr-2">
                                ${s.signatureData ?
                        `<img src="${s.signatureData}" class="h-16 object-contain -ml-2" alt="Signature" />` :
                        `<h3 class="text-3xl font-black text-slate-800 truncate tracking-tight leading-none cursor-text hover:text-brand-blue transition-colors" title="Click to edit name" onclick="ClassTallyApp.Student.editStudent(${s.id})">${s.name}</h3>`
                    }
                            </div>
                            <div class="flex gap-1 -mt-2 -mr-2">
                                <button onclick="ClassTallyApp.Student.toggleAbsent(${s.id})" 
                                    data-tooltip="${s.isAbsent ? 'Mark Present' : 'Mark Absent'}"
                                    class="${s.isAbsent ? 'text-brand-orange' : 'text-slate-300'} hover:text-brand-orange p-2 rounded-xl hover:bg-orange-50 transition-colors">
                                    <i data-lucide="${s.isAbsent ? 'eye' : 'eye-off'}" class="w-4 h-4"></i>
                                </button>
                                <button onclick="ClassTallyApp.Student.editStudent(${s.id})" 
                                    data-tooltip="Edit Name"
                                    class="text-slate-300 hover:text-brand-blue p-2 rounded-xl hover:bg-blue-50 transition-colors">
                                    <i data-lucide="pencil" class="w-4 h-4"></i>
                                </button>
                                <button onclick="ClassTallyApp.Student.emptyScore(${s.id})" 
                                    data-tooltip="Reset Score"
                                    class="text-slate-300 hover:text-brand-orange p-2 rounded-xl hover:bg-orange-50 transition-colors">
                                    <i data-lucide="rotate-ccw" class="w-4 h-4"></i>
                                </button>
                                <button onclick="ClassTallyApp.Student.remove(${s.id})" 
                                    data-tooltip="Delete Student"
                                    class="text-slate-300 hover:text-red-400 p-2 rounded-xl hover:bg-red-50 transition-colors">
                                    <i data-lucide="x" class="w-5 h-5"></i>
                                </button>
                            </div>
                        </div>

                        <div class="flex-grow bg-white rounded-xl border border-slate-100 p-2.5 mb-4 relative group/logs overflow-hidden shadow-inner">
                             <div class="custom-scrollbar tally-log-container flex flex-wrap content-start gap-1.5 h-full overflow-y-auto w-full">
                                ${s.goodLogs.map((e, i) => `<span onclick="event.stopPropagation(); ClassTallyApp.Student.removeLastPoint(${s.id},'good')" class="tally-item text-xl select-none hover:opacity-50 drop-shadow-sm cursor-pointer">${e}</span>`).join('')}
                                ${s.badLogs.map(e => `<span onclick="event.stopPropagation(); ClassTallyApp.Student.removeLastPoint(${s.id},'bad')" class="tally-item text-lg grayscale opacity-80 hover:opacity-100 drop-shadow-sm cursor-pointer">${e}</span>`).join('')}
                                ${s.goodLogs.length === 0 && s.badLogs.length === 0 ? '<span class="text-xs text-slate-300 font-bold self-center w-full text-center mt-2 uppercase tracking-wide opacity-50">Empty</span>' : ''}
                            </div>
                             <div class="tap-hint absolute bottom-1 right-2 text-[8px] text-slate-300 font-bold uppercase tracking-widest pointer-events-none opacity-0 group-hover/logs:opacity-100 transition-opacity bg-white px-1 rounded">Click items to remove</div>
                        </div>

                        <div class="flex gap-3 h-14">
                             <button onclick="ClassTallyApp.Student.addPoint(${s.id}, 'good')" 
                                class="flex-1 bg-white hover:bg-brand-green hover:text-white text-brand-green border border-slate-100 hover:border-brand-green rounded-2xl flex items-center justify-center gap-2 transition-all active:scale-95 font-bold shadow-sm hover:shadow-lg hover:-translate-y-1 group/btn">
                                <span class="text-2xl filter drop-shadow-sm group-hover/btn:scale-110 transition-transform">${State.currentGood}</span>
                                <span class="hidden xl:inline text-sm uppercase tracking-wide">Good</span>
                            </button>
                            <button onclick="ClassTallyApp.Student.addPoint(${s.id}, 'bad')" 
                                class="flex-1 bg-white hover:bg-brand-pink hover:text-white text-brand-pink border border-slate-100 hover:border-brand-pink rounded-2xl flex items-center justify-center gap-2 transition-all active:scale-95 font-bold shadow-sm hover:shadow-lg hover:-translate-y-1 group/btn">
                                <span class="text-2xl filter drop-shadow-sm group-hover/btn:scale-110 transition-transform">${State.currentBad}</span>
                                <span class="hidden xl:inline text-sm uppercase tracking-wide">Bad</span>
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
            
            lucide.createIcons();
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
                            class="h-[3.25rem] sm:h-14 bg-white dark:bg-slate-800 border-2 border-b-[4px] sm:border-b-[5px] border-slate-200 dark:border-slate-900 rounded-xl font-bold text-lg text-slate-700 dark:text-slate-200 shadow-sm active:translate-y-1 active:border-b-2 active:mt-1 transition-all flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-700">
                            ${k === '⌫' ? '<i data-lucide="delete" class="w-5 h-5 pointer-events-none"></i>' : k}
                        </button>
                    `).join('')}
                </div>
            `).join('');

            // Add a space bar row
            kb.innerHTML += `
                <div class="flex justify-center w-full mt-1">
                    <button onclick="ClassTallyApp.Keyboard.press(' ')" style="flex: 1;" 
                        class="h-[3.25rem] sm:h-14 bg-white dark:bg-slate-800 border-2 border-b-[4px] sm:border-b-[5px] border-slate-200 dark:border-slate-900 rounded-xl font-bold text-sm text-slate-500 shadow-sm active:translate-y-1 active:border-b-2 active:mt-1 transition-all flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-700 uppercase tracking-widest">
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

            // Resize observer for Auto-Fit
            const resizeObserver = new ResizeObserver(() => {
                if (State.isAutoFit) UI.calculateAutoFitScale();
            });
            resizeObserver.observe(document.getElementById('app-body'));

            document.addEventListener('click', UI.closeAllDropdowns);
            document.getElementById('btn-sound').innerHTML = State.soundEnabled ? '<i data-lucide="volume-2" class="w-5 h-5"></i>' : '<i data-lucide="volume-x" class="w-5 h-5 text-red-400"></i>';
            lucide.createIcons();
            UI.updateShowAbsentUI();
        },
        Student, Teams, UI, Timer, CanvasDraw, Keyboard, Tooltip
    };
})();

window.onload = async function () {
    await requireAuth()
    await ClassTallyApp.init()
}