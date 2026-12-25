let PRESETS = {};
let currentSetName = 'A1 English Starter';
let currentPassages = [];
let appMode = 'quick'; // 'quick' | 'custom'
let setsLib = null;
let isHydrating = false;

let playPassages = [];
let currentStep = 0;
let score = 0;
let hintsUsed = 0;
let isChecking = false;
let passageTokens = [];
let errorRanges = [];
let clickedWords = new Set();
let hintedWords = new Set();
let missedReviewItems = [];

// Classroom Options
const OPTIONS = {
    showErrorCount: true,
    shufflePassages: false,
    timerSeconds: 0,
};
let roundTimerInterval = null;
let timeRemaining = 0;
let activePresetKey = null;

// ── Broadcast System (Student View) ──
const IS_PLAYER_WINDOW = new URLSearchParams(location.search).has('player');
const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('fix-em-sync') : null;
let _bcThrottle = null;
let _bcLastTime = 0;

function broadcastState(options = {}) {
    if (!bc || IS_PLAYER_WINDOW) return;
    const now = performance.now();
    const minInterval = options.immediate ? 0 : 80;
    if (_bcThrottle) clearTimeout(_bcThrottle);
    const go = () => { _bcLastTime = performance.now(); _performBroadcast(); };
    if (now - _bcLastTime >= minInterval) go();
    else _bcThrottle = setTimeout(go, minInterval - (now - _bcLastTime));
}

function broadcastFullState() {
    broadcastState({ immediate: true });
}

function _performBroadcast() {
    const gameVisible = !document.getElementById('game-screen')?.classList.contains('hidden');
    const resultVisible = !document.getElementById('result-screen')?.classList.contains('hidden');

    bc.postMessage({
        type: 'state-update',
        gameVisible,
        resultVisible,
        currentStep,
        totalSteps: playPassages.length,
        score,
        passageHTML: document.getElementById('passage-text')?.innerHTML || '',
        passageFontSize: document.getElementById('passage-text')?.style.fontSize || '',
        passageTag: document.getElementById('passage-tag')?.textContent || '',
        passageTitle: document.getElementById('passage-title')?.textContent || '',
        selectionCounter: document.getElementById('selection-counter')?.textContent || '',
        selectionCounterHidden: document.getElementById('selection-counter')?.classList.contains('hidden') || false,
        explanationHTML: document.getElementById('explanation-content')?.innerHTML || '',
        explanationVisible: document.getElementById('explanation-panel')?.classList.contains('visible') || false,
        progressPct: document.getElementById('progress-bar')?.style.width || '0%',
        timerText: document.getElementById('timer-text')?.textContent || '',
        timerVisible: !document.getElementById('timer-badge')?.classList.contains('hidden'),
        finalScore: document.getElementById('final-score')?.textContent || '',
        finalAccuracy: document.getElementById('final-accuracy')?.textContent || '',
        finalRank: document.getElementById('final-rank')?.textContent || '',
        finalRankClass: document.getElementById('final-rank')?.className || '',
        finalMessage: document.getElementById('final-message')?.textContent || '',
    });
}

if (bc && IS_PLAYER_WINDOW) {
    bc.onmessage = ({ data }) => {
        if (data.type !== 'state-update') return;
        if (window._playerRetryInterval) {
            clearInterval(window._playerRetryInterval);
            window._playerRetryInterval = null;
        }
        window._playerLoadingEl?.remove();
        window._playerLoadingEl = null;

        document.getElementById('landing-screen')?.classList.add('hidden');
        document.getElementById('custom-mode')?.classList.add('hidden');
        document.getElementById('play-mode')?.classList.remove('hidden');

        if (data.resultVisible) {
            document.getElementById('game-screen')?.classList.add('hidden');
            document.getElementById('result-screen')?.classList.remove('hidden');
            const fm = document.getElementById('final-message'); if (fm) fm.textContent = data.finalMessage;
            const fs = document.getElementById('final-score'); if (fs) fs.textContent = data.finalScore;
            const fa = document.getElementById('final-accuracy'); if (fa) fa.textContent = data.finalAccuracy;
            const fr = document.getElementById('final-rank');
            if (fr) { fr.textContent = data.finalRank; fr.className = data.finalRankClass; }
        } else if (data.gameVisible) {
            document.getElementById('result-screen')?.classList.add('hidden');
            document.getElementById('game-screen')?.classList.remove('hidden');

            const pt = document.getElementById('passage-text');
            if (pt) {
                pt.innerHTML = data.passageHTML;
                if (data.passageFontSize) pt.style.fontSize = data.passageFontSize;
                pt.querySelectorAll('.passage-word').forEach((el) => {
                    el.style.pointerEvents = 'none';
                    el.onclick = null;
                });
            }
            const tag = document.getElementById('passage-tag'); if (tag) tag.textContent = data.passageTag;
            const title = document.getElementById('passage-title'); if (title) title.textContent = data.passageTitle;
            const sc = document.getElementById('selection-counter');
            if (sc) {
                sc.textContent = data.selectionCounter;
                sc.classList.toggle('hidden', !!data.selectionCounterHidden);
            }
            const pb = document.getElementById('progress-bar'); if (pb) pb.style.width = data.progressPct;
            const st = document.getElementById('score-text'); if (st) st.textContent = data.score;
            const pt2 = document.getElementById('progress-text'); if (pt2) pt2.textContent = `${data.currentStep + 1}/${data.totalSteps}`;

            const tb = document.getElementById('timer-badge');
            const tt = document.getElementById('timer-text');
            if (tb && tt) {
                tb.classList.toggle('hidden', !data.timerVisible);
                tb.classList.toggle('flex', !!data.timerVisible);
                tt.textContent = data.timerText;
            }

            const expPanel = document.getElementById('explanation-panel');
            if (expPanel) expPanel.classList.toggle('visible', !!data.explanationVisible);
            const expContent = document.getElementById('explanation-content');
            if (expContent) expContent.innerHTML = data.explanationHTML;
        } else {
            document.getElementById('game-screen')?.classList.add('hidden');
            document.getElementById('result-screen')?.classList.add('hidden');
            document.getElementById('landing-screen')?.classList.remove('hidden');
        }

        const sd = document.getElementById('student-info-display');
        if (sd) {
            sd.textContent = data.gameVisible
                ? `${data.currentStep + 1} / ${data.totalSteps} · Score ${data.score}`
                : (data.resultVisible ? 'Round Complete!' : 'Waiting for teacher...');
        }
    };
}

// ── Theme, Sound & Fullscreen ──
function initTheme() {
    updateThemeUI();
}

function toggleTheme() {
    const isDark = !document.documentElement.classList.contains('dark');
    if (window.KlassKitTheme && typeof window.KlassKitTheme.setDark === 'function') {
        window.KlassKitTheme.setDark(isDark);
    } else {
        document.documentElement.classList.toggle('dark', isDark);
    }
    try { localStorage.setItem('theme_hub', JSON.stringify(isDark ? 'dark' : 'light')); } catch (_) {}
    updateThemeUI();
}

function updateThemeUI() {
    const isDark = document.documentElement.classList.contains('dark');
    const icon = document.getElementById('theme-icon');
    if (icon) {
        icon.setAttribute('data-lucide', isDark ? 'sun' : 'moon');
        if (window.lucide) lucide.createIcons();
    }
}

