/**
 * Shared helpers for KlassKit Teacher Library (reader + editor).
 * Exposes window.KlassKitLibraryUtils.
 */
(function (global) {
    'use strict';

    const DEFAULT_CATEGORIES = ['Pedagogy', 'Literature', 'Psychology', 'Self-Help'];

    const BOOK_COLORS = {
        green: {
            key: 'green',
            label: 'Accent Green',
            bgClass: 'bg-green',
            onClass: 'text-on-green',
            inkClass: 'text-green-ink',
            softBgClass: 'bg-green/15',
            borderClass: 'border-green',
        },
        pink: {
            key: 'pink',
            label: 'Accent Pink',
            bgClass: 'bg-pink',
            onClass: 'text-on-pink',
            inkClass: 'text-pink-ink',
            softBgClass: 'bg-pink/15',
            borderClass: 'border-pink',
        },
        orange: {
            key: 'orange',
            label: 'Accent Orange',
            bgClass: 'bg-orange',
            onClass: 'text-on-orange',
            inkClass: 'text-orange-ink',
            softBgClass: 'bg-orange/15',
            borderClass: 'border-orange',
        },
        blue: {
            key: 'blue',
            label: 'Accent Blue',
            bgClass: 'bg-blue',
            onClass: 'text-on-blue',
            inkClass: 'text-blue-ink',
            softBgClass: 'bg-blue/15',
            borderClass: 'border-blue',
        },
    };

    const ICON_CHOICES = [
        'book-open',
        'book-marked',
        'book-text',
        'library',
        'graduation-cap',
        'feather',
        'brain-circuit',
        'circle-check',
        'scale',
        'lightbulb',
        'sparkles',
        'compass',
        'globe',
        'users',
        'message-square',
        'target',
        'award',
        'heart',
        'layers',
        'pen-tool',
    ];

    const SAFE_TAGS = new Set([
        'P', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'S',
        'UL', 'OL', 'LI',
        'H1', 'H2', 'H3', 'H4',
        'BLOCKQUOTE', 'CODE', 'PRE', 'HR',
        'A', 'SPAN', 'DIV', 'SUB', 'SUP',
    ]);

    const DROP_CONTENT_TAGS = new Set([
        'SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'TEMPLATE', 'FORM', 'INPUT', 'BUTTON', 'TEXTAREA', 'SELECT',
    ]);

    const ESCAPE_MAP = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
    };
    const ESCAPE_RE = /[&<>"']/g;
    const SAFE_URL_RE = /^(https?:|mailto:|#)/i;
    const WORDS_RE = /\S+/g;
    const DEFAULT_ICON_RE = /^[a-z0-9-]+$/;

    function escapeHtml(str) {
        return String(str ?? '').replace(ESCAPE_RE, (ch) => ESCAPE_MAP[ch]);
    }

    function safeIconName(name, fallback = 'book-open') {
        const clean = String(name || '').trim().toLowerCase();
        return DEFAULT_ICON_RE.test(clean) ? clean : fallback;
    }

    function getBookColor(colorKey) {
        return BOOK_COLORS[colorKey] || BOOK_COLORS.blue;
    }

    function sanitizeNode(node, doc) {
        const children = Array.from(node.childNodes);
        for (let i = 0; i < children.length; i++) {
            const child = children[i];
            if (child.nodeType === 8) {
                child.remove();
                continue;
            }
            if (child.nodeType !== 1) continue;

            const tag = child.tagName;
            if (DROP_CONTENT_TAGS.has(tag)) {
                child.remove();
                continue;
            }

            sanitizeNode(child, doc);

            if (!SAFE_TAGS.has(tag)) {
                const frag = doc.createDocumentFragment();
                while (child.firstChild) frag.appendChild(child.firstChild);
                child.replaceWith(frag);
                continue;
            }

            const attrs = Array.from(child.attributes);
            for (let j = 0; j < attrs.length; j++) {
                const attrName = attrs[j].name.toLowerCase();
                if (tag === 'A' && attrName === 'href') {
                    const href = String(attrs[j].value || '').trim();
                    if (SAFE_URL_RE.test(href)) {
                        child.setAttribute('href', href);
                        if (/^https?:/i.test(href)) {
                            child.setAttribute('target', '_blank');
                            child.setAttribute('rel', 'noopener noreferrer');
                        } else {
                            child.removeAttribute('target');
                            child.removeAttribute('rel');
                        }
                    } else {
                        child.removeAttribute('href');
                        child.removeAttribute('target');
                        child.removeAttribute('rel');
                    }
                    continue;
                }
                child.removeAttribute(attrs[j].name);
            }
        }
    }

    function sanitizeHtml(html) {
        const raw = String(html || '');
        if (!raw) return '';
        if (typeof DOMParser === 'undefined') return escapeHtml(raw);
        const parser = new DOMParser();
        const parsed = parser.parseFromString(`<div>${raw}</div>`, 'text/html');
        const wrapper = parsed.body.firstChild;
        if (!wrapper) return '';
        sanitizeNode(wrapper, parsed);
        return wrapper.innerHTML;
    }

    function stripHtml(html) {
        const raw = String(html || '');
        if (!raw) return '';
        if (typeof DOMParser === 'undefined') {
            return raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        }
        const parsed = new DOMParser().parseFromString(raw, 'text/html');
        // Insert spaces around block boundaries so adjacent paragraphs don't glue together.
        const blocks = parsed.body.querySelectorAll('p, li, h1, h2, h3, h4, blockquote, div, br');
        for (let i = 0; i < blocks.length; i++) {
            if (blocks[i].tagName === 'BR') {
                blocks[i].replaceWith(parsed.createTextNode(' '));
            } else {
                blocks[i].appendChild(parsed.createTextNode(' '));
            }
        }
        return (parsed.body.textContent || '').replace(/\s+/g, ' ').trim();
    }

    function isRichTextEmpty(html) {
        return stripHtml(html).length === 0;
    }

    function countWords(text) {
        const matches = String(text || '').match(WORDS_RE);
        return matches ? matches.length : 0;
    }

    function estimateReadMinutes(wordCount) {
        if (!wordCount || wordCount <= 0) return 1;
        return Math.max(1, Math.round(wordCount / 200));
    }

    function normalizeBook(raw, fallbackId) {
        if (!raw || typeof raw !== 'object') return null;
        const title = String(raw.title || '').trim();
        if (!title) return null;
        const rawChapters = Array.isArray(raw.chapters) ? raw.chapters : [];
        const chapters = rawChapters
            .map((chap, idx) => {
                if (!chap || typeof chap !== 'object') return null;
                const chapTitle = String(chap.title || '').trim() || `Chapter ${idx + 1}`;
                const detailedContent = sanitizeHtml(chap.detailedContent || '');
                return { title: chapTitle, detailedContent };
            })
            .filter(Boolean);

        return {
            id: raw.id !== undefined && raw.id !== null && String(raw.id).trim() !== '' ? raw.id : fallbackId,
            title,
            author: String(raw.author || 'KlassKit Editorial').trim(),
            category: String(raw.category || 'Pedagogy').trim(),
            color: BOOK_COLORS[raw.color] ? raw.color : 'blue',
            icon: safeIconName(raw.icon, 'book-open'),
            synopsis: String(raw.synopsis || '').trim(),
            chapters,
        };
    }

    function readJsonStorage(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            if (!raw) return fallback;
            const parsed = JSON.parse(raw);
            return parsed !== null && parsed !== undefined ? parsed : fallback;
        } catch (_) {
            return fallback;
        }
    }

    function writeJsonStorage(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (_) {
            return false;
        }
    }

    function toggleTheme(themeKey) {
        const nextDark = !document.documentElement.classList.contains('dark');
        if (global.KlassKitTheme && typeof global.KlassKitTheme.setDark === 'function') {
            global.KlassKitTheme.setDark(nextDark);
        } else {
            document.documentElement.classList.toggle('dark', nextDark);
        }
        try {
            localStorage.setItem(themeKey || 'theme_library', nextDark ? 'dark' : 'light');
        } catch (_) {}
        return nextDark;
    }

    function refreshIcons(root) {
        if (!global.lucide || typeof global.lucide.createIcons !== 'function') return;
        try {
            if (root && root !== document) {
                global.lucide.createIcons({ root });
            } else {
                global.lucide.createIcons();
            }
        } catch (_) {
            try {
                global.lucide.createIcons();
            } catch (_err) {}
        }
    }

    function showToast(message, type = 'info', options) {
        if (global.KlassKitModalToast && typeof global.KlassKitModalToast.toast === 'function') {
            global.KlassKitModalToast.toast(message, type, options);
            return;
        }
        console.info(`[Library ${type}]`, message);
    }

    function debounce(fn, wait = 150) {
        let timer = null;
        let lastArgs = null;
        let lastThis = null;
        function debounced(...args) {
            lastArgs = args;
            lastThis = this;
            if (timer) clearTimeout(timer);
            timer = setTimeout(() => {
                timer = null;
                const callArgs = lastArgs;
                const callThis = lastThis;
                lastArgs = null;
                lastThis = null;
                fn.apply(callThis, callArgs);
            }, wait);
        }
        debounced.cancel = () => {
            if (timer) {
                clearTimeout(timer);
                timer = null;
            }
            lastArgs = null;
            lastThis = null;
        };
        debounced.flush = () => {
            if (!timer) return;
            clearTimeout(timer);
            timer = null;
            const callArgs = lastArgs;
            const callThis = lastThis;
            lastArgs = null;
            lastThis = null;
            fn.apply(callThis, callArgs);
        };
        return debounced;
    }

    global.KlassKitLibraryUtils = {
        DEFAULT_CATEGORIES,
        BOOK_COLORS,
        ICON_CHOICES,
        escapeHtml,
        safeIconName,
        getBookColor,
        sanitizeHtml,
        stripHtml,
        isRichTextEmpty,
        countWords,
        estimateReadMinutes,
        normalizeBook,
        readJsonStorage,
        writeJsonStorage,
        toggleTheme,
        refreshIcons,
        showToast,
        debounce,
    };
})(window);
