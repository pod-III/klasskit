/* ============================================
   SMART DICTIONARY - Word Bank for Class
   KlassKit App Logic
   ============================================ */
'use strict';

// --- CONFIG ---
const API_URL = 'https://api.dictionaryapi.dev/api/v2/entries/en/';
const SUGGEST_URL = 'https://api.datamuse.com/sug?s=';
const WORDS_FILE = 'words.json?v=3';

const LS_WORDS = 'kk_wordbank';
const LS_CATS = 'kk_dictionary_categories';
const LS_THEME = 'theme_dictionary';
const CLOUD_KEY = 'dictionary_data';

const PALETTE = [
    'bg-blue text-white',
    'bg-pink text-white',
    'bg-green text-dark',
    'bg-purple-500 text-white',
    'bg-orange text-white',
    'bg-red-500 text-white',
    'bg-teal-500 text-white',
    'bg-indigo-500 text-white',
];

const DEFAULT_CATEGORIES = [
    { id: 'all', name: 'All Words', color: 'bg-dark text-white' },
    { id: 'actions', name: 'Actions', color: 'bg-blue text-white' },
    { id: 'animals', name: 'Animals', color: 'bg-pink text-white' },
    { id: 'appearance', name: 'Appearance', color: 'bg-purple-500 text-white' },
];

const LEGACY_COLOR_MAP = {
    'bg-kkpink': 'bg-pink',
    'bg-kkorange': 'bg-orange',
    'bg-kkgreen': 'bg-green',
    'bg-kkblue': 'bg-blue',
    'bg-kkdark': 'bg-dark',
    'bg-kkyellow': 'bg-yellow-400',
    'text-kkdark': 'text-dark',
    'text-white': 'text-white',
};

// --- STATE ---
const state = {
    savedWords: [],
    categories: [],
    library: [],
    currentFilter: 'all',
    localQuery: '',
    sortMode: 'newest',
    setQuery: '',
    expandedSet: null,
    setSelection: {}, // setId -> Set of selected word keys
    tempApiData: null,
    searchTimer: null,
    suggestionIndex: -1,
};

// --- HELPERS ---
const $ = (id) => document.getElementById(id);

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function normalizeColor(color) {
    if (!color || typeof color !== 'string') return PALETTE[0];
    const safeTokens = color
        .trim()
        .split(/\s+/)
        .map((p) => LEGACY_COLOR_MAP[p] || p)
        .filter((p) => /^(bg|text)-[a-z0-9-]+$/.test(p));
    const hasBg = safeTokens.some((t) => t.startsWith('bg-'));
    if (!hasBg) return PALETTE[0];
    const hasText = safeTokens.some((t) => t.startsWith('text-'));
    if (!hasText) safeTokens.push('text-white');
    return safeTokens.join(' ');
}

function ensureValidCategories() {
    const seen = new Set();
    const cleaned = [];
    for (const raw of state.categories) {
        if (!raw || !raw.id || raw.id === 'all' || seen.has(raw.id)) continue;
        seen.add(raw.id);
        cleaned.push(normalizeCategory(raw));
    }
    if (cleaned.length === 0) {
        DEFAULT_CATEGORIES.filter((c) => c.id !== 'all').forEach((c) => {
            if (!seen.has(c.id)) {
                seen.add(c.id);
                cleaned.push({ ...c });
            }
        });
    }
    state.categories = [
        { id: 'all', name: 'All Words', color: 'bg-dark text-white' },
        ...cleaned,
    ];
    if (!state.categories.some((c) => c.id === state.currentFilter)) {
        state.currentFilter = 'all';
    }
}

