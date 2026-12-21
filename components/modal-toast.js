/**
 * KlassKit Universal Modal & Toast Component
 * Standardized Soft Brutalism toast notifications, promise-based confirm dialogs,
 * and reusable modal shells using KlassKit 10-theme semantic tokens.
 *
 * Exposes:
 *   window.KlassKitModalToast = {
 *     toast, showToast,
 *     confirm, showConfirm,
 *     openModal, closeModal, createModal
 *   }
 * Conditionally aliases window.showToast and window.showConfirm if not already defined.
 */
(function (global) {
    'use strict';

    const STYLE_ID = 'kk-modal-toast-styles';
    const TOAST_CONTAINER_ID = 'toast-container';
    const CONFIRM_MODAL_ID = 'kk-confirm-modal';

    const TOAST_TYPES = {
        info: {
            bg: 'var(--color-blue, #1ea7fd)',
            fg: 'var(--on-blue, #ffffff)',
            icon: 'info'
        },
        success: {
            bg: 'var(--color-green, #00d063)',
            fg: 'var(--on-green, #152039)',
            icon: 'check-circle'
        },
        warning: {
            bg: 'var(--color-orange, #ff7e33)',
            fg: 'var(--on-orange, #152039)',
            icon: 'alert-triangle'
        },
        warn: {
            bg: 'var(--color-orange, #ff7e33)',
            fg: 'var(--on-orange, #152039)',
            icon: 'alert-triangle'
        },
        error: {
            bg: 'var(--color-pink, #ff4785)',
            fg: 'var(--on-pink, #ffffff)',
            icon: 'alert-circle'
        }
    };

    const ACCENT_MAP = {
        pink: { bg: 'var(--color-pink, #ff4785)', fg: 'var(--on-pink, #ffffff)', rgb: 'var(--color-pink-rgb, 255 71 133)' },
        blue: { bg: 'var(--color-blue, #1ea7fd)', fg: 'var(--on-blue, #ffffff)', rgb: 'var(--color-blue-rgb, 30 167 253)' },
        green: { bg: 'var(--color-green, #00d063)', fg: 'var(--on-green, #152039)', rgb: 'var(--color-green-rgb, 0 208 99)' },
        orange: { bg: 'var(--color-orange, #ff7e33)', fg: 'var(--on-orange, #152039)', rgb: 'var(--color-orange-rgb, 255 126 51)' }
    };

    const activeModalState = new Map();

    function escapeHtml(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function refreshIcons(root) {
        if (global.lucide && typeof global.lucide.createIcons === 'function') {
            try {
                global.lucide.createIcons(root ? { root } : undefined);
            } catch (_) {
                // Ignore icon hydration errors in constrained environments
            }
        }
    }

    function ensureStyles() {
        if (typeof document === 'undefined' || !document.head) return;
        if (document.getElementById(STYLE_ID)) return;

        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            @keyframes kk-pop-in {
                0% { opacity: 0; transform: scale(0.92) translateY(10px); }
                100% { opacity: 1; transform: scale(1) translateY(0); }
            }

            #${TOAST_CONTAINER_ID}.kk-toast-host {
                position: fixed;
                bottom: 2rem;
                left: 50%;
                transform: translateX(-50%);
                z-index: 400;
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 0.75rem;
                pointer-events: none;
                max-width: min(92vw, 32rem);
            }

            .kk-toast-item {
                pointer-events: auto;
                display: inline-flex;
                align-items: center;
                gap: 0.625rem;
                padding: 0.75rem 1.25rem;
                border-radius: 1rem;
                border: 2.5px solid var(--border-primary, #1e293b);
                box-shadow: var(--shadow-hard-md, 4px 4px 0 var(--shadow-color, #1e293b));
                font-family: 'Fredoka', 'Nunito', sans-serif;
                font-weight: 700;
                font-size: 0.9rem;
                line-height: 1.3;
                animation: kk-pop-in 0.28s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
                transition: opacity 0.35s ease, transform 0.35s ease;
            }

            .kk-toast-item.kk-toast-leaving {
                opacity: 0;
                transform: translateY(16px) scale(0.96);
                pointer-events: none;
            }

            .kk-modal-backdrop {
                position: fixed;
                inset: 0;
                z-index: 500;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 1rem;
                background: var(--backdrop-bg, rgba(15, 23, 42, 0.6));
                backdrop-filter: blur(8px);
                -webkit-backdrop-filter: blur(8px);
            }

            .kk-modal-backdrop.hidden {
                display: none !important;
            }

            .kk-modal-card {
                width: 100%;
                background: var(--surface-card, #ffffff);
                color: var(--text-primary, #1e293b);
                border: 4px solid var(--border-primary, #1e293b);
                border-radius: 2rem;
                box-shadow: var(--shadow-hard-md, 4px 4px 0 var(--shadow-color, #1e293b));
                overflow: hidden;
                animation: kk-pop-in 0.28s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
                font-family: 'Nunito', sans-serif;
            }

            .kk-modal-header {
                padding: 1.35rem 1.5rem 1rem;
                border-bottom: 3px solid var(--border-primary, #1e293b);
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 1rem;
                background: rgb(var(--color-blue-rgb, 30 167 253) / 0.08);
            }

            .kk-modal-emblem {
                width: 3rem;
                height: 3rem;
                border-radius: 1rem;
                border: 3px solid var(--border-primary, #1e293b);
                box-shadow: var(--shadow-hard-sm, 2px 2px 0 var(--shadow-color, #1e293b));
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }

            .kk-modal-title {
                margin: 0;
                font-family: 'Fredoka', sans-serif;
                font-weight: 700;
                font-size: 1.25rem;
                line-height: 1.2;
                color: var(--text-primary, #1e293b);
            }

            .kk-modal-subtitle {
                margin: 0.2rem 0 0;
                font-size: 0.8rem;
                font-weight: 600;
                color: var(--text-secondary, #475569);
            }

            .kk-modal-close-btn {
                width: 2.25rem;
                height: 2.25rem;
                border-radius: 0.75rem;
                border: 2px solid var(--border-primary, #1e293b);
                background: var(--bg-secondary, #f1f5f9);
                color: var(--text-primary, #1e293b);
                display: inline-flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                flex-shrink: 0;
                transition: transform 0.15s ease;
            }

            .kk-modal-close-btn:hover {
                transform: translateY(-1px);
            }

            .kk-modal-body {
                padding: 1.5rem;
            }

            .kk-modal-footer {
                display: flex;
                gap: 0.75rem;
                padding: 0 1.5rem 1.5rem;
            }

            .kk-btn {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 0.5rem;
                padding: 0.75rem 1.25rem;
                border-radius: 1rem;
                border: 3px solid var(--border-primary, #1e293b);
                box-shadow: var(--shadow-hard-sm, 3px 3px 0 var(--shadow-color, #1e293b));
                font-family: 'Fredoka', sans-serif;
                font-weight: 700;
                font-size: 0.95rem;
                cursor: pointer;
                transition: transform 0.15s ease, box-shadow 0.15s ease;
            }

            .kk-btn:hover:not(:disabled) {
                transform: translateY(-1px);
            }

            .kk-btn:active:not(:disabled) {
                transform: translate(2px, 2px);
                box-shadow: none;
            }

            .kk-btn-neutral {
                background: var(--bg-secondary, #f1f5f9);
                color: var(--text-primary, #1e293b);
            }
        `;
        document.head.appendChild(style);
    }

    function getToastContainer() {
        if (typeof document === 'undefined' || !document.body) return null;
        ensureStyles();
        let container = document.getElementById(TOAST_CONTAINER_ID);
        if (!container) {
            container = document.createElement('div');
            container.id = TOAST_CONTAINER_ID;
            container.className = 'kk-toast-host';
            container.setAttribute('aria-live', 'polite');
            container.setAttribute('aria-atomic', 'false');
            document.body.appendChild(container);
        } else if (!container.classList.contains('kk-toast-host') && !container.className.trim()) {
            container.className = 'kk-toast-host';
        }
        return container;
    }

    /**
     * Show a non-blocking, auto-dismissing toast notification.
     * @param {string} message
     * @param {'info'|'success'|'warning'|'warn'|'error'} [type='info']
     * @param {Object} [options]
     * @param {number} [options.duration=3000]
     * @param {string} [options.icon]
     * @returns {{ el: HTMLElement|null, dismiss: function(): void }}
     */
    function toast(message, type = 'info', options = {}) {
        const container = getToastContainer();
        if (!container) {
            return { el: null, dismiss: function () {} };
        }

        const spec = TOAST_TYPES[type] || TOAST_TYPES.info;
        const duration = typeof options.duration === 'number' ? options.duration : 3000;
        const iconName = options.icon || spec.icon;

        const el = document.createElement('div');
        el.className = 'kk-toast-item';
        el.setAttribute('role', type === 'error' ? 'alert' : 'status');
        el.style.background = spec.bg;
        el.style.color = spec.fg;

        const iconEl = document.createElement('i');
        iconEl.setAttribute('data-lucide', iconName);
        iconEl.style.width = '1.1rem';
        iconEl.style.height = '1.1rem';
        iconEl.style.flexShrink = '0';

        const textEl = document.createElement('span');
        textEl.textContent = String(message == null ? '' : message);

        el.appendChild(iconEl);
        el.appendChild(textEl);
        container.appendChild(el);
        refreshIcons(el);

        let dismissed = false;
        let timerId = null;

        function dismiss() {
            if (dismissed) return;
            dismissed = true;
            if (timerId) clearTimeout(timerId);
            el.classList.add('kk-toast-leaving');
            setTimeout(() => {
                if (el.parentNode) el.parentNode.removeChild(el);
            }, 350);
        }

        if (duration > 0) {
            timerId = setTimeout(dismiss, duration);
        }

        return { el, dismiss };
    }

    function ensureConfirmModal() {
        if (typeof document === 'undefined' || !document.body) return null;
        ensureStyles();

        let modal = document.getElementById(CONFIRM_MODAL_ID);
        if (modal) return modal;

        modal = document.createElement('div');
        modal.id = CONFIRM_MODAL_ID;
        modal.className = 'kk-modal-backdrop hidden';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-labelledby', 'kk-confirm-title');
        modal.setAttribute('aria-describedby', 'kk-confirm-message');

        modal.innerHTML = `
            <div class="kk-modal-card" style="max-width: 24rem;">
                <div class="kk-modal-body" style="text-align: center;">
                    <div id="kk-confirm-icon-wrap" class="kk-modal-emblem" style="width: 4rem; height: 4rem; margin: 0 auto 1rem;">
                        <i id="kk-confirm-icon" data-lucide="alert-triangle" style="width: 2rem; height: 2rem;"></i>
                    </div>
                    <h3 id="kk-confirm-title" class="kk-modal-title" style="font-size: 1.35rem; margin-bottom: 0.5rem;">Are you sure?</h3>
                    <p id="kk-confirm-message" class="kk-modal-subtitle" style="font-size: 0.9rem; margin-bottom: 1.5rem;"></p>
                    <div style="display: flex; gap: 0.75rem;">
                        <button type="button" id="kk-confirm-yes" class="kk-btn" style="flex: 1;">Confirm</button>
                        <button type="button" id="kk-confirm-no" class="kk-btn kk-btn-neutral" style="flex: 1;">Cancel</button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        return modal;
    }

    /**
     * Promise-based confirmation dialog.
     * @param {string} title
     * @param {string} message
     * @param {Object} [options]
     * @param {'danger'|'primary'} [options.variant='danger']
     * @param {string} [options.confirmText]
     * @param {string} [options.cancelText='Cancel']
     * @param {string} [options.icon]
     * @returns {Promise<boolean>}
     */
    function confirm(title, message, options = {}) {
        const modal = ensureConfirmModal();
        if (!modal) return Promise.resolve(false);

        const variant = options.variant === 'primary' ? 'primary' : 'danger';
        const accent = variant === 'primary' ? ACCENT_MAP.blue : ACCENT_MAP.pink;
        const defaultConfirmText = variant === 'danger' ? 'Yes, Delete' : 'Confirm';
        const defaultIcon = variant === 'danger' ? 'alert-triangle' : 'help-circle';

        const titleEl = modal.querySelector('#kk-confirm-title');
        const msgEl = modal.querySelector('#kk-confirm-message');
        const yesBtn = modal.querySelector('#kk-confirm-yes');
        const noBtn = modal.querySelector('#kk-confirm-no');
        const iconWrap = modal.querySelector('#kk-confirm-icon-wrap');

        titleEl.textContent = title || 'Are you sure?';
        msgEl.textContent = message || '';
        msgEl.style.display = message ? '' : 'none';
        yesBtn.textContent = options.confirmText || defaultConfirmText;
        noBtn.textContent = options.cancelText || 'Cancel';

        yesBtn.style.background = accent.bg;
        yesBtn.style.color = accent.fg;

        iconWrap.style.background = `rgb(${accent.rgb} / 0.14)`;
        iconWrap.style.color = accent.bg;
        iconWrap.innerHTML = `<i data-lucide="${escapeHtml(options.icon || defaultIcon)}" style="width: 2rem; height: 2rem;"></i>`;

        const previousFocus = document.activeElement;
        modal.classList.remove('hidden');
        refreshIcons(modal);

        return new Promise((resolve) => {
            let settled = false;

            function cleanup(result) {
                if (settled) return;
                settled = true;
                modal.classList.add('hidden');
                yesBtn.removeEventListener('click', onYes);
                noBtn.removeEventListener('click', onNo);
                modal.removeEventListener('click', onBackdrop);
                document.removeEventListener('keydown', onKeyDown);
                if (previousFocus && typeof previousFocus.focus === 'function') {
                    try { previousFocus.focus(); } catch (_) {}
                }
                resolve(result);
            }

            function onYes() { cleanup(true); }
            function onNo() { cleanup(false); }
            function onBackdrop(e) { if (e.target === modal) cleanup(false); }
            function onKeyDown(e) {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    cleanup(false);
                }
            }

            yesBtn.addEventListener('click', onYes);
            noBtn.addEventListener('click', onNo);
            modal.addEventListener('click', onBackdrop);
            document.addEventListener('keydown', onKeyDown);

            setTimeout(() => {
                try { noBtn.focus(); } catch (_) {}
            }, 30);
        });
    }

    function resolveModalTarget(target) {
        if (!target || typeof document === 'undefined') return null;
        if (typeof target === 'string') return document.getElementById(target);
        if (target.nodeType === 1) return target;
        return null;
    }

    /**
     * Close an open modal element (by element reference or ID).
     * @param {HTMLElement|string} target
     */
    function closeModal(target) {
        const modal = resolveModalTarget(target);
        if (!modal) return;

        modal.classList.add('hidden');
        modal.classList.remove('flex');

        const state = activeModalState.get(modal);
        if (state) {
            if (state.onBackdrop) modal.removeEventListener('click', state.onBackdrop);
            if (state.onKeyDown) document.removeEventListener('keydown', state.onKeyDown);
            activeModalState.delete(modal);
            if (state.previousFocus && typeof state.previousFocus.focus === 'function') {
                try { state.previousFocus.focus(); } catch (_) {}
            }
            if (typeof state.onClose === 'function') {
                state.onClose(modal);
            }
        }
    }

    /**
     * Open an existing DOM modal element or build/open a declarative Soft Brutalism modal.
     * @param {HTMLElement|string|Object} targetOrOptions
     * @param {Object} [extraOptions]
     * @returns {HTMLElement|null}
     */
    function openModal(targetOrOptions, extraOptions = {}) {
        if (typeof document === 'undefined' || !document.body) return null;
        ensureStyles();

        let modal = null;
        let opts = extraOptions || {};

        if (typeof targetOrOptions === 'string' || (targetOrOptions && targetOrOptions.nodeType === 1)) {
            modal = resolveModalTarget(targetOrOptions);
        } else if (targetOrOptions && typeof targetOrOptions === 'object') {
            opts = targetOrOptions;
            modal = createModal(opts);
        }

        if (!modal) return null;

        // Clean up any stale handlers if re-opened
        if (activeModalState.has(modal)) {
            closeModal(modal);
        }

        const previousFocus = document.activeElement;
        const closeOnBackdrop = opts.closeOnBackdrop !== false;

        function onBackdrop(e) {
            if (closeOnBackdrop && e.target === modal) {
                closeModal(modal);
            }
        }

        function onKeyDown(e) {
            if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
                e.preventDefault();
                closeModal(modal);
            }
        }

        modal.addEventListener('click', onBackdrop);
        document.addEventListener('keydown', onKeyDown);

        activeModalState.set(modal, {
            previousFocus,
            onBackdrop,
            onKeyDown,
            onClose: opts.onClose
        });

        modal.classList.remove('hidden');
        if (!modal.classList.contains('kk-modal-backdrop')) {
            modal.classList.add('flex');
        }
        refreshIcons(modal);

        const focusTarget = opts.focusSelector
            ? modal.querySelector(opts.focusSelector)
            : modal.querySelector('input, textarea, select, button:not([data-kk-modal-close])');

        if (focusTarget && typeof focusTarget.focus === 'function') {
            setTimeout(() => {
                try { focusTarget.focus(); } catch (_) {}
            }, 30);
        }

        if (typeof opts.onOpen === 'function') {
            opts.onOpen(modal);
        }

        return modal;
    }

    /**
     * Build (or reuse by id) a generic Soft Brutalism modal shell.
     * @param {Object} options
     * @returns {HTMLElement|null}
     */
    function createModal(options = {}) {
        if (typeof document === 'undefined' || !document.body) return null;
        ensureStyles();

        const id = options.id || 'kk-generic-modal';
        let modal = document.getElementById(id);
        if (!modal) {
            modal = document.createElement('div');
            modal.id = id;
            modal.className = 'kk-modal-backdrop hidden';
            modal.setAttribute('role', 'dialog');
            modal.setAttribute('aria-modal', 'true');
            document.body.appendChild(modal);
        }

        const accent = ACCENT_MAP[options.accent] || ACCENT_MAP.blue;
        const maxWidth = options.maxWidth || '32rem';
        const iconName = options.icon || 'sparkles';
        const titleHtml = escapeHtml(options.title || '');
        const subtitleHtml = options.subtitle
            ? `<p class="kk-modal-subtitle">${escapeHtml(options.subtitle)}</p>`
            : '';

        modal.innerHTML = `
            <div class="kk-modal-card" style="max-width: ${escapeHtml(maxWidth)};">
                <div class="kk-modal-header">
                    <div style="display: flex; align-items: center; gap: 0.875rem; min-width: 0;">
                        <div class="kk-modal-emblem" style="background: ${accent.bg}; color: ${accent.fg};">
                            <i data-lucide="${escapeHtml(iconName)}" style="width: 1.5rem; height: 1.5rem;"></i>
                        </div>
                        <div style="min-width: 0;">
                            <h3 class="kk-modal-title">${titleHtml}</h3>
                            ${subtitleHtml}
                        </div>
                    </div>
                    <button type="button" class="kk-modal-close-btn" data-kk-modal-close aria-label="Close dialog">
                        <i data-lucide="x" style="width: 1.1rem; height: 1.1rem;"></i>
                    </button>
                </div>
                <div class="kk-modal-body" data-kk-modal-body></div>
                <div class="kk-modal-footer" data-kk-modal-footer style="display: none;"></div>
            </div>
        `;

        const bodyEl = modal.querySelector('[data-kk-modal-body]');
        if (options.body instanceof global.Node) {
            bodyEl.appendChild(options.body);
        } else if (typeof options.body === 'string') {
            bodyEl.innerHTML = options.body;
        }

        const footerEl = modal.querySelector('[data-kk-modal-footer]');
        if (Array.isArray(options.actions) && options.actions.length > 0) {
            footerEl.style.display = 'flex';
            options.actions.forEach((act) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                const btnAccent = act.variant === 'neutral' ? null : (ACCENT_MAP[act.variant] || ACCENT_MAP.blue);
                btn.className = btnAccent ? 'kk-btn' : 'kk-btn kk-btn-neutral';
                if (btnAccent) {
                    btn.style.background = btnAccent.bg;
                    btn.style.color = btnAccent.fg;
                }
                if (act.flex !== false) btn.style.flex = '1';
                if (act.icon) {
                    btn.innerHTML = `<i data-lucide="${escapeHtml(act.icon)}" style="width: 1rem; height: 1rem;"></i>`;
                }
                const labelSpan = document.createElement('span');
                labelSpan.textContent = act.label || 'OK';
                btn.appendChild(labelSpan);

                btn.addEventListener('click', () => {
                    if (typeof act.onClick === 'function') {
                        const result = act.onClick(modal);
                        if (result === false) return;
                    }
                    if (act.close !== false) closeModal(modal);
                });
                footerEl.appendChild(btn);
            });
        }

        const closeBtn = modal.querySelector('[data-kk-modal-close]');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => closeModal(modal));
        }

        refreshIcons(modal);
        return modal;
    }

    global.KlassKitModalToast = {
        toast,
        showToast: toast,
        confirm,
        showConfirm: confirm,
        openModal,
        closeModal,
        createModal
    };

    if (typeof global.showToast !== 'function') {
        global.showToast = toast;
    }
    if (typeof global.showConfirm !== 'function') {
        global.showConfirm = confirm;
    }
})(typeof window !== 'undefined' ? window : globalThis);
