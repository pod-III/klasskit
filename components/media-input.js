/**
 * KlassKit Shared Media Input Helper
 * Provides consistent image upload (Cloud Storage when authenticated, compressed Data URL locally),
 * signed URL resolution, and clipboard/URL helpers across quiz and classroom games.
 */
(function (global) {
    'use strict';

    function readFileAsDataUrl(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = () => reject(new Error('Failed to read image file.'));
            reader.readAsDataURL(file);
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
    async function applyImgSrc(imgEl, url, { onError = null } = {}) {
        if (!imgEl) return;
        const raw = typeof url === 'string' ? url.trim() : '';
        imgEl.dataset.kkRawSrc = raw;
        if (!raw) {
            imgEl.removeAttribute('src');
            return;
        }
        imgEl.onerror = () => {
            if (typeof onError === 'function') onError(imgEl, raw);
        };
        const resolved = await resolveUrl(raw);
        if (imgEl.dataset.kkRawSrc === raw && resolved) {
            imgEl.src = resolved;
        }
    }

    /**
     * Waits for all <img> elements inside container to finish resolving & loading (bounded by timeoutMs).
     */
    async function waitForImages(container, timeoutMs = 4000) {
        if (!container) return;
        const imgs = Array.from(container.querySelectorAll('img'));
        if (!imgs.length) return;

        const waitOne = (img) => new Promise((resolve) => {
            const finish = () => resolve();
            const startWaitLoad = () => {
                if (!img.getAttribute('src')) return finish();
                if (img.complete) return finish();
                img.addEventListener('load', finish, { once: true });
                img.addEventListener('error', finish, { once: true });
            };
            const raw = img.dataset.kkRawSrc;
            if (raw && !img.getAttribute('src')) {
                applyImgSrc(img, raw).then(startWaitLoad, finish);
            } else {
                startWaitLoad();
            }
        });

        await Promise.race([
            Promise.all(imgs.map(waitOne)),
            new Promise((resolve) => setTimeout(resolve, timeoutMs))
        ]);
    }

    /**
     * Shows a styled KlassKit modal to enter/edit an image URL (replaces native window.prompt).
     * Returns: string (normalized URL), '' (cleared), or null (cancelled).
     */
    function promptImageUrl({
        title = 'Clue Image URL',
        description = 'Paste a direct image link (https://...) or leave empty to clear.',
        currentUrl = '',
        placeholder = 'https://example.com/picture.jpg'
    } = {}) {
        return new Promise((resolve) => {
            const existing = document.getElementById('kk-media-url-modal');
            if (existing) existing.remove();

            const overlay = document.createElement('div');
            overlay.id = 'kk-media-url-modal';
            overlay.className = 'fixed inset-0 z-[500] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm';
            overlay.setAttribute('role', 'dialog');
            overlay.setAttribute('aria-modal', 'true');

            const initialVal = (currentUrl && !currentUrl.startsWith('data:')) ? currentUrl : '';

            overlay.innerHTML = `
                <div class="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 w-full max-w-md rounded-2xl border-4 border-slate-900 dark:border-slate-500 shadow-[6px_6px_0_#0f172a] overflow-hidden">
                    <div class="bg-blue text-white px-5 py-3.5 border-b-[3px] border-slate-900 dark:border-slate-500 flex items-center justify-between gap-2">
                        <div class="flex items-center gap-2 font-heading font-bold text-lg uppercase tracking-wide">
                            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>
                            <span id="kk-url-modal-title"></span>
                        </div>
                        <button type="button" id="kk-url-modal-x" class="w-8 h-8 rounded-lg bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors" aria-label="Close">
                            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                        </button>
                    </div>
                    <div class="p-5 space-y-4">
                        <p id="kk-url-modal-desc" class="text-sm font-bold text-slate-600 dark:text-slate-300 leading-snug"></p>
                        <div class="flex items-center gap-3">
                            <div id="kk-url-modal-preview-wrap" class="hidden w-14 h-14 rounded-xl border-2 border-slate-900 dark:border-slate-500 bg-slate-50 dark:bg-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                                <img id="kk-url-modal-preview" alt="Preview" class="w-full h-full object-contain">
                            </div>
                            <input id="kk-url-modal-input" type="url"
                                class="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border-2 border-slate-900 dark:border-slate-500 bg-slate-50 dark:bg-slate-800 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:border-blue"
                                autocomplete="off">
                        </div>
                        <p id="kk-url-modal-err" class="hidden text-xs font-extrabold text-pink"></p>
                        <div class="flex flex-wrap items-center justify-end gap-2 pt-1">
                            ${currentUrl ? '<button type="button" id="kk-url-modal-clear" class="mr-auto px-3 py-2 rounded-xl border-2 border-slate-900 dark:border-slate-500 bg-pink/15 text-pink font-heading font-bold text-xs uppercase hover:bg-pink hover:text-white transition-colors">Clear</button>' : ''}
                            <button type="button" id="kk-url-modal-cancel" class="px-4 py-2 rounded-xl border-2 border-slate-900 dark:border-slate-500 bg-slate-100 dark:bg-slate-800 font-heading font-bold text-sm uppercase hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">Cancel</button>
                            <button type="button" id="kk-url-modal-confirm" class="px-5 py-2 rounded-xl border-2 border-slate-900 dark:border-slate-500 bg-green text-slate-900 font-heading font-bold text-sm uppercase shadow-[2px_2px_0_#0f172a] hover:brightness-105 transition-all">Save Image</button>
                        </div>
                    </div>
                </div>
            `;

            document.body.appendChild(overlay);
            const titleEl = overlay.querySelector('#kk-url-modal-title');
            const descEl = overlay.querySelector('#kk-url-modal-desc');
            const inputEl = overlay.querySelector('#kk-url-modal-input');
            const errEl = overlay.querySelector('#kk-url-modal-err');
            const previewWrap = overlay.querySelector('#kk-url-modal-preview-wrap');
            const previewImg = overlay.querySelector('#kk-url-modal-preview');

            titleEl.textContent = title;
            descEl.textContent = description;
            inputEl.placeholder = placeholder;
            inputEl.value = initialVal;

            const updatePreview = (val) => {
                const norm = normalizeImageUrl(val);
                if (norm) {
                    previewWrap.classList.remove('hidden');
                    applyImgSrc(previewImg, norm);
                } else {
                    previewWrap.classList.add('hidden');
                    previewImg.removeAttribute('src');
                }
            };
            if (currentUrl) {
                previewWrap.classList.remove('hidden');
                applyImgSrc(previewImg, currentUrl);
            }

            let settled = false;
            const cleanup = (result) => {
                if (settled) return;
                settled = true;
                document.removeEventListener('keydown', onKeyDown);
                overlay.remove();
                resolve(result);
            };

            const onConfirm = () => {
                const raw = inputEl.value.trim();
                if (!raw) return cleanup('');
                const norm = normalizeImageUrl(raw);
                if (!norm) {
                    errEl.textContent = 'Please enter a valid http(s):// or data:image/ URL.';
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
                }
            };

            document.addEventListener('keydown', onKeyDown);
            inputEl.addEventListener('input', () => {
                errEl.classList.add('hidden');
                updatePreview(inputEl.value);
            });
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) cleanup(null);
            });
            overlay.querySelector('#kk-url-modal-x')?.addEventListener('click', () => cleanup(null));
            overlay.querySelector('#kk-url-modal-cancel')?.addEventListener('click', () => cleanup(null));
            overlay.querySelector('#kk-url-modal-clear')?.addEventListener('click', () => cleanup(''));
            overlay.querySelector('#kk-url-modal-confirm')?.addEventListener('click', onConfirm);

            setTimeout(() => {
                inputEl.focus();
                inputEl.select();
            }, 30);
        });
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
     * Validates a user-entered image URL (http/https/data:image/relative path).
     */
    function normalizeImageUrl(input) {
        const val = String(input || '').trim();
        if (!val) return '';
        if (val.startsWith('data:image/') || val.startsWith('http://') || val.startsWith('https://') || val.startsWith('/')) {
            return val;
        }
        return '';
    }

    global.KlassKitMediaInput = {
        uploadFile,
        resolveUrl,
        applyImgSrc,
        waitForImages,
        promptImageUrl,
        extractClipboardImage,
        normalizeImageUrl
    };
})(window);
