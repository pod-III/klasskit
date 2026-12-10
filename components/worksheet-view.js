/* ==========================================================================
   KlassKit Worksheet View — shared Worksheet/Game view switch for printables.
   Expects markup inside <main class="...">:
     <div id="view-switch" data-app="slug"> ... [data-view="worksheet|game"] ... </div>
     <div id="worksheet-view" class="kk-sheet-screen">   <!-- gets data-orient -->
       <div id="sheet-viewport"><div id="sheet-scaled"></div></div>
     </div>
   The real #print-area node is moved into #sheet-scaled while in Worksheet
   mode and restored as a direct <body> child for window.print().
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

    // Everything else directly inside <main> is interactive "game" chrome.
    Array.prototype.forEach.call(main.children, function (el) {
        if (el.id === 'worksheet-view' || el.id === 'view-switch') return;
        el.classList.add('game-chrome');
    });

    function currentMode() {
        return main.classList.contains('kk-worksheet-mode') ? 'worksheet' : 'game';
    }

    function syncOrient() {
        sheet.setAttribute('data-orient', document.documentElement.getAttribute('data-orient') || 'portrait');
    }

    function fitSheet() {
        if (currentMode() !== 'worksheet') return;
        if (printArea.parentElement !== host) host.appendChild(printArea);
        var w = printArea.offsetWidth || 794;
        var h = printArea.offsetHeight || 1123;
        var pad = 28;
        var s = Math.min((viewport.clientWidth - pad) / w, (viewport.clientHeight - pad) / h, 1.25);
        if (!isFinite(s) || s <= 0) s = 0.5;
        host.style.width = w + 'px';
        host.style.height = h + 'px';
        host.style.transform = 'scale(' + s + ')';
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
            requestAnimationFrame(fitSheet);
        } else {
            document.body.appendChild(printArea);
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
        // Student View always shows the interactive board, never the worksheet.
        viewSwitch.style.display = 'none';
        sheet.style.display = 'none';
        applyMode('game', false);
        return;
    }

    var saved = null;
    try { saved = localStorage.getItem(STORAGE_KEY); } catch (e) { /* ignore */ }
    applyMode(saved === 'game' ? 'game' : 'worksheet', false);

    window.addEventListener('resize', fitSheet);
    window.addEventListener('orientationchange', function () { setTimeout(fitSheet, 120); });

    if (window.MutationObserver) {
        var fitQueued = false;
        var scheduleFit = function () {
            if (fitQueued) return;
            fitQueued = true;
            requestAnimationFrame(function () {
                fitQueued = false;
                fitSheet();
            });
        };
        var mo = new MutationObserver(scheduleFit);
        mo.observe(printArea, { childList: true, subtree: true, attributes: true });
        var orientMo = new MutationObserver(function () { syncOrient(); scheduleFit(); });
        orientMo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-orient'] });
    }

    // #print-area must be a direct <body> child when the print stylesheet runs.
    window.addEventListener('beforeprint', function () {
        if (printArea.parentElement !== document.body) document.body.appendChild(printArea);
    });
    window.addEventListener('afterprint', function () {
        if (currentMode() === 'worksheet') host.appendChild(printArea);
        fitSheet();
    });
})();
