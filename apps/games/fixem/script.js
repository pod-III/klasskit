let PRESETS={};
let currentSetName='New Grammar Set',currentPassages=[],isSetupMode=false;
let setsLib=null,isHydrating=false;
let playPassages=[],currentStep=0,score=0,isChecking=false;
let passageTokens=[],errorRanges=[],clickedWords=new Set();

// ── Broadcast System ──
const IS_PLAYER_WINDOW = new URLSearchParams(location.search).has('player');
const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('fix-em-sync') : null;
let _bcThrottle = null, _bcLastTime = 0;

function broadcastState(options = {}) {
    if (!bc || IS_PLAYER_WINDOW) return;
    const now = performance.now();
    const minInterval = options.immediate ? 0 : 80;
    if (_bcThrottle) clearTimeout(_bcThrottle);
    const go = () => { _bcLastTime = performance.now(); _performBroadcast(); };
    if (now - _bcLastTime >= minInterval) go();
    else _bcThrottle = setTimeout(go, minInterval - (now - _bcLastTime));
}
function broadcastFullState() { broadcastState({ immediate: true }); }

function _performBroadcast() {
    const gameVisible = !document.getElementById('game-screen')?.classList.contains('hidden');
    const resultVisible = !document.getElementById('result-screen')?.classList.contains('hidden');
    // Capture word highlights state
    const wordStates = [];
    document.querySelectorAll('#passage-text .passage-word').forEach(el => {
        wordStates.push({ className: el.className, text: el.textContent });
    });
    bc.postMessage({
        type: 'state-update',
        gameVisible,
        resultVisible,
        currentStep,
        totalSteps: playPassages.length,
        score,
        passageHTML: document.getElementById('passage-text')?.innerHTML || '',
        passageFontSize: document.getElementById('passage-text')?.style.fontSize || '',
        passageTag: document.getElementById('passage-tag')?.textContent || '',
        passageTitle: document.getElementById('passage-title')?.textContent || '',
        explanationHTML: document.getElementById('explanation-content')?.innerHTML || '',
        explanationVisible: document.getElementById('explanation-panel')?.classList.contains('visible') || false,
        progressPct: document.getElementById('progress-bar')?.style.width || '0%',
        finalScore: document.getElementById('final-score')?.textContent || '',
        finalMessage: document.getElementById('final-message')?.textContent || '',
    });
}

if (bc && IS_PLAYER_WINDOW) {
    bc.onmessage = ({ data }) => {
        if (data.type !== 'state-update') return;
        if (window._playerRetryInterval) { clearInterval(window._playerRetryInterval); window._playerRetryInterval = null; }
        window._playerLoadingEl?.remove(); window._playerLoadingEl = null;

        // Show correct screen
        document.getElementById('landing-screen')?.classList.add('hidden');
        document.getElementById('setup-mode')?.classList.add('hidden');
        document.getElementById('play-mode')?.classList.remove('hidden');

        if (data.resultVisible) {
            document.getElementById('game-screen')?.classList.add('hidden');
            document.getElementById('result-screen')?.classList.remove('hidden');
            const fm = document.getElementById('final-message'); if (fm) fm.textContent = data.finalMessage;
            const fs = document.getElementById('final-score'); if (fs) fs.textContent = data.finalScore;
        } else if (data.gameVisible) {
            document.getElementById('result-screen')?.classList.add('hidden');
            document.getElementById('game-screen')?.classList.remove('hidden');

            const pt = document.getElementById('passage-text'); if (pt) { pt.innerHTML = data.passageHTML; if (data.passageFontSize) pt.style.fontSize = data.passageFontSize; pt.querySelectorAll('.passage-word').forEach(el => { el.style.pointerEvents = 'none'; el.onclick = null; }); }
            const tag = document.getElementById('passage-tag'); if (tag) tag.textContent = data.passageTag;
            const title = document.getElementById('passage-title'); if (title) title.textContent = data.passageTitle;
            const pb = document.getElementById('progress-bar'); if (pb) pb.style.width = data.progressPct;
            const st = document.getElementById('score-text'); if (st) st.textContent = data.score;
            const pt2 = document.getElementById('progress-text'); if (pt2) pt2.textContent = `${data.currentStep + 1}/${data.totalSteps}`;

            const expPanel = document.getElementById('explanation-panel');
            if (expPanel) { if (data.explanationVisible) expPanel.classList.add('visible'); else expPanel.classList.remove('visible'); }
            const expContent = document.getElementById('explanation-content'); if (expContent) expContent.innerHTML = data.explanationHTML;

            // Hide host-only controls
            document.getElementById('main-check-btn')?.style.setProperty('display', 'none');
            document.getElementById('feedback-controls')?.style.setProperty('display', 'none');
            document.getElementById('click-hint')?.style.setProperty('display', 'none');
        } else {
            document.getElementById('game-screen')?.classList.add('hidden');
            document.getElementById('result-screen')?.classList.add('hidden');
        }

        const sd = document.getElementById('student-info-display');
        if (sd) sd.textContent = data.gameVisible ? `${data.currentStep + 1} / ${data.totalSteps} · Score ${data.score}` : (data.resultVisible ? 'Done!' : 'Waiting...');
    };
}

