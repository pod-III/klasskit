/* ============================================
   TEAM PICKER — Classroom Team Generator
   ============================================ */

const TEAM_PALETTE = [
  { rgbVar: '--color-blue-rgb', inkClass: 'text-blue-ink', bgClass: 'bg-blue', onClass: 'text-on-blue' },
  { rgbVar: '--color-pink-rgb', inkClass: 'text-pink-ink', bgClass: 'bg-pink', onClass: 'text-on-pink' },
  { rgbVar: '--color-orange-rgb', inkClass: 'text-orange-ink', bgClass: 'bg-orange', onClass: 'text-on-orange' },
  { rgbVar: '--color-green-rgb', inkClass: 'text-green-ink', bgClass: 'bg-green', onClass: 'text-on-green' }
];

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function togglePanel(id) {
  const panel = document.getElementById(id);
  if (!panel) return;

  const isMobile = window.innerWidth < 1280;
  if (isMobile) {
    panel.classList.toggle('mobile-open');
    const otherId = id === 'controls' ? 'roster-panel' : 'controls';
    document.getElementById(otherId)?.classList.remove('mobile-open');
  } else {
    panel.classList.toggle('collapsed');
  }
}

function toggleTheme() {
  if (window.KlassKitTheme && typeof window.KlassKitTheme.toggleDark === 'function') {
    window.KlassKitTheme.toggleDark();
    return;
  }
  document.documentElement.classList.toggle('dark');
  const isDark = document.documentElement.classList.contains('dark');
  try {
    localStorage.setItem('klasskit_theme', isDark ? 'dark' : 'light');
  } catch (_) {}
}

