/**
 * KlassKit Teacher Library — Reader & Shelf Controller
 */
(function () {
    'use strict';

    const U = window.KlassKitLibraryUtils;
    const THEME_KEY = 'theme_library';
    const READER_STORAGE_KEY = 'kk_library_reader_v1';
    const FONT_SCALE_MIN = 0.85;
    const FONT_SCALE_MAX = 1.4;
    const FONT_SCALE_STEP = 0.1;

    // --- DOM References ---
    const els = {
        grid: document.getElementById('bookGrid'),
        searchInput: document.getElementById('searchInput'),
        clearSearchBtn: document.getElementById('clearSearchBtn'),
        sortSelect: document.getElementById('sortSelect'),
        viewGridBtn: document.getElementById('viewGridBtn'),
        viewListBtn: document.getElementById('viewListBtn'),
        categoryFilters: document.getElementById('categoryFilters'),
        resultsCountText: document.getElementById('resultsCountText'),
        libraryCountBadge: document.getElementById('libraryCountBadge'),
        shelfSummaryBadge: document.getElementById('shelfSummaryBadge'),
        emptyState: document.getElementById('emptyState'),
        emptyStateHint: document.getElementById('emptyStateHint'),
        resetFiltersBtn: document.getElementById('resetFiltersBtn'),
        continueNavBtn: document.getElementById('continueNavBtn'),
        continueBanner: document.getElementById('continueBanner'),
        continueIconWrap: document.getElementById('continueIconWrap'),
        continueTitle: document.getElementById('continueTitle'),
        continueMeta: document.getElementById('continueMeta'),
        continueBannerBtn: document.getElementById('continueBannerBtn'),
        themeToggleBtn: document.getElementById('themeToggleBtn'),

        // Reader modal
        modal: document.getElementById('readerModal'),
        readerShell: document.getElementById('readerShell'),
        readerCoverDot: document.getElementById('readerCoverDot'),
        readerTitle: document.getElementById('readerTitle'),
        readerAuthor: document.getElementById('readerAuthor'),
        chapterProgress: document.getElementById('chapterProgress'),
        readerBookmarkBtn: document.getElementById('readerBookmarkBtn'),
        readerSettingsBtn: document.getElementById('readerSettingsBtn'),
        readerSettingsPopover: document.getElementById('readerSettingsPopover'),
        resetReadingPrefsBtn: document.getElementById('resetReadingPrefsBtn'),
        fontSizeLabel: document.getElementById('fontSizeLabel'),
        fontSmallerBtn: document.getElementById('fontSmallerBtn'),
        fontLargerBtn: document.getElementById('fontLargerBtn'),
        readerFocusBtn: document.getElementById('readerFocusBtn'),
        readerCopyBtn: document.getElementById('readerCopyBtn'),
        readerPrintBtn: document.getElementById('readerPrintBtn'),
        readerCloseBtn: document.getElementById('readerCloseBtn'),
        readerBackBtn: document.getElementById('readerBackBtn'),
        readerScrollProgress: document.getElementById('readerScrollProgress'),
        mobileChapterSelect: document.getElementById('mobileChapterSelect'),
        tocReadSummary: document.getElementById('tocReadSummary'),
        tocProgressFill: document.getElementById('tocProgressFill'),
        tocFilterWrap: document.getElementById('tocFilterWrap'),
        tocFilterInput: document.getElementById('tocFilterInput'),
        desktopChapterList: document.getElementById('desktopChapterList'),
        resetBookProgressBtn: document.getElementById('resetBookProgressBtn'),
        readingPane: document.getElementById('readingPane'),
        readingInner: document.getElementById('readingInner'),
        paneChapterNumber: document.getElementById('paneChapterNumber'),
        paneReadTime: document.getElementById('paneReadTime'),
        markChapterReadBtn: document.getElementById('markChapterReadBtn'),
        markChapterReadLabel: document.getElementById('markChapterReadLabel'),
        paneChapterTitle: document.getElementById('paneChapterTitle'),
        paneContent: document.getElementById('paneContent'),
        btnPrev: document.getElementById('btnPrev'),
        btnNext: document.getElementById('btnNext'),
        btnNextLabel: document.getElementById('btnNextLabel'),
        btnNextIcon: document.getElementById('btnNextIcon'),
        btnMarkAndNext: document.getElementById('btnMarkAndNext'),

        // Quick search palette
        openPaletteBtn: document.getElementById('openPaletteBtn'),
        paletteModal: document.getElementById('searchPaletteModal'),
        paletteInput: document.getElementById('paletteSearchInput'),
        paletteResults: document.getElementById('paletteResults'),
        closePaletteBtn: document.getElementById('closePaletteBtn'),
    };

    // --- State ---
    let books = [];
    const booksById = new Map();
    let totalLibraryChapters = 0;
    let currentBook = null;
    let currentChapterIndex = 0;
    let lastFocusedBeforeModal = null;
    let paletteItems = [];
    let paletteSelectedIdx = 0;
    let scrollRafId = null;

    const state = {
        search: '',
        category: 'All',
        sort: 'default',
        view: 'grid',
        chaptersByBook: {},
        completedByBook: new Map(), // bookId -> Set<chapterIndex>
        lastReadAtByBook: {},
        lastReadBookId: null,
        bookmarks: new Set(),
        fontScale: 1,
        fontFamily: 'sans',
        readingWidth: 'comfortable',
        focusMode: false,
    };

    function loadState() {
        const parsed = U.readJsonStorage(READER_STORAGE_KEY, null);
        if (!parsed || typeof parsed !== 'object') return;

        state.search = typeof parsed.search === 'string' ? parsed.search : '';
        state.category = typeof parsed.category === 'string' ? parsed.category : 'All';
        state.sort = ['default', 'recent', 'title', 'shortest'].includes(parsed.sort) ? parsed.sort : 'default';
        state.view = parsed.view === 'list' ? 'list' : 'grid';
        state.chaptersByBook = parsed.chaptersByBook && typeof parsed.chaptersByBook === 'object' ? { ...parsed.chaptersByBook } : {};
        state.lastReadAtByBook = parsed.lastReadAtByBook && typeof parsed.lastReadAtByBook === 'object' ? { ...parsed.lastReadAtByBook } : {};
        state.lastReadBookId = parsed.lastReadBookId !== undefined && parsed.lastReadBookId !== null ? String(parsed.lastReadBookId) : null;
        state.fontScale = typeof parsed.fontScale === 'number'
            ? Math.min(FONT_SCALE_MAX, Math.max(FONT_SCALE_MIN, parsed.fontScale))
            : 1;
        state.fontFamily = parsed.fontFamily === 'serif' ? 'serif' : 'sans';
        state.readingWidth = parsed.readingWidth === 'wide' ? 'wide' : 'comfortable';
        state.focusMode = Boolean(parsed.focusMode);

        state.bookmarks.clear();
        if (Array.isArray(parsed.bookmarks)) {
            for (let i = 0; i < parsed.bookmarks.length; i++) {
                state.bookmarks.add(String(parsed.bookmarks[i]));
            }
        }

        state.completedByBook.clear();
        if (parsed.completedByBook && typeof parsed.completedByBook === 'object') {
            Object.entries(parsed.completedByBook).forEach(([bookId, list]) => {
                if (!Array.isArray(list)) return;
                const cleanSet = new Set();
                for (let i = 0; i < list.length; i++) {
                    const num = Number(list[i]);
                    if (Number.isInteger(num) && num >= 0) cleanSet.add(num);
                }
                if (cleanSet.size > 0) state.completedByBook.set(String(bookId), cleanSet);
            });
        }
    }

    function persistStateNow() {
        const completedObj = {};
        state.completedByBook.forEach((set, bookId) => {
            if (set.size > 0) completedObj[bookId] = Array.from(set).sort((a, b) => a - b);
        });

        U.writeJsonStorage(READER_STORAGE_KEY, {
            search: state.search,
            category: state.category,
            sort: state.sort,
            view: state.view,
            chaptersByBook: state.chaptersByBook,
            completedByBook: completedObj,
            lastReadAtByBook: state.lastReadAtByBook,
            lastReadBookId: state.lastReadBookId,
            bookmarks: Array.from(state.bookmarks),
            fontScale: Number(state.fontScale.toFixed(2)),
            fontFamily: state.fontFamily,
            readingWidth: state.readingWidth,
            focusMode: state.focusMode,
        });
    }

    const schedulePersist = U.debounce(persistStateNow, 180);

    function indexBooks(rawList) {
        books = [];
        booksById.clear();
        totalLibraryChapters = 0;

        for (let i = 0; i < rawList.length; i++) {
            const normalized = U.normalizeBook(rawList[i], i + 1);
            if (!normalized) continue;

            let totalWords = 0;
            const chapterMeta = new Array(normalized.chapters.length);
            const chapterSearchChunks = [];

            for (let c = 0; c < normalized.chapters.length; c++) {
                const chap = normalized.chapters[c];
                const plainText = U.stripHtml(chap.detailedContent);
                const wordCount = U.countWords(plainText);
                const readMinutes = U.estimateReadMinutes(wordCount);
                totalWords += wordCount;

                chapterMeta[c] = {
                    title: chap.title,
                    safeHtml: chap.detailedContent,
                    plainText,
                    wordCount,
                    readMinutes,
                    searchTitle: chap.title.toLowerCase(),
                    searchText: (chap.title + ' ' + plainText).toLowerCase(),
                };
                chapterSearchChunks.push(chap.title, plainText);
            }

            const indexed = {
                ...normalized,
                order: i,
                idKey: String(normalized.id),
                totalWords,
                totalMinutes: Math.max(1, Math.round(totalWords / 200)),
                chapterMeta,
                searchTitle: normalized.title.toLowerCase(),
                searchAuthor: normalized.author.toLowerCase(),
                searchCategory: normalized.category.toLowerCase(),
                searchSynopsis: normalized.synopsis.toLowerCase(),
                searchAll: [
                    normalized.title,
                    normalized.author,
                    normalized.category,
                    normalized.synopsis,
                    ...chapterSearchChunks,
                ].join(' ').toLowerCase(),
            };

            books.push(indexed);
            booksById.set(indexed.idKey, indexed);
            totalLibraryChapters += indexed.chapterMeta.length;
        }
    }

    function getReadCount(bookIdKey) {
        const set = state.completedByBook.get(bookIdKey);
        return set ? set.size : 0;
    }

    function isBookStarted(book) {
        return getReadCount(book.idKey) > 0 || state.chaptersByBook[book.idKey] !== undefined;
    }

    function isBookFinished(book) {
        return book.chapterMeta.length > 0 && getReadCount(book.idKey) >= book.chapterMeta.length;
    }

    function getSavedChapterIndex(book) {
        const raw = Number(state.chaptersByBook[book.idKey] || 0);
        if (!Number.isFinite(raw)) return 0;
        return Math.max(0, Math.min(book.chapterMeta.length - 1, Math.floor(raw)));
    }

    // --- UI Preferences ---
    function applyReadingPrefs() {
        document.documentElement.style.setProperty('--lib-font-scale', String(state.fontScale.toFixed(2)));
        const measure = state.readingWidth === 'wide' ? '62rem' : '46rem';
        document.documentElement.style.setProperty('--lib-measure', measure);
        els.fontSizeLabel.textContent = `${Math.round(state.fontScale * 100)}%`;
        els.paneContent.classList.toggle('is-serif', state.fontFamily === 'serif');

        els.readerSettingsPopover.querySelectorAll('[data-pref-font]').forEach((btn) => {
            btn.setAttribute('aria-pressed', String(btn.dataset.prefFont === state.fontFamily));
        });
        els.readerSettingsPopover.querySelectorAll('[data-pref-width]').forEach((btn) => {
            btn.setAttribute('aria-pressed', String(btn.dataset.prefWidth === state.readingWidth));
        });

        els.readerShell.classList.toggle('is-focus', state.focusMode);
        els.readerFocusBtn.setAttribute('aria-pressed', String(state.focusMode));
        els.readerFocusBtn.title = state.focusMode ? 'Show Chapters (F)' : 'Focus Mode (F)';
        els.readerFocusBtn.innerHTML = `<i data-lucide="${state.focusMode ? 'minimize-2' : 'maximize-2'}" class="w-4 h-4"></i>`;
        U.refreshIcons(els.readerFocusBtn);
    }

    function applyViewToggleUI() {
        const isGrid = state.view === 'grid';
        els.viewGridBtn.setAttribute('aria-pressed', String(isGrid));
        els.viewListBtn.setAttribute('aria-pressed', String(!isGrid));
        els.viewGridBtn.className = `p-1.5 rounded-lg transition-colors ${isGrid ? 'bg-blue text-on-blue' : 'text-ink-muted hover:text-ink'}`;
        els.viewListBtn.className = `p-1.5 rounded-lg transition-colors ${!isGrid ? 'bg-blue text-on-blue' : 'text-ink-muted hover:text-ink'}`;
        els.grid.className = isGrid
            ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5'
            : 'grid grid-cols-1 gap-4';
    }

    // --- Library Summary & Continue Banner ---
    function updateSummaryAndContinue() {
        els.libraryCountBadge.textContent = `${books.length} ${books.length === 1 ? 'Book' : 'Books'} · ${totalLibraryChapters} Ch.`;

        let totalRead = 0;
        for (let i = 0; i < books.length; i++) {
            totalRead += Math.min(getReadCount(books[i].idKey), books[i].chapterMeta.length);
        }
        const pct = totalLibraryChapters > 0 ? Math.round((totalRead / totalLibraryChapters) * 100) : 0;
        els.shelfSummaryBadge.textContent = `${totalRead}/${totalLibraryChapters} Read (${pct}%)`;

        const lastBook = state.lastReadBookId ? booksById.get(state.lastReadBookId) : null;
        if (lastBook && lastBook.chapterMeta.length > 0) {
            const chapIdx = getSavedChapterIndex(lastBook);
            const chap = lastBook.chapterMeta[chapIdx];
            const color = U.getBookColor(lastBook.color);

            els.continueNavBtn.classList.remove('hidden');
            els.continueBanner.classList.remove('hidden');
            els.continueBanner.classList.add('flex');
            els.continueIconWrap.className = `w-12 h-12 rounded-xl ${color.bgClass} ${color.onClass} border-2 border-line shadow-hard-xs flex items-center justify-center shrink-0`;
            els.continueIconWrap.innerHTML = `<i data-lucide="${U.escapeHtml(lastBook.icon)}" class="w-6 h-6"></i>`;
            els.continueTitle.textContent = lastBook.title;
            els.continueMeta.textContent = `Chapter ${chapIdx + 1} of ${lastBook.chapterMeta.length}: ${chap.title} · ~${chap.readMinutes} min left`;
            U.refreshIcons(els.continueIconWrap);
        } else {
            els.continueNavBtn.classList.add('hidden');
            els.continueBanner.classList.add('hidden');
            els.continueBanner.classList.remove('flex');
        }
    }

    // --- Category Filters ---
    function renderCategoryFilters() {
        const counts = new Map();
        let savedCount = 0;
        let inProgressCount = 0;

        for (let i = 0; i < books.length; i++) {
            const b = books[i];
            counts.set(b.category, (counts.get(b.category) || 0) + 1);
            if (state.bookmarks.has(b.idKey)) savedCount++;
            if (isBookStarted(b) && !isBookFinished(b)) inProgressCount++;
        }

        const items = [
            { id: 'All', label: 'All Books', count: books.length, icon: 'library' },
        ];
        if (inProgressCount > 0 || state.category === '__inprogress') {
            items.push({ id: '__inprogress', label: 'In Progress', count: inProgressCount, icon: 'clock' });
        }
        items.push({ id: '__saved', label: 'Saved', count: savedCount, icon: 'bookmark' });

        Array.from(counts.keys()).sort((a, b) => a.localeCompare(b)).forEach((cat) => {
            items.push({ id: cat, label: cat, count: counts.get(cat), icon: null });
        });

        els.categoryFilters.innerHTML = items.map((item) => {
            const active = state.category === item.id;
            const iconHtml = item.icon ? `<i data-lucide="${item.icon}" class="w-3.5 h-3.5"></i>` : '';
            return `
                <button type="button" role="tab" aria-selected="${active}" data-category="${U.escapeHtml(item.id)}"
                    class="lib-pill ${active ? 'is-active' : ''}">
                    ${iconHtml}
                    <span>${U.escapeHtml(item.label)}</span>
                    <span class="lib-pill-count">${item.count}</span>
                </button>
            `;
        }).join('');
        U.refreshIcons(els.categoryFilters);
    }

    // --- Filtering & Sorting ---
    function getFilteredBooks() {
        const q = state.search.trim().toLowerCase();
        const cat = state.category;
        const result = [];

        for (let i = 0; i < books.length; i++) {
            const b = books[i];
            if (cat === '__saved' && !state.bookmarks.has(b.idKey)) continue;
            if (cat === '__inprogress' && !(isBookStarted(b) && !isBookFinished(b))) continue;
            if (cat !== 'All' && cat !== '__saved' && cat !== '__inprogress' && b.category !== cat) continue;

            if (q && !b.searchTitle.includes(q) && !b.searchAuthor.includes(q) && !b.searchCategory.includes(q) && !b.searchAll.includes(q)) {
                continue;
            }
            result.push(b);
        }

        if (state.sort === 'title') {
            result.sort((a, b) => a.title.localeCompare(b.title));
        } else if (state.sort === 'shortest') {
            result.sort((a, b) => a.totalMinutes - b.totalMinutes || a.order - b.order);
        } else if (state.sort === 'recent') {
            result.sort((a, b) => (state.lastReadAtByBook[b.idKey] || 0) - (state.lastReadAtByBook[a.idKey] || 0) || a.order - b.order);
        }

        return result;
    }

    function renderBooks() {
        const list = getFilteredBooks();
        els.clearSearchBtn.classList.toggle('hidden', !state.search);
        els.resultsCountText.textContent = list.length === books.length
            ? `${list.length} ${list.length === 1 ? 'book' : 'books'}`
            : `Showing ${list.length} of ${books.length}`;

        if (list.length === 0) {
            els.grid.innerHTML = '';
            els.grid.classList.add('hidden');
            els.emptyState.classList.remove('hidden');
            els.emptyState.classList.add('flex');
            els.emptyStateHint.textContent = state.category === '__saved'
                ? 'Bookmark any book on the shelf to keep your favorite teaching guides handy here.'
                : 'Try a different search word or reset filters to view the full shelf.';
            U.refreshIcons(els.emptyState);
            return;
        }

        els.grid.classList.remove('hidden');
        els.emptyState.classList.add('hidden');
        els.emptyState.classList.remove('flex');

        const isList = state.view === 'list';
        els.grid.innerHTML = list.map((book) => {
            const color = U.getBookColor(book.color);
            const saved = state.bookmarks.has(book.idKey);
            const readCount = Math.min(getReadCount(book.idKey), book.chapterMeta.length);
            const chapTotal = book.chapterMeta.length;
            const pct = chapTotal > 0 ? Math.round((readCount / chapTotal) * 100) : 0;
            const started = isBookStarted(book);
            const finished = isBookFinished(book);
            const resumeIdx = getSavedChapterIndex(book);

            const ctaLabel = finished
                ? 'Read Again'
                : started
                    ? `Continue Ch. ${resumeIdx + 1}`
                    : 'Open Reader';
            const ctaIcon = finished ? 'rotate-ccw' : 'book-open';

            const progressHtml = started || readCount > 0
                ? `
                    <div class="space-y-1.5 pt-2">
                        <div class="flex justify-between text-[11px] font-extrabold text-ink-muted">
                            <span>${finished ? 'Completed' : `${readCount} of ${chapTotal} read`}</span>
                            <span class="font-mono text-ink">${pct}%</span>
                        </div>
                        <div class="lib-progress-track">
                            <div class="lib-progress-fill" style="width: ${pct}%;"></div>
                        </div>
                    </div>
                `
                : '';

            return `
                <article class="lib-book-card ${isList ? 'is-list' : ''}">
                    <div class="lib-card-cover ${color.bgClass} ${color.onClass}">
                        <div class="relative z-10 flex items-center gap-2 min-w-0">
                            <span class="bg-card text-ink border-2 border-line px-2 py-0.5 rounded-lg text-[11px] font-heading font-bold uppercase tracking-wider truncate">
                                ${U.escapeHtml(book.category)}
                            </span>
                        </div>
                        <div class="relative z-10 flex items-center gap-2 shrink-0">
                            <i data-lucide="${U.escapeHtml(book.icon)}" class="w-7 h-7 opacity-45"></i>
                            <button type="button" data-action="bookmark" data-book-id="${U.escapeHtml(book.idKey)}"
                                class="lib-card-bookmark ${saved ? 'is-saved' : ''}"
                                aria-label="${saved ? 'Remove bookmark' : 'Bookmark book'}"
                                aria-pressed="${saved}"
                                title="${saved ? 'Saved' : 'Save book'}">
                                <i data-lucide="bookmark" class="w-4 h-4"></i>
                            </button>
                        </div>
                    </div>

                    <div class="lib-card-body p-5 flex-grow flex flex-col gap-2.5 min-w-0">
                        <h3 class="font-heading text-xl font-bold leading-snug text-ink">${U.escapeHtml(book.title)}</h3>
                        <p class="text-xs font-extrabold text-ink-muted">by ${U.escapeHtml(book.author)}</p>
                        <p class="text-ink-muted text-sm font-semibold ${isList ? 'line-clamp-2' : 'line-clamp-3'}">${U.escapeHtml(book.synopsis)}</p>
                        <div class="mt-auto pt-1 flex items-center gap-3 text-xs font-bold text-ink-muted">
                            <span class="inline-flex items-center gap-1">
                                <i data-lucide="layers" class="w-3.5 h-3.5"></i>
                                ${chapTotal} ${chapTotal === 1 ? 'chapter' : 'chapters'}
                            </span>
                            <span class="inline-flex items-center gap-1">
                                <i data-lucide="clock" class="w-3.5 h-3.5"></i>
                                ~${book.totalMinutes} min
                            </span>
                        </div>
                        ${progressHtml}
                    </div>

                    <div class="lib-card-footer p-4 bg-surface-muted border-t-[3px] border-line mt-auto">
                        <button type="button" data-action="open" data-book-id="${U.escapeHtml(book.idKey)}"
                            class="open-reader-btn btn-chunky w-full ${finished ? 'bg-green text-on-green' : 'bg-blue text-on-blue'} rounded-xl py-2.5 px-4 text-sm gap-2">
                            <i data-lucide="${ctaIcon}" class="w-4 h-4"></i>
                            <span>${ctaLabel}</span>
                        </button>
                    </div>
                </article>
            `;
        }).join('');

        U.refreshIcons(els.grid);
    }

    function refreshShelf() {
        updateSummaryAndContinue();
        renderCategoryFilters();
        renderBooks();
    }

    // --- Bookmarks & Progress ---
    function toggleBookmark(bookIdKey) {
        if (!booksById.has(bookIdKey)) return;
        const wasSaved = state.bookmarks.has(bookIdKey);
        if (wasSaved) {
            state.bookmarks.delete(bookIdKey);
            U.showToast('Removed from Saved', 'info', { duration: 1800 });
        } else {
            state.bookmarks.add(bookIdKey);
            U.showToast('Saved to your shelf', 'success', { duration: 1800 });
        }
        persistStateNow();
        syncReaderBookmarkUI();
        refreshShelf();
    }

    function syncReaderBookmarkUI() {
        if (!currentBook) return;
        const saved = state.bookmarks.has(currentBook.idKey);
        els.readerBookmarkBtn.setAttribute('aria-pressed', String(saved));
        els.readerBookmarkBtn.title = saved ? 'Remove Bookmark (B)' : 'Save Book (B)';
    }

    function toggleChapterRead(bookIdKey, chapterIdx, forceValue) {
        let set = state.completedByBook.get(bookIdKey);
        if (!set) {
            set = new Set();
            state.completedByBook.set(bookIdKey, set);
        }
        const nextVal = typeof forceValue === 'boolean' ? forceValue : !set.has(chapterIdx);
        if (nextVal) set.add(chapterIdx);
        else set.delete(chapterIdx);
        if (set.size === 0) state.completedByBook.delete(bookIdKey);

        persistStateNow();
        if (currentBook && currentBook.idKey === bookIdKey) {
            updateTocStatus();
            syncMarkReadButton();
        }
        refreshShelf();
        return nextVal;
    }

    function syncMarkReadButton() {
        if (!currentBook) return;
        const set = state.completedByBook.get(currentBook.idKey);
        const isRead = Boolean(set && set.has(currentChapterIndex));
        els.markChapterReadBtn.classList.toggle('is-active', isRead);
        els.markChapterReadBtn.setAttribute('aria-pressed', String(isRead));
        els.markChapterReadLabel.textContent = isRead ? 'Completed' : 'Mark as Read';
    }

    // --- Reader Modal ---
    function openReader(bookId, optionalChapterIndex, triggerEl) {
        const book = booksById.get(String(bookId));
        if (!book || book.chapterMeta.length === 0) return;

        lastFocusedBeforeModal = triggerEl || document.activeElement;
        currentBook = book;

        const targetIdx = Number.isInteger(optionalChapterIndex)
            ? Math.max(0, Math.min(book.chapterMeta.length - 1, optionalChapterIndex))
            : getSavedChapterIndex(book);

        const color = U.getBookColor(book.color);
        els.readerCoverDot.className = `hidden md:flex w-10 h-10 rounded-xl ${color.bgClass} ${color.onClass} border-2 border-line shadow-hard-xs items-center justify-center shrink-0`;
        els.readerCoverDot.innerHTML = `<i data-lucide="${U.escapeHtml(book.icon)}" class="w-5 h-5"></i>`;
        els.readerTitle.textContent = book.title;
        els.readerAuthor.textContent = `by ${book.author} · ${book.category}`;
        els.tocFilterInput.value = '';
        els.tocFilterWrap.classList.toggle('hidden', book.chapterMeta.length < 3);

        syncReaderBookmarkUI();
        renderTableOfContents('');
        loadChapter(targetIdx);

        els.modal.classList.remove('hidden');
        els.modal.classList.add('flex');
        document.body.classList.add('modal-open');
        U.refreshIcons(els.readerCoverDot);
        els.readerCloseBtn.focus({ preventScroll: true });
    }

    function closeReader() {
        if (els.modal.classList.contains('hidden')) return;
        els.readerSettingsPopover.classList.add('hidden');
        els.readerSettingsBtn.setAttribute('aria-expanded', 'false');
        els.modal.classList.add('hidden');
        els.modal.classList.remove('flex');
        document.body.classList.remove('modal-open');
        if (scrollRafId) {
            cancelAnimationFrame(scrollRafId);
            scrollRafId = null;
        }
        if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === 'function') {
            lastFocusedBeforeModal.focus({ preventScroll: true });
        }
    }

    function renderTableOfContents(filterTerm) {
        if (!currentBook) return;
        const q = String(filterTerm || '').trim().toLowerCase();
        const readSet = state.completedByBook.get(currentBook.idKey);

        const desktopHtml = [];
        for (let i = 0; i < currentBook.chapterMeta.length; i++) {
            const chap = currentBook.chapterMeta[i];
            if (q && !chap.searchText.includes(q)) continue;
            const isRead = Boolean(readSet && readSet.has(i));
            const isActive = i === currentChapterIndex;
            desktopHtml.push(`
                <button type="button" data-chapter-index="${i}" id="toc-btn-${i}"
                    class="lib-toc-btn ${isActive ? 'chapter-active' : ''} ${isRead ? 'is-read' : ''}">
                    <span class="lib-toc-badge">${isRead ? '&#10003;' : i + 1}</span>
                    <span class="min-w-0 flex-1">
                        <span class="block truncate font-bold leading-snug">${U.escapeHtml(chap.title)}</span>
                        <span class="lib-toc-meta block text-[11px] font-semibold text-ink-muted mt-0.5">~${chap.readMinutes} min read</span>
                    </span>
                </button>
            `);
        }

        els.desktopChapterList.innerHTML = desktopHtml.length > 0
            ? desktopHtml.join('')
            : `<p class="p-4 text-xs font-bold text-ink-muted text-center">No chapters match "${U.escapeHtml(q)}".</p>`;

        els.mobileChapterSelect.innerHTML = currentBook.chapterMeta.map((chap, idx) => {
            const prefix = readSet && readSet.has(idx) ? '✓ ' : '';
            return `<option value="${idx}">${prefix}Chapter ${idx + 1}: ${U.escapeHtml(chap.title)}</option>`;
        }).join('');
        els.mobileChapterSelect.value = String(currentChapterIndex);

        updateTocStatus();
    }

    function updateTocStatus() {
        if (!currentBook) return;
        const total = currentBook.chapterMeta.length;
        const readSet = state.completedByBook.get(currentBook.idKey);
        const readCount = readSet ? Math.min(readSet.size, total) : 0;
        const pct = total > 0 ? Math.round((readCount / total) * 100) : 0;

        els.tocReadSummary.textContent = `${readCount}/${total} read`;
        els.tocProgressFill.style.width = `${pct}%`;

        els.desktopChapterList.querySelectorAll('.lib-toc-btn').forEach((btn) => {
            const idx = Number(btn.dataset.chapterIndex);
            const isActive = idx === currentChapterIndex;
            const isRead = Boolean(readSet && readSet.has(idx));
            btn.classList.toggle('chapter-active', isActive);
            btn.classList.toggle('is-read', isRead);
            const badge = btn.querySelector('.lib-toc-badge');
            if (badge) badge.textContent = isRead ? '✓' : String(idx + 1);
        });

        Array.from(els.mobileChapterSelect.options).forEach((opt) => {
            const idx = Number(opt.value);
            const chap = currentBook.chapterMeta[idx];
            if (!chap) return;
            const prefix = readSet && readSet.has(idx) ? '✓ ' : '';
            opt.textContent = `${prefix}Chapter ${idx + 1}: ${chap.title}`;
        });
        els.mobileChapterSelect.value = String(currentChapterIndex);
    }

    function updateScrollProgressBar() {
        const el = els.readingPane;
        const maxScroll = el.scrollHeight - el.clientHeight;
        const pct = maxScroll <= 0 ? 100 : Math.min(100, Math.max(0, (el.scrollTop / maxScroll) * 100));
        els.readerScrollProgress.style.width = `${pct.toFixed(1)}%`;
    }

    function loadChapter(index) {
        if (!currentBook || index < 0 || index >= currentBook.chapterMeta.length) return;

        currentChapterIndex = index;
        const chap = currentBook.chapterMeta[index];
        const total = currentBook.chapterMeta.length;

        state.chaptersByBook[currentBook.idKey] = index;
        state.lastReadBookId = currentBook.idKey;
        state.lastReadAtByBook[currentBook.idKey] = Date.now();
        schedulePersist();

        // Update prose content cleanly with subtle re-entry animation
        els.readingInner.classList.remove('lib-animate-in');
        els.paneChapterNumber.textContent = `Chapter ${index + 1}`;
        els.paneReadTime.innerHTML = `<i data-lucide="clock" class="w-3.5 h-3.5"></i><span>~${chap.readMinutes} min read</span>`;
        els.paneChapterTitle.textContent = chap.title;
        els.paneContent.innerHTML = chap.safeHtml || '<p>No content added for this chapter yet.</p>';
        els.chapterProgress.textContent = `Ch. ${index + 1} / ${total}`;
        void els.readingInner.offsetWidth;
        els.readingInner.classList.add('lib-animate-in');
        U.refreshIcons(els.paneReadTime);

        els.btnPrev.disabled = index === 0;
        const isLast = index === total - 1;
        els.btnNext.disabled = false;
        els.btnNextLabel.textContent = isLast ? 'Back to Shelf' : 'Next Chapter';
        els.btnNextIcon.setAttribute('data-lucide', isLast ? 'check' : 'chevron-right');
        els.btnMarkAndNext.querySelector('span').textContent = isLast ? 'Finish Book' : 'Finish & Next';
        U.refreshIcons(els.btnNext);

        syncMarkReadButton();
        updateTocStatus();

        const activeTocBtn = document.getElementById(`toc-btn-${index}`);
        if (activeTocBtn && typeof activeTocBtn.scrollIntoView === 'function') {
            activeTocBtn.scrollIntoView({ block: 'nearest' });
        }

        els.readingPane.scrollTop = 0;
        updateScrollProgressBar();
        updateSummaryAndContinue();
    }

    async function copyCurrentChapter() {
        if (!currentBook) return;
        const chap = currentBook.chapterMeta[currentChapterIndex];
        const text = `${currentBook.title} — Chapter ${currentChapterIndex + 1}: ${chap.title}\nby ${currentBook.author}\n\n${chap.plainText}`;
        try {
            await navigator.clipboard.writeText(text);
            U.showToast('Chapter notes copied!', 'success', { duration: 1800 });
        } catch (_) {
            U.showToast('Could not copy automatically. Try selecting the text.', 'warning');
        }
    }

    async function resetCurrentBookProgress() {
        if (!currentBook) return;
        const confirmed = typeof window.showConfirmModal === 'function'
            ? await window.showConfirmModal(`Clear your read checkmarks for "${currentBook.title}"?`, {
                title: 'Reset Book Progress?',
                confirmText: 'Reset',
                cancelText: 'Keep',
                icon: 'rotate-ccw',
                iconColor: 'orange',
            })
            : true;
        if (!confirmed) return;
        state.completedByBook.delete(currentBook.idKey);
        state.chaptersByBook[currentBook.idKey] = 0;
        persistStateNow();
        loadChapter(0);
        refreshShelf();
        U.showToast('Book progress cleared.', 'info', { duration: 1800 });
    }

    // --- Quick Jump Search Palette (Ctrl+K) ---
    function highlightSnippet(text, query) {
        const clean = String(text || '');
        if (!query) return U.escapeHtml(clean.slice(0, 110));
        const lower = clean.toLowerCase();
        const idx = lower.indexOf(query);
        if (idx === -1) return U.escapeHtml(clean.slice(0, 110));

        const start = Math.max(0, idx - 36);
        const end = Math.min(clean.length, idx + query.length + 68);
        const prefix = start > 0 ? '…' : '';
        const suffix = end < clean.length ? '…' : '';
        const before = U.escapeHtml(clean.slice(start, idx));
        const match = U.escapeHtml(clean.slice(idx, idx + query.length));
        const after = U.escapeHtml(clean.slice(idx + query.length, end));
        return `${prefix}${before}<mark class="lib-mark">${match}</mark>${after}${suffix}`;
    }

    function openPalette() {
        if (!els.paletteModal.classList.contains('hidden')) return;
        els.readerSettingsPopover.classList.add('hidden');
        els.paletteModal.classList.remove('hidden');
        els.paletteModal.classList.add('flex');
        els.paletteInput.value = '';
        renderPaletteResults('');
        els.paletteInput.focus();
    }

    function closePalette() {
        if (els.paletteModal.classList.contains('hidden')) return;
        els.paletteModal.classList.add('hidden');
        els.paletteModal.classList.remove('flex');
    }

    function renderPaletteResults(term) {
        const q = String(term || '').trim().toLowerCase();
        const results = [];

        for (let i = 0; i < books.length; i++) {
            const book = books[i];
            if (!q) {
                results.push({
                    type: 'book',
                    book,
                    chapterIdx: getSavedChapterIndex(book),
                    title: book.title,
                    subtitle: `by ${book.author} · ${book.category} · ${book.chapterMeta.length} chapters`,
                    snippet: book.synopsis,
                });
                continue;
            }

            if (book.searchTitle.includes(q) || book.searchAuthor.includes(q) || book.searchCategory.includes(q)) {
                results.push({
                    type: 'book',
                    book,
                    chapterIdx: getSavedChapterIndex(book),
                    title: book.title,
                    subtitle: `Book · ${book.author} · ${book.category}`,
                    snippet: book.synopsis,
                });
            }

            for (let c = 0; c < book.chapterMeta.length; c++) {
                const chap = book.chapterMeta[c];
                if (chap.searchText.includes(q)) {
                    results.push({
                        type: 'chapter',
                        book,
                        chapterIdx: c,
                        title: chap.title,
                        subtitle: `${book.title} · Chapter ${c + 1} · ~${chap.readMinutes} min`,
                        snippet: chap.plainText,
                    });
                }
            }
            if (results.length >= 24) break;
        }

        paletteItems = results.slice(0, 24);
        paletteSelectedIdx = 0;

        if (paletteItems.length === 0) {
            els.paletteResults.innerHTML = `
                <div class="p-8 text-center text-sm font-bold text-ink-muted">
                    No books or chapters matched "${U.escapeHtml(q)}".
                </div>
            `;
            return;
        }

        els.paletteResults.innerHTML = paletteItems.map((item, idx) => {
            const color = U.getBookColor(item.book.color);
            const icon = item.type === 'chapter' ? 'file-text' : item.book.icon;
            return `
                <button type="button" data-palette-idx="${idx}"
                    class="lib-palette-item ${idx === 0 ? 'is-selected' : ''}">
                    <span class="w-9 h-9 rounded-lg ${color.bgClass} ${color.onClass} border-2 border-line flex items-center justify-center shrink-0 mt-0.5">
                        <i data-lucide="${U.escapeHtml(icon)}" class="w-4 h-4"></i>
                    </span>
                    <span class="min-w-0 flex-1">
                        <span class="block font-heading font-bold text-sm text-ink truncate">${highlightSnippet(item.title, q)}</span>
                        <span class="block text-[11px] font-extrabold text-blue-ink truncate">${U.escapeHtml(item.subtitle)}</span>
                        <span class="block text-xs font-semibold text-ink-muted mt-0.5 line-clamp-2">${highlightSnippet(item.snippet, q)}</span>
                    </span>
                </button>
            `;
        }).join('');
        U.refreshIcons(els.paletteResults);
    }

    function selectPaletteItem(idx) {
        const item = paletteItems[idx];
        if (!item) return;
        closePalette();
        openReader(item.book.idKey, item.chapterIdx);
    }

    function updatePaletteSelection(nextIdx) {
        if (paletteItems.length === 0) return;
        paletteSelectedIdx = (nextIdx + paletteItems.length) % paletteItems.length;
        const buttons = els.paletteResults.querySelectorAll('.lib-palette-item');
        buttons.forEach((btn, idx) => {
            const active = idx === paletteSelectedIdx;
            btn.classList.toggle('is-selected', active);
            if (active && typeof btn.scrollIntoView === 'function') {
                btn.scrollIntoView({ block: 'nearest' });
            }
        });
    }

    // --- Event Binding ---
    function bindEvents() {
        els.themeToggleBtn.addEventListener('click', () => U.toggleTheme(THEME_KEY));

        const debouncedSearch = U.debounce(() => {
            state.search = els.searchInput.value;
            schedulePersist();
            renderBooks();
        }, 120);

        els.searchInput.addEventListener('input', () => {
            els.clearSearchBtn.classList.toggle('hidden', !els.searchInput.value);
            debouncedSearch();
        });

        els.clearSearchBtn.addEventListener('click', () => {
            els.searchInput.value = '';
            state.search = '';
            debouncedSearch.cancel();
            persistStateNow();
            renderBooks();
            els.searchInput.focus();
        });

        els.sortSelect.addEventListener('change', () => {
            state.sort = els.sortSelect.value;
            persistStateNow();
            renderBooks();
        });

        els.viewGridBtn.addEventListener('click', () => {
            state.view = 'grid';
            applyViewToggleUI();
            persistStateNow();
            renderBooks();
        });

        els.viewListBtn.addEventListener('click', () => {
            state.view = 'list';
            applyViewToggleUI();
            persistStateNow();
            renderBooks();
        });

        els.resetFiltersBtn.addEventListener('click', () => {
            state.search = '';
            state.category = 'All';
            els.searchInput.value = '';
            persistStateNow();
            refreshShelf();
        });

        els.categoryFilters.addEventListener('click', (e) => {
            const btn = e.target.closest('button[data-category]');
            if (!btn) return;
            state.category = btn.dataset.category;
            persistStateNow();
            renderCategoryFilters();
            renderBooks();
        });

        els.grid.addEventListener('click', (e) => {
            const btn = e.target.closest('button[data-action]');
            if (!btn || !btn.dataset.bookId) return;
            if (btn.dataset.action === 'open') {
                openReader(btn.dataset.bookId, undefined, btn);
            } else if (btn.dataset.action === 'bookmark') {
                toggleBookmark(btn.dataset.bookId);
            }
        });

        const openLastRead = (e) => {
            if (!state.lastReadBookId) return;
            openReader(state.lastReadBookId, undefined, e.currentTarget);
        };
        els.continueNavBtn.addEventListener('click', openLastRead);
        els.continueBannerBtn.addEventListener('click', openLastRead);

        // Reader modal controls
        els.readerCloseBtn.addEventListener('click', closeReader);
        els.readerBackBtn.addEventListener('click', closeReader);
        els.modal.addEventListener('click', (e) => {
            if (e.target === els.modal) closeReader();
        });

        els.readerBookmarkBtn.addEventListener('click', () => {
            if (currentBook) toggleBookmark(currentBook.idKey);
        });

        els.readerSettingsBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const isHidden = els.readerSettingsPopover.classList.toggle('hidden');
            els.readerSettingsBtn.setAttribute('aria-expanded', String(!isHidden));
        });

        els.readerSettingsPopover.addEventListener('click', (e) => {
            e.stopPropagation();
            const fontBtn = e.target.closest('[data-pref-font]');
            if (fontBtn) {
                state.fontFamily = fontBtn.dataset.prefFont;
                applyReadingPrefs();
                persistStateNow();
                return;
            }
            const widthBtn = e.target.closest('[data-pref-width]');
            if (widthBtn) {
                state.readingWidth = widthBtn.dataset.prefWidth;
                applyReadingPrefs();
                persistStateNow();
            }
        });

        els.fontSmallerBtn.addEventListener('click', () => {
            state.fontScale = Math.max(FONT_SCALE_MIN, Number((state.fontScale - FONT_SCALE_STEP).toFixed(2)));
            applyReadingPrefs();
            persistStateNow();
        });

        els.fontLargerBtn.addEventListener('click', () => {
            state.fontScale = Math.min(FONT_SCALE_MAX, Number((state.fontScale + FONT_SCALE_STEP).toFixed(2)));
            applyReadingPrefs();
            persistStateNow();
        });

        els.resetReadingPrefsBtn.addEventListener('click', () => {
            state.fontScale = 1;
            state.fontFamily = 'sans';
            state.readingWidth = 'comfortable';
            applyReadingPrefs();
            persistStateNow();
        });

        els.readerFocusBtn.addEventListener('click', () => {
            state.focusMode = !state.focusMode;
            applyReadingPrefs();
            persistStateNow();
        });

        els.readerCopyBtn.addEventListener('click', copyCurrentChapter);
        els.readerPrintBtn.addEventListener('click', () => window.print());

        els.markChapterReadBtn.addEventListener('click', () => {
            if (!currentBook) return;
            const nowRead = toggleChapterRead(currentBook.idKey, currentChapterIndex);
            U.showToast(nowRead ? 'Chapter marked complete!' : 'Marked as unread.', nowRead ? 'success' : 'info', { duration: 1500 });
        });

        els.desktopChapterList.addEventListener('click', (e) => {
            const btn = e.target.closest('button[data-chapter-index]');
            if (!btn) return;
            loadChapter(Number(btn.dataset.chapterIndex));
        });

        els.mobileChapterSelect.addEventListener('change', (e) => {
            loadChapter(parseInt(e.target.value, 10));
        });

        const debouncedTocFilter = U.debounce(() => {
            renderTableOfContents(els.tocFilterInput.value);
        }, 100);
        els.tocFilterInput.addEventListener('input', debouncedTocFilter);

        els.resetBookProgressBtn.addEventListener('click', resetCurrentBookProgress);

        els.btnPrev.addEventListener('click', () => loadChapter(currentChapterIndex - 1));
        els.btnNext.addEventListener('click', () => {
            if (!currentBook) return;
            if (currentChapterIndex >= currentBook.chapterMeta.length - 1) {
                toggleChapterRead(currentBook.idKey, currentChapterIndex, true);
                closeReader();
                U.showToast(`Finished "${currentBook.title}"!`, 'success');
                return;
            }
            loadChapter(currentChapterIndex + 1);
        });
        els.btnMarkAndNext.addEventListener('click', () => {
            if (!currentBook) return;
            toggleChapterRead(currentBook.idKey, currentChapterIndex, true);
            if (currentChapterIndex >= currentBook.chapterMeta.length - 1) {
                closeReader();
                U.showToast(`Finished "${currentBook.title}"!`, 'success');
            } else {
                loadChapter(currentChapterIndex + 1);
            }
        });

        // Smooth rAF scroll progress tracking
        els.readingPane.addEventListener('scroll', () => {
            if (scrollRafId) return;
            scrollRafId = requestAnimationFrame(() => {
                scrollRafId = null;
                if (!els.modal.classList.contains('hidden')) {
                    updateScrollProgressBar();
                }
            });
        }, { passive: true });

        // Close settings popover on outside click
        document.addEventListener('click', (e) => {
            if (!els.readerSettingsPopover.classList.contains('hidden') && !els.readerSettingsPopover.contains(e.target) && e.target !== els.readerSettingsBtn) {
                els.readerSettingsPopover.classList.add('hidden');
                els.readerSettingsBtn.setAttribute('aria-expanded', 'false');
            }
        });

        // Quick Search Palette events
        els.openPaletteBtn.addEventListener('click', openPalette);
        els.closePaletteBtn.addEventListener('click', closePalette);
        els.paletteModal.addEventListener('click', (e) => {
            if (e.target === els.paletteModal) closePalette();
        });

        els.paletteInput.addEventListener('input', () => {
            renderPaletteResults(els.paletteInput.value);
        });

        els.paletteInput.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                updatePaletteSelection(paletteSelectedIdx + 1);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                updatePaletteSelection(paletteSelectedIdx - 1);
            } else if (e.key === 'Enter') {
                e.preventDefault();
                selectPaletteItem(paletteSelectedIdx);
            }
        });

        els.paletteResults.addEventListener('click', (e) => {
            const btn = e.target.closest('button[data-palette-idx]');
            if (!btn) return;
            selectPaletteItem(Number(btn.dataset.paletteIdx));
        });

        // Global keyboard navigation
        document.addEventListener('keydown', (e) => {
            const target = e.target;
            const isTyping = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);

            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                openPalette();
                return;
            }

            if (e.key === 'Escape') {
                if (!els.paletteModal.classList.contains('hidden')) {
                    closePalette();
                } else if (!els.readerSettingsPopover.classList.contains('hidden')) {
                    els.readerSettingsPopover.classList.add('hidden');
                    els.readerSettingsBtn.setAttribute('aria-expanded', 'false');
                } else if (!els.modal.classList.contains('hidden')) {
                    closeReader();
                }
                return;
            }

            if (isTyping) return;

            if (e.key === '/') {
                e.preventDefault();
                openPalette();
                return;
            }

            if (els.modal.classList.contains('hidden') || !els.paletteModal.classList.contains('hidden')) return;

            if (e.key === 'ArrowLeft') {
                loadChapter(currentChapterIndex - 1);
            } else if (e.key === 'ArrowRight') {
                loadChapter(currentChapterIndex + 1);
            } else if (e.key.toLowerCase() === 'f') {
                state.focusMode = !state.focusMode;
                applyReadingPrefs();
                persistStateNow();
            } else if (e.key.toLowerCase() === 'm' && currentBook) {
                const nowRead = toggleChapterRead(currentBook.idKey, currentChapterIndex);
                U.showToast(nowRead ? 'Chapter marked complete!' : 'Marked as unread.', nowRead ? 'success' : 'info', { duration: 1500 });
            } else if (e.key.toLowerCase() === 'b' && currentBook) {
                toggleBookmark(currentBook.idKey);
            }
        });

        window.addEventListener('beforeunload', () => {
            schedulePersist.flush();
        });
    }

    // --- Init ---
    async function init() {
        await requirePro();
        document.body.classList.remove('opacity-0');
        U.refreshIcons();

        loadState();
        els.searchInput.value = state.search;
        els.sortSelect.value = state.sort;
        applyViewToggleUI();
        applyReadingPrefs();
        bindEvents();

        try {
            const response = await fetch('books.json');
            if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
            const rawBooks = await response.json();
            if (!Array.isArray(rawBooks)) throw new Error('Invalid books.json format');
            indexBooks(rawBooks);
            refreshShelf();
        } catch (err) {
            console.error('Could not fetch books:', err);
            els.grid.innerHTML = `
                <div class="col-span-full bg-card border-[3px] border-line rounded-2xl flex flex-col items-center p-12 text-center gap-2 shadow-hard">
                    <i data-lucide="triangle-alert" class="w-12 h-12 text-pink-ink mb-1"></i>
                    <p class="font-heading text-xl font-bold text-ink">Unable to load the library</p>
                    <p class="text-sm font-semibold text-ink-muted max-w-md">Please refresh the page or check that <code>books.json</code> is available in this folder.</p>
                </div>
            `;
            U.refreshIcons(els.grid);
        }
    }

    // Expose tiny debug-safe hook for inline compatibility if ever needed
    window.closeReader = closeReader;
    window.toggleTheme = () => U.toggleTheme(THEME_KEY);

    document.addEventListener('DOMContentLoaded', init);
})();