const AudioEngine = {
    muted: false,
    ctx: null,
    init() {
        try {
            this.muted = localStorage.getItem('kk_fixem_muted') === '1';
        } catch (_) {}
        this.updateUI();
    },
    toggle() {
        this.muted = !this.muted;
        try { localStorage.setItem('kk_fixem_muted', this.muted ? '1' : '0'); } catch (_) {}
        this.updateUI();
        if (!this.muted) this.playTone(640, 'sine', 0.08);
    },
    updateUI() {
        const icon = document.getElementById('sound-icon');
        if (icon) {
            icon.setAttribute('data-lucide', this.muted ? 'volume-x' : 'volume-2');
            icon.className = `w-4 h-4 ${this.muted ? 'text-ink-muted' : 'text-green-ink'}`;
            if (window.lucide) lucide.createIcons();
        }
    },
    playTone(freq, type, duration, vol = 0.09) {
        if (this.muted) return;
        try {
            if (!this.ctx) {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (!AudioCtx) return;
                this.ctx = new AudioCtx();
            }
            if (this.ctx.state === 'suspended') this.ctx.resume();
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
            gain.gain.setValueAtTime(vol, this.ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start();
            osc.stop(this.ctx.currentTime + duration);
        } catch (_) {}
    },
    correct() {
        this.playTone(587, 'sine', 0.14);
        setTimeout(() => this.playTone(880, 'sine', 0.24), 90);
    },
    wrong() {
        this.playTone(220, 'sawtooth', 0.22, 0.06);
    },
    hint() {
        this.playTone(720, 'triangle', 0.12);
    }
};

function toggleSound() {
    AudioEngine.toggle();
}

function toggleFullscreen() {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
        document.exitFullscreen?.().catch(() => {});
    }
}

document.addEventListener('fullscreenchange', () => {
    const icon = document.querySelector('#fullscreenBtn [data-lucide], #fullscreenBtn svg');
    if (icon) {
        icon.setAttribute('data-lucide', document.fullscreenElement ? 'minimize-2' : 'maximize-2');
        if (window.lucide) lucide.createIcons();
    }
});

function notifyToast(msg, type = 'info') {
    if (window.KlassKitModalToast && typeof window.KlassKitModalToast.toast === 'function') {
        window.KlassKitModalToast.toast(msg, type);
    } else if (typeof window.showToast === 'function') {
        window.showToast(msg, type);
    }
}

// ── Quick / Custom Dual-Mode ──
function setAppMode(target) {
    appMode = target === 'custom' ? 'custom' : 'quick';
    try { localStorage.setItem('kk_fixem_mode', appMode); } catch (_) {}

    const customEl = document.getElementById('custom-mode');
    const playEl = document.getElementById('play-mode');
    const btnQuick = document.getElementById('qc-btn-quick');
    const btnCustom = document.getElementById('qc-btn-custom');

    btnQuick?.classList.toggle('is-active', appMode === 'quick');
    btnQuick?.setAttribute('aria-selected', appMode === 'quick' ? 'true' : 'false');
    btnCustom?.classList.toggle('is-active', appMode === 'custom');
    btnCustom?.setAttribute('aria-selected', appMode === 'custom' ? 'true' : 'false');

    if (appMode === 'custom') {
        stopRoundTimer();
        customEl?.classList.remove('hidden');
        customEl?.classList.add('grid');
        playEl?.classList.add('hidden');
        document.getElementById('btn-back-lobby')?.classList.add('hidden');
        document.getElementById('header-badge')?.classList.add('hidden');
        if (setsLib) setsLib.renderBar();
        updateLandingHeader();
        renderEditor();
    } else {
        customEl?.classList.add('hidden');
        customEl?.classList.remove('grid');
        playEl?.classList.remove('hidden');
        resetGameState();
    }
    if (window.lucide) lucide.createIcons();
}

function exitToLobby() {
    stopRoundTimer();
    resetGameState();
    broadcastFullState();
}

// ── Data & Editor ──
function makeDefaultPassage() {
    return {
        id: 'p_' + Date.now(),
        title: '',
        level: 'A1',
        text: '',
        errors: [{ errorText: '', correction: '', explanation: '' }]
    };
}

function updateCollectionName(name) {
    currentSetName = name;
    saveData();
}

function isPassageValid(p) {
    return Boolean(
        p &&
        typeof p.text === 'string' &&
        p.text.trim() &&
        Array.isArray(p.errors) &&
        p.errors.some((e) => e.errorText?.trim() && e.correction?.trim())
    );
}

function countValidErrors(passages) {
    return passages.reduce((sum, p) => {
        if (!isPassageValid(p)) return sum;
        return sum + p.errors.filter((e) => e.errorText?.trim() && e.correction?.trim()).length;
    }, 0);
}

function updateLandingHeader() {
    const nameInput = document.getElementById('set-name-input');
    if (nameInput && document.activeElement !== nameInput) {
        nameInput.value = currentSetName || '';
    }

    const validPassages = currentPassages.filter((p) => isPassageValid(p));
    const cnt = validPassages.length;
    const totalErrs = countValidErrors(validPassages);

    const landingTitle = document.getElementById('landing-title');
    const landingDesc = document.getElementById('landing-desc');
    const statsPill = document.getElementById('landing-stats-pill');
    const startBtn = document.getElementById('start-btn');
    const editorSummary = document.getElementById('editor-summary-badge');

    const fallbackTitle = (document.getElementById('set-name-input')?.placeholder || 'Grammar Detective').trim();
    if (landingTitle) {
        landingTitle.textContent = (currentSetName && currentSetName.trim())
            ? currentSetName.trim().toUpperCase()
            : fallbackTitle.toUpperCase();
    }
    if (statsPill) {
        statsPill.textContent = `${cnt} Passage${cnt === 1 ? '' : 's'} · ${totalErrs} Error${totalErrs === 1 ? '' : 's'}`;
    }
    if (editorSummary) {
        editorSummary.textContent = `${cnt} valid / ${currentPassages.length} total`;
    }
    if (landingDesc) {
        landingDesc.textContent = cnt > 0
            ? `Spot ${totalErrs} hidden grammar mistake${totalErrs === 1 ? '' : 's'} across ${cnt} passage${cnt === 1 ? '' : 's'}.`
            : 'Pick a Starter Set below or paste a passage to begin!';
    }
    if (startBtn) startBtn.disabled = cnt === 0;
}

function addPassage() {
    currentPassages.push(makeDefaultPassage());
    saveData();
    renderEditor();
    setTimeout(() => {
        const editor = document.getElementById('passages-editor');
        if (editor) editor.scrollTop = editor.scrollHeight;
    }, 40);
}

function removePassage(idx) {
    if (currentPassages.length <= 1) return;
    currentPassages.splice(idx, 1);
    saveData();
    renderEditor();
}

function duplicatePassage(idx) {
    const p = currentPassages[idx];
    const copy = JSON.parse(JSON.stringify(p));
    copy.id = 'p_' + Date.now();
    currentPassages.splice(idx + 1, 0, copy);
    saveData();
    renderEditor();
}

function addError(pIdx) {
    currentPassages[pIdx].errors.push({ errorText: '', correction: '', explanation: '' });
    saveData();
    renderEditor();
}

function removeError(pIdx, eIdx) {
    const p = currentPassages[pIdx];
    if (p.errors.length <= 1) return;
    p.errors.splice(eIdx, 1);
    saveData();
    renderEditor();
}

function updatePassageField(pIdx, field, val) {
    currentPassages[pIdx][field] = val;
    saveData();
    if (field === 'text') updateErrorMatchBadges(pIdx);
}

function updateErrorField(pIdx, eIdx, field, val) {
    currentPassages[pIdx].errors[eIdx][field] = val;
    saveData();
    if (field === 'errorText') updateErrorMatchBadges(pIdx);
}

