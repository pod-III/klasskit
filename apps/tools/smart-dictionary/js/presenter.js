/* ============================================================================
   SMART DICTIONARY — Classroom Spotlight / Flashcard Presenter
   ============================================================================ */
(function (global) {
  'use strict';

  var pState = {
    open: false,
    words: [],
    index: 0,
    hideByDefault: true,
    revealed: false,
    categoryNameFn: function (c) { return c; },
    playAudioFn: function () {}
  };

  function $(id) {
    return typeof document !== 'undefined' ? document.getElementById(id) : null;
  }

  function esc(str) {
    return global.DictData ? global.DictData.escapeHtml(str) : String(str == null ? '' : str);
  }

  function refreshIcons(root) {
    if (global.lucide && typeof global.lucide.createIcons === 'function') {
      try {
        if (root && root !== document) global.lucide.createIcons({ root: root });
        else global.lucide.createIcons();
      } catch (e) {
        global.lucide.createIcons();
      }
    }
  }

  function setSlotIcon(slotId, iconName, cls) {
    var slot = $(slotId);
    if (!slot) return;
    slot.innerHTML = '<i data-lucide="' + esc(iconName) + '" class="' + esc(cls || 'w-4 h-4') + '"></i>';
    refreshIcons(slot);
  }

  function renderCard() {
    if (!pState.words.length) return;
    var word = pState.words[pState.index];
    var total = pState.words.length;
    var isShown = !pState.hideByDefault || pState.revealed;

    var counterEl = $('presenterCounter');
    if (counterEl) counterEl.textContent = 'Card ' + (pState.index + 1) + ' / ' + total;

    var catEl = $('presenterCategory');
    if (catEl) catEl.textContent = pState.categoryNameFn(word.category);

    var posEl = $('presenterPos');
    if (posEl) {
      if (word.partOfSpeech) {
        posEl.textContent = word.partOfSpeech;
        posEl.classList.remove('is-hidden');
      } else {
        posEl.classList.add('is-hidden');
      }
    }

    var wordEl = $('presenterWord');
    if (wordEl) wordEl.textContent = word.word || '';

    var phonEl = $('presenterPhonetic');
    if (phonEl) {
      phonEl.textContent = word.pronunciation || '';
      phonEl.classList.toggle('is-hidden', !word.pronunciation);
    }

    var revealArea = $('presenterRevealArea');
    var revealHint = $('presenterRevealHint');
    if (revealArea) revealArea.classList.toggle('is-hidden', !isShown);
    if (revealHint) revealHint.classList.toggle('is-hidden', isShown);

    var defEl = $('presenterDefinition');
    if (defEl) defEl.textContent = word.definition || 'No definition provided.';

    var exEl = $('presenterExample');
    if (exEl) {
      exEl.textContent = word.example ? '"' + word.example + '"' : '';
      exEl.classList.toggle('is-hidden', !word.example);
    }

    var synEl = $('presenterSynonyms');
    if (synEl) {
      var syns = Array.isArray(word.synonyms) ? word.synonyms : [];
      if (syns.length) {
        synEl.innerHTML = '<span style="font-size:0.75rem; font-weight:800; text-transform:uppercase; color:var(--dict-muted);">Synonyms:</span> ' +
          syns.map(function (s) { return '<span class="pos-badge">' + esc(s) + '</span>'; }).join(' ');
        synEl.classList.remove('is-hidden');
      } else {
        synEl.classList.add('is-hidden');
        synEl.innerHTML = '';
      }
    }

    setSlotIcon('presenterRevealIconSlot', isShown ? 'eye-off' : 'eye', 'w-4 h-4');
    var revLbl = $('presenterRevealLabel');
    if (revLbl) revLbl.textContent = isShown ? 'Hide Meaning' : 'Reveal Meaning';

    setSlotIcon('presenterQuizIconSlot', pState.hideByDefault ? 'eye-off' : 'eye', 'w-4 h-4');
    var quizLbl = $('presenterQuizLabel');
    if (quizLbl) quizLbl.textContent = pState.hideByDefault ? 'Quiz: Hidden' : 'Quiz: Always Show';

    var prevBtn = $('presenterPrevBtn');
    var nextBtn = $('presenterNextBtn');
    if (prevBtn) prevBtn.disabled = pState.index <= 0;
    if (nextBtn) nextBtn.disabled = pState.index >= total - 1;
  }

  function open(words, startIdx, categoryNameFn, playAudioFn) {
    if (!Array.isArray(words) || !words.length) return false;
    pState.words = words.slice();
    pState.index = Math.max(0, Math.min(typeof startIdx === 'number' ? startIdx : 0, pState.words.length - 1));
    pState.revealed = !pState.hideByDefault;
    pState.categoryNameFn = typeof categoryNameFn === 'function' ? categoryNameFn : function (c) { return c; };
    pState.playAudioFn = typeof playAudioFn === 'function' ? playAudioFn : function () {};
    pState.open = true;

    var modal = $('presenterModal');
    if (modal) modal.classList.add('open');
    renderCard();
    refreshIcons(modal);
    return true;
  }

  function close() {
    pState.open = false;
    var modal = $('presenterModal');
    if (modal) modal.classList.remove('open');
  }

  function isOpen() {
    return pState.open;
  }

  function next() {
    if (!pState.open || pState.index >= pState.words.length - 1) return;
    pState.index += 1;
    pState.revealed = !pState.hideByDefault;
    renderCard();
  }

  function prev() {
    if (!pState.open || pState.index <= 0) return;
    pState.index -= 1;
    pState.revealed = !pState.hideByDefault;
    renderCard();
  }

  function toggleReveal() {
    if (!pState.open) return;
    if (!pState.hideByDefault) {
      pState.hideByDefault = true;
      pState.revealed = false;
    } else {
      pState.revealed = !pState.revealed;
    }
    renderCard();
  }

  function toggleQuizMode() {
    if (!pState.open) return;
    pState.hideByDefault = !pState.hideByDefault;
    pState.revealed = !pState.hideByDefault;
    renderCard();
  }

  function shuffle() {
    if (!pState.open || pState.words.length < 2) return;
    for (var i = pState.words.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = pState.words[i];
      pState.words[i] = pState.words[j];
      pState.words[j] = tmp;
    }
    pState.index = 0;
    pState.revealed = !pState.hideByDefault;
    renderCard();
  }

  function speakCurrent() {
    if (!pState.open || !pState.words.length) return;
    var cur = pState.words[pState.index];
    if (cur) pState.playAudioFn(cur.audio, cur.word);
  }

  function getSnapshot() {
    return {
      open: pState.open,
      index: pState.index,
      total: pState.words.length,
      hideByDefault: pState.hideByDefault,
      revealed: pState.revealed,
      currentWord: pState.words[pState.index] ? pState.words[pState.index].word : ''
    };
  }

  global.DictPresenter = {
    open: open,
    close: close,
    isOpen: isOpen,
    next: next,
    prev: prev,
    toggleReveal: toggleReveal,
    toggleQuizMode: toggleQuizMode,
    shuffle: shuffle,
    speakCurrent: speakCurrent,
    getSnapshot: getSnapshot
  };
})(typeof window !== 'undefined' ? window : globalThis);
