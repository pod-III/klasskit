/* ============================================================================
   LESSON PLANNER PRO — Constants, Samples & Normalization
   ============================================================================ */
(function (global) {
  'use strict';

  var BLOOMS = [
    {
      level: 1,
      name: 'Remember',
      color: 'lp-solid-blue',
      desc: 'Recall facts, vocabulary, and basic concepts',
      verbs: ['identify', 'list', 'name', 'match', 'recall', 'label', 'define'],
      exampleGoal: '8 target vocabulary words from flashcards accurately'
    },
    {
      level: 2,
      name: 'Understand',
      color: 'lp-solid-green',
      desc: 'Explain ideas or concepts in own words',
      verbs: ['describe', 'explain', 'summarize', 'classify', 'paraphrase', 'illustrate'],
      exampleGoal: 'daily routines in 3-4 simple sentences with a partner'
    },
    {
      level: 3,
      name: 'Apply',
      color: 'lp-solid-green',
      desc: 'Use target language in new situations',
      verbs: ['use', 'role-play', 'demonstrate', 'construct', 'complete', 'solve', 'ask and answer'],
      exampleGoal: "'going to' and 'that' to talk about future plans at a job fair"
    },
    {
      level: 4,
      name: 'Analyze',
      color: 'lp-solid-orange',
      desc: 'Compare, categorize, or examine patterns',
      verbs: ['compare', 'contrast', 'categorize', 'differentiate', 'examine', 'organize'],
      exampleGoal: 'past simple and present perfect sentences from a short story'
    },
    {
      level: 5,
      name: 'Evaluate',
      color: 'lp-solid-orange',
      desc: 'Justify opinions, debate, or critique',
      verbs: ['justify', 'defend', 'critique', 'recommend', 'debate', 'assess'],
      exampleGoal: 'two neighborhood travel plans using polite opinion phrases'
    },
    {
      level: 6,
      name: 'Create',
      color: 'lp-solid-pink',
      desc: 'Design, present, or produce original work',
      verbs: ['design', 'make', 'present', 'create', 'compose', 'develop', 'plan'],
      exampleGoal: 'an original 4-shop town map and present a guided tour'
    }
  ];

  var VAGUE_VERBS = ['know', 'understand', 'learn', 'appreciate', 'be aware of', 'familiar with'];

  var STAGE_TYPES = [
    'Opening Routine',
    'Warmer',
    'Lead-in',
    'Language Presentation',
    'Controlled Practice',
    'Freer Practice',
    'Pre-Task',
    'Task',
    'Post-Task',
    'Consolidation',
    'Feedback / Error Correction',
    'Closing Routine',
    'Custom'
  ];

  var STAGE_CATEGORY_COLORS = {
    'Opening Routine': 'blue',
    'Warmer': 'orange',
    'Lead-in': 'orange',
    'Language Presentation': 'pink',
    'Controlled Practice': 'green',
    'Freer Practice': 'green',
    'Pre-Task': 'orange',
    'Task': 'green',
    'Post-Task': 'blue',
    'Consolidation': 'blue',
    'Feedback / Error Correction': 'pink',
    'Closing Routine': 'pink',
    'Custom': 'blue'
  };

  var STAGE_TIPS = {
    'Opening Routine': '5 mins. Attendance, classroom rules drilling, homework/app check. Builds predictability and calm focus.',
    'Warmer': '5 mins. High-energy game to wake students up and recycle prior lesson vocabulary.',
    'Lead-in': "5-7 mins. Activate schemata and introduce today's topic using personal questions or visuals.",
    'Language Presentation': '5-12 mins. Explicitly model target grammar/vocab, check meaning (CCQs), and drill pronunciation.',
    'Controlled Practice': '5-10 mins. Accuracy-focused drills, textbook exercises, or gap-fills with clear right/wrong answers.',
    'Freer Practice': '10-15 mins. Fluency-focused speaking/writing where students personalize the target language.',
    'Pre-Task': '5-10 mins. Set up the main task, show a clear model/example, and pre-teach needed vocabulary.',
    'Task': '15-35 mins. Core student-centered communicative or project task in pairs/groups (high STT!).',
    'Post-Task': '10-15 mins. Students present their work, share findings, and receive language feedback.',
    'Consolidation': '5-10 mins. Verify the SWBAT aim with a quick game, unscramble, or exit ticket.',
    'Feedback / Error Correction': '5 mins. Highlight great language use and gently correct common class errors on the board.',
    'Closing Routine': '5 mins. Homework reminder, stickers/points, tidy up, and calm line-up.',
    'Custom': 'Flexible stage tailored to your specific classroom need.'
  };

  var INTERACTION_PATTERNS = ['T-C', 'T-S', 'S-S', 'Individual', 'S-C'];

  var CEFR_LEVELS = ['Pre-A1', 'A1', 'A2', 'B1', 'B2', 'C1'];

  var AGE_GROUPS = [
    'Young Learners (5-10)',
    'Pre-Teens (11-13)',
    'Teens (14-17)',
    'Adults (18+)'
  ];

  var CLOSURE_PRESETS = {
    'unscramble': {
      type: 'Consolidation',
      timing: 8,
      interactions: ['S-S'],
      procedure: "Unscramble Game: Write 5 scrambled sentences using today's target language on the [whiteboard]. Pairs race to unscramble and read aloud."
    },
    'exit-ticket': {
      type: 'Consolidation',
      timing: 5,
      interactions: ['Individual'],
      procedure: "Exit Ticket: Each student writes 1 sentence using today's grammar/vocab on an [exit ticket] and hands it to the teacher at the door."
    },
    'pair-recap': {
      type: 'Consolidation',
      timing: 5,
      interactions: ['S-S'],
      procedure: "60-Second Pair Recap: Partner A explains today's main rule; Partner B gives 2 real examples using today's vocabulary."
    },
    'closing-routine': {
      type: 'Closing Routine',
      timing: 5,
      interactions: ['T-C'],
      procedure: 'Closing Routine: Review homework, award [stickers] for participation, tidy desks, and line up calmly.'
    }
  };

  var METHODOLOGIES = {
    'ESA': {
      desc: 'Engage -> Study -> Activate. Balanced ESL classes: hook interest, study target language, then activate in communicative tasks.',
      starter: [
        { type: 'Warmer', timing: 5, interactions: ['S-S'], procedure: 'Quick energizer game recycling vocabulary from the previous lesson.' },
        { type: 'Lead-in', timing: 7, interactions: ['T-S', 'S-S'], procedure: "Ask 2-3 personal questions to introduce today's topic." },
        { type: 'Language Presentation', timing: 10, interactions: ['T-S'], procedure: 'Present target grammar/vocabulary on [slides] and check understanding with CCQs.' },
        { type: 'Controlled Practice', timing: 10, interactions: ['Individual'], procedure: 'Students complete accuracy practice on [worksheet].' },
        { type: 'Task', timing: 20, interactions: ['S-S'], procedure: 'Pairs complete a communicative activity using target language.' },
        { type: 'Post-Task', timing: 15, interactions: ['S-C'], procedure: 'Students share or present their results to the class.' },
        { type: 'Consolidation', timing: 8, interactions: ['S-S'], procedure: 'Quick review game to verify the lesson aim.' },
        { type: 'Closing Routine', timing: 5, interactions: ['T-C'], procedure: 'Homework reminder, [stickers], and line-up.' }
      ]
    },
    'PPP': {
      desc: 'Presentation -> Practice -> Production. Structured scaffolding from teacher modeling to controlled drills to freer speaking.',
      starter: [
        { type: 'Warmer', timing: 5, interactions: ['S-S'], procedure: 'Review prior vocabulary with a fast game.' },
        { type: 'Lead-in', timing: 5, interactions: ['T-S'], procedure: 'Introduce the context with pictures on the [whiteboard].' },
        { type: 'Language Presentation', timing: 12, interactions: ['T-C', 'T-S'], procedure: 'Model target structure, ask CCQs, and drill pronunciation.' },
        { type: 'Controlled Practice', timing: 15, interactions: ['Individual', 'S-S'], procedure: 'Complete structured [worksheet] exercises and check in pairs.' },
        { type: 'Freer Practice', timing: 25, interactions: ['S-S'], procedure: 'Role-play or discussion using the target language freely.' },
        { type: 'Feedback / Error Correction', timing: 8, interactions: ['T-C'], procedure: 'Praise strong language and correct 3 common errors on the board.' },
        { type: 'Consolidation', timing: 5, interactions: ['S-S'], procedure: 'Exit ticket or quick recap.' },
        { type: 'Closing Routine', timing: 5, interactions: ['T-C'], procedure: 'Wrap up and dismiss.' }
      ]
    },
    'TBL': {
      desc: 'Task-Based Learning: Pre-Task -> Task -> Post-Task. Students acquire language naturally while completing a meaningful real-world task.',
      starter: [
        { type: 'Opening Routine', timing: 5, interactions: ['T-C'], procedure: 'Attendance, rules, and homework check.' },
        { type: 'Warmer', timing: 5, interactions: ['S-S'], procedure: 'Quick game to activate energy and prior words.' },
        { type: 'Pre-Task', timing: 10, interactions: ['T-S'], procedure: 'Introduce the project/task, check ICQs, and show a clear finished model.' },
        { type: 'Task', timing: 35, interactions: ['S-S'], procedure: 'Students collaborate to complete the main task/project.' },
        { type: 'Post-Task', timing: 15, interactions: ['S-C'], procedure: 'Students present their work and give peer feedback.' },
        { type: 'Feedback / Error Correction', timing: 5, interactions: ['T-C'], procedure: 'Review key language used during the task.' },
        { type: 'Closing Routine', timing: 5, interactions: ['T-C'], procedure: 'Tidy up, [stickers], and line-up.' }
      ]
    },
    'TPR': {
      desc: 'Total Physical Response: Ideal for young learners. Pairs physical movement, games, and hands-on craft tasks with target language.',
      starter: [
        { type: 'Opening Routine', timing: 5, interactions: ['T-C'], procedure: 'Attendance, rules drilling, and homework check.' },
        { type: 'Warmer', timing: 5, interactions: ['T-S'], procedure: 'Physical game (e.g., Hot Potato with a [ball]).' },
        { type: 'Lead-in', timing: 5, interactions: ['T-S'], procedure: "Act out and elicit today's topic vocabulary." },
        { type: 'Pre-Task', timing: 10, interactions: ['T-C', 'T-S'], procedure: 'Demonstrate the game or craft step-by-step and check ICQs.' },
        { type: 'Task', timing: 35, interactions: ['S-S'], procedure: 'Hands-on activity/game practicing target structures.' },
        { type: 'Consolidation', timing: 15, interactions: ['S-S'], procedure: 'Show & tell or action review game.' },
        { type: 'Closing Routine', timing: 5, interactions: ['T-C'], procedure: 'Line up and [stickers].' }
      ]
    },
    'TTT': {
      desc: 'Test -> Teach -> Test. Diagnose what students already know first, teach only the gaps, then re-test to prove improvement.',
      starter: [
        { type: 'Warmer', timing: 5, interactions: ['S-S'], procedure: 'Quick icebreaker.' },
        { type: 'Task', timing: 15, interactions: ['S-S'], procedure: 'Diagnostic Test 1: Students attempt a speaking/writing task while teacher notes gaps.' },
        { type: 'Language Presentation', timing: 15, interactions: ['T-S'], procedure: 'Teach: Address the specific language gaps observed and check CCQs.' },
        { type: 'Controlled Practice', timing: 15, interactions: ['Individual'], procedure: 'Targeted practice on the tricky structures.' },
        { type: 'Freer Practice', timing: 20, interactions: ['S-S'], procedure: 'Test 2: Repeat a similar task with new partners to show mastery.' },
        { type: 'Consolidation', timing: 10, interactions: ['T-C'], procedure: 'Reflect on improvements and wrap up.' }
      ]
    },
    'Guided Discovery': {
      desc: 'Students analyze language examples first to deduce grammar rules themselves before structured and freer practice.',
      starter: [
        { type: 'Warmer', timing: 5, interactions: ['S-S'], procedure: 'Activate prior knowledge.' },
        { type: 'Lead-in', timing: 7, interactions: ['T-S'], procedure: 'Introduce a short text or dialogue.' },
        { type: 'Pre-Task', timing: 13, interactions: ['S-S'], procedure: 'Guided Discovery: Pairs examine examples and deduce the grammar rule.' },
        { type: 'Language Presentation', timing: 10, interactions: ['T-S'], procedure: 'Confirm the rule together and check CCQs.' },
        { type: 'Controlled Practice', timing: 15, interactions: ['Individual'], procedure: 'Accuracy exercises.' },
        { type: 'Freer Practice', timing: 20, interactions: ['S-S'], procedure: 'Communicative speaking task.' },
        { type: 'Consolidation', timing: 10, interactions: ['S-S'], procedure: 'Final check and closing.' }
      ]
    }
  };

  var CCQ_STARTERS = [
    {
      label: 'Concept Check',
      text: "Is '...' past, present, or future? (Future)"
    },
    {
      label: 'Instruction Check',
      text: 'Are you working alone or in pairs? (In pairs) | How many minutes do you have? (5 mins)'
    },
    {
      label: 'Meaning Check',
      text: "Can you buy ___ at a ___? (Yes/No)"
    }
  ];

  var SEED_LESSONS = [
    {
      id: 'seed-prev-job',
      isSeed: true,
      title: "Lesson 1: Job Vocabulary & 'Going To' Intro",
      teacher: 'Robby & Ref',
      pa: 'Dimas',
      classCode: 'TB3-038',
      classroom: 'Lemon',
      cefr: 'A2',
      ageGroup: 'Pre-Teens (11-13)',
      numStudents: 12,
      date: '2026-11-17',
      lessonNo: 'Lesson 1',
      methodology: 'PPP',
      aim: { starter: 'SWBAT', bloomLevel: 2, verb: 'describe', goal: 'different jobs and form basic future plans with going to', secondary: '' },
      tl: { vocab: 'jobs, astronaut, YouTuber, doctor, teacher, chef', grammar: 'going to (future plans)', speaking: 'describing jobs' },
      challenges: 'SS confuse present continuous with going to -> Use future timeline visuals.',
      ccqs: "Is 'going to' about yesterday, now, or future? (Future) | Have you already decided? (Yes)",
      extraMaterials: ['Job flashcards'],
      startTime: '18:00',
      minutesRequired: 80,
      stages: [
        { id: 's1', timing: 10, type: 'Warmer', interactions: ['S-S'], procedure: 'Mime different jobs in pairs.', materials: [], showcase: false },
        { id: 's2', timing: 20, type: 'Language Presentation', interactions: ['T-S'], procedure: 'Introduce job vocabulary and going to on [slides].', materials: ['Slides'], showcase: false },
        { id: 's3', timing: 35, type: 'Controlled Practice', interactions: ['Individual', 'S-S'], procedure: 'Practice sentences on [worksheet].', materials: ['Worksheet'], showcase: false },
        { id: 's4', timing: 15, type: 'Consolidation', interactions: ['S-S'], procedure: 'Quick job guessing game.', materials: [], showcase: false }
      ]
    },
    {
      id: 'seed-prev-shops',
      isSeed: true,
      title: "Lesson 1: Town Shops & 'Can you buy...?'",
      teacher: 'Fahrul',
      pa: 'Tiffany',
      classCode: 'HF2A-002',
      classroom: 'Noodle',
      cefr: 'A1',
      ageGroup: 'Young Learners (5-10)',
      numStudents: 9,
      date: '2026-11-22',
      lessonNo: 'Lesson 1',
      methodology: 'TPR',
      aim: { starter: 'Students will be able to', bloomLevel: 3, verb: 'ask and answer', goal: 'questions about town shops using Can you buy...?', secondary: '' },
      tl: { vocab: 'art shop, bakery, bookshop, clothes shop, market, supermarket, toy shop', grammar: 'Can you buy a T-shirt in a clothes shop?', speaking: 'shop Q&A' },
      challenges: 'Pronouncing supermarket and clothes shop -> Choral & back-chaining drill.',
      ccqs: "Do you buy bread in a bookshop? (No) | Can you buy milk in a supermarket? (Yes)",
      extraMaterials: ['Shop flashcards'],
      startTime: '16:30',
      minutesRequired: 80,
      stages: [
        { id: 'p1', timing: 5, type: 'Opening Routine', interactions: ['T-C'], procedure: 'Attendance and rules.', materials: [], showcase: false },
        { id: 'p2', timing: 15, type: 'Language Presentation', interactions: ['T-S'], procedure: 'Introduce shop names with [flashcards].', materials: ['Flashcards'], showcase: false },
        { id: 'p3', timing: 45, type: 'Controlled Practice', interactions: ['S-S'], procedure: 'Board game practicing Can you buy...?', materials: [], showcase: false },
        { id: 'p4', timing: 15, type: 'Closing Routine', interactions: ['T-C'], procedure: 'Review and [stickers].', materials: [], showcase: false }
      ]
    }
  ];

  var SAMPLES = {
    'sample-job-fair': {
      id: null,
      title: 'Job Fair Speaking & Future Plans',
      teacher: 'Robby & Ref',
      pa: 'Dimas',
      classCode: 'TB3-038',
      classroom: 'Lemon',
      cefr: 'A2',
      ageGroup: 'Pre-Teens (11-13)',
      numStudents: 12,
      date: '2026-11-19',
      lessonNo: 'Lesson 2',
      methodology: 'ESA',
      prevMode: 'saved',
      prevId: 'seed-prev-job',
      customPrev: { title: '', bloomLevel: 1, targetLanguage: '' },
      aim: {
        starter: 'SWBAT',
        bloomLevel: 3,
        verb: 'use',
        goal: "'that' and 'going to' to talk about jobs at a job fair",
        secondary: 'Build speaking fluency during 60-second partner pitches'
      },
      tl: { vocab: 'jobs, astronaut, YouTuber, job fair', grammar: 'going to, that', speaking: 'job fair presentation' },
      challenges: 'Some students may be shy presenting in front of the class -> Allow pair rehearsals during Task first.',
      ccqs: "Are we writing only a list or a full pitch? (Full pitch) | How many partners do you interview? (At least 2)",
      extraMaterials: ['jobs fair handout'],
      startTime: '18:00',
      minutesRequired: 80,
      stages: [
        { id: 'jf1', timing: 5, type: 'Warmer', interactions: ['S-S'], procedure: 'Play 30 Seconds with the students. Write one word on the [whiteboard] and have one student guess as others explain: skateboarding, funny, christmas, homework, airport, YouTuber, astronaut, halloween, noodles, Australia.', materials: [], showcase: false },
        { id: 'jf2', timing: 7, type: 'Lead-in', interactions: ['S-S'], procedure: "SS answer in pairs: What's the best job in the world and why? What's the worst job? What job do they want to do when they grow up?", materials: [], showcase: false },
        { id: 'jf3', timing: 5, type: 'Language Presentation', interactions: ['T-S'], procedure: "Review UP6. SS answer the 'going to' challenge [slides] shown on the screen.", materials: [], showcase: false },
        { id: 'jf4', timing: 5, type: 'Controlled Practice', interactions: ['T-S'], procedure: 'SS complete section B, pg. 93 of [Student Book].', materials: [], showcase: false },
        { id: 'jf5', timing: 5, type: 'Controlled Practice', interactions: ['Individual'], procedure: 'SS complete UP10 independently.', materials: [], showcase: false },
        { id: 'jf6', timing: 8, type: 'Pre-Task', interactions: ['S-S'], procedure: 'SS work in pairs and read the job fair dialogue on pg. 92.', materials: [], showcase: false },
        { id: 'jf7', timing: 20, type: 'Task', interactions: ['S-S'], procedure: 'SS work in pairs to complete the [Out of Office handout] and prepare their job fair pitch.', materials: [], showcase: true },
        { id: 'jf8', timing: 15, type: 'Post-Task', interactions: ['S-C'], procedure: 'SS each present the job they do in front of the class.', materials: [], showcase: true },
        { id: 'jf9', timing: 10, type: 'Consolidation', interactions: ['S-S'], procedure: 'SS play the unscramble game to review going to and job vocabulary.', materials: [], showcase: false }
      ]
    },
    'sample-shopping-mall': {
      id: null,
      title: 'Make Your Own Shopping Mall Project',
      teacher: 'Fahrul',
      pa: 'Tiffany',
      classCode: 'HF2A-002',
      classroom: 'Noodle',
      cefr: 'A1',
      ageGroup: 'Young Learners (5-10)',
      numStudents: 9,
      date: '2026-11-24',
      lessonNo: 'Lesson 2',
      methodology: 'TPR',
      prevMode: 'saved',
      prevId: 'seed-prev-shops',
      customPrev: { title: '', bloomLevel: 1, targetLanguage: '' },
      aim: {
        starter: 'Students will be able to',
        bloomLevel: 6,
        verb: 'make',
        goal: 'their own 4-shop mall/shopping center and ask/answer using shop vocabulary',
        secondary: 'Practice polite shopping Q&A during gallery walk'
      },
      tl: {
        vocab: 'art shop, bakery, bookshop, clothes shop, market, shopping centre, sports shop, supermarket, toy shop',
        grammar: "Can you buy a T-shirt in a clothes shop? Pronoun 'one', indefinite/definite articles",
        speaking: 'dream shopping list & mall tour'
      },
      challenges: 'Cutting and gluing origami may take longer for younger learners -> Pre-fold one example and circulate actively.',
      ccqs: 'How many shops are in your mall? (4) | Do you cut before you draw, or draw first? (Draw first)',
      extraMaterials: ['shopping origami', 'snake and ladder (review)', 'Glue', 'scissors'],
      startTime: '16:30',
      minutesRequired: 80,
      stages: [
        { id: 'sm1', timing: 5, type: 'Opening Routine', interactions: ['T-C'], procedure: 'Attendance in the middle; Rules Drilling; Checking Homework; Checking the High Flyers App.', materials: [], showcase: false },
        { id: 'sm2', timing: 5, type: 'Warmer', interactions: ['T-S'], procedure: 'SS play hot potato with a [ball] naming shops from last class.', materials: [], showcase: false },
        { id: 'sm3', timing: 5, type: 'Lead-in', interactions: ['T-S'], procedure: 'SS talk about their dream shopping list and which shops they visit.', materials: [], showcase: false },
        { id: 'sm4', timing: 5, type: 'Pre-Task', interactions: ['T-C', 'T-S'], procedure: 'Show the [snake and ladder game] and showcase an example of how to answer the card.', materials: [], showcase: false },
        { id: 'sm5', timing: 15, type: 'Task', interactions: ['S-S'], procedure: 'SS play snakes and ladders in groups to review target structure and shop vocabulary.', materials: [], showcase: true },
        { id: 'sm6', timing: 5, type: 'Pre-Task', interactions: ['T-S'], procedure: 'Explain the project: show that they will be making 4 shops of their own Mall.', materials: [], showcase: false },
        { id: 'sm7', timing: 35, type: 'Task', interactions: ['S-S'], procedure: 'SS draw their own shopfronts, then cut and glue the [shopping origami] using [glue] and [scissors].', materials: [], showcase: true },
        { id: 'sm8', timing: 5, type: 'Closing Routine', interactions: ['T-C'], procedure: 'Closing Routine: Tidy up, Line Up, and [stickers].', materials: [], showcase: false }
      ]
    }
  };

  function uid() {
    return 'st-' + Math.random().toString(36).slice(2, 9);
  }

  function esc(s) {
    if (s === null || s === undefined) return '';
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function createBlankPlan() {
    return {
      id: null,
      title: '',
      teacher: '',
      pa: '',
      classCode: '',
      classroom: '',
      cefr: 'A2',
      ageGroup: 'Pre-Teens (11-13)',
      numStudents: '',
      date: new Date().toISOString().slice(0, 10),
      lessonNo: '',
      methodology: 'ESA',
      prevMode: 'none',
      prevId: '',
      customPrev: { title: '', bloomLevel: 1, targetLanguage: '' },
      aim: { starter: 'SWBAT', bloomLevel: null, verb: '', goal: '', secondary: '' },
      tl: { vocab: '', grammar: '', speaking: '' },
      challenges: '',
      ccqs: '',
      reflection: { wentWell: '', nextClassNotes: '' },
      checkedMaterials: [],
      extraMaterials: [],
      startTime: '18:00',
      minutesRequired: 80,
      updatedAt: new Date().toISOString(),
      stages: [
        { id: uid(), timing: 5, type: 'Warmer', interactions: ['S-S'], procedure: '', stageAim: '', materials: [], showcase: false, collapsed: false },
        { id: uid(), timing: 10, type: 'Language Presentation', interactions: ['T-S'], procedure: '', stageAim: '', materials: [], showcase: false, collapsed: false },
        { id: uid(), timing: 15, type: 'Task', interactions: ['S-S'], procedure: '', stageAim: '', materials: [], showcase: false, collapsed: false },
        { id: uid(), timing: 5, type: 'Closing Routine', interactions: ['T-C'], procedure: '', stageAim: '', materials: [], showcase: false, collapsed: false }
      ]
    };
  }

  function normalizePlan(raw) {
    var blank = createBlankPlan();
    var src = (raw && typeof raw === 'object') ? raw : {};
    var normalized = {
      id: src.id || null,
      title: typeof src.title === 'string' ? src.title : blank.title,
      teacher: typeof src.teacher === 'string' ? src.teacher : blank.teacher,
      pa: typeof src.pa === 'string' ? src.pa : blank.pa,
      classCode: typeof src.classCode === 'string' ? src.classCode : blank.classCode,
      classroom: typeof src.classroom === 'string' ? src.classroom : blank.classroom,
      cefr: CEFR_LEVELS.indexOf(src.cefr) >= 0 ? src.cefr : blank.cefr,
      ageGroup: AGE_GROUPS.indexOf(src.ageGroup) >= 0 ? src.ageGroup : blank.ageGroup,
      numStudents: src.numStudents !== undefined && src.numStudents !== null ? src.numStudents : blank.numStudents,
      date: typeof src.date === 'string' && src.date ? src.date : blank.date,
      lessonNo: typeof src.lessonNo === 'string' ? src.lessonNo : blank.lessonNo,
      methodology: typeof src.methodology === 'string' && METHODOLOGIES[src.methodology] ? src.methodology : blank.methodology,
      prevMode: (src.prevMode === 'saved' || src.prevMode === 'custom' || src.prevMode === 'none') ? src.prevMode : blank.prevMode,
      prevId: typeof src.prevId === 'string' ? src.prevId : blank.prevId,
      customPrev: {
        title: (src.customPrev && typeof src.customPrev.title === 'string') ? src.customPrev.title : '',
        bloomLevel: (src.customPrev && parseInt(src.customPrev.bloomLevel, 10)) || 1,
        targetLanguage: (src.customPrev && typeof src.customPrev.targetLanguage === 'string') ? src.customPrev.targetLanguage : ''
      },
      aim: {
        starter: (src.aim && typeof src.aim.starter === 'string') ? src.aim.starter : blank.aim.starter,
        bloomLevel: (src.aim && src.aim.bloomLevel) ? (parseInt(src.aim.bloomLevel, 10) || null) : null,
        verb: (src.aim && typeof src.aim.verb === 'string') ? src.aim.verb : '',
        goal: (src.aim && typeof src.aim.goal === 'string') ? src.aim.goal : '',
        secondary: (src.aim && typeof src.aim.secondary === 'string') ? src.aim.secondary : ''
      },
      tl: {
        vocab: (src.tl && typeof src.tl.vocab === 'string') ? src.tl.vocab : '',
        grammar: (src.tl && typeof src.tl.grammar === 'string') ? src.tl.grammar : '',
        speaking: (src.tl && typeof src.tl.speaking === 'string') ? src.tl.speaking : ''
      },
      challenges: typeof src.challenges === 'string' ? src.challenges : '',
      ccqs: typeof src.ccqs === 'string' ? src.ccqs : '',
      reflection: {
        wentWell: (src.reflection && typeof src.reflection.wentWell === 'string') ? src.reflection.wentWell : '',
        nextClassNotes: (src.reflection && typeof src.reflection.nextClassNotes === 'string') ? src.reflection.nextClassNotes : ''
      },
      checkedMaterials: Array.isArray(src.checkedMaterials) ? src.checkedMaterials.slice() : [],
      extraMaterials: Array.isArray(src.extraMaterials) ? src.extraMaterials.slice() : [],
      startTime: typeof src.startTime === 'string' && src.startTime ? src.startTime : blank.startTime,
      minutesRequired: Math.max(0, parseInt(src.minutesRequired, 10) || blank.minutesRequired),
      updatedAt: typeof src.updatedAt === 'string' && src.updatedAt ? src.updatedAt : new Date().toISOString(),
      stages: Array.isArray(src.stages)
        ? src.stages.map(function (s) {
            var item = s && typeof s === 'object' ? s : {};
            return {
              id: item.id ? String(item.id) : uid(),
              timing: Math.max(0, parseInt(item.timing, 10) || 0),
              type: STAGE_TYPES.indexOf(item.type) >= 0 ? item.type : 'Custom',
              interactions: Array.isArray(item.interactions) ? item.interactions.slice() : ['S-S'],
              procedure: typeof item.procedure === 'string' ? item.procedure : '',
              stageAim: typeof item.stageAim === 'string' ? item.stageAim : '',
              materials: Array.isArray(item.materials) ? item.materials.slice() : [],
              showcase: Boolean(item.showcase),
              collapsed: Boolean(item.collapsed)
            };
          })
        : blank.stages
    };
    if (src.isSeed === true) normalized.isSeed = true;
    return normalized;
  }

  global.LPData = {
    BLOOMS: BLOOMS,
    VAGUE_VERBS: VAGUE_VERBS,
    STAGE_TYPES: STAGE_TYPES,
    STAGE_CATEGORY_COLORS: STAGE_CATEGORY_COLORS,
    STAGE_TIPS: STAGE_TIPS,
    INTERACTION_PATTERNS: INTERACTION_PATTERNS,
    CEFR_LEVELS: CEFR_LEVELS,
    AGE_GROUPS: AGE_GROUPS,
    CLOSURE_PRESETS: CLOSURE_PRESETS,
    CCQ_STARTERS: CCQ_STARTERS,
    METHODOLOGIES: METHODOLOGIES,
    SEED_LESSONS: SEED_LESSONS,
    SAMPLES: SAMPLES,
    uid: uid,
    esc: esc,
    createBlankPlan: createBlankPlan,
    normalizePlan: normalizePlan
  };
})(typeof window !== 'undefined' ? window : globalThis);
