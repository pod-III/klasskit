'use strict';

Object.assign(app, {
        /* ========================================================
           RIGHT-CLICK CONTEXT MENU MODULE (FILES & FOLDERS)
           ======================================================== */
        closeContextMenus() {
            document.querySelectorAll('.note-ctx-menu').forEach((m) => m.remove());
        },

        setupContextMenus() {
            if (this._contextMenusBound) return;
            this._contextMenusBound = true;

            const fmModal = document.getElementById('fileManagerModal');
            if (fmModal) {
                fmModal.addEventListener('contextmenu', (e) => {
                    const folderEl = e.target.closest('[data-fm-folder-id], [data-fm-folder-card-id]');
                    if (folderEl) {
                        const folderId = folderEl.dataset.fmFolderId || folderEl.dataset.fmFolderCardId;
                        if (!folderId) return;
                        e.preventDefault();
                        e.stopPropagation();
                        this.showFolderContextMenu(e, folderId, { source: 'fm' });
                        return;
                    }

                    const fileEl = e.target.closest('[data-fm-id]');
                    if (fileEl) {
                        const itemId = fileEl.dataset.fmId;
                        if (!itemId) return;
                        e.preventDefault();
                        e.stopPropagation();

                        const view = this.fmState.view || 'root';
                        const kind = view === 'buffer' ? 'buffer' : (view === 'trash' ? 'trash' : 'notes');

                        if (this.fmState.selectedNoteIds.has(itemId) && this.fmState.selectedNoteIds.size > 1) {
                            this.showFmBulkContextMenu(e, kind);
                        } else {
                            this.showNoteContextMenu(e, itemId, { source: 'fm', kind });
                        }
                        return;
                    }

                    if (e.target.closest('#fmFileList')) {
                        e.preventDefault();
                        e.stopPropagation();
                        this.showFmBackgroundContextMenu(e);
                    }
                });
            }

            const notesList = document.getElementById('notesList');
            if (notesList) {
                notesList.addEventListener('contextmenu', (e) => {
                    const folderHeader = e.target.closest('.folder-header[data-folder-id]');
                    if (folderHeader) {
                        const folderId = folderHeader.dataset.folderId;
                        if (!folderId) return;
                        e.preventDefault();
                        e.stopPropagation();
                        this.showFolderContextMenu(e, folderId, { source: 'sidebar' });
                        return;
                    }

                    const bufferItem = e.target.closest('.note-item[data-buffer-id]');
                    if (bufferItem) {
                        const bufferId = bufferItem.dataset.bufferId;
                        if (!bufferId) return;
                        e.preventDefault();
                        e.stopPropagation();
                        this.showNoteContextMenu(e, bufferId, { source: 'sidebar', kind: 'buffer' });
                        return;
                    }

                    const noteItem = e.target.closest('.note-item[data-note-id]');
                    if (noteItem) {
                        const noteId = noteItem.dataset.noteId;
                        if (!noteId) return;
                        e.preventDefault();
                        e.stopPropagation();
                        const kind = this.mode === 'trash' ? 'trash' : 'notes';
                        this.showNoteContextMenu(e, noteId, { source: 'sidebar', kind });
                    }
                });
            }

            ['notesList', 'fmFileList', 'fmFolderList'].forEach((id) => {
                document.getElementById(id)?.addEventListener('scroll', () => this.closeContextMenus(), { passive: true });
            });
            window.addEventListener('resize', () => this.closeContextMenus());
        },

        positionContextMenu(menu, e, anchorEl = null) {
            menu.style.visibility = 'hidden';
            menu.style.left = '0px';
            menu.style.top = '0px';
            document.body.appendChild(menu);
            this.safeCreateIcons(menu);

            const vw = window.innerWidth || 1000;
            const vh = window.innerHeight || 700;
            const mw = menu.offsetWidth || 200;
            const mh = menu.offsetHeight || 220;

            let rawX = 160;
            let rawY = 80;
            const isPointer = e && e.type === 'contextmenu' && typeof e.clientX === 'number';
            if (isPointer) {
                rawX = e.clientX;
                rawY = e.clientY;
            } else if (anchorEl && typeof anchorEl.getBoundingClientRect === 'function') {
                const rect = anchorEl.getBoundingClientRect();
                rawX = rect.left - Math.max(0, mw - rect.width);
                rawY = rect.bottom + 4;
            } else if (e && typeof e.clientX === 'number' && (e.clientX !== 0 || e.clientY !== 0)) {
                rawX = e.clientX;
                rawY = e.clientY;
            }

            const left = Math.max(8, Math.min(rawX, vw - mw - 8));
            const top = Math.max(8, Math.min(rawY, vh - mh - 8));
            menu.style.left = `${left}px`;
            menu.style.top = `${top}px`;
            menu.style.visibility = 'visible';
        },

        createCtxButton({ label, icon, toneClass = 'text-dark dark:text-slate-200', hoverClass = 'hover:bg-blue/10', iconTone = '', onClick }) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `w-full text-left px-3 py-1.5 text-xs font-bold ${toneClass} ${hoverClass} flex items-center gap-2 transition-colors cursor-pointer`;
            const iconHtml = icon
                ? `<i data-lucide="${escapeHtml(icon)}" class="w-3.5 h-3.5 ${iconTone} flex-none pointer-events-none"></i>`
                : '';
            btn.innerHTML = `${iconHtml}<span class="truncate">${escapeHtml(label)}</span>`;
            btn.onclick = (ev) => {
                ev.stopPropagation();
                this.closeContextMenus();
                if (typeof onClick === 'function') onClick(ev);
            };
            return btn;
        },

        createCtxDivider() {
            const div = document.createElement('div');
            div.className = 'border-t border-slate-200 dark:border-slate-700 my-1 mx-2';
            return div;
        },

        createCtxHeader(text) {
            const hdr = document.createElement('div');
            hdr.className = 'text-[10px] font-black text-slate-400 uppercase tracking-wider px-3 py-1 truncate';
            hdr.textContent = text;
            return hdr;
        },

        async renameNoteTitle(noteId) {
            const meta = this.noteIndex.find((n) => n.id === noteId && !n.deleted);
            if (!meta) return;
            const nextTitle = await this.showPrompt('Rename Note', 'Enter a new title for this note', 'pencil', meta.title || '');
            if (nextTitle === null) return;

            const cleanTitle = nextTitle.trim().slice(0, 140);
            const now = Date.now();
            meta.title = cleanTitle;
            meta.updatedAt = now;

            await this.updateLocalNoteMetadata(noteId, { title: cleanTitle, updatedAt: now });
            await this.persistIndex();

            if (this.currentNoteId === noteId && this.mode === 'notes') {
                const titleEl = document.getElementById('noteTitle');
                const headerTitle = document.getElementById('headerNoteTitle');
                if (titleEl) titleEl.value = cleanTitle;
                if (headerTitle) headerTitle.textContent = cleanTitle || 'Untitled';
            }

            if (meta.localOnly) {
                const localFull = (await LessonDB.getNote(noteId)) || { ...meta, content: '' };
                this.syncSingleNoteToCloud(localFull, { isCreate: true });
            } else {
                this.syncBatchMetadataToCloud([noteId], { title: cleanTitle, updated_at: now });
            }

            this.renderNotesList();
            this.refreshFileManagerIfOpen();
            this.showToast('Note renamed', 'success');
        },

        async bulkPinSelectedNotes(pinState, explicitIds) {
            const ids = Array.isArray(explicitIds) ? explicitIds : Array.from(this.fmState.selectedNoteIds);
            const targets = ids
                .map((id) => this.noteIndex.find((n) => n.id === id && !n.deleted))
                .filter(Boolean);
            if (!targets.length) return;

            const nextPinned = typeof pinState === 'boolean'
                ? pinState
                : !targets.every((n) => Boolean(n.pinned));

            for (const meta of targets) {
                meta.pinned = nextPinned;
                await this.updateLocalNoteMetadata(meta.id, { pinned: nextPinned });
            }

            await this.savePinnedIds();
            await this.persistIndex();
            this.updatePinButtonUI();
            this.renderNotesList();
            this.refreshFileManagerIfOpen();
            this.showToast(
                `${nextPinned ? 'Pinned' : 'Unpinned'} ${targets.length} note${targets.length === 1 ? '' : 's'}`,
                'info'
            );
        },

        showNoteContextMenu(e, itemId, options = {}) {
            this.closeContextMenus();

            const source = options.source || 'sidebar';
            let kind = options.kind;
            if (!kind) {
                if (this.bufferNotes.some((b) => b.id === itemId)) kind = 'buffer';
                else {
                    const m = this.noteIndex.find((n) => n.id === itemId);
                    kind = m?.deleted ? 'trash' : 'notes';
                }
            }

            const menu = document.createElement('div');
            menu.className = 'note-ctx-menu fixed py-1.5 min-w-[200px]';

            if (kind === 'buffer') {
                const buf = this.bufferNotes.find((b) => b.id === itemId);
                if (!buf) return;

                menu.appendChild(this.createCtxButton({
                    label: 'Open Scratchpad',
                    icon: 'external-link',
                    iconTone: 'text-orange',
                    onClick: () => {
                        if (source === 'fm') this.openNoteFromFileManager(itemId, true);
                        else this.loadBufferNote(itemId);
                    }
                }));
                menu.appendChild(this.createCtxButton({
                    label: 'Keep Forever',
                    icon: 'bookmark-check',
                    toneClass: 'font-extrabold text-green',
                    hoverClass: 'hover:bg-blue/10',
                    onClick: () => this.bulkPromoteSelectedBuffers(null, [itemId])
                }));
                menu.appendChild(this.createCtxDivider());
                menu.appendChild(this.createCtxButton({
                    label: 'Delete Scratchpad Note',
                    icon: 'trash-2',
                    toneClass: 'font-extrabold text-pink',
                    hoverClass: 'hover:bg-pink/10',
                    onClick: () => this.deleteBufferNote(itemId)
                }));

                this.positionContextMenu(menu, e, e?.target?.closest?.('.note-ctx-trigger'));
                return;
            }

            const meta = this.noteIndex.find((n) => n.id === itemId);
            if (!meta) return;

            if (kind === 'trash' || meta.deleted) {
                menu.appendChild(this.createCtxButton({
                    label: 'Open (Read-Only)',
                    icon: 'external-link',
                    iconTone: 'text-blue',
                    onClick: () => {
                        if (source === 'fm') this.openNoteFromFileManager(itemId, false);
                        else this.loadNote(itemId);
                    }
                }));
                menu.appendChild(this.createCtxButton({
                    label: 'Restore Note',
                    icon: 'refresh-ccw',
                    toneClass: 'font-extrabold text-green',
                    hoverClass: 'hover:bg-blue/10',
                    onClick: () => this.bulkRestoreSelectedNotes([itemId])
                }));
                menu.appendChild(this.createCtxDivider());
                menu.appendChild(this.createCtxButton({
                    label: 'Delete Forever',
                    icon: 'flame',
                    toneClass: 'font-extrabold text-pink',
                    hoverClass: 'hover:bg-pink/10',
                    onClick: () => this.bulkPermanentDeleteSelectedNotes([itemId])
                }));

                this.positionContextMenu(menu, e, e?.target?.closest?.('.note-ctx-trigger'));
                return;
            }

            const isPinned = Boolean(meta.pinned);
            if (source === 'fm') {
                menu.appendChild(this.createCtxButton({
                    label: 'Open Note',
                    icon: 'external-link',
                    toneClass: 'font-extrabold text-blue',
                    onClick: () => this.openNoteFromFileManager(itemId, false)
                }));
            }

            menu.appendChild(this.createCtxButton({
                label: isPinned ? 'Unpin Note' : 'Pin Note',
                icon: isPinned ? 'pin-off' : 'pin',
                toneClass: 'font-extrabold text-orange',
                hoverClass: 'hover:bg-orange/10',
                onClick: () => this.togglePinNote(itemId)
            }));

            menu.appendChild(this.createCtxButton({
                label: 'Rename Note',
                icon: 'pencil',
                onClick: () => this.renameNoteTitle(itemId)
            }));

            menu.appendChild(this.createCtxDivider());

            if (this.folders.length > 0) {
                menu.appendChild(this.createCtxHeader('Move to'));

                this.folders.forEach((f) => {
                    const isCurrent = meta.folderId === f.id;
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = 'w-full text-left px-3 py-1.5 text-xs font-bold text-dark dark:text-slate-200 hover:bg-blue/10 flex items-center gap-2 transition-colors cursor-pointer';
                    btn.innerHTML = `<span class="w-2.5 h-2.5 rounded-full flex-none" style="background:${escapeHtml(f.color)}"></span><span class="truncate flex-1">${escapeHtml(f.name)}</span>${isCurrent ? '<i data-lucide="check" class="w-3.5 h-3.5 text-blue flex-none"></i>' : ''}`;
                    btn.onclick = (ev) => {
                        ev.stopPropagation();
                        this.closeContextMenus();
                        this.moveNoteToFolder(itemId, f.id);
                    };
                    menu.appendChild(btn);
                });

                const unfiledBtn = this.createCtxButton({
                    label: 'Unfiled',
                    icon: 'inbox',
                    toneClass: 'text-slate-500 dark:text-slate-300',
                    onClick: () => this.moveNoteToFolder(itemId, null)
                });
                menu.appendChild(unfiledBtn);
                menu.appendChild(this.createCtxDivider());
            }

            menu.appendChild(this.createCtxButton({
                label: 'Move to Trash',
                icon: 'trash-2',
                toneClass: 'font-extrabold text-pink',
                hoverClass: 'hover:bg-pink/10',
                onClick: () => this.softDeleteNote(itemId)
            }));

            this.positionContextMenu(menu, e, e?.target?.closest?.('.note-ctx-trigger'));
        },

        showFmBulkContextMenu(e, kind) {
            this.closeContextMenus();
            const count = this.fmState.selectedNoteIds.size;
            if (!count) return;

            const menu = document.createElement('div');
            menu.className = 'note-ctx-menu fixed py-1.5 min-w-[205px]';
            menu.appendChild(this.createCtxHeader(`${count} Notes Selected`));

            if (kind === 'buffer') {
                menu.appendChild(this.createCtxButton({
                    label: 'Keep Selected Forever',
                    icon: 'bookmark-check',
                    toneClass: 'font-extrabold text-green',
                    onClick: () => this.bulkPromoteSelectedBuffers(null)
                }));
                menu.appendChild(this.createCtxDivider());
                menu.appendChild(this.createCtxButton({
                    label: 'Delete Selected',
                    icon: 'trash-2',
                    toneClass: 'font-extrabold text-pink',
                    hoverClass: 'hover:bg-pink/10',
                    onClick: () => this.bulkDeleteSelectedBuffers()
                }));
                this.positionContextMenu(menu, e);
                return;
            }

            if (kind === 'trash') {
                menu.appendChild(this.createCtxButton({
                    label: 'Restore Selected',
                    icon: 'refresh-ccw',
                    toneClass: 'font-extrabold text-green',
                    onClick: () => this.bulkRestoreSelectedNotes()
                }));
                menu.appendChild(this.createCtxDivider());
                menu.appendChild(this.createCtxButton({
                    label: 'Delete Forever',
                    icon: 'flame',
                    toneClass: 'font-extrabold text-pink',
                    hoverClass: 'hover:bg-pink/10',
                    onClick: () => this.bulkPermanentDeleteSelectedNotes()
                }));
                this.positionContextMenu(menu, e);
                return;
            }

            const selectedMetas = Array.from(this.fmState.selectedNoteIds)
                .map((id) => this.noteIndex.find((n) => n.id === id && !n.deleted))
                .filter(Boolean);
            const allPinned = selectedMetas.length > 0 && selectedMetas.every((n) => Boolean(n.pinned));

            menu.appendChild(this.createCtxButton({
                label: allPinned ? 'Unpin Selected' : 'Pin Selected',
                icon: allPinned ? 'pin-off' : 'pin',
                toneClass: 'font-extrabold text-orange',
                hoverClass: 'hover:bg-orange/10',
                onClick: () => this.bulkPinSelectedNotes(!allPinned)
            }));

            if (this.folders.length > 0) {
                menu.appendChild(this.createCtxDivider());
                menu.appendChild(this.createCtxHeader('Move Selected to'));
                this.folders.forEach((f) => {
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = 'w-full text-left px-3 py-1.5 text-xs font-bold text-dark dark:text-slate-200 hover:bg-blue/10 flex items-center gap-2 transition-colors cursor-pointer';
                    btn.innerHTML = `<span class="w-2.5 h-2.5 rounded-full flex-none" style="background:${escapeHtml(f.color)}"></span><span class="truncate">${escapeHtml(f.name)}</span>`;
                    btn.onclick = (ev) => {
                        ev.stopPropagation();
                        this.closeContextMenus();
                        this.bulkMoveSelectedNotes(f.id);
                    };
                    menu.appendChild(btn);
                });
                menu.appendChild(this.createCtxButton({
                    label: 'Unfiled',
                    icon: 'inbox',
                    toneClass: 'text-slate-500 dark:text-slate-300',
                    onClick: () => this.bulkMoveSelectedNotes(null)
                }));
            }

            menu.appendChild(this.createCtxDivider());
            menu.appendChild(this.createCtxButton({
                label: 'Move Selected to Trash',
                icon: 'trash-2',
                toneClass: 'font-extrabold text-pink',
                hoverClass: 'hover:bg-pink/10',
                onClick: () => this.bulkTrashSelectedNotes()
            }));

            this.positionContextMenu(menu, e);
        },

        showFolderContextMenu(e, folderId, options = {}) {
            this.closeContextMenus();
            const folder = this.folders.find((f) => f.id === folderId);
            if (!folder) return;

            const source = options.source || 'sidebar';
            const menu = document.createElement('div');
            menu.className = 'note-ctx-menu fixed py-1.5 min-w-[190px]';

            if (source === 'fm') {
                menu.appendChild(this.createCtxButton({
                    label: 'Open Folder',
                    icon: 'folder-open',
                    toneClass: 'font-extrabold text-blue',
                    onClick: () => this.setFileManagerView(`folder:${folderId}`)
                }));
            } else {
                menu.appendChild(this.createCtxButton({
                    label: 'Manage in Files',
                    icon: 'folder-tree',
                    toneClass: 'font-extrabold text-blue',
                    onClick: () => this.openFileManager(`folder:${folderId}`)
                }));
            }

            menu.appendChild(this.createCtxButton({
                label: 'New Note in Folder',
                icon: 'file-plus',
                iconTone: 'text-blue',
                onClick: () => {
                    if (this.isFileManagerOpen()) this.closeFileManager();
                    this.createNewNote({ folderId });
                }
            }));

            menu.appendChild(this.createCtxDivider());

            menu.appendChild(this.createCtxButton({
                label: 'Rename',
                icon: 'pencil',
                onClick: () => this.renameFolder(folderId)
            }));
            menu.appendChild(this.createCtxButton({
                label: 'Change Color',
                icon: 'palette',
                onClick: () => this.changeFolderColor(folderId)
            }));

            menu.appendChild(this.createCtxDivider());

            if (source === 'fm' && this.fmState.selectedFolderIds.has(folderId) && this.fmState.selectedFolderIds.size > 1) {
                menu.appendChild(this.createCtxButton({
                    label: `Delete ${this.fmState.selectedFolderIds.size} Folders`,
                    icon: 'trash-2',
                    toneClass: 'font-extrabold text-pink',
                    hoverClass: 'hover:bg-pink/10',
                    onClick: () => this.bulkDeleteSelectedFolders()
                }));
            } else {
                menu.appendChild(this.createCtxButton({
                    label: 'Delete Folder',
                    icon: 'trash-2',
                    toneClass: 'font-extrabold text-pink',
                    hoverClass: 'hover:bg-pink/10',
                    onClick: () => this.deleteUserFolder(folderId)
                }));
            }

            this.positionContextMenu(menu, e, e?.target?.closest?.('.folder-menu-btn'));
        },

        showFmBackgroundContextMenu(e) {
            this.closeContextMenus();
            const view = this.fmState.view || 'root';
            const menu = document.createElement('div');
            menu.className = 'note-ctx-menu fixed py-1.5 min-w-[185px]';

            if (view !== 'trash') {
                menu.appendChild(this.createCtxButton({
                    label: view === 'buffer' ? 'New 3d Scratchpad Note' : 'New Note Here',
                    icon: 'plus',
                    toneClass: 'font-extrabold text-blue',
                    onClick: () => this.fmCreateNoteInCurrentView()
                }));
            }
            if (view !== 'buffer' && view !== 'trash') {
                menu.appendChild(this.createCtxButton({
                    label: 'New Folder',
                    icon: 'folder-plus',
                    iconTone: 'text-orange',
                    onClick: () => this.createFolder()
                }));
            }

            if (!menu.children.length) return;
            this.positionContextMenu(menu, e);
        },

        showFolderMenu(e, folderId) {
            this.showFolderContextMenu(e, folderId, { source: 'sidebar' });
        }
});
