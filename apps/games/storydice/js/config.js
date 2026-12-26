/**
 * Story Dice 3D — Configuration, Story Decks, Die Styles, Diorama Scenes & Prompts
 * Preserves legacy storage/theme/cloud keys for backward compatibility.
 */

export const STORAGE_KEY = 'kk_storydice_state_v2';
export const THEME_KEY = 'theme_story-dice';
export const SOUND_KEY = 'kk_storydice_sound';
export const CLOUD_TOOL_KEY = 'story_dice';
export const SETS_APP_ID = 'storydice';

export const DICE_COUNTS = [1, 3, 5, 6, 9];

// Face normal mapping for RoundedBoxGeometry local axes:
// 0: +X (right), 1: -X (left), 2: +Y (top), 3: -Y (bottom), 4: +Z (front), 5: -Z (back)
export const FACE_NAMES = ['right', 'left', 'top', 'bottom', 'front', 'back'];

// Exact Euler rotations [rx, ry, rz] that bring each face normal to +Y (straight up facing sky/camera)
export const FACE_TO_UP_EULER = [
  [0, 0, Math.PI / 2],     // 0: +X -> +Y
  [0, 0, -Math.PI / 2],    // 1: -X -> +Y
  [0, 0, 0],               // 2: +Y -> +Y
  [Math.PI, 0, 0],         // 3: -Y -> +Y
  [-Math.PI / 2, 0, 0],    // 4: +Z -> +Y
  [Math.PI / 2, 0, 0]      // 5: -Z -> +Y
];

// Category styling — crisp flat-vector accents tuned for high projector contrast
export const CATEGORIES = {
  character: {
    id: 'character',
    title: 'Character',
    short: 'Who',
    color: '#F46197',
    ink: '#B0255A',
    tint: '#FFE3EE',
    border: '#D9447C',
    badgeClass: 'cat-character'
  },
  action: {
    id: 'action',
    title: 'Action',
    short: 'Action',
    color: '#FF8A3D',
    ink: '#A8480E',
    tint: '#FFECDD',
    border: '#E06E22',
    badgeClass: 'cat-action'
  },
  setting: {
    id: 'setting',
    title: 'Setting',
    short: 'Where',
    color: '#2EC2B8',
    ink: '#0F6F68',
    tint: '#DCF7F5',
    border: '#1FA39A',
    badgeClass: 'cat-setting'
  },
  object: {
    id: 'object',
    title: 'Object',
    short: 'What',
    color: '#4AA8F5',
    ink: '#1A5E9E',
    tint: '#E0F2FF',
    border: '#2D8AD6',
    badgeClass: 'cat-object'
  },
  twist: {
    id: 'twist',
    title: 'Twist',
    short: 'Twist',
    color: '#9B72F2',
    ink: '#5530AD',
    tint: '#EFE8FF',
    border: '#7C51DC',
    badgeClass: 'cat-twist'
  },
  random: {
    id: 'random',
    title: 'Wild',
    short: 'Wild',
    color: '#5A6B9C',
    ink: '#2E3A63',
    tint: '#EAEEF8',
    border: '#4B5B8F',
    badgeClass: 'cat-random'
  }
};

// Story Beat labels shown under chips depending on dice count
export function getCategoryPattern(total, mixMode = 'smart') {
  if (mixMode === 'wild') {
    return Array.from({ length: total }, () => 'random');
  }
  if (mixMode === 'action') {
    if (total === 1) return ['action'];
    if (total === 3) return ['character', 'action', 'setting'];
    if (total === 5) return ['character', 'action', 'action', 'object', 'setting'];
    if (total === 6) return ['character', 'action', 'setting', 'action', 'object', 'twist'];
    return ['character', 'action', 'setting', 'character', 'action', 'object', 'setting', 'action', 'twist'];
  }
  // 'smart' balanced narrative arc
  if (total === 1) return ['random'];
  if (total === 3) return ['character', 'setting', 'object'];
  if (total === 5) return ['character', 'action', 'setting', 'object', 'twist'];
  if (total === 6) return ['character', 'setting', 'action', 'object', 'twist', 'character'];
  return ['character', 'action', 'setting', 'object', 'twist', 'character', 'action', 'object', 'setting'];
}