function isErrorInPassage(passageText, errorText) {
    if (!passageText || !errorText || !errorText.trim()) return null;
    return passageText.toLowerCase().includes(errorText.trim().toLowerCase());
}

function updateErrorMatchBadges(pIdx) {
    const p = currentPassages[pIdx];
    if (!p) return;
    p.errors.forEach((e, eIdx) => {
        const badge = document.getElementById(`match-badge-${pIdx}-${eIdx}`);
        if (!badge) return;
        const matched = isErrorInPassage(p.text, e.errorText);
        if (matched === null) {
            badge.textContent = '';
            badge.className = 'hidden';
        } else if (matched) {
            badge.textContent = 'Matched';
            badge.className = 'px-2 py-0.5 rounded text-[10px] font-extrabold uppercase bg-green/15 text-green-ink border border-green/30 shrink-0';
        } else {
            badge.textContent = 'Not in text';
            badge.className = 'px-2 py-0.5 rounded text-[10px] font-extrabold uppercase bg-pink/15 text-pink-ink border border-pink/30 shrink-0';
        }
    });
}

function renderEditor() {
    const container = document.getElementById('passages-editor');
    if (!container) return;
    container.innerHTML = '';

    currentPassages.forEach((p, idx) => {
        const card = document.createElement('div');
        card.className = 'bg-surface-muted/40 border-2 border-line rounded-2xl shadow-hard-sm relative group overflow-hidden';
        card.innerHTML = `
            <div class="flex items-center gap-3 px-4 pt-3.5 pb-2.5 border-b-2 border-line-muted bg-card">
                <span class="w-8 h-8 rounded-lg bg-orange text-on-orange flex items-center justify-center font-heading text-base border-2 border-line shadow-hard-sm shrink-0">${idx + 1}</span>
                <input type="text" value="${escapeHtml(p.title)}" oninput="updatePassageField(${idx},'title',this.value)" placeholder="Passage title..."
                    class="flex-1 bg-transparent border-b-2 border-line-muted focus:border-orange outline-none font-heading text-base text-ink placeholder:text-ink-muted/50 min-w-0">
                <select onchange="updatePassageField(${idx},'level',this.value)"
                    class="type-select text-[11px] font-extrabold uppercase tracking-wider bg-surface-muted border-2 border-line-muted rounded-lg px-2.5 py-1 text-ink cursor-pointer focus:outline-none focus:border-orange">
                    ${['A1', 'A2', 'B1', 'B1+', 'B2', 'B2+', 'C1', 'C2'].map((lvl) => `<option value="${lvl}" ${p.level === lvl ? 'selected' : ''}>${lvl}</option>`).join('')}
                </select>
                <div class="flex items-center gap-1">
                    <button type="button" onclick="duplicatePassage(${idx})" class="w-7 h-7 rounded-lg flex items-center justify-center text-ink-muted hover:text-blue-ink hover:bg-blue/10 shrink-0" title="Duplicate passage">
                        <i data-lucide="copy" class="w-4 h-4"></i>
                    </button>
                    <button type="button" onclick="removePassage(${idx})" class="w-7 h-7 rounded-lg flex items-center justify-center text-ink-muted hover:text-pink-ink hover:bg-pink/10 shrink-0" title="Remove passage">
                        <i data-lucide="x" class="w-4 h-4"></i>
                    </button>
                </div>
            </div>
            <div class="px-4 pt-3 pb-2">
                <textarea oninput="updatePassageField(${idx},'text',this.value)" placeholder="Type or paste the reading passage here..."
                    class="w-full bg-card border-2 border-line-muted rounded-xl px-3.5 py-2.5 font-semibold text-sm sm:text-base text-ink focus:outline-none focus:border-orange resize-none transition-colors" rows="3">${escapeHtml(p.text)}</textarea>
            </div>
            <div class="px-4 pb-3.5">
                <p class="text-[10px] font-extrabold text-pink-ink uppercase tracking-[0.2em] mb-2">Grammar Errors</p>
                <div class="space-y-2">
                    ${p.errors.map((e, eIdx) => {
                        const matched = isErrorInPassage(p.text, e.errorText);
                        const badgeClass = matched === null
                            ? 'hidden'
                            : (matched
                                ? 'px-2 py-0.5 rounded text-[10px] font-extrabold uppercase bg-green/15 text-green-ink border border-green/30 shrink-0'
                                : 'px-2 py-0.5 rounded text-[10px] font-extrabold uppercase bg-pink/15 text-pink-ink border border-pink/30 shrink-0');
                        const badgeText = matched === null ? '' : (matched ? 'Matched' : 'Not in text');
                        return `
                        <div class="space-y-1.5 bg-card p-2.5 rounded-xl border border-line-muted">
                            <div class="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                                <input type="text" value="${escapeHtml(e.errorText)}" oninput="updateErrorField(${idx},${eIdx},'errorText',this.value)" placeholder="Wrong word(s)"
                                    class="flex-1 min-w-[120px] bg-surface-muted/50 border-2 border-pink/30 rounded-lg px-3 py-1.5 font-bold text-sm text-ink focus:outline-none focus:border-pink transition-colors">
                                <span class="text-ink-muted font-black text-xs">→</span>
                                <input type="text" value="${escapeHtml(e.correction)}" oninput="updateErrorField(${idx},${eIdx},'correction',this.value)" placeholder="Correction"
                                    class="flex-1 min-w-[120px] bg-surface-muted/50 border-2 border-green/30 rounded-lg px-3 py-1.5 font-bold text-sm text-ink focus:outline-none focus:border-green transition-colors">
                                <span id="match-badge-${idx}-${eIdx}" class="${badgeClass}">${badgeText}</span>
                                ${p.errors.length > 1 ? `<button type="button" onclick="removeError(${idx},${eIdx})" class="w-6 h-6 rounded flex items-center justify-center text-ink-muted hover:text-pink-ink shrink-0" title="Remove error"><i data-lucide="x" class="w-3.5 h-3.5"></i></button>` : ''}
                            </div>
                            <input type="text" value="${escapeHtml(e.explanation || '')}" oninput="updateErrorField(${idx},${eIdx},'explanation',this.value)" placeholder="Grammar explanation (optional)"
                                class="w-full bg-blue/5 border border-blue/25 rounded-lg px-3 py-1 font-semibold text-xs text-ink focus:outline-none focus:border-blue transition-colors placeholder:text-ink-muted/60">
                        </div>`;
                    }).join('')}
                </div>
                <button type="button" onclick="addError(${idx})" class="mt-2.5 text-xs font-extrabold text-pink-ink hover:underline flex items-center gap-1 uppercase tracking-wider">
                    <i data-lucide="plus" class="w-3.5 h-3.5"></i> Add Error
                </button>
            </div>`;
        container.appendChild(card);
    });
    if (window.lucide) lucide.createIcons();
}

// ── KlassKitSets Integration (Preserves Existing Keys & Cloud Sync) ──
function getFixEmWorkspace() {
    return {
        name: currentSetName || 'Untitled Grammar Set',
        passages: Array.isArray(currentPassages) ? currentPassages : [],
        updatedAt: Date.now()
    };
}

async function applyFixEmWorkspace(ws, ctx = {}) {
    isHydrating = true;
    try {
        const src = ws && typeof ws === 'object' ? ws : {};
        currentSetName = ctx?.record?.title || src.name || src.title || 'New Grammar Set';
        currentPassages = Array.isArray(src.passages) && src.passages.length > 0
            ? JSON.parse(JSON.stringify(src.passages))
            : [makeDefaultPassage()];
        updateLandingHeader();
        if (appMode === 'custom') renderEditor();
    } finally {
        isHydrating = false;
    }
}

