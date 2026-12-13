/* ==========================================================================
   KlassKit Quick / Custom — shared dual-mode UX, Quick input modal (Sets
   Library + Example preset with confirm warning), live Worksheet Control
   Dock, universal Settings button, and Game-view Inline Edit toggle.

   Opt in via data attributes on .game-console:
     data-qc-app="slug"              (required) localStorage key suffix
     data-qc-input="#words-input"    (required) primary <textarea>
     data-qc-input2="#decoy-input"   (optional) secondary <textarea> (e.g. maze-maker)
     data-qc-label2="Decoy Words"    (optional) secondary label
     data-qc-build="#generate-btn"   (required) build button to proxy
     data-qc-title="Roll & Read"     Quick card heading
     data-qc-hint="..."              Quick card sub-heading
     data-qc-label="Words"           textarea label
     data-qc-placeholder="..."       textarea placeholder ("\n" = newline)
     data-qc-cta="Build Board"       CTA text
     data-qc-example="..."           Example preset text (or uses first .preset-btn)
     data-qc-example2="..."          Optional secondary example text
     data-qc-example-title="..."     Optional title applied on example load
     data-qc-print="#print-btn"      dock Print proxy
     data-qc-print2="#print-2page-btn" dock 2-Page proxy (optional)
     data-qc-key="#print-key-btn"    dock Answer Key proxy (optional)
     data-qc-live-key="true"         Key button toggles live preview instead of print

   Exposes window.KlassKitQuickCustom = { mount, get, confirm, isInlineEditing }.
   ========================================================================== */
