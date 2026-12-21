/**
 * KlassKit Library Studio — Admin Book & Chapter Editor
 */
(function () {
    'use strict';

    const U = window.KlassKitLibraryUtils;
    const THEME_KEY = 'theme_library';
    const EDITOR_STORAGE_KEY = 'kk_library_editor_v1';

    // --- DOM References ---
    const els = {
        themeToggleBtn: document.getElementById('themeToggleBtn'),
        draftStatusPill: document.getElementById('draftStatusPill'),
        newBookBtn: document.getElementById('newBookBtn'),
        importJson: document.getElementById('importJson'),
        jsonDropzone: document.getElementById('jsonDropzone'),
        exportJsonBtn: document.getElementById('exportJsonBtn'),
        copyJsonBtn: document.getElementById('copyJsonBtn'),
        reloadDefaultsBtn: document.getElementById('reloadDefaultsBtn'),
        bookCount: document.getElementById('bookCount'),
        sidebarSearchInput: document.getElementById('sidebarSearchInput'),
        sessionList: document.getElementById('sessionList'),
        liveCardPreview: document.getElementById('liveCardPreview'),
        previewMetaStats: document.getElementById('previewMetaStats'),
        formHeader: document.getElementById('formHeader'),
        formTitle: document.getElementById('formTitle'),
        previewBookBtn: document.getElementById('previewBookBtn'),
        resetFormBtn: document.getElementById('resetFormBtn'),
        bookForm: document.getElementById('bookForm'),
        title: document.getElementById('title'),
        author: document.getElementById('author'),
        category: document.getElementById('category'),
        categoryOptions: document.getElementById('categoryOptions'),
        color: document.getElementById('color'),
        synopsis: document.getElementById('synopsis'),
        synopsisCount: document.getElementById('synopsisCount'),
        icon: document.getElementById('icon'),
        iconPickerGrid: document.getElementById('iconPickerGrid'),
        addChapterBtn: document.getElementById('addChapterBtn'),
        chaptersContainer: document.getElementById('chaptersContainer'),
        submitBtn: document.getElementById('submitBtn'),

        // Preview modal
        previewModal: document.getElementById('previewModal'),
        previewBookTitle: document.getElementById('previewBookTitle'),
        previewChapterSelect: document.getElementById('previewChapterSelect'),
        closePreviewBtn: document.getElementById('closePreviewBtn'),
        previewChapterBadge: document.getElementById('previewChapterBadge'),
        previewChapterTitle: document.getElementById('previewChapterTitle'),
        previewChapterContent: document.getElementById('previewChapterContent'),

        // Import modal
        importChoiceModal: document.getElementById('importChoiceModal'),
        importChoiceDesc: document.getElementById('importChoiceDesc'),
        importMergeBtn: document.getElementById('importMergeBtn'),
        importReplaceBtn: document.getElementById('importReplaceBtn'),
        importCancelBtn: document.getElementById('importCancelBtn'),
    };

    // --- State ---
    let sessionBooks = [];
    let editingId = null;
    let sidebarFilter = '';
    let rowCounter = 0;
    let pendingImportBooks = null;
    const quillMap = new Map(); // rowId -> { quill, handler }

    function setDraftStatus(status) {
        if (status === 'dirty') {
            els.draftStatusPill.textContent = 'Saving...';
            els.draftStatusPill.className = 'hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-orange/15 border border-orange/40 text-orange-ink text-[10px] font-black uppercase tracking-wider shrink-0';
        } else {
            els.draftStatusPill.textContent = 'Draft Saved';
            els.draftStatusPill.className = 'hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-green/15 border border-green/40 text-green-ink text-[10px] font-black uppercase tracking-wider shrink-0';
        }
    }

    function readFormDraft() {
        const rows = Array.from(els.chaptersContainer.querySelectorAll('.chapter-row'));
        const chapters = rows.map((row) => {
            const entry = quillMap.get(row.id);
            const html = entry ? entry.quill.root.innerHTML : '';
            return {
                title: row.querySelector('.chap-title')?.value || '',
                detailedContent: U.sanitizeHtml(html),
            };
        });

        return {
            title: els.title.value || '',
            author: els.author.value || '',
            category: els.category.value || 'Pedagogy',
            color: els.color.value || 'green',
            icon: els.icon.value || 'book-open',
            synopsis: els.synopsis.value || '',
            chapters,
        };
    }

    function persistEditorStateNow() {
        U.writeJsonStorage(EDITOR_STORAGE_KEY, {
            sessionBooks,
            editingId,
            draft: readFormDraft(),
        });
        setDraftStatus('saved');
    }

    const scheduleDraftSave = U.debounce(() => {
        persistEditorStateNow();
    }, 260);

    function markDirty() {
        setDraftStatus('dirty');
        scheduleDraftSave();
        schedulePreviewUpdate();
    }

    // --- Quill Cleanup ---
    function destroyChapterQuill(rowId) {
        const entry = quillMap.get(rowId);
        if (!entry) return;
        try {
            entry.quill.off('text-change', entry.handler);
        } catch (_) {}
        quillMap.delete(rowId);
    }

    function clearAllChapters() {
        quillMap.forEach((_entry, rowId) => destroyChapterQuill(rowId));
        quillMap.clear();
        els.chaptersContainer.innerHTML = '';
    }

    // --- Live Preview & Meta ---
    function updateCategoryDatalist() {
        const cats = new Set(U.DEFAULT_CATEGORIES);
        for (let i = 0; i < sessionBooks.length; i++) {
            if (sessionBooks[i].category) cats.add(sessionBooks[i].category);
        }
        els.categoryOptions.innerHTML = Array.from(cats)
            .sort((a, b) => a.localeCompare(b))
            .map((cat) => `<option value="${U.escapeHtml(cat)}"></option>`)
            .join('');
    }

    function renderIconPicker() {
        els.iconPickerGrid.innerHTML = U.ICON_CHOICES.map((name) => `
            <button type="button" data-icon-choice="${name}" class="lib-icon-option" title="${name}" aria-label="Use ${name} icon">
                <i data-lucide="${name}" class="w-4 h-4"></i>
            </button>
        `).join('');
        U.refreshIcons(els.iconPickerGrid);
        syncIconPickerSelection();
    }

    function syncIconPickerSelection() {
        const active = U.safeIconName(els.icon.value, '');
        els.iconPickerGrid.querySelectorAll('.lib-icon-option').forEach((btn) => {
            btn.classList.toggle('is-selected', btn.dataset.iconChoice === active);
        });
    }

    function updateLiveCardPreview() {
        const title = els.title.value.trim() || 'Untitled Book';
        const author = els.author.value.trim() || 'Author Name';
        const category = els.category.value.trim() || 'Pedagogy';
        const color = U.getBookColor(els.color.value);
        const icon = U.safeIconName(els.icon.value, 'book-open');
        const synopsis = els.synopsis.value.trim() || 'Add a short summary to preview how this book card will look on the shelf.';

        const rows = els.chaptersContainer.querySelectorAll('.chapter-row');
        let totalWords = 0;
        for (let i = 0; i < rows.length; i++) {
            const entry = quillMap.get(rows[i].id);
            if (!entry) continue;
            const words = U.countWords(entry.quill.getText());
            totalWords += words;
            const metaBadge = rows[i].querySelector('.chap-meta-badge');
            if (metaBadge) {
                const mins = U.estimateReadMinutes(words);
                metaBadge.textContent = `${words}w · ~${mins} min`;
            }
        }
        const totalMins = U.estimateReadMinutes(totalWords);
        els.previewMetaStats.textContent = `${rows.length} ${rows.length === 1 ? 'chapter' : 'chapters'} · ${totalWords} words · ~${totalMins} min read`;
        els.synopsisCount.textContent = `${els.synopsis.value.length} / 240`;

        els.liveCardPreview.innerHTML = `
            <div class="lib-book-card">
                <div class="lib-card-cover ${color.bgClass} ${color.onClass}">
                    <span class="relative z-10 bg-card text-ink border-2 border-line px-2 py-0.5 rounded-lg text-[11px] font-heading font-bold uppercase tracking-wider truncate">
                        ${U.escapeHtml(category)}
                    </span>
                    <i data-lucide="${U.escapeHtml(icon)}" class="relative z-10 w-7 h-7 opacity-55"></i>
                </div>
                <div class="p-4 flex flex-col gap-1.5">
                    <h3 class="font-heading text-lg font-bold text-ink leading-snug truncate">${U.escapeHtml(title)}</h3>
                    <p class="text-xs font-extrabold text-ink-muted">by ${U.escapeHtml(author)}</p>
                    <p class="text-xs font-semibold text-ink-muted line-clamp-2">${U.escapeHtml(synopsis)}</p>
                    <p class="text-[11px] font-bold text-ink-muted pt-1">${rows.length} ${rows.length === 1 ? 'chapter' : 'chapters'} · ~${totalMins} min read</p>
                </div>
            </div>
        `;
        U.refreshIcons(els.liveCardPreview);
        syncIconPickerSelection();
    }

    const schedulePreviewUpdate = U.debounce(updateLiveCardPreview, 120);

    // --- Chapter Row Builder ---
    function updateChapterOrderUI() {
        const rows = Array.from(els.chaptersContainer.querySelectorAll('.chapter-row'));
        const total = rows.length;
        rows.forEach((row, idx) => {
            const num = row.querySelector('.chap-index-badge');
            if (num) num.textContent = `#${idx + 1}`;
            const upBtn = row.querySelector('[data-chap-action="up"]');
            const downBtn = row.querySelector('[data-chap-action="down"]');
            if (upBtn) upBtn.disabled = idx === 0;
            if (downBtn) downBtn.disabled = idx === total - 1;
        });
    }

    function createChapterRow(title = '', content = '', options = {}) {
        const rowId = `chap-${Date.now()}-${++rowCounter}`;
        const row = document.createElement('div');
        row.id = rowId;
        row.className = 'chapter-row bg-surface-muted border-2 border-line rounded-xl overflow-hidden shadow-hard-sm';
        row.innerHTML = `
            <div class="px-3.5 py-2.5 bg-card border-b-2 border-line-muted flex items-center justify-between gap-2 flex-wrap">
                <div class="flex items-center gap-2 min-w-0">
                    <span class="chap-index-badge bg-ink text-canvas font-mono text-[11px] font-bold px-2 py-0.5 rounded-md">#1</span>
                    <span class="chap-meta-badge font-mono text-[11px] font-bold text-ink-muted">0w · ~1 min</span>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                    <button type="button" data-chap-action="up" class="lib-icon-btn w-7 h-7" title="Move chapter up" aria-label="Move chapter up">
                        <i data-lucide="arrow-up" class="w-3.5 h-3.5"></i>
                    </button>
                    <button type="button" data-chap-action="down" class="lib-icon-btn w-7 h-7" title="Move chapter down" aria-label="Move chapter down">
                        <i data-lucide="arrow-down" class="w-3.5 h-3.5"></i>
                    </button>
                    <button type="button" data-chap-action="duplicate" class="lib-icon-btn w-7 h-7" title="Duplicate chapter" aria-label="Duplicate chapter">
                        <i data-lucide="copy" class="w-3.5 h-3.5"></i>
                    </button>
                    <button type="button" data-chap-action="collapse" class="lib-icon-btn w-7 h-7" title="Collapse or expand chapter" aria-label="Toggle chapter body">
                        <i data-lucide="chevron-up" class="w-3.5 h-3.5"></i>
                    </button>
                    <button type="button" data-chap-action="remove" class="lib-icon-btn w-7 h-7 text-pink-ink" title="Remove chapter" aria-label="Remove chapter">
                        <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                    </button>
                </div>
            </div>
            <div class="chap-body p-4 space-y-3">
                <div class="space-y-1">
                    <label class="text-[11px] font-black uppercase tracking-wider text-ink-muted">Chapter Title</label>
                    <input type="text" value="${U.escapeHtml(title)}" required placeholder="e.g. Warm-Ups That Work" class="lib-input w-full px-3 py-2 text-sm font-bold chap-title" />
                </div>
                <div class="space-y-1">
                    <label class="text-[11px] font-black uppercase tracking-wider text-ink-muted">Chapter Text</label>
                    <div id="editor-${rowId}" class="quill-editor"></div>
                </div>
            </div>
        `;

        if (options.afterRow && options.afterRow.parentNode === els.chaptersContainer) {
            options.afterRow.insertAdjacentElement('afterend', row);
        } else {
            els.chaptersContainer.appendChild(row);
        }

        const quill = new Quill(`#editor-${rowId}`, {
            theme: 'snow',
            placeholder: 'Write clear, scannable teaching notes...',
            modules: {
                toolbar: [
                    [{ header: [2, 3, false] }],
                    ['bold', 'italic', 'underline'],
                    [{ list: 'ordered' }, { list: 'bullet' }],
                    ['blockquote', 'link', 'clean'],
                ],
            },
        });

        if (content) {
            quill.root.innerHTML = U.sanitizeHtml(content);
        }

        const handler = () => markDirty();
        quill.on('text-change', handler);
        quillMap.set(rowId, { quill, handler });

        if (!options.batch) {
            updateChapterOrderUI();
            updateLiveCardPreview();
            U.refreshIcons(row);
        }
        return row;
    }

    async function removeChapterRow(row) {
        const titleVal = row.querySelector('.chap-title')?.value.trim() || '';
        const entry = quillMap.get(row.id);
        const bodyEmpty = entry ? U.countWords(entry.quill.getText()) === 0 : true;

        if (titleVal || !bodyEmpty) {
            const ok = typeof window.showConfirmModal === 'function'
                ? await window.showConfirmModal(`Remove "${titleVal || 'this chapter'}" from the book?`, {
                    title: 'Remove Chapter?',
                    confirmText: 'Remove',
                    cancelText: 'Keep',
                    icon: 'trash-2',
                    iconColor: 'red',
                })
                : true;
            if (!ok) return;
        }

        destroyChapterQuill(row.id);
        row.remove();
        updateChapterOrderUI();
        scheduleDraftSave.cancel();
        persistEditorStateNow();
        updateLiveCardPreview();
    }

    function moveChapterRow(row, direction) {
        if (direction === 'up' && row.previousElementSibling) {
            els.chaptersContainer.insertBefore(row, row.previousElementSibling);
        } else if (direction === 'down' && row.nextElementSibling) {
            els.chaptersContainer.insertBefore(row.nextElementSibling, row);
        } else {
            return;
        }
        updateChapterOrderUI();
        scheduleDraftSave.cancel();
        persistEditorStateNow();
    }

    function toggleCollapseRow(row, btn) {
        const body = row.querySelector('.chap-body');
        if (!body) return;
        const hidden = body.classList.toggle('hidden');
        btn.innerHTML = `<i data-lucide="${hidden ? 'chevron-down' : 'chevron-up'}" class="w-3.5 h-3.5"></i>`;
        U.refreshIcons(btn);
    }

    // --- Form Mode UI ---
    function setFormMode(mode, bookTitle) {
        els.formHeader.dataset.mode = mode;
        els.submitBtn.dataset.mode = mode;
        if (mode === 'edit') {
            els.formTitle.innerHTML = `<i data-lucide="square-pen" class="w-6 h-6 shrink-0"></i><span class="truncate">Editing: ${U.escapeHtml(bookTitle || 'Book')}</span>`;
            els.submitBtn.textContent = 'Update Book';
        } else {
            els.formTitle.innerHTML = `<i data-lucide="circle-plus" class="w-6 h-6 shrink-0"></i><span class="truncate">Add a New Book</span>`;
            els.submitBtn.textContent = 'Save Book';
        }
        U.refreshIcons(els.formHeader);
    }

    function resetForm(options = {}) {
        scheduleDraftSave.cancel();
        editingId = null;
        els.bookForm.reset();
        els.category.value = 'Pedagogy';
        els.color.value = 'green';
        els.icon.value = 'book-open';
        clearAllChapters();
        setFormMode('add');
        createChapterRow('', '', { batch: true });
        updateChapterOrderUI();
        U.refreshIcons(els.chaptersContainer);
        updateLiveCardPreview();
        if (!options.skipPersist) {
            persistEditorStateNow();
        }
        updateSessionList();
    }

    function editBook(id) {
        const book = sessionBooks.find((b) => String(b.id) === String(id));
        if (!book) return;

        scheduleDraftSave.cancel();
        editingId = book.id;
        setFormMode('edit', book.title);

        els.title.value = book.title || '';
        els.author.value = book.author || '';
        els.category.value = book.category || 'Pedagogy';
        els.color.value = U.BOOK_COLORS[book.color] ? book.color : 'green';
        els.icon.value = book.icon || 'book-open';
        els.synopsis.value = book.synopsis || '';

        clearAllChapters();
        const chapters = Array.isArray(book.chapters) && book.chapters.length > 0
            ? book.chapters
            : [{ title: '', detailedContent: '' }];
        chapters.forEach((c) => createChapterRow(c.title || '', c.detailedContent || '', { batch: true }));
        updateChapterOrderUI();
        U.refreshIcons(els.chaptersContainer);

        updateLiveCardPreview();
        persistEditorStateNow();
        updateSessionList();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function duplicateBook(id) {
        const book = sessionBooks.find((b) => String(b.id) === String(id));
        if (!book) return;
        const copy = {
            ...book,
            id: Date.now(),
            title: `${book.title} (Copy)`,
            chapters: (book.chapters || []).map((c) => ({ ...c })),
        };
        sessionBooks.push(copy);
        persistEditorStateNow();
        updateSessionList();
        U.showToast('Book duplicated!', 'success');
    }

    async function deleteBook(id) {
        const book = sessionBooks.find((b) => String(b.id) === String(id));
        if (!book) return;
        const confirmed = typeof window.showConfirmModal === 'function'
            ? await window.showConfirmModal(`Remove "${book.title}" from your library list?`, {
                title: 'Remove Book?',
                confirmText: 'Remove',
                cancelText: 'Keep',
                icon: 'trash-2',
                iconColor: 'red',
            })
            : true;
        if (!confirmed) return;

        scheduleDraftSave.cancel();
        sessionBooks = sessionBooks.filter((b) => String(b.id) !== String(id));
        if (editingId !== null && String(editingId) === String(id)) {
            resetForm();
        } else {
            persistEditorStateNow();
            updateSessionList();
        }
        updateCategoryDatalist();
        U.showToast('Book removed.', 'info');
    }

    function saveBook(e) {
        e.preventDefault();
        scheduleDraftSave.cancel();

        const title = els.title.value.trim();
        const author = els.author.value.trim();
        const synopsis = els.synopsis.value.trim();
        if (!title || !author || !synopsis) {
            U.showToast('Please fill in the book title, author, and short summary.', 'warning');
            (!title ? els.title : !author ? els.author : els.synopsis).focus();
            return;
        }

        const rows = Array.from(els.chaptersContainer.querySelectorAll('.chapter-row'));
        if (rows.length === 0) {
            U.showToast('Add at least one chapter before saving.', 'warning');
            return;
        }

        const chapters = [];
        for (let i = 0; i < rows.length; i++) {
            const titleInput = rows[i].querySelector('.chap-title');
            const chapTitle = titleInput ? titleInput.value.trim() : '';
            const entry = quillMap.get(rows[i].id);
            const rawHtml = entry ? entry.quill.root.innerHTML : '';
            const cleanHtml = U.sanitizeHtml(rawHtml);

            if (!chapTitle) {
                U.showToast(`Chapter #${i + 1} needs a title.`, 'warning');
                titleInput?.focus();
                return;
            }
            if (U.isRichTextEmpty(cleanHtml)) {
                U.showToast(`Chapter #${i + 1} needs some text content.`, 'warning');
                entry?.quill.focus();
                return;
            }
            chapters.push({ title: chapTitle, detailedContent: cleanHtml });
        }

        const bookData = {
            id: editingId ?? Date.now(),
            title,
            author,
            category: els.category.value.trim() || 'Pedagogy',
            color: U.BOOK_COLORS[els.color.value] ? els.color.value : 'blue',
            icon: U.safeIconName(els.icon.value, 'book-open'),
            synopsis,
            chapters,
        };

        if (editingId !== null) {
            const idx = sessionBooks.findIndex((b) => String(b.id) === String(editingId));
            if (idx >= 0) sessionBooks[idx] = bookData;
            else sessionBooks.push(bookData);
            U.showToast(`Updated "${bookData.title}"!`, 'success');
        } else {
            sessionBooks.push(bookData);
            U.showToast(`Added "${bookData.title}"!`, 'success');
        }

        updateCategoryDatalist();
        resetForm();
    }

    // --- Sidebar List ---
    function updateSessionList() {
        els.bookCount.textContent = String(sessionBooks.length);
        const q = sidebarFilter.trim().toLowerCase();
        const filtered = q
            ? sessionBooks.filter((b) =>
                String(b.title || '').toLowerCase().includes(q) ||
                String(b.author || '').toLowerCase().includes(q) ||
                String(b.category || '').toLowerCase().includes(q)
            )
            : sessionBooks;

        if (filtered.length === 0) {
            els.sessionList.innerHTML = `<p class="text-center text-ink-muted py-10 font-bold text-sm">${sessionBooks.length === 0 ? 'No books loaded yet.' : 'No books match your filter.'}</p>`;
            return;
        }

        els.sessionList.innerHTML = filtered.map((b) => {
            const color = U.getBookColor(b.color);
            const isEditing = editingId !== null && String(editingId) === String(b.id);
            const chapCount = Array.isArray(b.chapters) ? b.chapters.length : 0;
            return `
                <div class="bg-canvas text-ink border-2 ${isEditing ? 'border-blue ring-2 ring-blue/25' : 'border-line'} rounded-xl p-3 shadow-hard-sm flex items-center gap-2.5">
                    <span class="w-8 h-8 rounded-lg ${color.bgClass} ${color.onClass} border border-line flex items-center justify-center shrink-0">
                        <i data-lucide="${U.escapeHtml(U.safeIconName(b.icon, 'book-open'))}" class="w-4 h-4"></i>
                    </span>
                    <div class="min-w-0 flex-1">
                        <p class="font-bold truncate text-sm leading-tight">${U.escapeHtml(b.title)}</p>
                        <p class="text-[11px] font-extrabold text-ink-muted truncate">${U.escapeHtml(b.category)} · ${chapCount} ch.</p>
                    </div>
                    <div class="flex gap-1 shrink-0">
                        <button type="button" data-action="edit" data-book-id="${U.escapeHtml(b.id)}" class="lib-icon-btn w-7 h-7" title="Edit book" aria-label="Edit ${U.escapeHtml(b.title)}">
                            <i data-lucide="pen-line" class="w-3.5 h-3.5"></i>
                        </button>
                        <button type="button" data-action="duplicate" data-book-id="${U.escapeHtml(b.id)}" class="lib-icon-btn w-7 h-7" title="Duplicate book" aria-label="Duplicate ${U.escapeHtml(b.title)}">
                            <i data-lucide="copy" class="w-3.5 h-3.5"></i>
                        </button>
                        <button type="button" data-action="delete" data-book-id="${U.escapeHtml(b.id)}" class="lib-icon-btn w-7 h-7 text-pink-ink" title="Remove book" aria-label="Remove ${U.escapeHtml(b.title)}">
                            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                        </button>
                    </div>
                </div>
            `;
        }).join('');
        U.refreshIcons(els.sessionList);
    }

    // --- Export / Import ---
    function exportJson() {
        if (sessionBooks.length === 0) {
            U.showToast('Add at least one book before saving.', 'warning');
            return;
        }
        const blob = new Blob([JSON.stringify(sessionBooks, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = 'books.json';
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        U.showToast('Saved books.json!', 'success');
    }

    async function copyJson() {
        if (sessionBooks.length === 0) {
            U.showToast('Nothing to copy yet.', 'warning');
            return;
        }
        try {
            await navigator.clipboard.writeText(JSON.stringify(sessionBooks, null, 2));
            U.showToast('Library data copied!', 'success');
        } catch (_) {
            U.showToast('Could not copy automatically.', 'warning');
        }
    }

    function openImportChoice(booksArray) {
        pendingImportBooks = booksArray;
        els.importChoiceDesc.textContent = `Found ${booksArray.length} ${booksArray.length === 1 ? 'book' : 'books'}. Merge with your current ${sessionBooks.length} books or replace everything?`;
        els.importChoiceModal.classList.remove('hidden');
        els.importChoiceModal.classList.add('flex');
    }

    function closeImportChoice() {
        pendingImportBooks = null;
        els.importChoiceModal.classList.add('hidden');
        els.importChoiceModal.classList.remove('flex');
    }

    function applyImport(mode) {
        if (!Array.isArray(pendingImportBooks)) return;
        const incoming = pendingImportBooks;
        closeImportChoice();

        if (mode === 'replace') {
            sessionBooks = incoming;
            if (editingId !== null && !sessionBooks.some((b) => String(b.id) === String(editingId))) {
                editingId = null;
                setFormMode('add');
            }
            U.showToast(`Loaded ${incoming.length} books!`, 'success');
        } else {
            const byId = new Map(sessionBooks.map((b, idx) => [String(b.id), idx]));
            let added = 0;
            let updated = 0;
            incoming.forEach((book) => {
                const key = String(book.id);
                if (byId.has(key)) {
                    sessionBooks[byId.get(key)] = book;
                    updated++;
                } else {
                    sessionBooks.push(book);
                    added++;
                }
            });
            U.showToast(`Merged: ${added} added, ${updated} updated.`, 'success');
        }

        updateCategoryDatalist();
        persistEditorStateNow();
        updateSessionList();
    }

    function handleImportFile(file) {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            try {
                const parsed = JSON.parse(String(ev.target.result || ''));
                if (!Array.isArray(parsed)) throw new Error('Expected a list of books');
                const normalized = parsed
                    .map((item, idx) => U.normalizeBook(item, Date.now() + idx))
                    .filter(Boolean);
                if (normalized.length === 0) throw new Error('No valid books found');

                if (sessionBooks.length === 0) {
                    pendingImportBooks = normalized;
                    applyImport('replace');
                } else {
                    openImportChoice(normalized);
                }
            } catch (err) {
                U.showToast('Please choose a valid library backup (.json) file.', 'error');
            }
        };
        reader.onerror = () => U.showToast('Could not read that file.', 'error');
        reader.readAsText(file);
    }

    async function reloadStarterLibrary() {
        const confirmed = typeof window.showConfirmModal === 'function'
            ? await window.showConfirmModal('Replace your current book list with the starter books.json library?', {
                title: 'Restore Starter Library?',
                confirmText: 'Restore',
                cancelText: 'Cancel',
                icon: 'rotate-ccw',
                iconColor: 'orange',
            })
            : true;
        if (!confirmed) return;

        try {
            const res = await fetch('books.json');
            if (!res.ok) throw new Error('Failed to load books.json');
            const initial = await res.json();
            if (!Array.isArray(initial)) throw new Error('Invalid books.json');
            sessionBooks = initial.map((item, idx) => U.normalizeBook(item, idx + 1)).filter(Boolean);
            updateCategoryDatalist();
            resetForm();
            U.showToast('Starter library restored!', 'success');
        } catch (_) {
            U.showToast('Could not load starter books.json.', 'error');
        }
    }

    // --- Reader Preview Modal ---
    function renderPreviewChapter(idx) {
        const draft = readFormDraft();
        const chapters = draft.chapters.length > 0 ? draft.chapters : [{ title: 'Untitled Chapter', detailedContent: '' }];
        const safeIdx = Math.max(0, Math.min(chapters.length - 1, idx));
        const chap = chapters[safeIdx];
        els.previewChapterBadge.textContent = `Chapter ${safeIdx + 1} of ${chapters.length}`;
        els.previewChapterTitle.textContent = chap.title.trim() || `Chapter ${safeIdx + 1}`;
        els.previewChapterContent.innerHTML = U.isRichTextEmpty(chap.detailedContent)
            ? '<p>Start writing in this chapter to preview it here.</p>'
            : U.sanitizeHtml(chap.detailedContent);
    }

    function openPreviewModal() {
        const draft = readFormDraft();
        els.previewBookTitle.textContent = draft.title.trim() || 'Untitled Book';
        const chapters = draft.chapters.length > 0 ? draft.chapters : [{ title: 'Untitled Chapter' }];
        els.previewChapterSelect.innerHTML = chapters
            .map((c, idx) => `<option value="${idx}">Ch. ${idx + 1}: ${U.escapeHtml(c.title.trim() || 'Untitled')}</option>`)
            .join('');
        renderPreviewChapter(0);
        els.previewModal.classList.remove('hidden');
        els.previewModal.classList.add('flex');
        document.body.classList.add('modal-open');
    }

    function closePreviewModal() {
        els.previewModal.classList.add('hidden');
        els.previewModal.classList.remove('flex');
        document.body.classList.remove('modal-open');
    }

    // --- Event Binding ---
    function bindEvents() {
        els.themeToggleBtn.addEventListener('click', () => U.toggleTheme(THEME_KEY));
        els.newBookBtn.addEventListener('click', () => {
            resetForm();
            els.title.focus();
        });
        els.resetFormBtn.addEventListener('click', () => resetForm());
        els.previewBookBtn.addEventListener('click', openPreviewModal);
        els.closePreviewBtn.addEventListener('click', closePreviewModal);
        els.previewModal.addEventListener('click', (e) => {
            if (e.target === els.previewModal) closePreviewModal();
        });
        els.previewChapterSelect.addEventListener('change', (e) => {
            renderPreviewChapter(parseInt(e.target.value, 10));
        });

        els.exportJsonBtn.addEventListener('click', exportJson);
        els.copyJsonBtn.addEventListener('click', copyJson);
        els.reloadDefaultsBtn.addEventListener('click', reloadStarterLibrary);

        els.importJson.addEventListener('change', (e) => {
            const file = e.target.files?.[0];
            handleImportFile(file);
            e.target.value = '';
        });

        // Drag-and-drop JSON import
        ['dragenter', 'dragover'].forEach((evtName) => {
            els.jsonDropzone.addEventListener(evtName, (e) => {
                e.preventDefault();
                els.jsonDropzone.classList.add('is-dragover');
            });
        });
        ['dragleave', 'drop'].forEach((evtName) => {
            els.jsonDropzone.addEventListener(evtName, (e) => {
                e.preventDefault();
                els.jsonDropzone.classList.remove('is-dragover');
            });
        });
        els.jsonDropzone.addEventListener('drop', (e) => {
            const file = e.dataTransfer?.files?.[0];
            handleImportFile(file);
        });

        els.importMergeBtn.addEventListener('click', () => applyImport('merge'));
        els.importReplaceBtn.addEventListener('click', () => applyImport('replace'));
        els.importCancelBtn.addEventListener('click', closeImportChoice);
        els.importChoiceModal.addEventListener('click', (e) => {
            if (e.target === els.importChoiceModal) closeImportChoice();
        });

        const debouncedSidebar = U.debounce(() => {
            sidebarFilter = els.sidebarSearchInput.value;
            updateSessionList();
        }, 100);
        els.sidebarSearchInput.addEventListener('input', debouncedSidebar);

        els.sessionList.addEventListener('click', (e) => {
            const btn = e.target.closest('button[data-action]');
            if (!btn || !btn.dataset.bookId) return;
            const { action, bookId } = btn.dataset;
            if (action === 'edit') editBook(bookId);
            else if (action === 'duplicate') duplicateBook(bookId);
            else if (action === 'delete') deleteBook(bookId);
        });

        els.bookForm.addEventListener('submit', saveBook);
        els.bookForm.addEventListener('input', markDirty);
        els.bookForm.addEventListener('change', markDirty);

        els.iconPickerGrid.addEventListener('click', (e) => {
            const btn = e.target.closest('button[data-icon-choice]');
            if (!btn) return;
            els.icon.value = btn.dataset.iconChoice;
            markDirty();
        });

        els.addChapterBtn.addEventListener('click', () => {
            const row = createChapterRow();
            row.querySelector('.chap-title')?.focus();
            markDirty();
        });

        els.chaptersContainer.addEventListener('click', (e) => {
            const btn = e.target.closest('button[data-chap-action]');
            if (!btn) return;
            const row = btn.closest('.chapter-row');
            if (!row) return;
            const action = btn.dataset.chapAction;
            if (action === 'remove') {
                removeChapterRow(row);
            } else if (action === 'up') {
                moveChapterRow(row, 'up');
            } else if (action === 'down') {
                moveChapterRow(row, 'down');
            } else if (action === 'collapse') {
                toggleCollapseRow(row, btn);
            } else if (action === 'duplicate') {
                const titleVal = row.querySelector('.chap-title')?.value || '';
                const entry = quillMap.get(row.id);
                const contentVal = entry ? entry.quill.root.innerHTML : '';
                createChapterRow(titleVal ? `${titleVal} (Copy)` : '', contentVal, { afterRow: row });
                markDirty();
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (!els.importChoiceModal.classList.contains('hidden')) closeImportChoice();
                else if (!els.previewModal.classList.contains('hidden')) closePreviewModal();
            }
        });

        window.addEventListener('beforeunload', () => {
            scheduleDraftSave.flush();
        });
    }

    // --- Init ---
    async function init() {
        await requireAdmin();
        document.body.classList.remove('opacity-0');

        renderIconPicker();
        bindEvents();

        const restored = U.readJsonStorage(EDITOR_STORAGE_KEY, null);
        if (restored && Array.isArray(restored.sessionBooks)) {
            sessionBooks = restored.sessionBooks.map((item, idx) => U.normalizeBook(item, idx + 1)).filter(Boolean);
        } else {
            try {
                const res = await fetch('books.json');
                if (res.ok) {
                    const initialBooks = await res.json();
                    if (Array.isArray(initialBooks)) {
                        sessionBooks = initialBooks.map((item, idx) => U.normalizeBook(item, idx + 1)).filter(Boolean);
                    }
                }
            } catch (_) {}
        }

        updateCategoryDatalist();

        if (restored && restored.draft && typeof restored.draft === 'object') {
            if (restored.editingId !== undefined && restored.editingId !== null) {
                editingId = restored.editingId;
                setFormMode('edit', restored.draft.title || '');
            } else {
                setFormMode('add');
            }
            els.title.value = restored.draft.title || '';
            els.author.value = restored.draft.author || '';
            els.category.value = restored.draft.category || 'Pedagogy';
            els.color.value = U.BOOK_COLORS[restored.draft.color] ? restored.draft.color : 'green';
            els.icon.value = restored.draft.icon || 'book-open';
            els.synopsis.value = restored.draft.synopsis || '';

            const chapters = Array.isArray(restored.draft.chapters) && restored.draft.chapters.length > 0
                ? restored.draft.chapters
                : [{ title: '', detailedContent: '' }];
            chapters.forEach((c) => createChapterRow(c.title || '', c.detailedContent || '', { batch: true }));
        } else {
            setFormMode('add');
            els.category.value = 'Pedagogy';
            els.color.value = 'green';
            els.icon.value = 'book-open';
            createChapterRow('', '', { batch: true });
        }

        updateChapterOrderUI();
        updateSessionList();
        updateLiveCardPreview();
        U.refreshIcons();
        setDraftStatus('saved');
    }

    window.toggleTheme = () => U.toggleTheme(THEME_KEY);
    document.addEventListener('DOMContentLoaded', init);
})();