function saveData() {
    updateLandingHeader();
    if (!isHydrating && setsLib) setsLib.markDirty();
}

async function loadData() {
    if (!window.KlassKitSets || typeof window.KlassKitSets.create !== 'function') {
        if (currentPassages.length === 0) applyStarterFallback();
        updateLandingHeader();
        return;
    }

    setsLib = window.KlassKitSets.create({
        id: 'fix-em',
        appId: 'fix-em',
        title: 'Saved Grammar Sets',
        accentColor: 'orange',
        unitLabel: 'grammar set',
        unitLabelPlural: 'grammar sets',
        untitledLabel: 'Untitled Grammar Set',
        unsavedSessionLabel: 'Unsaved Grammar Set',
        mountBar: '#sets-library-slot',
        inlineLibrary: true,
        enableCtrlS: true,
        storageKey: 'kk_fix_em_ws',
        libraryKey: 'kk_fix_em_sets',
        metaKey: 'kk_fix_em_meta',
        cloudToolKey: 'fix_em',
        useToolSetsTable: true,
        getWorkspace: getFixEmWorkspace,
        serializeSet: (ws, title) => ({
            name: title,
            passages: Array.isArray(ws.passages) ? ws.passages : [],
            timestamp: Date.now()
        }),
        deserializeSet: (rec) => ({
            name: rec.title || rec.name || 'Untitled Grammar Set',
            passages: Array.isArray(rec.passages) && rec.passages.length > 0 ? rec.passages : [makeDefaultPassage()]
        }),
        getSetMeta: (s) => {
            const cnt = Array.isArray(s.passages) ? s.passages.filter((p) => isPassageValid(p)).length : 0;
            return `${cnt} passage${cnt === 1 ? '' : 's'}`;
        },
        isWorkspacePristine: (ws) => !Array.isArray(ws?.passages) || ws.passages.every((p) => !p.title?.trim() && !p.text?.trim()),
        applyWorkspace: applyFixEmWorkspace,
        createBlankWorkspace: async () => {
            isHydrating = true;
            try {
                currentSetName = 'New Grammar Set';
                currentPassages = [makeDefaultPassage()];
                updateLandingHeader();
                if (appMode === 'custom') renderEditor();
            } finally {
                isHydrating = false;
            }
        },
        onStateChange: (st) => {
            if (st && st.currentId !== null && st.currentTitle && document.activeElement?.id !== 'set-name-input') {
                currentSetName = st.currentTitle;
                updateLandingHeader();
            }
        },
        legacyImport: async () => {
            const rawLegacyCol = localStorage.getItem('fix_em_collections');
            const legacyId = localStorage.getItem('fix_em_last_id');
            const rawProg = localStorage.getItem('prog_fix_em');

            const importedSets = [];
            let workspace = null;
            let activeId = null;

            const ingestCollections = (cols, lastId) => {
                if (!Array.isArray(cols)) return;
                for (const c of cols) {
                    if (!c || typeof c !== 'object') continue;
                    importedSets.push({
                        id: c.id || ('fixem_' + importedSets.length),
                        title: c.name || 'Untitled Grammar Set',
                        name: c.name || 'Untitled Grammar Set',
                        passages: Array.isArray(c.passages) ? c.passages : [],
                        createdAt: c.timestamp || Date.now(),
                        updated: c.timestamp || Date.now(),
                        updatedAt: c.timestamp || Date.now(),
                        timestamp: c.timestamp || Date.now()
                    });
                }
                if (lastId) activeId = lastId;
                const active = cols.find((c) => String(c.id) === String(lastId)) || cols[0];
                if (active && !workspace) {
                    workspace = { name: active.name || 'Untitled Grammar Set', passages: active.passages || [], updatedAt: active.timestamp || Date.now() };
                }
            };

            if (rawProg) {
                try {
                    const p = JSON.parse(rawProg);
                    ingestCollections(p?.collections, p?.lastId);
                } catch (_) {}
            }
            if (rawLegacyCol) {
                try {
                    ingestCollections(JSON.parse(rawLegacyCol), legacyId);
                } catch (_) {}
            }
            return { sets: importedSets, workspace, activeId };
        },
        parseCloudPayload: (raw) => {
            if (!raw || typeof raw !== 'object') return {};
            if (Array.isArray(raw.sets) || raw.workspace) {
                return {
                    workspace: raw.workspace,
                    sets: Array.isArray(raw.sets) ? raw.sets : [],
                    meta: raw.meta,
                    deletedIds: raw.deletedIds
                };
            }
            if (Array.isArray(raw.collections)) {
                const mappedSets = raw.collections.map((c, idx) => ({
                    id: c.id || `cloud_fixem_${idx}`,
                    title: c.name || c.title || 'Untitled Grammar Set',
                    name: c.name || c.title || 'Untitled Grammar Set',
                    passages: Array.isArray(c.passages) ? c.passages : [],
                    createdAt: c.timestamp || Date.now(),
                    updated: c.timestamp || raw.updatedAt || Date.now(),
                    updatedAt: c.timestamp || raw.updatedAt || Date.now(),
                    timestamp: c.timestamp || Date.now()
                }));
                const active = raw.collections.find((c) => String(c.id) === String(raw.lastId)) || raw.collections[0];
                return {
                    sets: mappedSets,
                    workspace: active ? { name: active.name || 'Untitled Grammar Set', passages: active.passages || [], updatedAt: raw.updatedAt || 0 } : null,
                    meta: raw.lastId ? { id: raw.lastId } : undefined,
                    deletedIds: raw.deletedIds
                };
            }
            return {};
        },
        buildCloudPayload: ({ workspace, sets, meta, deletedIds, useToolSetsTable }) => {
            if (useToolSetsTable) {
                return {
                    workspace,
                    meta,
                    deletedIds,
                    lastId: meta?.id || null,
                    updatedAt: Date.now()
                };
            }
            return {
                workspace,
                sets,
                meta,
                deletedIds,
                collections: (sets || []).map((s) => ({
                    id: s.id,
                    name: s.title || s.name || 'Untitled Grammar Set',
                    passages: Array.isArray(s.passages) ? s.passages : [],
                    timestamp: s.updated || s.createdAt || Date.now()
                })),
                lastId: meta?.id || null,
                updatedAt: Date.now()
            };
        }
    });

    isHydrating = true;
    try {
        const boot = setsLib.initLocal();
        if (boot && boot.workspace && Array.isArray(boot.workspace.passages) && boot.workspace.passages.some((p) => isPassageValid(p))) {
            await applyFixEmWorkspace(boot.workspace, { source: 'local', record: boot.activeSet });
        } else {
            applyStarterFallback();
        }
        setsLib.renderBar();
        await setsLib.runLegacyImport();
        await setsLib.syncFromCloud();
    } finally {
        isHydrating = false;
    }
    if (appMode === 'custom') renderEditor();
}

function applyStarterFallback() {
    if (PRESETS.a1_english) {
        activePresetKey = 'a1_english';
        currentSetName = '';
        currentPassages = JSON.parse(JSON.stringify(PRESETS.a1_english));
    } else {
        currentSetName = '';
        currentPassages = [makeDefaultPassage()];
    }
    highlightQuickPresetChip();
    updateLandingHeader();
}

