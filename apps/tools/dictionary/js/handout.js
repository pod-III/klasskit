/* ============================================================================
   SMART DICTIONARY — Printable A4 Handouts, CSV Export & JSON Import Parser
   ============================================================================ */
(function (global) {
  'use strict';

  function esc(str) {
    return global.DictData ? global.DictData.escapeHtml(str) : String(str == null ? '' : str);
  }

  function renderHandoutHTML(words, categoryNameFn, options) {
    var opts = options || {};
    var mode = opts.mode === 'worksheet' ? 'worksheet' : 'study';
    var title = String(opts.title || 'Classroom Vocabulary List').trim() || 'Classroom Vocabulary List';
    var showPhonetic = opts.showPhonetic !== false;
    var catFn = typeof categoryNameFn === 'function' ? categoryNameFn : function (c) { return c; };
    var list = Array.isArray(words) ? words : [];

    if (!list.length) {
      return '<div style="text-align:center; padding:2rem; color:#52525b; font-weight:700;">No words match the active filter. Add or select words to print a handout.</div>';
    }

    var header = '' +
      '<div style="display:flex; justify-content:space-between; align-items:flex-end; border-bottom:3px solid #18181b; padding-bottom:8px; margin-bottom:14px;">' +
        '<div>' +
          '<div style="font-size:11px; font-weight:800; text-transform:uppercase;">' + (mode === 'worksheet' ? 'Student Vocabulary Practice Worksheet' : 'Classroom Vocabulary Study Sheet') + '</div>' +
          '<h2 style="font-size:20px; color:#18181b; margin:2px 0 0;">' + esc(title) + '</h2>' +
        '</div>' +
        '<div style="font-size:12px; font-weight:700; text-align:right;">' +
          (mode === 'worksheet' ? 'Name: _______________________ &nbsp;&nbsp; ' : '') +
          'Words: ' + list.length +
        '</div>' +
      '</div>';

    if (mode === 'worksheet') {
      return header +
        '<table class="handout-table">' +
          '<thead><tr>' +
            '<th style="width:40px;">#</th>' +
            '<th style="width:190px;">Vocabulary Word</th>' +
            '<th style="width:90px;">POS</th>' +
            '<th>Definition in Your Words &amp; Example Sentence</th>' +
          '</tr></thead>' +
          '<tbody>' +
            list.map(function (w, idx) {
              var phon = showPhonetic && w.pronunciation ? '<div style="font-size:11px; color:#52525b; font-style:italic;">' + esc(w.pronunciation) + '</div>' : '';
              return '<tr>' +
                '<td><strong>' + (idx + 1) + '</strong></td>' +
                '<td><strong style="font-size:14px;">' + esc(w.word) + '</strong>' + phon + '</td>' +
                '<td>' + esc(w.partOfSpeech || '-') + '</td>' +
                '<td><div class="handout-blank-line"></div><div class="handout-blank-line"></div></td>' +
              '</tr>';
            }).join('') +
          '</tbody>' +
        '</table>';
    }

    return header +
      '<table class="handout-table">' +
        '<thead><tr>' +
          '<th style="width:36px;">#</th>' +
          '<th style="width:150px;">Word</th>' +
          '<th style="width:76px;">POS</th>' +
          '<th style="width:110px;">Category</th>' +
          '<th>Definition &amp; Example</th>' +
        '</tr></thead>' +
        '<tbody>' +
          list.map(function (w, idx) {
            var phon = showPhonetic && w.pronunciation ? '<div style="font-size:11px; color:#52525b; font-style:italic;">' + esc(w.pronunciation) + '</div>' : '';
            var ex = w.example ? '<div style="margin-top:4px; font-size:12px; color:#334155; font-style:italic;">"' + esc(w.example) + '"</div>' : '';
            var syn = Array.isArray(w.synonyms) && w.synonyms.length
              ? '<div style="margin-top:3px; font-size:11px; color:#475569;"><strong>Synonyms:</strong> ' + esc(w.synonyms.join(', ')) + '</div>'
              : '';
            return '<tr>' +
              '<td>' + (idx + 1) + '</td>' +
              '<td><strong style="font-size:14px;">' + esc(w.word) + '</strong>' + phon + '</td>' +
              '<td>' + esc(w.partOfSpeech || '-') + '</td>' +
              '<td>' + esc(catFn(w.category)) + '</td>' +
              '<td><div>' + esc(w.definition || '') + '</div>' + ex + syn + '</td>' +
            '</tr>';
          }).join('') +
        '</tbody>' +
      '</table>';
  }

  function buildCsv(words, categoryNameFn) {
    var catFn = typeof categoryNameFn === 'function' ? categoryNameFn : function (c) { return c; };
    function csvEsc(v) {
      return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    }
    var rows = [
      ['word', 'category', 'part_of_speech', 'pronunciation', 'definition', 'example', 'synonyms']
    ];
    (words || []).forEach(function (w) {
      rows.push([
        w.word,
        catFn(w.category),
        w.partOfSpeech || '',
        w.pronunciation || '',
        w.definition || '',
        w.example || '',
        Array.isArray(w.synonyms) ? w.synonyms.join('; ') : ''
      ]);
    });
    return rows.map(function (r) { return r.map(csvEsc).join(','); }).join('\r\n');
  }

  function parseImportPayload(rawText) {
    var json = JSON.parse(rawText);
    if (Array.isArray(json)) {
      return { words: json, categories: [] };
    }
    if (json && typeof json === 'object' && (json.words || json.categories)) {
      return {
        words: Array.isArray(json.words) ? json.words : [],
        categories: Array.isArray(json.categories) ? json.categories : []
      };
    }
    throw new Error('Unrecognized file format');
  }

  global.DictHandout = {
    renderHandoutHTML: renderHandoutHTML,
    buildCsv: buildCsv,
    parseImportPayload: parseImportPayload
  };
})(typeof window !== 'undefined' ? window : globalThis);