function normalizeWord(w) {
    return {
        id: w.id ?? `w_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        word: w.word || '',
        category: w.category || 'actions',
        pronunciation: w.pronunciation || w.phonetic || '',
        definition: w.definition || '',
        example: w.example || '',
        audio: w.audio || '',
    };
}

function normalizeCategory(c) {
    return {
        id: c.id,
        name: c.name || c.label || c.id,
        color: normalizeColor(c.color),
    };
}

function categoryName(catId) {
    const cat = state.categories.find((c) => c.id === catId);
    if (cat) return cat.name;
    const lib = state.library.find((c) => c.id === catId);
    return lib ? lib.label : 'Unknown';
}

function wordKey(setId, word, idx) {
    return word.id || `${setId}_${idx}`;
}

function getSetSelection(setId, words) {
    if (!state.setSelection[setId]) {
        state.setSelection[setId] = new Set(words.map((w, i) => wordKey(setId, w, i)));
    }
    return state.setSelection[setId];
}

// --- TOAST ---
let toastTimer = null;
function showToast(msg, type = 'success') {
    const t = $('toast');
    const icon = $('toastIcon');
    $('toastMsg').textContent = msg;

    if (type === 'error') {
        icon.innerHTML = '<i data-lucide="alert-circle" class="w-4 h-4 text-red-400"></i>';
    } else {
        icon.innerHTML = '<i data-lucide="check" class="w-4 h-4 text-green"></i>';
    }
    if (window.lucide) lucide.createIcons();

    t.classList.add('open');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('open'), 3000);
}

// --- THEME ---
function updateThemeIcon() {
    const isDark = document.documentElement.classList.contains('dark');
    const icon = $('themeIcon');
    if (!icon) return;
    icon.setAttribute('data-lucide', isDark ? 'sun' : 'moon');
    if (window.lucide) lucide.createIcons();
}

function toggleTheme() {
    const isDark = document.documentElement.classList.toggle('dark');
    localStorage.setItem(LS_THEME, isDark ? 'dark' : 'light');
    updateThemeIcon();
}

// --- AUDIO (URL or browser TTS fallback) ---
let currentAudio = null;
function stopAudio() {
    if (currentAudio) {
        currentAudio.pause();
        currentAudio = null;
    }
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}

function playAudio(url, word) {
    stopAudio();
    if (url) {
        const audio = new Audio(url);
        currentAudio = audio;
        audio.onended = () => {
            if (currentAudio === audio) currentAudio = null;
        };
        audio.play().catch(() => {
            if (currentAudio === audio) {
                currentAudio = null;
                speakWord(word);
            }
        });
        return;
    }
    speakWord(word);
}

function speakWord(word) {
    if (!word || !('speechSynthesis' in window)) return;
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = 'en-US';
    utterance.rate = 0.9;
    window.speechSynthesis.speak(utterance);
}

// --- CLIPBOARD ---
function copyText(text, successMsg = 'Copied to clipboard!') {
    navigator.clipboard
        .writeText(text)
        .then(() => showToast(successMsg))
        .catch(() => showToast('Failed to copy', 'error'));
}

// --- PERSISTENCE ---
let cloudSaveTimeout = null;
function syncToCloud() {
    clearTimeout(cloudSaveTimeout);
    cloudSaveTimeout = setTimeout(() => {
        saveProgress(CLOUD_KEY, {
            savedWords: state.savedWords,
            categories: state.categories.filter((c) => c.id !== 'all'),
        });
    }, 1000);
}

function saveWords() {
    try {
        localStorage.setItem(LS_WORDS, JSON.stringify(state.savedWords));
        syncToCloud();
    } catch (e) {
        console.error('Save words failed', e);
    }
}

function saveCategories() {
    try {
        localStorage.setItem(LS_CATS, JSON.stringify(state.categories));
        syncToCloud();
    } catch (e) {
        console.error('Save categories failed', e);
    }
}

// --- INIT ---
async function init() {
    const user = await requireAuth();
    if (!user) return;

    updateThemeIcon();
    new MutationObserver(() => updateThemeIcon()).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class'],
    });

    // Load persisted data: cloud first, then localStorage fallbacks
    let loaded = false;
    try {
        const cloudData = await loadProgress(CLOUD_KEY);
        if (cloudData) {
            if (Array.isArray(cloudData.savedWords)) {
                state.savedWords = cloudData.savedWords.map(normalizeWord);
            }
            if (Array.isArray(cloudData.categories)) {
                state.categories = cloudData.categories.map(normalizeCategory);
            }
            loaded = true;
        }
    } catch (e) {
        console.warn('Cloud load failed, using local fallback', e);
    }

    if (!loaded) {
        try {
            const storedWords = localStorage.getItem(LS_WORDS);
            state.savedWords = storedWords ? JSON.parse(storedWords).map(normalizeWord) : [];
        } catch (e) {
            state.savedWords = [];
        }
        try {
            const storedCats = localStorage.getItem(LS_CATS);
            const parsed = storedCats ? JSON.parse(storedCats) : null;
            state.categories = Array.isArray(parsed) ? parsed.map(normalizeCategory) : [...DEFAULT_CATEGORIES];
        } catch (e) {
            state.categories = [...DEFAULT_CATEGORIES];
        }
    }

    ensureValidCategories();

    await fetchLibrary();
    bindEvents();
    renderCategories();
    updateCategoryDropdowns();
    renderSetList();
    renderGrid();
}

// --- LIBRARY (words.json word sets) ---
const FALLBACK_LIBRARY = [
    {
        id: 'actions',
        label: 'Actions (Verbs)',
        words: [
            {
                id: 'c1',
                word: 'Run',
                category: 'actions',
                pronunciation: '/rʌn/',
                definition: 'To move fast on foot.',
                example: 'I run in the park.',
                audio: 'https://api.dictionaryapi.dev/media/pronunciations/en/run-us.mp3',
            },
        ],
    },
];

async function fetchLibrary() {
    try {
        const response = await fetch(WORDS_FILE);
        if (!response.ok) throw new Error('Failed to load words.json');
        const data = await response.json();
        state.library = Array.isArray(data.library) ? data.library : [];
    } catch (error) {
        console.warn('Using fallback word sets:', error);
        state.library = FALLBACK_LIBRARY;
    }
}

// --- WORD SETS BROWSER ---
function filteredSets() {
    const q = state.setQuery.toLowerCase().trim();
    if (!q) return state.library;
    return state.library.filter((cat) => (cat.label || cat.id).toLowerCase().includes(q));
}

function renderSetList() {
    const list = $('setList');
    const badge = $('setCountBadge');
    const sets = filteredSets();
    if (badge) badge.textContent = `${sets.length}/${state.library.length}`;
    const prevScroll = list.scrollTop;

    if (sets.length === 0) {
        list.innerHTML = '<p class="text-sm text-slate-400 dark:text-slate-500 italic text-center py-4 font-body">No word sets match.</p>';
        return;
    }

    list.innerHTML = sets
        .map((cat) => {
            const isOpen = state.expandedSet === cat.id;
            return `
            <div class="set-row ${isOpen ? 'open' : ''}" data-set="${escapeHtml(cat.id)}">
                <button type="button" class="set-row-head" data-set-toggle="${escapeHtml(cat.id)}" aria-expanded="${isOpen}">
                    <i data-lucide="chevron-down" class="set-row-chevron w-4 h-4 text-slate-400"></i>
                    <span class="font-heading text-sm font-bold text-dark dark:text-white truncate flex-1">${escapeHtml(cat.label || cat.id)}</span>
                    <span class="text-[10px] font-body font-extrabold px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 flex-shrink-0">${(cat.words || []).length}</span>
                </button>
                ${isOpen ? renderSetDetail(cat) : ''}
            </div>`;
        })
        .join('');

    list.scrollTop = prevScroll;
    list.querySelectorAll('[data-set-toggle]').forEach((btn) => {
        btn.addEventListener('click', () => toggleSet(btn.dataset.setToggle));
    });
    if (isOpenAnySet()) bindSetDetailEvents();
    if (window.lucide) lucide.createIcons();
}

function isOpenAnySet() {
    return state.expandedSet !== null;
}

function renderSetDetail(cat) {
    const words = cat.words || [];
    const selection = getSetSelection(cat.id, words);
    const selectedCount = [...selection].filter((k) =>
        words.some((w, i) => wordKey(cat.id, w, i) === k)
    ).length;

    const chips = words
        .map((w, i) => {
            const key = wordKey(cat.id, w, i);
            const sel = selection.has(key) ? 'selected' : '';
            const pron = w.pronunciation ? `<span class="chip-pron">${escapeHtml(w.pronunciation)}</span>` : '';
            const def = w.definition ? ` title="${escapeHtml(w.definition)}${w.example ? ' — ' + escapeHtml(w.example) : ''}"` : '';
            return `<button type="button" class="word-chip ${sel}" data-chip="${escapeHtml(cat.id)}|${escapeHtml(key)}"${def}>${escapeHtml(w.word)} ${pron}</button>`;
        })
        .join('');

    return `
        <div class="set-detail">
            <div class="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto pr-1">${chips}</div>
            <div class="flex items-center justify-between gap-2 flex-wrap">
                <div class="flex items-center gap-1.5">
                    <button type="button" class="text-[10px] font-heading font-bold uppercase tracking-wider text-blue hover:underline" data-set-all="${escapeHtml(cat.id)}">All</button>
                    <span class="text-slate-300 dark:text-slate-600">•</span>
                    <button type="button" class="text-[10px] font-heading font-bold uppercase tracking-wider text-slate-500 hover:underline" data-set-none="${escapeHtml(cat.id)}">None</button>
                    <span class="text-[10px] font-body font-bold text-slate-400 ml-1"><span data-set-count="${escapeHtml(cat.id)}">${selectedCount}</span>/${words.length} selected</span>
                </div>
                <div class="flex gap-1.5">
                    <button type="button" class="btn-chunky inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 text-dark dark:text-white border-2 border-dark dark:border-slate-500 shadow-hard-sm font-heading text-[10px] font-bold uppercase tracking-wider" data-set-copy="${escapeHtml(cat.id)}">
                        <i data-lucide="copy" class="w-3 h-3"></i> Copy
                    </button>
                    <button type="button" class="btn-chunky inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-green text-dark border-2 border-dark dark:border-slate-500 shadow-hard-sm font-heading text-[10px] font-bold uppercase tracking-wider" data-set-add="${escapeHtml(cat.id)}">
                        <i data-lucide="plus" class="w-3 h-3"></i> Add
                    </button>
                </div>
            </div>
        </div>`;
}

function bindSetDetailEvents() {
    const list = $('setList');
    list.querySelectorAll('[data-chip]').forEach((chip) => {
        chip.addEventListener('click', () => {
            const [setId, key] = chip.dataset.chip.split('|');
            const sel = state.setSelection[setId];
            if (!sel) return;
            if (sel.has(key)) sel.delete(key);
            else sel.add(key);
            chip.classList.toggle('selected', sel.has(key));
            updateSetCount(setId);
        });
    });
    list.querySelectorAll('[data-set-all]').forEach((btn) => {
        btn.addEventListener('click', () => selectAllInSet(btn.dataset.setAll, true));
    });
    list.querySelectorAll('[data-set-none]').forEach((btn) => {
        btn.addEventListener('click', () => selectAllInSet(btn.dataset.setNone, false));
    });
    list.querySelectorAll('[data-set-copy]').forEach((btn) => {
        btn.addEventListener('click', () => copySetWords(btn.dataset.setCopy));
    });
    list.querySelectorAll('[data-set-add]').forEach((btn) => {
        btn.addEventListener('click', () => addSetWords(btn.dataset.setAdd));
    });
}

function selectAllInSet(setId, select) {
    const cat = state.library.find((c) => c.id === setId);
    if (!cat) return;
    const sel = getSetSelection(setId, cat.words || []);
    if (select) {
        (cat.words || []).forEach((w, i) => sel.add(wordKey(setId, w, i)));
    } else {
        sel.clear();
    }
    renderSetList();
}

function updateSetCount(setId) {
    const cat = state.library.find((c) => c.id === setId);
    if (!cat) return;
    const sel = state.setSelection[setId];
    const el = document.querySelector(`[data-set-count="${CSS.escape(setId)}"]`);
    if (el && sel) el.textContent = sel.size;
}

function getSelectedSetWords(setId) {
    const cat = state.library.find((c) => c.id === setId);
    if (!cat) return [];
    const words = cat.words || [];
    const sel = getSetSelection(setId, words);
    return words.filter((w, i) => sel.has(wordKey(setId, w, i)));
}

function toggleSet(setId) {
    state.expandedSet = state.expandedSet === setId ? null : setId;
    if (state.expandedSet) getSetSelection(setId, (state.library.find((c) => c.id === setId) || {}).words || []);
    renderSetList();
}

function copySetWords(setId) {
    const words = getSelectedSetWords(setId);
    if (words.length === 0) {
        showToast('No words selected', 'error');
        return;
    }
    copyText(words.map((w) => w.word).join(', '), `Copied ${words.length} words!`);
}

function ensureCategoryForSet(setId) {
    if (state.categories.some((c) => c.id === setId)) return;
    const lib = state.library.find((c) => c.id === setId);
    const name = lib ? lib.label || lib.id : setId;
    const color = PALETTE[state.categories.length % PALETTE.length];
    state.categories.push({ id: setId, name, color });
}

function addSetWords(setId) {
    const cat = state.library.find((c) => c.id === setId);
    if (!cat) return;
    const selected = getSelectedSetWords(setId);
    if (selected.length === 0) {
        showToast('No words selected', 'error');
        return;
    }

    const currentWords = new Set(state.savedWords.map((w) => (w.word || '').toLowerCase()));
    const uniqueWords = selected
        .map((w) => normalizeWord({ ...w, category: setId }))
        .filter((w) => w.word && !currentWords.has(w.word.toLowerCase()));

    if (uniqueWords.length === 0) {
        showToast('Selected words already in bank!', 'error');
        return;
    }

    ensureCategoryForSet(setId);

    state.savedWords = [...uniqueWords, ...state.savedWords];
    saveWords();
    saveCategories();
    renderCategories();
    updateCategoryDropdowns();
    renderGrid();
    showToast(`Added ${uniqueWords.length} words to bank!`);
}

// --- CATEGORIES ---
function openCategoryModal() {
    const modal = $('categoryModal');
    const content = $('catModalContent');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    requestAnimationFrame(() => {
        modal.classList.remove('opacity-0');
        content.classList.remove('scale-95');
        content.classList.add('scale-100');
    });
    $('newCatName').focus();
}

function closeCategoryModal() {
    const modal = $('categoryModal');
    const content = $('catModalContent');
    modal.classList.add('opacity-0');
    content.classList.remove('scale-100');
    content.classList.add('scale-95');
    setTimeout(() => {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }, 300);
}

function selectColor(colorClass, btn) {
    $('newCatColor').value = colorClass;
    document.querySelectorAll('.color-btn').forEach((b) => {
        b.classList.remove('ring-2', 'ring-offset-2', 'ring-dark', 'dark:ring-slate-200', 'dark:ring-offset-slate-900');
    });
    if (btn) btn.classList.add('ring-2', 'ring-offset-2', 'ring-dark', 'dark:ring-slate-200', 'dark:ring-offset-slate-900');
}

function addNewCategory() {
    const name = $('newCatName').value.trim();
    const color = $('newCatColor').value;

    if (!name) {
        showToast('Please enter a category name', 'error');
        return;
    }
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!id) {
        showToast('Category name needs letters or numbers', 'error');
        return;
    }
    if (state.categories.some((c) => c.id === id)) {
        showToast('Category already exists', 'error');
        return;
    }

    state.categories.push({ id, name, color });
    saveCategories();
    renderCategories();
    updateCategoryDropdowns();
    closeCategoryModal();
    $('newCatName').value = '';
    showToast(`Category "${name}" added!`);
}

function updateCategoryDropdowns() {
    const options = state.categories
        .filter((c) => c.id !== 'all')
        .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`)
        .join('');
    const catSelect = $('categorySelect');
    if (catSelect) catSelect.innerHTML = options;
}