function loadPreset(key, title) {
    if (!PRESETS[key]) return;
    activePresetKey = key;
    currentSetName = title || key;
    currentPassages = JSON.parse(JSON.stringify(PRESETS[key]));
    if (setsLib) {
        setsLib.detachActiveSet();
        setsLib.setActive(null, currentSetName, true);
    }
    saveData();
    highlightQuickPresetChip();
    if (appMode === 'custom') renderEditor();
    AudioEngine.playTone(760, 'sine', 0.09);
    notifyToast(`Loaded "${currentSetName}"`, 'success');
}

function loadPresetAndRefresh(key, title) {
    loadPreset(key, title);
    updateLandingHeader();
}

function highlightQuickPresetChip() {
    document.querySelectorAll('.quick-level-btn').forEach((btn) => {
        btn.classList.toggle('is-selected', btn.dataset.preset === activePresetKey);
    });
}

function saveAndPlay() {
    saveData();
    setAppMode('quick');
    startGame();
}

// ── Quick Mode Controls ──
function applyQuickPassage() {
    const inputEl = document.getElementById('quick-passage-input');
    const raw = inputEl?.value?.trim() || '';
    if (!raw) {
        notifyToast('Paste a passage and "- wrong = right" lines first.', 'warning');
        return;
    }
    const parsed = parseBulkImport(raw);
    if (!parsed.items || parsed.items.length === 0) {
        notifyToast('Could not find a passage. Check the format!', 'error');
        return;
    }
    activePresetKey = null;
    highlightQuickPresetChip();
    currentSetName = parsed.items[0].title || 'Quick Classroom Passage';
    currentPassages = parsed.items;
    if (setsLib) {
        setsLib.detachActiveSet();
        setsLib.setActive(null, currentSetName, true);
    }
    saveData();
    AudioEngine.playTone(780, 'sine', 0.1);
    notifyToast(`Loaded ${parsed.items.length} quick passage${parsed.items.length === 1 ? '' : 's'}!`, 'success');
}

function toggleOption(key) {
    OPTIONS[key] = !OPTIONS[key];
    if (key === 'showErrorCount') {
        const btn = document.getElementById('opt-count-btn');
        const span = btn?.querySelector('span');
        if (span) span.textContent = `Error Count: ${OPTIONS.showErrorCount ? 'ON' : 'OFF'}`;
    } else if (key === 'shufflePassages') {
        const btn = document.getElementById('opt-shuffle-btn');
        const span = btn?.querySelector('span');
        if (span) span.textContent = `Shuffle: ${OPTIONS.shufflePassages ? 'ON' : 'OFF'}`;
    }
    AudioEngine.playTone(540, 'sine', 0.06);
}

function setTimerOption(seconds) {
    OPTIONS.timerSeconds = Number(seconds) || 0;
    document.querySelectorAll('[data-timer]').forEach((btn) => {
        btn.classList.toggle('is-active', Number(btn.dataset.timer) === OPTIONS.timerSeconds);
    });
    AudioEngine.playTone(540, 'sine', 0.06);
}

// ── Game Flow ──
function resetGameState() {
    stopRoundTimer();
    currentStep = 0;
    score = 0;
    hintsUsed = 0;
    isChecking = false;
    clickedWords = new Set();
    hintedWords = new Set();
    missedReviewItems = [];

    document.getElementById('landing-screen')?.classList.remove('hidden');
    document.getElementById('game-screen')?.classList.add('hidden');
    document.getElementById('result-screen')?.classList.add('hidden');
    document.getElementById('feedback-controls')?.classList.add('hidden');
    document.getElementById('main-check-btn')?.classList.remove('hidden');
    document.getElementById('hint-btn')?.classList.remove('hidden');
    document.getElementById('clear-btn')?.classList.remove('hidden');
    document.getElementById('btn-back-lobby')?.classList.add('hidden');
    document.getElementById('header-badge')?.classList.add('hidden');
    document.getElementById('click-hint')?.classList.remove('hidden');
    updateLandingHeader();
}

async function startGame() {
    const validP = currentPassages.filter((p) => isPassageValid(p));
    if (validP.length === 0) {
        await showAlertModal('Please add at least one passage with errors in Custom mode before starting!', {
            title: 'No Passages Ready',
            icon: 'help-circle',
            iconColor: 'orange'
        });
        setAppMode('custom');
        return;
    }

    playPassages = JSON.parse(JSON.stringify(validP));
    if (OPTIONS.shufflePassages && playPassages.length > 1) {
        for (let i = playPassages.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [playPassages[i], playPassages[j]] = [playPassages[j], playPassages[i]];
        }
    }

    currentStep = 0;
    score = 0;
    hintsUsed = 0;
    isChecking = false;
    missedReviewItems = [];

    document.getElementById('landing-screen')?.classList.add('hidden');
    document.getElementById('result-screen')?.classList.add('hidden');
    document.getElementById('game-screen')?.classList.remove('hidden');
    document.getElementById('btn-back-lobby')?.classList.remove('hidden');
    document.getElementById('header-badge')?.classList.remove('hidden');

    renderDots();
    showPassage();
}

function renderDots() {
    const container = document.getElementById('dots-container');
    if (!container) return;
    container.innerHTML = '';
    playPassages.forEach((_, idx) => {
        const dot = document.createElement('div');
        dot.className = 'dot';
        dot.id = `dot-${idx}`;
        container.appendChild(dot);
    });
    updateProgressBar();
}

function updateDots() {
    playPassages.forEach((_, idx) => {
        const dot = document.getElementById(`dot-${idx}`);
        if (!dot) return;
        if (idx < currentStep) dot.className = 'dot completed';
        else if (idx === currentStep) dot.className = 'dot active';
        else dot.className = 'dot';
    });
    updateProgressBar();
}

function updateProgressBar() {
    const bar = document.getElementById('progress-bar');
    if (!bar) return;
    if (playPassages.length === 0) {
        bar.style.width = '0%';
        return;
    }
    const pct = ((currentStep + 1) / playPassages.length) * 100;
    bar.style.width = pct + '%';
}

function fitText(el, container, max, min) {
    if (!el || !container) return;
    let size = max;
    el.style.fontSize = size + 'px';
    const isOverflowing = () => el.scrollHeight > container.clientHeight || el.scrollWidth > container.clientWidth;
    while (isOverflowing() && size > min) {
        size -= 1;
        el.style.fontSize = size + 'px';
    }
}

function stopRoundTimer() {
    if (roundTimerInterval) {
        clearInterval(roundTimerInterval);
        roundTimerInterval = null;
    }
}

function startRoundTimer() {
    stopRoundTimer();
    const badge = document.getElementById('timer-badge');
    const textEl = document.getElementById('timer-text');
    if (!OPTIONS.timerSeconds || OPTIONS.timerSeconds <= 0) {
        badge?.classList.add('hidden');
        badge?.classList.remove('flex');
        return;
    }
    timeRemaining = OPTIONS.timerSeconds;
    badge?.classList.remove('hidden');
    badge?.classList.add('flex');
    if (textEl) textEl.textContent = `${timeRemaining}s`;

    roundTimerInterval = setInterval(() => {
        timeRemaining--;
        if (textEl) textEl.textContent = `${Math.max(0, timeRemaining)}s`;
        broadcastState();
        if (timeRemaining <= 0) {
            stopRoundTimer();
            if (!isChecking) {
                notifyToast("Time's up! Checking answers...", 'warning');
                checkAnswers();
            }
        }
    }, 1000);
}

