/* Happy House 2.0 — Constants, Palettes, Stamps & Curated Diorama Slots */
window.HappyHouseConfig = (function () {
  'use strict';

  const STORAGE_KEY = 'klasskit_happy-house_v1';
  const CLASSES_KEY = 'klasskit_happy-house_classes_v1';
  const MAX_UNDO = 20;
  const QUIET_SECONDS = 10;
  const DEFAULT_GOAL = 'Full House Party 🎉';

  const SPECIES = ['cat', 'bear', 'sprout', 'bunny', 'dino', 'star', 'frog', 'owl'];
  const ACCESSORIES = ['none', 'party-hat', 'bow', 'crown', 'glasses', 'scarf', 'leaf'];
  const ACCESSORY_LABELS = {
    none: 'None',
    'party-hat': 'Party Hat',
    bow: 'Bow',
    crown: 'Crown',
    glasses: 'Glasses',
    scarf: 'Scarf',
    leaf: 'Sprout Leaf'
  };

  const BUDDY_COLORS = [
    { body: '#FF9EAA', belly: '#FFE3E8', accent: '#FF6B8B' },
    { body: '#7DD3FC', belly: '#E0F2FE', accent: '#38BDF8' },
    { body: '#86EFAC', belly: '#DCFCE7', accent: '#22C55E' },
    { body: '#FDE047', belly: '#FEF9C3', accent: '#F59E0B' },
    { body: '#C4B5FD', belly: '#EDE9FE', accent: '#8B5CF6' },
    { body: '#FDBA74', belly: '#FFEDD5', accent: '#F97316' },
    { body: '#5EEAD4', belly: '#CCFBF1', accent: '#14B8A6' },
    { body: '#FCA5A5', belly: '#FEE2E2', accent: '#EF4444' }
  ];

  const STAMPS = [
    { id: 'helpful', label: 'Helpful', emoji: '🤝', tone: 'var(--green)', onTone: 'var(--on-green)' },
    { id: 'focused', label: 'Focused', emoji: '🎯', tone: 'var(--blue)', onTone: 'var(--on-blue)' },
    { id: 'brave',   label: 'Brave',   emoji: '🦁', tone: 'var(--orange)', onTone: 'var(--on-orange)' },
    { id: 'kind',    label: 'Kind',    emoji: '💛', tone: 'var(--pink)', onTone: 'var(--on-pink)' }
  ];

  const CHEER_LINES = [
    'Yay! ✨', 'Woohoo!', 'Nice job!', 'Ready!', 'Awesome!',
    'Let’s go!', 'High five!', 'Super!', 'Star power!', 'Way to go!'
  ];

  const AFFIRMATIONS = [
    'We cheer each other on! 💛',
    'Mistakes help our brains grow! 🌱',
    'Kind words make a happy house! ✨',
    'Every voice belongs here! 🏡',
    'Small steps count every day! 🌟',
    'Teamwork feels cozy! 🤝',
    'Deep breath, bright mind! ☀️'
  ];

  const WEATHER_META = {
    sunny:  { label: 'Sunny',  badge: '☀️ Bright & Focused',       cloudFill: '#FFFFFF' },
    breezy: { label: 'Breezy', badge: '🌬️ Breezy — Soft Voices',   cloudFill: '#F1F5F9' },
    rainy:  { label: 'Rainy',  badge: '🌧️ Cozy Reset — Calm Mode', cloudFill: '#CBD5E1' }
  };

  const DEFAULT_STUDENTS = [
    { id: 's1',  name: 'Alya',   zone: 'house',    room: 'living', species: 'cat',    colorIdx: 0, accessory: 'bow',       cheers: 0, stamps: {} },
    { id: 's2',  name: 'Bima',   zone: 'house',    room: 'living', species: 'bear',   colorIdx: 5, accessory: 'scarf',     cheers: 0, stamps: {} },
    { id: 's3',  name: 'Chloe',  zone: 'house',    room: 'loft',   species: 'sprout', colorIdx: 2, accessory: 'glasses',   cheers: 0, stamps: {} },
    { id: 's4',  name: 'Dafa',   zone: 'yard',     room: 'living', species: 'dino',   colorIdx: 6, accessory: 'none',      cheers: 0, stamps: {} },
    { id: 's5',  name: 'Eka',    zone: 'yard',     room: 'living', species: 'bunny',  colorIdx: 4, accessory: 'party-hat', cheers: 0, stamps: {} },
    { id: 's6',  name: 'Farhan', zone: 'yard',     room: 'living', species: 'star',   colorIdx: 3, accessory: 'crown',     cheers: 0, stamps: {} },
    { id: 's7',  name: 'Gita',   zone: 'house',    room: 'loft',   species: 'owl',    colorIdx: 1, accessory: 'glasses',   cheers: 0, stamps: {} },
    { id: 's8',  name: 'Hana',   zone: 'yard',     room: 'living', species: 'frog',   colorIdx: 2, accessory: 'leaf',      cheers: 0, stamps: {} },
    { id: 's9',  name: 'Irfan',  zone: 'yard',     room: 'living', species: 'bear',   colorIdx: 7, accessory: 'none',      cheers: 0, stamps: {} },
    { id: 's10', name: 'Jihan',  zone: 'yard',     room: 'living', species: 'cat',    colorIdx: 4, accessory: 'bow',       cheers: 0, stamps: {} }
  ];

  // Curated standing spots (% inside each drop zone) — tuned to Konva furniture, cushions & paths.
  const SLOT_TEMPLATES = {
    loft: [
      // Beanbag foreground & cozy center rug
      { x: 30, y: 80 }, { x: 71, y: 80 }, { x: 50, y: 82 }, { x: 41, y: 78 },
      { x: 60, y: 78 }, { x: 22, y: 76 }, { x: 79, y: 76 }, { x: 32, y: 64 },
      { x: 68, y: 64 }, { x: 44, y: 66 }, { x: 56, y: 66 }, { x: 50, y: 58 }
    ],
    living: [
      // Braided rug & sofa foreground (clear of bottom-left progress pill x<25%, fireplace x<18%, door x>85%)
      { x: 38, y: 82 }, { x: 50, y: 84 }, { x: 62, y: 82 }, { x: 28, y: 76 },
      { x: 72, y: 78 }, { x: 42, y: 68 }, { x: 54, y: 68 }, { x: 64, y: 66 },
      { x: 33, y: 64 },
      // Second wave
      { x: 46, y: 76 }, { x: 58, y: 76 }, { x: 76, y: 68 }, { x: 29, y: 84 },
      { x: 74, y: 85 }, { x: 46, y: 56 }, { x: 56, y: 56 }, { x: 36, y: 54 },
      { x: 66, y: 54 }, { x: 28, y: 52 }, { x: 78, y: 56 }, { x: 50, y: 46 },
      { x: 40, y: 46 }, { x: 60, y: 46 }, { x: 68, y: 85 }
    ],
    yard: [
      { x: 34, y: 42 }, { x: 56, y: 42 }, { x: 76, y: 50 }, { x: 38, y: 58 },
      { x: 60, y: 60 }, { x: 80, y: 68 }, { x: 44, y: 76 }, { x: 66, y: 78 },
      { x: 28, y: 68 }, { x: 54, y: 82 }, { x: 78, y: 36 }, { x: 26, y: 36 },
      { x: 46, y: 34 }, { x: 84, y: 56 }, { x: 24, y: 50 }, { x: 68, y: 34 }
    ],
    recharge: [
      // Centered cleanly on the 3 quilted gazebo floor cushions
      { x: 24, y: 84 }, { x: 50, y: 84 }, { x: 76, y: 84 },
      { x: 37, y: 70 }, { x: 63, y: 70 }, { x: 17, y: 66 }, { x: 83, y: 66 }
    ]
  };

  return {
    STORAGE_KEY,
    CLASSES_KEY,
    MAX_UNDO,
    QUIET_SECONDS,
    DEFAULT_GOAL,
    SPECIES,
    ACCESSORIES,
    ACCESSORY_LABELS,
    BUDDY_COLORS,
    STAMPS,
    CHEER_LINES,
    AFFIRMATIONS,
    WEATHER_META,
    DEFAULT_STUDENTS,
    SLOT_TEMPLATES
  };
})();
