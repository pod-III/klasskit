/**
 * KlassKit Shared Picture Bank Component
 * Standardized per-set image tray modeled after Card Maker's Picture Bank:
 * - Upload, Drag & Drop, Global Ctrl+V Paste, and Multi-Select Media Library Picker
 * - SHA-256 deduplicated flat cloud storage (kkmedia://<id>) or sandbox/local fallback
 * - Numbered thumbnail grid with click-to-place, drag-to-slot, Auto-Fill, and safe workspace removal
 */
(function (global) {
    'use strict';

    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function refreshIcons(root) {
        if (!global.lucide || typeof global.lucide.createIcons !== 'function') return;
        try {
            if (root) global.lucide.createIcons({ root });
            else global.lucide.createIcons();
        } catch (_) {
            try { global.lucide.createIcons(); } catch (__) {}
        }
    }

    async function confirmAction(title, message) {
        if (typeof global.showConfirmModal === 'function') {
            return await global.showConfirmModal(message, {
                title,
                confirmText: 'Remove',
                cancelText: 'Keep',
                icon: 'trash-2',
                iconColor: 'red'
            });
        }
        return global.confirm(`${title}\n\n${message}`);
    }

    async function defaultStoreFile(file, { toolId, setId, onToast }) {
        let user = null;
        if (typeof global.getCloudUser === 'function') {
            try { user = await global.getCloudUser(); } catch (_) { user = null; }
        }
        if (user && !user.is_sandbox && typeof global.uploadMediaWithMeta === 'function') {
            const meta = await global.uploadMediaWithMeta(file, toolId, setId || null);
            if (meta.deduplicated) {
                onToast?.('Already in your Picture Library — reused with no extra space used!', 'info');
            }
            return meta.ref || meta.url;
        }
        if (global.KlassKitMediaInput && typeof global.KlassKitMediaInput.uploadFile === 'function') {
            return await global.KlassKitMediaInput.uploadFile(file, { toolId, setId });
        }
        if (user && !user.is_sandbox && typeof global.uploadMedia === 'function') {
            return await global.uploadMedia(file, toolId, setId || null);
        }
        return await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = () => reject(new Error('Failed to read image file.'));
            reader.readAsDataURL(file);
        });
    }

    async function defaultResolveBatch(srcs, customResolve) {
        if (!Array.isArray(srcs) || srcs.length === 0) return [];
        if (typeof customResolve === 'function') {
            return await Promise.all(srcs.map(s => customResolve(s)));
        }
        if (typeof global.resolveMediaUrls === 'function') {
            return await global.resolveMediaUrls(srcs);
        }
        if (global.KlassKitMediaInput && typeof global.KlassKitMediaInput.resolveUrl === 'function') {
            return await Promise.all(srcs.map(s => global.KlassKitMediaInput.resolveUrl(s)));
        }
        return srcs.slice();
    }

    function mount(containerEl, config = {}) {
        const root = typeof containerEl === 'string'
            ? document.querySelector(containerEl)
            : containerEl;
        if (!root) throw new Error('KlassKitPictureBank.mount requires a valid container element.');

        const {
            toolId = 'klasskit',
            title = 'Picture Bank',
            hint = 'Click a picture to place (or drag onto a slot)',
            getSetId = () => null,
            getPool = () => [],
            setPool = () => {},
            storeFile = null,
            resolveSrc = null,
            onAssign = null,
            onAutoFill = null,
            onRemoveSrc = null,
            onClearAll = null,
            onChange = null,
            onToast = null,
            confirm = null,
            countId = '',
            listId = '',
            dragMimeTypes = ['text/klasskit-img'],
            enableGlobalPaste = true,
            columns = 3
        } = config;

        const uid = `kk-pb-${Math.random().toString(36).slice(2, 8)}`;
        const gridColsClass = columns === 4 ? 'grid-cols-4' : (columns === 2 ? 'grid-cols-2' : 'grid-cols-3');

        root.innerHTML = `
            <div class="kk-picture-bank space-y-2.5" data-kk-pb="${uid}">
                <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-1.5 min-w-0">
                        <label class="text-[11px] font-heading font-bold uppercase tracking-wider text-ink-muted truncate">${escapeHtml(title)}</label>
                        <span ${countId ? `id="${escapeHtml(countId)}"` : ''} data-pb-count class="px-1.5 py-0.5 rounded-md bg-blue/15 text-blue text-[10px] font-black">0</span>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                        ${typeof onAutoFill === 'function' ? `
                        <button type="button" data-pb-autofill
                            class="px-2 py-1 rounded-lg bg-green/20 hover:bg-green/35 text-ink border-2 border-line text-[10px] font-heading font-bold uppercase transition-colors cursor-pointer"
                            title="Fill empty slots with images from ${escapeHtml(title)}">
                            Auto-Fill
                        </button>` : ''}
                        <button type="button" data-pb-clear
                            class="hidden px-2 py-1 rounded-lg bg-pink/15 hover:bg-pink hover:text-on-pink text-pink border-2 border-line text-[10px] font-heading font-bold uppercase flex items-center gap-1 transition-colors cursor-pointer"
                            title="Remove all pictures from this workspace">
                            <i data-lucide="trash-2" class="w-3 h-3"></i> Delete All
                        </button>
                    </div>
                </div>

                <div data-pb-dropzone
                    class="p-2.5 border-2 border-dashed border-line rounded-xl bg-surface-muted/80 flex items-center justify-between gap-2 transition-colors">
                    <div class="min-w-0">
                        <p class="text-[11px] font-bold text-ink leading-tight">Drop, Paste, or Add</p>
                        <p class="text-[10px] text-ink-muted truncate">${escapeHtml(hint)}</p>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                        <button type="button" data-pb-library
                            class="btn-chunky bg-card text-ink border-2 border-line px-2.5 py-1.5 rounded-xl text-[10px] font-heading font-bold uppercase flex items-center gap-1 cursor-pointer"
                            title="Pick from your Media Library">
                            <i data-lucide="folder-open" class="w-3.5 h-3.5"></i> Library
                        </button>
                        <button type="button" data-pb-add
                            class="btn-chunky bg-blue text-on-blue border-2 border-line px-2.5 py-1.5 rounded-xl text-[10px] font-heading font-bold uppercase flex items-center gap-1 cursor-pointer"
                            title="Upload image files">
                            <i data-lucide="image-plus" class="w-3.5 h-3.5"></i> Add
                        </button>
                    </div>
                    <input type="file" data-pb-input multiple accept="image/*" class="hidden" />
                </div>

                <div ${listId ? `id="${escapeHtml(listId)}"` : ''} data-pb-list class="grid ${gridColsClass} gap-2 max-h-56 overflow-y-auto custom-scrollbar pr-0.5">
                    <p class="col-span-${columns} text-ink-muted text-[10px] italic py-2 text-center">No pictures stored yet.</p>
                </div>
            </div>
        `;

        const countEl = root.querySelector('[data-pb-count]');
        const autoFillBtn = root.querySelector('[data-pb-autofill]');
        const clearBtn = root.querySelector('[data-pb-clear]');
        const dropzone = root.querySelector('[data-pb-dropzone]');
        const libraryBtn = root.querySelector('[data-pb-library]');
        const addBtn = root.querySelector('[data-pb-add]');
        const fileInput = root.querySelector('[data-pb-input]');
        const listEl = root.querySelector('[data-pb-list]');

        refreshIcons(root);

        function readPool() {
            const raw = getPool();
            return Array.isArray(raw) ? raw : [];
        }

        function writePool(next) {
            setPool(next);
            onChange?.(next);
        }

        function ensure(src, name = '') {
            if (!src) return false;
            const pool = [...readPool()];
            if (pool.some(item => item && item.src === src)) return false;
            pool.push({
                id: `tray_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
                src,
                name,
                createdAt: Date.now()
            });
            writePool(pool);
            return true;
        }

        async function addFiles(fileList) {
            const files = Array.from(fileList || []).filter(f => f && f.type && f.type.startsWith('image/'));
            if (files.length === 0) return;

            onToast?.(`Saving ${files.length} picture${files.length > 1 ? 's' : ''}...`, 'info');
            let added = 0;
            let lastError = null;
            const setId = typeof getSetId === 'function' ? getSetId() : null;

            for (const file of files) {
                try {
                    const src = typeof storeFile === 'function'
                        ? await storeFile(file, { toolId, setId })
                        : await defaultStoreFile(file, { toolId, setId, onToast });
                    if (src) {
                        ensure(src, file.name || '');
                        added++;
                    }
                } catch (err) {
                    lastError = err;
                    console.error('[PictureBank] Failed to store picture:', err);
                }
            }

            if (added > 0) {
                await render();
                onToast?.(`Saved ${added} picture${added > 1 ? 's' : ''} to ${title}`, 'success');
            }
            const failed = files.length - added;
            if (failed > 0) {
                onToast?.(lastError?.message || `${failed} picture${failed === 1 ? '' : 's'} could not be saved.`, 'error');
            }
        }

        async function addFromLibrary() {
            if (!global.KlassKitMediaInput || typeof global.KlassKitMediaInput.pickFromLibrary !== 'function') {
                onToast?.('Media Library is unavailable on this page.', 'error');
                return;
            }
            try {
                const picked = await global.KlassKitMediaInput.pickFromLibrary({
                    title: `Add Pictures to ${title}`,
                    multiple: true
                });
                const refs = Array.isArray(picked) ? picked : (picked ? [picked] : []);
                if (refs.length === 0) return;

                let addedCount = 0;
                for (const ref of refs) {
                    if (ensure(ref, 'Library Image')) addedCount++;
                }
                await render();
                if (addedCount > 0) {
                    onToast?.(`Added ${addedCount} picture${addedCount > 1 ? 's' : ''} from Media Library`, 'success');
                } else {
                    onToast?.('Selected pictures are already in this Picture Bank', 'info');
                }
            } catch (err) {
                onToast?.(err?.message || 'Could not open Media Library.', 'error');
            }
        }

        async function removeItem(itemId) {
            const pool = [...readPool()];
            const idx = pool.findIndex(item => item && item.id === itemId);
            if (idx === -1) return;

            const msg = 'Remove this picture from the Picture Bank and current workspace? Your Media Library and saved sets are not deleted.';
            const confirmed = typeof confirm === 'function'
                ? await confirm('Remove Picture', msg)
                : await confirmAction('Remove Picture', msg);
            if (!confirmed) return;

            const [removed] = pool.splice(idx, 1);
            writePool(pool);
            if (removed?.src) {
                await onRemoveSrc?.(removed.src);
            }
            await render();
        }

        async function clear() {
            const pool = [...readPool()];
            if (pool.length === 0) return;
            const msg = 'Remove all pictures from this workspace Picture Bank? Your Media Library and saved sets are not deleted.';
            const confirmed = typeof confirm === 'function'
                ? await confirm('Delete All Pictures', msg)
                : await confirmAction('Delete All Pictures', msg);
            if (!confirmed) return;

            const removedSrcs = pool.map(p => p?.src).filter(Boolean);
            writePool([]);
            await onClearAll?.(removedSrcs);
            await render();
            onToast?.('All pictures removed from workspace', 'info');
        }

        let renderSeq = 0;
        async function render() {
            const seq = ++renderSeq;
            const pool = readPool();
            if (countEl) countEl.textContent = String(pool.length);
            if (clearBtn) clearBtn.classList.toggle('hidden', pool.length === 0);

            if (pool.length === 0) {
                listEl.innerHTML = `<p class="col-span-${columns} text-ink-muted text-[10px] italic py-2 text-center">No pictures stored yet.</p>`;
                return;
            }

            const resolved = await defaultResolveBatch(pool.map(item => item.src), resolveSrc);
            if (seq !== renderSeq) return;

            listEl.innerHTML = '';
            pool.forEach((item, idx) => {
                const displayUrl = resolved[idx] || item.src;
                const tile = document.createElement('div');
                tile.className = 'relative aspect-square rounded-xl border-2 border-line bg-card overflow-hidden group cursor-pointer shadow-hard-sm hover:-translate-y-0.5 transition-all';
                tile.draggable = true;
                tile.title = hint;

                tile.addEventListener('dragstart', (e) => {
                    for (const mime of dragMimeTypes) {
                        e.dataTransfer.setData(mime, item.src);
                    }
                    e.dataTransfer.effectAllowed = 'copy';
                });

                tile.addEventListener('click', (e) => {
                    if (e.target.closest('button')) return;
                    onAssign?.(item.src, item, idx);
                });

                const imgEl = document.createElement('img');
                imgEl.src = displayUrl;
                imgEl.alt = item.name || `Picture ${idx + 1}`;
                imgEl.className = 'w-full h-full object-contain p-1 pointer-events-none';

                const badge = document.createElement('span');
                badge.className = 'absolute top-1 left-1 px-1.5 py-0.5 rounded bg-ink/80 text-card text-[9px] font-heading font-bold leading-none pointer-events-none';
                badge.textContent = `#${idx + 1}`;

                const delBtn = document.createElement('button');
                delBtn.type = 'button';
                delBtn.className = 'absolute top-1 right-1 p-1 rounded-md bg-pink text-on-pink border border-line opacity-0 group-hover:opacity-100 transition-opacity hover:scale-105 cursor-pointer';
                delBtn.title = 'Remove from workspace';
                delBtn.innerHTML = '<i data-lucide="trash-2" class="w-3 h-3"></i>';
                delBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    removeItem(item.id);
                });

                tile.append(imgEl, badge, delBtn);
                listEl.appendChild(tile);
            });
            refreshIcons(listEl);
        }

        addBtn?.addEventListener('click', () => fileInput?.click());
        libraryBtn?.addEventListener('click', () => addFromLibrary());
        clearBtn?.addEventListener('click', () => clear());
        autoFillBtn?.addEventListener('click', () => onAutoFill?.(readPool()));

        fileInput?.addEventListener('change', async (e) => {
            const files = Array.from(e.target?.files || []);
            e.target.value = '';
            if (files.length > 0) await addFiles(files);
        });

        dropzone?.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropzone.classList.add('ring-2', 'ring-blue');
        });
        dropzone?.addEventListener('dragleave', () => {
            dropzone.classList.remove('ring-2', 'ring-blue');
        });
        dropzone?.addEventListener('drop', async (e) => {
            e.preventDefault();
            dropzone.classList.remove('ring-2', 'ring-blue');
            if (e.dataTransfer?.files?.length) {
                await addFiles(e.dataTransfer.files);
            }
        });

        let onPaste = null;
        if (enableGlobalPaste) {
            onPaste = async (e) => {
                const active = document.activeElement;
                if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable)) {
                    return;
                }
                const items = Array.from(e.clipboardData?.items || []);
                const imageFiles = items
                    .filter(it => it.type && it.type.startsWith('image/'))
                    .map(it => it.getAsFile())
                    .filter(Boolean);
                if (imageFiles.length > 0) {
                    e.preventDefault();
                    await addFiles(imageFiles);
                }
            };
            global.addEventListener('paste', onPaste);
        }

        render();

        return {
            render,
            addFiles,
            addFromLibrary,
            ensure,
            getPool: readPool,
            clear,
            destroy() {
                if (onPaste) global.removeEventListener('paste', onPaste);
                root.innerHTML = '';
            }
        };
    }

    global.KlassKitPictureBank = { mount };
})(window);