function updateSelectionCounter() {
    const counterEl = document.getElementById('selection-counter');
    if (!counterEl) return;
    const totalErrs = errorRanges.length;
    if (OPTIONS.showErrorCount) {
        counterEl.textContent = `${clickedWords.size} Selected · ${totalErrs} Error${totalErrs === 1 ? '' : 's'}`;
        counterEl.classList.remove('hidden');
    } else {
        counterEl.textContent = `${clickedWords.size} Selected`;
        counterEl.classList.remove('hidden');
    }
}

function showPassage() {
    isChecking = false;
    clickedWords = new Set();
    hintedWords = new Set();

    const p = playPassages[currentStep];
    document.getElementById('progress-text').textContent = `${currentStep + 1}/${playPassages.length}`;
    const hb = document.getElementById('header-badge');
    if (hb) hb.textContent = `${currentStep + 1}/${playPassages.length}`;
    document.getElementById('score-text').textContent = score;

    document.getElementById('feedback-controls')?.classList.add('hidden');
    document.getElementById('main-check-btn')?.classList.remove('hidden');
    document.getElementById('hint-btn')?.classList.remove('hidden');
    document.getElementById('clear-btn')?.classList.remove('hidden');
    hideExplanation();

    const hint = document.getElementById('click-hint');
    if (hint) hint.classList.remove('hidden');

    document.getElementById('passage-tag').textContent = `#${currentStep + 1} · ${p.level || 'A1'}`;
    document.getElementById('passage-title').textContent = p.title || 'Grammar Passage';
    updateDots();

    const passageEl = document.getElementById('passage-text');
    passageTokens = [];
    let wordIdx = 0;
    let charPos = 0;
    const parts = p.text.split(/(\s+)/);
    let html = '';

    for (const part of parts) {
        if (/^\s+$/.test(part)) {
            charPos += part.length;
            html += part;
        } else {
            passageTokens.push({ text: part, wordIdx, charStart: charPos, charEnd: charPos + part.length });
            html += `<span class="passage-word clickable" data-word-idx="${wordIdx}" onclick="toggleWord(${wordIdx})">${escapeHtml(part)}</span>`;
            wordIdx++;
            charPos += part.length;
        }
    }

    passageEl.innerHTML = html;
    fitText(passageEl, document.getElementById('passage-fit-container'), 34, 15);

    const validErrors = p.errors.filter((e) => e.errorText?.trim() && e.correction?.trim());
    errorRanges = findErrorRanges(p.text, validErrors, passageTokens);
    updateSelectionCounter();
    startRoundTimer();
    setTimeout(() => broadcastState({ immediate: true }), 0);
}

function findErrorRanges(text, errors, tokens) {
    const ranges = [];
    const lowerText = text.toLowerCase();
    let searchStart = 0;

    for (const error of errors) {
        const needle = error.errorText.trim().toLowerCase();
        if (!needle) continue;
        let idx = lowerText.indexOf(needle, searchStart);
        if (idx < 0) {
            // Fallback: search from start in case teacher listed errors out of order
            idx = lowerText.indexOf(needle);
        }
        if (idx >= 0) {
            const endIdx = idx + needle.length;
            let startWord = -1;
            let endWord = -1;
            for (const token of tokens) {
                if (token.charEnd > idx && token.charStart < endIdx) {
                    if (startWord === -1) startWord = token.wordIdx;
                    endWord = token.wordIdx;
                }
            }
            if (startWord >= 0) {
                ranges.push({ error, startWord, endWord });
                if (idx >= searchStart) searchStart = endIdx;
            }
        }
    }
    return ranges;
}

function toggleWord(idx) {
    if (isChecking) return;
    const el = document.querySelector(`[data-word-idx="${idx}"]`);
    if (!el) return;
    if (clickedWords.has(idx)) {
        clickedWords.delete(idx);
        el.classList.remove('selected');
    } else {
        clickedWords.add(idx);
        el.classList.remove('hinted');
        el.classList.add('selected');
        AudioEngine.playTone(520, 'sine', 0.05);
    }
    updateSelectionCounter();
    broadcastState();
}

function clearSelection() {
    if (isChecking || clickedWords.size === 0) return;
    clickedWords.forEach((idx) => {
        document.querySelector(`[data-word-idx="${idx}"]`)?.classList.remove('selected');
    });
    clickedWords.clear();
    updateSelectionCounter();
    AudioEngine.playTone(400, 'sine', 0.06);
    broadcastState();
}

function useHint() {
    if (isChecking) return;
    // Find first error range not yet fully selected or hinted
    const candidate = errorRanges.find((range) => {
        for (let w = range.startWord; w <= range.endWord; w++) {
            if (!clickedWords.has(w) && !hintedWords.has(w)) return true;
        }
        return false;
    });
    if (!candidate) {
        notifyToast('All error words are already highlighted!', 'info');
        return;
    }
    hintsUsed++;
    for (let w = candidate.startWord; w <= candidate.endWord; w++) {
        hintedWords.add(w);
        const el = document.querySelector(`[data-word-idx="${w}"]`);
        if (el && !clickedWords.has(w)) el.classList.add('hinted');
    }
    AudioEngine.hint();
    broadcastState({ immediate: true });
}

function checkAnswers() {
    if (isChecking) return;
    isChecking = true;
    stopRoundTimer();

    document.getElementById('click-hint')?.classList.add('hidden');
    let foundCount = 0;
    const errorWordSet = new Set();

    errorRanges.forEach((range) => {
        const allClicked = [];
        for (let w = range.startWord; w <= range.endWord; w++) {
            allClicked.push(clickedWords.has(w));
            errorWordSet.add(w);
        }
        const isFound = allClicked.every(Boolean);
        if (isFound) {
            foundCount++;
        } else {
            missedReviewItems.push({
                passageTitle: playPassages[currentStep]?.title || `Passage ${currentStep + 1}`,
                errorText: range.error.errorText,
                correction: range.error.correction,
                explanation: range.error.explanation || ''
            });
        }
        for (let w = range.startWord; w <= range.endWord; w++) {
            const el = document.querySelector(`[data-word-idx="${w}"]`);
            if (el) {
                el.classList.remove('clickable', 'selected', 'hinted');
                el.classList.add(isFound ? 'marked-found' : 'marked-missed');
            }
        }
    });

    clickedWords.forEach((w) => {
        if (!errorWordSet.has(w)) {
            const el = document.querySelector(`[data-word-idx="${w}"]`);
            if (el) {
                el.classList.remove('clickable', 'selected', 'hinted');
                el.classList.add('marked-wrong');
            }
        }
    });

    document.querySelectorAll('.passage-word.clickable').forEach((el) => el.classList.remove('clickable'));

    const explanationContent = document.getElementById('explanation-content');
    explanationContent.innerHTML = errorRanges.map((range) => {
        const e = range.error;
        const isFound = Array.from({ length: range.endWord - range.startWord + 1 }, (_, w) => clickedWords.has(range.startWord + w)).every(Boolean);
        return `
            <div class="bg-card border border-line-muted rounded-xl px-3 py-2">
                <div class="flex items-center gap-1.5 mb-0.5">
                    <i data-lucide="${isFound ? 'check-circle' : 'x-circle'}" class="w-3.5 h-3.5 ${isFound ? 'text-green-ink' : 'text-pink-ink'}"></i>
                    <span class="text-[10px] font-extrabold ${isFound ? 'text-green-ink' : 'text-pink-ink'} uppercase tracking-widest">${isFound ? 'Found' : 'Missed'}</span>
                </div>
                <p class="text-xs sm:text-sm font-bold text-ink">
                    <span class="line-through text-pink-ink">${escapeHtml(e.errorText)}</span>
                    <span class="mx-1 text-ink-muted">→</span>
                    <span class="text-green-ink font-extrabold">${escapeHtml(e.correction)}</span>
                </p>
                ${e.explanation ? `<p class="text-[11px] text-ink-muted font-semibold mt-0.5 leading-snug">${escapeHtml(e.explanation)}</p>` : ''}
            </div>`;
    }).join('');

    showExplanation();
    score += foundCount;
    document.getElementById('score-text').textContent = score;
    document.getElementById('feedback-controls')?.classList.remove('hidden');
    document.getElementById('main-check-btn')?.classList.add('hidden');
    document.getElementById('hint-btn')?.classList.add('hidden');
    document.getElementById('clear-btn')?.classList.add('hidden');

    const nextBtnSpan = document.querySelector('#next-btn span');
    if (nextBtnSpan) {
        nextBtnSpan.textContent = currentStep + 1 < playPassages.length ? 'Next Passage' : 'See Results';
    }

    if (foundCount > 0) {
        AudioEngine.correct();
        if (typeof confetti === 'function') {
            confetti({ particleCount: 70, spread: 65, origin: { y: 0.7 } });
        }
    } else {
        AudioEngine.wrong();
    }
    if (window.lucide) lucide.createIcons();
}

