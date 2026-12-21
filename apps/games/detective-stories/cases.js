/* ============================================================================
   DETECTIVE STORIES — STARTER CASE PACK & ESL PROMPTS
   10 original, classroom-safe, proofread lateral-thinking mysteries (A1–B2).
   ============================================================================ */

(function (global) {
  'use strict';

  const QUESTION_STARTERS = [
    'Did he/she ',
    'Was there ',
    'Is it about ',
    'Does it matter ',
    'Could they ',
    'Were they ',
    'Was the ',
    'Is he/she '
  ];

  const DEFAULT_CASES = [
    {
      id: 'case-1',
      slug: 'the-tiny-orange-survivor',
      title: 'The Tiny Orange Survivor',
      cefr: 'A1',
      genre: 'Everyday',
      minutes: 5,
      origin: 'Human-Written',
      rating: 4.8,
      premise: 'Two friends walk into a dry living room. Ten minutes later, they stand beside broken glass and a puddle of water. A tiny orange friend is gasping for air.',
      clues: [
        'The friends were playing catch indoors.',
        'Nobody got hurt, and nobody dropped a drink.',
        'The orange friend normally lives inside the glass.'
      ],
      answer: 'They accidentally broke a round fishbowl while playing catch indoors. The tiny orange friend is their pet goldfish, which needs to be put back in water right away.',
      nudge: 'Think about what kind of glass object holds both water and a living pet.',
      yesTerms: ['fish', 'goldfish', 'pet', 'animal', 'bowl', 'fishbowl', 'tank', 'aquarium', 'water', 'play', 'ball', 'catch', 'accident', 'break', 'broke', 'living room', 'breathe', 'air', 'glass'],
      noTerms: ['human', 'person', 'baby', 'cat', 'dog', 'murder', 'kill', 'cup', 'drink', 'window', 'door', 'rain', 'hurt', 'blood', 'poison', 'on purpose'],
      solvedTerms: ['goldfish', 'fishbowl', 'pet fish', 'fish tank', 'broken bowl', 'broke the bowl']
    },
    {
      id: 'case-2',
      slug: 'the-polite-rule-breaker',
      title: 'The Polite Rule-Breaker',
      cefr: 'A1',
      genre: 'City & Travel',
      minutes: 5,
      origin: 'Human-Written',
      rating: 4.7,
      premise: 'A bus driver crosses a red light, passes a "No Entry" sign, and walks the wrong way down a one-way street. A police officer watches closely, smiles, and writes no ticket.',
      clues: [
        'The officer was doing their job properly.',
        'Look carefully at the action words in the story.',
        'The bus driver left something big parked at the station.'
      ],
      answer: 'The bus driver was walking on foot, not driving a bus. Pedestrians can walk down one-way streets.',
      nudge: 'Check the exact verb in the story: driving or walking?',
      yesTerms: ['walk', 'walking', 'foot', 'pedestrian', 'sidewalk', 'off duty', 'break', 'no bus', 'without bus', 'alone', 'job', 'law', 'legal', 'allowed', 'parked'],
      noTerms: ['driving', 'in the bus', 'inside the bus', 'vehicle', 'car', 'bike', 'bribe', 'friend', 'family', 'corrupt', 'blind', 'sleeping', 'emergency', 'ambulance', 'chasing'],
      solvedTerms: ['walking', 'on foot', 'pedestrian', 'not driving']
    },
    {
      id: 'case-3',
      slug: 'the-sixth-floor-walk',
      title: 'The Sixth-Floor Walk',
      cefr: 'A2',
      genre: 'Daily Life',
      minutes: 6,
      origin: 'Human-Written',
      rating: 4.9,
      premise: 'Every sunny morning, Leo rides the elevator from Floor 12 down to Floor 1. Every sunny evening, he rides only to Floor 6 and walks up the stairs. On rainy days, he rides all the way to Floor 12.',
      clues: [
        'Leo likes taking the elevator — he hates walking up six flights of stairs.',
        'On sunny days, Leo carries nothing in his hands.',
        'He uses an object he carries only in bad weather.'
      ],
      answer: 'Leo is too short to reach button 12 in the elevator. He can only press up to Floor 6 — except on rainy days, when he uses his umbrella to press button 12.',
      nudge: 'Compare Leo’s height and what he holds on a rainy day.',
      yesTerms: ['short', 'height', 'small', 'child', 'kid', 'reach', 'button', 'buttons', 'umbrella', 'object', 'tool', 'stick', 'rain', 'weather', 'press', 'touch', 'floor 12', 'floor 6', 'elevator', 'tall'],
      noTerms: ['exercise', 'workout', 'broken', 'ghost', 'scared', 'friend', 'neighbor', 'dog', 'coat', 'boots', 'wet', 'power', 'electricity', 'morning', 'money'],
      solvedTerms: ['too short', 'reach the button', 'press with umbrella', 'uses his umbrella', 'umbrella', 'short']
    },
    {
      id: 'case-4',
      slug: 'the-melting-prank',
      title: 'The Melting Prank',
      cefr: 'A2',
      genre: 'Food & Cafe',
      minutes: 7,
      origin: 'Human-Written',
      rating: 4.6,
      premise: 'Two cousins order identical glasses of iced tea poured from the exact same pitcher. Mia drinks three glasses quickly and smiles. Dan sips one glass very slowly and spits it out: "It’s horribly sour!"',
      clues: [
        'The liquid tea itself was perfectly normal and sweet.',
        'Something else inside both glasses changed over time.',
        'Speed mattered more than quantity.'
      ],
      answer: 'A prankster froze super-sour lemon-vinegar juice inside the ice cubes. Mia drank so fast the ice didn’t melt; Dan sipped slowly so the sour ice melted into his tea.',
      nudge: 'Besides the liquid tea, what else sits inside a glass of iced tea?',
      yesTerms: ['ice', 'cube', 'cubes', 'melt', 'melted', 'melting', 'frozen', 'lemon', 'vinegar', 'sour', 'time', 'slow', 'fast', 'speed', 'prank', 'trick', 'glass', 'inside'],
      noTerms: ['poison', 'allergy', 'allergic', 'sick', 'different pitcher', 'sugar', 'cup', 'straw', 'spoil', 'old', 'milk', 'teeth', 'medicine', 'hot'],
      solvedTerms: ['ice cube', 'ice cubes', 'ice melted', 'melted ice', 'frozen lemon', 'frozen juice']
    },
    {
      id: 'case-5',
      slug: 'the-outside-mess',
      title: 'The Outside Mess',
      cefr: 'A2',
      genre: 'School',
      minutes: 6,
      origin: 'Human-Written',
      rating: 4.7,
      premise: 'A student runs to the principal: "A stranger outside threw a ball and broke our classroom window!" The principal steps inside the empty classroom, looks down for two seconds, and knows the ball was kicked from inside.',
      clues: [
        'The principal didn’t even look outside at the street.',
        'Think about physics and where broken pieces fall.',
        'If something hits glass from outside, pieces push inward.'
      ],
      answer: 'All the shattered glass was lying outside on the playground instead of inside on the classroom floor — proving the window was hit from the inside.',
      nudge: 'Ask where the broken glass fell!',
      yesTerms: ['glass', 'pieces', 'shards', 'floor', 'outside', 'inside', 'playground', 'fall', 'fell', 'direction', 'broken', 'shatter', 'physics', 'window', 'ground', 'missing'],
      noTerms: ['camera', 'video', 'witness', 'saw', 'shoe', 'footprint', 'ball', 'name', 'color', 'blood', 'teacher', 'locked', 'open', 'mud'],
      solvedTerms: ['glass outside', 'no glass inside', 'shards outside', 'glass on the playground', 'glass fell outside', 'glass was outside']
    },
    {
      id: 'case-6',
      slug: 'the-reading-storm',
      title: 'The Reading Storm',
      cefr: 'B1',
      genre: 'Daily Life',
      minutes: 8,
      origin: 'Human-Written',
      rating: 4.8,
      premise: 'A thunderstorm knocks out every light in a windowless city library. It is pitch black. Everyone closes their books and complains — except Nadia, who calmly finishes three more chapters with no flashlight, phone, or candle.',
      clues: [
        'Nadia was not wearing night-vision goggles or any device.',
        'Her book felt very different from everyone else’s books.',
        'She used her sense of touch instead of her eyes.'
      ],
      answer: 'Nadia is blind and was reading a Braille book with her fingers, so she did not need light.',
      nudge: 'Does Nadia need her eyes to read her book?',
      yesTerms: ['blind', 'braille', 'fingers', 'hands', 'touch', 'feel', 'dots', 'raised', 'dark', 'see', 'eyes', 'light', 'special book', 'book'],
      noTerms: ['phone', 'flashlight', 'candle', 'lamp', 'goggles', 'night vision', 'audio', 'headphones', 'memorized', 'window', 'lightning', 'magic', 'sleep', 'picture'],
      solvedTerms: ['blind', 'braille']
    },
    {
      id: 'case-7',
      slug: 'the-dream-warning',
      title: 'The Dream Warning',
      cefr: 'B1',
      genre: 'Workplace',
      minutes: 8,
      origin: 'Human-Written',
      rating: 4.9,
      premise: 'At sunrise, a night security guard rushes to wake up the station manager: "Don’t run the 7 AM train! I dreamed the bridge collapsed!" The manager inspects the bridge, discovers a crack, gives the guard a thank-you envelope, and fires him on the spot.',
      clues: [
        'The guard actually saved lives and did not cause the crack.',
        'Focus on the exact job title of the guard.',
        'How can you have a dream during your work shift?'
      ],
      answer: 'He was a NIGHT guard — dreaming during the night meant he was sleeping on duty, so the manager thanked him for the warning but fired him for falling asleep.',
      nudge: 'To have a dream at night, what must the night guard have been doing?',
      yesTerms: ['sleep', 'sleeping', 'asleep', 'nap', 'dream', 'night', 'duty', 'shift', 'job', 'awake', 'guard', 'fire', 'fired', 'rule', 'mistake', 'work'],
      noTerms: ['cause', 'crack', 'bomb', 'destroy', 'lie', 'lying', 'criminal', 'late', 'drunk', 'sick', 'steal', 'money', 'train', 'angry', 'jealous'],
      solvedTerms: ['sleeping on duty', 'asleep', 'fell asleep', 'sleeping at work', 'sleeping on the job', 'was sleeping']
    },
    {
      id: 'case-8',
      slug: 'the-two-barbers',
      title: 'The Two Barbers',
      cefr: 'B1',
      genre: 'Logic',
      minutes: 7,
      origin: 'Human-Written',
      rating: 4.8,
      premise: 'A small town has only two barbershops. Shop A is spotless, and its barber has a stylish, crisp haircut. Shop B is messy with hair on the floor, and its barber has a terrible, uneven haircut. A smart traveler walks straight into Shop B.',
      clues: [
        'The traveler definitely wanted the best haircut possible.',
        'Ask yourself: Who cuts a barber’s hair?',
        'There are only TWO barbers in the entire town.'
      ],
      answer: 'Barbers don’t cut their own hair — they cut each other’s! The messy barber in Shop B gave the barber in Shop A that great haircut, and Shop B is busy with customers’ hair on the floor.',
      nudge: 'If there are only two barbers, who cut Barber A’s stylish hair?',
      yesTerms: ['each other', 'cut', 'barber', 'haircut', 'busy', 'customers', 'popular', 'floor', 'messy', 'good', 'skill', 'own hair', 'other barber', 'two'],
      noTerms: ['cheaper', 'cheap', 'price', 'money', 'friend', 'family', 'close', 'closed', 'mirror', 'blind', 'wife', 'robot', 'accident', 'hat'],
      solvedTerms: ['each other', 'cut each other', 'barber b cut barber a', 'other barber']
    },
    {
      id: 'case-9',
      slug: 'the-five-games',
      title: 'The Five Games',
      cefr: 'B2',
      genre: 'Logic',
      minutes: 8,
      origin: 'Human-Written',
      rating: 4.7,
      premise: 'Two friends play five complete games of chess in a single afternoon. There are no draws, no cheating, and no skipped turns. At the end of the afternoon, BOTH friends have won exactly three games.',
      clues: [
        'Add the total wins together: 3 + 3 = 6 wins across 5 games.',
        'That sounds impossible only if you assume one hidden fact.',
        'Did the story ever say who their opponents were?'
      ],
      answer: 'The two friends were NOT playing against each other — they were playing different opponents at a chess club or tournament!',
      nudge: 'Challenge your assumption: did they play each other?',
      yesTerms: ['different', 'other', 'opponent', 'opponents', 'each other', 'separate', 'tournament', 'club', 'people', 'stranger', 'together', 'same game', 'against'],
      noTerms: ['cheat', 'lie', 'draw', 'tie', 'math', 'wrong', 'broken', 'time', 'speed', 'computer', 'online', 'team', 'partner'],
      solvedTerms: ['not playing each other', 'different opponents', 'other people', 'did not play each other', "didn't play each other"]
    },
    {
      id: 'case-10',
      slug: 'the-three-night-stay',
      title: 'The Three-Night Stay',
      cefr: 'B2',
      genre: 'Wordplay',
      minutes: 6,
      origin: 'Human-Written',
      rating: 4.9,
      premise: 'A traveler rides into town on Friday, sleeps peacefully at an inn for three full nights, and rides away on Friday — without time travel or breaking the calendar.',
      clues: [
        'The week still has seven normal days.',
        'Look carefully at the phrase "rides into town on Friday".',
        'Friday is not a day of the week in this story.'
      ],
      answer: 'Her horse (or bike/motor) is named "Friday"!',
      nudge: 'What else could have the name "Friday"?',
      yesTerms: ['name', 'named', 'horse', 'animal', 'bike', 'motorcycle', 'ride', 'riding', 'friday', 'not a day', 'word', 'inn', 'three nights'],
      noTerms: ['time travel', 'calendar', 'clock', 'magic', 'dream', 'week', 'next week', 'monday', 'tuesday', 'sunday', 'holiday', 'lie', 'dead'],
      solvedTerms: ['horse', 'named friday', 'name is friday', 'bike is named friday']
    }
  ];

  const BULK_IMPORT_TEMPLATE = [
    'TITLE: The Midnight Umbrella',
    'CEFR: A2',
    'GENRE: Everyday',
    'MINUTES: 6',
    'PREMISE: Mia walks two kilometers in heavy rain without a coat or hat, yet not a single hair on her head gets wet.',
    'CLUE 1: She did not carry an umbrella.',
    'CLUE 2: Think about what Mia looks like.',
    'CLUE 3: There is nothing on top of her head to get wet.',
    'ANSWER: Mia is bald — she has no hair!',
    'NUDGE: Does the story say she has hair?',
    'YES: hair, bald, head, shaved, none',
    'NO: umbrella, hat, coat, roof, car, inside',
    'SOLVED: bald, no hair, shaved head',
    '---',
    'TITLE: The Quiet Call',
    'CEFR: B1',
    'GENRE: School',
    'MINUTES: 5',
    'PREMISE: Ben drops his phone straight into a full mug of coffee. When he pulls it out, the screen is completely dry.',
    'CLUE 1: The phone was not in a waterproof case.',
    'CLUE 2: Something was missing from the mug.',
    'CLUE 3: The story says "coffee", not "liquid coffee".',
    'ANSWER: The mug was full of dry coffee beans, not liquid coffee!',
    'NUDGE: What solid form does coffee come in?',
    'YES: dry, beans, powder, instant, solid, grounds',
    'NO: case, waterproof, plastic, bag, frozen, ice',
    'SOLVED: coffee beans, dry coffee, instant coffee, coffee powder'
  ].join('\n');

  const AI_PROMPT_TEMPLATE = `Create 3 classroom-safe ESL Yes/No lateral-thinking mysteries for CEFR A2–B1 students. Separate each mystery with "---" on its own line and use this exact format:

TITLE: ...
CEFR: A1|A2|B1|B2
GENRE: Everyday
MINUTES: 6
PREMISE: (2-3 crisp sentences, no spoilers)
CLUE 1: ...
CLUE 2: ...
CLUE 3: ...
ANSWER: ...
NUDGE: (short spoiler-free teacher hint)
YES: comma, separated, keywords
NO: comma, separated, keywords
SOLVED: comma, separated, key phrases`;

  global.DETECTIVE_STORIES_DATA = {
    QUESTION_STARTERS,
    DEFAULT_CASES,
    BULK_IMPORT_TEMPLATE,
    AI_PROMPT_TEMPLATE
  };
})(window);