function renderCategories() {
    const container = $('categoryContainer');
    const counts = {};
    state.savedWords.forEach((w) => {
        counts[w.category] = (counts[w.category] || 0) + 1;
    });

    container.innerHTML = state.categories
        .map((cat) => {
            const isActive = state.currentFilter === cat.id;
            const count = cat.id === 'all' ? state.savedWords.length : counts[cat.id] || 0;
            const activeStyle = isActive
                ? 'border-dark dark:border-slate-200 ring-2 ring-dark dark:ring-slate-200 ring-offset-2 ring-offset-chalk dark:ring-offset-slate-900 -translate-y-0.5 shadow-sm opacity-100 active'
                : 'border-transparent opacity-70 hover:opacity-100';
            return `
                <button type="button" data-cat="${escapeHtml(cat.id)}"
                    class="cat-chip ${escapeHtml(cat.color)} ${activeStyle} flex-shrink-0 font-heading font-bold py-1.5 px-3 rounded-xl border-2 transition-all whitespace-nowrap text-xs">
                    ${escapeHtml(cat.name)}
                    <span class="ml-1 text-[10px] font-body font-extrabold opacity-70">${count}</span>
                </button>`;
        })
        .join('');

    container.querySelectorAll('[data-cat]').forEach((btn) => {
        btn.addEventListener('click', () => setFilter(btn.dataset.cat));
    });
}

