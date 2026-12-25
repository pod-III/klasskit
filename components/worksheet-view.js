/* ==========================================================================
   KlassKit Worksheet View — shared Worksheet/Game view switch for printables.
   Expects markup inside <main class="...">:
     <div id="view-switch" data-app="slug"> ... [data-view="worksheet|game"] ... </div>
     <div id="worksheet-view" class="kk-sheet-screen">   <!-- gets data-orient -->
       <div id="sheet-viewport"><div id="sheet-scaled"></div></div>
     </div>
   The real #print-area node is moved into #sheet-scaled while in Worksheet
   mode and restored as a direct <body> child for window.print().
   Apps may call window.__kkWorksheetView.fit() after regenerating content.
   ========================================================================== */
(function () {
    'use strict';

    var main = document.querySelector('.game-console main') || document.querySelector('main');
    var printArea = document.getElementById('print-area');
    var sheet = document.getElementById('worksheet-view');
    var viewport = document.getElementById('sheet-viewport');
    var host = document.getElementById('sheet-scaled');
    var viewSwitch = document.getElementById('view-switch');
    if (!main || !printArea || !sheet || !viewport || !host || !viewSwitch) return;

    var slug = viewSwitch.getAttribute('data-app') || 'printable';
    var STORAGE_KEY = 'kk_sheet_view_' + slug;
    var PAD = 28;
    var MIN_SCALE = 0.15;
    var MAX_SCALE = 1.25;

    // Everything else directly inside <main> is interactive "game" chrome.
    Array.prototype.forEach.call(main.children, function (el) {
        if (el.id === 'worksheet-view' || el.id === 'view-switch' || el.id === 'kk-ws-toolbar' || el.id === 'ws-qc-pill') return;
        el.classList.add('game-chrome');
    });

    // Buttons that must stay reachable in Worksheet mode: the control-panel
    // toggle and the dark/light theme toggle. They live in different places
    // across apps (floating toolbar inside <main>, or the sidebar header), so
    // they are matched by id/attribute and moved into #kk-ws-toolbar while in
    // Worksheet mode, then restored on switch back to Game mode.
    var PANEL_SELECTOR = '#toggle-sidebar-btn, button[title*="Setup Panel" i], button[aria-label*="toggle setup" i]';
    var THEME_SELECTOR = '#theme-toggle, #theme-btn, button[title*="Dark Mode" i], button[aria-label*="dark mode" i]';
    var rescued = [];
    var toolbar = null;

    function findChromeButtons() {
        var out = [];
        [PANEL_SELECTOR, THEME_SELECTOR].forEach(function (sel) {
            Array.prototype.forEach.call(document.querySelectorAll(sel), function (btn) {
                if (btn.closest('#print-area, #view-switch, #worksheet-view, #kk-ws-toolbar')) return;
                if (out.indexOf(btn) === -1) out.push(btn);
            });
        });
        return out;
    }

    function rescueChrome() {
        if (!toolbar) {
            toolbar = document.createElement('div');
            toolbar.id = 'kk-ws-toolbar';
            main.appendChild(toolbar);
        }
        findChromeButtons().forEach(function (btn) {
            rescued.push({ el: btn, parent: btn.parentNode, next: btn.nextSibling });
            toolbar.appendChild(btn);
        });
    }

    function restoreChrome() {
        // Reverse order: if two rescued buttons were adjacent siblings, the
        // later one's recorded nextSibling must be back in place before the
        // earlier one is reinserted before it.
        rescued.slice().reverse().forEach(function (r) {
            if (r.next && r.next.parentNode === r.parent) r.parent.insertBefore(r.el, r.next);
            else if (r.parent) r.parent.appendChild(r.el);
        });
        rescued = [];
        if (toolbar && toolbar.parentNode) toolbar.parentNode.removeChild(toolbar);
        toolbar = null;
    }

    var fitQueued = false;
    var gameFitQueued = false;
    var printing = false;

    function currentMode() {
        return main.classList.contains('kk-worksheet-mode') ? 'worksheet' : 'game';
    }

    function syncOrient() {
        sheet.setAttribute('data-orient', document.documentElement.getAttribute('data-orient') || 'portrait');
    }

    function viewportPadding() {
        // #sheet-viewport has CSS padding that keeps the sheet clear of the
        // floating chrome; clientWidth/clientHeight include it, so subtract.
        var padX = 24, padY = 84;
        try {
            var cs = window.getComputedStyle(viewport);
            padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) || padX;
            padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) || padY;
        } catch (e) { /* ignore */ }
        return { x: padX, y: padY };
    }

    function fitSheet() {
        if (printing || currentMode() !== 'worksheet') return;
        if (printArea.parentElement !== host) host.appendChild(printArea);
        var w = printArea.offsetWidth || 794;
        var h = printArea.offsetHeight || 1123;
        var pad = viewportPadding();
        var s = Math.min(
            (viewport.clientWidth - pad.x - PAD) / w,
            (viewport.clientHeight - pad.y - PAD) / h,
            MAX_SCALE
        );
        if (!isFinite(s) || s <= 0) s = MIN_SCALE;
        s = Math.max(s, MIN_SCALE);
        host.style.width = w + 'px';
        host.style.height = h + 'px';
        host.style.transform = 'scale(' + s + ')';
    }

    function scheduleFit() {
        if (fitQueued || printing) return;
        fitQueued = true;
        requestAnimationFrame(function () {
            fitQueued = false;
            fitSheet();
        });
    }

    function scheduleGameFit() {
        if (gameFitQueued || printing) return;
        gameFitQueued = true;
        requestAnimationFrame(function () {
            gameFitQueued = false;
            if (currentMode() !== 'game') return;
            try {
                window.dispatchEvent(new Event('resize'));
                main.dispatchEvent(new CustomEvent('kk:viewchange', { bubbles: true, detail: { mode: 'game' } }));
            } catch (e) { /* ignore */ }
        });
    }

    function applyMode(mode, persist) {
        var ws = mode === 'worksheet';
        main.classList.toggle('kk-worksheet-mode', ws);
        Array.prototype.forEach.call(viewSwitch.querySelectorAll('[data-view]'), function (btn) {
            var on = btn.getAttribute('data-view') === mode;
            btn.classList.toggle('is-active', on);
            btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        syncOrient();
        if (ws) {
            host.appendChild(printArea);
            rescueChrome();
            scheduleFit();
        } else {
            restoreChrome();
            document.body.appendChild(printArea);
            scheduleGameFit();
        }
        if (persist) {
            try { localStorage.setItem(STORAGE_KEY, mode); } catch (e) { /* ignore */ }
        }
    }

    Array.prototype.forEach.call(viewSwitch.querySelectorAll('[data-view]'), function (btn) {
        btn.addEventListener('click', function () {
            applyMode(btn.getAttribute('data-view'), true);
        });
    });

    var isPlayer = typeof location !== 'undefined' && new URLSearchParams(location.search).has('player');
    if (isPlayer) {
        // Broadcast window always shows the interactive board, never the worksheet.
        viewSwitch.style.display = 'none';
        sheet.style.display = 'none';
        applyMode('game', false);
        return;
    }

    var saved = null;
    try { saved = localStorage.getItem(STORAGE_KEY); } catch (e) { /* ignore */ }
    applyMode(saved === 'game' ? 'game' : 'worksheet', false);

    // Refits on viewport resize. ResizeObserver covers container-driven size
    // changes (sidebar toggles, panel collapse) that window.resize misses.
    if (window.ResizeObserver) {
        var ro = new ResizeObserver(scheduleFit);
        ro.observe(viewport);
    } else {
        window.addEventListener('resize', scheduleFit);
    }
    window.addEventListener('orientationchange', function () { setTimeout(scheduleFit, 120); });

    // Fonts/images can change sheet dimensions after first paint.
    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(scheduleFit);
    }
    window.addEventListener('load', scheduleFit);

    // Content inside #print-area changing (regeneration, settings) refits.
    if (window.MutationObserver) {
        var mo = new MutationObserver(scheduleFit);
        mo.observe(printArea, { childList: true, subtree: true, attributes: true });
        var orientMo = new MutationObserver(function () { syncOrient(); scheduleFit(); });
        orientMo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-orient'] });
    }

    // #print-area must be a direct <body> child when the print stylesheet runs.
    window.addEventListener('beforeprint', function () {
        printing = true;
        if (printArea.parentElement !== document.body) document.body.appendChild(printArea);
    });
    window.addEventListener('afterprint', function () {
        printing = false;
        if (currentMode() === 'worksheet') host.appendChild(printArea);
        scheduleFit();
    });

    // Public hook for apps that rebuild sheet content programmatically.
    window.__kkWorksheetView = {
        fit: scheduleFit,
        mode: currentMode,
        setMode: function (mode) { applyMode(mode, true); }
    };
})();