const app = {
  mode: 'teams',
  teamCount: 2,
  memberCount: 2,
  calculatedTeamCount: 2,
  classes: { _active: { id: '_active', name: 'Current List', roster: [] } },
  activeClassId: '_active',
  _tpSetsLib: null,
  _tpInitializing: true,
  genderMode: 'none',
  soundEnabled: true,
  synth: null,
  polySynth: null,
  isGenerating: false,

  appMode: 'quick',
  quickMode: 'teams',
  quickTeamCount: 2,
  quickMemberCount: 2,

  quickTeams: [],
  customTeams: [],
  teamNames: {},
  _swapSelection: null,

  /* ── App Mode (Quick vs Custom) ── */
  setAppMode(nextMode, options = {}) {
    const normalized = nextMode === 'custom' || nextMode === 'complex' ? 'custom' : 'quick';
    const prevMode = this.appMode;
    this.appMode = normalized;

    try {
      localStorage.setItem('kk_teampicker_mode', normalized);
      localStorage.setItem('kk_teampicker_appmode', normalized === 'custom' ? 'complex' : 'simple');
    } catch (_) {}

    // State handoff between Quick <-> Custom
    if (!options.skipHandoff && prevMode !== normalized) {
      if (normalized === 'custom') {
        this._handoffQuickToCustom();
      } else {
        this._handoffCustomToQuick();
      }
    }

    const quickPanel = document.getElementById('quick-panel');
    const customStage = document.getElementById('custom-stage');
    const leftActions = document.getElementById('custom-left-actions');
    const rightActions = document.getElementById('custom-right-actions');
    const controls = document.getElementById('controls');
    const roster = document.getElementById('roster-panel');

    const btnQuick = document.getElementById('btn-appmode-quick');
    const btnCustom = document.getElementById('btn-appmode-custom');
    if (btnQuick) {
      btnQuick.classList.toggle('is-active', normalized === 'quick');
      btnQuick.setAttribute('aria-selected', String(normalized === 'quick'));
    }
    if (btnCustom) {
      btnCustom.classList.toggle('is-active', normalized === 'custom');
      btnCustom.setAttribute('aria-selected', String(normalized === 'custom'));
    }

    if (normalized === 'quick') {
      quickPanel?.classList.remove('hidden');
      customStage?.classList.add('hidden');
      leftActions?.classList.add('invisible', 'pointer-events-none');
      rightActions?.classList.add('invisible', 'pointer-events-none');
      controls?.classList.add('simple-hidden');
      roster?.classList.add('simple-hidden');
    } else {
      quickPanel?.classList.add('hidden');
      customStage?.classList.remove('hidden');
      leftActions?.classList.remove('invisible', 'pointer-events-none');
      rightActions?.classList.remove('invisible', 'pointer-events-none');
      controls?.classList.remove('simple-hidden');
      roster?.classList.remove('simple-hidden');
    }

    this._swapSelection = null;
    this.refreshIcons();
  },

  _handoffQuickToCustom() {
    const raw = document.getElementById('quick-input')?.value.trim() || '';
    const cls = this.classes[this.activeClassId];
    if (!cls) return;

    const parsed = this._parseStudentText(raw);
    if (parsed.length > 0 && cls.roster.length === 0) {
      parsed.forEach((p) => {
        cls.roster.push({ id: this._uid(), name: p.name, gender: p.gender, present: true });
      });
      this.mode = this.quickMode;
      this.teamCount = this.quickTeamCount;
      this.memberCount = this.quickMemberCount;
      this.setMode(this.mode);
      this.renderRoster();
      this.saveState();
      this.showToast(`Loaded ${parsed.length} students into Custom mode`, 'info');
    }
  },

  _handoffCustomToQuick() {
    const quickInput = document.getElementById('quick-input');
    if (!quickInput) return;
    const cls = this.classes[this.activeClassId];
    const present = (cls?.roster || []).filter((s) => s.present !== false);
    if (!quickInput.value.trim() && present.length > 0) {
      quickInput.value = present
        .map((s) => (s.gender && s.gender !== 'U' ? `${s.name} (${s.gender})` : s.name))
        .join('\n');
      this.quickMode = this.mode;
      this.quickTeamCount = this.teamCount;
      this.quickMemberCount = this.memberCount;
      this.setQuickMode(this.quickMode);
      this._updateQuickNameCount();
    }
  },

  /* ── Quick Mode ── */
  setQuickMode(mode) {
    this.quickMode = mode;
    document.getElementById('quick-btn-mode-teams')?.classList.toggle('is-active', mode === 'teams');
    document.getElementById('quick-btn-mode-members')?.classList.toggle('is-active', mode === 'members');
    const label = document.getElementById('quick-count-label');
    const display = document.getElementById('quick-count-display');
    if (label) label.textContent = mode === 'teams' ? 'Number of Teams' : 'Students Per Team';
    if (display) display.textContent = String(mode === 'teams' ? this.quickTeamCount : this.quickMemberCount);
  },

  adjustQuickValue(delta) {
    if (this.quickMode === 'teams') {
      this.quickTeamCount = Math.min(20, Math.max(2, this.quickTeamCount + delta));
    } else {
      this.quickMemberCount = Math.min(20, Math.max(2, this.quickMemberCount + delta));
    }
    const display = document.getElementById('quick-count-display');
    if (display) display.textContent = String(this.quickMode === 'teams' ? this.quickTeamCount : this.quickMemberCount);
  },

  _updateQuickNameCount() {
    const raw = document.getElementById('quick-input')?.value || '';
    const count = this._parseStudentText(raw).length;
    const badge = document.getElementById('quick-name-count');
    if (badge) badge.textContent = `${count} ${count === 1 ? 'name' : 'names'}`;
  },

  _updateQuickSetTitle() {
    const el = document.getElementById('quick-set-title');
    if (!el || !this._tpSetsLib) return;
    const title = this._tpSetsLib.getActiveTitle?.() || 'Unsaved class list';
    el.textContent = title;
  },

  _syncQuickInputToRoster() {
    const raw = document.getElementById('quick-input')?.value.trim() || '';
    const parsed = this._parseStudentText(raw);
    const cls = this.classes[this.activeClassId];
    if (!cls) return;
    cls.roster = parsed.map((p) => ({
      id: this._uid(),
      name: p.name,
      gender: p.gender,
      present: true
    }));
    this.mode = this.quickMode;
    this.teamCount = this.quickTeamCount;
    this.memberCount = this.quickMemberCount;
    this.renderRoster();
    this.updateDisplay();
    this.saveState();
  },

  async quickNewSet() {
    this._swapSelection = null;
    this.quickTeams = [];
    document.getElementById('quick-results')?.classList.add('hidden');
    document.getElementById('quick-empty-state')?.classList.remove('hidden');
    if (this._tpSetsLib) {
      await this._tpSetsLib.createNew();
    } else {
      const quickInput = document.getElementById('quick-input');
      if (quickInput) quickInput.value = '';
      this._updateQuickNameCount();
    }
    this._updateQuickSetTitle();
    document.getElementById('quick-input')?.focus();
  },

  async quickSaveSet() {
    this._syncQuickInputToRoster();
    if (!this._tpSetsLib) return;
    await this._tpSetsLib.manualSave();
    this._updateQuickSetTitle();
  },

  quickOpenLibrary() {
    if (!this._tpSetsLib) return;
    this._tpSetsLib.openLibrary();
  },

  startQuickGeneration() {
    if (this.isGenerating) return;
    const input = document.getElementById('quick-input')?.value.trim() || '';
    if (!input) {
      this.showToast('Paste some student names first!', 'error');
      return;
    }

    const parsed = this._parseStudentText(input);
    if (!parsed.length) {
      this.showToast('No valid names found.', 'error');
      return;
    }

    const teamCount = this.quickMode === 'teams'
      ? this.quickTeamCount
      : Math.ceil(parsed.length / this.quickMemberCount);

    if (parsed.length < teamCount) {
      this.showToast(`Add at least ${teamCount} names for ${teamCount} teams.`, 'error');
      return;
    }

    this.isGenerating = true;
    this._swapSelection = null;
    this.setControlsState(false);

    const shuffled = this._shuffle(parsed.map((p) => ({
      id: this._uid(),
      name: p.name,
      gender: p.gender,
      isCaptain: false
    })));

    const teams = Array.from({ length: teamCount }, () => []);
    const distribution = [];
    shuffled.forEach((student, i) => {
      const idx = this.quickMode === 'teams'
        ? i % teamCount
        : Math.floor(i / this.quickMemberCount);
      const teamIndex = Math.min(idx, teamCount - 1);
      teams[teamIndex].push(student);
      distribution.push({ ...student, teamIndex });
    });

    this.quickTeams = teams;

    document.getElementById('quick-empty-state')?.classList.add('hidden');
    document.getElementById('quick-results')?.classList.remove('hidden');
    const grid = document.getElementById('quick-results-grid');
    if (grid) grid.innerHTML = '';
    document.getElementById('quick-sorting-state')?.classList.remove('hidden');

    this._playShuffleSequence();

    setTimeout(() => {
      document.getElementById('quick-sorting-state')?.classList.add('hidden');
      this._animateDealing({
        scope: 'quick',
        teamCount,
        distribution,
        showGenderBadge: false
      });
    }, 1400);
  },

  renderQuickResults() {
    const container = document.getElementById('quick-results-grid');
    if (!container) return;
    container.innerHTML = '';

    this.quickTeams.forEach((members, teamIdx) => {
      const card = this._buildTeamCard({
        scope: 'quick',
        teamIdx,
        members,
        showGenderBadge: false
      });
      card.style.animationDelay = `${teamIdx * 0.04}s`;
      container.appendChild(card);
    });

    this.refreshIcons();
  },

  copyQuickResults() {
    if (!this.quickTeams.length) {
      this.showToast('Nothing to copy yet.', 'error');
      return;
    }
    const text = this.quickTeams
      .map((members, i) => `${this._getTeamTitle(i)}: ${members.map((m) => m.name).join(', ')}`)
      .join('\n');

    navigator.clipboard.writeText(text).then(() => {
      this.showToast('Teams copied to clipboard!', 'success');
    }).catch(() => this.showToast('Copy failed.', 'error'));
  },

  /* ── Init ── */
  async init() {
    try {
      this.synth = new Tone.MembraneSynth().toDestination();
      this.polySynth = new Tone.PolySynth(Tone.Synth).toDestination();
      this.polySynth.volume.value = -10;
    } catch (_) {}

    try {
      const savedSound = localStorage.getItem('kk_teampicker_sound');
      if (savedSound === 'false') {
        this.soundEnabled = false;
        this._updateSoundButton();
      }
    } catch (_) {}

    if (!this.classes._active) {
      this.classes = { _active: { id: '_active', name: 'Current List', roster: [] } };
    }
    this.activeClassId = '_active';

    this._initSetsLibrary();
    this._tpInitializing = true;
    const boot = this._tpSetsLib ? this._tpSetsLib.initLocal() : { workspace: null };
    if (boot && boot.workspace) {
      this._applyWorkspaceData(boot.workspace);
    } else {
      this.renderRoster();
      this.updateDisplay();
      this.setGenderMode(this.genderMode);
    }

    const savedMode = this._readSavedAppMode();
    this.setAppMode(savedMode, { skipHandoff: true });
    this.setQuickMode(this.quickMode);

    document.getElementById('quick-input')?.addEventListener('input', () => this._updateQuickNameCount());
    this._bindKeyboardShortcuts();

    this._tpInitializing = false;
    this._tpSetsLib?.renderBar();
    this._updateQuickSetTitle();
    if (this._tpSetsLib) {
      await this._tpSetsLib.runLegacyImport();
      await this._tpSetsLib.syncFromCloud();
      this._updateQuickSetTitle();
    }
    this.refreshIcons();
  },

  _readSavedAppMode() {
    try {
      const direct = localStorage.getItem('kk_teampicker_mode');
      if (direct === 'quick' || direct === 'custom') return direct;
      const legacy = localStorage.getItem('kk_teampicker_appmode');
      if (legacy === 'complex') return 'custom';
      if (legacy === 'simple') return 'quick';
    } catch (_) {}
    return 'quick';
  },

  _bindKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable;

      if (e.key === 'Escape') {
        if (!document.getElementById('help-modal')?.classList.contains('hidden')) {
          this.closeHelp();
          return;
        }
        if (this._swapSelection) {
          this._swapSelection = null;
          this._rerenderActiveResults();
          this.showToast('Swap cancelled', 'info');
        }
        return;
      }

      if (e.code === 'Space' && !isTyping) {
        e.preventDefault();
        if (this.appMode === 'quick') {
          this.startQuickGeneration();
        } else {
          this.startGeneration();
        }
      }
    });
  },

  /* ── Data Normalization & Sets Library (Backward Compatible) ── */
  _normalizeRosterArray(rawRoster, legacyNames) {
    let list = Array.isArray(rawRoster) ? rawRoster : [];
    if (list.length === 0 && typeof legacyNames === 'string' && legacyNames.trim()) {
      list = legacyNames.split('\n').map((n) => n.trim()).filter(Boolean).map((line) => {
        const p = this.parseGender(line);
        return { id: this._uid(), name: p.name, gender: p.gender, present: true };
      });
    }
    return list.map((s) => ({
      id: s?.id || this._uid(),
      name: String(s?.name || '').trim(),
      gender: String(s?.gender || 'U').toUpperCase(),
      present: s?.present !== false
    })).filter((s) => s.name);
  },

  _getWorkspaceSnapshot() {
    const roster = this.classes[this.activeClassId]?.roster || [];
    return {
      roster: JSON.parse(JSON.stringify(roster)),
      mode: this.mode,
      teamCount: this.teamCount,
      memberCount: this.memberCount,
      count: this.mode === 'teams' ? this.teamCount : this.memberCount,
      genderMode: this.genderMode
    };
  },

  _applyWorkspaceData(data) {
    if (!data || typeof data !== 'object') return;
    const prevInit = this._tpInitializing;
    this._tpInitializing = true;
    try {
      const roster = this._normalizeRosterArray(data.roster, data.names);
      if (!this.classes[this.activeClassId]) {
        this.classes[this.activeClassId] = { id: this.activeClassId, name: 'Current List', roster: [] };
      }
      this.classes[this.activeClassId].roster = roster;
      if (data.mode === 'teams' || data.mode === 'members') {
        this.setMode(data.mode);
      }
      if (Number.isFinite(Number(data.teamCount))) {
        this.teamCount = Math.min(20, Math.max(2, Number(data.teamCount)));
      } else if (Number.isFinite(Number(data.count)) && this.mode === 'teams') {
        this.teamCount = Math.min(20, Math.max(2, Number(data.count)));
      }
      if (Number.isFinite(Number(data.memberCount))) {
        this.memberCount = Math.min(20, Math.max(2, Number(data.memberCount)));
      } else if (Number.isFinite(Number(data.count)) && this.mode === 'members') {
        this.memberCount = Math.min(20, Math.max(2, Number(data.count)));
      }
      if (['none', 'balance', 'separate'].includes(data.genderMode)) {
        this.setGenderMode(data.genderMode);
      } else {
        this.setGenderMode(this.genderMode);
      }
      this.renderRoster();
      this._clearResults();
      this.updateDisplay();

      // Sync Quick mode input & set title when a set/workspace is loaded
      const quickInput = document.getElementById('quick-input');
      if (quickInput) {
        const present = roster.filter((s) => s.present !== false);
        quickInput.value = present
          .map((s) => (s.gender && s.gender !== 'U' ? `${s.name} (${s.gender})` : s.name))
          .join('\n');
        this._updateQuickNameCount();
      }
      this.quickMode = this.mode;
      this.quickTeamCount = this.teamCount;
      this.quickMemberCount = this.memberCount;
      this.setQuickMode(this.quickMode);
      this.quickTeams = [];
      document.getElementById('quick-results')?.classList.add('hidden');
      document.getElementById('quick-empty-state')?.classList.remove('hidden');
      this._updateQuickSetTitle();
    } finally {
      this._tpInitializing = prevInit;
    }
  },

  _normalizeLegacyClassEntry(id, cls, fallbackTs = Date.now()) {
    if (!cls || typeof cls !== 'object') return null;
    const roster = this._normalizeRosterArray(cls.roster, cls.names);
    const cleanId = String(cls.id || id || (`class_${fallbackTs}`));
    const name = String(cls.name || cls.title || 'Class 1').trim() || 'Class 1';
    return {
      id: cleanId,
      name,
      title: name,
      roster,
      createdAt: cls.createdAt || fallbackTs,
      updated: cls.updated || cls.updatedAt || fallbackTs,
      updatedAt: cls.updatedAt || cls.updated || fallbackTs,
      lastUsed: cls.lastUsed || fallbackTs,
      usageCount: cls.usageCount || 0
    };
  },

  _classesMapFromSets(sets, workspace, currentId) {
    const map = {};
    (Array.isArray(sets) ? sets : []).forEach((s) => {
      const id = String(s.id);
      const roster = (currentId && String(currentId) === id && Array.isArray(workspace?.roster))
        ? workspace.roster
        : (Array.isArray(s.roster) ? s.roster : []);
      map[id] = { id, name: s.title || s.name || 'Class', roster: JSON.parse(JSON.stringify(roster)) };
    });
    if (Object.keys(map).length === 0) {
      map.class_1 = {
        id: 'class_1',
        name: 'Class 1',
        roster: JSON.parse(JSON.stringify(workspace?.roster || []))
      };
    }
    return map;
  },

  _mirrorLegacyState(sets, workspace, activeId) {
    try {
      const classes = this._classesMapFromSets(sets, workspace, activeId);
      const resolvedActive = activeId && classes[String(activeId)] ? String(activeId) : Object.keys(classes)[0];
      localStorage.setItem('kk_teampicker_state', JSON.stringify({
        classes,
        activeClassId: resolvedActive,
        updatedAt: Date.now()
      }));
    } catch (_) {}
  },

  _initSetsLibrary() {
    if (this._tpSetsLib || !window.KlassKitSets) return this._tpSetsLib;
    this._tpSetsLib = window.KlassKitSets.create({
      id: 'team-picker-sets',
      appId: 'team-picker',
      title: 'My Library',
      accentColor: 'blue',
      unitLabel: 'class list',
      unitLabelPlural: 'class lists',
      untitledLabel: 'Untitled Class List',
      unsavedSessionLabel: 'Unsaved class list',
      mountBar: '#sets-library-slot',
      enableCtrlS: true,
      storageKey: 'klasskit_team_picker_workspace_v1',
      libraryKey: 'klasskit_team_picker_sets_v1',
      cloudToolKey: 'team_picker_data',
      useToolSetsTable: true,
      hydrateCloudSet: (rec) => ({
        ...rec,
        roster: this._normalizeRosterArray(rec?.roster, rec?.names)
      }),
      getWorkspace: () => this._getWorkspaceSnapshot(),
      applyWorkspace: (data) => this._applyWorkspaceData(data),
      createBlankWorkspace: () => {
        const prevInit = this._tpInitializing;
        this._tpInitializing = true;
        if (this.classes[this.activeClassId]) {
          this.classes[this.activeClassId].roster = [];
        }
        const quickInput = document.getElementById('quick-input');
        if (quickInput) quickInput.value = '';
        this._updateQuickNameCount();
        this.quickTeams = [];
        document.getElementById('quick-results')?.classList.add('hidden');
        document.getElementById('quick-empty-state')?.classList.remove('hidden');
        this._updateQuickSetTitle();
        this.renderRoster();
        this._clearResults();
        this._tpInitializing = prevInit;
      },
      isWorkspacePristine: (ws) => !ws?.roster?.length,
      serializeSet: (payload) => ({
        roster: this._normalizeRosterArray(payload?.roster, payload?.names),
        mode: payload?.mode || this.mode,
        teamCount: payload?.teamCount || this.teamCount,
        memberCount: payload?.memberCount || this.memberCount,
        genderMode: payload?.genderMode || this.genderMode
      }),
      deserializeSet: (rec) => ({
        roster: this._normalizeRosterArray(rec?.roster, rec?.names),
        mode: rec?.mode,
        teamCount: rec?.teamCount,
        memberCount: rec?.memberCount,
        genderMode: rec?.genderMode
      }),
      getSetMeta: (rec) => `${(rec?.roster || []).length} students`,
      legacyImport: async ({ currentSets, currentWorkspace, deletedIds }) => {
        const importedSets = [];
        const existingIds = new Set((currentSets || []).map((s) => String(s.id)));
        let legacyWs = null;
        let legacyActiveId = null;

        try {
          const rawState = localStorage.getItem('kk_teampicker_state');
          if (rawState) {
            const parsed = JSON.parse(rawState);
            const ts = parsed?.updatedAt || Date.now();
            if (parsed?.classes && typeof parsed.classes === 'object') {
              for (const [k, cls] of Object.entries(parsed.classes)) {
                const norm = this._normalizeLegacyClassEntry(k, cls, ts);
                if (!norm) continue;
                if (deletedIds && deletedIds[String(norm.id)]) continue;
                if (!existingIds.has(String(norm.id))) {
                  importedSets.push(norm);
                  existingIds.add(String(norm.id));
                }
              }
              if (parsed.activeClassId) {
                legacyActiveId = String(parsed.activeClassId);
                const actCls = parsed.classes[legacyActiveId] || Object.values(parsed.classes)[0];
                if (actCls) {
                  legacyWs = {
                    roster: this._normalizeRosterArray(actCls.roster, actCls.names),
                    mode: this.mode,
                    teamCount: this.teamCount,
                    memberCount: this.memberCount,
                    genderMode: this.genderMode
                  };
                }
              }
            }
          }
        } catch (_) {}

        if (importedSets.length === 0 && !(currentSets && currentSets.length)) {
          const legacyNames = localStorage.getItem('kk_legacy_teampicker_names');
          if (legacyNames && legacyNames.trim()) {
            const roster = this._normalizeRosterArray(null, legacyNames);
            if (roster.length) {
              if (!deletedIds || !deletedIds.class_1) {
                importedSets.push({
                  id: 'class_1',
                  name: 'Class 1',
                  title: 'Class 1',
                  roster,
                  createdAt: Date.now(),
                  updated: Date.now(),
                  updatedAt: Date.now(),
                  lastUsed: Date.now(),
                  usageCount: 0
                });
                legacyActiveId = 'class_1';
              }
              legacyWs = { roster, mode: this.mode, teamCount: this.teamCount, memberCount: this.memberCount, genderMode: this.genderMode };
            }
          }
        }

        const out = {};
        if (importedSets.length) out.sets = importedSets;
        if (!currentWorkspace && legacyWs) out.workspace = legacyWs;
        if (legacyActiveId) out.activeId = legacyActiveId;
        return out;
      },
      buildCloudPayload: ({ workspace, sets, allSets, meta, deletedIds, useToolSetsTable }) => {
        this._mirrorLegacyState(allSets || sets, workspace, meta?.id);
        if (useToolSetsTable) {
          return {
            activeClassId: meta?.id || null,
            updatedAt: Date.now(),
            workspace,
            meta,
            deletedIds
          };
        }
        const classes = this._classesMapFromSets(sets, workspace, meta?.id);
        const activeClassId = meta?.id && classes[String(meta.id)] ? String(meta.id) : Object.keys(classes)[0];
        return {
          classes,
          activeClassId,
          updatedAt: Date.now(),
          workspace,
          sets,
          meta,
          deletedIds
        };
      },
      parseCloudPayload: (cloudRaw) => {
        if (!cloudRaw || typeof cloudRaw !== 'object') return {};
        const ts = cloudRaw.updatedAt || Date.now();
        let sets = [];
        if (Array.isArray(cloudRaw.sets)) {
          sets = cloudRaw.sets;
        } else if (cloudRaw.classes && typeof cloudRaw.classes === 'object') {
          for (const [k, cls] of Object.entries(cloudRaw.classes)) {
            const norm = this._normalizeLegacyClassEntry(k, cls, ts);
            if (norm) sets.push(norm);
          }
        } else if (typeof cloudRaw.names === 'string' && cloudRaw.names.trim()) {
          sets.push({
            id: 'class_1',
            name: 'Class 1',
            title: 'Class 1',
            roster: this._normalizeRosterArray(null, cloudRaw.names),
            createdAt: ts,
            updated: ts,
            updatedAt: ts,
            lastUsed: ts,
            usageCount: 0
          });
        }

        let workspace = cloudRaw.workspace || null;
        if (!workspace && cloudRaw.classes && typeof cloudRaw.classes === 'object') {
          const actCls = (cloudRaw.activeClassId && cloudRaw.classes[cloudRaw.activeClassId])
            || Object.values(cloudRaw.classes)[0];
          if (actCls) {
            workspace = {
              roster: this._normalizeRosterArray(actCls.roster, actCls.names),
              updatedAt: ts
            };
          }
        } else if (!workspace && typeof cloudRaw.names === 'string') {
          workspace = {
            roster: this._normalizeRosterArray(null, cloudRaw.names),
            updatedAt: ts
          };
        }
        return {
          workspace,
          sets,
          meta: cloudRaw.meta || null,
          deletedIds: cloudRaw.deletedIds || null
        };
      },
      onToast: (msg, type) => this.showToast(msg, type)
    });
    return this._tpSetsLib;
  },

  saveState() {
    if (!this._tpInitializing && this._tpSetsLib) {
      const sets = this._tpSetsLib.getSets();
      const ws = this._getWorkspaceSnapshot();
      this._mirrorLegacyState(sets, ws, this._tpSetsLib.getActiveId());
      this._tpSetsLib.markDirty();
    }
  },

  _uid() {
    return Math.random().toString(36).slice(2, 11);
  },

  /* ── Custom Mode Config ── */
  setMode(newMode) {
    this.mode = newMode;
    document.getElementById('btn-mode-teams')?.classList.toggle('is-active', newMode === 'teams');
    document.getElementById('btn-mode-members')?.classList.toggle('is-active', newMode === 'members');
    const label = document.getElementById('count-label');
    if (label) label.textContent = newMode === 'teams' ? 'Number of Teams' : 'Students Per Team';
    this.updateDisplay();
    this.saveState();
  },

  adjustValue(delta) {
    if (this.mode === 'teams') {
      this.teamCount = Math.min(20, Math.max(2, this.teamCount + delta));
    } else {
      this.memberCount = Math.min(20, Math.max(2, this.memberCount + delta));
    }
    this.updateDisplay();
    this.saveState();
  },

  updateDisplay() {
    const display = document.getElementById('count-display');
    if (display) display.textContent = String(this.mode === 'teams' ? this.teamCount : this.memberCount);
    this._updateCustomPreviewBadge();
  },

  _updateCustomPreviewBadge() {
    const badge = document.getElementById('custom-preview-badge');
    if (!badge) return;
    const cls = this.classes[this.activeClassId];
    const presentCount = (cls?.roster || []).filter((s) => s.present !== false).length;
    if (presentCount === 0) {
      badge.textContent = '0 present';
      return;
    }
    const teams = this.mode === 'teams'
      ? Math.min(this.teamCount, presentCount)
      : Math.max(1, Math.ceil(presentCount / this.memberCount));
    const avg = Math.round(presentCount / teams);
    badge.textContent = `${presentCount} → ${teams}×~${avg}`;
  },

  setGenderMode(mode) {
    this.genderMode = mode;
    document.getElementById('btn-gender-none')?.classList.toggle('is-active', mode === 'none');
    document.getElementById('btn-gender-balance')?.classList.toggle('is-active', mode === 'balance');
    document.getElementById('btn-gender-separate')?.classList.toggle('is-active', mode === 'separate');
    this.saveState();
  },

  toggleSound() {
    this.soundEnabled = !this.soundEnabled;
    try {
      localStorage.setItem('kk_teampicker_sound', String(this.soundEnabled));
    } catch (_) {}
    this._updateSoundButton();
    this.showToast(this.soundEnabled ? 'Sound On' : 'Sound Off', 'info');
  },

  _updateSoundButton() {
    const btn = document.getElementById('sound-toggle');
    if (!btn) return;
    btn.innerHTML = this.soundEnabled
      ? '<i data-lucide="volume-2" class="w-4 h-4"></i>'
      : '<i data-lucide="volume-x" class="w-4 h-4 text-ink-muted"></i>';
    this.refreshIcons();
  },

  toggleFocusView() {
    const controls = document.getElementById('controls');
    const roster = document.getElementById('roster-panel');
    const bothCollapsed = controls?.classList.contains('collapsed') && roster?.classList.contains('collapsed');
    if (bothCollapsed) {
      controls?.classList.remove('collapsed');
      roster?.classList.remove('collapsed');
    } else {
      controls?.classList.add('collapsed');
      roster?.classList.add('collapsed');
    }
  },

  /* ── Roster Management ── */
  _parseStudentText(text) {
    const names = [];
    String(text || '').split(/\r?\n/).forEach((rawLine) => {
      const t = rawLine.trim();
      if (!t || t.startsWith('//') || t.startsWith('#')) return;
      // Split on commas except ", M" or ", F" gender suffix
      t.split(/,(?!\s*[MFmf](?:\s*$|\s*,))/).forEach((part) => {
        const cleaned = part.trim()
          .replace(/^[-*•]\s+/, '')
          .replace(/^\d+[.)\]]\s+/, '')
          .trim();
        if (cleaned) names.push(this.parseGender(cleaned));
      });
    });
    return names;
  },

  addSingleStudent(event) {
    if (event) event.preventDefault();
    const input = document.getElementById('single-student-input');
    const raw = input?.value.trim() || '';
    if (!raw) return;
    const parsed = this.parseGender(raw);
    if (!parsed.name) return;

    const cls = this.classes[this.activeClassId];
    cls.roster.push({ id: this._uid(), name: parsed.name, gender: parsed.gender, present: true });
    input.value = '';
    this.saveState();
    this.renderRoster();
    this.showToast(`Added ${parsed.name}`, 'success');
  },

  importStudents() {
    const input = document.getElementById('bulk-input');
    const text = input?.value.trim() || '';
    if (!text) return;

    const parsed = this._parseStudentText(text);
    if (!parsed.length) return;

    const cls = this.classes[this.activeClassId];
    parsed.forEach((p) => {
      cls.roster.push({ id: this._uid(), name: p.name, gender: p.gender, present: true });
    });
    input.value = '';
    this.saveState();
    this.renderRoster();
    this.showToast(`Added ${parsed.length} student${parsed.length !== 1 ? 's' : ''}!`, 'success');
  },

  toggleGender(studentId) {
    const s = this._getStudent(studentId);
    if (!s) return;
    if (s.gender === 'U') s.gender = 'M';
    else if (s.gender === 'M') s.gender = 'F';
    else s.gender = 'U';
    this.saveState();
    this.renderRoster();
  },

  toggleAttendance(studentId) {
    const s = this._getStudent(studentId);
    if (!s) return;
    s.present = !s.present;
    this.saveState();
    this.renderRoster();
  },

  markAllPresent() {
    const cls = this.classes[this.activeClassId];
    if (!cls) return;
    cls.roster.forEach((s) => { s.present = true; });
    this.saveState();
    this.renderRoster();
    this.showToast('All students marked present!', 'success');
  },

  markAllAbsent() {
    const cls = this.classes[this.activeClassId];
    if (!cls) return;
    cls.roster.forEach((s) => { s.present = false; });
    this.saveState();
    this.renderRoster();
    this.showToast('All students marked absent.', 'info');
  },

  copyRoster(format = 'lines') {
    const cls = this.classes[this.activeClassId];
    if (!cls?.roster?.length) {
      this.showToast('Roster is empty.', 'error');
      return;
    }

    const present = cls.roster.filter((s) => s.present !== false);
    const absent = cls.roster.filter((s) => s.present === false);

    let text = '';
    if (format === 'csv') {
      text += 'Name,Gender,Status\n';
      cls.roster.forEach((s) => {
        const g = s.gender === 'U' ? '' : s.gender;
        const status = s.present !== false ? 'Present' : 'Absent';
        text += `"${s.name.replace(/"/g, '""')}",${g},${status}\n`;
      });
    } else {
      if (present.length) {
        text += `--- Present (${present.length}) ---\n`;
        text += present.map((s) => s.name).join('\n') + '\n';
      }
      if (absent.length) {
        text += `\n--- Absent (${absent.length}) ---\n`;
        text += absent.map((s) => s.name).join('\n') + '\n';
      }
    }

    navigator.clipboard.writeText(text.trim()).then(() => {
      const label = format === 'csv' ? 'CSV' : 'Line list';
      this.showToast(`${label} copied!`, 'success');
    }).catch(() => this.showToast('Copy failed.', 'error'));
  },

  removeStudent(studentId) {
    const cls = this.classes[this.activeClassId];
    cls.roster = cls.roster.filter((s) => s.id !== studentId);
    this.saveState();
    this.renderRoster();
  },

  _getStudent(id) {
    const cls = this.classes[this.activeClassId];
    return cls?.roster.find((s) => s.id === id);
  },

  renderRoster() {
    const list = document.getElementById('roster-list');
    const empty = document.getElementById('roster-empty');
    const count = document.getElementById('name-count');
    const badge = document.getElementById('attendance-badge');
    this._updateCustomPreviewBadge();
    if (!list) return;
    list.innerHTML = '';

    const cls = this.classes[this.activeClassId];
    if (!cls?.roster?.length) {
      empty?.classList.remove('hidden');
      if (count) count.textContent = '0';
      if (badge) {
        badge.textContent = '0 / 0';
        badge.className = 'text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full border border-line-muted bg-surface-muted text-ink-muted';
      }
      return;
    }

    empty?.classList.add('hidden');
    if (count) count.textContent = String(cls.roster.length);

    const presentCount = cls.roster.filter((s) => s.present !== false).length;
    const total = cls.roster.length;
    if (badge) {
      badge.textContent = `${presentCount} / ${total}`;
      if (presentCount === 0) {
        badge.className = 'text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full border border-pink bg-pink/15 text-pink-ink';
      } else if (presentCount < total) {
        badge.className = 'text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full border border-orange bg-orange/15 text-orange-ink';
      } else {
        badge.className = 'text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full border border-green bg-green/20 text-green-ink';
      }
    }

    cls.roster.forEach((student) => {
      const isPresent = student.present !== false;
      const li = document.createElement('li');
      li.className = `student-row flex items-center gap-2 px-2 py-1.5 group rounded-xl border border-line-muted bg-card hover:border-line transition-colors ${isPresent ? '' : 'is-absent'}`;

      const attClass = isPresent
        ? 'w-6 h-6 flex-none rounded-full bg-green text-on-green border border-line flex items-center justify-center cursor-pointer hover:scale-105 transition-transform'
        : 'w-6 h-6 flex-none rounded-full bg-surface-muted text-ink-muted border border-line-muted flex items-center justify-center cursor-pointer hover:border-line transition-colors';
      const attIcon = isPresent ? 'check' : 'x';

      let gClass = 'w-6 h-6 flex-none rounded-md bg-surface-muted text-ink-muted border border-line-muted text-[10px] font-black flex items-center justify-center cursor-pointer hover:border-line';
      let gLabel = '—';
      if (student.gender === 'M') {
        gClass = 'w-6 h-6 flex-none rounded-md bg-blue/15 text-blue-ink border border-blue/40 text-[10px] font-black flex items-center justify-center cursor-pointer';
        gLabel = 'M';
      } else if (student.gender === 'F') {
        gClass = 'w-6 h-6 flex-none rounded-md bg-pink/15 text-pink-ink border border-pink/40 text-[10px] font-black flex items-center justify-center cursor-pointer';
        gLabel = 'F';
      }

      li.innerHTML = `
        <button type="button" onclick="app.toggleAttendance('${student.id}')" class="${attClass}" title="${isPresent ? 'Mark Absent' : 'Mark Present'}" aria-label="Toggle Attendance">
          <i data-lucide="${attIcon}" class="w-3.5 h-3.5"></i>
        </button>
        <button type="button" onclick="app.toggleGender('${student.id}')" class="${gClass}" title="Toggle Gender (${gLabel})" aria-label="Toggle Gender">${gLabel}</button>
        <span class="student-name-text flex-grow font-bold text-xs text-ink truncate select-none">${escapeHtml(student.name)}</span>
        <button type="button" onclick="app.removeStudent('${student.id}')" class="p-1 text-ink-muted hover:text-pink-ink rounded-lg transition-opacity opacity-60 group-hover:opacity-100" title="Remove Student" aria-label="Remove Student">
          <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
        </button>
      `;
      list.appendChild(li);
    });
    this.refreshIcons();
  },

  /* ── Reset ── */
  async reset() {
    if (this.isGenerating) return;
    let confirmed = false;
    if (typeof window.showConfirmModal === 'function') {
      confirmed = await window.showConfirmModal({
        title: 'Start Fresh?',
        description: 'This will clear all students from the current roster and reset the teams.',
        confirmText: 'Clear Roster',
        cancelText: 'Cancel',
        icon: 'alert-triangle',
        iconColor: 'pink'
      });
    } else if (window.KlassKitModalToast?.confirm) {
      confirmed = await window.KlassKitModalToast.confirm('Start Fresh?', 'This will clear all students from the current roster and reset the teams.', {
        variant: 'danger',
        confirmText: 'Clear Roster',
        cancelText: 'Cancel'
      });
    }
    if (confirmed) this.executeReset();
  },

  executeReset() {
    const cls = this.classes[this.activeClassId];
    if (cls) cls.roster = [];
    this.saveState();
    this.renderRoster();
    this._clearResults();
    this.showToast('Roster cleared.', 'info');
  },

  _clearResults() {
    this.customTeams = [];
    this._swapSelection = null;
    const grid = document.getElementById('results-grid');
    if (grid) grid.innerHTML = '';
    document.getElementById('empty-state')?.classList.remove('hidden');
  },

  setControlsState(enabled) {
    ['btn-generate', 'btn-quick-generate', 'btn-quick-mix-again'].forEach((id) => {
      const btn = document.getElementById(id);
      if (btn) btn.disabled = !enabled;
    });
    const input = document.getElementById('bulk-input');
    if (input) input.disabled = !enabled;
  },

  /* ── Custom Generation ── */
  startGeneration() {
    if (this.isGenerating) return;
    const cls = this.classes[this.activeClassId];
    if (!cls?.roster?.length) {
      this.showToast('Add some students first!', 'error');
      return;
    }
    const presentNames = cls.roster.filter((s) => s.present !== false);
    if (presentNames.length === 0) {
      this.showToast('No students are marked present!', 'error');
      return;
    }

    if (this.mode === 'teams' && presentNames.length < this.teamCount) {
      this.showToast(`Need at least ${this.teamCount} present students for ${this.teamCount} teams.`, 'error');
      return;
    }
    if (this.mode === 'members' && presentNames.length < this.memberCount) {
      this.showToast(`Need at least ${this.memberCount} present students for teams of ${this.memberCount}.`, 'error');
      return;
    }

    this.isGenerating = true;
    this._swapSelection = null;
    this.setControlsState(false);

    const distribution = [];
    const males = this._shuffle(presentNames.filter((n) => n.gender === 'M'));
    const females = this._shuffle(presentNames.filter((n) => n.gender === 'F'));
    const unspec = this._shuffle(presentNames.filter((n) => n.gender === 'U'));

    if (this.genderMode === 'balance') {
      const tokens = [...females, ...males, ...unspec];
      this.calculatedTeamCount = this.mode === 'teams'
        ? this.teamCount
        : Math.ceil(presentNames.length / this.memberCount);
      tokens.forEach((item, i) => distribution.push({ ...item, isCaptain: false, teamIndex: i % this.calculatedTeamCount }));
    } else if (this.genderMode === 'separate') {
      if (this.mode === 'teams') {
        const total = presentNames.length;
        const fT = females.length > 0 ? Math.max(1, Math.round((females.length / total) * this.teamCount)) : 0;
        const mT = males.length > 0 ? Math.max(1, Math.round((males.length / total) * this.teamCount)) : 0;
        let off = 0;
        females.forEach((item, i) => distribution.push({ ...item, isCaptain: false, teamIndex: off + (i % fT) }));
        off += fT;
        males.forEach((item, i) => distribution.push({ ...item, isCaptain: false, teamIndex: off + (i % mT) }));
        off += mT;
        unspec.forEach((item) => distribution.push({ ...item, isCaptain: false, teamIndex: off }));
        if (unspec.length > 0) off++;
        this.calculatedTeamCount = Math.max(1, off);
      } else {
        let off = 0;
        let cnt = 0;
        const push = (item) => {
          if (cnt >= this.memberCount) {
            off++;
            cnt = 0;
          }
          distribution.push({ ...item, isCaptain: false, teamIndex: off });
          cnt++;
        };
        females.forEach(push);
        if (cnt > 0) { off++; cnt = 0; }
        males.forEach(push);
        if (cnt > 0) { off++; cnt = 0; }
        unspec.forEach(push);
        if (cnt > 0) off++;
        this.calculatedTeamCount = Math.max(1, off);
      }
    } else {
      const shuffled = this._shuffle(presentNames);
      this.calculatedTeamCount = this.mode === 'teams'
        ? this.teamCount
        : Math.ceil(presentNames.length / this.memberCount);
      shuffled.forEach((item, i) => {
        const teamIndex = this.mode === 'teams'
          ? i % this.calculatedTeamCount
          : Math.floor(i / this.memberCount);
        distribution.push({ ...item, isCaptain: false, teamIndex });
      });
    }

    // Build customTeams structure
    this.customTeams = Array.from({ length: this.calculatedTeamCount }, () => []);
    distribution.forEach((item) => {
      if (this.customTeams[item.teamIndex]) {
        this.customTeams[item.teamIndex].push(item);
      }
    });

    document.getElementById('empty-state')?.classList.add('hidden');
    const grid = document.getElementById('results-grid');
    if (grid) grid.innerHTML = '';
    document.getElementById('sorting-state')?.classList.remove('hidden');
    this._playShuffleSequence();

    setTimeout(() => {
      document.getElementById('sorting-state')?.classList.add('hidden');
      this._animateDealing({
        scope: 'custom',
        teamCount: this.calculatedTeamCount,
        distribution,
        showGenderBadge: this.genderMode !== 'none'
      });
    }, 1400);
  },

  _playShuffleSequence() {
    this.playSound('shuffle');
    setTimeout(() => { if (this.isGenerating) this.playSound('shuffle'); }, 350);
    setTimeout(() => { if (this.isGenerating) this.playSound('shuffle'); }, 700);
    setTimeout(() => { if (this.isGenerating) this.playSound('shuffle'); }, 1050);
  },

  _animateDealing({ scope, teamCount, distribution, showGenderBadge }) {
    this.createTeamBuckets(scope, teamCount, showGenderBadge);
    let idx = 0;
    const total = distribution.length;
    const stepMs = total > 24 ? 115 : 190;

    const dealNext = () => {
      if (idx >= total) {
        this.finishGeneration(scope);
        return;
      }
      const item = distribution[idx];
      const listId = scope === 'custom' ? `list-${item.teamIndex}` : `quick-list-${item.teamIndex}`;
      const countId = scope === 'custom' ? `count-${item.teamIndex}` : `quick-count-${item.teamIndex}`;
      const list = document.getElementById(listId);
      const cntBadge = document.getElementById(countId);
      if (!list) {
        idx++;
        dealNext();
        return;
      }
      const memberIdx = list.children.length;
      const chip = this._buildStudentChip({
        scope,
        teamIdx: item.teamIndex,
        memberIdx,
        member: item,
        showGenderBadge
      });
      list.appendChild(chip);
      this.refreshIcons();
      if (cntBadge) cntBadge.textContent = String(list.children.length);
      this.playSound('deal', idx / Math.max(1, total));
      idx++;
      setTimeout(dealNext, stepMs);
    };
    setTimeout(dealNext, 260);
  },

  createTeamBuckets(scope = 'custom', teamCount = this.calculatedTeamCount, showGenderBadge = this.genderMode !== 'none') {
    const containerId = scope === 'custom' ? 'results-grid' : 'quick-results-grid';
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';
    for (let i = 0; i < teamCount; i++) {
      const card = this._buildTeamCard({
        scope,
        teamIdx: i,
        members: [],
        showGenderBadge,
        emptyBucket: true
      });
      card.style.animationDelay = `${i * 0.05}s`;
      container.appendChild(card);
    }
    this.refreshIcons();
  },

  finishGeneration() {
    this.isGenerating = false;
    this.setControlsState(true);
    this.playSound('success');
    this.showToast('Teams created! Click any two names to swap.', 'success');
  },

  /* ── Shared Team Card & Chip Builders (Quick + Custom) ── */
  _getTeamTitle(teamIdx) {
    return this.teamNames[teamIdx] || `Team ${teamIdx + 1}`;
  },

  _buildTeamCard({ scope, teamIdx, members, showGenderBadge, emptyBucket = false }) {
    const palette = TEAM_PALETTE[teamIdx % TEAM_PALETTE.length];
    const card = document.createElement('div');
    card.className = 'card-enter tp-team-card';

    const title = this._getTeamTitle(teamIdx);
    const listId = scope === 'custom' ? `list-${teamIdx}` : `quick-list-${teamIdx}`;
    const countId = scope === 'custom' ? `count-${teamIdx}` : `quick-count-${teamIdx}`;

    card.innerHTML = `
      <div class="tp-team-header px-4 py-2.5 flex justify-between items-center shrink-0" style="background-color: rgb(var(${palette.rgbVar}) / 0.14)">
        <button type="button" onclick="app.renameTeam('${scope}', ${teamIdx})" class="font-heading font-bold text-base tracking-wide ${palette.inkClass} hover:underline flex items-center gap-1.5 text-left min-w-0 truncate" title="Click to rename team">
          <span class="truncate">${escapeHtml(title)}</span>
          <i data-lucide="pencil" class="w-3 h-3 opacity-50 shrink-0"></i>
        </button>
        <span id="${countId}" class="text-xs font-mono font-black bg-card text-ink px-2.5 py-0.5 rounded-full border border-line shrink-0">${emptyBucket ? 0 : members.length}</span>
      </div>
      <div class="p-3 flex-1">
        <ul id="${listId}" class="space-y-1.5 min-h-[36px]"></ul>
      </div>
    `;

    if (!emptyBucket) {
      const ul = card.querySelector(`#${listId}`);
      members.forEach((member, memberIdx) => {
        ul.appendChild(this._buildStudentChip({
          scope,
          teamIdx,
          memberIdx,
          member,
          showGenderBadge
        }));
      });
    }

    return card;
  },

  _buildStudentChip({ scope, teamIdx, memberIdx, member, showGenderBadge }) {
    const li = document.createElement('li');
    const isSelected = this._swapSelection
      && this._swapSelection.scope === scope
      && this._swapSelection.teamIdx === teamIdx
      && this._swapSelection.memberIdx === memberIdx;

    li.className = `name-enter tp-student-chip flex items-center justify-between gap-2 px-2.5 py-1.5 ${isSelected ? 'is-selected' : ''} ${member.isCaptain ? 'is-captain' : ''}`;
    li.setAttribute('onclick', `app.handleChipClick('${scope}', ${teamIdx}, ${memberIdx})`);
    li.title = 'Click to swap with another student';

    let gBadge = '';
    if (showGenderBadge && member.gender && member.gender !== 'U') {
      const cls = member.gender === 'F' ? 'bg-pink/15 text-pink-ink border-pink/40' : 'bg-blue/15 text-blue-ink border-blue/40';
      gBadge = `<span class="text-[10px] font-mono font-black ${cls} px-1.5 py-0.5 rounded border shrink-0 uppercase">${escapeHtml(member.gender)}</span>`;
    }

    const iconHtml = member.isCaptain
      ? '<div class="w-6 h-6 rounded-lg bg-green text-on-green border border-line flex items-center justify-center shrink-0" title="Team Captain"><i data-lucide="crown" class="w-3.5 h-3.5"></i></div>'
      : '<div class="w-6 h-6 rounded-lg bg-card border border-line-muted flex items-center justify-center shrink-0"><i data-lucide="user" class="w-3 h-3 text-ink-muted"></i></div>';

    li.innerHTML = `
      <div class="flex items-center gap-2 min-w-0">
        ${iconHtml}
        <span class="truncate font-bold text-sm text-ink student-name">${escapeHtml(member.name)}</span>
      </div>
      <div class="flex items-center gap-1 shrink-0">
        ${member.isCaptain ? '<span class="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-green/20 text-green-ink border border-green">Cap</span>' : ''}
        ${gBadge}
      </div>
    `;
    return li;
  },

  /* ── Interactive Team Tweaks: Swap, Rename, Captains ── */
  handleChipClick(scope, teamIdx, memberIdx) {
    if (this.isGenerating) return;
    const teams = scope === 'quick' ? this.quickTeams : this.customTeams;
    if (!teams[teamIdx] || !teams[teamIdx][memberIdx]) return;

    if (!this._swapSelection || this._swapSelection.scope !== scope) {
      this._swapSelection = { scope, teamIdx, memberIdx };
      this._rerenderResults(scope);
      return;
    }

    const prev = this._swapSelection;
    if (prev.teamIdx === teamIdx && prev.memberIdx === memberIdx) {
      this._swapSelection = null;
      this._rerenderResults(scope);
      return;
    }

    const temp = teams[prev.teamIdx][prev.memberIdx];
    teams[prev.teamIdx][prev.memberIdx] = teams[teamIdx][memberIdx];
    teams[teamIdx][memberIdx] = temp;

    this._swapSelection = null;
    this._rerenderResults(scope);
    this.playSound('deal', 0.5);
  },

  async renameTeam(scope, teamIdx) {
    const current = this._getTeamTitle(teamIdx);
    if (typeof window.showInputModal === 'function') {
      window.showInputModal({
        title: 'Rename Team',
        description: `Choose a new name for ${current}`,
        placeholder: 'e.g., Blue Sharks, Table 1',
        defaultValue: current,
        confirmText: 'Save Name',
        icon: 'pencil',
        iconColor: 'blue',
        onConfirm: (val) => {
          const clean = String(val || '').trim();
          if (clean) {
            this.teamNames[teamIdx] = clean;
          } else {
            delete this.teamNames[teamIdx];
          }
          this._rerenderResults(scope);
        }
      });
    }
  },

  pickCaptains(scope) {
    const teams = scope === 'quick' ? this.quickTeams : this.customTeams;
    if (!teams.length) {
      this.showToast('Mix teams first before picking captains!', 'error');
      return;
    }
    teams.forEach((members) => {
      if (!members.length) return;
      members.forEach((m) => { m.isCaptain = false; });
      const chosen = Math.floor(Math.random() * members.length);
      members[chosen].isCaptain = true;
    });
    this._rerenderResults(scope);
    this.playSound('success');
    this.showToast('Team captains picked!', 'success');
  },

  _rerenderActiveResults() {
    this._rerenderResults(this.appMode === 'quick' ? 'quick' : 'custom');
  },

  _rerenderResults(scope) {
    if (scope === 'quick') {
      this.renderQuickResults();
      return;
    }
    const container = document.getElementById('results-grid');
    if (!container) return;
    container.innerHTML = '';
    this.customTeams.forEach((members, i) => {
      const card = this._buildTeamCard({
        scope: 'custom',
        teamIdx: i,
        members,
        showGenderBadge: this.genderMode !== 'none'
      });
      container.appendChild(card);
    });
    this.refreshIcons();
  },

  copyToClipboard() {
    if (!this.customTeams.length) {
      this.showToast('Mix teams first!', 'error');
      return;
    }
    const text = this.customTeams
      .map((members, i) => `${this._getTeamTitle(i)}: ${members.map((m) => (m.isCaptain ? `${m.name} (Captain)` : m.name)).join(', ')}`)
      .join('\n');

    navigator.clipboard.writeText(text).then(() => {
      this.showToast('Teams copied to clipboard!', 'success');
    }).catch(() => this.showToast('Copy failed.', 'error'));
  },

  /* ── Help, Toast, Audio, Confetti ── */
  openHelp() {
    document.getElementById('help-modal')?.classList.remove('hidden');
    this.refreshIcons();
  },

  closeHelp() {
    document.getElementById('help-modal')?.classList.add('hidden');
  },

  showToast(message, type = 'info') {
    if (window.KlassKitModalToast?.toast) {
      window.KlassKitModalToast.toast(message, type);
      return;
    }
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    const tone = type === 'error' ? 'bg-pink text-on-pink' : type === 'success' ? 'bg-green text-on-green' : 'bg-card text-ink';
    toast.className = `${tone} px-5 py-3 rounded-2xl shadow-hard border-2 border-line font-heading font-bold text-sm`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 2600);
  },

  async playSound(type, progress = 0) {
    if (!this.soundEnabled || !this.synth || !this.polySynth) return;
    try {
      await Tone.start();
      if (type === 'deal') this.synth.triggerAttackRelease(220 + progress * 280, '32n');
      else if (type === 'success') this.polySynth.triggerAttackRelease(['C4', 'E4', 'G4', 'C5'], '4n');
      else if (type === 'shuffle') this.synth.triggerAttackRelease('G2', '16n');
    } catch (_) {}
  },

  _shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  },

  parseGender(line) {
    const m = String(line || '').match(/(.*?)(?:(?:\(|,\s*)([MFmf])\)?)$/);
    if (m) return { name: m[1].trim(), gender: m[2].toUpperCase() };
    return { name: String(line || '').trim(), gender: 'U' };
  },

  refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }
};

window.app = app;
window.togglePanel = togglePanel;
window.toggleTheme = toggleTheme;

document.addEventListener('DOMContentLoaded', async () => {
  await requireAuth();
  app.init();
});
