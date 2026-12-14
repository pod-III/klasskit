'use strict';

Object.assign(app, {
        /* ========================================================
           INITIALIZATION (Instant Boot, Zero Bulk Upfront Loading)
           ======================================================== */
        async init() {
            if (this._initialized) return;
            this._initialized = true;

            this._debouncedSave = debounce(() => this.saveCurrentEditorState(), 800);
            this._debouncedOutline = debounce(() => this.updateOutline(), 1200);
            this._debouncedListRender = debounce(() => this.renderNotesList(), 350);
            this._debouncedCloudSettingsSync = debounce(() => this.syncSettingsToCloud(), 1200);

            this.syncThemeState();
            this.initQuill();
            this.setupListeners();
            this.initCursorTooltips();
            this.ensureNoteLinkPopup();

            // Phase 1: Immediate local UI boot from fast localStorage mirrors + 3-Day Buffer
            this.loadBufferNotes();
            this.purgeExpiredBuffers(false);
            this.loadFastBootMirrors();
            this.updateSortDropdownUI();
            this.renderNotesList();

            this.safeCreateIcons(document);

            // Phase 2: Auth & Single-Note IndexedDB Startup
            try {
                if (typeof requireAuth === 'function') {
                    await requireAuth();
                }
            } catch (e) {
                console.warn('Auth deferred to local mode:', e);
            }

            await LessonDB.open();
            await this.migrateFromLegacyLocalStorage();

            // Read ONLY lightweight index & settings (never getAll full note contents)
            const [storedIndex, storedFolders, storedSort, lastActiveId, storedPinnedIds] = await Promise.all([
                LessonDB.getSetting(SETTINGS_KEYS.INDEX),
                LessonDB.getSetting(SETTINGS_KEYS.FOLDERS),
                LessonDB.getSetting(SETTINGS_KEYS.SORT_MODE),
                LessonDB.getSetting(SETTINGS_KEYS.LAST_ACTIVE_NOTE),
                LessonDB.getSetting(SETTINGS_KEYS.PINNED_IDS)
            ]);

            if (Array.isArray(storedIndex)) {
                this.noteIndex = storedIndex.map(sanitizeIndexEntry).filter(Boolean);
            } else {
                this.noteIndex = await LessonDB.buildIndexViaCursor();
                await LessonDB.putSetting(SETTINGS_KEYS.INDEX, this.noteIndex);
            }

            if (Array.isArray(storedPinnedIds)) {
                this.applyPinnedIdsToIndex(storedPinnedIds);
            }

            if (Array.isArray(storedFolders)) {
                this.folders = sanitizeFoldersList(storedFolders);
            }
            if (storedSort) {
                this.sortMode = storedSort;
                this.updateSortDropdownUI();
            }

            this.saveIndexMirror();
            this.saveFoldersMirror();

            // Reconcile cloud metadata BEFORE picking/creating the initial note so cloud moves/deletes win
            let syncedAtBoot = false;
            try {
                const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
                if (isOnline && typeof getCloudUser === 'function') {
                    const cloudUser = await getCloudUser();
                    if (cloudUser && !cloudUser.is_sandbox) {
                        await this.syncCloudMetadataInBackground({ force: true, isBoot: true });
                        await this.loadCloudSettings();
                        syncedAtBoot = true;
                    }
                }
            } catch (e) {
                console.warn('Boot cloud sync skipped:', e);
            }

            const savedUi = this.readUiState();
            const resolvedLastActiveId = (savedUi && savedUi.lastActiveId) || lastActiveId;
            if (savedUi && savedUi.mode === 'buffer' && this.bufferNotes.length > 0) {
                this.mode = 'buffer';
                const bufTarget = this.bufferNotes.find((b) => b.id === savedUi.activeBufferId) || this.bufferNotes[0];
                await this.loadBufferNote(bufTarget.id);
            } else {
                this.mode = 'notes';
                const targetNote =
                    this.noteIndex.find((n) => n.id === resolvedLastActiveId && !n.deleted) ||
                    this.noteIndex.find((n) => !n.deleted);

                if (targetNote) {
                    await this.loadNote(targetNote.id);
                } else {
                    await this.createNewNote({ skipMobileClose: true });
                }
            }

            this.renderNotesList();

            this._hydratingCloudSettings = true;
            try {
                if (this.isWideMode || (savedUi && savedUi.isWideMode)) {
                    this.toggleWideMode(true);
                }
                if (this.mdShowPreview || (savedUi && savedUi.mdShowPreview)) {
                    this.mdShowPreview = true;
                }
                if (this.editorMode === 'md' || (savedUi && savedUi.editorMode === 'md')) {
                    this.setEditorMode('md', { force: true, skipFocus: true });
                }
            } finally {
                this._hydratingCloudSettings = false;
            }

            // Phase 3: Deferred background maintenance & metadata-only cloud sync if skipped at boot
            setTimeout(() => {
                this.purgeExpiredTrash();
                if (!syncedAtBoot) {
                    this.syncCloudMetadataInBackground();
                }
            }, 60);

            if (!this._bufferTimer) {
                this._bufferTimer = setInterval(() => this.refreshBufferCountdowns(), 60000);
            }
        },

        loadFastBootMirrors() {
            try {
                const rawIdx = localStorage.getItem(INDEX_MIRROR_KEY);
                if (rawIdx) {
                    const parsed = JSON.parse(rawIdx);
                    if (Array.isArray(parsed)) {
                        this.noteIndex = parsed.map(sanitizeIndexEntry).filter(Boolean);
                    }
                }
                const rawFolders = localStorage.getItem(FOLDERS_MIRROR_KEY);
                if (rawFolders) {
                    this.folders = sanitizeFoldersList(JSON.parse(rawFolders));
                }
                const rawPinned = localStorage.getItem(PINNED_MIRROR_KEY);
                if (rawPinned) {
                    this.applyPinnedIdsToIndex(JSON.parse(rawPinned));
                }
                const ui = this.readUiState();
                if (ui) {
                    if (ui.sortMode) this.sortMode = ui.sortMode;
                    if (typeof ui.foldersMinimized === 'boolean') this.foldersMinimized = ui.foldersMinimized;
                    if (ui.foldersPosition === 'top' || ui.foldersPosition === 'bottom') this.foldersPosition = ui.foldersPosition;
                    if (typeof ui.isWideMode === 'boolean') this.isWideMode = ui.isWideMode;
                    if (typeof ui.mdShowPreview === 'boolean') this.mdShowPreview = ui.mdShowPreview;
                    if (ui.pendingCloudSettingsSync) this._pendingCloudSettingsSync = true;
                    if (ui.pendingFoldersSync) this._pendingFoldersSync = true;
                }
            } catch (e) { }
        },

        readUiState() {
            try {
                const raw = localStorage.getItem(UI_STATE_KEY);
                return raw ? JSON.parse(raw) : null;
            } catch (e) {
                return null;
            }
        },

        saveUiState() {
            this.safeLocalSet(UI_STATE_KEY, JSON.stringify({
                mode: this.mode,
                sortMode: this.sortMode,
                lastActiveId: this.currentNoteId,
                activeBufferId: this.activeBufferId,
                foldersMinimized: this.foldersMinimized,
                foldersPosition: this.foldersPosition,
                editorMode: this.editorMode,
                mdShowPreview: Boolean(this.mdShowPreview),
                isWideMode: this.isWideMode,
                pendingCloudSettingsSync: Boolean(this._pendingCloudSettingsSync),
                pendingFoldersSync: Boolean(this._pendingFoldersSync)
            }));
            if (!this._hydratingCloudSettings) {
                this._pendingCloudSettingsSync = true;
                this.scheduleCloudSettingsSync();
            }
        },

        scheduleCloudSettingsSync() {
            if (this._hydratingCloudSettings || !this._debouncedCloudSettingsSync) return;
            this._debouncedCloudSettingsSync();
        },

        async syncSettingsToCloud() {
            if (this._hydratingCloudSettings || typeof saveProgress !== 'function') return;
            try {
                if (typeof navigator !== 'undefined' && navigator.onLine === false) {
                    this._pendingCloudSettingsSync = true;
                    return;
                }
                if (typeof getCloudUser === 'function') {
                    const cloudUser = await getCloudUser();
                    if (!cloudUser || cloudUser.is_sandbox) return;
                }
                const pinnedIds = this.noteIndex.filter((n) => n.pinned).map((n) => n.id);
                await saveProgress('lesson-note-settings', {
                    sortMode: this.sortMode,
                    foldersMinimized: Boolean(this.foldersMinimized),
                    foldersPosition: this.foldersPosition === 'bottom' ? 'bottom' : 'top',
                    editorMode: this.editorMode === 'md' ? 'md' : 'rich',
                    mdShowPreview: Boolean(this.mdShowPreview),
                    isWideMode: Boolean(this.isWideMode),
                    fmLayout: this.fmState?.layout === 'list' ? 'list' : 'grid',
                    fmSort: this.fmState?.sort || 'date-desc',
                    lastActiveId: this.currentNoteId || null,
                    pinnedIds,
                    updatedAt: Date.now()
                });
                this._pendingCloudSettingsSync = false;
                this._hydratingCloudSettings = true;
                try { this.saveUiState(); } finally { this._hydratingCloudSettings = false; }
            } catch (e) {
                this._pendingCloudSettingsSync = true;
                console.warn('Cloud settings sync skipped:', e);
            }
        },

        async loadCloudSettings() {
            if (typeof loadProgress !== 'function') return;
            try {
                if (this._pendingCloudSettingsSync) {
                    await this.syncSettingsToCloud();
                    return;
                }
                const cloud = await loadProgress('lesson-note-settings');
                if (!cloud || typeof cloud !== 'object') return;
                this._hydratingCloudSettings = true;

                const allowedSorts = ['date-desc', 'date-asc', 'title-asc', 'title-desc', 'manual'];
                if (allowedSorts.includes(cloud.sortMode)) {
                    this.sortMode = cloud.sortMode;
                    await LessonDB.putSetting(SETTINGS_KEYS.SORT_MODE, cloud.sortMode);
                    this.updateSortDropdownUI();
                }
                if (typeof cloud.foldersMinimized === 'boolean') {
                    this.foldersMinimized = cloud.foldersMinimized;
                }
                if (cloud.foldersPosition === 'top' || cloud.foldersPosition === 'bottom') {
                    this.foldersPosition = cloud.foldersPosition;
                }
                if (typeof cloud.isWideMode === 'boolean') {
                    this.isWideMode = cloud.isWideMode;
                }
                if (cloud.editorMode === 'md' || cloud.editorMode === 'rich') {
                    this.editorMode = cloud.editorMode;
                }
                if (typeof cloud.mdShowPreview === 'boolean') {
                    this.mdShowPreview = cloud.mdShowPreview;
                }
                if (cloud.fmLayout === 'list' || cloud.fmLayout === 'grid') {
                    if (this.fmState) this.fmState.layout = cloud.fmLayout;
                    this.safeLocalSet(FM_LAYOUT_KEY, cloud.fmLayout);
                }
                if (['date-desc', 'date-asc', 'title-asc', 'title-desc'].includes(cloud.fmSort) && this.fmState) {
                    this.fmState.sort = cloud.fmSort;
                }
                if (Array.isArray(cloud.pinnedIds)) {
                    this.applyPinnedIdsToIndex(cloud.pinnedIds);
                    this.safeLocalSet(PINNED_MIRROR_KEY, JSON.stringify(cloud.pinnedIds));
                    await LessonDB.putSetting(SETTINGS_KEYS.PINNED_IDS, cloud.pinnedIds);
                    this.saveIndexMirror();
                }
                if (cloud.lastActiveId && this.noteIndex.some((n) => n.id === cloud.lastActiveId && !n.deleted)) {
                    await LessonDB.putSetting(SETTINGS_KEYS.LAST_ACTIVE_NOTE, cloud.lastActiveId);
                }

                const existingUi = this.readUiState() || {};
                this.safeLocalSet(UI_STATE_KEY, JSON.stringify({
                    ...existingUi,
                    sortMode: this.sortMode,
                    lastActiveId: (cloud.lastActiveId && this.noteIndex.some((n) => n.id === cloud.lastActiveId && !n.deleted))
                        ? cloud.lastActiveId
                        : existingUi.lastActiveId,
                    foldersMinimized: this.foldersMinimized,
                    foldersPosition: this.foldersPosition,
                    editorMode: this.editorMode,
                    mdShowPreview: Boolean(this.mdShowPreview),
                    isWideMode: this.isWideMode
                }));
            } catch (e) {
                console.warn('Cloud settings load skipped:', e);
            } finally {
                this._hydratingCloudSettings = false;
            }
        },

        safeLocalSet(key, val) {
            try {
                localStorage.setItem(key, val);
                return true;
            } catch (e) {
                if (!this._quotaWarned) {
                    this._quotaWarned = true;
                    this.showToast('Device storage is full — clear old scratchpad notes or save a backup.', 'error');
                    setTimeout(() => { this._quotaWarned = false; }, 10000);
                }
                return false;
            }
        },

        saveIndexMirror() {
            const compact = this.noteIndex.slice(0, 400);
            this.safeLocalSet(INDEX_MIRROR_KEY, JSON.stringify(compact));
        },

        saveFoldersMirror() {
            this.safeLocalSet(FOLDERS_MIRROR_KEY, JSON.stringify(this.folders));
        },

        async persistIndex() {
            this.saveIndexMirror();
            try {
                await LessonDB.putSetting(SETTINGS_KEYS.INDEX, this.noteIndex);
            } catch (e) {
                console.warn('Could not persist notes index:', e);
            }
        },

        async migrateFromLegacyLocalStorage() {
            try {
                const oldNotes = localStorage.getItem('kk_legacy_lesson_notes');
                if (oldNotes) {
                    const parsed = JSON.parse(oldNotes);
                    if (Array.isArray(parsed)) {
                        for (const rawNote of parsed) {
                            if (!rawNote || !rawNote.id) continue;
                            await LessonDB.putNote({
                                ...rawNote,
                                id: String(rawNote.id),
                                deleted: Boolean(rawNote.deleted),
                                updatedAt: rawNote.updatedAt || Date.now()
                            });
                        }
                    }
                    localStorage.removeItem('kk_legacy_lesson_notes');
                }
                const oldLastActive = localStorage.getItem('kk_legacy_last_active_note');
                if (oldLastActive) {
                    await LessonDB.putSetting(SETTINGS_KEYS.LAST_ACTIVE_NOTE, oldLastActive);
                    localStorage.removeItem('kk_legacy_last_active_note');
                }
            } catch (e) {
                console.warn('Legacy migration skipped:', e);
            }
        },

});

    window.app = app;
    window.__lessonNoteDebug = {
        app,
        LessonDB,
        escapeHtml,
        fastStripHtml,
        extractPreview,
        countWords,
        formatTimeRemaining,
        sanitizeNoteHtml,
        sanitizeBufferNote,
        sanitizeIndexEntry,
        BUFFER_TTL_MS,
        TRASH_TTL_MS,
        PAGE_SIZE,
        FM_PAGE_SIZE,
        MAX_BODY_CACHE
    };

    document.addEventListener('DOMContentLoaded', () => {
        app.init();
    });
