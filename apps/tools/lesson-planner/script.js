/* ============================================================================
   LESSON PLANNER PRO — Guided 4-Step Studio, KlassKitSets & Supabase Table
   ============================================================================ */
(function (global) {
  'use strict';

  var PREFS_KEY = 'kk_lesson_planner_prefs_v3';
  var THEME_KEY = 'theme_lesson-planner';
  var LEGACY_SAVED_KEY = 'kk_lesson_planner_saved_v1';
  var LEGACY_DRAFT_KEY = 'kk_lesson_planner_draft_v1';
  var CLOUD_TOOL_KEY = 'lesson_planner';
  var SUPABASE_TABLE = 'tools_lessonplanner';
  var MAX_HISTORY = 30;

  var activeStep = 'context';
  var activeCopilotTab = 'coach';
  var activeBloomTab = 3;
  var showcaseOnlyFilter = false;
  var openTipStageId = null;
  var openAimStageIds = {};
  var secondaryAimOpen = false;
  var allStagesCollapsed = false;
  var printMode = 'current';
  var selectedBinderIds = [];
  var confirmCallback = null;
  var toastTimer = null;
  var historyDebounceTimer = null;
  var pendingHistorySnapshot = null;
  var stagesSortable = null;
  var undoStack = [];
  var redoStack = [];
  var setsLib = null;
  var tableAvailable = true;
  var isApplyingSetsWorkspace = false;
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

  function getSavedLessons() {
    return setsLib ? setsLib.getSets() : [];
  }

  function applySummaryFirstDefaults(targetPlan) {
    if (!targetPlan || !Array.isArray(targetPlan.stages)) return targetPlan;
    targetPlan.stages.forEach(function (st, idx) {
      st.collapsed = idx > 0;
    });
    return targetPlan;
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

  function flushPendingHistory() {
    if (historyDebounceTimer) {
      clearTimeout(historyDebounceTimer);
      historyDebounceTimer = null;
    }
    if (pendingHistorySnapshot) {
      if (!undoStack.length || undoStack[undoStack.length - 1] !== pendingHistorySnapshot) {
        undoStack.push(pendingHistorySnapshot);
        if (undoStack.length > MAX_HISTORY) undoStack.shift();
      }
      pendingHistorySnapshot = null;
      redoStack = [];
      updateUndoRedoButtons();
    }
  }

  function pushHistory() {
    if (!plan) return;
    flushPendingHistory();
    var snapshot = JSON.stringify(plan);
    if (undoStack.length && undoStack[undoStack.length - 1] === snapshot) return;
    undoStack.push(snapshot);
    if (undoStack.length > MAX_HISTORY) undoStack.shift();
    redoStack = [];
    updateUndoRedoButtons();
  }

  function pushHistoryDebounced() {
    if (!plan) return;
    if (!pendingHistorySnapshot) {
      pendingHistorySnapshot = JSON.stringify(plan);
    }
    if (historyDebounceTimer) clearTimeout(historyDebounceTimer);
    historyDebounceTimer = setTimeout(flushPendingHistory, 600);
  }

  function undo() {
    flushPendingHistory();
    if (!undoStack.length) return false;
    redoStack.push(JSON.stringify(plan));
    plan = D().normalizePlan(JSON.parse(undoStack.pop()));
    updateUndoRedoButtons();
    syncAllUI({ markDirty: true });
    showToast('Undid last change', 'undo-2');
    return true;
  }

  function redo() {
    flushPendingHistory();
    if (!redoStack.length) return false;
    undoStack.push(JSON.stringify(plan));
    plan = D().normalizePlan(JSON.parse(redoStack.pop()));
    updateUndoRedoButtons();
    syncAllUI({ markDirty: true });
    showToast('Redid change', 'redo-2');
    return true;
  }

  // =========================================================================
  // THEME, PREFS & GUIDED 4-STEP STUDIO NAVIGATION
  // =========================================================================
  function updateThemeUI() {
    var isDark = document.documentElement.classList.contains('dark');
    setSlotIcon('themeToggleIconSlot', isDark ? 'sun' : 'moon', 'w-4 h-4');
    var btn = $('themeToggleBtn');
    if (btn) {
      btn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
      btn.title = isDark ? 'Switch to Paper Mode' : 'Switch to Blackboard Mode';
    }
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
        activeStep: activeStep
      }));
    } catch (e) { /* ignore */ }
  }

  function loadPrefs() {
    try {
      var raw = localStorage.getItem(PREFS_KEY);
      if (!raw) return;
      var parsed = JSON.parse(raw);
      var valid = ['context', 'language', 'stages', 'closure'];
      if (parsed && valid.indexOf(parsed.activeStep) >= 0) {
        activeStep = parsed.activeStep;
      }
    } catch (e) { /* ignore */ }
  }

  function setActiveStep(step) {
    var valid = ['context', 'language', 'stages', 'closure'];
    activeStep = valid.indexOf(step) >= 0 ? step : 'context';

    document.querySelectorAll('[data-step-btn]').forEach(function (btn) {
      var isMatch = btn.getAttribute('data-step-btn') === activeStep;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
    });

    document.querySelectorAll('[data-step-panel]').forEach(function (panel) {
      var isMatch = panel.getAttribute('data-step-panel') === activeStep;
      panel.classList.toggle('is-hidden', !isMatch);
    });

    if (global.LPAppLastCoachResult) {
      renderStepWhisper(global.LPAppLastCoachResult);
    }
    savePrefs();
  }

  // =========================================================================
  // SLIDE-OVER CO-PILOT DRAWER
  // =========================================================================
  function setCopilotTab(tab) {
    activeCopilotTab = tab === 'prep' ? 'prep' : 'coach';
    document.querySelectorAll('[data-copilot-tab]').forEach(function (btn) {
      var match = btn.getAttribute('data-copilot-tab') === activeCopilotTab;
      btn.classList.toggle('is-active', match);
      btn.setAttribute('aria-selected', match ? 'true' : 'false');
    });
    var coachPane = $('copilotCoachPane');
    var prepPane = $('copilotPrepPane');
    if (coachPane) coachPane.classList.toggle('is-hidden', activeCopilotTab !== 'coach');
    if (prepPane) prepPane.classList.toggle('is-hidden', activeCopilotTab !== 'prep');
  }

  function openCopilotDrawer(tab) {
    if (tab) setCopilotTab(tab);
    var drawer = $('copilotDrawer');
    if (!drawer) return;
    drawer.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
  }

  function closeCopilotDrawer() {
    var drawer = $('copilotDrawer');
    if (!drawer) return;
    drawer.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true');
  }

  function jumpToAuditTarget(step, targetId) {
    closeCopilotDrawer();
    if (step) setActiveStep(step);
    if (targetId === 'secPrev') {
      var prevDis = $('prevLessonDisclosure');
      if (prevDis) prevDis.open = true;
    }
    var el = targetId ? $(targetId) : null;
    if (el && typeof el.scrollIntoView === 'function') {
      setTimeout(function () {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  }

  // =========================================================================
  // KLASSKIT SETS & SUPABASE TOOLS_LESSONPLANNER ADAPTER
  // =========================================================================
  async function getCloudClientAndUser() {
    var client = typeof global.db !== 'undefined' && global.db && typeof global.db.from === 'function'
      ? global.db
      : null;
    if (!client) return null;
    if (typeof global.isSandbox === 'function' && global.isSandbox()) return null;
    var user = typeof global.getCloudUser === 'function' ? await global.getCloudUser() : null;
    if (!user || user.is_sandbox) return null;
    return { client: client, user: user };
  }

  function isMissingTableError(err) {
    if (!err) return false;
    var code = String(err.code || '').toUpperCase();
    var msg = String(err.message || err.details || err.hint || '').toLowerCase();
    return code === '42P01'
      || code === 'PGRST205'
      || (msg.indexOf(SUPABASE_TABLE) >= 0 && (
        msg.indexOf('does not exist') >= 0
        || msg.indexOf('schema cache') >= 0
        || msg.indexOf('could not find') >= 0
      ));
  }

  function buildLessonMetaSummary(rec) {
    var norm = D().normalizePlan(rec);
    var stats = C().computeTimeStats(norm);
    var parts = [];
    if (norm.classCode) parts.push(norm.classCode);
    if (norm.cefr) parts.push(norm.cefr);
    if (norm.methodology) parts.push(norm.methodology);
    parts.push(stats.stageCount + ' stages');
    parts.push(stats.planned + 'm');
    return parts.join(' · ');
  }

  function toCloudRow(userId, rec) {
    var norm = D().normalizePlan(rec);
    var stats = C().computeTimeStats(norm);
    var cleanData = JSON.parse(JSON.stringify(norm));
    if (typeof global.sanitizeCloudPayload === 'function') {
      cleanData = global.sanitizeCloudPayload(cleanData);
    }
    var rawBloom = norm.aim && norm.aim.bloomLevel ? parseInt(norm.aim.bloomLevel, 10) : null;
    var bloomLvl = (rawBloom && rawBloom >= 1 && rawBloom <= 6) ? rawBloom : null;
    var nowIso = new Date().toISOString();
    var createdMs = Number(rec.createdAt) || Date.parse(rec.createdAt || '') || Date.now();
    var updatedMs = Number(rec.updated || rec.updatedAt) || Date.parse(norm.updatedAt || '') || createdMs;
    var lastUsedMs = Number(rec.lastUsed) || updatedMs;

    return {
      user_id: userId,
      client_id: String(rec.id),
      title: String(rec.title || rec.name || norm.title || 'Untitled Lesson').trim().slice(0, 200) || 'Untitled Lesson',
      class_code: String(norm.classCode || '').trim().slice(0, 80),
      cefr: String(norm.cefr || 'A2').trim().slice(0, 20),
      methodology: String(norm.methodology || 'ESA').trim().slice(0, 60),
      bloom_level: bloomLvl,
      stage_count: Math.max(0, stats.stageCount || 0),
      total_minutes: Math.max(0, stats.planned || 0),
      summary: buildLessonMetaSummary(norm).slice(0, 240),
      state_data: (cleanData && typeof cleanData === 'object' && !Array.isArray(cleanData)) ? cleanData : {},
      usage_count: Math.max(0, Math.floor(Number(rec.usageCount) || 0)),
      last_used: new Date(lastUsedMs > 0 ? lastUsedMs : Date.now()).toISOString(),
      created_at: new Date(createdMs > 0 ? createdMs : Date.now()).toISOString(),
      updated_at: new Date(updatedMs > 0 ? updatedMs : Date.now()).toISOString() || nowIso
    };
  }

  function fromCloudRow(row) {
    if (!row || typeof row !== 'object') return null;
    var body = (row.state_data && typeof row.state_data === 'object' && !Array.isArray(row.state_data))
      ? JSON.parse(JSON.stringify(row.state_data))
      : {};
    var norm = D().normalizePlan(body);
    norm.id = row.client_id;
    norm.title = String(row.title || norm.title || 'Untitled Lesson').trim() || 'Untitled Lesson';
    if (row.class_code && !norm.classCode) norm.classCode = row.class_code;
    if (row.cefr && !norm.cefr) norm.cefr = row.cefr;
    if (row.methodology && !norm.methodology) norm.methodology = row.methodology;
    var createdAt = Date.parse(row.created_at || '') || Date.now();
    var updated = Date.parse(row.updated_at || '') || createdAt;
    var lastUsed = Date.parse(row.last_used || '') || updated;

    norm.name = norm.title;
    norm.createdAt = createdAt;
    norm.updated = updated;
    norm.updatedAt = new Date(updated).toISOString();
    norm.lastUsed = lastUsed;
    norm.usageCount = Math.max(0, Math.floor(Number(row.usage_count) || 0));
    norm._kkSetsV1 = true;
    return norm;
  }

  function isWorkspacePristine(ws) {
    if (!ws || typeof ws !== 'object') return true;
    var hasTitle = Boolean(ws.title && ws.title.trim());
    var hasGoal = Boolean(ws.aim && ws.aim.goal && ws.aim.goal.trim());
    var hasVocab = Boolean(ws.tl && ws.tl.vocab && ws.tl.vocab.trim());
    var hasProc = Array.isArray(ws.stages) && ws.stages.some(function (s) {
      return Boolean(s && s.procedure && s.procedure.trim());
    });
    return !hasTitle && !hasGoal && !hasVocab && !hasProc;
  }

  function markPlanDirty() {
    if (isApplyingSetsWorkspace || !setsLib) return;
    setsLib.markDirty();
  }

  function initSetsLibrary() {
    if (!global.KlassKitSets || typeof global.KlassKitSets.create !== 'function') return null;

    return global.KlassKitSets.create({
      id: 'lp-sets',
      appId: 'lesson-planner',
      cloudToolKey: CLOUD_TOOL_KEY,
      title: 'Lesson Library',
      unitLabel: 'lesson',
      unitLabelPlural: 'lessons',
      untitledLabel: 'Untitled Lesson',
      unsavedSessionLabel: 'Unsaved Draft',
      accentColor: 'blue',
      mountBar: '#lessonLibraryBar',
      barVariant: 'inline',
      useToolSetsTable: false,
      storageKey: 'kk_lesson_planner_draft_v2',
      libraryKey: 'kk_lesson_planner_sets_v2',
      metaKey: 'kk_lesson_planner_meta_v2',
      onToast: function (msg, type) {
        var icon = type === 'error' ? 'triangle-alert' : type === 'warning' ? 'circle-alert' : type === 'info' ? 'info' : 'check';
        showToast(msg, icon);
      },
      seedSets: function () {
        return JSON.parse(JSON.stringify(D().SEED_LESSONS)).map(D().normalizePlan);
      },
      legacyImport: async function () {
        var res = {};
        try {
          var rawSaved = localStorage.getItem(LEGACY_SAVED_KEY);
          if (rawSaved) {
            var parsedSaved = JSON.parse(rawSaved);
            if (Array.isArray(parsedSaved) && parsedSaved.length) {
              res.sets = parsedSaved.map(D().normalizePlan);
            }
          }
        } catch (e) { /* ignore */ }

        try {
          var rawDraft = localStorage.getItem(LEGACY_DRAFT_KEY);
          if (rawDraft) {
            var parsedDraft = JSON.parse(rawDraft);
            if (parsedDraft && typeof parsedDraft === 'object') {
              res.workspace = D().normalizePlan(parsedDraft);
            }
          }
        } catch (e) { /* ignore */ }

        return (res.sets || res.workspace) ? res : null;
      },
      getWorkspace: function () {
        if (!plan) return D().createBlankPlan();
        plan.updatedAt = new Date().toISOString();
        return JSON.parse(JSON.stringify(plan));
      },
      applyWorkspace: function (ws, ctx) {
        isApplyingSetsWorkspace = true;
        try {
          var normalized = D().normalizePlan(ws);
          if (ctx && ctx.source === 'library' && ctx.record) {
            normalized.id = ctx.record.id;
            normalized.title = ctx.record.title || ctx.record.name || normalized.title;
          }
          plan = normalized;
          activeBloomTab = (plan.aim && plan.aim.bloomLevel) || 3;
          syncAllUI({ markDirty: false });
        } finally {
          isApplyingSetsWorkspace = false;
        }
      },
      createBlankWorkspace: function () {
        isApplyingSetsWorkspace = true;
        try {
          pushHistory();
          plan = applySummaryFirstDefaults(D().createBlankPlan());
          activeBloomTab = 3;
          syncAllUI({ markDirty: false });
        } finally {
          isApplyingSetsWorkspace = false;
        }
      },
      isWorkspacePristine: isWorkspacePristine,
      serializeSet: function (payload, title) {
        var norm = D().normalizePlan(payload || plan);
        if (title && !norm.title) norm.title = title;
        delete norm.isSeed;
        return norm;
      },
      deserializeSet: function (rec) {
        return D().normalizePlan(rec);
      },
      getSetMeta: buildLessonMetaSummary,
      onStateChange: function (st) {
        if (!plan) return;
        if (!isApplyingSetsWorkspace && st && st.currentId !== null && st.currentId !== undefined) {
          var clean = String(st.currentTitle || '').trim();
          if (clean && clean !== 'Untitled Lesson' && plan.title !== clean) {
            isApplyingSetsWorkspace = true;
            try {
              plan.title = clean;
              var titleEl = $('fTitle');
              if (titleEl && titleEl.value !== clean) titleEl.value = clean;
            } finally {
              isApplyingSetsWorkspace = false;
            }
          }
        }
        renderPrevDropdown();
        renderPrevPreview();
        if ($('printModal') && $('printModal').classList.contains('open')) {
          renderBinderPicker();
          renderPrintModalBody();
        }
      },
      cloudAdapter: {
        loadAll: async function () {
          var workspace = null;
          var meta = null;
          var deletedIds = {};
          var legacyCloudSets = [];

          if (typeof global.loadProgress === 'function') {
            try {
              var prog = await global.loadProgress(CLOUD_TOOL_KEY);
              if (prog && typeof prog === 'object') {
                if (prog.draft && typeof prog.draft === 'object') workspace = prog.draft;
                else if (prog.workspace && typeof prog.workspace === 'object') workspace = prog.workspace;
                if (prog.meta && typeof prog.meta === 'object') meta = prog.meta;
                if (prog.deletedIds && typeof prog.deletedIds === 'object') deletedIds = prog.deletedIds;
                if (Array.isArray(prog.savedLessons)) legacyCloudSets = prog.savedLessons.map(D().normalizePlan);
              }
            } catch (e) { /* ignore */ }
          }

          var auth = await getCloudClientAndUser();
          if (!auth || !tableAvailable) {
            return legacyCloudSets.length
              ? { sets: legacyCloudSets, workspace: workspace, meta: meta, deletedIds: deletedIds }
              : { workspace: workspace, meta: meta, deletedIds: deletedIds };
          }

          try {
            var resp = await auth.client
              .from(SUPABASE_TABLE)
              .select('client_id, title, class_code, cefr, methodology, bloom_level, stage_count, total_minutes, summary, state_data, usage_count, last_used, created_at, updated_at')
              .eq('user_id', auth.user.id)
              .order('last_used', { ascending: false });

            if (resp.error) {
              if (isMissingTableError(resp.error)) {
                tableAvailable = false;
                return { workspace: workspace, meta: meta, deletedIds: deletedIds };
              }
              throw resp.error;
            }

            var rows = Array.isArray(resp.data) ? resp.data : [];
            var mapped = rows.map(fromCloudRow).filter(Boolean);
            var existingIds = {};
            mapped.forEach(function (r) { existingIds[String(r.id)] = true; });
            legacyCloudSets.forEach(function (ls) {
              if (ls && ls.id && !existingIds[String(ls.id)]) {
                mapped.push(ls);
              }
            });

            return {
              sets: mapped,
              workspace: workspace,
              meta: meta,
              deletedIds: deletedIds
            };
          } catch (err) {
            console.warn('[LessonPlanner] Cloud load failed, using local fallback:', err);
            return { workspace: workspace, meta: meta, deletedIds: deletedIds };
          }
        },
        saveSet: async function (record) {
          var auth = await getCloudClientAndUser();
          if (!auth || !tableAvailable || !record || record.isSeed) return null;
          try {
            var row = toCloudRow(auth.user.id, record);
            var resp = await auth.client
              .from(SUPABASE_TABLE)
              .upsert([row], { onConflict: 'user_id,client_id' });
            if (resp.error) {
              if (isMissingTableError(resp.error)) {
                tableAvailable = false;
                return null;
              }
              throw resp.error;
            }
            return record.id;
          } catch (err) {
            console.warn('[LessonPlanner] Cloud saveSet failed:', err);
            return null;
          }
        },
        touchSet: async function (record) {
          var auth = await getCloudClientAndUser();
          if (!auth || !tableAvailable || !record || !record.id || record.isSeed) return;
          try {
            var resp = await auth.client
              .from(SUPABASE_TABLE)
              .update({
                usage_count: Math.max(0, Math.floor(Number(record.usageCount) || 0)),
                last_used: new Date(Number(record.lastUsed) || Date.now()).toISOString()
              })
              .eq('user_id', auth.user.id)
              .eq('client_id', String(record.id));
            if (resp.error && isMissingTableError(resp.error)) {
              tableAvailable = false;
            }
          } catch (e) { /* ignore */ }
        },
        deleteSet: async function (id) {
          var auth = await getCloudClientAndUser();
          if (!auth || !tableAvailable || !id) return;
          try {
            var resp = await auth.client
              .from(SUPABASE_TABLE)
              .delete()
              .eq('user_id', auth.user.id)
              .eq('client_id', String(id));
            if (resp.error && isMissingTableError(resp.error)) {
              tableAvailable = false;
            }
          } catch (err) {
            console.warn('[LessonPlanner] Cloud deleteSet failed:', err);
          }
        },
        saveWorkspace: async function (ws, info) {
          if (typeof global.saveProgress !== 'function') return;
          var auth = await getCloudClientAndUser();
          var allSets = Array.isArray(info && info.allSets) ? info.allSets : [];

          if (auth && tableAvailable && allSets.length) {
            var realSets = allSets.filter(function (s) { return s && !s.isSeed; });
            if (realSets.length) {
              try {
                var rows = realSets.map(function (s) { return toCloudRow(auth.user.id, s); });
                var upResp = await auth.client
                  .from(SUPABASE_TABLE)
                  .upsert(rows, { onConflict: 'user_id,client_id' });
                if (upResp.error && isMissingTableError(upResp.error)) {
                  tableAvailable = false;
                }
              } catch (e) { /* keep local */ }
            }
          }

          await global.saveProgress(CLOUD_TOOL_KEY, {
            draft: ws,
            meta: {
              id: info ? info.id : null,
              title: info ? info.title : 'Untitled Lesson',
              unsaved: Boolean(info && info.unsaved),
              updated: Date.now()
            },
            deletedIds: (info && info.deletedIds) || {},
            updatedAt: new Date().toISOString()
          });
        }
      }
    });
  }

  // =========================================================================
  // UI BINDINGS & LISTENERS
  // =========================================================================
  function bindListeners() {
    $('themeToggleBtn').addEventListener('click', toggleTheme);
    $('undoBtn').addEventListener('click', undo);
    $('redoBtn').addEventListener('click', redo);
    $('launchLiveTeachBtn').addEventListener('click', openLiveTeach);
    $('openPrintBtn').addEventListener('click', openPrintModal);

    // Templates Modal
    $('openTemplatesBtn').addEventListener('click', function () {
      $('templatesModal').classList.add('open');
    });
    $('templatesCloseBtn').addEventListener('click', function () {
      closeModal('templatesModal');
    });
    $('templatesModal').addEventListener('click', function (e) {
      if (e.target && e.target.id === 'templatesModal') closeModal('templatesModal');
      var card = e.target.closest('[data-template-id]');
      if (card) {
        handleLoadSample(card.getAttribute('data-template-id'));
        closeModal('templatesModal');
      }
    });

    // Guided 4-Step Rail & Footer Nav
    document.querySelectorAll('[data-step-btn]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setActiveStep(btn.getAttribute('data-step-btn'));
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
    document.querySelectorAll('[data-go-step]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setActiveStep(btn.getAttribute('data-go-step'));
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    // Co-Pilot Drawer
    $('openCoachDrawerBtn').addEventListener('click', function () { openCopilotDrawer('coach'); });
    $('openPrepDrawerBtn').addEventListener('click', function () { openCopilotDrawer('prep'); });
    $('closeCopilotBtn').addEventListener('click', closeCopilotDrawer);
    $('copilotDrawer').addEventListener('click', function (e) {
      if (e.target && e.target.id === 'copilotDrawer') closeCopilotDrawer();
    });
    document.querySelectorAll('[data-copilot-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setCopilotTab(btn.getAttribute('data-copilot-tab'));
      });
    });

    // Single Whisper Quick Action
    $('stepCoachWhisper').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-whisper-action]');
      if (!btn) return;
      var act = btn.getAttribute('data-whisper-action');
      if (act === 'autofit') autoFitTimings();
      else if (act === 'open-closure') {
        var d = $('closureStrategiesDisclosure');
        if (d) d.open = true;
      } else if (act === 'open-coach') {
        openCopilotDrawer('coach');
      }
    });

    // Previous Lesson Section
    $('prevLessonSelect').addEventListener('change', function (e) { handlePrevLessonChange(e.target.value); });
    $('customPrevTitle').addEventListener('input', function (e) { updateCustomPrev('title', e.target.value); });
    $('customPrevBloom').addEventListener('change', function (e) { updateCustomPrev('bloomLevel', parseInt(e.target.value, 10) || 1); });
    $('customPrevTL').addEventListener('input', function (e) { updateCustomPrev('targetLanguage', e.target.value); });

    $('prevRecycleChips').addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-recycle-term]');
      if (btn) recycleTerm(btn.dataset.recycleTerm);
    });
    $('langRecycleChips').addEventListener('click', function (e) {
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

    $('fTitle').addEventListener('change', function (e) {
      if (setsLib && setsLib.getActiveId() === null) {
        setsLib.setActive(null, e.target.value, setsLib.isDirty());
      }
    });

    $('fCefr').addEventListener('change', function (e) { setMeta('cefr', e.target.value); });
    $('fAgeGroup').addEventListener('change', function (e) { setMeta('ageGroup', e.target.value); });
    $('fMethodology').addEventListener('change', function (e) {
      setMeta('methodology', e.target.value);
      updateMethodologyInfo();
    });
    $('toggleMethodInfoBtn').addEventListener('click', toggleMethodologyInfo);
    $('generateStarterBtn').addEventListener('click', requestGenerateStarterStages);

    // Secondary Aim Progressive Toggle
    $('toggleSecondaryAimBtn').addEventListener('click', function () {
      secondaryAimOpen = !secondaryAimOpen;
      applySecondaryAimVisibility();
      if (secondaryAimOpen && $('fAimSecondary')) $('fAimSecondary').focus();
    });

    // CCQ Starters
    $('ccqStartersRow').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-ccq-starter]');
      if (!btn) return;
      var txt = btn.getAttribute('data-ccq-starter') || '';
      if (!txt) return;
      pushHistory();
      var cur = ($('fCcqs').value || '').trim();
      plan.ccqs = cur ? cur + ' | ' + txt : txt;
      $('fCcqs').value = plan.ccqs;
      refreshLiveCalculations({ markDirty: true });
      showToast('Added checking question prompt!', 'sparkles');
    });

    // Reflection & Closure Launch Controls
    $('fReflWell').addEventListener('input', function (e) {
      pushHistoryDebounced();
      plan.reflection.wentWell = e.target.value;
      refreshLiveCalculations({ markDirty: true });
    });
    $('fReflNext').addEventListener('input', function (e) {
      pushHistoryDebounced();
      plan.reflection.nextClassNotes = e.target.value;
      refreshLiveCalculations({ markDirty: true });
    });
    $('nextSequenceBtn').addEventListener('click', startNextLessonInSequence);
    $('closurePrintBtn').addEventListener('click', openPrintModal);
    $('closureLiveTeachBtn').addEventListener('click', openLiveTeach);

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

    // Time Budget Bar (Step 1 + Step 3 synced)
    $('fStartTime').addEventListener('input', function (e) { setTimeMeta('startTime', e.target.value); });
    $('fMinsRequired').addEventListener('input', function (e) { setTimeMeta('minutesRequired', parseInt(e.target.value, 10) || 0); });
    if ($('fStagesStartTime')) {
      $('fStagesStartTime').addEventListener('input', function (e) { setTimeMeta('startTime', e.target.value); });
    }
    if ($('fStagesTargetMins')) {
      $('fStagesTargetMins').addEventListener('input', function (e) { setTimeMeta('minutesRequired', parseInt(e.target.value, 10) || 0); });
    }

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
      else if (action === 'step-down-1') stepTiming(id, -1);
      else if (action === 'step-up-1') stepTiming(id, 1);
      else if (action === 'step-up') stepTiming(id, 5);
      else if (action === 'toggle-tip') toggleStageTip(id);
      else if (action === 'toggle-aim') toggleStageAimInput(id);
      else if (action === 'toggle-collapse') toggleSingleStageCollapse(id);
      else if (action === 'teach-from-here') {
        if (!isNaN(idx) && LT()) LT().open(plan, idx);
      }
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

    // Contextual Suggested Next Stages + All Stage Type Picker
    $('suggestedStagesRow').addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-suggest-type]');
      if (!btn) return;
      var type = btn.dataset.suggestType;
      var timing = parseInt(btn.dataset.suggestTiming, 10) || 5;
      var ints = (btn.dataset.suggestInt || 'T-S').split(',').filter(Boolean);
      addStage(type, timing, ints, '');
    });

    $('addSelectedStageBtn').addEventListener('click', function () {
      var sel = $('allStageTypeSelect');
      var type = (sel && sel.value) || 'Task';
      var defaults = {
        'Opening Routine': [5, ['T-C']],
        'Warmer': [5, ['S-S']],
        'Lead-in': [5, ['T-S']],
        'Language Presentation': [10, ['T-S']],
        'Controlled Practice': [10, ['Individual']],
        'Freer Practice': [12, ['S-S']],
        'Pre-Task': [8, ['T-S', 'S-S']],
        'Task': [15, ['S-S']],
        'Post-Task': [10, ['S-C']],
        'Consolidation': [8, ['S-S']],
        'Feedback / Error Correction': [5, ['T-C']],
        'Closing Routine': [5, ['T-C']],
        'Custom': [5, ['T-S']]
      };
      var def = defaults[type] || [5, ['S-S']];
      addStage(type, def[0], def[1], '');
    });

    // Closure Coach Presets
    $('closureButtons').addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-closure-preset]');
      if (!btn) return;
      var preset = D().CLOSURE_PRESETS[btn.dataset.closurePreset];
      if (preset) {
        addStage(preset.type, preset.timing, preset.interactions.slice(), preset.procedure);
        showToast('Added "' + preset.type + '" stage to your lesson!', 'sparkles');
      }
    });

    // Co-Pilot Audit Jump Links & Timeline Mini-Map Click
    $('auditList').addEventListener('click', function (e) {
      var item = e.target.closest('[data-audit-target]');
      if (!item) return;
      jumpToAuditTarget(item.getAttribute('data-audit-step'), item.getAttribute('data-audit-target'));
    });

    $('stageTimelineBar').addEventListener('click', function (e) {
      var seg = e.target.closest('[data-timeline-stage-id]');
      if (!seg) return;
      var stageId = seg.getAttribute('data-timeline-stage-id');
      var st = plan.stages.find(function (s) { return s.id === stageId; });
      if (st && st.collapsed) {
        st.collapsed = false;
        renderStagesTable();
      }
      var row = $('row-' + stageId);
      if (row && typeof row.scrollIntoView === 'function') {
        row.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });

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
    $('downloadMarkdownBtn').addEventListener('click', downloadCurrentPlanMarkdown);
    $('exportCurrentJsonBtn').addEventListener('click', exportCurrentPlanJson);
    $('printTriggerBtn').addEventListener('click', function () { global.print(); });

    // Live Teach Modal Controls
    $('liveCloseBtn').addEventListener('click', function () { LT().close(); });
    $('liveAutoAdvanceBtn').addEventListener('click', function () { LT().toggleAutoAdvance(); });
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
    $('confirmOkBtn').addEventListener('click', function () {
      var cb = confirmCallback;
      confirmCallback = null;
      closeModal('confirmModal');
      if (cb) cb();
    });
    $('printCloseBtn').addEventListener('click', function () { closeModal('printModal'); });

    ['confirmModal', 'printModal'].forEach(function (id) {
      $(id).addEventListener('click', function (e) {
        if (e.target && e.target.id === id) closeModal(id);
      });
    });

    // Global Keyboard Shortcuts (Ctrl+S handled by KlassKitSets)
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
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        LT().resetCurrentStage();
      }
      return;
    }

    if (e.key === 'Escape') {
      if ($('copilotDrawer') && $('copilotDrawer').classList.contains('open')) {
        closeCopilotDrawer();
        return;
      }
      ['confirmModal', 'printModal', 'templatesModal'].forEach(closeModal);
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
  // STATIC PICKER INIT
  // =========================================================================
  function populateStaticControls() {
    var stageSel = $('allStageTypeSelect');
    if (stageSel) {
      stageSel.innerHTML = D().STAGE_TYPES.map(function (t) {
        return '<option value="' + esc(t) + '">' + esc(t) + '</option>';
      }).join('');
    }

    var ccqRow = $('ccqStartersRow');
    if (ccqRow && Array.isArray(D().CCQ_STARTERS)) {
      ccqRow.innerHTML = '<span class="lp-label m-0 mr-1">Insert:</span>' +
        D().CCQ_STARTERS.map(function (item) {
          return '<button type="button" data-ccq-starter="' + esc(item.text) + '" class="lp-chip-btn">+ ' + esc(item.label) + '</button>';
        }).join('');
    }
  }

  // =========================================================================
  // SYNC & RENDERING
  // =========================================================================
  function applySecondaryAimVisibility() {
    var hasSecondary = Boolean(plan && plan.aim && plan.aim.secondary && plan.aim.secondary.trim());
    var show = secondaryAimOpen || hasSecondary;
    var wrap = $('secondaryAimWrap');
    var btn = $('toggleSecondaryAimBtn');
    if (wrap) wrap.classList.toggle('is-hidden', !show);
    if (btn) {
      btn.classList.toggle('is-hidden', hasSecondary);
      btn.setAttribute('aria-expanded', show ? 'true' : 'false');
    }
  }

  function updateDisclosureSummaries() {
    var cdSum = $('classDetailsSummary');
    if (cdSum && plan) {
      var bits = [plan.classCode, plan.classroom, plan.teacher, plan.numStudents ? (plan.numStudents + ' SS') : '', plan.lessonNo]
        .filter(function (x) { return Boolean(x && String(x).trim()); });
      cdSum.textContent = bits.length
        ? bits.join(' · ')
        : 'Optional — Teacher, PA, Class Code, Classroom, Students, Lesson No.';
    }

    var prevSum = $('prevLessonSummary');
    if (prevSum) {
      var prev = getLinkedPrev();
      prevSum.textContent = prev
        ? ('Linked: ' + prev.title + ' (Bloom L' + prev.bloomLevel + ')')
        : 'Optional — Link a previous lesson for Bloom continuity & vocab recycling';
    }
  }

  function syncAllUI(options) {
    var opts = options || {};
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
    secondaryAimOpen = Boolean(plan.aim.secondary && plan.aim.secondary.trim());
    applySecondaryAimVisibility();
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
    if ($('fStagesStartTime')) $('fStagesStartTime').value = plan.startTime || '18:00';
    if ($('fStagesTargetMins')) $('fStagesTargetMins').value = plan.minutesRequired || 80;

    renderPrevDropdown();
    renderPrevPreview();
    renderBloomUI();
    renderStagesTable();
    updateDisclosureSummaries();
    refreshLiveCalculations({ markDirty: Boolean(opts.markDirty) });
  }

  function renderPrevDropdown() {
    var sel = $('prevLessonSelect');
    if (!sel || !plan) return;
    var savedLessons = getSavedLessons();
    var html = '<option value="none">— New Unit / First Lesson (No Previous Link)</option>';
    savedLessons.forEach(function (l) {
      var lvl = (l.aim && l.aim.bloomLevel) || 1;
      html += '<option value="' + esc(l.id) + '">' + esc(l.title || l.classCode || 'Untitled') + ' (Bloom L' + lvl + ')</option>';
    });
    html += '<option value="custom">+ Custom Previous Lesson...</option>';
    sel.innerHTML = html;

    if (plan.prevMode === 'none') sel.value = 'none';
    else if (plan.prevMode === 'custom') sel.value = 'custom';
    else sel.value = savedLessons.some(function (l) { return String(l.id) === String(plan.prevId); }) ? String(plan.prevId) : 'none';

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
    updateDisclosureSummaries();
    refreshLiveCalculations({ markDirty: true });
  }

  function updateCustomPrev(field, val) {
    pushHistoryDebounced();
    plan.customPrev[field] = val;
    renderPrevPreview();
    updateDisclosureSummaries();
    refreshLiveCalculations({ markDirty: true });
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
    var savedLessons = getSavedLessons();
    var found = savedLessons.find(function (l) { return String(l.id) === String(plan.prevId); });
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
    var langStrip = $('langRecycleStrip');
    var langChips = $('langRecycleChips');

    if (!prev) {
      if (card) card.classList.add('is-hidden');
      if (langStrip) langStrip.classList.add('is-hidden');
      return;
    }

    card.classList.remove('is-hidden');
    var b = D().BLOOMS.find(function (x) { return x.level === prev.bloomLevel; }) || D().BLOOMS[0];
    $('prevPreviewTitle').textContent = prev.title;
    $('prevPreviewBloom').textContent = 'Bloom L' + b.level + ': ' + b.name;
    $('prevPreviewAim').textContent = prev.aimText;

    var chipsHtml = prev.tlTerms.length
      ? prev.tlTerms.map(function (t) {
          return '<button type="button" data-recycle-term="' + esc(t) + '" class="lp-chip-btn" title="Add to today\'s Vocabulary">+ ' + esc(t) + '</button>';
        }).join('')
      : '<span class="lp-hint">No target language tags</span>';

    $('prevRecycleChips').innerHTML = chipsHtml;
    if (langStrip && langChips) {
      langStrip.classList.toggle('is-hidden', !prev.tlTerms.length);
      langChips.innerHTML = chipsHtml;
    }
  }

  function recycleTerm(term) {
    var cur = plan.tl.vocab.trim();
    var exists = cur.toLowerCase().indexOf(term.toLowerCase()) >= 0;
    if (!exists) {
      pushHistory();
      plan.tl.vocab = cur ? cur + ', ' + term : term;
      $('fTLVocab').value = plan.tl.vocab;
      refreshLiveCalculations({ markDirty: true });
      showToast('Recycled "' + term + '" into Vocabulary!', 'sparkles');
    } else {
      showToast('"' + term + '" is already in Vocabulary.', 'info');
    }
  }

  function setMeta(k, v) {
    pushHistoryDebounced();
    plan[k] = v;
    updateDisclosureSummaries();
    refreshLiveCalculations({ markDirty: true });
  }

  function setTL(k, v) {
    pushHistoryDebounced();
    plan.tl[k] = v;
    refreshLiveCalculations({ markDirty: true });
  }

  function setTimeMeta(k, v) {
    pushHistoryDebounced();
    plan[k] = v;
    if (k === 'startTime') {
      if ($('fStartTime') && $('fStartTime').value !== v) $('fStartTime').value = v;
      if ($('fStagesStartTime') && $('fStagesStartTime').value !== v) $('fStagesStartTime').value = v;
    } else if (k === 'minutesRequired') {
      if ($('fMinsRequired') && parseInt($('fMinsRequired').value, 10) !== v) $('fMinsRequired').value = v;
      if ($('fStagesTargetMins') && parseInt($('fStagesTargetMins').value, 10) !== v) $('fStagesTargetMins').value = v;
    }
    updateClockTimesInPlace();
    refreshLiveCalculations({ markDirty: true });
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
      plan.stages = m.starter.map(function (s, idx) {
        return {
          id: D().uid(),
          timing: s.timing,
          type: s.type,
          interactions: s.interactions.slice(),
          procedure: s.procedure,
          stageAim: '',
          materials: [],
          showcase: false,
          collapsed: idx > 0
        };
      });
      renderStagesTable();
      refreshLiveCalculations({ markDirty: true });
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
    refreshLiveCalculations({ markDirty: true });
  }

  function applyExampleAimForTab() {
    var cur = D().BLOOMS.find(function (b) { return b.level === activeBloomTab; }) || D().BLOOMS[2];
    pushHistory();
    plan.aim.bloomLevel = cur.level;
    plan.aim.verb = cur.verbs[0];
    plan.aim.goal = cur.exampleGoal;
    $('fAimGoal').value = plan.aim.goal;
    renderBloomUI();
    refreshLiveCalculations({ markDirty: true });
    showToast('Loaded L' + cur.level + ' (' + cur.name + ') example aim!', 'wand-2');
  }

  function setAim(k, v) {
    pushHistoryDebounced();
    plan.aim[k] = v;
    updateAimPreview();
    refreshLiveCalculations({ markDirty: true });
  }

  function updateAimPreview() {
    var b = D().BLOOMS.find(function (x) { return x.level === plan.aim.bloomLevel; });
    $('aimBloomBadge').textContent = b ? 'Bloom L' + b.level + ': ' + b.name : 'No Verb Picked';
    $('lockedVerbPill').textContent = plan.aim.verb || '[pick verb]';
    $('fullAimPreview').innerHTML =
      esc(plan.aim.starter) + ' <span class="underline">' + esc(plan.aim.verb || '___') + '</span> ' + esc(plan.aim.goal || '...');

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
  // SUMMARY-FIRST STAGE ACCORDION & SORTABLE DRAG-TO-REORDER
  // =========================================================================
  function updateClockTimesInPlace() {
    var times = C().computeClockTimes(plan);
    plan.stages.forEach(function (st, idx) {
      var el = $('clock-' + st.id);
      if (el && times[idx]) el.textContent = times[idx].start;
      var minsEl = $('smins-' + st.id);
      if (minsEl) minsEl.textContent = (parseInt(st.timing, 10) || 0) + 'm';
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
          refreshLiveCalculations({ markDirty: true });
        }
      });
    } catch (e) { /* ignore in headless VM */ }
  }

  function renderStageMatChips(st) {
    return (st.materials || []).map(function (m, mi) {
      return '<span class="lp-badge lp-solid-orange">' + esc(m) + ' <button type="button" data-stage-action="remove-mat" data-stage-id="' + esc(st.id) + '" data-mat-index="' + mi + '" aria-label="Remove ' + esc(m) + '" class="lp-chip-remove">x</button></span>';
    }).join('');
  }

  function syncCollapseAllLabel() {
    allStagesCollapsed = plan.stages.length > 0 && plan.stages.every(function (s) { return Boolean(s.collapsed); });
    var colLbl = $('collapseAllLabel');
    if (colLbl) colLbl.textContent = allStagesCollapsed ? 'Expand All' : 'Collapse All';
  }

  function renderStageBracketChips(st) {
    var brackets = C().extractBrackets(st.procedure);
    if (!brackets.length) return '';
    return brackets.map(function (b) {
      return '<span class="stage-bracket-badge" title="Auto-detected from [brackets] in procedure">[' + esc(b) + ']</span>';
    }).join('');
  }

  function renderStagesTable() {
    var container = $('stagesList');
    var times = C().computeClockTimes(plan);
    var catColors = D().STAGE_CATEGORY_COLORS || {};

    if (plan.stages.length === 0) {
      if (stagesSortable && typeof stagesSortable.destroy === 'function') {
        try { stagesSortable.destroy(); } catch (e) { /* ignore */ }
        stagesSortable = null;
      }
      container.innerHTML = '<div class="lp-subbox-dashed text-center lp-hint py-6">No stages yet. Use the <strong>Suggested Next Stage</strong> buttons below or generate starter stages in Step 1.</div>';
      return;
    }

    syncCollapseAllLabel();

    container.innerHTML = plan.stages.map(function (st, idx) {
      var hideRow = showcaseOnlyFilter && !st.showcase;
      var tipOpen = openTipStageId === st.id;
      var showAimInput = Boolean(openAimStageIds[st.id] || (st.stageAim && st.stageAim.trim()));
      var t = times[idx] || { start: '--:--', end: '--:--' };
      var procPreview = (st.procedure || '').trim() || 'Click to describe teacher & student actions...';
      var intLabel = (st.interactions || []).join(', ');
      var tone = catColors[st.type] || 'blue';

      return '' +
        '<div class="stage-row ' + (st.showcase ? 'is-showcase ' : '') + (st.collapsed ? 'is-collapsed ' : '') + (hideRow ? 'is-hidden' : '') + '" id="row-' + esc(st.id) + '" data-stage-id="' + esc(st.id) + '">' +
          '<div class="stage-row-head">' +
            '<div class="stage-head-left">' +
              '<span class="stage-drag-handle" title="Drag to reorder stage" aria-label="Drag to reorder stage"><i data-lucide="grip-vertical" class="w-4 h-4"></i></span>' +
              '<span class="lp-badge lp-solid-' + tone + '">#' + (idx + 1) + '</span>' +
              '<span class="clock-pill" id="clock-' + esc(st.id) + '">' + esc(t.start) + '</span>' +
              '<button type="button" data-stage-action="toggle-collapse" data-stage-id="' + esc(st.id) + '" class="stage-summary-btn" aria-expanded="' + (!st.collapsed ? 'true' : 'false') + '">' +
                '<span class="stage-summary-title">' + esc(st.type) + '</span>' +
                '<span class="lp-badge" id="smins-' + esc(st.id) + '">' + (parseInt(st.timing, 10) || 0) + 'm</span>' +
                (intLabel ? '<span class="lp-hint hidden sm:inline">' + esc(intLabel) + '</span>' : '') +
                '<span class="stage-summary-preview" id="sprev-' + esc(st.id) + '">' + esc(procPreview) + '</span>' +
              '</button>' +
            '</div>' +
            '<div class="stage-head-right">' +
              (st.showcase ? '<i data-lucide="star" class="w-3.5 h-3.5 text-orange shrink-0" title="Showcase Stage"></i>' : '') +
              '<button type="button" data-stage-action="toggle-collapse" data-stage-id="' + esc(st.id) + '" class="lp-icon-btn" title="Expand or collapse stage" aria-label="Toggle collapse">' +
                '<span id="scol-icon-' + esc(st.id) + '" class="inline-flex items-center justify-center"><i data-lucide="' + (st.collapsed ? 'chevron-down' : 'chevron-up') + '" class="w-4 h-4"></i></span>' +
              '</button>' +
              '<button type="button" data-stage-action="delete" data-stage-idx="' + idx + '" class="lp-icon-btn is-danger" title="Delete stage" aria-label="Delete stage">' +
                '<i data-lucide="trash-2" class="w-3.5 h-3.5"></i>' +
              '</button>' +
            '</div>' +
          '</div>' +
          '<div class="stage-row-body">' +
            '<div class="stage-controls-row">' +
              '<div class="flex flex-wrap items-center gap-2">' +
                '<select data-stage-field="type" data-stage-id="' + esc(st.id) + '" aria-label="Stage ' + (idx + 1) + ' type" class="lp-select stage-type-select">' +
                  D().STAGE_TYPES.map(function (typeOpt) {
                    return '<option value="' + esc(typeOpt) + '" ' + (st.type === typeOpt ? 'selected' : '') + '>' + esc(typeOpt) + '</option>';
                  }).join('') +
                '</select>' +
                '<div class="stage-timing-wrap">' +
                  '<button type="button" data-stage-action="step-down" data-stage-id="' + esc(st.id) + '" class="lp-btn lp-btn-xs lp-btn-quiet" title="-5 mins">-5</button>' +
                  '<button type="button" data-stage-action="step-down-1" data-stage-id="' + esc(st.id) + '" class="lp-btn lp-btn-xs lp-btn-quiet" title="-1 min">-1</button>' +
                  '<input id="stiming-' + esc(st.id) + '" type="number" min="0" max="180" value="' + st.timing + '" data-stage-field="timing" data-stage-id="' + esc(st.id) + '" aria-label="Stage ' + (idx + 1) + ' duration in minutes" class="lp-input stage-timing-input" />' +
                  '<span class="text-xs font-extrabold">m</span>' +
                  '<button type="button" data-stage-action="step-up-1" data-stage-id="' + esc(st.id) + '" class="lp-btn lp-btn-xs lp-btn-quiet" title="+1 min">+1</button>' +
                  '<button type="button" data-stage-action="step-up" data-stage-id="' + esc(st.id) + '" class="lp-btn lp-btn-xs lp-btn-quiet" title="+5 mins">+5</button>' +
                '</div>' +
                '<button type="button" data-stage-action="toggle-tip" data-stage-id="' + esc(st.id) + '" class="lp-btn lp-btn-xs lp-btn-quiet" title="Coaching tip for this stage" aria-label="Toggle stage coaching tip">' +
                  '<i data-lucide="circle-help" class="w-3.5 h-3.5"></i><span>Tip</span>' +
                '</button>' +
              '</div>' +
              '<div class="flex flex-wrap items-center gap-1">' +
                D().INTERACTION_PATTERNS.map(function (p) {
                  var active = st.interactions.indexOf(p) >= 0;
                  return '<button type="button" data-stage-action="toggle-interaction" data-stage-id="' + esc(st.id) + '" data-interaction="' + esc(p) + '" class="interaction-pill ' + (active ? 'active' : '') + '">' + esc(p) + '</button>';
                }).join('') +
              '</div>' +
            '</div>' +
            '<div id="stip-' + esc(st.id) + '" class="stage-tip-box ' + (tipOpen ? '' : 'is-hidden') + '"><strong>' + esc(st.type) + ' Tip:</strong> ' + esc(D().STAGE_TIPS[st.type] || '') + '</div>' +
            '<div>' +
              '<textarea data-stage-field="procedure" data-stage-id="' + esc(st.id) + '" aria-label="Stage ' + (idx + 1) + ' procedure" class="lp-textarea" placeholder="Describe teacher & student actions... Wrap props in [brackets] like [handout] to auto-sync!">' + esc(st.procedure) + '</textarea>' +
            '</div>' +
            '<div class="stage-settings-panel">' +
              '<div class="stage-settings-grid">' +
                '<div>' +
                  '<div class="lp-label mb-1">Props &amp; Materials</div>' +
                  '<div class="stage-mats-row">' +
                    '<input id="smat-' + esc(st.id) + '" data-stage-field="mat-input" data-stage-id="' + esc(st.id) + '" aria-label="Add material tag for stage ' + (idx + 1) + '" class="lp-input stage-mat-input" placeholder="+ Material tag..." />' +
                    '<button type="button" data-stage-action="add-mat" data-stage-id="' + esc(st.id) + '" class="lp-btn lp-btn-xs lp-btn-quiet">+ Mat</button>' +
                    '<span id="smatchips-' + esc(st.id) + '" class="inline-flex flex-wrap gap-1.5">' + renderStageMatChips(st) + '</span>' +
                    '<span id="sbrackets-' + esc(st.id) + '" class="inline-flex flex-wrap gap-1">' + renderStageBracketChips(st) + '</span>' +
                  '</div>' +
                '</div>' +
                '<div>' +
                  '<div class="flex items-center justify-between gap-2 mb-1">' +
                    '<label for="saim-' + esc(st.id) + '" class="lp-label m-0">Stage Aim</label>' +
                    '<button type="button" data-stage-action="toggle-aim" data-stage-id="' + esc(st.id) + '" class="lp-link-toggle ' + (showAimInput ? 'is-hidden' : '') + '">+ Add stage aim</button>' +
                  '</div>' +
                  '<div id="saimwrap-' + esc(st.id) + '" class="' + (showAimInput ? '' : 'is-hidden') + '">' +
                    '<input id="saim-' + esc(st.id) + '" type="text" data-stage-field="stageAim" data-stage-id="' + esc(st.id) + '" value="' + esc(st.stageAim || '') + '" aria-label="Stage ' + (idx + 1) + ' aim" class="lp-input lp-input-compact" placeholder="Why does this stage matter?" />' +
                  '</div>' +
                '</div>' +
              '</div>' +
              '<div class="stage-footer-row">' +
                '<div class="flex flex-wrap items-center gap-1.5">' +
                  '<label class="stage-showcase-toggle ' + (st.showcase ? 'lp-solid-orange' : '') + '">' +
                    '<input type="checkbox" data-stage-field="showcase" data-stage-id="' + esc(st.id) + '" ' + (st.showcase ? 'checked' : '') + ' />' +
                    '<i data-lucide="star" class="w-3 h-3"></i><span>Showcase</span>' +
                  '</label>' +
                  '<button type="button" data-stage-action="teach-from-here" data-stage-idx="' + idx + '" class="lp-btn lp-btn-xs lp-btn-quiet" title="Start Live Teach from this stage">' +
                    '<i data-lucide="play" class="w-3 h-3 text-pink"></i><span>Teach from here</span>' +
                  '</button>' +
                '</div>' +
                '<div class="flex flex-wrap items-center gap-1">' +
                  '<button type="button" data-stage-action="move-up" data-stage-idx="' + idx + '" class="lp-icon-btn" ' + (idx === 0 ? 'disabled' : '') + ' title="Move Up" aria-label="Move stage up">' +
                    '<i data-lucide="arrow-up" class="w-3.5 h-3.5"></i>' +
                  '</button>' +
                  '<button type="button" data-stage-action="move-down" data-stage-idx="' + idx + '" class="lp-icon-btn" ' + (idx === plan.stages.length - 1 ? 'disabled' : '') + ' title="Move Down" aria-label="Move stage down">' +
                    '<i data-lucide="arrow-down" class="w-3.5 h-3.5"></i>' +
                  '</button>' +
                  '<button type="button" data-stage-action="insert-below" data-stage-idx="' + idx + '" class="lp-icon-btn" title="Insert blank stage below" aria-label="Insert blank stage below">' +
                    '<i data-lucide="list-plus" class="w-3.5 h-3.5"></i>' +
                  '</button>' +
                  '<button type="button" data-stage-action="duplicate" data-stage-idx="' + idx + '" class="lp-icon-btn" title="Duplicate stage" aria-label="Duplicate stage">' +
                    '<i data-lucide="copy" class="w-3.5 h-3.5"></i>' +
                  '</button>' +
                '</div>' +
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
    pushHistoryDebounced();
    st.timing = Math.max(0, parseInt(val, 10) || 0);
    updateClockTimesInPlace();
    refreshLiveCalculations({ markDirty: true });
  }

  function stepTiming(id, delta) {
    var st = plan.stages.find(function (s) { return s.id === id; });
    if (!st) return;
    pushHistory();
    st.timing = Math.max(0, (parseInt(st.timing, 10) || 0) + delta);
    var inp = $('stiming-' + id);
    if (inp) inp.value = String(st.timing);
    updateClockTimesInPlace();
    refreshLiveCalculations({ markDirty: true });
  }

  function updateStageProcedure(id, val) {
    var st = plan.stages.find(function (s) { return s.id === id; });
    if (!st) return;
    pushHistoryDebounced();
    st.procedure = val;
    var prevEl = $('sprev-' + id);
    if (prevEl) prevEl.textContent = val.trim() || 'Click to describe teacher & student actions...';
    var bracketsEl = $('sbrackets-' + id);
    if (bracketsEl) bracketsEl.innerHTML = renderStageBracketChips(st);
    refreshLiveCalculations({ markDirty: true });
  }

  function updateStageField(id, field, val, rerender) {
    var st = plan.stages.find(function (s) { return s.id === id; });
    if (!st) return;
    if (rerender) pushHistory();
    else pushHistoryDebounced();
    st[field] = val;
    if (rerender) renderStagesTable();
    refreshLiveCalculations({ markDirty: true });
  }

  function toggleInteraction(id, pattern, btnEl) {
    var st = plan.stages.find(function (s) { return s.id === id; });
    if (!st) return;
    pushHistory();
    var idx = st.interactions.indexOf(pattern);
    if (idx >= 0) st.interactions.splice(idx, 1);
    else st.interactions.push(pattern);
    if (btnEl) btnEl.classList.toggle('active');
    refreshLiveCalculations({ markDirty: true });
  }

  function toggleStageTip(id) {
    var prevId = openTipStageId;
    openTipStageId = openTipStageId === id ? null : id;
    if (prevId && prevId !== id) {
      var prevTip = $('stip-' + prevId);
      if (prevTip) prevTip.classList.add('is-hidden');
    }
    var tipEl = $('stip-' + id);
    if (tipEl) tipEl.classList.toggle('is-hidden', openTipStageId !== id);
    else renderStagesTable();
  }

  function toggleStageAimInput(id) {
    openAimStageIds[id] = true;
    var wrap = $('saimwrap-' + id);
    if (wrap) {
      wrap.classList.remove('is-hidden');
      var inp = $('saim-' + id);
      if (inp) inp.focus();
    } else {
      renderStagesTable();
    }
  }

  function toggleSingleStageCollapse(id) {
    var st = plan.stages.find(function (s) { return s.id === id; });
    if (!st) return;
    st.collapsed = !st.collapsed;
    var row = $('row-' + id);
    if (row) {
      row.classList.toggle('is-collapsed', st.collapsed);
      setSlotIcon('scol-icon-' + id, st.collapsed ? 'chevron-down' : 'chevron-up', 'w-4 h-4');
      syncCollapseAllLabel();
    } else {
      renderStagesTable();
    }
    markPlanDirty();
  }

  function toggleAllStagesCollapsed() {
    if (!plan.stages.length) return;
    allStagesCollapsed = !allStagesCollapsed;
    plan.stages.forEach(function (s) { s.collapsed = allStagesCollapsed; });
    renderStagesTable();
    markPlanDirty();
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
    refreshLiveCalculations({ markDirty: true });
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
    refreshLiveCalculations({ markDirty: true });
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
    refreshLiveCalculations({ markDirty: true });
  }

  function duplicateStage(idx) {
    var source = plan.stages[idx];
    if (!source) return;
    pushHistory();
    var copy = JSON.parse(JSON.stringify(source));
    copy.id = D().uid();
    copy.collapsed = false;
    plan.stages.splice(idx + 1, 0, copy);
    renderStagesTable();
    refreshLiveCalculations({ markDirty: true });
  }

  function deleteStage(idx) {
    pushHistory();
    plan.stages.splice(idx, 1);
    renderStagesTable();
    refreshLiveCalculations({ markDirty: true });
  }

  function moveStage(idx, dir) {
    var target = idx + dir;
    if (target < 0 || target >= plan.stages.length) return;
    pushHistory();
    var tmp = plan.stages[idx];
    plan.stages[idx] = plan.stages[target];
    plan.stages[target] = tmp;
    renderStagesTable();
    refreshLiveCalculations({ markDirty: true });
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
    if (inp) {
      inp.value = '';
      inp.focus();
    }
    var chipsEl = $('smatchips-' + id);
    if (chipsEl && st) chipsEl.innerHTML = renderStageMatChips(st);
    else renderStagesTable();
    refreshLiveCalculations({ markDirty: true });
  }

  function removeStageMat(id, idx) {
    var st = plan.stages.find(function (s) { return s.id === id; });
    if (!st) return;
    pushHistory();
    st.materials.splice(idx, 1);
    var chipsEl = $('smatchips-' + id);
    if (chipsEl) chipsEl.innerHTML = renderStageMatChips(st);
    else renderStagesTable();
    refreshLiveCalculations({ markDirty: true });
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
    refreshLiveCalculations({ markDirty: true });
  }

  function removeExtraMaterial(name) {
    pushHistory();
    plan.extraMaterials = plan.extraMaterials.filter(function (m) {
      return m.toLowerCase() !== String(name || '').toLowerCase();
    });
    refreshLiveCalculations({ markDirty: true });
  }

  function toggleMaterialChecked(matKey) {
    if (!matKey) return;
    if (!Array.isArray(plan.checkedMaterials)) plan.checkedMaterials = [];
    var idx = plan.checkedMaterials.indexOf(matKey);
    if (idx >= 0) plan.checkedMaterials.splice(idx, 1);
    else plan.checkedMaterials.push(matKey);
    refreshLiveCalculations({ markDirty: true });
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
  // LIVE CALCULATIONS: PACING, SUGGESTIONS, CLOSURE, WHISPER, COACH DRAWER
  // =========================================================================
  function renderTimelineMiniMap(stats) {
    var barEl = $('stageTimelineBar');
    var legEl = $('stageTimelineLegend');
    if (!barEl || !legEl) return;

    if (!plan.stages.length) {
      barEl.innerHTML = '<div class="w-full flex items-center justify-center text-xs text-ink-muted font-bold">No stages yet</div>';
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
    legEl.innerHTML = '<span>Start: <strong>' + esc(startClock) + '</strong></span><span>End: <strong>' + esc(endClock) + '</strong> (' + stats.planned + 'm / ' + stats.req + 'm)</span>';
  }

  function renderSuggestedNextStages() {
    var row = $('suggestedStagesRow');
    if (!row || !C().getSuggestedNextStages) return;
    var suggestions = C().getSuggestedNextStages(plan);
    row.innerHTML = suggestions.map(function (s) {
      return '<button type="button" data-suggest-type="' + esc(s.type) + '" data-suggest-timing="' + s.timing + '" data-suggest-int="' + esc(s.interactions.join(',')) + '" class="lp-chip-btn" title="' + esc(s.hint) + '">' +
        '+ ' + esc(s.type) + ' <span class="text-ink-muted">(' + s.timing + 'm)</span>' +
      '</button>';
    }).join('');
  }

  function renderClosureStatus() {
    var banner = $('closureStatusBanner');
    var disc = $('closureStrategiesDisclosure');
    if (!banner) return;

    var stages = plan.stages || [];
    var last = stages[stages.length - 1];
    var validEndings = ['Consolidation', 'Post-Task', 'Feedback / Error Correction', 'Closing Routine'];
    var hasValidEnd = Boolean(last && validEndings.indexOf(last.type) >= 0);

    if (hasValidEnd) {
      banner.className = 'lp-subbox mt-0 lp-tint-green';
      banner.innerHTML = '<div class="flex items-center gap-2 text-sm font-bold"><i data-lucide="circle-check" class="w-4 h-4 text-green shrink-0"></i><span>Your lesson ends cleanly with <strong>' + esc(last.type) + ' (' + (parseInt(last.timing, 10) || 0) + 'm)</strong>.</span></div>';
    } else {
      banner.className = 'lp-subbox mt-0 lp-tint-orange';
      banner.innerHTML = '<div class="flex items-center gap-2 text-sm font-bold"><i data-lucide="circle-alert" class="w-4 h-4 text-orange shrink-0"></i><span>Currently ends on <strong>' + esc(last ? last.type : 'no stages') + '</strong>. Pick a 1-click strategy below so students consolidate before leaving.</span></div>';
    }
    safeCreateIcons(banner);

    if (disc && !disc.dataset.userToggled) {
      disc.open = !hasValidEnd;
    }
  }

  function renderStepWhisper(coachResult) {
    var whisperEl = $('stepCoachWhisper');
    if (!whisperEl || !C().getTopStepTip) return;
    var tip = C().getTopStepTip(coachResult, activeStep);
    if (!tip) {
      whisperEl.classList.add('is-hidden');
      whisperEl.innerHTML = '';
      return;
    }

    whisperEl.classList.remove('is-hidden');
    whisperEl.classList.toggle('is-fail', tip.status === 'fail');

    var actionHtml = '';
    if (tip.id === 'time') {
      actionHtml = '<button type="button" data-whisper-action="autofit" class="lp-btn lp-btn-xs lp-solid-blue">Auto-Fit Time</button>';
    } else if (tip.id === 'closure') {
      actionHtml = '<button type="button" data-whisper-action="open-closure" class="lp-btn lp-btn-xs lp-solid-blue">Pick Closure</button>';
    } else {
      actionHtml = '<button type="button" data-whisper-action="open-coach" class="lp-btn lp-btn-xs lp-btn-quiet">Open Coach</button>';
    }

    whisperEl.innerHTML =
      '<div class="flex items-center gap-2 min-w-0">' +
        '<i data-lucide="' + (tip.status === 'fail' ? 'circle-alert' : 'lightbulb') + '" class="w-4 h-4 shrink-0"></i>' +
        '<span><strong>' + esc(tip.title) + ':</strong> ' + esc(tip.msg) + '</span>' +
      '</div>' +
      actionHtml;
    safeCreateIcons(whisperEl);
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

    var stepBadge = $('stepStagesBadge');
    if (stepBadge) stepBadge.textContent = stats.stageCount + ' · ' + stats.planned + 'm';

    var leftBox = $('statLeftBox');
    leftBox.classList.remove('lp-tint-green', 'lp-tint-orange', 'lp-tint-pink');
    if (stats.left === 0 && stats.planned > 0) leftBox.classList.add('lp-tint-green');
    else if (stats.left > 0) leftBox.classList.add('lp-tint-orange');
    else leftBox.classList.add('lp-tint-pink');

    var autoFitBtn = $('autoFitBtn');
    if (autoFitBtn) {
      autoFitBtn.classList.toggle('lp-solid-blue', stats.left !== 0 && stats.stageCount > 0);
      autoFitBtn.classList.toggle('lp-btn-quiet', stats.left === 0 || stats.stageCount === 0);
    }

    $('tttPct').textContent = talk.tttPct + '%';
    $('sttPct').textContent = talk.sttPct + '%';
    $('tttBar').style.width = talk.tttPct + '%';
    $('sttBar').style.width = talk.sttPct + '%';

    renderTimelineMiniMap(stats);
    renderSuggestedNextStages();
    renderClosureStatus();

    // Materials Chips & Prep Checklist
    $('sidebarMatCount').textContent = String(mats.length);
    var copilotMatCount = $('copilotMatCount');
    if (copilotMatCount) copilotMatCount.textContent = String(mats.length);

    var mainMatEl = $('mainMaterialsChips');
    var sideMatEl = $('sidebarMaterialsList');

    if (mats.length === 0) {
      mainMatEl.innerHTML = '<span class="lp-hint">No materials yet. Wrap props in [brackets] in any stage or add above.</span>';
      sideMatEl.innerHTML = '<div class="lp-hint text-center py-4">No materials captured yet.</div>';
    } else {
      mainMatEl.innerHTML = mats.map(function (m) {
        return '<span class="lp-badge lp-solid-orange">' +
          esc(m.name) +
          ' <span class="text-[10px] opacity-85">(' + esc(Array.from(m.sources).join(', ')) + ')</span>' +
          (m.isExtra ? ' <button type="button" data-remove-extra="' + esc(m.name) + '" aria-label="Remove ' + esc(m.name) + '" class="lp-chip-remove">x</button>' : '') +
        '</span>';
      }).join('');

      var checkedSet = new Set(Array.isArray(plan.checkedMaterials) ? plan.checkedMaterials : []);
      sideMatEl.innerHTML = mats.map(function (m) {
        var done = checkedSet.has(m.key);
        return '<button type="button" data-mat-key="' + esc(m.key) + '" class="mat-check-item ' + (done ? 'is-done' : '') + '">' +
          '<span class="flex items-center gap-2 text-left min-w-0">' +
            '<i data-lucide="' + (done ? 'circle-check' : 'circle') + '" class="w-4 h-4 shrink-0"></i>' +
            '<strong class="truncate">' + esc(m.name) + '</strong>' +
          '</span>' +
          '<span class="text-[11px] text-ink-muted text-right">' + esc(Array.from(m.sources).join(', ')) + '</span>' +
        '</button>';
      }).join('');
      safeCreateIcons(sideMatEl);
    }

    // 8-Point Pedagogy Coach
    var coachResult = C().runPedagogyAudit(plan, linkedPrev, stats, talk, mats);
    global.LPAppLastCoachResult = coachResult;

    var badgeEl = $('coachScoreBadge');
    badgeEl.textContent = coachResult.score + '%';
    badgeEl.classList.remove('lp-solid-green', 'lp-solid-orange', 'lp-solid-pink');
    badgeEl.classList.add(coachResult.tone);

    var navScore = $('coachNavScore');
    if (navScore) navScore.textContent = coachResult.score + '%';
    var navDot = $('coachNavDot');
    if (navDot) {
      navDot.classList.remove('lp-dot-green', 'lp-dot-orange', 'lp-dot-pink');
      navDot.classList.add(
        coachResult.score >= 85 ? 'lp-dot-green' : coachResult.score >= 60 ? 'lp-dot-orange' : 'lp-dot-pink'
      );
    }

    var barEl = $('coachScoreBar');
    barEl.style.width = coachResult.score + '%';
    barEl.classList.remove('lp-solid-green', 'lp-solid-orange', 'lp-solid-pink');
    barEl.classList.add(coachResult.tone);
    $('coachScoreLabel').textContent = coachResult.label;

    var auditListEl = $('auditList');
    auditListEl.innerHTML = coachResult.audits.map(function (a) {
      var icon = a.status === 'pass' ? 'check' : a.status === 'warn' ? 'circle-alert' : 'x';
      return '<button type="button" data-audit-step="' + esc(a.step || 'context') + '" data-audit-target="' + esc(a.target) + '" class="audit-item audit-' + a.status + '">' +
        '<div class="audit-dot"><i data-lucide="' + icon + '" class="w-3.5 h-3.5"></i></div>' +
        '<div class="min-w-0">' +
          '<div class="text-xs font-extrabold">' + esc(a.title) + '</div>' +
          '<div class="text-[11px] text-ink-muted mt-0.5 leading-snug">' + esc(a.msg) + '</div>' +
        '</div>' +
      '</button>';
    }).join('');
    safeCreateIcons(auditListEl);

    renderStepWhisper(coachResult);

    if (opts.markDirty) {
      markPlanDirty();
    }
  }

  // =========================================================================
  // SAMPLES, SEQUENCE HANDOFF & PRINT / EXPORT
  // =========================================================================
  function handleLoadSample(val) {
    if (!val) return;
    pushHistory();
    if (val === 'blank') {
      plan = applySummaryFirstDefaults(D().createBlankPlan());
      showToast('Loaded Blank Pro Template.');
    } else if (D().SAMPLES[val]) {
      plan = applySummaryFirstDefaults(D().normalizePlan(JSON.parse(JSON.stringify(D().SAMPLES[val]))));
      showToast('Loaded "' + plan.title + '" template!', 'sparkles');
    }
    if (setsLib) setsLib.setActive(null, plan.title || 'Untitled Lesson', true);
    syncAllUI({ markDirty: true });
  }

  function saveCurrentLesson() {
    if (setsLib) return setsLib.manualSave();
    return null;
  }

  function incrementLessonNo(rawNo) {
    var s = String(rawNo || '').trim();
    if (!s) return 'Lesson 2';
    var m = s.match(/^(.*?)(\d+)$/);
    if (m) return m[1] + String(parseInt(m[2], 10) + 1);
    return s + ' (Next)';
  }

  async function startNextLessonInSequence() {
    if (!plan.title.trim() && !plan.classCode.trim()) {
      plan.title = plan.lessonNo ? ('Unit ' + plan.lessonNo) : 'Lesson 1';
    }
    var savedRec = null;
    if (setsLib) {
      savedRec = await setsLib.saveSetWithTitle(plan.title || plan.classCode || 'Lesson 1', {
        saveAsCopy: false,
        data: plan,
        silent: true
      });
    }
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
    nextPlan.prevMode = savedRec ? 'saved' : 'none';
    nextPlan.prevId = savedRec ? String(savedRec.id) : '';
    nextPlan.aim.bloomLevel = Math.min(6, ((plan.aim && plan.aim.bloomLevel) || 2) + 1);
    if (plan.reflection && plan.reflection.nextClassNotes && plan.reflection.nextClassNotes.trim()) {
      nextPlan.challenges = 'Follow-up from last class: ' + plan.reflection.nextClassNotes.trim();
    }
    nextPlan.stages = m.starter.map(function (s, idx) {
      return {
        id: D().uid(),
        timing: s.timing,
        type: s.type,
        interactions: s.interactions.slice(),
        procedure: s.procedure,
        stageAim: '',
        materials: [],
        showcase: false,
        collapsed: idx > 0
      };
    });

    plan = D().normalizePlan(nextPlan);
    activeBloomTab = plan.aim.bloomLevel || 3;
    if (setsLib) setsLib.setActive(null, plan.title, true);
    setActiveStep('context');
    syncAllUI({ markDirty: true });
    showToast('Started "' + plan.lessonNo + '" linked to your previous lesson!', 'arrow-right');
  }

  function setPrintMode(mode) {
    printMode = mode === 'binder' ? 'binder' : 'current';
    var btnCur = $('printModeCurrentBtn');
    var btnBin = $('printModeBinderBtn');
    var pickerWrap = $('binderPickerWrap');
    if (btnCur) btnCur.classList.toggle('lp-solid-blue', printMode === 'current');
    if (btnBin) btnBin.classList.toggle('lp-solid-blue', printMode === 'binder');
    if (pickerWrap) pickerWrap.classList.toggle('is-hidden', printMode !== 'binder');

    var savedLessons = getSavedLessons();
    if (printMode === 'binder' && selectedBinderIds.length === 0) {
      selectedBinderIds = savedLessons.map(function (l) { return String(l.id); });
    }
    renderBinderPicker();
    renderPrintModalBody();
  }

  function renderBinderPicker() {
    var pickerEl = $('binderLessonPicker');
    if (!pickerEl) return;
    var savedLessons = getSavedLessons();
    pickerEl.innerHTML = savedLessons.map(function (l) {
      var idStr = String(l.id);
      var checked = selectedBinderIds.indexOf(idStr) >= 0;
      return '<label class="stage-showcase-toggle">' +
        '<input type="checkbox" value="' + esc(idStr) + '" ' + (checked ? 'checked' : '') + ' />' +
        '<span>' + esc(l.title || l.classCode || 'Untitled') + '</span>' +
      '</label>';
    }).join('');
  }

  function renderPrintModalBody() {
    var savedLessons = getSavedLessons();
    var normalizedSaved = savedLessons.map(function (l) {
      var copy = D().normalizePlan(l);
      copy.id = String(l.id);
      return copy;
    });
    $('printContent').innerHTML = B().renderPrintPreview(plan, normalizedSaved, printMode, selectedBinderIds);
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

  function triggerBlobDownload(filename, content, mimeType) {
    var blob = new Blob([content], { type: mimeType });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function sanitizeFilename(raw) {
    return String(raw || 'lesson-plan')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'lesson-plan';
  }

  function downloadCurrentPlanMarkdown() {
    var md = B().planToMarkdown(plan);
    var slug = sanitizeFilename(plan.title || plan.classCode || 'lesson-plan');
    triggerBlobDownload(slug + '.md', md, 'text/markdown;charset=utf-8');
    showToast('Downloaded ' + slug + '.md!', 'file-down');
  }

  function exportCurrentPlanJson() {
    var slug = sanitizeFilename(plan.title || plan.classCode || 'lesson-plan');
    triggerBlobDownload(slug + '.json', JSON.stringify(plan, null, 2), 'application/json');
    showToast('Exported ' + slug + '.json!', 'braces');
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
    populateStaticControls();
    plan = D().createBlankPlan();

    setsLib = initSetsLibrary();
    var localRes = setsLib ? setsLib.initLocal() : null;

    if (localRes && localRes.workspace && typeof localRes.workspace === 'object') {
      plan = D().normalizePlan(localRes.workspace);
    } else {
      plan = applySummaryFirstDefaults(
        D().normalizePlan(JSON.parse(JSON.stringify(D().SAMPLES['sample-job-fair'])))
      );
      if (setsLib) setsLib.setActive(null, plan.title, false);
    }
    activeBloomTab = (plan.aim && plan.aim.bloomLevel) || 3;

    if (setsLib) {
      await setsLib.runLegacyImport();
    }

    var closureDisc = $('closureStrategiesDisclosure');
    if (closureDisc) {
      closureDisc.addEventListener('toggle', function () {
        closureDisc.dataset.userToggled = '1';
      });
    }

    bindListeners();
    setActiveStep(activeStep);
    syncAllUI({ markDirty: false });
    updateUndoRedoButtons();
    safeCreateIcons(document);

    if (setsLib) {
      setsLib.syncFromCloud();
    }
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
    setActiveStep: setActiveStep,
    setActiveTab: setActiveStep,
    openCopilotDrawer: openCopilotDrawer,
    closeCopilotDrawer: closeCopilotDrawer,
    autoFitTimings: autoFitTimings,
    toggleAllStagesCollapsed: toggleAllStagesCollapsed,
    saveCurrentLesson: saveCurrentLesson,
    startNextLessonInSequence: startNextLessonInSequence,
    toggleMaterialChecked: toggleMaterialChecked,
    openLiveTeach: openLiveTeach,
    openPrintModal: openPrintModal,
    setPrintMode: setPrintMode,
    getPlan: function () { return plan; },
    getSavedLessons: getSavedLessons,
    getSetsLib: function () { return setsLib; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
