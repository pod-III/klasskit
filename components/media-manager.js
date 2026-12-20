/**
 * Media Manager Logic for KlassKit
 * Handles both Cloud and Sandbox storage inspection and deletion.
 */

const MediaManager = {
    modal: null,
    grid: null,
    loader: null,
    empty: null,
    breadcrumbs: null,
    usageText: null,
    clearAllBtn: null,
    refreshBtn: null,
    filterInput: null,
    sortSelect: null,

    filterQuery: '',
    sortBy: 'folder-asc',
    cachedGroups: null,
    cachedMode: null,

    selectionMode: false,
    selectedItems: new Map(),

    pickerMode: false,
    pickerMultiple: false,
    _pickerResolve: null,
    _pickerOnSelect: null,
    _initialized: false,
    _objectUrls: [],
    uploadBtn: null,
    uploadInput: null,
    emptyUploadBtn: null,
    pickConfirmBtn: null,
    dropOverlay: null,

    selectBtn: null,
    selectAllBtn: null,
    deleteSelectedBtn: null,
    cancelSelectBtn: null,
    selectionCount: null,
    selectionActions: null,

    escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    },

    escapeSelector(val) {
        if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
            return CSS.escape(String(val ?? ''));
        }
        return String(val ?? '').replace(/["\\]/g, '\\$&');
    },

    formatBytes(bytes) {
        const n = Number(bytes) || 0;
        if (n < 1024) return `${Math.max(1, Math.round(n))} B`;
        if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
        return `${(n / (1024 * 1024)).toFixed(1)} MB`;
    },

    parseSandboxUid(uid) {
        const raw = String(uid || '');
        const sepIndex = raw.indexOf('::');
        if (sepIndex === -1) return { dbName: '', key: raw, uid: raw };
        return {
            dbName: raw.slice(0, sepIndex),
            key: raw.slice(sepIndex + 2),
            uid: raw
        };
    },

    // Picked blob: URLs are handed to the caller, so keep them alive when the modal closes.
    retainObjectUrls(val) {
        if (!Array.isArray(this._objectUrls) || this._objectUrls.length === 0) return;
        const keep = new Set((Array.isArray(val) ? val : [val]).filter(v => typeof v === 'string' && v.startsWith('blob:')));
        if (keep.size) this._objectUrls = this._objectUrls.filter(url => !keep.has(url));
    },

    revokeObjectUrls() {
        if (!Array.isArray(this._objectUrls) || this._objectUrls.length === 0) return;
        for (const url of this._objectUrls) {
            try { URL.revokeObjectURL(url); } catch (_) {}
        }
        this._objectUrls = [];
    },

    async confirmAction(message, { title = 'Are you sure?', confirmText = 'Confirm', cancelText = 'Cancel', icon = 'alert-triangle', iconColor = 'red' } = {}) {
        if (typeof window.showConfirmModal === 'function') {
            return await window.showConfirmModal(message, { title, confirmText, cancelText, icon, iconColor });
        }
        if (window.KlassKitModalToast && typeof window.KlassKitModalToast.confirm === 'function') {
            return await window.KlassKitModalToast.confirm(title, message, {
                variant: iconColor === 'red' ? 'danger' : 'primary',
                confirmText,
                cancelText,
                icon
            });
        }
        return window.confirm(`${title}\n\n${message}`);
    },
    
    KNOWN_DB_NAMES: [
        { name: 'PosterStudioDB', label: 'Poster Studio', store: 'imgs' },
        { name: 'PresentationDB', label: 'Speedy Slides', store: 'images' },
        { name: 'KlassKit_Resources', label: 'Poster Display', store: 'posters' },
        { name: 'KlassKitRevealDB', label: 'Reveal Picture', store: 'Presets' },
        { name: 'KlassKitMemoryDB_V3', label: 'Card Match (Recent)', store: 'Presets' },
        { name: 'KlassKitMemoryDB_V2', label: 'Card Match (Earlier)', store: 'Configs' },
        { name: 'KKThisOrThatDB', label: 'This or That', store: 'image_cache' },
        { name: 'MemoryBlockKlassKitDB_V2', label: 'Memory Block', store: 'image_cache' },
        { name: 'FlashcardDB', label: 'Word Flashcards', store: 'flashcards' },
        { name: 'MysteryBoxDB', label: 'Mystery Box (Earlier)', store: 'images' },
        { name: 'WordSearchDB', label: 'Word Search', store: 'games' },
        { name: 'WordSortDB', label: 'Word Sort', store: 'sets' },
        { name: 'CrosswordDB', label: 'Crossword', store: 'puzzles' },
        { name: 'HangmanDB', label: 'Hangman', store: 'games' },
        { name: 'BingoDB', label: 'Bingo', store: 'sets' },
        { name: 'CardMakerDB', label: 'Cards Maker', store: 'game_state' },
        { name: 'KlassKit_ImageWorkshop_DB', label: 'Image Workshop', store: 'assets' },
    ],

    KNOWN_LS_KEYS: [
        { key: 'kk_rapid_slides_v4', label: 'Speedy Slides (Earlier)' },
        { key: 'flashcard_klasskit_state_v5', label: 'Cards Maker (Earlier)' },
        { key: 'prog_presentation_data', label: 'Slides Data' },
        { key: 'prog_card_maker_state', label: 'Cards Maker Data' }
    ],
    
    ensureModal() {
        if (document.getElementById('media-manager-modal')) return;

        const wrapper = document.createElement('div');
        wrapper.innerHTML = `
<div id="media-manager-modal" role="dialog" aria-modal="true" aria-labelledby="media-manager-title" aria-hidden="true"
  class="hidden fixed inset-0 z-[9990] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
  <div class="bg-surface text-ink w-full max-w-5xl h-[85vh] rounded-3xl border-4 border-line shadow-hard-lg flex flex-col overflow-hidden">
    <div class="px-6 py-4 bg-card border-b-4 border-line flex flex-wrap items-center justify-between gap-3 shrink-0">
      <div class="flex items-center gap-3 min-w-0">
        <div class="w-10 h-10 rounded-xl bg-blue text-white border-3 border-line shadow-hard-sm flex items-center justify-center shrink-0">
          <i data-lucide="images" class="w-5 h-5"></i>
        </div>
        <div class="min-w-0">
          <h3 id="media-manager-title" class="font-heading font-black text-xl uppercase tracking-tight truncate">Picture Library</h3>
          <p id="media-manager-usage" class="text-xs font-bold text-ink-muted">Loading storage usage...</p>
        </div>
      </div>
      <div class="flex items-center gap-2 flex-wrap">
        <input type="file" id="media-manager-upload-input" accept="image/*" multiple class="hidden" />
        <button type="button" id="media-manager-upload-btn" class="px-3.5 py-2 rounded-xl bg-blue text-on-blue border-3 border-line shadow-hard-sm font-heading font-bold text-xs uppercase flex items-center gap-1.5 hover:brightness-105 transition-all cursor-pointer">
          <i data-lucide="upload" class="w-4 h-4"></i>
          <span>Upload</span>
        </button>
        <button type="button" id="media-manager-pick-confirm-btn" class="hidden px-3.5 py-2 rounded-xl bg-green text-on-green border-3 border-line shadow-hard-sm font-heading font-bold text-xs uppercase items-center gap-1.5 hover:brightness-105 transition-all cursor-pointer">
          <i data-lucide="check-circle-2" class="w-4 h-4"></i>
          <span data-pick-label>Add Selected (0)</span>
        </button>
        <button type="button" id="media-manager-refresh-btn" aria-label="Refresh Pictures" title="Refresh Library"
          class="w-10 h-10 rounded-xl bg-surface-muted border-3 border-line shadow-hard-sm flex items-center justify-center hover:bg-card transition-all cursor-pointer">
          <i data-lucide="refresh-cw" class="w-4 h-4"></i>
        </button>
        <button type="button" data-action="closeMediaManager" aria-label="Close Picture Library"
          class="w-10 h-10 rounded-xl bg-surface-muted border-3 border-line shadow-hard-sm flex items-center justify-center hover:bg-pink hover:text-on-pink transition-all cursor-pointer">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>
      </div>
    </div>

    <div class="px-6 py-3 bg-surface-muted border-b-3 border-line flex flex-wrap items-center justify-between gap-3 shrink-0">
      <div id="media-breadcrumbs" class="text-xs font-bold text-ink-muted truncate">My Picture Library</div>
      <div class="flex items-center gap-2 flex-wrap">
        <div id="media-selection-actions" class="hidden items-center gap-2">
          <span id="media-selection-count" class="text-xs font-black px-2 py-1 rounded-lg bg-card border-2 border-line">0 selected</span>
          <button type="button" id="media-manager-select-all-btn" class="px-3 py-1.5 rounded-xl bg-card border-2 border-line text-xs font-bold hover:bg-surface transition-all cursor-pointer">Select All</button>
          <button type="button" id="media-manager-delete-selected-btn" class="px-3 py-1.5 rounded-xl bg-pink text-on-pink border-2 border-line text-xs font-bold hover:brightness-95 transition-all cursor-pointer">Delete</button>
          <button type="button" id="media-manager-cancel-select-btn" class="px-3 py-1.5 rounded-xl bg-card border-2 border-line text-xs font-bold hover:bg-surface transition-all cursor-pointer">Cancel</button>
        </div>
        <button type="button" id="media-manager-select-btn" class="px-3 py-1.5 rounded-xl bg-card border-2 border-line text-xs font-bold hover:bg-surface transition-all cursor-pointer">Select</button>
        <input type="text" id="media-manager-filter" placeholder="Search pictures..."
          class="px-3 py-1.5 rounded-xl bg-card border-2 border-line text-xs font-bold text-ink focus:outline-none focus:ring-2 focus:ring-blue w-44" />
        <select id="media-manager-sort" aria-label="Sort pictures"
          class="px-3 py-1.5 rounded-xl bg-card border-2 border-line text-xs font-bold text-ink focus:outline-none cursor-pointer">
          <option value="date-desc">Newest First</option>
          <option value="date-asc">Oldest First</option>
          <option value="file-asc">Name A-Z</option>
          <option value="file-desc">Name Z-A</option>
          <option value="size-desc">Largest First</option>
          <option value="folder-asc">Group A-Z</option>
        </select>
      </div>
    </div>

    <div class="relative flex-1 overflow-hidden">
      <div id="media-manager-loader" class="hidden absolute inset-0 bg-surface/80 backdrop-blur-xs z-20 flex flex-col items-center justify-center gap-3">
        <div class="w-10 h-10 border-4 border-line border-t-blue rounded-full animate-spin"></div>
        <p class="font-bold text-sm text-ink-muted">Loading your pictures...</p>
      </div>
      <div id="media-manager-empty" class="hidden absolute inset-0 flex-col items-center justify-center gap-3 z-10 p-6 text-center">
        <div class="w-16 h-16 rounded-2xl bg-card border-3 border-line shadow-hard flex items-center justify-center text-ink-muted">
          <i data-lucide="image-off" class="w-8 h-8"></i>
        </div>
        <h4 class="font-heading font-black text-lg uppercase">No Pictures Found</h4>
        <p class="text-sm font-bold text-ink-muted max-w-sm">Upload an image once to save it to your Picture Library and reuse it in any KlassKit activity.</p>
        <button type="button" id="media-manager-empty-upload-btn" class="hidden mt-1 px-4 py-2 rounded-xl bg-blue text-on-blue border-3 border-line shadow-hard-sm font-heading font-bold text-xs uppercase items-center gap-1.5 hover:brightness-105 transition-all cursor-pointer">
          <i data-lucide="upload" class="w-4 h-4"></i>
          <span>Upload First Picture</span>
        </button>
      </div>
      <div id="media-manager-drop-overlay" class="hidden absolute inset-3 z-30 rounded-2xl border-4 border-dashed border-blue bg-blue/10 backdrop-blur-xs flex-col items-center justify-center gap-2 pointer-events-none">
        <i data-lucide="upload-cloud" class="w-10 h-10 text-blue"></i>
        <p class="font-heading font-black text-lg uppercase text-blue">Drop images to upload</p>
      </div>
      <div id="media-manager-grid" class="h-full overflow-y-auto p-6 flex flex-col gap-8 custom-scrollbar"></div>
    </div>
  </div>
</div>`;
        document.body.appendChild(wrapper.firstElementChild);
        if (window.lucide) lucide.createIcons({ root: document.getElementById('media-manager-modal') });
    },

    init() {
        this.ensureModal();
        this.modal = document.getElementById('media-manager-modal');
        if (!this.modal || this._initialized) return;
        this._initialized = true;

        this.grid = document.getElementById('media-manager-grid');
        this.loader = document.getElementById('media-manager-loader');
        this.empty = document.getElementById('media-manager-empty');
        this.breadcrumbs = document.getElementById('media-breadcrumbs');
        this.usageText = document.getElementById('media-manager-usage');
        this.clearAllBtn = document.getElementById('media-manager-clear-all');
        this.refreshBtn = document.getElementById('media-manager-refresh-btn');
        this.filterInput = document.getElementById('media-manager-filter');
        this.sortSelect = document.getElementById('media-manager-sort');
        this.uploadBtn = document.getElementById('media-manager-upload-btn');
        this.uploadInput = document.getElementById('media-manager-upload-input');
        this.emptyUploadBtn = document.getElementById('media-manager-empty-upload-btn');
        this.dropOverlay = document.getElementById('media-manager-drop-overlay');

        this.selectBtn = document.getElementById('media-manager-select-btn');
        this.selectAllBtn = document.getElementById('media-manager-select-all-btn');
        this.deleteSelectedBtn = document.getElementById('media-manager-delete-selected-btn');
        this.cancelSelectBtn = document.getElementById('media-manager-cancel-select-btn');
        this.selectionCount = document.getElementById('media-selection-count');
        this.selectionActions = document.getElementById('media-selection-actions');

        // Event Listeners
        document.querySelectorAll('[data-action="openMediaManager"]').forEach(btn => {
            btn.addEventListener('click', () => this.open());
        });

        document.querySelectorAll('[data-action="closeMediaManager"]').forEach(btn => {
            btn.addEventListener('click', () => this.close());
        });

        if (this.uploadBtn && this.uploadInput) {
            this.uploadBtn.addEventListener('click', () => this.uploadInput.click());
            this.uploadInput.addEventListener('change', async (e) => {
                const files = Array.from(e.target?.files || []);
                e.target.value = '';
                if (files.length === 0) return;
                await this.handleDirectUpload(files);
            });
        }

        if (this.emptyUploadBtn && this.uploadInput) {
            this.emptyUploadBtn.addEventListener('click', () => this.uploadInput.click());
        }

        // Drag-and-drop direct upload into the Picture Library modal
        let dragDepth = 0;
        const setDropOverlay = (show) => {
            if (!this.dropOverlay) return;
            this.dropOverlay.classList.toggle('hidden', !show);
            this.dropOverlay.classList.toggle('flex', show);
        };
        this.modal.addEventListener('dragenter', (e) => {
            if (!e.dataTransfer?.types || !Array.from(e.dataTransfer.types).includes('Files')) return;
            e.preventDefault();
            dragDepth++;
            setDropOverlay(true);
        });
        this.modal.addEventListener('dragover', (e) => {
            if (!e.dataTransfer?.types || !Array.from(e.dataTransfer.types).includes('Files')) return;
            e.preventDefault();
        });
        this.modal.addEventListener('dragleave', () => {
            dragDepth = Math.max(0, dragDepth - 1);
            if (dragDepth === 0) setDropOverlay(false);
        });
        this.modal.addEventListener('drop', async (e) => {
            if (!e.dataTransfer?.files?.length) return;
            e.preventDefault();
            dragDepth = 0;
            setDropOverlay(false);
            const files = Array.from(e.dataTransfer.files);
            await this.handleDirectUpload(files);
        });

        this.modal.addEventListener('click', (e) => {
            if (e.target === this.modal) this.close();
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.modal && !this.modal.classList.contains('hidden')) {
                const inputConfirmOpen = document.getElementById('universalInputModal');
                const toastConfirmOpen = document.getElementById('kk-confirm-modal');
                if (inputConfirmOpen && !inputConfirmOpen.classList.contains('hidden')) return;
                if (toastConfirmOpen && !toastConfirmOpen.classList.contains('hidden')) return;
                this.close();
            }
        });

        if (this.refreshBtn) {
            this.refreshBtn.addEventListener('click', async () => {
                if (isSandbox()) {
                    this.loadData();
                    return;
                }

                const btn = this.refreshBtn;
                const icon = btn.querySelector('i, svg');
                if (icon) icon.classList.add('animate-spin');
                btn.disabled = true;

                try {
                    const user = await getUser();
                    if (user) {
                        await recalculateUserStorage(user.id);
                        // Update main Hub UI if it exists
                        if (typeof StorageManager !== 'undefined') await StorageManager.update();
                    }
                    await this.loadData();
                } finally {
                    if (icon) icon.classList.remove('animate-spin');
                    btn.disabled = false;
                }
            });
        }

        if (this.filterInput) {
            this.filterInput.addEventListener('input', () => {
                this.filterQuery = this.filterInput.value;
                this.rerenderFromCache();
            });
        }

        if (this.sortSelect) {
            this.sortSelect.addEventListener('change', () => {
                this.sortBy = this.sortSelect.value;
                this.rerenderFromCache();
            });
        }

        if (this.selectBtn) {
            this.selectBtn.addEventListener('click', () => this.toggleSelectionMode(true));
        }
        if (this.selectAllBtn) {
            this.selectAllBtn.addEventListener('click', () => this.selectAllVisible());
        }
        if (this.deleteSelectedBtn) {
            this.deleteSelectedBtn.addEventListener('click', () => this.deleteSelected());
        }
        if (this.cancelSelectBtn) {
            this.cancelSelectBtn.addEventListener('click', () => this.toggleSelectionMode(false));
        }

        this.pickConfirmBtn = document.getElementById('media-manager-pick-confirm-btn');
        if (!this.pickConfirmBtn && this.uploadBtn) {
            this.pickConfirmBtn = document.createElement('button');
            this.pickConfirmBtn.type = 'button';
            this.pickConfirmBtn.id = 'media-manager-pick-confirm-btn';
            this.pickConfirmBtn.className = 'hidden px-3.5 py-2 rounded-xl bg-green text-slate-900 border-3 border-line shadow-hard-sm font-heading font-bold text-xs uppercase items-center gap-1.5 hover:brightness-105 transition-all cursor-pointer';
            this.pickConfirmBtn.innerHTML = '<i data-lucide="check-circle-2" class="w-4 h-4"></i><span data-pick-label>Add Selected (0)</span>';
            this.uploadBtn.insertAdjacentElement('afterend', this.pickConfirmBtn);
            if (window.lucide) lucide.createIcons({ root: this.pickConfirmBtn });
        }
        if (this.pickConfirmBtn) {
            this.pickConfirmBtn.addEventListener('click', () => this.confirmMultiPick());
        }
    },

    confirmMultiPick() {
        if (!this.pickerMode || !this._pickerOnSelect) return;
        const picked = [];
        this.selectedItems.forEach((entry) => {
            if (entry.pickRef) picked.push(entry.pickRef);
        });
        if (picked.length === 0) return;
        this._pickerOnSelect(this.pickerMultiple ? picked : picked[0]);
    },

    open(options = {}) {
        this.init();
        if (!this.modal) return;
        this.pickerMode = Boolean(options.picker);
        this.pickerMultiple = Boolean(options.picker && options.multiple);
        const userOnSelect = typeof options.onSelect === 'function' ? options.onSelect : null;
        this._pickerOnSelect = userOnSelect ? (val) => {
            this.retainObjectUrls(val);
            userOnSelect(val);
        } : null;

        const titleEl = document.getElementById('media-manager-title');
        if (titleEl) {
            titleEl.textContent = options.title || (this.pickerMode
                ? (this.pickerMultiple ? 'Select Pictures from Library' : 'Choose Picture from Library')
                : 'Picture Library');
        }

        if (typeof UI !== 'undefined' && UI.rememberFocus) UI.rememberFocus('media-manager-modal');
        this.modal.classList.remove('hidden');
        this.modal.setAttribute('aria-hidden', 'false');
        this.filterQuery = '';
        this.sortBy = 'date-desc';
        if (this.filterInput) this.filterInput.value = '';
        if (this.sortSelect) this.sortSelect.value = 'date-desc';
        this.cachedGroups = null;
        this.cachedMode = null;
        this.toggleSelectionMode(this.pickerMode && this.pickerMultiple);
        this.loadData();
        requestAnimationFrame(() => {
            const target = this.filterInput || this.modal.querySelector('[data-action="closeMediaManager"]');
            target?.focus();
        });
    },

    pick({ title = '', multiple = false, onSelect = null } = {}) {
        const resolvedTitle = title || (multiple ? 'Select Images from Library' : 'Choose Image from Library');
        return new Promise((resolve) => {
            if (this._pickerResolve) {
                const prev = this._pickerResolve;
                this._pickerResolve = null;
                prev(null);
            }
            this._pickerResolve = resolve;
            this.open({
                picker: true,
                multiple,
                title: resolvedTitle,
                onSelect: (val) => {
                    if (typeof onSelect === 'function') onSelect(val);
                    if (this._pickerResolve) {
                        const res = this._pickerResolve;
                        this._pickerResolve = null;
                        res(val);
                    }
                    this.close();
                }
            });
        });
    },

    async handleDirectUpload(filesInput) {
        const files = (Array.isArray(filesInput) ? filesInput : [filesInput]).filter(f => f && f.type && f.type.startsWith('image/'));
        if (files.length === 0) return;
        if (isSandbox()) {
            this.showToast('Sign in to upload to your Cloud Picture Library.', 'warning');
            return;
        }
        try {
            if (this.uploadBtn) this.uploadBtn.disabled = true;
            const uploadedEntries = [];
            let dedupCount = 0;

            for (const file of files) {
                const meta = (typeof uploadMediaWithMeta === 'function')
                    ? await uploadMediaWithMeta(file, 'library')
                    : { url: await uploadMedia(file, 'library'), deduplicated: false };
                if (meta.deduplicated) dedupCount++;
                uploadedEntries.push({
                    ref: meta.ref || meta.url,
                    path: meta.path || null
                });
            }

            if (uploadedEntries.length === 1) {
                this.showToast(
                    dedupCount === 1
                        ? 'Already in your Picture Library — reused with no extra space used!'
                        : 'Picture saved to your library',
                    dedupCount === 1 ? 'info' : 'success'
                );
            } else {
                const newCount = uploadedEntries.length - dedupCount;
                this.showToast(
                    dedupCount > 0
                        ? `Uploaded ${newCount} new, reused ${dedupCount} already in library`
                        : `Uploaded ${uploadedEntries.length} pictures to your library`,
                    'success'
                );
            }

            if (this.pickerMode && !this.pickerMultiple && this._pickerOnSelect) {
                this._pickerOnSelect(uploadedEntries[0].ref);
                return;
            }

            await this.loadData();

            if (this.pickerMode && this.pickerMultiple) {
                if (!this.selectionMode) this.toggleSelectionMode(true);
                for (const item of uploadedEntries) {
                    const card = item.path
                        ? this.modal.querySelector(`.media-card[data-path="${CSS.escape(item.path)}"]`)
                        : Array.from(this.modal.querySelectorAll('.media-card')).find(c => c.dataset.pickRef === item.ref);
                    const key = card?.dataset?.path || item.path || item.ref;
                    this.selectedItems.set(key, {
                        type: 'cloud',
                        data: { fullPath: key },
                        pickRef: card?.dataset?.pickRef || item.ref
                    });
                    if (card) this.syncCardSelectionVisual(card, key);
                }
                this.updateSelectionUI();
            }
        } catch (err) {
            this.showToast(err?.message || 'Upload failed', 'error');
        } finally {
            if (this.uploadBtn) this.uploadBtn.disabled = false;
        }
    },

    close() {
        if (!this.modal) return;
        this.modal.classList.add('hidden');
        this.modal.setAttribute('aria-hidden', 'true');
        this.pickerMode = false;
        this.pickerMultiple = false;
        this._pickerOnSelect = null;
        this.revokeObjectUrls();
        if (this._pickerResolve) {
            const res = this._pickerResolve;
            this._pickerResolve = null;
            res(null);
        }
        if (typeof UI !== 'undefined' && UI.restoreFocus) UI.restoreFocus('media-manager-modal');
    },

    async loadData() {
        this.showLoader();
        this.grid.innerHTML = '';
        this.empty.classList.add('hidden');
        this.empty.classList.remove('flex');
        
        try {
            const usage = await getUserStorageUsage();
            this.updateUsageText(usage);

            if (isSandbox()) {
                await this.loadSandboxData();
            } else {
                await this.loadCloudData();
            }
        } catch (error) {
            console.error("Media Manager Load Error:", error);
        } finally {
            this.hideLoader();
        }
    },

    updateUsageText(usage) {
        if (usage.isSandbox) {
            this.usageText.innerText = `${usage.percent}% Used (On This Device)`;
        } else {
            this.usageText.innerText = `${usage.percent}% Used`;
        }
    },

    async updateUsageIncrementally() {
        try {
            const usage = await getUserStorageUsage();
            this.updateUsageText(usage);
            if (typeof StorageManager !== 'undefined') StorageManager.update();
        } catch (e) {
            console.warn("Incremental usage update failed", e);
        }
    },

    async downloadMedia(url, filename) {
        try {
            // For remote URLs, fetch to blob to force immediate download
            if (url.startsWith('http')) {
                const response = await fetch(url);
                const blob = await response.blob();
                const blobUrl = URL.createObjectURL(blob);
                
                const a = document.createElement('a');
                a.href = blobUrl;
                a.download = filename || 'download';
                document.body.appendChild(a);
                a.click();
                
                setTimeout(() => {
                    document.body.removeChild(a);
                    URL.revokeObjectURL(blobUrl);
                }, 100);
                return;
            }

            // For data URLs or Blobs
            const a = document.createElement('a');
            a.href = url;
            a.download = filename || 'download';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        } catch (error) {
            console.error("Download failed, falling back to direct link", error);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename || 'download';
            a.target = '_blank';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        }
    },

    showToast(message, type = 'success') {
        if (typeof UI !== 'undefined' && UI.showToast) {
            UI.showToast(message, type);
            return;
        }

        // --- STANDALONE TOAST FALLBACK (for tools without Hub UI) ---
        let container = this.getToastContainer();

        const toast = document.createElement('div');
        const bg = {
            success: 'bg-green text-on-green',
            warning: 'bg-orange text-ink',
            info: 'bg-blue text-on-blue',
            error: 'bg-pink text-on-pink'
        }[type] || 'bg-green text-on-green';

        toast.className = `${bg} px-6 py-3 rounded-2xl border-[3px] border-line shadow-hard font-bold text-sm pointer-events-auto transition-all duration-300 translate-y-10 opacity-0 flex items-center gap-2`;
        
        const icons = { success: 'check', error: 'alert-circle', warning: 'alert-triangle', info: 'info' };
        toast.innerHTML = `<i data-lucide="${icons[type] || 'info'}" class="w-4 h-4"></i> <span>${this.escapeHtml(message)}</span>`;
        
        container.appendChild(toast);
        if (window.lucide) lucide.createIcons({ root: toast });
        
        setTimeout(() => toast.classList.remove('translate-y-10', 'opacity-0'), 10);
        setTimeout(() => {
            toast.classList.add('translate-y-10', 'opacity-0');
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    },

    getToastContainer() {
        let container = document.getElementById('media-manager-toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'media-manager-toast-container';
            container.className = 'fixed bottom-8 left-1/2 -translate-x-1/2 z-[10000] flex flex-col gap-2 pointer-events-none items-center';
            document.body.appendChild(container);
        }
        return container;
    },

    // ---------------------------------------------------------
    // CLOUD MODE
    // ---------------------------------------------------------
    async loadCloudData() {
        const user = await getUser();
        if (!user) return;

        this.grid.className = 'h-full overflow-y-auto p-6 flex flex-col gap-8 custom-scrollbar';
        this.breadcrumbs.innerHTML = '<span class="text-ink font-bold">All Cloud Pictures (By Activity)</span>';

        let allFiles = (typeof listUserMediaFiles === 'function')
            ? await listUserMediaFiles()
            : null;
        if (allFiles === null) {
            allFiles = await this.fetchAllCloudFiles(user.id);
        }

        if (allFiles.length === 0) {
            this.cachedGroups = null;
            this.cachedMode = 'cloud';
            this.renderGroupedView([], 'cloud', user.id);
            return;
        }

        const filePaths = allFiles.map(f => f.fullPath);
        let urlMap = {};
        if (typeof signStoragePaths === 'function') {
            urlMap = await signStoragePaths(filePaths);
        } else {
            const CHUNK_SIZE = 100;
            for (let i = 0; i < filePaths.length; i += CHUNK_SIZE) {
                const chunk = filePaths.slice(i, i + CHUNK_SIZE);
                const { data: signedData } = await db.storage.from('klasskit-media').createSignedUrls(chunk, 3600);
                if (signedData) {
                    signedData.forEach(item => {
                        if (item?.path && item?.signedUrl) urlMap[item.path] = item.signedUrl;
                    });
                }
            }
        }

        await this.attachMediaUsage(user, allFiles);
        this.legacyCount = allFiles.filter(f => !f.mediaId && f.fullPath && f.fullPath.split('/').length > 2).length;
        this.cachedGroups = this.buildCloudGroups(allFiles, urlMap);
        this.cachedMode = 'cloud';
        this.renderGroupedView(this.cachedGroups, 'cloud', user.id);
    },

    async attachMediaUsage(user, allFiles) {
        if (!Array.isArray(allFiles) || allFiles.length === 0) return;

        const sources = [];
        // 1. Scan localStorage sets/state
        try {
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (!key || (!key.startsWith('klasskit_') && !key.startsWith('prog_'))) continue;
                const val = localStorage.getItem(key);
                if (val && (val.includes('kkmedia://') || val.includes('klasskit-media'))) {
                    sources.push({ label: key.replace(/^klasskit_|^prog_|_sets_v\d+$/g, '').replace(/[_-]+/g, ' '), text: val });
                }
            }
        } catch (_) {}

        // 2. Scan cloud tool_sets (1 lightweight query)
        try {
            if (user?.id && typeof db !== 'undefined' && db) {
                const { data, error } = await db
                    .from('tool_sets')
                    .select('tool_id, title, data')
                    .eq('user_id', user.id)
                    .limit(200);
                if (!error && Array.isArray(data)) {
                    for (const row of data) {
                        const serialized = typeof row.data === 'string' ? row.data : JSON.stringify(row.data || '');
                        if (serialized.includes('kkmedia://') || serialized.includes('klasskit-media')) {
                            const label = `${row.tool_id || 'set'}${row.title ? `: ${row.title}` : ''}`;
                            sources.push({ label, text: serialized });
                        }
                    }
                }
            }
        } catch (_) {}

        for (const file of allFiles) {
            const needles = [file.fullPath];
            if (file.mediaId) needles.push(file.mediaId);
            const usedIn = [];
            const seen = new Set();
            for (const src of sources) {
                if (needles.some(n => n && src.text.includes(n)) && !seen.has(src.label)) {
                    seen.add(src.label);
                    usedIn.push(src.label);
                }
            }
            file.usedIn = usedIn;
        }
    },

    buildCloudGroups(allFiles, urlMap) {
        const groups = {};
        for (const file of allFiles) {
            const parts = file.fullPath.split('/');
            parts.shift();
            parts.pop();
            const folderPath = parts.join('/');
            const groupKey = folderPath || 'library';

            if (!groups[groupKey]) {
                const label = groupKey === 'library'
                    ? 'My Picture Library'
                    : groupKey.split('/').map(p => p.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')).join(' > ');
                groups[groupKey] = { key: groupKey, label, items: [] };
            }
            groups[groupKey].items.push({ file, signedUrl: urlMap[file.fullPath] });
        }
        return Object.values(groups);
    },

    async fetchAllCloudFiles(path, files = []) {
        const { data, error } = await db.storage.from('klasskit-media').list(path, { limit: 1000 });
        if (error || !data) return files;
        
        const subTasks = [];
        for (const item of data) {
            if (item.name === '.emptyFolderPlaceholder') continue;
            
            if (!item.metadata) {
                // Folder - fetch in parallel
                subTasks.push(this.fetchAllCloudFiles(`${path}/${item.name}`, files));
            } else {
                // File
                files.push({ ...item, fullPath: `${path}/${item.name}` });
            }
        }
        
        if (subTasks.length > 0) await Promise.all(subTasks);
        return files;
    },

    createCloudCard(file, signedUrl) {
        const card = document.createElement('div');
        card.className = "media-card bg-card rounded-2xl border-[3px] border-line p-3 flex flex-col gap-2 relative group shadow-hard hover:-translate-y-1 hover:shadow-hard-lg transition-all duration-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue";
        card.dataset.path = file.fullPath;
        card.dataset.pickRef = file.mediaId ? `kkmedia://${file.mediaId}` : (signedUrl || file.fullPath);
        card.setAttribute('role', 'button');
        card.setAttribute('tabindex', '0');
        card.setAttribute('aria-label', file.name);

        const safeName = this.escapeHtml(file.name);
        card.innerHTML = `
            <div class="media-card-check absolute top-2 left-2 z-30 hidden">
                <div class="w-6 h-6 rounded-lg bg-card border-2 border-line flex items-center justify-center shadow-hard transition-all">
                    <i data-lucide="check" class="w-4 h-4 text-blue hidden"></i>
                </div>
            </div>
            <div class="flex-1 flex items-center justify-center bg-surface-muted rounded-xl border-2 border-line-muted aspect-square overflow-hidden relative">
                <div class="media-card-placeholder absolute inset-0 flex items-center justify-center"><i data-lucide="image" class="w-8 h-8 text-ink-muted/40"></i></div>
                <img alt="${safeName}" class="w-full h-full object-cover relative z-10 opacity-0 transition-opacity duration-300" />
            </div>
            <div class="text-center font-bold text-xs text-ink-muted truncate w-full px-2" title="${safeName}">${safeName}</div>
            <div class="flex items-center justify-between gap-1 px-1 text-[10px] font-bold">
                <span class="text-ink-muted">${this.formatBytes(file.metadata?.size || 0)}</span>
                ${Array.isArray(file.usedIn) && file.usedIn.length > 0
                    ? `<span class="px-1.5 py-0.5 rounded-md bg-blue/15 text-blue truncate max-w-[110px]" title="${this.escapeHtml(file.usedIn.join(', '))}">${file.usedIn.length} set${file.usedIn.length > 1 ? 's' : ''}</span>`
                    : `<span class="px-1.5 py-0.5 rounded-md bg-surface-muted text-ink-muted">Unused</span>`
                }
            </div>

            <div class="media-card-actions absolute -top-3 -right-3 flex flex-col gap-2 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-all z-20">
                <button type="button" class="download-btn w-10 h-10 bg-blue text-on-blue rounded-xl border-3 border-line shadow-hard hover:brightness-105 transition-all flex items-center justify-center hover:scale-110 btn-chunky cursor-pointer" title="Download Image" aria-label="Download ${safeName}">
                    <i data-lucide="download" class="w-4 h-4"></i>
                </button>
                <button type="button" class="delete-btn w-10 h-10 bg-pink text-on-pink rounded-xl border-3 border-line shadow-hard hover:brightness-95 transition-all flex items-center justify-center hover:scale-110 btn-chunky cursor-pointer" title="Delete Image" aria-label="Delete ${safeName}">
                    <i data-lucide="trash-2" class="w-4 h-4"></i>
                </button>
            </div>
        `;

        const img = card.querySelector('img');
        const placeholder = card.querySelector('.media-card-placeholder');
        img.onerror = () => {
            img.classList.add('opacity-0');
            if (placeholder) {
                placeholder.innerHTML = '<i data-lucide="image-off" class="w-8 h-8 text-pink/70"></i>';
                if (window.lucide) lucide.createIcons({ root: placeholder });
            }
        };
        if (signedUrl) {
            img.src = signedUrl;
            img.onload = () => img.classList.remove('opacity-0');
        } else {
            this.loadCloudPreview(img, file.fullPath);
        }

        card.querySelector('.download-btn').onclick = (e) => {
            e.stopPropagation();
            this.downloadMedia(img.src, file.name);
        };

        card.querySelector('.delete-btn').onclick = (e) => {
            e.stopPropagation();
            this.deleteCloudFile(file, card);
        };

        const activateCard = (e) => {
            if (this.selectionMode) {
                e.stopPropagation();
                this.toggleSelectCard(card, 'cloud', { fullPath: file.fullPath, mediaId: file.mediaId });
                return;
            }
            if (this.pickerMode && this._pickerOnSelect) {
                e.stopPropagation();
                const picked = file.mediaId ? `kkmedia://${file.mediaId}` : (img.src || file.fullPath);
                this._pickerOnSelect(picked);
                return;
            }
            this.downloadMedia(img.src, file.name);
        };
        card.onclick = activateCard;
        card.onkeydown = (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                activateCard(e);
            }
        };

        this.syncCardSelectionVisual(card, file.fullPath);
        return card;
    },

    async deleteCloudFile(file, cardEl) {
        const usageNote = Array.isArray(file.usedIn) && file.usedIn.length > 0
            ? ` Used in ${file.usedIn.length} set(s): ${file.usedIn.slice(0, 3).join(', ')}.`
            : '';
        const confirmed = await this.confirmAction(`Delete "${file.name}" from cloud storage?${usageNote} This cannot be undone.`, {
            title: 'Delete File?',
            confirmText: 'Delete',
            cancelText: 'Keep',
            icon: 'trash-2',
            iconColor: 'red'
        });
        if (!confirmed) return;

        const section = cardEl.closest('.media-section');
        cardEl.classList.add('opacity-50', 'pointer-events-none');

        try {
            await deleteMedia(file.fullPath);
            cardEl.remove();
            this.removeItemFromCache(file.fullPath);
            if (section && section.querySelectorAll('.media-grid > div').length === 0) {
                section.remove();
            }
            this.checkEmptyState();
            await this.updateUsageIncrementally();
            this.showToast('File deleted from cloud', 'success');
        } catch (error) {
            console.error('Cloud delete failed:', error);
            cardEl.classList.remove('opacity-50', 'pointer-events-none');
            const msg = error.message?.includes('database trigger') || error.message?.includes('configuration issue')
                ? 'Could not delete this picture right now. Please contact your KlassKit administrator.'
                : 'Failed to delete picture';
            this.showToast(msg, 'error');
        }
    },
    
    async loadCloudPreview(imgEl, fullPath) {
        if (typeof signStoragePaths === 'function') {
            const urlMap = await signStoragePaths([fullPath]);
            if (urlMap[fullPath]) {
                imgEl.src = urlMap[fullPath];
                imgEl.onload = () => imgEl.classList.remove('opacity-0');
                return;
            }
        }
        const { data } = await db.storage.from('klasskit-media').createSignedUrl(fullPath, 3600);
        if (data && data.signedUrl) {
            imgEl.src = data.signedUrl;
            imgEl.onload = () => imgEl.classList.remove('opacity-0');
        }
    },
    
    // ---------------------------------------------------------
    // SANDBOX MODE (IndexedDB)
    // ---------------------------------------------------------
    async loadSandboxData() {
        this.grid.className = 'h-full overflow-y-auto p-6 flex flex-col gap-8 custom-scrollbar';
        this.breadcrumbs.innerHTML = '<span class="text-ink font-bold">All Device Pictures (By Activity)</span>';

        const groups = [];

        const idbPromises = this.KNOWN_DB_NAMES.map(async (dbInfo) => {
            try {
                const items = await this.getAllFromIDB(dbInfo.name, dbInfo.store);
                if (!items || items.length === 0) return null;

                const validItems = [];
                for (const item of items) {
                    if (this.isImageValue(item.value)) {
                        validItems.push(item);
                    } else if (typeof item.value === 'object' && item.value !== null) {
                        this.extractImagesFromObject(item.value, item.key, validItems);
                    }
                }

                if (validItems.length === 0) return null;

                return {
                    key: dbInfo.name,
                    label: dbInfo.label,
                    items: validItems.map(item => ({ sandboxItem: item, dbInfo }))
                };
            } catch (e) {
                console.error("IDB Error parsing", dbInfo.name, e);
                return null;
            }
        });

        const idbResults = await Promise.all(idbPromises);
        for (const res of idbResults) {
            if (res) groups.push(res);
        }

        for (const lsInfo of this.KNOWN_LS_KEYS) {
            try {
                const raw = localStorage.getItem(lsInfo.key);
                if (!raw) continue;
                const data = JSON.parse(raw);
                const validItems = [];
                this.extractImagesFromObject(data, lsInfo.key, validItems);

                if (validItems.length === 0) continue;

                const dbInfo = { name: 'LocalStorage', label: lsInfo.label, store: lsInfo.key };
                groups.push({
                    key: lsInfo.key,
                    label: lsInfo.label,
                    items: validItems.map(item => ({ sandboxItem: item, dbInfo }))
                });
            } catch (e) {
                console.warn(`Failed to scrape LS key ${lsInfo.key}:`, e);
            }
        }

        this.cachedGroups = groups;
        this.cachedMode = 'sandbox';
        this.renderGroupedView(groups, 'sandbox');
    },

    isImageValue(val) {
        if (val instanceof Blob) return true;
        if (typeof val === 'string' && val.startsWith('data:image')) return true;
        if (val && typeof val === 'object' && val.dataUrl) return true;
        return false;
    },

    extractImagesFromObject(obj, key, results) {
        const seen = new Set();
        const walk = (o) => {
            if (!o || typeof o !== 'object' || seen.has(o)) return;
            seen.add(o);
            
            for (const k in o) {
                const val = o[k];
                if (this.isImageValue(val)) {
                    const itemLabel = (o && typeof o === 'object' && !Array.isArray(o) && (o.name || o.title || o.id))
                        ? String(o.name || o.title || o.id)
                        : key;
                    // Create a pseudo-item for the manager UI
                    results.push({
                        key: itemLabel, // Keep item/parent key for context
                        value: val,
                        isNested: true
                    });
                } else if (typeof val === 'object') {
                    walk(val);
                }
            }
        };
        walk(obj);
    },

    createSandboxCard(dbInfo, item) {
        let srcUrl = '';
        if (item.value instanceof Blob) {
            srcUrl = URL.createObjectURL(item.value);
            this._objectUrls.push(srcUrl);
        } else if (typeof item.value === 'string') {
            srcUrl = item.value;
        } else if (item.value && item.value.dataUrl) {
            srcUrl = item.value.dataUrl;
        }

        const card = document.createElement('div');
        card.className = "media-card bg-card rounded-2xl border-[3px] border-line p-3 flex flex-col gap-2 relative group shadow-hard hover:-translate-y-1 hover:shadow-hard-lg transition-all duration-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue";
        const uid = `${dbInfo.name}::${item.key}`;
        card.dataset.uid = uid;
        card.dataset.pickRef = srcUrl;
        card.setAttribute('role', 'button');
        card.setAttribute('tabindex', '0');
        card.setAttribute('aria-label', String(item.key));

        const safeKey = this.escapeHtml(item.key);
        card.innerHTML = `
            <div class="media-card-check absolute top-2 left-2 z-30 hidden">
                <div class="w-6 h-6 rounded-lg bg-card border-2 border-line flex items-center justify-center shadow-hard transition-all">
                    <i data-lucide="check" class="w-4 h-4 text-blue hidden"></i>
                </div>
            </div>
            <div class="flex-1 flex items-center justify-center bg-surface-muted rounded-xl border-2 border-line-muted aspect-square overflow-hidden relative">
                <div class="media-card-placeholder hidden absolute inset-0 items-center justify-center"><i data-lucide="image-off" class="w-8 h-8 text-pink/70"></i></div>
                <img src="${this.escapeHtml(srcUrl)}" alt="${safeKey}" class="w-full h-full object-cover relative z-10" />
            </div>
            <div class="text-center font-bold text-[10px] text-ink-muted truncate w-full px-2" title="${safeKey}">${safeKey}</div>

            <div class="media-card-actions absolute -top-3 -right-3 flex flex-col gap-2 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-all z-20">
                <button type="button" class="download-btn w-10 h-10 bg-blue text-on-blue rounded-xl border-3 border-line shadow-hard hover:brightness-105 transition-all flex items-center justify-center hover:scale-110 btn-chunky cursor-pointer" title="Download Image" aria-label="Download ${safeKey}">
                    <i data-lucide="download" class="w-4 h-4"></i>
                </button>
                ${dbInfo.name !== 'LocalStorage' ? `
                <button type="button" class="delete-btn w-10 h-10 bg-pink text-on-pink rounded-xl border-3 border-line shadow-hard hover:brightness-95 transition-all flex items-center justify-center hover:scale-110 btn-chunky cursor-pointer" title="Delete Image" aria-label="Delete ${safeKey}">
                    <i data-lucide="trash-2" class="w-4 h-4"></i>
                </button>` : ''}
            </div>
        `;

        const img = card.querySelector('img');
        const placeholder = card.querySelector('.media-card-placeholder');
        img.onerror = () => {
            img.classList.add('opacity-0');
            if (placeholder) {
                placeholder.classList.remove('hidden');
                placeholder.classList.add('flex');
                if (window.lucide) lucide.createIcons({ root: placeholder });
            }
        };

        card.querySelector('.download-btn').onclick = (e) => {
            e.stopPropagation();
            this.downloadMedia(srcUrl, `${item.key}.png`);
        };

        const deleteBtn = card.querySelector('.delete-btn');
        if (deleteBtn) {
            deleteBtn.onclick = (e) => {
                e.stopPropagation();
                this.deleteSandboxFile(dbInfo, item, card);
            };
        }

        const activateCard = (e) => {
            if (this.selectionMode) {
                e.stopPropagation();
                this.toggleSelectCard(card, 'sandbox', { dbName: dbInfo.name, key: item.key, uid });
                return;
            }
            if (this.pickerMode && this._pickerOnSelect) {
                e.stopPropagation();
                this._pickerOnSelect(srcUrl);
                return;
            }
            this.downloadMedia(srcUrl, `${item.key}.png`);
        };
        card.onclick = activateCard;
        card.onkeydown = (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                activateCard(e);
            }
        };

        this.syncCardSelectionVisual(card, uid);
        return card;
    },

    async deleteSandboxFile(dbInfo, item, cardEl) {
        const confirmed = await this.confirmAction(`Delete "${item.key}" from local storage?`, {
            title: 'Delete File?',
            confirmText: 'Delete',
            cancelText: 'Keep',
            icon: 'trash-2',
            iconColor: 'red'
        });
        if (!confirmed) return;

        const section = cardEl.closest('.media-section');
        cardEl.classList.add('opacity-50', 'pointer-events-none');

        try {
            await this.deleteFromIDB(dbInfo.name, dbInfo.store, item.key);
            cardEl.remove();
            this.removeItemFromCache(item.key, dbInfo.name);
            if (section && section.querySelectorAll('.media-grid > div').length === 0) {
                section.remove();
            }
            this.checkEmptyState();
            await this.updateUsageIncrementally();
            this.showToast('File deleted locally', 'success');
        } catch (error) {
            console.error('Sandbox delete failed:', error);
            cardEl.classList.remove('opacity-50', 'pointer-events-none');
            this.showToast('Failed to delete file', 'error');
        }
    },

    // ---------------------------------------------------------
    // MULTI-SELECT
    // ---------------------------------------------------------
    toggleSelectionMode(enabled) {
        this.selectionMode = enabled;
        this.selectedItems.clear();

        if (this.selectBtn) {
            this.selectBtn.classList.toggle('hidden', enabled);
        }
        if (this.selectionActions) {
            this.selectionActions.classList.toggle('hidden', !enabled);
            this.selectionActions.classList.toggle('flex', enabled);
        }

        const scope = this.modal || document;

        // Show/hide checkboxes on all cards
        scope.querySelectorAll('.media-card-check').forEach(el => {
            el.classList.toggle('hidden', !enabled);
        });

        // Show/hide section checkboxes
        scope.querySelectorAll('.media-section-check').forEach(el => {
            el.classList.toggle('hidden', !enabled);
        });

        // Show/hide action buttons on cards
        scope.querySelectorAll('.media-card-actions').forEach(el => {
            el.classList.toggle('hidden', enabled);
        });

        // Clear all selection visuals
        scope.querySelectorAll('.media-card').forEach(card => {
            card.classList.remove('ring-2', 'ring-blue', 'border-blue');
            card.classList.add('border-line');
            const checkIcon = card.querySelector('.media-card-check svg, .media-card-check i');
            if (checkIcon) checkIcon.classList.add('hidden');
        });

        this.updateSelectionUI();
    },

    selectAllVisible() {
        const scope = this.modal || document;
        const cards = Array.from(scope.querySelectorAll('.media-card'));
        if (cards.length === 0) return;

        const allAlreadySelected = cards.every(card => {
            const key = card.dataset.path || card.dataset.uid;
            return key && this.selectedItems.has(key);
        });

        if (allAlreadySelected) {
            cards.forEach(card => {
                const key = card.dataset.path || card.dataset.uid;
                if (key) this.selectedItems.delete(key);
                this.syncCardSelectionVisual(card, key);
            });
        } else {
            cards.forEach(card => {
                const path = card.dataset.path;
                const uid = card.dataset.uid;
                const pickRef = card.dataset.pickRef || '';
                if (path) {
                    this.selectedItems.set(path, { type: 'cloud', data: { fullPath: path }, pickRef });
                } else if (uid) {
                    const parsed = this.parseSandboxUid(uid);
                    this.selectedItems.set(uid, { type: 'sandbox', data: parsed, pickRef });
                }
                this.syncCardSelectionVisual(card, path || uid);
            });
        }

        scope.querySelectorAll('.media-section').forEach(section => {
            this.syncSectionCheckboxState(section);
        });
        this.updateSelectionUI();
    },

    toggleSelectCard(card, type, data) {
        const id = type === 'cloud' ? data.fullPath : data.uid;
        const pickRef = card.dataset.pickRef || (data.mediaId ? `kkmedia://${data.mediaId}` : data.fullPath) || '';
        const normalizedData = type === 'cloud'
            ? { fullPath: data.fullPath, mediaId: data.mediaId }
            : (data.dbName ? data : this.parseSandboxUid(data.uid));
        if (this.selectedItems.has(id)) {
            this.selectedItems.delete(id);
        } else {
            this.selectedItems.set(id, { type, data: normalizedData, pickRef });
        }
        this.syncCardSelectionVisual(card, id);

        const section = card.closest('.media-section');
        if (section) this.syncSectionCheckboxState(section);

        this.updateSelectionUI();
    },

    toggleSectionSelect(section, checked) {
        const cards = section.querySelectorAll('.media-card');
        cards.forEach(card => {
            const path = card.dataset.path;
            const uid = card.dataset.uid;
            const pickRef = card.dataset.pickRef || '';
            let id, type, data;
            if (path) {
                id = path;
                type = 'cloud';
                data = { fullPath: path };
            } else if (uid) {
                id = uid;
                type = 'sandbox';
                data = this.parseSandboxUid(uid);
            } else {
                return;
            }

            if (checked) {
                this.selectedItems.set(id, { type, data, pickRef });
            } else {
                this.selectedItems.delete(id);
            }
            this.syncCardSelectionVisual(card, id);
        });

        const checkbox = section.querySelector('.media-section-check .section-check-box');
        if (checkbox) {
            const checkIcon = checkbox.querySelector('svg, i');
            if (checkIcon) checkIcon.classList.toggle('hidden', !checked);
            if (checked) {
                checkbox.classList.add('ring-2', 'ring-blue', 'border-blue');
                checkbox.classList.remove('border-line');
            } else {
                checkbox.classList.remove('ring-2', 'ring-blue', 'border-blue');
                checkbox.classList.add('border-line');
            }
        }

        this.updateSelectionUI();
    },

    syncSectionCheckboxState(section) {
        const cards = section.querySelectorAll('.media-card');
        if (cards.length === 0) return;
        let selectedCount = 0;
        cards.forEach(card => {
            const id = card.dataset.path || card.dataset.uid;
            if (id && this.selectedItems.has(id)) selectedCount++;
        });

        const checkbox = section.querySelector('.media-section-check .section-check-box');
        if (!checkbox) return;
        const checkIcon = checkbox.querySelector('svg, i');
        const isChecked = selectedCount === cards.length;
        if (checkIcon) checkIcon.classList.toggle('hidden', !isChecked);

        if (isChecked) {
            checkbox.classList.add('ring-2', 'ring-blue', 'border-blue');
            checkbox.classList.remove('border-line');
        } else {
            checkbox.classList.remove('ring-2', 'ring-blue', 'border-blue');
            checkbox.classList.add('border-line');
        }
    },

    syncCardSelectionVisual(card, id) {
        const isSelected = this.selectedItems.has(id);
        const checkIcon = card.querySelector('.media-card-check svg, .media-card-check i');
        if (checkIcon) {
            checkIcon.classList.toggle('hidden', !isSelected);
        }
        if (isSelected) {
            card.classList.add('ring-2', 'ring-blue', 'border-blue');
            card.classList.remove('border-line');
        } else {
            card.classList.remove('ring-2', 'ring-blue', 'border-blue');
            card.classList.add('border-line');
        }
    },

    updateSelectionUI() {
        const isMultiPick = Boolean(this.pickerMode && this.pickerMultiple);
        const count = this.selectedItems.size;
        const scope = this.modal || document;

        if (this.selectionCount) {
            this.selectionCount.textContent = `${count} selected`;
        }
        if (this.selectAllBtn) {
            const cards = Array.from(scope.querySelectorAll('.media-card'));
            const allSelected = cards.length > 0 && cards.every(c => this.selectedItems.has(c.dataset.path || c.dataset.uid));
            const span = this.selectAllBtn.querySelector('span');
            if (span) span.textContent = allSelected ? 'None' : 'All';
            else this.selectAllBtn.textContent = allSelected ? 'Deselect All' : 'Select All';
        }
        if (this.deleteSelectedBtn) {
            this.deleteSelectedBtn.disabled = count === 0;
            this.deleteSelectedBtn.style.opacity = count === 0 ? '0.5' : '1';
        }
        if (this.cancelSelectBtn) {
            this.cancelSelectBtn.classList.toggle('hidden', isMultiPick);
        }
        if (this.pickConfirmBtn) {
            this.pickConfirmBtn.classList.toggle('hidden', !isMultiPick);
            this.pickConfirmBtn.classList.toggle('flex', isMultiPick);
            const labelEl = this.pickConfirmBtn.querySelector('[data-pick-label]');
            const text = `Add Selected (${count})`;
            if (labelEl) labelEl.textContent = text;
            else this.pickConfirmBtn.textContent = text;
            this.pickConfirmBtn.disabled = count === 0;
            this.pickConfirmBtn.style.opacity = count === 0 ? '0.5' : '1';
        }
    },

    async deleteSelected() {
        if (this.selectedItems.size === 0) return;
        const count = this.selectedItems.size;
        const noun = count === 1 ? 'file' : 'files';
        const confirmed = await this.confirmAction(`Delete ${count} ${noun}? This cannot be undone.`, {
            title: 'Delete Selected?',
            confirmText: 'Delete',
            cancelText: 'Keep',
            icon: 'trash-2',
            iconColor: 'red'
        });
        if (!confirmed) return;

        if (this.deleteSelectedBtn) this.deleteSelectedBtn.disabled = true;
        try {
            if (this.cachedMode === 'cloud') {
                await this.deleteSelectedCloudFiles();
            } else {
                await this.deleteSelectedSandboxFiles();
            }
        } finally {
            if (this.deleteSelectedBtn) this.deleteSelectedBtn.disabled = false;
        }
    },

    async deleteSelectedCloudFiles() {
        const toDelete = [];
        const scope = this.modal || document;
        this.selectedItems.forEach((value) => {
            if (value.type === 'cloud') toDelete.push(value.data.fullPath);
        });
        if (toDelete.length === 0) return;

        // Remove from DOM immediately for responsive feel
        toDelete.forEach(path => {
            const card = scope.querySelector(`.media-card[data-path="${this.escapeSelector(path)}"]`);
            if (card) {
                card.classList.add('opacity-50', 'pointer-events-none');
                card.remove();
            }
        });

        try {
            if (typeof deleteMediaFiles === 'function') {
                await deleteMediaFiles(toDelete);
            } else {
                const CHUNK_SIZE = 100;
                for (let i = 0; i < toDelete.length; i += CHUNK_SIZE) {
                    const chunk = toDelete.slice(i, i + CHUNK_SIZE);
                    const { error } = await db.storage.from('klasskit-media').remove(chunk);
                    if (error) throw error;
                }
                if (typeof _invalidateSignedUrlCache === 'function') {
                    toDelete.forEach(path => _invalidateSignedUrlCache(path));
                }
            }

            toDelete.forEach(path => this.removeItemFromCache(path));
            this.cleanupEmptySections();
            this.checkEmptyState();
            await this.updateUsageIncrementally();
            this.showToast(`${toDelete.length} file(s) deleted from cloud`, 'success');
        } catch (error) {
            console.error('Batch cloud delete failed:', error);
            const msg = error.message?.includes('database trigger') || error.message?.includes('configuration issue')
                ? 'Could not delete these pictures right now. Please contact your KlassKit administrator.'
                : 'Failed to delete some pictures';
            this.showToast(msg, 'error');
            await this.loadData(); // Refresh to restore accurate state
        } finally {
            this.toggleSelectionMode(false);
        }
    },

    async deleteSelectedSandboxFiles() {
        const toDelete = [];
        const scope = this.modal || document;
        this.selectedItems.forEach((value) => {
            if (value.type === 'sandbox') {
                const entry = value.data?.dbName ? value.data : this.parseSandboxUid(value.data?.uid);
                toDelete.push(entry);
            }
        });
        if (toDelete.length === 0) return;

        // Group by db for efficient batch clearing
        const byDb = {};
        const deletable = [];
        toDelete.forEach((entry) => {
            const { dbName, key } = entry;
            if (!dbName || dbName === 'LocalStorage') return; // Skip localStorage
            const dbInfo = this.KNOWN_DB_NAMES.find(d => d.name === dbName);
            if (!dbInfo?.store) return;
            if (!byDb[dbName]) byDb[dbName] = { store: dbInfo.store, keys: [] };
            byDb[dbName].keys.push(key);
            deletable.push(entry);
        });

        if (deletable.length === 0) {
            this.showToast('Selected localStorage items cannot be deleted individually.', 'info');
            this.toggleSelectionMode(false);
            return;
        }

        // Remove from DOM
        deletable.forEach(({ uid }) => {
            const card = scope.querySelector(`.media-card[data-uid="${this.escapeSelector(uid)}"]`);
            if (card) card.remove();
        });

        try {
            const deletePromises = [];
            for (const [dbName, { store, keys }] of Object.entries(byDb)) {
                const db = await this.openIDB(dbName);
                if (!db.objectStoreNames.contains(store)) { db.close(); continue; }
                deletePromises.push(new Promise((resolve, reject) => {
                    const tx = db.transaction(store, 'readwrite');
                    const objectStore = tx.objectStore(store);
                    keys.forEach(key => objectStore.delete(key));
                    tx.oncomplete = () => { db.close(); resolve(); };
                    tx.onerror = () => { db.close(); reject(tx.error); };
                }));
            }
            await Promise.all(deletePromises);

            deletable.forEach(({ dbName, key }) => this.removeItemFromCache(key, dbName));
            this.cleanupEmptySections();
            this.checkEmptyState();
            await this.updateUsageIncrementally();
            this.showToast(`${deletable.length} file(s) deleted locally`, 'success');
        } catch (error) {
            console.error('Batch sandbox delete failed:', error);
            this.showToast('Failed to delete some files', 'error');
            await this.loadData();
        } finally {
            this.toggleSelectionMode(false);
        }
    },

    cleanupEmptySections() {
        const scope = this.modal || document;
        scope.querySelectorAll('.media-section').forEach(section => {
            if (section.querySelectorAll('.media-grid > div').length === 0) {
                section.remove();
            }
        });
    },

    // --- IDB Helpers ---
    openIDB(dbName) {
        return new Promise((resolve, reject) => {
            const req = indexedDB.open(dbName);
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
    },
    
    async getAllFromIDB(dbName, storeName) {
        const db = await this.openIDB(dbName);
        if (!db.objectStoreNames.contains(storeName)) {
            db.close();
            return [];
        }
        return new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, 'readonly');
            const store = tx.objectStore(storeName);
            const req = store.getAll();
            const keysReq = store.getAllKeys();
            
            tx.oncomplete = () => {
                const results = req.result.map((val, i) => ({
                    key: keysReq.result[i],
                    value: val
                }));
                db.close();
                resolve(results);
            };
            tx.onerror = () => {
                db.close();
                reject(tx.error);
            };
        });
    },
    
    async deleteFromIDB(dbName, storeName, key) {
        const db = await this.openIDB(dbName);
        if (!db.objectStoreNames.contains(storeName)) return;
        return new Promise((resolve) => {
            const tx = db.transaction(storeName, 'readwrite');
            tx.objectStore(storeName).delete(key);
            tx.oncomplete = () => { db.close(); resolve(); };
        });
    },
    
    async clearIDBStore(dbName, storeName) {
        const db = await this.openIDB(dbName);
        if (!db.objectStoreNames.contains(storeName)) return;
        return new Promise((resolve) => {
            const tx = db.transaction(storeName, 'readwrite');
            tx.objectStore(storeName).clear();
            tx.oncomplete = () => { db.close(); resolve(); };
        });
    },

    // ---------------------------------------------------------
    // FILTER, SORT & RENDER
    // ---------------------------------------------------------
    rerenderFromCache() {
        if (!this.cachedGroups) return;
        this.renderGroupedView(this.cachedGroups, this.cachedMode);
    },

    applyFilterAndSort(groups) {
        const query = this.filterQuery.trim().toLowerCase();
        let result = groups.map(g => ({ ...g, items: [...g.items] }));

        if (query) {
            result = result.map(g => {
                const labelMatch = g.label.toLowerCase().includes(query) || g.key.toLowerCase().includes(query);
                const matchedItems = g.items.filter(entry => {
                    const name = (entry.file?.name || entry.sandboxItem?.key || '').toLowerCase();
                    if (query === 'unused') {
                        return Array.isArray(entry.file?.usedIn) && entry.file.usedIn.length === 0;
                    }
                    const usageMatch = Array.isArray(entry.file?.usedIn) && entry.file.usedIn.some(u => u.toLowerCase().includes(query));
                    return name.includes(query) || usageMatch;
                });
                if (labelMatch) return g;
                if (matchedItems.length > 0) return { ...g, items: matchedItems };
                return null;
            }).filter(Boolean);
        }

        const getFileName = (entry) => entry.file?.name || entry.sandboxItem?.key || '';
        const getFileDate = (entry) => {
            const raw = entry.file?.created_at || entry.file?.updated_at;
            return raw ? new Date(raw).getTime() : 0;
        };
        const getFileSize = (entry) => Number(entry.file?.metadata?.size || entry.file?.size_bytes || 0);

        const sortItems = (items) => {
            const sorted = [...items];
            switch (this.sortBy) {
                case 'file-asc':
                    sorted.sort((a, b) => getFileName(a).localeCompare(getFileName(b)));
                    break;
                case 'file-desc':
                    sorted.sort((a, b) => getFileName(b).localeCompare(getFileName(a)));
                    break;
                case 'date-desc':
                    sorted.sort((a, b) => getFileDate(b) - getFileDate(a));
                    break;
                case 'date-asc':
                    sorted.sort((a, b) => getFileDate(a) - getFileDate(b));
                    break;
                case 'size-desc':
                    sorted.sort((a, b) => getFileSize(b) - getFileSize(a));
                    break;
                case 'size-asc':
                    sorted.sort((a, b) => getFileSize(a) - getFileSize(b));
                    break;
                default:
                    sorted.sort((a, b) => getFileName(a).localeCompare(getFileName(b)));
            }
            return sorted;
        };

        result.forEach(g => { g.items = sortItems(g.items); });

        switch (this.sortBy) {
            case 'folder-desc':
                result.sort((a, b) => b.label.localeCompare(a.label));
                break;
            case 'file-asc':
            case 'file-desc':
            case 'date-asc':
            case 'date-desc':
            case 'size-desc':
            case 'size-asc':
                result.sort((a, b) => {
                    const aFirst = a.items[0] || {};
                    const bFirst = b.items[0] || {};
                    if (this.sortBy.startsWith('size')) {
                        return this.sortBy === 'size-desc'
                            ? getFileSize(bFirst) - getFileSize(aFirst)
                            : getFileSize(aFirst) - getFileSize(bFirst);
                    }
                    if (this.sortBy.startsWith('date')) {
                        return this.sortBy === 'date-desc'
                            ? getFileDate(bFirst) - getFileDate(aFirst)
                            : getFileDate(aFirst) - getFileDate(bFirst);
                    }
                    const aName = getFileName(aFirst);
                    const bName = getFileName(bFirst);
                    return this.sortBy === 'file-desc'
                        ? bName.localeCompare(aName)
                        : aName.localeCompare(bName);
                });
                break;
            default:
                result.sort((a, b) => a.label.localeCompare(b.label));
        }

        return result;
    },

    renderGroupedView(groups, mode) {
        this.revokeObjectUrls();
        this.grid.innerHTML = '';
        this.empty.classList.add('hidden');
        this.empty.classList.remove('flex');

        const filtered = this.applyFilterAndSort(groups);

        if (filtered.length === 0) {
            this.empty.classList.remove('hidden');
            this.empty.classList.add('flex');
            const emptyTitle = this.empty.querySelector('h4');
            const emptyText = this.empty.querySelector('p');
            const isFiltered = Boolean(this.filterQuery.trim());
            if (emptyTitle && emptyText) {
                if (isFiltered) {
                    emptyTitle.innerText = 'No Matches Found';
                    emptyText.innerText = 'Try a different search term or clear the filter.';
                } else {
                    emptyTitle.innerText = 'No Pictures Found';
                    emptyText.innerText = 'No saved pictures yet.';
                }
            }
            if (this.emptyUploadBtn) {
                const showUpload = mode === 'cloud' && !isFiltered;
                this.emptyUploadBtn.classList.toggle('hidden', !showUpload);
                this.emptyUploadBtn.classList.toggle('flex', showUpload);
            }
            return;
        }

        for (const group of filtered) {
            const section = this.createSection(group.label, group.key, group.items.length);
            const grid = section.querySelector('.media-grid');

            for (const entry of group.items) {
                if (mode === 'cloud') {
                    grid.appendChild(this.createCloudCard(entry.file, entry.signedUrl));
                } else {
                    grid.appendChild(this.createSandboxCard(entry.dbInfo, entry.sandboxItem));
                }
            }
            this.grid.appendChild(section);
        }

        if (mode === 'cloud' && this.legacyCount > 0 && typeof migrateLegacyMedia === 'function') {
            const banner = document.createElement('div');
            banner.className = 'order-first bg-orange/15 border-3 border-line rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-hard-sm';
            banner.innerHTML = `
                <div class="min-w-0">
                    <p class="font-heading font-black text-sm uppercase text-ink">${this.legacyCount} Older Saved Picture${this.legacyCount > 1 ? 's' : ''} Found</p>
                    <p class="text-xs font-bold text-ink-muted">Organize your older pictures into Picture Library and remove duplicates to free up space. Your saved sets will keep working.</p>
                </div>
                <button type="button" id="media-migrate-legacy-btn" class="px-4 py-2 rounded-xl bg-orange text-ink border-3 border-line shadow-hard-sm font-heading font-bold text-xs uppercase hover:brightness-105 transition-all cursor-pointer shrink-0">
                    Organize Pictures
                </button>
            `;
            const btn = banner.querySelector('#media-migrate-legacy-btn');
            btn.addEventListener('click', async () => {
                btn.disabled = true;
                try {
                    const res = await migrateLegacyMedia({
                        onProgress: ({ current, total }) => {
                            btn.textContent = `Organizing ${current}/${total}...`;
                        }
                    });
                    const freedKb = Math.round((res.freedBytes || 0) / 1024);
                    this.showToast(`Organized ${res.migrated} pictures, removed ${res.deduplicated} duplicates${freedKb ? ` (freed ${freedKb} KB)` : ''}`, 'success');
                    await this.loadData();
                    if (typeof StorageManager !== 'undefined') await StorageManager.update();
                } catch (err) {
                    this.showToast(err?.message || 'Could not organize older pictures', 'error');
                    btn.disabled = false;
                    btn.textContent = 'Organize Pictures';
                }
            });
            this.grid.prepend(banner);
        }

        if (window.lucide) lucide.createIcons({ root: this.grid });

        // Re-apply selection mode if active (e.g., after filter/sort)
        if (this.selectionMode) {
            const scope = this.modal || document;
            scope.querySelectorAll('.media-card-check').forEach(el => el.classList.remove('hidden'));
            scope.querySelectorAll('.media-card-actions').forEach(el => el.classList.add('hidden'));
            scope.querySelectorAll('.media-section-check').forEach(el => el.classList.remove('hidden'));
            scope.querySelectorAll('.media-card').forEach(card => {
                const id = card.dataset.path || card.dataset.uid;
                if (id) this.syncCardSelectionVisual(card, id);
            });
            scope.querySelectorAll('.media-section').forEach(section => {
                this.syncSectionCheckboxState(section);
            });
        }
    },

    removeItemFromCache(identifier, groupKey) {
        if (!this.cachedGroups) return;

        this.cachedGroups = this.cachedGroups
            .map(group => {
                if (groupKey && group.key !== groupKey) return group;
                return {
                    ...group,
                    items: group.items.filter(entry => {
                        if (entry.file) return entry.file.fullPath !== identifier;
                        return entry.sandboxItem?.key !== identifier;
                    })
                };
            })
            .filter(group => group.items.length > 0);
    },

    checkEmptyState() {
        if (this.grid.children.length === 0) {
            this.empty.classList.remove('hidden');
            this.empty.classList.add('flex');
        }
    },

    // ---------------------------------------------------------
    // COMMON UI HELPERS
    // ---------------------------------------------------------
    createSection(title, groupKey, count = 0) {
        const section = document.createElement('div');
        section.className = "media-section flex flex-col gap-4";
        section.dataset.sectionKey = groupKey;
        
        const header = document.createElement('div');
        header.className = "flex items-center justify-between border-b-[4px] border-line pb-4 mb-2";
        header.innerHTML = `
            <div class="flex items-center gap-3 min-w-0">
                <div class="w-10 h-10 bg-blue text-on-blue rounded-xl border-3 border-line flex items-center justify-center shadow-hard-sm shrink-0">
                    <i data-lucide="folder" class="w-5 h-5"></i>
                </div>
                <h3 class="font-heading font-black text-2xl text-ink tracking-tight uppercase truncate">${this.escapeHtml(title)}</h3>
                ${count > 0 ? `<span class="px-2 py-0.5 rounded-lg bg-surface-muted border-2 border-line-muted text-xs font-black text-ink-muted shrink-0">${count}</span>` : ''}
            </div>
            <div class="media-section-check hidden cursor-pointer select-none shrink-0" title="Select folder">
                <div class="section-check-box w-8 h-8 rounded-lg bg-card border-2 border-line flex items-center justify-center shadow-hard transition-all">
                    <i data-lucide="check" class="w-5 h-5 text-blue hidden"></i>
                </div>
            </div>
        `;

        const sectionCheck = header.querySelector('.media-section-check');
        sectionCheck.addEventListener('click', (e) => {
            e.stopPropagation();
            const checkbox = sectionCheck.querySelector('.section-check-box');
            const checkIcon = checkbox.querySelector('svg, i');
            const isChecked = checkIcon && !checkIcon.classList.contains('hidden');
            this.toggleSectionSelect(section, !isChecked);
        });

        const grid = document.createElement('div');
        grid.className = "media-grid grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4";

        section.appendChild(header);
        section.appendChild(grid);
        return section;
    },

    showLoader() {
        this.loader.classList.remove('hidden');
        this.loader.classList.add('flex');
    },

    hideLoader() {
        this.loader.classList.add('hidden');
        this.loader.classList.remove('flex');
    }
};

if (typeof window !== 'undefined') {
    window.MediaManager = MediaManager;
}

// Initialize on pages that already embed #media-manager-modal (e.g. hub.html);
// app pages inject and initialize lazily when open() or pick() is called.
const _bootMediaManagerIfPresent = () => {
    if (document.getElementById('media-manager-modal')) {
        MediaManager.init();
    }
};
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', _bootMediaManagerIfPresent);
} else {
    _bootMediaManagerIfPresent();
}