function setFilter(id) {
    state.currentFilter = id;
    renderCategories();
    renderGrid();
}

// --- WORD BANK GRID ---
function getFilteredWords() {
    const query = state.localQuery.toLowerCase();
    const filtered = state.savedWords.filter((w) => {
        const matchCat = state.currentFilter === 'all' || w.category === state.currentFilter;
        const matchSearch =
            (w.word || '').toLowerCase().includes(query) ||
            (w.definition || '').toLowerCase().includes(query);
        return matchCat && matchSearch;
    });

    const catName = (id) => categoryName(id).toLowerCase();
    const sorted = [...filtered];
    if (state.sortMode === 'az') {
        sorted.sort((a, b) => (a.word || '').localeCompare(b.word || ''));
    } else if (state.sortMode === 'category') {
        sorted.sort(
            (a, b) =>
                catName(a.category).localeCompare(catName(b.category)) ||
                (a.word || '').localeCompare(b.word || '')
        );
    }
    return sorted;
}

function renderGrid() {
    const grid = $('wordsGrid');
    const empty = $('emptyState');
    const countEl = $('wordCount');
    if (countEl) countEl.textContent = state.savedWords.length;

    const filtered = getFilteredWords();

    if (filtered.length === 0) {
        const emptyTitle = $('emptyStateTitle');
        const emptyDesc = $('emptyStateDesc');
        if (state.savedWords.length === 0) {
            if (emptyTitle) emptyTitle.textContent = 'Your bank is empty';
            if (emptyDesc) emptyDesc.textContent = 'Pick a word set on the left, or look up a word!';
        } else {
            if (emptyTitle) emptyTitle.textContent = 'No matching words';
            if (emptyDesc) emptyDesc.textContent = 'Try a different search term or switch categories.';
        }
        grid.classList.add('hidden');
        empty.classList.remove('hidden');
        empty.classList.add('flex');
        return;
    }

    grid.classList.remove('hidden');
    empty.classList.add('hidden');
    empty.classList.remove('flex');

    grid.innerHTML = filtered
        .map((word) => {
            const catObj = state.categories.find((c) => c.id === word.category);
            const badgeColor = catObj ? catObj.color.split(' ')[0] : 'bg-slate-400';
            const badgeText = catObj ? catObj.color.split(' ')[1] || 'text-white' : 'text-white';
            const badgeName = escapeHtml(categoryName(word.category)).toUpperCase();

            return `
            <article class="word-card relative group bg-white dark:bg-slate-800 p-4 rounded-2xl border-2 border-dark dark:border-slate-600 shadow-md flex flex-col justify-between h-full">
                <button type="button" data-delete="${escapeHtml(String(word.id))}" class="delete-btn absolute top-2.5 right-2.5 p-1.5 hover:bg-red-100 dark:hover:bg-red-500/20 rounded-lg text-red-500 z-10" aria-label="Delete word ${escapeHtml(word.word)}">
                    <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                </button>

                <div>
                    <span class="inline-block px-1.5 py-0.5 mb-1.5 text-[9px] font-heading font-bold rounded border border-dark dark:border-slate-500 ${escapeHtml(badgeColor)} ${escapeHtml(badgeText)}">
                        ${badgeName}
                    </span>
                    <div class="flex items-baseline gap-2 mb-1 flex-wrap">
                        <h3 class="font-heading text-xl font-bold text-dark dark:text-white">${escapeHtml(word.word)}</h3>
                        ${word.pronunciation ? `<span class="text-slate-400 font-body italic text-xs">${escapeHtml(word.pronunciation)}</span>` : ''}
                    </div>
                    <p class="text-dark dark:text-slate-300 font-body text-xs leading-relaxed def-clamp">${escapeHtml(word.definition)}</p>
                    ${word.example ? `<p class="text-slate-400 dark:text-slate-500 font-body italic text-[11px] mt-1.5 def-clamp">"${escapeHtml(word.example)}"</p>` : ''}
                </div>

                <div class="flex gap-1.5 mt-3 pt-2.5 border-t-2 border-slate-100 dark:border-slate-700">
                    <button type="button" data-play="${escapeHtml(String(word.id))}" class="flex-1 inline-flex items-center justify-center gap-1 bg-orange text-white py-1.5 rounded-lg border-2 border-dark dark:border-slate-500 shadow-sm active:translate-y-0.5 font-heading font-bold text-[10px] uppercase tracking-wider">
                        <i data-lucide="volume-2" class="w-3.5 h-3.5"></i>
                        Listen
                    </button>
                </div>
            </article>`;
        })
        .join('');

    grid.querySelectorAll('[data-delete]').forEach((btn) => {
        btn.addEventListener('click', () => deleteWord(btn.dataset.delete));
    });
    grid.querySelectorAll('[data-play]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const word = state.savedWords.find((w) => String(w.id) === btn.dataset.play);
            if (word) playAudio(word.audio, word.word);
        });
    });

    if (window.lucide) lucide.createIcons();
}

