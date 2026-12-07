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
        extractClipboardImage,
        normalizeImageUrl
    };
})(window);
