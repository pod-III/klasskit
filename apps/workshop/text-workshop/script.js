/* =====================================================================
   KLASSKIT TEXT STUDIO — CLIENT-SIDE TEXT & OCR WORKSHOP ENGINE
   - Quick / Custom dual-mode UX (default Quick, persisted in kk_text-workshop_mode)
   - 7 Workspaces: OCR Lab, Readability & CEFR, Feedback Diff,
     Clean/Format/Case, ELT Warm-Ups, Speech Pacer, Toolkit
   - Full Instant List cross-app handoff & legacy pages/*.html hash routing
   - 100% browser-local processing; OCR images stay in memory only
   ===================================================================== */
(() => {
  'use strict';

  /* ---------------- CONSTANTS & HOISTED REGEXES ---------------- */
  const TOOL_ID = 'text-workshop';
  const MODE_KEY = 'kk_text-workshop_mode';
  const SNIPPETS_KEY = 'klasskit_text-workshop_snippets_v1';
  const LEGACY_LAB_KEY = 'klasskit_text_lab_v1';
  const LEGACY_PROG_KEYS = ['prog_workshop_formatter', 'prog_workshop_case', 'prog_workshop_analyzer'];
  const SOUND_KEY = 'sound_text-workshop';

  const INSTANT_LIST_HANDOFF_KEY = 'klasskit_instant_list_handoff_v1';
  const INSTANT_LIST_SETS_KEY = 'klasskit_instant_list_sets_v1';
  const INSTANT_LIST_STATE_KEY = 'klasskit_wordlist_v1';
  const INSTANT_LIST_LEGACY_STATE_KEY = 'klasskit_instant-list_v1';

  const TESSERACT_CDN = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
  const PDFLIB_CDN = 'https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js';

  const VALID_TABS = ['ocr', 'analyze', 'diff', 'clean', 'elt', 'speech', 'utils'];
  const VALID_CLEAN_TABS = ['formatter', 'cleaner', 'case'];
  const HASH_ROUTES = {
    ocr: { tab: 'ocr' },
    analyze: { tab: 'analyze' },
    analyzer: { tab: 'analyze' },
    diff: { tab: 'diff' },
    clean: { tab: 'clean', ctab: 'cleaner' },
    cleaner: { tab: 'clean', ctab: 'cleaner' },
    formatter: { tab: 'clean', ctab: 'formatter' },
    case: { tab: 'clean', ctab: 'case' },
    elt: { tab: 'elt' },
    speech: { tab: 'speech' },
    utils: { tab: 'utils' }
  };

  const STOPWORDS = new Set([
    'the','and','for','that','this','with','you','are','not','from','have','was','were','they','their',
    'what','when','where','which','will','would','could','should','there','about','your','just','into',
    'more','some','than','them','then','been','also','very','can','all','any','but','our','out','one',
    'two','has','had','its','who','how','did','does','may','might','must','too','use','used','using',
    'a','an','in','on','at','to','of','by','as','is','it','be','or','if','so','we','he','she','my','me',
    'his','her','no','these','those','i'
  ]);

  const TITLE_MINOR_WORDS = new Set([
    'a','an','and','as','at','but','by','en','for','if','in','nor','of','on','or','per','the','to','v','vs','via'
  ]);

  const FILLER_WORDS = new Set([
    'very','really','just','basically','actually','literally','totally','quite','pretty','somewhat',
    'stuff','thing','things','nice','good','bad','big','small','got','get','kind','sort','maybe','like'
  ]);

  const FUNC_WORDS = new Set([
    'a','an','the','in','on','at','to','for','of','with','by','from','into','onto','over','under','before','after','during','through'
  ]);

  const AUX_VERBS = new Set([
    'is','are','am','was','were','be','been','being','have','has','had','do','does','did','will','would','can','could','should','must','may','might'
  ]);

  const ADVERB_EXCEPTIONS = new Set(['only','early','daily','family','really','friendly','lonely','lovely']);

  const UK_US_PAIRS = [
    ['colour','color'],['colours','colors'],['favourite','favorite'],['favourites','favorites'],
    ['centre','center'],['centres','centers'],['theatre','theater'],['realise','realize'],
    ['organise','organize'],['recognise','recognize'],['apologise','apologize'],['practise','practice'],
    ['travelling','traveling'],['travelled','traveled'],['cancelled','canceled'],['programme','program'],
    ['neighbour','neighbor'],['neighbours','neighbors'],['flavour','flavor'],['behaviour','behavior'],
    ['analyse','analyze'],['catalogue','catalog'],['dialogue','dialog'],['licence','license'],['defence','defense']
  ];

  const UK_TO_US_RE = UK_US_PAIRS.map(([uk, us]) => [new RegExp(`\\b${uk}\\b`, 'gi'), us]);
  const US_TO_UK_RE = UK_US_PAIRS.map(([uk, us]) => [new RegExp(`\\b${us}\\b`, 'gi'), uk]);

  const EXPAND_CONTR_RULES = [
    [/\bdon['\u2019]t\b/gi,'do not'], [/\bdoesn['\u2019]t\b/gi,'does not'], [/\bdidn['\u2019]t\b/gi,'did not'],
    [/\bcan['\u2019]t\b/gi,'cannot'], [/\bwon['\u2019]t\b/gi,'will not'], [/\bisn['\u2019]t\b/gi,'is not'],
    [/\baren['\u2019]t\b/gi,'are not'], [/\bwasn['\u2019]t\b/gi,'was not'], [/\bweren['\u2019]t\b/gi,'were not'],
    [/\bwouldn['\u2019]t\b/gi,'would not'], [/\bcouldn['\u2019]t\b/gi,'could not'], [/\bshouldn['\u2019]t\b/gi,'should not'],
    [/\bhasn['\u2019]t\b/gi,'has not'], [/\bhaven['\u2019]t\b/gi,'have not'], [/\bhadn['\u2019]t\b/gi,'had not'],
    [/\bi['\u2019]m\b/gi,'I am'], [/\bi['\u2019]ll\b/gi,'I will'], [/\bi['\u2019]ve\b/gi,'I have'],
    [/\bit['\u2019]s\b/gi,'it is'], [/\bthey['\u2019]re\b/gi,'they are'], [/\blet['\u2019]s\b/gi,'let us'],
    [/\bwe['\u2019]re\b/gi,'we are'], [/\byou['\u2019]re\b/gi,'you are'], [/\bthat['\u2019]s\b/gi,'that is']
  ];

  const CONTRACT_RULES = [
    [/\bdo not\b/gi,"don't"], [/\bdoes not\b/gi,"doesn't"], [/\bdid not\b/gi,"didn't"],
    [/\bcannot\b/gi,"can't"], [/\bwill not\b/gi,"won't"], [/\bis not\b/gi,"isn't"],
    [/\bare not\b/gi,"aren't"], [/\bwas not\b/gi,"wasn't"], [/\bwere not\b/gi,"weren't"],
    [/\bwould not\b/gi,"wouldn't"], [/\bcould not\b/gi,"couldn't"], [/\bshould not\b/gi,"shouldn't"],
    [/\bhas not\b/gi,"hasn't"], [/\bhave not\b/gi,"haven't"], [/\bhad not\b/gi,"hadn't"],
    [/\bi am\b/gi,"I'm"], [/\bi will\b/gi,"I'll"], [/\bi have\b/gi,"I've"],
    [/\bit is\b/gi,"it's"], [/\bthey are\b/gi,"they're"], [/\blet us\b/gi,"let's"],
    [/\bwe are\b/gi,"we're"], [/\byou are\b/gi,"you're"], [/\bthat is\b/gi,"that's"]
  ];

  const SIGNPOSTS = [
    'firstly','secondly','thirdly','finally','however','therefore','furthermore','moreover',
    'consequently','in conclusion','on the other hand','for example','meanwhile','because','although','instead'
  ];
  const SPEECH_FILLERS = ['um','uh','like','basically','actually','literally','kind of','sort of','you know'];
  const PASSIVE_RE = /\b(am|is|are|was|were|be|been|being)\s+([a-z]+ed|written|spoken|eaten|taken|given|made|done|seen|built|known|shown|found|bought|taught|sent)\b/gi;
  const SIGNPOST_RE = new RegExp(`\\b(${SIGNPOSTS.map(s => s.replace(/\s+/g, '\\s+')).join('|')})\\b`, 'gi');
  const SPEECH_FILLER_RE = new RegExp(`\\b(${SPEECH_FILLERS.map(s => s.replace(/\s+/g, '\\s+')).join('|')})\\b`, 'gi');
  const WORD_RE = /[A-Za-z0-9'\u2019-]+/g;
  const ALPHA_WORD_RE = /[A-Za-z'\u2019-]+/g;
  const SENT_RE = /[^.!?\n]+[.!?]+|[^.!?\n]+(?=\n|$)/g;
  const MARKER_RE = /^\s*(?:\[[ xX]\]\s+|(?:\d+|[a-zA-Z]|[ivxlcdmIVXLCDM]+)[.)]\s+|[•\-*★→☐☑✓▪▸]+\s+)/;
  const ROMAN_LOOKUP = [
    ['M',1000],['CM',900],['D',500],['CD',400],['C',100],['XC',90],
    ['L',50],['XL',40],['X',10],['IX',9],['V',5],['IV',4],['I',1]
  ];

  const MORSE_MAP = {
    A:'.-',B:'-...',C:'-.-.',D:'-..',E:'.',F:'..-.',G:'--.',H:'....',I:'..',J:'.---',K:'-.-',L:'.-..',
    M:'--',N:'-.',O:'---',P:'.--.',Q:'--.-',R:'.-.',S:'...',T:'-',U:'..-',V:'...-',W:'.--',X:'-..-',
    Y:'-.--',Z:'--..','0':'-----','1':'.----','2':'..---','3':'...--','4':'....-','5':'.....','6':'-....',
    '7':'--...','8':'---..','9':'----.','.':'.-.-.-',',':'--..--','?':'..--..','!':'-.-.--','/':'-..-.',' ':'/'
  };
  const MORSE_REV = Object.fromEntries(Object.entries(MORSE_MAP).filter(([k]) => k !== ' ').map(([k, v]) => [v, k]));

  const NATO_MAP = {
    A:'Alpha',B:'Bravo',C:'Charlie',D:'Delta',E:'Echo',F:'Foxtrot',G:'Golf',H:'Hotel',I:'India',
    J:'Juliett',K:'Kilo',L:'Lima',M:'Mike',N:'November',O:'Oscar',P:'Papa',Q:'Quebec',R:'Romeo',
    S:'Sierra',T:'Tango',U:'Uniform',V:'Victor',W:'Whiskey',X:'X-ray',Y:'Yankee',Z:'Zulu',
    '0':'Zero','1':'One','2':'Two','3':'Three','4':'Four','5':'Five','6':'Six','7':'Seven','8':'Eight','9':'Nine'
  };

  const QUICK_TASKS = {
    clean: [
      ['smartClean', 'Smart Clean All'],
      ['fixPdf', 'Fix PDF Wraps'],
      ['stripMarkup', 'Strip HTML & Markdown'],
      ['stripTime', 'Strip SRT / VTT Timestamps'],
      ['spaces', 'Trim & Fix Spaces'],
      ['stripBlank', 'Drop Empty Lines']
    ],
    list: [
      ['dedupe', 'Remove Duplicates'],
      ['sortAZ', 'Sort A → Z'],
      ['sortZA', 'Sort Z → A'],
      ['numberedList', 'Number Lines (1. 2. 3.)'],
      ['bulletList', 'Bullet List (•)'],
      ['linesToComma', 'Lines → Commas'],
      ['commaToLines', 'Commas → Lines'],
      ['shuffle', 'Shuffle Order']
    ],
    case: [
      ['sentence', 'Sentence case.'],
      ['title', 'Smart Title Case'],
      ['upper', 'UPPER CASE'],
      ['lower', 'lower case'],
      ['capitalize', 'Capitalize Words'],
      ['inverse', 'iNVERSE cASE'],
      ['snake', 'snake_case'],
      ['kebab', 'kebab-case']
    ],
    readability: [
      ['summary', 'CEFR & Readability Report'],
      ['vocab', 'Top 20 Vocabulary List']
    ],
    warmup: [
      ['cloze', 'Cloze / Gap-Fill (Every 6th)'],
      ['punct', 'Punctuation & Caps Stripper'],
      ['sentScram', 'Sentence Order Scrambler'],
      ['wordJumble', 'Word-Order Jumble'],
      ['snake', 'No-Spaces Word-Snake'],
      ['vowels', 'Vowel-Stripper / Dictogloss']
    ]
  };

  const SAMPLES = [
    {
      id: 'harbor',
      label: 'Harbor Bistro (Short Reading)',
      text: 'Welcome to Harbor Bistro! Our friendly restaurant sits right next to the calm blue sea. Every evening, families and travelers visit to enjoy fresh seafood, warm garlic bread, and homemade mango cheesecake.\n\nFirst, the waiter brings a menu and offers a cold beverage, such as iced lemon tea or fresh orange juice. Next, guests often order crispy mushroom soup as an appetizer. For the main course, grilled salmon with black pepper and lemon is our most popular dish. At the end of the meal, do not forget to ask politely for the bill!'
    },
    {
      id: 'vocab',
      label: 'Vocab List (Water Cycle)',
      text: [
        '  1. photosynthesis - plants converting sunlight into energy  ',
        '2.   chlorophyll   ',
        '3. evaporation',
        '2. chlorophyll',
        '• condensation',
        '• precipitation',
        '',
        'The   water cycle   moves continuously   above and below the earth’s surface.  '
      ].join('\n')
    },
    {
      id: 'essayPair',
      label: 'Student Essay Draft 1 → Draft 2',
      draft1: 'Yesterday I go to the city park with my friends. The weather was very very nice and sunny. We buyed some food and drinks before we sit under a big tree. My friend bringed a football, so we played for like two hour. After that we eat ice cream because we was really tired. It was a good day and I want to go again next weekend.',
      draft2: 'Yesterday, I went to the city park with my friends. The weather was bright and sunny. We bought some snacks and cold drinks before sitting under a large shady tree. Because my friend brought a football, we played together for almost two hours. Afterwards, we ate ice cream since we were exhausted. It was an unforgettable afternoon, and I hope to return next weekend.'
    },
    {
      id: 'speech',
      label: 'Public Speaking Script (135 WPM)',
      text: 'Have you ever wondered why some lessons stick in your memory for years? Today, I want to share three simple habits that turn ordinary study time into real confidence.\n\nFirstly, speak out loud even when you are alone. Reading quietly helps your eyes, however your mouth and ears learn through practice. Secondly, make tiny daily notes instead of cramming the night before an exam. Therefore, ten focused minutes every morning beats two exhausted hours on Sunday night.\n\nFinally, celebrate small mistakes because they prove you are stretching beyond your comfort zone. In conclusion, stay curious, keep speaking, and remember that every confident voice started with one brave sentence. Thank you!'
    },
    {
      id: 'messy',
      label: 'Messy PDF / SRT Paste Sample',
      text: '[00:01]   Welcome to   Unit   4!\n\n[00:05] In this les-\nson, students practise\nordering   food  politely.\n- appetizer\n-   beverage\n- appetizer\n- dessert\n- main course\n- beverage\n<b>Note:</b>   Don\'t forget to review   "Would you like...?"  before class!'
    }
  ];

  const DEFAULT_SNIPPETS = [
    {
      id: 'sn_default_1',
      title: 'Speaking Praise (Kids/Teens)',
      body: 'Clear voice and confident eye contact today! Keep using linking words like "because" and "however" to extend your answers.'
    },
    {
      id: 'sn_default_2',
      title: 'Past Tense Reminder',
      body: 'Check your irregular past verbs carefully (go -> went, buy -> bought, eat -> ate, bring -> brought) when telling stories about yesterday.'
    }
  ];

  /* ---------------- STATE & CACHES ---------------- */
  const dom = Object.create(null);
  const d = (id) => dom[id] || (dom[id] = document.getElementById(id));
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const state = {
    appMode: 'quick',
    activeTab: 'ocr',
    cleanTab: 'formatter',
    utilTab: 'charts',
    sfxMuted: false,
    currentOutputState: 'Ready',
    // Undo / Redo for shared source buffer
    undoStack: [],
    redoStack: [],
    lastCommittedInput: '',
    // Lazy render tracking
    dirtyTabs: new Set(VALID_TABS),
    // OCR queue (memory only — never persisted!)
    ocrItems: [],
    ocrActiveId: null,
    ocrSeeded: false,
    ocrCropMode: false,
    ocrCrop: null,
    ocrView: 'edit',
    ocrWorker: null,
    ocrWorkerLang: null,
    ocrBusy: false,
    ocrRenderSeq: 0,
    ocrImgCache: new Map(),   // id -> HTMLImageElement
    ocrRotCache: new Map(),   // `${id}:${rot}` -> HTMLCanvasElement
    // Readability
    anWordFilter: '',
    lastVocabRows: [],
    lastReadCacheMap: new Map(),
    letterCells: [],
    // Diff
    diffMode: 'inline',
    // ELT
    lastEltData: null,
    // Speech
    spPlaying: false,
    spRaf: null,
    spLastTs: 0,
    spScrollPos: 0,
    // Quick -> Custom handoff tracking
    quickInputDirty: false,
    // Snippets
    snippets: [],
    // Camera
    camStream: null,
    camOpenToken: 0
  };

  let uidSeq = 1;
  let audioCtx = null;
  let saveLocalTimer = null;
  let saveCloudTimer = null;
  let ocrRafId = 0;
  const cdnPromises = Object.create(null);

  function readFileAsDataUrl(file) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.onerror = () => rej(r.error || new Error('File read error'));
      r.readAsDataURL(file);
    });
  }

  function evictOcrCachesFor(id) {
    state.ocrImgCache.delete(id);
    for (const k of Array.from(state.ocrRotCache.keys())) {
      if (k.startsWith(`${id}:`)) state.ocrRotCache.delete(k);
    }
  }

  function enforceOcrCacheLimit() {
    while (state.ocrRotCache.size > 16) {
      const oldest = state.ocrRotCache.keys().next().value;
      state.ocrRotCache.delete(oldest);
    }
  }

  function drawPdfWrappedMultiPage(doc, fR, fB, W, H, mX, ink, startY, footerText, drawHeaderFn) {
    let page = doc.getPages()[doc.getPageCount() - 1];
    let y = startY;
    const maxW = W - mX * 2;
    const drawFooter = (pg) => {
      if (!footerText) return;
      pg.drawLine({ start: { x: mX, y: 34 }, end: { x: W - mX, y: 34 }, thickness: 0.7, color: ink });
      pg.drawText(footerText, { x: mX, y: 20, size: 8.5, font: fB, color: ink });
    };
    const ensureSpace = (needed) => {
      if (y - needed < 52) {
        drawFooter(page);
        page = doc.addPage([W, H]);
        y = drawHeaderFn ? drawHeaderFn(page) : H - 44;
      }
    };
    const drawParagraphs = (text, size, lineH, font, col) => {
      const paras = sanitizeWinAnsi(text).split('\n');
      for (const para of paras) {
        if (!para.trim()) { y -= lineH * 0.6; continue; }
        const words = para.split(/\s+/);
        let line = '';
        const pushLine = (txt) => {
          ensureSpace(lineH);
          page.drawText(txt, { x: mX, y, size, font, color: col });
          y -= lineH;
        };
        for (const w of words) {
          const cand = line ? `${line} ${w}` : w;
          if (font.widthOfTextAtSize(cand, size) <= maxW) {
            line = cand;
          } else {
            if (line) pushLine(line);
            if (font.widthOfTextAtSize(w, size) > maxW) {
              // Character-wrap spaceless tokens (e.g. Word-Snake!)
              let chunk = '';
              for (const ch of w) {
                if (chunk && font.widthOfTextAtSize(chunk + ch, size) > maxW) {
                  pushLine(chunk);
                  chunk = ch;
                } else {
                  chunk += ch;
                }
              }
              line = chunk;
            } else {
              line = w;
            }
          }
        }
        if (line) pushLine(line);
      }
    };
    return {
      getPage: () => page,
      getY: () => y,
      setY: (ny) => { y = ny; },
      ensureSpace,
      drawParagraphs,
      drawFooter: () => drawFooter(page)
    };
  }

  const nextId = (prefix = 'id') => `${prefix}_${Date.now().toString(36)}_${(uidSeq++).toString(36)}`;

  /* ---------------- CORE HELPERS ---------------- */
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escapeRegExp(str) {
    return String(str ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function sanitizeWinAnsi(str) {
    return String(str ?? '')
      .replace(/[\u2018\u2019\u201A\u2032]/g, "'")
      .replace(/[\u201C\u201D\u201E\u2033]/g, '"')
      .replace(/[\u2013\u2014\u2212]/g, '-')
      .replace(/\u2026/g, '...')
      .replace(/\u2022/g, '-')
      .replace(/\u2192/g, '->')
      .replace(/\u00A0/g, ' ')
      .replace(/[^\x09\x0A\x0D\x20-\x7E\xA1-\xFF]/g, '');
  }

  function debounce(fn, ms) {
    let t = null;
    const wrapped = (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), ms);
    };
    wrapped.cancel = () => clearTimeout(t);
    return wrapped;
  }

  function shuffleArr(arr) {
    const c = arr.slice();
    for (let i = c.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [c[i], c[j]] = [c[j], c[i]];
    }
    return c;
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  function loadImg(src) {
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = rej;
      im.src = src;
    });
  }

  function loadScriptOnce(src) {
    if (cdnPromises[src]) return cdnPromises[src];
    cdnPromises[src] = new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) {
        resolve();
        return;
      }
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => {
        s.remove();
        delete cdnPromises[src];
        reject(new Error(`Failed to load ${src}`));
      };
      document.head.appendChild(s);
    });
    return cdnPromises[src];
  }

  async function ensureTesseract() {
    if (window.Tesseract) return window.Tesseract;
    await loadScriptOnce(TESSERACT_CDN);
    if (!window.Tesseract) throw new Error('Tesseract.js unavailable');
    return window.Tesseract;
  }

  async function ensurePDFLib() {
    if (window.PDFLib) return window.PDFLib;
    await loadScriptOnce(PDFLIB_CDN);
    if (!window.PDFLib) throw new Error('pdf-lib unavailable');
    return window.PDFLib;
  }

  function toast(msg, type = 'info') {
    const norm = type === 'warn' ? 'warning' : type;
    if (window.KlassKitModalToast && typeof window.KlassKitModalToast.toast === 'function') {
      window.KlassKitModalToast.toast(msg, norm, { duration: 2800 });
    } else {
      console.log(`[TextStudio:${norm}]`, msg);
    }
  }

  function refreshIcons(root) {
    if (!window.lucide || typeof window.lucide.createIcons !== 'function') return;
    try {
      if (root && root !== document) {
        if (!root.querySelector('[data-lucide]')) return;
        window.lucide.createIcons({ root });
      } else {
        window.lucide.createIcons();
      }
    } catch (_) {
      try { window.lucide.createIcons(); } catch (__) {}
    }
  }

  function refreshLogo() {
    const slot = d('brandLogo');
    if (!slot) return;
    if (window.KlassKitTheme && typeof window.KlassKitTheme.buildLogoSvg === 'function') {
      slot.innerHTML = window.KlassKitTheme.buildLogoSvg(undefined, false);
    } else {
      slot.innerHTML = '<i data-lucide="file-text" class="w-5 h-5 text-blue-ink"></i>';
      refreshIcons(slot);
    }
  }

  function playSfx(kind = 'click') {
    if (state.sfxMuted) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.connect(g);
      g.connect(audioCtx.destination);
      const t = audioCtx.currentTime;
      if (kind === 'click') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520, t);
        osc.frequency.exponentialRampToValueAtTime(280, t + 0.04);
        g.gain.setValueAtTime(0.05, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
        osc.start(t);
        osc.stop(t + 0.05);
      } else if (kind === 'success') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, t);
        osc.frequency.setValueAtTime(554, t + 0.06);
        osc.frequency.setValueAtTime(659, t + 0.12);
        g.gain.setValueAtTime(0.055, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.start(t);
        osc.stop(t + 0.25);
      } else if (kind === 'delete') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(250, t);
        osc.frequency.exponentialRampToValueAtTime(110, t + 0.08);
        g.gain.setValueAtTime(0.035, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
        osc.start(t);
        osc.stop(t + 0.1);
      }
    } catch (_) {}
  }

  async function copyText(text, okMsg = 'Copied!') {
    const val = String(text ?? '');
    if (!val) return false;
    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(val);
        ok = true;
      }
    } catch (_) {}
    if (!ok) {
      const ta = document.createElement('textarea');
      ta.value = val;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { ok = document.execCommand('copy'); } catch (_) {}
      ta.remove();
    }
    if (ok && okMsg) toast(okMsg, 'success');
    return ok;
  }

  function flashEl(el) {
    if (!el) return;
    el.classList.remove('ts-flash');
    void el.offsetWidth;
    el.classList.add('ts-flash');
  }

  function toAlpha(num, upper = false) {
    let result = '';
    let n = num;
    while (n > 0) {
      n--;
      result = String.fromCharCode((upper ? 65 : 97) + (n % 26)) + result;
      n = Math.floor(n / 26);
    }
    return result;
  }

  function toRoman(num) {
    let roman = '';
    let n = num;
    for (const [sym, val] of ROMAN_LOOKUP) {
      while (n >= val) {
        roman += sym;
        n -= val;
      }
    }
    return roman || String(num);
  }

  function splitSentences(text) {
    return (String(text || '').match(SENT_RE) || []).map(s => s.trim()).filter(s => s.length > 1);
  }

  function countWordsFast(text) {
    const m = String(text || '').match(WORD_RE);
    return m ? m.length : 0;
  }

  function getActiveText() {
    if (state.appMode === 'quick') return d('quickOutput').value || d('quickInput').value || '';
    if (state.activeTab === 'ocr') return d('ocrOutput').value || d('inputText').value;
    if (state.activeTab === 'analyze') return d('anInput').value;
    if (state.activeTab === 'diff') return d('diffB').value || d('diffA').value;
    if (state.activeTab === 'clean') return d('outputText').value || d('inputText').value;
    if (state.activeTab === 'elt') return d('eltInput').value;
    if (state.activeTab === 'speech') return d('spInput').value;
    return d('inputText').value;
  }

  function getSourceText() {
    return state.appMode === 'quick' ? d('quickInput').value : d('inputText').value;
  }

  function setSourceText(value, trackUndo = true, syncQuick = true) {
    const next = String(value ?? '');
    const cur = d('inputText').value;
    if (trackUndo && cur !== next) {
      recordHistory(cur);
    }
    d('inputText').value = next;
    if (syncQuick) d('quickInput').value = next;
    state.lastCommittedInput = next;
    updateSourceStats();
    scheduleSave();
  }

  /* ---------------- UNDO / REDO ---------------- */
  function updateHistoryButtons() {
    d('undoBtn').disabled = state.undoStack.length === 0;
    d('redoBtn').disabled = state.redoStack.length === 0;
  }

  function recordHistory(prevText) {
    if (prevText === undefined) return;
    if (state.undoStack.length && state.undoStack[state.undoStack.length - 1] === prevText) return;
    state.undoStack.push(prevText);
    if (state.undoStack.length > 50) state.undoStack.shift();
    state.redoStack.length = 0;
    updateHistoryButtons();
  }

  function undoText() {
    if (!state.undoStack.length) return;
    const current = getSourceText();
    state.redoStack.push(current);
    const prev = state.undoStack.pop();
    setSourceText(prev, false, true);
    flashEl(state.appMode === 'quick' ? d('quickInput') : d('inputCard'));
    updateHistoryButtons();
    if (state.activeTab === 'analyze') {
      d('anInput').value = prev;
      renderAnalyzer();
    }
    toast('Undid last source change', 'info');
  }

  function redoText() {
    if (!state.redoStack.length) return;
    const current = getSourceText();
    state.undoStack.push(current);
    const next = state.redoStack.pop();
    setSourceText(next, false, true);
    flashEl(state.appMode === 'quick' ? d('quickInput') : d('inputCard'));
    updateHistoryButtons();
    if (state.activeTab === 'analyze') {
      d('anInput').value = next;
      renderAnalyzer();
    }
    toast('Redid source change', 'info');
  }

  /* ---------------- LIVE STATS ---------------- */
  function updateHeaderStats() {
    const txt = getActiveText();
    const words = countWordsFast(txt);
    d('hdrStats').textContent = `${words.toLocaleString()} word${words === 1 ? '' : 's'} • ${txt.length.toLocaleString()} chars`;
  }

  function updateSourceStats() {
    const text = getSourceText();
    const chars = text.length;
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const lines = text ? text.split(/\r?\n/).length : 0;
    const sentences = text.trim() ? text.split(/[.!?]+/).filter(s => s.trim().length > 0).length : 0;

    d('statChars').textContent = `${chars} Chars`;
    d('statWords').textContent = `${words} Words`;
    d('statLines').textContent = `${lines} Lines`;
    d('statSentences').textContent = `${sentences} Sent.`;

    d('quickStatChars').textContent = `${chars} Chars`;
    d('quickStatWords').textContent = `${words} ${words === 1 ? 'Word' : 'Words'}`;
    d('quickStatLines').textContent = `${lines} ${lines === 1 ? 'Line' : 'Lines'}`;
    d('quickStatSent').textContent = `${sentences} Sent.`;

    if (state.appMode === 'quick') {
      const m = computeReadability(text);
      d('quickCefrBadge').textContent = m.wordCount ? `CEFR ${m.cefr}` : 'CEFR —';
    }
    updateHeaderStats();
  }

  function updateOutputStats() {
    const text = d('outputText').value;
    const lines = text ? text.split(/\r?\n/).length : 0;
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    d('outputLines').textContent = `${lines} ${lines === 1 ? 'Line' : 'Lines'}`;
    d('outputWords').textContent = `${words} ${words === 1 ? 'Word' : 'Words'}`;
    const empty = text.length === 0;
    d('swapBtn').disabled = empty;
    d('copyBtn').disabled = empty;
    d('downloadTxtBtn').disabled = empty;
    d('downloadCsvBtn').disabled = empty;
    d('sendInstantListBtn').disabled = empty;
    updateHeaderStats();
  }

  function updateQuickOutputButtons() {
    const hasOut = d('quickOutput').value.length > 0;
    d('quickUseAsInputBtn').disabled = !hasOut;
    d('quickCopyBtn').disabled = !hasOut;
    d('quickSaveTxtBtn').disabled = !hasOut;
    d('quickSendInstantListBtn').disabled = !hasOut;
  }

  function setOutputState(label, hasContent) {
    state.currentOutputState = label || 'Ready';
    const el = d('outputState');
    el.textContent = state.currentOutputState;
    el.classList.toggle('bg-green', hasContent);
    el.classList.toggle('text-on-green', hasContent);
    updateOutputStats();
  }

  function setOutput(text, label) {
    d('outputText').value = text;
    setOutputState(label || 'Done', text.length > 0);
    scheduleSave();
  }

  /* ---------------- THEME & SFX ---------------- */
  function applySfxIcon() {
    const btn = d('btnSfxToggle');
    if (!btn) return;
    btn.title = state.sfxMuted ? 'Unmute UI sound effects' : 'Mute UI sound effects';
    btn.setAttribute('aria-pressed', state.sfxMuted ? 'true' : 'false');
    const iconEl = d('sfxIcon');
    if (iconEl) {
      iconEl.setAttribute('data-lucide', state.sfxMuted ? 'volume-x' : 'volume-2');
      // Only re-render this button's icon when state changes
      iconEl.outerHTML = `<i id="sfxIcon" data-lucide="${state.sfxMuted ? 'volume-x' : 'volume-2'}" class="w-3.5 h-3.5"></i>`;
      refreshIcons(btn);
    }
  }

  function toggleDarkMode() {
    const nextDark = !document.documentElement.classList.contains('dark');
    if (window.KlassKitTheme && typeof window.KlassKitTheme.setDark === 'function') {
      window.KlassKitTheme.setDark(nextDark);
    } else {
      document.documentElement.classList.toggle('dark', nextDark);
      try { localStorage.setItem('theme_hub', JSON.stringify(nextDark ? 'dark' : 'light')); } catch (_) {}
    }
    refreshLogo();
    if (state.appMode === 'custom' && state.activeTab === 'utils' && state.utilTab === 'charts') {
      renderUtilCharts();
    }
    playSfx('click');
  }

  /* ---------------- TEXT TRANSFORM ENGINES ---------------- */
  function toSmartTitleCase(text) {
    return String(text || '').split('\n').map(line => {
      const tokens = line.split(/(\s+)/);
      const wordIndices = [];
      for (let i = 0; i < tokens.length; i++) {
        if (tokens[i].trim() !== '') wordIndices.push(i);
      }
      if (!wordIndices.length) return line;
      const firstIdx = wordIndices[0];
      const lastIdx = wordIndices[wordIndices.length - 1];
      return tokens.map((tok, idx) => {
        if (tok.trim() === '') return tok;
        const prevToken = idx >= 2 ? tokens[idx - 2] : '';
        const afterBoundary = /[:.!?—\-]$/.test(prevToken);
        const bareLower = tok.toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/gi, '');
        if (idx !== firstIdx && idx !== lastIdx && !afterBoundary && TITLE_MINOR_WORDS.has(bareLower)) {
          return tok.toLowerCase();
        }
        return tok.toLowerCase().replace(/[a-z\u00C0-\u024F]/i, ch => ch.toUpperCase());
      }).join('');
    }).join('\n');
  }

  function toSlugCase(text, sep) {
    const esc = escapeRegExp(sep);
    const edgeRe = new RegExp(`^${esc}+|${esc}+$`, 'g');
    return String(text || '')
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .map(line => line.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().replace(/[^a-z0-9]+/g, sep).replace(edgeRe, ''))
      .join('\n');
  }

  function replaceRules(src, rules, preserveCap = false) {
    let out = src;
    for (const [re, to] of rules) {
      out = out.replace(re, preserveCap ? (m) => (m[0] === m[0].toUpperCase() ? to[0].toUpperCase() + to.slice(1) : to) : to);
    }
    return out;
  }

  const CLEAN_TRANSFORMS = {
    smartClean: {
      label: 'Smart Cleaned',
      fn: (src) => src
        .replace(/\r\n?/g, '\n')
        .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '')
        .replace(/\u00A0/g, ' ')
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201C\u201D]/g, '"')
        .split('\n').map(l => l.replace(/[ \t]+/g, ' ').trim()).join('\n')
        .replace(/\n{3,}/g, '\n\n').trim()
    },
    fixPdf: {
      label: 'PDF Wraps Fixed',
      fn: (src) => src
        .replace(/([a-zA-Z])-\s*\n\s*([a-zA-Z])/g, '$1$2')
        .replace(/\r/g, '')
        .replace(/\n{2,}/g, '\u0000')
        .replace(/\n/g, ' ')
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/\u0000/g, '\n\n').trim()
    },
    spaces: {
      label: 'Spaces Normalized',
      fn: (src) => src.replace(/\r\n?/g, '\n').split('\n').map(l => l.replace(/[ \t]+/g, ' ').trim()).join('\n')
    },
    collapseBlank: {
      label: 'Blanks Collapsed',
      fn: (src) => src.replace(/\n{3,}/g, '\n\n').trim()
    },
    stripBlank: {
      label: 'Empty Lines Removed',
      fn: (src) => src.replace(/\r\n?/g, '\n').split('\n').filter(l => l.trim() !== '').join('\n')
    },
    stripMarkup: {
      label: 'HTML & MD Stripped',
      fn: (src) => src
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<[^>]+>/g, '')
        .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#39;/gi, "'")
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/^\s{0,3}#{1,6}\s+/gm, '')
        .replace(/^\s*>\s?/gm, '')
        .replace(/(\*\*|__|\*|_|~~|`)/g, '')
    },
    stripTime: {
      label: 'SRT / VTT Stripped',
      fn: (src) => src
        .replace(/^\s*WEBVTT.*$/gm, '')
        .replace(/^\s*\d+\s*$/gm, '')
        .replace(/\d{1,2}:\d{2}:\d{2}[,.]\d{3}\s*-->\s*\d{1,2}:\d{2}:\d{2}[,.]\d{3}/g, '')
        .replace(/\[\d{1,2}:\d{2}(?::\d{2})?\]\s*/g, '')
        .replace(/\n{3,}/g, '\n\n').trim()
    },
    stripBullets: {
      label: 'Bullets Stripped',
      fn: (src) => src.split('\n').map(l => l.replace(/^\s*(?:[-*•▪▸]+|\d+[.)])\s+/, '')).join('\n')
    },
    straightQuotes: {
      label: 'Quotes Straightened',
      fn: (src) => src.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...')
    },
    asciiOnly: {
      label: 'ASCII Cleaned',
      fn: (src) => sanitizeWinAnsi(src)
    },
    stripPunct: {
      label: 'Punctuation Stripped',
      fn: (src) => src.replace(/[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~\u201C\u201D\u2018\u2019\u2014\u2013\u2026]/g, '')
        .split('\n').map(l => l.replace(/[ \t]{2,}/g, ' ').trim()).join('\n')
    },
    stripNumbers: {
      label: 'Numbers Stripped',
      fn: (src) => src.replace(/\d+/g, '').split('\n').map(l => l.replace(/[ \t]{2,}/g, ' ').trim()).join('\n')
    },
    trimLines: {
      label: 'Lines Trimmed',
      fn: (src) => src.replace(/\r\n?/g, '\n').split('\n').map(l => l.trim()).join('\n')
    },
    onlyDupes: {
      label: 'Duplicates Kept',
      fn: (src) => {
        const lines = src.replace(/\r\n?/g, '\n').split('\n');
        const cnt = Object.create(null);
        for (const l of lines) {
          const k = l.trim().toLowerCase();
          if (k) cnt[k] = (cnt[k] || 0) + 1;
        }
        const seen = new Set();
        const res = [];
        for (const l of lines) {
          const k = l.trim().toLowerCase();
          if (cnt[k] > 1 && !seen.has(k)) { seen.add(k); res.push(l); }
        }
        return res.join('\n');
      }
    },
    uk2us: { label: 'UK → US Spelling', fn: (src) => replaceRules(src, UK_TO_US_RE, true) },
    us2uk: { label: 'US → UK Spelling', fn: (src) => replaceRules(src, US_TO_UK_RE, true) },
    expandContr: { label: 'Contractions Expanded', fn: (src) => replaceRules(src, EXPAND_CONTR_RULES, true) },
    contract: { label: 'Contractions Applied', fn: (src) => replaceRules(src, CONTRACT_RULES, true) },
    extEmails: { label: 'Extracted Emails', fn: (src) => (src.match(/[\w.+-]+@[\w-]+\.[\w.-]+/g) || []).join('\n') || '(No emails found)' },
    extUrls: { label: 'Extracted URLs', fn: (src) => (src.match(/https?:\/\/[^\s"'<>]+/g) || []).join('\n') || '(No URLs found)' },
    extNums: { label: 'Extracted Numbers', fn: (src) => (src.match(/-?\d+(?:[.,]\d+)*/g) || []).join('\n') || '(No numbers found)' },
    extQuotes: { label: 'Extracted Quotes', fn: (src) => (src.match(/["\u201C]([^"\u201D]+)["\u201D]/g) || []).join('\n') || '(No quoted text found)' },
    extWords: { label: 'Unique Words', fn: (src) => [...new Set(src.toLowerCase().match(/[a-z]{3,}/g) || [])].sort().join('\n') },
    extSents: { label: 'Sentences List', fn: (src) => splitSentences(src).join('\n') }
  };

  const CASE_TRANSFORMS = {
    sentence: {
      label: 'Sentence Case',
      fn: (raw) => raw.toLowerCase().replace(/(^\s*["'(“‘]*[a-z\u00C0-\u024F]|[.!?]\s+["'(“‘]*[a-z\u00C0-\u024F]|\n\s*["'(“‘]*[a-z\u00C0-\u024F])/g, c => c.toUpperCase())
    },
    lower: { label: 'lower case', fn: (raw) => raw.toLowerCase() },
    upper: { label: 'UPPER CASE', fn: (raw) => raw.toUpperCase() },
    title: { label: 'Smart Title Case', fn: toSmartTitleCase },
    capitalize: {
      label: 'Capitalized Words',
      fn: (raw) => raw.toLowerCase().replace(/(^|[\s\-_/('"“‘])([a-z\u00C0-\u024F])/g, (_, sep, ch) => sep + ch.toUpperCase())
    },
    alt: {
      label: 'aLtErNaTiNg',
      fn: (raw) => {
        let up = false;
        return raw.replace(/[A-Za-z]/g, ch => { const out = up ? ch.toUpperCase() : ch.toLowerCase(); up = !up; return out; });
      }
    },
    inverse: {
      label: 'iNVERSE cASE',
      fn: (raw) => raw.replace(/[A-Za-z\u00C0-\u024F]/g, ch => ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase())
    },
    camel: {
      label: 'camelCase',
      fn: (raw) => raw.split('\n').map(l => l.trim().toLowerCase().replace(/[^a-z0-9]+([a-z0-9])/g, (_, c) => c.toUpperCase()).replace(/[^a-zA-Z0-9]/g, '')).join('\n')
    },
    snake: { label: 'snake_case', fn: (raw) => toSlugCase(raw, '_') },
    kebab: { label: 'kebab-case', fn: (raw) => toSlugCase(raw, '-') },
    const: {
      label: 'CONSTANT_CASE',
      fn: (raw) => toSlugCase(raw, '_').toUpperCase()
    }
  };

  /* ---------------- LIST FORMATTER ---------------- */
  function onFormatterOptionChange() {
    d('customSplitWrap').classList.toggle('hidden', d('splitMode').value !== 'custom');
    d('customJoinWrap').classList.toggle('hidden', d('joinMode').value !== 'custom');
    scheduleSave();
  }

  function getSplitItems(rawText) {
    const mode = d('splitMode').value;
    const trim = d('trimItems').checked;
    let items;
    if (mode === 'auto') items = rawText.includes('\n') ? rawText.split(/\r?\n/) : rawText.split(',');
    else if (mode === 'newline') items = rawText.split(/\r?\n/);
    else if (mode === 'comma') items = rawText.split(',');
    else if (mode === 'semicolon') items = rawText.split(';');
    else if (mode === 'pipe') items = rawText.split('|');
    else if (mode === 'space') items = rawText.trim().split(/\s+/);
    else {
      const sep = d('customSplitInput').value.replace(/\\n/g, '\n');
      items = sep ? rawText.split(sep) : rawText.split(/\r?\n/);
    }
    return items.reduce((acc, it) => {
      const v = trim ? it.trim() : it;
      if (v !== '') acc.push(v);
      return acc;
    }, []);
  }

  function getJoinSeparator() {
    const mode = d('joinMode').value;
    if (mode === 'comma') return ', ';
    if (mode === 'semicolon') return '; ';
    if (mode === 'pipe') return ' | ';
    if (mode === 'space') return ' ';
    if (mode === 'custom') return d('customJoinInput').value.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
    return '\n';
  }

  function applyAffixes(items) {
    const prefix = d('itemPrefix').value;
    const suffix = d('itemSuffix').value;
    if (!prefix && !suffix) return items;
    return items.map(it => `${prefix}${it}${suffix}`);
  }

  function runListFormat(action, rawText, useOptions = true) {
    const trim = useOptions ? d('trimItems').checked : true;
    if (action === 'paragraphToCsv') {
      const lines = rawText.split(/[.;!?]+/).map(s => {
        const clean = s.replace(/[,/#!$%^&*:{}=\-_`~"(?)]/g, '');
        const words = clean.trim().split(/\s+/).filter(Boolean);
        return (useOptions ? applyAffixes(words) : words).join(', ');
      }).filter(Boolean);
      return { text: lines.join('\n'), label: 'Paragraph → CSV' };
    }
    if (action === 'linesToComma') {
      const items = rawText.split(/\r?\n/).map(i => trim ? i.trim() : i).filter(Boolean);
      return { text: (useOptions ? applyAffixes(items) : items).join(', '), label: 'Lines → CSV' };
    }
    if (action === 'commaToLines') {
      const items = rawText.split(',').map(i => trim ? i.trim() : i).filter(Boolean);
      return { text: (useOptions ? applyAffixes(items) : items).join('\n'), label: 'CSV → Lines' };
    }

    const items = useOptions ? getSplitItems(rawText) : (rawText.includes('\n') ? rawText.split(/\r?\n/) : rawText.split(',')).map(x => x.trim()).filter(Boolean);
    if (!items.length) return { text: '', label: 'No Items Found' };
    const sep = useOptions ? getJoinSeparator() : '\n';
    const wrap = (arr) => (useOptions ? applyAffixes(arr) : arr);

    if (action === 'customFormat') return { text: wrap(items).join(sep), label: `Formatted (${items.length})` };
    if (action === 'sortAZ') return { text: wrap([...items].sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))).join(sep), label: 'Sorted A → Z' };
    if (action === 'sortZA') return { text: wrap([...items].sort((a, b) => b.localeCompare(a, undefined, { numeric: true, sensitivity: 'base' }))).join(sep), label: 'Sorted Z → A' };
    if (action === 'sortLenAsc') return { text: wrap([...items].sort((a, b) => a.length - b.length || a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))).join(sep), label: 'Short → Long' };
    if (action === 'sortLenDesc') return { text: wrap([...items].sort((a, b) => b.length - a.length || a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))).join(sep), label: 'Long → Short' };
    if (action === 'dedupe') {
      const ignoreCase = useOptions ? d('dedupeCaseInsensitive').checked : true;
      const seen = new Set();
      const unique = [];
      for (const it of items) {
        const key = ignoreCase ? it.toLowerCase() : it;
        if (!seen.has(key)) { seen.add(key); unique.push(it); }
      }
      const removed = items.length - unique.length;
      return { text: wrap(unique).join(sep), label: removed ? `Removed ${removed} Duplicate${removed === 1 ? '' : 's'}` : 'No Duplicates Found' };
    }
    if (action === 'shuffle') return { text: wrap(shuffleArr(items)).join(sep), label: 'Shuffled' };
    if (action === 'reverse') return { text: wrap([...items].reverse()).join(sep), label: 'Reversed' };
    if (action === 'bulletList') {
      const bullet = useOptions ? d('bulletOpt').value : '•';
      return { text: wrap(items).map(it => `${bullet} ${it}`).join('\n'), label: 'Bullet List' };
    }
    if (action === 'numberedList') {
      const style = useOptions ? d('numOpt').value : 'dot';
      const out = wrap(items).map((it, idx) => {
        const n = idx + 1;
        const marker = style === 'paren' ? `${n})` : style === 'alpha' ? `${toAlpha(n, false)}.` : style === 'ALPHA' ? `${toAlpha(n, true)}.` : style === 'roman' ? `${toRoman(n)}.` : `${n}.`;
        return `${marker} ${it}`;
      }).join('\n');
      return { text: out, label: 'Numbered List' };
    }
    if (action === 'stripMarkers') {
      const stripped = items.map(it => it.replace(MARKER_RE, '').trim()).filter(Boolean);
      return { text: wrap(stripped).join(sep), label: 'Markers Stripped' };
    }
    return { text: rawText, label: 'Ready' };
  }

  function requireSourceInput() {
    if (!d('inputText').value.trim()) {
      flashEl(d('inputCard'));
      toast('Add some Source Text first!', 'warning');
      d('inputText').focus();
      return false;
    }
    return true;
  }

  /* ---------------- WORKSPACE 2: READABILITY & CEFR ---------------- */
  function countSyllables(word) {
    let w = String(word || '').toLowerCase().replace(/[^a-z]/g, '');
    if (!w) return 0;
    if (w.length <= 3) return 1;
    w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
    const m = w.match(/[aeiouy]{1,2}/g);
    return Math.max(1, m ? m.length : 1);
  }

  function computeReadability(text) {
    const raw = String(text || '').trim();
    if (state.lastReadCacheMap.has(raw)) {
      return state.lastReadCacheMap.get(raw);
    }
    const cleanWords = (raw.match(ALPHA_WORD_RE) || [])
      .map(w => w.replace(/^['-]+|['-]+$/g, ''))
      .filter(w => /[A-Za-z]/.test(w));
    const wordCount = cleanWords.length;
    const sentences = (raw.match(SENT_RE) || []).map(s => s.trim()).filter(s => /[A-Za-z0-9]/.test(s));
    const sentCount = wordCount ? Math.max(1, sentences.length) : 0;
    const safeSentDiv = sentCount || 1;
    const paras = raw ? raw.split(/\n\s*\n/).filter(p => p.trim()).length : 0;
    const letters = (raw.match(/[A-Za-z]/g) || []).length;

    let syllables = 0;
    let complex = 0;
    const unique = new Set();
    const freq = Object.create(null);
    let longest = '';
    let longestLen = 0;

    for (const w of cleanWords) {
      const sy = countSyllables(w);
      syllables += sy;
      if (sy >= 3) complex++;
      const lw = w.toLowerCase();
      unique.add(lw);
      freq[lw] = (freq[lw] || 0) + 1;
    }
    for (const s of sentences) {
      const wc = (s.match(/\S+/g) || []).length;
      if (wc > longestLen) { longestLen = wc; longest = s; }
    }

    const asl = wordCount ? wordCount / safeSentDiv : 0;
    const asw = wordCount ? syllables / wordCount : 0;
    const fre = wordCount ? Math.max(0, Math.min(100, 206.835 - 1.015 * asl - 84.6 * asw)) : 0;
    const fkGrade = wordCount ? Math.max(0, 0.39 * asl + 11.8 * asw - 15.59) : 0;
    const fog = wordCount ? Math.max(0, 0.4 * (asl + 100 * (complex / wordCount))) : 0;
    const smog = wordCount ? Math.max(0, 1.043 * Math.sqrt(complex * (30 / safeSentDiv)) + 3.1291) : 0;
    const ari = wordCount ? Math.max(0, 4.71 * (letters / wordCount) + 0.5 * asl - 21.43) : 0;
    const ttr = wordCount ? (unique.size / wordCount) * 100 : 0;

    let cefr = 'A1';
    if (fkGrade >= 12.2) cefr = 'C2';
    else if (fkGrade >= 10.0) cefr = 'C1';
    else if (fkGrade >= 7.8) cefr = 'B2';
    else if (fkGrade >= 5.6) cefr = 'B1';
    else if (fkGrade >= 3.4) cefr = 'A2';

    const metrics = {
      wordCount, sentCount, paras, syllables, complex,
      uniqueCount: unique.size, ttr, asl, asw, fre, fkGrade, fog, smog, ari, cefr,
      freq, sentences, longest, longestLen
    };
    if (state.lastReadCacheMap.size >= 4) {
      state.lastReadCacheMap.delete(state.lastReadCacheMap.keys().next().value);
    }
    state.lastReadCacheMap.set(raw, metrics);
    return metrics;
  }

  function initLetterGrid() {
    const host = d('letterFrequency');
    const frag = document.createDocumentFragment();
    state.letterCells = [];
    for (let code = 65; code <= 90; code++) {
      const ch = String.fromCharCode(code);
      const cell = document.createElement('div');
      cell.className = 'ts-letter-cell';
      const lbl = document.createElement('div');
      lbl.className = 'text-[10px] font-black text-ink-muted leading-none mb-0.5';
      lbl.textContent = ch;
      const cnt = document.createElement('div');
      cnt.className = 'font-heading font-bold text-sm text-ink leading-none';
      cnt.textContent = '0';
      cell.append(lbl, cnt);
      frag.appendChild(cell);
      state.letterCells.push({ ch: ch.toLowerCase(), cell, cnt });
    }
    host.replaceChildren(frag);
  }

  function updateLetterGrid(text) {
    const counts = Object.create(null);
    const lower = String(text || '').toLowerCase();
    for (let i = 0; i < lower.length; i++) {
      const code = lower.charCodeAt(i);
      if (code >= 97 && code <= 122) {
        const ch = lower[i];
        counts[ch] = (counts[ch] || 0) + 1;
      }
    }
    for (const item of state.letterCells) {
      const n = counts[item.ch] || 0;
      item.cnt.textContent = String(n);
      item.cell.classList.toggle('has-hits', n > 0);
    }
  }

  // Highlight active search word directly on plain text before HTML serialization (entity-safe!)
  function renderTextWithFilter(text, filterLower) {
    if (!filterLower) return escapeHtml(text);
    const esc = escapeRegExp(filterLower);
    const re = new RegExp(`\\b(${esc})\\b`, 'gi');
    // Match on raw text chunks so HTML entities (&amp;, &#39;) are never matched
    let out = '';
    let last = 0;
    let m;
    while ((m = re.exec(text)) !== null) {
      out += escapeHtml(text.slice(last, m.index)) + `<span class="hl-match">${escapeHtml(m[1])}</span>`;
      last = m.index + m[0].length;
    }
    return out + escapeHtml(text.slice(last));
  }

  function renderAnalyzer() {
    const text = d('anInput').value || '';
    const m = computeReadability(text);
    const wpm = Math.max(60, parseFloat(d('anWpm').value) || 150);
    const fmtTime = (sec) => (sec < 60 ? `${sec}s` : `${Math.floor(sec / 60)}m ${sec % 60}s`);
    const readStr = fmtTime(Math.round((m.wordCount / wpm) * 60));
    const spkStr = fmtTime(Math.round((m.wordCount / 130) * 60));
    const filter = state.anWordFilter ? state.anWordFilter.toLowerCase() : '';

    d('anKpiStrip').innerHTML = [
      ['Words', m.wordCount],
      ['Sentences', m.sentCount],
      ['Paragraphs', m.paras],
      ['Read Time', readStr],
      ['Speak Time', spkStr],
      ['Lex. Diversity', `${m.ttr.toFixed(0)}%`]
    ].map(([k, v]) => `<div class="ts-card-sm p-2 text-center"><div class="ts-label-mini !text-[9.5px]">${k}</div><div class="font-mono text-lg font-bold text-ink">${v}</div></div>`).join('');

    d('anCefrBadge').textContent = m.wordCount ? `Est. ${m.cefr}` : '—';
    $$('#anCefrTrack .ts-cefr-step').forEach(el => el.classList.toggle('active', !!m.wordCount && el.dataset.cefr === m.cefr));

    const freLbl = m.fre >= 80 ? 'Easy' : m.fre >= 60 ? 'Standard' : m.fre >= 40 ? 'Fairly Hard' : 'Academic';
    d('anScoresBox').innerHTML = [
      ['Flesch Reading Ease', `${m.fre.toFixed(1)} (${freLbl})`],
      ['Flesch-Kincaid Grade', m.fkGrade.toFixed(1)],
      ['Gunning Fog Index', m.fog.toFixed(1)],
      ['SMOG Index', m.smog.toFixed(1)],
      ['Automated Readability', m.ari.toFixed(1)],
      ['Avg. Sentence Length', `${m.asl.toFixed(1)} w`],
      ['Complex (3+ Syll.)', `${m.complex} (${m.wordCount ? Math.round((m.complex / m.wordCount) * 100) : 0}%)`]
    ].map(([k, v]) => `<div class="flex justify-between gap-2"><span class="text-ink-muted">${k}</span><span class="font-bold">${v}</span></div>`).join('');

    d('anLongestSent').textContent = m.longestLen ? `Longest: ${m.longestLen} words` : '—';

    // Heatmap rendering (token-level, entity-safe)
    const mode = d('anHeatMode').value;
    const view = d('anHeatView');
    const leg = d('anHeatLegend');

    if (!text.trim()) {
      leg.innerHTML = '';
      view.innerHTML = '<span class="text-ink-muted">Type or paste text to inspect.</span>';
    } else if (mode === 'sentence') {
      leg.innerHTML = '<span class="hl-ok">≤12w Short</span><span class="hl-warn">13–20w Medium</span><span class="hl-orange">21–28w Long</span><span class="hl-pink">29+ Very Long</span>';
      const chunks = text.split(/([.!?]+|\n+)/);
      let html = '';
      for (let i = 0; i < chunks.length; i += 2) {
        const body = chunks[i] || '';
        const sep = chunks[i + 1] || '';
        if (!body.trim()) { html += escapeHtml(body + sep); continue; }
        const wc = countWordsFast(body);
        const cls = wc <= 12 ? 'hl-ok' : wc <= 20 ? 'hl-warn' : wc <= 28 ? 'hl-orange' : 'hl-pink';
        html += `<span class="${cls}" title="${wc} words">${renderTextWithFilter(body, filter)}${escapeHtml(sep)}</span>`;
      }
      view.innerHTML = html;
    } else if (mode === 'syllables') {
      leg.innerHTML = '<span class="hl-blue">2 Syllables</span><span class="hl-orange">3 Syllables</span><span class="hl-pink">4+ Syllables</span>';
      view.innerHTML = tokenizeHighlight(text, (tok) => {
        if (!/^[A-Za-z]+$/.test(tok)) return escapeHtml(tok);
        const isMatch = filter && tok.toLowerCase() === filter;
        const inner = escapeHtml(tok);
        if (isMatch) return `<span class="hl-match">${inner}</span>`;
        if (tok.length >= 4) {
          const s = countSyllables(tok);
          if (s >= 4) return `<span class="hl-pink" title="${s} syllables">${inner}</span>`;
          if (s === 3) return `<span class="hl-orange" title="${s} syllables">${inner}</span>`;
          if (s === 2 && tok.length >= 6) return `<span class="hl-blue" title="${s} syllables">${inner}</span>`;
        }
        return inner;
      });
    } else if (mode === 'passive') {
      leg.innerHTML = '<span class="hl-pink">Possible Passive Voice</span><span class="hl-warn">-ly Adverb</span>';
      PASSIVE_RE.lastIndex = 0;
      let html = '';
      let last = 0;
      let match;
      while ((match = PASSIVE_RE.exec(text)) !== null) {
        html += highlightAdverbs(text.slice(last, match.index), filter);
        html += `<span class="hl-pink" title="Possible passive voice">${renderTextWithFilter(match[0], filter)}</span>`;
        last = match.index + match[0].length;
      }
      html += highlightAdverbs(text.slice(last), filter);
      view.innerHTML = html;
    } else {
      leg.innerHTML = '<span class="hl-orange">Filler / Weak Word</span><span class="hl-blue">Repeated (3+x)</span>';
      view.innerHTML = tokenizeHighlight(text, (tok) => {
        if (!/^[A-Za-z']+$/.test(tok)) return escapeHtml(tok);
        const lw = tok.toLowerCase();
        const inner = escapeHtml(tok);
        if (filter && lw === filter) return `<span class="hl-match">${inner}</span>`;
        if (FILLER_WORDS.has(lw)) return `<span class="hl-orange" title="Weak/filler word">${inner}</span>`;
        if (lw.length >= 4 && !STOPWORDS.has(lw) && (m.freq[lw] || 0) >= 3) {
          return `<span class="hl-blue" title="Used ${m.freq[lw]} times">${inner}</span>`;
        }
        return inner;
      });
    }

    // Vocab Table
    const hideStop = d('anHideStop').checked;
    const rows = Object.entries(m.freq)
      .filter(([w]) => w.length >= 3 && (!hideStop || !STOPWORDS.has(w)))
      .sort((a, b) => (b[1] - a[1]) || (b[0].length - a[0].length))
      .slice(0, 40)
      .map(([word, count]) => ({ word, count, syll: countSyllables(word) }));
    state.lastVocabRows = rows;

    const noVocab = rows.length === 0;
    d('sendVocabBtn').disabled = noVocab;
    d('sendVocabInstantListBtn').disabled = noVocab;

    d('anVocabTable').innerHTML = noVocab
      ? '<span class="text-xs text-ink-muted italic px-1">Add text to profile vocabulary.</span>'
      : rows.map(r => `
        <button type="button" class="flex items-center justify-between gap-2 px-2 py-1 rounded border border-line-muted bg-card text-ink cursor-pointer text-left hover:bg-surface-muted ${state.anWordFilter === r.word ? '!border-orange bg-orange/15' : ''}" data-wclick="${escapeHtml(r.word)}">
          <span class="font-bold truncate">${escapeHtml(r.word)}</span>
          <span class="text-ink-muted shrink-0">${r.count}x • ${r.syll}s</span>
        </button>`).join('');

    updateLetterGrid(text);
    state.dirtyTabs.delete('analyze');
    updateHeaderStats();
  }

  function tokenizeHighlight(text, fn) {
    const re = /([A-Za-z']+)/g;
    let out = '';
    let last = 0;
    let m;
    while ((m = re.exec(text)) !== null) {
      if (m.index > last) out += escapeHtml(text.slice(last, m.index));
      out += fn(m[1]);
      last = m.index + m[0].length;
    }
    return out + escapeHtml(text.slice(last));
  }

  function highlightAdverbs(chunk, filter) {
    return tokenizeHighlight(chunk, (tok) => {
      const lw = tok.toLowerCase();
      const inner = escapeHtml(tok);
      if (filter && lw === filter) return `<span class="hl-match">${inner}</span>`;
      if (lw.length >= 5 && lw.endsWith('ly') && !ADVERB_EXCEPTIONS.has(lw)) {
        return `<span class="hl-warn" title="-ly adverb">${inner}</span>`;
      }
      return inner;
    });
  }

  /* ---------------- WORKSPACE 3: PREFIX/SUFFIX-TRIMMED LCS DIFF ---------------- */
  function computeWordDiff(aStr, bStr, ignoreCase = false) {
    const A = String(aStr || '').match(/\S+|\n/g) || [];
    const B = String(bStr || '').match(/\S+|\n/g) || [];
    const eq = (x, y) => (ignoreCase ? x.toLowerCase() === y.toLowerCase() : x === y);

    // Trim shared prefix & suffix tokens to shrink DP table dramatically
    let start = 0;
    const minLen = Math.min(A.length, B.length);
    while (start < minLen && eq(A[start], B[start])) start++;

    let endA = A.length;
    let endB = B.length;
    while (endA > start && endB > start && eq(A[endA - 1], B[endB - 1])) {
      endA--;
      endB--;
    }

    const prefixOps = [];
    for (let i = 0; i < start; i++) prefixOps.push({ type: 'eq', text: B[i] });

    const midA = A.slice(start, endA);
    const midB = B.slice(start, endB);
    const m = midA.length;
    const n = midB.length;
    const midOps = [];

    if (m === 0) {
      for (const tok of midB) midOps.push({ type: 'ins', text: tok });
    } else if (n === 0) {
      for (const tok of midA) midOps.push({ type: 'del', text: tok });
    } else if (m * n > 200000) {
      // Performance guard: line-level fallback for very large drafts
      const la = aStr.split('\n');
      const lb = bStr.split('\n');
      const maxL = Math.max(la.length, lb.length);
      const ops = [];
      for (let i = 0; i < maxL; i++) {
        const sa = la[i];
        const sb = lb[i];
        if (sa === undefined) { ops.push({ type: 'ins', text: sb }); }
        else if (sb === undefined) { ops.push({ type: 'del', text: sa }); }
        else if (eq(sa, sb)) { ops.push({ type: 'eq', text: sb }); }
        else { ops.push({ type: 'del', text: sa }); ops.push({ type: 'ins', text: sb }); }
        if (i < maxL - 1) ops.push({ type: 'eq', text: '\n' });
      }
      return ops;
    } else {
      const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
      for (let i = m - 1; i >= 0; i--) {
        for (let j = n - 1; j >= 0; j--) {
          dp[i][j] = eq(midA[i], midB[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
        }
      }
      let i = 0;
      let j = 0;
      while (i < m && j < n) {
        if (eq(midA[i], midB[j])) { midOps.push({ type: 'eq', text: midB[j] }); i++; j++; }
        else if (dp[i + 1][j] >= dp[i][j + 1]) { midOps.push({ type: 'del', text: midA[i++] }); }
        else { midOps.push({ type: 'ins', text: midB[j++] }); }
      }
      while (i < m) midOps.push({ type: 'del', text: midA[i++] });
      while (j < n) midOps.push({ type: 'ins', text: midB[j++] });
    }

    const suffixOps = [];
    for (let i = endB; i < B.length; i++) suffixOps.push({ type: 'eq', text: B[i] });
    return [...prefixOps, ...midOps, ...suffixOps];
  }

  function renderDiff() {
    const a = d('diffA').value || '';
    const b = d('diffB').value || '';
    const ops = computeWordDiff(a, b, d('diffIgnoreCase').checked);

    let ins = 0;
    let del = 0;
    let same = 0;
    for (const o of ops) {
      if (o.text === '\n') continue;
      if (o.type === 'ins') ins++;
      else if (o.type === 'del') del++;
      else same++;
    }
    const sim = (ins + del + same) ? ((same * 2) / (same * 2 + ins + del)) * 100 : 100;
    const rA = computeReadability(a);
    const rB = computeReadability(b);

    d('diffStatsBar').innerHTML = [
      [`+${ins} added`, 'bg-green text-on-green'],
      [`-${del} removed`, 'bg-pink text-on-pink'],
      [`${same} unchanged`, 'bg-surface-muted text-ink'],
      [`${sim.toFixed(0)}% similar`, 'bg-blue text-on-blue'],
      [`Grade ${rA.fkGrade.toFixed(1)} (${rA.cefr}) → ${rB.fkGrade.toFixed(1)} (${rB.cefr})`, 'bg-orange text-on-orange']
    ].map(([t, cls]) => `<span class="ts-badge ${cls}">${t}</span>`).join('');

    d('dfStudentLbl').textContent = d('dfStudent').value || '___________________';
    d('dfClassLbl').textContent = d('dfClass').value || '________';
    d('dfDateLbl').textContent = new Date().toISOString().slice(0, 10);
    d('dfScoreLbl').textContent = d('dfScore').value || '___/___';

    const area = d('diffRenderArea');
    if (state.diffMode === 'inline') {
      area.innerHTML = ops.map(o => {
        if (o.text === '\n') return '\n';
        const s = escapeHtml(o.text);
        if (o.type === 'ins') return `<span class="diff-ins">${s}</span>`;
        if (o.type === 'del') return `<span class="diff-del">${s}</span>`;
        return s;
      }).join(' ').replace(/[ ]*\n[ ]*/g, '\n');
    } else if (state.diffMode === 'side') {
      const la = a.split('\n');
      const lb = b.split('\n');
      const mx = Math.max(la.length, lb.length);
      let rows = '<div class="grid grid-cols-2 gap-3 font-bold text-xs mb-1"><div>Draft 1 (Original)</div><div>Draft 2 (Revised)</div></div>';
      for (let i = 0; i < mx; i++) {
        const sa = la[i] ?? '';
        const sb = lb[i] ?? '';
        const chg = d('diffIgnoreCase').checked ? sa.toLowerCase() !== sb.toLowerCase() : sa !== sb;
        rows += `<div class="grid grid-cols-2 gap-3 mb-2 text-xs">
          <div class="p-2 rounded border border-black/20 ${chg ? 'diff-line-del' : ''}">${escapeHtml(sa) || '&nbsp;'}</div>
          <div class="p-2 rounded border border-black/20 ${chg ? 'diff-line-add' : ''}">${escapeHtml(sb) || '&nbsp;'}</div>
        </div>`;
      }
      area.innerHTML = rows;
    } else {
      const changed = ops.filter(o => o.type !== 'eq' && o.text !== '\n');
      area.innerHTML = changed.length
        ? changed.map(o => (o.type === 'ins'
          ? `<span class="diff-ins">+ ${escapeHtml(o.text)}</span>`
          : `<span class="diff-del">- ${escapeHtml(o.text)}</span>`)).join(' &nbsp; ')
        : '<span class="opacity-60">No differences detected between Draft 1 and Draft 2.</span>';
    }

    const tags = $$('#diffTagChecks input:checked').map(c => c.value);
    const note = d('dfComment').value.trim();
    d('diffTagsArea').innerHTML =
      (tags.length ? `<div class="mb-2">Focus Areas: ${tags.map(t => `<span class="inline-block px-2 py-0.5 mr-1 mb-1 border border-[#18181B] rounded bg-[#FEF3C7] text-[#18181B]">${escapeHtml(t)}</span>`).join('')}</div>` : '') +
      (note ? `<div class="font-normal"><b>Teacher Note:</b> ${escapeHtml(note)}</div>` : '');

    state.dirtyTabs.delete('diff');
    updateHeaderStats();
  }

  async function exportDiffFeedbackPdf() {
    let PDFLib;
    try {
      toast('Preparing PDF engine...', 'info');
      PDFLib = await ensurePDFLib();
    } catch (_) {
      toast('Could not load pdf-lib CDN. Check your internet connection.', 'error');
      return;
    }
    const { PDFDocument, StandardFonts, rgb } = PDFLib;
    const doc = await PDFDocument.create();
    const fB = await doc.embedFont(StandardFonts.HelveticaBold);
    const fR = await doc.embedFont(StandardFonts.Helvetica);
    const p = doc.addPage([595.28, 841.89]);
    const W = 595.28;
    const H = 841.89;
    const mX = 42;
    const ink = rgb(0.09, 0.09, 0.11);
    let y = H - 40;

    p.drawText(sanitizeWinAnsi(`Student: ${d('dfStudent').value || '________________'}   Class: ${d('dfClass').value || '________'}   Score: ${d('dfScore').value || '___/___'}`), { x: mX, y, size: 10, font: fB, color: ink });
    y -= 10;
    p.drawLine({ start: { x: mX, y }, end: { x: W - mX, y }, thickness: 1.5, color: ink });
    y -= 24;
    p.drawText('Writing Feedback & Revision Sheet', { x: mX, y, size: 17, font: fB, color: ink });
    y -= 24;

    const writer = drawPdfWrappedMultiPage(doc, fR, fB, W, H, mX, ink, y, 'Made with KlassKit • Text Studio');
    const drawSection = (title, body, col = ink) => {
      writer.ensureSpace(32);
      writer.getPage().drawText(title, { x: mX, y: writer.getY(), size: 11, font: fB, color: col });
      writer.setY(writer.getY() - 16);
      writer.drawParagraphs(body, 10, 14, fR, ink);
      writer.setY(writer.getY() - 12);
    };

    drawSection('DRAFT 1 (ORIGINAL):', d('diffA').value || '-');
    drawSection('DRAFT 2 (REVISED):', d('diffB').value || '-', rgb(0.08, 0.45, 0.22));
    const tags = $$('#diffTagChecks input:checked').map(c => c.value).join(', ');
    if (tags) drawSection('FOCUS AREAS:', tags);
    if (d('dfComment').value.trim()) drawSection('TEACHER NOTE:', d('dfComment').value.trim());

    writer.drawFooter();
    downloadBlob(new Blob([await doc.save()], { type: 'application/pdf' }), 'klasskit-writing-feedback.pdf');
    playSfx('success');
    toast('Downloaded Writing Feedback PDF!', 'success');
  }

  /* ---------------- WORKSPACE 5: ELT WARM-UPS ---------------- */
  function updateEltModeOptsUI() {
    const m = d('eltMode').value;
    d('eltVocabWrap').classList.toggle('hidden', m !== 'cloze');
    const host = d('eltModeOpts');
    if (m === 'cloze') {
      host.innerHTML = `
        <div><span class="text-[10px] font-bold block mb-0.5">Mask Strategy</span>
          <select id="eltClzType" class="ts-select !py-1 !text-xs">
            <option value="nth">Every Nth Word</option>
            <option value="func">Articles &amp; Prep</option>
            <option value="aux">Aux / Be / Modal</option>
            <option value="custom">Custom List</option>
            <option value="first">First-Letter Hint</option>
          </select>
        </div>
        <div><span class="text-[10px] font-bold block mb-0.5">Every N</span><input id="eltClzN" type="number" min="3" max="15" value="6" class="ts-input font-mono !py-1 !text-xs" /></div>`;
      delete dom.eltClzType;
      delete dom.eltClzN;
    } else if (m === 'wordJumble') {
      host.innerHTML = '<label class="ts-toggle-row text-[11px] col-span-2"><span>Keep punctuation separate</span><input id="eltKeepP" type="checkbox" checked /></label>';
      delete dom.eltKeepP;
    } else {
      host.innerHTML = '';
    }
    $$('select, input', host).forEach(el => { el.onchange = renderEltWarmup; });
  }

  function buildEltActivity(mode, text, opts = {}) {
    const cleanText = String(text || '').trim();
    if (mode === 'punct') {
      const stripped = cleanText.toLowerCase().replace(/[.,!?;:"'\u2018\u2019\u201C\u201D()]/g, '').replace(/[ \t]{2,}/g, ' ');
      return {
        instr: 'Rewrite the paragraph below with correct capital letters, periods, commas, apostrophes, and question marks.',
        studentPlain: stripped,
        keyPlain: cleanText,
        studentHtml: `<div class="p-4 border-2 border-[#18181B] rounded-lg bg-[#F9FAFB] leading-loose text-[15px] mb-5">${escapeHtml(stripped)}</div><div class="text-xs font-bold mb-2">Your Corrected Version:</div>${Array.from({ length: 8 }, () => '<div class="border-b border-[#6B7280] h-8"></div>').join('')}`,
        keyHtml: `<div class="p-4 border-2 border-[#18181B] rounded-lg leading-relaxed text-[15px] whitespace-pre-wrap">${escapeHtml(cleanText)}</div>`
      };
    }
    if (mode === 'sentScram') {
      const sents = splitSentences(cleanText);
      const items = sents.map((s, i) => ({ orig: i + 1, s }));
      let shuf = shuffleArr(items);
      if (items.length > 1 && shuf.every((x, i) => x.orig === items[i].orig)) shuf = [...items.slice(1), items[0]];
      const itemLabel = (idx) => {
        if (idx < 26) return String.fromCharCode(65 + idx);
        return String.fromCharCode(65 + Math.floor(idx / 26) - 1) + String.fromCharCode(65 + (idx % 26));
      };
      return {
        instr: 'Number the sentences in the correct logical order (1, 2, 3...) to rebuild the text.',
        studentPlain: shuf.map((x, i) => `[  ] ${itemLabel(i)}. ${x.s}`).join('\n'),
        keyPlain: items.map(x => `${x.orig}. ${x.s}`).join('\n'),
        studentHtml: `<div class="flex flex-col gap-3">${shuf.map((x, i) => `<div class="p-3 border-2 border-[#18181B] rounded-lg flex gap-3 items-start text-sm"><span class="font-mono font-bold border-2 border-[#18181B] w-8 h-8 flex items-center justify-center rounded shrink-0">&nbsp;</span><div><b>${itemLabel(i)}.</b> ${escapeHtml(x.s)}</div></div>`).join('')}</div>`,
        keyHtml: items.map(x => `<div class="mb-2 text-sm"><b>${x.orig}.</b> ${escapeHtml(x.s)}</div>`).join('')
      };
    }
    if (mode === 'wordJumble') {
      const keepP = opts.keepP !== false;
      const rows = splitSentences(cleanText).map((s, i) => {
        const pEnd = keepP ? (s.match(/[.!?]+$/) || [''])[0] : '';
        const body = keepP ? s.replace(/[.!?]+$/, '') : s;
        return { idx: i + 1, jumbled: shuffleArr(body.split(/\s+/).filter(Boolean)).join(' / ') + (pEnd ? `  [ ${pEnd} ]` : ''), orig: s };
      });
      return {
        instr: 'Unscramble the words in each box to write a complete, correct sentence.',
        studentPlain: rows.map(r => `${r.idx}. ${r.jumbled}`).join('\n\n'),
        keyPlain: rows.map(r => `${r.idx}. ${r.orig}`).join('\n'),
        studentHtml: rows.map(r => `<div class="mb-4 pb-3 border-b border-black/15"><div class="text-sm font-bold mb-2"><b>${r.idx}.</b> <span class="font-mono">${escapeHtml(r.jumbled)}</span></div><div class="border-b border-[#6B7280] h-7"></div></div>`).join(''),
        keyHtml: rows.map(r => `<div class="mb-2 text-sm"><b>${r.idx}.</b> ${escapeHtml(r.orig)}</div>`).join('')
      };
    }
    if (mode === 'paraScram') {
      const tagged = cleanText.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean).map((p, i) => ({ orig: i + 1, p }));
      let shuf = shuffleArr(tagged);
      if (tagged.length > 1 && shuf.every((x, i) => x.orig === tagged[i].orig)) shuf = [...tagged.slice(1), tagged[0]];
      const partLabel = (idx) => (idx < 26 ? String.fromCharCode(65 + idx) : `P${idx + 1}`);
      return {
        instr: 'Read the paragraphs and number them in the correct reading order.',
        studentPlain: shuf.map((x, i) => `[  ] Part ${partLabel(i)}:\n${x.p}`).join('\n\n'),
        keyPlain: tagged.map(x => `${x.orig}. ${x.p}`).join('\n\n'),
        studentHtml: shuf.map((x, i) => `<div class="p-3.5 border-2 border-[#18181B] rounded-lg mb-3 text-sm leading-relaxed flex gap-3"><span class="font-mono font-bold border-2 border-[#18181B] w-9 h-9 flex items-center justify-center rounded shrink-0">&nbsp;</span><div><b>Part ${partLabel(i)}:</b> ${escapeHtml(x.p)}</div></div>`).join(''),
        keyHtml: tagged.map(x => `<div class="mb-3 text-sm"><b>${x.orig}.</b> ${escapeHtml(x.p)}</div>`).join('')
      };
    }
    if (mode === 'cloze') {
      const ctype = opts.ctype || 'nth';
      const nStep = Math.max(3, parseInt(opts.nStep || '6', 10));
      const customSet = new Set(String(opts.vocab || '').split(/[,\n]+/).map(s => s.trim().toLowerCase()).filter(Boolean));
      const answers = [];
      let wc = 0;
      const blanked = cleanText.replace(/\b([A-Za-z]+(?:['\u2019][A-Za-z]+)?)\b/g, (m) => {
        wc++;
        const lw = m.toLowerCase();
        let hit = false;
        if (ctype === 'func') hit = FUNC_WORDS.has(lw);
        else if (ctype === 'aux') hit = AUX_VERBS.has(lw);
        else if (ctype === 'custom') hit = customSet.has(lw);
        else if (ctype === 'first') hit = wc % nStep === 0 && m.length > 3;
        else hit = wc % nStep === 0 && m.length > 2;
        if (!hit) return m;
        answers.push(m);
        return ctype === 'first' ? `(${answers.length}) ${m[0]}${'_'.repeat(Math.max(4, m.length - 1))}` : `(${answers.length}) _________`;
      });
      const bank = shuffleArr(answers.slice());
      return {
        instr: 'Fill in each missing word using context clues (and the Word Bank if provided).',
        studentPlain: (ctype !== 'first' && bank.length ? `WORD BANK: ${bank.join(' | ')}\n\n` : '') + blanked,
        keyPlain: answers.map((a, i) => `${i + 1}. ${a}`).join('\n'),
        studentHtml: (ctype !== 'first' && bank.length ? `<div class="border-2 border-[#18181B] rounded-lg p-3 mb-4 bg-[#F3F4F6] text-sm"><b>WORD BANK:</b> ${bank.map(escapeHtml).join(' &nbsp;&bull;&nbsp; ')}</div>` : '') +
          `<div class="text-[15px] leading-[2.3] whitespace-pre-wrap">${escapeHtml(blanked)}</div>`,
        keyHtml: `<div class="grid grid-cols-2 gap-2 text-sm font-bold">${answers.map((a, i) => `<div>${i + 1}. ${escapeHtml(a)}</div>`).join('')}</div>`
      };
    }
    if (mode === 'snake') {
      const snake = cleanText.toLowerCase().replace(/[^a-z0-9]/g, '');
      return {
        instr: 'Draw slash lines (/) to separate every word, then rewrite the passage neatly below.',
        studentPlain: snake,
        keyPlain: cleanText,
        studentHtml: `<div class="p-4 border-2 border-[#18181B] rounded-lg bg-[#F9FAFB] font-mono text-base break-all tracking-wider leading-loose mb-5">${escapeHtml(snake)}</div>${Array.from({ length: 8 }, () => '<div class="border-b border-[#6B7280] h-8"></div>').join('')}`,
        keyHtml: `<div class="text-[15px] leading-relaxed whitespace-pre-wrap">${escapeHtml(cleanText)}</div>`
      };
    }
    const devow = cleanText.replace(/[aeiouAEIOU]/g, '_');
    return {
      instr: 'Restore the missing vowels (A, E, I, O, U) to rebuild the target passage.',
      studentPlain: devow,
      keyPlain: cleanText,
      studentHtml: `<div class="p-4 border-2 border-[#18181B] rounded-lg bg-[#F9FAFB] font-mono text-[14.5px] leading-[2.2] whitespace-pre-wrap">${escapeHtml(devow)}</div>`,
      keyHtml: `<div class="text-[15px] leading-relaxed whitespace-pre-wrap">${escapeHtml(cleanText)}</div>`
    };
  }

  function renderEltWarmup() {
    const mode = d('eltMode').value;
    const title = d('eltTitle').value || 'KlassKit Warm-Up';
    const level = d('eltLevel').value || '';
    const showHead = d('eltHeader').checked;
    const showKey = d('eltKey').checked;
    const showFoot = d('eltFooter').checked;
    const built = buildEltActivity(mode, d('eltInput').value, {
      ctype: document.getElementById('eltClzType')?.value || 'nth',
      nStep: document.getElementById('eltClzN')?.value || '6',
      vocab: d('eltVocab').value,
      keepP: document.getElementById('eltKeepP')?.checked !== false
    });
    state.lastEltData = { title, level, showHead, showKey, showFoot, ...built };

    const sheet = (sub, body) => `
      <div class="print-sheet">
        <div>
          ${showHead ? '<div class="ws-head"><span>Name: ___________________</span><span>Class: _________</span><span>Date: _________</span><span>Score: ___/___</span></div>' : ''}
          <div class="flex justify-between items-start gap-2 mb-1">
            <h2 class="font-heading text-2xl font-bold leading-tight">${escapeHtml(title)}</h2>
            <span class="text-xs font-mono font-bold border-2 border-[#18181B] px-2 py-0.5 rounded">${escapeHtml(level || sub)}</span>
          </div>
          <p class="text-xs italic opacity-75 mb-4"><b>${escapeHtml(sub)}:</b> ${escapeHtml(built.instr)}</p>
          ${body}
        </div>
        ${showFoot ? `<div class="ws-foot"><span>Made with KlassKit • Text Studio</span><span>${escapeHtml(title)} • ${escapeHtml(sub)}</span></div>` : ''}
      </div>`;

    d('eltPreviewHost').innerHTML = sheet('Student Sheet', built.studentHtml) + (showKey ? sheet('ANSWER KEY', built.keyHtml) : '');
    state.dirtyTabs.delete('elt');
    updateHeaderStats();
  }

  async function downloadEltPdf() {
    let PDFLib;
    try {
      toast('Preparing PDF engine...', 'info');
      PDFLib = await ensurePDFLib();
    } catch (_) {
      toast('Could not load pdf-lib CDN. Check your internet connection.', 'error');
      return;
    }
    renderEltWarmup();
    const info = state.lastEltData;
    if (!info) return;
    const { PDFDocument, StandardFonts, rgb } = PDFLib;
    const doc = await PDFDocument.create();
    const fB = await doc.embedFont(StandardFonts.HelveticaBold);
    const fR = await doc.embedFont(StandardFonts.Helvetica);
    const fI = await doc.embedFont(StandardFonts.HelveticaOblique);
    const W = 595.28;
    const H = 841.89;
    const mX = 40;
    const ink = rgb(0.09, 0.09, 0.11);

    const addPage = (sub, bodyText) => {
      const drawHead = (pg, includeStudentLine = false) => {
        let y = H - 38;
        if (includeStudentLine && info.showHead) {
          pg.drawText('Name: _______________________   Class: ________   Date: ________   Score: ___/___', { x: mX, y, size: 9, font: fB, color: ink });
          y -= 8;
          pg.drawLine({ start: { x: mX, y }, end: { x: W - mX, y }, thickness: 1.5, color: ink });
          y -= 24;
        }
        const safeTitle = sanitizeWinAnsi(info.title);
        pg.drawText(safeTitle, { x: mX, y, size: 18, font: fB, color: ink, maxWidth: W - mX * 2 });
        const titleLines = Math.max(1, Math.ceil(fB.widthOfTextAtSize(safeTitle, 18) / Math.max(120, W - mX * 2)));
        y -= titleLines * 22;
        if (includeStudentLine) {
          const instrTxt = sanitizeWinAnsi(`${sub}: ${info.instr}`);
          pg.drawText(instrTxt, { x: mX, y, size: 9.5, font: fI, color: rgb(0.38, 0.4, 0.44), maxWidth: W - mX * 2, lineHeight: 13 });
          const instrLines = Math.max(1, Math.ceil(fI.widthOfTextAtSize(instrTxt, 9.5) / Math.max(120, W - mX * 2)));
          y -= instrLines * 13 + 14;
        } else {
          pg.drawText(sanitizeWinAnsi(`${sub} (continued)`), { x: mX, y, size: 9.5, font: fI, color: rgb(0.38, 0.4, 0.44) });
          y -= 18;
        }
        return y;
      };
      const firstPage = doc.addPage([W, H]);
      const startY = drawHead(firstPage, true);
      const writer = drawPdfWrappedMultiPage(
        doc, fR, fB, W, H, mX, ink, startY,
        info.showFoot ? 'Made with KlassKit • Text Studio' : '',
        (pg) => drawHead(pg, false)
      );
      writer.drawParagraphs(bodyText, 11.5, 20, fR, ink);
      writer.drawFooter();
    };

    addPage('Student Sheet', info.studentPlain);
    if (info.showKey) addPage('ANSWER KEY', info.keyPlain);
    downloadBlob(new Blob([await doc.save()], { type: 'application/pdf' }), `klasskit-warmup-${d('eltMode').value}.pdf`);
    playSfx('success');
    toast('Downloaded ELT Warm-Up PDF!', 'success');
  }

  /* ---------------- WORKSPACE 6: SPEECH & PACER ---------------- */
  function renderSpeechView() {
    const text = d('spInput').value.trim();
    const wpm = Math.max(80, parseFloat(d('spWpm').value) || 135);
    const words = text.match(WORD_RE) || [];
    const secs = Math.round((words.length / wpm) * 60);
    const durStr = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    const fs = parseInt(d('spFontSize').value, 10) || 28;
    const mode = d('spViewMode').value;
    const qs = (text.match(/\?/g) || []).length;

    d('spWpmVal').textContent = `${wpm} WPM`;
    d('spFontVal').textContent = `${fs}px`;
    d('spDuration').textContent = durStr;
    d('spWordsMeta').textContent = `${words.length} words • ${qs} rhetorical Qs`;

    SIGNPOST_RE.lastIndex = 0;
    SPEECH_FILLER_RE.lastIndex = 0;
    const signCount = (text.match(SIGNPOST_RE) || []).length;
    const fillCount = (text.match(SPEECH_FILLER_RE) || []).length;
    d('spCoachStats').innerHTML = `
      <div class="flex justify-between"><span>Signposts:</span><span class="text-green-ink">${signCount}</span></div>
      <div class="flex justify-between"><span>Fillers:</span><span class="text-pink-ink">${fillCount}</span></div>
      <div class="flex justify-between"><span>Questions:</span><span class="text-blue-ink">${qs}</span></div>`;

    const pBox = d('spPrompterBox');
    const cView = d('spCoachView');
    const isPrompt = mode === 'prompt';
    pBox.classList.toggle('hidden', !isPrompt);
    cView.classList.toggle('hidden', isPrompt);
    pBox.classList.toggle('light-mode', d('spLight').checked);
    pBox.classList.toggle('mirrored', d('spMirror').checked);
    pBox.style.fontSize = `${fs}px`;

    if (isPrompt) {
      d('spPrompterContent').innerHTML = text
        ? escapeHtml(text).replace(/\n\n+/g, '<div class="h-10"></div>').replace(/\n/g, '<br/>')
        : '<span class="opacity-50">Paste a speech or reading script above and hit Start to scroll!</span>';
    } else if (mode === 'markers') {
      // Safe segment-based highlighting over raw text (never regexing HTML!)
      const parts = text.split(/([^.!?\n]*\?)/g);
      const html = parts.map((part, idx) => {
        if (!part) return '';
        if (idx % 2 === 1) return `<span class="hl-blue" title="Question">${escapeHtml(part)}</span>`;
        SIGNPOST_RE.lastIndex = 0;
        let out = '';
        let last = 0;
        let m;
        while ((m = SIGNPOST_RE.exec(part)) !== null) {
          out += markSpeechFillers(part.slice(last, m.index));
          out += `<span class="hl-ok" title="Signpost">${escapeHtml(m[0])}</span>`;
          last = m.index + m[0].length;
        }
        return out + markSpeechFillers(part.slice(last));
      }).join('');
      cView.innerHTML = `<div class="print-sheet"><h3 class="font-heading text-lg font-bold mb-3">Discourse &amp; Rhetorical Highlights</h3><div class="text-sm leading-loose whitespace-pre-wrap">${html}</div><div class="ws-foot"><span>Made with KlassKit</span><span>Green = Signposts • Pink = Fillers • Blue = Questions</span></div></div>`;
    } else if (mode === 'pauses') {
      const paused = text
        .split(/([,;:]\s+|[.!?]+\s+)/)
        .map((chunk) => {
          if (/^[,;:]\s+$/.test(chunk)) return `${escapeHtml(chunk.trimEnd())} <b style="color:#EA580C;">/</b> `;
          if (/^[.!?]+\s+$/.test(chunk)) return `${escapeHtml(chunk.trimEnd())} <b style="color:#DC2626;">//</b>\n`;
          return escapeHtml(chunk);
        })
        .join('');
      cView.innerHTML = `<div class="print-sheet"><h3 class="font-heading text-lg font-bold mb-3">Breath-Group Pause Cues</h3><div class="text-base leading-[2] whitespace-pre-wrap font-semibold">${paused}</div><div class="ws-foot"><span>Made with KlassKit</span><span>/ = short pause • // = full breath pause</span></div></div>`;
    } else if (mode === 'timed') {
      const wArr = text.split(/\s+/).filter(Boolean);
      const stepW = Math.max(20, Math.round((wpm / 60) * 30));
      let out = '';
      for (let i = 0; i < wArr.length; i += stepW) {
        const tSec = Math.round((i / wpm) * 60);
        const tag = `[${Math.floor(tSec / 60)}:${String(tSec % 60).padStart(2, '0')}]`;
        out += `<div class="mb-3"><span class="inline-block font-mono text-xs font-bold px-2 py-0.5 rounded border border-[#18181B] bg-[#FEF3C7] text-[#18181B] mr-2">${tag}</span>${escapeHtml(wArr.slice(i, i + stepW).join(' '))}</div>`;
      }
      cView.innerHTML = `<div class="print-sheet"><h3 class="font-heading text-lg font-bold mb-3">Timestamped Script (${wpm} WPM)</h3><div class="text-sm leading-relaxed">${out}</div><div class="ws-foot"><span>Made with KlassKit</span><span>Total est. ${durStr}</span></div></div>`;
    } else {
      const wArr = text.split(/\s+/).filter(Boolean);
      const cards = [];
      for (let i = 0; i < wArr.length; i += 38) cards.push(wArr.slice(i, i + 38).join(' '));
      cView.innerHTML = `<div class="print-sheet"><h3 class="font-heading text-lg font-bold mb-3">Printable Speaking Cue Cards</h3><div class="grid grid-cols-1 sm:grid-cols-2 gap-4">${cards.map((c, idx) => `<div class="border-2 border-dashed border-[#18181B] rounded-xl p-4 min-h-[170px] flex flex-col justify-between"><div class="text-xs font-mono font-bold opacity-60 mb-2">CARD ${idx + 1} / ${cards.length}</div><div class="text-base font-bold leading-snug">${escapeHtml(c)}</div></div>`).join('')}</div><div class="ws-foot"><span>Made with KlassKit</span><span>Cut along dashed borders</span></div></div>`;
    }
    state.dirtyTabs.delete('speech');
    updateHeaderStats();
  }

  function markSpeechFillers(chunk) {
    SPEECH_FILLER_RE.lastIndex = 0;
    let out = '';
    let last = 0;
    let m;
    while ((m = SPEECH_FILLER_RE.exec(chunk)) !== null) {
      out += escapeHtml(chunk.slice(last, m.index)) + `<span class="hl-pink" title="Possible filler">${escapeHtml(m[0])}</span>`;
      last = m.index + m[0].length;
    }
    return out + escapeHtml(chunk.slice(last));
  }

  function setSpeechPlaying(playing) {
    state.spPlaying = playing;
    const btn = d('btnSpPlay');
    btn.innerHTML = playing
      ? '<i data-lucide="pause" class="w-3.5 h-3.5"></i><span>Pause</span>'
      : '<i data-lucide="play" class="w-3.5 h-3.5"></i><span>Start</span>';
    refreshIcons(btn);

    if (state.spRaf) {
      cancelAnimationFrame(state.spRaf);
      state.spRaf = null;
    }
    if (!playing) return;
    if (d('spViewMode').value !== 'prompt') {
      d('spViewMode').value = 'prompt';
      renderSpeechView();
    }
    const startBox = d('spPrompterBox');
    state.spScrollPos = startBox ? startBox.scrollTop : 0;
    state.spLastTs = performance.now();
    const step = (ts) => {
      if (!state.spPlaying) return;
      const dt = Math.min(0.1, (ts - state.spLastTs) / 1000);
      state.spLastTs = ts;
      const box = d('spPrompterBox');
      const wpm = parseFloat(d('spWpm').value) || 135;
      // Sync if the user manually scrolled the teleprompter
      if (Math.abs(box.scrollTop - state.spScrollPos) > 4) state.spScrollPos = box.scrollTop;
      state.spScrollPos += Math.max(18, (wpm / 135) * 42) * dt;
      box.scrollTop = state.spScrollPos;
      if (box.scrollTop + box.clientHeight >= box.scrollHeight - 4) {
        setSpeechPlaying(false);
        return;
      }
      state.spRaf = requestAnimationFrame(step);
    };
    state.spRaf = requestAnimationFrame(step);
  }

  /* ---------------- WORKSPACE 1: OCR LAB (CACHED + rAF) ---------------- */
  function activeOcrItem() {
    return state.ocrItems.find(x => x.id === state.ocrActiveId) || null;
  }

  function makeSampleOcrImage(kind = 'page') {
    const cv = document.createElement('canvas');
    cv.width = 920;
    cv.height = 540;
    const ctx = cv.getContext('2d');
    if (kind === 'board') {
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(0, 0, 920, 540);
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 8;
      ctx.strokeRect(12, 12, 896, 516);
      ctx.fillStyle = '#F8FAFC';
      ctx.font = 'bold 42px Helvetica, Arial, sans-serif';
      ctx.fillText('UNIT 4: RESTAURANT VOCABULARY', 64, 96);
      ctx.font = 'bold 34px Helvetica, Arial, sans-serif';
      [
        '1. appetizer - small starter dish',
        '2. beverage - drink like tea or juice',
        '3. main course - largest meal plate',
        '4. dessert - sweet food after dinner',
        '5. reservation - booking a table early'
      ].forEach((ln, i) => ctx.fillText(ln, 64, 178 + i * 68));
      return { name: 'chalkboard-vocab.png', dataUrl: cv.toDataURL('image/png'), invertSuggested: true };
    }
    ctx.fillStyle = '#F8F7F2';
    ctx.fillRect(0, 0, 920, 540);
    ctx.fillStyle = '#18181B';
    ctx.font = 'bold 36px Georgia, serif';
    ctx.fillText('Reading: Afternoon at Harbor Bistro', 56, 86);
    ctx.fillRect(56, 102, 808, 3);
    ctx.font = '29px Helvetica, Arial, sans-serif';
    [
      'Every Saturday evening, families gather at Harbor Bistro',
      'to enjoy warm garlic bread, mushroom soup, and fresh',
      'grilled salmon. Waiters always smile and ask if guests',
      'have a reservation before showing them to a table near',
      'the window. Do not forget to try mango cheesecake for',
      'dessert before asking politely for the bill!'
    ].forEach((ln, i) => ctx.fillText(ln, 56, 168 + i * 54));
    return { name: 'textbook-page-sample.png', dataUrl: cv.toDataURL('image/png'), invertSuggested: false };
  }

  async function addOcrImage(dataUrl, name, selectIt = true, invertHint = null) {
    const im = await loadImg(dataUrl);
    const id = nextId('ocr');
    state.ocrImgCache.set(id, im);
    const item = {
      id, name, dataUrl,
      origW: im.naturalWidth || im.width, origH: im.naturalHeight || im.height,
      rot: 0, text: '', confidence: null, words: [], done: false
    };
    state.ocrItems.push(item);
    if (selectIt || !state.ocrActiveId) {
      state.ocrActiveId = id;
      state.ocrCrop = null;
      if (invertHint !== null) d('ocrInvert').checked = invertHint;
      d('ocrOutput').value = '';
      d('ocrCropLabel').textContent = '';
      updateOcrConfView(item);
    }
    renderOcrQueue();
    scheduleOcrPreview(false);
  }

  function renderOcrQueue() {
    const host = d('ocrQueueStrip');
    if (!state.ocrItems.length) {
      host.innerHTML = '<span class="text-xs font-bold text-ink-muted">No images queued</span>';
      return;
    }
    host.innerHTML = state.ocrItems.map(it => `
      <button type="button" class="ts-ocr-thumb ${it.id === state.ocrActiveId ? 'active' : ''}" data-oid="${it.id}" title="${escapeHtml(it.name)}">
        <img src="${it.dataUrl}" alt="${escapeHtml(it.name)}" />
        ${it.done ? '<span class="ts-ocr-thumb-done">&#10003;</span>' : ''}
      </button>`).join('');
  }

  async function getRotatedBaseCanvas(item) {
    const rot = ((item.rot || 0) % 360 + 360) % 360;
    const key = `${item.id}:${rot}`;
    if (state.ocrRotCache.has(key)) return state.ocrRotCache.get(key);
    let im = state.ocrImgCache.get(item.id);
    if (!im) {
      im = await loadImg(item.dataUrl);
      state.ocrImgCache.set(item.id, im);
    }
    const swap = rot === 90 || rot === 270;
    const rw = swap ? im.naturalHeight : im.naturalWidth;
    const rh = swap ? im.naturalWidth : im.naturalHeight;
    const base = document.createElement('canvas');
    base.width = rw;
    base.height = rh;
    const bctx = base.getContext('2d');
    bctx.fillStyle = '#FFFFFF';
    bctx.fillRect(0, 0, rw, rh);
    bctx.save();
    bctx.translate(rw / 2, rh / 2);
    bctx.rotate((rot * Math.PI) / 180);
    bctx.drawImage(im, -im.naturalWidth / 2, -im.naturalHeight / 2);
    bctx.restore();
    state.ocrRotCache.set(key, base);
    enforceOcrCacheLimit();
    return base;
  }

  async function buildProcessedOcrCanvas(item, previewOnly = false) {
    const base = await getRotatedBaseCanvas(item);
    const rw = base.width;
    const rh = base.height;

    let sx = 0, sy = 0, sw = rw, sh = rh;
    if (state.ocrCrop && item.id === state.ocrActiveId) {
      sx = Math.round(state.ocrCrop.x * rw);
      sy = Math.round(state.ocrCrop.y * rh);
      sw = Math.max(20, Math.round(state.ocrCrop.w * rw));
      sh = Math.max(20, Math.round(state.ocrCrop.h * rh));
    }

    const rawScale = parseFloat(d('ocrScale').value) || 1;
    const maxDim = previewOnly ? 920 : 2800;
    const effScale = Math.min(rawScale, maxDim / Math.max(1, sw, sh));
    const out = document.createElement('canvas');
    out.width = Math.max(16, Math.round(sw * effScale));
    out.height = Math.max(16, Math.round(sh * effScale));
    const ctx = out.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(base, sx, sy, sw, sh, 0, 0, out.width, out.height);

    const gray = d('ocrGray').checked;
    const inv = d('ocrInvert').checked;
    const bin = d('ocrBinarize').checked;
    const contrast = parseFloat(d('ocrContrast').value) || 0;
    const thresh = parseFloat(d('ocrThresh').value) || 155;
    const sharpen = d('ocrSharpen').checked;

    if (gray || inv || bin || contrast !== 0 || sharpen) {
      const img = ctx.getImageData(0, 0, out.width, out.height);
      const px = img.data;
      const cv = contrast * 2.55;
      const cFac = (259 * (cv + 255)) / (255 * (259 - cv));
      for (let i = 0; i < px.length; i += 4) {
        let r = px[i], g = px[i + 1], b = px[i + 2];
        if (gray || bin) { const y = 0.299 * r + 0.587 * g + 0.114 * b; r = g = b = y; }
        r = cFac * (r - 128) + 128;
        g = cFac * (g - 128) + 128;
        b = cFac * (b - 128) + 128;
        if (r < 0) r = 0; else if (r > 255) r = 255;
        if (g < 0) g = 0; else if (g > 255) g = 255;
        if (b < 0) b = 0; else if (b > 255) b = 255;
        if (inv) { r = 255 - r; g = 255 - g; b = 255 - b; }
        if (bin) { const y = 0.299 * r + 0.587 * g + 0.114 * b; r = g = b = y >= thresh ? 255 : 0; }
        px[i] = r; px[i + 1] = g; px[i + 2] = b;
      }
      if (sharpen) {
        const src = new Uint8ClampedArray(px);
        const W = out.width;
        const H = out.height;
        const stride = W * 4;
        for (let y = 1; y < H - 1; y++) {
          let idx = y * stride + 4;
          for (let x = 1; x < W - 1; x++, idx += 4) {
            for (let c = 0; c < 3; c++) {
              const v = 5 * src[idx + c] - src[idx - 4 + c] - src[idx + 4 + c] - src[idx - stride + c] - src[idx + stride + c];
              px[idx + c] = v < 0 ? 0 : v > 255 ? 255 : v;
            }
          }
        }
      }
      ctx.putImageData(img, 0, 0);
    }
    return out;
  }

  function scheduleOcrPreview(previewOnly = true) {
    if (ocrRafId) return;
    ocrRafId = requestAnimationFrame(async () => {
      ocrRafId = 0;
      const seq = ++state.ocrRenderSeq;
      const it = activeOcrItem();
      const cv = d('ocrPreviewCanvas');
      if (!it) {
        cv.width = 360;
        cv.height = 180;
        d('ocrImgDim').textContent = '—';
        return;
      }
      const proc = await buildProcessedOcrCanvas(it, previewOnly);
      if (seq !== state.ocrRenderSeq) return; // stale frame guard
      cv.width = proc.width;
      cv.height = proc.height;
      cv.getContext('2d').drawImage(proc, 0, 0);
      cv.style.width = `${Math.min(520, proc.width)}px`;
      cv.style.height = 'auto';
      d('ocrImgDim').textContent = `${proc.width}×${proc.height}px`;
      d('ocrCropLabel').textContent = state.ocrCrop ? '(Cropped Region)' : '';
    });
  }

  function cleanOcrPostText(raw) {
    if (!d('ocrAutoClean').checked) return String(raw || '').trim();
    return String(raw || '')
      .replace(/-\s*\n\s*/g, '')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .replace(/(?<!\n)\n(?!\n)/g, ' ')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();
  }

  function updateOcrConfView(item) {
    const box = d('ocrConfView');
    const badge = d('ocrConfBadge');
    badge.classList.remove('bg-green', 'text-on-green', 'bg-orange', 'text-on-orange', 'bg-pink', 'text-on-pink');
    if (!item || !item.words || !item.words.length) {
      box.innerHTML = '<span class="text-ink-muted">Run Extract Text to inspect word-level OCR confidence.</span>';
      badge.textContent = item?.done ? 'Done' : 'Ready';
      return;
    }
    const cut = parseFloat(d('ocrFlagCutoff').value) || 72;
    let lowCount = 0;
    const html = item.words.map(w => {
      const safe = escapeHtml(w.text);
      if (w.confidence < cut) {
        lowCount++;
        return `<span class="hl-lowconf" title="OCR confidence: ${Math.round(w.confidence)}%">${safe}</span>`;
      }
      return safe;
    }).join(' ');
    const conf = Math.round(item.confidence || 0);
    badge.textContent = `Conf: ${conf}% • ${lowCount} flagged`;
    if (conf >= 85) badge.classList.add('bg-green', 'text-on-green');
    else if (conf >= 65) badge.classList.add('bg-orange', 'text-on-orange');
    else badge.classList.add('bg-pink', 'text-on-pink');
    box.innerHTML = html;
  }

  function setOcrProgress(status, pct) {
    d('ocrProgressWrap').classList.remove('hidden');
    d('ocrStatusText').textContent = status;
    const p = Math.max(0, Math.min(100, Math.round((pct || 0) * 100)));
    d('ocrProgBar').style.width = `${Math.max(4, p)}%`;
    d('ocrProgPct').textContent = `${p}%`;
  }

  async function recognizeSingleOcr(item) {
    let Tesseract;
    try {
      setOcrProgress('Loading OCR engine...', 0.04);
      Tesseract = await ensureTesseract();
    } catch (_) {
      d('ocrProgressWrap').classList.add('hidden');
      toast('Tesseract.js CDN failed to load. Check internet connection.', 'error');
      return null;
    }
    const lang = d('ocrLang').value || 'eng';
    const psm = d('ocrPsm').value || '3';
    const proc = await buildProcessedOcrCanvas(item, false);
    const logger = (m) => { if (m) setOcrProgress(m.status || 'Recognizing...', m.progress || 0); };

    try {
      let result;
      if (typeof Tesseract.createWorker === 'function') {
        if (!state.ocrWorker || state.ocrWorkerLang !== lang) {
          if (state.ocrWorker) { try { await state.ocrWorker.terminate(); } catch (_) {} }
          setOcrProgress(`Loading ${lang} OCR model...`, 0.08);
          state.ocrWorker = await Tesseract.createWorker(lang, 1, { logger });
          state.ocrWorkerLang = lang;
        }
        if (typeof state.ocrWorker.setParameters === 'function') {
          await state.ocrWorker.setParameters({ tessedit_pageseg_mode: psm });
        }
        result = await state.ocrWorker.recognize(proc);
      } else {
        result = await Tesseract.recognize(proc, lang, { logger });
      }
      const data = result.data || {};
      item.text = cleanOcrPostText(data.text || '');
      item.confidence = data.confidence || 0;
      item.words = (data.words || []).map(w => ({ text: w.text, confidence: w.confidence || 0 }));
      item.done = true;
      return item;
    } catch (err) {
      console.error(err);
      try {
        if (state.ocrWorker) { try { await state.ocrWorker.terminate(); } catch (_) {} state.ocrWorker = null; }
        const res2 = await Tesseract.recognize(proc, lang, { logger });
        const data = res2.data || {};
        item.text = cleanOcrPostText(data.text || '');
        item.confidence = data.confidence || 0;
        item.words = (data.words || []).map(w => ({ text: w.text, confidence: w.confidence || 0 }));
        item.done = true;
        return item;
      } catch (err2) {
        toast(`OCR failed: ${err2.message || err2}`, 'error');
        return null;
      }
    }
  }

  function closeCamera() {
    state.camOpenToken++;
    d('camModal').classList.remove('open');
    const v = d('camVideo');
    if (v) v.srcObject = null;
    if (state.camStream) {
      state.camStream.getTracks().forEach(t => t.stop());
      state.camStream = null;
    }
  }

  /* ---------------- WORKSPACE 7: CHARTS, SETS, MD, CIPHERS, VAULT ---------------- */
  function readThemePalette() {
    const cs = getComputedStyle(document.documentElement);
    const v = (name, fb) => (cs.getPropertyValue(name) || '').trim() || fb;
    return {
      card: v('--surface-card', '#ffffff'),
      ink: v('--text-primary', '#18181b'),
      muted: v('--text-secondary', '#64748b'),
      line: v('--border-primary', '#18181b'),
      canvas: v('--bg-primary', '#faf7f2'),
      colors: [
        v('--color-pink', '#ff5d8f'),
        v('--color-blue', '#38a3f1'),
        v('--color-green', '#2ecc71'),
        v('--color-orange', '#ff8c42')
      ]
    };
  }

  function prepareHiDpiCanvas(cv, logicalW, logicalH) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(logicalW * dpr) || cv.height !== Math.round(logicalH * dpr)) {
      cv.width = Math.round(logicalW * dpr);
      cv.height = Math.round(logicalH * dpr);
    }
    cv.style.width = `${logicalW}px`;
    cv.style.height = `${logicalH}px`;
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  function renderUtilCharts() {
    const pal = readThemePalette();
    const m = computeReadability(d('anInput').value || d('inputText').value || '');

    // Top 10 content words
    const cw = d('chartWordsCanvas');
    const cx = prepareHiDpiCanvas(cw, 480, 300);
    cx.fillStyle = pal.card;
    cx.fillRect(0, 0, 480, 300);
    const top = Object.entries(m.freq).filter(([w]) => w.length >= 3 && !STOPWORDS.has(w)).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const maxC = Math.max(1, ...top.map(t => t[1]));
    if (!top.length) {
      cx.fillStyle = pal.muted;
      cx.font = 'bold 14px Nunito, sans-serif';
      cx.fillText('Add text in Readability to chart words.', 24, 150);
    } else {
      top.forEach(([w, c], i) => {
        const y = 18 + i * 27;
        const bw = Math.max(8, (c / maxC) * 300);
        cx.fillStyle = pal.ink;
        cx.font = 'bold 12px JetBrains Mono, monospace';
        cx.textAlign = 'right';
        cx.fillText(w.slice(0, 12), 110, y + 15);
        cx.textAlign = 'left';
        cx.fillStyle = pal.colors[i % pal.colors.length];
        cx.fillRect(120, y, bw, 19);
        cx.strokeStyle = pal.line;
        cx.lineWidth = 1.5;
        cx.strokeRect(120, y, bw, 19);
        cx.fillStyle = pal.ink;
        cx.fillText(String(c), 126 + bw, y + 15);
      });
    }

    // Sentence length distribution
    const cs = d('chartSentsCanvas');
    const sx = prepareHiDpiCanvas(cs, 480, 300);
    sx.fillStyle = pal.card;
    sx.fillRect(0, 0, 480, 300);
    const buckets = [['1-8w', 0], ['9-15w', 0], ['16-22w', 0], ['23-30w', 0], ['31+w', 0]];
    for (const s of m.sentences) {
      const n = countWordsFast(s);
      if (n <= 8) buckets[0][1]++;
      else if (n <= 15) buckets[1][1]++;
      else if (n <= 22) buckets[2][1]++;
      else if (n <= 30) buckets[3][1]++;
      else buckets[4][1]++;
    }
    const maxB = Math.max(1, ...buckets.map(b => b[1]));
    const histCols = [pal.colors[2], pal.colors[1], pal.colors[0], pal.colors[3], pal.colors[1]];
    buckets.forEach(([lbl, val], i) => {
      const x = 44 + i * 82;
      const bh = (val / maxB) * 190;
      sx.fillStyle = histCols[i];
      sx.fillRect(x, 240 - bh, 56, bh);
      sx.strokeStyle = pal.line;
      sx.lineWidth = 2;
      sx.strokeRect(x, 240 - bh, 56, bh);
      sx.fillStyle = pal.ink;
      sx.font = 'bold 12px JetBrains Mono, monospace';
      sx.textAlign = 'center';
      sx.fillText(String(val), x + 28, 232 - bh);
      sx.fillText(lbl, x + 28, 266);
    });
    sx.textAlign = 'left';
  }

  function runListCompare() {
    const ign = d('setIgnoreCase').checked;
    const norm = (s) => (ign ? s.trim().toLowerCase() : s.trim());
    const mapA = new Map();
    const mapB = new Map();
    d('setListA').value.split('\n').forEach(x => { const t = x.trim(); if (t && !mapA.has(norm(t))) mapA.set(norm(t), t); });
    d('setListB').value.split('\n').forEach(x => { const t = x.trim(); if (t && !mapB.has(norm(t))) mapB.set(norm(t), t); });

    const both = [];
    const onlyA = [];
    const onlyB = [];
    const union = new Map([...mapA, ...mapB]);
    mapA.forEach((v, k) => { if (mapB.has(k)) both.push(v); else onlyA.push(v); });
    mapB.forEach((v, k) => { if (!mapA.has(k)) onlyB.push(v); });

    const card = (title, arr, badgeCls) => `
      <div class="ts-card-sm p-2.5 flex flex-col gap-1.5">
        <div class="flex justify-between items-center"><span class="ts-label-mini !mb-0">${title}</span><span class="ts-badge ${badgeCls}">${arr.length}</span></div>
        <textarea rows="7" class="ts-textarea font-mono !text-[11px]" readonly>${escapeHtml(arr.join('\n'))}</textarea>
      </div>`;
    d('setResultsGrid').innerHTML =
      card('In Both (A ∩ B)', both, 'bg-green text-on-green') +
      card('Only in A (Missing B)', onlyA, 'bg-pink text-on-pink') +
      card('Only in B (Extra)', onlyB, 'bg-orange text-on-orange') +
      card('Union (Unique All)', Array.from(union.values()), 'bg-blue text-on-blue');
  }

  function formatInlineMd(raw) {
    return escapeHtml(raw)
      .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
      .replace(/\*(.+?)\*/g, '<i>$1</i>')
      .replace(/`([^`]+)`/g, '<code class="px-1 bg-surface-muted rounded">$1</code>');
  }

  function renderUtilMarkdown() {
    const lines = (d('utMdIn').value || '').split('\n');
    let html = '';
    let inTbl = false;
    for (const raw of lines) {
      const ln = raw.trim();
      if (ln.startsWith('|')) {
        const cells = ln.split('|').slice(1, -1).map(c => c.trim());
        if (cells.every(c => /^[-:]+$/.test(c))) continue;
        if (!inTbl) { html += '<table class="w-full border-collapse my-2 text-xs">'; inTbl = true; }
        html += `<tr>${cells.map(c => `<td class="border border-line px-2 py-1">${formatInlineMd(c)}</td>`).join('')}</tr>`;
        continue;
      } else if (inTbl) {
        html += '</table>';
        inTbl = false;
      }
      if (/^---+$/.test(ln)) html += '<hr class="my-3 border-t-2 border-line" />';
      else if (ln.startsWith('### ')) html += `<h3 class="text-sm font-bold mt-3 mb-1">${formatInlineMd(ln.slice(4))}</h3>`;
      else if (ln.startsWith('## ')) html += `<h2 class="text-base font-bold mt-4 mb-1 border-b border-line-muted">${formatInlineMd(ln.slice(3))}</h2>`;
      else if (ln.startsWith('# ')) html += `<h1 class="text-xl font-bold mb-2">${formatInlineMd(ln.slice(2))}</h1>`;
      else if (/^(?:-\s+)?\[ \]\s+/.test(ln)) html += `<div class="text-xs my-0.5">&#9744; ${formatInlineMd(ln.replace(/^(?:-\s+)?\[ \]\s+/, ''))}</div>`;
      else if (ln.startsWith('- ')) html += `<div class="text-xs ml-4 my-0.5">&bull; ${formatInlineMd(ln.slice(2))}</div>`;
      else if (ln) html += `<p class="text-xs my-1 leading-relaxed">${formatInlineMd(ln)}</p>`;
      else html += '<div class="h-2"></div>';
    }
    if (inTbl) html += '</table>';
    d('utMdOut').innerHTML = html;
  }

  function caesarShift(str, shift) {
    const s = ((shift % 26) + 26) % 26;
    return str.replace(/[A-Za-z]/g, ch => {
      const base = ch <= 'Z' ? 65 : 97;
      return String.fromCharCode(((ch.charCodeAt(0) - base + s) % 26) + base);
    });
  }

  const ENCODE_TOOLS = {
    b64e: (s) => {
      const bytes = new TextEncoder().encode(s);
      let bin = '';
      for (const b of bytes) bin += String.fromCharCode(b);
      return btoa(bin);
    },
    b64d: (s) => {
      const bin = atob(s.trim());
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder().decode(bytes);
    },
    urle: (s) => encodeURIComponent(s),
    urld: (s) => decodeURIComponent(s),
    htme: (s) => escapeHtml(s),
    htmd: (s) => { const ta = document.createElement('textarea'); ta.innerHTML = s; return ta.value; },
    caesar: (s) => {
      const n = parseInt(d('cipShift').value, 10);
      return caesarShift(s, Number.isNaN(n) ? 3 : n);
    },
    rot13: (s) => caesarShift(s, 13),
    morseE: (s) => s.toUpperCase().split('').map(c => MORSE_MAP[c] || c).join(' '),
    morseD: (s) => s.trim().split(/\s*\/\s*/).map(w => w.trim().split(/\s+/).map(c => MORSE_REV[c] || c).join('')).join(' '),
    nato: (s) => s.toUpperCase().split('').map(c => NATO_MAP[c] || (c === ' ' ? ' / ' : c)).join(' '),
    reverse: (s) => Array.from(s).reverse().join('')
  };

  function renderVault() {
    d('snCount').textContent = String(state.snippets.length);
    const box = d('snList');
    if (!state.snippets.length) {
      box.innerHTML = '<span class="text-xs font-bold text-ink-muted">No snippets saved yet.</span>';
      return;
    }
    box.innerHTML = state.snippets.map(sn => `
      <div class="ts-panel-muted p-2.5 flex flex-col gap-1.5">
        <div class="flex justify-between items-center gap-2">
          <span class="font-heading font-bold text-sm text-ink truncate">${escapeHtml(sn.title)}</span>
          <div class="flex gap-1 shrink-0">
            <button type="button" class="ts-btn ts-btn-xs ts-btn-blue" data-sn-use="${escapeHtml(sn.id)}">Use</button>
            <button type="button" class="ts-btn ts-btn-xs" data-sn-copy="${escapeHtml(sn.id)}">Copy</button>
            <button type="button" class="ts-btn ts-btn-xs ts-btn-danger" data-sn-del="${escapeHtml(sn.id)}">&times;</button>
          </div>
        </div>
        <p class="text-xs font-semibold text-ink-muted m-0">${escapeHtml(sn.body)}</p>
      </div>`).join('');
  }

  function renderUtilsActive() {
    if (state.utilTab === 'charts') renderUtilCharts();
    else if (state.utilTab === 'md') renderUtilMarkdown();
    else if (state.utilTab === 'vault') renderVault();
    state.dirtyTabs.delete('utils');
  }

  /* ---------------- QUICK MODE RUNNER ---------------- */
  function populateQuickActions() {
    const task = d('quickTaskSelect').value;
    const actions = QUICK_TASKS[task] || QUICK_TASKS.clean;
    d('quickActionSelect').innerHTML = actions.map(([val, lbl]) => `<option value="${val}">${lbl}</option>`).join('');
  }

  function showQuickTextResult(text, badgeLabel) {
    d('quickOutputWrap').classList.remove('hidden');
    d('quickSummaryView').classList.add('hidden');
    d('quickOutput').value = text;
    d('quickResultBadge').textContent = badgeLabel;
    updateQuickOutputButtons();
    updateHeaderStats();
  }

  function runQuickAction() {
    const raw = d('quickInput').value;
    if (!raw.trim()) {
      flashEl(d('quickInput'));
      toast('Paste or type some text first!', 'warning');
      d('quickInput').focus();
      return;
    }
    const task = d('quickTaskSelect').value;
    const action = d('quickActionSelect').value;

    if (task === 'clean') {
      const def = CLEAN_TRANSFORMS[action];
      if (!def) return;
      showQuickTextResult(def.fn(raw), def.label);
    } else if (task === 'list') {
      const res = runListFormat(action, raw, false);
      showQuickTextResult(res.text, res.label);
    } else if (task === 'case') {
      const def = CASE_TRANSFORMS[action];
      if (!def) return;
      showQuickTextResult(def.fn(raw), def.label);
    } else if (task === 'readability') {
      const m = computeReadability(raw);
      if (action === 'vocab') {
        const top = Object.entries(m.freq)
          .filter(([w]) => w.length >= 3 && !STOPWORDS.has(w))
          .sort((a, b) => (b[1] - a[1]) || a[0].localeCompare(b[0]))
          .slice(0, 20)
          .map(([w, c]) => `${w} (${c}x)`);
        showQuickTextResult(top.join('\n'), `Top ${top.length} Words`);
      } else {
        d('quickOutputWrap').classList.add('hidden');
        const box = d('quickSummaryView');
        box.classList.remove('hidden');
        const freLbl = m.fre >= 80 ? 'Easy' : m.fre >= 60 ? 'Standard' : m.fre >= 40 ? 'Fairly Hard' : 'Academic';
        const readSec = Math.round((m.wordCount / 150) * 60);
        const readStr = readSec < 60 ? `${readSec}s` : `${Math.floor(readSec / 60)}m ${readSec % 60}s`;
        box.innerHTML = `
          <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <div class="ts-label-mini">Estimated Level</div>
              <div class="font-heading text-3xl font-bold text-ink">CEFR ${m.cefr}</div>
            </div>
            <span class="ts-badge bg-orange text-on-orange text-sm px-3 py-1">${freLbl} (${m.fre.toFixed(1)})</span>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
            <div class="ts-card-sm p-2 text-center"><div class="ts-label-mini !text-[9.5px]">Words</div><div class="font-mono text-xl font-bold">${m.wordCount}</div></div>
            <div class="ts-card-sm p-2 text-center"><div class="ts-label-mini !text-[9.5px]">Grade</div><div class="font-mono text-xl font-bold">${m.fkGrade.toFixed(1)}</div></div>
            <div class="ts-card-sm p-2 text-center"><div class="ts-label-mini !text-[9.5px]">Read Time</div><div class="font-mono text-xl font-bold">${readStr}</div></div>
            <div class="ts-card-sm p-2 text-center"><div class="ts-label-mini !text-[9.5px]">Unique</div><div class="font-mono text-xl font-bold">${m.uniqueCount}</div></div>
          </div>
          <div class="text-xs font-mono space-y-1 text-ink">
            <div class="flex justify-between"><span class="text-ink-muted">Gunning Fog</span><b>${m.fog.toFixed(1)}</b></div>
            <div class="flex justify-between"><span class="text-ink-muted">SMOG Index</span><b>${m.smog.toFixed(1)}</b></div>
            <div class="flex justify-between"><span class="text-ink-muted">Avg. Sentence Length</span><b>${m.asl.toFixed(1)} words</b></div>
            <div class="flex justify-between"><span class="text-ink-muted">Complex Words (3+ syll.)</span><b>${m.complex}</b></div>
          </div>`;
        d('quickResultBadge').textContent = 'Report Ready';
        d('quickOutput').value = `CEFR ${m.cefr} | FK Grade ${m.fkGrade.toFixed(1)} | Flesch ${m.fre.toFixed(1)} (${freLbl}) | ${m.wordCount} words | ${m.sentCount} sentences`;
        updateQuickOutputButtons();
      }
    } else if (task === 'warmup') {
      const built = buildEltActivity(action, raw, { ctype: 'nth', nStep: 6 });
      showQuickTextResult(built.studentPlain, 'Warm-Up Ready');
    }

    // Keep Custom Result synced so switching Quick -> Custom shows the latest result
    d('outputText').value = d('quickOutput').value;
    setOutputState(d('quickResultBadge').textContent, d('quickOutput').value.length > 0);
    playSfx('success');
  }

  /* ---------------- MODE & TAB ROUTING ---------------- */
  function setAppMode(mode, persist = true) {
    const next = mode === 'custom' ? 'custom' : 'quick';
    const prev = state.appMode;
    state.appMode = next;

    // State handoff: Quick <-> Custom
    if (prev === 'quick' && next === 'custom') {
      const qIn = d('quickInput').value;
      const qOut = d('quickOutput').value;
      if (state.quickInputDirty || qIn !== d('inputText').value) {
        d('inputText').value = qIn;
        state.lastCommittedInput = qIn;
        if (!d('anInput').value || d('anInput').value === SAMPLES[0].text || state.quickInputDirty) {
          d('anInput').value = qIn;
          state.dirtyTabs.add('analyze');
        }
        if (!d('eltInput').value || d('eltInput').value === SAMPLES[0].text || state.quickInputDirty) {
          d('eltInput').value = qIn;
          state.dirtyTabs.add('elt');
        }
        state.dirtyTabs.add('utils');
        state.quickInputDirty = false;
      }
      if (qOut) {
        d('outputText').value = qOut;
        setOutputState(d('quickResultBadge').textContent || 'From Quick', true);
      }
    } else if (prev === 'custom' && next === 'quick') {
      const cIn = d('inputText').value;
      if (cIn !== d('quickInput').value) {
        d('quickInput').value = cIn;
      }
      if (state.spPlaying) setSpeechPlaying(false);
    }

    const isQuick = next === 'quick';
    d('quick-panel').classList.toggle('hidden', !isQuick);
    d('custom-panel').classList.toggle('hidden', isQuick);

    const qb = d('btn-mode-quick');
    const cb = d('btn-mode-custom');
    qb.classList.toggle('is-active', isQuick);
    qb.setAttribute('aria-selected', isQuick ? 'true' : 'false');
    cb.classList.toggle('is-active', !isQuick);
    cb.setAttribute('aria-selected', !isQuick ? 'true' : 'false');

    if (persist) {
      try { localStorage.setItem(MODE_KEY, next); } catch (_) {}
    }

    if (!isQuick) {
      switchTab(state.activeTab, true);
    }
    updateSourceStats();
    updateOutputStats();
    updateHeaderStats();
  }

  function ensureOcrSeeded() {
    if (state.ocrSeeded || state.ocrItems.length) return;
    state.ocrSeeded = true;
    const sample = makeSampleOcrImage('page');
    addOcrImage(sample.dataUrl, sample.name, true, false);
  }

  function switchCleanSubtab(ctab) {
    if (!VALID_CLEAN_TABS.includes(ctab)) ctab = 'formatter';
    state.cleanTab = ctab;
    VALID_CLEAN_TABS.forEach(id => {
      const btn = d(`tab-${id}`);
      const panel = d(`panel-${id}`);
      const active = id === ctab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
      panel.classList.toggle('hidden', !active);
      panel.classList.toggle('flex', active);
    });
    updateSourceStats();
    updateOutputStats();
    scheduleSave();
  }

  function switchTab(tabId, skipHash = false) {
    if (!VALID_TABS.includes(tabId)) tabId = 'ocr';
    state.activeTab = tabId;

    $$('.ts-tab-pill').forEach(p => {
      const active = p.dataset.tab === tabId;
      p.classList.toggle('active', active);
      p.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    $$('.ts-workspace-pane').forEach(p => p.classList.toggle('active', p.id === `pane-${tabId}`));

    if (tabId !== 'speech' && state.spPlaying) setSpeechPlaying(false);
    if (tabId !== 'ocr' && state.camStream) closeCamera();

    if (tabId === 'ocr') {
      ensureOcrSeeded();
      scheduleOcrPreview(true);
    } else if (tabId === 'analyze' && state.dirtyTabs.has('analyze')) {
      renderAnalyzer();
    } else if (tabId === 'diff' && state.dirtyTabs.has('diff')) {
      renderDiff();
    } else if (tabId === 'clean') {
      switchCleanSubtab(state.cleanTab);
    } else if (tabId === 'elt' && state.dirtyTabs.has('elt')) {
      renderEltWarmup();
    } else if (tabId === 'speech' && state.dirtyTabs.has('speech')) {
      renderSpeechView();
    } else if (tabId === 'utils' && state.dirtyTabs.has('utils')) {
      renderUtilsActive();
    }

    if (!skipHash) {
      const targetHash = tabId === 'analyze' ? '#analyzer' : tabId === 'clean' ? `#${state.cleanTab}` : `#${tabId}`;
      if (window.location.hash !== targetHash) history.replaceState(null, '', targetHash);
    }
    updateHeaderStats();
    scheduleSave();
  }

  /* ---------------- INSTANT LIST CROSS-APP HANDOFF ---------------- */
  function handoffToInstantList(text, title = 'From Text Studio') {
    const cleanText = String(text || '').trim();
    if (!cleanText) {
      toast('Nothing to send to Instant List', 'warning');
      return;
    }
    try {
      localStorage.setItem(INSTANT_LIST_HANDOFF_KEY, JSON.stringify({
        text: cleanText, title, source: TOOL_ID, ts: Date.now()
      }));
    } catch (_) {
      toast('Could not prepare Instant List handoff', 'error');
      return;
    }
    const targetUrl = '../../tools/wordlist/index.html?import=handoff';
    const opened = window.open(targetUrl, '_blank');
    if (!opened) window.location.href = targetUrl;
    else toast('Opened in Instant List!', 'success');
  }

  function extractItemsList(record) {
    if (!record || typeof record !== 'object') return [];
    if (Array.isArray(record.items) && record.items.length) {
      return record.items.map(it => (typeof it === 'string' ? it : it?.text)).filter(Boolean);
    }
    if (typeof record.customText === 'string') {
      return record.customText.split(/[\n,]+/).map(x => x.trim()).filter(Boolean);
    }
    return [];
  }

  function getAvailableInstantLists() {
    const lists = [];
    try {
      const parsedSets = JSON.parse(localStorage.getItem(INSTANT_LIST_SETS_KEY) || '[]');
      if (Array.isArray(parsedSets)) {
        parsedSets.forEach((s, idx) => {
          const items = extractItemsList(s);
          if (items.length) {
            lists.push({
              id: s.id || `set_${idx}`,
              title: s.title || s.name || 'Saved List',
              badge: 'Saved Set',
              text: items.join('\n'),
              count: items.length
            });
          }
        });
      }
    } catch (_) {}
    try {
      const rawActive = localStorage.getItem(INSTANT_LIST_STATE_KEY) || localStorage.getItem(INSTANT_LIST_LEGACY_STATE_KEY);
      if (rawActive) {
        const active = JSON.parse(rawActive);
        const items = extractItemsList(active);
        if (items.length) {
          lists.unshift({
            id: '__active__',
            title: active.listTitle || 'Current Instant List',
            badge: 'Active Board',
            text: items.join('\n'),
            count: items.length
          });
        }
      }
    } catch (_) {}
    return lists;
  }

  function openInstantListImportModal() {
    const lists = getAvailableInstantLists();
    if (!lists.length) {
      toast('No saved or active Instant Lists found yet', 'info');
      return;
    }
    if (lists.length === 1) {
      setSourceText(lists[0].text, true, true);
      toast(`Imported "${lists[0].title}" (${lists[0].count} items)`, 'success');
      return;
    }

    const body = document.createElement('div');
    body.className = 'flex flex-col gap-2 max-h-[55vh] overflow-y-auto pr-1';
    lists.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'w-full text-left p-3 rounded-xl border-2 border-line bg-card hover:bg-surface-muted transition-colors flex items-center justify-between gap-3 cursor-pointer';
      btn.innerHTML = `
        <div class="min-w-0">
          <div class="font-heading font-bold text-sm text-ink truncate">${escapeHtml(item.title)}</div>
          <div class="text-[11px] font-bold text-ink-muted">${escapeHtml(item.badge)} · ${item.count} items</div>
        </div>
        <span class="px-2.5 py-1 rounded-lg bg-orange text-on-orange text-[11px] font-extrabold uppercase shrink-0">Import</span>`;
      btn.onclick = () => {
        setSourceText(item.text, true, true);
        if (window.KlassKitModalToast) window.KlassKitModalToast.closeModal('kk-import-instant-list-modal');
        toast(`Imported "${item.title}" (${item.count} items)`, 'success');
      };
      body.appendChild(btn);
    });

    if (window.KlassKitModalToast && typeof window.KlassKitModalToast.createModal === 'function') {
      const existing = document.getElementById('kk-import-instant-list-modal');
      if (existing) existing.remove();
      const modal = window.KlassKitModalToast.createModal({
        id: 'kk-import-instant-list-modal',
        title: 'Import from Instant List',
        subtitle: 'Choose a saved set or active board',
        icon: 'list-plus',
        accent: 'orange',
        maxWidth: 'max-w-lg',
        body
      });
      window.KlassKitModalToast.openModal(modal);
    } else {
      setSourceText(lists[0].text, true, true);
      toast(`Imported "${lists[0].title}"`, 'success');
    }
  }

  /* ---------------- PERSISTENCE & MIGRATION ---------------- */
  function gatherState(forCloud = false) {
    const cap = (s) => (forCloud && typeof s === 'string' && s.length > 8000 ? s.slice(0, 8000) : s);
    return {
      activeTab: state.activeTab,
      cleanTab: state.cleanTab,
      inputText: cap(d('inputText').value),
      outputText: cap(d('outputText').value),
      outputState: state.currentOutputState,
      formatter: {
        splitMode: d('splitMode').value,
        customSplit: d('customSplitInput').value,
        joinMode: d('joinMode').value,
        customJoin: d('customJoinInput').value,
        itemPrefix: d('itemPrefix').value,
        itemSuffix: d('itemSuffix').value,
        trimItems: d('trimItems').checked,
        dedupeCaseInsensitive: d('dedupeCaseInsensitive').checked,
        bulletOpt: d('bulletOpt').value,
        numOpt: d('numOpt').value
      },
      cleaner: {
        findText: d('frFind').value,
        replaceText: d('frReplace').value,
        findCaseSensitive: d('frCase').checked,
        findRegex: d('frRegex').checked
      },
      analyzer: {
        excludeStopWords: d('anHideStop').checked,
        wpm: parseFloat(d('anWpm').value) || 150
      }
    };
  }

  function flushSave() {
    clearTimeout(saveLocalTimer);
    try { localStorage.setItem(`prog_${TOOL_ID}`, JSON.stringify(gatherState(false))); } catch (_) {}
  }

  function scheduleSave() {
    clearTimeout(saveLocalTimer);
    saveLocalTimer = setTimeout(flushSave, 350);
    clearTimeout(saveCloudTimer);
    saveCloudTimer = setTimeout(() => {
      if (typeof saveProgress === 'function') saveProgress(TOOL_ID, gatherState(true));
    }, 850);
  }

  function saveSnippets() {
    if (state.snippets.length > 50) {
      state.snippets = state.snippets.slice(0, 50);
      toast('Snippet Vault holds up to 50 items — oldest entry trimmed.', 'warning');
    }
    try { localStorage.setItem(SNIPPETS_KEY, JSON.stringify(state.snippets)); } catch (_) {}
  }

  function loadSnippets() {
    try {
      const raw = localStorage.getItem(SNIPPETS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) {
          state.snippets = parsed;
          return;
        }
      }
      // Migrate from prototype key if present
      const legacy = JSON.parse(localStorage.getItem(LEGACY_LAB_KEY) || '{}');
      if (Array.isArray(legacy.snippets) && legacy.snippets.length) {
        state.snippets = legacy.snippets;
        saveSnippets();
        return;
      }
    } catch (_) {}
    state.snippets = DEFAULT_SNIPPETS.slice();
  }

  function applySavedState(saved) {
    if (!saved || typeof saved !== 'object') return;
    if (typeof saved.inputText === 'string') {
      d('inputText').value = saved.inputText;
      d('quickInput').value = saved.inputText;
      state.lastCommittedInput = saved.inputText;
    }
    if (typeof saved.outputText === 'string') d('outputText').value = saved.outputText;
    if (saved.formatter) {
      const f = saved.formatter;
      if (f.splitMode) d('splitMode').value = f.splitMode;
      if (typeof f.customSplit === 'string') d('customSplitInput').value = f.customSplit;
      if (f.joinMode) d('joinMode').value = f.joinMode;
      if (typeof f.customJoin === 'string') d('customJoinInput').value = f.customJoin;
      if (typeof f.itemPrefix === 'string') d('itemPrefix').value = f.itemPrefix;
      if (typeof f.itemSuffix === 'string') d('itemSuffix').value = f.itemSuffix;
      if (typeof f.trimItems === 'boolean') d('trimItems').checked = f.trimItems;
      if (typeof f.dedupeCaseInsensitive === 'boolean') d('dedupeCaseInsensitive').checked = f.dedupeCaseInsensitive;
      if (f.bulletOpt) d('bulletOpt').value = f.bulletOpt;
      if (f.numOpt) d('numOpt').value = f.numOpt;
    }
    if (saved.cleaner) {
      const c = saved.cleaner;
      if (typeof c.findText === 'string') d('frFind').value = c.findText;
      if (typeof c.replaceText === 'string') d('frReplace').value = c.replaceText;
      if (typeof c.findCaseSensitive === 'boolean') d('frCase').checked = c.findCaseSensitive;
      if (typeof c.findRegex === 'boolean') d('frRegex').checked = c.findRegex;
    }
    if (saved.analyzer) {
      if (typeof saved.analyzer.excludeStopWords === 'boolean') d('anHideStop').checked = saved.analyzer.excludeStopWords;
      if (saved.analyzer.wpm) d('anWpm').value = String(saved.analyzer.wpm);
    }
    if (VALID_CLEAN_TABS.includes(saved.cleanTab)) state.cleanTab = saved.cleanTab;
    d('customSplitWrap').classList.toggle('hidden', d('splitMode').value !== 'custom');
    d('customJoinWrap').classList.toggle('hidden', d('joinMode').value !== 'custom');
    setOutputState(saved.outputState || (d('outputText').value ? 'Restored' : 'Ready'), d('outputText').value.length > 0);
  }

  async function loadInitialState() {
    let saved = null;
    try {
      const raw = localStorage.getItem(`prog_${TOOL_ID}`);
      if (raw) saved = JSON.parse(raw);
    } catch (_) {}
    if (!saved && typeof loadProgress === 'function') {
      try { saved = await loadProgress(TOOL_ID); } catch (_) {}
    }
    if (!saved || !saved.inputText) {
      for (const k of LEGACY_PROG_KEYS) {
        try {
          const parsed = JSON.parse(localStorage.getItem(k) || 'null');
          if (parsed && parsed.text) {
            saved = Object.assign({}, saved || {}, { inputText: parsed.text });
            break;
          }
        } catch (_) {}
      }
    }
    if (saved) applySavedState(saved);

    try { state.sfxMuted = localStorage.getItem(SOUND_KEY) === 'muted'; } catch (_) {}
    applySfxIcon();
    loadSnippets();
    return saved;
  }

  /* ---------------- EVENT BINDINGS ---------------- */
  function bindEvents() {
    const debRenderAnalyzer = debounce(renderAnalyzer, 120);
    const debRenderDiff = debounce(renderDiff, 130);
    const debRenderElt = debounce(renderEltWarmup, 130);
    const debRenderSpeech = debounce(renderSpeechView, 110);
    const debRenderMd = debounce(renderUtilMarkdown, 100);
    const debUpdateStats = debounce(updateSourceStats, 80);

    // Header & Global
    d('undoBtn').addEventListener('click', undoText);
    d('redoBtn').addEventListener('click', redoText);
    d('themeToggle').addEventListener('click', toggleDarkMode);
    d('btnSfxToggle').addEventListener('click', () => {
      state.sfxMuted = !state.sfxMuted;
      try { localStorage.setItem(SOUND_KEY, state.sfxMuted ? 'muted' : 'on'); } catch (_) {}
      applySfxIcon();
    });
    d('btnShortcuts').addEventListener('click', () => d('helpModal').classList.add('open'));
    d('btnOpenTxt').addEventListener('click', () => d('txtFileInput').click());
    d('btnDownloadTxt').addEventListener('click', () => {
      const text = getActiveText();
      if (!text) { toast('Nothing to save yet.', 'warning'); return; }
      downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8;' }), 'klasskit-text-studio.txt');
      toast('Saved klasskit-text-studio.txt', 'success');
      playSfx('success');
    });

    // Mode pill (Quick / Custom)
    d('btn-mode-quick').addEventListener('click', () => { setAppMode('quick'); playSfx('click'); });
    d('btn-mode-custom').addEventListener('click', () => { setAppMode('custom'); playSfx('click'); });
    d('quickOpenCustomBtn').addEventListener('click', () => { setAppMode('custom'); playSfx('click'); });
    d('quickOcrBtn').addEventListener('click', () => {
      state.activeTab = 'ocr';
      setAppMode('custom');
      switchTab('ocr');
      playSfx('click');
    });

    // Samples dropdown (delegated)
    d('samplesList').innerHTML = SAMPLES.map(s => `<button type="button" class="ts-btn ts-btn-xs justify-start text-left" data-sample="${s.id}">${escapeHtml(s.label)}</button>`).join('');
    d('btnSamplesMenu').addEventListener('click', (e) => { e.stopPropagation(); d('samplesDropdown').classList.toggle('hidden'); });
    d('samplesList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-sample]');
      if (!btn) return;
      const s = SAMPLES.find(x => x.id === btn.dataset.sample);
      if (!s) return;
      if (s.draft1) {
        d('diffA').value = s.draft1;
        d('diffB').value = s.draft2;
        state.dirtyTabs.add('diff');
        state.activeTab = 'diff';
        setAppMode('custom');
        switchTab('diff');
      } else {
        setSourceText(s.text, true, true);
        d('anInput').value = s.text;
        d('eltInput').value = s.text;
        d('spInput').value = s.text;
        state.dirtyTabs.add('analyze').add('elt').add('speech').add('utils');
        if (state.appMode === 'custom') {
          if (s.id === 'speech') switchTab('speech');
          else if (s.id === 'messy') { state.cleanTab = 'cleaner'; switchTab('clean'); }
          else if (s.id === 'vocab') { state.cleanTab = 'formatter'; switchTab('clean'); }
          else switchTab('analyze');
        }
      }
      d('samplesDropdown').classList.add('hidden');
      toast(`Loaded "${s.label}"`, 'success');
      playSfx('success');
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#btnSamplesMenu') && !e.target.closest('#samplesDropdown')) {
        d('samplesDropdown').classList.add('hidden');
      }
    });

    // Modals close
    $$('[data-close]').forEach(b => b.addEventListener('click', () => d(b.dataset.close)?.classList.remove('open')));
    $$('.ts-modal-backdrop').forEach(mb => mb.addEventListener('click', (e) => { if (e.target === mb) { if (mb.id === 'camModal') closeCamera(); else mb.classList.remove('open'); } }));

    // File open
    d('txtFileInput').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const txt = await f.text();
      setSourceText(txt, true, true);
      d('anInput').value = txt;
      d('eltInput').value = txt;
      d('spInput').value = txt;
      state.dirtyTabs.add('analyze').add('elt').add('speech').add('utils');
      toast(`Loaded ${f.name}`, 'success');
      e.target.value = '';
    });

    // Global Drag & Drop
    let dragDepth = 0;
    window.addEventListener('dragenter', (e) => {
      if (e.dataTransfer?.types?.includes('Files')) { dragDepth++; d('globalDropOverlay').classList.add('show'); }
    });
    window.addEventListener('dragleave', () => {
      dragDepth = Math.max(0, dragDepth - 1);
      if (!dragDepth) d('globalDropOverlay').classList.remove('show');
    });
    window.addEventListener('dragover', (e) => {
      if (e.dataTransfer?.types?.includes('Files')) e.preventDefault();
    });
    window.addEventListener('dragend', () => {
      dragDepth = 0;
      d('globalDropOverlay').classList.remove('show');
    });
    d('globalDropOverlay').addEventListener('click', () => {
      dragDepth = 0;
      d('globalDropOverlay').classList.remove('show');
    });
    window.addEventListener('drop', async (e) => {
      dragDepth = 0;
      d('globalDropOverlay').classList.remove('show');
      const files = Array.from(e.dataTransfer?.files || []);
      if (!files.length) return;
      e.preventDefault();
      const imgs = files.filter(f => f.type.startsWith('image/'));
      const txts = files.filter(f => !f.type.startsWith('image/'));
      if (imgs.length) {
        state.ocrSeeded = true;
        let loaded = 0;
        for (let i = 0; i < imgs.length; i++) {
          try {
            const url = await readFileAsDataUrl(imgs[i]);
            await addOcrImage(url, imgs[i].name, loaded === 0);
            loaded++;
          } catch (_) {
            toast(`Skipped ${imgs[i].name}: unreadable image`, 'warning');
          }
        }
        if (loaded) {
          state.activeTab = 'ocr';
          setAppMode('custom');
          switchTab('ocr');
          toast(`Queued ${loaded} image(s) for OCR!`, 'success');
        }
      } else if (txts.length) {
        const t = await txts[0].text();
        setSourceText(t, true, true);
        d('anInput').value = t;
        d('eltInput').value = t;
        d('spInput').value = t;
        state.dirtyTabs.add('analyze').add('elt').add('speech').add('utils');
        toast(`Loaded ${txts[0].name}`, 'success');
      }
    });

    // Global Paste image into OCR (do not hijack rich-text pastes containing text/plain inside inputs)
    window.addEventListener('paste', async (e) => {
      const tag = document.activeElement?.tagName;
      const inField = tag === 'TEXTAREA' || tag === 'INPUT';
      const types = Array.from(e.clipboardData?.types || []);
      if (inField && types.includes('text/plain')) return;
      const it = Array.from(e.clipboardData?.items || []).find(x => x.type.startsWith('image/'));
      if (!it) return;
      const f = it.getAsFile();
      if (!f) return;
      state.ocrSeeded = true;
      try {
        const u = await readFileAsDataUrl(f);
        await addOcrImage(u, 'clipboard-image.png', true);
        state.activeTab = 'ocr';
        setAppMode('custom');
        switchTab('ocr');
        toast('Screenshot pasted into OCR!', 'success');
      } catch (_) {
        toast('Could not read pasted image.', 'error');
      }
    });

    // Global keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (mod && key === 's') {
        e.preventDefault();
        d('btnDownloadTxt').click();
        return;
      }
      const inField = ['TEXTAREA', 'INPUT', 'SELECT'].includes(document.activeElement?.tagName);
      if (inField) return;
      if (mod && !e.shiftKey && key === 'z' && state.undoStack.length) {
        e.preventDefault();
        undoText();
      } else if (((mod && key === 'y') || (mod && e.shiftKey && key === 'z')) && state.redoStack.length) {
        e.preventDefault();
        redoText();
      }
    });

    // Quick Mode controls
    d('quickTaskSelect').addEventListener('change', () => { populateQuickActions(); playSfx('click'); });
    d('quickRunBtn').addEventListener('click', runQuickAction);
    d('quickInput').addEventListener('input', () => {
      const val = d('quickInput').value;
      if (Math.abs(val.length - state.lastCommittedInput.length) > 12) {
        recordHistory(state.lastCommittedInput);
        state.lastCommittedInput = val;
      }
      state.quickInputDirty = true;
      d('inputText').value = val;
      state.dirtyTabs.add('utils');
      debUpdateStats();
      scheduleSave();
    });
    d('quickOutput').addEventListener('input', () => { updateQuickOutputButtons(); updateHeaderStats(); });
    d('sampleBtn').addEventListener('click', () => {
      setSourceText(SAMPLES[1].text, true, true);
      toast('Loaded classroom sample text', 'success');
      playSfx('success');
    });
    d('quickImportListBtn').addEventListener('click', openInstantListImportModal);
    d('quickClearBtn').addEventListener('click', () => {
      setSourceText('', true, true);
      d('quickOutput').value = '';
      d('quickOutputWrap').classList.remove('hidden');
      d('quickSummaryView').classList.add('hidden');
      d('quickResultBadge').textContent = 'Ready';
      updateQuickOutputButtons();
      d('quickInput').focus();
    });
    d('quickPasteBtn').addEventListener('click', async () => {
      try {
        const clip = await navigator.clipboard.readText();
        if (!clip) { toast('Clipboard is empty', 'warning'); return; }
        setSourceText(clip, true, true);
        toast('Pasted from clipboard', 'success');
      } catch (_) {
        d('quickInput').focus();
        toast('Press Ctrl+V to paste into Source Text', 'info');
      }
    });
    d('quickUseAsInputBtn').addEventListener('click', () => {
      if (!d('quickOutput').value) return;
      setSourceText(d('quickOutput').value, true, true);
      toast('Result moved into Source Text!', 'success');
      playSfx('click');
    });
    d('quickCopyBtn').addEventListener('click', () => copyText(d('quickOutput').value, 'Copied result!'));
    d('quickSaveTxtBtn').addEventListener('click', () => {
      if (!d('quickOutput').value) return;
      downloadBlob(new Blob([d('quickOutput').value], { type: 'text/plain;charset=utf-8;' }), 'klasskit-text-studio.txt');
      toast('Saved klasskit-text-studio.txt', 'success');
    });
    d('quickSendInstantListBtn').addEventListener('click', () => handoffToInstantList(d('quickOutput').value, d('quickResultBadge').textContent || 'From Text Studio'));

    // Custom Mode main tab bar (delegated)
    document.querySelector('.ts-tab-bar').addEventListener('click', (e) => {
      const p = e.target.closest('.ts-tab-pill');
      if (!p) return;
      switchTab(p.dataset.tab);
      playSfx('click');
    });

    // Workspace 1: OCR
    d('btnOcrUpload').addEventListener('click', () => d('ocrFileInput').click());
    d('ocrFileInput').addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      for (let i = 0; i < files.length; i++) {
        const u = await new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(files[i]); });
        await addOcrImage(u, files[i].name, i === 0);
      }
      e.target.value = '';
      playSfx('success');
    });
    d('ocrQueueStrip').addEventListener('click', (e) => {
      const thumb = e.target.closest('[data-oid]');
      if (!thumb) return;
      state.ocrActiveId = thumb.dataset.oid;
      state.ocrCrop = null;
      const cur = activeOcrItem();
      if (cur) { d('ocrOutput').value = cur.text || ''; updateOcrConfView(cur); }
      renderOcrQueue();
      scheduleOcrPreview(true);
      playSfx('click');
    });
    d('btnOcrPaste').addEventListener('click', async () => {
      try {
        const clip = await navigator.clipboard.read();
        for (const item of clip) {
          const t = item.types.find(x => x.startsWith('image/'));
          if (t) {
            const blob = await item.getType(t);
            const u = await new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob); });
            await addOcrImage(u, 'pasted-screenshot.png', true);
            toast('Image pasted into OCR queue!', 'success');
            return;
          }
        }
        toast('No image found in clipboard.', 'warning');
      } catch (_) {
        toast('Press Ctrl+V directly on this page to paste a screenshot.', 'info');
      }
    });
    d('btnOcrCam').addEventListener('click', async () => {
      const myToken = ++state.camOpenToken;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (myToken !== state.camOpenToken) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        state.camStream = stream;
        d('camVideo').srcObject = state.camStream;
        d('camModal').classList.add('open');
      } catch (_) {
        toast('Camera unavailable or permission denied.', 'warning');
      }
    });
    d('btnCamClose').addEventListener('click', closeCamera);
    d('btnCamCancel').addEventListener('click', closeCamera);
    d('btnCamSnap').addEventListener('click', async () => {
      const v = d('camVideo');
      const cv = document.createElement('canvas');
      cv.width = v.videoWidth || 640;
      cv.height = v.videoHeight || 480;
      cv.getContext('2d').drawImage(v, 0, 0);
      await addOcrImage(cv.toDataURL('image/png'), `camera-${Date.now()}.png`, true);
      closeCamera();
      playSfx('success');
    });
    d('btnOcrSamplePage').addEventListener('click', async () => {
      const s = makeSampleOcrImage('page');
      await addOcrImage(s.dataUrl, s.name, true, s.invertSuggested);
      toast('Loaded sample textbook page!', 'success');
    });
    d('btnOcrSampleBoard').addEventListener('click', async () => {
      const s = makeSampleOcrImage('board');
      await addOcrImage(s.dataUrl, s.name, true, s.invertSuggested);
      toast('Loaded dark chalkboard sample (Invert enabled)!', 'success');
    });

    ['ocrGray', 'ocrInvert', 'ocrSharpen', 'ocrBinarize', 'ocrContrast', 'ocrThresh', 'ocrScale'].forEach(id => {
      const el = d(id);
      el.addEventListener('input', () => {
        d('ocrContrastVal').textContent = d('ocrContrast').value;
        d('ocrThreshVal').textContent = d('ocrThresh').value;
        scheduleOcrPreview(true);
      });
    });
    d('ocrRotL').addEventListener('click', () => { const it = activeOcrItem(); if (it) { it.rot = (it.rot + 270) % 360; scheduleOcrPreview(true); } });
    d('ocrRotR').addEventListener('click', () => { const it = activeOcrItem(); if (it) { it.rot = (it.rot + 90) % 360; scheduleOcrPreview(true); } });
    d('ocrCropBtn').addEventListener('click', () => {
      state.ocrCropMode = !state.ocrCropMode;
      d('ocrCropOverlay').classList.toggle('active', state.ocrCropMode);
      d('ocrCropBtn').classList.toggle('ts-btn-active', state.ocrCropMode);
      toast(state.ocrCropMode ? 'Drag a box over the image to crop for OCR.' : 'Crop mode off.', 'info');
    });
    d('ocrClearCrop').addEventListener('click', () => {
      state.ocrCrop = null;
      state.ocrCropMode = false;
      d('ocrCropOverlay').classList.remove('active');
      d('ocrCropBtn').classList.remove('ts-btn-active');
      const box = d('ocrCropBox');
      box.style.display = 'none';
      scheduleOcrPreview(true);
    });
    d('ocrCropOverlay').addEventListener('pointerdown', (e) => {
      if (!state.ocrCropMode) return;
      const overlay = d('ocrCropOverlay');
      const r = overlay.getBoundingClientRect();
      const sx = (e.clientX - r.left) / r.width;
      const sy = (e.clientY - r.top) / r.height;
      const box = d('ocrCropBox');
      box.style.display = 'block';
      const mv = (ev) => {
        const ex = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
        const ey = Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height));
        box.style.left = `${Math.min(sx, ex) * 100}%`;
        box.style.top = `${Math.min(sy, ey) * 100}%`;
        box.style.width = `${Math.abs(ex - sx) * 100}%`;
        box.style.height = `${Math.abs(ey - sy) * 100}%`;
      };
      const up = (ev) => {
        window.removeEventListener('pointermove', mv);
        window.removeEventListener('pointerup', up);
        const ex = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
        const ey = Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height));
        const w = Math.abs(ex - sx);
        const h = Math.abs(ey - sy);
        if (w > 0.04 && h > 0.04) state.ocrCrop = { x: Math.min(sx, ex), y: Math.min(sy, ey), w, h };
        state.ocrCropMode = false;
        overlay.classList.remove('active');
        d('ocrCropBtn').classList.remove('ts-btn-active');
        box.style.display = 'none';
        scheduleOcrPreview(true);
      };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
    });
    d('btnRunOcr').addEventListener('click', async () => {
      if (state.ocrBusy) return;
      const it = activeOcrItem();
      if (!it) { toast('Add an image first.', 'warning'); return; }
      state.ocrBusy = true;
      d('btnRunOcr').disabled = true;
      d('btnRunOcrBatch').disabled = true;
      try {
        const res = await recognizeSingleOcr(it);
        if (res) {
          if (res.id === state.ocrActiveId) {
            d('ocrOutput').value = res.text;
            updateOcrConfView(res);
          }
          renderOcrQueue();
          updateHeaderStats();
          playSfx('success');
          toast(`OCR finished (${Math.round(res.confidence)}% avg confidence)!`, 'success');
        }
      } finally {
        state.ocrBusy = false;
        d('btnRunOcr').disabled = false;
        d('btnRunOcrBatch').disabled = false;
        d('ocrProgressWrap').classList.add('hidden');
      }
    });
    d('btnRunOcrBatch').addEventListener('click', async () => {
      if (state.ocrBusy) return;
      if (!state.ocrItems.length) { toast('Queue is empty.', 'warning'); return; }
      state.ocrBusy = true;
      d('btnRunOcr').disabled = true;
      d('btnRunOcrBatch').disabled = true;
      const parts = [];
      try {
        for (const it of state.ocrItems) {
          const res = await recognizeSingleOcr(it);
          if (res) parts.push(`--- ${it.name} (${Math.round(res.confidence)}%) ---\n${res.text}`);
        }
        d('ocrOutput').value = parts.join('\n\n');
        updateOcrConfView(activeOcrItem());
        renderOcrQueue();
        updateHeaderStats();
        playSfx('success');
        toast(`Batch OCR complete (${parts.length} images)!`, 'success');
      } finally {
        state.ocrBusy = false;
        d('btnRunOcr').disabled = false;
        d('btnRunOcrBatch').disabled = false;
        d('ocrProgressWrap').classList.add('hidden');
      }
    });
    $$('.ocr-view-btn').forEach(b => b.addEventListener('click', () => {
      state.ocrView = b.dataset.oview;
      $$('.ocr-view-btn').forEach(x => x.classList.toggle('active', x === b));
      d('ocrOutput').classList.toggle('hidden', state.ocrView !== 'edit');
      d('ocrConfView').classList.toggle('hidden', state.ocrView !== 'conf');
      if (state.ocrView === 'conf') updateOcrConfView(activeOcrItem());
    }));
    d('ocrFlagCutoff').addEventListener('input', () => updateOcrConfView(activeOcrItem()));
    d('ocrOutput').addEventListener('input', () => { const it = activeOcrItem(); if (it) it.text = d('ocrOutput').value; updateHeaderStats(); });
    d('ocrCopyBtn').addEventListener('click', () => copyText(d('ocrOutput').value, 'Copied OCR text!'));

    const pushOcr = (tab, targetId, cleanSub) => {
      const t = d('ocrOutput').value.trim();
      if (!t) { toast('No extracted text yet.', 'warning'); return; }
      if (targetId === 'inputText') setSourceText(t, true, true);
      else d(targetId).value = t;
      if (cleanSub) state.cleanTab = cleanSub;
      state.dirtyTabs.add(tab);
      switchTab(tab);
      playSfx('click');
    };
    d('ocrSendAnalyze').addEventListener('click', () => pushOcr('analyze', 'anInput'));
    d('ocrSendDiff').addEventListener('click', () => pushOcr('diff', 'diffB'));
    d('ocrSendClean').addEventListener('click', () => pushOcr('clean', 'inputText', 'cleaner'));
    d('ocrSendElt').addEventListener('click', () => pushOcr('elt', 'eltInput'));
    d('ocrSendSpeech').addEventListener('click', () => pushOcr('speech', 'spInput'));

    // Workspace 2: Analyzer
    ['anInput', 'anWpm'].forEach(id => d(id).addEventListener('input', () => {
      if (id === 'anInput') state.dirtyTabs.add('utils');
      debRenderAnalyzer();
      scheduleSave();
    }));
    ['anHeatMode', 'anHideStop'].forEach(id => d(id).addEventListener('change', () => { renderAnalyzer(); scheduleSave(); }));
    d('anVocabTable').addEventListener('click', (e) => {
      const b = e.target.closest('[data-wclick]');
      if (!b) return;
      state.anWordFilter = state.anWordFilter === b.dataset.wclick ? '' : b.dataset.wclick;
      renderAnalyzer();
      playSfx('click');
    });
    d('anPullActive').addEventListener('click', () => {
      const t = d('inputText').value || d('ocrOutput').value;
      if (t) { d('anInput').value = t; renderAnalyzer(); }
    });
    d('anPullOcr').addEventListener('click', () => { if (d('ocrOutput').value) { d('anInput').value = d('ocrOutput').value; renderAnalyzer(); } });
    d('anClearBtn').addEventListener('click', () => { d('anInput').value = ''; state.anWordFilter = ''; renderAnalyzer(); });
    d('btnAnExportCsv').addEventListener('click', () => {
      const csv = '\uFEFFword,count,syllables\n' + state.lastVocabRows.map(r => `${r.word},${r.count},${r.syll}`).join('\n');
      downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), 'klasskit-vocab-profile.csv');
      toast('Saved vocab CSV!', 'success');
    });
    d('sendVocabBtn').addEventListener('click', () => {
      if (!state.lastVocabRows.length) return;
      const list = state.lastVocabRows.map(r => r.word).join('\n');
      state.cleanTab = 'formatter';
      setOutput(list, `Extracted Vocab (${state.lastVocabRows.length})`);
      switchTab('clean');
      toast(`Sent ${state.lastVocabRows.length} words to List Formatter!`, 'success');
    });
    d('sendVocabInstantListBtn').addEventListener('click', () => {
      if (!state.lastVocabRows.length) return;
      handoffToInstantList(state.lastVocabRows.map(r => r.word).join('\n'), `Extracted Vocab (${state.lastVocabRows.length})`);
    });
    d('btnAnSendElt').addEventListener('click', () => {
      d('eltInput').value = d('anInput').value;
      d('eltVocab').value = state.lastVocabRows.slice(0, 10).map(r => r.word).join(', ');
      d('eltMode').value = 'cloze';
      updateEltModeOptsUI();
      const ct = document.getElementById('eltClzType');
      if (ct) ct.value = 'custom';
      state.dirtyTabs.add('elt');
      switchTab('elt');
      toast('Loaded passage & top 10 words into Cloze!', 'success');
    });

    // Workspace 3: Diff
    $$('.diff-mode-btn').forEach(b => b.addEventListener('click', () => {
      state.diffMode = b.dataset.dmode;
      $$('.diff-mode-btn').forEach(x => x.classList.toggle('active', x === b));
      renderDiff();
      playSfx('click');
    }));
    ['diffA', 'diffB', 'dfStudent', 'dfClass', 'dfScore', 'dfComment'].forEach(id => d(id).addEventListener('input', debRenderDiff));
    d('diffIgnoreCase').addEventListener('change', renderDiff);
    $$('#diffTagChecks input').forEach(c => c.addEventListener('change', renderDiff));
    d('btnDiffSwap').addEventListener('click', () => { const t = d('diffA').value; d('diffA').value = d('diffB').value; d('diffB').value = t; renderDiff(); playSfx('click'); });
    d('btnDiffSample').addEventListener('click', () => { const s = SAMPLES.find(x => x.id === 'essayPair'); d('diffA').value = s.draft1; d('diffB').value = s.draft2; renderDiff(); });
    d('diffLoadActive1').addEventListener('click', () => { d('diffA').value = d('inputText').value || d('anInput').value; renderDiff(); });
    d('diffLoadOcr2').addEventListener('click', () => { d('diffB').value = d('ocrOutput').value; renderDiff(); });
    d('btnDiffPrint').addEventListener('click', () => window.print());
    d('btnDiffPdf').addEventListener('click', exportDiffFeedbackPdf);

    // Workspace 4: Clean, Format & Case (delegated sub-tabs & tool buttons)
    $$('[data-ctab]').forEach(b => b.addEventListener('click', () => { switchCleanSubtab(b.dataset.ctab); playSfx('click'); }));
    ['splitMode', 'joinMode'].forEach(id => d(id).addEventListener('change', onFormatterOptionChange));
    ['customSplitInput', 'customJoinInput', 'itemPrefix', 'itemSuffix', 'frFind', 'frReplace'].forEach(id => d(id).addEventListener('input', () => {
      if (id === 'frFind' || id === 'frReplace') d('frStatus').textContent = '';
      scheduleSave();
    }));
    ['trimItems', 'dedupeCaseInsensitive', 'bulletOpt', 'numOpt', 'frRegex', 'frCase'].forEach(id => d(id).addEventListener('change', scheduleSave));

    d('inputText').addEventListener('input', () => {
      const val = d('inputText').value;
      if (Math.abs(val.length - state.lastCommittedInput.length) > 12) {
        recordHistory(state.lastCommittedInput);
        state.lastCommittedInput = val;
      }
      d('quickInput').value = val;
      debUpdateStats();
      state.dirtyTabs.add('utils');
      scheduleSave();
    });
    d('outputText').addEventListener('input', () => {
      setOutputState(d('outputText').value ? 'Edited' : 'Ready', d('outputText').value.length > 0);
      scheduleSave();
    });

    d('importInstantListBtn').addEventListener('click', openInstantListImportModal);
    d('clnPullOcr').addEventListener('click', () => {
      const t = d('ocrOutput').value;
      if (t) { setSourceText(t, true, true); toast('Pulled OCR text!', 'success'); }
      else toast('No OCR text yet.', 'info');
    });
    d('clnPasteBtn').addEventListener('click', async () => {
      try {
        const clip = await navigator.clipboard.readText();
        if (!clip) { toast('Clipboard is empty', 'warning'); return; }
        setSourceText(clip, true, true);
        toast('Pasted from clipboard', 'success');
      } catch (_) {
        d('inputText').focus();
        toast('Press Ctrl+V to paste into Source Text', 'info');
      }
    });
    d('clnClearIn').addEventListener('click', () => {
      setSourceText('', true, true);
      setOutput('', 'Ready');
      d('inputText').focus();
    });

    // Delegated List Formatter, Cleaner & Case actions inside middle column
    d('panel-formatter').addEventListener('click', (e) => {
      const fb = e.target.closest('.fmt-act');
      if (fb) {
        if (!requireSourceInput()) return;
        const res = runListFormat(fb.dataset.fmt, d('inputText').value, true);
        setOutput(res.text, res.label);
        playSfx('click');
        return;
      }
      const cb = e.target.closest('.cln-act');
      if (cb) {
        if (!requireSourceInput()) return;
        const def = CLEAN_TRANSFORMS[cb.dataset.act];
        if (def) { setOutput(def.fn(d('inputText').value), def.label); playSfx('click'); }
      }
    });
    d('panel-cleaner').addEventListener('click', (e) => {
      const cb = e.target.closest('.cln-act');
      if (!cb) return;
      if (!requireSourceInput()) return;
      const def = CLEAN_TRANSFORMS[cb.dataset.act];
      if (def) { setOutput(def.fn(d('inputText').value), def.label); playSfx('click'); }
    });
    d('panel-case').addEventListener('click', (e) => {
      const b = e.target.closest('.case-act');
      if (!b) return;
      if (!requireSourceInput()) return;
      const def = CASE_TRANSFORMS[b.dataset.case];
      if (def) { setOutput(def.fn(d('inputText').value), def.label); playSfx('click'); }
    });

    d('btnFrRun').addEventListener('click', () => {
      const find = d('frFind').value;
      if (!find) { toast('Enter text to find first.', 'warning'); d('frFind').focus(); return; }
      if (!requireSourceInput()) return;
      const rep = d('frReplace').value;
      const flags = 'g' + (d('frCase').checked ? '' : 'i');
      try {
        const useRegex = d('frRegex').checked;
        const re = useRegex ? new RegExp(find, flags) : new RegExp(escapeRegExp(find), flags);
        const src = d('inputText').value;
        const count = (src.match(re) || []).length;
        setOutput(src.replace(re, useRegex ? rep : () => rep), count ? `Replaced ${count}` : '0 Matches');
        d('frStatus').textContent = `${count} replaced`;
        playSfx('success');
      } catch (_) {
        d('frStatus').textContent = 'Invalid Regex';
        toast('Invalid regex pattern.', 'error');
      }
    });

    d('swapBtn').addEventListener('click', () => {
      if (!d('outputText').value) return;
      setSourceText(d('outputText').value, true, true);
      toast('Result moved to Source Text!', 'success');
      playSfx('click');
    });
    d('copyBtn').addEventListener('click', () => copyText(d('outputText').value, 'Copied result!'));
    d('downloadTxtBtn').addEventListener('click', () => {
      if (!d('outputText').value) return;
      downloadBlob(new Blob([d('outputText').value], { type: 'text/plain;charset=utf-8;' }), 'klasskit-text-studio.txt');
      toast('Saved klasskit-text-studio.txt', 'success');
    });
    d('downloadCsvBtn').addEventListener('click', () => {
      if (!d('outputText').value) return;
      downloadBlob(new Blob([`\uFEFF${d('outputText').value}`], { type: 'text/csv;charset=utf-8;' }), 'klasskit-text-studio.csv');
      toast('Saved klasskit-text-studio.csv', 'success');
    });
    d('clnToAnalyze').addEventListener('click', () => {
      d('anInput').value = d('outputText').value || d('inputText').value;
      state.dirtyTabs.add('analyze');
      switchTab('analyze');
    });
    d('sendInstantListBtn').addEventListener('click', () => handoffToInstantList(d('outputText').value, state.currentOutputState));

    // Workspace 5: ELT Warm-Ups
    ['eltMode'].forEach(id => d(id).addEventListener('change', () => { updateEltModeOptsUI(); renderEltWarmup(); }));
    ['eltTitle', 'eltLevel', 'eltInput', 'eltVocab'].forEach(id => d(id).addEventListener('input', debRenderElt));
    ['eltHeader', 'eltKey', 'eltFooter'].forEach(id => d(id).addEventListener('change', renderEltWarmup));
    d('eltPullActive').addEventListener('click', () => { d('eltInput').value = d('ocrOutput').value || d('inputText').value || d('anInput').value; renderEltWarmup(); });
    d('btnEltRebuild').addEventListener('click', () => { renderEltWarmup(); playSfx('click'); });
    d('btnEltCopy').addEventListener('click', () => copyText(state.lastEltData?.studentPlain || '', 'Copied student activity!'));
    d('btnEltPrint').addEventListener('click', () => { renderEltWarmup(); window.print(); });
    d('btnEltPdf').addEventListener('click', downloadEltPdf);

    // Workspace 6: Speech
    ['spWpm', 'spFontSize', 'spInput'].forEach(id => d(id).addEventListener('input', debRenderSpeech));
    ['spLight', 'spMirror', 'spViewMode'].forEach(id => d(id).addEventListener('change', renderSpeechView));
    $$('.sp-preset').forEach(b => b.addEventListener('click', () => { d('spWpm').value = b.dataset.wpm; renderSpeechView(); playSfx('click'); }));
    d('btnSpPlay').addEventListener('click', () => setSpeechPlaying(!state.spPlaying));
    d('btnSpReset').addEventListener('click', () => { d('spPrompterBox').scrollTop = 0; playSfx('click'); });
    d('btnSpPrint').addEventListener('click', () => window.print());
    d('btnSpPull').addEventListener('click', () => { d('spInput').value = d('ocrOutput').value || d('inputText').value || d('anInput').value; renderSpeechView(); });

    // Workspace 7: Toolkit
    $$('[data-utab]').forEach(b => b.addEventListener('click', () => {
      state.utilTab = b.dataset.utab;
      $$('[data-utab]').forEach(x => x.classList.toggle('active', x === b));
      $$('.util-sub').forEach(p => p.classList.toggle('hidden', p.id !== `util-${state.utilTab}`));
      renderUtilsActive();
      playSfx('click');
    }));
    d('btnUtRefreshCharts').addEventListener('click', renderUtilCharts);
    d('btnUtDlChartPng').addEventListener('click', () => {
      const pal = readThemePalette();
      const out = document.createElement('canvas');
      out.width = 1000;
      out.height = 340;
      const ctx = out.getContext('2d');
      ctx.fillStyle = pal.canvas;
      ctx.fillRect(0, 0, 1000, 340);
      ctx.drawImage(d('chartWordsCanvas'), 14, 20, 480, 300);
      ctx.drawImage(d('chartSentsCanvas'), 506, 20, 480, 300);
      out.toBlob(b => { if (b) downloadBlob(b, 'klasskit-text-charts.png'); });
    });
    d('btnSetRun').addEventListener('click', runListCompare);
    d('btnSetSample').addEventListener('click', () => {
      d('setListA').value = 'Alya\nBima\nCitra\nDaffa\nEka\nFajar';
      d('setListB').value = 'alya\nCitra\nEka\nGita';
      runListCompare();
    });
    d('utMdIn').addEventListener('input', debRenderMd);
    d('btnMdCopyHtml').addEventListener('click', () => copyText(d('utMdOut').innerHTML, 'Copied HTML!'));
    d('btnMdStrip').addEventListener('click', () => {
      const plain = d('utMdIn').value
        .replace(/^\s{0,3}#{1,6}\s+/gm, '')
        .replace(/(\*\*|__|\*|~~|`)/g, '')
        .replace(/\b_([^_\n]+)_\b/g, '$1')
        .replace(/^\s*-\s+\[[ xX]\]\s+/gm, '')
        .replace(/^-\s+/gm, '');
      copyText(plain, 'Copied plain text!');
    });
    d('util-encode').addEventListener('click', (e) => {
      const b = e.target.closest('.enc-btn');
      if (!b) return;
      const fn = ENCODE_TOOLS[b.dataset.enc];
      if (!fn) return;
      try { d('encOut').value = fn(d('encIn').value || ''); }
      catch (err) { d('encOut').value = `Error: ${err.message || err}`; }
      playSfx('click');
    });
    d('btnEncCopy').addEventListener('click', () => copyText(d('encOut').value, 'Copied output!'));
    d('btnSnSave').addEventListener('click', () => {
      const t = d('snTitle').value.trim() || 'Untitled Snippet';
      const b = d('snBody').value.trim();
      if (!b) { toast('Enter snippet text first.', 'warning'); return; }
      state.snippets.unshift({ id: nextId('sn'), title: t, body: b });
      d('snTitle').value = '';
      d('snBody').value = '';
      saveSnippets();
      renderVault();
      playSfx('success');
      toast('Saved snippet!', 'success');
    });
    d('snList').addEventListener('click', (e) => {
      const useBtn = e.target.closest('[data-sn-use]');
      if (useBtn) {
        const sn = state.snippets.find(x => x.id === useBtn.dataset.snUse);
        if (!sn) return;
        setSourceText(sn.body, true, true);
        d('anInput').value = sn.body;
        d('eltInput').value = sn.body;
        d('dfComment').value = sn.body;
        state.dirtyTabs.add('analyze').add('elt').add('diff');
        toast(`Loaded "${sn.title}" into editors!`, 'success');
        return;
      }
      const copyBtn = e.target.closest('[data-sn-copy]');
      if (copyBtn) {
        const sn = state.snippets.find(x => x.id === copyBtn.dataset.snCopy);
        if (sn) copyText(sn.body, 'Copied snippet!');
        return;
      }
      const delBtn = e.target.closest('[data-sn-del]');
      if (delBtn) {
        state.snippets = state.snippets.filter(x => x.id !== delBtn.dataset.snDel);
        saveSnippets();
        renderVault();
        playSfx('delete');
      }
    });

    // Hash change (legacy redirects & deep links)
    window.addEventListener('hashchange', () => {
      const route = HASH_ROUTES[window.location.hash.replace('#', '').toLowerCase()];
      if (!route) return;
      state.activeTab = route.tab;
      if (route.ctab) state.cleanTab = route.ctab;
      setAppMode('custom');
      switchTab(route.tab, true);
    });

    // Theme picker / cross-tab theme sync updates logo & charts
    window.addEventListener('klasskit:theme-change', () => {
      refreshLogo();
      if (state.appMode === 'custom' && state.activeTab === 'utils' && state.utilTab === 'charts') {
        renderUtilCharts();
      }
    });

    // Clean teardown
    const cleanup = () => {
      flushSave();
      closeCamera();
      if (state.spRaf) cancelAnimationFrame(state.spRaf);
      if (ocrRafId) cancelAnimationFrame(ocrRafId);
      if (state.ocrWorker) { try { state.ocrWorker.terminate(); } catch (_) {} state.ocrWorker = null; }
    };
    window.addEventListener('pagehide', cleanup);
    window.addEventListener('beforeunload', cleanup);
  }

  /* ---------------- BOOT ---------------- */
  async function boot() {
    if (typeof requireAuth === 'function') await requireAuth();

    refreshLogo();
    initLetterGrid();
    populateQuickActions();
    updateEltModeOptsUI();

    const saved = await loadInitialState();

    // Seed sample content for secondary workspaces without clobbering saved inputText
    const mainSeed = d('inputText').value || SAMPLES[0].text;
    d('anInput').value = mainSeed;
    d('eltInput').value = mainSeed;
    d('spInput').value = SAMPLES[3].text;
    d('diffA').value = SAMPLES[2].draft1;
    d('diffB').value = SAMPLES[2].draft2;
    d('utMdIn').value = '# Lesson Notes\n## Warm-Up\n- Ask students about **weekend plans**\n- Highlight *past simple* verbs\n\n| Verb | Past |\n| --- | --- |\n| go | went |\n| buy | bought |';
    d('encIn').value = 'Meet at Harbor Bistro at 6:30!';
    d('setListA').value = 'Alya\nBima\nCitra\nDaffa\nEka\nFajar';
    d('setListB').value = 'alya\nCitra\nEka\nGita';
    runListCompare();

    bindEvents();
    updateHistoryButtons();
    updateSourceStats();
    updateOutputStats();
    updateQuickOutputButtons();

    // Determine starting mode: hash always opens Custom; otherwise saved pref, defaulting to Quick
    const hashKey = window.location.hash.replace('#', '').toLowerCase();
    const route = HASH_ROUTES[hashKey];
    let savedMode = null;
    try { savedMode = localStorage.getItem(MODE_KEY); } catch (_) {}

    if (route) {
      state.activeTab = route.tab;
      if (route.ctab) state.cleanTab = route.ctab;
      setAppMode('custom', false);
    } else if (savedMode === 'custom') {
      if (saved && VALID_TABS.includes(saved.activeTab)) state.activeTab = saved.activeTab;
      setAppMode('custom', false);
    } else {
      setAppMode('quick', false);
    }

    refreshIcons();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