// --- COPY FILTERED BANK LIST ---
function copyFilteredWordList() {
    const words = getFilteredWords();
    if (words.length === 0) {
        showToast('No words to copy', 'error');
        return;
    }
    const list = words.map((w) => w.word).join(', ');
    copyText(list, `Copied ${words.length} words!`);
}

// --- SEARCH & SUGGESTIONS ---
let suggestSeq = 0;
let suggestController = null;
let fetchWordSeq = 0;
let fetchWordController = null;

function handleInput() {
    const query = $('apiSearchInput').value.trim();
    clearTimeout(state.searchTimer);
    state.suggestionIndex = -1;

    if (query.length < 2) {
        closeAllDropdowns();
        return;
    }
    state.searchTimer = setTimeout(() => fetchSuggestions(query), 300);
}

async function fetchSuggestions(query) {
    if (suggestController) suggestController.abort();
    suggestController = new AbortController();
    const controller = suggestController;
    const seq = ++suggestSeq;

    try {
        const response = await fetch(SUGGEST_URL + encodeURIComponent(query), {
            signal: controller.signal,
        });
        if (!response.ok) return;
        const data = await response.json();
        if (
            seq !== suggestSeq ||
            $('apiSearchInput').value.trim() !== query ||
            document.activeElement !== $('apiSearchInput')
        ) {
            return;
        }
        renderSuggestions(data);
    } catch (error) {
        if (error && error.name === 'AbortError') return;
        console.error('Suggestion error:', error);
    } finally {
        if (suggestController === controller) suggestController = null;
    }
}