function initTheme(){const rawSaved=localStorage.getItem('theme_hub');let saved=rawSaved;try{saved=rawSaved?JSON.parse(rawSaved):null;}catch(_){}if(saved==='dark'||(saved!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark');updateThemeUI();}
function toggleTheme(){const isDark=document.documentElement.classList.toggle('dark');localStorage.setItem('theme_hub',JSON.stringify(isDark?'dark':'light'));updateThemeUI();}
function updateThemeUI(){const isDark=document.documentElement.classList.contains('dark');const icon=document.getElementById('theme-icon');if(icon){icon.outerHTML=`<i data-lucide="${isDark?'sun':'moon'}" id="theme-icon" class="w-3.5 h-3.5"></i>`;lucide.createIcons();}}

function toggleMode(target){isSetupMode=target==='setup'?true:(target==='play'?false:!isSetupMode);const setup=document.getElementById('setup-mode'),play=document.getElementById('play-mode'),toggleBtn=document.getElementById('setup-toggle'),icon=toggleBtn?.querySelector('[data-lucide], svg');if(isSetupMode){setup.classList.remove('hidden');setup.classList.add('grid');play.classList.add('hidden');toggleBtn.querySelector('span').textContent='PLAY';if(icon)icon.outerHTML='<i data-lucide="play" class="w-3.5 h-3.5"></i>';if(setsLib)setsLib.renderBar();updateLandingHeader();renderEditor();}else{setup.classList.add('hidden');setup.classList.remove('grid');play.classList.remove('hidden');toggleBtn.querySelector('span').textContent='SETUP';if(icon)icon.outerHTML='<i data-lucide="settings" class="w-3.5 h-3.5"></i>';resetGameState();}lucide.createIcons();}

function makeDefaultPassage(){return{id:'p_'+Date.now(),title:'',level:'A1',text:'',errors:[{errorText:'',correction:'',explanation:''}]};}

function updateCollectionName(name){currentSetName=name;saveData();}

function updateLandingHeader(){
    const nameInput=document.getElementById('set-name-input');
    if(nameInput&&document.activeElement!==nameInput)nameInput.value=currentSetName||'';
    const landingTitle=document.getElementById('landing-title'),landingDesc=document.getElementById('landing-desc'),startBtn=document.getElementById('start-btn');
    const cnt=currentPassages.filter(p=>isPassageValid(p)).length;
    if(landingTitle)landingTitle.textContent=(currentSetName&&currentSetName.trim())?currentSetName.trim().toUpperCase():(cnt>0?'GRAMMAR BATTLE':'READY');
    if(landingDesc){
        landingDesc.textContent=cnt>0
            ?`${cnt} passage${cnt!==1?'s':''} ready. Can you spot all the errors?`
            :'Add passages in SETUP or load a saved set to begin!';
    }
    if(startBtn)startBtn.disabled=cnt===0;
}

function isPassageValid(p){return p.title.trim()&&p.text.trim()&&p.errors.some(e=>e.errorText.trim()&&e.correction.trim());}

function addPassage(){currentPassages.push(makeDefaultPassage());saveData();renderEditor();setTimeout(()=>{const editor=document.getElementById('passages-editor');editor.scrollTop=editor.scrollHeight;},50);}
function removePassage(idx){if(currentPassages.length<=1)return;currentPassages.splice(idx,1);saveData();renderEditor();}
function duplicatePassage(idx){const p=currentPassages[idx];const copy=JSON.parse(JSON.stringify(p));copy.id='p_'+Date.now();currentPassages.splice(idx+1,0,copy);saveData();renderEditor();}
function addError(pIdx){currentPassages[pIdx].errors.push({errorText:'',correction:'',explanation:''});saveData();renderEditor();}
function removeError(pIdx,eIdx){const p=currentPassages[pIdx];if(p.errors.length<=1)return;p.errors.splice(eIdx,1);saveData();renderEditor();}
function updatePassageField(pIdx,field,val){currentPassages[pIdx][field]=val;saveData();}
function updateErrorField(pIdx,eIdx,field,val){currentPassages[pIdx].errors[eIdx][field]=val;saveData();}

function renderEditor(){const container=document.getElementById('passages-editor');container.innerHTML='';currentPassages.forEach((p,idx)=>{const card=document.createElement('div');card.className='bg-chalk dark:bg-slate-800 border-2 border-dark dark:border-slate-600 rounded-xl shadow-hard-sm relative group';card.innerHTML=`<div class="flex items-center gap-3 px-5 pt-4 pb-3 border-b-2 border-dark/10 dark:border-slate-700"><span class="w-8 h-8 rounded-lg bg-orange text-white flex items-center justify-center font-heading text-base border-2 border-dark shadow-hard-sm shrink-0">${idx+1}</span><input type="text" value="${escapeHtml(p.title)}" oninput="updatePassageField(${idx},'title',this.value)" placeholder="Passage title..." class="flex-1 bg-transparent border-b-2 border-slate-200 dark:border-slate-600 focus:border-orange outline-none font-heading text-base text-dark dark:text-white placeholder-slate-300 min-w-0"><select onchange="updatePassageField(${idx},'level',this.value)" class="type-select text-[10px] font-black uppercase tracking-widest bg-chalk dark:bg-slate-700 border-2 border-dark/15 dark:border-slate-600 rounded-lg px-2 py-1 text-dark dark:text-white cursor-pointer focus:outline-none focus:border-orange"><option value="A1" ${p.level==='A1'?'selected':''}>A1</option><option value="A2" ${p.level==='A2'?'selected':''}>A2</option><option value="B1" ${p.level==='B1'?'selected':''}>B1</option><option value="B1+" ${p.level==='B1+'?'selected':''}>B1+</option><option value="B2" ${p.level==='B2'?'selected':''}>B2</option><option value="B2+" ${p.level==='B2+'?'selected':''}>B2+</option><option value="C1" ${p.level==='C1'?'selected':''}>C1</option><option value="C2" ${p.level==='C2'?'selected':''}>C2</option></select><span class="flex-1"></span><div class="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"><button onclick="duplicatePassage(${idx})" class="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-blue hover:bg-blue/10 shrink-0" title="Duplicate"><i data-lucide="copy" class="w-4 h-4"></i></button><button onclick="removePassage(${idx})" class="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-pink hover:bg-pink/10 shrink-0" title="Remove"><i data-lucide="x" class="w-4 h-4"></i></button></div></div><div class="px-5 pt-3 pb-2"><textarea oninput="updatePassageField(${idx},'text',this.value)" placeholder="Type the passage text here..." class="w-full bg-white dark:bg-slate-900 border-2 border-dark/20 dark:border-slate-600 rounded-xl px-4 py-3 font-bold text-base text-dark dark:text-white focus:outline-none focus:border-orange dark:focus:border-orange shadow-inner resize-none transition-colors" rows="3">${escapeHtml(p.text)}</textarea></div><div class="px-5 pb-3"><p class="text-[9px] font-black text-pink uppercase tracking-[0.2em] mb-2">Errors</p><div class="space-y-2">${p.errors.map((e,eIdx)=>`<div class="flex items-center gap-2"><input type="text" value="${escapeHtml(e.errorText)}" oninput="updateErrorField(${idx},${eIdx},'errorText',this.value)" placeholder="Error text" class="flex-1 bg-white dark:bg-slate-900 border-2 border-pink/30 dark:border-pink/20 rounded-lg px-3 py-1.5 font-bold text-sm text-dark dark:text-slate-200 focus:outline-none focus:border-pink transition-colors"><span class="text-slate-400 font-black text-xs">→</span><input type="text" value="${escapeHtml(e.correction)}" oninput="updateErrorField(${idx},${eIdx},'correction',this.value)" placeholder="Correction" class="flex-1 bg-white dark:bg-slate-900 border-2 border-green/30 dark:border-green/20 rounded-lg px-3 py-1.5 font-bold text-sm text-dark dark:text-slate-200 focus:outline-none focus:border-green transition-colors">${p.errors.length>1?`<button onclick="removeError(${idx},${eIdx})" class="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:text-pink shrink-0"><i data-lucide="x" class="w-3.5 h-3.5"></i></button>`:''}</div><textarea oninput="updateErrorField(${idx},${eIdx},'explanation',this.value)" placeholder="Explanation (optional)" class="w-full bg-blue/5 dark:bg-blue/5 border-2 border-blue/20 dark:border-blue/30 rounded-lg px-3 py-1.5 font-semibold text-xs text-dark dark:text-slate-200 focus:outline-none focus:border-blue resize-none transition-colors placeholder-slate-400" rows="1">${escapeHtml(e.explanation||'')}</textarea>`).join('')}</div><button onclick="addError(${idx})" class="mt-2 text-xs font-black text-pink hover:text-pink/80 flex items-center gap-1"><i data-lucide="plus" class="w-3 h-3"></i> Add error</button></div>`;container.appendChild(card);});lucide.createIcons();}

function getFixEmWorkspace(){
    return {
        name: currentSetName || 'Untitled Grammar Set',
        passages: Array.isArray(currentPassages) ? currentPassages : [],
        updatedAt: Date.now()
    };
}

async function applyFixEmWorkspace(ws, ctx = {}){
    isHydrating = true;
    try {
        const src = ws && typeof ws === 'object' ? ws : {};
        currentSetName = ctx?.record?.title || src.name || src.title || 'New Grammar Set';
        currentPassages = Array.isArray(src.passages) && src.passages.length > 0
            ? JSON.parse(JSON.stringify(src.passages))
            : [makeDefaultPassage()];
        updateLandingHeader();
        if (isSetupMode) renderEditor();
    } finally {
        isHydrating = false;
    }
}

function saveData(){
    updateLandingHeader();
    if (!isHydrating && setsLib) setsLib.markDirty();
}

async function loadData(){
    if (!window.KlassKitSets || typeof window.KlassKitSets.create !== 'function') {
        if (currentPassages.length === 0) currentPassages = [makeDefaultPassage()];
        updateLandingHeader();
        return;
    }

    setsLib = window.KlassKitSets.create({
        id: 'fix-em',
        appId: 'fix-em',
        title: 'Saved Grammar Sets',
        accentColor: 'orange',
        unitLabel: 'grammar set',
        unitLabelPlural: 'grammar sets',
        untitledLabel: 'Untitled Grammar Set',
        unsavedSessionLabel: 'Unsaved Grammar Set',
        mountBar: '#sets-library-slot',
        inlineLibrary: true,
        enableCtrlS: true,
        storageKey: 'kk_fix_em_ws',
        libraryKey: 'kk_fix_em_sets',
        metaKey: 'kk_fix_em_meta',
        cloudToolKey: 'fix_em',
        useToolSetsTable: true,
        getWorkspace: getFixEmWorkspace,
        serializeSet: (ws, title) => ({
            name: title,
            passages: Array.isArray(ws.passages) ? ws.passages : [],
            timestamp: Date.now()
        }),
        deserializeSet: (rec) => ({
            name: rec.title || rec.name || 'Untitled Grammar Set',
            passages: Array.isArray(rec.passages) && rec.passages.length > 0 ? rec.passages : [makeDefaultPassage()]
        }),
        getSetMeta: (s) => {
            const cnt = Array.isArray(s.passages) ? s.passages.filter(p => isPassageValid(p)).length : 0;
            return `${cnt} passage${cnt === 1 ? '' : 's'}`;
        },
        isWorkspacePristine: (ws) => !Array.isArray(ws?.passages) || ws.passages.every(p => !p.title?.trim() && !p.text?.trim()),
        applyWorkspace: applyFixEmWorkspace,
        createBlankWorkspace: async () => {
            isHydrating = true;
            try {
                currentSetName = 'New Grammar Set';
                currentPassages = [makeDefaultPassage()];
                updateLandingHeader();
                if (isSetupMode) renderEditor();
            } finally {
                isHydrating = false;
            }
        },
        onStateChange: (st) => {
            if (st && st.currentId !== null && st.currentTitle && document.activeElement?.id !== 'set-name-input') {
                currentSetName = st.currentTitle;
                updateLandingHeader();
            }
        },
        legacyImport: async () => {
            const rawLegacyCol = localStorage.getItem('fix_em_collections');
            const legacyId = localStorage.getItem('fix_em_last_id');
            const rawProg = localStorage.getItem('prog_fix_em');

            const importedSets = [];
            let workspace = null;
            let activeId = null;

            const ingestCollections = (cols, lastId) => {
                if (!Array.isArray(cols)) return;
                for (const c of cols) {
                    if (!c || typeof c !== 'object') continue;
                    importedSets.push({
                        id: c.id || ('fixem_' + importedSets.length),
                        title: c.name || 'Untitled Grammar Set',
                        name: c.name || 'Untitled Grammar Set',
                        passages: Array.isArray(c.passages) ? c.passages : [],
                        createdAt: c.timestamp || Date.now(),
                        updated: c.timestamp || Date.now(),
                        updatedAt: c.timestamp || Date.now(),
                        timestamp: c.timestamp || Date.now()
                    });
                }
                if (lastId) activeId = lastId;
                const active = cols.find(c => String(c.id) === String(lastId)) || cols[0];
                if (active && !workspace) {
                    workspace = { name: active.name || 'Untitled Grammar Set', passages: active.passages || [], updatedAt: active.timestamp || Date.now() };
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
                return {
                    workspace: raw.workspace,
                    sets: Array.isArray(raw.sets) ? raw.sets : [],
                    meta: raw.meta,
                    deletedIds: raw.deletedIds
                };
            }
            if (Array.isArray(raw.collections)) {
                const mappedSets = raw.collections.map((c, idx) => ({
                    id: c.id || `cloud_fixem_${idx}`,
                    title: c.name || c.title || 'Untitled Grammar Set',
                    name: c.name || c.title || 'Untitled Grammar Set',
                    passages: Array.isArray(c.passages) ? c.passages : [],
                    createdAt: c.timestamp || Date.now(),
                    updated: c.timestamp || raw.updatedAt || Date.now(),
                    updatedAt: c.timestamp || raw.updatedAt || Date.now(),
                    timestamp: c.timestamp || Date.now()
                }));
                const active = raw.collections.find(c => String(c.id) === String(raw.lastId)) || raw.collections[0];
                return {
                    sets: mappedSets,
                    workspace: active ? { name: active.name || 'Untitled Grammar Set', passages: active.passages || [], updatedAt: raw.updatedAt || 0 } : null,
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
                    name: s.title || s.name || 'Untitled Grammar Set',
                    passages: Array.isArray(s.passages) ? s.passages : [],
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
            await applyFixEmWorkspace(boot.workspace, { source: 'local', record: boot.activeSet });
        } else {
            currentSetName = 'New Grammar Set';
            currentPassages = [makeDefaultPassage()];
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

function loadPreset(key,title){
    if(PRESETS[key]){
        currentSetName = title || key;
        currentPassages = JSON.parse(JSON.stringify(PRESETS[key]));
        if(setsLib){
            setsLib.detachActiveSet();
            setsLib.setActive(null, currentSetName, true);
        }
        saveData();
        renderEditor();
        AudioEngine.playTone(800,'sine',0.1);
    }
}
function saveAndPlay(){saveData();toggleMode('play');}

function resetGameState(){currentStep=0;score=0;isChecking=false;clickedWords=new Set();document.getElementById('landing-screen').classList.remove('hidden');document.getElementById('game-screen').classList.add('hidden');document.getElementById('result-screen').classList.add('hidden');document.getElementById('feedback-controls').classList.add('hidden');document.getElementById('main-check-btn').classList.remove('hidden');const hint=document.getElementById('click-hint');if(hint)hint.classList.remove('hidden');}

async function startGame(){const validP=currentPassages.filter(p=>isPassageValid(p));if(validP.length===0){await showAlertModal("Please add some passages in SETUP before starting!",{title:"No Passages",icon:"help-circle",iconColor:"orange"});toggleMode('setup');return;}playPassages=validP;currentStep=0;score=0;isChecking=false;document.getElementById('landing-screen').classList.add('hidden');document.getElementById('result-screen').classList.add('hidden');document.getElementById('game-screen').classList.remove('hidden');renderDots();showPassage();}

function renderDots(){const container=document.getElementById('dots-container');container.innerHTML='';playPassages.forEach((_,idx)=>{const dot=document.createElement('div');dot.className='dot';dot.id=`dot-${idx}`;container.appendChild(dot);});updateProgressBar();}
function updateDots(){playPassages.forEach((_,idx)=>{const dot=document.getElementById(`dot-${idx}`);if(!dot)return;if(idx<currentStep)dot.className='dot completed';else if(idx===currentStep)dot.className='dot active';else dot.className='dot';});updateProgressBar();}
function updateProgressBar(){const bar=document.getElementById('progress-bar');if(!bar)return;if(playPassages.length===0){bar.style.width='0%';return;}const pct=((currentStep+1)/playPassages.length)*100;bar.style.width=pct+'%';}

function fitText(el,container,max,min){if(!el||!container)return;let size=max;el.style.fontSize=size+'px';const isOverflowing=()=>el.scrollHeight>container.clientHeight||el.scrollWidth>container.clientWidth;while(isOverflowing()&&size>min){size-=1;el.style.fontSize=size+'px';}}


function showPassage(){isChecking=false;clickedWords=new Set();setTimeout(()=>broadcastState(),0);const p=playPassages[currentStep];document.getElementById('progress-text').textContent=`${currentStep+1}/${playPassages.length}`;document.getElementById('score-text').textContent=score;document.getElementById('feedback-controls').classList.add('hidden');document.getElementById('main-check-btn').classList.remove('hidden');hideExplanation();const hint=document.getElementById('click-hint');if(hint)hint.classList.remove('hidden');document.getElementById('passage-tag').textContent=`#${currentStep+1} · ${p.level}`;document.getElementById('passage-title').textContent=p.title;updateDots();const passageEl=document.getElementById('passage-text');passageTokens=[];let wordIdx=0,charPos=0;const parts=p.text.split(/(\s+)/);let html='';for(const part of parts){if(/^\s+$/.test(part)){charPos+=part.length;html+=part;}else{passageTokens.push({text:part,wordIdx,charStart:charPos,charEnd:charPos+part.length});html+=`<span class="passage-word clickable" data-word-idx="${wordIdx}" onclick="toggleWord(${wordIdx})">${escapeHtml(part)}</span>`;wordIdx++;charPos+=part.length;}}passageEl.innerHTML=html;fitText(passageEl,document.getElementById('passage-fit-container'),32,14);const validErrors=p.errors.filter(e=>e.errorText.trim()&&e.correction.trim());errorRanges=findErrorRanges(p.text,validErrors,passageTokens);}

function findErrorRanges(text,errors,tokens){const ranges=[];let searchStart=0;for(const error of errors){const idx=text.toLowerCase().indexOf(error.errorText.toLowerCase(),searchStart);if(idx>=0){const endIdx=idx+error.errorText.length;let startWord=-1,endWord=-1;for(const token of tokens){if(token.charEnd>idx&&token.charStart<endIdx){if(startWord===-1)startWord=token.wordIdx;endWord=token.wordIdx;}}if(startWord>=0){ranges.push({error,startWord,endWord});searchStart=endIdx;}}}return ranges;}

function toggleWord(idx){if(isChecking)return;const el=document.querySelector(`[data-word-idx="${idx}"]`);if(!el)return;if(clickedWords.has(idx)){clickedWords.delete(idx);el.classList.remove('selected');}else{clickedWords.add(idx);el.classList.add('selected');AudioEngine.playTone(500,'sine',0.05);}}

function checkAnswers(){if(isChecking)return;isChecking=true;const hint=document.getElementById('click-hint');if(hint)hint.classList.add('hidden');let foundCount=0;const errorWordSet=new Set();errorRanges.forEach(range=>{const allClicked=[];for(let w=range.startWord;w<=range.endWord;w++){allClicked.push(clickedWords.has(w));errorWordSet.add(w);}const isFound=allClicked.every(Boolean);if(isFound)foundCount++;for(let w=range.startWord;w<=range.endWord;w++){const el=document.querySelector(`[data-word-idx="${w}"]`);if(el){el.classList.remove('clickable','selected');el.classList.add(isFound?'marked-found':'marked-missed');}}});clickedWords.forEach(w=>{if(!errorWordSet.has(w)){const el=document.querySelector(`[data-word-idx="${w}"]`);if(el){el.classList.remove('clickable','selected');el.classList.add('marked-wrong');}}});document.querySelectorAll('.passage-word.clickable').forEach(el=>el.classList.remove('clickable'));const errors=errorRanges.map(r=>r.error);const explanationContent=document.getElementById('explanation-content');const explanationHTML=errors.map((e,i)=>{const range=errorRanges[i];const isFound=range&&range.startWord>=0&&Array.from({length:range.endWord-range.startWord+1},(_,w)=>clickedWords.has(range.startWord+w)).every(Boolean);return `<div class="mb-2 last:mb-0"><div class="flex items-center gap-2 mb-0.5"><i data-lucide="${isFound?'check-circle':'x-circle'}" class="w-3.5 h-3.5 ${isFound?'text-green':'text-pink'}"></i><span class="text-xs font-black ${isFound?'text-green':'text-pink'} uppercase tracking-widest">${isFound?'FOUND':'MISSED'}</span></div><p class="text-sm font-bold text-dark dark:text-white">"${escapeHtml(e.errorText)}" → "${escapeHtml(e.correction)}"</p>${e.explanation?`<p class="text-xs text-slate-500 dark:text-slate-400 font-semibold mt-0.5">${escapeHtml(e.explanation)}</p>`:''}</div>`;}).join('');explanationContent.innerHTML=explanationHTML;showExplanation();score+=foundCount;document.getElementById('score-text').textContent=score;document.getElementById('feedback-controls').classList.remove('hidden');document.getElementById('main-check-btn').classList.add('hidden');if(foundCount>0){AudioEngine.correct();confetti({particleCount:80,spread:70,origin:{y:0.7},colors:['#00E676','#FF8C42','#2979FF']});}else{AudioEngine.wrong();}lucide.createIcons();}


function showExplanation(){const panel=document.getElementById('explanation-panel');requestAnimationFrame(()=>{panel.classList.add('visible');broadcastState({immediate:true});});}
function hideExplanation(){const panel=document.getElementById('explanation-panel');panel.classList.remove('visible');}
function nextPassage(){currentStep++;if(currentStep<playPassages.length)showPassage();else showResult();}
function showResult(){document.getElementById('game-screen').classList.add('hidden');document.getElementById('result-screen').classList.remove('hidden');setTimeout(()=>broadcastState({immediate:true}),0);const totalErrors=playPassages.reduce((sum,p)=>sum+p.errors.filter(e=>e.errorText.trim()&&e.correction.trim()).length,0);document.getElementById('final-score').textContent=`${score}/${totalErrors}`;const ratio=score/(totalErrors||1);let rank="F",msg="Keep Training! 💪";if(ratio>=0.9){rank="S";msg="LEGENDARY! 🏆";}else if(ratio>=0.8){rank="A";msg="EXCELLENT! ⭐";}else if(ratio>=0.6){rank="B";msg="GREAT JOB! 👍";}else if(ratio>=0.4){rank="C";msg="NOT BAD! 🎯";}const rankEl=document.getElementById('final-rank');rankEl.textContent=rank;rankEl.className='text-4xl font-heading rank-'+rank.toLowerCase();document.getElementById('final-message').textContent=msg;if(ratio>=0.8)confetti({particleCount:200,spread:80,origin:{y:0.6}});}

function escapeHtml(str){if(!str)return'';return str.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#039;");}

window.addEventListener('keydown',(e)=>{if(document.querySelector('.kk-import-overlay.open, .kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open, .kk-sets-confirm-overlay.open'))return;if(isSetupMode)return;const gameScreen=document.getElementById('game-screen');if(gameScreen.classList.contains('hidden'))return;if(!isChecking){if(e.key.toLowerCase()==='r'||e.key==='Enter'){e.preventDefault();checkAnswers();return;}}if((e.key==='Enter'||e.key===' ')&&!document.getElementById('feedback-controls').classList.contains('hidden')){e.preventDefault();nextPassage();return;}});

const AudioEngine={playTone(freq,type,duration,vol=0.1){try{const ctx=new(window.AudioContext||window.webkitAudioContext)();const osc=ctx.createOscillator();const gain=ctx.createGain();osc.type=type;osc.frequency.setValueAtTime(freq,ctx.currentTime);gain.gain.setValueAtTime(vol,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+duration);osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+duration);}catch(e){}},correct(){this.playTone(600,'sine',0.2);setTimeout(()=>this.playTone(900,'sine',0.3),100);},wrong(){this.playTone(250,'sawtooth',0.3);}};

// ── Bulk Import ──
const VALID_LEVELS = ['A1', 'A2', 'B1', 'B1+', 'B2', 'B2+', 'C1', 'C2'];
let fixEmBulkModal = null;

const FIXEM_IMPORT_TEMPLATE = `// ============================================================
//  KLASSKIT FIX-EM (GRAMMAR ERROR HUNT) BULK IMPORT TEMPLATE
//  Classroom error-spotting game: students tap grammar mistakes in a passage.
//  Lines starting with // or single # are ignored comments.
// ============================================================
//
// Format per passage (separate passages with a blank line or ---):
// ## Passage Title        (optional, defaults to "Imported Passage")
// @A1                     (optional CEFR level: A1, A2, B1, B1+, B2, B2+, C1, C2)
// Passage text line(s) containing the grammar mistakes exactly as shown.
// - wrong text = right text
// > Explanation note      (optional, attaches to the error line above)

## My Daily Routine
@A1
Every day, I gets up at 7:00 AM. I eats breakfast with my family before school.
- gets up = get up
> First-person "I" takes the base verb without -s.
- eats = eat
> Same subject-verb agreement rule applies here.

---

## At the Supermarket
@A1
Today, Sarah and John is at the supermarket. They wants to buy fresh apples.
- is = are
> A plural subject ("Sarah and John") uses "are".
- wants = want
> "They" takes the plural verb form without -s.`;

const FIXEM_IMPORT_SAMPLE = `## My Daily Routine
@A1
Every day, I gets up at 7:00 AM. I eats breakfast with my family before school.
- gets up = get up
> First-person "I" takes the base verb without -s.
- eats = eat
> Same subject-verb agreement rule applies here.

---

## At the Supermarket
@A1
Today, Sarah and John is at the supermarket. They wants to buy fresh apples.
- is = are
> A plural subject ("Sarah and John") uses "are".
- wants = want
> "They" takes the plural verb form without -s.`;

function parseBulkImport(text) {
    const passages = [];
    const warnings = [];
    const normalized = String(text || '').replace(/\r\n?/g, '\n');
    const blocks = normalized.split(/\n(?:\s*---+\s*\n|\s*\n+)/);

    for (let blockIdx = 0; blockIdx < blocks.length; blockIdx++) {
        const block = blocks[blockIdx];
        const lines = block
            .split('\n')
            .map(l => l.trim())
            .filter(l => l && !l.startsWith('//') && !(l.startsWith('#') && !l.startsWith('##')));
        if (lines.length === 0) continue;

        let title = '';
        let level = 'A1';
        let passageText = '';
        const errors = [];
        let currentError = null;

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];

            if (line.startsWith('##')) {
                title = line.slice(2).trim();
                continue;
            }

            if (line.startsWith('@')) {
                const lvl = line.slice(1).trim().toUpperCase();
                if (VALID_LEVELS.includes(lvl)) {
                    level = lvl;
                } else {
                    warnings.push(`Passage ${passages.length + 1}: Unknown level "@${lvl}" — defaulted to A1.`);
                }
                continue;
            }

            if (line.startsWith('>')) {
                const expl = line.slice(1).trim();
                if (currentError) {
                    currentError.explanation = expl;
                } else {
                    warnings.push(`Passage ${passages.length + 1}: Explanation ">" found before any error line — ignored.`);
                }
                continue;
            }

            if (line.startsWith('-')) {
                const rest = line.slice(1).trim();
                const eqIdx = rest.indexOf('=');
                let errorText, correction;
                if (eqIdx >= 0) {
                    errorText = rest.slice(0, eqIdx).trim();
                    correction = rest.slice(eqIdx + 1).trim();
                } else {
                    errorText = rest;
                    correction = '';
                    warnings.push(`Passage ${passages.length + 1}: Error "${errorText.slice(0, 30)}" has no "= correction" — left empty.`);
                }
                currentError = { errorText, correction, explanation: '' };
                errors.push(currentError);
                continue;
            }

            if (line.startsWith('=')) {
                const corr = line.slice(1).trim();
                if (currentError && !currentError.correction) {
                    currentError.correction = corr;
                } else {
                    warnings.push(`Passage ${passages.length + 1}: Correction "=" found without a preceding "-" error line — ignored.`);
                }
                continue;
            }

            passageText += (passageText ? ' ' : '') + line;
        }

        if (!passageText && errors.length === 0 && !title) continue;
        if (!passageText) {
            warnings.push(`Passage ${passages.length + 1}: No passage text found — skipped.`);
            continue;
        }
        if (errors.length === 0) {
            warnings.push(`Passage ${passages.length + 1}: No errors defined — passage will have a blank error entry.`);
            errors.push({ errorText: '', correction: '', explanation: '' });
        }

        passages.push({
            id: 'p_imp_' + Date.now() + '_' + passages.length,
            title: title || `Imported Passage ${passages.length + 1}`,
            level,
            text: passageText,
            errors
        });
    }

    const levelTones = (window.KlassKitBulkImport && window.KlassKitBulkImport.LEVEL_TONES) || {};
    const badges = passages.map((p) => {
        const errCount = p.errors.filter(e => e.errorText.trim() && e.correction.trim()).length;
        return {
            tag: p.level,
            label: p.title,
            meta: `${errCount}E`,
            tone: levelTones[p.level] || 'blue',
            title: p.title
        };
    });

    return { items: passages, passages, warnings, badges };
}

function ensureFixEmBulkModal() {
    if (fixEmBulkModal || !window.KlassKitBulkImport) return fixEmBulkModal;
    fixEmBulkModal = window.KlassKitBulkImport.create({
        id: 'fixem-bulk-import-overlay',
        title: 'Fix-Em Bulk Import',
        subtitle: 'Grammar error-hunt passages — copy AI template or paste below',
        accentColor: 'orange',
        unitLabel: 'passage',
        unitLabelPlural: 'passages',
        confirmText: 'Import Passages',
        guideItems: [
            { label: 'Passage Title', syntax: '## My Daily Routine', color: 'orange', desc: 'Optional title for the passage card.' },
            { label: 'CEFR Level', syntax: '@A1 … @B2+', color: 'blue', desc: 'Optional level tag (defaults to A1).' },
            { label: 'Passage & Errors', syntax: 'I gets up at 7.\n- gets up = get up\n> Rule note', color: 'green', desc: 'Exact error text = correction, plus optional > explanation.' }
        ],
        tips: [
            '<strong>Separator:</strong> Leave a blank line or write <code>---</code> between passages.',
            '<strong>Comments:</strong> Lines starting with <code>//</code> or single <code>#</code> are ignored.'
        ],
        placeholder: '## My Daily Routine\n@A1\nEvery day, I gets up at 7:00 AM.\n- gets up = get up\n> "I" uses the base verb.',
        template: FIXEM_IMPORT_TEMPLATE,
        sample: FIXEM_IMPORT_SAMPLE,
        options: [
            { id: 'replaceExisting', label: 'Replace existing passages in this set', defaultChecked: false }
        ],
        parse: parseBulkImport,
        onCopyTemplate: () => AudioEngine.playTone(600, 'sine', 0.1),
        onImport: (result, opts) => {
            const items = result.items || [];
            if (!items.length) return false;

            const existing = opts && opts.replaceExisting ? [] : currentPassages.filter(p => isPassageValid(p));
            currentPassages = [...existing, ...items];

            saveData();
            renderEditor();
            AudioEngine.playTone(700, 'sine', 0.15);
            setTimeout(() => AudioEngine.playTone(900, 'sine', 0.15), 120);

            setTimeout(() => {
                const editor = document.getElementById('passages-editor');
                if (editor) editor.scrollTop = editor.scrollHeight;
            }, 100);
            return true;
        }
    });
    return fixEmBulkModal;
}

function openImportModal() {
    const modal = ensureFixEmBulkModal();
    if (modal) modal.open();
}

function closeImportModal() {
    if (fixEmBulkModal) fixEmBulkModal.close();
}

window.onload=async()=>{
    if (IS_PLAYER_WINDOW) {
        document.title = 'Student View | Fix-Em';
        document.getElementById('btn-open-player')?.style.setProperty('display','none');
        document.getElementById('setup-toggle')?.style.setProperty('display','none');
        document.getElementById('player-toolbar')?.classList.remove('hidden');
        document.getElementById('play-mode')?.classList.remove('hidden');
        document.getElementById('setup-mode')?.classList.add('hidden');
        initTheme();
        lucide.createIcons();
        const loadingEl = document.createElement('div');
        loadingEl.className = 'fixed top-4 right-4 z-[9999] flex items-center gap-2 px-4 py-2.5 bg-white/95 border-2 border-dark rounded-full shadow-hard backdrop-blur-sm';
        loadingEl.innerHTML = `<svg class="w-4 h-4 animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M12 2a10 10 0 1 0 10 10"/></svg><span class="font-bold text-xs text-slate-500 uppercase tracking-widest">Connecting...</span>`;
        document.body.appendChild(loadingEl);
        window._playerLoadingEl = loadingEl;
        const ping = () => bc?.postMessage({ type: 'player-ready' });
        ping(); window._playerRetryInterval = setInterval(ping, 2000);
        return;
    }
    await requireAuth();
    initTheme();
    try{const res=await fetch('presets.json');PRESETS=await res.json();}catch(e){console.warn('Could not load presets.json:',e);}
    await loadData();
    lucide.createIcons();
    if (bc) bc.onmessage = (evt) => { if (evt.data?.type === 'player-ready') broadcastFullState(); };
    document.getElementById('btn-open-player')?.addEventListener('click', () => {
        window.open(location.pathname + '?player=1', 'fixem-student', 'width=1280,height=800,menubar=no,toolbar=no,location=no,status=no');
    });
};