export function getBeatLabel(index, total) {
  if (total === 1) return 'Prompt';
  if (total === 3) return ['Start', 'Middle', 'End'][index] || `Die ${index + 1}`;
  if (total === 5) return ['Who', 'Action', 'Where', 'What', 'Twist'][index] || `Die ${index + 1}`;
  if (total === 6) return ['Who', 'Where', 'Action', 'Item', 'Twist', 'Ending'][index] || `Die ${index + 1}`;
  return `Beat ${index + 1}`;
}

// 4 Sculpted Die Material Styles
export const DIE_STYLES = [
  {
    id: 'ivory',
    name: 'Classic Ivory',
    bodyColor: '#FFFDF8',
    useCategoryBody: false,
    faceBg: '#FFFFFF',
    faceBorderFromCategory: true,
    inkColor: '#2E3A63',
    subColor: '#5A6B9C',
    edgeColor: '#4B5B8F'
  },
  {
    id: 'pastel',
    name: 'Candy Pastel',
    bodyColor: '#FFFFFF',
    useCategoryBody: true,
    faceBg: '#FFFFFF',
    faceBorderFromCategory: true,
    inkColor: '#2E3A63',
    subColor: '#5A6B9C',
    edgeColor: '#4B5B8F'
  },
  {
    id: 'wood',
    name: 'Story Wood',
    bodyColor: '#D8A16C',
    useCategoryBody: false,
    faceBg: '#FAF3E6',
    faceBorderFromCategory: true,
    inkColor: '#3E2B1E',
    subColor: '#7A563C',
    edgeColor: '#5B3D2B'
  },
  {
    id: 'chalk',
    name: 'Midnight Ink',
    bodyColor: '#323E66',
    useCategoryBody: false,
    faceBg: '#F4F7FF',
    faceBorderFromCategory: true,
    inkColor: '#232E52',
    subColor: '#5A6B9C',
    edgeColor: '#1E2746'
  }
];

// 4 Handcrafted Flat-Vector Diorama Scenes
export const SCENES = [
  {
    id: 'desk',
    name: 'Story Desk',
    bgLight: '#F4F6FA',
    bgDark: '#1E2742',
    tableColor: '#DDA875',
    trayColor: '#2EC2B8',
    trayRim: '#8F644C'
  },
  {
    id: 'campfire',
    name: 'Campfire',
    bgLight: '#EFF7F0',
    bgDark: '#1C2E2B',
    tableColor: '#8BC36A',
    trayColor: '#E8D6B5',
    trayRim: '#8F644C'
  },
  {
    id: 'clouds',
    name: 'Cloud Studio',
    bgLight: '#EAF5FC',
    bgDark: '#1C2A45',
    tableColor: '#FFFFFF',
    trayColor: '#54BDF4',
    trayRim: '#889ED4'
  },
  {
    id: 'bookshop',
    name: 'Bookshop',
    bgLight: '#F8F2EC',
    bgDark: '#262138',
    tableColor: '#9E6D52',
    trayColor: '#556799',
    trayRim: '#E5B267'
  }
];

// Camera Presets
export const CAMERA_PRESETS = {
  tabletop: {
    id: 'tabletop',
    label: 'Tabletop',
    yaw: 0.0,
    pitch: 0.88,
    distScale: 1.06,
    targetY: 0.12
  },
  topdown: {
    id: 'topdown',
    label: 'Top-Down',
    yaw: 0.0,
    pitch: 1.38,
    distScale: 1.12,
    targetY: 0.0
  },
  hero: {
    id: 'hero',
    label: 'Low Hero',
    yaw: -0.34,
    pitch: 0.56,
    distScale: 1.08,
    targetY: 0.32
  }
};
export const CAMERA_PRESET_ORDER = ['tabletop', 'topdown', 'hero'];

// Optional Classroom Story Challenge Prompts
export const STORY_PROMPTS = [
  'Use every die in 3 connected sentences.',
  'Start with: "One rainy morning..."',
  'Tell the story in the past simple tense!',
  'Include a surprising twist at the end.',
  'Describe how the character feels twice.',
  'Use "First... Next... Finally..." to link ideas.',
  'Add a line of funny dialogue between two characters.',
  'Make the story happen in under 30 seconds!',
  'Use at least 3 exciting adjectives.',
  'End your story with a cliffhanger question!',
  'Pretend you are a news reporter telling this story.',
  'Explain what happens 10 minutes AFTER the story ends.'
];