function renderSuggestions(words) {
    const list = $('suggestionList');
    const topWords = (words || []).slice(0, 6);
    if (topWords.length === 0) {
        list.classList.add('hidden');
        return;
    }
    list.innerHTML = topWords
        .map(
            (item, i) => `
        <li class="suggestion-item px-4 py-2.5 cursor-pointer font-heading text-base dark:text-white border-b border-slate-100 dark:border-slate-800 last:border-0 flex justify-between items-center ${i === state.suggestionIndex ? 'active' : ''}" data-sug="${escapeHtml(item.word)}" role="option">
            <span>${escapeHtml(item.word)}</span>
            <i data-lucide="arrow-up-left" class="w-4 h-4 text-slate-300"></i>
        </li>`
        )
        .join('');
    list.classList.remove('hidden');
    $('apiSearchInput').setAttribute('aria-expanded', 'true');

    list.querySelectorAll('.suggestion-item').forEach((el) => {
        el.addEventListener('mousedown', (e) => {
            e.preventDefault();
            selectSuggestion(el.dataset.sug);
        });
    });
    if (window.lucide) lucide.createIcons();
}

function selectSuggestion(word) {
    $('apiSearchInput').value = word;
    closeAllDropdowns();
    fetchWord();
}

function closeAllDropdowns() {
    clearTimeout(state.searchTimer);
    suggestSeq++;
    if (suggestController) {
        suggestController.abort();
        suggestController = null;
    }
    $('suggestionList').classList.add('hidden');
    $('apiSearchInput').setAttribute('aria-expanded', 'false');
}

// --- API FETCH ---
async function fetchWord() {
    const word = $('apiSearchInput').value.trim();
    const loader = $('loader');
    const resultArea = $('apiResult');

    if (!word) return;

    closeAllDropdowns();
    if (fetchWordController) fetchWordController.abort();
    fetchWordController = new AbortController();
    const controller = fetchWordController;
    const seq = ++fetchWordSeq;

    loader.classList.remove('hidden');
    loader.classList.add('flex');
    resultArea.classList.add('hidden');
    state.tempApiData = null;

    try {
        const response = await fetch(API_URL + encodeURIComponent(word), {
            signal: controller.signal,
        });
        if (!response.ok) throw new Error('Word not found');
        const data = await response.json();
        if (seq !== fetchWordSeq) return;
        processApiResult(data);
    } catch (error) {
        if (error && error.name === 'AbortError') return;
        if (seq !== fetchWordSeq) return;
        showToast('Word not found or API error', 'error');
        resultArea.classList.add('hidden');
    } finally {
        if (fetchWordController === controller) fetchWordController = null;
        if (seq === fetchWordSeq) {
            loader.classList.add('hidden');
            loader.classList.remove('flex');
        }
    }
}

function processApiResult(data) {
    const entry = Array.isArray(data) ? data[0] : data;
    if (!entry) throw new Error('Empty API result');

    let audioUrl = '';
    const phoneticWithAudio = (entry.phonetics || []).find((p) => p.audio);
    if (phoneticWithAudio) audioUrl = phoneticWithAudio.audio;

    let def = 'No definition found.';
    let example = '';

    if (entry.meanings && entry.meanings.length > 0) {
        const firstMeaning = entry.meanings[0];
        if (firstMeaning.definitions && firstMeaning.definitions.length > 0) {
            def = firstMeaning.definitions[0].definition || def;
            if (firstMeaning.definitions[0].example) {
                example = firstMeaning.definitions[0].example;
            }
        }
    }

    const rawWord = entry.word || $('apiSearchInput').value.trim();
    const fallbackCat = state.categories.find((c) => c.id !== 'all');

    state.tempApiData = {
        id: `api_${Date.now()}`,
        word: rawWord.charAt(0).toUpperCase() + rawWord.slice(1),
        pronunciation: entry.phonetic || (entry.phonetics && entry.phonetics[0] ? entry.phonetics[0].text : ''),
        definition: def,
        example: example,
        audio: audioUrl,
        category: fallbackCat ? fallbackCat.id : 'actions',
    };

    $('resWord').textContent = state.tempApiData.word;
    $('resPhonetic').textContent = state.tempApiData.pronunciation || '';
    $('resDefinition').textContent = state.tempApiData.definition;
    $('resExample').textContent = state.tempApiData.example ? `"${state.tempApiData.example}"` : '';

    $('previewAudioLabel').textContent = audioUrl ? 'Listen' : 'Speak';
    $('previewAudioBtn').onclick = () => playAudio(audioUrl, state.tempApiData.word);

    $('apiResult').classList.remove('hidden');
}

