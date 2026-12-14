/* ============================================================================
   SMART DICTIONARY — Constants, Normalization & Offline Lookup Engine
   ============================================================================ */
(function (global) {
  'use strict';

  var API_URL = 'https://api.dictionaryapi.dev/api/v2/entries/en/';
  var SUGGEST_URL = 'https://api.datamuse.com/sug?s=';
  var WORDS_FILE = 'words.json?v=4';

  var LS_WORDS = 'kk_wordbank';
  var LS_CATS = 'kk_dictionary_categories';
  var LS_THEME = 'theme_dictionary';
  var LS_PREFS = 'kk_dictionary_prefs_v2';
  var CLOUD_KEY = 'dictionary_data';

  var PALETTE = [
    'dict-solid-blue',
    'dict-solid-pink',
    'dict-solid-green',
    'dict-solid-orange',
    'dict-solid-purple',
    'dict-solid-dark'
  ];

  var DEFAULT_CATEGORIES = [
    { id: 'all', name: 'All Words', color: 'dict-solid-dark' },
    { id: 'actions', name: 'Actions', color: 'dict-solid-blue' },
    { id: 'animals', name: 'Animals', color: 'dict-solid-pink' },
    { id: 'appearance', name: 'Appearance', color: 'dict-solid-purple' }
  ];

  var LEGACY_COLOR_MAP = {
    'bg-kkpink': 'dict-solid-pink',
    'bg-pink': 'dict-solid-pink',
    'bg-kkorange': 'dict-solid-orange',
    'bg-orange': 'dict-solid-orange',
    'bg-kkgreen': 'dict-solid-green',
    'bg-green': 'dict-solid-green',
    'bg-kkblue': 'dict-solid-blue',
    'bg-blue': 'dict-solid-blue',
    'bg-kkdark': 'dict-solid-dark',
    'bg-dark': 'dict-solid-dark',
    'bg-purple-500': 'dict-solid-purple',
    'bg-red-500': 'dict-solid-pink',
    'bg-teal-500': 'dict-solid-green',
    'bg-indigo-500': 'dict-solid-blue',
    'bg-kkyellow': 'dict-solid-orange',
    'bg-yellow-400': 'dict-solid-orange',
    'text-kkdark': '',
    'text-dark': '',
    'text-white': ''
  };

  var POS_OPTIONS = ['noun', 'verb', 'adjective', 'adverb', 'phrase', 'idiom', 'other'];

  var FALLBACK_LIBRARY = [
    {
      id: 'actions',
      label: 'Actions (Verbs)',
      words: [
        {
          id: 'c1',
          word: 'Run',
          category: 'actions',
          partOfSpeech: 'verb',
          pronunciation: '/rʌn/',
          definition: 'To move fast on foot.',
          example: 'I run in the park.',
          audio: 'https://api.dictionaryapi.dev/media/pronunciations/en/run-us.mp3'
        }
      ]
    }
  ];

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeColor(color) {
    if (!color || typeof color !== 'string') return PALETTE[0];
    var tokens = color.trim().split(/\s+/);
    for (var i = 0; i < tokens.length; i++) {
      var tok = tokens[i];
      if (tok.indexOf('dict-solid-') === 0) return tok;
      if (Object.prototype.hasOwnProperty.call(LEGACY_COLOR_MAP, tok) && LEGACY_COLOR_MAP[tok]) {
        return LEGACY_COLOR_MAP[tok];
      }
    }
    return PALETTE[0];
  }

  function normalizeCategory(c) {
    var src = c && typeof c === 'object' ? c : {};
    return {
      id: String(src.id || ''),
      name: String(src.name || src.label || src.id || ''),
      color: normalizeColor(src.color)
    };
  }

  function normalizeWord(w) {
    var src = w && typeof w === 'object' ? w : {};
    var syns = [];
    if (Array.isArray(src.synonyms)) {
      syns = src.synonyms.map(function (s) { return String(s || '').trim(); }).filter(Boolean).slice(0, 8);
    } else if (typeof src.synonyms === 'string' && src.synonyms.trim()) {
      syns = src.synonyms.split(',').map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 8);
    }
    return {
      id: src.id != null ? String(src.id) : 'w_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
      word: String(src.word || ''),
      category: String(src.category || 'actions'),
      partOfSpeech: String(src.partOfSpeech || ''),
      pronunciation: String(src.pronunciation || src.phonetic || ''),
      definition: String(src.definition || ''),
      example: String(src.example || ''),
      synonyms: syns,
      audio: String(src.audio || ''),
      createdAt: src.createdAt || new Date().toISOString()
    };
  }

  function extractApiMeanings(apiResponse) {
    var entry = Array.isArray(apiResponse) ? apiResponse[0] : apiResponse;
    if (!entry || typeof entry !== 'object') return null;

    var audioUrl = '';
    var phoneticText = entry.phonetic || '';
    var phonetics = Array.isArray(entry.phonetics) ? entry.phonetics : [];
    for (var i = 0; i < phonetics.length; i++) {
      if (!audioUrl && phonetics[i] && phonetics[i].audio) audioUrl = phonetics[i].audio;
      if (!phoneticText && phonetics[i] && phonetics[i].text) phoneticText = phonetics[i].text;
    }

    var meanings = [];
    var rawMeanings = Array.isArray(entry.meanings) ? entry.meanings : [];
    rawMeanings.forEach(function (m) {
      if (!m || !Array.isArray(m.definitions) || !m.definitions.length) return;
      var firstDef = m.definitions[0] || {};
      var syns = []
        .concat(Array.isArray(m.synonyms) ? m.synonyms : [])
        .concat(Array.isArray(firstDef.synonyms) ? firstDef.synonyms : [])
        .map(function (s) { return String(s || '').trim(); })
        .filter(Boolean);
      var uniqueSyns = Array.from(new Set(syns)).slice(0, 8);
      if (firstDef.definition) {
        meanings.push({
          partOfSpeech: String(m.partOfSpeech || ''),
          definition: String(firstDef.definition),
          example: String(firstDef.example || ''),
          synonyms: uniqueSyns
        });
      }
    });

    if (!meanings.length) {
      meanings.push({ partOfSpeech: '', definition: 'No definition found.', example: '', synonyms: [] });
    }

    var rawWord = String(entry.word || '');
    var formattedWord = rawWord ? rawWord.charAt(0).toUpperCase() + rawWord.slice(1) : '';
    return {
      word: formattedWord,
      pronunciation: String(phoneticText || ''),
      audio: String(audioUrl || ''),
      source: 'live',
      categoryId: null,
      meanings: meanings.slice(0, 6)
    };
  }

  function findOfflineSuggestions(library, query, limit) {
    var q = String(query || '').trim().toLowerCase();
    var cap = limit || 6;
    if (!q || !Array.isArray(library)) return [];

    var prefixMatches = [];
    var substringMatches = [];
    var seen = new Set();

    library.forEach(function (setObj) {
      var words = Array.isArray(setObj.words) ? setObj.words : [];
      words.forEach(function (w) {
        var text = String((w && w.word) || '').trim();
        var lower = text.toLowerCase();
        if (!lower || seen.has(lower)) return;
        if (lower.indexOf(q) === 0) {
          seen.add(lower);
          prefixMatches.push({ word: text, source: 'offline', setLabel: setObj.label || setObj.id });
        } else if (lower.indexOf(q) > 0) {
          seen.add(lower);
          substringMatches.push({ word: text, source: 'offline', setLabel: setObj.label || setObj.id });
        }
      });
    });

    return prefixMatches.concat(substringMatches).slice(0, cap);
  }

  function lookupOfflineWord(library, wordQuery) {
    var q = String(wordQuery || '').trim().toLowerCase();
    if (!q || !Array.isArray(library)) return null;

    for (var s = 0; s < library.length; s++) {
      var setObj = library[s];
      var words = Array.isArray(setObj.words) ? setObj.words : [];
      for (var i = 0; i < words.length; i++) {
        var item = words[i];
        if (item && String(item.word || '').trim().toLowerCase() === q) {
          return {
            word: item.word,
            pronunciation: item.pronunciation || '',
            audio: item.audio || '',
            source: 'offline',
            categoryId: item.category || setObj.id || 'actions',
            meanings: [{
              partOfSpeech: item.partOfSpeech || '',
              definition: item.definition || 'Offline vocabulary entry.',
              example: item.example || '',
              synonyms: Array.isArray(item.synonyms) ? item.synonyms : []
            }]
          };
        }
      }
    }
    return null;
  }

  global.DictData = {
    API_URL: API_URL,
    SUGGEST_URL: SUGGEST_URL,
    WORDS_FILE: WORDS_FILE,
    LS_WORDS: LS_WORDS,
    LS_CATS: LS_CATS,
    LS_THEME: LS_THEME,
    LS_PREFS: LS_PREFS,
    CLOUD_KEY: CLOUD_KEY,
    PALETTE: PALETTE,
    DEFAULT_CATEGORIES: DEFAULT_CATEGORIES,
    LEGACY_COLOR_MAP: LEGACY_COLOR_MAP,
    POS_OPTIONS: POS_OPTIONS,
    FALLBACK_LIBRARY: FALLBACK_LIBRARY,
    escapeHtml: escapeHtml,
    normalizeColor: normalizeColor,
    normalizeCategory: normalizeCategory,
    normalizeWord: normalizeWord,
    extractApiMeanings: extractApiMeanings,
    findOfflineSuggestions: findOfflineSuggestions,
    lookupOfflineWord: lookupOfflineWord
  };
})(typeof window !== 'undefined' ? window : globalThis);