// Curated Classroom Starter Decks
export const DECKS = {
  classic: {
    id: 'classic',
    name: 'Classic Mix',
    desc: 'People, places, objects, actions & twists',
    character: [
      { icon: 'user', label: 'Person' }, { icon: 'users', label: 'Friends' },
      { icon: 'crown', label: 'King' }, { icon: 'sparkles', label: 'Wizard' },
      { icon: 'baby', label: 'Baby' }, { icon: 'skull', label: 'Pirate' },
      { icon: 'stethoscope', label: 'Doctor' }, { icon: 'hard-hat', label: 'Builder' },
      { icon: 'graduation-cap', label: 'Student' }, { icon: 'shield', label: 'Officer' },
      { icon: 'utensils', label: 'Chef' }, { icon: 'plane', label: 'Pilot' },
      { icon: 'palette', label: 'Artist' }, { icon: 'music', label: 'Singer' },
      { icon: 'tractor', label: 'Farmer' }, { icon: 'rocket', label: 'Astronaut' },
      { icon: 'ghost', label: 'Ghost' }, { icon: 'bot', label: 'Robot' },
      { icon: 'zap', label: 'Hero' }, { icon: 'swords', label: 'Knight' },
      { icon: 'flame', label: 'Dragon' }, { icon: 'cat', label: 'Cat' },
      { icon: 'dog', label: 'Dog' }, { icon: 'fish', label: 'Fish' },
      { icon: 'bug', label: 'Monster' }, { icon: 'bird', label: 'Bird' },
      { icon: 'rabbit', label: 'Rabbit' }, { icon: 'turtle', label: 'Turtle' },
      { icon: 'snail', label: 'Snail' }
    ],
    setting: [
      { icon: 'trees', label: 'Forest' }, { icon: 'mountain', label: 'Mountain' },
      { icon: 'sun', label: 'Beach' }, { icon: 'moon', label: 'Night' },
      { icon: 'cloud-rain', label: 'Storm' }, { icon: 'waves', label: 'Ocean' },
      { icon: 'snowflake', label: 'Snow' }, { icon: 'flame', label: 'Volcano' },
      { icon: 'cloud', label: 'Sky' }, { icon: 'compass', label: 'Island' },
      { icon: 'home', label: 'House' }, { icon: 'building', label: 'City' },
      { icon: 'castle', label: 'Castle' }, { icon: 'tent', label: 'Camp' },
      { icon: 'school', label: 'School' }, { icon: 'store', label: 'Shop' },
      { icon: 'hospital', label: 'Hospital' }, { icon: 'coffee', label: 'Cafe' },
      { icon: 'briefcase', label: 'Office' }, { icon: 'ferris-wheel', label: 'Park' },
      { icon: 'orbit', label: 'Space' }, { icon: 'ship', label: 'Ship' },
      { icon: 'train-front', label: 'Station' }, { icon: 'plane', label: 'Airport' },
      { icon: 'bus', label: 'Bus Stop' }, { icon: 'car', label: 'Highway' }
    ],
    object: [
      { icon: 'apple', label: 'Apple' }, { icon: 'pizza', label: 'Pizza' },
      { icon: 'cake', label: 'Cake' }, { icon: 'smartphone', label: 'Phone' },
      { icon: 'watch', label: 'Clock' }, { icon: 'laptop', label: 'Laptop' },
      { icon: 'camera', label: 'Camera' }, { icon: 'lightbulb', label: 'Idea' },
      { icon: 'book', label: 'Book' }, { icon: 'key', label: 'Key' },
      { icon: 'glasses', label: 'Glasses' }, { icon: 'umbrella', label: 'Umbrella' },
      { icon: 'scissors', label: 'Scissors' }, { icon: 'pen-tool', label: 'Pen' },
      { icon: 'gift', label: 'Gift' }, { icon: 'map', label: 'Map' },
      { icon: 'gem', label: 'Treasure' }, { icon: 'sword', label: 'Sword' },
      { icon: 'coins', label: 'Coins' }, { icon: 'trophy', label: 'Trophy' },
      { icon: 'ticket', label: 'Ticket' }, { icon: 'anchor', label: 'Anchor' },
      { icon: 'bell', label: 'Bell' }, { icon: 'bone', label: 'Bone' },
      { icon: 'magnet', label: 'Magnet' }, { icon: 'flower', label: 'Flower' },
      { icon: 'puzzle', label: 'Puzzle' }, { icon: 'bike', label: 'Bike' },
      { icon: 'mic', label: 'Mic' }, { icon: 'headphones', label: 'Music' },
      { icon: 'radio', label: 'Radio' }, { icon: 'shopping-cart', label: 'Cart' }
    ],
    action: [
      { icon: 'footprints', label: 'Walk' }, { icon: 'zap', label: 'Run' },
      { icon: 'plane', label: 'Fly' }, { icon: 'car', label: 'Drive' },
      { icon: 'waves', label: 'Swim' }, { icon: 'arrow-up', label: 'Jump' },
      { icon: 'lock-open', label: 'Escape' }, { icon: 'message-circle', label: 'Talk' },
      { icon: 'heart', label: 'Love' }, { icon: 'thumbs-up', label: 'Like' },
      { icon: 'smile', label: 'Laugh' }, { icon: 'frown', label: 'Cry' },
      { icon: 'search', label: 'Find' }, { icon: 'gift', label: 'Give' },
      { icon: 'utensils', label: 'Eat' }, { icon: 'droplet', label: 'Drink' },
      { icon: 'moon', label: 'Sleep' }, { icon: 'gamepad-2', label: 'Play' },
      { icon: 'hammer', label: 'Build' }, { icon: 'music', label: 'Sing' },
      { icon: 'pen-tool', label: 'Write' }, { icon: 'book-open', label: 'Read' },
      { icon: 'brush', label: 'Paint' }, { icon: 'eye', label: 'Look' },
      { icon: 'ear', label: 'Listen' }, { icon: 'shopping-bag', label: 'Buy' },
      { icon: 'trash-2', label: 'Drop' }
    ],
    twist: [
      { icon: 'alarm-clock', label: 'Late!' }, { icon: 'cloud-lightning', label: 'Blackout' },
      { icon: 'sparkles', label: 'Magic' }, { icon: 'lock', label: 'Locked' },
      { icon: 'volume-x', label: 'Silence' }, { icon: 'shuffle', label: 'Swap!' },
      { icon: 'hourglass', label: 'Time Up' }, { icon: 'wind', label: 'Giant Wind' },
      { icon: 'eye-off', label: 'Invisible' }, { icon: 'triangle-alert', label: 'Danger' },
      { icon: 'party-popper', label: 'Surprise' }, { icon: 'snowflake', label: 'Frozen' },
      { icon: 'repeat', label: 'Again!' }, { icon: 'minimize-2', label: 'Shrunk' }
    ]
  },

  fairytale: {
    id: 'fairytale',
    name: 'Fairy Tale',
    desc: 'Castles, dragons, magic keys & quests',
    character: [
      { icon: 'crown', label: 'King' }, { icon: 'crown', label: 'Queen' },
      { icon: 'sparkles', label: 'Wizard' }, { icon: 'swords', label: 'Knight' },
      { icon: 'flame', label: 'Dragon' }, { icon: 'ghost', label: 'Spirit' },
      { icon: 'cat', label: 'Talking Cat' }, { icon: 'bird', label: 'Owl' },
      { icon: 'rabbit', label: 'White Rabbit' }, { icon: 'bug', label: 'Troll' }
    ],
    setting: [
      { icon: 'castle', label: 'Castle' }, { icon: 'trees', label: 'Dark Forest' },
      { icon: 'mountain', label: 'Tower Peak' }, { icon: 'compass', label: 'Lost Island' },
      { icon: 'waves', label: 'Crystal Lake' }, { icon: 'home', label: 'Cottage' },
      { icon: 'cloud', label: 'Cloud Land' }, { icon: 'flame', label: 'Cave' }
    ],
    object: [
      { icon: 'key', label: 'Golden Key' }, { icon: 'gem', label: 'Ruby' },
      { icon: 'flask-conical', label: 'Potion' }, { icon: 'scroll', label: 'Scroll' },
      { icon: 'sword', label: 'Sword' }, { icon: 'shield', label: 'Shield' },
      { icon: 'apple', label: 'Red Apple' }, { icon: 'book', label: 'Spellbook' },
      { icon: 'bell', label: 'Magic Bell' }, { icon: 'lamp', label: 'Lantern' }
    ],
    action: [
      { icon: 'search', label: 'Search' }, { icon: 'lock-open', label: 'Rescue' },
      { icon: 'sparkles', label: 'Cast Spell' }, { icon: 'footprints', label: 'Sneak' },
      { icon: 'heart', label: 'Befriend' }, { icon: 'arrow-up', label: 'Climb' },
      { icon: 'moon', label: 'Fall Asleep' }, { icon: 'shield', label: 'Guard' }
    ],
    twist: [
      { icon: 'eye-off', label: 'Curse!' }, { icon: 'alarm-clock', label: 'Midnight' },
      { icon: 'sparkles', label: 'Wish!' }, { icon: 'shuffle', label: 'Shape Shift' },
      { icon: 'snowflake', label: 'Frozen Spell' }, { icon: 'party-popper', label: 'True Friend' }
    ]
  },

  scifi: {
    id: 'scifi',
    name: 'Sci-Fi Space',
    desc: 'Rockets, robots, planets & portals',
    character: [
      { icon: 'rocket', label: 'Astronaut' }, { icon: 'bot', label: 'Robot' },
      { icon: 'zap', label: 'Alien' }, { icon: 'graduation-cap', label: 'Scientist' },
      { icon: 'plane', label: 'Star Pilot' }, { icon: 'cpu', label: 'AI Core' },
      { icon: 'shield', label: 'Ranger' }, { icon: 'bug', label: 'Space Bug' }
    ],
    setting: [
      { icon: 'orbit', label: 'Orbit' }, { icon: 'moon', label: 'Moon Base' },
      { icon: 'sun', label: 'Sun Gate' }, { icon: 'globe', label: 'New Planet' },
      { icon: 'satellite', label: 'Station' }, { icon: 'flask-conical', label: 'Sky Lab' },
      { icon: 'cloud', label: 'Nebula' }, { icon: 'compass', label: 'Asteroids' }
    ],
    object: [
      { icon: 'telescope', label: 'Telescope' }, { icon: 'battery-charging', label: 'Fuel Cell' },
      { icon: 'radio', label: 'Beacon' }, { icon: 'magnet', label: 'Ray Gun' },
      { icon: 'map', label: 'Star Map' }, { icon: 'laptop', label: 'Console' },
      { icon: 'gem', label: 'Meteorite' }, { icon: 'watch', label: 'Time Watch' }
    ],
    action: [
      { icon: 'rocket', label: 'Launch' }, { icon: 'zap', label: 'Warp' },
      { icon: 'wrench', label: 'Repair' }, { icon: 'search', label: 'Scan' },
      { icon: 'radio', label: 'Signal' }, { icon: 'plane', label: 'Float' },
      { icon: 'lock-open', label: 'Eject' }, { icon: 'shield', label: 'Shield Up' }
    ],
    twist: [
      { icon: 'triangle-alert', label: 'Low Fuel!' }, { icon: 'cloud-lightning', label: 'Solar Storm' },
      { icon: 'repeat', label: 'Time Loop' }, { icon: 'volume-x', label: 'No Signal' },
      { icon: 'sparkles', label: 'Portal Open' }, { icon: 'minimize-2', label: 'Zero-G!' }
    ]
  },

  mystery: {
    id: 'mystery',
    name: 'Mystery',
    desc: 'Clues, footprints, storms & secrets',
    character: [
      { icon: 'search', label: 'Detective' }, { icon: 'ghost', label: 'Shadow' },
      { icon: 'cat', label: 'Alley Cat' }, { icon: 'user', label: 'Stranger' },
      { icon: 'glasses', label: 'Professor' }, { icon: 'key', label: 'Janitor' },
      { icon: 'camera', label: 'Reporter' }, { icon: 'shield', label: 'Guard' }
    ],
    setting: [
      { icon: 'home', label: 'Old Mansion' }, { icon: 'cloud-rain', label: 'Rainy Alley' },
      { icon: 'train-front', label: 'Night Train' }, { icon: 'book-open', label: 'Library' },
      { icon: 'store', label: 'Museum' }, { icon: 'ship', label: 'Foggy Dock' },
      { icon: 'coffee', label: 'Late Cafe' }, { icon: 'moon', label: 'Midnight' }
    ],
    object: [
      { icon: 'flashlight', label: 'Flashlight' }, { icon: 'fingerprint', label: 'Clue Print' },
      { icon: 'envelope', label: 'Letter' }, { icon: 'key', label: 'Secret Key' },
      { icon: 'camera', label: 'Old Photo' }, { icon: 'map', label: 'Blueprint' },
      { icon: 'watch', label: 'Stopped Watch' }, { icon: 'gem', label: 'Necklace' }
    ],
    action: [
      { icon: 'footprints', label: 'Follow' }, { icon: 'search', label: 'Inspect' },
      { icon: 'eye', label: 'Watch' }, { icon: 'ear', label: 'Overhear' },
      { icon: 'lock-open', label: 'Unlock' }, { icon: 'camera', label: 'Snap Photo' },
      { icon: 'message-circle', label: 'Question' }, { icon: 'zap', label: 'Chase' }
    ],
    twist: [
      { icon: 'cloud-lightning', label: 'Lights Out' }, { icon: 'lock', label: 'Trapped!' },
      { icon: 'eye-off', label: 'Missing!' }, { icon: 'shuffle', label: 'Fake Clue' },
      { icon: 'alarm-clock', label: 'Tick Tock' }, { icon: 'volume-2', label: 'Footsteps!' }
    ]
  },

  everyday: {
    id: 'everyday',
    name: 'Everyday Life',
    desc: 'School, food, travel & real-world speaking',
    character: [
      { icon: 'graduation-cap', label: 'Student' }, { icon: 'users', label: 'Classmates' },
      { icon: 'utensils', label: 'Chef' }, { icon: 'dog', label: 'Puppy' },
      { icon: 'baby', label: 'Brother' }, { icon: 'coffee', label: 'Barista' },
      { icon: 'bus', label: 'Driver' }, { icon: 'stethoscope', label: 'Nurse' }
    ],
    setting: [
      { icon: 'school', label: 'Classroom' }, { icon: 'coffee', label: 'Cafe' },
      { icon: 'store', label: 'Market' }, { icon: 'ferris-wheel', label: 'Fun Park' },
      { icon: 'bus', label: 'Bus Stop' }, { icon: 'sun', label: 'Beach' },
      { icon: 'home', label: 'Kitchen' }, { icon: 'trees', label: 'City Park' }
    ],
    object: [
      { icon: 'backpack', label: 'Backpack' }, { icon: 'pizza', label: 'Pizza' },
      { icon: 'umbrella', label: 'Umbrella' }, { icon: 'smartphone', label: 'Phone' },
      { icon: 'bike', label: 'Bicycle' }, { icon: 'ticket', label: 'Ticket' },
      { icon: 'cake', label: 'Birthday Cake' }, { icon: 'headphones', label: 'Earbuds' }
    ],
    action: [
      { icon: 'shopping-bag', label: 'Shop' }, { icon: 'utensils', label: 'Cook' },
      { icon: 'smile', label: 'Laugh' }, { icon: 'music', label: 'Dance' },
      { icon: 'gift', label: 'Share' }, { icon: 'phone', label: 'Call' },
      { icon: 'footprints', label: 'Hike' }, { icon: 'book-open', label: 'Study' }
    ],
    twist: [
      { icon: 'alarm-clock', label: 'Overslept!' }, { icon: 'cloud-rain', label: 'Forgot Umbrella' },
      { icon: 'battery-low', label: '1% Battery' }, { icon: 'party-popper', label: 'Surprise Guest' },
      { icon: 'coins', label: 'Found $20' }, { icon: 'trophy', label: 'Won Prize!' }
    ]
  }
};