function showExplanation() {
    const panel = document.getElementById('explanation-panel');
    requestAnimationFrame(() => {
        panel?.classList.add('visible');
        broadcastState({ immediate: true });
    });
}

function hideExplanation() {
    document.getElementById('explanation-panel')?.classList.remove('visible');
}

function nextPassage() {
    currentStep++;
    if (currentStep < playPassages.length) showPassage();
    else showResult();
}

function showResult() {
    stopRoundTimer();
    document.getElementById('game-screen')?.classList.add('hidden');
    document.getElementById('result-screen')?.classList.remove('hidden');

    const totalErrors = playPassages.reduce((sum, p) => {
        return sum + p.errors.filter((e) => e.errorText?.trim() && e.correction?.trim()).length;
    }, 0);

    const ratio = score / (totalErrors || 1);
    const pct = Math.round(ratio * 100);

    document.getElementById('final-score').textContent = `${score}/${totalErrors}`;
    document.getElementById('final-accuracy').textContent = `${pct}%`;

    let rank = 'F';
    let msg = 'Keep Practicing!';
    if (ratio >= 0.9) { rank = 'S'; msg = 'LEGENDARY!'; }
    else if (ratio >= 0.8) { rank = 'A'; msg = 'EXCELLENT!'; }
    else if (ratio >= 0.6) { rank = 'B'; msg = 'GREAT JOB!'; }
    else if (ratio >= 0.4) { rank = 'C'; msg = 'NICE EFFORT!'; }

    const rankEl = document.getElementById('final-rank');
    rankEl.textContent = rank;
    rankEl.className = 'text-2xl sm:text-3xl font-heading rank-' + rank.toLowerCase();
    document.getElementById('final-message').textContent = msg;

    const missedWrap = document.getElementById('missed-review-wrap');
    const missedList = document.getElementById('missed-review-list');
    if (missedWrap && missedList) {
        if (missedReviewItems.length > 0) {
            missedWrap.classList.remove('hidden');
            missedList.innerHTML = missedReviewItems.map((m) => `
                <div class="bg-card border border-line-muted rounded-xl px-3 py-2">
                    <span class="text-[10px] font-extrabold uppercase tracking-wider text-ink-muted block">${escapeHtml(m.passageTitle)}</span>
                    <p class="text-xs font-bold text-ink">
                        <span class="line-through text-pink-ink">${escapeHtml(m.errorText)}</span> → <span class="text-green-ink font-extrabold">${escapeHtml(m.correction)}</span>
                    </p>
                </div>
            `).join('');
        } else {
            missedWrap.classList.add('hidden');
        }
    }

    if (ratio >= 0.8 && typeof confetti === 'function') {
        confetti({ particleCount: 160, spread: 80, origin: { y: 0.6 } });
    }
    setTimeout(() => broadcastState({ immediate: true }), 0);
}

function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

// ── Keyboard Shortcuts ──
window.addEventListener('keydown', (e) => {
    if (document.querySelector('.kk-import-overlay.open, .kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open')) return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;

    if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        toggleFullscreen();
        return;
    }

    if (appMode === 'custom') return;
    const gameScreen = document.getElementById('game-screen');
    if (!gameScreen || gameScreen.classList.contains('hidden')) return;

    if (!isChecking) {
        if (e.key.toLowerCase() === 'r' || e.key === 'Enter') {
            e.preventDefault();
            checkAnswers();
            return;
        }
        if (e.key.toLowerCase() === 'h') {
            e.preventDefault();
            useHint();
            return;
        }
        if (e.key.toLowerCase() === 'c') {
            e.preventDefault();
            clearSelection();
            return;
        }
    } else if ((e.key === 'Enter' || e.key === ' ') && !document.getElementById('feedback-controls')?.classList.contains('hidden')) {
        e.preventDefault();
        nextPassage();
    }
});

// ── Bulk Import ──
const VALID_LEVELS = ['A1', 'A2', 'B1', 'B1+', 'B2', 'B2+', 'C1', 'C2'];
let fixEmBulkModal = null;

const FIXEM_IMPORT_TEMPLATE = `// ============================================================
//  KLASSKIT FIX-EM (GRAMMAR ERROR HUNT) TEMPLATE
//  Classroom error-spotting game: students tap grammar mistakes in a passage.
//  Lines starting with // or single # are ignored comments.
// ============================================================
//
// Format per passage (separate passages with a blank line or ---):
// ## Passage Title        (optional, defaults to "Imported Passage")
// @A1                     (optional CEFR level: A1, A2, B1, B1+, B2, B2+, C1, C2)
// Passage text line(s) containing the grammar mistakes exactly as shown.
// - wrong text = right text
// > Explanation note      (optional, attaches to the error line above)

## My Daily Routine
@A1
Every day, I gets up at 7:00 AM. I eats breakfast with my family before school.
- gets up = get up
> First-person "I" takes the base verb without -s.
- eats = eat
> Same subject-verb agreement rule applies here.

---

## At the Supermarket
@A1
Today, Sarah and John is at the supermarket. They wants to buy fresh apples.
- is = are
> A plural subject ("Sarah and John") uses "are".
- wants = want
> "They" takes the plural verb form without -s.`;

const FIXEM_IMPORT_SAMPLE = `## My Daily Routine
@A1
Every day, I gets up at 7:00 AM. I eats breakfast with my family before school.
- gets up = get up
> First-person "I" takes the base verb without -s.
- eats = eat
> Same subject-verb agreement rule applies here.

---

## At the Supermarket
@A1
Today, Sarah and John is at the supermarket. They wants to buy fresh apples.
- is = are
> A plural subject ("Sarah and John") uses "are".
- wants = want
> "They" takes the plural verb form without -s.`;

