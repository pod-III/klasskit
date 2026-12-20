/* ============================================================================
   GRAMMAR DIVER — ADVANCED GRAMMAR TOPICS (A1–C1, 31 Topics / 5 Categories)
   Zero-build classic module exposing window.GrammarTopicsAdvanced
   ============================================================================ */
(function () {
    'use strict';

    const GROUPS = [
        {
            id: 'modals',
            color: 'blue',
            label: 'Modals & Semi-Modals',
            subtitle: 'Ability, rules, advice & certainty',
            icon: 'shield-check',
            keys: ['modals-ability', 'modals-permission-requests', 'modals-obligation', 'modals-prohibition-no-need', 'modals-advice', 'modals-deduction', 'modals-past']
        },
        {
            id: 'conditionals',
            color: 'pink',
            label: 'Conditionals & Wishes',
            subtitle: 'Real plans, unreal dreams & regrets',
            icon: 'git-branch',
            keys: ['cond-zero', 'cond-first', 'cond-second', 'cond-third', 'cond-mixed', 'cond-unless-wish']
        },
        {
            id: 'passive-causative',
            color: 'green',
            label: 'Passive & Causatives',
            subtitle: 'Focus on the action, not the doer',
            icon: 'repeat-2',
            keys: ['passive-basics', 'passive-tenses', 'passive-modals', 'passive-vs-active', 'causative-have-get']
        },
        {
            id: 'reported-speech',
            color: 'orange',
            label: 'Reported Speech',
            subtitle: 'Backshift, questions & commands',
            icon: 'message-square-quote',
            keys: ['reported-statements', 'reported-time-place', 'reported-questions', 'reported-commands']
        },
        {
            id: 'clauses-questions',
            color: 'blue',
            label: 'Verb Patterns, Clauses & Questions',
            subtitle: 'Gerunds, relative clauses, tags & linkers',
            icon: 'link-2',
            keys: [
                'gerunds-basics', 'infinitives-to', 'gerund-vs-infinitive', 'bare-infinitive',
                'rel-defining', 'rel-non-defining', 'question-forms', 'question-tags', 'discourse-linkers'
            ]
        }
    ];

    const TOPICS = {
        /* ==================== 7. MODALS & SEMI-MODALS ==================== */
        'modals-ability': {
            id: 'modals-ability',
            kind: 'grammar',
            catId: 'modals',
            cat: 'Modals & Semi-Modals',
            color: 'blue',
            cefr: 'A1',
            title: 'Ability (can / could / be able to)',
            summary: 'Use "can" for present ability, "could" for general past ability, and "be able to" for specific one-time past achievements or tenses where "can" cannot go.',
            keywords: ['can', 'could', 'be able to', 'managed to', 'ability'],
            signals: ['can swim', 'could read', 'was able to', 'will be able to'],
            table: {
                headers: ['Time / Meaning', 'Form', 'Example'],
                rows: [
                    ['Present ability', '`can / can\'t + V1`', 'She **can speak** three languages.'],
                    ['General past skill', '`could / couldn\'t + V1`', 'I **could ride** a bike at age five.'],
                    ['One-time past success', '`was/were able to + V1`', 'We **were able to catch** the last bus.'],
                    ['Future / Perfect', '`will / have been able to`', 'Soon you **will be able to** drive.']
                ]
            },
            examples: [
                { text: 'He **couldn\'t** solve problem 5 at first, but finally he **was able to** finish it.', note: 'Negative past uses "couldn\'t"; specific positive win uses "was able to"' }
            ],
            usage: [
                { title: 'Modals Never Change Shape', detail: 'Never add -s ("he cans" ✗) or "to" ("can to swim" ✗) after core modals.' }
            ],
            mistakes: [
                { wrong: 'She can to play chess, and she will can teach us.', right: 'She can play chess, and she will be able to teach us.', tip: 'Drop "to" after "can", and use "will be able to" for future ability.' }
            ],
            related: ['verbs-main-aux', 'modals-permission-requests', 'futureSimple'],
            quiz: [
                {
                    prompt: 'Choose the right option: "After walking for an hour, they ___ find the café."',
                    options: ['could', 'were able to', 'will can'],
                    answer: 1,
                    explanation: 'For a single specific past achievement, use "was/were able to" (or "managed to").'
                }
            ]
        },

        'modals-permission-requests': {
            id: 'modals-permission-requests',
            kind: 'grammar',
            catId: 'modals',
            cat: 'Modals & Semi-Modals',
            color: 'blue',
            cefr: 'A2',
            title: 'Permission & Polite Requests',
            summary: 'Match politeness to the listener using "can" (casual), "could" (polite), "may" (formal permission), and "would you mind + V-ing" (extra polite requests).',
            keywords: ['permission', 'request', 'can I', 'could I', 'may I', 'would you mind', 'polite'],
            signals: ['Can I...?', 'Could you...?', 'May I...?', 'Would you mind...?'],
            table: {
                headers: ['Level', 'Form', 'Example'],
                rows: [
                    ['Casual', '`Can I / Can you + V1?`', '**Can I** borrow your ruler?'],
                    ['Polite (Everyday)', '`Could I / Would you + V1?`', '**Could you** speak a little slower?'],
                    ['Formal', '`May I + V1?`', '**May I** leave early today?'],
                    ['Extra Polite', '`Would you mind + V-ing?`', '**Would you mind opening** the window?']
                ]
            },
            examples: [
                { text: '**Would you mind repeating** that question for the back row?', note: '"Not at all!" means YES, happy to help' }
            ],
            usage: [
                { title: 'Answering "Would you mind...?"', detail: 'Because "mind" means "be bothered", say "No, not at all" to agree politely.' }
            ],
            mistakes: [
                { wrong: 'Would you mind to pass me the marker?', right: 'Would you mind passing me the marker?', tip: 'Always follow "would you mind" with a gerund (V-ing), not "to + V1".' }
            ],
            related: ['modals-ability', 'gerunds-basics'],
            quiz: [
                {
                    prompt: 'Someone asks: "Would you mind closing the door?" You are happy to do it. Say:',
                    options: ['Yes, of course!', 'No, not at all!', 'Yes, I mind.'],
                    answer: 1,
                    explanation: '"No, not at all" means "No, it does not bother me — I\'ll do it."'
                }
            ]
        },

        'modals-obligation': {
            id: 'modals-obligation',
            kind: 'grammar',
            catId: 'modals',
            cat: 'Modals & Semi-Modals',
            color: 'blue',
            cefr: 'A2',
            title: 'Obligation & Necessity (must / have to / need to)',
            summary: 'Both "must" and "have to" express strong obligation. "Must" often comes from the speaker\'s own feeling or authority; "have to" highlights external rules or schedules.',
            keywords: ['obligation', 'necessity', 'must', 'have to', 'need to', 'had to'],
            signals: ['must', 'have to', 'has to', 'need to', 'had to'],
            table: {
                headers: ['Form', 'Nuance', 'Past Tense'],
                rows: [
                    ['**must + V1**', 'Personal urgency, written rule', 'Use **had to** (no past "must")'],
                    ['**have / has to + V1**', 'External rule, law, timetable', '**had to** + V1'],
                    ['**need to + V1**', 'Practical necessity', '**needed to** + V1']
                ]
            },
            examples: [
                { text: 'I **must** call my mom tonight — and I **have to** wear a badge at work.', note: 'Inner priority vs outside rule' },
                { text: 'Yesterday we **had to** move class to Room 4.', note: 'Past obligation always uses "had to"' }
            ],
            usage: [
                { title: 'Questions Prefer "Have to"', detail: 'Ask "Do we have to sign this?" rather than "Must we...?" in everyday speech.' }
            ],
            mistakes: [
                { wrong: 'She musted finish the essay last night.', right: 'She had to finish the essay last night.', tip: '"Must" has no past form — always switch to "had to".' }
            ],
            related: ['modals-prohibition-no-need', 'modals-advice'],
            quiz: [
                {
                    prompt: 'Choose the right past obligation sentence:',
                    options: ['I must stayed home yesterday.', 'I had to stay home yesterday.', 'I have to stayed home yesterday.'],
                    answer: 1,
                    explanation: 'Past obligation takes "had to + base V1".'
                }
            ]
        },

        'modals-prohibition-no-need': {
            id: 'modals-prohibition-no-need',
            kind: 'grammar',
            catId: 'modals',
            cat: 'Modals & Semi-Modals',
            color: 'blue',
            cefr: 'B1',
            title: 'Prohibition vs No Obligation (mustn\'t vs don\'t have to)',
            summary: 'Positive "must" and "have to" are similar — but their negatives are OPPOSITES! "Mustn\'t" means strictly forbidden; "don\'t have to" means optional / not required.',
            keywords: ['mustn\'t', 'don\'t have to', 'prohibition', 'optional', 'not allowed', 'needn\'t'],
            signals: ['mustn\'t', 'cannot', 'don\'t have to', 'doesn\'t need to'],
            table: {
                headers: ['Form', 'Meaning', 'Example'],
                rows: [
                    ['**mustn\'t / can\'t**', 'STOP — Forbidden / dangerous!', 'You **mustn\'t** touch live wires.'],
                    ['**don\'t have to**', 'OPTIONAL — Your choice!', 'You **don\'t have to** come tomorrow (it\'s free!).']
                ]
            },
            examples: [
                { text: 'You **mustn\'t** use phones during the test, but you **don\'t have to** stay once finished.', note: 'Rule/ban vs free choice' }
            ],
            usage: [
                { title: 'Contrast Alert for Students', detail: 'Practice this pair early! Mixing them up turns a friendly invitation ("You don\'t have to bring food") into a ban ("You mustn\'t bring food").' }
            ],
            mistakes: [
                { wrong: 'Tomorrow is a holiday, so you mustn\'t go to school.', right: 'Tomorrow is a holiday, so you don\'t have to go to school.', tip: 'A holiday removes obligation (optional), so use "don\'t have to".' }
            ],
            related: ['modals-obligation', 'modals-advice'],
            quiz: [
                {
                    prompt: 'A sign says: "Free entry — visitors ___ buy a ticket."',
                    options: ["mustn't", "don't have to", 'must'],
                    answer: 1,
                    explanation: 'No requirement/optional → "don\'t have to".'
                }
            ]
        },

        'modals-advice': {
            id: 'modals-advice',
            kind: 'grammar',
            catId: 'modals',
            cat: 'Modals & Semi-Modals',
            color: 'blue',
            cefr: 'A2',
            title: 'Advice & Warnings (should / ought to / had better)',
            summary: 'Give friendly suggestions with "should" or "ought to", and stronger warnings with a negative consequence using "had better" (often contracted \'d better).',
            keywords: ['should', 'ought to', 'had better', 'advice', 'warning', 'recommendation'],
            signals: ['should', 'shouldn\'t', 'ought to', 'had better'],
            table: {
                headers: ['Strength', 'Form', 'Example'],
                rows: [
                    ['Friendly advice', '`should / shouldn\'t + V1`', 'You **should** get more sleep.'],
                    ['Formal/duty advice', '`ought to + V1`', 'We **ought to** thank the host.'],
                    ['Urgent warning', '`had better (not) + V1`', 'You**\'d better** leave now or you\'ll miss it!']
                ]
            },
            examples: [
                { text: 'You **should** back up your work — actually, you**\'d better** save it right now!', note: 'Mild suggestion vs urgent warning' }
            ],
            usage: [
                { title: 'Negative of "had better"', detail: 'Say "had better NOT + V1" ("You\'d better not forget"), never "hadn\'t better".' }
            ],
            mistakes: [
                { wrong: 'You should to practice, and you hadn\'t better be late.', right: 'You should practice, and you had better not be late.', tip: 'No "to" after "should", and put "not" after "had better".' }
            ],
            related: ['modals-obligation', 'modals-past'],
            quiz: [
                {
                    prompt: 'Choose the right warning: "Dark clouds! We ___ bring an umbrella."',
                    options: ['had better to', 'had better', 'should to'],
                    answer: 1,
                    explanation: 'Both "should" and "had better" are followed directly by base V1 (no "to").'
                }
            ]
        },

        'modals-deduction': {
            id: 'modals-deduction',
            kind: 'grammar',
            catId: 'modals',
            cat: 'Modals & Semi-Modals',
            color: 'blue',
            cefr: 'B2',
            title: 'Deduction & Possibility (must / might / can\'t)',
            summary: 'Use modals to guess how certain something is right now based on evidence: "must" (~95% sure TRUE), "might/may/could" (~50% possible), and "can\'t" (~95% sure FALSE).',
            keywords: ['deduction', 'speculation', 'certainty', 'must be', 'might be', 'could be', 'can\'t be'],
            signals: ['must be', 'might be', 'may not', 'could be', 'can\'t be'],
            table: {
                headers: ['Certainty', 'Modal', 'Example'],
                rows: [
                    ['~95% True', '**must** (+ V1 / be V-ing)', 'No answer — he **must be** asleep.'],
                    ['~40–60% Possible', '**may / might / could**', 'She **might be** stuck in traffic.'],
                    ['~95% False', '**can\'t / couldn\'t**', 'That **can\'t be** Ben — he\'s in Bali!']
                ]
            },
            examples: [
                { text: 'The lights are off, so the office **must be** closed — it **can\'t be** open.', note: 'Opposite of deduction "must" is "can\'t", NOT "mustn\'t"' }
            ],
            usage: [
                { title: 'Ongoing Right Now', detail: 'Use `modal + be + V-ing` ("She must be sleeping") for guesses about current actions.' }
            ],
            mistakes: [
                { wrong: 'He just ate two pizzas, so he mustn\'t be hungry.', right: 'He just ate two pizzas, so he can\'t be hungry.', tip: 'Negative logical certainty uses "can\'t", never "mustn\'t".' }
            ],
            related: ['modals-past', 'futureSimple'],
            quiz: [
                {
                    prompt: 'You see someone wearing a thick coat indoors. You are 95% sure she is cold:',
                    options: ['She must be cold.', 'She might be cold.', 'She can\'t be cold.'],
                    answer: 0,
                    explanation: 'Strong positive logical conclusion uses "must + V1".'
                }
            ]
        },

        'modals-past': {
            id: 'modals-past',
            kind: 'grammar',
            catId: 'modals',
            cat: 'Modals & Semi-Modals',
            color: 'blue',
            cefr: 'C1',
            title: 'Past Modals (should have / must have / could have)',
            summary: 'Attach "have + V3" after a modal to judge past choices (regret/criticism), explain past mysteries (deduction), or note missed possibilities.',
            keywords: ['past modal', 'should have', 'must have', 'might have', 'could have', 'regret', 'v3'],
            signals: ['should have + V3', 'must have + V3', 'could have + V3', 'can\'t have + V3'],
            table: {
                headers: ['Past Modal', 'Meaning', 'Example'],
                rows: [
                    ['**should have + V3**', 'Regret / advice about past mistake', 'I **should have studied** earlier.'],
                    ['**must have + V3**', 'Sure guess about the past', 'The ground is wet — it **must have rained**.'],
                    ['**might / may have + V3**', 'Possible past explanation', 'He **might have missed** the train.'],
                    ['**can\'t / couldn\'t have + V3**', 'Sure it did NOT happen', 'She **can\'t have seen** us.'],
                    ['**could have + V3**', 'Unreal past opportunity', 'We **could have won** easily.']
                ]
            },
            examples: [
                { text: 'I **shouldn\'t have stayed** up so late — I **must have forgotten** my alarm!', note: 'Past regret + strong past deduction' }
            ],
            usage: [
                { title: 'Spoken "should of" Trap', detail: 'Contracted "should\'ve" sounds like "should of", but in writing it is ALWAYS "should have".' }
            ],
            mistakes: [
                { wrong: 'You should of told me; he must has left already.', right: 'You should have told me; he must have left already.', tip: 'Always use "have" (never "of" or "has") + past participle V3.' }
            ],
            related: ['modals-deduction', 'cond-third', 'pastFuturePerfect'],
            quiz: [
                {
                    prompt: 'Your keys vanished, and the window was open. Pick the strong guess:',
                    options: ['Someone should have taken them.', 'Someone must have taken them.', 'Someone must take them.'],
                    answer: 1,
                    explanation: 'Strong deduction about a past event uses "must have + V3".'
                }
            ]
        },

        /* ==================== 8. CONDITIONALS & WISHES ==================== */
        'cond-zero': {
            id: 'cond-zero',
            kind: 'grammar',
            catId: 'conditionals',
            cat: 'Conditionals & Wishes',
            color: 'pink',
            cefr: 'A2',
            title: 'Zero Conditional (Facts & Rules)',
            summary: 'Use Zero Conditional for scientific facts, general truths, and automatic routines where the result ALWAYS follows the condition.',
            keywords: ['zero conditional', 'if', 'when', 'facts', 'science', 'always true'],
            signals: ['If + V1, V1', 'when', 'every time'],
            patterns: [
                { label: 'Structure', formula: 'If/When + Simple Present, Simple Present' }
            ],
            examples: [
                { text: 'If you **heat** water to 100°C, it **boils**.', note: 'Universal fact — "when" works too' },
                { text: 'Plants **die** if they **don\'t get** enough sunlight.', note: 'Drop comma when "if" sits in the middle' }
            ],
            usage: [
                { title: 'Comma Rule', detail: 'Keep a comma after the if-clause when it comes first; omit the comma when the result clause leads.' }
            ],
            mistakes: [
                { wrong: 'If you mix blue and yellow, you got green.', right: 'If you mix blue and yellow, you get green.', tip: 'Keep both clauses in Simple Present for timeless facts.' }
            ],
            related: ['cond-first', 'presentSimple'],
            quiz: [
                {
                    prompt: 'Complete the fact: "If I drink coffee late, I ___ well."',
                    options: ['do not sleep', 'would not sleep', 'did not sleep'],
                    answer: 0,
                    explanation: 'A personal automatic rule uses Simple Present in both halves.'
                }
            ]
        },

        'cond-first': {
            id: 'cond-first',
            kind: 'grammar',
            catId: 'conditionals',
            cat: 'Conditionals & Wishes',
            color: 'pink',
            cefr: 'B1',
            title: 'First Conditional (Real Future Possibilities)',
            summary: 'Talk about real, likely future plans, warnings, or promises. Even though the meaning is future, keep the "if" clause in Simple Present (never "will").',
            keywords: ['first conditional', 'if', 'will', 'real future', 'unless', 'promise'],
            signals: ['If + V1, will + V1', 'if it rains', 'unless'],
            patterns: [
                { label: 'Structure', formula: 'If + Simple Present, will / can / might + V1' }
            ],
            examples: [
                { text: 'If it **rains** tomorrow, we **will play** the quiz indoors.', note: 'Present verb inside if-clause; will in result' },
                { text: 'We **can start** early if everyone **arrives** on time.', note: 'Modals like can/may/might can replace "will"' }
            ],
            usage: [
                { title: 'Time Clauses Follow the Same Rule', detail: 'Also keep Simple Present after "when", "as soon as", "before", and "until" for future meaning ("When he arrives, I\'ll call").' }
            ],
            mistakes: [
                { wrong: 'If she will study tonight, she will pass the quiz.', right: 'If she studies tonight, she will pass the quiz.', tip: 'Never put "will" inside the "if" clause of a First Conditional!' }
            ],
            related: ['cond-zero', 'cond-second', 'futureSimple'],
            quiz: [
                {
                    prompt: 'Choose the correct First Conditional:',
                    options: ['If you hurry, you will catch the bus.', 'If you will hurry, you catch the bus.', 'If you hurried, you will catch the bus.'],
                    answer: 0,
                    explanation: 'If + Simple Present ("hurry"), will + base V1 ("will catch").'
                }
            ]
        },

        'cond-second': {
            id: 'cond-second',
            kind: 'grammar',
            catId: 'conditionals',
            cat: 'Conditionals & Wishes',
            color: 'pink',
            cefr: 'B1',
            title: 'Second Conditional (Unreal Present / Future)',
            summary: 'Imagine unlikely or impossible present/future situations and give advice ("If I were you..."). The past form signals unreality, NOT past time.',
            keywords: ['second conditional', 'if I were', 'would', 'imaginary', 'hypothetical', 'advice'],
            signals: ['If + V2, would + V1', 'If I were you', 'could'],
            patterns: [
                { label: 'Structure', formula: 'If + Simple Past (or "were"), would / could + V1' }
            ],
            examples: [
                { text: 'If I **had** a jetpack, I **would fly** to work every morning.', note: 'Imaginary present situation (I don\'t have one)' },
                { text: 'If I **were** you, I **would review** irregular verbs first.', note: 'Standard advice uses "were" for all subjects' }
            ],
            usage: [
                { title: 'Why "Were" With "I"?', detail: 'Subjunctive "were" ("If I were rich") is preferred in careful/exam English; "was" is heard casually.' }
            ],
            mistakes: [
                { wrong: 'If I would have more time, I would learn Japanese.', right: 'If I had more time, I would learn Japanese.', tip: 'Keep "would" out of the if-clause; use Simple Past ("had") there instead.' }
            ],
            related: ['cond-first', 'cond-third', 'pastFutureSimple'],
            quiz: [
                {
                    prompt: 'Complete: "If she ___ closer, she would walk to class."',
                    options: ['lives', 'lived', 'would live'],
                    answer: 1,
                    explanation: 'Second Conditional pairs Simple Past ("lived") in the if-clause with "would + V1".'
                }
            ]
        },

        'cond-third': {
            id: 'cond-third',
            kind: 'grammar',
            catId: 'conditionals',
            cat: 'Conditionals & Wishes',
            color: 'pink',
            cefr: 'B2',
            title: 'Third Conditional (Unreal Past & Regrets)',
            summary: 'Imagine a different past that can no longer be changed — regrets, relief, or hindsight about completed events.',
            keywords: ['third conditional', 'had v3', 'would have', 'regret', 'unreal past'],
            signals: ['If + had + V3, would have + V3', 'could have'],
            patterns: [
                { label: 'Structure', formula: 'If + Past Perfect (had + V3), would / could / might + have + V3' }
            ],
            examples: [
                { text: 'If we **had left** earlier, we **would have caught** the sunrise.', note: 'Both halves describe something that did NOT happen' },
                { text: 'She **might have won** if she **hadn\'t slipped**.', note: 'Swap "would" for "might/could" for possibility' }
            ],
            usage: [
                { title: 'Watch the \'d Contraction', detail: '"He\'d" means "had" inside the if-clause, and "would" inside the result clause.' }
            ],
            mistakes: [
                { wrong: 'If I would have seen him, I would have said hello.', right: 'If I had seen him, I would have said hello.', tip: 'Use "had + V3" in the if-clause, and save "would have + V3" for the result.' }
            ],
            related: ['cond-second', 'cond-mixed', 'pastFuturePerfect', 'pastPerfect'],
            quiz: [
                {
                    prompt: 'Choose the right Third Conditional result: "If you had asked, I ___ you."',
                    options: ['would help', 'would have helped', 'had helped'],
                    answer: 1,
                    explanation: 'Third Conditional result clause uses "would have + V3".'
                }
            ]
        },

        'cond-mixed': {
            id: 'cond-mixed',
            kind: 'grammar',
            catId: 'conditionals',
            cat: 'Conditionals & Wishes',
            color: 'pink',
            cefr: 'C1',
            title: 'Mixed Conditionals (Cross-Time Links)',
            summary: 'Combine Second and Third Conditionals when time shifts between cause and result — most commonly an unreal PAST cause creating a PRESENT result.',
            keywords: ['mixed conditional', 'past cause present result', 'had v3', 'would v1', 'now'],
            signals: ['If + had V3, would + V1 (now)', 'If + V2, would have + V3'],
            table: {
                headers: ['Pattern', 'Formula', 'Example'],
                rows: [
                    ['Past → Present', 'If + `had V3`, `would V1` (now)', 'If I **had saved** money, I **would own** a car now.'],
                    ['Present State → Past', 'If + `V2 / were`, `would have V3`', 'If I **weren\'t** scared of heights, I **would have jumped** yesterday.']
                ]
            },
            examples: [
                { text: 'If she **had taken** the scholarship, she **would be living** in Seoul right now.', note: 'Unreal past choice → present ongoing result' }
            ],
            usage: [
                { title: 'Look for Time Anchors', detail: 'Spot "now / today" next to a past "if"-clause — that screams Mixed Conditional!' }
            ],
            mistakes: [
                { wrong: 'If I had studied medicine, I would have been a doctor today.', right: 'If I had studied medicine, I would be a doctor today.', tip: 'When the result happens NOW ("today"), use "would + V1" (not "would have been").' }
            ],
            related: ['cond-third', 'cond-second', 'pastFuturePerfect'],
            quiz: [
                {
                    prompt: 'Complete: "If he had caught the early flight, he ___ here with us right now."',
                    options: ['would be', 'would have been', 'will be'],
                    answer: 0,
                    explanation: 'Past unreal condition ("had caught") + present result ("right now") → "would be".'
                }
            ]
        },

        'cond-unless-wish': {
            id: 'cond-unless-wish',
            kind: 'grammar',
            catId: 'conditionals',
            cat: 'Conditionals & Wishes',
            color: 'pink',
            cefr: 'B2',
            title: 'unless, as long as & wish / if only',
            summary: 'Replace "if ... not" with "unless" (+ positive verb), express conditions with "as long as / provided that", and express wishes using one tense backshift.',
            keywords: ['unless', 'as long as', 'provided that', 'wish', 'if only', 'regret'],
            signals: ['unless', 'as long as', 'I wish I knew', 'If only I had...'],
            table: {
                headers: ['Wish / Linker', 'Verb Pattern', 'Example'],
                rows: [
                    ['**unless** (= if not)', 'positive verb', 'You won\'t pass **unless** you practice.'],
                    ['**as long as**', '= only if', 'You can borrow it **as long as** you return it.'],
                    ['**wish** (present)', '+ Simple Past / `were`', 'I **wish** I **spoke** French.'],
                    ['**wish** (past regret)', '+ Past Perfect (`had V3`)', 'I **wish** I **had brought** a jacket.'],
                    ['**wish** (annoyance)', '+ `would` + V1', 'I **wish** it **would stop** raining!']
                ]
            },
            examples: [
                { text: '**If only** I **had saved** that file before my laptop shut down!', note: '"If only" works like "I wish" with stronger emotion' }
            ],
            usage: [
                { title: 'Positive Verb After "unless"', detail: 'Since "unless" already means "if not", avoid pairing it with "don\'t / won\'t".' }
            ],
            mistakes: [
                { wrong: 'I wish I have a bigger desk, and call me unless you don\'t arrive.', right: 'I wish I had a bigger desk, and call me if you don\'t arrive.', tip: 'Present wishes shift back to Simple Past ("had"); "unless" needs a positive verb.' }
            ],
            related: ['cond-first', 'cond-second', 'cond-third'],
            quiz: [
                {
                    prompt: 'Choose the sentence that means "I regret not calling her yesterday":',
                    options: ['I wish I called her yesterday.', 'I wish I had called her yesterday.', 'I wish I would call her yesterday.'],
                    answer: 1,
                    explanation: 'Wishes/regrets about the past shift to Past Perfect ("had + V3").'
                }
            ]
        },

        /* ==================== 9. PASSIVE VOICE & CAUSATIVES ==================== */
        'passive-basics': {
            id: 'passive-basics',
            kind: 'grammar',
            catId: 'passive-causative',
            cat: 'Passive & Causatives',
            color: 'green',
            cefr: 'B1',
            title: 'Passive Voice Basics (be + V3)',
            summary: 'Turn the receiver of an action into the subject using `be + past participle (V3)`. Add "by + doer" only when the agent matters.',
            keywords: ['passive voice', 'be v3', 'past participle', 'by agent', 'active to passive'],
            signals: ['is made', 'was built', 'were invited', 'by'],
            patterns: [
                { label: 'Active → Passive', formula: 'Object becomes Subject + be (tense) + V3 (+ by Agent)' }
            ],
            examples: [
                { text: '**Active:** The chef bakes the bread. → **Passive:** The bread **is baked** by the chef.', note: 'Object "bread" moves to subject spot' },
                { text: 'This bridge **was built** in 1998.', note: 'Omit "by builders" because it is obvious/unimportant' }
            ],
            usage: [
                { title: 'Only Transitive Verbs', detail: 'Verbs with no object (arrive, happen, sleep, die) cannot become passive.' }
            ],
            mistakes: [
                { wrong: 'The car was repair yesterday, and an accident was happened.', right: 'The car was repaired yesterday, and an accident happened.', tip: 'Always use V3 ("repaired") after "be", and never passivize "happen".' }
            ],
            related: ['passive-tenses', 'passive-vs-active', 'passive-modals'],
            quiz: [
                {
                    prompt: 'Turn into passive: "Someone stole my bike."',
                    options: ['My bike was stole.', 'My bike was stolen.', 'My bike is stolen yesterday.'],
                    answer: 1,
                    explanation: 'Past Simple passive uses "was/were + V3" ("stolen").'
                }
            ]
        },

        'passive-tenses': {
            id: 'passive-tenses',
            kind: 'grammar',
            catId: 'passive-causative',
            cat: 'Passive & Causatives',
            color: 'green',
            cefr: 'B2',
            title: 'Passive Across All Main Tenses',
            summary: 'Keep the final verb locked as V3 — ONLY the auxiliary "be" shifts to show Simple, Continuous, Perfect, or Future tense.',
            keywords: ['passive tenses', 'is being', 'has been', 'will be', 'was being', 'had been'],
            signals: ['is being done', 'has been sent', 'will be held', 'had been fixed'],
            table: {
                headers: ['Tense', 'Passive Formula', 'Example'],
                rows: [
                    ['Simple Present', '`am/is/are + V3`', 'English **is spoken** here.'],
                    ['Present Cont.', '`am/is/are + being + V3`', 'The room **is being painted**.'],
                    ['Present Perfect', '`have/has + been + V3`', 'The test **has been graded**.'],
                    ['Simple Past', '`was/were + V3`', 'The email **was sent**.'],
                    ['Past Cont.', '`was/were + being + V3`', 'Dinner **was being served**.'],
                    ['Past Perfect', '`had + been + V3`', 'The gate **had been locked**.'],
                    ['Simple Future', '`will + be + V3`', 'Winners **will be announced**.']
                ]
            },
            examples: [
                { text: 'The slide deck **is being updated** and **will be shared** after lunch.', note: 'Keep V3 locked while "be" changes tense' }
            ],
            usage: [
                { title: 'One Anchor Trick', detail: 'Spot "being" → Continuous passive. Spot "been" → Perfect passive.' }
            ],
            mistakes: [
                { wrong: 'The bridge is building right now, and the report has written.', right: 'The bridge is being built right now, and the report has been written.', tip: 'Continuous passive needs "being + V3"; Perfect passive needs "been + V3".' }
            ],
            related: ['passive-basics', 'presentPerfect', 'futurePerfect'],
            quiz: [
                {
                    prompt: 'Choose the Present Continuous Passive:',
                    options: ['The car is fixing now.', 'The car is being fixed now.', 'The car has been fixed now.'],
                    answer: 1,
                    explanation: 'Continuous Passive = am/is/are + being + V3.'
                }
            ]
        },

        'passive-modals': {
            id: 'passive-modals',
            kind: 'grammar',
            catId: 'passive-causative',
            cat: 'Passive & Causatives',
            color: 'green',
            cefr: 'B2',
            title: 'Passive with Modals & Infinitives',
            summary: 'Combine any modal (can, must, should, might) with `be + V3` for present/future passive rules, or `have been + V3` for past passive.',
            keywords: ['modal passive', 'must be done', 'can be seen', 'should be checked', 'to be v3'],
            signals: ['must be + V3', 'can be + V3', 'should have been + V3'],
            patterns: [
                { label: 'Present / Future', formula: 'Modal + be + V3' },
                { label: 'Past Passive Modal', formula: 'Modal + have been + V3' },
                { label: 'Passive Infinitive', formula: 'want / need + to be + V3' }
            ],
            examples: [
                { text: 'All phones **must be kept** in silent mode during the exam.', note: 'Modal rule in passive voice' },
                { text: 'That bug **should have been fixed** before launch.', note: 'Past passive modal = should have been + V3' }
            ],
            usage: [
                { title: 'Signs & Instructions', detail: 'Modal passives sound crisp and neutral on signs ("Tickets can be purchased online").' }
            ],
            mistakes: [
                { wrong: 'This form must be sign before Friday.', right: 'This form must be signed before Friday.', tip: 'Always keep the past participle V3 after "modal + be".' }
            ],
            related: ['passive-basics', 'modals-obligation', 'modals-past'],
            quiz: [
                {
                    prompt: 'Complete: "These boxes ___ carefully because there is glass inside."',
                    options: ['should handle', 'should be handled', 'should been handled'],
                    answer: 1,
                    explanation: 'Modal passive structure: "should + be + V3".'
                }
            ]
        },

        'passive-vs-active': {
            id: 'passive-vs-active',
            kind: 'grammar',
            catId: 'passive-causative',
            cat: 'Passive & Causatives',
            color: 'green',
            cefr: 'B1',
            title: 'Active vs Passive (When to Choose Each)',
            summary: 'Use Active voice for energy, clarity, and naming the doer. Choose Passive when the doer is unknown, obvious, secret, or less important than the result or process.',
            keywords: ['active vs passive', 'style', 'formal', 'process', 'science report'],
            signals: ['clear doer = active', 'unknown/process = passive'],
            table: {
                headers: ['Prefer Active When...', 'Prefer Passive When...'],
                rows: [
                    ['You want direct, punchy writing', 'The doer is unknown (`My wallet was taken.`)'],
                    ['The person doing it is the focus', 'The process/result matters (`Samples were heated.`)'],
                    ['Everyday storytelling & speech', 'Formal signs, news, academic methods']
                ]
            },
            examples: [
                { text: '**Active:** Maya solved the puzzle.  |  **Passive:** The window **was broken** overnight.', note: 'Credit Maya directly vs unknown doer' }
            ],
            usage: [
                { title: 'Topic Flow', detail: 'Passive lets you keep the same topic at the front of the next sentence for smoother reading.' }
            ],
            mistakes: [
                { wrong: 'The cake was eaten by me yesterday afternoon. (when talking casually)', right: 'I ate the cake yesterday afternoon.', tip: 'Avoid awkward passives when the doer is simply "I" or "we" in casual speech.' }
            ],
            related: ['passive-basics', 'passive-tenses'],
            quiz: [
                {
                    prompt: 'Which sentence fits best in a science lab report describing steps?',
                    options: ['I poured the liquid into a jar.', 'The liquid was poured into a jar.', 'The jar poured liquid.'],
                    answer: 1,
                    explanation: 'Formal science processes spotlight the materials and action, not the person.'
                }
            ]
        },

        'causative-have-get': {
            id: 'causative-have-get',
            kind: 'grammar',
            catId: 'passive-causative',
            cat: 'Passive & Causatives',
            color: 'green',
            cefr: 'C1',
            title: 'Causatives (have / get something done)',
            summary: 'Show that you arranged for someone else (usually a professional) to do a service for you using `have / get + object + V3`.',
            keywords: ['causative', 'have something done', 'get something done', 'haircut', 'service', 'make let'],
            signals: ['had my hair cut', 'get it fixed', 'have someone do'],
            table: {
                headers: ['Pattern', 'Structure', 'Example'],
                rows: [
                    ['Service (Passive)', '`have / get + Object + V3`', 'I **had my car repaired**.'],
                    ['Ask someone (Active)', '`have + Person + V1`', 'She **had the assistant print** copies.'],
                    ['Persuade (Active)', '`get + Person + to V1`', 'We **got him to join** the panel.'],
                    ['Force / Allow', '`make / let + Person + V1`', 'The coach **made us run** again.']
                ]
            },
            examples: [
                { text: 'I\'m going to **get my hair cut** before the photo day!', note: 'Notice object ("my hair") sits between "get" and V3 ("cut")' },
                { text: 'We **had the projector fixed** before first period.', note: 'Service arranged for someone else to perform' }
            ],
            usage: [
                { title: 'Unexpected Bad Events', detail: '"Have + object + V3" also describes unfortunate incidents: "She had her bag stolen on the train."' }
            ],
            mistakes: [
                { wrong: 'I had fixed my laptop yesterday. (meaning a shop fixed it)', right: 'I had my laptop fixed yesterday.', tip: 'Place the object ("my laptop") BEFORE V3 ("fixed") — otherwise it sounds like Past Perfect!' }
            ],
            related: ['passive-basics', 'bare-infinitive'],
            quiz: [
                {
                    prompt: 'You paid a dentist to clean your teeth. Say:',
                    options: ['I had cleaned my teeth.', 'I had my teeth cleaned.', 'I got clean my teeth.'],
                    answer: 1,
                    explanation: 'Causative service pattern: "have/get + object + V3".'
                }
            ]
        },

        /* ==================== 10. REPORTED SPEECH ==================== */
        'reported-statements': {
            id: 'reported-statements',
            kind: 'grammar',
            catId: 'reported-speech',
            cat: 'Reported Speech',
            color: 'orange',
            cefr: 'B1',
            title: 'Reported Statements & Tense Backshift',
            summary: 'When reporting what someone said in the past ("He said that..."), shift verbs one step back in tense, and update pronouns to match the new speaker.',
            keywords: ['reported speech', 'indirect speech', 'backshift', 'said', 'told', 'tense shift'],
            signals: ['said (that)', 'told me (that)', 'will → would', 'am → was'],
            table: {
                headers: ['Direct Speech', 'Reported Speech (after "said")'],
                rows: [
                    ['Simple Present (`play`)', 'Simple Past (`played`)'],
                    ['Present Cont. (`is playing`)', 'Past Cont. (`was playing`)'],
                    ['Simple Past (`played`)', 'Past Perfect (`had played`)'],
                    ['Present Perfect (`has played`)', 'Past Perfect (`had played`)'],
                    ['`will` / `can` / `may`', '`would` / `could` / `might`']
                ]
            },
            examples: [
                { text: '"I **am tired**." → Ben said (that) he **was tired**.', note: 'Pronoun "I → he" + verb backshift "am → was"' },
                { text: '"We **will help**." → They **told me** they **would help**.', note: 'Use "tell + person", NOT "said me"' }
            ],
            usage: [
                { title: 'Say vs Tell', detail: '"say" takes no person object ("She said it was late"); "tell" needs a listener ("She told **me** it was late").' },
                { title: 'When NOT to Backshift', detail: 'Skip backshift if the statement is still true right now or uses a present reporting verb ("She says she loves tea").' }
            ],
            mistakes: [
                { wrong: 'He said me that he will arrive soon.', right: 'He told me that he would arrive soon.', tip: 'Use "told me" (not "said me") and backshift "will" → "would".' }
            ],
            related: ['reported-time-place', 'pastPerfect', 'pastFutureSimple'],
            quiz: [
                {
                    prompt: 'Report: "I have finished the essay," Anna said.',
                    options: ['Anna said she has finish the essay.', 'Anna said she had finished the essay.', 'Anna told she had finished the essay.'],
                    answer: 1,
                    explanation: 'Present Perfect shifts back to Past Perfect ("had finished"); use "said" without a listener.'
                }
            ]
        },

        'reported-time-place': {
            id: 'reported-time-place',
            kind: 'grammar',
            catId: 'reported-speech',
            cat: 'Reported Speech',
            color: 'orange',
            cefr: 'B1',
            title: 'Reported Time & Place Shifts',
            summary: 'Because the moment and place of reporting change, words like "now", "today", "tomorrow", and "here" shift outward to fit the past viewpoint.',
            keywords: ['reported speech', 'yesterday', 'tomorrow', 'the next day', 'the day before', 'here there'],
            signals: ['today → that day', 'tomorrow → the next day', 'here → there'],
            table: {
                headers: ['Direct Word', 'Reported Equivalent'],
                rows: [
                    ['now / today', 'then / that day'],
                    ['tomorrow / next week', 'the next day / the following week'],
                    ['yesterday / last night', 'the day before / the night before'],
                    ['this / these', 'that / those'],
                    ['here / ago', 'there / before']
                ]
            },
            examples: [
                { text: '"I\'ll call you **tomorrow** from **here**." → He said he\'d call **the next day** from **there**.', note: 'Both time and place shift' }
            ],
            usage: [
                { title: 'Same Day Exception', detail: 'If you report the sentence on the very same day ("this morning"), keep "today" or "here" unchanged.' }
            ],
            mistakes: [
                { wrong: 'She said she saw him yesterday. (spoken weeks later)', right: 'She said she had seen him the day before.', tip: 'Update both the verb tense and the time reference when reporting from later on.' }
            ],
            related: ['reported-statements', 'reported-questions'],
            quiz: [
                {
                    prompt: 'In reported speech spoken a month later, "tomorrow" usually becomes:',
                    options: ['the day before', 'the next day', 'that night'],
                    answer: 1,
                    explanation: '"Tomorrow" shifts forward from the original speaking day → "the next day / the following day".'
                }
            ]
        },

        'reported-questions': {
            id: 'reported-questions',
            kind: 'grammar',
            catId: 'reported-speech',
            cat: 'Reported Speech',
            color: 'orange',
            cefr: 'B2',
            title: 'Reported Questions (if / whether & Word Order)',
            summary: 'Reported questions are NO longer direct questions! Drop do/does/did and the question mark, and return to normal statement order (`Subject + Verb`).',
            keywords: ['reported question', 'indirect question', 'if', 'whether', 'ask', 'word order'],
            signals: ['asked if', 'asked whether', 'wanted to know where'],
            patterns: [
                { label: 'Yes / No Question', formula: 'asked (+ obj) + if / whether + S + V' },
                { label: 'Wh- Question', formula: 'asked (+ obj) + Wh-word + S + V' }
            ],
            examples: [
                { text: '"Where **do you live**?" → She asked **where I lived**.', note: 'Drop "do", backshift, and put S before V' },
                { text: '"**Are you** ready?" → He asked **if I was** ready.', note: 'Add "if/whether" for Yes/No questions' }
            ],
            usage: [
                { title: 'Indirect Polite Questions Too', detail: 'Say "Could you tell me where the station **is**?" (statement order — never "...where is the station?").' }
            ],
            mistakes: [
                { wrong: 'He asked me where was the bus stop?', right: 'He asked me where the bus stop was.', tip: 'Use normal Subject + Verb order and end with a period (.).' }
            ],
            related: ['reported-statements', 'question-forms'],
            quiz: [
                {
                    prompt: 'Report: "Did you enjoy the trip?" → Maya asked ___',
                    options: ['did I enjoy the trip?', 'if I had enjoyed the trip.', 'if had I enjoyed the trip.'],
                    answer: 1,
                    explanation: 'Yes/No reported question adds "if", uses statement order (I had enjoyed), and backshifts past → Past Perfect.'
                }
            ]
        },

        'reported-commands': {
            id: 'reported-commands',
            kind: 'grammar',
            catId: 'reported-speech',
            cat: 'Reported Speech',
            color: 'orange',
            cefr: 'B2',
            title: 'Reported Commands, Requests & Advice',
            summary: 'Report imperatives and instructions without "that" clauses — use `reporting verb + object + (not) to + V1` (tell, ask, warn, advise, remind).',
            keywords: ['reported command', 'imperative', 'told to', 'asked not to', 'warned', 'reminded'],
            signals: ['told me to', 'asked us not to', 'warned them to'],
            patterns: [
                { label: 'Positive', formula: 'S + tell/ask/remind + Object + to + V1' },
                { label: 'Negative', formula: 'S + tell/ask/warn + Object + not to + V1' }
            ],
            examples: [
                { text: '"Don\'t run!" → The guard **warned us not to run**.', note: 'Put "not" BEFORE "to + V1"' },
                { text: '"Please open page 4." → The teacher **asked us to open** page 4.', note: '"ask" = polite request; "tell" = firm order' }
            ],
            usage: [
                { title: 'Pick Richer Reporting Verbs', detail: 'Swap basic "told" for "reminded", "encouraged", "warned", or "advised" to show tone instantly.' }
            ],
            mistakes: [
                { wrong: 'She told us to don\'t forget our IDs.', right: 'She told us not to forget our IDs.', tip: 'Always turn "don\'t" into "not to + V1" in reported commands.' }
            ],
            related: ['reported-statements', 'infinitives-to'],
            quiz: [
                {
                    prompt: 'Report: "Turn off the lights," Dad told me.',
                    options: ['Dad told me turn off the lights.', 'Dad told me to turn off the lights.', 'Dad said me to turn off the lights.'],
                    answer: 1,
                    explanation: 'Use "tell + object + to + V1" for reported commands.'
                }
            ]
        },

        /* ==================== 11. GERUNDS, INFINITIVES, CLAUSES & QUESTIONS ==================== */
        'gerunds-basics': {
            id: 'gerunds-basics',
            kind: 'grammar',
            catId: 'clauses-questions',
            cat: 'Verb Patterns, Clauses & Questions',
            color: 'blue',
            cefr: 'B1',
            title: 'Gerunds (V-ing as Nouns)',
            summary: 'A gerund is the -ing form of a verb acting as a noun: as a subject, after prepositions, or after specific verbs like enjoy, avoid, mind, finish, and keep.',
            keywords: ['gerund', 'ving', 'enjoy', 'avoid', 'mind', 'finish', 'keep', 'after preposition'],
            signals: ['enjoy + V-ing', 'good at + V-ing', 'Swimming is...', 'look forward to + V-ing'],
            patterns: [
                { label: 'As subject', formula: 'V-ing (+ obj) + singular verb' },
                { label: 'After prepositions', formula: 'prep (in/at/of/before/for) + V-ing' },
                { label: 'Key verbs', formula: 'enjoy, finish, avoid, mind, suggest, keep, practice + V-ing' }
            ],
            examples: [
                { text: '**Reading** aloud improves fluency, and I **enjoy practicing** with friends.', note: 'Subject gerund + verb followed by gerund' },
                { text: 'I look forward **to meeting** you next week.', note: 'Here "to" is a preposition → follow with V-ing!' }
            ],
            usage: [
                { title: 'Negative Gerund', detail: 'Simply put "not" before the gerund ("I appreciate not waiting long").' }
            ],
            mistakes: [
                { wrong: 'She enjoys to cook, and she is afraid of to fly.', right: 'She enjoys cooking, and she is afraid of flying.', tip: '"Enjoy" and prepositions ("of", "at", "about") always take V-ing.' }
            ],
            related: ['infinitives-to', 'gerund-vs-infinitive', 'prep-dependent-patterns'],
            quiz: [
                {
                    prompt: 'Choose the right phrase: "We look forward to ___ your class!"',
                    options: ['visit', 'visiting', 'visited'],
                    answer: 1,
                    explanation: 'In "look forward to", "to" is a preposition — always follow it with a gerund (V-ing).'
                }
            ]
        },

        'infinitives-to': {
            id: 'infinitives-to',
            kind: 'grammar',
            catId: 'clauses-questions',
            cat: 'Verb Patterns, Clauses & Questions',
            color: 'blue',
            cefr: 'B1',
            title: 'To-Infinitives (to + V1)',
            summary: 'Use `to + base verb` to state purpose ("why?"), after adjectives ("happy to help"), and after verbs of plans or choices (want, decide, hope, plan, agree, promise).',
            keywords: ['infinitive', 'to v1', 'purpose', 'want to', 'decide to', 'hope to', 'adjective to'],
            signals: ['decide to', 'want to', 'plan to', 'easy to', 'in order to'],
            patterns: [
                { label: 'Purpose', formula: 'Action + to / in order to + V1' },
                { label: 'After adjectives', formula: 'It is + adj + to + V1' },
                { label: 'Key verbs', formula: 'agree, decide, hope, learn, need, offer, promise, want + to V1' }
            ],
            examples: [
                { text: 'He woke up early **to catch** the bus and **decided to sit** up front.', note: 'Purpose + verb taking to-infinitive' },
                { text: 'It is easy **to compare** two tenses side by side.', note: 'Dummy "It" + adjective + to-infinitive' }
            ],
            usage: [
                { title: 'Negative Infinitive', detail: 'Put "not" BEFORE "to": "She promised not to tell anyone."' }
            ],
            mistakes: [
                { wrong: 'I went to the store for buying milk.', right: 'I went to the store to buy milk.', tip: 'Express a person\'s purpose with "to + V1", not "for + V-ing".' }
            ],
            related: ['gerunds-basics', 'gerund-vs-infinitive', 'bare-infinitive'],
            quiz: [
                {
                    prompt: 'Choose the right purpose phrase: "She saved money ___ a new tablet."',
                    options: ['for buying', 'to buy', 'buy'],
                    answer: 1,
                    explanation: 'Purpose uses "to + V1" ("to buy").'
                }
            ]
        },

        'gerund-vs-infinitive': {
            id: 'gerund-vs-infinitive',
            kind: 'grammar',
            catId: 'clauses-questions',
            cat: 'Verb Patterns, Clauses & Questions',
            color: 'blue',
            cefr: 'B2',
            title: 'Gerund vs Infinitive (Meaning Shifts)',
            summary: 'Verbs like stop, remember, forget, try, and regret take BOTH forms — but the MEANING flips completely between looking backward (V-ing) and looking forward (to V1).',
            keywords: ['stop', 'remember', 'forget', 'try', 'regret', 'meaning change', 'gerund vs infinitive'],
            signals: ['stop doing vs stop to do', 'remember doing vs to do', 'try doing'],
            table: {
                headers: ['Verb', '+ V-ing (Real / Past / Quit)', '+ to V1 (Task / Purpose / Future)'],
                rows: [
                    ['**stop**', 'Quit the habit (`stop smoking`)', 'Pause in order to (`stop to smoke`)'],
                    ['**remember**', 'Recall a past memory (`remember locking`)', 'Don\'t forget task (`remember to lock`)'],
                    ['**forget**', 'Forget a past event (`never forget seeing`)', 'Fail to do task (`forgot to bring`)'],
                    ['**try**', 'Experiment (`try restarting it`)', 'Make effort (`try to lift it`)']
                ]
            },
            examples: [
                { text: 'He **stopped checking** his phone and **stopped to greet** his neighbor.', note: 'Quit activity vs paused to do another action' }
            ],
            usage: [
                { title: 'Memory Hook', detail: 'V-ing = already happened or ongoing. `to V1` = next step pointing forward!' }
            ],
            mistakes: [
                { wrong: 'Please remember locking the door when you leave tonight.', right: 'Please remember to lock the door when you leave tonight.', tip: 'Future task / reminder always takes "remember to + V1".' }
            ],
            related: ['gerunds-basics', 'infinitives-to'],
            quiz: [
                {
                    prompt: 'What does "She stopped to buy coffee" mean?',
                    options: ['She quit drinking coffee forever.', 'She paused what she was doing in order to buy coffee.', 'She forgot to buy coffee.'],
                    answer: 1,
                    explanation: '"stop + to V1" gives the reason/purpose for pausing.'
                }
            ]
        },

        'bare-infinitive': {
            id: 'bare-infinitive',
            kind: 'grammar',
            catId: 'clauses-questions',
            cat: 'Verb Patterns, Clauses & Questions',
            color: 'blue',
            cefr: 'B1',
            title: 'Bare Infinitive (V1 Without "to")',
            summary: 'Drop "to" and use the plain base verb (V1) after modals, "do/does/did", "would rather", "had better", and causative "make / let" (+ object).',
            keywords: ['bare infinitive', 'make let', 'had better', 'would rather', 'base verb', 'no to'],
            signals: ['make me laugh', 'let us go', 'would rather', 'help (to)'],
            table: {
                headers: ['Trigger', 'Example'],
                rows: [
                    ['Modals', 'can **go**, must **check**, should **rest**'],
                    ['`make / let + object`', 'She **made us rewrite** it. / **Let me help**.'],
                    ['`had better / would rather`', 'I**\'d rather stay** home tonight.'],
                    ['Sense verbs (whole action)', 'I **saw her leave** at noon.']
                ]
            },
            examples: [
                { text: 'My teacher **let us use** dictionaries and **made everyone check** spelling.', note: 'Both "let" and "make" drop "to" in active voice' }
            ],
            usage: [
                { title: 'Passive "be made TO"', detail: 'When "make" turns passive, "to" comes back: "We were made **to** wait outside."' }
            ],
            mistakes: [
                { wrong: 'They let us to leave early, and I would rather to walk.', right: 'They let us leave early, and I would rather walk.', tip: 'Drop "to" after "let", "make", modals, and "would rather".' }
            ],
            related: ['causative-have-get', 'infinitives-to', 'modals-advice'],
            quiz: [
                {
                    prompt: 'Choose the right form: "That joke made the whole class ___."',
                    options: ['to laugh', 'laugh', 'laughing'],
                    answer: 1,
                    explanation: 'Active "make + object" always takes a bare infinitive ("laugh").'
                }
            ]
        },

        'rel-defining': {
            id: 'rel-defining',
            kind: 'grammar',
            catId: 'clauses-questions',
            cat: 'Verb Patterns, Clauses & Questions',
            color: 'blue',
            cefr: 'B1',
            title: 'Defining Relative Clauses (who / which / that / whose)',
            summary: 'Defining relative clauses give ESSENTIAL information to identify which person or thing you mean. They take NO commas, and "that" can replace "who/which".',
            keywords: ['relative clause', 'defining', 'who', 'which', 'that', 'whose', 'where', 'no comma'],
            signals: ['who', 'which', 'that', 'whose', 'where'],
            table: {
                headers: ['Relative Pronoun', 'Refers To', 'Example'],
                rows: [
                    ['**who / that**', 'People', 'The student **who won** is in Grade 9.'],
                    ['**which / that**', 'Things / animals', 'The app **that helps** us is free.'],
                    ['**whose**', 'Possession', 'The boy **whose bike** broke walked.'],
                    ['**where / when**', 'Places / times', 'The café **where we met** closed.']
                ]
            },
            examples: [
                { text: 'The dictionary **(that)** I bought yesterday fits inside my bag.', note: 'Omit the pronoun when it is the object of the relative clause' }
            ],
            usage: [
                { title: 'Zero Extra Pronoun!', detail: 'Never repeat "him/it" inside the clause: "the book that I read ~~it~~".' }
            ],
            mistakes: [
                { wrong: 'The woman who she teaches us lives next door.', right: 'The woman who teaches us lives next door.', tip: '"Who" already replaces "she" — never keep both!' }
            ],
            related: ['rel-non-defining', 'pronouns-subject-object'],
            quiz: [
                {
                    prompt: 'Choose the right connector: "That\'s the artist ___ painting won first prize."',
                    options: ['who', 'whose', 'which'],
                    answer: 1,
                    explanation: 'Possession ("her painting") always uses "whose".'
                }
            ]
        },

        'rel-non-defining': {
            id: 'rel-non-defining',
            kind: 'grammar',
            catId: 'clauses-questions',
            cat: 'Verb Patterns, Clauses & Questions',
            color: 'blue',
            cefr: 'B2',
            title: 'Non-Defining Relative Clauses (Extra Info)',
            summary: 'Add optional bonus information around an already-known noun using commas on BOTH sides. NEVER use "that" and never omit the relative pronoun.',
            keywords: ['non-defining', 'relative clause', 'commas', 'which', 'who', 'extra information'],
            signals: [', who ... ,', ', which ... ,', 'no "that"'],
            patterns: [
                { label: 'Structure', formula: 'Known Noun, + who / which / whose / where ..., + rest' }
            ],
            examples: [
                { text: 'Jakarta**, which is Indonesia\'s capital,** has vibrant night markets.', note: 'Delete the comma clause and the sentence still identifies Jakarta' },
                { text: 'Mr. Lee**, who retired last May,** still visits our school.', note: 'Use "who", never "that", after commas' }
            ],
            usage: [
                { title: 'Whole-Clause "which"', detail: 'Use ", which..." at the end to comment on the whole previous sentence: "He arrived early, which surprised us."' }
            ],
            mistakes: [
                { wrong: 'My mom, that loves gardening, grew these tomatoes.', right: 'My mom, who loves gardening, grew these tomatoes.', tip: 'Inside comma clauses (non-defining), "that" is NEVER allowed — use "who" or "which".' }
            ],
            related: ['rel-defining', 'discourse-linkers'],
            quiz: [
                {
                    prompt: 'Pick the correct non-defining sentence:',
                    options: ['Bali, that is famous for beaches, welcomes many visitors.', 'Bali, which is famous for beaches, welcomes many visitors.', 'Bali which is famous for beaches welcomes many visitors.'],
                    answer: 1,
                    explanation: 'Proper noun "Bali" needs commas around extra info, plus "which" (never "that").'
                }
            ]
        },

        'question-forms': {
            id: 'question-forms',
            kind: 'grammar',
            catId: 'clauses-questions',
            cat: 'Verb Patterns, Clauses & Questions',
            color: 'blue',
            cefr: 'A1',
            title: 'Question Forms (QUASM & Subject Questions)',
            summary: 'Most English questions follow QUASM: Question word + Auxiliary + Subject + Main verb. The exception is a Subject Question ("Who called you?"), which drops do/does/did.',
            keywords: ['question', 'quasm', 'wh-', 'who', 'what', 'do does did', 'subject question'],
            signals: ['QUASM', 'do/does/did', 'Who called...?', 'be inversion'],
            table: {
                headers: ['Question Type', 'Pattern', 'Example'],
                rows: [
                    ['Yes / No (`be`)', '`be + Subject + ...?`', '**Are** they ready?'],
                    ['Yes / No (main verb)', '`Do/Does/Did + S + V1?`', '**Did** she call?'],
                    ['Object Wh- (QUASM)', '`Wh + Aux + S + V1?`', '**Where did** he **go**?'],
                    ['Subject Wh- (no aux!)', '`Who/What + Verb?`', '**Who broke** the vase?']
                ]
            },
            examples: [
                { text: '**Who invited** Maya?  (Subject Q)  vs  **Who did Maya invite**? (Object Q)', note: 'Huge meaning difference depending on "did"!' }
            ],
            usage: [
                { title: 'QUASM Checklist', detail: 'Q (Where) · A (do) · S (you) · M (live)? Works for almost every tense!' }
            ],
            mistakes: [
                { wrong: 'Where you went yesterday, and who did call you?', right: 'Where did you go yesterday, and who called you?', tip: 'Add "did + V1" for object questions, and drop "did" for subject "Who called...?".' }
            ],
            related: ['question-tags', 'reported-questions', 'word-order-svo'],
            quiz: [
                {
                    prompt: 'Choose the right Subject Question (asking which person wrote the book):',
                    options: ['Who did write this book?', 'Who wrote this book?', 'Who was write this book?'],
                    answer: 1,
                    explanation: 'When "Who" IS the subject, keep normal statement order without "did".'
                }
            ]
        },

        'question-tags': {
            id: 'question-tags',
            kind: 'grammar',
            catId: 'clauses-questions',
            cat: 'Verb Patterns, Clauses & Questions',
            color: 'blue',
            cefr: 'B1',
            title: 'Question Tags & Short Answers',
            summary: 'Add a mini flipped question to the end of a statement to confirm info or invite agreement: positive statement → negative tag, negative statement → positive tag.',
            keywords: ['question tag', 'isn\'t it', 'don\'t you', 'aren\'t I', 'shall we', 'confirmation'],
            signals: ['isn\'t it?', 'don\'t they?', 'aren\'t I?', 'shall we?', 'will you?'],
            table: {
                headers: ['Statement', 'Tag Rule', 'Example'],
                rows: [
                    ['Positive', 'Negative aux + pronoun', 'She is ready, **isn\'t she**?'],
                    ['Negative (incl. never/hardly)', 'Positive aux + pronoun', 'He **never** quits, **does he**?'],
                    ['Special `I am...`', 'Always **aren\'t I?**', 'I\'m next, **aren\'t I**?'],
                    ['`Let\'s...`', 'Always **shall we?**', 'Let\'s begin, **shall we**?']
                ]
            },
            examples: [
                { text: 'You finished the homework, **didn\'t you**? — **Yes, I did!**', note: 'Mirror the auxiliary ("did") inside short answers' }
            ],
            usage: [
                { title: 'Intonation Changes Meaning', detail: 'Falling pitch = checking something you already expect. Rising pitch = genuinely asking.' }
            ],
            mistakes: [
                { wrong: 'She likes coffee, isn\'t it? / I\'m late, amn\'t I?', right: 'She likes coffee, doesn\'t she? / I\'m late, aren\'t I?', tip: 'Reuse the sentence\'s real auxiliary (do/does/did/be/have) and pronoun — never default to "isn\'t it".' }
            ],
            related: ['question-forms', 'verbs-main-aux'],
            quiz: [
                {
                    prompt: 'Choose the right tag: "They hardly ever miss class, ___?"',
                    options: ["don't they", 'do they', 'are they'],
                    answer: 1,
                    explanation: '"Hardly ever" makes the sentence negative, so add a positive tag ("do they?").'
                }
            ]
        },

        'discourse-linkers': {
            id: 'discourse-linkers',
            kind: 'grammar',
            catId: 'clauses-questions',
            cat: 'Verb Patterns, Clauses & Questions',
            color: 'blue',
            cefr: 'B2',
            title: 'Contrast, Cause & Result Linkers',
            summary: 'Choose the exact linker grammar: some take full clauses (`although`, `because`), some take nouns/V-ing (`despite`, `because of`), and sentence connectors take punctuation (`however,`, `therefore,`).',
            keywords: ['although', 'even though', 'despite', 'in spite of', 'however', 'because', 'because of', 'therefore'],
            signals: ['although', 'despite', 'in spite of', 'however', 'because of', 'therefore'],
            table: {
                headers: ['Function', '+ Clause (S + V)', '+ Noun / V-ing', 'New Sentence Connector'],
                rows: [
                    ['Contrast', 'although / even though / though', 'despite / in spite of', 'However, / Nevertheless,'],
                    ['Cause', 'because / since / as', 'because of / due to', '—'],
                    ['Result', 'so (+ clause)', '—', 'Therefore, / As a result,'],
                    ['Addition', '—', 'besides / in addition to', 'Moreover, / Furthermore,']
                ]
            },
            examples: [
                { text: '**Although** it rained, we played. = **Despite** the rain, we played.', note: 'Clause ("it rained") vs noun ("the rain")' },
                { text: 'The bus broke down. **Therefore,** we arrived late **because of** the delay.', note: 'Sentence linker + comma vs noun phrase cause' }
            ],
            usage: [
                { title: '"Despite the fact that"', detail: 'To put a full clause after "despite", add "the fact that" — or simply switch to "although".' }
            ],
            mistakes: [
                { wrong: 'Despite of it was raining, we went out.', right: 'Despite the rain, we went out. / Although it was raining, we went out.', tip: 'Never say "despite of" — "despite" stands alone before a noun or V-ing.' }
            ],
            related: ['pos-conjunctions-interjections', 'rel-non-defining'],
            quiz: [
                {
                    prompt: 'Choose the correct contrast linker: "___ being tired, he finished the presentation."',
                    options: ['Although', 'Despite', 'However'],
                    answer: 1,
                    explanation: '"Being tired" is a gerund phrase (not S + V), so use "Despite" (or "In spite of").'
                }
            ]
        }
    };

    window.GrammarTopicsAdvanced = {
        GROUPS,
        TOPICS
    };
})();