function saveCurrentWord() {
    if (!state.tempApiData) return;

    state.tempApiData.category = $('categorySelect').value || state.tempApiData.category;

    const exists = state.savedWords.some(
        (w) => (w.word || '').toLowerCase() === state.tempApiData.word.toLowerCase()
    );
    if (exists) {
        showToast('Word is already in your bank!', 'error');
        return;
    }

    state.savedWords.unshift(state.tempApiData);
    saveWords();
    renderCategories();
    renderGrid();

    $('apiResult').classList.add('hidden');
    $('apiSearchInput').value = '';
    state.tempApiData = null;
    showToast('Word saved to bank!');
}

// --- IMPORT / EXPORT ---
function exportData() {
    const exportObj = {
        words: state.savedWords,
        categories: state.categories.filter((c) => c.id !== 'all'),
    };
    const blob = new Blob([JSON.stringify(exportObj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `klasskit_wordbank_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Word bank exported!');
}

function exportCsv() {
    if (state.savedWords.length === 0) {
        showToast('Nothing to export yet', 'error');
        return;
    }
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [
        ['word', 'category', 'pronunciation', 'definition', 'example'],
        ...state.savedWords.map((w) => [
            w.word,
            categoryName(w.category),
            w.pronunciation,
            w.definition,
            w.example,
        ]),
    ];
    const csv = rows.map((r) => r.map(esc).join(',')).join('\r\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `klasskit_wordbank_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('CSV exported!');
}

function askImportMode() {
    return new Promise((resolve) => {
        const modal = $('importModeModal');
        const content = $('importModalContent');
        const mergeBtn = $('importMergeBtn');
        const replaceBtn = $('importReplaceBtn');
        const cancelBtn = $('importCancelBtn');
        const closeBtn = $('importModalClose');

        let settled = false;
        const finish = (choice) => {
            if (settled) return;
            settled = true;
            modal.classList.add('opacity-0');
            content.classList.remove('scale-100');
            content.classList.add('scale-95');
            setTimeout(() => {
                modal.classList.add('hidden');
                modal.classList.remove('flex');
            }, 300);

            mergeBtn.removeEventListener('click', onMerge);
            replaceBtn.removeEventListener('click', onReplace);
            cancelBtn.removeEventListener('click', onCancel);
            closeBtn.removeEventListener('click', onCancel);
            modal.removeEventListener('click', onBackdrop);
            document.removeEventListener('keydown', onKeyDown);
            resolve(choice);
        };

        const onMerge = () => finish('merge');
        const onReplace = () => finish('replace');
        const onCancel = () => finish('cancel');
        const onBackdrop = (e) => {
            if (e.target === modal) finish('cancel');
        };
        const onKeyDown = (e) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                finish('cancel');
            }
        };

        mergeBtn.addEventListener('click', onMerge);
        replaceBtn.addEventListener('click', onReplace);
        cancelBtn.addEventListener('click', onCancel);
        closeBtn.addEventListener('click', onCancel);
        modal.addEventListener('click', onBackdrop);
        document.addEventListener('keydown', onKeyDown);

        modal.classList.remove('hidden');
        modal.classList.add('flex');
        requestAnimationFrame(() => {
            modal.classList.remove('opacity-0');
            content.classList.remove('scale-95');
            content.classList.add('scale-100');
        });
        if (window.lucide) lucide.createIcons({ root: modal });
    });
}

async function importData(file) {
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
        try {
            const json = JSON.parse(e.target.result);
            let newWords = [];
            let newCats = [];
            if (Array.isArray(json)) {
                newWords = json;
            } else if (json && (json.words || json.categories)) {
                newWords = Array.isArray(json.words) ? json.words : [];
                newCats = Array.isArray(json.categories) ? json.categories : [];
            } else {
                throw new Error('Unrecognized file format');
            }

            const mode = await askImportMode();
            if (mode === 'cancel') return;

            if (mode === 'replace') {
                if (newWords.length) state.savedWords = newWords.map(normalizeWord);
                if (newCats.length) {
                    state.categories = newCats
                        .map(normalizeCategory)
                        .filter((c) => c.id && c.id !== 'all');
                }
                state.currentFilter = 'all';
                ensureValidCategories();
            } else {
                if (newCats.length) {
                    const currentCatIds = new Set(state.categories.map((c) => c.id));
                    const uniqueCats = [];
                    for (const rawCat of newCats) {
                        const normalized = normalizeCategory(rawCat);
                        if (!normalized.id || normalized.id === 'all' || currentCatIds.has(normalized.id)) continue;
                        currentCatIds.add(normalized.id);
                        uniqueCats.push(normalized);
                    }
                    state.categories = [...state.categories, ...uniqueCats];
                }
                ensureValidCategories();
                if (newWords.length) {
                    const currentWordIds = new Set(state.savedWords.map((w) => (w.word || '').toLowerCase()));
                    const uniqueWords = [];
                    for (const rawWord of newWords) {
                        const normalized = normalizeWord(rawWord);
                        const key = (normalized.word || '').toLowerCase();
                        if (!key || currentWordIds.has(key)) continue;
                        currentWordIds.add(key);
                        uniqueWords.push(normalized);
                    }
                    state.savedWords = [...uniqueWords, ...state.savedWords];
                }
            }

            saveWords();
            saveCategories();
            renderCategories();
            updateCategoryDropdowns();
            renderGrid();
            showToast('Word bank updated!');
        } catch (error) {
            console.error(error);
            showToast('Error reading file', 'error');
        } finally {
            $('fileInput').value = '';
        }
    };
    reader.onerror = () => {
        showToast('Error reading file', 'error');
        $('fileInput').value = '';
    };
    reader.readAsText(file);
}