function parseBulkImport(text) {
    const passages = [];
    const warnings = [];
    const normalized = String(text || '').replace(/\r\n?/g, '\n');
    const blocks = normalized.split(/\n(?:\s*---+\s*\n|\s*\n+)/);

    for (let blockIdx = 0; blockIdx < blocks.length; blockIdx++) {
        const block = blocks[blockIdx];
        const lines = block
            .split('\n')
            .map((l) => l.trim())
            .filter((l) => l && !l.startsWith('//') && !(l.startsWith('#') && !l.startsWith('##')));
        if (lines.length === 0) continue;

        let title = '';
        let level = 'A1';
        let passageText = '';
        const errors = [];
        let currentError = null;

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];

            if (line.startsWith('##')) {
                title = line.slice(2).trim();
                continue;
            }

            if (line.startsWith('@')) {
                const lvl = line.slice(1).trim().toUpperCase();
                if (VALID_LEVELS.includes(lvl)) {
                    level = lvl;
                } else {
                    warnings.push(`Passage ${passages.length + 1}: Unknown level "@${lvl}" — defaulted to A1.`);
                }
                continue;
            }

            if (line.startsWith('>')) {
                const expl = line.slice(1).trim();
                if (currentError) {
                    currentError.explanation = expl;
                } else {
                    warnings.push(`Passage ${passages.length + 1}: Explanation ">" found before any error line — ignored.`);
                }
                continue;
            }

            if (line.startsWith('-')) {
                const rest = line.slice(1).trim();
                const eqIdx = rest.indexOf('=');
                let errorText;
                let correction;
                if (eqIdx >= 0) {
                    errorText = rest.slice(0, eqIdx).trim();
                    correction = rest.slice(eqIdx + 1).trim();
                } else {
                    errorText = rest;
                    correction = '';
                    warnings.push(`Passage ${passages.length + 1}: Error "${errorText.slice(0, 30)}" has no "= correction" — left empty.`);
                }
                currentError = { errorText, correction, explanation: '' };
                errors.push(currentError);
                continue;
            }

            if (line.startsWith('=')) {
                const corr = line.slice(1).trim();
                if (currentError && !currentError.correction) {
                    currentError.correction = corr;
                } else {
                    warnings.push(`Passage ${passages.length + 1}: Correction "=" found without a preceding "-" error line — ignored.`);
                }
                continue;
            }

            passageText += (passageText ? ' ' : '') + line;
        }

        if (!passageText && errors.length === 0 && !title) continue;
        if (!passageText) {
            warnings.push(`Passage ${passages.length + 1}: No passage text found — skipped.`);
            continue;
        }
        if (errors.length === 0) {
            warnings.push(`Passage ${passages.length + 1}: No errors defined — passage will have a blank error entry.`);
            errors.push({ errorText: '', correction: '', explanation: '' });
        }

        passages.push({
            id: 'p_imp_' + Date.now() + '_' + passages.length,
            title: title || `Imported Passage ${passages.length + 1}`,
            level,
            text: passageText,
            errors
        });
    }

    const levelTones = (window.KlassKitBulkImport && window.KlassKitBulkImport.LEVEL_TONES) || {};
    const badges = passages.map((p) => {
        const errCount = p.errors.filter((e) => e.errorText.trim() && e.correction.trim()).length;
        return {
            tag: p.level,
            label: p.title,
            meta: `${errCount}E`,
            tone: levelTones[p.level] || 'blue',
            title: p.title
        };
    });

    return { items: passages, passages, warnings, badges };
}

function ensureFixEmBulkModal() {
    if (fixEmBulkModal || !window.KlassKitBulkImport) return fixEmBulkModal;
    fixEmBulkModal = window.KlassKitBulkImport.create({
        id: 'fixem-bulk-import-overlay',
        title: 'Paste Passages',
        subtitle: 'Grammar error-hunt passages — copy AI template or paste below',
        accentColor: 'orange',
        unitLabel: 'passage',
        unitLabelPlural: 'passages',
        confirmText: 'Import Passages',
        guideItems: [
            { label: 'Passage Title', syntax: '## My Daily Routine', color: 'orange', desc: 'Optional title for the passage card.' },
            { label: 'CEFR Level', syntax: '@A1 … @B2+', color: 'blue', desc: 'Optional level tag (defaults to A1).' },
            { label: 'Passage & Errors', syntax: 'I gets up at 7.\n- gets up = get up\n> Rule note', color: 'green', desc: 'Exact error text = correction, plus optional > explanation.' }
        ],
        tips: [
            '<strong>Separator:</strong> Leave a blank line or write <code>---</code> between passages.',
            '<strong>Comments:</strong> Lines starting with <code>//</code> or single <code>#</code> are ignored.'
        ],
        placeholder: '## My Daily Routine\n@A1\nEvery day, I gets up at 7:00 AM.\n- gets up = get up\n> "I" uses the base verb.',
        template: FIXEM_IMPORT_TEMPLATE,
        sample: FIXEM_IMPORT_SAMPLE,
        options: [
            { id: 'replaceExisting', label: 'Replace existing passages in this set', defaultChecked: false }
        ],
        parse: parseBulkImport,
        onCopyTemplate: () => AudioEngine.playTone(600, 'sine', 0.1),
        onImport: (result, opts) => {
            const items = result.items || [];
            if (!items.length) return false;

            const existing = opts && opts.replaceExisting ? [] : currentPassages.filter((p) => isPassageValid(p));
            currentPassages = [...existing, ...items];

            saveData();
            renderEditor();
            AudioEngine.playTone(700, 'sine', 0.15);
            setTimeout(() => AudioEngine.playTone(900, 'sine', 0.15), 120);

            setTimeout(() => {
                const editor = document.getElementById('passages-editor');
                if (editor) editor.scrollTop = editor.scrollHeight;
            }, 100);
            return true;
        }
    });
    return fixEmBulkModal;
}

function openImportModal() {
    const modal = ensureFixEmBulkModal();
    if (modal) modal.open();
}

function closeImportModal() {
    if (fixEmBulkModal) fixEmBulkModal.close();
}

// ── Boot ──
window.addEventListener('DOMContentLoaded', async () => {
    if (IS_PLAYER_WINDOW) {
        document.body.classList.add('is-player-window');
        document.title = 'Broadcast | Fix-Em';
        document.getElementById('player-toolbar')?.classList.remove('hidden');
        document.getElementById('play-mode')?.classList.remove('hidden');
        document.getElementById('custom-mode')?.classList.add('hidden');
        initTheme();
        if (window.lucide) lucide.createIcons();

        const loadingEl = document.createElement('div');
        loadingEl.className = 'fixed top-4 right-4 z-[9999] flex items-center gap-2 px-4 py-2 bg-card border-2 border-line rounded-full shadow-hard';
        loadingEl.innerHTML = `<span class="w-2.5 h-2.5 rounded-full bg-orange animate-ping"></span><span class="font-bold text-xs text-ink-muted uppercase tracking-widest">Connecting...</span>`;
        document.body.appendChild(loadingEl);
        window._playerLoadingEl = loadingEl;

        const ping = () => bc?.postMessage({ type: 'player-ready' });
        ping();
        window._playerRetryInterval = setInterval(ping, 1500);
        return;
    }

    await requireAuth();
    initTheme();
    AudioEngine.init();

    try {
        const res = await fetch('presets.json');
        PRESETS = await res.json();
    } catch (e) {
        console.warn('Could not load presets.json:', e);
    }

    await loadData();

    let savedMode = 'quick';
    try {
        savedMode = localStorage.getItem('kk_fixem_mode') === 'custom' ? 'custom' : 'quick';
    } catch (_) {}
    setAppMode(savedMode);

    if (window.lucide) lucide.createIcons();
    if (bc) {
        bc.onmessage = (evt) => {
            if (evt.data?.type === 'player-ready') broadcastFullState();
        };
    }
    document.getElementById('btn-open-player')?.addEventListener('click', () => {
        if (window.KlassKitStudentView) {
            window.KlassKitStudentView.broadcast({
                appId: 'fixem',
                appTitle: "Fix 'Em",
                url: location.href
            });
            return;
        }
        window.open(location.pathname + '?player=1', 'fixem-student', 'width=1280,height=800,menubar=no,toolbar=no,location=no,status=no');
    });
});
