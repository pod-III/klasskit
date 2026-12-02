/* ============================================================================
   LESSON PLANNER PRO — Main Controller, Cloud Sync, Undo/Redo & Drag Stages
   ============================================================================ */
(function (global) {
  'use strict';

  var SAVED_STORAGE_KEY = 'kk_lesson_planner_saved_v1';
  var DRAFT_STORAGE_KEY = 'kk_lesson_planner_draft_v1';
  var PREFS_KEY = 'kk_lesson_planner_prefs_v2';
  var THEME_KEY = 'theme_lesson-planner';
  var CLOUD_TOOL_KEY = 'lesson_planner';
  var MAX_HISTORY = 30;

  var savedLessons = [];
  var activeBloomTab = 3;
  var showcaseOnlyFilter = false;
  var openTipStageId = null;
  var allStagesCollapsed = false;
  var activeTab = 'all';
  var prevSectionCollapsed = false;
  var printMode = 'current';
  var selectedBinderIds = [];
  var confirmCallback = null;
  var draftTimer = null;
  var cloudSyncTimer = null;
  var toastTimer = null;
  var stagesSortable = null;
  var undoStack = [];
  var redoStack = [];
  var plan = null;

  function $(id) {
    return document.getElementById(id);
  }

  function D() { return global.LPData; }
  function C() { return global.LPCoach; }
  function B() { return global.LPBinder; }
  function LT() { return global.LPLiveTeach; }
  function esc(s) { return D().esc(s); }

  function safeCreateIcons(rootEl) {
    if (global.lucide && typeof global.lucide.createIcons === 'function') {
      try {
        if (rootEl && rootEl !== document) global.lucide.createIcons({ root: rootEl });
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
    safeCreateIcons(slot);
  }

  function showToast(msg, iconName) {
    var el = $('toast');
    var textEl = $('toastText');
    if (!el || !textEl) return;
    textEl.textContent = msg;
    setSlotIcon('toastIconSlot', iconName || 'info', 'w-4 h-4 shrink-0');
    el.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('show');
    }, 2800);
  }

  // =========================================================================
  // UNDO / REDO SNAPSHOTS
  // =========================================================================
  function updateUndoRedoButtons() {
    var uBtn = $('undoBtn');
    var rBtn = $('redoBtn');
    if (uBtn) uBtn.disabled = undoStack.length === 0;
    if (rBtn) rBtn.disabled = redoStack.length === 0;
  }

  function pushHistory() {
    if (!plan) return;
    var snapshot = JSON.stringify(plan);
    if (undoStack.length && undoStack[undoStack.length - 1] === snapshot) return;
    undoStack.push(snapshot);
    if (undoStack.length > MAX_HISTORY) undoStack.shift();
    redoStack = [];
    updateUndoRedoButtons();
  }

  function undo() {
    if (!undoStack.length) return false;
    redoStack.push(JSON.stringify(plan));
    plan = D().normalizePlan(JSON.parse(undoStack.pop()));
    updateUndoRedoButtons();
    syncAllUI();
    showToast('Undid last change', 'undo-2');
    return true;
  }

  function redo() {
    if (!redoStack.length) return false;
    undoStack.push(JSON.stringify(plan));
    plan = D().normalizePlan(JSON.parse(redoStack.pop()));
    updateUndoRedoButtons();
    syncAllUI();
    showToast('Redid change', 'redo-2');
    return true;
  }

  // =========================================================================
  // THEME & VIEW PREFS
  // =========================================================================
  function updateThemeUI() {
    var isDark = document.documentElement.classList.contains('dark');
    setSlotIcon('themeToggleIconSlot', isDark ? 'sun' : 'moon', 'w-4 h-4');
    var lbl = $('themeToggleLabel');
    if (lbl) lbl.textContent = isDark ? 'Paper' : 'Blackboard';
    var btn = $('themeToggleBtn');
    if (btn) btn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
  }

  function toggleTheme() {
    var nextDark = !document.documentElement.classList.contains('dark');
    document.documentElement.classList.toggle('dark', nextDark);
    try {
      localStorage.setItem(THEME_KEY, nextDark ? 'dark' : 'light');
    } catch (e) { /* ignore */ }
    if (global.KlassKitTheme && typeof global.KlassKitTheme.applyMode === 'function') {
      global.KlassKitTheme.applyMode(nextDark);
    }
    updateThemeUI();
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({
        activeTab: activeTab,
        prevCollapsed: prevSectionCollapsed
      }));
    } catch (e) { /* ignore */ }
  }

  function loadPrefs() {
    try {
      var raw = localStorage.getItem(PREFS_KEY);
      if (!raw) return;
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed.activeTab === 'string') activeTab = parsed.activeTab;
      if (parsed && typeof parsed.prevCollapsed === 'boolean') prevSectionCollapsed = parsed.prevCollapsed;
    } catch (e) { /* ignore */ }
  }

  function setActiveTab(tab) {
    var valid = ['all', 'setup', 'language', 'stages', 'closure'];
    activeTab = valid.indexOf(tab) >= 0 ? tab : 'all';

    var btns = document.querySelectorAll('[data-tab-btn]');
    btns.forEach(function (btn) {
      var isMatch = btn.getAttribute('data-tab-btn') === activeTab;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
    });

    var groups = document.querySelectorAll('[data-section-group]');
    groups.forEach(function (el) {
      var grp = el.getAttribute('data-section-group');
      var show = activeTab === 'all' || grp === activeTab;
      el.classList.toggle('is-hidden', !show);
    });

    savePrefs();
  }

  function jumpToSection(targetId) {
    if (!targetId) return;
    if (activeTab !== 'all') setActiveTab('all');
    var el = $(targetId);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  // =========================================================================
  // PERSISTENCE & SUPABASE CLOUD SYNC
  // =========================================================================
  function updateSyncBadge(text, toneClass) {
    var badge = $('syncStatusBadge');
    var lbl = $('syncStatusText');
    if (lbl) lbl.textContent = text;
    if (badge) {
      badge.classList.remove('lp-solid-green', 'lp-solid-orange', 'lp-solid-blue');
      badge.classList.add(toneClass || 'lp-solid-blue');
    }
  }

  function loadSavedLessonsLocal() {
    try {
      var raw = localStorage.getItem(SAVED_STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) savedLessons = parsed.map(D().normalizePlan);
      }
      if (!Array.isArray(savedLessons) || savedLessons.length === 0) {
        savedLessons = JSON.parse(JSON.stringify(D().SEED_LESSONS)).map(D().normalizePlan);
        persistSavedLocal();
      }
    } catch (e) {
      savedLessons = JSON.parse(JSON.stringify(D().SEED_LESSONS)).map(D().normalizePlan);
    }
    var badge = $('savedCountBadge');
    if (badge) badge.textContent = String(savedLessons.length);
  }

  function persistSavedLocal() {
    try {
      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(savedLessons));
    } catch (e) { /* ignore */ }
    var badge = $('savedCountBadge');
    if (badge) badge.textContent = String(savedLessons.length);
  }

  function loadDraftOrSampleLocal() {
    try {
      var rawDraft = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (rawDraft) {
        var parsed = JSON.parse(rawDraft);
        if (parsed && typeof parsed === 'object') {
          plan = D().normalizePlan(parsed);
          activeBloomTab = (plan.aim && plan.aim.bloomLevel) || 3;
          return true;
        }
      }
    } catch (e) { /* ignore */ }
    plan = D().normalizePlan(JSON.parse(JSON.stringify(D().SAMPLES['sample-job-fair'])));
    activeBloomTab = (plan.aim && plan.aim.bloomLevel) || 3;
    return false;
  }

  function persistDraftNow() {
    if (!plan) return;
    plan.updatedAt = new Date().toISOString();
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(plan));
    } catch (e) { /* ignore */ }
  }

  function queueCloudSave(immediate) {
    if (typeof global.saveProgress !== 'function') return;
    if (cloudSyncTimer) clearTimeout(cloudSyncTimer);
    var delay = immediate ? 50 : 750;
    updateSyncBadge('Saving...', 'lp-solid-orange');
    cloudSyncTimer = setTimeout(async function () {
      try {
        await global.saveProgress(CLOUD_TOOL_KEY, {
          savedLessons: savedLessons,
          draft: plan,
          updatedAt: new Date().toISOString()
        });
        updateSyncBadge('Cloud Synced', 'lp-solid-green');
      } catch (e) {
        updateSyncBadge('Local Only', 'lp-solid-orange');
      }
    }, delay);
  }

  function scheduleDraftSave() {
    if (draftTimer) clearTimeout(draftTimer);
    draftTimer = setTimeout(function () {
      persistDraftNow();
      queueCloudSave(false);
    }, 220);
  }

  async function hydrateFromCloud(hadLocalDraft) {
    if (typeof global.loadProgress !== 'function') {
      updateSyncBadge('Local Ready', 'lp-solid-blue');
      return;
    }
    try {
      var cloudData = await global.loadProgress(CLOUD_TOOL_KEY);
      if (!cloudData || typeof cloudData !== 'object') {
        updateSyncBadge('Cloud Synced', 'lp-solid-green');
        return;
      }

      var mergedChanged = false;
      if (Array.isArray(cloudData.savedLessons) && cloudData.savedLessons.length > 0) {
        var byId = new Map();
        savedLessons.forEach(function (l) { byId.set(l.id, l); });
        cloudData.savedLessons.forEach(function (rawCloud) {
          var item = D().normalizePlan(rawCloud);
          if (!item.id) return;
          var existing = byId.get(item.id);
          if (!existing) {
            byId.set(item.id, item);
            mergedChanged = true;
          } else {
            var cTime = Date.parse(item.updatedAt || '') || 0;
            var lTime = Date.parse(existing.updatedAt || '') || 0;
            if (cTime > lTime) {
              byId.set(item.id, item);
              mergedChanged = true;
            }
          }
        });
        if (mergedChanged) {
          savedLessons = Array.from(byId.values());
          persistSavedLocal();
        }
      }

      if (!hadLocalDraft && cloudData.draft && typeof cloudData.draft === 'object') {
        plan = D().normalizePlan(cloudData.draft);
        activeBloomTab = (plan.aim && plan.aim.bloomLevel) || 3;
        persistDraftNow();
        mergedChanged = true;
      }

      if (mergedChanged) syncAllUI();
      updateSyncBadge('Cloud Synced', 'lp-solid-green');
    } catch (e) {
      updateSyncBadge('Local Only', 'lp-solid-orange');
    }
  }

  // =========================================================================
  // UI BINDINGS & LISTENERS
  // =========================================================================
  function bindListeners() {
    $('themeToggleBtn').addEventListener('click', toggleTheme);
    $('undoBtn').addEventListener('click', undo);
    $('redoBtn').addEventListener('click', redo);
    $('sampleSelect').addEventListener('change', function (e) { handleLoadSample(e.target.value); });
    $('openSavedBtn').addEventListener('click', openSavedModal);
    $('saveLessonBtn').addEventListener('click', saveCurrentLesson);
    $('launchLiveTeachBtn').addEventListener('click', openLiveTeach);
    $('openPrintBtn').addEventListener('click', openPrintModal);

    // Tabs strip
    document.querySelectorAll('[data-tab-btn]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setActiveTab(btn.getAttribute('data-tab-btn'));
      });
    });

    // Previous Lesson Section
    $('prevToggleBtn').addEventListener('click', togglePrevSection);
    $('prevLessonSelect').addEventListener('change', function (e) { handlePrevLessonChange(e.target.value); });
    $('customPrevTitle').addEventListener('input', function (e) { updateCustomPrev('title', e.target.value); });
    $('customPrevBloom').addEventListener('change', function (e) { updateCustomPrev('bloomLevel', parseInt(e.target.value, 10) || 1); });
    $('customPrevTL').addEventListener('input', function (e) { updateCustomPrev('targetLanguage', e.target.value); });

    $('prevRecycleChips').addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-recycle-term]');
      if (btn) recycleTerm(btn.dataset.recycleTerm);
    });

    // Meta fields
    var metaInputs = [
      ['fTeacher', 'teacher'], ['fPA', 'pa'], ['fClassCode', 'classCode'],
      ['fClassroom', 'classroom'], ['fStudents', 'numStudents'], ['fDate', 'date'],
      ['fLessonNo', 'lessonNo'], ['fTitle', 'title'], ['fChallenges', 'challenges'], ['fCcqs', 'ccqs']
    ];
    metaInputs.forEach(function (pair) {
      var el = $(pair[0]);
      if (el) el.addEventListener('input', function (e) { setMeta(pair[1], e.target.value); });
    });

    $('fCefr').addEventListener('change', function (e) { setMeta('cefr', e.target.value); });
    $('fAgeGroup').addEventListener('change', function (e) { setMeta('ageGroup', e.target.value); });
    $('fMethodology').addEventListener('change', function (e) {
      setMeta('methodology', e.target.value);
      updateMethodologyInfo();
    });
    $('toggleMethodInfoBtn').addEventListener('click', toggleMethodologyInfo);
    $('generateStarterBtn').addEventListener('click', requestGenerateStarterStages);

    // Reflection fields
    $('fReflWell').addEventListener('input', function (e) {
      plan.reflection.wentWell = e.target.value;
      refreshLiveCalculations();
    });
    $('fReflNext').addEventListener('input', function (e) {
      plan.reflection.nextClassNotes = e.target.value;
      refreshLiveCalculations();
    });
    $('nextSequenceBtn').addEventListener('click', startNextLessonInSequence);

    // Aim Builder
    $('bloomTabs').addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-bloom-level]');
      if (!btn) return;
      activeBloomTab = parseInt(btn.dataset.bloomLevel, 10) || 1;
      renderBloomUI();
    });
    $('bloomVerbsList').addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-bloom-verb]');
      if (!btn) return;
      pickBloomVerb(parseInt(btn.dataset.bloomLevel, 10) || activeBloomTab, btn.dataset.bloomVerb);
    });
    $('fillExampleAimBtn').addEventListener('click', applyExampleAimForTab);
    $('fAimStarter').addEventListener('change', function (e) { setAim('starter', e.target.value); });
    $('fAimGoal').addEventListener('input', function (e) { setAim('goal', e.target.value); });
    $('fAimSecondary').addEventListener('input', function (e) { setAim('secondary', e.target.value); });

    // Target Language & Materials
    $('fTLVocab').addEventListener('input', function (e) { setTL('vocab', e.target.value); });
    $('fTLGrammar').addEventListener('input', function (e) { setTL('grammar', e.target.value); });
    $('fTLSpeaking').addEventListener('input', function (e) { setTL('speaking', e.target.value); });
    $('extraMaterialInput').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        addExtraMaterial();
      }
    });
    $('addExtraMaterialBtn').addEventListener('click', addExtraMaterial);
    $('mainMaterialsChips').addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-remove-extra]');
      if (btn) removeExtraMaterial(btn.dataset.removeExtra);
    });
    $('copyMatsBtn').addEventListener('click', copyMaterialsChecklist);
    $('sidebarMaterialsList').addEventListener('click', function (e) {
      var row = e.target.closest('[data-mat-key]');
      if (row) toggleMaterialChecked(row.getAttribute('data-mat-key'));
    });

    // Time Budget Bar
    $('fStartTime').addEventListener('input', function (e) { setTimeMeta('startTime', e.target.value); });
    $('fMinsRequired').addEventListener('input', function (e) { setTimeMeta('minutesRequired', parseInt(e.target.value, 10) || 0); });

    // Stages Controls
    $('autoFitBtn').addEventListener('click', autoFitTimings);
    $('collapseAllBtn').addEventListener('click', toggleAllStagesCollapsed);
    $('showcaseFilterToggle').addEventListener('change', function (e) { toggleShowcaseFilter(e.target.checked); });

    var stagesEl = $('stagesList');
    stagesEl.addEventListener('click', function (e) {
      var actionBtn = e.target.closest('[data-stage-action]');
      if (!actionBtn) return;
      var action = actionBtn.dataset.stageAction;
      var id = actionBtn.dataset.stageId;
      var idx = parseInt(actionBtn.dataset.stageIdx, 10);

      if (action === 'step-down') stepTiming(id, -5);
      else if (action === 'step-up') stepTiming(id, 5);
      else if (action === 'toggle-tip') toggleStageTip(id);
      else if (action === 'toggle-collapse') toggleSingleStageCollapse(id);
      else if (action === 'move-up') moveStage(idx, -1);
      else if (action === 'move-down') moveStage(idx, 1);
      else if (action === 'insert-below') insertStageAfter(idx);
      else if (action === 'duplicate') duplicateStage(idx);
      else if (action === 'delete') deleteStage(idx);
      else if (action === 'toggle-interaction') toggleInteraction(id, actionBtn.dataset.interaction, actionBtn);
      else if (action === 'add-mat') addStageMat(id);
      else if (action === 'remove-mat') removeStageMat(id, parseInt(actionBtn.dataset.matIndex, 10));
    });

    stagesEl.addEventListener('input', function (e) {
      var field = e.target.dataset.stageField;
      var id = e.target.dataset.stageId;
      if (!field || !id) return;
      if (field === 'timing') updateStageTiming(id, e.target.value);
      else if (field === 'procedure') updateStageProcedure(id, e.target.value);
      else if (field === 'stageAim') updateStageField(id, 'stageAim', e.target.value, false);
    });

    stagesEl.addEventListener('change', function (e) {
      var field = e.target.dataset.stageField;
      var id = e.target.dataset.stageId;
      if (!field || !id) return;
      if (field === 'type') updateStageField(id, 'type', e.target.value, true);
      else if (field === 'showcase') updateStageField(id, 'showcase', e.target.checked, true);
    });

    stagesEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.dataset.stageField === 'mat-input') {
        e.preventDefault();
        addStageMat(e.target.dataset.stageId);
      }
    });

    // Quick Add Stage & Closure Coach
    $('quickAddBar').addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-quick-type]');
      if (!btn) return;
      var type = btn.dataset.quickType;
      var timing = parseInt(btn.dataset.quickTiming, 10) || 5;
      var ints = (btn.dataset.quickInt || 'T-S').split(',').filter(Boolean);
      addStage(type, timing, ints, '');
    });

    $('closureButtons').addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-closure-preset]');
      if (!btn) return;
      var preset = D().CLOSURE_PRESETS[btn.dataset.closurePreset];
      if (preset) {
        addStage(preset.type, preset.timing, preset.interactions.slice(), preset.procedure);
        showToast('Added "' + preset.type + '" stage to your lesson!', 'sparkles');
      }
    });

    // Sidebar Audit Jump Links & Timeline Mini-Map Click
    $('auditList').addEventListener('click', function (e) {
      var item = e.target.closest('[data-audit-target]');
      if (item) jumpToSection(item.getAttribute('data-audit-target'));
    });

    $('stageTimelineBar').addEventListener('click', function (e) {
      var seg = e.target.closest('[data-timeline-stage-id]');
      if (!seg) return;
      if (activeTab !== 'all' && activeTab !== 'stages') setActiveTab('stages');
      var row = $('row-' + seg.getAttribute('data-timeline-stage-id'));
      if (row && typeof row.scrollIntoView === 'function') {
        row.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });

    // Saved Lessons Modal
    $('savedSearchInput').addEventListener('input', function () {
      $('savedLessonsList').innerHTML = B().renderSavedList(savedLessons, plan.id, getSavedModalFilters());
      safeCreateIcons($('savedLessonsList'));
    });
    $('savedClassFilter').addEventListener('change', function () {
      $('savedLessonsList').innerHTML = B().renderSavedList(savedLessons, plan.id, getSavedModalFilters());
      safeCreateIcons($('savedLessonsList'));
    });

    $('savedLessonsList').addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-saved-action]');
      if (!btn || !btn.dataset.lessonId) return;
      var action = btn.dataset.savedAction;
      var id = btn.dataset.lessonId;
      if (action === 'link') linkSavedAsPrev(id);
      else if (action === 'duplicate') duplicateSavedLesson(id);
      else if (action === 'open') loadSavedIntoEditor(id);
      else if (action === 'delete') confirmDeleteSaved(id);
    });

    $('exportSavedBtn').addEventListener('click', exportSavedLessons);
    $('importSavedInput').addEventListener('change', importSavedLessons);

    // Print & Binder Modal
    $('printModeCurrentBtn').addEventListener('click', function () { setPrintMode('current'); });
    $('printModeBinderBtn').addEventListener('click', function () { setPrintMode('binder'); });
    $('binderLessonPicker').addEventListener('change', function (e) {
      var cb = e.target;
      if (!cb || !cb.value) return;
      if (cb.checked) {
        if (selectedBinderIds.indexOf(cb.value) < 0) selectedBinderIds.push(cb.value);
      } else {
        selectedBinderIds = selectedBinderIds.filter(function (id) { return id !== cb.value; });
      }
      renderPrintModalBody();
    });
    $('copyMarkdownBtn').addEventListener('click', copyCurrentPlanMarkdown);
    $('printTriggerBtn').addEventListener('click', function () { global.print(); });

    // Live Teach Modal Controls
    $('liveCloseBtn').addEventListener('click', function () { LT().close(); });
    $('liveChimeToggleBtn').addEventListener('click', function () { LT().toggleChime(); });
    $('livePrevStageBtn').addEventListener('click', function () { LT().prevStage(); });
    $('liveNextStageBtn').addEventListener('click', function () { LT().nextStage(); });
    $('liveMinusMinBtn').addEventListener('click', function () { LT().adjustMinutes(-1); });
    $('livePlusMinBtn').addEventListener('click', function () { LT().adjustMinutes(1); });
    $('liveResetTimerBtn').addEventListener('click', function () { LT().resetCurrentStage(); });
    $('livePlayPauseBtn').addEventListener('click', function () { LT().togglePlay(); });

    // Shared Modal Dismissals
    $('confirmCloseBtn').addEventListener('click', function () { closeModal('confirmModal'); });
    $('confirmCancelBtn').addEventListener('click', function () { closeModal('confirmModal'); });
    $('savedCloseBtn').addEventListener('click', function () { closeModal('savedModal'); });
    $('printCloseBtn').addEventListener('click', function () { closeModal('printModal'); });

    ['confirmModal', 'savedModal', 'printModal'].forEach(function (id) {
      $(id).addEventListener('click', function (e) {
        if (e.target && e.target.id === id) closeModal(id);
      });
    });

    // Global Keyboard Shortcuts
    document.addEventListener('keydown', handleGlobalKeyDown);
    global.addEventListener('klasskit:theme-change', updateThemeUI);
    global.addEventListener('storage', function (e) {
      if (e.key === THEME_KEY || e.key === 'theme_hub') updateThemeUI();
    });
  }

  function handleGlobalKeyDown(e) {
    if (LT() && LT().isOpen()) {
      if (e.key === 'Escape') {
        e.preventDefault();
        LT().close();
      } else if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        LT().togglePlay();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        LT().nextStage();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        LT().prevStage();
      }
      return;
    }

    if (e.key === 'Escape') {
      ['confirmModal', 'savedModal', 'printModal'].forEach(closeModal);
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      saveCurrentLesson();
      return;
    }

    var tag = document.activeElement && document.activeElement.tagName
      ? document.activeElement.tagName.toUpperCase()
      : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      redo();
    }
  }

  // =========================================================================
  // SYNC & RENDERING
  // =========================================================================
  function syncAllUI() {
    $('fTeacher').value = plan.teacher || '';
    $('fPA').value = plan.pa || '';
    $('fClassCode').value = plan.classCode || '';
    $('fClassroom').value = plan.classroom || '';
    $('fCefr').value = plan.cefr || 'A2';
    $('fAgeGroup').value = plan.ageGroup || D().AGE_GROUPS[1];
    $('fStudents').value = plan.numStudents || '';
    $('fDate').value = plan.date || '';
    $('fLessonNo').value = plan.lessonNo || '';
    $('fTitle').value = plan.title || '';
    $('fMethodology').value = plan.methodology || 'ESA';

    $('fAimStarter').value = plan.aim.starter || 'SWBAT';
    $('fAimGoal').value = plan.aim.goal || '';
    $('fAimSecondary').value = plan.aim.secondary || '';
    if (plan.aim.bloomLevel) activeBloomTab = plan.aim.bloomLevel;

    $('fTLVocab').value = plan.tl.vocab || '';
    $('fTLGrammar').value = plan.tl.grammar || '';
    $('fTLSpeaking').value = plan.tl.speaking || '';
    $('fCcqs').value = plan.ccqs || '';
    $('fChallenges').value = plan.challenges || '';
    $('fReflWell').value = (plan.reflection && plan.reflection.wentWell) || '';
    $('fReflNext').value = (plan.reflection && plan.reflection.nextClassNotes) || '';

    $('fStartTime').value = plan.startTime || '18:00';
    $('fMinsRequired').value = plan.minutesRequired || 80;

    renderPrevDropdown();
    renderPrevPreview();
    renderBloomUI();
    renderStagesTable();
    refreshLiveCalculations({ immediatePersist: true });
  }

  function applyPrevCollapsedUI() {
    var body = $('prevBody');
    var lbl = $('prevToggleLabel');
    if (body) body.classList.toggle('is-hidden', prevSectionCollapsed);
    if (lbl) lbl.textContent = prevSectionCollapsed ? 'Show' : 'Hide';
    setSlotIcon('prevToggleIconSlot', prevSectionCollapsed ? 'chevron-down' : 'chevron-up', 'w-3.5 h-3.5');
  }

  function togglePrevSection() {
    prevSectionCollapsed = !prevSectionCollapsed;
    applyPrevCollapsedUI();
    savePrefs();
  }

  function renderPrevDropdown() {
    var sel = $('prevLessonSelect');
    var html = '<option value="none">— New Unit / First Lesson (No Previous Link)</option>';
    savedLessons.forEach(function (l) {
      var lvl = (l.aim && l.aim.bloomLevel) || 1;
      html += '<option value="' + esc(l.id) + '">' + esc(l.title || l.classCode || 'Untitled') + ' (Bloom L' + lvl + ')</option>';
    });
    html += '<option value="custom">+ Custom Previous Lesson...</option>';
    sel.innerHTML = html;

    if (plan.prevMode === 'none') sel.value = 'none';
    else if (plan.prevMode === 'custom') sel.value = 'custom';
    else sel.value = savedLessons.some(function (l) { return l.id === plan.prevId; }) ? plan.prevId : 'none';

    $('customPrevBox').classList.toggle('is-hidden', plan.prevMode !== 'custom');
    $('customPrevTitle').value = plan.customPrev.title || '';
    $('customPrevBloom').value = plan.customPrev.bloomLevel || 1;
    $('customPrevTL').value = plan.customPrev.targetLanguage || '';
  }

  function handlePrevLessonChange(val) {
    pushHistory();
    if (val === 'none') {
      plan.prevMode = 'none';
      plan.prevId = '';
    } else if (val === 'custom') {
      plan.prevMode = 'custom';
      plan.prevId = '';
    } else {
      plan.prevMode = 'saved';
      plan.prevId = val;
    }
    $('customPrevBox').classList.toggle('is-hidden', val !== 'custom');
    renderPrevPreview();
    refreshLiveCalculations({ immediatePersist: true });
  }

  function updateCustomPrev(field, val) {
    plan.customPrev[field] = val;
    renderPrevPreview();
    refreshLiveCalculations();
  }

  function getLinkedPrev() {
    if (!plan || plan.prevMode === 'none') return null;
    if (plan.prevMode === 'custom') {
      if (!plan.customPrev.title.trim()) return null;
      return {
        title: plan.customPrev.title.trim(),
        bloomLevel: plan.customPrev.bloomLevel || 1,
        aimText: 'Custom previous lesson',
        tlTerms: plan.customPrev.targetLanguage.split(',').map(function (s) { return s.trim(); }).filter(Boolean)
      };
    }
    var found = savedLessons.find(function (l) { return l.id === plan.prevId; });
    if (!found) return null;
    var rawTerms = [found.tl && found.tl.vocab, found.tl && found.tl.grammar].filter(Boolean).join(',');
    return {
      title: found.title || 'Previous Lesson',
      bloomLevel: (found.aim && found.aim.bloomLevel) || 1,
      aimText: ((found.aim && found.aim.starter) || 'SWBAT') + ' ' + ((found.aim && found.aim.verb) || '') + ' ' + ((found.aim && found.aim.goal) || ''),
      tlTerms: rawTerms.split(',').map(function (s) { return s.trim(); }).filter(Boolean)
    };
  }

  function renderPrevPreview() {
    var prev = getLinkedPrev();
    var card = $('prevPreviewCard');
    if (!prev) {
      card.classList.add('is-hidden');
      return;
    }
    card.classList.remove('is-hidden');
    var b = D().BLOOMS.find(function (x) { return x.level === prev.bloomLevel; }) || D().BLOOMS[0];
    $('prevPreviewTitle').textContent = prev.title;
    $('prevPreviewBloom').textContent = 'Bloom L' + b.level + ': ' + b.name;
    $('prevPreviewAim').textContent = prev.aimText;
    var chipsEl = $('prevRecycleChips');
    chipsEl.innerHTML = prev.tlTerms.length
      ? prev.tlTerms.map(function (t) {
          return '<button type="button" data-recycle-term="' + esc(t) + '" class="lp-btn lp-btn-xs lp-solid-orange" title="Add to today\'s Vocabulary">+ ' + esc(t) + '</button>';
        }).join('')
      : '<span style="font-size:0.74rem; color:var(--lp-muted);">No target language tags</span>';
  }

  function recycleTerm(term) {
    var cur = plan.tl.vocab.trim();
    var exists = cur.toLowerCase().indexOf(term.toLowerCase()) >= 0;
    if (!exists) {
      pushHistory();
      plan.tl.vocab = cur ? cur + ', ' + term : term;
      $('fTLVocab').value = plan.tl.vocab;
      refreshLiveCalculations({ immediatePersist: true });
      showToast('Recycled "' + term + '" into Vocabulary!', 'sparkles');
    } else {
      showToast('"' + term + '" is already in Vocabulary.', 'info');
    }
  }

  function setMeta(k, v) {
    plan[k] = v;
    refreshLiveCalculations();
  }

  function setTL(k, v) {
    plan.tl[k] = v;
    refreshLiveCalculations();
  }

  function setTimeMeta(k, v) {
    plan[k] = v;
    updateClockTimesInPlace();
    refreshLiveCalculations();
  }

  function toggleMethodologyInfo() {
    var box = $('methodologyInfoBox');
    box.classList.toggle('is-hidden');
    updateMethodologyInfo();
  }

  function updateMethodologyInfo() {
    var m = D().METHODOLOGIES[plan.methodology];
    var box = $('methodologyInfoBox');
    if (m && box) box.innerHTML = '<strong>' + esc(plan.methodology) + ':</strong> ' + esc(m.desc);
  }

  function requestGenerateStarterStages() {
    function applyStarter() {
      pushHistory();
      var m = D().METHODOLOGIES[plan.methodology] || D().METHODOLOGIES.ESA;
      plan.stages = m.starter.map(function (s) {
        return {
          id: D().uid(),
          timing: s.timing,
          type: s.type,
          interactions: s.interactions.slice(),
          procedure: s.procedure,
          stageAim: '',
          materials: [],
          showcase: false,
          collapsed: false
        };
      });
      renderStagesTable();
      refreshLiveCalculations({ immediatePersist: true });
      showToast('Generated ' + plan.methodology + ' starter stages!', 'zap');
    }

    if (plan.stages.length > 0) {
      openConfirm(
        'Generate ' + plan.methodology + ' Starter Stages?',
        'Replace your current ' + plan.stages.length + ' stage(s) with an ideal ' + plan.methodology + ' sequence? (You can Undo anytime.)',
        applyStarter
      );
    } else {
      applyStarter();
    }
  }

  // =========================================================================
  // BLOOM'S AIM BUILDER
  // =========================================================================
  function renderBloomUI() {
    $('bloomTabs').innerHTML = D().BLOOMS.map(function (b) {
      var isActive = activeBloomTab === b.level;
      var isSelected = plan.aim.bloomLevel === b.level;
      return '<button type="button" data-bloom-level="' + b.level + '" class="bloom-tab ' + (isActive ? 'active ' + b.color : '') + '">' +
        'L' + b.level + ' ' + esc(b.name) + (isSelected ? ' *' : '') +
      '</button>';
    }).join('');

    var cur = D().BLOOMS.find(function (b) { return b.level === activeBloomTab; }) || D().BLOOMS[0];
    $('bloomDesc').textContent = 'Level ' + cur.level + ' (' + cur.name + '): ' + cur.desc;
    $('bloomVerbsList').innerHTML = cur.verbs.map(function (v) {
      var sel = plan.aim.verb === v && plan.aim.bloomLevel === cur.level;
      return '<button type="button" data-bloom-level="' + cur.level + '" data-bloom-verb="' + esc(v) + '" class="verb-pill ' + (sel ? 'selected' : '') + '">' + esc(v) + '</button>';
    }).join('');

    updateAimPreview();
  }

  function pickBloomVerb(level, verb) {
    pushHistory();
    plan.aim.bloomLevel = level;
    plan.aim.verb = verb;
    activeBloomTab = level;
    renderBloomUI();
    refreshLiveCalculations({ immediatePersist: true });
  }

  function applyExampleAimForTab() {
    var cur = D().BLOOMS.find(function (b) { return b.level === activeBloomTab; }) || D().BLOOMS[2];
    pushHistory();
    plan.aim.bloomLevel = cur.level;
    plan.aim.verb = cur.verbs[0];
    plan.aim.goal = cur.exampleGoal;
    $('fAimGoal').value = plan.aim.goal;
    renderBloomUI();
    refreshLiveCalculations({ immediatePersist: true });
    showToast('Loaded L' + cur.level + ' (' + cur.name + ') example aim!', 'wand-2');
  }

  function setAim(k, v) {
    plan.aim[k] = v;
    updateAimPreview();
    refreshLiveCalculations();
  }

  function updateAimPreview() {
    var b = D().BLOOMS.find(function (x) { return x.level === plan.aim.bloomLevel; });
    $('aimBloomBadge').textContent = b ? 'Bloom L' + b.level + ': ' + b.name : 'No Verb Picked';
    $('lockedVerbPill').textContent = plan.aim.verb || '[pick verb]';
    $('fullAimPreview').innerHTML =
      esc(plan.aim.starter) + ' <span style="text-decoration:underline;">' + esc(plan.aim.verb || '___') + '</span> ' + esc(plan.aim.goal || '...');

    var vague = C().detectVagueVerbs(plan.aim.goal);
    var alertBox = $('vagueVerbAlert');
    if (vague.length > 0) {
      alertBox.classList.remove('is-hidden');
      alertBox.innerHTML = '<i data-lucide="triangle-alert" class="w-4 h-4 shrink-0"></i><span><strong>Vague Verb Detected ("' + esc(vague.join('", "')) + '"):</strong> Replace unobservable verbs with your chosen measurable Bloom verb.</span>';
      safeCreateIcons(alertBox);
    } else {
      alertBox.classList.add('is-hidden');
    }
  }

  // =========================================================================
  // STAGES TABLE & SORTABLE DRAG-TO-REORDER
  // =========================================================================
  function updateClockTimesInPlace() {
    var times = C().computeClockTimes(plan);
    plan.stages.forEach(function (st, idx) {
      var el = $('clock-' + st.id);
      if (el && times[idx]) el.textContent = times[idx].start;
    });
  }

  function initStagesSortable() {
    var container = $('stagesList');
    if (stagesSortable && typeof stagesSortable.destroy === 'function') {
      try { stagesSortable.destroy(); } catch (e) { /* ignore */ }
      stagesSortable = null;
    }
    if (!container || !plan.stages.length || typeof global.Sortable !== 'function') return;

    try {
      stagesSortable = new global.Sortable(container, {
        animation: 300,
        handle: '.stage-drag-handle',
        forceFallback: true,
        fallbackOnBody: true,
        fallbackTolerance: 3,
        ghostClass: 'sortable-ghost',
        fallbackClass: 'sortable-fallback',
        disabled: showcaseOnlyFilter,
        onEnd: function (evt) {
          if (evt.oldIndex == null || evt.newIndex == null || evt.oldIndex === evt.newIndex) return;
          pushHistory();
          var moved = plan.stages.splice(evt.oldIndex, 1)[0];
          plan.stages.splice(evt.newIndex, 0, moved);
          renderStagesTable();
          refreshLiveCalculations({ immediatePersist: true });
        }
      });
    } catch (e) { /* ignore in test VM without DOM */ }
  }

  function renderStagesTable() {
    var container = $('stagesList');
    var times = C().computeClockTimes(plan);

    if (plan.stages.length === 0) {
      if (stagesSortable && typeof stagesSortable.destroy === 'function') {
        try { stagesSortable.destroy(); } catch (e) { /* ignore */ }
        stagesSortable = null;
      }
      container.innerHTML = '<div style="text-align:center; padding:1.5rem; border:2px dashed var(--lp-border); border-radius:0.9rem; color:var(--lp-muted); font-size:0.84rem;">No stages yet. Use <strong>+ Quick Add Stage</strong> below or click <strong>Generate Starter Stages</strong>.</div>';
      return;
    }

    allStagesCollapsed = plan.stages.length > 0 && plan.stages.every(function (s) { return Boolean(s.collapsed); });
    var colLbl = $('collapseAllLabel');
    if (colLbl) colLbl.textContent = allStagesCollapsed ? 'Expand All' : 'Collapse All';

    container.innerHTML = plan.stages.map(function (st, idx) {
      var hideRow = showcaseOnlyFilter && !st.showcase;
      var tipOpen = openTipStageId === st.id;
      var t = times[idx] || { start: '--:--', end: '--:--' };
      return '' +
        '<div class="stage-row ' + (st.showcase ? 'is-showcase ' : '') + (st.collapsed ? 'is-collapsed ' : '') + (hideRow ? 'is-hidden' : '') + '" id="row-' + esc(st.id) + '" data-stage-id="' + esc(st.id) + '">' +
          '<div class="stage-row-head">' +
            '<div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.4rem;">' +
              '<span class="stage-drag-handle" title="Drag to reorder stage" aria-label="Drag to reorder stage"><i data-lucide="grip-vertical" class="w-4 h-4"></i></span>' +
              '<span class="lp-badge lp-solid-blue">#' + (idx + 1) + '</span>' +
              '<span class="clock-pill" id="clock-' + esc(st.id) + '">' + esc(t.start) + '</span>' +
              '<div style="display:inline-flex; align-items:center; gap:3px;">' +
                '<button type="button" data-stage-action="step-down" data-stage-id="' + esc(st.id) + '" class="lp-btn lp-btn-xs" title="-5 mins">-5</button>' +
                '<input type="number" min="0" max="180" value="' + st.timing + '" data-stage-field="timing" data-stage-id="' + esc(st.id) + '" aria-label="Stage duration in minutes" class="lp-input" style="width:54px; padding:0.2rem 0.3rem; text-align:center;" />' +
                '<span style="font-size:0.72rem; font-weight:800;">m</span>' +
                '<button type="button" data-stage-action="step-up" data-stage-id="' + esc(st.id) + '" class="lp-btn lp-btn-xs" title="+5 mins">+5</button>' +
              '</div>' +
              '<select data-stage-field="type" data-stage-id="' + esc(st.id) + '" aria-label="Stage type" class="lp-select" style="width:auto; padding:0.26rem 0.5rem; font-size:0.76rem;">' +
                D().STAGE_TYPES.map(function (typeOpt) {
                  return '<option value="' + esc(typeOpt) + '" ' + (st.type === typeOpt ? 'selected' : '') + '>' + esc(typeOpt) + '</option>';
                }).join('') +
              '</select>' +
              '<button type="button" data-stage-action="toggle-tip" data-stage-id="' + esc(st.id) + '" class="lp-btn lp-btn-xs lp-solid-orange" title="Coaching tip for this stage">' +
                '<i data-lucide="circle-help" class="w-3.5 h-3.5"></i>' +
              '</button>' +
            '</div>' +
            '<div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.3rem;">' +
              '<label class="' + (st.showcase ? 'lp-solid-orange' : '') + '" style="display:inline-flex; align-items:center; gap:4px; font-size:0.72rem; font-weight:800; cursor:pointer; padding:0.2rem 0.5rem; border:2px solid var(--lp-border); border-radius:0.65rem; background:var(--lp-surface);">' +
                '<input type="checkbox" data-stage-field="showcase" data-stage-id="' + esc(st.id) + '" ' + (st.showcase ? 'checked' : '') + ' />' +
                '<i data-lucide="star" class="w-3 h-3"></i><span>Showcase</span>' +
              '</label>' +
              '<button type="button" data-stage-action="toggle-collapse" data-stage-id="' + esc(st.id) + '" class="lp-btn lp-btn-xs" title="Collapse or expand stage" aria-label="Toggle collapse">' +
                '<i data-lucide="' + (st.collapsed ? 'chevron-down' : 'chevron-up') + '" class="w-3.5 h-3.5"></i>' +
              '</button>' +
              '<button type="button" data-stage-action="move-up" data-stage-idx="' + idx + '" class="lp-btn lp-btn-xs" ' + (idx === 0 ? 'disabled' : '') + ' title="Move Up" aria-label="Move stage up">' +
                '<i data-lucide="arrow-up" class="w-3.5 h-3.5"></i>' +
              '</button>' +
              '<button type="button" data-stage-action="move-down" data-stage-idx="' + idx + '" class="lp-btn lp-btn-xs" ' + (idx === plan.stages.length - 1 ? 'disabled' : '') + ' title="Move Down" aria-label="Move stage down">' +
                '<i data-lucide="arrow-down" class="w-3.5 h-3.5"></i>' +
              '</button>' +
              '<button type="button" data-stage-action="insert-below" data-stage-idx="' + idx + '" class="lp-btn lp-btn-xs lp-solid-blue" title="Insert blank stage below">+Below</button>' +
              '<button type="button" data-stage-action="duplicate" data-stage-idx="' + idx + '" class="lp-btn lp-btn-xs" title="Duplicate stage" aria-label="Duplicate stage">' +
                '<i data-lucide="copy" class="w-3.5 h-3.5"></i>' +
              '</button>' +
              '<button type="button" data-stage-action="delete" data-stage-idx="' + idx + '" class="lp-btn lp-btn-xs lp-solid-pink" title="Delete stage" aria-label="Delete stage">' +
                '<i data-lucide="x" class="w-3.5 h-3.5"></i>' +
              '</button>' +
            '</div>' +
          '</div>' +
          '<div class="stage-row-body">' +
            '<div>' +
              '<div class="lp-label">Interaction Patterns</div>' +
              '<div style="display:flex; flex-wrap:wrap; gap:0.35rem;">' +
                D().INTERACTION_PATTERNS.map(function (p) {
                  var active = st.interactions.indexOf(p) >= 0;
                  return '<button type="button" data-stage-action="toggle-interaction" data-stage-id="' + esc(st.id) + '" data-interaction="' + esc(p) + '" class="interaction-pill ' + (active ? 'active' : '') + '">' + esc(p) + '</button>';
                }).join('') +
              '</div>' +
              '<div style="margin-top:0.55rem;">' +
                '<label class="lp-label" style="margin-bottom:2px;">Stage Aim (Optional)</label>' +
                '<input type="text" data-stage-field="stageAim" data-stage-id="' + esc(st.id) + '" value="' + esc(st.stageAim || '') + '" class="lp-input" style="padding:0.28rem 0.5rem; font-size:0.75rem;" placeholder="Why this stage?" />' +
              '</div>' +
              (tipOpen ? '<div class="stage-tip-box"><strong>' + esc(st.type) + ' Tip:</strong> ' + esc(D().STAGE_TIPS[st.type] || '') + '</div>' : '') +
            '</div>' +
            '<div>' +
              '<textarea data-stage-field="procedure" data-stage-id="' + esc(st.id) + '" class="lp-textarea" placeholder="Describe teacher & student actions... Wrap props in [brackets] like [handout] to auto-sync!">' + esc(st.procedure) + '</textarea>' +
              '<div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.35rem; margin-top:0.45rem;">' +
                '<input id="smat-' + esc(st.id) + '" data-stage-field="mat-input" data-stage-id="' + esc(st.id) + '" class="lp-input" style="width:175px; padding:0.25rem 0.55rem; font-size:0.75rem;" placeholder="+ Material tag..." />' +
                '<button type="button" data-stage-action="add-mat" data-stage-id="' + esc(st.id) + '" class="lp-btn lp-btn-xs lp-solid-green">+ Mat</button>' +
                (st.materials || []).map(function (m, mi) {
                  return '<span class="lp-badge lp-solid-orange">' + esc(m) + ' <button type="button" data-stage-action="remove-mat" data-stage-id="' + esc(st.id) + '" data-mat-index="' + mi + '" aria-label="Remove ' + esc(m) + '" style="border:none;background:none;color:inherit;cursor:pointer;font-weight:800;padding:0 2px;">x</button></span>';
                }).join('') +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>';
    }).join('');

    safeCreateIcons(container);
    initStagesSortable();
  }

  function updateStageTiming(id, val) {
    var st = plan.stages.find(function (s) { return s.id === id; });
    if (!st) return;
    st.timing = Math.max(0, parseInt(val, 10) || 0);
    updateClockTimesInPlace();
    refreshLiveCalculations();
  }

  function stepTiming(id, delta) {
    var st = plan.stages.find(function (s) { return s.id === id; });
    if (!st) return;
    pushHistory();
    st.timing = Math.max(0, (parseInt(st.timing, 10) || 0) + delta);
    renderStagesTable();
    refreshLiveCalculations({ immediatePersist: true });
  }

  function updateStageProcedure(id, val) {
    var st = plan.stages.find(function (s) { return s.id === id; });
    if (!st) return;
    st.procedure = val;
    refreshLiveCalculations();
  }

  function updateStageField(id, field, val, rerender) {
    var st = plan.stages.find(function (s) { return s.id === id; });
    if (!st) return;
    if (rerender) pushHistory();
    st[field] = val;
    if (rerender) renderStagesTable();
    refreshLiveCalculations({ immediatePersist: Boolean(rerender) });
  }

  function toggleInteraction(id, pattern, btnEl) {
    var st = plan.stages.find(function (s) { return s.id === id; });
    if (!st) return;
    pushHistory();
    var idx = st.interactions.indexOf(pattern);
    if (idx >= 0) st.interactions.splice(idx, 1);
    else st.interactions.push(pattern);
    if (btnEl) btnEl.classList.toggle('active');
    refreshLiveCalculations({ immediatePersist: true });
  }

  function toggleStageTip(id) {
    openTipStageId = openTipStageId === id ? null : id;
    renderStagesTable();
  }

  function toggleSingleStageCollapse(id) {
    var st = plan.stages.find(function (s) { return s.id === id; });
    if (!st) return;
    st.collapsed = !st.collapsed;
    renderStagesTable();
    scheduleDraftSave();
  }

  function toggleAllStagesCollapsed() {
    if (!plan.stages.length) return;
    allStagesCollapsed = !allStagesCollapsed;
    plan.stages.forEach(function (s) { s.collapsed = allStagesCollapsed; });
    renderStagesTable();
    scheduleDraftSave();
  }

  function toggleShowcaseFilter(checked) {
    showcaseOnlyFilter = checked;
    renderStagesTable();
  }

  function autoFitTimings() {
    if (!plan.stages.length) {
      showToast('Add stages before auto-fitting time.', 'triangle-alert');
      return;
    }
    pushHistory();
    var res = C().autoFitStageTimings(plan);
    renderStagesTable();
    refreshLiveCalculations({ immediatePersist: true });
    if (res.changed) showToast('Auto-fitted stage timings to ' + res.total + 'm!', 'clock');
  }

  function addStage(type, timing, interactions, procedure) {
    pushHistory();
    plan.stages.push({
      id: D().uid(),
      timing: timing || 5,
      type: type || 'Task',
      interactions: Array.isArray(interactions) ? interactions : ['S-S'],
      procedure: procedure || '',
      stageAim: '',
      materials: [],
      showcase: false,
      collapsed: false
    });
    renderStagesTable();
    refreshLiveCalculations({ immediatePersist: true });
  }

  function insertStageAfter(idx) {
    pushHistory();
    plan.stages.splice(idx + 1, 0, {
      id: D().uid(),
      timing: 5,
      type: 'Controlled Practice',
      interactions: ['S-S'],
      procedure: '',
      stageAim: '',
      materials: [],
      showcase: false,
      collapsed: false
    });
    renderStagesTable();
    refreshLiveCalculations({ immediatePersist: true });
  }

  function duplicateStage(idx) {
    var source = plan.stages[idx];
    if (!source) return;
    pushHistory();
    var copy = JSON.parse(JSON.stringify(source));
    copy.id = D().uid();
    plan.stages.splice(idx + 1, 0, copy);
    renderStagesTable();
    refreshLiveCalculations({ immediatePersist: true });
  }

  function deleteStage(idx) {
    pushHistory();
    plan.stages.splice(idx, 1);
    renderStagesTable();
    refreshLiveCalculations({ immediatePersist: true });
  }

  function moveStage(idx, dir) {
    var target = idx + dir;
    if (target < 0 || target >= plan.stages.length) return;
    pushHistory();
    var tmp = plan.stages[idx];
    plan.stages[idx] = plan.stages[target];
    plan.stages[target] = tmp;
    renderStagesTable();
    refreshLiveCalculations({ immediatePersist: true });
  }

  // =========================================================================
  // MATERIALS AGGREGATION & PREP CHECKLIST
  // =========================================================================
  function addStageMat(id) {
    var inp = $('smat-' + id);
    var val = ((inp && inp.value) || '').trim();
    if (!val) return;
    var st = plan.stages.find(function (s) { return s.id === id; });
    if (st && !st.materials.some(function (m) { return m.toLowerCase() === val.toLowerCase(); })) {
      pushHistory();
      st.materials.push(val);
    }
    renderStagesTable();
    refreshLiveCalculations({ immediatePersist: true });
  }

  function removeStageMat(id, idx) {
    var st = plan.stages.find(function (s) { return s.id === id; });
    if (!st) return;
    pushHistory();
    st.materials.splice(idx, 1);
    renderStagesTable();
    refreshLiveCalculations({ immediatePersist: true });
  }

  function addExtraMaterial() {
    var inp = $('extraMaterialInput');
    var val = (inp && inp.value ? inp.value : '').trim();
    if (!val) return;
    if (!plan.extraMaterials.some(function (m) { return m.toLowerCase() === val.toLowerCase(); })) {
      pushHistory();
      plan.extraMaterials.push(val);
    }
    inp.value = '';
    refreshLiveCalculations({ immediatePersist: true });
  }

  function removeExtraMaterial(name) {
    pushHistory();
    plan.extraMaterials = plan.extraMaterials.filter(function (m) {
      return m.toLowerCase() !== String(name || '').toLowerCase();
    });
    refreshLiveCalculations({ immediatePersist: true });
  }

  function toggleMaterialChecked(matKey) {
    if (!matKey) return;
    if (!Array.isArray(plan.checkedMaterials)) plan.checkedMaterials = [];
    var idx = plan.checkedMaterials.indexOf(matKey);
    if (idx >= 0) plan.checkedMaterials.splice(idx, 1);
    else plan.checkedMaterials.push(matKey);
    refreshLiveCalculations({ immediatePersist: true });
  }

  async function copyMaterialsChecklist() {
    var mats = C().getAggregatedMaterials(plan);
    var txt = B().materialsToChecklistText(mats);
    if (global.navigator && global.navigator.clipboard && typeof global.navigator.clipboard.writeText === 'function') {
      try {
        await global.navigator.clipboard.writeText(txt);
        showToast('Copied ' + mats.length + ' material item(s) to clipboard!', 'clipboard-copy');
        return;
      } catch (e) { /* fallback */ }
    }
    showToast('Prep checklist generated (' + mats.length + ' items).', 'clipboard-list');
  }

  // =========================================================================
  // LIVE CALCULATIONS: TIME, TIMELINE MINI-MAP, MATERIALS, 8-PT COACH
  // =========================================================================
  function renderTimelineMiniMap(stats) {
    var barEl = $('stageTimelineBar');
    var legEl = $('stageTimelineLegend');
    if (!barEl || !legEl) return;

    if (!plan.stages.length) {
      barEl.innerHTML = '<div style="width:100%; display:flex; align-items:center; justify-content:center; font-size:0.7rem; color:var(--lp-muted); font-weight:700;">No stages</div>';
      legEl.innerHTML = '';
      return;
    }

    var denom = Math.max(stats.planned, 1);
    var catColors = D().STAGE_CATEGORY_COLORS;

    barEl.innerHTML = plan.stages.map(function (st, idx) {
      var mins = Math.max(0, parseInt(st.timing, 10) || 0);
      var pct = Math.max(4, Math.round((mins / denom) * 100));
      var tone = catColors[st.type] || 'blue';
      return '<div data-timeline-stage-id="' + esc(st.id) + '" class="timeline-seg lp-solid-' + tone + '" style="width:' + pct + '%;" title="#' + (idx + 1) + ' ' + esc(st.type) + ' (' + mins + 'm)">' +
        (pct >= 12 ? '#' + (idx + 1) : '') +
      '</div>';
    }).join('');

    var times = C().computeClockTimes(plan);
    var startClock = times[0] ? times[0].start : (plan.startTime || '18:00');
    var endClock = times[times.length - 1] ? times[times.length - 1].end : startClock;
    legEl.innerHTML = '<span>Start: <strong>' + esc(startClock) + '</strong></span><span>End: <strong>' + esc(endClock) + '</strong> (' + stats.planned + 'm total)</span>';
  }

  function refreshLiveCalculations(options) {
    var opts = options || {};
    var stats = C().computeTimeStats(plan);
    var talk = C().computeTalkBalance(plan);
    var mats = C().getAggregatedMaterials(plan);
    var linkedPrev = getLinkedPrev();

    $('statPlanned').textContent = stats.planned + 'm';
    $('statLeft').textContent = stats.left + 'm';
    $('statStages').textContent = String(stats.stageCount);

    var leftBox = $('statLeftBox');
    leftBox.classList.remove('lp-tint-green', 'lp-tint-orange', 'lp-tint-pink');
    if (stats.left === 0 && stats.planned > 0) leftBox.classList.add('lp-tint-green');
    else if (stats.left > 0) leftBox.classList.add('lp-tint-orange');
    else leftBox.classList.add('lp-tint-pink');

    $('tttPct').textContent = talk.tttPct + '%';
    $('sttPct').textContent = talk.sttPct + '%';
    $('tttBar').style.width = talk.tttPct + '%';
    $('sttBar').style.width = talk.sttPct + '%';

    renderTimelineMiniMap(stats);

    // Materials Chips & Prep Checklist
    $('sidebarMatCount').textContent = String(mats.length);
    var mainMatEl = $('mainMaterialsChips');
    var sideMatEl = $('sidebarMaterialsList');

    if (mats.length === 0) {
      mainMatEl.innerHTML = '<span style="font-size:0.75rem; color:var(--lp-muted);">No materials yet. Wrap props in [brackets] in any stage or add above.</span>';
      sideMatEl.innerHTML = '<div style="font-size:0.78rem; color:var(--lp-muted); text-align:center; padding:0.5rem;">No materials captured yet.</div>';
    } else {
      mainMatEl.innerHTML = mats.map(function (m) {
        return '<span class="lp-badge lp-solid-orange">' +
          esc(m.name) +
          ' <span style="font-size:0.62rem; opacity:0.88;">(' + esc(Array.from(m.sources).join(', ')) + ')</span>' +
          (m.isExtra ? ' <button type="button" data-remove-extra="' + esc(m.name) + '" aria-label="Remove ' + esc(m.name) + '" style="border:none;background:none;color:inherit;cursor:pointer;font-weight:800;">x</button>' : '') +
        '</span>';
      }).join('');

      var checkedSet = new Set(Array.isArray(plan.checkedMaterials) ? plan.checkedMaterials : []);
      sideMatEl.innerHTML = mats.map(function (m) {
        var done = checkedSet.has(m.key);
        return '<button type="button" data-mat-key="' + esc(m.key) + '" class="mat-check-item ' + (done ? 'is-done' : '') + '">' +
          '<span style="display:flex; align-items:center; gap:0.45rem; text-align:left; min-width:0;">' +
            '<i data-lucide="' + (done ? 'circle-check' : 'circle-help') + '" class="w-4 h-4 shrink-0"></i>' +
            '<strong style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">' + esc(m.name) + '</strong>' +
          '</span>' +
          '<span style="font-size:0.66rem; color:var(--lp-muted); text-align:right;">' + esc(Array.from(m.sources).join(', ')) + '</span>' +
        '</button>';
      }).join('');
      safeCreateIcons(sideMatEl);
    }

    // 8-Point Pedagogy Coach
    var coachResult = C().runPedagogyAudit(plan, linkedPrev, stats, talk, mats);
    var badgeEl = $('coachScoreBadge');
    badgeEl.textContent = coachResult.score + '%';
    badgeEl.classList.remove('lp-solid-green', 'lp-solid-orange', 'lp-solid-pink');
    badgeEl.classList.add(coachResult.tone);

    var barEl = $('coachScoreBar');
    barEl.style.width = coachResult.score + '%';
    barEl.style.background =
      coachResult.score >= 85 ? 'var(--color-green)' : coachResult.score >= 60 ? 'var(--color-orange)' : 'var(--color-pink)';
    $('coachScoreLabel').textContent = coachResult.label;

    var auditListEl = $('auditList');
    auditListEl.innerHTML = coachResult.audits.map(function (a) {
      var icon = a.status === 'pass' ? 'check' : a.status === 'warn' ? 'circle-alert' : 'x';
      return '<button type="button" data-audit-target="' + esc(a.target) + '" class="audit-item audit-' + a.status + '">' +
        '<div class="audit-dot"><i data-lucide="' + icon + '" class="w-3.5 h-3.5"></i></div>' +
        '<div class="min-w-0">' +
          '<div style="font-size:0.76rem; font-weight:800;">' + esc(a.title) + '</div>' +
          '<div style="font-size:0.72rem; color:var(--lp-muted); margin-top:2px; line-height:1.35;">' + esc(a.msg) + '</div>' +
        '</div>' +
      '</button>';
    }).join('');
    safeCreateIcons(auditListEl);

    if (opts.immediatePersist) {
      persistDraftNow();
      queueCloudSave(false);
    } else {
      scheduleDraftSave();
    }
  }

  // =========================================================================
  // SAMPLES, SAVED COURSE BINDER, COURSE SEQUENCE HANDOFF & PRINT
  // =========================================================================
  function handleLoadSample(val) {
    if (!val) return;
    pushHistory();
    if (val === 'blank') {
      plan = D().createBlankPlan();
      showToast('Loaded Blank Pro Template.');
    } else if (D().SAMPLES[val]) {
      plan = D().normalizePlan(JSON.parse(JSON.stringify(D().SAMPLES[val])));
      showToast('Loaded "' + plan.title + '" sample!', 'sparkles');
    }
    $('sampleSelect').value = '';
    syncAllUI();
  }

  function saveCurrentLesson(silent) {
    if (!plan.title.trim() && !plan.classCode.trim()) {
      if (!silent) showToast('Enter a Lesson Title or Class Code before saving.', 'triangle-alert');
      return null;
    }
    var copy = JSON.parse(JSON.stringify(plan));
    copy.id = copy.id || 'saved-' + Date.now();
    copy.updatedAt = new Date().toISOString();
    plan.id = copy.id;
    plan.updatedAt = copy.updatedAt;

    var idx = savedLessons.findIndex(function (l) { return l.id === copy.id; });
    if (idx >= 0) savedLessons[idx] = copy;
    else savedLessons.push(copy);

    persistSavedLocal();
    persistDraftNow();
    queueCloudSave(true);
    renderPrevDropdown();
    if (!silent) showToast('Lesson saved to Course Binder!', 'save');
    return copy.id;
  }

  function incrementLessonNo(rawNo) {
    var s = String(rawNo || '').trim();
    if (!s) return 'Lesson 2';
    var m = s.match(/^(.*?)(\d+)$/);
    if (m) return m[1] + String(parseInt(m[2], 10) + 1);
    return s + ' (Next)';
  }

  function startNextLessonInSequence() {
    if (!plan.title.trim() && !plan.classCode.trim()) {
      plan.title = plan.lessonNo ? ('Unit ' + plan.lessonNo) : 'Lesson 1';
    }
    var savedId = saveCurrentLesson(true);
    pushHistory();

    var m = D().METHODOLOGIES[plan.methodology] || D().METHODOLOGIES.ESA;
    var nextPlan = D().createBlankPlan();
    nextPlan.teacher = plan.teacher;
    nextPlan.pa = plan.pa;
    nextPlan.classCode = plan.classCode;
    nextPlan.classroom = plan.classroom;
    nextPlan.cefr = plan.cefr;
    nextPlan.ageGroup = plan.ageGroup;
    nextPlan.numStudents = plan.numStudents;
    nextPlan.methodology = plan.methodology;
    nextPlan.startTime = plan.startTime;
    nextPlan.minutesRequired = plan.minutesRequired;
    nextPlan.lessonNo = incrementLessonNo(plan.lessonNo);
    nextPlan.title = (plan.classCode ? plan.classCode + ' - ' : '') + nextPlan.lessonNo;
    nextPlan.prevMode = savedId ? 'saved' : 'none';
    nextPlan.prevId = savedId || '';
    nextPlan.aim.bloomLevel = Math.min(6, ((plan.aim && plan.aim.bloomLevel) || 2) + 1);
    if (plan.reflection && plan.reflection.nextClassNotes && plan.reflection.nextClassNotes.trim()) {
      nextPlan.challenges = 'Follow-up from last class: ' + plan.reflection.nextClassNotes.trim();
    }
    nextPlan.stages = m.starter.map(function (s) {
      return {
        id: D().uid(),
        timing: s.timing,
        type: s.type,
        interactions: s.interactions.slice(),
        procedure: s.procedure,
        stageAim: '',
        materials: [],
        showcase: false,
        collapsed: false
      };
    });

    plan = D().normalizePlan(nextPlan);
    activeBloomTab = plan.aim.bloomLevel || 3;
    setActiveTab('all');
    syncAllUI();
    showToast('Started "' + plan.lessonNo + '" linked to your previous lesson!', 'arrow-right');
  }

  function getSavedModalFilters() {
    var search = $('savedSearchInput') ? $('savedSearchInput').value : '';
    var classCode = $('savedClassFilter') ? $('savedClassFilter').value : '';
    return { search: search, classCode: classCode };
  }

  function renderSavedModalControls() {
    var sel = $('savedClassFilter');
    if (sel) {
      var prevVal = sel.value;
      var codes = B().getUniqueClassCodes(savedLessons);
      sel.innerHTML = '<option value="">All Classes</option>' +
        codes.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('');
      if (codes.indexOf(prevVal) >= 0) sel.value = prevVal;
    }
    var listEl = $('savedLessonsList');
    if (listEl) {
      listEl.innerHTML = B().renderSavedList(savedLessons, plan.id, getSavedModalFilters());
      safeCreateIcons(listEl);
    }
  }

  function openSavedModal() {
    renderSavedModalControls();
    $('savedModal').classList.add('open');
  }

  function linkSavedAsPrev(id) {
    pushHistory();
    plan.prevMode = 'saved';
    plan.prevId = id;
    closeModal('savedModal');
    renderPrevDropdown();
    renderPrevPreview();
    refreshLiveCalculations({ immediatePersist: true });
    showToast('Linked as Previous Lesson for scaffolding check!', 'link');
  }

  function duplicateSavedLesson(id) {
    var source = savedLessons.find(function (l) { return l.id === id; });
    if (!source) return;
    var copy = D().normalizePlan(JSON.parse(JSON.stringify(source)));
    copy.id = 'saved-' + Date.now();
    copy.title = (copy.title || 'Untitled') + ' (Copy)';
    copy.updatedAt = new Date().toISOString();
    savedLessons.push(copy);
    persistSavedLocal();
    queueCloudSave(true);
    renderPrevDropdown();
    renderSavedModalControls();
    showToast('Duplicated saved lesson!', 'copy');
  }

  function loadSavedIntoEditor(id) {
    var found = savedLessons.find(function (l) { return l.id === id; });
    if (!found) return;
    pushHistory();
    plan = D().normalizePlan(JSON.parse(JSON.stringify(found)));
    closeModal('savedModal');
    syncAllUI();
    showToast('Loaded "' + (plan.title || 'Lesson') + '" into editor.');
  }

  function confirmDeleteSaved(id) {
    var found = savedLessons.find(function (l) { return l.id === id; });
    var label = found ? (found.title || found.classCode || 'this lesson') : 'this lesson';
    openConfirm(
      'Delete Saved Lesson?',
      'Remove "' + label + '" from your saved course binder? This cannot be undone.',
      function () { deleteSaved(id); }
    );
  }

  function deleteSaved(id) {
    savedLessons = savedLessons.filter(function (l) { return l.id !== id; });
    if (plan.prevMode === 'saved' && plan.prevId === id) {
      plan.prevMode = 'none';
      plan.prevId = '';
    }
    selectedBinderIds = selectedBinderIds.filter(function (x) { return x !== id; });
    persistSavedLocal();
    persistDraftNow();
    queueCloudSave(true);
    renderPrevDropdown();
    renderPrevPreview();
    refreshLiveCalculations({ immediatePersist: true });
    renderSavedModalControls();
    showToast('Saved lesson removed.');
  }

  function exportSavedLessons() {
    if (savedLessons.length === 0) {
      showToast('No saved lessons to export.', 'triangle-alert');
      return;
    }
    var blob = new Blob([JSON.stringify(savedLessons, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'klasskit-lesson-planner-pro-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    showToast('Exported Course Binder JSON.', 'download');
  }

  function importSavedLessons(e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function (ev) {
      try {
        savedLessons = B().parseImportedJSON(ev.target.result);
        persistSavedLocal();
        queueCloudSave(true);
        renderPrevDropdown();
        renderPrevPreview();
        renderSavedModalControls();
        showToast('Imported ' + savedLessons.length + ' lesson(s)!', 'upload');
      } catch (err) {
        showToast('Invalid JSON file for saved lessons.', 'triangle-alert');
      } finally {
        e.target.value = '';
      }
    };
    reader.onerror = function () {
      e.target.value = '';
      showToast('Could not read the selected file.', 'triangle-alert');
    };
    reader.readAsText(file);
  }

  // =========================================================================
  // PRINT / COURSE BINDER & MARKDOWN EXPORT
  // =========================================================================
  function setPrintMode(mode) {
    printMode = mode === 'binder' ? 'binder' : 'current';
    var btnCur = $('printModeCurrentBtn');
    var btnBin = $('printModeBinderBtn');
    var pickerWrap = $('binderPickerWrap');
    if (btnCur) btnCur.classList.toggle('lp-solid-blue', printMode === 'current');
    if (btnBin) btnBin.classList.toggle('lp-solid-blue', printMode === 'binder');
    if (pickerWrap) pickerWrap.classList.toggle('is-hidden', printMode !== 'binder');

    if (printMode === 'binder' && selectedBinderIds.length === 0) {
      selectedBinderIds = savedLessons.map(function (l) { return l.id; });
    }
    renderBinderPicker();
    renderPrintModalBody();
  }

  function renderBinderPicker() {
    var pickerEl = $('binderLessonPicker');
    if (!pickerEl) return;
    pickerEl.innerHTML = savedLessons.map(function (l) {
      var checked = selectedBinderIds.indexOf(l.id) >= 0;
      return '<label style="display:inline-flex; align-items:center; gap:0.35rem; font-size:0.75rem; font-weight:700; padding:0.25rem 0.55rem; border:2px solid var(--lp-border); border-radius:0.65rem; background:var(--lp-surface); cursor:pointer;">' +
        '<input type="checkbox" value="' + esc(l.id) + '" ' + (checked ? 'checked' : '') + ' />' +
        '<span>' + esc(l.title || l.classCode || 'Untitled') + '</span>' +
      '</label>';
    }).join('');
  }

  function renderPrintModalBody() {
    $('printContent').innerHTML = B().renderPrintPreview(plan, savedLessons, printMode, selectedBinderIds);
  }

  function openPrintModal() {
    setPrintMode('current');
    $('printModal').classList.add('open');
  }

  async function copyCurrentPlanMarkdown() {
    var md = B().planToMarkdown(plan);
    if (global.navigator && global.navigator.clipboard && typeof global.navigator.clipboard.writeText === 'function') {
      try {
        await global.navigator.clipboard.writeText(md);
        showToast('Copied Markdown lesson plan!', 'clipboard-copy');
        return;
      } catch (e) { /* fallback */ }
    }
    showToast('Markdown generated (' + md.length + ' chars).', 'clipboard-list');
  }

  function openLiveTeach() {
    if (!plan.stages.length) {
      showToast('Add at least one stage before launching Live Teach Mode.', 'triangle-alert');
      return;
    }
    LT().open(plan, 0);
  }

  function openConfirm(title, message, onOk) {
    $('confirmTitle').textContent = title;
    $('confirmMessage').textContent = message;
    confirmCallback = onOk;
    $('confirmOkBtn').onclick = function () {
      closeModal('confirmModal');
      if (confirmCallback) confirmCallback();
    };
    $('confirmModal').classList.add('open');
  }

  function closeModal(id) {
    var el = $(id);
    if (el) el.classList.remove('open');
  }

  // =========================================================================
  // BOOT
  // =========================================================================
  async function init() {
    if (typeof global.requirePro === 'function') {
      await global.requirePro();
    }
    document.body.classList.remove('opacity-0');

    loadPrefs();
    updateThemeUI();
    loadSavedLessonsLocal();
    var hadDraft = loadDraftOrSampleLocal();
    bindListeners();
    applyPrevCollapsedUI();
    setActiveTab(activeTab);
    syncAllUI();
    updateUndoRedoButtons();
    safeCreateIcons(document);

    hydrateFromCloud(hadDraft);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  global.LPApp = {
    undo: undo,
    redo: redo,
    toggleTheme: toggleTheme,
    setActiveTab: setActiveTab,
    autoFitTimings: autoFitTimings,
    toggleAllStagesCollapsed: toggleAllStagesCollapsed,
    saveCurrentLesson: saveCurrentLesson,
    startNextLessonInSequence: startNextLessonInSequence,
    toggleMaterialChecked: toggleMaterialChecked,
    openLiveTeach: openLiveTeach,
    openSavedModal: openSavedModal,
    openPrintModal: openPrintModal,
    setPrintMode: setPrintMode,
    getPlan: function () { return plan; },
    getSavedLessons: function () { return savedLessons; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