(function (global) {
    'use strict';
    if (typeof document === 'undefined') return;

    var instances = {};
    var confirmModalEl = null;

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    function $(sel) {
        try { return sel ? document.querySelector(sel) : null; } catch (e) { return null; }
    }

    function refit() {
        setTimeout(function () {
            global.__kkWorksheetView && global.__kkWorksheetView.fit && global.__kkWorksheetView.fit();
        }, 60);
    }

    function icons(root) {
        try { global.lucide && global.lucide.createIcons && global.lucide.createIcons({ root: root }); } catch (e) { /* ignore */ }
    }

    function countLines(text) {
        return String(text || '').split(/[\n,]+/).map(function (s) { return s.trim(); }).filter(Boolean).length;
    }

    // Standardized Confirmation Modal (ref/modal_toast_pattern.md)
    function confirmModal(title, message, confirmText) {
        if (typeof global.showConfirmModal === 'function') {
            return global.showConfirmModal({
                title: title,
                message: message,
                confirmText: confirmText || 'Yes, Replace',
                cancelText: 'Cancel',
                icon: 'alert-triangle',
                iconColor: 'pink'
            });
        }
        return new Promise(function (resolve) {
            if (!confirmModalEl) {
                confirmModalEl = document.createElement('div');
                confirmModalEl.id = 'kk-qc-confirm-modal';
                confirmModalEl.className = 'no-print hidden fixed inset-0 bg-oled/65 backdrop-blur-md z-[550] items-center justify-center p-4';
                confirmModalEl.innerHTML =
                    '<div class="bg-card w-full max-w-sm rounded-[2rem] border-4 border-line shadow-hard animate-pop-in overflow-hidden">' +
                    '  <div class="p-6 text-center">' +
                    '    <div class="w-16 h-16 rounded-2xl bg-pink/15 flex items-center justify-center border-[3px] border-line mx-auto mb-4">' +
                    '      <i data-lucide="alert-triangle" class="w-8 h-8 text-pink-ink"></i>' +
                    '    </div>' +
                    '    <h3 data-kk-cm="title" class="text-xl font-heading font-bold text-ink mb-2"></h3>' +
                    '    <p data-kk-cm="msg" class="text-sm text-ink-muted mb-6"></p>' +
                    '    <div class="flex gap-3">' +
                    '      <button type="button" data-kk-cm="yes" class="flex-1 btn-chunky bg-pink text-on-pink py-3 rounded-2xl font-heading font-bold uppercase tracking-wide"></button>' +
                    '      <button type="button" data-kk-cm="no" class="flex-1 btn-chunky bg-surface-muted text-ink py-3 rounded-2xl font-heading font-bold uppercase tracking-wide">Cancel</button>' +
                    '    </div>' +
                    '  </div>' +
                    '</div>';
                document.body.appendChild(confirmModalEl);
                icons(confirmModalEl);
            }
            confirmModalEl.querySelector('[data-kk-cm="title"]').textContent = title || 'Are you sure?';
            confirmModalEl.querySelector('[data-kk-cm="msg"]').textContent = message || 'This will replace your current content.';
            var yesBtn = confirmModalEl.querySelector('[data-kk-cm="yes"]');
            var noBtn = confirmModalEl.querySelector('[data-kk-cm="no"]');
            yesBtn.textContent = confirmText || 'Yes, Replace';

            confirmModalEl.classList.remove('hidden');
            confirmModalEl.classList.add('flex');

            var done = function (val) {
                confirmModalEl.classList.add('hidden');
                confirmModalEl.classList.remove('flex');
                yesBtn.onclick = null;
                noBtn.onclick = null;
                confirmModalEl.onclick = null;
                resolve(val);
            };
            yesBtn.onclick = function () { done(true); };
            noBtn.onclick = function () { done(false); };
            confirmModalEl.onclick = function (e) { if (e.target === confirmModalEl) done(false); };
        });
    }

    function openAppSetsLibrary() {
        var btn = document.querySelector('#sets-library-slot [data-kk-bar="library"], #sets-library-slot [data-kk-inline-action="library"], #sets-library-slot button');
        if (btn) { btn.click(); return true; }
        return false;
    }

    function openControlPanelVisible() {
        var panel = document.getElementById('controls') || document.getElementById('sidebar');
        if (panel) {
            panel.classList.remove('hidden-panel-mobile', 'hidden-panel-desktop');
        }
    }

    function mount(consoleEl) {
        if (!consoleEl || consoleEl.__kkQc) return consoleEl && consoleEl.__kkQc;
        var d = consoleEl.dataset;
        var slug = d.qcApp;
        var source = $(d.qcInput);
        var source2 = $(d.qcInput2);
        var buildBtn = $(d.qcBuild);
        var main = consoleEl.querySelector('main');
        if (!slug || !source || !main) return null;

        var STORAGE_KEY = 'kk_qc_mode_' + slug;
        var mode = 'quick';
        var liveKeyOn = false;
        var inlineEditOn = false;
        consoleEl.classList.add('kk-has-qc', 'kk-has-dock');

        // ---- Mode pill -----------------------------------------------------
        var pill = document.createElement('div');
        pill.id = 'ws-qc-pill';
        pill.className = 'no-print';
        pill.setAttribute('role', 'group');
        pill.setAttribute('aria-label', 'Quick or Custom mode');
        pill.innerHTML =
            '<button type="button" id="btn-qc-quick" class="ws-qc-btn" data-qc-mode="quick"><i data-lucide="zap"></i><span>Quick</span></button>' +
            '<button type="button" id="btn-qc-custom" class="ws-qc-btn" data-qc-mode="custom"><i data-lucide="sliders-horizontal"></i><span>Custom</span></button>';
        consoleEl.insertBefore(pill, consoleEl.firstChild);

        // ---- Quick panel (punch in & go) ----------------------------------
        var placeholder = (d.qcPlaceholder || '').replace(/\\n/g, '\n');
        var dualHtml = source2
            ? '<div class="kk-qp-dual">' +
              '  <div>' +
              '    <label for="ws-quick-input" class="kk-qp-label">' + esc(d.qcLabel || 'Path Words') +
              '      <span id="ws-quick-count" class="kk-qp-count">0 items</span></label>' +
              '    <textarea id="ws-quick-input" spellcheck="false" rows="6" class="kk-qp-input custom-scrollbar mt-1.5"></textarea>' +
              '  </div>' +
              '  <div>' +
              '    <label for="ws-quick-input2" class="kk-qp-label">' + esc(d.qcLabel2 || 'Decoy Words') +
              '      <span id="ws-quick-count2" class="kk-qp-count">0 items</span></label>' +
              '    <textarea id="ws-quick-input2" spellcheck="false" rows="6" class="kk-qp-input custom-scrollbar mt-1.5"></textarea>' +
              '  </div>' +
              '</div>'
            : '<label for="ws-quick-input" class="kk-qp-label">' + esc(d.qcLabel || 'Content') +
              '  <span id="ws-quick-count" class="kk-qp-count">0 items</span></label>' +
              '<textarea id="ws-quick-input" spellcheck="false" rows="7" class="kk-qp-input custom-scrollbar"></textarea>';

        var hasSetsSlot = Boolean(document.getElementById('sets-library-slot'));
        var panel = document.createElement('div');
        panel.id = 'ws-quick-panel';
        panel.className = 'no-print';
        panel.innerHTML =
            '<div class="kk-qp-wrap">' +
            '  <div class="kk-qp-head">' +
            '    <h2 class="kk-qp-title">' + esc(d.qcTitle || 'Quick Setup') + '</h2>' +
            '    <p class="kk-qp-hint">' + esc(d.qcHint || 'Type or paste your content, then build!') + '</p>' +
            '  </div>' +
            '  <div class="kk-qp-card">' +
            '    <div class="kk-qp-bar">' +
            '      <div id="ws-quick-tabs-slot"></div>' +
            '      <div class="kk-qp-actions">' +
            (hasSetsSlot ? '<button type="button" id="ws-quick-library-btn" class="kk-qp-action-btn" title="Open Saved Sets Library"><i data-lucide="folder-open" class="w-3.5 h-3.5 text-blue-ink"></i><span>Sets Library</span></button>' : '') +
            '        <button type="button" id="ws-quick-example-btn" class="kk-qp-action-btn" title="Load an example set"><i data-lucide="sparkles" class="w-3.5 h-3.5 text-orange-ink"></i><span>Example</span></button>' +
            '      </div>' +
            '    </div>' +
            '    <div id="ws-quick-body">' + dualHtml + '</div>' +
            '    <div id="ws-quick-extra"></div>' +
            '  </div>' +
            '  <button type="button" id="ws-quick-build-btn" class="btn-chunky kk-qp-cta" title="Build (Ctrl+Enter)">' +
            '    <i data-lucide="sparkles" class="w-5 h-5"></i> <span>' + esc(d.qcCta || 'Build') + '</span></button>' +
            '</div>';
        main.appendChild(panel);
        var qInput = panel.querySelector('#ws-quick-input');
        var qCount = panel.querySelector('#ws-quick-count');
        var qInput2 = panel.querySelector('#ws-quick-input2');
        var qCount2 = panel.querySelector('#ws-quick-count2');
        qInput.placeholder = placeholder || source.placeholder || '';
        if (qInput2 && source2) qInput2.placeholder = source2.placeholder || '';

        // ---- Worksheet dock -----------------------------------------------
        var sheet = document.getElementById('worksheet-view');
        var printBtn = $(d.qcPrint);
        var print2Btn = $(d.qcPrint2);
        var keyBtn = $(d.qcKey);
        var useLiveKey = d.qcLiveKey === 'true';
        var dock = null;
        if (sheet && !document.getElementById('ws-sheet-dock')) {
            dock = document.createElement('div');
            dock.id = 'ws-sheet-dock';
            dock.className = 'no-print';
            dock.setAttribute('role', 'toolbar');
            dock.setAttribute('aria-label', 'Worksheet controls');
            var html = '<button type="button" id="ws-dock-edit-quick" class="ws-dock-btn hidden" title="Edit Quick content">' +
                '<i data-lucide="pencil" class="w-3.5 h-3.5"></i><span>Edit</span></button>';
            html += '<button type="button" id="ws-dock-custom" class="ws-dock-btn" title="Open Custom settings &amp; control panel">' +
                '<i data-lucide="sliders-horizontal" class="w-3.5 h-3.5"></i><span>Settings</span></button>';
            if (print2Btn) {
                html += '<div class="ws-dock-sep"></div><button type="button" id="ws-dock-2page" class="ws-dock-btn" title="Print on 2 pages">' +
                    '<i data-lucide="files" class="w-3.5 h-3.5"></i><span>2-Page</span></button>';
            }
            if (keyBtn) {
                html += '<button type="button" id="ws-dock-key" class="ws-dock-btn ws-dock-key-btn" aria-pressed="false" title="' + (useLiveKey ? 'Toggle Answer Key Preview' : 'Print Teacher Answer Key') + '">' +
                    '<i data-lucide="key-round" class="w-3.5 h-3.5"></i><span>Key</span></button>';
            }
            if (printBtn) {
                html += '<div class="ws-dock-sep"></div><button type="button" id="ws-dock-print" class="btn-chunky bg-blue text-on-blue px-3.5 py-1.5 rounded-xl text-xs flex items-center gap-1.5">' +
                    '<i data-lucide="printer" class="w-3.5 h-3.5"></i><span>Print</span></button>';
            }
            dock.innerHTML = html;
            sheet.appendChild(dock);
        }

        // ---- Game toolbar: Settings + Inline Edit buttons -----------------
        var toggleBtn = document.getElementById('toggle-sidebar-btn');
        var gameAnchor = document.getElementById('sound-toggle')
            || document.getElementById('answer-toggle-btn')
            || document.getElementById('reset-board-btn')
            || document.getElementById('reroll-btn')
            || document.getElementById('give-up-btn')
            || document.getElementById('solution-btn');
        var toolbarParent = (gameAnchor && !gameAnchor.closest('#kk-ws-toolbar') && gameAnchor.parentElement)
            || (toggleBtn && !toggleBtn.closest('#kk-ws-toolbar') && toggleBtn.parentElement)
            || main.querySelector('.game-chrome.absolute, .game-chrome > .absolute');
        var gameSettingsBtn = null;
        var inlineEditBtn = null;
        if (toolbarParent) {
            if (!document.getElementById('ws-game-settings-btn')) {
                gameSettingsBtn = document.createElement('button');
                gameSettingsBtn.type = 'button';
                gameSettingsBtn.id = 'ws-game-settings-btn';
                gameSettingsBtn.className = 'px-3 py-2 bg-card border-2 border-line rounded-xl shadow-hard-sm hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue text-ink text-xs font-heading font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition-all';
                gameSettingsBtn.title = 'Open Custom Settings & Control Panel';
                gameSettingsBtn.innerHTML = '<i data-lucide="sliders-horizontal" class="w-4 h-4 text-blue-ink"></i><span class="hidden sm:inline">Settings</span>';
                toolbarParent.appendChild(gameSettingsBtn);
                icons(gameSettingsBtn);
            }
            if (!document.getElementById('ws-inline-edit-btn')) {
                inlineEditBtn = document.createElement('button');
                inlineEditBtn.type = 'button';
                inlineEditBtn.id = 'ws-inline-edit-btn';
                inlineEditBtn.setAttribute('aria-pressed', 'false');
                inlineEditBtn.className = 'px-3 py-2 bg-card border-2 border-line rounded-xl shadow-hard-sm hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue text-ink text-xs font-heading font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition-all';
                inlineEditBtn.title = 'Edit Directly on Board';
                inlineEditBtn.innerHTML = '<i data-lucide="pen-line" class="w-4 h-4 text-orange-ink"></i><span class="hidden sm:inline">Edit Board</span>';
                toolbarParent.appendChild(inlineEditBtn);
                icons(inlineEditBtn);
            }
        }

        // ---- Behaviour ------------------------------------------------------
        function updateCount() {
            var n = countLines(qInput.value);
            qCount.textContent = n + (n === 1 ? ' item' : ' items');
            if (qInput2 && qCount2) {
                var n2 = countLines(qInput2.value);
                qCount2.textContent = n2 + (n2 === 1 ? ' item' : ' items');
            }
        }

        function pushToSource() {
            if (source.value !== qInput.value) {
                source.value = qInput.value;
                source.dispatchEvent(new Event('input', { bubbles: true }));
            }
            if (qInput2 && source2 && source2.value !== qInput2.value) {
                source2.value = qInput2.value;
                source2.dispatchEvent(new Event('input', { bubbles: true }));
            }
        }

        function pullFromSource() {
            qInput.value = source.value;
            if (qInput2 && source2) qInput2.value = source2.value;
            updateCount();
        }

        function setEditing(on) {
            consoleEl.classList.toggle('kk-quick-editing', Boolean(on));
            if (!on) refit();
        }

        function setMode(next, persist) {
            mode = next === 'custom' ? 'custom' : 'quick';
            consoleEl.classList.toggle('kk-qc-quick', mode === 'quick');
            consoleEl.classList.toggle('kk-qc-custom', mode === 'custom');
            pill.querySelectorAll('[data-qc-mode]').forEach(function (b) {
                var on = b.getAttribute('data-qc-mode') === mode;
                b.classList.toggle('active', on);
                b.setAttribute('aria-pressed', on ? 'true' : 'false');
            });
            if (mode === 'custom') {
                if (qInput.value.trim() || (qInput2 && qInput2.value.trim())) pushToSource();
                setEditing(false);
            } else {
                pullFromSource();
                setEditing(true);
            }
            if (persist !== false) {
                try { localStorage.setItem(STORAGE_KEY, mode); } catch (e) { /* ignore */ }
            }
            refit();
        }

        function openCustomSettings() {
            setMode('custom', true);
            openControlPanelVisible();
            refit();
        }

        function openEditor() {
            pullFromSource();
            setEditing(true);
            setTimeout(function () { qInput.focus(); }, 40);
        }

        function build() {
            pushToSource();
            if (buildBtn && !buildBtn.disabled) buildBtn.click();
            setEditing(false);
        }

        async function loadExample() {
            var hasExisting = Boolean(qInput.value.trim() || (qInput2 && qInput2.value.trim()));
            if (hasExisting) {
                var ok = await confirmModal('Load Example?', 'Loading an example will replace your current items. Continue?', 'Load Example');
                if (!ok) return;
            }
            var ex = (d.qcExample || '').replace(/\\n/g, '\n');
            var ex2 = (d.qcExample2 || '').replace(/\\n/g, '\n');
            if (ex) {
                qInput.value = ex;
                if (qInput2 && ex2) qInput2.value = ex2;
                pushToSource();
                updateCount();
                if (d.qcExampleTitle) {
                    var t = document.getElementById('custom-title');
                    if (t) { t.value = d.qcExampleTitle; t.dispatchEvent(new Event('input', { bubbles: true })); }
                }
                consoleEl.dispatchEvent(new CustomEvent('kk-example-loaded', { bubbles: true }));
                return;
            }
            var presetBtn = document.querySelector('#controls .preset-btn, #sidebar .preset-btn');
            if (presetBtn) {
                presetBtn.click();
                setTimeout(function () {
                    pullFromSource();
                    consoleEl.dispatchEvent(new CustomEvent('kk-example-loaded', { bubbles: true }));
                }, 40);
            }
        }

        function proxy(btn) {
            return function () {
                if (!btn) return;
                if (btn.disabled) {
                    if (typeof global.showToast === 'function') global.showToast('Build first before printing!', 'warning');
                    return;
                }
                btn.click();
            };
        }

        pill.addEventListener('click', function (e) {
            var b = e.target.closest('[data-qc-mode]');
            if (b) setMode(b.getAttribute('data-qc-mode'));
        });
        qInput.addEventListener('input', function () { pushToSource(); updateCount(); });
        source.addEventListener('input', function () { if (document.activeElement !== qInput) pullFromSource(); });
        if (qInput2 && source2) {
            qInput2.addEventListener('input', function () { pushToSource(); updateCount(); });
            source2.addEventListener('input', function () { if (document.activeElement !== qInput2) pullFromSource(); });
        }
        qInput.addEventListener('keydown', function (e) {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); build(); }
        });
        panel.querySelector('#ws-quick-build-btn').addEventListener('click', build);
        panel.querySelector('#ws-quick-example-btn').addEventListener('click', loadExample);
        var libBtn = panel.querySelector('#ws-quick-library-btn');
        if (libBtn) libBtn.addEventListener('click', openAppSetsLibrary);

        var quickEditTop = document.getElementById('ws-quick-edit-btn');
        if (quickEditTop) quickEditTop.addEventListener('click', openEditor);
        if (gameSettingsBtn) gameSettingsBtn.addEventListener('click', openCustomSettings);
        if (inlineEditBtn) {
            inlineEditBtn.addEventListener('click', function () {
                inlineEditOn = !inlineEditOn;
                inlineEditBtn.classList.toggle('is-active', inlineEditOn);
                inlineEditBtn.setAttribute('aria-pressed', inlineEditOn ? 'true' : 'false');
                consoleEl.classList.toggle('kk-inline-editing', inlineEditOn);
                consoleEl.dispatchEvent(new CustomEvent('kk-inline-edit-change', { detail: { active: inlineEditOn }, bubbles: true }));
            });
        }

        if (dock) {
            var edit = dock.querySelector('#ws-dock-edit-quick');
            if (edit) edit.addEventListener('click', openEditor);
            var custom = dock.querySelector('#ws-dock-custom');
            if (custom) custom.addEventListener('click', openCustomSettings);
            var p = dock.querySelector('#ws-dock-print');
            if (p) {
                p.addEventListener('click', function () {
                    if (useLiveKey && typeof global.__kkPrintWorksheet === 'function') {
                        global.__kkPrintWorksheet(liveKeyOn);
                    } else {
                        proxy(printBtn)();
                    }
                });
            }
            var p2 = dock.querySelector('#ws-dock-2page'); if (p2) p2.addEventListener('click', proxy(print2Btn));
            var k = dock.querySelector('#ws-dock-key');
            if (k) {
                if (useLiveKey) {
                    k.addEventListener('click', function () {
                        liveKeyOn = !liveKeyOn;
                        k.classList.toggle('is-active', liveKeyOn);
                        k.setAttribute('aria-pressed', liveKeyOn ? 'true' : 'false');
                        if (typeof global.__kkToggleWorksheetKey === 'function') global.__kkToggleWorksheetKey(liveKeyOn);
                        refit();
                    });
                } else {
                    k.addEventListener('click', proxy(keyBtn));
                }
            }
        }

        icons(pill); icons(panel); if (dock) icons(dock);

        var saved = null;
        try { saved = localStorage.getItem(STORAGE_KEY); } catch (e) { /* ignore */ }
        setMode(saved === 'custom' ? 'custom' : 'quick', false);

        qInput.addEventListener('focus', function () { if (!qInput.value.trim()) pullFromSource(); });
        setTimeout(function () {
            if (!qInput.value.trim() && source.value.trim()) {
                pullFromSource();
            }
        }, 500);

        var api = {
            setMode: setMode,
            getMode: function () { return mode; },
            openEditor: openEditor,
            openCustomSettings: openCustomSettings,
            build: build,
            sync: pullFromSource,
            setEditing: setEditing,
            isInlineEditing: function () { return inlineEditOn; },
            confirm: confirmModal,
            destroy: function () {
                pill.remove(); panel.remove(); if (dock) dock.remove();
                if (gameSettingsBtn) gameSettingsBtn.remove();
                if (inlineEditBtn) inlineEditBtn.remove();
                consoleEl.classList.remove('kk-has-qc', 'kk-has-dock', 'kk-qc-quick', 'kk-qc-custom', 'kk-quick-editing', 'kk-inline-editing');
                delete consoleEl.__kkQc; delete instances[slug];
            }
        };
        consoleEl.__kkQc = api;
        instances[slug] = api;
        return api;
    }

    function autoMount() {
        if (new URLSearchParams(location.search).has('player')) return;
        Array.prototype.forEach.call(document.querySelectorAll('.game-console[data-qc-app]'), mount);
    }

    global.KlassKitQuickCustom = {
        mount: mount,
        get: function (slug) { return instances[slug] || null; },
        confirm: confirmModal,
        isInlineEditing: function (slug) {
            if (slug && instances[slug]) return instances[slug].isInlineEditing();
            return Boolean(document.querySelector('.game-console.kk-inline-editing'));
        }
    };

    if (document.readyState === 'complete') autoMount();
    else global.addEventListener('load', autoMount);
})(typeof window !== 'undefined' ? window : globalThis);