export const DECK_ORDER = ['classic', 'fairytale', 'scifi', 'mystery', 'everyday', 'custom'];

export const DEFAULT_CUSTOM_WORDS = [
  'Penguin | character',
  'Volcano | setting',
  'Golden Spoon | object',
  'Sneeze | action',
  'Power Cut | twist',
  'Astronaut | character',
  'Treehouse | setting',
  'Compass | object',
  'Whisper | action'
];

// Keyword-to-icon matching for custom words so teachers get crisp icons automatically
const KEYWORD_ICONS = [
  [/cat|kitten|lion|tiger/, 'cat'],
  [/dog|puppy|wolf|fox/, 'dog'],
  [/bird|owl|duck|penguin|eagle/, 'bird'],
  [/fish|shark|whale|dolphin/, 'fish'],
  [/dragon|fire|flame|volcano/, 'flame'],
  [/king|queen|prince|crown|royal/, 'crown'],
  [/magic|wizard|spell|wand|fairy|wish/, 'sparkles'],
  [/robot|cyborg|ai|android|bot/, 'bot'],
  [/rocket|space|astronaut|mars|launch/, 'rocket'],
  [/ghost|spirit|spooky|haunt/, 'ghost'],
  [/pirate|skull|skeleton/, 'skull'],
  [/knight|sword|battle|fight|warrior/, 'swords'],
  [/castle|palace|kingdom|tower/, 'castle'],
  [/forest|tree|jungle|woods|park/, 'trees'],
  [/mountain|hill|peak|climb/, 'mountain'],
  [/beach|sun|summer|desert|sand/, 'sun'],
  [/moon|night|midnight|dream|sleep/, 'moon'],
  [/rain|storm|umbrella|wet/, 'cloud-rain'],
  [/snow|ice|winter|cold|freeze|frozen/, 'snowflake'],
  [/ocean|sea|water|swim|wave|lake|river/, 'waves'],
  [/house|home|room|cottage|mansion/, 'home'],
  [/school|class|study|student|exam/, 'school'],
  [/city|town|building|office/, 'building'],
  [/shop|store|market|buy|sell/, 'store'],
  [/cafe|coffee|tea|drink|cup/, 'coffee'],
  [/book|read|story|diary|library/, 'book-open'],
  [/key|lock|door|secret|unlock/, 'key'],
  [/map|compass|island|lost|path/, 'map'],
  [/treasure|gold|diamond|gem|jewel|ring/, 'gem'],
  [/money|coin|pay|buy|rich|dollar/, 'coins'],
  [/phone|call|text|mobile/, 'smartphone'],
  [/car|drive|bus|taxi|road|highway/, 'car'],
  [/plane|fly|flight|airport|wing/, 'plane'],
  [/bike|bicycle|ride|cycle/, 'bike'],
  [/ship|boat|sail|anchor/, 'ship'],
  [/train|station|subway/, 'train-front'],
  [/food|eat|cook|chef|pizza|burger|dinner|lunch/, 'utensils'],
  [/apple|fruit/, 'apple'],
  [/cake|party|birthday|sweet/, 'cake'],
  [/music|sing|song|dance|band|guitar/, 'music'],
  [/clock|time|late|alarm|hour|watch/, 'alarm-clock'],
  [/run|fast|race|lightning|zap|hero/, 'zap'],
  [/walk|step|hike|sneak|follow/, 'footprints'],
  [/love|heart|friend|kiss|hug/, 'heart'],
  [/happy|laugh|smile|joke|fun/, 'smile'],
  [/sad|cry|tear/, 'frown'],
  [/search|find|clue|detective|look/, 'search'],
  [/gift|present|give|box|surprise/, 'gift'],
  [/photo|camera|pic/, 'camera'],
  [/idea|bulb|think|smart/, 'lightbulb'],
  [/win|trophy|prize|award|champ/, 'trophy'],
  [/write|pen|draw|letter/, 'pen-tool'],
  [/paint|art|color|brush/, 'palette'],
  [/game|play|toy/, 'gamepad-2'],
  [/flower|plant|garden|leaf/, 'flower']
];

