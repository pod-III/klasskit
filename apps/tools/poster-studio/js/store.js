function collectPosterMediaUrls(val, out = []) {
    if (!val) return out;
    if (typeof val === 'string') {
        if (val.includes('klasskit-media')) out.push(val);
        return out;
    }
    if (Array.isArray(val)) {
        val.forEach((v) => collectPosterMediaUrls(v, out));
        return out;
    }
    if (typeof val === 'object') {
        Object.values(val).forEach((v) => collectPosterMediaUrls(v, out));
    }
    return out;
}

// --- 2. DATA STORE (IDB + LOCAL + CLOUD) ---
const LS_UI_MODE = 'posterstudio_ui_mode';
const LS_POSTERS_KEY = 'poster-studio-v2';

const Store = {
    state: { posters: [], currentId: 'default', theme: 'light' },
    current: null,
    setsLib: null,
    _initializing: true,
    _applying: false,
    imgCache: new Map(),
    db: null,
    debounce: null,
    _textEditTimer: null,
    _textEditSnapTaken: false,

    markTextEditHistory() {
        if (!Store.current) return;
        if (!Store._textEditSnapTaken) {
            if (!App.pushHistory()) return;
            Store._textEditSnapTaken = true;
        }
        clearTimeout(Store._textEditTimer);
        Store._textEditTimer = setTimeout(() => {
            Store._textEditSnapTaken = false;
        }, 1200);
    },

    _normalizePosterObj(raw, fallbackId = null) {
        const preservedId = (raw && raw.id !== undefined && raw.id !== null && String(raw.id).trim() !== '')
            ? raw.id
            : fallbackId;
        const preservedLm = (raw && Number.isFinite(Number(raw.lastModified)) && Number(raw.lastModified) > 0)
            ? Number(raw.lastModified)
            : null;
        const clean = typeof sanitizePosterSchema === 'function'
            ? sanitizePosterSchema(raw || {})
            : JSON.parse(JSON.stringify(raw || {}));
        if (preservedId) clean.id = preservedId;
        if (!clean.id) clean.id = makeId();
        if (preservedLm) clean.lastModified = preservedLm;
        if (!Array.isArray(clean.modules)) clean.modules = [];
        if (!clean.global || typeof clean.global !== 'object') {
            clean.global = { title: 'UNTITLED', subtitle: '', badge: '1', layout: 'landscape', pattern: 'graph', gridSize: 'md' };
        }
        return clean;
    },

    _syncStateMirror(setsList = null, activeId = null) {
        const list = Array.isArray(setsList) ? setsList : (Store.setsLib ? Store.setsLib.getSets() : []);
        const posters = list.map(rec => Store._normalizePosterObj({
            id: rec.id,
            global: rec.global,
            modules: rec.modules,
            zoom: rec.zoom,
            lastModified: rec.lastModified || rec.updatedAt || rec.updated || Date.now()
        }, rec.id));
        if (Store.current) {
            const idx = posters.findIndex(p => String(p.id) === String(Store.current.id));
            if (idx >= 0) posters[idx] = Store.current;
            else if (Store._applying || !activeId) posters.unshift(Store.current);
        }
        Store.state.posters = posters;
        Store.state.currentId = activeId ?? Store.current?.id ?? posters[0]?.id ?? 'default';
    },

    _mirrorLegacyLocal(setsList = null, ws = null, activeId = null) {
        try {
            const list = Array.isArray(setsList) ? setsList : (Store.setsLib ? Store.setsLib.getSets() : []);
            const cur = ws ? Store._normalizePosterObj(ws, activeId || Store.current?.id) : Store.current;
            const posters = list.map(rec => Store._normalizePosterObj({
                id: rec.id,
                global: rec.global,
                modules: rec.modules,
                zoom: rec.zoom,
                lastModified: rec.lastModified || rec.updatedAt || rec.updated || Date.now()
            }, rec.id));
            if (cur) {
                const idx = posters.findIndex(p => String(p.id) === String(cur.id));
                if (idx >= 0) posters[idx] = cur;
                else posters.unshift(cur);
            }
            const nextState = {
                posters,
                currentId: activeId ?? cur?.id ?? posters[0]?.id ?? 'default',
                theme: Store.state.theme || 'light'
            };
            Store.state = nextState;
            localStorage.setItem(LS_POSTERS_KEY, JSON.stringify(nextState));
        } catch (_) {}
    },

    async init(hooks = {}) {
        Store.db = await new Promise((res) => {
            try {
                if (typeof indexedDB === 'undefined') { res(null); return; }
                const req = indexedDB.open('PosterStudioDB', 2);
                req.onupgradeneeded = (e) => {
                    if (!e.target.result.objectStoreNames.contains('imgs')) {
                        e.target.result.createObjectStore('imgs');
                    }
                };
                req.onsuccess = (e) => res(e.target.result);
                req.onerror = () => res(null);
            } catch (_) {
                res(null);
            }
        });

        Store.setsLib = window.KlassKitSets.create({
            id: 'poster-studio-sets',
            appId: 'poster-studio',
            title: 'My Posters',
            accentColor: 'pink',
            unitLabel: 'poster',
            unitLabelPlural: 'posters',
            untitledLabel: 'Untitled Poster',
            unsavedSessionLabel: 'Unsaved Poster',
            mountBar: '#sets-library-slot',
            barVariant: 'inline',
            hideNewInBar: true,
            enableCtrlS: true,
            storageKey: 'klasskit_poster_studio_workspace_v1',
            libraryKey: 'klasskit_poster_studio_sets_v1',
            cloudToolKey: 'poster_studio_data',
            useToolSetsTable: true,
            hydrateCloudSet: (rec) => {
                const p = Store._normalizePosterObj(rec, rec?.id);
                const ts = rec?.lastModified || rec?.updatedAt || rec?.updated || p.lastModified || Date.now();
                return {
                    ...rec,
                    id: rec?.id || p.id,
                    title: rec?.title || p.global?.title || 'Untitled Poster',
                    name: rec?.name || rec?.title || p.global?.title || 'Untitled Poster',
                    global: p.global,
                    modules: p.modules,
                    zoom: p.zoom || 0.5,
                    lastModified: ts
                };
            },
            onToast: typeof showToast === 'function' ? showToast : undefined,
            getWorkspace: () => {
                if (!Store.current) return {};
                return Store._normalizePosterObj(Store.current, Store.current.id);
            },
            applyWorkspace: (ws, ctx = {}) => {
                Store._applying = true;
                try {
                    const fallbackId = (ctx && ctx.record && ctx.record.id) ? ctx.record.id : null;
                    Store.current = Store._normalizePosterObj(ws || App.buildPosterFromTemplate('blank'), fallbackId);
                    Store._syncStateMirror(null, Store.current.id);
                    if (typeof hooks.onWorkspaceApplied === 'function') {
                        hooks.onWorkspaceApplied(ctx);
                    }
                } finally {
                    Store._applying = false;
                }
            },
            createBlankWorkspace: () => {
                Store._applying = true;
                try {
                    Store.current = App.buildPosterFromTemplate('blank');
                    Store._syncStateMirror(null, null);
                    if (typeof hooks.onWorkspaceApplied === 'function') {
                        hooks.onWorkspaceApplied({ source: 'blank' });
                    }
                } finally {
                    Store._applying = false;
                }
            },
            isWorkspacePristine: (ws) => {
                if (!ws || !Array.isArray(ws.modules)) return true;
                const title = String(ws.global?.title || '').trim().toUpperCase();
                return ws.modules.length === 0 && (!title || title === 'UNTITLED' || title === 'POSTER TITLE' || title === 'NEW POSTER');
            },
            serializeSet: (payload, title, baseRec) => {
                const p = Store._normalizePosterObj(payload || Store.current, baseRec?.id || payload?.id);
                const g = { ...(p.global || {}), title: p.global?.title || title || 'Untitled Poster' };
                const out = {
                    global: g,
                    modules: p.modules || [],
                    zoom: p.zoom || 0.5,
                    lastModified: Date.now()
                };
                if (!baseRec && payload?.id) out._srcPosterId = payload.id;
                return out;
            },
            deserializeSet: (rec) => Store._normalizePosterObj({
                id: rec?.id,
                global: rec?.global,
                modules: rec?.modules,
                zoom: rec?.zoom,
                lastModified: rec?.lastModified || rec?.updatedAt || rec?.updated || Date.now()
            }, rec?.id),
            getSetMeta: (rec) => {
                const count = Array.isArray(rec?.modules) ? rec.modules.length : 0;
                const layout = (rec?.global && rec.global.layout) || 'landscape';
                return `${count} block${count === 1 ? '' : 's'} · ${layout}`;
            },
            exportSetPayload: (recOrWs, title) => {
                const p = Store._normalizePosterObj(recOrWs, recOrWs?.id);
                if (title && (!p.global.title || p.global.title === 'UNTITLED')) p.global.title = title;
                return p;
            },
            importSetPayload: async (parsed) => {
                const raw = (parsed && parsed.data && typeof parsed.data === 'object' && parsed.data.modules) ? parsed.data : parsed;
                const imported = Store._normalizePosterObj(raw);
                Store._applying = true;
                try {
                    Store.current = imported;
                    Store._syncStateMirror(null, null);
                    if (typeof hooks.onWorkspaceApplied === 'function') {
                        hooks.onWorkspaceApplied({ source: 'import-json' });
                    }
                } finally {
                    Store._applying = false;
                }
                return { title: String(imported.global?.title || parsed?.title || 'Imported Poster').trim().slice(0, 80) };
            },
            cloudAdapter: {
                saveSet: async (record, prevId) => {
                    if (!prevId && record && record._srcPosterId) {
                        const srcId = record._srcPosterId;
                        delete record._srcPosterId;
                        const exists = (Store.setsLib?.getSets() || []).some(s => String(s.id) === String(srcId));
                        if (!exists) return srcId;
                    }
                    if (record && record._srcPosterId !== undefined) delete record._srcPosterId;
                    return record?.id;
                },
                deleteSet: async (id, rec) => {
                    try {
                        const candidateUrls = Array.from(new Set(collectPosterMediaUrls(rec)));
                        if (candidateUrls.length > 0 && typeof deleteMediaFromUrl === 'function') {
                            const referenced = new Set(collectPosterMediaUrls(Store.current));
                            (Store.setsLib?.getSets() || []).forEach((s) => {
                                if (!s || String(s.id) === String(id)) return;
                                collectPosterMediaUrls(s).forEach((u) => referenced.add(u));
                            });
                            candidateUrls.forEach((url) => {
                                if (!referenced.has(url)) {
                                    deleteMediaFromUrl(url).catch(() => {});
                                }
                            });
                        }
                    } catch (_) {}
                }
            },
            legacyImport: async ({ currentSets, currentWorkspace, deletedIds }) => {
                const deleted = (deletedIds && typeof deletedIds === 'object' && !Array.isArray(deletedIds)) ? deletedIds : {};
                const existingIds = new Set((currentSets || []).map(s => String(s.id)));
                const importedSets = [];
                let legacyWs = null;
                let activeId = null;

                try {
                    const rawLocal = localStorage.getItem(LS_POSTERS_KEY);
                    if (rawLocal) {
                        const parsed = JSON.parse(rawLocal);
                        if (parsed && Array.isArray(parsed.posters)) {
                            if (parsed.theme) Store.state.theme = parsed.theme;
                            for (const rawP of parsed.posters) {
                                const p = Store._normalizePosterObj(rawP);
                                const sid = String(p.id);
                                if (deleted[sid] || existingIds.has(sid)) continue;
                                const ts = p.lastModified || Date.now();
                                importedSets.push({
                                    id: p.id,
                                    title: (p.global && p.global.title) || 'Untitled Poster',
                                    name: (p.global && p.global.title) || 'Untitled Poster',
                                    global: p.global,
                                    modules: p.modules,
                                    zoom: p.zoom || 0.5,
                                    lastModified: ts,
                                    createdAt: ts,
                                    updatedAt: ts,
                                    lastUsed: ts,
                                    usageCount: 0
                                });
                                existingIds.add(sid);
                            }
                            if (!currentWorkspace && parsed.posters.length) {
                                const act = parsed.posters.find(p => String(p.id) === String(parsed.currentId)) || parsed.posters[0];
                                if (act) {
                                    legacyWs = Store._normalizePosterObj(act);
                                    activeId = legacyWs.id;
                                }
                            }
                        }
                    }
                } catch (e) {
                    console.warn('Legacy local poster migration warning:', e);
                }

                if (!importedSets.length && !legacyWs) return null;
                return { sets: importedSets, workspace: legacyWs, activeId };
            },
            buildCloudPayload: ({ workspace, sets, allSets, meta, deletedIds, useToolSetsTable }) => {
                Store._mirrorLegacyLocal(allSets || sets, workspace, meta?.id);
                if (useToolSetsTable) {
                    return {
                        currentId: meta?.id ?? workspace?.id ?? 'default',
                        theme: Store.state.theme || 'light',
                        workspace: workspace || null,
                        meta: meta || {},
                        deletedIds: (deletedIds && typeof deletedIds === 'object' && !Array.isArray(deletedIds)) ? deletedIds : {}
                    };
                }
                const posters = (sets || []).map(rec => Store._normalizePosterObj({
                    id: rec.id,
                    global: rec.global,
                    modules: rec.modules,
                    zoom: rec.zoom,
                    lastModified: rec.lastModified || rec.updatedAt || rec.updated || Date.now()
                }, rec.id));
                return {
                    posters,
                    currentId: meta?.id ?? workspace?.id ?? posters[0]?.id ?? 'default',
                    theme: Store.state.theme || 'light',
                    workspace: workspace || null,
                    sets: sets || [],
                    meta: meta || {},
                    deletedIds: (deletedIds && typeof deletedIds === 'object' && !Array.isArray(deletedIds)) ? deletedIds : {}
                };
            },
            parseCloudPayload: (cloudRaw) => {
                if (!cloudRaw || typeof cloudRaw !== 'object') return null;
                if (cloudRaw.theme) Store.state.theme = cloudRaw.theme;
                if (Array.isArray(cloudRaw.sets)) {
                    return {
                        sets: cloudRaw.sets,
                        workspace: cloudRaw.workspace || null,
                        meta: cloudRaw.meta || {},
                        deletedIds: (cloudRaw.deletedIds && typeof cloudRaw.deletedIds === 'object' && !Array.isArray(cloudRaw.deletedIds)) ? cloudRaw.deletedIds : {}
                    };
                }
                if (Array.isArray(cloudRaw.posters)) {
                    const sets = cloudRaw.posters.filter(Boolean).map(rawP => {
                        const p = Store._normalizePosterObj(rawP);
                        const ts = p.lastModified || Date.now();
                        return {
                            id: p.id,
                            title: (p.global && p.global.title) || 'Untitled Poster',
                            name: (p.global && p.global.title) || 'Untitled Poster',
                            global: p.global,
                            modules: p.modules,
                            zoom: p.zoom || 0.5,
                            lastModified: ts,
                            createdAt: ts,
                            updatedAt: ts,
                            lastUsed: ts,
                            usageCount: 0
                        };
                    });
                    const act = cloudRaw.posters.find(p => String(p.id) === String(cloudRaw.currentId)) || cloudRaw.posters[0];
                    return {
                        sets,
                        workspace: act ? Store._normalizePosterObj(act) : null,
                        meta: act ? { id: act.id, title: act.global?.title || 'Untitled Poster' } : {},
                        deletedIds: {}
                    };
                }
                if (cloudRaw.workspace || cloudRaw.meta || cloudRaw.deletedIds) {
                    return {
                        sets: [],
                        workspace: cloudRaw.workspace || null,
                        meta: cloudRaw.meta || {},
                        deletedIds: (cloudRaw.deletedIds && typeof cloudRaw.deletedIds === 'object' && !Array.isArray(cloudRaw.deletedIds)) ? cloudRaw.deletedIds : {}
                    };
                }
                return null;
            }
        });

        const boot = Store.setsLib.initLocal();
        if (boot && boot.workspace) {
            Store.current = Store._normalizePosterObj(boot.workspace, boot.activeSet?.id);
        } else {
            Store.current = App.buildPosterFromTemplate('blank');
        }
        Store._syncStateMirror();
        Store.setsLib.renderBar();

        await Store.setsLib.runLegacyImport();
        await Store.setsLib.syncFromCloud();
        Store._syncStateMirror();
        Store._initializing = false;
    },

    save(visual = false) {
        if (!Store.current) return;
        Store.current.lastModified = Date.now();
        Store._mirrorLegacyLocal(Store.setsLib?.getSets(), Store.current, Store.setsLib?.getActiveId());
        if (Store._initializing || Store._applying || !Store.setsLib) return;
        if (visual) {
            Store.setsLib.manualSave();
        } else {
            Store.setsLib.markDirty();
        }
    },

    triggerSave() {
        clearTimeout(Store.debounce);
        Store.debounce = setTimeout(() => Store.save(false), 300);
    },

    updateGlobal(key, val) {
        if (!Store.current) return;
        Store.current.global[key] = val;
        if (key === 'title' || key === 'subtitle' || key === 'badge') {
            Renderer.patchHeaderText();
            return;
        }
        Renderer.renderPoster();
    },

    updateMod(id, key, val) {
        const m = Store.current?.modules?.find(x => x.id === id);
        if (!m) return;
        Store.markTextEditHistory();
        if (key.includes('.')) {
            const [p, c] = key.split('.');
            if (!m[p]) m[p] = {};
            m[p][c] = val;
        } else {
            m[key] = val;
        }
        if (key === 'title' && App.editingId === id) {
            const titleEl = document.getElementById('editor-title');
            if (titleEl) titleEl.textContent = `Edit ${val || 'Block'}`;
        }
        Renderer.renderPoster();
        Store.triggerSave();
    },

    async uploadImage(input) {
        let file = input.files?.[0];
        if (!file) return;
        if (file.type && !file.type.startsWith('image/')) {
            if (typeof showAlertModal === 'function') {
                await showAlertModal('Please upload a valid image file.', { title: 'Invalid File', icon: 'x-octagon', iconColor: 'red' });
            } else {
                showToast('Please select a valid image file.', 'error');
            }
            return;
        }

        if (typeof imageCompression === 'function') {
            try {
                const compressed = await imageCompression(file, {
                    maxSizeMB: 0.8,
                    maxWidthOrHeight: 1600,
                    useWebWorker: true
                });
                if (compressed) file = compressed;
            } catch (_) {}
        }

        let imgId;
        try {
            if (typeof getCloudUser === 'function' && typeof uploadMedia === 'function') {
                const user = await getCloudUser();
                if (user && Store.current) {
                    if (typeof uploadMediaWithMeta === 'function') {
                        const meta = await uploadMediaWithMeta(file, 'poster_studio', Store.current.id);
                        imgId = meta.ref || meta.url;
                    } else {
                        imgId = await uploadMedia(file, 'poster_studio', Store.current.id);
                    }
                }
            }
        } catch (err) {
            console.warn('Cloud image upload fallback to local IDB:', err);
        }

        if (!imgId) {
            imgId = makeId();
            const blob = new Blob([file], { type: file.type || 'image/png' });
            if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
                Store.imgCache.set(imgId, URL.createObjectURL(blob));
            }
            if (Store.db) {
                try {
                    const tx = Store.db.transaction('imgs', 'readwrite');
                    tx.objectStore('imgs').put(blob, imgId);
                } catch (_) {}
            }
        }

        if (App.currentImageModId) {
            App.pushHistory();
            const key = App.currentImageKey || 'imageId';
            Store.updateMod(App.currentImageModId, `data.${key}`, imgId);
            if (key === 'imageId') Store.updateMod(App.currentImageModId, 'data.url', null);
            Editor.render(App.currentImageModId);
            App.closeImageLibrary();
        } else {
            App.refreshImageLibrary();
        }
        showToast('Image added to library!', 'success');
    },

    async deleteImage(id) {
        if (id && id.includes('klasskit-media') && typeof deleteMediaFromUrl === 'function') {
            const referenced = new Set(collectPosterMediaUrls(Store.current));
            (Store.setsLib?.getSets() || []).forEach((s) => collectPosterMediaUrls(s).forEach((u) => referenced.add(u)));
            if (!referenced.has(id)) {
                deleteMediaFromUrl(id).catch(e => console.warn('Cloud delete failed', e));
            }
        }
        const cached = Store.imgCache.get(id);
        if (cached && cached.startsWith('blob:') && typeof URL.revokeObjectURL === 'function') {
            URL.revokeObjectURL(cached);
        }
        Store.imgCache.delete(id);
        if (!Store.db) return;
        return new Promise((res) => {
            try {
                const tx = Store.db.transaction('imgs', 'readwrite');
                tx.objectStore('imgs').delete(id);
                tx.oncomplete = () => res();
                tx.onerror = () => res();
            } catch (_) {
                res();
            }
        });
    },

    async getAllImages() {
        const images = [];
        const localKeys = await new Promise((res) => {
            if (!Store.db) { res([]); return; }
            try {
                const tx = Store.db.transaction('imgs', 'readonly');
                const req = tx.objectStore('imgs').getAllKeys();
                req.onsuccess = () => res(req.result || []);
                req.onerror = () => res([]);
            } catch (_) {
                res([]);
            }
        });
        for (const k of localKeys) {
            const url = await Store.getImage(k);
            images.push({ id: k, url });
        }

        if (Store.current && typeof getCloudUser === 'function' && typeof db !== 'undefined' && typeof STORAGE_CONFIG !== 'undefined') {
            try {
                const user = await getCloudUser();
                if (user) {
                    const dir = `${user.id}/poster_studio/${Store.current.id}`;
                    const { data: files } = await db.storage.from(STORAGE_CONFIG.bucket).list(dir);
                    if (Array.isArray(files)) {
                        for (const f of files) {
                            if (!f || f.name === '.emptyFolderPlaceholder') continue;
                            const path = `${dir}/${f.name}`;
                            const cloudUrl = `${SUPABASE_URL}/storage/v1/object/public/${STORAGE_CONFIG.bucket}/${path}`;
                            if (!images.find(x => x.id === cloudUrl)) {
                                images.push({ id: cloudUrl, url: Store.imgCache.get(cloudUrl) || '' });
                            }
                        }
                    }
                }
            } catch (e) {
                console.warn('Cloud image list unavailable:', e);
            }
        }
        return images;
    },

    async getImage(id) {
        if (!id) return null;
        if (Store.imgCache.has(id)) return Store.imgCache.get(id);

        if ((String(id).includes('klasskit-media') || String(id).startsWith('kkmedia://')) && typeof resolveMediaUrl === 'function') {
            try {
                const signed = await resolveMediaUrl(id);
                if (signed) Store.imgCache.set(id, signed);
                return signed;
            } catch (_) {
                return null;
            }
        }

        return new Promise((res) => {
            if (!Store.db) { res(null); return; }
            try {
                const tx = Store.db.transaction('imgs', 'readonly');
                const req = tx.objectStore('imgs').get(id);
                req.onsuccess = () => {
                    if (req.result && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
                        const url = URL.createObjectURL(req.result);
                        Store.imgCache.set(id, url);
                        res(url);
                    } else {
                        res(null);
                    }
                };
                req.onerror = () => res(null);
            } catch (_) {
                res(null);
            }
        });
    },

    moveMod(id, dir) {
        if (!Store.current) return;
        const idx = Store.current.modules.findIndex(m => m.id === id);
        const target = idx + dir;
        if (idx !== -1 && target >= 0 && target < Store.current.modules.length) {
            App.pushHistory();
            const temp = Store.current.modules[idx];
            Store.current.modules[idx] = Store.current.modules[target];
            Store.current.modules[target] = temp;
            Store.save();
            Renderer.renderPoster();
            Editor.updateMoveButtons();
        }
    },

    reorderModules(fromIdx, toIdx) {
        if (!Store.current || !Number.isInteger(fromIdx) || !Number.isInteger(toIdx)) return;
        if (fromIdx < 0 || fromIdx >= Store.current.modules.length || toIdx < 0 || toIdx >= Store.current.modules.length) return;
        App.pushHistory();
        const item = Store.current.modules.splice(fromIdx, 1)[0];
        Store.current.modules.splice(toIdx, 0, item);
        Store.save();
        Renderer.renderPoster();
    }
};

