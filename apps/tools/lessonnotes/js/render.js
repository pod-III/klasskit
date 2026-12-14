'use strict';

Object.assign(app, {
        /* ========================================================
           LAZY IMAGE PREPARATION & NON-BLOCKING HYDRATION
           ======================================================== */
        prepareHtmlForLazyImages(html) {
            if (!html) return '';
            const safe = sanitizeNoteHtml(html);
            return safe.replace(/<img\b([^>]*)>/gi, (full, attrs) => {
                const srcMatch = attrs.match(/\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
                if (!srcMatch) return full;
                const srcVal = srcMatch[1] ?? srcMatch[2] ?? srcMatch[3] ?? '';
                if (!srcVal) return full;
                const isIdb = srcVal.startsWith('idb://');
                const isCloud = srcVal.includes('klasskit-media') || srcVal.startsWith('kkmedia://');
                if (!isIdb && !isCloud) {
                    return full;
                }
                const cleanedAttrs = attrs
                    .replace(/\ssrc\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i, '')
                    .replace(/\sdata-lazy-src\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i, '')
                    .replace(/\sdata-lazy-pending\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i, '');
                return `<img data-lazy-src="${escapeHtml(srcVal)}" data-lazy-pending="true" loading="lazy" decoding="async"${cleanedAttrs}>`;
            });
        },

        async loadNoteContentIntoEditor(rawHtml, token, readOnly = false) {
            this.revokeActiveBlobUrls();
            this.cloudUrlMap.clear();

            const deferredHtml = this.prepareHtmlForLazyImages(rawHtml);

            if (this.quill) {
                this.isProgrammaticLoad = true;
                this.quill.root.innerHTML = deferredHtml;
                if (typeof this.quill.update === 'function') this.quill.update('silent');
                if (this.quill.history && typeof this.quill.history.clear === 'function') {
                    this.quill.history.clear();
                }
                if (readOnly) this.quill.disable();
                else this.quill.enable();
                this.isProgrammaticLoad = false;
            }

            const mdTextarea = document.getElementById('mdEditorTextarea');
            if (mdTextarea) {
                this.isProgrammaticLoad = true;
                mdTextarea.value = this.htmlToMarkdown(rawHtml || '');
                mdTextarea.readOnly = Boolean(readOnly);
                this.isProgrammaticLoad = false;
                if (this.editorMode === 'md' && this.mdShowPreview) {
                    this.updateMdPreview();
                }
            }

            // Hydrate images after DOM paints text cleanly
            await this.hydrateEditorImages(token);
        },

        async hydrateEditorImages(token) {
            if (!this.quill || !this.quill.root) return;
            await this.hydrateImagesInContainer(this.quill.root, token);
        },

        async hydrateImagesInContainer(container, token) {
            if (!container) return;
            const imgs = Array.from(container.querySelectorAll('img[data-lazy-src], img[src^="idb://"], img[src*="klasskit-media"], img[src^="kkmedia://"]'));
            if (!imgs.length) return;

            const idbElements = [];
            const cloudElements = [];

            imgs.forEach((imgEl) => {
                const rawSrc = imgEl.getAttribute('data-lazy-src') || imgEl.getAttribute('src');
                if (!rawSrc) return;
                if (rawSrc.startsWith('idb://')) {
                    idbElements.push({ el: imgEl, id: rawSrc.slice('idb://'.length) });
                } else if (rawSrc.includes('klasskit-media') || rawSrc.startsWith('kkmedia://')) {
                    cloudElements.push({ el: imgEl, url: rawSrc });
                }
            });

            // 1. Resolve unique IDB images in parallel
            const uniqueIds = Array.from(new Set(idbElements.map((item) => item.id)));
            const idbResolved = new Map();
            await Promise.all(uniqueIds.map(async (imgId) => {
                try {
                    const data = await LessonDB.getImage(imgId);
                    if (!data) return;
                    const blob = new Blob([data.data], { type: data.type });
                    const blobUrl = URL.createObjectURL(blob);
                    idbResolved.set(imgId, blobUrl);
                } catch (e) {
                    console.warn('Could not hydrate local image:', imgId);
                }
            }));

            if (this.activeLoadToken !== token) {
                idbResolved.forEach((url) => {
                    try { URL.revokeObjectURL(url); } catch (e) { }
                });
                return;
            }

            idbElements.forEach(({ el, id }) => {
                const resolved = idbResolved.get(id);
                if (resolved) {
                    this.blobUrlMap.set(resolved, id);
                    el.setAttribute('src', resolved);
                    el.removeAttribute('data-lazy-src');
                    el.removeAttribute('data-lazy-pending');
                }
            });

            // 2. Batch-sign cloud images
            if (cloudElements.length > 0) {
                const uniqueUrls = Array.from(new Set(cloudElements.map((c) => c.url)));
                const urlMap = new Map();

                if (typeof resolveMediaUrls === 'function') {
                    try {
                        const signed = await resolveMediaUrls(uniqueUrls);
                        uniqueUrls.forEach((orig, i) => {
                            if (signed && signed[i]) urlMap.set(orig, signed[i]);
                        });
                    } catch (e) {
                        console.warn('Batch cloud image resolve failed:', e);
                    }
                } else if (typeof resolveMediaUrl === 'function') {
                    await Promise.all(uniqueUrls.map(async (orig) => {
                        try {
                            const signed = await resolveMediaUrl(orig);
                            if (signed) urlMap.set(orig, signed);
                        } catch (e) { }
                    }));
                }

                if (this.activeLoadToken !== token) return;

                cloudElements.forEach(({ el, url }) => {
                    const signed = urlMap.get(url) || url;
                    if (signed !== url) this.cloudUrlMap.set(signed, url);
                    el.setAttribute('src', signed);
                    el.removeAttribute('data-lazy-src');
                    el.removeAttribute('data-lazy-pending');
                });
            }
        },

        revokeActiveBlobUrls() {
            this.blobUrlMap.forEach((_id, url) => {
                try { URL.revokeObjectURL(url); } catch (e) { }
            });
            this.blobUrlMap.clear();
        },

        getContentForSave() {
            if (this.editorMode === 'md') {
                const mdText = document.getElementById('mdEditorTextarea')?.value ?? '';
                return this.markdownToHtml(mdText);
            }
            if (!this.quill || !this.quill.root) return '';
            let html = this.quill.root.innerHTML || '';

            // Restore unhydrated lazy placeholders so fast edits never lose pending images
            html = html.replace(/<img\b([^>]*)>/gi, (full, attrs) => {
                const lazyMatch = attrs.match(/\sdata-lazy-src\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
                if (!lazyMatch) return full;
                const origSrc = decodeBasicEntities(lazyMatch[1] ?? lazyMatch[2] ?? lazyMatch[3] ?? '');
                if (!origSrc) return full;
                const cleaned = attrs
                    .replace(/\ssrc\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i, '')
                    .replace(/\sdata-lazy-src\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i, '')
                    .replace(/\sdata-lazy-pending\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i, '');
                return `<img src="${escapeHtml(origSrc)}"${cleaned}>`;
            });

            this.blobUrlMap.forEach((id, blobUrl) => {
                html = html.split(blobUrl).join(`idb://${id}`);
            });

            this.cloudUrlMap.forEach((origUrl, signedUrl) => {
                const baseOriginal = origUrl.split('?')[0];
                html = html.split(signedUrl).join(baseOriginal);
            });

            return html;
        },

        async ensureImageCompression() {
            if (typeof window.imageCompression === 'function') return window.imageCompression;
            try {
                await loadExternalScript(IMAGE_COMPRESSION_SRC, () => typeof window.imageCompression === 'function');
                return typeof window.imageCompression === 'function' ? window.imageCompression : null;
            } catch (e) {
                return null;
            }
        },

        async compressIfNeeded(file) {
            if (!file || file.type === 'image/gif' || file.size < 160 * 1024) return file;
            const compressor = await this.ensureImageCompression();
            if (!compressor) return file;
            try {
                return await compressor(file, {
                    maxSizeMB: 0.8,
                    maxWidthOrHeight: 1600,
                    useWebWorker: true
                });
            } catch (e) {
                return file;
            }
        },

        handleImageInsert() {
            document.getElementById('imageInput')?.click();
        },

        async processImageInput(inputEl) {
            const file = inputEl?.files?.[0];
            if (!file) return;
            try {
                const processed = await this.compressIfNeeded(file);
                const user = (typeof getCloudUser === 'function') ? await getCloudUser() : null;
                const activeOwnerId = this.mode === 'buffer' ? (this.activeBufferId || 'buffer') : (this.currentNoteId || 'note');

                if (user && !user.is_sandbox && typeof uploadMedia === 'function' && this.mode !== 'buffer') {
                    const url = await uploadMedia(processed, 'lesson_note', activeOwnerId);
                    const range = this.quill.getSelection(true) || { index: this.quill.getLength() };
                    this.quill.insertEmbed(range.index, 'image', url, 'user');
                    this.quill.setSelection(range.index + 1, 0);
                } else {
                    const id = `img_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
                    const buf = await processed.arrayBuffer();
                    await LessonDB.putImage(id, buf, processed.type || file.type || 'image/png');
                    const blob = new Blob([buf], { type: processed.type || file.type || 'image/png' });
                    const blobUrl = URL.createObjectURL(blob);
                    this.blobUrlMap.set(blobUrl, id);
                    const range = this.quill.getSelection(true) || { index: this.quill.getLength() };
                    this.quill.insertEmbed(range.index, 'image', blobUrl, 'user');
                    this.quill.setSelection(range.index + 1, 0);
                }
            } catch (err) {
                console.error('Image insert failed:', err);
                this.showToast('Could not insert image', 'error');
            }
            if (inputEl) inputEl.value = '';
        },

        async convertBase64ImagesToIDB() {
            if (!this.quill || !this.quill.root) return;
            const images = Array.from(this.quill.root.querySelectorAll('img[src^="data:"]'));
            if (!images.length) return;

            const user = (typeof getCloudUser === 'function') ? await getCloudUser() : null;
            const canUpload = Boolean(user && !user.is_sandbox && typeof uploadMedia === 'function' && this.mode !== 'buffer');

            for (const img of images) {
                const src = img.getAttribute('src') || '';
                const match = src.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/i);
                if (!match) continue;
                try {
                    const mimeType = match[1];
                    const arrayBuffer = base64ToArrayBuffer(match[2]);
                    const blob = new Blob([arrayBuffer], { type: mimeType });
                    const file = new File([blob], `pasted_${Date.now()}.webp`, { type: mimeType });

                    if (canUpload) {
                        const url = await uploadMedia(file, 'lesson_note', this.currentNoteId || 'note');
                        img.setAttribute('src', url);
                    } else {
                        const id = `img_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
                        await LessonDB.putImage(id, arrayBuffer, mimeType);
                        const blobUrl = URL.createObjectURL(blob);
                        this.blobUrlMap.set(blobUrl, id);
                        img.setAttribute('src', blobUrl);
                    }
                } catch (e) {
                    console.warn('Pasted image conversion skipped:', e);
                }
            }
        },


        /* ========================================================
           PAGINATED SIDEBAR RENDERING & ON-DEMAND DEEP SEARCH
           ======================================================== */
        sortNotes(list) {
            const sorted = [...list];
            switch (this.sortMode) {
                case 'date-desc': return sorted.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
                case 'date-asc': return sorted.sort((a, b) => (a.updatedAt || 0) - (b.updatedAt || 0));
                case 'title-asc': return sorted.sort((a, b) => (a.title || 'Untitled').localeCompare(b.title || 'Untitled'));
                case 'title-desc': return sorted.sort((a, b) => (b.title || 'Untitled').localeCompare(a.title || 'Untitled'));
                case 'manual': return sorted.sort((a, b) => (a.sortOrder ?? 9999) - (b.sortOrder ?? 9999));
                default: return sorted;
            }
        },

        toggleSortDropdown() {
            const dropdown = document.getElementById('sortDropdown');
            if (!dropdown) return;
            dropdown.classList.toggle('is-hidden');
            if (!dropdown.classList.contains('is-hidden')) {
                this.safeCreateIcons(dropdown);
            }
        },

        async setSortMode(mode) {
            this.sortMode = mode;
            this.saveUiState();
            await LessonDB.putSetting(SETTINGS_KEYS.SORT_MODE, mode);
            this.updateSortDropdownUI();
            document.getElementById('sortDropdown')?.classList.add('is-hidden');
            this.renderNotesList();
            const labels = { 'date-desc': 'Newest', 'date-asc': 'Oldest', 'title-asc': 'A to Z', 'title-desc': 'Z to A', manual: 'Manual' };
            this.showToast(`Sorted: ${labels[mode] || mode}`, 'info');
        },

        updateSortDropdownUI() {
            document.querySelectorAll('#sortDropdown button').forEach((btn) => {
                btn.classList.toggle('active-sort', btn.dataset.sort === this.sortMode);
            });
        },

        clearSearch() {
            const searchEl = document.getElementById('searchInput');
            if (searchEl) searchEl.value = '';
            document.getElementById('clearSearchBtn')?.classList.add('is-hidden');
            this.deepSearchHits = null;
            this.deepSearchToken++;
            this.visibleCounts.delete('flat');
            this.renderNotesList();
        },

        async runDeepContentSearch() {
            const query = (document.getElementById('searchInput')?.value || '').trim();
            if (!query) return;

            const token = ++this.deepSearchToken;
            const statusEl = document.getElementById('deepSearchStatus');
            if (statusEl) statusEl.textContent = 'Scanning note bodies...';

            const hits = await LessonDB.searchBodiesViaCursor(query, () => this.deepSearchToken !== token);
            if (this.deepSearchToken !== token) return;

            this.deepSearchHits = hits;
            this.renderNotesList();
        },

        loadMoreNotes(groupKey) {
            const key = groupKey || 'flat';
            const isFolder = key.startsWith('folder:');
            const currentLimit = this.visibleCounts.get(key) || (isFolder ? FOLDER_PAGE_SIZE : PAGE_SIZE);
            this.visibleCounts.set(key, currentLimit + PAGE_SIZE);
            this.renderNotesList();
        },

        createLoadMoreButton(remaining, groupKey) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'w-full mt-1.5 py-1.5 px-3 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-600 text-xs font-extrabold text-blue hover:bg-blue/10 hover:border-blue transition-colors flex items-center justify-center gap-1.5 cursor-pointer';
            btn.innerHTML = `<i data-lucide="chevrons-down" class="w-3.5 h-3.5"></i><span>Show more (${remaining} left)</span>`;
            btn.onclick = () => this.loadMoreNotes(groupKey);
            return btn;
        },

        renderNotesList() {
            const list = document.getElementById('notesList');
            if (!list) return;

            const search = (document.getElementById('searchInput')?.value || '').trim().toLowerCase();
            const deepBanner = document.getElementById('deepSearchBanner');
            const deepStatus = document.getElementById('deepSearchStatus');
            const deepBtn = document.getElementById('deepSearchBtn');

            if (deepBanner) {
                const showDeep = Boolean(search && this.mode === 'notes');
                deepBanner.classList.toggle('is-hidden', !showDeep);
                if (showDeep && deepStatus && deepBtn) {
                    if (this.deepSearchHits) {
                        deepStatus.textContent = `Full-text search active (${this.deepSearchHits.size} match${this.deepSearchHits.size === 1 ? '' : 'es'})`;
                        deepBtn.classList.add('is-hidden');
                    } else {
                        deepStatus.textContent = 'Searched titles & snippets';
                        deepBtn.classList.remove('is-hidden');
                    }
                }
            }

            list.innerHTML = '';

            // 1. 3-Day Buffer Mode
            if (this.mode === 'buffer') {
                const filtered = this.bufferNotes.filter((b) => {
                    if (!search) return true;
                    return (b.title || 'Untitled').toLowerCase().includes(search) ||
                        (b.preview || '').toLowerCase().includes(search);
                });

                if (!filtered.length) {
                    list.innerHTML = `
                        <div class="p-6 text-center space-y-2">
                            <i data-lucide="hourglass" class="w-8 h-8 text-orange/60 mx-auto"></i>
                            <p class="text-xs font-extrabold text-slate-400">${search ? 'No matching scratchpad notes.' : 'No temporary notes right now. Click 3d to start one!'}</p>
                        </div>
                    `;
                    this.safeCreateIcons(list);
                    return;
                }

                const limit = this.visibleCounts.get('flat') || PAGE_SIZE;
                const slice = filtered.slice(0, limit);
                const fragment = document.createDocumentFragment();
                slice.forEach((b) => fragment.appendChild(this.buildBufferItem(b)));
                if (filtered.length > limit) {
                    fragment.appendChild(this.createLoadMoreButton(filtered.length - limit, 'flat'));
                }
                list.appendChild(fragment);
                this.safeCreateIcons(list);
                return;
            }

            // 2. Permanent Notes or Trash Mode (metadata-only index)
            const modeFiltered = this.noteIndex.filter((n) => (this.mode === 'trash' ? n.deleted === true : n.deleted !== true));

            if (search || this.mode === 'trash') {
                const filtered = modeFiltered.filter((n) => {
                    if (!search) return true;
                    if (this.deepSearchHits && this.deepSearchHits.has(n.id)) return true;
                    return (n.title || 'Untitled').toLowerCase().includes(search) ||
                        (n.preview || '').toLowerCase().includes(search);
                });

                if (!filtered.length) {
                    const icon = this.mode === 'trash' ? 'trash-2' : (search ? 'search' : 'pen-tool');
                    const msg = this.mode === 'trash'
                        ? 'Trash is empty'
                        : (search ? 'No matching titles or snippets' : 'No notes yet');
                    list.innerHTML = `
                        <div class="p-6 text-center space-y-2">
                            <i data-lucide="${icon}" class="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto"></i>
                            <p class="text-xs font-extrabold text-slate-400">${msg}</p>
                        </div>
                    `;
                    this.safeCreateIcons(list);
                    return;
                }

                const sorted = this.sortNotes(filtered).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
                const limit = this.visibleCounts.get('flat') || PAGE_SIZE;
                const slice = sorted.slice(0, limit);
                const fragment = document.createDocumentFragment();
                slice.forEach((n) => fragment.appendChild(this.buildNoteItem(n, sorted)));
                if (sorted.length > limit) {
                    fragment.appendChild(this.createLoadMoreButton(sorted.length - limit, 'flat'));
                }
                list.appendChild(fragment);
                this.safeCreateIcons(list);
                return;
            }

            // 3. Folder-Grouped Permanent Notes View
            if (!modeFiltered.length && !this.folders.length) {
                list.innerHTML = `
                    <div class="p-6 text-center space-y-2">
                        <i data-lucide="pen-tool" class="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto"></i>
                        <p class="text-xs font-extrabold text-slate-400">No notes yet. Click New Note to start!</p>
                    </div>
                `;
                this.safeCreateIcons(list);
                return;
            }

            const fragment = document.createDocumentFragment();

            const pinnedNotes = this.sortNotes(modeFiltered.filter((n) => n.pinned));
            if (pinnedNotes.length > 0) {
                const pinnedHeader = document.createElement('div');
                pinnedHeader.className = 'flex items-center gap-2 px-2 py-1.5 mb-1 rounded-xl text-xs font-extrabold text-orange';
                pinnedHeader.innerHTML = `
                    <i data-lucide="pin" class="w-3.5 h-3.5 flex-none"></i>
                    <span class="flex-1 uppercase tracking-wider text-[11px] font-black">Pinned</span>
                    <span class="text-[10px] font-black">${pinnedNotes.length}</span>
                `;
                fragment.appendChild(pinnedHeader);
                const pinnedBox = document.createElement('div');
                pinnedBox.className = 'mb-2 pb-2 border-b-2 border-slate-200/70 dark:border-slate-700/70 space-y-1';
                pinnedNotes.forEach((n) => pinnedBox.appendChild(this.buildNoteItem(n, pinnedNotes)));
                fragment.appendChild(pinnedBox);
            }

            const unpinnedNotes = modeFiltered.filter((n) => !n.pinned);

            const appendFoldersSection = () => {
                if (!this.folders.length) return;
                const foldersWrap = document.createElement('div');
                foldersWrap.className = 'mb-2';

                const secHeader = document.createElement('div');
                secHeader.className = 'folders-section-header text-xs font-extrabold text-slate-500 dark:text-slate-400';
                const chevronIcon = this.foldersMinimized ? 'chevron-right' : 'chevron-down';
                const posTooltip = this.foldersPosition === 'top' ? 'Move folders below notes' : 'Move folders above notes';
                secHeader.innerHTML = `
                    <i data-lucide="${chevronIcon}" class="w-3.5 h-3.5 flex-none"></i>
                    <i data-lucide="folders" class="w-3.5 h-3.5 text-orange flex-none"></i>
                    <span class="flex-1 uppercase tracking-wider text-[11px] font-black">Folders</span>
                    <span class="text-[10px] font-black">${this.folders.length}</span>
                    <button type="button" class="folders-pos-btn p-1 rounded-lg hover:bg-blue/15 hover:text-blue transition-colors cursor-pointer" data-tooltip="${posTooltip}">
                        <i data-lucide="arrow-down-up" class="w-3 h-3 pointer-events-none"></i>
                    </button>
                `;
                secHeader.querySelector('.folders-pos-btn').onclick = (ev) => {
                    ev.stopPropagation();
                    this.toggleFoldersPosition();
                };
                secHeader.onclick = (ev) => {
                    if (ev.target.closest('.folders-pos-btn')) return;
                    this.toggleFoldersMinimized();
                };
                foldersWrap.appendChild(secHeader);

                if (!this.foldersMinimized) {
                    this.folders.forEach((folder) => {
                        const folderNotes = this.sortNotes(unpinnedNotes.filter((n) => n.folderId === folder.id));
                        const section = document.createElement('div');
                        section.className = 'mb-1.5';

                        const isActive = this.activeFolderId === folder.id;
                        const chevron = folder.collapsed ? 'chevron-right' : 'chevron-down';
                        const folderIcon = folder.collapsed ? 'folder' : 'folder-open';

                        const headerDiv = document.createElement('div');
                        headerDiv.className = `folder-header flex items-center gap-2 px-2 py-1.5 rounded-xl border-2 border-transparent cursor-pointer select-none group ${isActive ? 'bg-slate-100/90 dark:bg-slate-800/90' : 'hover:bg-slate-100/60 dark:hover:bg-slate-800/50'}`;
                        headerDiv.dataset.folderId = folder.id;
                        headerDiv.innerHTML = `
                            <i data-lucide="${chevron}" class="w-3.5 h-3.5 text-slate-400 flex-none"></i>
                            <i data-lucide="${folderIcon}" class="w-4 h-4 flex-none" style="color: ${escapeHtml(folder.color)}"></i>
                            <span class="font-extrabold text-xs text-dark dark:text-slate-200 truncate flex-1">${escapeHtml(folder.name)}</span>
                            <span class="text-[10px] font-black text-slate-400 flex-none">${folderNotes.length}</span>
                            <button type="button" class="folder-menu-btn opacity-0 group-hover:opacity-100 text-slate-400 hover:text-dark dark:hover:text-white p-1 rounded-lg transition-all cursor-pointer">
                                <i data-lucide="ellipsis" class="w-3.5 h-3.5 pointer-events-none"></i>
                            </button>
                        `;

                        const menuBtn = headerDiv.querySelector('.folder-menu-btn');
                        if (menuBtn) {
                            menuBtn.onclick = (ev) => {
                                ev.stopPropagation();
                                this.showFolderMenu(ev, folder.id);
                            };
                        }

                        headerDiv.addEventListener('click', (ev) => {
                            if (ev.target.closest('.folder-menu-btn')) return;
                            this.activeFolderId = (this.activeFolderId === folder.id) ? null : folder.id;
                            folder.collapsed = !folder.collapsed;
                            this.saveFolders();
                            this.renderNotesList();
                        });

                        this.setupFolderDropTarget(headerDiv, folder.id);
                        section.appendChild(headerDiv);

                        if (!folder.collapsed) {
                            if (folderNotes.length > 0) {
                                const groupKey = `folder:${folder.id}`;
                                const limit = this.visibleCounts.get(groupKey) || FOLDER_PAGE_SIZE;
                                const slice = folderNotes.slice(0, limit);
                                const box = document.createElement('div');
                                box.className = 'pl-3 ml-2.5 border-l-2 border-slate-200 dark:border-slate-700 mt-1 space-y-1';
                                slice.forEach((n) => box.appendChild(this.buildNoteItem(n, folderNotes)));
                                if (folderNotes.length > limit) {
                                    box.appendChild(this.createLoadMoreButton(folderNotes.length - limit, groupKey));
                                }
                                section.appendChild(box);
                            } else {
                                const emptyHint = document.createElement('div');
                                emptyHint.className = 'text-[11px] font-bold text-slate-400 pl-8 py-1 italic';
                                emptyHint.textContent = 'Drop notes here';
                                section.appendChild(emptyHint);
                            }
                        }

                        foldersWrap.appendChild(section);
                    });
                }

                fragment.appendChild(foldersWrap);
            };

            const appendUnfiledSection = () => {
                const unfiledNotes = this.sortNotes(unpinnedNotes.filter((n) => !n.folderId || !this.folders.some((f) => f.id === n.folderId)));
                if (unfiledNotes.length > 0 || this.folders.length > 0) {
                    if (this.folders.length > 0) {
                        const unfiledHeader = document.createElement('div');
                        unfiledHeader.className = 'flex items-center gap-2 px-2 py-1.5 mt-1 rounded-xl border-2 border-transparent text-xs font-extrabold text-slate-500 dark:text-slate-400';
                        unfiledHeader.innerHTML = `
                            <i data-lucide="inbox" class="w-3.5 h-3.5 flex-none"></i>
                            <span class="flex-1 uppercase tracking-wider text-[11px] font-black">Notes</span>
                            <span class="text-[10px] font-black">${unfiledNotes.length}</span>
                        `;
                        this.setupUnfiledDropTarget(unfiledHeader);
                        fragment.appendChild(unfiledHeader);
                    }
                    const limit = this.visibleCounts.get('unfiled') || PAGE_SIZE;
                    unfiledNotes.slice(0, limit).forEach((n) => fragment.appendChild(this.buildNoteItem(n, unfiledNotes)));
                    if (unfiledNotes.length > limit) {
                        fragment.appendChild(this.createLoadMoreButton(unfiledNotes.length - limit, 'unfiled'));
                    }
                }
            };

            if (this.foldersPosition === 'bottom') {
                appendUnfiledSection();
                appendFoldersSection();
            } else {
                appendFoldersSection();
                appendUnfiledSection();
            }

            list.appendChild(fragment);
            this.safeCreateIcons(list);
        },

        buildBufferItem(buf) {
            const el = document.createElement('div');
            const isActive = buf.id === this.activeBufferId;
            const timeInfo = formatTimeRemaining(buf.expiresAt);
            const title = buf.title || 'Untitled Scratchpad';

            el.className = `note-item group/note ${isActive ? 'active-buffer' : ''}`;
            el.dataset.bufferId = buf.id;
            el.onclick = (e) => {
                if (e.target.closest('.buffer-del-btn')) return;
                this.loadBufferNote(buf.id);
                if (typeof window !== 'undefined' && window.innerWidth < 768) this.toggleSidebar(false);
            };

            el.innerHTML = `
                <div class="flex items-start gap-2 min-w-0">
                    <div class="flex-1 min-w-0">
                        <div class="flex items-center justify-between gap-1.5">
                            <h4 class="font-extrabold text-xs truncate text-dark dark:text-slate-100">${escapeHtml(title)}</h4>
                            <span class="buffer-countdown-pill ${timeInfo.urgent ? 'is-urgent' : ''} flex-none">${escapeHtml(timeInfo.label)}</span>
                        </div>
                        <p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate mt-0.5">${escapeHtml(buf.preview || 'Empty temporary scratchpad...')}</p>
                    </div>
                    <button type="button" class="buffer-del-btn opacity-0 group-hover/note:opacity-100 text-slate-400 hover:text-pink p-1 rounded-lg transition-all flex-none cursor-pointer" title="Delete scratchpad note">
                        <i data-lucide="x" class="w-3.5 h-3.5 pointer-events-none"></i>
                    </button>
                </div>
            `;

            const delBtn = el.querySelector('.buffer-del-btn');
            if (delBtn) {
                delBtn.onclick = (ev) => {
                    ev.stopPropagation();
                    this.deleteBufferNote(buf.id);
                };
            }
            return el;
        },

        buildNoteItem(note, groupNotes) {
            const el = document.createElement('div');
            const title = note.title || 'Untitled';
            const dateStr = new Date(note.updatedAt || Date.now()).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
            const isActive = note.id === this.currentNoteId;

            el.className = `note-item group/note ${isActive ? (this.mode === 'trash' ? 'active-trash' : 'active') : ''}`;
            el.dataset.noteId = note.id;

            if (this.mode !== 'trash') {
                el.draggable = true;
                el.addEventListener('dragstart', (e) => this.handleDragStart(e, note.id));
                el.addEventListener('dragend', () => this.handleDragEnd());
                this.setupNoteReorderDrop(el, note.id, groupNotes || []);
            }

            el.onclick = (e) => {
                if (e.target.closest('.note-ctx-trigger')) return;
                this.loadNote(note.id);
                if (typeof window !== 'undefined' && window.innerWidth < 768) this.toggleSidebar(false);
            };

            const deepPreview = (this.deepSearchHits && this.deepSearchHits.has(note.id))
                ? this.deepSearchHits.get(note.id)
                : (note.preview || '');

            el.innerHTML = `
                <div class="flex items-center gap-1.5 min-w-0">
                    ${this.mode !== 'trash'
                        ? '<i data-lucide="grip-vertical" class="w-3.5 h-3.5 flex-none text-slate-300 dark:text-slate-600 opacity-0 group-hover/note:opacity-100"></i>'
                        : '<span class="w-1 flex-none"></span>'}
                    <div class="flex-1 min-w-0">
                        <div class="flex items-center justify-between gap-1.5">
                            <div class="flex items-center gap-1.5 min-w-0">
                                ${note.pinned ? '<i data-lucide="pin" class="w-3 h-3 text-orange flex-none"></i>' : ''}
                                ${note.needsCloudFetch ? '<span class="cloud-pending-dot" title="Loads content on click"></span>' : ''}
                                <h4 class="font-extrabold text-xs truncate text-dark dark:text-slate-100">${escapeHtml(title)}</h4>
                            </div>
                            <span class="text-[10px] font-bold text-slate-400 flex-none">${escapeHtml(dateStr)}</span>
                        </div>
                        <p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate mt-0.5">${escapeHtml(deepPreview || (note.needsCloudFetch ? 'Click to load from cloud...' : 'Empty note...'))}</p>
                    </div>
                    ${this.mode !== 'trash'
                        ? `<button type="button" class="note-ctx-trigger opacity-0 group-hover/note:opacity-100 text-slate-400 hover:text-dark dark:hover:text-white p-1 rounded-lg transition-all flex-none cursor-pointer">
                            <i data-lucide="ellipsis-vertical" class="w-3.5 h-3.5 pointer-events-none"></i>
                           </button>`
                        : ''}
                </div>
            `;

            const ctxBtn = el.querySelector('.note-ctx-trigger');
            if (ctxBtn) {
                ctxBtn.onclick = (ev) => {
                    ev.stopPropagation();
                    this.showNoteContextMenu(ev, note.id);
                };
            }

            return el;
        },


        /* ========================================================
           OUTLINE, TABLES & NOTE LINKING
           ======================================================== */
        updateOutline() {
            const outlineList = document.getElementById('outlineList');
            if (!outlineList || !this.quill || !this.quill.root) return;

            const headings = this.quill.root.querySelectorAll('h1, h2, h3');
            const structureSig = Array.from(headings).map((h) => `${h.tagName}:${h.textContent}`).join('|');
            if (outlineList._lastSig === structureSig) return;
            outlineList._lastSig = structureSig;

            if (!headings.length) {
                outlineList.innerHTML = `
                    <div class="flex flex-col items-center justify-center h-36 text-center px-4">
                        <i data-lucide="align-left" class="w-6 h-6 text-slate-300 dark:text-slate-600 mb-2"></i>
                        <p class="text-slate-400 dark:text-slate-500 text-xs font-bold">Add H1 or H2 headings to jump between sections.</p>
                    </div>
                `;
                this.safeCreateIcons(outlineList);
                return;
            }

            outlineList.innerHTML = '';
            headings.forEach((heading, idx) => {
                const text = (heading.textContent || '').trim();
                if (!text) return;
                heading.id = `heading-${idx}`;
                const tag = heading.tagName.toLowerCase();
                const item = document.createElement('button');
                item.type = 'button';
                item.className = `outline-link w-full text-left block truncate cursor-pointer mb-0.5 ${tag === 'h1' ? 'font-extrabold text-xs text-dark dark:text-slate-100' : 'font-bold text-[11px] text-slate-500 dark:text-slate-300 pl-4'}`;
                item.textContent = text;
                item.onclick = () => {
                    heading.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
                    if (typeof window !== 'undefined' && window.innerWidth < 768) this.toggleOutline(false);
                };
                outlineList.appendChild(item);
            });
        },

        initTableToolbar() {
            this.tableToolbarEl = document.getElementById('table-toolbar');
            if (this.tableToolbarEl) {
                this.tableToolbarEl.classList.add('is-hidden');
            }
        },

        showTableContextMenu(e, cell) {
            document.querySelectorAll('.note-ctx-menu').forEach((m) => m.remove());
            if (!this.quill || !cell) return;

            try {
                const blot = (typeof Quill !== 'undefined' && typeof Quill.find === 'function') ? Quill.find(cell, true) : null;
                if (blot && typeof this.quill.getIndex === 'function') {
                    const idx = this.quill.getIndex(blot);
                    this.quill.setSelection(idx, 0, 'silent');
                }
            } catch (err) {
                console.warn('Could not focus table cell for context menu:', err);
            }

            const menu = document.createElement('div');
            menu.id = 'tableContextMenu';
            menu.className = 'note-ctx-menu fixed z-50 py-1.5 min-w-[195px]';
            menu.innerHTML = `
                <div class="text-[10px] font-black text-slate-400 uppercase tracking-wider px-3 py-1">Edit Table</div>
                <button type="button" data-t-act="insertRowAbove" class="w-full text-left px-3 py-1.5 text-xs font-bold text-dark dark:text-slate-200 hover:bg-blue/10 flex items-center gap-2 cursor-pointer">
                    <i data-lucide="arrow-up" class="w-3.5 h-3.5 text-blue flex-none"></i><span>Insert Row Above</span>
                </button>
                <button type="button" data-t-act="insertRowBelow" class="w-full text-left px-3 py-1.5 text-xs font-bold text-dark dark:text-slate-200 hover:bg-blue/10 flex items-center gap-2 cursor-pointer">
                    <i data-lucide="arrow-down" class="w-3.5 h-3.5 text-blue flex-none"></i><span>Insert Row Below</span>
                </button>
                <button type="button" data-t-act="insertColumnLeft" class="w-full text-left px-3 py-1.5 text-xs font-bold text-dark dark:text-slate-200 hover:bg-blue/10 flex items-center gap-2 cursor-pointer">
                    <i data-lucide="arrow-left" class="w-3.5 h-3.5 text-blue flex-none"></i><span>Insert Column Left</span>
                </button>
                <button type="button" data-t-act="insertColumnRight" class="w-full text-left px-3 py-1.5 text-xs font-bold text-dark dark:text-slate-200 hover:bg-blue/10 flex items-center gap-2 cursor-pointer">
                    <i data-lucide="arrow-right" class="w-3.5 h-3.5 text-blue flex-none"></i><span>Insert Column Right</span>
                </button>
                <div class="border-t border-slate-200 dark:border-slate-700 my-1 mx-2"></div>
                <button type="button" data-t-act="deleteRow" class="w-full text-left px-3 py-1.5 text-xs font-bold text-dark dark:text-slate-200 hover:bg-pink/10 hover:text-pink flex items-center gap-2 cursor-pointer">
                    <i data-lucide="trash-2" class="w-3.5 h-3.5 text-pink flex-none"></i><span>Delete Row</span>
                </button>
                <button type="button" data-t-act="deleteColumn" class="w-full text-left px-3 py-1.5 text-xs font-bold text-dark dark:text-slate-200 hover:bg-pink/10 hover:text-pink flex items-center gap-2 cursor-pointer">
                    <i data-lucide="columns-2" class="w-3.5 h-3.5 text-pink flex-none"></i><span>Delete Column</span>
                </button>
                <button type="button" data-t-act="deleteTable" class="w-full text-left px-3 py-1.5 text-xs font-extrabold text-pink hover:bg-pink/10 flex items-center gap-2 cursor-pointer">
                    <i data-lucide="x" class="w-3.5 h-3.5 flex-none"></i><span>Delete Table</span>
                </button>
            `;

            menu.querySelectorAll('[data-t-act]').forEach((btn) => {
                btn.onclick = () => {
                    const act = btn.getAttribute('data-t-act');
                    menu.remove();
                    this.tableAction(act);
                };
            });

            const x = Math.max(8, Math.min(e.clientX, (window.innerWidth || 900) - 210));
            const y = Math.max(8, Math.min(e.clientY, (window.innerHeight || 700) - 270));
            menu.style.left = `${x}px`;
            menu.style.top = `${y}px`;
            document.body.appendChild(menu);
            this.safeCreateIcons(menu);
        },

        /* ========================================================
           MARKDOWN (.md) EDITOR ENGINE
           ======================================================== */
        setEditorMode(nextMode, options = {}) {
            const target = nextMode === 'md' ? 'md' : 'rich';
            if (this.editorMode === target && !options.force) return;

            const richToolbar = document.getElementById('note-toolbar');
            const mdToolbar = document.getElementById('md-toolbar');
            const editorContainer = document.getElementById('editor-container');
            const mdWrap = document.getElementById('mdEditorWrap');
            const mdTextarea = document.getElementById('mdEditorTextarea');
            const richBtn = document.getElementById('modeRichBtn');
            const mdBtn = document.getElementById('modeMdBtn');
            const previewPane = document.getElementById('mdPreviewPane');
            const previewBtn = document.getElementById('mdPreviewToggleBtn');

            if (target === 'md') {
                if (this.editorMode !== 'md') {
                    const currentHtml = this.getContentForSave();
                    if (mdTextarea) {
                        this.isProgrammaticLoad = true;
                        mdTextarea.value = this.htmlToMarkdown(currentHtml);
                        const isReadOnly = this.mode === 'trash';
                        mdTextarea.readOnly = isReadOnly;
                        this.isProgrammaticLoad = false;
                    }
                } else if (mdTextarea) {
                    mdTextarea.readOnly = this.mode === 'trash';
                }
                this.editorMode = 'md';
                richToolbar?.classList.add('is-hidden');
                mdToolbar?.classList.remove('is-hidden');
                editorContainer?.classList.add('is-hidden');
                mdWrap?.classList.remove('is-hidden');
                richBtn?.classList.remove('is-active');
                mdBtn?.classList.add('is-active');
                if (previewPane) previewPane.classList.toggle('is-hidden', !this.mdShowPreview);
                if (previewBtn) previewBtn.classList.toggle('is-active', Boolean(this.mdShowPreview));
                if (this.mdShowPreview) this.updateMdPreview();
                this.safeCreateIcons(mdToolbar);
                if (!options.skipFocus) setTimeout(() => mdTextarea?.focus(), 20);
            } else {
                if (this.editorMode !== 'rich') {
                    const mdText = mdTextarea?.value ?? '';
                    const convertedHtml = sanitizeNoteHtml(this.markdownToHtml(mdText));
                    this.editorMode = 'rich';
                    if (this.quill) {
                        this.isProgrammaticLoad = true;
                        if (this.quill.clipboard && typeof this.quill.clipboard.dangerouslyPasteHTML === 'function') {
                            this.quill.clipboard.dangerouslyPasteHTML(convertedHtml, 'silent');
                        } else {
                            this.quill.root.innerHTML = convertedHtml;
                            if (typeof this.quill.update === 'function') this.quill.update('silent');
                        }
                        if (this.mode === 'trash') this.quill.disable();
                        else this.quill.enable();
                        this.isProgrammaticLoad = false;
                    }
                }
                mdToolbar?.classList.add('is-hidden');
                richToolbar?.classList.remove('is-hidden');
                mdWrap?.classList.add('is-hidden');
                editorContainer?.classList.remove('is-hidden');
                mdBtn?.classList.remove('is-active');
                richBtn?.classList.add('is-active');
                this.hydrateEditorImages(this.activeLoadToken);
                this.updateOutline();
                if (!options.skipFocus) setTimeout(() => this.quill?.focus(), 20);
            }
            this.updateFooterWordCount();
            this.saveUiState();
        },

        toggleMdPreview(force) {
            const next = typeof force === 'boolean' ? force : !this.mdShowPreview;
            this.mdShowPreview = next;
            const pane = document.getElementById('mdPreviewPane');
            const btn = document.getElementById('mdPreviewToggleBtn');
            if (pane) pane.classList.toggle('is-hidden', !next);
            if (btn) btn.classList.toggle('is-active', next);
            if (next) this.updateMdPreview();
            this.saveUiState();
        },

        updateMdPreview() {
            const pane = document.getElementById('mdPreviewPane');
            const mdTextarea = document.getElementById('mdEditorTextarea');
            if (!pane || !mdTextarea) return;
            pane.innerHTML = sanitizeNoteHtml(this.markdownToHtml(mdTextarea.value || ''));
            this.hydrateImagesInContainer(pane, this.activeLoadToken);
        },

        insertMdSnippet(prefix, suffix) {
            const ta = document.getElementById('mdEditorTextarea');
            if (!ta || ta.readOnly) return;
            const start = ta.selectionStart ?? 0;
            const end = ta.selectionEnd ?? 0;
            const selected = ta.value.slice(start, end);
            const replacement = `${prefix}${selected}${suffix}`;
            ta.value = ta.value.slice(0, start) + replacement + ta.value.slice(end);
            const cursorPos = selected ? start + replacement.length : start + prefix.length;
            ta.focus();
            ta.setSelectionRange(cursorPos, cursorPos);
            ta.dispatchEvent(new Event('input'));
        },

        insertMdTableSnippet() {
            const snippet = '\n| Column 1 | Column 2 | Column 3 |\n| --- | --- | --- |\n| Item A | Item B | Item C |\n';
            this.insertMdSnippet(snippet, '');
        },

        triggerImportMarkdown() {
            document.getElementById('importMdInput')?.click();
        },

        processImportMarkdown(inputEl) {
            const file = inputEl?.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (e) => {
                let text = String(e.target?.result || '');
                // Strip optional YAML frontmatter if present
                let extractedTitle = '';
                const fmMatch = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n*/);
                if (fmMatch) {
                    const titleLine = fmMatch[1].match(/^title:\s*(.+)$/im);
                    if (titleLine) extractedTitle = titleLine[1].trim();
                    text = text.slice(fmMatch[0].length);
                }
                const titleEl = document.getElementById('noteTitle');
                if (titleEl && !titleEl.value.trim()) {
                    titleEl.value = extractedTitle || file.name.replace(/\.(md|markdown|txt)$/i, '');
                }
                const ta = document.getElementById('mdEditorTextarea');
                if (ta) {
                    ta.value = text.trim();
                    ta.dispatchEvent(new Event('input'));
                }
                this.showToast(`Loaded "${file.name}"`, 'success');
            };
            reader.readAsText(file);
            inputEl.value = '';
        },

        markdownToHtml(md) {
            if (!md || typeof md !== 'string') return '';
            const rawLines = md.replace(/\r\n?/g, '\n').split('\n');

            const cleanMdUrl = (raw) => {
                let u = decodeBasicEntities(raw).trim();
                u = u.replace(/\s+(?:"[^"]*"|'[^']*')\s*$/, '').trim();
                if (u.startsWith('<') && u.endsWith('>')) u = u.slice(1, -1).trim();
                if (/^(?:javascript|vbscript):/i.test(u) || /^data:(?:text\/html|image\/svg\+xml)/i.test(u)) {
                    return '#';
                }
                return escapeHtml(u);
            };

            // Pass 1: Collect reference-style link definitions & footnote definitions (skipping fenced code blocks)
            const refDefs = new Map();
            const footnoteDefs = new Map();
            const footnoteOrder = [];
            const lines = [];
            let inFenceChar = '';
            let inFenceLen = 0;

            for (let idx = 0; idx < rawLines.length; idx++) {
                const l = rawLines[idx];
                const fenceMatch = l.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
                if (!inFenceChar && fenceMatch) {
                    inFenceChar = fenceMatch[1][0];
                    inFenceLen = fenceMatch[1].length;
                    lines.push(l);
                    continue;
                }
                if (inFenceChar) {
                    const closeRe = new RegExp(`^ {0,3}${inFenceChar}{${inFenceLen},}\\s*$`);
                    if (closeRe.test(l)) {
                        inFenceChar = '';
                        inFenceLen = 0;
                    }
                    lines.push(l);
                    continue;
                }

                // Footnote definition: [^id]: text (+ indented continuation)
                const fnMatch = l.match(/^ {0,3}\[\^([^\]]+)\]:\s*(.*)$/);
                if (fnMatch) {
                    const fnId = fnMatch[1].trim();
                    const fnParts = [fnMatch[2]];
                    while (idx + 1 < rawLines.length) {
                        const nextL = rawLines[idx + 1];
                        if (/^(?: {2,}|\t)(.+)$/.test(nextL)) {
                            fnParts.push(nextL.replace(/^(?: {2,}|\t)/, ''));
                            idx++;
                        } else if (!nextL.trim() && idx + 2 < rawLines.length && /^(?: {2,}|\t)(.+)$/.test(rawLines[idx + 2])) {
                            fnParts.push('');
                            idx++;
                        } else {
                            break;
                        }
                    }
                    if (!footnoteDefs.has(fnId)) {
                        footnoteDefs.set(fnId, fnParts.join(' ').trim());
                    }
                    continue;
                }

                // Reference link definition: [id]: url "title"
                const refMatch = l.match(/^ {0,3}\[([^\]]+)\]:\s*(\S+?)(?:\s+(?:"([^"]*)"|'([^']*)'|\(([^)]*)\)))?\s*$/);
                if (refMatch && !refMatch[1].startsWith('^')) {
                    const key = refMatch[1].trim().toLowerCase().replace(/\s+/g, ' ');
                    let url = refMatch[2].trim();
                    if (url.startsWith('<') && url.endsWith('>')) url = url.slice(1, -1).trim();
                    const title = refMatch[3] ?? refMatch[4] ?? refMatch[5] ?? '';
                    if (!refDefs.has(key)) refDefs.set(key, { url, title });
                    continue;
                }

                lines.push(l);
            }

            // Helper: parse balanced (...) link/image target after '[' ... ']('
            const parseMdLinkTarget = (str, parenIdx) => {
                if (str[parenIdx] !== '(') return null;
                let j = parenIdx + 1;
                while (j < str.length && str[j] === ' ') j++;
                let url = '';
                if (str[j] === '<') {
                    const endAngle = str.indexOf('>', j + 1);
                    if (endAngle === -1) return null;
                    url = str.slice(j + 1, endAngle);
                    j = endAngle + 1;
                } else {
                    let depth = 0;
                    const startUrl = j;
                    while (j < str.length) {
                        const ch = str[j];
                        if (ch === '\\' && j + 1 < str.length) {
                            j += 2;
                            continue;
                        }
                        if (ch === '(') depth++;
                        else if (ch === ')') {
                            if (depth === 0) break;
                            depth--;
                        } else if (/\s/.test(ch) && depth === 0) {
                            break;
                        }
                        j++;
                    }
                    url = str.slice(startUrl, j);
                }
                while (j < str.length && /\s/.test(str[j])) j++;
                let title = '';
                // Inline text is HTML-escaped before link parsing, so quoted
                // titles arrive as entities (&quot; / &#39;) rather than raw quotes.
                const quoteEntities = ['&quot;', '&#39;', '&apos;', '&#x27;'];
                let qEntity = null;
                for (const ent of quoteEntities) {
                    if (str.startsWith(ent, j)) { qEntity = ent; break; }
                }
                if (qEntity) {
                    const titleStart = j + qEntity.length;
                    const closeIdx = str.indexOf(qEntity, titleStart);
                    if (closeIdx === -1) return null;
                    title = str.slice(titleStart, closeIdx);
                    j = closeIdx + qEntity.length;
                    while (j < str.length && /\s/.test(str[j])) j++;
                } else if (str[j] === '"' || str[j] === "'") {
                    const quote = str[j];
                    j++;
                    const titleStart = j;
                    while (j < str.length && str[j] !== quote) {
                        if (str[j] === '\\' && j + 1 < str.length) j += 2;
                        else j++;
                    }
                    if (j >= str.length) return null;
                    title = str.slice(titleStart, j);
                    j++;
                    while (j < str.length && /\s/.test(str[j])) j++;
                }
                if (str[j] !== ')') return null;
                return { url, title, endIdx: j };
            };

            const inlineMd = (str) => {
                if (!str) return '';
                const tokens = [];
                const pushToken = (html) => {
                    const idx = tokens.length;
                    tokens.push(html);
                    return `\x00MDT${idx}\x00`;
                };

                let s = String(str);

                // 1. Protect inline code spans (1+ backticks)
                s = s.replace(/(`+)([\s\S]*?)\1/g, (_m, _ticks, code) => {
                    let trimmed = code;
                    if (trimmed.length >= 2 && trimmed.startsWith(' ') && trimmed.endsWith(' ') && /[^ ]/.test(trimmed)) {
                        trimmed = trimmed.slice(1, -1);
                    }
                    return pushToken(`<code>${escapeHtml(trimmed)}</code>`);
                });

                // 2. Protect backslash escapes
                s = s.replace(/\\([\\`*{}\[\]()#+\-.!|~<>_])/g, (_m, ch) => pushToken(escapeHtml(ch)));

                // 3. Protect safe inline HTML tags (<br>, <u>, <mark>, <sub>, <sup>, <kbd>, <del>, <s>)
                s = s.replace(/<br\s*\/?>/gi, () => pushToken('<br>'));
                s = s.replace(/<(\/?)(u|mark|sub|sup|kbd|del|s)>/gi, (_m, slash, tag) => {
                    return pushToken(`<${slash}${tag.toLowerCase()}>`);
                });

                // 4. Protect angle-bracket autolinks <https://...> or <email@domain>
                s = s.replace(/<((?:https?:\/\/|mailto:)[^\s<>]+)>/gi, (_m, rawUrl) => {
                    const href = cleanMdUrl(rawUrl);
                    return pushToken(`<a href="${href}">${escapeHtml(rawUrl)}</a>`);
                });
                s = s.replace(/<([a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+)>/g, (_m, email) => {
                    return pushToken(`<a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>`);
                });

                // 5. Escape remaining raw HTML characters
                s = escapeHtml(s);

                // 6. Footnote references [^id]
                s = s.replace(/\[\^([^\]]+)\]/g, (full, rawId) => {
                    const fnId = rawId.trim();
                    if (!footnoteDefs.has(fnId)) return full;
                    let num = footnoteOrder.indexOf(fnId) + 1;
                    if (num === 0) {
                        footnoteOrder.push(fnId);
                        num = footnoteOrder.length;
                    }
                    const safeId = escapeHtml(fnId.replace(/[^a-zA-Z0-9_-]/g, '_'));
                    return pushToken(`<sup class="md-footnote-ref"><a href="#fn-${safeId}" id="fnref-${safeId}">[${num}]</a></sup>`);
                });

                // 7. Inline images & links with balanced parentheses
                let outStr = '';
                let pos = 0;
                while (pos < s.length) {
                    const isImg = s[pos] === '!' && s[pos + 1] === '[';
                    const isLink = s[pos] === '[';
                    if (isImg || isLink) {
                        const bracketStart = isImg ? pos + 1 : pos;
                        let depth = 0;
                        let closeBracket = -1;
                        for (let k = bracketStart; k < s.length; k++) {
                            if (s[k] === '[') depth++;
                            else if (s[k] === ']') {
                                depth--;
                                if (depth === 0) {
                                    closeBracket = k;
                                    break;
                                }
                            }
                        }
                        if (closeBracket !== -1) {
                            const label = s.slice(bracketStart + 1, closeBracket);
                            if (s[closeBracket + 1] === '(') {
                                const parsed = parseMdLinkTarget(s, closeBracket + 1);
                                if (parsed) {
                                    const href = cleanMdUrl(parsed.url);
                                    const titleAttr = parsed.title ? ` title="${escapeHtml(decodeBasicEntities(parsed.title))}"` : '';
                                    if (isImg) {
                                        outStr += pushToken(`<img src="${href}" alt="${label}"${titleAttr}>`);
                                    } else {
                                        outStr += pushToken(`<a href="${href}"${titleAttr}>${formatInlineStyles(label)}</a>`);
                                    }
                                    pos = parsed.endIdx + 1;
                                    continue;
                                }
                            } else if (s[closeBracket + 1] === '[') {
                                const refEnd = s.indexOf(']', closeBracket + 2);
                                if (refEnd !== -1) {
                                    const rawRef = s.slice(closeBracket + 2, refEnd) || label;
                                    const key = decodeBasicEntities(rawRef).trim().toLowerCase().replace(/\s+/g, ' ');
                                    const def = refDefs.get(key);
                                    if (def) {
                                        const href = cleanMdUrl(def.url);
                                        const titleAttr = def.title ? ` title="${escapeHtml(def.title)}"` : '';
                                        if (isImg) {
                                            outStr += pushToken(`<img src="${href}" alt="${label}"${titleAttr}>`);
                                        } else {
                                            outStr += pushToken(`<a href="${href}"${titleAttr}>${formatInlineStyles(label)}</a>`);
                                        }
                                        pos = refEnd + 1;
                                        continue;
                                    }
                                }
                            } else if (!isImg) {
                                // Shortcut reference link [ref]
                                const key = decodeBasicEntities(label).trim().toLowerCase().replace(/\s+/g, ' ');
                                const def = refDefs.get(key);
                                if (def) {
                                    const href = cleanMdUrl(def.url);
                                    const titleAttr = def.title ? ` title="${escapeHtml(def.title)}"` : '';
                                    outStr += pushToken(`<a href="${href}"${titleAttr}>${formatInlineStyles(label)}</a>`);
                                    pos = closeBracket + 1;
                                    continue;
                                }
                            }
                        }
                    }
                    outStr += s[pos];
                    pos++;
                }
                s = outStr;

                // 8. GFM bare URL autolinks (https://... or http://...)
                s = s.replace(/(^|[\s(>])(https?:\/\/[^\s<)]+[^\s<).,;:!?"'\x00])/g, (_m, lead, rawUrl) => {
                    const href = cleanMdUrl(rawUrl);
                    return `${lead}${pushToken(`<a href="${href}">${rawUrl}</a>`)}`;
                });

                function formatInlineStyles(text) {
                    let t = text;
                    // Bold + Italic
                    t = t.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
                    t = t.replace(/(?<![A-Za-z0-9])___(.+?)___(?![A-Za-z0-9])/g, '<strong><em>$1</em></strong>');
                    // Bold
                    t = t.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
                    t = t.replace(/(?<![A-Za-z0-9])__(.+?)__(?![A-Za-z0-9])/g, '<strong>$1</strong>');
                    // Strikethrough & Highlight
                    t = t.replace(/~~(.+?)~~/g, '<s>$1</s>');
                    t = t.replace(/==(.+?)==/g, '<mark>$1</mark>');
                    // Italic (respect intra-word underscores like foo_bar_baz)
                    t = t.replace(/(^|[^*])\*([^*]+?)\*(?!\*)/g, '$1<em>$2</em>');
                    t = t.replace(/(^|[^A-Za-z0-9_])_([^_]+?)_(?![A-Za-z0-9_])/g, '$1<em>$2</em>');
                    return t;
                }

                s = formatInlineStyles(s);

                // 9. Restore protected tokens (handles nested tokens inside links)
                let guard = 0;
                while (s.includes('\x00MDT') && guard < 10) {
                    s = s.replace(/\x00MDT(\d+)\x00/g, (_m, idx) => tokens[Number(idx)] ?? '');
                    guard++;
                }
                return s;
            };

            const isTableSepRow = (line) => {
                const t = line.trim();
                return t.includes('|') && /^\|?(?:\s*:?-{1,}:?\s*\|)+\s*(?::?-{1,}:?\s*\|?)?$/.test(t);
            };

            const splitTableRow = (rowStr) => {
                let s = rowStr.trim();
                if (s.startsWith('|')) s = s.slice(1);
                if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
                const cells = [];
                let cur = '';
                let inCode = false;
                for (let k = 0; k < s.length; k++) {
                    const ch = s[k];
                    if (ch === '\\' && k + 1 < s.length && s[k + 1] === '|') {
                        cur += '|';
                        k++;
                        continue;
                    }
                    if (ch === '`') inCode = !inCode;
                    if (ch === '|' && !inCode) {
                        cells.push(cur.trim());
                        cur = '';
                    } else {
                        cur += ch;
                    }
                }
                cells.push(cur.trim());
                return cells;
            };

            const isHrLine = (line) => /^ {0,3}(?:(?:\*\s*){3,}|(?:-\s*){3,}|(?:_\s*){3,})$/.test(line.trim());
            const isHeadingLine = (line) => /^ {0,3}#{1,6}(?:\s+.*|\s*)$/.test(line);
            const isFenceLine = (line) => /^ {0,3}(`{3,}|~{3,})/.test(line);
            const listItemRe = /^(\s*)(?:([-*+])\s+\[([ xX])\]\s+|([-*+])\s+|(\d+)[.)]\s+)(.*)$/;

            const parseBlocks = (blockLines) => {
                const out = [];
                let i = 0;

                while (i < blockLines.length) {
                    const line = blockLines[i];

                    if (!line.trim()) {
                        i++;
                        continue;
                    }

                    // 1. Fenced code block (``` or ~~~)
                    const fenceMatch = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
                    if (fenceMatch) {
                        const fenceChar = fenceMatch[1][0];
                        const fenceLen = fenceMatch[1].length;
                        const lang = (fenceMatch[2] || '').trim().split(/\s+/)[0].replace(/[^a-zA-Z0-9_+#.-]/g, '');
                        const closeRe = new RegExp(`^ {0,3}${fenceChar}{${fenceLen},}\\s*$`);
                        const codeLines = [];
                        i++;
                        while (i < blockLines.length && !closeRe.test(blockLines[i])) {
                            codeLines.push(escapeHtml(blockLines[i]));
                            i++;
                        }
                        if (i < blockLines.length) i++;
                        const langAttr = lang ? ` data-language="${escapeHtml(lang)}"` : '';
                        const codeCls = lang ? ` class="language-${escapeHtml(lang)}"` : '';
                        out.push(`<pre${langAttr}><code${codeCls}>${codeLines.join('\n')}</code></pre>`);
                        continue;
                    }

                    // 2. ATX Headings (# to ######)
                    const hMatch = line.match(/^ {0,3}(#{1,6})(?:\s+(.*))?$/);
                    if (hMatch) {
                        const lvl = hMatch[1].length;
                        const headingText = (hMatch[2] || '').replace(/\s+#+\s*$/, '').trim();
                        out.push(`<h${lvl}>${inlineMd(headingText)}</h${lvl}>`);
                        i++;
                        continue;
                    }

                    // 3. Horizontal rule
                    if (isHrLine(line)) {
                        out.push('<hr>');
                        i++;
                        continue;
                    }

                    // 4. Markdown table (with optional outer pipes & column alignment)
                    if (line.includes('|') && i + 1 < blockLines.length && isTableSepRow(blockLines[i + 1])) {
                        const headers = splitTableRow(line);
                        const sepCells = splitTableRow(blockLines[i + 1]);
                        const alignments = sepCells.map((c) => {
                            const t = c.trim();
                            if (t.startsWith(':') && t.endsWith(':')) return 'center';
                            if (t.endsWith(':')) return 'right';
                            if (t.startsWith(':')) return 'left';
                            return '';
                        });
                        const colCount = Math.max(headers.length, sepCells.length);
                        i += 2;
                        const rows = [headers];
                        while (i < blockLines.length && blockLines[i].trim() && blockLines[i].includes('|') && !isFenceLine(blockLines[i])) {
                            rows.push(splitTableRow(blockLines[i]));
                            i++;
                        }
                        const trs = rows.map((cols) => {
                            const tds = [];
                            for (let c = 0; c < colCount; c++) {
                                const align = alignments[c] ? ` style="text-align:${alignments[c]}"` : '';
                                tds.push(`<td${align}>${inlineMd(cols[c] ?? '')}</td>`);
                            }
                            return `<tr>${tds.join('')}</tr>`;
                        }).join('');
                        out.push(`<table><tbody>${trs}</tbody></table>`);
                        continue;
                    }

                    // 5. Blockquote (supports nested blocks & GitHub [!NOTE]/[!TIP]/[!WARNING]/[!IMPORTANT]/[!CAUTION] callouts)
                    if (/^ {0,3}>/.test(line)) {
                        const bqInner = [];
                        while (i < blockLines.length && /^ {0,3}>/.test(blockLines[i])) {
                            bqInner.push(blockLines[i].replace(/^ {0,3}>\s?/, ''));
                            i++;
                        }
                        const firstNonEmptyIdx = bqInner.findIndex((l) => l.trim().length > 0);
                        const calloutMatch = firstNonEmptyIdx !== -1
                            ? bqInner[firstNonEmptyIdx].match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/i)
                            : null;
                        if (calloutMatch) {
                            const kind = calloutMatch[1].toLowerCase();
                            const label = kind.charAt(0).toUpperCase() + kind.slice(1);
                            const rest = bqInner.slice(firstNonEmptyIdx + 1);
                            if (calloutMatch[2]) rest.unshift(calloutMatch[2]);
                            const bodyHtml = parseBlocks(rest);
                            out.push(`<blockquote class="md-callout md-callout-${kind}" data-callout="${kind}"><p class="md-callout-title">${label}</p>${bodyHtml}</blockquote>`);
                        } else {
                            out.push(`<blockquote>${parseBlocks(bqInner)}</blockquote>`);
                        }
                        continue;
                    }

                    // 6. Lists (checklist, bullet, ordered) with indentation & multi-line item continuation
                    if (listItemRe.test(line)) {
                        const listItems = [];
                        while (i < blockLines.length) {
                            const l = blockLines[i];
                            const m = l.match(listItemRe);
                            if (!m) break;

                            const leadingStr = (m[1] || '').replace(/\t/g, '  ');
                            const indent = Math.min(8, Math.floor(leadingStr.length / 2));
                            const indentCls = indent > 0 ? ` class="ql-indent-${indent}"` : '';

                            let listType = 'ordered';
                            if (m[2]) {
                                listType = m[3].toLowerCase() === 'x' ? 'checked' : 'unchecked';
                            } else if (m[4]) {
                                listType = 'bullet';
                            }

                            const itemLines = [m[6]];
                            i++;
                            while (i < blockLines.length) {
                                const nextL = blockLines[i];
                                if (!nextL.trim() || listItemRe.test(nextL) || isFenceLine(nextL) || isHeadingLine(nextL) || isHrLine(nextL) || /^ {0,3}>/.test(nextL)) {
                                    break;
                                }
                                if (/^(?: {2,}|\t)/.test(nextL)) {
                                    itemLines.push(nextL.trim());
                                    i++;
                                } else {
                                    break;
                                }
                            }

                            const itemHtml = itemLines.map((part, pIdx) => {
                                const hardBreak = /(?:\s{2}|\\)$/.test(part);
                                const cleaned = part.replace(/\\$/, '').trimEnd();
                                const rendered = inlineMd(cleaned);
                                if (pIdx === itemLines.length - 1) return rendered;
                                return rendered + (hardBreak ? '<br>' : ' ');
                            }).join('');

                            listItems.push(`<li data-list="${listType}"${indentCls}>${itemHtml}</li>`);
                        }
                        out.push(`<ol>${listItems.join('')}</ol>`);
                        continue;
                    }

                    // 7. Indented code block (4 spaces or 1 tab)
                    if (/^(?: {4}|\t)/.test(line)) {
                        const codeLines = [];
                        while (i < blockLines.length) {
                            const cl = blockLines[i];
                            if (/^(?: {4}|\t)/.test(cl)) {
                                codeLines.push(escapeHtml(cl.replace(/^(?: {4}|\t)/, '')));
                                i++;
                            } else if (!cl.trim() && i + 1 < blockLines.length && /^(?: {4}|\t)/.test(blockLines[i + 1])) {
                                codeLines.push('');
                                i++;
                            } else {
                                break;
                            }
                        }
                        out.push(`<pre><code>${codeLines.join('\n')}</code></pre>`);
                        continue;
                    }

                    // 8. Paragraph (or Setext heading if followed by === or ---)
                    const paraLines = [line];
                    i++;
                    if (i < blockLines.length && /^ {0,3}(=+|-+)\s*$/.test(blockLines[i]) && !isHrLine(paraLines[0])) {
                        const lvl = blockLines[i].trim().startsWith('=') ? 1 : 2;
                        out.push(`<h${lvl}>${inlineMd(paraLines[0].trim())}</h${lvl}>`);
                        i++;
                        continue;
                    }

                    while (i < blockLines.length) {
                        const nextL = blockLines[i];
                        if (!nextL.trim()
                            || isFenceLine(nextL)
                            || isHeadingLine(nextL)
                            || isHrLine(nextL)
                            || /^ {0,3}>/.test(nextL)
                            || listItemRe.test(nextL)
                            || (nextL.includes('|') && i + 1 < blockLines.length && isTableSepRow(blockLines[i + 1]))
                        ) {
                            break;
                        }
                        paraLines.push(nextL);
                        i++;
                    }

                    const paraHtml = paraLines.map((part, pIdx) => {
                        const hardBreak = /(?:\s{2}|\\)$/.test(part);
                        const cleaned = part.replace(/\\$/, '').trimEnd();
                        const rendered = inlineMd(cleaned);
                        if (pIdx === paraLines.length - 1) return rendered;
                        return rendered + (hardBreak ? '<br>' : ' ');
                    }).join('');
                    out.push(`<p>${paraHtml}</p>`);
                }

                return out.join('');
            };

            let result = parseBlocks(lines);

            if (footnoteOrder.length > 0) {
                const fnItems = footnoteOrder.map((fnId) => {
                    const safeId = escapeHtml(fnId.replace(/[^a-zA-Z0-9_-]/g, '_'));
                    const text = inlineMd(footnoteDefs.get(fnId) || '');
                    return `<li id="fn-${safeId}">${text} <a href="#fnref-${safeId}" class="md-footnote-back">↩</a></li>`;
                }).join('');
                result += `<section class="md-footnotes"><hr><ol>${fnItems}</ol></section>`;
            }

            return result;
        },

        openTableDialog() {
            const dlg = document.getElementById('tableDialog');
            if (!dlg) return;
            const rowsEl = document.getElementById('tableRows');
            const colsEl = document.getElementById('tableCols');
            if (rowsEl) rowsEl.value = '3';
            if (colsEl) colsEl.value = '3';
            dlg.classList.add('open');
        },

        closeTableDialog() {
            document.getElementById('tableDialog')?.classList.remove('open');
        },

        confirmInsertTable() {
            const rows = Math.max(1, Math.min(20, parseInt(document.getElementById('tableRows')?.value, 10) || 3));
            const cols = Math.max(1, Math.min(10, parseInt(document.getElementById('tableCols')?.value, 10) || 3));
            this.closeTableDialog();
            this.insertTable(rows, cols);
        },

        insertTable(rows, cols) {
            if (!this.quill) return;
            const tableMod = this.quill.getModule('table');
            if (!tableMod) return;
            this.quill.focus();
            if (!this.quill.getSelection()) {
                this.quill.setSelection(this.quill.getLength(), 0);
            }
            tableMod.insertTable(rows, cols);
        },

        tableAction(action) {
            const tableMod = this.quill?.getModule('table');
            if (!tableMod) return;
            try {
                if (typeof tableMod[action] === 'function') {
                    tableMod[action]();
                }
            } catch (e) {
                console.warn('Table action failed:', action, e);
            }
        },

        ensureNoteLinkPopup() {
            if (document.getElementById('noteLinkSuggestions') || !document.body) return;
            const el = document.createElement('div');
            el.id = 'noteLinkSuggestions';
            el.className = 'is-hidden fixed z-50 bg-white dark:bg-slate-800 border-2 border-dark dark:border-slate-500 rounded-xl shadow-hard-sm p-1 min-w-[230px] max-h-[210px] overflow-y-auto custom-scrollbar';
            document.body.appendChild(el);
        },

        getNoteLinkQuery() {
            const range = this.quill?.getSelection();
            if (!range) return '';
            const before = this.quill.getText(0, range.index);
            return before.substring(this.noteLinkTriggerIndex + 2);
        },

        getFilteredLinkTargets(query = '') {
            const q = String(query || '').toLowerCase();
            return this.noteIndex
                .filter((n) => !n.deleted && n.id !== this.currentNoteId)
                .filter((n) => (n.title || 'Untitled').toLowerCase().includes(q));
        },

        checkNoteLinkTrigger() {
            if (!this.quill) return;
            const range = this.quill.getSelection();
            if (!range || range.length > 0) {
                this.closeNoteLinkSuggestions();
                return;
            }
            const before = this.quill.getText(0, range.index);
            if (!this.noteLinkSearchActive) {
                if (before.endsWith('[[')) {
                    this.noteLinkSearchActive = true;
                    this.noteLinkTriggerIndex = range.index - 2;
                    this.noteLinkActiveIndex = 0;
                    this.showNoteLinkSuggestions();
                }
            } else {
                if (range.index < this.noteLinkTriggerIndex + 2) {
                    this.closeNoteLinkSuggestions();
                    return;
                }
                const q = before.substring(this.noteLinkTriggerIndex + 2);
                if (q.includes('\n')) {
                    this.closeNoteLinkSuggestions();
                    return;
                }
                this.renderNoteLinkSuggestions(this.getFilteredLinkTargets(q));
            }
        },

        showNoteLinkSuggestions() {
            const range = this.quill?.getSelection();
            const popup = document.getElementById('noteLinkSuggestions');
            if (!range || !popup) return;
            const rect = this.quill.container.getBoundingClientRect();
            const bounds = this.quill.getBounds(range.index);
            popup.style.top = `${Math.max(12, rect.top + bounds.bottom)}px`;
            popup.style.left = `${Math.max(12, rect.left + bounds.left)}px`;
            popup.classList.remove('is-hidden');
            this.renderNoteLinkSuggestions(this.getFilteredLinkTargets(''));
        },

        closeNoteLinkSuggestions() {
            this.noteLinkSearchActive = false;
            this.noteLinkTriggerIndex = -1;
            this.noteLinkActiveIndex = 0;
            document.getElementById('noteLinkSuggestions')?.classList.add('is-hidden');
        },

        renderNoteLinkSuggestions(filtered) {
            const popup = document.getElementById('noteLinkSuggestions');
            if (!popup) return;

            if (!filtered.length) {
                popup.innerHTML = '<div class="px-3 py-2 text-xs font-bold text-slate-400 italic">No matching notes</div>';
                return;
            }

            popup.innerHTML = '';
            filtered.slice(0, 12).forEach((note, idx) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                const selected = idx === this.noteLinkActiveIndex;
                btn.className = `w-full text-left px-2.5 py-1.5 text-xs font-bold rounded-lg flex items-center gap-2 transition-colors cursor-pointer ${selected ? 'bg-blue text-white' : 'text-dark dark:text-slate-200 hover:bg-blue/10'}`;
                btn.innerHTML = `<i data-lucide="file-text" class="w-3.5 h-3.5 flex-none"></i><span class="truncate">${escapeHtml(note.title || 'Untitled')}</span>`;
                btn.onclick = (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    this.insertNoteLink(note);
                };
                popup.appendChild(btn);
            });
            this.safeCreateIcons(popup);
        },

        insertNoteLink(note) {
            const range = this.quill?.getSelection();
            if (!range) return;
            const len = range.index - this.noteLinkTriggerIndex;
            this.quill.deleteText(this.noteLinkTriggerIndex, len);
            const label = `Note: ${note.title || 'Untitled'}`;
            this.quill.insertText(this.noteLinkTriggerIndex, label, 'link', `#note-${note.id}`);
            this.quill.insertText(this.noteLinkTriggerIndex + label.length, ' ');
            this.quill.setSelection(this.noteLinkTriggerIndex + label.length + 1, 0);
            this.closeNoteLinkSuggestions();
        },

});