export function guessIconForWord(label) {
  const lower = String(label || '').toLowerCase();
  for (const [re, icon] of KEYWORD_ICONS) {
    if (re.test(lower)) return icon;
  }
  return 'sparkles';
}

export function parseCustomEntries(text) {
  const lines = String(text || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const parsed = [];
  for (const line of lines) {
    // Format: "Word" OR "Word | category" OR "Word | category | icon"
    const parts = line.split('|').map((p) => p.trim());
    const label = parts[0];
    if (!label) continue;
    const rawCat = (parts[1] || '').toLowerCase();
    let category = 'random';
    if (rawCat.startsWith('char') || rawCat === 'who' || rawCat === 'person') category = 'character';
    else if (rawCat.startsWith('act') || rawCat === 'verb' || rawCat === 'do') category = 'action';
    else if (rawCat.startsWith('set') || rawCat === 'where' || rawCat === 'place') category = 'setting';
    else if (rawCat.startsWith('obj') || rawCat === 'what' || rawCat === 'item' || rawCat === 'thing') category = 'object';
    else if (rawCat.startsWith('tw') || rawCat === 'event' || rawCat === 'feeling') category = 'twist';

    const icon = parts[2] ? parts[2].toLowerCase().replace(/[^a-z0-9-]/g, '') : guessIconForWord(label);
    parsed.push({ label: label.slice(0, 26), category, icon: icon || 'sparkles' });
  }
  return parsed;
}

export function escapeHtml(str) {
  return String(str == null ? '' : str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}
