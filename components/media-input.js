/**
 * KlassKit Shared Media Input Helper
 * Provides consistent image upload (Cloud Storage when authenticated, compressed Data URL locally),
 * signed URL resolution, print image waiting, styled URL/paste modals, and word-image panels.
 */
(function (global) {
    'use strict';

    const MAX_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB
    const OFFLINE_TARGET_BYTES = 200 * 1024; // 200 KB
    const pendingSrcLoads = new WeakMap();
    const mountedPanels = new WeakMap();
    const _scriptSrc = document.currentScript ? document.currentScript.src : '';
    let _mediaManagerLoadPromise = null;

    function loadMediaManager() {
        if (global.MediaManager && typeof global.MediaManager.pick === 'function') {
            return Promise.resolve(global.MediaManager);
        }
        if (_mediaManagerLoadPromise) return _mediaManagerLoadPromise;
        _mediaManagerLoadPromise = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = _scriptSrc
                ? _scriptSrc.replace(/media-input\.js(\?.*)?$/, 'media-manager.js')
                : '/components/media-manager.js';
            script.onload = () => {
                if (global.MediaManager && typeof global.MediaManager.pick === 'function') {
                    resolve(global.MediaManager);
                } else {
                    _mediaManagerLoadPromise = null;
                    reject(new Error('MediaManager failed to initialize.'));
                }
            };
            script.onerror = () => {
                _mediaManagerLoadPromise = null;
                reject(new Error('Could not load MediaManager.'));
            };
            document.head.appendChild(script);
        });
        return _mediaManagerLoadPromise;
    }

    async function pickFromLibrary(options = {}) {
        const mm = await loadMediaManager();
        return await mm.pick(options);
    }

    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function escapeSelectorValue(val) {
        if (global.CSS && typeof global.CSS.escape === 'function') {
            return global.CSS.escape(String(val ?? ''));
        }
        return String(val ?? '').replace(/["\\]/g, '\\$&');
    }

    function isInternalImageRef(url) {
        const val = String(url || '').trim();
        return val.startsWith('data:') || /^kkmedia:\/\//i.test(val);
    }

    function refreshLucide(root) {
        if (!global.lucide || typeof global.lucide.createIcons !== 'function') return;
        try {
            if (root) global.lucide.createIcons({ root });
            else global.lucide.createIcons();
        } catch (_) {
            try { global.lucide.createIcons(); } catch (__) {}
        }
    }

    function readFileAsDataUrl(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = () => reject(new Error('Failed to read image file.'));
            reader.readAsDataURL(file);
        });
    }

    /**
     * Offline <canvas> fallback compression when browser-image-compression is unavailable
     * or returns a file still above the localStorage-friendly threshold.
     */
    function compressViaCanvas(file, maxDim = 800, quality = 0.78) {
        return new Promise((resolve, reject) => {
            const objectUrl = URL.createObjectURL(file);
            const img = new Image();
            img.onload = () => {
                try {
                    const w = img.naturalWidth || img.width || maxDim;
                    const h = img.naturalHeight || img.height || maxDim;
                    const scale = Math.min(1, maxDim / Math.max(w, h));
                    const targetW = Math.max(1, Math.round(w * scale));
                    const targetH = Math.max(1, Math.round(h * scale));

                    const canvas = document.createElement('canvas');
                    canvas.width = targetW;
                    canvas.height = targetH;
                    const ctx = canvas.getContext('2d');
                    if (!ctx) throw new Error('Canvas 2D context unavailable.');
                    ctx.drawImage(img, 0, 0, targetW, targetH);

                    let dataUrl = canvas.toDataURL('image/webp', quality);
                    if (!dataUrl || dataUrl.startsWith('data:image/png')) {
                        dataUrl = canvas.toDataURL('image/jpeg', quality);
                    }
                    resolve(dataUrl);
                } catch (err) {
                    reject(err);
                } finally {
                    URL.revokeObjectURL(objectUrl);
                }
            };
            img.onerror = () => {
                URL.revokeObjectURL(objectUrl);
                reject(new Error('Failed to decode image for compression.'));
            };
            img.src = objectUrl;
        });
    }

    /**
     * Uploads or processes an image File for a tool/set.
     * Uses Supabase uploadMedia when signed in (non-sandbox), otherwise compresses locally to a Data URL.
     */
    async function uploadFile(file, { toolId = 'klasskit', setId = null } = {}) {
        if (!file) throw new Error('No file provided.');
        if (!file.type || !file.type.startsWith('image/')) {
            throw new Error('Please choose an image file.');
        }
        if (file.size > MAX_UPLOAD_BYTES) {
            throw new Error('Image file is too large (max 20 MB).');
        }

        let user = null;
        if (typeof global.getCloudUser === 'function') {
            try {
                user = await global.getCloudUser();
            } catch (_) {
                user = null;
            }
        }

        if (user && !user.is_sandbox && typeof global.uploadMedia === 'function') {
            return await global.uploadMedia(file, toolId, setId || null);
        }

        let processed = file;
        if (typeof global.compressImage === 'function') {
            try {
                processed = await global.compressImage(file);
            } catch (_) {
                processed = file;
            }
        }

        if (processed.size > OFFLINE_TARGET_BYTES && file.type !== 'image/svg+xml') {
            try {
                return await compressViaCanvas(processed);
            } catch (_) {
                // Fall back to raw Data URL if canvas fails (e.g. unsupported format)
            }
        }
        return await readFileAsDataUrl(processed);
    }

    /**
     * Resolves a stored image URL (refreshes Supabase private bucket signed URLs if needed).
     */
    async function resolveUrl(url) {
        const raw = typeof url === 'string' ? url.trim() : '';
        if (!raw) return '';
        if (raw.startsWith('data:') || raw.startsWith('blob:')) return raw;
        if (typeof global.resolveMediaUrl === 'function') {
            try {
                const resolved = await global.resolveMediaUrl(raw);
                return resolved || raw;
            } catch (_) {
                return raw;
            }
        }
        return raw;
    }

    /**
     * Safely applies a raw or signed image URL to an <img> element, guarding against stale async updates.
     */
    function applyImgSrc(imgEl, url, { onError = null, onLoad = null } = {}) {
        if (!imgEl) return Promise.resolve();
        const raw = typeof url === 'string' ? url.trim() : '';
        imgEl.dataset.kkRawSrc = raw;
        delete imgEl.dataset.kkImgError;

        if (!raw) {
            pendingSrcLoads.delete(imgEl);
            imgEl.onload = null;
            imgEl.onerror = null;
            imgEl.removeAttribute('src');
            return Promise.resolve();
        }

        imgEl.onload = () => {
            delete imgEl.dataset.kkImgError;
            if (typeof onLoad === 'function') onLoad(imgEl, raw);
        };
        imgEl.onerror = () => {
            imgEl.dataset.kkImgError = '1';
            if (typeof onError === 'function') onError(imgEl, raw);
        };

        const p = resolveUrl(raw)
            .then((resolved) => {
                if (imgEl.dataset.kkRawSrc === raw && resolved) {
                    if (imgEl.getAttribute('src') !== resolved) {
                        imgEl.src = resolved;
                    } else if (imgEl.complete && imgEl.naturalWidth > 0 && typeof onLoad === 'function') {
                        onLoad(imgEl, raw);
                    }
                }
            })
            .finally(() => {
                if (pendingSrcLoads.get(imgEl) === p) {
                    pendingSrcLoads.delete(imgEl);
                }
            });

        pendingSrcLoads.set(imgEl, p);
        return p;
    }

    /**
     * Waits for all <img> elements inside container to finish resolving, loading, and decoding.
     */
    async function waitForImages(container, timeoutMs = 4000) {
        if (!container) return;
        const imgs = Array.from(container.querySelectorAll('img'));
        if (!imgs.length) return;

        const waitOne = async (img) => {
            const inflight = pendingSrcLoads.get(img);
            if (inflight) {
                await inflight.catch(() => {});
            } else {
                const raw = img.dataset.kkRawSrc;
                if (raw && !img.getAttribute('src')) {
                    await applyImgSrc(img, raw).catch(() => {});
                }
            }

            if (img.getAttribute('src') && !img.complete) {
                await new Promise((resolve) => {
                    img.addEventListener('load', resolve, { once: true });
                    img.addEventListener('error', resolve, { once: true });
                });
            }

            if (img.naturalWidth > 0 && typeof img.decode === 'function') {
                await img.decode().catch(() => {});
            }
        };

        await Promise.race([
            Promise.all(imgs.map(waitOne)),
            new Promise((resolve) => setTimeout(resolve, timeoutMs))
        ]);
    }

    /**
     * Extracts an image File from a ClipboardEvent if present.
     */
    function extractClipboardImage(event) {
        const items = event?.clipboardData?.items;
        if (!items) return null;
        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            if (item.type && item.type.startsWith('image/')) {
                return item.getAsFile();
            }
        }
        return null;
    }

    /**
     * Validates a user-entered image URL (http/https/data:image/root-relative path).
     */
    function normalizeImageUrl(input) {
        const val = String(input || '').trim();
        if (!val) return '';
        if (/^kkmedia:\/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val)) return val;
        if (/^data:image\/[a-z0-9.+-]+;/i.test(val)) return val;
        if (val.startsWith('/') && !val.startsWith('//')) return val;
        if (/^https?:\/\//i.test(val)) {
            try {
                const parsed = new URL(val);
                if ((parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname) {
                    return val;
                }
            } catch (_) {
                return '';
            }
        }
        return '';
    }

    /**
     * Normalizes a word -> image URL map (uppercase A-Z word keys, trimmed non-empty URLs).
     */
    function normalizeImageMap(raw) {
        const out = {};
        if (!raw || typeof raw !== 'object') return out;
        for (const [k, v] of Object.entries(raw)) {
            const key = String(k || '').trim().toUpperCase().replace(/[^A-Z]/g, '');
            const val = typeof v === 'string' ? v.trim() : '';
            if (key && val) out[key] = val;
        }
        return out;
    }

    /**
     * Shows a styled KlassKit modal to enter/edit/paste an image URL (replaces native window.prompt).
     * Returns: string (normalized URL), '' (cleared), or null (cancelled/unchanged).
     */
    function promptImageUrl({
        title = 'Clue Image Link',
        description = '',
        currentUrl = '',
        placeholder = 'https://example.com/picture.jpg',
        toolId = null,
        setId = null
    } = {}) {
        return new Promise((resolve) => {
            const prevFocus = document.activeElement;
            const existing = document.getElementById('kk-media-url-modal');
            if (existing) existing.remove();

            const hasAttachedRef = isInternalImageRef(currentUrl);
            const canUpload = Boolean(toolId);
            const resolvedDesc = description || (canUpload
                ? 'Paste a direct image link (https://...), drop a file here, or press Ctrl+V.'
                : 'Paste a direct image link (https://...) or leave empty to clear.');
            const resolvedPlaceholder = hasAttachedRef
                ? 'Picture attached — paste a web link to replace'
                : placeholder;

            const overlay = document.createElement('div');
            overlay.id = 'kk-media-url-modal';
            overlay.className = 'fixed inset-0 z-[500] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm';
            overlay.setAttribute('role', 'dialog');
            overlay.setAttribute('aria-modal', 'true');
            overlay.setAttribute('aria-labelledby', 'kk-url-modal-title');

            const initialVal = (currentUrl && !hasAttachedRef) ? currentUrl : '';

            overlay.innerHTML = `
                <div id="kk-url-modal-card" class="bg-card text-ink w-full max-w-md rounded-2xl border-4 border-line shadow-hard-lg overflow-hidden transition-colors">
                    <div class="bg-blue text-on-blue px-5 py-3.5 border-b-[3px] border-line flex items-center justify-between gap-2">
                        <div class="flex items-center gap-2 font-heading font-bold text-lg uppercase tracking-wide min-w-0">
                            <svg class="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>
                            <span id="kk-url-modal-title" class="truncate"></span>
                        </div>
                        <button type="button" id="kk-url-modal-x" class="w-8 h-8 rounded-lg bg-on-blue/20 hover:bg-on-blue/30 flex items-center justify-center transition-colors shrink-0 cursor-pointer" aria-label="Close">
                            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                        </button>
                    </div>
                    <div class="p-5 space-y-4">
                        <p id="kk-url-modal-desc" class="text-sm font-bold text-ink-muted leading-snug"></p>
                        <div class="flex items-center gap-3">
                            <div id="kk-url-modal-preview-wrap" class="hidden w-14 h-14 rounded-xl border-2 border-line bg-surface-muted overflow-hidden shrink-0 items-center justify-center">
                                <img id="kk-url-modal-preview" alt="Preview" class="w-full h-full object-contain">
                            </div>
                            <input id="kk-url-modal-input" type="url"
                                class="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border-2 border-line bg-surface-muted text-sm font-bold text-ink placeholder:text-ink-muted/70 focus:outline-none focus:border-blue focus:ring-2 focus:ring-blue/30"
                                autocomplete="off">
                        </div>
                        ${canUpload ? '<input id="kk-url-modal-file" type="file" accept="image/*" class="hidden">' : ''}
                        <p id="kk-url-modal-err" class="hidden text-xs font-extrabold text-pink"></p>
                        <p id="kk-url-modal-warn" class="hidden text-xs font-bold text-orange"></p>
                        <div class="flex flex-wrap items-center justify-end gap-2 pt-1">
                            ${currentUrl ? '<button type="button" id="kk-url-modal-clear" class="mr-auto px-3 py-2 rounded-xl border-2 border-line bg-pink/15 text-pink font-heading font-bold text-xs uppercase hover:bg-pink hover:text-on-pink transition-colors cursor-pointer">Clear</button>' : ''}
                            ${canUpload ? '<button type="button" id="kk-url-modal-upload" class="px-3.5 py-2 rounded-xl border-2 border-line bg-surface-muted text-ink font-heading font-bold text-xs uppercase hover:border-blue hover:text-blue transition-colors cursor-pointer">Upload</button>' : ''}
                            <button type="button" id="kk-url-modal-library" class="px-3.5 py-2 rounded-xl border-2 border-line bg-blue/15 text-blue font-heading font-bold text-xs uppercase hover:bg-blue hover:text-on-blue transition-colors cursor-pointer">Library</button>
                            <button type="button" id="kk-url-modal-cancel" class="px-4 py-2 rounded-xl border-2 border-line bg-surface-muted text-ink font-heading font-bold text-sm uppercase hover:brightness-95 transition-all cursor-pointer">Cancel</button>
                            <button type="button" id="kk-url-modal-confirm" class="px-5 py-2 rounded-xl border-2 border-line bg-green text-on-green font-heading font-bold text-sm uppercase shadow-hard-sm hover:brightness-105 transition-all cursor-pointer">Save Image</button>
                        </div>
                    </div>
                </div>
            `;

            document.body.appendChild(overlay);
            const cardEl = overlay.querySelector('#kk-url-modal-card');
            const titleEl = overlay.querySelector('#kk-url-modal-title');
            const descEl = overlay.querySelector('#kk-url-modal-desc');
            const inputEl = overlay.querySelector('#kk-url-modal-input');
            const fileEl = overlay.querySelector('#kk-url-modal-file');
            const errEl = overlay.querySelector('#kk-url-modal-err');
            const warnEl = overlay.querySelector('#kk-url-modal-warn');
            const previewWrap = overlay.querySelector('#kk-url-modal-preview-wrap');
            const previewImg = overlay.querySelector('#kk-url-modal-preview');
            const confirmBtn = overlay.querySelector('#kk-url-modal-confirm');

            titleEl.textContent = title;
            descEl.textContent = resolvedDesc;
            inputEl.placeholder = resolvedPlaceholder;
            inputEl.value = initialVal;

            const setPreviewVisible = (show) => {
                previewWrap.classList.toggle('hidden', !show);
                previewWrap.classList.toggle('flex', show);
            };

            const loadPreview = (urlToShow) => {
                warnEl.classList.add('hidden');
                if (!urlToShow) {
                    setPreviewVisible(false);
                    previewImg.removeAttribute('src');
                    return;
                }
                setPreviewVisible(true);
                applyImgSrc(previewImg, urlToShow, {
                    onLoad: () => warnEl.classList.add('hidden'),
                    onError: () => {
                        warnEl.textContent = 'Preview could not load — verify this link points directly to an image.';
                        warnEl.classList.remove('hidden');
                    }
                });
            };

            if (currentUrl) {
                loadPreview(currentUrl);
            }

            let settled = false;
            let uploading = false;
            const cleanup = (result) => {
                if (settled) return;
                settled = true;
                document.removeEventListener('keydown', onKeyDown);
                overlay.remove();
                if (prevFocus && typeof prevFocus.focus === 'function') {
                    try { prevFocus.focus(); } catch (_) {}
                }
                resolve(result);
            };

            const handleDirectFile = async (file) => {
                if (!canUpload || !file || uploading) return;
                uploading = true;
                errEl.classList.add('hidden');
                const origLabel = confirmBtn.textContent;
                confirmBtn.disabled = true;
                confirmBtn.textContent = 'Uploading...';
                try {
                    const uploadedUrl = await uploadFile(file, { toolId, setId });
                    cleanup(uploadedUrl);
                } catch (err) {
                    uploading = false;
                    errEl.textContent = err?.message || 'Could not upload image.';
                    errEl.classList.remove('hidden');
                    confirmBtn.disabled = false;
                    confirmBtn.textContent = origLabel;
                }
            };

            const onConfirm = () => {
                if (uploading) return;
                const raw = inputEl.value.trim();
                if (!raw) {
                    return cleanup(hasAttachedRef ? null : '');
                }
                const norm = normalizeImageUrl(raw);
                if (!norm) {
                    errEl.textContent = 'Please enter a valid web link (starting with https://).';
                    errEl.classList.remove('hidden');
                    inputEl.focus();
                    return;
                }
                cleanup(norm);
            };

            const onKeyDown = (e) => {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    cleanup(null);
                } else if (e.key === 'Enter' && document.activeElement === inputEl) {
                    e.preventDefault();
                    onConfirm();
                } else if (e.key === 'Tab') {
                    const focusables = Array.from(overlay.querySelectorAll('button:not([disabled]), input:not([type="hidden"]):not([disabled])'))
                        .filter((el) => el.offsetParent !== null);
                    if (focusables.length === 0) return;
                    const first = focusables[0];
                    const last = focusables[focusables.length - 1];
                    if (e.shiftKey && document.activeElement === first) {
                        e.preventDefault();
                        last.focus();
                    } else if (!e.shiftKey && document.activeElement === last) {
                        e.preventDefault();
                        first.focus();
                    }
                }
            };

            document.addEventListener('keydown', onKeyDown);
            inputEl.addEventListener('input', () => {
                errEl.classList.add('hidden');
                warnEl.classList.add('hidden');
                const norm = normalizeImageUrl(inputEl.value);
                if (norm) {
                    loadPreview(norm);
                } else if (hasAttachedRef && !inputEl.value.trim()) {
                    loadPreview(currentUrl);
                } else {
                    loadPreview('');
                }
            });

            overlay.addEventListener('paste', async (e) => {
                if (!canUpload) return;
                const file = extractClipboardImage(e);
                if (!file) return;
                e.preventDefault();
                await handleDirectFile(file);
            });

            if (canUpload && cardEl) {
                overlay.addEventListener('dragover', (e) => {
                    if (e.dataTransfer?.types && !Array.from(e.dataTransfer.types).includes('Files')) return;
                    e.preventDefault();
                    cardEl.classList.add('ring-4', 'ring-blue');
                });
                overlay.addEventListener('dragleave', (e) => {
                    if (e.relatedTarget && overlay.contains(e.relatedTarget)) return;
                    cardEl.classList.remove('ring-4', 'ring-blue');
                });
                overlay.addEventListener('drop', async (e) => {
                    e.preventDefault();
                    cardEl.classList.remove('ring-4', 'ring-blue');
                    const file = e.dataTransfer?.files?.[0];
                    if (file) await handleDirectFile(file);
                });
            }

            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) cleanup(null);
            });
            overlay.querySelector('#kk-url-modal-x')?.addEventListener('click', () => cleanup(null));
            overlay.querySelector('#kk-url-modal-cancel')?.addEventListener('click', () => cleanup(null));
            overlay.querySelector('#kk-url-modal-clear')?.addEventListener('click', () => cleanup(''));
            overlay.querySelector('#kk-url-modal-upload')?.addEventListener('click', () => fileEl?.click());
            fileEl?.addEventListener('change', async (e) => {
                const file = e.target?.files?.[0];
                e.target.value = '';
                if (file) await handleDirectFile(file);
            });
            overlay.querySelector('#kk-url-modal-library')?.addEventListener('click', async () => {
                try {
                    const picked = await pickFromLibrary({ title: `Pick Image — ${title}` });
                    if (picked) {
                        if (!isInternalImageRef(picked)) inputEl.value = picked;
                        loadPreview(picked);
                        cleanup(picked);
                    }
                } catch (err) {
                    errEl.textContent = err?.message || 'Could not open Picture Library.';
                    errEl.classList.remove('hidden');
                }
            });
            confirmBtn?.addEventListener('click', onConfirm);

            setTimeout(() => {
                if (settled) return;
                inputEl.focus();
                inputEl.select();
            }, 30);
        });
    }

    /**
     * Mounts an idempotent Clue Images panel for word-based printables (Crossword, Word Search, Word Snake).
     * Emits data-${prefix}-img-* attributes and supports upload, drag-and-drop, URL/paste modal, and delete.
     */
    function mountWordImagePanel({
        toggleBtn,
        panelEl,
        chevronEl,
        listEl,
        countEl,
        prefix,
        getWords,
        getImages,
        setImage,
        toolId,
        getSetId,
        onChange,
        onToast
    }) {
        if (!listEl) return { render: () => {} };
        if (mountedPanels.has(listEl)) {
            return mountedPanels.get(listEl);
        }

        const render = () => {
            const words = typeof getWords === 'function' ? (getWords() || []) : [];
            const images = (typeof getImages === 'function' ? getImages() : null) || {};
            const attachedCount = words.filter((w) => Boolean(images[w])).length;
            if (countEl) countEl.textContent = String(attachedCount);

            if (words.length === 0) {
                listEl.innerHTML = '<p class="text-[11px] font-bold text-ink-muted text-center py-2">Type words above to attach clue images.</p>';
                return;
            }

            listEl.innerHTML = words.map((w) => {
                const imgUrl = images[w] || '';
                const safeW = escapeHtml(w);
                return `
                    <div class="flex items-center gap-2 p-1.5 rounded-lg bg-card border border-line-muted transition-colors" data-${prefix}-img-row="${safeW}">
                        <span class="font-mono font-extrabold text-[11px] text-ink truncate flex-1 min-w-0">${safeW}</span>
                        <input type="file" accept="image/*" class="hidden" data-${prefix}-img-file="${safeW}">
                        ${imgUrl ? `
                            <img data-${prefix}-img-preview="${safeW}" alt="${safeW}" class="w-7 h-7 rounded border border-line-muted object-cover bg-surface-muted shrink-0">
                            <button type="button" data-${prefix}-img-del="${safeW}" class="p-1 rounded bg-pink/15 text-pink hover:bg-pink hover:text-on-pink transition-colors cursor-pointer" title="Remove image" aria-label="Remove image for ${safeW}">
                                <i data-lucide="x" class="w-3 h-3"></i>
                            </button>
                        ` : ''}
                        <button type="button" data-${prefix}-img-upload="${safeW}" class="p-1 rounded border border-line-muted bg-surface-muted hover:border-blue text-ink-muted hover:text-blue transition-colors cursor-pointer" title="Upload or drop image" aria-label="Upload image for ${safeW}">
                            <i data-lucide="image-plus" class="w-3.5 h-3.5"></i>
                        </button>
                        <button type="button" data-${prefix}-img-url="${safeW}" class="p-1 rounded border border-line-muted bg-surface-muted hover:border-blue text-ink-muted hover:text-blue transition-colors cursor-pointer" title="Paste an image link or press Ctrl+V" aria-label="Image link for ${safeW}">
                            <i data-lucide="link" class="w-3.5 h-3.5"></i>
                        </button>
                    </div>
                `;
            }).join('');

            refreshLucide(listEl);
            words.forEach((w) => {
                if (!images[w]) return;
                const imgEl = listEl.querySelector(`[data-${prefix}-img-preview="${escapeSelectorValue(w)}"]`);
                if (imgEl) {
                    applyImgSrc(imgEl, images[w], {
                        onError: (el) => {
                            el.classList.add('border-pink');
                            el.title = 'Failed to load image';
                        }
                    });
                }
            });
        };

        const handleWordUpload = async (word, file, row) => {
            if (!word || !file) return;
            const btn = row?.querySelector(`[data-${prefix}-img-upload="${escapeSelectorValue(word)}"]`);
            const origHTML = btn ? btn.innerHTML : '';
            if (btn) {
                btn.disabled = true;
                btn.innerHTML = '<i data-lucide="loader-2" class="w-3.5 h-3.5 animate-spin"></i>';
                refreshLucide(btn);
            }
            try {
                const url = await uploadFile(file, {
                    toolId,
                    setId: typeof getSetId === 'function' ? getSetId() : null
                });
                setImage(word, url);
                render();
                onChange?.(word, url);
                onToast?.(`Image attached to ${word}`, 'success');
            } catch (err) {
                console.error('Clue image upload failed:', err);
                onToast?.(err?.message || 'Could not upload image.', 'error');
            } finally {
                if (btn && btn.isConnected) {
                    btn.disabled = false;
                    btn.innerHTML = origHTML;
                    refreshLucide(btn);
                }
            }
        };

        if (toggleBtn && panelEl) {
            toggleBtn.setAttribute('aria-expanded', String(!panelEl.classList.contains('hidden')));
            toggleBtn.addEventListener('click', () => {
                const isHidden = panelEl.classList.toggle('hidden');
                toggleBtn.setAttribute('aria-expanded', String(!isHidden));
                if (chevronEl) chevronEl.style.transform = isHidden ? '' : 'rotate(180deg)';
                if (!isHidden) render();
            });
        }

        listEl.addEventListener('change', async (e) => {
            const fileInput = e.target.closest(`[data-${prefix}-img-file]`);
            if (!fileInput) return;
            const file = fileInput.files?.[0];
            const word = fileInput.getAttribute(`data-${prefix}-img-file`);
            const row = fileInput.closest(`[data-${prefix}-img-row]`);
            fileInput.value = '';
            if (file && word) {
                await handleWordUpload(word, file, row);
            }
        });

        listEl.addEventListener('dragover', (e) => {
            const row = e.target.closest(`[data-${prefix}-img-row]`);
            if (!row) return;
            e.preventDefault();
            row.classList.add('border-blue', 'bg-blue/5');
        });

        listEl.addEventListener('dragleave', (e) => {
            const row = e.target.closest(`[data-${prefix}-img-row]`);
            if (!row) return;
            if (e.relatedTarget && row.contains(e.relatedTarget)) return;
            row.classList.remove('border-blue', 'bg-blue/5');
        });

        listEl.addEventListener('drop', async (e) => {
            const row = e.target.closest(`[data-${prefix}-img-row]`);
            if (!row) return;
            e.preventDefault();
            row.classList.remove('border-blue', 'bg-blue/5');
            const file = e.dataTransfer?.files?.[0];
            const word = row.getAttribute(`data-${prefix}-img-row`);
            if (!file) return;
            if (!file.type || !file.type.startsWith('image/')) {
                onToast?.('Please drop an image file.', 'error');
                return;
            }
            if (word) {
                await handleWordUpload(word, file, row);
            }
        });

        listEl.addEventListener('click', async (e) => {
            const uploadBtn = e.target.closest(`[data-${prefix}-img-upload]`);
            if (uploadBtn) {
                const word = uploadBtn.getAttribute(`data-${prefix}-img-upload`);
                listEl.querySelector(`[data-${prefix}-img-file="${escapeSelectorValue(word)}"]`)?.click();
                return;
            }
            const delBtn = e.target.closest(`[data-${prefix}-img-del]`);
            if (delBtn) {
                const word = delBtn.getAttribute(`data-${prefix}-img-del`);
                setImage(word, '');
                render();
                onChange?.(word, '');
                return;
            }
            const urlBtn = e.target.closest(`[data-${prefix}-img-url]`);
            if (urlBtn) {
                const word = urlBtn.getAttribute(`data-${prefix}-img-url`);
                const images = (typeof getImages === 'function' ? getImages() : null) || {};
                const current = images[word] || '';
                const result = await promptImageUrl({
                    title: `Image Link — ${word}`,
                    currentUrl: current,
                    toolId,
                    setId: typeof getSetId === 'function' ? getSetId() : null
                });
                if (result === null) return;
                setImage(word, result || '');
                render();
                onChange?.(word, result || '');
            }
        });

        const controller = { render };
        mountedPanels.set(listEl, controller);
        return controller;
    }

    global.KlassKitMediaInput = {
        uploadFile,
        resolveUrl,
        applyImgSrc,
        waitForImages,
        promptImageUrl,
        pickFromLibrary,
        loadMediaManager,
        extractClipboardImage,
        normalizeImageUrl,
        normalizeImageMap,
        mountWordImagePanel
    };
})(window);
