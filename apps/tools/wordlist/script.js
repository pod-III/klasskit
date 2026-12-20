/* =========================================================
   KlassKit Tool: Word List (Unified)
   Combines projector-ready Board tools (formerly Instant List)
   with multi-group shuffling & splitting (Word List).
   ========================================================= */

(() => {
  'use strict';

  // --- Storage & Compatibility Keys ---
  const STORAGE_KEY = 'klasskit_wordlist_v1';
  const LEGACY_INSTANT_KEY = 'klasskit_instant-list_v1';
  const LEGACY_WORDS_KEY = 'kk_randomizer_words';
  const LEGACY_RESULTS_KEY = 'kk_randomizer_results';
  const LEGACY_FORMAT_KEY = 'kk_randomizer_format';
  const HANDOFF_STORAGE_KEY = 'klasskit_instant_list_handoff_v1';
  const THEME_KEY = 'theme_random-word-list';

  // --- Built-in Topic Banks ---
  const ESL_BANKS = {
    animals: {
      title: 'Animals',
      a1: ['Cat', 'Dog', 'Elephant', 'Lion', 'Monkey', 'Rabbit', 'Fish', 'Bird', 'Tiger', 'Cow', 'Duck', 'Frog', 'Bear', 'Horse', 'Zebra', 'Panda', 'Giraffe', 'Penguin'],
      a2: ['Dolphin', 'Kangaroo', 'Octopus', 'Squirrel', 'Crocodile', 'Flamingo', 'Hedgehog', 'Cheetah', 'Peacock', 'Turtle', 'Owl', 'Shark', 'Camel', 'Eagle'],
      b2: ['Chameleon', 'Platypus', 'Porcupine', 'Salamander', 'Albatross', 'Wolverine', 'Piranha', 'Armadillo', 'Pangolin', 'Narwhal']
    },
    food: {
      title: 'Food & Drink',
      a1: ['Apple', 'Banana', 'Bread', 'Cheese', 'Rice', 'Chicken', 'Milk', 'Water', 'Cake', 'Egg', 'Pizza', 'Soup', 'Juice', 'Noodles', 'Ice Cream', 'Carrot'],
      a2: ['Avocado', 'Broccoli', 'Pancake', 'Sandwich', 'Yogurt', 'Strawberry', 'Mushroom', 'Omelette', 'Smoothie', 'Cucumber', 'Pineapple', 'Dumpling', 'Cinnamon'],
      b2: ['Artichoke', 'Sourdough', 'Guacamole', 'Espresso', 'Fermented', 'Seasoning', 'Appetizer', 'Gastronomy', 'Delicacy', 'Nutrition']
    },
    classroom: {
      title: 'Classroom Objects',
      a1: ['Pencil', 'Eraser', 'Ruler', 'Notebook', 'Chair', 'Desk', 'Board', 'Bag', 'Book', 'Scissors', 'Glue', 'Crayon', 'Marker', 'Clock', 'Window', 'Door'],
      a2: ['Dictionary', 'Highlighter', 'Calculator', 'Whiteboard', 'Projector', 'Folder', 'Stapler', 'Calendar', 'Backpack', 'Worksheet', 'Globe', 'Bookshelf'],
      b2: ['Curriculum', 'Assignment', 'Syllabus', 'Auditorium', 'Laboratory', 'Stationery', 'Podium', 'Transcript', 'Reference', 'Portfolio']
    },
    verbs: {
      title: 'Action Verbs',
      a1: ['Run', 'Jump', 'Eat', 'Sleep', 'Read', 'Write', 'Draw', 'Sing', 'Dance', 'Swim', 'Walk', 'Play', 'Open', 'Close', 'Clap', 'Smile', 'Listen', 'Look'],
      a2: ['Climb', 'Explore', 'Build', 'Borrow', 'Explain', 'Celebrate', 'Whisper', 'Stretch', 'Organize', 'Discover', 'Collect', 'Practice', 'Compare', 'Decide'],
      b2: ['Negotiate', 'Analyze', 'Persuade', 'Evaluate', 'Collaborate', 'Implement', 'Synthesize', 'Illustrate', 'Advocate', 'Speculate', 'Justify', 'Transform']
    },
    adjectives: {
      title: 'Adjectives',
      a1: ['Big', 'Small', 'Happy', 'Sad', 'Fast', 'Slow', 'Hot', 'Cold', 'Tall', 'Short', 'Clean', 'Dirty', 'Loud', 'Quiet', 'New', 'Old', 'Funny', 'Kind'],
      a2: ['Brave', 'Curious', 'Polite', 'Ancient', 'Crowded', 'Generous', 'Nervous', 'Peaceful', 'Creative', 'Honest', 'Patient', 'Delicious', 'Dangerous', 'Comfortable'],
      b2: ['Resilient', 'Ambitious', 'Meticulous', 'Eloquent', 'Pragmatic', 'Skeptical', 'Spontaneous', 'Versatile', 'Tenacious', 'Inevitable', 'Nuanced', 'Ubiquitous']
    },
    jobs: {
      title: 'Jobs & Occupations',
      a1: ['Teacher', 'Doctor', 'Nurse', 'Chef', 'Pilot', 'Farmer', 'Driver', 'Artist', 'Singer', 'Dentist', 'Baker', 'Police Officer', 'Firefighter'],
      a2: ['Architect', 'Engineer', 'Journalist', 'Librarian', 'Mechanic', 'Photographer', 'Scientist', 'Veterinarian', 'Designer', 'Electrician', 'Accountant'],
      b2: ['Entrepreneur', 'Diplomat', 'Surgeon', 'Archaeologist', 'Economist', 'Psychologist', 'Translator', 'Biochemist', 'Consultant', 'Choreographer']
    },
    places: {
      title: 'Places in Town',
      a1: ['School', 'Park', 'Zoo', 'Library', 'Hospital', 'Shop', 'Beach', 'Farm', 'Market', 'Home', 'Bakery', 'Cinema', 'Station'],
      a2: ['Museum', 'Pharmacy', 'Stadium', 'Airport', 'Aquarium', 'Post Office', 'Bookstore', 'Cafeteria', 'Playground', 'Harbor', 'University', 'Bridge'],
      b2: ['Observatory', 'Conservatory', 'Metropolis', 'Sanctuary', 'Embassy', 'Amphitheater', 'Cathedral', 'Suburb', 'Promenade', 'Headquarters']
    },
    cvc: {
      title: 'Phonics: CVC & Short Vowels',
      a1: ['cat', 'hat', 'bat', 'mat', 'sun', 'run', 'bug', 'cup', 'dog', 'log', 'box', 'fox', 'pig', 'wig', 'sit', 'pin', 'bed', 'red', 'pen', 'hen', 'jam', 'van', 'web', 'net'],
      a2: ['clap', 'frog', 'ship', 'chat', 'thin', 'shop', 'drum', 'swim', 'stop', 'plan', 'trip', 'grin', 'flip', 'snap', 'shed', 'chip', 'brush', 'clock'],
      b2: ['splash', 'sprint', 'shrink', 'thrill', 'branch', 'sketch', 'crunch', 'prompt', 'strict', 'strand', 'glimpse', 'sphinx']
    },
    irregular: {
      title: 'Irregular Verbs',
      a1: ['go → went → gone', 'eat → ate → eaten', 'see → saw → seen', 'come → came → come', 'make → made → made', 'take → took → taken', 'give → gave → given', 'run → ran → run', 'drink → drank → drunk', 'sleep → slept → slept', 'write → wrote → written', 'read → read → read'],
      a2: ['begin → began → begun', 'break → broke → broken', 'choose → chose → chosen', 'drive → drove → driven', 'fly → flew → flown', 'forget → forgot → forgotten', 'grow → grew → grown', 'know → knew → known', 'speak → spoke → spoken', 'wear → wore → worn', 'teach → taught → taught', 'catch → caught → caught'],
      b2: ['arise → arose → arisen', 'bear → bore → borne', 'forbid → forbade → forbidden', 'shrink → shrank → shrunk', 'strive → strove → striven', 'swear → swore → sworn', 'undergo → underwent → undergone', 'withdraw → withdrew → withdrawn', 'wring → wrung → wrung', 'cling → clung → clung']
    },
    phrasal: {
      title: 'Phrasal Verbs',
      a1: ['wake up', 'sit down', 'stand up', 'turn on', 'turn off', 'put on', 'take off', 'clean up', 'look at', 'pick up', 'come in', 'go out'],
      a2: ['give up', 'look for', 'find out', 'get along', 'run out of', 'look forward to', 'carry on', 'break down', 'figure out', 'hang out', 'set up', 'take care of', 'show up', 'turn down'],
      b2: ['come across', 'put up with', 'cut down on', 'bring about', 'fall through', 'live up to', 'narrow down', 'rule out', 'step down', 'work around', 'boil down to', 'phase out']
    },
    speaking: {
      title: 'Speaking & Warm-up Prompts',
      a1: ['What is your favorite animal and why?', 'What did you eat for breakfast today?', 'Describe your favorite toy or game.', 'What do you like to do on weekends?', 'Name 3 things in your school bag.', 'What is your favorite color and food?', 'Do you like sunny or rainy days?', 'Who is your best friend?'],
      a2: ['If you could visit any country, where would you go?', 'Would you rather have a pet dragon or a robot?', 'Describe a movie you watched recently.', 'What is a skill you want to learn this year?', 'What makes a great teacher or friend?', 'If you had a superpower for one day, what would it be?', 'What is the best meal you have ever had?', 'Describe your ideal weekend from morning to night.'],
      b2: ['Should homework be optional for high school students?', 'Is AI helping or hurting creativity in education?', 'Would you rather live in a smart city or off the grid?', 'What is one invention humanity could live without?', 'Does social media connect us or isolate us more?', 'Should zoos still exist in the modern world?', 'What defines success more: luck or discipline?', 'If you could redesign school, what would you change first?']
    },
    connectors: {
      title: 'Writing Connectors & Starters',
      a1: ['First,', 'Next,', 'Then,', 'After that,', 'Finally,', 'Also,', 'Because...', 'For example,', 'I think...', 'In my opinion,'],
      a2: ['However,', 'On the other hand,', 'As a result,', 'In addition,', 'Although...', 'For instance,', 'Therefore,', 'Meanwhile,', 'In conclusion,', 'Compared to...'],
      b2: ['Nevertheless,', 'Furthermore,', 'Consequently,', 'Conversely,', 'Notwithstanding,', 'To illustrate this point,', 'From this perspective,', 'Ultimately,', 'In light of this,', 'Granted that...']
    }
  };

  const EVERYDAY_KEYS = ['animals', 'food', 'classroom', 'verbs', 'adjectives', 'jobs', 'places'];
  const LEVEL_LABELS = { a1: 'Kids / A1', a2: 'A2–B1', b2: 'B2+' };
  const DIGRAPHS = ['sh', 'ch', 'th', 'wh', 'ph', 'ck', 'ng', 'qu', 'bl', 'br', 'cl', 'cr', 'dr', 'fl', 'fr', 'gl', 'gr', 'pl', 'pr', 'sk', 'sl', 'sm', 'sn', 'sp', 'st', 'sw', 'tr'];
  const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const VOWEL_SET = new Set(['A', 'E', 'I', 'O', 'U']);
  const SAMPLE_STUDENTS = ['Aisha', 'Budi', 'Chloe', 'Daniel', 'Elena', 'Farhan', 'Grace', 'Hana', 'Ivan', 'Juna', 'Kayla', 'Leo'];
  const SAMPLE_SPELLING = ['because', 'different', 'beautiful', 'tomorrow', 'favorite', 'knowledge', 'necessary', 'separate', 'calendar', 'rhythm'];
  const GROUP_ACCENTS = [
    { bg: 'var(--pink)', fg: 'var(--on-pink)' },
    { bg: 'var(--orange)', fg: 'var(--on-orange)' },
    { bg: 'var(--green)', fg: 'var(--on-green)' },
    { bg: 'var(--blue)', fg: 'var(--on-blue)' }
  ];
  const COL_CLASSES = {
    1: 'grid-cols-1',
    2: 'grid-cols-1 sm:grid-cols-2',
    3: 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3',
    4: 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4'
  };
  const SPLIT_RE = /[\n,]+/;
  const TIME_MINS = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];

  // --- Default State ---
  const defaultState = {
    viewMode: 'board', // 'board' | 'groups'
    soundOn: true,
    focusMode: false,
    activeTab: 'esl', // 'esl' | 'numbers' | 'letters' | 'custom'
    eslCategory: 'everyday',
    eslLevel: 'all',
    numType: 'sequence',
    numStart: 1,
    numEnd: 20,
    numStep: 1,
    numUnique: true,
    letterType: 'az-upper',
    customText: SAMPLE_STUDENTS.join('\n'),
    customTitle: '',
    count: 10,
    prefixStyle: 'number',
    columns: 2,
    textSize: 'md',
    hideAll: false,
    listTitle: 'Everyday Vocabulary',
    items: [], // { id, text, checked, revealed }
    groupCount: 4,
    groupMode: 'shuffle', // 'shuffle' | 'split'
    groupFormat: 'unordered', // 'unordered' | 'ordered'
    groups: [] // string[][]
  };

  let state = loadInitialState();
  let setsLib = null;
  let spotlightIndex = -1;
  let spotlightGroupIndex = -1;
  let spotlightTimer = null;
  let saveTimer = null;
  let cloudSaveTimer = null;
  let audioCtx = null;

  // --- Cached DOM ---
  const $ = (id) => document.getElementById(id);
  const dom = {};

  function cacheDom() {
    [
      'mode-toggle', 'mode-icon', 'sound-toggle', 'sound-icon',
      'focus-toggle', 'focus-icon', 'focus-label', 'print-btn',
      'view-board-btn', 'view-groups-btn',
      'esl-category', 'num-type', 'num-start', 'num-end', 'num-step', 'num-unique',
      'num-range-wrap', 'num-step-wrap', 'num-unique-wrap',
      'letter-type', 'custom-input', 'load-names-btn', 'load-spelling-btn', 'clear-custom-btn',
      'group-controls-wrap', 'group-count', 'group-minus-btn', 'group-plus-btn',
      'group-mode-shuffle', 'group-mode-split', 'format-unordered', 'format-ordered',
      'count-control-wrap', 'item-count', 'count-badge', 'board-layout-wrap',
      'prefix-style', 'col-layout', 'generate-btn', 'generate-label',
      'list-heading', 'print-title', 'print-subtitle', 'progress-pill',
      'board-toolbar', 'groups-toolbar', 'spotlight-btn', 'hide-toggle-btn',
      'hide-icon', 'hide-label', 'shuffle-btn', 'sort-btn', 'reset-checks-btn', 'copy-btn',
      'pick-group-btn', 'remix-groups-btn', 'copy-groups-btn',
      'list-container', 'groups-grid', 'quick-add-form', 'quick-add-input'
    ].forEach((id) => {
      dom[id] = $(id);
    });
  }

  // --- Helpers ---
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function toOrdinal(n) {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }

  function makeItem(text) {
    return {
      id: 'it_' + Math.random().toString(36).slice(2, 9),
      text: String(text),
      checked: false,
      revealed: !state.hideAll
    };
  }

  function parseListText(text) {
    return String(text || '')
      .split(SPLIT_RE)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  function refreshIcons(root) {
    if (!window.lucide || typeof window.lucide.createIcons !== 'function') return;
    if (root) {
      window.lucide.createIcons({ root });
    } else {
      window.lucide.createIcons();
    }
  }

  function toast(msg, type = 'info') {
    if (window.KlassKitModalToast && typeof window.KlassKitModalToast.toast === 'function') {
      window.KlassKitModalToast.toast(msg, type, { duration: 2200 });
    }
  }

  function getPrefix(index, style = state.prefixStyle) {
    if (style === 'number') return `${index + 1}.`;
    if (style === 'alpha') {
      const code = index % 26;
      const repeat = Math.floor(index / 26);
      return `${String.fromCharCode(65 + code)}${repeat ? repeat + 1 : ''}.`;
    }
    if (style === 'bullet') return '•';
    return '';
  }

  function cancelSpotlight() {
    if (spotlightTimer) {
      clearInterval(spotlightTimer);
      spotlightTimer = null;
    }
  }

  // --- Lazy Web Audio SFX ---
  function playTone(freq, duration = 0.08, type = 'triangle', gainVal = 0.08) {
    if (!state.soundOn) return;
    try {
      if (!audioCtx) {
        const AudioCtor = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtor) return;
        audioCtx = new AudioCtor();
      }
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (_) {}
  }

  const sfx = {
    click: () => playTone(520, 0.06, 'triangle', 0.07),
    pop: () => {
      playTone(440, 0.06, 'sine', 0.08);
      setTimeout(() => playTone(660, 0.09, 'sine', 0.08), 55);
    },
    check: () => playTone(740, 0.08, 'sine', 0.07),
    win: () => {
      playTone(523, 0.08, 'triangle', 0.09);
      setTimeout(() => playTone(659, 0.08, 'triangle', 0.09), 70);
      setTimeout(() => playTone(784, 0.14, 'triangle', 0.1), 140);
    }
  };

  // --- Persistence & Backward-Compatible Migration ---
  function loadInitialState() {
    try {
      const unified = localStorage.getItem(STORAGE_KEY);
      if (unified) {
        return { ...defaultState, ...JSON.parse(unified) };
      }

      const legacyInstant = localStorage.getItem(LEGACY_INSTANT_KEY);
      const merged = legacyInstant
        ? { ...defaultState, ...JSON.parse(legacyInstant) }
        : { ...defaultState };

      const legacyWords = localStorage.getItem(LEGACY_WORDS_KEY);
      const legacyResults = localStorage.getItem(LEGACY_RESULTS_KEY);
      const legacyFormat = localStorage.getItem(LEGACY_FORMAT_KEY);

      if (legacyWords && !legacyInstant) {
        merged.customText = legacyWords;
        merged.activeTab = 'custom';
      }
      if (legacyFormat === 'ordered' || legacyFormat === 'unordered') {
        merged.groupFormat = legacyFormat;
      }
      if (legacyResults) {
        const parsedGroups = JSON.parse(legacyResults);
        if (Array.isArray(parsedGroups) && parsedGroups.length) {
          merged.groups = parsedGroups;
          merged.groupCount = clamp(parsedGroups.length, 1, 12);
          if (!legacyInstant) merged.viewMode = 'groups';
        }
      }
      return merged;
    } catch (e) {
      console.warn('Could not load saved state:', e);
      return { ...defaultState };
    }
  }

  function flushSave() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      localStorage.setItem(LEGACY_WORDS_KEY, state.customText || '');
      localStorage.setItem(LEGACY_FORMAT_KEY, state.groupFormat);
      if (state.groups.length) {
        localStorage.setItem(LEGACY_RESULTS_KEY, JSON.stringify(state.groups));
      }
    } catch (e) {
      console.warn('Could not save state:', e);
    }
    if (setsLib && typeof setsLib.markDirty === 'function') {
      setsLib.markDirty();
    }
  }

  function scheduleSave(immediate = false) {
    if (saveTimer) clearTimeout(saveTimer);
    if (immediate) {
      flushSave();
    } else {
      saveTimer = setTimeout(flushSave, 220);
    }
  }

  function scheduleCloudWordsSave(text) {
    if (typeof saveProgress !== 'function') return;
    if (cloudSaveTimer) clearTimeout(cloudSaveTimer);
    cloudSaveTimer = setTimeout(() => {
      saveProgress('randomizer_words_data', { words: text, updatedAt: Date.now() }).catch(() => {});
    }, 900);
  }

  // --- Generators ---
  function generateItemsFromSource() {
    const count = clamp(Number(state.count) || 10, 1, 50);
    let generated = [];
    let title = 'Word List';

    if (state.activeTab === 'esl') {
      const cat = state.eslCategory;
      const lvl = state.eslLevel;
      const pool = [];

      if (cat === 'everyday') {
        title = 'Everyday Vocabulary';
        EVERYDAY_KEYS.forEach((k) => {
          const bank = ESL_BANKS[k];
          if (lvl === 'all') pool.push(...bank.a1, ...bank.a2, ...bank.b2);
          else pool.push(...(bank[lvl] || []));
        });
      } else {
        const bank = ESL_BANKS[cat];
        title = bank.title;
        if (lvl === 'all') pool.push(...bank.a1, ...bank.a2, ...bank.b2);
        else pool.push(...(bank[lvl] || []));
      }

      if (lvl !== 'all' && LEVEL_LABELS[lvl]) {
        title += ` (${LEVEL_LABELS[lvl]})`;
      }
      generated = shuffleArray(pool).slice(0, count);
    } else if (state.activeTab === 'numbers') {
      const start = Number(state.numStart) || 1;
      const end = Number(state.numEnd) || 20;
      const step = Math.max(1, Number(state.numStep) || 1);

      if (state.numType === 'sequence') {
        title = `Numbers (${start} to ${end}${step > 1 ? `, by ${step}s` : ''})`;
        if (start <= end) {
          for (let n = start; n <= end && generated.length < 50; n += step) generated.push(String(n));
        } else {
          for (let n = start; n >= end && generated.length < 50; n -= step) generated.push(String(n));
        }
      } else if (state.numType === 'random') {
        const min = Math.min(start, end);
        const max = Math.max(start, end);
        title = `Random Numbers (${min}–${max})`;
        if (state.numUnique) {
          const range = [];
          for (let n = min; n <= max && range.length < 500; n++) range.push(n);
          generated = shuffleArray(range).slice(0, count).map(String);
        } else {
          for (let i = 0; i < count; i++) {
            generated.push(String(Math.floor(Math.random() * (max - min + 1)) + min));
          }
        }
      } else if (state.numType === 'ordinals') {
        title = 'Ordinal Numbers';
        const s = Math.max(1, start);
        for (let i = 0; i < count; i++) generated.push(toOrdinal(s + i));
      } else if (state.numType === 'time') {
        title = 'Telling Time Drills';
        const used = new Set();
        while (generated.length < count && used.size < 144) {
          const t = `${Math.floor(Math.random() * 12) + 1}:${TIME_MINS[Math.floor(Math.random() * TIME_MINS.length)]}`;
          if (!used.has(t)) {
            used.add(t);
            generated.push(t);
          }
        }
      } else if (state.numType === 'years') {
        title = 'Years Pronunciation';
        const used = new Set();
        while (generated.length < count) {
          const y = Math.floor(Math.random() * (2030 - 1850 + 1)) + 1850;
          if (!used.has(y)) {
            used.add(y);
            generated.push(String(y));
          }
        }
      }
    } else if (state.activeTab === 'letters') {
      const letterGenerators = {
        'az-upper': () => ({ title: 'Alphabet (A – Z)', items: ALPHABET.slice() }),
        'az-lower': () => ({ title: 'Alphabet (a – z)', items: ALPHABET.map((l) => l.toLowerCase()) }),
        'az-both': () => ({ title: 'Alphabet Pairs (Aa – Zz)', items: ALPHABET.map((l) => `${l}${l.toLowerCase()}`) }),
        'random-letters': () => ({ title: 'Random Letters', items: shuffleArray(ALPHABET).slice(0, Math.min(count, 26)) }),
        'vowels': () => ({ title: 'Vowels', items: ['A', 'E', 'I', 'O', 'U'] }),
        'consonants': () => ({ title: 'Consonants', items: ALPHABET.filter((l) => !VOWEL_SET.has(l)) }),
        'digraphs': () => ({ title: 'Digraphs & Blends', items: shuffleArray(DIGRAPHS).slice(0, Math.min(count, DIGRAPHS.length)) })
      };
      const res = (letterGenerators[state.letterType] || letterGenerators['az-upper'])();
      title = res.title;
      generated = res.items;
    } else if (state.activeTab === 'custom') {
      const activeTitle = setsLib && typeof setsLib.getActiveTitle === 'function' ? setsLib.getActiveTitle() : '';
      title = activeTitle || (state.customTitle && state.customTitle.trim()) || 'Custom Word List';
      generated = parseListText(state.customText);
    }

    return { title, generated };
  }

  function buildGroupsFromWords(words) {
    const count = clamp(parseInt(state.groupCount, 10) || 4, 1, 12);
    state.groupCount = count;
    if (!words.length) return [];

    if (state.groupMode === 'split') {
      const shuffled = shuffleArray(words);
      const buckets = Array.from({ length: Math.min(count, shuffled.length) }, () => []);
      shuffled.forEach((word, idx) => {
        buckets[idx % buckets.length].push(word);
      });
      return buckets;
    }

    return Array.from({ length: count }, () => shuffleArray(words));
  }

  function generateCurrentView() {
    cancelSpotlight();
    spotlightIndex = -1;
    spotlightGroupIndex = -1;

    const { title, generated } = generateItemsFromSource();
    if (!generated.length) {
      state.listTitle = title;
      state.items = [];
      state.groups = [];
      scheduleSave(true);
      renderActiveView();
      toast('Add at least one item to generate your list.', 'warning');
      return;
    }

    state.listTitle = title;
    state.items = generated.map(makeItem);
    if (state.viewMode === 'groups') {
      state.groups = buildGroupsFromWords(generated);
    }
    scheduleSave(true);
    renderActiveView();
    sfx.pop();
  }

  function remixGroupsFromCurrentItems() {
    cancelSpotlight();
    spotlightGroupIndex = -1;
    const words = state.items.length
      ? state.items.map((it) => it.text)
      : parseListText(state.customText);
    if (!words.length) {
      generateCurrentView();
      return;
    }
    state.groups = buildGroupsFromWords(words);
    scheduleSave(true);
    renderGroups();
    sfx.pop();
  }

  // --- Rendering ---
  function applyThemeAndMode() {
    dom['mode-icon'].setAttribute('data-lucide', document.documentElement.classList.contains('dark') ? 'sun' : 'moon');
    dom['sound-icon'].setAttribute('data-lucide', state.soundOn ? 'volume-2' : 'volume-x');

    document.body.classList.toggle('focus-mode', state.focusMode);
    dom['focus-icon'].setAttribute('data-lucide', state.focusMode ? 'minimize-2' : 'maximize-2');
    dom['focus-label'].textContent = state.focusMode ? 'Exit Focus' : 'Projector';
    refreshIcons(document.querySelector('header'));
  }

  function syncControlsUI() {
    const isGroups = state.viewMode === 'groups';

    // View mode pill
    dom['view-board-btn'].classList.toggle('is-active', !isGroups);
    dom['view-board-btn'].setAttribute('aria-selected', String(!isGroups));
    dom['view-groups-btn'].classList.toggle('is-active', isGroups);
    dom['view-groups-btn'].setAttribute('aria-selected', String(isGroups));

    dom['board-toolbar'].classList.toggle('hidden', isGroups);
    dom['groups-toolbar'].classList.toggle('hidden', !isGroups);
    dom['group-controls-wrap'].classList.toggle('hidden', !isGroups);
    dom['board-layout-wrap'].classList.toggle('hidden', isGroups);
    dom['list-container'].classList.toggle('hidden', isGroups);
    dom['groups-grid'].classList.toggle('hidden', !isGroups);
    dom['generate-label'].textContent = isGroups ? 'Mix Into Groups' : 'Generate List';
    dom['print-subtitle'].textContent = isGroups ? 'Classroom Groups Worksheet' : 'Classroom List Worksheet';

    // Source tabs
    document.querySelectorAll('.mode-tab').forEach((btn) => {
      const active = btn.dataset.modeTab === state.activeTab;
      btn.style.background = active ? 'var(--orange)' : 'var(--card)';
      btn.style.color = active ? 'var(--on-orange)' : 'var(--ink)';
      btn.classList.toggle('is-active', active);
    });

    document.querySelectorAll('.mode-panel').forEach((p) => p.classList.add('hidden'));
    const activePanel = $(`panel-${state.activeTab}`);
    if (activePanel) activePanel.classList.remove('hidden');

    // ESL
    dom['esl-category'].value = state.eslCategory;
    document.querySelectorAll('.level-btn').forEach((btn) => {
      const active = btn.dataset.level === state.eslLevel;
      btn.style.background = active ? 'var(--green)' : 'var(--card)';
      btn.style.color = active ? 'var(--on-green)' : 'var(--ink)';
    });

    // Numbers
    dom['num-type'].value = state.numType;
    dom['num-start'].value = state.numStart;
    dom['num-end'].value = state.numEnd;
    dom['num-step'].value = state.numStep;
    dom['num-unique'].checked = state.numUnique;

    const showRange = state.numType === 'sequence' || state.numType === 'random' || state.numType === 'ordinals';
    dom['num-range-wrap'].classList.toggle('hidden', !showRange);
    dom['num-step-wrap'].classList.toggle('hidden', state.numType !== 'sequence');
    dom['num-unique-wrap'].classList.toggle('hidden', state.numType !== 'random');

    // Letters & Custom
    dom['letter-type'].value = state.letterType;
    if (document.activeElement !== dom['custom-input']) {
      dom['custom-input'].value = state.customText;
    }

    // Group options
    dom['group-count'].value = clamp(parseInt(state.groupCount, 10) || 4, 1, 12);
    document.querySelectorAll('.group-mode-btn').forEach((btn) => {
      const active = btn.dataset.groupMode === state.groupMode;
      btn.style.background = active ? 'var(--pink)' : 'var(--card)';
      btn.style.color = active ? 'var(--on-pink)' : 'var(--ink)';
    });
    document.querySelectorAll('.group-format-btn').forEach((btn) => {
      const active = btn.dataset.groupFormat === state.groupFormat;
      btn.style.background = active ? 'var(--blue)' : 'var(--card)';
      btn.style.color = active ? 'var(--on-blue)' : 'var(--ink)';
    });

    // Count slider visibility
    const hideCount =
      state.activeTab === 'custom' ||
      (state.activeTab === 'numbers' && state.numType === 'sequence') ||
      (state.activeTab === 'letters' && state.letterType !== 'random-letters' && state.letterType !== 'digraphs');
    dom['count-control-wrap'].classList.toggle('hidden', hideCount);

    dom['item-count'].value = state.count;
    dom['count-badge'].textContent = `${state.count} items`;

    // Board format, columns, text size
    dom['prefix-style'].value = state.prefixStyle;
    dom['col-layout'].value = String(state.columns);
    document.querySelectorAll('.size-btn').forEach((btn) => {
      const active = btn.dataset.size === state.textSize;
      btn.style.background = active ? 'var(--blue)' : 'var(--card)';
      btn.style.color = active ? 'var(--on-blue)' : 'var(--ink)';
    });

    // Hide All button state
    dom['hide-icon'].setAttribute('data-lucide', state.hideAll ? 'eye' : 'eye-off');
    dom['hide-label'].textContent = state.hideAll ? 'Reveal All' : 'Hide All';
    refreshIcons(dom['board-toolbar']);
  }

  function renderActiveView() {
    if (state.viewMode === 'groups') {
      if (!state.groups.length && state.items.length) {
        state.groups = buildGroupsFromWords(state.items.map((it) => it.text));
      }
      renderGroups();
    } else {
      renderList();
    }
  }

  function renderList() {
    dom['list-heading'].textContent = state.listTitle;
    dom['print-title'].textContent = state.listTitle;

    const total = state.items.length;
    let done = 0;
    for (let i = 0; i < total; i++) {
      if (state.items[i].checked) done++;
    }
    dom['progress-pill'].textContent = `${done} / ${total} done`;

    const colClass = COL_CLASSES[state.columns] || COL_CLASSES[2];
    dom['list-container'].className = `grid gap-3 flex-1 content-start ${colClass} size-${state.textSize}${state.viewMode === 'groups' ? ' hidden' : ''}`;

    if (!total) {
      dom['list-container'].innerHTML = `
        <div class="col-span-full py-12 text-center text-[var(--ink-muted)] font-bold">
          No items yet. Add words or click "Generate List" to start!
        </div>
      `;
      return;
    }

    const html = state.items.map((item, idx) => {
      const isHidden = !item.revealed;
      const isSpotlight = idx === spotlightIndex;
      const prefix = getPrefix(idx);

      const prefixHtml = state.prefixStyle === 'checkbox'
        ? `<span class="w-6 h-6 rounded-lg border-2 border-[var(--line)] flex items-center justify-center shrink-0 bg-[var(--card)] text-[var(--ink)]">
             ${item.checked ? '<i data-lucide="check" class="w-4 h-4"></i>' : ''}
           </span>`
        : prefix
          ? `<span class="font-mono-kk font-bold text-sm px-2 py-0.5 rounded-lg border-2 border-[var(--line)] shrink-0" style="background: var(--surface-muted); color: var(--ink);">${prefix}</span>`
          : '';

      return `
        <div
          data-index="${idx}"
          class="list-item px-3.5 py-3 flex items-center justify-between gap-2.5 ${item.checked ? 'is-checked' : ''} ${isHidden ? 'is-hidden-item' : ''} ${isSpotlight ? 'is-spotlight' : ''}"
        >
          <div class="flex items-center gap-3 min-w-0">
            ${prefixHtml}
            <span class="item-text font-extrabold break-words">
              ${isHidden ? '??? <span class="text-xs font-mono-kk opacity-80 ml-1">(click to reveal)</span>' : escapeHtml(item.text)}
            </span>
          </div>
          <button
            type="button"
            data-remove="${idx}"
            title="Remove item"
            aria-label="Remove ${escapeHtml(item.text)}"
            class="remove-btn no-print w-7 h-7 rounded-lg border-2 border-[var(--line)] bg-[var(--card)] text-[var(--ink)] flex items-center justify-center shrink-0 cursor-pointer hover:bg-[var(--pink)] hover:text-[var(--on-pink)]"
          >
            <i data-lucide="x" class="w-3.5 h-3.5"></i>
          </button>
        </div>
      `;
    }).join('');

    dom['list-container'].innerHTML = html;
    refreshIcons(dom['list-container']);
  }

  function renderGroups() {
    dom['list-heading'].textContent = state.listTitle;
    dom['print-title'].textContent = `${state.listTitle} — Groups`;
    const gCount = state.groups.length;
    const modeLabel = state.groupMode === 'split' ? 'split' : 'shuffled';
    dom['progress-pill'].textContent = `${gCount} ${gCount === 1 ? 'group' : 'groups'} · ${modeLabel}`;

    const gridCols = gCount === 1 ? 'grid-cols-1' : gCount >= 6 ? 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3' : 'grid-cols-1 md:grid-cols-2';
    dom['groups-grid'].className = `grid ${gridCols} gap-4 flex-1 content-start size-${state.textSize}${state.viewMode !== 'groups' ? ' hidden' : ''}`;

    if (!gCount) {
      dom['groups-grid'].innerHTML = `
        <div class="col-span-full py-12 text-center text-[var(--ink-muted)] font-bold">
          No groups yet. Click "Mix Into Groups" to generate!
        </div>
      `;
      return;
    }

    const ordered = state.groupFormat === 'ordered';
    const html = state.groups.map((list, gIdx) => {
      const accent = GROUP_ACCENTS[gIdx % GROUP_ACCENTS.length];
      const isSpotlight = gIdx === spotlightGroupIndex;

      const itemsHtml = list.map((word, i) => `
        <li class="group-item-row">
          ${ordered
            ? `<span class="w-6 h-6 shrink-0 rounded-full border-2 border-[var(--line)] flex items-center justify-center text-xs font-mono-kk font-bold" style="background: ${accent.bg}; color: ${accent.fg};">${i + 1}</span>`
            : `<span class="w-2.5 h-2.5 shrink-0 rounded-full border border-[var(--line)]" style="background: ${accent.bg};"></span>`
          }
          <span class="group-item-text break-words">${escapeHtml(word)}</span>
        </li>
      `).join('');

      return `
        <article class="group-card ${isSpotlight ? 'is-spotlight' : ''}" data-group-index="${gIdx}">
          <div class="group-card-header" style="background: ${accent.bg}; color: ${accent.fg};">
            <h3 class="text-base md:text-lg font-bold uppercase tracking-wide">Group ${gIdx + 1}</h3>
            <div class="flex items-center gap-1.5">
              <span class="font-mono-kk text-xs font-bold px-2 py-0.5 rounded-lg border-2 border-[var(--line)] bg-[var(--card)] text-[var(--ink)]">${list.length}</span>
              <button
                type="button"
                data-reshuffle-group="${gIdx}"
                title="Shuffle Group ${gIdx + 1}"
                aria-label="Shuffle Group ${gIdx + 1}"
                class="no-print w-7 h-7 rounded-lg border-2 border-[var(--line)] bg-[var(--card)] text-[var(--ink)] flex items-center justify-center cursor-pointer hover:opacity-85"
              >
                <i data-lucide="shuffle" class="w-3.5 h-3.5"></i>
              </button>
            </div>
          </div>
          <div class="group-card-body">
            <ul class="list-none m-0 p-0">${itemsHtml}</ul>
          </div>
        </article>
      `;
    }).join('');

    dom['groups-grid'].innerHTML = html;
    refreshIcons(dom['groups-grid']);
  }

  // --- Classroom Interactions ---
  function pickRandomSpotlight() {
    if (!state.items.length) return;
    cancelSpotlight();

    const pool = [];
    for (let i = 0; i < state.items.length; i++) {
      if (!state.items[i].checked) pool.push(i);
    }
    const candidates = pool.length ? pool : state.items.map((_, i) => i);

    let ticks = 0;
    const maxTicks = Math.min(12, Math.max(6, candidates.length * 2));
    spotlightTimer = setInterval(() => {
      spotlightIndex = candidates[Math.floor(Math.random() * candidates.length)];
      renderList();
      sfx.click();
      ticks++;
      if (ticks >= maxTicks) {
        cancelSpotlight();
        const chosen = state.items[spotlightIndex];
        if (chosen) {
          chosen.revealed = true;
          renderList();
          sfx.win();
          toast(`Picked: ${chosen.text}`, 'success');
        }
      }
    }, 65);
  }

  function pickRandomGroup() {
    if (!state.groups.length) return;
    cancelSpotlight();

    let ticks = 0;
    const maxTicks = Math.min(10, Math.max(5, state.groups.length * 2));
    spotlightTimer = setInterval(() => {
      spotlightGroupIndex = Math.floor(Math.random() * state.groups.length);
      renderGroups();
      sfx.click();
      ticks++;
      if (ticks >= maxTicks) {
        cancelSpotlight();
        sfx.win();
        toast(`Picked: Group ${spotlightGroupIndex + 1}`, 'success');
      }
    }, 70);
  }

  async function copyBoardList() {
    if (!state.items.length) return;
    const lines = state.items.map((item, idx) => {
      if (state.prefixStyle === 'checkbox') return `[${item.checked ? 'x' : ' '}] ${item.text}`;
      const p = getPrefix(idx);
      return p ? `${p} ${item.text}` : item.text;
    });
    try {
      await navigator.clipboard.writeText(`${state.listTitle}\n${lines.join('\n')}`);
      sfx.check();
      toast('List copied to clipboard!', 'success');
    } catch (_) {
      toast('Copy failed — select and copy manually.', 'warning');
    }
  }

  async function copyAllGroups() {
    if (!state.groups.length) return;
    const text = state.groups.map((list, idx) => {
      const lines = list.map((w, i) => (state.groupFormat === 'ordered' ? `${i + 1}. ${w}` : `• ${w}`));
      return `--- GROUP ${idx + 1} ---\n${lines.join('\n')}`;
    }).join('\n\n');
    try {
      await navigator.clipboard.writeText(`${state.listTitle}\n\n${text}`);
      sfx.check();
      toast('Copied all groups!', 'success');
    } catch (_) {
      toast('Copy failed — select and copy manually.', 'warning');
    }
  }

  function switchViewMode(mode) {
    if (mode !== 'board' && mode !== 'groups') return;
    cancelSpotlight();
    spotlightIndex = -1;
    spotlightGroupIndex = -1;
    state.viewMode = mode;
    if (mode === 'groups' && !state.groups.length && state.items.length) {
      state.groups = buildGroupsFromWords(state.items.map((it) => it.text));
    }
    syncControlsUI();
    renderActiveView();
    scheduleSave(true);
    sfx.click();
  }

  // --- Event Bindings ---
  function bindEvents() {
    // View Switch
    dom['view-board-btn'].addEventListener('click', () => switchViewMode('board'));
    dom['view-groups-btn'].addEventListener('click', () => switchViewMode('groups'));

    // Light / Dark Mode
    dom['mode-toggle'].addEventListener('click', () => {
      const nextDark = !document.documentElement.classList.contains('dark');
      if (window.KlassKitTheme && typeof window.KlassKitTheme.applyMode === 'function') {
        window.KlassKitTheme.applyMode(nextDark);
      } else {
        document.documentElement.classList.toggle('dark', nextDark);
      }
      try { localStorage.setItem(THEME_KEY, nextDark ? 'dark' : 'light'); } catch (_) {}
      applyThemeAndMode();
      sfx.click();
    });

    dom['sound-toggle'].addEventListener('click', () => {
      state.soundOn = !state.soundOn;
      scheduleSave(true);
      applyThemeAndMode();
      if (state.soundOn) sfx.click();
    });

    dom['focus-toggle'].addEventListener('click', () => {
      state.focusMode = !state.focusMode;
      scheduleSave(true);
      applyThemeAndMode();
      sfx.click();
    });

    dom['print-btn'].addEventListener('click', () => {
      sfx.click();
      window.print();
    });

    // Source Tabs
    document.querySelectorAll('.mode-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeTab = btn.dataset.modeTab;
        syncControlsUI();
        generateCurrentView();
      });
    });

    // ESL Controls
    dom['esl-category'].addEventListener('change', (e) => {
      state.eslCategory = e.target.value;
      generateCurrentView();
    });

    document.querySelectorAll('.level-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.eslLevel = btn.dataset.level;
        syncControlsUI();
        generateCurrentView();
      });
    });

    // Number Controls
    dom['num-type'].addEventListener('change', (e) => {
      state.numType = e.target.value;
      syncControlsUI();
      generateCurrentView();
    });

    ['num-start', 'num-end', 'num-step'].forEach((id) => {
      dom[id].addEventListener('change', (e) => {
        const key = id === 'num-start' ? 'numStart' : id === 'num-end' ? 'numEnd' : 'numStep';
        state[key] = Number(e.target.value);
        generateCurrentView();
      });
    });

    dom['num-unique'].addEventListener('change', (e) => {
      state.numUnique = e.target.checked;
      generateCurrentView();
    });

    // Letter Controls
    dom['letter-type'].addEventListener('change', (e) => {
      state.letterType = e.target.value;
      syncControlsUI();
      generateCurrentView();
    });

    // Custom Controls
    dom['custom-input'].addEventListener('input', (e) => {
      state.customText = e.target.value;
      scheduleSave(false);
      scheduleCloudWordsSave(state.customText);
    });

    dom['load-names-btn'].addEventListener('click', () => {
      state.customText = SAMPLE_STUDENTS.join('\n');
      dom['custom-input'].value = state.customText;
      scheduleCloudWordsSave(state.customText);
      generateCurrentView();
    });

    dom['load-spelling-btn'].addEventListener('click', () => {
      state.customText = SAMPLE_SPELLING.join('\n');
      dom['custom-input'].value = state.customText;
      scheduleCloudWordsSave(state.customText);
      generateCurrentView();
    });

    dom['clear-custom-btn'].addEventListener('click', () => {
      state.customText = '';
      dom['custom-input'].value = '';
      scheduleSave(true);
      scheduleCloudWordsSave('');
      dom['custom-input'].focus();
    });

    // Group Controls
    const updateGroupCount = (val) => {
      state.groupCount = clamp(parseInt(val, 10) || 1, 1, 12);
      dom['group-count'].value = state.groupCount;
      remixGroupsFromCurrentItems();
    };
    dom['group-minus-btn'].addEventListener('click', () => updateGroupCount(state.groupCount - 1));
    dom['group-plus-btn'].addEventListener('click', () => updateGroupCount(state.groupCount + 1));
    dom['group-count'].addEventListener('change', (e) => updateGroupCount(e.target.value));

    document.querySelectorAll('.group-mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.groupMode = btn.dataset.groupMode;
        syncControlsUI();
        remixGroupsFromCurrentItems();
      });
    });

    document.querySelectorAll('.group-format-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.groupFormat = btn.dataset.groupFormat;
        syncControlsUI();
        renderGroups();
        scheduleSave(true);
        sfx.click();
      });
    });

    // Count Slider & Quick Pills
    dom['item-count'].addEventListener('input', (e) => {
      state.count = Number(e.target.value);
      dom['count-badge'].textContent = `${state.count} items`;
    });
    dom['item-count'].addEventListener('change', generateCurrentView);

    document.querySelectorAll('.quick-count-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.count = Number(btn.dataset.quickCount);
        syncControlsUI();
        generateCurrentView();
      });
    });

    // Format, Columns & Size
    dom['prefix-style'].addEventListener('change', (e) => {
      state.prefixStyle = e.target.value;
      scheduleSave(true);
      renderList();
      sfx.click();
    });

    dom['col-layout'].addEventListener('change', (e) => {
      state.columns = Number(e.target.value);
      scheduleSave(true);
      renderList();
      sfx.click();
    });

    document.querySelectorAll('.size-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.textSize = btn.dataset.size;
        scheduleSave(true);
        syncControlsUI();
        renderActiveView();
        sfx.click();
      });
    });

    // Primary CTA
    dom['generate-btn'].addEventListener('click', generateCurrentView);

    // Board Toolbar
    dom['spotlight-btn'].addEventListener('click', pickRandomSpotlight);

    dom['hide-toggle-btn'].addEventListener('click', () => {
      state.hideAll = !state.hideAll;
      state.items.forEach((it) => { it.revealed = !state.hideAll; });
      scheduleSave(true);
      syncControlsUI();
      renderList();
      sfx.click();
    });

    dom['shuffle-btn'].addEventListener('click', () => {
      cancelSpotlight();
      spotlightIndex = -1;
      state.items = shuffleArray(state.items);
      scheduleSave(true);
      renderList();
      sfx.pop();
    });

    dom['sort-btn'].addEventListener('click', () => {
      cancelSpotlight();
      spotlightIndex = -1;
      state.items.sort((a, b) => a.text.localeCompare(b.text, undefined, { numeric: true, sensitivity: 'base' }));
      scheduleSave(true);
      renderList();
      sfx.click();
    });

    dom['reset-checks-btn'].addEventListener('click', () => {
      cancelSpotlight();
      spotlightIndex = -1;
      state.items.forEach((it) => { it.checked = false; });
      scheduleSave(true);
      renderList();
      sfx.click();
    });

    dom['copy-btn'].addEventListener('click', copyBoardList);

    // Groups Toolbar
    dom['pick-group-btn'].addEventListener('click', pickRandomGroup);
    dom['remix-groups-btn'].addEventListener('click', remixGroupsFromCurrentItems);
    dom['copy-groups-btn'].addEventListener('click', copyAllGroups);

    // Delegated click: Board items
    dom['list-container'].addEventListener('click', (e) => {
      const removeBtn = e.target.closest('[data-remove]');
      if (removeBtn) {
        const idx = Number(removeBtn.dataset.remove);
        state.items.splice(idx, 1);
        if (spotlightIndex === idx) spotlightIndex = -1;
        scheduleSave(true);
        renderList();
        sfx.click();
        return;
      }

      const itemEl = e.target.closest('.list-item');
      if (!itemEl) return;
      const item = state.items[Number(itemEl.dataset.index)];
      if (!item) return;

      if (!item.revealed) {
        item.revealed = true;
        sfx.pop();
      } else {
        item.checked = !item.checked;
        sfx.check();
      }
      scheduleSave(true);
      renderList();
    });

    // Delegated click: Reshuffle individual group
    dom['groups-grid'].addEventListener('click', (e) => {
      const btn = e.target.closest('[data-reshuffle-group]');
      if (!btn) return;
      const gIdx = Number(btn.dataset.reshuffleGroup);
      if (!state.groups[gIdx]) return;
      state.groups[gIdx] = shuffleArray(state.groups[gIdx]);
      scheduleSave(true);
      renderGroups();
      sfx.pop();
    });

    // Quick-Add Form
    dom['quick-add-form'].addEventListener('submit', (e) => {
      e.preventDefault();
      const val = dom['quick-add-input'].value.trim();
      if (!val) return;
      state.items.push(makeItem(val));
      dom['quick-add-input'].value = '';
      if (state.viewMode === 'groups') {
        state.groups = buildGroupsFromWords(state.items.map((it) => it.text));
      }
      scheduleSave(true);
      renderActiveView();
      sfx.pop();
    });
  }

  // --- Shared KlassKitSets Library (preserves instant-list keys for compatibility) ---
  function initSetsLibrary() {
    if (!window.KlassKitSets || typeof window.KlassKitSets.create !== 'function') return;
    setsLib = window.KlassKitSets.create({
      id: 'instant-list-sets',
      appId: 'instant-list',
      title: 'Saved Lists',
      accentColor: 'orange',
      unitLabel: 'list',
      unitLabelPlural: 'lists',
      untitledLabel: 'Untitled List',
      unsavedSessionLabel: 'Unsaved custom list',
      mountBar: '#sets-library-slot',
      barVariant: 'compact',
      enableCtrlS: true,
      storageKey: 'klasskit_instant_list_ws_v1',
      libraryKey: 'klasskit_instant_list_sets_v1',
      metaKey: 'klasskit_instant_list_meta_v1',
      cloudToolKey: 'instant-list',
      useToolSetsTable: true,
      onToast: (msg) => toast(msg, 'info'),
      getWorkspace: () => ({
        title: state.listTitle || 'Custom Word List',
        customText: state.customText || '',
        items: Array.isArray(state.items) ? state.items : [],
        prefixStyle: state.prefixStyle,
        columns: state.columns,
        textSize: state.textSize,
        hideAll: !!state.hideAll
      }),
      applyWorkspace: (data) => {
        if (!data) return;
        state.activeTab = 'custom';
        if (typeof data.title === 'string' && data.title.trim()) {
          state.customTitle = data.title.trim();
          state.listTitle = data.title.trim();
        }
        if (typeof data.customText === 'string') {
          state.customText = data.customText;
        } else if (Array.isArray(data.items)) {
          state.customText = data.items.map((it) => (typeof it === 'string' ? it : it.text)).filter(Boolean).join('\n');
        }
        if (data.prefixStyle) state.prefixStyle = data.prefixStyle;
        if (data.columns) state.columns = Number(data.columns) || 2;
        if (data.textSize) state.textSize = data.textSize;
        if (typeof data.hideAll === 'boolean') state.hideAll = data.hideAll;
        if (Array.isArray(data.items) && data.items.length > 0) {
          state.items = data.items.map((it) => (typeof it === 'string' ? makeItem(it) : { ...makeItem(it.text || ''), ...it }));
        } else {
          state.items = parseListText(state.customText).map(makeItem);
        }
        if (state.viewMode === 'groups') {
          state.groups = buildGroupsFromWords(state.items.map((it) => it.text));
        }
        scheduleSave(true);
        syncControlsUI();
        renderActiveView();
      },
      createBlankWorkspace: () => {
        state.activeTab = 'custom';
        state.customTitle = 'Untitled List';
        state.listTitle = 'Untitled List';
        state.customText = '';
        state.items = [];
        state.groups = [];
        scheduleSave(true);
        syncControlsUI();
        renderActiveView();
      },
      isWorkspacePristine: (ws) => !(ws?.customText || '').trim() && !(ws?.items?.length),
      serializeSet: (ws) => ({
        title: ws.title || 'Custom Word List',
        customText: ws.customText || '',
        items: Array.isArray(ws.items) ? ws.items : [],
        prefixStyle: ws.prefixStyle || 'number',
        columns: ws.columns || 2,
        textSize: ws.textSize || 'md',
        hideAll: !!ws.hideAll
      }),
      deserializeSet: (rec) => ({
        title: rec?.title || rec?.name || 'Custom Word List',
        customText: typeof rec?.customText === 'string'
          ? rec.customText
          : (Array.isArray(rec?.items) ? rec.items.map((it) => (typeof it === 'string' ? it : it.text)).filter(Boolean).join('\n') : ''),
        items: Array.isArray(rec?.items) ? rec.items : [],
        prefixStyle: rec?.prefixStyle || 'number',
        columns: rec?.columns || 2,
        textSize: rec?.textSize || 'md',
        hideAll: !!rec?.hideAll
      }),
      getSetMeta: (s) => {
        const count = Array.isArray(s?.items) && s.items.length
          ? s.items.length
          : parseListText(s?.customText).length;
        return `${count} ${count === 1 ? 'item' : 'items'}`;
      }
    });

    setsLib.initLocal();
    if (typeof setsLib.syncFromCloud === 'function') {
      setsLib.syncFromCloud().catch(() => {});
    }
  }

  function consumeCrossAppHandoff() {
    try {
      const raw = localStorage.getItem(HANDOFF_STORAGE_KEY);
      if (!raw) return false;
      const payload = JSON.parse(raw);
      localStorage.removeItem(HANDOFF_STORAGE_KEY);
      if (!payload || typeof payload.text !== 'string' || !payload.text.trim()) return false;

      if (setsLib && typeof setsLib.detachActiveSet === 'function') {
        setsLib.detachActiveSet();
      }
      state.viewMode = 'board';
      state.activeTab = 'custom';
      state.customText = payload.text.trim();
      state.customTitle = (payload.title && payload.title.trim()) || 'From Text Workshop';
      syncControlsUI();
      generateCurrentView();
      toast(`Imported ${state.items.length} items from ${payload.source === 'text-workshop' ? 'Text Workshop' : 'workshop'}!`, 'success');
      return true;
    } catch (e) {
      console.warn('Could not consume cross-app handoff:', e);
      return false;
    }
  }

  // --- Boot ---
  async function boot() {
    if (typeof requireAuth === 'function') {
      await requireAuth();
    }
    cacheDom();
    applyThemeAndMode();
    initSetsLibrary();
    syncControlsUI();
    bindEvents();

    const imported = consumeCrossAppHandoff();
    if (!imported) {
      if (!state.items.length && !state.groups.length) {
        generateCurrentView();
      } else {
        renderActiveView();
      }
    }

    // Load legacy cloud words only if user has no local custom list yet
    if (typeof loadProgress === 'function' && !localStorage.getItem(STORAGE_KEY) && !localStorage.getItem(LEGACY_WORDS_KEY)) {
      loadProgress('randomizer_words_data')
        .then((data) => {
          if (data && data.words && !imported) {
            state.customText = data.words;
            if (dom['custom-input']) dom['custom-input'].value = data.words;
          }
        })
        .catch(() => {});
    }

    refreshIcons();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
