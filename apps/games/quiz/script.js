        let PRESETS = {};

        const Q_TYPES = [
            { key: 'mc', label: 'Multiple Choice', icon: 'list' },
            { key: 'tf', label: 'True / False', icon: 'toggle-left' },
            { key: 'text', label: 'Type Answer', icon: 'keyboard' },
            { key: 'fill', label: 'Fill the Blank', icon: 'text-cursor-input' },
            { key: 'order', label: 'Put in Order', icon: 'arrow-down-up' },
        ];
        function getQType(q) { return q.type || 'mc'; }
        function migrateQuestions(questions) {
            for (const q of questions) {
                if (!q.type) {
                    q.type = (q.q && q.q.includes('___')) ? 'fill' : 'mc';
                }
            }
            return questions;
        }
        function makeDefaultQuestion(type) {
            switch (type) {
                case 'tf': return { type: 'tf', q: '', a: 0, e: '' };
                case 'text': return { type: 'text', q: '', answers: [''], e: '' };
                case 'fill': return { type: 'fill', q: '', o: ['', '', '', ''], a: 0, e: '' };
                case 'order': return { type: 'order', q: '', items: ['', ''], e: '' };
                default: return { type: 'mc', q: '', o: ['', '', '', ''], a: 0, e: '' };
            }
        }

        const OPTION_SHAPES = ['triangle', 'diamond', 'circle', 'square'];
        const OPTION_COLORS = ['bg-pink', 'bg-orange', 'bg-blue', 'bg-green'];

        let currentQuizName = 'New Classroom Battle';
        let setsLib = null;
        let isHydrating = false;
        let isAnswering = false;
        let currentQuestions = [];
        let playQuestions = []; // Filtered questions for active quiz session
        let currentStep = 0;
        let score = 0;
        let isSetupMode = false;
        let playerScreenState = 'landing'; // 'landing' | 'quiz' | 'result'
        let playerOutcome = null;
        const BROADCAST_CHANNEL = 'quiz-maker-sync';
        const IS_PLAYER_WINDOW = new URLSearchParams(location.search).has('player');
        const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(BROADCAST_CHANNEL) : null;
        let broadcastRafId = null;

        function initTheme() {
            const rawSaved = localStorage.getItem('theme_hub');
            let saved = rawSaved;
            try { saved = rawSaved ? JSON.parse(rawSaved) : null; } catch (_) {}
            if (saved === 'dark' || (saved !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
                document.documentElement.classList.add('dark');
            }
            updateThemeUI();
        }

        function toggleTheme() {
            const isDark = document.documentElement.classList.toggle('dark');
            localStorage.setItem('theme_hub', JSON.stringify(isDark ? 'dark' : 'light'));
            updateThemeUI();
            broadcastQuizState();
        }

        function updateThemeUI() {
            const isDark = document.documentElement.classList.contains('dark');
            const icon = document.getElementById('theme-icon');
            if (icon) {
                icon.outerHTML = `<i data-lucide="${isDark ? 'sun' : 'moon'}" id="theme-icon" class="w-3.5 h-3.5"></i>`;
                lucide.createIcons();
            }
        }

        function toggleMode(target) {
            isSetupMode = target === 'setup' ? true : (target === 'play' ? false : !isSetupMode);
            const setup = document.getElementById('setup-mode');
            const play = document.getElementById('play-mode');
            const toggleBtn = document.getElementById('setup-toggle');
            const header = document.getElementById('main-header');
            const icon = toggleBtn?.querySelector('[data-lucide], svg');

            if (isSetupMode) {
                setup.classList.remove('hidden');
                setup.classList.add('grid');
                play.classList.add('hidden');
                toggleBtn.querySelector('span').textContent = 'PLAY';
                if (icon) icon.outerHTML = '<i data-lucide="play" class="w-3.5 h-3.5"></i>';
                header.classList.add('setup-header');
                if (setsLib) setsLib.renderBar();
                updateLandingHeader();
                renderEditor();
            } else {
                setup.classList.add('hidden');
                setup.classList.remove('grid');
                play.classList.remove('hidden');
                toggleBtn.querySelector('span').textContent = 'SETUP';
                if (icon) icon.outerHTML = '<i data-lucide="settings" class="w-3.5 h-3.5"></i>';
                header.classList.remove('setup-header');
                resetQuizState();
            }
            lucide.createIcons();
            broadcastQuizState();
        }

        function updateCollectionName(name) {
            currentQuizName = name;
            saveData();
        }

        function updateLandingHeader() {
            const nameInput = document.getElementById('quiz-name-input');
            if (nameInput && document.activeElement !== nameInput) nameInput.value = currentQuizName || '';
            const landingTitle = document.getElementById('landing-title');
            const landingDesc = document.getElementById('landing-desc');
            const startBtn = document.getElementById('start-btn');
            const cnt = currentQuestions.filter(q => isQuestionValid(q)).length;
            if (landingTitle) landingTitle.textContent = (currentQuizName && currentQuizName.trim()) ? currentQuizName.trim().toUpperCase() : (cnt > 0 ? 'CLASSROOM BATTLE' : 'READY');
            if (landingDesc) {
                landingDesc.textContent = cnt > 0
                    ? `${cnt} question${cnt !== 1 ? 's' : ''} ready for battle. Are you?`
                    : 'Add questions in SETUP or load a saved quiz to begin.';
            }
            if (startBtn) startBtn.disabled = cnt === 0;
            broadcastQuizState();
        }

        function addQuestion(type = 'mc') {
            currentQuestions.push(makeDefaultQuestion(type));
            saveData();
            renderEditor();
            setTimeout(() => { const editor = document.getElementById('questions-editor'); editor.scrollTop = editor.scrollHeight; }, 50);
        }

        function removeQuestion(idx) {
            if (currentQuestions.length <= 1) return;
            currentQuestions.splice(idx, 1);
            saveData();
            renderEditor();
        }

        function duplicateQuestion(idx) {
            const q = currentQuestions[idx];
            const copy = JSON.parse(JSON.stringify(q));
            currentQuestions.splice(idx + 1, 0, copy);
            saveData();
            renderEditor();
        }

        function changeQuestionType(idx, newType) {
            const old = currentQuestions[idx];
            const fresh = makeDefaultQuestion(newType);
            fresh.q = old.q || '';
            fresh.e = old.e || '';
            currentQuestions[idx] = fresh;
            saveData();
            renderEditor();
        }

        function addAcceptedAnswer(idx) {
            const q = currentQuestions[idx];
            if (!q.answers) q.answers = [];
            q.answers.push('');
            saveData();
            renderEditor();
        }

        function removeAcceptedAnswer(idx, aIdx) {
            const q = currentQuestions[idx];
            if (q.answers.length <= 1) return;
            q.answers.splice(aIdx, 1);
            saveData();
            renderEditor();
        }

        function updateAcceptedAnswer(idx, aIdx, val) {
            currentQuestions[idx].answers[aIdx] = val;
            saveData();
        }

        function addOrderItem(idx) {
            const q = currentQuestions[idx];
            if (!q.items) q.items = [];
            q.items.push('');
            saveData();
            renderEditor();
        }

        function removeOrderItem(idx, iIdx) {
            const q = currentQuestions[idx];
            if (q.items.length <= 2) return;
            q.items.splice(iIdx, 1);
            saveData();
            renderEditor();
        }

        function updateOrderItem(idx, iIdx, val) {
            currentQuestions[idx].items[iIdx] = val;
            saveData();
        }

        function editorBodyHTML(q, idx) {
            const type = getQType(q);
            const optionColors = ['text-pink', 'text-orange', 'text-blue', 'text-green'];
            const optionLetters = ['A', 'B', 'C', 'D'];

            switch (type) {
                case 'tf':
                    return `<div class="flex gap-3 px-5 pb-2">
                        <label class="answer-strip flex-1 ${q.a === 0 ? 'is-correct' : ''} cursor-pointer justify-center">
                            <input type="radio" name="correct-${idx}" ${q.a === 0 ? 'checked' : ''} onchange="updateQuestion(${idx},'a',0); renderEditor();" class="w-4 h-4 accent-green cursor-pointer shrink-0">
                            <span class="text-sm font-black text-green">TRUE</span>
                        </label>
                        <label class="answer-strip flex-1 ${q.a === 1 ? 'is-correct' : ''} cursor-pointer justify-center">
                            <input type="radio" name="correct-${idx}" ${q.a === 1 ? 'checked' : ''} onchange="updateQuestion(${idx},'a',1); renderEditor();" class="w-4 h-4 accent-green cursor-pointer shrink-0">
                            <span class="text-sm font-black text-pink">FALSE</span>
                        </label>
                    </div>`;

                case 'text':
                    const answers = q.answers || [''];
                    return `<div class="px-5 pb-2">
                        <p class="text-[9px] font-black text-green uppercase tracking-[0.2em] mb-2">Accepted Answers</p>
                        <div class="space-y-2">
                            ${answers.map((a, aIdx) => `<div class="flex items-center gap-2">
                                <span class="text-xs font-black text-green shrink-0">${aIdx + 1}.</span>
                                <input type="text" value="${a}" oninput="updateAcceptedAnswer(${idx},${aIdx},this.value)"
                                    placeholder="Accepted answer…"
                                    class="flex-1 bg-white dark:bg-slate-900 border-2 border-green/30 dark:border-green/20 rounded-lg px-3 py-1.5 font-bold text-sm text-dark dark:text-slate-200 focus:outline-none focus:border-green transition-colors">
                                ${answers.length > 1 ? `<button onclick="removeAcceptedAnswer(${idx},${aIdx})" class="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:text-pink shrink-0"><i data-lucide="x" class="w-3.5 h-3.5"></i></button>` : ''}
                            </div>`).join('')}
                        </div>
                        <button onclick="addAcceptedAnswer(${idx})" class="mt-2 text-xs font-black text-green hover:text-green/80 flex items-center gap-1"><i data-lucide="plus" class="w-3 h-3"></i> Add alternative</button>
                        <p class="mt-1.5 text-[10px] text-slate-400 font-semibold">Matching is case-insensitive. Add common spellings as alternatives.</p>
                    </div>`;

                case 'fill':
                    return `<div class="px-5 pb-1">
                        <p class="text-[10px] text-slate-400 font-semibold mb-2"><i data-lucide="info" class="w-3 h-3 inline -mt-0.5"></i> Use <code class="bg-slate-100 dark:bg-slate-700 px-1 rounded text-[10px]">___</code> in your question to mark the blank.</p>
                    </div>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-2 px-5 pb-2">${(q.o || []).map((opt, oIdx) => `<label class="answer-strip ${q.a === oIdx ? 'is-correct' : ''} cursor-pointer">
                        <input type="radio" name="correct-${idx}" ${q.a === oIdx ? 'checked' : ''} onchange="updateQuestion(${idx},'a',${oIdx}); renderEditor();" class="w-4 h-4 accent-green cursor-pointer shrink-0">
                        <span class="text-xs font-black ${optionColors[oIdx]} shrink-0 w-5 text-center">${optionLetters[oIdx]}</span>
                        <input type="text" value="${opt}" oninput="updateOption(${idx},${oIdx},this.value)" placeholder="Choice ${optionLetters[oIdx]}…"
                            class="flex-1 bg-transparent border-none outline-none font-bold text-sm text-dark dark:text-slate-200 placeholder-slate-300 min-w-0">
                    </label>`).join('')}</div>`;

                case 'order':
                    const items = q.items || ['', ''];
                    return `<div class="px-5 pb-2">
                        <p class="text-[9px] font-black text-orange uppercase tracking-[0.2em] mb-2">Items (in correct order)</p>
                        <div class="space-y-2">
                            ${items.map((item, iIdx) => `<div class="editor-order-item">
                                <span class="w-6 h-6 rounded bg-orange/20 text-orange flex items-center justify-center text-xs font-black shrink-0">${iIdx + 1}</span>
                                <input type="text" value="${item}" oninput="updateOrderItem(${idx},${iIdx},this.value)"
                                    placeholder="Item ${iIdx + 1}…"
                                    class="flex-1 bg-transparent border-none outline-none font-bold text-sm text-dark dark:text-slate-200 placeholder-slate-300 min-w-0">
                                ${items.length > 2 ? `<button onclick="removeOrderItem(${idx},${iIdx})" class="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:text-pink shrink-0"><i data-lucide="x" class="w-3.5 h-3.5"></i></button>` : ''}
                            </div>`).join('')}
                        </div>
                        <button onclick="addOrderItem(${idx})" class="mt-2 text-xs font-black text-orange hover:text-orange/80 flex items-center gap-1"><i data-lucide="plus" class="w-3 h-3"></i> Add item</button>
                        <p class="mt-1.5 text-[10px] text-slate-400 font-semibold">Enter items in the correct order. They will be shuffled during play.</p>
                    </div>`;

                default: // mc
                    return `<div class="grid grid-cols-1 md:grid-cols-2 gap-2 px-5 pb-2">${(q.o || []).map((opt, oIdx) => `<label class="answer-strip ${q.a === oIdx ? 'is-correct' : ''} cursor-pointer">
                        <input type="radio" name="correct-${idx}" ${q.a === oIdx ? 'checked' : ''} onchange="updateQuestion(${idx},'a',${oIdx}); renderEditor();" class="w-4 h-4 accent-green cursor-pointer shrink-0">
                        <span class="text-xs font-black ${optionColors[oIdx]} shrink-0 w-5 text-center">${optionLetters[oIdx]}</span>
                        <input type="text" value="${opt}" oninput="updateOption(${idx},${oIdx},this.value)" placeholder="Choice ${optionLetters[oIdx]}…"
                            class="flex-1 bg-transparent border-none outline-none font-bold text-sm text-dark dark:text-slate-200 placeholder-slate-300 min-w-0">
                    </label>`).join('')}</div>`;
            }
        }

        function renderEditor() {
            const container = document.getElementById('questions-editor');
            container.innerHTML = '';
            currentQuestions.forEach((q, idx) => {
                const type = getQType(q);
                const typeInfo = Q_TYPES.find(t => t.key === type) || Q_TYPES[0];
                const card = document.createElement('div');
                card.className = 'bg-chalk dark:bg-slate-800 border-2 border-dark dark:border-slate-600 rounded-xl shadow-hard-sm relative group';
                card.innerHTML = `
                    <div class="flex items-center gap-3 px-5 pt-4 pb-3 border-b-2 border-dark/10 dark:border-slate-700">
                        <span class="w-8 h-8 rounded-lg bg-blue text-white flex items-center justify-center font-heading text-base border-2 border-dark shadow-hard-sm shrink-0">${idx + 1}</span>
                        <select onchange="changeQuestionType(${idx}, this.value)"
                            class="type-select text-[10px] font-black uppercase tracking-widest bg-chalk dark:bg-slate-700 border-2 border-dark/15 dark:border-slate-600 rounded-lg px-2 py-1 text-dark dark:text-white cursor-pointer focus:outline-none focus:border-blue">
                            ${Q_TYPES.map(t => `<option value="${t.key}" ${t.key === type ? 'selected' : ''}>${t.label}</option>`).join('')}
                        </select>
                        <span class="flex-1"></span>
                        <div class="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button onclick="duplicateQuestion(${idx})" class="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-blue hover:bg-blue/10 shrink-0" title="Duplicate Question"><i data-lucide="copy" class="w-4 h-4"></i></button>
                            <button onclick="removeQuestion(${idx})" class="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-pink hover:bg-pink/10 shrink-0" title="Remove Question"><i data-lucide="x" class="w-4 h-4"></i></button>
                        </div>
                    </div>
                    <div class="px-5 pt-3 pb-2 space-y-2.5">
                        <textarea oninput="updateQuestion(${idx},'q',this.value)"
                            placeholder="${type === 'fill' ? 'Type sentence with ___ for the blank…' : 'Type your question here…'}"
                            class="w-full bg-white dark:bg-slate-900 border-2 border-dark/20 dark:border-slate-600 rounded-xl px-4 py-3 font-bold text-base text-dark dark:text-white focus:outline-none focus:border-blue dark:focus:border-blue shadow-inner resize-none transition-colors" rows="2">${q.q}</textarea>
                        <div class="flex flex-wrap items-center gap-2">
                            <input type="file" id="q-img-file-${idx}" accept="image/*" class="hidden" onchange="uploadQuestionImage(${idx}, this)">
                            ${q.img ? `
                                <div class="flex items-center gap-2 bg-white dark:bg-slate-900 border-2 border-dark/20 dark:border-slate-600 rounded-xl p-1.5 pr-2.5">
                                    <img data-q-img-preview="${idx}" alt="Question visual" class="w-10 h-10 rounded-lg border border-dark/20 object-cover bg-slate-50 dark:bg-slate-800 shrink-0">
                                    <span class="text-[11px] font-bold text-slate-500 dark:text-slate-300 max-w-[140px] truncate">${q.img.startsWith('data:') ? 'Uploaded image' : escapeHtml(q.img)}</span>
                                    <button type="button" onclick="document.getElementById('q-img-file-${idx}').click()" class="text-[10px] font-black uppercase text-blue hover:underline px-1">Replace</button>
                                    <button type="button" onclick="promptQuestionImageUrl(${idx})" class="text-[10px] font-black uppercase text-slate-500 hover:text-blue px-1">URL</button>
                                    <button type="button" onclick="removeQuestionImage(${idx})" class="w-5 h-5 rounded-md bg-pink/15 text-pink hover:bg-pink hover:text-white flex items-center justify-center transition-colors" title="Remove image">
                                        <i data-lucide="x" class="w-3 h-3"></i>
                                    </button>
                                </div>
                            ` : `
                                <button type="button" id="q-img-btn-${idx}" onclick="document.getElementById('q-img-file-${idx}').click()"
                                    class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border-2 border-dark/15 dark:border-slate-600 bg-white dark:bg-slate-900 hover:border-blue text-[11px] font-extrabold text-slate-600 dark:text-slate-300 transition-colors">
                                    <i data-lucide="image-plus" class="w-3.5 h-3.5 text-blue"></i> Add Image
                                </button>
                                <button type="button" onclick="promptQuestionImageUrl(${idx})"
                                    class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border-2 border-dark/15 dark:border-slate-600 bg-white dark:bg-slate-900 hover:border-blue text-[11px] font-extrabold text-slate-600 dark:text-slate-300 transition-colors">
                                    <i data-lucide="link" class="w-3.5 h-3.5 text-slate-400"></i> Image URL
                                </button>
                            `}
                        </div>
                    </div>
                    ${editorBodyHTML(q, idx)}
                    <div class="px-5 pb-4">
                        <div class="flex items-center gap-2 mb-1.5 cursor-pointer select-none" onclick="this.nextElementSibling.classList.toggle('hidden'); const ic = this.querySelector('[data-lucide], svg'); if (ic) { ic.outerHTML = '<i data-lucide=&quot;' + (this.nextElementSibling.classList.contains('hidden') ? 'chevron-right' : 'chevron-down') + '&quot; class=&quot;w-3.5 h-3.5 text-blue&quot;></i>'; lucide.createIcons(); }">
                            <i data-lucide="${q.e ? 'chevron-down' : 'chevron-right'}" class="w-3.5 h-3.5 text-blue"></i>
                            <span class="text-[10px] font-black text-blue uppercase tracking-[0.2em]">Explanation (optional)</span>
                        </div>
                        <textarea oninput="updateQuestion(${idx},'e',this.value)"
                            placeholder="Why is this the correct answer? Add context for students…"
                            class="${q.e ? '' : 'hidden '}w-full bg-blue/5 dark:bg-blue/5 border-2 border-blue/20 dark:border-blue/30 rounded-xl px-4 py-2.5 font-semibold text-sm text-dark dark:text-slate-200 focus:outline-none focus:border-blue dark:focus:border-blue resize-none transition-colors placeholder-slate-400" rows="2">${q.e || ''}</textarea>
                    </div>`;
                container.appendChild(card);
            });
            lucide.createIcons();
            if (window.KlassKitMediaInput) {
                currentQuestions.forEach((q, idx) => {
                    if (!q.img) return;
                    const imgEl = container.querySelector(`[data-q-img-preview="${idx}"]`);
                    if (imgEl) window.KlassKitMediaInput.applyImgSrc(imgEl, q.img);
                });
            }
        }

        function updateQuestion(idx, field, val) { currentQuestions[idx][field] = val; saveData(); }
        function updateOption(qIdx, oIdx, val) { currentQuestions[qIdx].o[oIdx] = val; saveData(); }

        async function uploadQuestionImage(idx, fileInput) {
            const file = fileInput?.files?.[0];
            if (!file || !currentQuestions[idx]) return;
            const btn = document.getElementById(`q-img-btn-${idx}`);
            const origHTML = btn ? btn.innerHTML : '';
            if (btn) {
                btn.disabled = true;
                btn.innerHTML = '<i data-lucide="loader-2" class="w-3.5 h-3.5 animate-spin"></i> Uploading...';
                lucide.createIcons();
            }
            try {
                const activeSetId = setsLib?.getActiveId ? setsLib.getActiveId() : null;
                const url = await window.KlassKitMediaInput.uploadFile(file, {
                    toolId: 'quiz_maker',
                    setId: activeSetId
                });
                currentQuestions[idx].img = url;
                saveData();
                renderEditor();
            } catch (err) {
                console.error('Image upload failed:', err);
                await showAlertModal(err.message || 'Could not upload image.', { title: 'Upload Failed', icon: 'alert-triangle', iconColor: 'pink' });
            } finally {
                if (fileInput) fileInput.value = '';
                if (btn && btn.isConnected) {
                    btn.disabled = false;
                    btn.innerHTML = origHTML;
                    lucide.createIcons();
                }
            }
        }

        async function promptQuestionImageUrl(idx) {
            if (!currentQuestions[idx]) return;
            const currentImg = currentQuestions[idx].img || '';
            const val = await new Promise((resolve) => {
                showInputModal({
                    title: 'Question Image URL',
                    description: 'Paste a direct image URL (https://...) or leave empty to clear.',
                    defaultValue: currentImg.startsWith('data:') ? '' : currentImg,
                    placeholder: 'https://example.com/picture.jpg',
                    icon: 'image',
                    iconColor: 'blue',
                    confirmText: 'Save Image',
                    onConfirm: (v) => resolve(v),
                    onCancel: () => resolve(null)
                });
            });
            if (val === null) return;
            const trimmed = String(val).trim();
            if (!trimmed) {
                currentQuestions[idx].img = '';
                saveData();
                renderEditor();
                return;
            }
            const normalized = window.KlassKitMediaInput?.normalizeImageUrl(trimmed) || '';
            if (!normalized) {
                await showAlertModal('Please enter a valid http(s) or data image URL.', { title: 'Invalid URL', icon: 'alert-triangle', iconColor: 'pink' });
                return;
            }
            currentQuestions[idx].img = normalized;
            saveData();
            renderEditor();
        }

        function removeQuestionImage(idx) {
            if (!currentQuestions[idx]) return;
            delete currentQuestions[idx].img;
            saveData();
            renderEditor();
        }

        function getQuizWorkspace() {
            return {
                name: currentQuizName || 'Untitled Quiz',
                questions: Array.isArray(currentQuestions) ? currentQuestions : [],
                updatedAt: Date.now()
            };
        }

        async function applyQuizWorkspace(ws, ctx = {}) {
            isHydrating = true;
            try {
                const src = ws && typeof ws === 'object' ? ws : {};
                currentQuizName = ctx?.record?.title || src.name || src.title || 'New Classroom Battle';
                const qs = Array.isArray(src.questions) && src.questions.length > 0
                    ? JSON.parse(JSON.stringify(src.questions))
                    : [makeDefaultQuestion('mc')];
                currentQuestions = migrateQuestions(qs);
                updateLandingHeader();
                if (isSetupMode) renderEditor();
            } finally {
                isHydrating = false;
            }
        }

        function saveData() {
            updateLandingHeader();
            if (!isHydrating && setsLib) setsLib.markDirty();
        }

        async function loadData() {
            if (!window.KlassKitSets || typeof window.KlassKitSets.create !== 'function') {
                if (currentQuestions.length === 0) currentQuestions = [makeDefaultQuestion('mc')];
                updateLandingHeader();
                return;
            }

            setsLib = window.KlassKitSets.create({
                id: 'quiz-maker',
                appId: 'quiz-maker',
                title: 'Saved Quizzes',
                accentColor: 'blue',
                unitLabel: 'quiz',
                unitLabelPlural: 'quizzes',
                untitledLabel: 'Untitled Quiz',
                unsavedSessionLabel: 'Unsaved Quiz',
                mountBar: '#sets-library-slot',
                inlineLibrary: true,
                enableCtrlS: true,
                storageKey: 'kk_quiz_maker_ws',
                libraryKey: 'kk_quiz_maker_sets',
                metaKey: 'kk_quiz_maker_meta',
                cloudToolKey: 'quiz_maker',
                useToolSetsTable: true,
                hydrateCloudSet: (rec) => ({
                    ...rec,
                    questions: migrateQuestions(Array.isArray(rec?.questions) ? rec.questions : [])
                }),
                getWorkspace: getQuizWorkspace,
                serializeSet: (ws, title) => ({
                    name: title,
                    questions: migrateQuestions(JSON.parse(JSON.stringify(Array.isArray(ws.questions) ? ws.questions : []))),
                    timestamp: Date.now()
                }),
                deserializeSet: (rec) => ({
                    name: rec.title || rec.name || 'Untitled Quiz',
                    questions: migrateQuestions(Array.isArray(rec.questions) && rec.questions.length > 0 ? JSON.parse(JSON.stringify(rec.questions)) : [makeDefaultQuestion('mc')])
                }),
                getSetMeta: (s) => {
                    const cnt = Array.isArray(s.questions) ? s.questions.filter(q => isQuestionValid(q)).length : 0;
                    return `${cnt} question${cnt === 1 ? '' : 's'}`;
                },
                isWorkspacePristine: (ws) => !Array.isArray(ws?.questions) || ws.questions.every(q => !q.q?.trim() && !q.img?.trim()),
                applyWorkspace: applyQuizWorkspace,
                createBlankWorkspace: async () => {
                    isHydrating = true;
                    try {
                        currentQuizName = 'New Classroom Battle';
                        currentQuestions = [makeDefaultQuestion('mc')];
                        updateLandingHeader();
                        if (isSetupMode) renderEditor();
                    } finally {
                        isHydrating = false;
                    }
                },
                onStateChange: (st) => {
                    if (st && st.currentId !== null && st.currentTitle && document.activeElement?.id !== 'quiz-name-input') {
                        currentQuizName = st.currentTitle;
                        updateLandingHeader();
                    }
                },
                legacyImport: async () => {
                    const rawLegacyCol = localStorage.getItem('quiz_maker_collections');
                    const legacyId = localStorage.getItem('quiz_maker_last_id');
                    const rawProg = localStorage.getItem('prog_quiz_maker');

                    const importedSets = [];
                    let workspace = null;
                    let activeId = null;

                    const ingestCollections = (cols, lastId) => {
                        if (!Array.isArray(cols)) return;
                        for (const col of cols) {
                            if (!col || typeof col !== 'object') continue;
                            const qs = migrateQuestions(Array.isArray(col.questions) ? col.questions : []);
                            importedSets.push({
                                id: col.id || ('quiz_' + importedSets.length),
                                title: col.name || 'Untitled Quiz',
                                name: col.name || 'Untitled Quiz',
                                questions: qs,
                                createdAt: col.timestamp || Date.now(),
                                updated: col.timestamp || Date.now(),
                                updatedAt: col.timestamp || Date.now(),
                                timestamp: col.timestamp || Date.now()
                            });
                        }
                        if (lastId) activeId = lastId;
                        const active = cols.find(c => String(c.id) === String(lastId)) || cols[0];
                        if (active && !workspace) {
                            workspace = {
                                name: active.name || 'Untitled Quiz',
                                questions: migrateQuestions(Array.isArray(active.questions) ? active.questions : []),
                                updatedAt: active.timestamp || Date.now()
                            };
                        }
                    };

                    if (rawProg) {
                        try {
                            const p = JSON.parse(rawProg);
                            ingestCollections(p?.collections, p?.lastId);
                        } catch (_) {}
                    }
                    if (rawLegacyCol) {
                        try {
                            ingestCollections(JSON.parse(rawLegacyCol), legacyId);
                        } catch (_) {}
                    }
                    return { sets: importedSets, workspace, activeId };
                },
                parseCloudPayload: (raw) => {
                    if (!raw || typeof raw !== 'object') return {};
                    if (Array.isArray(raw.sets) || raw.workspace) {
                        const sets = Array.isArray(raw.sets) ? raw.sets.map(s => ({
                            ...s,
                            questions: migrateQuestions(Array.isArray(s.questions) ? s.questions : [])
                        })) : [];
                        const ws = raw.workspace ? {
                            ...raw.workspace,
                            questions: migrateQuestions(Array.isArray(raw.workspace.questions) ? raw.workspace.questions : [])
                        } : null;
                        return { workspace: ws, sets, meta: raw.meta, deletedIds: raw.deletedIds };
                    }
                    if (Array.isArray(raw.collections)) {
                        const mappedSets = raw.collections.map((c, idx) => ({
                            id: c.id || `cloud_quiz_${idx}`,
                            title: c.name || c.title || 'Untitled Quiz',
                            name: c.name || c.title || 'Untitled Quiz',
                            questions: migrateQuestions(Array.isArray(c.questions) ? c.questions : []),
                            createdAt: c.timestamp || Date.now(),
                            updated: c.timestamp || raw.updatedAt || Date.now(),
                            updatedAt: c.timestamp || raw.updatedAt || Date.now(),
                            timestamp: c.timestamp || Date.now()
                        }));
                        const active = raw.collections.find(c => String(c.id) === String(raw.lastId)) || raw.collections[0];
                        return {
                            sets: mappedSets,
                            workspace: active ? {
                                name: active.name || 'Untitled Quiz',
                                questions: migrateQuestions(Array.isArray(active.questions) ? active.questions : []),
                                updatedAt: raw.updatedAt || 0
                            } : null,
                            meta: raw.lastId ? { id: raw.lastId } : undefined,
                            deletedIds: raw.deletedIds
                        };
                    }
                    return {};
                },
                buildCloudPayload: ({ workspace, sets, meta, deletedIds, useToolSetsTable }) => {
                    if (useToolSetsTable) {
                        return {
                            workspace,
                            meta,
                            deletedIds,
                            lastId: meta?.id || null,
                            updatedAt: Date.now()
                        };
                    }
                    return {
                        workspace,
                        sets,
                        meta,
                        deletedIds,
                        collections: (sets || []).map(s => ({
                            id: s.id,
                            name: s.title || s.name || 'Untitled Quiz',
                            questions: Array.isArray(s.questions) ? s.questions : [],
                            timestamp: s.updated || s.createdAt || Date.now()
                        })),
                        lastId: meta?.id || null,
                        updatedAt: Date.now()
                    };
                }
            });

            isHydrating = true;
            try {
                const boot = setsLib.initLocal();
                if (boot && boot.workspace) {
                    await applyQuizWorkspace(boot.workspace, { source: 'local', record: boot.activeSet });
                } else {
                    currentQuizName = 'New Classroom Battle';
                    currentQuestions = [makeDefaultQuestion('mc')];
                    updateLandingHeader();
                }
                setsLib.renderBar();
                await setsLib.runLegacyImport();
                await setsLib.syncFromCloud();
            } finally {
                isHydrating = false;
            }
            if (isSetupMode) renderEditor();
        }

        function loadPreset(key, title) {
            if (PRESETS[key]) {
                currentQuizName = title || key;
                currentQuestions = migrateQuestions(JSON.parse(JSON.stringify(PRESETS[key])));
                if (setsLib) {
                    setsLib.detachActiveSet();
                    setsLib.setActive(null, currentQuizName, true);
                }
                saveData();
                renderEditor();
                AudioEngine.playTone(800, 'sine', 0.1);
            }
        }

        function saveAndPlay() { saveData(); toggleMode('play'); }

        // ── Bulk Import ──
        let quizBulkModal = null;
        const MAX_OPTIONS = 4;

        const QUIZ_IMPORT_TEMPLATE = `// ============================================================
//  KLASSKIT QUIZ MAKER (CLASSROOM BATTLE) BULK IMPORT TEMPLATE
//  Interactive whole-class quiz game with 5 question types.
//  Lines starting with // or single # are ignored comments.
// ============================================================
//
// Separate each question with a blank line or --- divider.
// Question Types: [mc] (default), [tf], [text], [fill], [order]
// - Option *       -> marks correct choice (max 4 options for mc/fill)
// \\*              -> literal asterisk inside option text
// = Answer         -> accepted answer for [text] (repeatable)
// 1. Step          -> ordered sequence items for [order]
// *true / *false   -> answer for [tf]
// > Note           -> optional explanation shown after answering

// --- Multiple Choice ([mc] is optional) ---
What is the capital of France?
- London
- Paris *
- Berlin
- Madrid
> Paris has been the capital since the 10th century.

---

// --- True / False ---
[tf] The sun is a star. *true
> The sun is a G-type main-sequence star.

---

// --- Text Answer ---
[text] What color do you get mixing red and blue?
= purple
= violet
> Red and blue combine to make purple.

---

// --- Fill in the Blank ---
[fill] She ___ to school every day.
- walks *
- running
- eat
- sleep

---

// --- Order / Sequence ---
[order] Put these numbers from smallest to largest.
1. One
2. Five
3. Ten
4. Fifty`;

        const QUIZ_IMPORT_SAMPLE = `What is the capital of France?
- London
- Paris *
- Berlin
- Madrid
> Paris has been the capital since the 10th century.

[tf] The sun is a star. *true
> The sun is a G-type main-sequence star.

[text] What color do you get mixing red and blue?
= purple
= violet
> Red and blue combine to make purple.

[fill] She ___ to school every day.
- walks *
- running
- eat
- sleep

[order] Put these numbers from smallest to largest.
1. One
2. Five
3. Ten
4. Fifty`;

        function parseBulkImport(text) {
            const questions = [];
            const warnings = [];
            const normalized = String(text || '').replace(/\r\n?/g, '\n');
            const blocks = normalized.split(/\n(?:\s*---+\s*\n|\s*\n+)/);
            const validTypes = ['mc', 'tf', 'text', 'fill', 'order'];

            for (let blockIdx = 0; blockIdx < blocks.length; blockIdx++) {
                const block = blocks[blockIdx];
                const lines = block.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('//') && !l.startsWith('#'));
                if (lines.length === 0) continue;

                const firstLine = lines[0];
                const headerMatch = firstLine.match(/^\[(\w+)\]\s*(.*)$/);
                let type = 'mc';
                let qText = '';

                if (headerMatch) {
                    type = headerMatch[1].toLowerCase();
                    qText = headerMatch[2].trim();
                    if (!validTypes.includes(type)) {
                        warnings.push(`Question ${questions.length + 1}: Unknown type "[${type}]" — treated as multiple choice. Valid: mc, tf, text, fill, order`);
                    }
                } else {
                    qText = firstLine;
                }

                if (!qText) continue;

                let options = [];
                let correctIdx = 0;
                let acceptedAnswers = [];
                let orderItems = [];
                let explanation = '';
                let tfAnswer = 0;

                if (type === 'tf') {
                    const tfMatch = qText.match(/^(.*?)\s*\*(true|false)\s*$/i);
                    if (tfMatch) {
                        qText = tfMatch[1].trim();
                        tfAnswer = tfMatch[2].toLowerCase() === 'true' ? 0 : 1;
                    }
                }

                for (let i = 1; i < lines.length; i++) {
                    const line = lines[i];

                    if (line.startsWith('>')) {
                        explanation = line.slice(1).trim();
                        continue;
                    }

                    if (line.startsWith('=')) {
                        acceptedAnswers.push(line.slice(1).trim());
                        continue;
                    }

                    if (line.startsWith('-')) {
                        let opt = line.slice(1).trim();
                        const PLACEHOLDER = '\x00';
                        opt = opt.replace(/\\\*/g, PLACEHOLDER);
                        const isCorrect = opt.endsWith('*');
                        if (isCorrect) opt = opt.slice(0, -1).trim();
                        if (isCorrect) correctIdx = options.length;
                        opt = opt.replace(new RegExp(PLACEHOLDER, 'g'), '*');
                        options.push(opt);
                        continue;
                    }

                    const orderMatch = line.match(/^\d+[.)]\s*(.+)$/);
                    if (orderMatch) {
                        orderItems.push(orderMatch[1].trim());
                        continue;
                    }

                    if (type === 'tf' && /^\*(true|false)$/i.test(line)) {
                        tfAnswer = line.slice(1).toLowerCase() === 'true' ? 0 : 1;
                    }
                }

                switch (type) {
                    case 'tf':
                        questions.push({ type: 'tf', q: qText, a: tfAnswer, e: explanation });
                        break;
                    case 'text':
                        if (acceptedAnswers.length === 0) acceptedAnswers = [''];
                        questions.push({ type: 'text', q: qText, answers: acceptedAnswers, e: explanation });
                        break;
                    case 'fill': {
                        if (options.length > MAX_OPTIONS) {
                            warnings.push(`Question ${questions.length + 1}: Has ${options.length} options — only first ${MAX_OPTIONS} will be used.`);
                        }
                        while (options.length < MAX_OPTIONS) options.push('');
                        questions.push({ type: 'fill', q: qText, o: options.slice(0, MAX_OPTIONS), a: correctIdx, e: explanation });
                        break;
                    }
                    case 'order':
                        if (orderItems.length < 2) orderItems = ['', ''];
                        questions.push({ type: 'order', q: qText, items: orderItems, e: explanation });
                        break;
                    default: {
                        if (options.length > MAX_OPTIONS) {
                            warnings.push(`Question ${questions.length + 1}: Has ${options.length} options — only first ${MAX_OPTIONS} will be used.`);
                        }
                        while (options.length < MAX_OPTIONS) options.push('');
                        questions.push({ type: 'mc', q: qText, o: options.slice(0, MAX_OPTIONS), a: correctIdx, e: explanation });
                        break;
                    }
                }
            }

            const toneMap = { mc: 'blue', tf: 'green', text: 'orange', fill: 'pink', order: 'slate' };
            const badges = questions.map((q) => ({
                tag: (q.type || 'mc').toUpperCase(),
                label: q.q || '(empty question)',
                tone: toneMap[q.type] || 'blue',
                title: q.q || ''
            }));

            return { items: questions, questions, warnings, badges };
        }

        function ensureQuizBulkModal() {
            if (quizBulkModal || !window.KlassKitBulkImport) return quizBulkModal;
            quizBulkModal = window.KlassKitBulkImport.create({
                id: 'quiz-bulk-import-overlay',
                title: 'Quiz Maker Bulk Import',
                subtitle: 'Classroom Battle Quiz (MC, T/F, Text, Fill, Order) — copy AI template or paste below',
                accentColor: 'orange',
                unitLabel: 'question',
                unitLabelPlural: 'questions',
                confirmText: 'Import Questions',
                guideItems: [
                    { label: 'Question Type', syntax: '[type] Question text', color: 'blue', desc: 'Types: mc (default), tf, text, fill, order.' },
                    { label: 'MC / Fill Options', syntax: '- Option\n- Right Option *', color: 'pink', desc: 'Max 4 options; end with * for correct (\\* for literal *).' },
                    { label: 'Text / Order / TF', syntax: '= answer\n1. step  ·  *true/*false', color: 'green', desc: 'Use = for accepted text, 1. for order, and > for explanation.' }
                ],
                tips: [
                    '<strong>Separator:</strong> Separate questions with a blank line or <code>---</code>.',
                    '<strong>Comments:</strong> Lines starting with <code>//</code> or <code>#</code> are ignored.'
                ],
                placeholder: 'What is the capital of France?\n- London\n- Paris *\n- Berlin\n- Madrid\n> Paris is in northern central France.',
                template: QUIZ_IMPORT_TEMPLATE,
                sample: QUIZ_IMPORT_SAMPLE,
                options: [
                    { id: 'replaceExisting', label: 'Replace existing questions in this quiz', defaultChecked: false }
                ],
                parse: parseBulkImport,
                onCopyTemplate: () => AudioEngine.playTone(600, 'sine', 0.1),
                onImport: (result, opts) => {
                    const items = result.items || [];
                    if (!items.length) return false;

                    const existing = opts && opts.replaceExisting ? [] : currentQuestions.filter(q => q.q.trim() !== '');
                    currentQuestions = [...existing, ...items];

                    saveData();
                    renderEditor();
                    AudioEngine.playTone(700, 'sine', 0.15);
                    setTimeout(() => AudioEngine.playTone(900, 'sine', 0.15), 120);

                    setTimeout(() => {
                        const editor = document.getElementById('questions-editor');
                        if (editor) editor.scrollTop = editor.scrollHeight;
                    }, 100);
                    return true;
                }
            });
            return quizBulkModal;
        }

        function openImportModal() {
            const modal = ensureQuizBulkModal();
            if (modal) modal.open();
        }

        function closeImportModal() {
            if (quizBulkModal) quizBulkModal.close();
        }

        let currentShuffledOrder = [];

        function shuffleArray(arr) {
            const a = [...arr];
            for (let i = a.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [a[i], a[j]] = [a[j], a[i]];
            }
            return a;
        }

        function resetQuizState() {
            currentStep = 0; score = 0; isAnswering = false;
            playerScreenState = 'landing';
            playerOutcome = null;
            document.getElementById('landing-screen').classList.remove('hidden');
            document.getElementById('quiz-screen').classList.add('hidden');
            document.getElementById('result-screen').classList.add('hidden');
            document.getElementById('feedback-controls').classList.add('hidden');
            document.getElementById('main-reveal-btn').classList.remove('hidden');
            broadcastQuizState();
        }

        function isQuestionValid(q) {
            const hasText = Boolean(q.q && q.q.trim());
            const hasImg = Boolean(q.img && q.img.trim());
            if (!hasText && !hasImg) return false;
            const type = getQType(q);
            if (type === 'text') return (q.answers || []).some(a => a.trim());
            if (type === 'order') return (q.items || []).filter(i => i.trim()).length >= 2;
            if (type === 'mc' || type === 'fill') return (q.o || []).some(o => o.trim());
            if (type === 'tf') return q.a === 0 || q.a === 1;
            return true;
        }

        function escapeHtml(str) {
            return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
        }

        async function startQuiz() {
            const validQ = currentQuestions.filter(q => isQuestionValid(q));
            if (validQ.length === 0) {
                await showAlertModal("Please add some questions in SETUP before starting!", { title: "No Questions", icon: "help-circle", iconColor: "orange" });
                toggleMode('setup');
                return;
            }
            playQuestions = validQ;
            currentStep = 0; score = 0; isAnswering = false;
            playerScreenState = 'quiz';
            playerOutcome = null;
            document.getElementById('landing-screen').classList.add('hidden');
            document.getElementById('result-screen').classList.add('hidden');
            document.getElementById('quiz-screen').classList.remove('hidden');
            renderDots();
            showQuestion();
        }

        function renderDots() {
            const container = document.getElementById('dots-container');
            container.innerHTML = '';
            playQuestions.forEach((_, idx) => {
                const dot = document.createElement('div');
                dot.className = 'dot';
                dot.id = `dot-${idx}`;
                container.appendChild(dot);
            });
            updateProgressBar();
        }

        function updateDots() {
            playQuestions.forEach((_, idx) => {
                const dot = document.getElementById(`dot-${idx}`);
                if (!dot) return;
                if (idx < currentStep) dot.className = 'dot completed';
                else if (idx === currentStep) dot.className = 'dot active';
                else dot.className = 'dot';
            });
            updateProgressBar();
        }

        function updateProgressBar() {
            const bar = document.getElementById('progress-bar');
            if (!bar) return;
            if (playQuestions.length === 0) { bar.style.width = '0%'; return; }
            const pct = ((currentStep + 1) / playQuestions.length) * 100;
            bar.style.width = pct + '%';
        }

        function fitText(el, container, max, min) {
            if (!el || !container) return;
            let size = max;
            el.style.fontSize = size + 'px';

            const isOverflowing = () => {
                return el.scrollHeight > container.clientHeight || el.scrollWidth > container.clientWidth;
            };

            while (isOverflowing() && size > min) {
                size -= 1;
                el.style.fontSize = size + 'px';
            }
        }

        function showQuestion() {
            isAnswering = false;
            playerScreenState = 'quiz';
            playerOutcome = null;
            const q = playQuestions[currentStep];
            const type = getQType(q);
            const qText = document.getElementById('question-text');
            document.getElementById('progress-text').textContent = `${currentStep + 1}/${playQuestions.length}`;
            document.getElementById('score-text').textContent = score;
            document.getElementById('feedback-controls').classList.add('hidden');
            document.getElementById('main-reveal-btn').classList.remove('hidden');
            hideExplanation();
            const typeLabel = (Q_TYPES.find(t => t.key === type) || Q_TYPES[0]).label.toUpperCase();
            document.getElementById('question-tag').textContent = `#${currentStep + 1} · ${typeLabel}`;
            updateDots();

            const container = document.getElementById('options-container');
            container.innerHTML = '';

            // Render optional question image
            const qImgWrap = document.getElementById('question-image-wrap');
            const qImg = document.getElementById('question-image');
            const qFitContainer = document.getElementById('question-fit-container');
            const imgUrl = typeof q.img === 'string' ? q.img.trim() : '';
            if (qImgWrap && qImg) {
                if (imgUrl) {
                    qImgWrap.classList.remove('hidden');
                    if (window.KlassKitMediaInput) {
                        window.KlassKitMediaInput.applyImgSrc(qImg, imgUrl);
                    } else {
                        qImg.src = imgUrl;
                    }
                } else {
                    qImgWrap.classList.add('hidden');
                    qImg.removeAttribute('src');
                }
            }

            // Render question text (fill type uses special rendering)
            const hasQText = Boolean(q.q && q.q.trim());
            if (qFitContainer) {
                qFitContainer.classList.toggle('hidden', !hasQText && Boolean(imgUrl));
            }
            if (type === 'fill') {
                const parts = escapeHtml(q.q || '').split(/___+/);
                qText.innerHTML = parts.map((p, i) => i < parts.length - 1
                    ? `${p}<span class="fill-blank" id="fill-blank-display">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>`
                    : p).join('');
            } else {
                qText.textContent = hasQText ? q.q : (imgUrl ? '' : "Battle Ready?");
            }
            if (hasQText || !imgUrl) {
                fitText(qText, qFitContainer, 72, 18);
            }

            switch (type) {
                case 'tf': renderTFPlay(q, container); break;
                case 'text': renderTextPlay(q, container); break;
                case 'fill': renderFillPlay(q, container); break;
                case 'order': renderOrderPlay(q, container); break;
                default: renderMCPlay(q, container); break;
            }
            lucide.createIcons();
            broadcastQuizState();
        }

        function renderMCPlay(q, container) {
            container.className = 'flex-[3] min-h-0 overflow-hidden px-5 md:px-8 pb-2 grid grid-cols-1 md:grid-cols-2 gap-3';
            const validOptions = q.o.map((opt, i) => ({ text: opt, index: i })).filter(o => o.text.trim() !== "");
            validOptions.forEach((optObj, displayIdx) => {
                const btn = document.createElement('button');
                const color = OPTION_COLORS[displayIdx % 4];
                const shape = OPTION_SHAPES[displayIdx % 4];
                btn.className = `option-btn btn-chunky ${color} text-white px-5 py-3 rounded-xl shadow-hard font-heading transition-all w-full h-full flex items-center text-left relative min-h-0 ${IS_PLAYER_WINDOW ? 'cursor-default' : ''}`;
                btn.innerHTML = `<div class="shape-indicator"><i data-lucide="${shape}" class="w-5 h-5 text-white fill-current"></i></div><div class="flex-1 h-full flex items-center overflow-hidden opt-text-container"><span class="leading-tight w-full break-words">${escapeHtml(optObj.text)}</span></div>${IS_PLAYER_WINDOW ? '' : `<span class="kbd-label">Key ${displayIdx + 1}</span>`}`;
                if (!IS_PLAYER_WINDOW) btn.onclick = () => selectOption(optObj.index);
                container.appendChild(btn);
                const optText = btn.querySelector('span');
                const optContainer = btn.querySelector('.opt-text-container');
                fitText(optText, optContainer, 32, 13);
            });
        }

        function renderTFPlay(q, container) {
            container.className = 'flex-[3] min-h-0 overflow-hidden px-5 md:px-8 pb-2 flex gap-4 items-stretch';
            const btns = [
                { label: 'TRUE', icon: 'check', color: 'bg-green', idx: 0 },
                { label: 'FALSE', icon: 'x', color: 'bg-pink', idx: 1 }
            ];
            btns.forEach(b => {
                const btn = document.createElement('button');
                btn.className = `tf-btn btn-chunky ${b.color} text-white rounded-2xl shadow-hard font-heading flex flex-col items-center justify-center gap-2 ${IS_PLAYER_WINDOW ? 'cursor-default' : ''}`;
                btn.innerHTML = `<i data-lucide="${b.icon}" class="w-12 h-12"></i><span class="tf-label">${b.label}</span>${IS_PLAYER_WINDOW ? '' : `<span class="kbd-label">Key ${b.idx + 1}</span>`}`;
                if (!IS_PLAYER_WINDOW) btn.onclick = () => selectOption(b.idx);
                container.appendChild(btn);
                fitText(btn.querySelector('.tf-label'), btn, 48, 16);
            });
        }

        function renderTextPlay(q, container) {
            container.className = 'flex-[3] min-h-0 overflow-hidden px-5 md:px-8 pb-2 flex flex-col items-center justify-center gap-4';
            if (IS_PLAYER_WINDOW) {
                container.innerHTML = `
                    <div class="bg-slate-100 dark:bg-slate-800 border-2 border-dark dark:border-slate-500 rounded-2xl px-6 py-5 text-center max-w-lg w-full">
                        <p class="font-heading text-xl uppercase text-slate-600 dark:text-slate-300">Open-Response Question</p>
                        <p class="text-xs font-bold text-slate-400 mt-1">Discuss or write your answer — waiting for teacher reveal...</p>
                    </div>
                    <div id="text-answer-feedback" class="hidden"></div>`;
                return;
            }
            container.innerHTML = `
                <input type="text" id="text-answer-field" class="text-answer-input" placeholder="Type your answer…" autocomplete="off" spellcheck="false">
                <button id="text-submit-btn" onclick="submitTextAnswer()" class="btn-chunky bg-blue text-white px-10 py-3 rounded-xl shadow-hard font-heading text-xl flex items-center gap-2">
                    <i data-lucide="send" class="w-5 h-5"></i> SUBMIT
                </button>
                <div id="text-answer-feedback" class="hidden"></div>`;
            setTimeout(() => {
                const field = document.getElementById('text-answer-field');
                if (field) field.focus();
            }, 100);
        }

        function renderFillPlay(q, container) {
            container.className = 'flex-[3] min-h-0 overflow-hidden px-5 md:px-8 pb-2 grid grid-cols-2 md:grid-cols-4 gap-3';
            const validOptions = (q.o || []).map((opt, i) => ({ text: opt, index: i })).filter(o => o.text.trim() !== "");
            validOptions.forEach((optObj, displayIdx) => {
                const btn = document.createElement('button');
                const color = OPTION_COLORS[displayIdx % 4];
                btn.className = `fill-option btn-chunky ${color} text-white px-4 py-3 rounded-xl shadow-hard font-heading transition-all w-full h-full flex items-center justify-center text-center min-h-0 ${IS_PLAYER_WINDOW ? 'cursor-default' : ''}`;
                btn.innerHTML = `<span class="break-words w-full">${escapeHtml(optObj.text)}</span>`;
                if (!IS_PLAYER_WINDOW) btn.onclick = () => selectOption(optObj.index);
                container.appendChild(btn);
                fitText(btn.querySelector('span'), btn, 28, 12);
            });
        }

        function renderOrderPlay(q, container) {
            container.className = 'flex-[3] min-h-0 overflow-y-auto custom-scrollbar px-5 md:px-8 pb-2 flex flex-col gap-2';
            if (IS_PLAYER_WINDOW && Array.isArray(q.shuffledOrder)) {
                currentShuffledOrder = q.shuffledOrder.map(item => ({ text: item.text }));
            } else {
                const items = q.items || [];
                currentShuffledOrder = shuffleArray(items.map((item, i) => ({ text: item, correctIdx: i })));
                // Ensure shuffled is different from correct if possible
                if (items.length > 1) {
                    let attempts = 0;
                    while (attempts < 10 && currentShuffledOrder.every((s, i) => s.correctIdx === i)) {
                        currentShuffledOrder = shuffleArray(items.map((item, i) => ({ text: item, correctIdx: i })));
                        attempts++;
                    }
                }
            }
            renderOrderItems(container);
            if (!IS_PLAYER_WINDOW) {
                // Add check button
                const checkDiv = document.createElement('div');
                checkDiv.className = 'flex justify-center mt-2';
                checkDiv.innerHTML = `<button id="order-check-btn" onclick="checkOrder()" class="btn-chunky bg-blue text-white px-10 py-3 rounded-xl shadow-hard font-heading text-xl flex items-center gap-2">
                    <i data-lucide="check-circle" class="w-5 h-5"></i> CHECK ORDER
                </button>`;
                container.appendChild(checkDiv);
                // Hide the reveal button for order type — use CHECK ORDER instead
                document.getElementById('main-reveal-btn').classList.add('hidden');
            }
        }

        function renderOrderItems(container) {
            // Remove existing items but keep check button
            container.querySelectorAll('.order-item').forEach(el => el.remove());
            const checkDiv = container.querySelector('div:last-child');
            currentShuffledOrder.forEach((item, idx) => {
                const div = document.createElement('div');
                div.className = 'order-item';
                div.draggable = !IS_PLAYER_WINDOW;
                div.dataset.idx = idx;
                div.innerHTML = `${IS_PLAYER_WINDOW ? '' : `<div class="drag-handle"><i data-lucide="grip-vertical" class="w-5 h-5"></i></div>`}
                    <div class="order-num bg-slate-100 dark:bg-slate-700 text-dark dark:text-white">${idx + 1}</div>
                    <span class="font-heading text-dark dark:text-white flex-1 order-item-text">${escapeHtml(item.text)}</span>`;
                const itemText = div.querySelector('.order-item-text');
                if (itemText) fitText(itemText, div, 24, 14);
                if (!IS_PLAYER_WINDOW) {
                    // Drag events
                    div.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', idx); div.classList.add('dragging'); });
                    div.addEventListener('dragend', () => { div.classList.remove('dragging'); container.querySelectorAll('.order-item').forEach(el => el.classList.remove('drag-over')); });
                    div.addEventListener('dragover', (e) => { e.preventDefault(); div.classList.add('drag-over'); });
                    div.addEventListener('dragleave', () => { div.classList.remove('drag-over'); });
                    div.addEventListener('drop', (e) => {
                        e.preventDefault();
                        div.classList.remove('drag-over');
                        if (isAnswering) return;
                        const fromIdx = parseInt(e.dataTransfer.getData('text/plain'));
                        const toIdx = idx;
                        if (fromIdx === toIdx) return;
                        const [moved] = currentShuffledOrder.splice(fromIdx, 1);
                        currentShuffledOrder.splice(toIdx, 0, moved);
                        renderOrderItems(container);
                        lucide.createIcons();
                        broadcastQuizState();
                    });
                }
                if (checkDiv) container.insertBefore(div, checkDiv);
                else container.appendChild(div);
            });
            lucide.createIcons();
        }

        function selectOption(idx) {
            if (isAnswering) return;
            isAnswering = true;
            const q = playQuestions[currentStep];
            const type = getQType(q);
            const correct = q.a;
            const container = document.getElementById('options-container');

            if (type === 'tf') {
                const btns = container.querySelectorAll('.tf-btn');
                btns.forEach((btn, bIdx) => {
                    btn.classList.add('dimmed');
                    if (bIdx === correct) { btn.classList.remove('dimmed'); btn.classList.add('correct'); }
                    else if (bIdx === idx) { btn.classList.remove('dimmed'); btn.classList.add('wrong'); }
                });
            } else if (type === 'fill') {
                const btns = container.querySelectorAll('.fill-option');
                const validOptions = (playQuestions[currentStep].o || []).map((opt, i) => ({ text: opt, index: i })).filter(o => o.text.trim() !== "");
                btns.forEach((btn, dIdx) => {
                    const originalIdx = validOptions[dIdx].index;
                    btn.classList.add('dimmed');
                    if (originalIdx === correct) { btn.classList.remove('dimmed'); btn.classList.add('correct'); }
                    else if (originalIdx === idx) { btn.classList.remove('dimmed'); btn.classList.add('wrong'); }
                });
                // Fill the blank display
                const blank = document.getElementById('fill-blank-display');
                if (blank) blank.textContent = playQuestions[currentStep].o[correct];
            } else {
                // mc
                const btns = container.querySelectorAll('.option-btn');
                const validOptions = playQuestions[currentStep].o.map((opt, i) => ({ text: opt, index: i })).filter(o => o.text.trim() !== "");
                btns.forEach((btn, dIdx) => {
                    const originalIdx = validOptions[dIdx].index;
                    btn.classList.add('dimmed');
                    if (originalIdx === correct) { btn.classList.remove('dimmed'); btn.classList.add('correct'); }
                    else if (originalIdx === idx) { btn.classList.remove('dimmed'); btn.classList.add('wrong'); }
                });
            }

            if (idx === correct) { score++; AudioEngine.correct(); confetti({ particleCount: 60, spread: 60, origin: { y: 0.8 }, colors: ['#00E676', '#2979FF', '#FF8C42'] }); }
            else { AudioEngine.wrong(); }
            playerOutcome = { kind: 'option', selectedIdx: idx, correctIdx: correct, isCorrect: idx === correct };
            document.getElementById('score-text').textContent = score;
            document.getElementById('feedback-controls').classList.remove('hidden');
            document.getElementById('main-reveal-btn').classList.add('hidden');
            showExplanation(q);
            lucide.createIcons();
            broadcastQuizState();
        }

        function submitTextAnswer() {
            if (isAnswering) return;
            const field = document.getElementById('text-answer-field');
            const submitBtn = document.getElementById('text-submit-btn');
            const feedback = document.getElementById('text-answer-feedback');
            if (!field) return;
            const userAnswer = field.value.trim();
            if (!userAnswer) { field.focus(); return; }

            isAnswering = true;
            const q = playQuestions[currentStep];
            const accepted = (q.answers || []).filter(a => a.trim());
            const isCorrect = accepted.some(a => a.trim().toLowerCase() === userAnswer.toLowerCase());

            field.disabled = true;
            submitBtn.classList.add('hidden');
            feedback.classList.remove('hidden');

            if (isCorrect) {
                field.classList.add('correct');
                score++;
                AudioEngine.correct();
                confetti({ particleCount: 60, spread: 60, origin: { y: 0.8 }, colors: ['#00E676', '#2979FF', '#FF8C42'] });
                feedback.innerHTML = `<div class="correct-answer-reveal bg-green/10 border-2 border-green/30 rounded-xl px-5 py-3 text-center">
                    <span class="font-heading text-green text-xl">CORRECT!</span>
                </div>`;
            } else {
                field.classList.add('wrong');
                AudioEngine.wrong();
                feedback.innerHTML = `<div class="correct-answer-reveal bg-pink/10 border-2 border-pink/30 rounded-xl px-5 py-3 text-center">
                    <p class="font-heading text-pink text-lg">NOT QUITE</p>
                    <p class="text-sm font-bold text-dark dark:text-white mt-1">Accepted: <span class="text-green font-black">${accepted.map(escapeHtml).join(' / ')}</span></p>
                </div>`;
            }

            playerOutcome = { kind: 'text', userText: userAnswer, isCorrect, accepted };
            document.getElementById('score-text').textContent = score;
            document.getElementById('feedback-controls').classList.remove('hidden');
            document.getElementById('main-reveal-btn').classList.add('hidden');
            showExplanation(q);
            lucide.createIcons();
            broadcastQuizState();
        }

        function checkOrder() {
            if (isAnswering) return;
            isAnswering = true;
            const q = playQuestions[currentStep];
            const container = document.getElementById('options-container');
            const allCorrect = currentShuffledOrder.every((s, i) => s.correctIdx === i);

            // Mark each item
            const items = container.querySelectorAll('.order-item');
            items.forEach((el, i) => {
                el.draggable = false;
                if (currentShuffledOrder[i].correctIdx === i) {
                    el.classList.add('correct-pos');
                } else {
                    el.classList.add('wrong-pos');
                }
            });

            const checkBtn = document.getElementById('order-check-btn');
            if (checkBtn) checkBtn.classList.add('hidden');

            if (allCorrect) {
                score++;
                AudioEngine.correct();
                confetti({ particleCount: 60, spread: 60, origin: { y: 0.8 }, colors: ['#00E676', '#2979FF', '#FF8C42'] });
            } else {
                AudioEngine.wrong();
                // Show correct order below
                const correctDiv = document.createElement('div');
                correctDiv.className = 'order-check-result bg-green/10 border-2 border-green/30 rounded-xl px-4 py-3 mt-2';
                correctDiv.innerHTML = `<p class="text-[9px] font-black text-green uppercase tracking-[0.2em] mb-1">Correct Order</p>
                    <p class="font-bold text-sm text-dark dark:text-white">${(q.items || []).map((item, i) => `<span class="inline-block mr-1">${i + 1}. ${item}</span>`).join(' → ')}</p>`;
                container.appendChild(correctDiv);
            }

            playerOutcome = {
                kind: 'order',
                allCorrect,
                correctItems: q.items || [],
                positionsCorrect: currentShuffledOrder.map((s, i) => s.correctIdx === i)
            };
            document.getElementById('score-text').textContent = score;
            document.getElementById('feedback-controls').classList.remove('hidden');
            showExplanation(q);
            lucide.createIcons();
            broadcastQuizState();
        }

        function revealAnswer() {
            if (isAnswering) return;
            isAnswering = true;
            const q = playQuestions[currentStep];
            const type = getQType(q);
            const correct = q.a;
            const container = document.getElementById('options-container');

            if (type === 'tf') {
                const btns = container.querySelectorAll('.tf-btn');
                btns.forEach((btn, bIdx) => {
                    btn.classList.add('dimmed');
                    if (bIdx === correct) { btn.classList.remove('dimmed'); btn.classList.add('correct'); }
                });
            } else if (type === 'text') {
                const field = document.getElementById('text-answer-field');
                const submitBtn = document.getElementById('text-submit-btn');
                const feedback = document.getElementById('text-answer-feedback');
                if (field) field.disabled = true;
                if (submitBtn) submitBtn.classList.add('hidden');
                if (feedback) {
                    feedback.classList.remove('hidden');
                    const accepted = (q.answers || []).filter(a => a.trim());
                    feedback.innerHTML = `<div class="correct-answer-reveal bg-blue/10 border-2 border-blue/30 rounded-xl px-5 py-3 text-center">
                        <p class="text-sm font-bold text-dark dark:text-white">Answer: <span class="text-green font-black">${accepted.map(escapeHtml).join(' / ')}</span></p>
                    </div>`;
                }
            } else if (type === 'fill') {
                const btns = container.querySelectorAll('.fill-option');
                const validOptions = (playQuestions[currentStep].o || []).map((opt, i) => ({ text: opt, index: i })).filter(o => o.text.trim() !== "");
                btns.forEach((btn, dIdx) => {
                    const originalIdx = validOptions[dIdx].index;
                    btn.classList.add('dimmed');
                    if (originalIdx === correct) { btn.classList.remove('dimmed'); btn.classList.add('correct'); }
                });
                const blank = document.getElementById('fill-blank-display');
                if (blank) blank.textContent = playQuestions[currentStep].o[correct];
            } else if (type === 'order') {
                // Order reveal shows correct order
                checkOrder();
                return;
            } else {
                // mc
                const btns = container.querySelectorAll('.option-btn');
                const validOptions = playQuestions[currentStep].o.map((opt, i) => ({ text: opt, index: i })).filter(o => o.text.trim() !== "");
                btns.forEach((btn, dIdx) => {
                    const originalIdx = validOptions[dIdx].index;
                    btn.classList.add('dimmed');
                    if (originalIdx === correct) { btn.classList.remove('dimmed'); btn.classList.add('correct'); }
                });
            }

            playerOutcome = {
                kind: 'reveal',
                correctIdx: correct,
                accepted: (q.answers || []).filter(a => a.trim())
            };
            AudioEngine.playTone(440, 'sine', 0.25, 0.15);
            document.getElementById('feedback-controls').classList.remove('hidden');
            document.getElementById('main-reveal-btn').classList.add('hidden');
            showExplanation(q);
            lucide.createIcons();
            broadcastQuizState();
        }

        function showExplanation(q) {
            const panel = document.getElementById('explanation-panel');
            const textEl = document.getElementById('explanation-text');
            if (q.e && q.e.trim()) {
                textEl.textContent = escapeHtml(q.e);
                requestAnimationFrame(() => panel.classList.add('visible'));
                lucide.createIcons();
            }
        }

        function hideExplanation() {
            const panel = document.getElementById('explanation-panel');
            panel.classList.remove('visible');
        }

        function nextQuestion() { currentStep++; if (currentStep < playQuestions.length) showQuestion(); else showResult(); }

        function showResult() {
            playerScreenState = 'result';
            document.getElementById('quiz-screen').classList.add('hidden');
            document.getElementById('result-screen').classList.remove('hidden');
            document.getElementById('final-score').textContent = `${score}/${playQuestions.length}`;
            const ratio = score / (playQuestions.length || 1);
            let rank = "F", msg = "Keep Training! 💪";
            if (ratio >= 0.9) { rank = "S"; msg = "LEGENDARY! 🏆"; }
            else if (ratio >= 0.8) { rank = "A"; msg = "EXCELLENT! ⭐"; }
            else if (ratio >= 0.6) { rank = "B"; msg = "GREAT JOB! 👍"; }
            else if (ratio >= 0.4) { rank = "C"; msg = "NOT BAD! 🎯"; }
            const rankEl = document.getElementById('final-rank');
            rankEl.textContent = rank; rankEl.className = 'text-4xl font-heading rank-' + rank.toLowerCase();
            document.getElementById('final-message').textContent = msg;
            if (ratio >= 0.8) confetti({ particleCount: 200, spread: 80, origin: { y: 0.6 } });
            broadcastQuizState();
        }

        window.addEventListener('keydown', (e) => {
            if (IS_PLAYER_WINDOW) return;
            // Don't fire quiz hotkeys when import modal is open
            if (document.querySelector('.kk-import-overlay.open, .kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open')) return;
            if (isSetupMode) return;
            const quizScreen = document.getElementById('quiz-screen');
            if (quizScreen.classList.contains('hidden')) return;

            const q = playQuestions[currentStep];
            const type = q ? getQType(q) : 'mc';

            if (!isAnswering) {
                if (type === 'text') {
                    // Enter submits text answer (but only if field is focused or answer typed)
                    if (e.key === 'Enter') { e.preventDefault(); submitTextAnswer(); return; }
                } else if (type === 'order') {
                    // Enter checks order
                    if (e.key === 'Enter') { e.preventDefault(); checkOrder(); return; }
                } else if (type === 'tf') {
                    if (e.key === '1' || e.key.toLowerCase() === 't') { selectOption(0); return; }
                    if (e.key === '2' || e.key.toLowerCase() === 'f') { selectOption(1); return; }
                } else if (type === 'fill') {
                    if (['1', '2', '3', '4'].includes(e.key)) {
                        const keyIdx = parseInt(e.key) - 1;
                        const validOptions = (playQuestions[currentStep].o || []).map((opt, i) => ({ text: opt, index: i })).filter(o => o.text.trim() !== "");
                        if (keyIdx >= 0 && keyIdx < validOptions.length) {
                            selectOption(validOptions[keyIdx].index);
                        }
                        return;
                    }
                } else {
                    // mc
                    if (['1', '2', '3', '4'].includes(e.key)) {
                        const keyIdx = parseInt(e.key) - 1;
                        const validOptions = playQuestions[currentStep].o.map((opt, i) => ({ text: opt, index: i })).filter(o => o.text.trim() !== "");
                        if (keyIdx >= 0 && keyIdx < validOptions.length) {
                            selectOption(validOptions[keyIdx].index);
                        }
                        return;
                    }
                }
                if (e.key.toLowerCase() === 'r') { revealAnswer(); return; }
            }

            if ((e.key === 'Enter' || e.key === ' ') && !document.getElementById('feedback-controls').classList.contains('hidden')) { e.preventDefault(); nextQuestion(); }
        });

        const AudioEngine = {
            playTone(freq, type, duration, vol = 0.1) {
                try {
                    const ctx = new (window.AudioContext || window.webkitAudioContext)();
                    const osc = ctx.createOscillator();
                    const gain = ctx.createGain();
                    osc.type = type; osc.frequency.setValueAtTime(freq, ctx.currentTime);
                    gain.gain.setValueAtTime(vol, ctx.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
                    osc.connect(gain); gain.connect(ctx.destination);
                    osc.start(); osc.stop(ctx.currentTime + duration);
                } catch (e) { }
            },
            correct() { this.playTone(600, 'sine', 0.2); setTimeout(() => this.playTone(900, 'sine', 0.3), 100); },
            wrong() { this.playTone(250, 'sawtooth', 0.3); }
        };

        function openStudentView() {
            if (IS_PLAYER_WINDOW) return;
            window.open('index.html?player=1', 'klasskit_quiz_maker_player', 'noopener');
        }

        function buildQuizPlayerPayload() {
            const theme = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
            const title = (currentQuizName && currentQuizName.trim()) ? currentQuizName.trim() : 'Quiz Maker';
            const validCount = currentQuestions.filter(q => isQuestionValid(q)).length;

            if (isSetupMode || playerScreenState === 'landing' || playQuestions.length === 0) {
                return {
                    type: 'state-update',
                    screen: 'landing',
                    theme,
                    title,
                    desc: `${validCount} question${validCount !== 1 ? 's' : ''} ready for battle.`
                };
            }

            if (playerScreenState === 'result') {
                return {
                    type: 'state-update',
                    screen: 'result',
                    theme,
                    score,
                    total: playQuestions.length
                };
            }

            const q = playQuestions[currentStep];
            const qType = getQType(q);
            const safeQuestion = {
                type: qType,
                q: q.q || '',
                img: q.img || '',
                o: (qType === 'mc' || qType === 'fill') ? (q.o || []) : [],
                shuffledOrder: qType === 'order' ? currentShuffledOrder.map(item => ({ text: item.text })) : null
            };

            return {
                type: 'state-update',
                screen: 'quiz',
                theme,
                currentStep,
                total: playQuestions.length,
                score,
                isAnswering,
                question: safeQuestion,
                outcome: isAnswering ? playerOutcome : null,
                explanation: isAnswering && q.e ? q.e : ''
            };
        }

        function broadcastQuizState() {
            if (!bc || IS_PLAYER_WINDOW) return;
            if (broadcastRafId) return;
            broadcastRafId = requestAnimationFrame(() => {
                broadcastRafId = null;
                try {
                    bc.postMessage(buildQuizPlayerPayload());
                } catch (err) {
                    console.warn('[Quiz Maker] Broadcast error:', err);
                }
            });
        }

        let lastRenderedStepKey = null;

        function applyQuizOutcomeVisuals(type, question, outcome) {
            const container = document.getElementById('options-container');
            if (!outcome || !container) return;

            if (type === 'tf') {
                const btns = container.querySelectorAll('.tf-btn');
                btns.forEach((btn, bIdx) => {
                    btn.classList.add('dimmed');
                    if (bIdx === outcome.correctIdx) { btn.classList.remove('dimmed'); btn.classList.add('correct'); }
                    else if (outcome.kind === 'option' && bIdx === outcome.selectedIdx) { btn.classList.remove('dimmed'); btn.classList.add('wrong'); }
                });
            } else if (type === 'fill') {
                const btns = container.querySelectorAll('.fill-option');
                const validOptions = (question.o || []).map((opt, i) => ({ text: opt, index: i })).filter(o => o.text.trim() !== '');
                btns.forEach((btn, dIdx) => {
                    const originalIdx = validOptions[dIdx].index;
                    btn.classList.add('dimmed');
                    if (originalIdx === outcome.correctIdx) { btn.classList.remove('dimmed'); btn.classList.add('correct'); }
                    else if (outcome.kind === 'option' && originalIdx === outcome.selectedIdx) { btn.classList.remove('dimmed'); btn.classList.add('wrong'); }
                });
                const blank = document.getElementById('fill-blank-display');
                if (blank && question.o && question.o[outcome.correctIdx] !== undefined) {
                    blank.textContent = question.o[outcome.correctIdx];
                }
            } else if (type === 'mc') {
                const btns = container.querySelectorAll('.option-btn');
                const validOptions = (question.o || []).map((opt, i) => ({ text: opt, index: i })).filter(o => o.text.trim() !== '');
                btns.forEach((btn, dIdx) => {
                    const originalIdx = validOptions[dIdx].index;
                    btn.classList.add('dimmed');
                    if (originalIdx === outcome.correctIdx) { btn.classList.remove('dimmed'); btn.classList.add('correct'); }
                    else if (outcome.kind === 'option' && originalIdx === outcome.selectedIdx) { btn.classList.remove('dimmed'); btn.classList.add('wrong'); }
                });
            } else if (type === 'text') {
                const feedback = document.getElementById('text-answer-feedback');
                if (feedback) {
                    feedback.classList.remove('hidden');
                    const accepted = (outcome.accepted || []).map(escapeHtml).join(' / ');
                    if (outcome.kind === 'text') {
                        feedback.innerHTML = outcome.isCorrect
                            ? `<div class="correct-answer-reveal bg-green/10 border-2 border-green/30 rounded-xl px-5 py-3 text-center"><span class="font-heading text-green text-xl">CORRECT! (${escapeHtml(outcome.userText)})</span></div>`
                            : `<div class="correct-answer-reveal bg-pink/10 border-2 border-pink/30 rounded-xl px-5 py-3 text-center"><p class="font-heading text-pink text-lg">NOT QUITE (${escapeHtml(outcome.userText)})</p><p class="text-sm font-bold text-dark dark:text-white mt-1">Accepted: <span class="text-green font-black">${accepted}</span></p></div>`;
                    } else {
                        feedback.innerHTML = `<div class="correct-answer-reveal bg-blue/10 border-2 border-blue/30 rounded-xl px-5 py-3 text-center"><p class="text-sm font-bold text-dark dark:text-white">Answer: <span class="text-green font-black">${accepted}</span></p></div>`;
                    }
                }
            } else if (type === 'order') {
                const items = container.querySelectorAll('.order-item');
                (outcome.positionsCorrect || []).forEach((ok, i) => {
                    if (items[i]) items[i].classList.add(ok ? 'correct-pos' : 'wrong-pos');
                });
                if (!outcome.allCorrect && Array.isArray(outcome.correctItems) && !container.querySelector('.order-check-result')) {
                    const correctDiv = document.createElement('div');
                    correctDiv.className = 'order-check-result bg-green/10 border-2 border-green/30 rounded-xl px-4 py-3 mt-2';
                    correctDiv.innerHTML = `<p class="text-[9px] font-black text-green uppercase tracking-[0.2em] mb-1">Correct Order</p>
                        <p class="font-bold text-sm text-dark dark:text-white">${outcome.correctItems.map((item, i) => `<span class="inline-block mr-1">${i + 1}. ${escapeHtml(item)}</span>`).join(' → ')}</p>`;
                    container.appendChild(correctDiv);
                }
            }
        }

        function applyQuizPlayerState(msg) {
            if (!msg || msg.type !== 'state-update') return;
            if (msg.theme) {
                document.documentElement.classList.toggle('dark', msg.theme === 'dark');
                updateThemeUI();
            }

            const landingEl = document.getElementById('landing-screen');
            const quizEl = document.getElementById('quiz-screen');
            const resultEl = document.getElementById('result-screen');

            if (msg.screen === 'landing') {
                lastRenderedStepKey = null;
                landingEl.classList.remove('hidden');
                quizEl.classList.add('hidden');
                resultEl.classList.add('hidden');
                document.getElementById('landing-title').textContent = (msg.title || 'QUIZ READY').toUpperCase();
                document.getElementById('landing-desc').textContent = msg.desc || 'Waiting for teacher to start the quiz...';
                return;
            }

            if (msg.screen === 'result') {
                lastRenderedStepKey = null;
                playQuestions = new Array(msg.total || 0).fill({});
                score = msg.score || 0;
                showResult();
                return;
            }

            if (msg.screen === 'quiz' && msg.question) {
                landingEl.classList.add('hidden');
                resultEl.classList.add('hidden');
                quizEl.classList.remove('hidden');

                playQuestions = new Array(msg.total || 1).fill(msg.question);
                currentStep = msg.currentStep || 0;
                score = msg.score || 0;
                isAnswering = !!msg.isAnswering;

                const orderSig = msg.question.shuffledOrder ? msg.question.shuffledOrder.map(x => x.text).join('|') : '';
                const stepKey = `${currentStep}:${msg.total}:${msg.question.type}:${msg.question.q}:${msg.question.img || ''}:${orderSig}`;
                if (stepKey !== lastRenderedStepKey) {
                    renderDots();
                    showQuestion();
                    lastRenderedStepKey = stepKey;
                }

                document.getElementById('score-text').textContent = score;

                if (msg.isAnswering && msg.outcome) {
                    applyQuizOutcomeVisuals(msg.question.type, msg.question, msg.outcome);
                    if (msg.explanation) {
                        showExplanation({ e: msg.explanation });
                    }
                    lucide.createIcons();
                }
            }
        }

        if (bc) {
            bc.onmessage = (event) => {
                const msg = event && event.data;
                if (!msg) return;
                if (!IS_PLAYER_WINDOW && msg.type === 'player-ready') {
                    broadcastQuizState();
                } else if (IS_PLAYER_WINDOW && msg.type === 'state-update') {
                    applyQuizPlayerState(msg);
                }
            };
        }

        window.onload = async () => {
            initTheme();
            if (IS_PLAYER_WINDOW) {
                document.body.classList.add('player-view');
                const badge = document.getElementById('player-view-badge');
                if (badge) { badge.classList.remove('hidden'); badge.classList.add('inline-flex'); }
                document.getElementById('btn-student-view')?.classList.add('hidden');
                document.getElementById('setup-toggle')?.classList.add('hidden');
                document.getElementById('start-btn')?.classList.add('hidden');
                document.getElementById('player-waiting-note')?.classList.remove('hidden');
                document.getElementById('play-action-footer')?.classList.add('hidden');
                document.getElementById('result-actions')?.classList.add('hidden');
                lucide.createIcons();
                if (bc) bc.postMessage({ type: 'player-ready' });
                return;
            }

            await requireAuth();
            try {
                const res = await fetch('presets.json');
                PRESETS = await res.json();
                // Migration: ensure presets have explicit type (backwards compat)
                for (const key in PRESETS) {
                    migrateQuestions(PRESETS[key]);
                }
            } catch (e) {
                console.warn('Could not load presets.json:', e);
            }
            await loadData();
            lucide.createIcons();
        };