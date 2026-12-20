/* ============================================================================
   GRAMMAR DIVER — CORE GRAMMAR TOPICS (A1–B2, 34 Topics / 6 Categories)
   Zero-build classic module exposing window.GrammarTopicsCore
   ============================================================================ */
(function () {
    'use strict';

    const GROUPS = [
        {
            id: 'parts-of-speech',
            color: 'green',
            label: 'Parts of Speech',
            subtitle: 'Building blocks of every sentence',
            icon: 'blocks',
            keys: ['pos-nouns', 'nouns-countable', 'verbs-main-aux', 'pos-adjectives', 'pos-adverbs', 'pos-conjunctions-interjections']
        },
        {
            id: 'articles',
            color: 'orange',
            label: 'Articles & Determiners',
            subtitle: 'a, an, the, quantifiers & pointers',
            icon: 'tag',
            keys: ['articles-a-an', 'articles-the', 'articles-zero', 'determiners-demonstratives', 'determiners-possessives', 'determiners-quantifiers']
        },
        {
            id: 'pronouns',
            color: 'blue',
            label: 'Pronouns',
            subtitle: 'Replacing nouns smoothly & naturally',
            icon: 'users',
            keys: ['pronouns-subject-object', 'pronouns-possessive', 'pronouns-reflexive', 'pronouns-indefinite', 'pronouns-dummy-it-there']
        },
        {
            id: 'adjectives-adverbs',
            color: 'pink',
            label: 'Adjectives & Adverbs',
            subtitle: 'Descriptions, comparisons & intensity',
            icon: 'sliders-horizontal',
            keys: ['adj-order', 'adj-comparatives', 'adj-superlatives', 'adj-ed-ing', 'adverbs-freq-manner', 'adv-too-enough-so-such']
        },
        {
            id: 'prepositions',
            color: 'green',
            label: 'Prepositions',
            subtitle: 'Time, place, movement & fixed pairs',
            icon: 'map-pin',
            keys: ['prep-time-in-on-at', 'prep-place-in-on-at', 'prep-movement', 'prep-for-since-during', 'prep-by-until', 'prep-dependent-patterns']
        },
        {
            id: 'agreement-order',
            color: 'orange',
            label: 'Agreement & Word Order',
            subtitle: 'Clear sentence structure & matching verbs',
            icon: 'align-left',
            keys: ['word-order-svo', 'sva-basics', 'sva-tricky', 'indirect-objects', 'used-to-family']
        }
    ];

    const TOPICS = {
        /* ==================== 1. PARTS OF SPEECH ==================== */
        'pos-nouns': {
            id: 'pos-nouns',
            kind: 'grammar',
            catId: 'parts-of-speech',
            cat: 'Parts of Speech',
            color: 'green',
            cefr: 'A1',
            title: 'Nouns (Types & Plurals)',
            summary: 'Nouns name people, places, things, ideas, or events. They can act as the subject or object of a sentence and often change form to show plural quantity.',
            keywords: ['noun', 'common', 'proper', 'abstract', 'concrete', 'plural', 'capital letter'],
            signals: ['teacher', 'London', 'freedom', 'children', 'boxes'],
            patterns: [
                { label: 'Regular plural', formula: 'noun + -s / -es / -ies' },
                { label: 'Proper nouns', formula: 'Always capitalized (e.g., Monday, Jakarta)' }
            ],
            table: {
                headers: ['Type', 'What It Names', 'Examples'],
                rows: [
                    ['Common', 'General people, places, things', 'city, book, doctor'],
                    ['Proper', 'Specific unique names (capitalized)', 'Tokyo, Sarah, Friday'],
                    ['Concrete', 'Things you can sense physically', 'apple, desk, music'],
                    ['Abstract', 'Ideas, feelings, or concepts', 'love, honesty, time'],
                    ['Irregular Plural', 'Do not follow the -s rule', 'child→children, mouse→mice, tooth→teeth']
                ]
            },
            examples: [
                { text: '**Sarah** visited **Paris** with three heavy **suitcases**.', note: 'Proper nouns + plural common noun' },
                { text: 'Good **honesty** builds lasting **trust** in a **classroom**.', note: 'Abstract nouns + concrete common noun' }
            ],
            usage: [
                { title: 'Subject or Object', detail: 'Nouns sit before verbs as subjects ("The cat sleeps") or after verbs/prepositions as objects ("She feeds the cat").' },
                { title: 'Spelling Plurals', detail: 'Add -es after s, sh, ch, x, z ("bus → buses"), and change consonant + y to -ies ("baby → babies").' }
            ],
            mistakes: [
                { wrong: 'I have two childs and three boxs.', right: 'I have two children and three boxes.', tip: 'Watch irregular plurals (children, feet, people) and add -es after -x/-ch/-sh.' }
            ],
            related: ['nouns-countable', 'articles-a-an', 'pronouns-subject-object'],
            quiz: [
                {
                    prompt: 'Which word is a proper noun that MUST start with a capital letter?',
                    options: ['mountain', 'wednesday', 'library'],
                    answer: 1,
                    explanation: 'Days of the week ("Wednesday") are proper nouns and always take a capital letter.'
                },
                {
                    prompt: 'Choose the correct plural of "city":',
                    options: ['citys', 'cities', 'cites'],
                    answer: 1,
                    explanation: 'Consonant + y drops the "y" and adds "-ies" → "cities".'
                }
            ]
        },

        'nouns-countable': {
            id: 'nouns-countable',
            kind: 'grammar',
            catId: 'parts-of-speech',
            cat: 'Parts of Speech',
            color: 'green',
            cefr: 'A1',
            title: 'Countable & Uncountable Nouns',
            summary: 'Countable nouns can be counted individually (one pen, two pens), while uncountable nouns represent masses, liquids, or abstract ideas and stay singular.',
            keywords: ['countable', 'uncountable', 'information', 'advice', 'furniture', 'water', 'plural'],
            signals: ['a few books', 'many chairs', 'some water', 'a piece of advice'],
            patterns: [
                { label: 'Countable', formula: 'a/an + singular  |  number + plural' },
                { label: 'Uncountable', formula: 'some/much + singular verb (no -s)' }
            ],
            table: {
                headers: ['Feature', 'Countable', 'Uncountable'],
                rows: [
                    ['Can add a/an?', 'Yes (`a coin`, `an idea`)', 'No (`a water` ✗)'],
                    ['Plural -s form?', 'Yes (`coins`, `ideas`)', 'No (`advices` ✗, `informations` ✗)'],
                    ['Verb agreement', 'Singular or plural', 'Always singular (`Money is...`)'],
                    ['How to count', 'One, two, three...', '`a glass of`, `a piece of`, `a loaf of`']
                ]
            },
            examples: [
                { text: 'She gave me **two useful pieces of advice** before the exam.', note: 'Count uncountable nouns using a unit phrase' },
                { text: 'There **is** not much **luggage** in the car today.', note: 'Uncountable "luggage" takes a singular verb' }
            ],
            usage: [
                { title: 'Common Uncountable Traps', detail: 'English treats advice, information, news, furniture, luggage, homework, and research as uncountable.' },
                { title: 'Dual-Meaning Nouns', detail: 'Some nouns switch meaning: "coffee" (liquid, uncountable) vs "two coffees" (two cups, countable).' }
            ],
            mistakes: [
                { wrong: 'He gave me many good advices and informations.', right: 'He gave me lots of good advice and information.', tip: 'Never add -s to advice, information, homework, or furniture.' }
            ],
            related: ['determiners-quantifiers', 'articles-a-an', 'sva-basics'],
            quiz: [
                {
                    prompt: 'Which sentence is grammatically correct?',
                    options: ['The news are exciting.', 'The news is exciting.', 'I have a news.'],
                    answer: 1,
                    explanation: '"News" is uncountable in English, so it always pairs with a singular verb ("is").'
                },
                {
                    prompt: 'How do you politely quantify "information"?',
                    options: ['three informations', 'three pieces of information', 'an information'],
                    answer: 1,
                    explanation: 'Use a partitive phrase like "a piece of" or "pieces of" with uncountable nouns.'
                }
            ]
        },

        'verbs-main-aux': {
            id: 'verbs-main-aux',
            kind: 'grammar',
            catId: 'parts-of-speech',
            cat: 'Parts of Speech',
            color: 'green',
            cefr: 'A1',
            title: 'Main, Auxiliary & Action Verbs',
            summary: 'Main verbs carry the core action or state, while auxiliary (helping) verbs — be, do, have — build questions, negatives, continuous tenses, and passive voice.',
            keywords: ['verb', 'auxiliary', 'helping verb', 'be', 'do', 'have', 'stative', 'dynamic'],
            signals: ['is running', 'do you know', 'have finished', 'seems happy'],
            patterns: [
                { label: 'Tense/Question', formula: 'Auxiliary (be/do/have) + S + Main Verb' },
                { label: 'Stative verbs', formula: 'Avoid -ing (know, like, belong, mean)' }
            ],
            table: {
                headers: ['Auxiliary', 'Main Job', 'Example'],
                rows: [
                    ['be (am/is/are/was/were)', 'Continuous & Passive', 'She **is** reading. / It **was** built.'],
                    ['do (do/does/did)', 'Simple questions, negatives & emphasis', '**Do** you live here? / He **didn\'t** go.'],
                    ['have (have/has/had)', 'Perfect tenses', 'We **have** met before.']
                ]
            },
            examples: [
                { text: '**Does** he **understand** the new instructions?', note: '"Does" helps form the question; "understand" is stative' },
                { text: 'They **have been** practicing all morning.', note: 'Two auxiliaries ("have" + "been") support the main verb' }
            ],
            usage: [
                { title: 'Action vs Stative', detail: 'Action verbs describe activities you can start and stop (run, cook). Stative verbs describe thoughts, feelings, or possession (believe, own, want).' },
                { title: 'One Aux Carries Tense', detail: 'In negatives and questions, the first auxiliary takes tense and agreement ("Did she go?" not "Did she went?").' }
            ],
            mistakes: [
                { wrong: 'I am knowing the answer right now.', right: 'I know the answer right now.', tip: 'Mental-state verbs like "know", "want", and "remember" take simple tenses, not continuous.' }
            ],
            related: ['presentCont', 'presentSimple', 'modals-ability'],
            quiz: [
                {
                    prompt: 'In "She has eaten lunch", which word is the auxiliary verb?',
                    options: ['She', 'has', 'eaten'],
                    answer: 1,
                    explanation: '"Has" is the helping verb forming Present Perfect; "eaten" is the main verb.'
                },
                {
                    prompt: 'Which verb is usually stative (rarely used with -ing)?',
                    options: ['belong', 'kick', 'build'],
                    answer: 0,
                    explanation: '"Belong" expresses ownership/state rather than an active movement.'
                }
            ]
        },

        'pos-adjectives': {
            id: 'pos-adjectives',
            kind: 'grammar',
            catId: 'parts-of-speech',
            cat: 'Parts of Speech',
            color: 'green',
            cefr: 'A1',
            title: 'Adjectives (Describing Nouns)',
            summary: 'Adjectives modify nouns or pronouns by describing quality, size, age, color, or feeling. English adjectives never take a plural -s.',
            keywords: ['adjective', 'describe', 'linking verb', 'plural', 'position'],
            signals: ['a bright room', 'very tall', 'feels cold', 'two red apples'],
            patterns: [
                { label: 'Before a noun', formula: 'a/an + Adjective + Noun' },
                { label: 'After linking verb', formula: 'be / look / seem / feel + Adjective' }
            ],
            examples: [
                { text: 'We found **two quiet** seats near the **big** window.', note: 'No plural -s on "quiet" even with plural "seats"' },
                { text: 'The soup smells **delicious** after simmering all afternoon.', note: 'Linking verb "smells" takes an adjective, not "deliciously"' }
            ],
            usage: [
                { title: 'Never Plural', detail: 'Say "three green chairs", never "three greens chairs".' },
                { title: 'Sense & Linking Verbs', detail: 'Use adjectives (not adverbs) after be, feel, taste, smell, sound, look, and become.' }
            ],
            mistakes: [
                { wrong: 'She bought three reds dresses.', right: 'She bought three red dresses.', tip: 'Only the noun ("dresses") changes to plural — adjectives stay unchanged.' }
            ],
            related: ['adj-order', 'adj-ed-ing', 'pos-adverbs'],
            quiz: [
                {
                    prompt: 'Which sentence correctly uses a linking verb + adjective?',
                    options: ['The music sounds loudly.', 'The music sounds loud.', 'Those music are louds.'],
                    answer: 1,
                    explanation: 'After linking verb "sounds", use the adjective "loud" to describe "music".'
                }
            ]
        },

        'pos-adverbs': {
            id: 'pos-adverbs',
            kind: 'grammar',
            catId: 'parts-of-speech',
            cat: 'Parts of Speech',
            color: 'green',
            cefr: 'A2',
            title: 'Adverbs (Modifying Actions & Degree)',
            summary: 'Adverbs describe how, when, where, how often, or to what degree something happens. Many end in -ly, though key ones like fast, hard, and well are irregular.',
            keywords: ['adverb', 'ly', 'well', 'fast', 'hard', 'manner', 'degree', 'very'],
            signals: ['carefully', 'always', 'very quickly', 'outside', 'well'],
            patterns: [
                { label: 'Regular adverb', formula: 'Adjective + -ly (slow → slowly)' },
                { label: 'Good vs Well', formula: 'good = adjective  |  well = adverb' }
            ],
            table: {
                headers: ['Kind', 'Question Answered', 'Examples'],
                rows: [
                    ['Manner', 'How?', 'slowly, carefully, well, fast'],
                    ['Frequency', 'How often?', 'always, usually, rarely, never'],
                    ['Time', 'When?', 'yesterday, soon, already, yet'],
                    ['Place', 'Where?', 'here, upstairs, everywhere'],
                    ['Degree', 'How much?', 'very, quite, really, extremely']
                ]
            },
            examples: [
                { text: 'He plays the piano **remarkably well** for his age.', note: '"remarkably" modifies adverb "well"' },
                { text: 'They walked **quickly** so they wouldn\'t miss the train.', note: '"quickly" modifies the verb "walked"' }
            ],
            usage: [
                { title: 'Irregular Adverbs', detail: '"fast", "hard", "late", and "early" look the same as adjectives. "Hardly" means "almost not" — completely different from "hard"!' },
                { title: 'Adjectives vs Adverbs', detail: 'Use adjectives with nouns ("a quick runner") and adverbs with verbs ("runs quickly").' }
            ],
            mistakes: [
                { wrong: 'She speaks English very good.', right: 'She speaks English very well.', tip: 'Use "well" (adverb) to describe how someone performs an action.' }
            ],
            related: ['adverbs-freq-manner', 'pos-adjectives', 'adv-too-enough-so-such'],
            quiz: [
                {
                    prompt: 'Choose the sentence with the correct meaning of working with effort:',
                    options: ['He works hardly every day.', 'He works hard every day.', 'He hard works every day.'],
                    answer: 1,
                    explanation: '"Hard" is both the adjective and adverb for strong effort; "hardly" means "barely/almost not".'
                }
            ]
        },

        'pos-conjunctions-interjections': {
            id: 'pos-conjunctions-interjections',
            kind: 'grammar',
            catId: 'parts-of-speech',
            cat: 'Parts of Speech',
            color: 'green',
            cefr: 'A2',
            title: 'Conjunctions & Interjections',
            summary: 'Conjunctions glue words, phrases, or clauses together (FANBOYS, because, although), while interjections express sudden feelings or reactions (Wow!, Oops!).',
            keywords: ['conjunction', 'fanboys', 'and', 'but', 'so', 'because', 'interjection', 'joining'],
            signals: ['and', 'but', 'or', 'so', 'because', 'Wow!'],
            patterns: [
                { label: 'FANBOYS', formula: 'For, And, Nor, But, Or, Yet, So' },
                { label: 'Subordinator', formula: 'because / although / when + S + V' }
            ],
            examples: [
                { text: 'I wanted to go outside, **but** it started pouring rain.', note: 'Comma + coordinating conjunction "but" joins two clauses' },
                { text: '**Oops!** I forgot my notebook **because** I rushed out.', note: 'Interjection + subordinating conjunction' }
            ],
            usage: [
                { title: 'Coordinate Equal Ideas', detail: 'Use "and" (add), "but/yet" (contrast), "or" (choice), and "so" (result) with a comma between full clauses.' },
                { title: 'Express Emotion Briefly', detail: 'Interjections ("Hey!", "Ouch!", "Aha!") stand outside normal sentence grammar in spoken or informal writing.' }
            ],
            mistakes: [
                { wrong: 'Although it was cold, but we walked to school.', right: 'Although it was cold, we walked to school.', tip: 'Never pair "although" and "but" in the same sentence — pick one contrast word.' }
            ],
            related: ['discourse-linkers', 'word-order-svo'],
            quiz: [
                {
                    prompt: 'Pick the word that shows a RESULT:',
                    options: ['but', 'so', 'or'],
                    answer: 1,
                    explanation: '"So" connects a cause to its result ("It rained, so we stayed inside").'
                }
            ]
        },

        /* ==================== 2. ARTICLES & DETERMINERS ==================== */
        'articles-a-an': {
            id: 'articles-a-an',
            kind: 'grammar',
            catId: 'articles',
            cat: 'Articles & Determiners',
            color: 'orange',
            cefr: 'A1',
            title: 'A / An (Indefinite Articles)',
            summary: 'Use "a" or "an" before a singular countable noun for a first mention, one non-specific example, or someone\'s job. Choose based on the next word\'s SOUND, not spelling.',
            keywords: ['a', 'an', 'indefinite article', 'vowel sound', 'consonant sound', 'hour', 'university'],
            signals: ['a book', 'an apple', 'an hour', 'a university', 'a doctor'],
            patterns: [
                { label: 'Consonant sound', formula: 'a + singular noun (/b, k, j, w.../)' },
                { label: 'Vowel sound', formula: 'an + singular noun (/æ, e, ɪ, ɒ, ʌ, aʊ.../)' }
            ],
            table: {
                headers: ['Sound Rule', 'Example', 'Why?'],
                rows: [
                    ['Normal consonant', '**a** teacher, **a** cat', 'Starts with consonant sound'],
                    ['Normal vowel', '**an** egg, **an** orange', 'Starts with vowel sound'],
                    ['"u" sounding /j/', '**a** university, **a** uniform', 'Starts with /j/ (like "you")'],
                    ['Silent "h"', '**an** hour, **an** honest man', 'Starts with vowel sound']
                ]
            },
            examples: [
                { text: 'I saw **an** owl sitting near **a** university gate.', note: 'First mention; sound governs a vs an' },
                { text: 'Wait **an** hour before opening the oven.', note: 'Silent "h" produces a vowel sound' }
            ],
            usage: [
                { title: 'First Mention', detail: 'Introduce a singular countable item for the first time before switching to "the".' },
                { title: 'Jobs & Rates', detail: 'Always include a/an for professions ("She is an engineer") and rates ("twice a week").' }
            ],
            mistakes: [
                { wrong: 'My brother is engineer at an university.', right: 'My brother is an engineer at a university.', tip: 'Include a/an before jobs, and say "a university" because it starts with a /j/ sound.' }
            ],
            related: ['articles-the', 'articles-zero', 'nouns-countable'],
            quiz: [
                {
                    prompt: 'Complete: "He gave me ___ honest answer."',
                    options: ['a', 'an', 'no article'],
                    answer: 1,
                    explanation: '"Honest" starts with a silent "h" vowel sound, so use "an".'
                },
                {
                    prompt: 'Which phrase is correct?',
                    options: ['an European country', 'a European country', 'a orange juice'],
                    answer: 1,
                    explanation: '"European" begins with the consonant /j/ sound → "a European country".'
                }
            ]
        },

        'articles-the': {
            id: 'articles-the',
            kind: 'grammar',
            catId: 'articles',
            cat: 'Articles & Determiners',
            color: 'orange',
            cefr: 'A1',
            title: 'The (Definite Article)',
            summary: 'Use "the" when both the speaker and listener know exactly which person, place, or thing is meant — or when only one exists.',
            keywords: ['the', 'definite article', 'specific', 'unique', 'superlative', 'second mention'],
            signals: ['the sun', 'the best', 'the door', 'the second time', 'in the morning'],
            patterns: [
                { label: 'Unique / Known', formula: 'the + singular / plural / uncountable noun' },
                { label: 'Superlatives', formula: 'the + tallest / most useful' }
            ],
            table: {
                headers: ['When to Use "the"', 'Example'],
                rows: [
                    ['Mentioned before', 'I bought a pen. **The** pen writes smoothly.'],
                    ['Unique in context', '**the** moon, **the** sky, **the** teacher (our class)'],
                    ['Superlatives & ordinals', '**the** best day, **the** first page'],
                    ['Rivers, oceans, plural countries', '**the** Nile, **the** Pacific, **the** Philippines']
                ]
            },
            examples: [
                { text: 'Please close **the** window behind **the** projector.', note: 'Shared classroom context — both know which one' },
                { text: '**The** shortest route crosses **the** Amazon River.', note: 'Superlative + river name' }
            ],
            usage: [
                { title: 'Shared Knowledge', detail: 'Use "the" when there is only one obvious choice in the room or conversation.' },
                { title: 'Specific Post-Modification', detail: 'Phrases like "the book **on my desk**" narrow the noun to one specific item.' }
            ],
            mistakes: [
                { wrong: 'She is best student in our class.', right: 'She is the best student in our class.', tip: 'Always place "the" before superlative adjectives.' }
            ],
            related: ['articles-a-an', 'articles-zero', 'adj-superlatives'],
            quiz: [
                {
                    prompt: 'Choose the best sentence: "I saw a dog outside. ___ dog looked lost."',
                    options: ['A', 'The', 'Ø (no article)'],
                    answer: 1,
                    explanation: 'Second mention of the same noun switches from "a" to "the".'
                }
            ]
        },

        'articles-zero': {
            id: 'articles-zero',
            kind: 'grammar',
            catId: 'articles',
            cat: 'Articles & Determiners',
            color: 'orange',
            cefr: 'A2',
            title: 'Zero Article (When to Omit Articles)',
            summary: 'Leave out a, an, and the when speaking about plural or uncountable nouns in general, plus meals, sports, languages, and most countries or cities.',
            keywords: ['zero article', 'no article', 'general', 'meals', 'sports', 'languages', 'countries'],
            signals: ['Coffee is warm', 'play football', 'eat breakfast', 'speak English'],
            patterns: [
                { label: 'General truths', formula: 'Ø + plural noun / uncountable noun' },
                { label: 'Fixed categories', formula: 'Ø + meals, sports, languages, most places' }
            ],
            table: {
                headers: ['Skip the Article', 'Example', 'Compare (Specific)'],
                rows: [
                    ['General plurals', '**Ø Books** help us learn.', '**The books** on your desk are new.'],
                    ['General uncountables', '**Ø Music** relaxes me.', '**The music** in this café is loud.'],
                    ['Meals & sports', 'eat **Ø lunch**, play **Ø tennis**', '**The lunch** you cooked was great.'],
                    ['Countries / languages', 'in **Ø Japan**, speak **Ø Spanish**', '**The United States**, **the UK** (plural/republic)']
                ]
            },
            examples: [
                { text: '**Dogs** are loyal, but **the dog** next door barks at night.', note: 'General plural vs one specific animal' },
                { text: 'We have **breakfast** at seven and study **English** until nine.', note: 'Meals and languages omit "the"' }
            ],
            usage: [
                { title: 'Institutions by Purpose', detail: 'Say "go to school / bed / hospital" for their main purpose; add "the" when visiting the building itself.' }
            ],
            mistakes: [
                { wrong: 'The life is better when you love the chocolate.', right: 'Life is better when you love chocolate.', tip: 'General abstract and uncountable concepts omit "the".' }
            ],
            related: ['articles-the', 'articles-a-an', 'nouns-countable'],
            quiz: [
                {
                    prompt: 'Pick the natural English sentence:',
                    options: ['I love the cats in general.', 'I love cats in general.', 'I love a cats in general.'],
                    answer: 1,
                    explanation: 'Plural nouns referring to all members in general take no article.'
                }
            ]
        },

        'determiners-demonstratives': {
            id: 'determiners-demonstratives',
            kind: 'grammar',
            catId: 'articles',
            cat: 'Articles & Determiners',
            color: 'orange',
            cefr: 'A1',
            title: 'Demonstratives (this / that / these / those)',
            summary: 'Demonstratives point to specific nouns by distance (near vs far) and number (singular vs plural), both in space and in time.',
            keywords: ['this', 'that', 'these', 'those', 'demonstrative', 'near', 'far', 'plural'],
            signals: ['this book', 'that house', 'these keys', 'those days'],
            table: {
                headers: ['Distance / Time', 'Singular', 'Plural'],
                rows: [
                    ['Near / Now', '**this** (this pen, this week)', '**these** (these pens, these days)'],
                    ['Far / Past', '**that** (that hill, that year)', '**those** (those hills, those shoes)']
                ]
            },
            examples: [
                { text: '**These** flashcards on my desk are for **this** afternoon\'s game.', note: 'Near & plural vs near & singular time' },
                { text: 'Do you remember **those** rainy afternoons in **that** old classroom?', note: 'Distant past time & place' }
            ],
            usage: [
                { title: 'Phone & Introductions', detail: 'Use "this" to introduce someone nearby ("This is Maya") or yourself on the phone.' }
            ],
            mistakes: [
                { wrong: 'This shoes are too small for me.', right: 'These shoes are too small for me.', tip: '"Shoes" is plural, so match with "these" (near) or "those" (far).' }
            ],
            related: ['pronouns-subject-object', 'articles-the'],
            quiz: [
                {
                    prompt: 'You are pointing across the street at two buses. You say:',
                    options: ['this buses', 'those buses', 'these buses'],
                    answer: 1,
                    explanation: 'Far away + plural uses "those".'
                }
            ]
        },

        'determiners-possessives': {
            id: 'determiners-possessives',
            kind: 'grammar',
            catId: 'articles',
            cat: 'Articles & Determiners',
            color: 'orange',
            cefr: 'A1',
            title: 'Possessive Determiners & Apostrophe -\'s',
            summary: 'Show ownership before a noun using possessive determiners (my, your, his, her, its, our, their) or by adding \'s to singular nouns and \' to regular plurals.',
            keywords: ['possessive', 'apostrophe', 'my', 'your', 'its', 'their', 'belong', 'whose'],
            signals: ['my bag', 'its tail', 'Maria\'s desk', 'the students\' books'],
            table: {
                headers: ['Owner Type', 'Rule', 'Example'],
                rows: [
                    ['Singular noun', 'noun + **\'s**', 'the teacher**\'s** marker'],
                    ['Plural ending in -s', 'noun + **\'**', 'the boy**s\'** lockers'],
                    ['Irregular plural', 'noun + **\'s**', 'the childr**en\'s** corner'],
                    ['It (no apostrophe!)', '**its** (owner) vs **it\'s** (it is)', 'The cat licked **its** paw.']
                ]
            },
            examples: [
                { text: '**Their** team finished first using **Anna\'s** clever strategy.', note: 'Possessive determiner + singular possessive \'s' },
                { text: 'The school updated **its** library and the **teachers\'** lounge.', note: '"its" has no apostrophe; plural "teachers\'" adds only \'' }
            ],
            usage: [
                { title: 'Never Double Up', detail: 'Use either "the" or a possessive determiner — never both ("the my bag" ✗).' }
            ],
            mistakes: [
                { wrong: 'The dog wagged it\'s tail happily.', right: 'The dog wagged its tail happily.', tip: '"it\'s" always means "it is" or "it has"; possession uses "its" without an apostrophe.' }
            ],
            related: ['pronouns-possessive', 'articles-the'],
            quiz: [
                {
                    prompt: 'Choose the right spelling for a coat belonging to three girls:',
                    options: ["the girl's coats", "the girls' coats", "the girls's coats"],
                    answer: 1,
                    explanation: 'Plural nouns ending in -s simply add an apostrophe after the s: "girls\'".'
                }
            ]
        },

        'determiners-quantifiers': {
            id: 'determiners-quantifiers',
            kind: 'grammar',
            catId: 'articles',
            cat: 'Articles & Determiners',
            color: 'orange',
            cefr: 'A2',
            title: 'Quantifiers (some / any / much / many / few / little)',
            summary: 'Quantifiers tell how much or how many without giving an exact number. Pick the right quantifier based on countable vs uncountable nouns and positive vs negative tone.',
            keywords: ['quantifier', 'some', 'any', 'much', 'many', 'few', 'a few', 'little', 'a little', 'lot of'],
            signals: ['some', 'any', 'much', 'many', 'a few', 'a little'],
            table: {
                headers: ['Quantifier', 'Noun Type', 'Nuance / Use'],
                rows: [
                    ['some', 'Both', 'Positive sentences, polite offers/requests'],
                    ['any', 'Both', 'Questions & negatives'],
                    ['many / few / a few', 'Countable plural', '`a few` = enough (positive); `few` = almost none'],
                    ['much / little / a little', 'Uncountable', '`a little` = some (positive); `little` = almost none'],
                    ['a lot of / lots of', 'Both', 'Friendly default in positive statements']
                ]
            },
            examples: [
                { text: 'I have **a few** questions, so do you have **a little** time?', note: 'Positive nuance for both countable and uncountable' },
                { text: 'We don\'t have **any** glue left, and there isn\'t **much** paper.', note: 'Negative clause uses "any" and "much"' }
            ],
            usage: [
                { title: 'Polite Offers Take "Some"', detail: 'Ask "Would you like some tea?" or "Could I borrow some pens?" even though it is a question.' }
            ],
            mistakes: [
                { wrong: 'How much students are in your class?', right: 'How many students are in your class?', tip: 'Use "many" with plural countable nouns ("students") and "much" with uncountable nouns ("time").' }
            ],
            related: ['nouns-countable', 'pronouns-indefinite'],
            quiz: [
                {
                    prompt: 'Pick the sentence that means "I am lucky — I still have enough money for lunch":',
                    options: ['I have little money.', 'I have a little money.', 'I have a few money.'],
                    answer: 1,
                    explanation: '"A little" + uncountable noun has a positive meaning ("some, enough").'
                }
            ]
        },

        /* ==================== 3. PRONOUNS ==================== */
        'pronouns-subject-object': {
            id: 'pronouns-subject-object',
            kind: 'grammar',
            catId: 'pronouns',
            cat: 'Pronouns',
            color: 'blue',
            cefr: 'A1',
            title: 'Subject & Object Pronouns',
            summary: 'Subject pronouns (I, you, he, she, it, we, they) perform the verb action; object pronouns (me, you, him, her, it, us, them) receive the action or follow a preposition.',
            keywords: ['pronoun', 'subject', 'object', 'me', 'him', 'her', 'us', 'them', 'I vs me'],
            signals: ['I/me', 'he/him', 'she/her', 'we/us', 'they/them'],
            table: {
                headers: ['Subject (before verb)', 'Object (after verb / prep)'],
                rows: [
                    ['I', 'me'],
                    ['you', 'you'],
                    ['he / she / it', 'him / her / it'],
                    ['we / they', 'us / them']
                ]
            },
            examples: [
                { text: '**They** invited **us** to sit with **them** during lunch.', note: 'Subject before verb; object after verb & preposition' },
                { text: 'Sarah and **I** handed the project to **him**.', note: 'Drop "Sarah and" to test: "I handed..." (correct!)' }
            ],
            usage: [
                { title: 'Compound Subject Test', detail: 'In "Tom and I/me went home", cover "Tom and" — you would say "I went home", not "me went home".' }
            ],
            mistakes: [
                { wrong: 'Please share the slides with Tom and I.', right: 'Please share the slides with Tom and me.', tip: 'After the preposition "with", use object pronoun "me" ("with me").' }
            ],
            related: ['pronouns-possessive', 'word-order-svo'],
            quiz: [
                {
                    prompt: 'Choose the right pronoun: "Between you and ___, this quiz is fun."',
                    options: ['I', 'me', 'my'],
                    answer: 1,
                    explanation: 'Prepositions like "between" always take object pronouns ("me").'
                }
            ]
        },

        'pronouns-possessive': {
            id: 'pronouns-possessive',
            kind: 'grammar',
            catId: 'pronouns',
            cat: 'Pronouns',
            color: 'blue',
            cefr: 'A1',
            title: 'Possessive Pronouns (mine, yours, theirs)',
            summary: 'Possessive pronouns replace the whole noun phrase to avoid repeating it. Unlike possessive determiners, they stand alone and never take an apostrophe.',
            keywords: ['possessive pronoun', 'mine', 'yours', 'his', 'hers', 'ours', 'theirs'],
            signals: ['mine', 'yours', 'hers', 'ours', 'theirs'],
            table: {
                headers: ['Determiner (+ noun)', 'Pronoun (stands alone)'],
                rows: [
                    ['my book', '**mine**'],
                    ['your pen', '**yours**'],
                    ['his / her bag', '**his / hers**'],
                    ['our / their turn', '**ours / theirs**']
                ]
            },
            examples: [
                { text: 'That red umbrella isn\'t **mine**; I think it is **hers**.', note: 'Replaces "my umbrella" and "her umbrella"' },
                { text: 'Their poster is taller than **ours**.', note: 'No apostrophe in "ours", "yours", or "theirs"' }
            ],
            usage: [
                { title: 'A Friend of Mine', detail: 'Use "of + possessive pronoun" for natural phrases like "a cousin of ours" or "a friend of mine".' }
            ],
            mistakes: [
                { wrong: 'This seat is your\'s, not her\'s.', right: 'This seat is yours, not hers.', tip: 'Possessive pronouns never use apostrophes!' }
            ],
            related: ['determiners-possessives', 'pronouns-subject-object'],
            quiz: [
                {
                    prompt: 'Complete: "We finished our chart. Did they finish ___?"',
                    options: ['their', 'theirs', "their's"],
                    answer: 1,
                    explanation: 'With no noun following, use the possessive pronoun "theirs" (no apostrophe).'
                }
            ]
        },

        'pronouns-reflexive': {
            id: 'pronouns-reflexive',
            kind: 'grammar',
            catId: 'pronouns',
            cat: 'Pronouns',
            color: 'blue',
            cefr: 'A2',
            title: 'Reflexive Pronouns (myself, themselves)',
            summary: 'Use reflexive pronouns when the subject and object are the exact same person/thing, or to emphasize someone did an action independently ("by myself").',
            keywords: ['reflexive', 'myself', 'yourself', 'himself', 'herself', 'itself', 'ourselves', 'themselves'],
            signals: ['by myself', 'hurt himself', 'enjoy yourselves', 'do it herself'],
            table: {
                headers: ['Singular', 'Plural'],
                rows: [
                    ['myself / yourself', 'ourselves / yourselves'],
                    ['himself / herself / itself', 'themselves']
                ]
            },
            examples: [
                { text: 'The students built the entire timeline **by themselves**.', note: '"by + reflexive" means alone / without help' },
                { text: 'Please help **yourselves** to extra worksheets!', note: 'Plural "you" takes "-selves"' }
            ],
            usage: [
                { title: 'Same Subject & Object', detail: 'Compare "Ben taught him" (another person) vs "Ben taught himself" (Ben learned alone).' },
                { title: 'Skip After Grooming Verbs', detail: 'Say "I woke up and washed" — avoid adding "myself" unless emphasizing surprise.' }
            ],
            mistakes: [
                { wrong: 'He fixed the printer all by hisself.', right: 'He fixed the printer all by himself.', tip: 'Standard forms are "himself" and "themselves" (never "hisself" or "theirselves").' }
            ],
            related: ['pronouns-subject-object', 'pronouns-indefinite'],
            quiz: [
                {
                    prompt: 'Choose the standard reflexive form for "they":',
                    options: ['theirselves', 'themselves', 'themself'],
                    answer: 1,
                    explanation: 'Always use "themselves" for plural "they".'
                }
            ]
        },

        'pronouns-indefinite': {
            id: 'pronouns-indefinite',
            kind: 'grammar',
            catId: 'pronouns',
            cat: 'Pronouns',
            color: 'blue',
            cefr: 'B1',
            title: 'Indefinite Pronouns (someone, anyone, nothing)',
            summary: 'Indefinite pronouns refer to unspecified people, things, or places. Words ending in -one, -body, and -thing always take a singular verb.',
            keywords: ['indefinite', 'someone', 'anyone', 'everyone', 'nobody', 'nothing', 'everything'],
            signals: ['everyone is', 'something new', 'nobody knows', 'anywhere'],
            table: {
                headers: ['Prefix', 'People', 'Things', 'Places'],
                rows: [
                    ['some- (positive/offer)', 'someone / somebody', 'something', 'somewhere'],
                    ['any- (question/neg)', 'anyone / anybody', 'anything', 'anywhere'],
                    ['no- (zero)', 'no one / nobody', 'nothing', 'nowhere'],
                    ['every- (all)', 'everyone / everybody', 'everything', 'everywhere']
                ]
            },
            examples: [
                { text: '**Everyone is** ready, and **nothing was** left behind.', note: 'Singular verbs "is" and "was" match indefinite pronouns' },
                { text: 'Did you hear **anything** strange **anywhere**?', note: 'Standard question uses any- compounds' }
            ],
            usage: [
                { title: 'Adjectives Follow Immediately', detail: 'Say "something interesting" or "someone brave", placing the adjective AFTER the pronoun.' },
                { title: 'Avoid Double Negatives', detail: 'Say "I didn\'t see anyone" or "I saw no one" — never "didn\'t see no one".' }
            ],
            mistakes: [
                { wrong: 'Everybody are happy with the new schedule.', right: 'Everybody is happy with the new schedule.', tip: '"Everybody", "everyone", and "someone" are always grammatically singular.' }
            ],
            related: ['sva-tricky', 'determiners-quantifiers'],
            quiz: [
                {
                    prompt: 'Choose the right verb: "Nobody ___ the password yet."',
                    options: ['know', 'knows', 'are knowing'],
                    answer: 1,
                    explanation: '"Nobody" takes a third-person singular verb ("knows").'
                }
            ]
        },

        'pronouns-dummy-it-there': {
            id: 'pronouns-dummy-it-there',
            kind: 'grammar',
            catId: 'pronouns',
            cat: 'Pronouns',
            color: 'blue',
            cefr: 'A2',
            title: 'Dummy Subjects (It is vs There is / are)',
            summary: 'English requires a subject in every clause. Use "there is/are" to introduce something that exists for the first time, and "it is" for time, weather, distance, and opinions.',
            keywords: ['dummy subject', 'there is', 'there are', 'it is', 'weather', 'time', 'exist'],
            signals: ['There is', 'There are', 'It is raining', 'It is 8 PM'],
            table: {
                headers: ['Use "There + be"', 'Use "It + be"'],
                rows: [
                    ['Introduce something new / location', 'Time, date, day (`It is Monday.`)'],
                    ['Match verb to the REAL noun after it', 'Weather (`It is sunny.`) & distance (`It is 2 km.`)'],
                    ['`There are two books on the shelf.`', '`It is important to practice daily.`']
                ]
            },
            examples: [
                { text: '**There are** three clouds outside, and **it is** chilly today.', note: 'Existence ("there are") vs weather ("it is")' },
                { text: '**It is** easy to review tenses when **there is** a clear timeline.', note: 'Dummy "it" + adjective + to-infinitive' }
            ],
            usage: [
                { title: 'Look Right to Match "There"', detail: 'Check the noun immediately following "there": singular/uncountable → "is", plural → "are".' }
            ],
            mistakes: [
                { wrong: 'Have many students in the library today.', right: 'There are many students in the library today.', tip: 'English does not use bare "have" to state existence — use "there is / there are".' }
            ],
            related: ['sva-tricky', 'infinitives-to'],
            quiz: [
                {
                    prompt: 'Complete: "___ raining heavily, so ___ no buses right now."',
                    options: ['There is / it is', 'It is / there are', 'It is / have'],
                    answer: 1,
                    explanation: 'Weather uses "It is"; existence of plural "buses" uses "there are".'
                }
            ]
        },

        /* ==================== 4. ADJECTIVES & ADVERBS ==================== */
        'adj-order': {
            id: 'adj-order',
            kind: 'grammar',
            catId: 'adjectives-adverbs',
            cat: 'Adjectives & Adverbs',
            color: 'pink',
            cefr: 'B1',
            title: 'Adjective Order (OSASCOMP)',
            summary: 'When stacking multiple adjectives before a noun, native speakers follow a predictable rhythm: Opinion → Size → Age → Shape → Color → Origin → Material → Purpose.',
            keywords: ['adjective order', 'osascomp', 'opinion', 'size', 'age', 'color', 'material'],
            signals: ['OSASCOMP', 'a lovely little old wooden box'],
            table: {
                headers: ['#', 'Category', 'Examples'],
                rows: [
                    ['1', 'Opinion', 'lovely, ugly, useful, delicious'],
                    ['2', 'Size', 'tiny, huge, short, tall'],
                    ['3', 'Age', 'new, old, ancient, young'],
                    ['4', 'Shape', 'round, square, flat, long'],
                    ['5', 'Color', 'red, blue, bright green'],
                    ['6', 'Origin', 'Indonesian, Japanese, French'],
                    ['7', 'Material', 'wooden, cotton, metal, plastic'],
                    ['8', 'Purpose', 'running (shoes), sleeping (bag)']
                ]
            },
            examples: [
                { text: 'She carried a **lovely small vintage leather** notebook.', note: 'Opinion → Size → Age → Material' },
                { text: 'He bought **new black running** shoes yesterday.', note: 'Age → Color → Purpose' }
            ],
            usage: [
                { title: 'Stick to 2–3 in Natural Writing', detail: 'Knowing OSASCOMP helps rank adjectives accurately, though natural sentences rarely stack more than three.' }
            ],
            mistakes: [
                { wrong: 'They live in a brick big old house.', right: 'They live in a big old brick house.', tip: 'Size ("big") comes before Age ("old"), and Material ("brick") sits closest to the noun.' }
            ],
            related: ['pos-adjectives', 'adj-comparatives'],
            quiz: [
                {
                    prompt: 'Choose the most natural adjective order:',
                    options: ['a wooden round beautiful table', 'a beautiful round wooden table', 'a round wooden beautiful table'],
                    answer: 1,
                    explanation: 'Opinion ("beautiful") → Shape ("round") → Material ("wooden").'
                }
            ]
        },

        'adj-comparatives': {
            id: 'adj-comparatives',
            kind: 'grammar',
            catId: 'adjectives-adverbs',
            cat: 'Adjectives & Adverbs',
            color: 'pink',
            cefr: 'A2',
            title: 'Comparatives (-er / more ... than)',
            summary: 'Use comparatives to compare two people, places, or things. Short adjectives add -er, longer ones use "more", and equal comparisons use "as ... as".',
            keywords: ['comparative', 'than', 'more', 'bigger', 'better', 'worse', 'as as'],
            signals: ['older than', 'more useful than', 'better than', 'as fast as'],
            table: {
                headers: ['Adjective Shape', 'Rule', 'Example'],
                rows: [
                    ['1 syllable', '+ -er (CVC doubles)', 'fast → **faster**, big → **bigger**'],
                    ['2 syllables ending in -y', '-y → -ier', 'happy → **happier**, easy → **easier**'],
                    ['2+ syllables (most)', '**more / less** + adj', '**more interesting**, **less crowded**'],
                    ['Irregular', 'Memorize core 3', 'good→**better**, bad→**worse**, far→**farther/further**']
                ]
            },
            examples: [
                { text: 'Today\'s route is **shorter** and **less noisy than** yesterday\'s.', note: 'Short -er + long less ... than' },
                { text: 'This quiz isn\'t **as difficult as** the midterm.', note: 'Negative equal comparison' }
            ],
            usage: [
                { title: 'Boosters & Softeners', detail: 'Modify comparatives with "much / far / a lot" (big gap) or "a bit / slightly" (small gap).' }
            ],
            mistakes: [
                { wrong: 'My laptop is more faster than yours.', right: 'My laptop is faster than yours.', tip: 'Never combine "more" with an "-er" ending — pick one!' }
            ],
            related: ['adj-superlatives', 'pos-adjectives'],
            quiz: [
                {
                    prompt: 'Choose the right comparative: "Health is ___ than money."',
                    options: ['more important', 'importanter', 'most important'],
                    answer: 0,
                    explanation: 'Long 3-syllable adjective "important" takes "more + adj" to compare two things.'
                }
            ]
        },

        'adj-superlatives': {
            id: 'adj-superlatives',
            kind: 'grammar',
            catId: 'adjectives-adverbs',
            cat: 'Adjectives & Adverbs',
            color: 'pink',
            cefr: 'A2',
            title: 'Superlatives (the -est / the most)',
            summary: 'Use superlatives to single out the #1 extreme inside a group of three or more. Always pair them with "the" (or a possessive like "my").',
            keywords: ['superlative', 'the most', 'the best', 'the worst', 'est', 'in vs of'],
            signals: ['the tallest', 'the most exciting', 'the best in', 'ever'],
            patterns: [
                { label: 'Short adjective', formula: 'the + adj-est (+ in place / of group)' },
                { label: 'Long adjective', formula: 'the most / least + adj (+ in / of)' }
            ],
            examples: [
                { text: 'That is **the funniest** story I have ever heard **in** my life.', note: 'Superlative pairs naturally with Present Perfect + "ever"' },
                { text: 'Of all three plans, Option B is **the most practical**.', note: 'Use "of" for plural sets/numbers, "in" for places/groups' }
            ],
            usage: [
                { title: 'Irregular Extremes', detail: 'Remember: good → the best, bad → the worst, far → the farthest/furthest.' }
            ],
            mistakes: [
                { wrong: 'She is the most tall student of the class.', right: 'She is the tallest student in the class.', tip: 'Short adjective "tall" takes "-est", and singular groups/places take "in" (not "of").' }
            ],
            related: ['adj-comparatives', 'articles-the'],
            quiz: [
                {
                    prompt: 'Complete: "Mount Everest is ___ mountain ___ the world."',
                    options: ['the most high / of', 'the highest / in', 'higher / in'],
                    answer: 1,
                    explanation: 'Use "the + highest" for a 1-syllable superlative and "in" before singular places like "the world".'
                }
            ]
        },

        'adj-ed-ing': {
            id: 'adj-ed-ing',
            kind: 'grammar',
            catId: 'adjectives-adverbs',
            cat: 'Adjectives & Adverbs',
            color: 'pink',
            cefr: 'B1',
            title: '-ed vs -ing Adjectives (bored vs boring)',
            summary: 'Participle adjectives ending in -ed describe how someone FEELS; endings in -ing describe the THING, person, or situation that CAUSES the feeling.',
            keywords: ['ed', 'ing', 'bored', 'boring', 'interested', 'interesting', 'tired', 'tiring', 'confused'],
            signals: ['bored / boring', 'excited / exciting', 'tired / tiring', 'surprised / surprising'],
            table: {
                headers: ['-ed (Feeling / Receiver)', '-ing (Cause / Source)'],
                rows: [
                    ['I felt **bored** during class.', 'The lecture was **boring**.'],
                    ['She is **interested** in robotics.', 'Robotics is **interesting**.'],
                    ['We were **confused** by rule 4.', 'Rule 4 looked **confusing**.']
                ]
            },
            examples: [
                { text: 'The students felt **excited** because the **exciting** game started.', note: 'Feelings (-ed) vs cause (-ing)' }
            ],
            usage: [
                { title: 'Quick People Rule Check', detail: 'A person can be "-ing" too! "He is boring" means he makes OTHER people feel bored.' }
            ],
            mistakes: [
                { wrong: 'I am very boring in this rainy weather.', right: 'I am very bored in this rainy weather.', tip: 'Describe your own inner feeling with "-ed" ("bored", "tired", "surprised").' }
            ],
            related: ['pos-adjectives', 'gerunds-basics'],
            quiz: [
                {
                    prompt: 'Choose the right pair: "After that ___ hike, we were totally ___."',
                    options: ['tired / tiring', 'tiring / tired', 'tiring / tiring'],
                    answer: 1,
                    explanation: 'The hike caused fatigue ("tiring"); we experienced the feeling ("tired").'
                }
            ]
        },

        'adverbs-freq-manner': {
            id: 'adverbs-freq-manner',
            kind: 'grammar',
            catId: 'adjectives-adverbs',
            cat: 'Adjectives & Adverbs',
            color: 'pink',
            cefr: 'A1',
            title: 'Adverbs of Frequency & Position',
            summary: 'Frequency adverbs (always, usually, often, sometimes, rarely, never) tell how regularly something happens. They sit BEFORE main verbs, but AFTER the verb "be".',
            keywords: ['frequency', 'always', 'usually', 'often', 'sometimes', 'never', 'rarely', 'position'],
            signals: ['always', 'usually', 'often', 'sometimes', 'seldom', 'never'],
            table: {
                headers: ['Adverb', 'Approx %', 'Placement Rule'],
                rows: [
                    ['always', '100%', 'Before main verb (`I always walk.`)'],
                    ['usually / normally', '80%', 'After `be` (`She is usually early.`)'],
                    ['often / frequently', '65%', 'Between auxiliary & main verb (`I have often tried.`)'],
                    ['sometimes / occasionally', '40%', 'Flexible: start, mid, or end'],
                    ['rarely / seldom / never', '0–10%', 'Already negative (no `not` with `never`!)']
                ]
            },
            examples: [
                { text: 'He **is never** late, and he **always reviews** his notes.', note: 'After "be", before action verb "reviews"' }
            ],
            usage: [
                { title: 'Time Phrases Go at the End', detail: 'Longer expressions like "every day" or "twice a week" go at the end (or front for emphasis).' }
            ],
            mistakes: [
                { wrong: 'She goes always to bed early.', right: 'She always goes to bed early.', tip: 'Place frequency adverbs directly before regular main verbs.' }
            ],
            related: ['presentSimple', 'pos-adverbs'],
            quiz: [
                {
                    prompt: 'Pick the sentence with correct adverb order:',
                    options: ['They always are friendly.', 'They are always friendly.', 'Always they are friendly.'],
                    answer: 1,
                    explanation: 'With the verb "be", place the frequency adverb AFTER am/is/are.'
                }
            ]
        },

        'adv-too-enough-so-such': {
            id: 'adv-too-enough-so-such',
            kind: 'grammar',
            catId: 'adjectives-adverbs',
            cat: 'Adjectives & Adverbs',
            color: 'pink',
            cefr: 'B1',
            title: 'too / enough / so / such',
            summary: 'Use "too" for excess (problem), "enough" for sufficient quantity (placed AFTER adjectives, BEFORE nouns), and "so / such ... that" for strong cause-and-effect.',
            keywords: ['too', 'enough', 'so', 'such', 'that', 'excess', 'degree'],
            signals: ['too cold', 'old enough', 'enough time', 'so loud that', 'such a good'],
            table: {
                headers: ['Pattern', 'Formula', 'Example'],
                rows: [
                    ['too (problem)', '`too` + adj/adv (+ `to V1`)', 'It\'s **too hot to drink**.'],
                    ['enough (adj)', 'adj/adv + `enough`', 'She is **tall enough** to reach.'],
                    ['enough (noun)', '`enough` + noun', 'We have **enough chairs**.'],
                    ['so ... that', '`so` + adj/adv + `that`', 'He spoke **so clearly that** all understood.'],
                    ['such ... that', '`such` + (a/an) + adj + noun + `that`', 'It was **such a fun trip that** we stayed longer.']
                ]
            },
            examples: [
                { text: 'The room was **so bright that** we turned the blinds down.', note: '"so" takes a standalone adjective' },
                { text: 'It\'s **such a useful app** — we have **enough examples** now!', note: '"such a/an" before noun phrase; "enough" before noun' }
            ],
            usage: [
                { title: '"Too" ≠ "Very"', detail: '"Very" simply boosts intensity (good or bad); "too" signals there is MORE than wanted.' }
            ],
            mistakes: [
                { wrong: 'She is enough smart to solve it, and it\'s so a nice day.', right: 'She is smart enough to solve it, and it\'s such a nice day.', tip: 'Put "enough" AFTER adjectives, and use "such a/an" before adjective + singular noun.' }
            ],
            related: ['pos-adverbs', 'infinitives-to'],
            quiz: [
                {
                    prompt: 'Complete: "He spoke ___ quickly ___ nobody took notes."',
                    options: ['such / that', 'so / that', 'too / that'],
                    answer: 1,
                    explanation: 'Standalone adverb "quickly" pairs with "so ... that".'
                }
            ]
        },

        /* ==================== 5. PREPOSITIONS ==================== */
        'prep-time-in-on-at': {
            id: 'prep-time-in-on-at',
            kind: 'grammar',
            catId: 'prepositions',
            cat: 'Prepositions',
            color: 'green',
            cefr: 'A1',
            title: 'Prepositions of Time (in / on / at)',
            summary: 'Think of a pyramid from wide to exact: IN for big time blocks (months, years, seasons), ON for specific days and dates, AT for exact clock times and short moments.',
            keywords: ['in', 'on', 'at', 'time', 'pyramid', 'clock', 'days', 'months', 'years'],
            signals: ['in 2026', 'in May', 'on Monday', 'on June 5th', 'at 7:30', 'at night'],
            table: {
                headers: ['Preposition', 'Size / Scope', 'Examples'],
                rows: [
                    ['**IN**', 'Centuries, years, seasons, months, parts of day', 'in 2026, in July, in summer, in the morning'],
                    ['**ON**', 'Days, dates, special days with "day"', 'on Friday, on May 3rd, on my birthday, on Monday morning'],
                    ['**AT**', 'Clock times, mealtimes, night, noon, weekend (UK)', 'at 8:00 AM, at noon, at night, at lunchtime']
                ]
            },
            examples: [
                { text: 'Class starts **at** 9:00 AM **on** Tuesdays **in** October.', note: 'Exact time → Day → Month' },
                { text: 'We reviewed everything **Ø** last night (no preposition!).', note: 'Skip in/on/at before next, last, this, every' }
            ],
            usage: [
                { title: 'No Preposition Words', detail: 'Omit in/on/at before "yesterday", "tomorrow", "today", "every", "last", "next", and "this".' },
                { title: 'Day Beats Part of Day', detail: 'Say "in the morning", BUT "on Monday morning" because the specific day leads.' }
            ],
            mistakes: [
                { wrong: 'My birthday is in April 12th, at the morning.', right: 'My birthday is on April 12th, in the morning.', tip: 'Dates take "on" and parts of the day take "in" (except "at night").' }
            ],
            related: ['prep-place-in-on-at', 'prep-for-since-during', 'prep-by-until'],
            quiz: [
                {
                    prompt: 'Choose the right trio: "The train leaves ___ 6 PM ___ Friday ___ December."',
                    options: ['at / on / in', 'on / in / at', 'in / at / on'],
                    answer: 0,
                    explanation: 'Clock time = at, day = on, month = in.'
                }
            ]
        },

        'prep-place-in-on-at': {
            id: 'prep-place-in-on-at',
            kind: 'grammar',
            catId: 'prepositions',
            cat: 'Prepositions',
            color: 'green',
            cefr: 'A1',
            title: 'Prepositions of Place (in / on / at & Position)',
            summary: 'Use IN for enclosed 3D spaces and cities/countries, ON for flat surfaces and streets, and AT for exact points, addresses, and event venues.',
            keywords: ['in', 'on', 'at', 'place', 'location', 'surface', 'next to', 'between', 'under'],
            signals: ['in the box', 'in Jakarta', 'on the wall', 'on Main Street', 'at the door'],
            table: {
                headers: ['Preposition', 'Spatial Idea', 'Examples'],
                rows: [
                    ['**IN**', 'Inside a container, room, city, country', 'in the bag, in the kitchen, in Japan'],
                    ['**ON**', 'Touching a surface, floors, screens, large transit', 'on the table, on the wall, on the 2nd floor, on the bus'],
                    ['**AT**', 'Specific dot/point, exact address, activity site', 'at the bus stop, at 12 Oak St, at school, at home']
                ]
            },
            examples: [
                { text: 'The marker is **in** the drawer, **under** the notes **on** my desk.', note: 'Enclosed space vs below vs surface' },
                { text: 'Meet me **at** the entrance **in** Jakarta\'s central station.', note: 'Specific meeting point inside a large city' }
            ],
            usage: [
                { title: 'Between vs Among', detail: '"Between" separates distinct items (usually 2); "among" describes being surrounded inside a group.' }
            ],
            mistakes: [
                { wrong: 'I arrived to the school on 8 AM and waited in the bus stop.', right: 'I arrived at the school at 8 AM and waited at the bus stop.', tip: 'Use "arrive at" (buildings/points) or "arrive in" (cities/countries) — never "arrive to".' }
            ],
            related: ['prep-time-in-on-at', 'prep-movement'],
            quiz: [
                {
                    prompt: 'Choose the right preposition: "The poster hangs ___ the classroom wall."',
                    options: ['in', 'on', 'at'],
                    answer: 1,
                    explanation: 'Flat surfaces (walls, tables, ceilings) always take "on".'
                }
            ]
        },

        'prep-movement': {
            id: 'prep-movement',
            kind: 'grammar',
            catId: 'prepositions',
            cat: 'Prepositions',
            color: 'green',
            cefr: 'A2',
            title: 'Prepositions of Movement (to / into / through / across)',
            summary: 'Movement prepositions show direction and path from one place to another — distinguish static location ("in") from entering motion ("into").',
            keywords: ['movement', 'direction', 'to', 'into', 'out of', 'through', 'across', 'along', 'towards'],
            signals: ['into', 'out of', 'across', 'through', 'over', 'along'],
            table: {
                headers: ['Preposition', 'Path Image', 'Example'],
                rows: [
                    ['to / towards', 'Destination / general direction', 'walk **to** school / head **towards** the gate'],
                    ['into / out of', 'Entering / leaving 3D space', 'step **into** the room / jump **out of** the car'],
                    ['across vs through', 'Surface vs 3D interior', 'swim **across** the lake / walk **through** the tunnel'],
                    ['along / past / over', 'Beside a line / going by / above', 'walk **along** the river / drive **past** the bank']
                ]
            },
            examples: [
                { text: 'He ran **through** the doorway and **across** the playground.', note: '3D opening vs open flat surface' },
                { text: 'They climbed **over** the fence to get **into** the yard.', note: 'Motion over obstacle + entering enclosed area' }
            ],
            usage: [
                { title: 'Skip "to" Before Home', detail: 'Say "go home", "come home", "drive home" — never "go to home".' }
            ],
            mistakes: [
                { wrong: 'Let\'s go to home after walking cross the tunnel.', right: 'Let\'s go home after walking through the tunnel.', tip: 'Omit "to" before "home", and use "through" when moving inside a 3D tunnel or forest.' }
            ],
            related: ['prep-place-in-on-at', 'prep-dependent-patterns'],
            quiz: [
                {
                    prompt: 'Pick the best preposition: "The bird flew ___ the open window."',
                    options: ['across', 'through', 'along'],
                    answer: 1,
                    explanation: 'Moving from outside to inside through a 3D frame uses "through".'
                }
            ]
        },

        'prep-for-since-during': {
            id: 'prep-for-since-during',
            kind: 'grammar',
            catId: 'prepositions',
            cat: 'Prepositions',
            color: 'green',
            cefr: 'B1',
            title: 'for / since / during / while',
            summary: 'All four connect actions to time: "for" counts duration, "since" pins a starting point, "during" precedes a noun period, and "while" introduces a full clause (S + V).',
            keywords: ['for', 'since', 'during', 'while', 'duration', 'starting point'],
            signals: ['for 2 hours', 'since 2020', 'during the movie', 'while I was cooking'],
            table: {
                headers: ['Word', 'Followed By', 'Answers', 'Example'],
                rows: [
                    ['**for**', 'length of time', 'How long?', 'for three years, for 20 minutes'],
                    ['**since**', 'starting point', 'From when?', 'since Monday, since 9 AM, since I left'],
                    ['**during**', 'noun event/period', 'When inside?', 'during the storm, during class'],
                    ['**while**', 'clause (S + V)', 'Simultaneous action', 'while she was reading']
                ]
            },
            examples: [
                { text: 'She has taught here **for** five years — ever **since** 2021.', note: 'Duration vs starting point with Present Perfect' },
                { text: 'Take notes **during** the video **while** the narrator explains.', note: '"during" + noun; "while" + S + V' }
            ],
            usage: [
                { title: 'Swap Test: during vs while', detail: 'If the words right after have a subject + verb, choose "while". If it is only a noun phrase, choose "during".' }
            ],
            mistakes: [
                { wrong: 'I stayed awake during I studied since three hours.', right: 'I stayed awake while I studied for three hours.', tip: 'Use "while" before a clause ("I studied") and "for" before a duration ("three hours").' }
            ],
            related: ['presentPerfect', 'presentPerfectCont', 'pastCont'],
            quiz: [
                {
                    prompt: 'Choose the right pair: "Nobody spoke ___ the exam, so he waited ___ two hours."',
                    options: ['while / since', 'during / for', 'during / since'],
                    answer: 1,
                    explanation: '"The exam" is a noun → "during". "Two hours" is a duration → "for".'
                }
            ]
        },

        'prep-by-until': {
            id: 'prep-by-until',
            kind: 'grammar',
            catId: 'prepositions',
            cat: 'Prepositions',
            color: 'green',
            cefr: 'B1',
            title: 'by / until / before / after',
            summary: '"By" sets a completion deadline (at or before that point). "Until" describes a continuous state or action that runs all the way up to a stopping point.',
            keywords: ['by', 'until', 'till', 'before', 'after', 'deadline'],
            signals: ['by Friday', 'until 5 PM', 'by the time', 'not until'],
            table: {
                headers: ['Word', 'Meaning', 'Example'],
                rows: [
                    ['**by**', 'No later than (deadline)', 'Send the file **by** Friday.'],
                    ['**until**', 'Continuing up to a stop', 'Wait here **until** Friday.'],
                    ['**before**', 'Earlier than (not on deadline)', 'Call me **before** noon.'],
                    ['**after**', 'Later than', 'Let\'s talk **after** class.']
                ]
            },
            examples: [
                { text: 'I will work on the slides **until** 4 PM so they are ready **by** 5 PM.', note: 'Ongoing action ("until") vs completion deadline ("by")' }
            ],
            usage: [
                { title: 'Compare With One Verb', detail: '"Finish by 6" = done at or before 6. "Study until 6" = keep studying right up to 6.' }
            ],
            mistakes: [
                { wrong: 'Please submit your homework until tomorrow morning.', right: 'Please submit your homework by tomorrow morning.', tip: 'Single-event deadlines ("submit", "finish", "arrive") take "by", not "until".' }
            ],
            related: ['futurePerfect', 'futurePerfectCont', 'prep-time-in-on-at'],
            quiz: [
                {
                    prompt: 'Choose the right word: "The shop stays open ___ 9 PM tonight."',
                    options: ['by', 'until', 'for'],
                    answer: 1,
                    explanation: 'A continuous state ("stays open") lasting up to a stopping time uses "until".'
                }
            ]
        },

        'prep-dependent-patterns': {
            id: 'prep-dependent-patterns',
            kind: 'grammar',
            catId: 'prepositions',
            cat: 'Prepositions',
            color: 'green',
            cefr: 'B2',
            title: 'Dependent Prepositions (Verb / Adj + Prep)',
            summary: 'Many English verbs, adjectives, and nouns always lock onto one specific preposition — learn them together as single chunks ("good at", "depend on", "reason for").',
            keywords: ['dependent preposition', 'good at', 'depend on', 'interested in', 'afraid of', 'listen to'],
            signals: ['depend on', 'good at', 'interested in', 'afraid of', 'apologize for'],
            table: {
                headers: ['Pattern Group', 'High-Frequency Chunks'],
                rows: [
                    ['Verb + Prep', '**depend on**, **listen to**, **apologize for**, **belong to**, **agree with**'],
                    ['Adj + Prep', '**good at**, **interested in**, **afraid of**, **proud of**, **responsible for**'],
                    ['Noun + Prep', '**reason for**, **solution to**, **effect on**, **increase in**']
                ]
            },
            examples: [
                { text: 'Our plan **depends on** everyone being **responsible for** one slide.', note: 'Fixed chunks + gerund after preposition' },
                { text: 'She is **interested in** joining and **good at** explaining rules.', note: 'Verbs after prepositions always take -ing' }
            ],
            usage: [
                { title: 'Verb After Prep → Gerund (-ing)', detail: 'Whenever a verb follows a preposition (good at + swim), use -ing ("good at swimming").' }
            ],
            mistakes: [
                { wrong: 'It depends of the weather; I\'m good in painting.', right: 'It depends on the weather; I\'m good at painting.', tip: 'Always say "depend on" and "good at" (and remember -ing after prepositions).' }
            ],
            related: ['gerunds-basics', 'prep-movement'],
            quiz: [
                {
                    prompt: 'Choose the right pair: "He apologized ___ arriving late because he\'s nervous ___ speaking."',
                    options: ['for / about', 'of / in', 'to / at'],
                    answer: 0,
                    explanation: 'Standard chunks: "apologize for" and "nervous about".'
                }
            ]
        },

        /* ==================== 6. AGREEMENT & WORD ORDER ==================== */
        'word-order-svo': {
            id: 'word-order-svo',
            kind: 'grammar',
            catId: 'agreement-order',
            cat: 'Agreement & Word Order',
            color: 'orange',
            cefr: 'A1',
            title: 'Basic Word Order (SVO + MPT)',
            summary: 'English statements follow Subject – Verb – Object order, keeping the verb and its object tightly together. Extra details usually follow Manner – Place – Time.',
            keywords: ['word order', 'svo', 'subject verb object', 'place time', 'manner'],
            signals: ['S + V + O', 'Manner → Place → Time'],
            patterns: [
                { label: 'Core statement', formula: 'Subject + Verb + Object' },
                { label: 'Extra details', formula: 'Manner + Place + Time (MPT)' }
            ],
            examples: [
                { text: '**Maya** **wrote** **a story** *quietly* *in the library* *yesterday*.', note: 'S + V + O + Manner + Place + Time' }
            ],
            usage: [
                { title: 'Don\'t Split Verb & Object', detail: 'Say "I like coffee very much" — never "I like very much coffee".' },
                { title: 'Fronting Time for Emphasis', detail: 'Time expressions can jump to the start: "Yesterday, Maya wrote a story in the library."' }
            ],
            mistakes: [
                { wrong: 'I speak very well English at school every day.', right: 'I speak English very well at school every day.', tip: 'Keep the object ("English") immediately after the verb ("speak").' }
            ],
            related: ['question-forms', 'indirect-objects', 'adverbs-freq-manner'],
            quiz: [
                {
                    prompt: 'Choose the natural English word order:',
                    options: ['She reads every evening books in bed.', 'She reads books in bed every evening.', 'She in bed reads books every evening.'],
                    answer: 1,
                    explanation: 'S (She) + V (reads) + O (books) + Place (in bed) + Time (every evening).'
                }
            ]
        },

        'sva-basics': {
            id: 'sva-basics',
            kind: 'grammar',
            catId: 'agreement-order',
            cat: 'Agreement & Word Order',
            color: 'orange',
            cefr: 'A1',
            title: 'Subject–Verb Agreement Basics',
            summary: 'The verb must match the subject in number. In Simple Present, singular third-person subjects (he, she, it, singular noun) add -s/-es to the verb.',
            keywords: ['subject verb agreement', 'singular', 'plural', 'third person', 's', 'es', 'doesn\'t'],
            signals: ['he works', 'they work', 'the dog is', 'the dogs are'],
            table: {
                headers: ['Subject', 'be (Present)', 'have', 'Main Verb'],
                rows: [
                    ['I', 'am', 'have', 'play / go'],
                    ['You / We / They / Plurals', 'are', 'have', 'play / go'],
                    ['He / She / It / Singular', '**is**', '**has**', 'play**s** / go**es**']
                ]
            },
            examples: [
                { text: 'My **sister works** downtown, while my **parents live** near the park.', note: 'Singular noun → -s; plural noun → base verb' },
                { text: 'A **box** of colorful markers **is** on the desk.', note: 'Ignore "of colorful markers"; real subject is singular "box"' }
            ],
            usage: [
                { title: 'Cross Out Prepositional Phrases', detail: 'Find the true head noun before "of/in/with" to pick the right verb form.' }
            ],
            mistakes: [
                { wrong: 'The colors of the flag looks bright.', right: 'The colors of the flag look bright.', tip: 'The subject is plural "colors", not singular "flag".' }
            ],
            related: ['presentSimple', 'sva-tricky', 'nouns-countable'],
            quiz: [
                {
                    prompt: 'Choose the right verb: "The teacher with twenty students ___ into the hall."',
                    options: ['walk', 'walks', 'are walking'],
                    answer: 1,
                    explanation: 'The head subject is singular "The teacher" → "walks".'
                }
            ]
        },

        'sva-tricky': {
            id: 'sva-tricky',
            kind: 'grammar',
            catId: 'agreement-order',
            cat: 'Agreement & Word Order',
            color: 'orange',
            cefr: 'B2',
            title: 'Tricky Subject–Verb Agreement',
            summary: 'Watch out for indefinite pronouns (everyone = singular), "neither ... nor" (match the closest subject), uncountable/plural-looking nouns (news, mathematics), and collective nouns.',
            keywords: ['tricky agreement', 'neither nor', 'either or', 'collective noun', 'everybody', 'a number of'],
            signals: ['neither...nor', 'a number of', 'the number of', 'everyone is'],
            table: {
                headers: ['Subject Pattern', 'Verb Form', 'Example'],
                rows: [
                    ['everyone / each / nobody', 'Singular', '**Each** student **has** a card.'],
                    ['either A or B / neither A nor B', 'Match CLOSER noun (B)', 'Neither the teacher nor the **boys are** ready.'],
                    ['`a number of` + plural', 'Plural (= several)', 'A number of books **are** missing.'],
                    ['`the number of` + plural', 'Singular (= the count)', 'The number of books **is** 40.'],
                    ['news / physics / economics', 'Singular', '**Physics is** fascinating.']
                ]
            },
            examples: [
                { text: '**The number of** applicants **is** rising, though neither Leo nor his **friends were** late.', note: '"the number of" → singular; "nor his friends" → plural' }
            ],
            usage: [
                { title: 'Collective Nouns (US vs UK)', detail: 'In American English, team/family/staff usually take singular verbs when acting as one unit.' }
            ],
            mistakes: [
                { wrong: 'Neither my friends nor my brother are coming.', right: 'Neither my friends nor my brother is coming.', tip: 'Match the verb to the closest subject ("my brother" → "is").' }
            ],
            related: ['sva-basics', 'pronouns-indefinite', 'pronouns-dummy-it-there'],
            quiz: [
                {
                    prompt: 'Choose the right verb: "The number of participants ___ doubled this year."',
                    options: ['have', 'has', 'are'],
                    answer: 1,
                    explanation: '"The number of" refers to one single count/figure, so it takes singular "has".'
                }
            ]
        },

        'indirect-objects': {
            id: 'indirect-objects',
            kind: 'grammar',
            catId: 'agreement-order',
            cat: 'Agreement & Word Order',
            color: 'orange',
            cefr: 'B1',
            title: 'Two Objects (give someone something)',
            summary: 'Ditransitive verbs (give, send, show, buy, make) can take two objects. You can place the person first without a preposition, or put the thing first plus "to / for".',
            keywords: ['indirect object', 'direct object', 'give', 'send', 'buy', 'explain', 'to vs for'],
            signals: ['give me a hand', 'buy her coffee', 'explain it to me'],
            patterns: [
                { label: 'Person first', formula: 'Verb + Person + Thing (no to/for)' },
                { label: 'Thing first', formula: 'Verb + Thing + to/for + Person' }
            ],
            examples: [
                { text: 'I **sent Maya the link**. = I **sent the link to Maya**.', note: 'Transfer verbs (give, send, tell, show) use "to"' },
                { text: 'He **bought us snacks**. = He **bought snacks for us**.', note: 'Benefit verbs (buy, cook, make, find) use "for"' }
            ],
            usage: [
                { title: '"Explain" Exception!', detail: 'Never say "explain me the rule" — always use "explain the rule **to me**" (same for describe, say, suggest).' }
            ],
            mistakes: [
                { wrong: 'Could you explain me this grammar rule?', right: 'Could you explain this grammar rule to me?', tip: '"Explain", "suggest", and "describe" MUST use "to + person".' }
            ],
            related: ['word-order-svo', 'pronouns-subject-object'],
            quiz: [
                {
                    prompt: 'Pick the grammatically correct sentence:',
                    options: ['She suggested me a great book.', 'She suggested a great book to me.', 'She gave to me a pen.'],
                    answer: 1,
                    explanation: '"Suggest" requires "to + person": "suggested a great book to me".'
                }
            ]
        },

        'used-to-family': {
            id: 'used-to-family',
            kind: 'grammar',
            catId: 'agreement-order',
            cat: 'Agreement & Word Order',
            color: 'orange',
            cefr: 'B1',
            title: 'used to / be used to / get used to',
            summary: 'These look alike but mean very different things: "used to + V1" = past habit that ended; "be used to + V-ing/noun" = already comfortable with; "get used to" = becoming comfortable over time.',
            keywords: ['used to', 'be used to', 'get used to', 'past habit', 'accustomed'],
            signals: ['used to + V1', 'be used to + V-ing', 'get used to + V-ing'],
            table: {
                headers: ['Structure', 'Followed By', 'Meaning'],
                rows: [
                    ['**used to**', 'Base verb (`V1`)', 'Past habit or state that stopped'],
                    ['**be used to**', 'Noun / `V-ing`', 'Already familiar & comfortable with'],
                    ['**get used to**', 'Noun / `V-ing`', 'Process of adapting to something new']
                ]
            },
            examples: [
                { text: 'I **used to wake up** late, so I\'m still **getting used to starting** at 7 AM.', note: 'Past habit (V1) vs adapting now (V-ing)' },
                { text: 'She **is used to teaching** large classes on projectors.', note: 'Already comfortable with → V-ing' }
            ],
            usage: [
                { title: 'Negative & Question Form', detail: 'For past habits, drop the "d" after did/didn\'t: "Did you use to live there?" / "I didn\'t use to like tea."' }
            ],
            mistakes: [
                { wrong: 'I am used to wake up early now.', right: 'I am used to waking up early now.', tip: 'After "be/get used to", "to" is a preposition — follow it with a noun or V-ing!' }
            ],
            related: ['pastSimple', 'gerunds-basics', 'bare-infinitive'],
            quiz: [
                {
                    prompt: 'Complete: "He works night shifts now, so he\'s ___ sleeping in the daytime."',
                    options: ['used to', 'use to', 'using to'],
                    answer: 0,
                    explanation: '"be + used to + V-ing" means already accustomed to something.'
                }
            ]
        }
    };

    window.GrammarTopicsCore = {
        GROUPS,
        TOPICS
    };
})();
