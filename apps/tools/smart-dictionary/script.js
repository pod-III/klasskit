/* ============================================================================
   SMART DICTIONARY — Word Bank, Offline Lookup, Spotlight & Print Engine
   KlassKit 1.9.1 Modular App Controller
   ============================================================================ */
(function (global) {
  'use strict';

  function D() { return global.DictData; }
  function P() { return global.DictPresenter; }
  function H() { return global.DictHandout; }
  function $(id) { return document.getElementById(id); }

  var state = {
    savedWords: [],
    categories: [],
    library: [],
    currentFilter: 'all',
    localQuery: '',
    sortMode: 'newest',
    setQuery: '',
    expandedSet: null,
    setSelection: {},
    lookupData: null,
    lookupMeaningIndex: 0,
    tempApiData: null,
    searchTimer: null,
    suggestionIndex: -1,
    bulkMode: false,
    selectedWordIds: new Set(),
    editingWordId: null,
    editingWordAudio: '',
    editingFromLookup: false,
    handoutMode: 'study',
    handoutTitleDirty: false,
    confirmCallback: null,
    toastTimer: null,
    cloudSaveTimer: null
  };

  var suggestSeq = 0;
  var suggestController = null;
  var fetchWordSeq = 0;
  var fetchWordController = null;
  var currentAudio = null;

  // =========================================================================
  // ICON, TOAST & CLIPBOARD HELPERS
  // =========================================================================
  function esc(str) {
    return D().escapeHtml(str);
  }

  function refreshIcons(root) {
    if (global.lucide && typeof global.lucide.createIcons === 'function') {
      try {
        if (root && root !== document) global.lucide.createIcons({ root: root });
        else global.lucide.createIcons();
      } catch (e) {
        global.lucide.createIcons();
      }
    }
  }

  function setSlotIcon(slotId, iconName, cls) {
    var slot = $(slotId);
    if (!slot) return;
    slot.innerHTML = '<i data-lucide="' + esc(iconName) + '" class="' + esc(cls || 'w-4 h-4') + '"></i>';
    refreshIcons(slot);
  }

  function showToast(msg, type) {
    var toast = $('toast');
    var msgEl = $('toastMsg');
    if (!toast || !msgEl) return;

    msgEl.textContent = msg;
    if (type === 'error') {
      setSlotIcon('toastIconSlot', 'triangle-alert', 'w-4 h-4 text-pink');
    } else if (type === 'info') {
      setSlotIcon('toastIconSlot', 'info', 'w-4 h-4 text-blue');
    } else {
      setSlotIcon('toastIconSlot', 'check', 'w-4 h-4 text-green');
    }

    toast.classList.add('open');
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () {
      toast.classList.remove('open');
    }, 3000);
  }

  function copyText(text, successMsg) {
    if (!global.navigator || !global.navigator.clipboard || typeof global.navigator.clipboard.writeText !== 'function') {
      showToast(successMsg || 'Prepared text.', 'info');
      return;
    }
    global.navigator.clipboard
      .writeText(text)
      .then(function () { showToast(successMsg || 'Copied to clipboard!'); })
      .catch(function () { showToast('Failed to copy', 'error'); });
  }

  // =========================================================================
  // THEME SYNC (Uses setSlotIcon so Lucide SVG swap never breaks toggle)
  // =========================================================================
  function updateThemeIcon() {
    var isDark = document.documentElement.classList.contains('dark');
    setSlotIcon('themeIconSlot', isDark ? 'sun' : 'moon', 'w-4 h-4');
    var btn = $('themeToggle');
    if (btn) btn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
  }

  function toggleTheme() {
    var nextDark = !document.documentElement.classList.contains('dark');
    document.documentElement.classList.toggle('dark', nextDark);
    try {
      localStorage.setItem(D().LS_THEME, nextDark ? 'dark' : 'light');
    } catch (e) { /* ignore */ }
    if (global.KlassKitTheme && typeof global.KlassKitTheme.applyMode === 'function') {
      global.KlassKitTheme.applyMode(nextDark);
    }
    updateThemeIcon();
  }

  // =========================================================================
  // AUDIO (URL + Browser TTS Fallback)
  // =========================================================================
  function stopAudio() {
    if (currentAudio) {
      currentAudio.pause();
      currentAudio = null;
    }
    if (global.speechSynthesis) global.speechSynthesis.cancel();
  }

  function speakWord(word) {
    if (!word || !global.speechSynthesis || typeof global.SpeechSynthesisUtterance !== 'function') return;
    try {
      var utterance = new global.SpeechSynthesisUtterance(word);
      utterance.lang = 'en-US';
      utterance.rate = 0.9;
      global.speechSynthesis.speak(utterance);
    } catch (e) { /* ignore */ }
  }

  function playAudio(url, word) {
    stopAudio();
    if (url && typeof global.Audio === 'function') {
      try {
        var audio = new global.Audio(url);
        currentAudio = audio;
        audio.onended = function () {
          if (currentAudio === audio) currentAudio = null;
        };
        var promise = audio.play();
        if (promise && typeof promise.catch === 'function') {
          promise.catch(function () {
            if (currentAudio === audio) {
              currentAudio = null;
              speakWord(word);
            }
          });
        }
        return;
      } catch (e) { /* fallback to TTS */ }
    }
    speakWord(word);
  }

  // =========================================================================
  // PERSISTENCE & CLOUD SYNC
  // =========================================================================
  function updateSyncBadge(text, toneCls) {
    var badge = $('syncStatusBadge');
    var lbl = $('syncStatusText');
    if (lbl) lbl.textContent = text;
    if (badge) {
      badge.classList.remove('dict-solid-green', 'dict-solid-orange', 'dict-solid-blue');
      badge.classList.add(toneCls || 'dict-solid-blue');
    }
  }

  function ensureValidCategories() {
    var seen = new Set();
    var cleaned = [];
    state.categories.forEach(function (raw) {
      if (!raw || !raw.id || raw.id === 'all' || seen.has(raw.id)) return;
      seen.add(raw.id);
      cleaned.push(D().normalizeCategory(raw));
    });
    if (cleaned.length === 0) {
      D().DEFAULT_CATEGORIES.filter(function (c) { return c.id !== 'all'; }).forEach(function (c) {
        if (!seen.has(c.id)) {
          seen.add(c.id);
          cleaned.push(Object.assign({}, c));
        }
      });
    }
    state.categories = [{ id: 'all', name: 'All Words', color: 'dict-solid-dark' }].concat(cleaned);
    if (!state.categories.some(function (c) { return c.id === state.currentFilter; })) {
      state.currentFilter = 'all';
    }
  }

  function syncToCloud(immediate) {
    if (typeof global.saveProgress !== 'function') {
      updateSyncBadge('Local Ready', 'dict-solid-blue');
      return;
    }
    if (state.cloudSaveTimer) clearTimeout(state.cloudSaveTimer);
    updateSyncBadge('Saving...', 'dict-solid-orange');
    var delay = immediate ? 30 : 750;
    state.cloudSaveTimer = setTimeout(async function () {
      try {
        await global.saveProgress(D().CLOUD_KEY, {
          savedWords: state.savedWords,
          categories: state.categories.filter(function (c) { return c.id !== 'all'; })
        });
        updateSyncBadge('Synced', 'dict-solid-green');
      } catch (e) {
        updateSyncBadge('Local Only', 'dict-solid-orange');
      }
    }, delay);
  }

  function saveWords(immediateCloud) {
    try {
      localStorage.setItem(D().LS_WORDS, JSON.stringify(state.savedWords));
    } catch (e) { /* ignore */ }
    syncToCloud(Boolean(immediateCloud));
  }

  function saveCategories(immediateCloud) {
    try {
      localStorage.setItem(D().LS_CATS, JSON.stringify(state.categories));
    } catch (e) { /* ignore */ }
    syncToCloud(Boolean(immediateCloud));
  }

  function savePrefs() {
    try {
      localStorage.setItem(D().LS_PREFS, JSON.stringify({
        sortMode: state.sortMode,
        handoutMode: state.handoutMode
      }));
    } catch (e) { /* ignore */ }
  }

  function loadPrefs() {
    try {
      var raw = localStorage.getItem(D().LS_PREFS);
      if (!raw) return;
      var parsed = JSON.parse(raw);
      if (parsed && (parsed.sortMode === 'newest' || parsed.sortMode === 'az' || parsed.sortMode === 'category')) {
        state.sortMode = parsed.sortMode;
      }
      if (parsed && (parsed.handoutMode === 'study' || parsed.handoutMode === 'worksheet')) {
        state.handoutMode = parsed.handoutMode;
      }
    } catch (e) { /* ignore */ }
  }

  // =========================================================================
  // CATEGORY HELPERS & CATEGORY MANAGER MODAL
  // =========================================================================
  function categoryName(catId) {
    var cat = state.categories.find(function (c) { return c.id === catId; });
    if (cat) return cat.name;
    var lib = state.library.find(function (c) { return c.id === catId; });
    return lib ? lib.label : 'General';
  }

  function ensureCategoryForSet(setId) {
    if (state.categories.some(function (c) { return c.id === setId; })) return;
    var lib = state.library.find(function (c) { return c.id === setId; });
    var name = lib ? lib.label || lib.id : setId;
    var color = D().PALETTE[state.categories.length % D().PALETTE.length];
    state.categories.push({ id: setId, name: name, color: color });
  }

  function updateCategoryDropdowns() {
    var nonAll = state.categories.filter(function (c) { return c.id !== 'all'; });
    var optionsHtml = nonAll.map(function (c) {
      return '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>';
    }).join('');
    ['categorySelect', 'weCategory', 'bulkMoveSelect'].forEach(function (id) {
      var sel = $(id);
      if (sel) {
        var cur = sel.value;
        sel.innerHTML = optionsHtml;
        if (nonAll.some(function (c) { return c.id === cur; })) sel.value = cur;
      }
    });
  }

  function renderCategories() {
    var container = $('categoryContainer');
    if (!container) return;
    var counts = {};
    state.savedWords.forEach(function (w) {
      counts[w.category] = (counts[w.category] || 0) + 1;
    });

    container.innerHTML = state.categories.map(function (cat) {
      var isActive = state.currentFilter === cat.id;
      var count = cat.id === 'all' ? state.savedWords.length : (counts[cat.id] || 0);
      var activeCls = isActive
        ? 'border-dark dark:border-slate-200 ring-2 ring-dark dark:ring-slate-200 ring-offset-2 ring-offset-chalk dark:ring-offset-slate-900 shadow-sm opacity-100 active'
        : 'border-transparent opacity-75 hover:opacity-100';
      return '<button type="button" data-cat="' + esc(cat.id) + '" class="cat-chip ' + esc(cat.color) + ' ' + activeCls + ' flex-shrink-0 font-heading font-bold py-1.5 px-3 rounded-xl border-2 whitespace-nowrap text-xs">' +
        esc(cat.name) + ' <span class="ml-1 text-[10px] font-body font-extrabold opacity-80">' + count + '</span>' +
      '</button>';
    }).join('');

    container.querySelectorAll('[data-cat]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.currentFilter = btn.dataset.cat;
        pruneBulkSelection();
        renderCategories();
        renderGrid();
      });
    });
  }

  function renderManageCategoriesList() {
    var listEl = $('manageCategoriesList');
    if (!listEl) return;
    var customCats = state.categories.filter(function (c) { return c.id !== 'all'; });
    if (!customCats.length) {
      listEl.innerHTML = '<p style="font-size:0.75rem; color:var(--dict-muted);">No categories found.</p>';
      return;
    }

    listEl.innerHTML = customCats.map(function (cat) {
      return '<div class="flex items-center gap-2 p-2 rounded-xl border-2 border-dark dark:border-slate-500 bg-slate-50 dark:bg-slate-800/70" data-cat-row="' + esc(cat.id) + '">' +
        '<span class="w-4 h-4 rounded-full border border-dark shrink-0 ' + esc(cat.color) + '"></span>' +
        '<input type="text" data-cat-rename-input="' + esc(cat.id) + '" value="' + esc(cat.name) + '" aria-label="Rename ' + esc(cat.name) + '" class="neo-input flex-1 min-w-0 px-2.5 py-1 rounded-lg border-2 border-dark dark:border-slate-500 bg-white dark:bg-slate-900 text-xs font-bold" />' +
        '<button type="button" data-cat-save="' + esc(cat.id) + '" class="btn-chunky px-2 py-1 rounded-lg dict-solid-blue border-2 border-dark dark:border-slate-500 font-heading text-[10px] font-bold uppercase">Save</button>' +
        '<button type="button" data-cat-del="' + esc(cat.id) + '" class="btn-chunky p-1.5 rounded-lg dict-solid-pink border-2 border-dark dark:border-slate-500" aria-label="Delete category ' + esc(cat.name) + '"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>' +
      '</div>';
    }).join('');
    refreshIcons(listEl);
  }

  function renameCategory(catId, newName) {
    var trimmed = String(newName || '').trim();
    if (!trimmed) {
      showToast('Category name cannot be empty', 'error');
      return;
    }
    var target = state.categories.find(function (c) { return c.id === catId; });
    if (!target) return;
    target.name = trimmed;
    saveCategories(true);
    renderCategories();
    updateCategoryDropdowns();
    renderGrid();
    renderManageCategoriesList();
    showToast('Renamed category to "' + trimmed + '"');
  }

  function deleteCategory(catId) {
    if (catId === 'all') return;
    var remaining = state.categories.filter(function (c) { return c.id !== 'all' && c.id !== catId; });
    if (!remaining.length) {
      showToast('Keep at least one category in your bank', 'error');
      return;
    }
    var fallbackCatId = remaining[0].id;
    state.savedWords.forEach(function (w) {
      if (w.category === catId) w.category = fallbackCatId;
    });
    state.categories = state.categories.filter(function (c) { return c.id !== catId; });
    ensureValidCategories();
    saveWords(true);
    saveCategories(true);
    renderCategories();
    updateCategoryDropdowns();
    renderGrid();
    renderManageCategoriesList();
    showToast('Deleted category; moved words to ' + categoryName(fallbackCatId));
  }

  function openCategoryModal() {
    renderManageCategoriesList();
    var modal = $('categoryModal');
    if (modal) modal.classList.add('open');
    var inp = $('newCatName');
    if (inp && typeof inp.focus === 'function') inp.focus();
  }

  function closeCategoryModal() {
    var modal = $('categoryModal');
    if (modal) modal.classList.remove('open');
  }

  function addNewCategory() {
    var nameInp = $('newCatName');
    var colorInp = $('newCatColor');
    var name = (nameInp ? nameInp.value : '').trim();
    var color = (colorInp && colorInp.value) || D().PALETTE[0];
    if (!name) {
      showToast('Please enter a category name', 'error');
      return;
    }
    var id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!id) {
      showToast('Category name needs letters or numbers', 'error');
      return;
    }
    if (state.categories.some(function (c) { return c.id === id; })) {
      showToast('Category already exists', 'error');
      return;
    }

    state.categories.push({ id: id, name: name, color: color });
    saveCategories(true);
    renderCategories();
    updateCategoryDropdowns();
    renderManageCategoriesList();
    if (nameInp) nameInp.value = '';
    showToast('Category "' + name + '" added!');
  }

  // =========================================================================
  // WORD SETS BROWSER (32 Sets / 603 Words)
  // =========================================================================
  function wordKey(setId, word, idx) {
    return (word && word.id) || (setId + '_' + idx);
  }

  function getSetSelection(setId, words) {
    if (!state.setSelection[setId]) {
      state.setSelection[setId] = new Set((words || []).map(function (w, i) { return wordKey(setId, w, i); }));
    }
    return state.setSelection[setId];
  }

  function filteredSets() {
    var q = state.setQuery.toLowerCase().trim();
    if (!q) return state.library;
    return state.library.filter(function (cat) {
      return String(cat.label || cat.id).toLowerCase().indexOf(q) >= 0;
    });
  }

  function getSelectedSetWords(setId) {
    var cat = state.library.find(function (c) { return c.id === setId; });
    if (!cat) return [];
    var words = cat.words || [];
    var sel = getSetSelection(setId, words);
    return words.filter(function (w, i) { return sel.has(wordKey(setId, w, i)); });
  }

  function renderSetDetail(cat) {
    var words = cat.words || [];
    var selection = getSetSelection(cat.id, words);
    var selectedCount = Array.from(selection).filter(function (k) {
      return words.some(function (w, i) { return wordKey(cat.id, w, i) === k; });
    }).length;

    var chips = words.map(function (w, i) {
      var key = wordKey(cat.id, w, i);
      var sel = selection.has(key) ? 'selected' : '';
      var pron = w.pronunciation ? '<span class="chip-pron">' + esc(w.pronunciation) + '</span>' : '';
      var titleAttr = w.definition ? ' title="' + esc(w.definition) + (w.example ? ' — ' + esc(w.example) : '') + '"' : '';
      return '<button type="button" class="word-chip ' + sel + '" data-chip="' + esc(cat.id) + '|' + esc(key) + '"' + titleAttr + '>' + esc(w.word) + ' ' + pron + '</button>';
    }).join('');

    return '<div class="set-detail">' +
      '<div class="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto pr-1">' + chips + '</div>' +
      '<div class="flex items-center justify-between gap-2 flex-wrap">' +
        '<div class="flex items-center gap-1.5">' +
          '<button type="button" class="text-[10px] font-heading font-bold uppercase tracking-wider text-blue hover:underline" data-set-all="' + esc(cat.id) + '">All</button>' +
          '<span class="text-slate-300 dark:text-slate-600">&bull;</span>' +
          '<button type="button" class="text-[10px] font-heading font-bold uppercase tracking-wider text-slate-500 hover:underline" data-set-none="' + esc(cat.id) + '">None</button>' +
          '<span class="text-[10px] font-body font-bold text-slate-500 ml-1"><span data-set-count="' + esc(cat.id) + '">' + selectedCount + '</span>/' + words.length + ' selected</span>' +
        '</div>' +
        '<div class="flex gap-1.5">' +
          '<button type="button" class="btn-chunky inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 text-dark dark:text-white border-2 border-dark dark:border-slate-500 shadow-hard-sm font-heading text-[10px] font-bold uppercase tracking-wider" data-set-copy="' + esc(cat.id) + '">' +
            '<i data-lucide="copy" class="w-3 h-3"></i> Copy' +
          '</button>' +
          '<button type="button" class="btn-chunky inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg dict-solid-green border-2 border-dark dark:border-slate-500 shadow-hard-sm font-heading text-[10px] font-bold uppercase tracking-wider" data-set-add="' + esc(cat.id) + '">' +
            '<i data-lucide="plus" class="w-3 h-3"></i> Add' +
          '</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function renderSetList() {
    var list = $('setList');
    var badge = $('setCountBadge');
    if (!list) return;
    var sets = filteredSets();
    if (badge) badge.textContent = sets.length + '/' + state.library.length;
    var prevScroll = list.scrollTop;

    if (!sets.length) {
      list.innerHTML = '<p class="text-sm text-slate-400 dark:text-slate-500 italic text-center py-4 font-body">No word sets match.</p>';
      return;
    }

    list.innerHTML = sets.map(function (cat) {
      var isOpen = state.expandedSet === cat.id;
      return '<div class="set-row ' + (isOpen ? 'open' : '') + '" data-set="' + esc(cat.id) + '">' +
        '<button type="button" class="set-row-head" data-set-toggle="' + esc(cat.id) + '" aria-expanded="' + isOpen + '">' +
          '<i data-lucide="chevron-down" class="set-row-chevron w-4 h-4 text-slate-400"></i>' +
          '<span class="font-heading text-sm font-bold text-dark dark:text-white truncate flex-1">' + esc(cat.label || cat.id) + '</span>' +
          '<span class="text-[10px] font-body font-extrabold px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex-shrink-0">' + (cat.words || []).length + '</span>' +
        '</button>' +
        (isOpen ? renderSetDetail(cat) : '') +
      '</div>';
    }).join('');

    list.scrollTop = prevScroll;
    refreshIcons(list);
  }

  function selectAllInSet(setId, selectAll) {
    var cat = state.library.find(function (c) { return c.id === setId; });
    if (!cat) return;
    var sel = getSetSelection(setId, cat.words || []);
    if (selectAll) {
      (cat.words || []).forEach(function (w, i) { sel.add(wordKey(setId, w, i)); });
    } else {
      sel.clear();
    }
    renderSetList();
  }

  function addSetWords(setId) {
    var cat = state.library.find(function (c) { return c.id === setId; });
    if (!cat) return;
    var selected = getSelectedSetWords(setId);
    if (!selected.length) {
      showToast('No words selected', 'error');
      return;
    }
    var existingSet = new Set(state.savedWords.map(function (w) { return String(w.word || '').toLowerCase(); }));
    var uniqueWords = selected
      .map(function (w) { return D().normalizeWord(Object.assign({}, w, { category: setId })); })
      .filter(function (w) { return w.word && !existingSet.has(w.word.toLowerCase()); });

    if (!uniqueWords.length) {
      showToast('Selected words are already in your bank!', 'error');
      return;
    }

    ensureCategoryForSet(setId);
    state.savedWords = uniqueWords.concat(state.savedWords);
    saveWords(false);
    saveCategories(true);
    renderCategories();
    updateCategoryDropdowns();
    renderGrid();
    showToast('Added ' + uniqueWords.length + ' word(s) to bank!');
  }

  // =========================================================================
  // WORD BANK GRID & BULK MANAGEMENT
  // =========================================================================
  function getFilteredWords() {
    var query = state.localQuery.toLowerCase().trim();
    var filtered = state.savedWords.filter(function (w) {
      var matchCat = state.currentFilter === 'all' || w.category === state.currentFilter;
      var matchSearch = !query ||
        String(w.word || '').toLowerCase().indexOf(query) >= 0 ||
        String(w.definition || '').toLowerCase().indexOf(query) >= 0 ||
        String(w.partOfSpeech || '').toLowerCase().indexOf(query) >= 0;
      return matchCat && matchSearch;
    });

    var sorted = filtered.slice();
    if (state.sortMode === 'az') {
      sorted.sort(function (a, b) { return String(a.word || '').localeCompare(String(b.word || '')); });
    } else if (state.sortMode === 'category') {
      sorted.sort(function (a, b) {
        return categoryName(a.category).toLowerCase().localeCompare(categoryName(b.category).toLowerCase()) ||
          String(a.word || '').localeCompare(String(b.word || ''));
      });
    }
    return sorted;
  }

  function updateBulkUI() {
    var bar = $('bulkActionBar');
    var btn = $('btnBulkMode');
    var cnt = $('bulkSelectedCount');
    if (bar) bar.classList.toggle('is-hidden', !state.bulkMode);
    if (btn) {
      btn.classList.toggle('dict-solid-blue', state.bulkMode);
      btn.setAttribute('aria-pressed', state.bulkMode ? 'true' : 'false');
    }
    if (cnt) cnt.textContent = String(state.selectedWordIds.size);
  }

  function toggleBulkMode() {
    state.bulkMode = !state.bulkMode;
    if (!state.bulkMode) state.selectedWordIds.clear();
    updateBulkUI();
    renderGrid();
  }

  function pruneBulkSelection() {
    if (!state.selectedWordIds.size) return;
    var visibleIds = new Set(getFilteredWords().map(function (w) { return String(w.id); }));
    Array.from(state.selectedWordIds).forEach(function (id) {
      if (!visibleIds.has(id)) state.selectedWordIds.delete(id);
    });
  }

  function bulkMoveSelected(targetCatId) {
    if (!state.selectedWordIds.size || !targetCatId) return;
    var count = 0;
    state.savedWords.forEach(function (w) {
      if (state.selectedWordIds.has(String(w.id))) {
        w.category = targetCatId;
        count++;
      }
    });
    state.selectedWordIds.clear();
    saveWords(true);
    updateBulkUI();
    renderCategories();
    renderGrid();
    showToast('Moved ' + count + ' word(s) to ' + categoryName(targetCatId));
  }

  function bulkDeleteSelected() {
    if (!state.selectedWordIds.size) return;
    var n = state.selectedWordIds.size;
    openConfirm(
      'Delete ' + n + ' Selected Word(s)?',
      'Remove ' + n + ' word(s) from your bank? This cannot be undone.',
      function () {
        state.savedWords = state.savedWords.filter(function (w) {
          return !state.selectedWordIds.has(String(w.id));
        });
        state.selectedWordIds.clear();
        saveWords(true);
        updateBulkUI();
        renderCategories();
        renderGrid();
        showToast('Removed ' + n + ' word(s)');
      }
    );
  }

  function renderGrid() {
    var grid = $('wordsGrid');
    var empty = $('emptyState');
    var countEl = $('wordCount');
    if (!grid || !empty) return;
    if (countEl) countEl.textContent = String(state.savedWords.length);

    var filtered = getFilteredWords();

    if (!filtered.length) {
      var emptyTitle = $('emptyStateTitle');
      var emptyDesc = $('emptyStateDesc');
      if (state.savedWords.length === 0) {
        if (emptyTitle) emptyTitle.textContent = 'Your bank is empty';
        if (emptyDesc) emptyDesc.textContent = 'Pick a word set on the left, look up a word, or click + Custom Word!';
      } else {
        if (emptyTitle) emptyTitle.textContent = 'No matching words';
        if (emptyDesc) emptyDesc.textContent = 'Try a different search term or switch categories.';
      }
      grid.classList.add('is-hidden');
      empty.classList.remove('is-hidden');
      updateBulkUI();
      return;
    }

    grid.classList.remove('is-hidden');
    empty.classList.add('is-hidden');

    grid.innerHTML = filtered.map(function (word, idx) {
      var catObj = state.categories.find(function (c) { return c.id === word.category; });
      var badgeCls = catObj ? catObj.color : 'dict-solid-dark';
      var badgeName = esc(categoryName(word.category)).toUpperCase();
      var isSelected = state.selectedWordIds.has(String(word.id));

      return '<article class="word-card relative group bg-white dark:bg-slate-800 p-4 rounded-2xl border-2 border-dark dark:border-slate-600 shadow-md flex flex-col justify-between h-full ' +
        (state.bulkMode ? 'is-bulk-mode ' : '') + (isSelected ? 'is-bulk-selected' : '') + '" data-card-id="' + esc(String(word.id)) + '">' +
        '<div class="card-hover-actions absolute top-2.5 right-2.5 flex items-center gap-1 z-10">' +
          (state.bulkMode
            ? '<button type="button" data-bulk-toggle="' + esc(String(word.id)) + '" class="px-2 py-1 rounded-lg border-2 border-dark dark:border-slate-500 text-[10px] font-heading font-bold uppercase ' + (isSelected ? 'dict-solid-blue' : 'bg-white dark:bg-slate-900 text-dark dark:text-white') + '">' + (isSelected ? 'Picked' : 'Pick') + '</button>'
            : '<button type="button" data-spotlight-idx="' + idx + '" class="p-1.5 hover:bg-blue/15 rounded-lg text-blue" aria-label="Spotlight ' + esc(word.word) + '" title="Spotlight card"><i data-lucide="monitor" class="w-3.5 h-3.5"></i></button>' +
              '<button type="button" data-edit="' + esc(String(word.id)) + '" class="p-1.5 hover:bg-orange/15 rounded-lg text-orange" aria-label="Edit ' + esc(word.word) + '" title="Edit word"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>' +
              '<button type="button" data-delete="' + esc(String(word.id)) + '" class="p-1.5 hover:bg-pink/15 rounded-lg text-pink" aria-label="Delete ' + esc(word.word) + '" title="Delete word"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>') +
        '</div>' +
        '<div>' +
          '<div class="flex flex-wrap items-center gap-1 mb-1.5 pr-16">' +
            '<span class="inline-block px-2 py-0.5 text-[9px] font-heading font-bold rounded border border-dark dark:border-slate-500 ' + esc(badgeCls) + '">' + badgeName + '</span>' +
            (word.partOfSpeech ? '<span class="pos-badge">' + esc(word.partOfSpeech) + '</span>' : '') +
          '</div>' +
          '<div class="flex items-baseline gap-2 mb-1 flex-wrap">' +
            '<h3 class="font-heading text-xl font-bold text-dark dark:text-white">' + esc(word.word) + '</h3>' +
            (word.pronunciation ? '<span class="text-slate-500 dark:text-slate-400 font-body italic text-xs">' + esc(word.pronunciation) + '</span>' : '') +
          '</div>' +
          '<p class="text-dark dark:text-slate-200 font-body text-xs leading-relaxed def-clamp">' + esc(word.definition) + '</p>' +
          (word.example ? '<p class="text-slate-500 dark:text-slate-400 font-body italic text-[11px] mt-1.5 def-clamp">"' + esc(word.example) + '"</p>' : '') +
        '</div>' +
        '<div class="flex gap-1.5 mt-3 pt-2.5 border-t-2 border-slate-100 dark:border-slate-700">' +
          '<button type="button" data-play="' + esc(String(word.id)) + '" class="btn-chunky flex-1 inline-flex items-center justify-center gap-1 dict-solid-orange py-1.5 rounded-lg border-2 border-dark dark:border-slate-500 shadow-sm font-heading font-bold text-[10px] uppercase tracking-wider">' +
            '<i data-lucide="volume-2" class="w-3.5 h-3.5"></i><span>Listen</span>' +
          '</button>' +
        '</div>' +
      '</article>';
    }).join('');

    updateBulkUI();
    refreshIcons(grid);
  }

  // =========================================================================
  // ONLINE + OFFLINE SUGGESTIONS & MULTI-MEANING WORD LOOKUP
  // =========================================================================
  function closeAllDropdowns() {
    clearTimeout(state.searchTimer);
    suggestSeq++;
    if (suggestController) {
      suggestController.abort();
      suggestController = null;
    }
    var list = $('suggestionList');
    var inp = $('apiSearchInput');
    if (list) list.classList.add('is-hidden');
    if (inp) inp.setAttribute('aria-expanded', 'false');
  }

  function renderSuggestions(items) {
    var list = $('suggestionList');
    var inp = $('apiSearchInput');
    if (!list || !inp) return;

    var topWords = (items || []).slice(0, 6);
    if (!topWords.length) {
      list.classList.add('is-hidden');
      inp.setAttribute('aria-expanded', 'false');
      return;
    }

    list.innerHTML = topWords.map(function (item, i) {
      var badge = item.source === 'offline'
        ? '<span class="text-[9px] font-heading font-bold uppercase px-1.5 py-0.5 rounded bg-green/20 text-green">Library</span>'
        : '<i data-lucide="arrow-up-left" class="w-4 h-4 text-slate-400"></i>';
      return '<li class="suggestion-item px-4 py-2.5 cursor-pointer font-heading text-base dark:text-white border-b border-slate-100 dark:border-slate-800 last:border-0 flex justify-between items-center ' + (i === state.suggestionIndex ? 'active' : '') + '" data-sug="' + esc(item.word) + '" role="option">' +
        '<span>' + esc(item.word) + '</span>' + badge +
      '</li>';
    }).join('');

    list.classList.remove('is-hidden');
    inp.setAttribute('aria-expanded', 'true');
    refreshIcons(list);
  }

  function handleInput() {
    var inp = $('apiSearchInput');
    var query = (inp && inp.value ? inp.value : '').trim();
    clearTimeout(state.searchTimer);
    state.suggestionIndex = -1;

    if (query.length < 2) {
      closeAllDropdowns();
      return;
    }

    // Immediate offline library suggestions first
    var offlineSugs = D().findOfflineSuggestions(state.library, query, 4);
    if (offlineSugs.length) renderSuggestions(offlineSugs);

    state.searchTimer = setTimeout(function () { fetchSuggestions(query, offlineSugs); }, 260);
  }

  async function fetchSuggestions(query, offlineSugs) {
    if (suggestController) suggestController.abort();
    suggestController = typeof global.AbortController === 'function' ? new global.AbortController() : null;
    var controller = suggestController;
    var seq = ++suggestSeq;

    try {
      var res = await global.fetch(D().SUGGEST_URL + encodeURIComponent(query), controller ? { signal: controller.signal } : {});
      if (!res.ok) return;
      var data = await res.json();
      if (seq !== suggestSeq) return;

      var seen = new Set((offlineSugs || []).map(function (s) { return s.word.toLowerCase(); }));
      var merged = (offlineSugs || []).slice();
      (data || []).forEach(function (d) {
        var w = String((d && d.word) || '').trim();
        if (w && !seen.has(w.toLowerCase())) {
          seen.add(w.toLowerCase());
          merged.push({ word: w, source: 'live' });
        }
      });
      renderSuggestions(merged);
    } catch (e) {
      if (offlineSugs && offlineSugs.length) renderSuggestions(offlineSugs);
    } finally {
      if (suggestController === controller) suggestController = null;
    }
  }

  function applyLookupMeaning(idx) {
    if (!state.lookupData || !state.lookupData.meanings.length) return;
    var safeIdx = Math.max(0, Math.min(idx, state.lookupData.meanings.length - 1));
    state.lookupMeaningIndex = safeIdx;
    var m = state.lookupData.meanings[safeIdx];

    var fallbackCat = state.categories.find(function (c) { return c.id !== 'all'; });
    var preferredCat = state.lookupData.categoryId && state.categories.some(function (c) { return c.id === state.lookupData.categoryId; })
      ? state.lookupData.categoryId
      : (fallbackCat ? fallbackCat.id : 'actions');

    state.tempApiData = D().normalizeWord({
      id: 'api_' + Date.now(),
      word: state.lookupData.word,
      pronunciation: state.lookupData.pronunciation,
      partOfSpeech: m.partOfSpeech,
      definition: m.definition,
      example: m.example,
      synonyms: m.synonyms,
      audio: state.lookupData.audio,
      category: preferredCat
    });

    $('resWord').textContent = state.tempApiData.word;
    $('resPhonetic').textContent = state.tempApiData.pronunciation || '';
    $('resDefinition').textContent = state.tempApiData.definition;
    $('resExample').textContent = state.tempApiData.example ? '"' + state.tempApiData.example + '"' : '';
    $('resExample').classList.toggle('is-hidden', !state.tempApiData.example);

    var srcBadge = $('resSourceBadge');
    if (srcBadge) {
      srcBadge.textContent = state.lookupData.source === 'offline' ? 'Offline Library' : 'Live API';
      srcBadge.className = 'text-[10px] font-heading font-bold uppercase px-2 py-0.5 rounded-full border border-dark dark:border-slate-500 ' +
        (state.lookupData.source === 'offline' ? 'dict-solid-green' : 'dict-solid-blue');
    }

    var posBadge = $('resPosBadge');
    if (posBadge) {
      posBadge.textContent = m.partOfSpeech || '';
      posBadge.classList.toggle('is-hidden', !m.partOfSpeech);
    }

    var tabsEl = $('resMeaningTabs');
    if (tabsEl) {
      if (state.lookupData.meanings.length > 1) {
        tabsEl.innerHTML = state.lookupData.meanings.map(function (entryM, i) {
          return '<button type="button" data-meaning-idx="' + i + '" class="meaning-tab ' + (i === safeIdx ? 'is-active' : '') + '">' +
            esc(entryM.partOfSpeech || ('Meaning ' + (i + 1))) +
          '</button>';
        }).join('');
        tabsEl.classList.remove('is-hidden');
      } else {
        tabsEl.innerHTML = '';
        tabsEl.classList.add('is-hidden');
      }
    }

    var synEl = $('resSynonyms');
    if (synEl) {
      if (m.synonyms && m.synonyms.length) {
        synEl.innerHTML = '<span class="text-[10px] font-heading font-bold uppercase text-slate-500 dark:text-slate-400 mr-1">Synonyms:</span>' +
          m.synonyms.map(function (s) {
            return '<button type="button" data-syn-word="' + esc(s) + '" class="syn-pill">' + esc(s) + '</button>';
          }).join('');
        synEl.classList.remove('is-hidden');
      } else {
        synEl.innerHTML = '';
        synEl.classList.add('is-hidden');
      }
    }

    var catSel = $('categorySelect');
    if (catSel && preferredCat) catSel.value = preferredCat;

    $('previewAudioLabel').textContent = state.tempApiData.audio ? 'Listen' : 'Speak';
    $('previewAudioBtn').onclick = function () { playAudio(state.tempApiData.audio, state.tempApiData.word); };
    $('apiResult').classList.remove('is-hidden');
  }

  async function fetchWord() {
    var inp = $('apiSearchInput');
    var word = (inp && inp.value ? inp.value : '').trim();
    var loader = $('loader');
    var resultArea = $('apiResult');
    if (!word) return;

    closeAllDropdowns();
    if (fetchWordController) fetchWordController.abort();
    fetchWordController = typeof global.AbortController === 'function' ? new global.AbortController() : null;
    var controller = fetchWordController;
    var seq = ++fetchWordSeq;

    if (loader) loader.classList.remove('is-hidden');
    if (resultArea) resultArea.classList.add('is-hidden');
    state.tempApiData = null;

    try {
      var res = await global.fetch(D().API_URL + encodeURIComponent(word), controller ? { signal: controller.signal } : {});
      if (!res.ok) throw new Error('Not found');
      var json = await res.json();
      if (seq !== fetchWordSeq) return;
      var parsed = D().extractApiMeanings(json);
      if (!parsed) throw new Error('Empty API result');
      if (!parsed.word) parsed.word = word.charAt(0).toUpperCase() + word.slice(1);
      state.lookupData = parsed;
      applyLookupMeaning(0);
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      if (seq !== fetchWordSeq) return;

      // Offline / Built-in Library Fallback
      var offlineHit = D().lookupOfflineWord(state.library, word);
      if (offlineHit) {
        state.lookupData = offlineHit;
        applyLookupMeaning(0);
        showToast('Found "' + offlineHit.word + '" in offline library', 'info');
      } else {
        showToast('Word not found online or in offline library', 'error');
        if (resultArea) resultArea.classList.add('is-hidden');
      }
    } finally {
      if (fetchWordController === controller) fetchWordController = null;
      if (seq === fetchWordSeq && loader) loader.classList.add('is-hidden');
    }
  }

  function saveCurrentWord() {
    if (!state.tempApiData) return;
    var catSel = $('categorySelect');
    state.tempApiData.category = (catSel && catSel.value) || state.tempApiData.category;

    var exists = state.savedWords.some(function (w) {
      return String(w.word || '').toLowerCase() === String(state.tempApiData.word || '').toLowerCase();
    });
    if (exists) {
      showToast('Word is already in your bank!', 'error');
      return;
    }

    state.savedWords.unshift(state.tempApiData);
    saveWords(true);
    renderCategories();
    renderGrid();

    $('apiResult').classList.add('is-hidden');
    $('apiSearchInput').value = '';
    state.tempApiData = null;
    state.lookupData = null;
    showToast('Word saved to bank!');
  }

  // =========================================================================
  // ADD & EDIT CUSTOM WORD MODAL
  // =========================================================================
  function openWordEditor(wordObj, asExisting) {
    updateCategoryDropdowns();
    var modal = $('wordEditorModal');
    var titleEl = $('wordEditorTitle');
    var fallbackCat = state.categories.find(function (c) { return c.id !== 'all'; });

    if (asExisting && wordObj && wordObj.id) {
      state.editingWordId = String(wordObj.id);
      state.editingWordAudio = '';
      state.editingFromLookup = false;
      if (titleEl) titleEl.textContent = 'Edit Saved Word';
    } else {
      state.editingWordId = null;
      state.editingWordAudio = (wordObj && wordObj.audio) ? String(wordObj.audio) : '';
      state.editingFromLookup = Boolean(wordObj && wordObj === state.tempApiData);
      if (titleEl) titleEl.textContent = wordObj ? 'Customize Before Saving' : 'Add Custom Word';
    }

    var src = wordObj || {};
    $('weWord').value = src.word || '';
    var posSelect = $('wePos');
    var posVal = String(src.partOfSpeech || '').trim();
    if (posSelect) {
      if (posVal && !Array.from(posSelect.options).some(function (opt) { return opt.value === posVal; })) {
        var extraOpt = document.createElement('option');
        extraOpt.value = posVal;
        extraOpt.textContent = posVal;
        posSelect.appendChild(extraOpt);
      }
      posSelect.value = posVal;
    }
    $('wePhonetic').value = src.pronunciation || '';
    $('weCategory').value = src.category && state.categories.some(function (c) { return c.id === src.category; })
      ? src.category
      : (fallbackCat ? fallbackCat.id : 'actions');
    $('weDefinition').value = src.definition || '';
    $('weExample').value = src.example || '';
    $('weSynonyms').value = Array.isArray(src.synonyms) ? src.synonyms.join(', ') : (src.synonyms || '');

    if (modal) modal.classList.add('open');
    var inp = $('weWord');
    if (inp && typeof inp.focus === 'function') inp.focus();
  }

  function closeWordEditor() {
    state.editingWordId = null;
    state.editingWordAudio = '';
    state.editingFromLookup = false;
    var modal = $('wordEditorModal');
    if (modal) modal.classList.remove('open');
  }

  function saveWordEditorForm() {
    var wordVal = $('weWord').value.trim();
    var defVal = $('weDefinition').value.trim();
    if (!wordVal) {
      showToast('Please enter a word.', 'error');
      return;
    }
    if (!defVal) {
      showToast('Please enter a definition.', 'error');
      return;
    }

    var payload = {
      word: wordVal.charAt(0).toUpperCase() + wordVal.slice(1),
      partOfSpeech: $('wePos').value,
      pronunciation: $('wePhonetic').value.trim(),
      category: $('weCategory').value || 'actions',
      definition: defVal,
      example: $('weExample').value.trim(),
      synonyms: $('weSynonyms').value
    };

    if (state.editingWordId) {
      var idx = state.savedWords.findIndex(function (w) { return String(w.id) === state.editingWordId; });
      if (idx >= 0) {
        state.savedWords[idx] = D().normalizeWord(Object.assign({}, state.savedWords[idx], payload));
        saveWords(true);
        renderCategories();
        renderGrid();
        closeWordEditor();
        showToast('Updated "' + payload.word + '"!');
        return;
      }
    }

    var duplicate = state.savedWords.some(function (w) {
      return String(w.word || '').toLowerCase() === payload.word.toLowerCase();
    });
    if (duplicate) {
      showToast('Word is already in your bank!', 'error');
      return;
    }

    var created = D().normalizeWord(Object.assign({
      id: 'custom_' + Date.now(),
      audio: state.editingWordAudio || ''
    }, payload));
    var fromLookup = state.editingFromLookup;
    state.savedWords.unshift(created);
    saveWords(true);
    renderCategories();
    renderGrid();
    closeWordEditor();
    if (fromLookup) {
      if ($('apiResult')) $('apiResult').classList.add('is-hidden');
      if ($('apiSearchInput')) $('apiSearchInput').value = '';
      state.tempApiData = null;
      state.lookupData = null;
    }
    showToast('Added "' + created.word + '" to bank!');
  }

  // =========================================================================
  // PRINT HANDOUT MODAL & EXPORTS
  // =========================================================================
  function setHandoutMode(mode) {
    state.handoutMode = mode === 'worksheet' ? 'worksheet' : 'study';
    savePrefs();
    var btnS = $('handoutModeStudyBtn');
    var btnW = $('handoutModeWorkBtn');
    if (btnS) btnS.classList.toggle('dict-solid-blue', state.handoutMode === 'study');
    if (btnW) btnW.classList.toggle('dict-solid-blue', state.handoutMode === 'worksheet');
    renderHandoutModalPreview();
  }

  function renderHandoutModalPreview() {
    var content = $('handoutContent');
    if (!content) return;
    var titleEl = $('handoutTitleInput');
    var phonEl = $('handoutShowPhonetic');
    content.innerHTML = H().renderHandoutHTML(getFilteredWords(), categoryName, {
      mode: state.handoutMode,
      title: titleEl ? titleEl.value : 'Classroom Vocabulary List',
      showPhonetic: phonEl ? phonEl.checked : true
    });
  }

  function openHandoutModal() {
    var filtered = getFilteredWords();
    if (!filtered.length) {
      showToast('No words in current view to print.', 'error');
      return;
    }
    var titleEl = $('handoutTitleInput');
    if (titleEl && (!state.handoutTitleDirty || !titleEl.value.trim())) {
      titleEl.value = state.currentFilter === 'all' ? 'Classroom Vocabulary List' : categoryName(state.currentFilter) + ' Vocabulary';
      state.handoutTitleDirty = false;
    }
    setHandoutMode(state.handoutMode);
    $('handoutModal').classList.add('open');
  }

  function closeHandoutModal() {
    $('handoutModal').classList.remove('open');
  }

  function exportData() {
    var exportObj = {
      words: state.savedWords,
      categories: state.categories.filter(function (c) { return c.id !== 'all'; })
    };
    var blob = new Blob([JSON.stringify(exportObj, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'klasskit_wordbank_' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Word bank exported!');
  }

  function exportCsv() {
    if (!state.savedWords.length) {
      showToast('Nothing to export yet', 'error');
      return;
    }
    var csv = H().buildCsv(state.savedWords, categoryName);
    var blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'klasskit_wordbank_' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('CSV exported!');
  }

  function askImportMode() {
    return new Promise(function (resolve) {
      var modal = $('importModeModal');
      var mergeBtn = $('importMergeBtn');
      var replaceBtn = $('importReplaceBtn');
      var cancelBtn = $('importCancelBtn');
      var closeBtn = $('importModalClose');
      var settled = false;

      function finish(choice) {
        if (settled) return;
        settled = true;
        modal.classList.remove('open');
        mergeBtn.removeEventListener('click', onMerge);
        replaceBtn.removeEventListener('click', onReplace);
        cancelBtn.removeEventListener('click', onCancel);
        closeBtn.removeEventListener('click', onCancel);
        modal.removeEventListener('click', onBackdrop);
        resolve(choice);
      }
      function onMerge() { finish('merge'); }
      function onReplace() { finish('replace'); }
      function onCancel() { finish('cancel'); }
      function onBackdrop(e) { if (e.target === modal) finish('cancel'); }

      mergeBtn.addEventListener('click', onMerge);
      replaceBtn.addEventListener('click', onReplace);
      cancelBtn.addEventListener('click', onCancel);
      closeBtn.addEventListener('click', onCancel);
      modal.addEventListener('click', onBackdrop);
      modal.classList.add('open');
      refreshIcons(modal);
    });
  }

  function applyImportedData(jsonText, mode) {
    var parsed = H().parseImportPayload(jsonText);
    var newWords = parsed.words;
    var newCats = parsed.categories;

    if (mode === 'replace') {
      state.savedWords = newWords.map(D().normalizeWord);
      state.selectedWordIds.clear();
      if (newCats.length) {
        state.categories = newCats.map(D().normalizeCategory).filter(function (c) { return c.id && c.id !== 'all'; });
      }
      state.currentFilter = 'all';
      ensureValidCategories();
    } else {
      if (newCats.length) {
        var catIds = new Set(state.categories.map(function (c) { return c.id; }));
        newCats.forEach(function (rc) {
          var norm = D().normalizeCategory(rc);
          if (norm.id && norm.id !== 'all' && !catIds.has(norm.id)) {
            catIds.add(norm.id);
            state.categories.push(norm);
          }
        });
      }
      ensureValidCategories();
      if (newWords.length) {
        var seenWords = new Set(state.savedWords.map(function (w) { return String(w.word || '').toLowerCase(); }));
        var added = [];
        newWords.forEach(function (rw) {
          var nw = D().normalizeWord(rw);
          var key = String(nw.word || '').toLowerCase();
          if (key && !seenWords.has(key)) {
            seenWords.add(key);
            added.push(nw);
          }
        });
        state.savedWords = added.concat(state.savedWords);
      }
    }

    state.savedWords.forEach(function (w) {
      if (w.category && w.category !== 'all') ensureCategoryForSet(w.category);
    });

    saveWords(false);
    saveCategories(true);
    renderCategories();
    updateCategoryDropdowns();
    renderGrid();
  }

  function importData(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = async function (e) {
      try {
        H().parseImportPayload(e.target.result);
        var mode = await askImportMode();
        if (mode === 'cancel') return;
        applyImportedData(e.target.result, mode);
        showToast('Word bank updated!');
      } catch (err) {
        showToast('Error reading file', 'error');
      } finally {
        if ($('fileInput')) $('fileInput').value = '';
      }
    };
    reader.onerror = function () {
      showToast('Error reading file', 'error');
      if ($('fileInput')) $('fileInput').value = '';
    };
    reader.readAsText(file);
  }

  // =========================================================================
  // NATIVE CONFIRMATION MODAL, DELETE & SHUFFLE
  // =========================================================================
  function openConfirm(title, message, onOk) {
    $('confirmTitle').textContent = title;
    $('confirmMessage').textContent = message;
    state.confirmCallback = onOk;
    $('confirmModal').classList.add('open');
    refreshIcons($('confirmModal'));
  }

  function closeConfirm() {
    $('confirmModal').classList.remove('open');
    state.confirmCallback = null;
  }

  function executeConfirm() {
    var cb = state.confirmCallback;
    closeConfirm();
    if (typeof cb === 'function') cb();
  }

  function deleteWord(id) {
    var word = state.savedWords.find(function (w) { return String(w.id) === String(id); });
    openConfirm(
      'Delete Word?',
      'Remove "' + (word ? word.word : 'this word') + '" from your bank?',
      function () {
        state.savedWords = state.savedWords.filter(function (w) { return String(w.id) !== String(id); });
        state.selectedWordIds.delete(String(id));
        saveWords(true);
        renderCategories();
        renderGrid();
        showToast('Word removed');
      }
    );
  }

  function clearAllData() {
    openConfirm(
      'Clear All Data?',
      'Delete ALL saved words from your bank? This cannot be undone.',
      function () {
        state.savedWords = [];
        state.selectedWordIds.clear();
        saveWords(true);
        renderCategories();
        renderGrid();
        showToast('All words cleared', 'error');
      }
    );
  }

  function shuffleWords() {
    if (state.savedWords.length < 2) {
      showToast('Add at least 2 words to shuffle', 'error');
      return;
    }
    for (var i = state.savedWords.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = state.savedWords[i];
      state.savedWords[i] = state.savedWords[j];
      state.savedWords[j] = tmp;
    }
    state.sortMode = 'newest';
    if ($('sortSelect')) $('sortSelect').value = 'newest';
    saveWords(true);
    renderGrid();
    showToast('Words shuffled!');
  }

  function launchSpotlightAt(idx) {
    var words = getFilteredWords();
    if (!words.length) {
      showToast('No words in current view to present.', 'error');
      return;
    }
    P().open(words, typeof idx === 'number' ? idx : 0, categoryName, playAudio);
  }

  // =========================================================================
  // EVENT BINDING
  // =========================================================================
  function bindEvents() {
    $('themeToggle').addEventListener('click', toggleTheme);
    $('btnCustomWord').addEventListener('click', function () { openWordEditor(null, false); });
    $('btnImport').addEventListener('click', function () { $('fileInput').click(); });
    $('fileInput').addEventListener('change', function (e) { importData(e.target.files[0]); });
    $('btnExport').addEventListener('click', exportData);
    $('btnClear').addEventListener('click', clearAllData);

    // Lookup Events
    $('searchBtn').addEventListener('click', fetchWord);
    $('saveWordBtn').addEventListener('click', saveCurrentWord);
    $('editLookupBtn').addEventListener('click', function () {
      if (state.tempApiData) openWordEditor(state.tempApiData, false);
    });

    $('resMeaningTabs').addEventListener('click', function (e) {
      var tab = e.target.closest('[data-meaning-idx]');
      if (tab) applyLookupMeaning(parseInt(tab.getAttribute('data-meaning-idx'), 10) || 0);
    });

    $('resSynonyms').addEventListener('click', function (e) {
      var synBtn = e.target.closest('[data-syn-word]');
      if (!synBtn) return;
      $('apiSearchInput').value = synBtn.getAttribute('data-syn-word');
      fetchWord();
    });

    var sugList = $('suggestionList');
    if (sugList) {
      sugList.addEventListener('mousedown', function (e) {
        var li = e.target.closest('.suggestion-item');
        if (!li) return;
        e.preventDefault();
        $('apiSearchInput').value = li.dataset.sug;
        closeAllDropdowns();
        fetchWord();
      });
    }

    var apiInput = $('apiSearchInput');
    apiInput.addEventListener('input', handleInput);
    apiInput.addEventListener('focus', function () {
      if (apiInput.value.trim().length >= 2) handleInput();
    });
    apiInput.addEventListener('keydown', function (e) {
      var list = $('suggestionList');
      var items = list.querySelectorAll('.suggestion-item');
      if (e.key === 'ArrowDown' && items.length) {
        e.preventDefault();
        state.suggestionIndex = (state.suggestionIndex + 1) % items.length;
        items.forEach(function (el, i) { el.classList.toggle('active', i === state.suggestionIndex); });
      } else if (e.key === 'ArrowUp' && items.length) {
        e.preventDefault();
        state.suggestionIndex = (state.suggestionIndex - 1 + items.length) % items.length;
        items.forEach(function (el, i) { el.classList.toggle('active', i === state.suggestionIndex); });
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (state.suggestionIndex >= 0 && items[state.suggestionIndex]) {
          $('apiSearchInput').value = items[state.suggestionIndex].dataset.sug;
          closeAllDropdowns();
          fetchWord();
        } else {
          closeAllDropdowns();
          fetchWord();
        }
      } else if (e.key === 'Escape') {
        closeAllDropdowns();
      }
    });

    // Word Sets Delegated Events
    $('setSearch').addEventListener('input', function (e) {
      state.setQuery = e.target.value;
      renderSetList();
    });
    $('setList').addEventListener('click', function (e) {
      var toggleBtn = e.target.closest('[data-set-toggle]');
      if (toggleBtn) {
        var sid = toggleBtn.dataset.setToggle;
        state.expandedSet = state.expandedSet === sid ? null : sid;
        renderSetList();
        return;
      }
      var chip = e.target.closest('[data-chip]');
      if (chip) {
        var parts = chip.dataset.chip.split('|');
        var sel = state.setSelection[parts[0]];
        if (!sel) return;
        if (sel.has(parts[1])) sel.delete(parts[1]);
        else sel.add(parts[1]);
        chip.classList.toggle('selected', sel.has(parts[1]));
        var countEl = Array.from($('setList').querySelectorAll('[data-set-count]')).find(function (el) {
          return el.getAttribute('data-set-count') === parts[0];
        });
        if (countEl) countEl.textContent = String(sel.size);
        return;
      }
      var allBtn = e.target.closest('[data-set-all]');
      if (allBtn) { selectAllInSet(allBtn.dataset.setAll, true); return; }
      var noneBtn = e.target.closest('[data-set-none]');
      if (noneBtn) { selectAllInSet(noneBtn.dataset.setNone, false); return; }
      var copyBtn = e.target.closest('[data-set-copy]');
      if (copyBtn) {
        var ws = getSelectedSetWords(copyBtn.dataset.setCopy);
        if (!ws.length) { showToast('No words selected', 'error'); return; }
        copyText(ws.map(function (w) { return w.word; }).join(', '), 'Copied ' + ws.length + ' words!');
        return;
      }
      var addBtn = e.target.closest('[data-set-add]');
      if (addBtn) addSetWords(addBtn.dataset.setAdd);
    });

    // Right Bank Toolbar & Delegated Card Actions
    $('btnSpotlight').addEventListener('click', function () { launchSpotlightAt(0); });
    $('btnPrintHandout').addEventListener('click', openHandoutModal);
    $('btnCopyList').addEventListener('click', function () {
      var words = getFilteredWords();
      if (!words.length) { showToast('No words to copy', 'error'); return; }
      copyText(words.map(function (w) { return w.word; }).join(', '), 'Copied ' + words.length + ' words!');
    });
    $('btnExportCsv').addEventListener('click', exportCsv);
    $('btnShuffle').addEventListener('click', shuffleWords);
    $('btnBulkMode').addEventListener('click', toggleBulkMode);
    $('btnAddCategory').addEventListener('click', openCategoryModal);

    $('localSearch').addEventListener('input', function (e) {
      state.localQuery = e.target.value;
      pruneBulkSelection();
      renderGrid();
    });
    $('sortSelect').addEventListener('change', function (e) {
      state.sortMode = e.target.value;
      savePrefs();
      renderGrid();
    });

    // Bulk Bar Events
    $('btnBulkSelectAll').addEventListener('click', function () {
      getFilteredWords().forEach(function (w) { state.selectedWordIds.add(String(w.id)); });
      renderGrid();
    });
    $('btnBulkClearSel').addEventListener('click', function () {
      state.selectedWordIds.clear();
      renderGrid();
    });
    $('btnBulkMove').addEventListener('click', function () {
      bulkMoveSelected($('bulkMoveSelect').value);
    });
    $('btnBulkCopy').addEventListener('click', function () {
      var picked = state.savedWords.filter(function (w) { return state.selectedWordIds.has(String(w.id)); });
      if (!picked.length) return;
      copyText(picked.map(function (w) { return w.word; }).join(', '), 'Copied ' + picked.length + ' selected words!');
    });
    $('btnBulkDelete').addEventListener('click', bulkDeleteSelected);

    $('wordsGrid').addEventListener('click', function (e) {
      var playBtn = e.target.closest('[data-play]');
      if (playBtn) {
        var foundPlay = state.savedWords.find(function (w) { return String(w.id) === playBtn.dataset.play; });
        if (foundPlay) playAudio(foundPlay.audio, foundPlay.word);
        return;
      }
      var spotBtn = e.target.closest('[data-spotlight-idx]');
      if (spotBtn) {
        launchSpotlightAt(parseInt(spotBtn.dataset.spotlightIdx, 10) || 0);
        return;
      }
      var editBtn = e.target.closest('[data-edit]');
      if (editBtn) {
        var foundEdit = state.savedWords.find(function (w) { return String(w.id) === editBtn.dataset.edit; });
        if (foundEdit) openWordEditor(foundEdit, true);
        return;
      }
      var delBtn = e.target.closest('[data-delete]');
      if (delBtn) {
        deleteWord(delBtn.dataset.delete);
        return;
      }
      var bulkBtn = e.target.closest('[data-bulk-toggle]');
      var cardEl = e.target.closest('.word-card');
      if (bulkBtn || (state.bulkMode && cardEl)) {
        var cid = bulkBtn ? bulkBtn.dataset.bulkToggle : cardEl.getAttribute('data-card-id');
        if (!cid) return;
        if (state.selectedWordIds.has(cid)) state.selectedWordIds.delete(cid);
        else state.selectedWordIds.add(cid);
        renderGrid();
      }
    });

    // Category Modal
    $('catModalClose').addEventListener('click', closeCategoryModal);
    $('addCategoryBtn').addEventListener('click', addNewCategory);
    $('newCatName').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') addNewCategory();
    });
    $('colorPicker').addEventListener('click', function (e) {
      var btn = e.target.closest('.color-btn');
      if (!btn) return;
      $('newCatColor').value = btn.dataset.color;
      $('colorPicker').querySelectorAll('.color-btn').forEach(function (b) {
        b.classList.remove('ring-2', 'ring-offset-2', 'ring-dark', 'dark:ring-slate-200', 'dark:ring-offset-slate-900');
      });
      btn.classList.add('ring-2', 'ring-offset-2', 'ring-dark', 'dark:ring-slate-200', 'dark:ring-offset-slate-900');
    });
    $('manageCategoriesList').addEventListener('click', function (e) {
      var saveBtn = e.target.closest('[data-cat-save]');
      if (saveBtn) {
        var cid = saveBtn.dataset.catSave;
        var inp = Array.from($('manageCategoriesList').querySelectorAll('[data-cat-rename-input]')).find(function (el) {
          return el.getAttribute('data-cat-rename-input') === cid;
        });
        if (inp) renameCategory(cid, inp.value);
        return;
      }
      var delBtn = e.target.closest('[data-cat-del]');
      if (delBtn) {
        var delId = delBtn.dataset.catDel;
        openConfirm(
          'Delete Category "' + categoryName(delId) + '"?',
          'Any words in this category will be safely moved to another category.',
          function () { deleteCategory(delId); }
        );
      }
    });
    $('categoryModal').addEventListener('click', function (e) {
      if (e.target === $('categoryModal')) closeCategoryModal();
    });

    // Word Editor Modal
    $('wordEditorClose').addEventListener('click', closeWordEditor);
    $('wordEditorCancelBtn').addEventListener('click', closeWordEditor);
    $('wordEditorSaveBtn').addEventListener('click', saveWordEditorForm);
    $('wordEditorModal').addEventListener('click', function (e) {
      if (e.target === $('wordEditorModal')) closeWordEditor();
    });

    // Handout Modal
    $('handoutModeStudyBtn').addEventListener('click', function () { setHandoutMode('study'); });
    $('handoutModeWorkBtn').addEventListener('click', function () { setHandoutMode('worksheet'); });
    $('handoutTitleInput').addEventListener('input', function (e) {
      state.handoutTitleDirty = Boolean(e.target.value.trim());
      renderHandoutModalPreview();
    });
    $('handoutShowPhonetic').addEventListener('change', renderHandoutModalPreview);
    $('handoutPrintTriggerBtn').addEventListener('click', function () { global.print(); });
    $('handoutCloseBtn').addEventListener('click', closeHandoutModal);
    $('handoutModal').addEventListener('click', function (e) {
      if (e.target === $('handoutModal')) closeHandoutModal();
    });

    // Presenter Modal Controls
    $('presenterCloseBtn').addEventListener('click', function () { P().close(); });
    $('presenterQuizBtn').addEventListener('click', function () { P().toggleQuizMode(); });
    $('presenterShuffleBtn').addEventListener('click', function () { P().shuffle(); });
    $('presenterAudioBtn').addEventListener('click', function () { P().speakCurrent(); });
    $('presenterRevealBtn').addEventListener('click', function () { P().toggleReveal(); });
    $('presenterPrevBtn').addEventListener('click', function () { P().prev(); });
    $('presenterNextBtn').addEventListener('click', function () { P().next(); });

    // Confirm Modal
    $('confirmCloseBtn').addEventListener('click', closeConfirm);
    $('confirmCancelBtn').addEventListener('click', closeConfirm);
    $('confirmOkBtn').addEventListener('click', executeConfirm);
    $('confirmModal').addEventListener('click', function (e) {
      if (e.target === $('confirmModal')) closeConfirm();
    });

    // Global Click & Keyboard Shortcuts
    document.addEventListener('click', function (e) {
      if (e.target && typeof e.target.closest === 'function' &&
          !e.target.closest('#apiSearchInput') && !e.target.closest('#suggestionList')) {
        closeAllDropdowns();
      }
    });

    document.addEventListener('keydown', function (e) {
      if (P() && P().isOpen()) {
        if (e.key === 'Escape') {
          e.preventDefault();
          P().close();
        } else if (e.code === 'Space' || e.key === ' ') {
          e.preventDefault();
          P().toggleReveal();
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          P().next();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          P().prev();
        } else if (e.key === 's' || e.key === 'S') {
          e.preventDefault();
          P().speakCurrent();
        }
        return;
      }

      if (e.key === 'Escape') {
        closeCategoryModal();
        closeWordEditor();
        closeHandoutModal();
        closeConfirm();
      }
    });

    global.addEventListener('klasskit:theme-change', updateThemeIcon);
    global.addEventListener('storage', function (e) {
      if (e.key === D().LS_THEME || e.key === 'theme_hub') updateThemeIcon();
    });
  }

  // =========================================================================
  // BOOT
  // =========================================================================
  async function fetchLibrary() {
    try {
      var res = await global.fetch(D().WORDS_FILE);
      if (!res.ok) throw new Error('Failed to load words.json');
      var data = await res.json();
      state.library = Array.isArray(data.library) ? data.library : D().FALLBACK_LIBRARY;
    } catch (err) {
      state.library = D().FALLBACK_LIBRARY;
    }
  }

  async function init() {
    if (typeof global.requireAuth === 'function') {
      var user = await global.requireAuth();
      if (!user) return;
    }

    loadPrefs();
    updateThemeIcon();

    var loadedFromCloud = false;
    if (typeof global.loadProgress === 'function') {
      try {
        var cloudData = await global.loadProgress(D().CLOUD_KEY);
        if (cloudData) {
          if (Array.isArray(cloudData.savedWords)) {
            state.savedWords = cloudData.savedWords.map(D().normalizeWord);
          }
          if (Array.isArray(cloudData.categories)) {
            state.categories = cloudData.categories.map(D().normalizeCategory);
          }
          loadedFromCloud = true;
          updateSyncBadge('Synced', 'dict-solid-green');
        }
      } catch (e) {
        updateSyncBadge('Local Ready', 'dict-solid-blue');
      }
    }

    if (!loadedFromCloud) {
      try {
        var storedWords = localStorage.getItem(D().LS_WORDS);
        state.savedWords = storedWords ? JSON.parse(storedWords).map(D().normalizeWord) : [];
      } catch (e) {
        state.savedWords = [];
      }
      try {
        var storedCats = localStorage.getItem(D().LS_CATS);
        var parsedCats = storedCats ? JSON.parse(storedCats) : null;
        state.categories = Array.isArray(parsedCats) ? parsedCats.map(D().normalizeCategory) : D().DEFAULT_CATEGORIES.slice();
      } catch (e) {
        state.categories = D().DEFAULT_CATEGORIES.slice();
      }
      updateSyncBadge('Local Ready', 'dict-solid-blue');
    }

    ensureValidCategories();
    await fetchLibrary();
    bindEvents();
    if ($('sortSelect')) $('sortSelect').value = state.sortMode;
    renderCategories();
    updateCategoryDropdowns();
    renderSetList();
    renderGrid();
    refreshIcons(document);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  global.DictApp = {
    toggleTheme: toggleTheme,
    fetchWord: fetchWord,
    saveCurrentWord: saveCurrentWord,
    openWordEditor: openWordEditor,
    saveWordEditorForm: saveWordEditorForm,
    addNewCategory: addNewCategory,
    renameCategory: renameCategory,
    deleteCategory: deleteCategory,
    toggleBulkMode: toggleBulkMode,
    bulkMoveSelected: bulkMoveSelected,
    bulkDeleteSelected: bulkDeleteSelected,
    applyImportedData: applyImportedData,
    launchSpotlightAt: launchSpotlightAt,
    openHandoutModal: openHandoutModal,
    setHandoutMode: setHandoutMode,
    getState: function () { return state; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