// --- DELETE / CLEAR ---
async function deleteWord(id) {
    const word = state.savedWords.find((w) => String(w.id) === String(id));
    const confirmed = await showConfirmModal(`Remove "${word ? word.word : 'this word'}" from your bank?`, {
        title: 'Delete Word?',
        confirmText: 'Remove',
        cancelText: 'Keep',
        icon: 'trash-2',
        iconColor: 'red',
    });
    if (confirmed) {
        state.savedWords = state.savedWords.filter((w) => String(w.id) !== String(id));
        saveWords();
        renderCategories();
        renderGrid();
        showToast('Word removed');
    }
}

async function clearAllData() {
    const confirmed = await showConfirmModal('Are you sure you want to delete ALL words? This cannot be undone.', {
        title: 'Clear All Data?',
        confirmText: 'Delete All',
        cancelText: 'Cancel',
        icon: 'alert-triangle',
        iconColor: 'red',
    });
    if (confirmed) {
        state.savedWords = [];
        saveWords();
        renderCategories();
        renderGrid();
        showToast('All data cleared', 'error');
    }
}

function shuffleWords() {
    if (state.savedWords.length < 2) {
        showToast('Add at least 2 words to shuffle', 'error');
        return;
    }
    for (let i = state.savedWords.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [state.savedWords[i], state.savedWords[j]] = [state.savedWords[j], state.savedWords[i]];
    }
    state.sortMode = 'newest';
    $('sortSelect').value = 'newest';
    saveWords();
    renderGrid();
    showToast('Words shuffled!');
}

// --- EVENTS ---
function bindEvents() {
    $('themeToggle').addEventListener('click', toggleTheme);
    $('searchBtn').addEventListener('click', fetchWord);
    $('saveWordBtn').addEventListener('click', saveCurrentWord);

    $('btnImport').addEventListener('click', () => $('fileInput').click());
    $('fileInput').addEventListener('change', (e) => importData(e.target.files[0]));
    $('btnExport').addEventListener('click', exportData);
    $('btnClear').addEventListener('click', clearAllData);

    $('btnCopyList').addEventListener('click', copyFilteredWordList);
    $('btnExportCsv').addEventListener('click', exportCsv);
    $('btnShuffle').addEventListener('click', shuffleWords);

    $('btnAddCategory').addEventListener('click', openCategoryModal);
    $('catModalClose').addEventListener('click', closeCategoryModal);
    $('addCategoryBtn').addEventListener('click', addNewCategory);
    $('newCatName').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') addNewCategory();
    });

    document.querySelectorAll('.color-btn').forEach((btn) => {
        btn.addEventListener('click', () => selectColor(btn.dataset.color, btn));
    });

    $('localSearch').addEventListener('input', (e) => {
        state.localQuery = e.target.value;
        renderGrid();
    });

    $('setSearch').addEventListener('input', (e) => {
        state.setQuery = e.target.value;
        renderSetList();
    });

    $('sortSelect').addEventListener('change', (e) => {
        state.sortMode = e.target.value;
        renderGrid();
    });

    // Search input events
    const apiInput = $('apiSearchInput');
    apiInput.addEventListener('input', handleInput);
    apiInput.addEventListener('focus', () => {
        if (apiInput.value.trim().length >= 2) {
            const list = $('suggestionList');
            if (list.innerHTML && list.classList.contains('hidden')) {
                list.classList.remove('hidden');
                apiInput.setAttribute('aria-expanded', 'true');
            }
        }
    });
    apiInput.addEventListener('keydown', (e) => {
        const list = $('suggestionList');
        const items = list.querySelectorAll('.suggestion-item');
        if (e.key === 'ArrowDown' && items.length) {
            e.preventDefault();
            state.suggestionIndex = (state.suggestionIndex + 1) % items.length;
            items.forEach((el, i) => el.classList.toggle('active', i === state.suggestionIndex));
            items[state.suggestionIndex].scrollIntoView({ block: 'nearest' });
        } else if (e.key === 'ArrowUp' && items.length) {
            e.preventDefault();
            state.suggestionIndex = (state.suggestionIndex - 1 + items.length) % items.length;
            items.forEach((el, i) => el.classList.toggle('active', i === state.suggestionIndex));
            items[state.suggestionIndex].scrollIntoView({ block: 'nearest' });
        } else if (e.key === 'Enter') {
            if (state.suggestionIndex >= 0 && items[state.suggestionIndex]) {
                selectSuggestion(items[state.suggestionIndex].dataset.sug);
            } else {
                closeAllDropdowns();
                fetchWord();
            }
        } else if (e.key === 'Escape') {
            closeAllDropdowns();
        }
    });

    // Click outside closes suggestions
    document.addEventListener('click', (e) => {
        if (!e.target.closest('#apiSearchInput') && !e.target.closest('#suggestionList')) {
            $('suggestionList').classList.add('hidden');
            $('apiSearchInput').setAttribute('aria-expanded', 'false');
        }
    });

    // Escape closes category modal
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !$('categoryModal').classList.contains('hidden')) {
            closeCategoryModal();
        }
    });

    // Category modal backdrop click
    $('categoryModal').addEventListener('click', (e) => {
        if (e.target === $('categoryModal')) closeCategoryModal();
    });
}

// Start
init();
