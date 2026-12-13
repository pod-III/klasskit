/**
 * MY CLASS — Student & Progress Manager
 * ------------------------------------
 * Core logic for tracking students, sessions, and class reflections.
 */

const MyClassUtils = {
  esc(v) {
    return window.MySpaceShell
      ? window.MySpaceShell.escapeHtml(v)
      : String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  },
  escAttr(v) {
    return this.esc(v);
  },
  parseDate(v) {
    if (window.MySpaceShell) return window.MySpaceShell.parseLocalDate(v);
    if (!v) return null;
    if (v instanceof Date) return new Date(v.getFullYear(), v.getMonth(), v.getDate());
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v).trim());
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
  },
  getDay(d = new Date()) {
    if (window.MySpaceShell) return window.MySpaceShell.getDayStr(d);
    const dt = d instanceof Date ? d : this.parseDate(d) || new Date();
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const day = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  },
  parseDateTime(dateStr, timeStr) {
    const base = this.parseDate(dateStr);
    if (!base) return null;
    if (timeStr && /^\d{1,2}:\d{2}/.test(timeStr)) {
      const [hh, mm] = timeStr.split(':').map(Number);
      base.setHours(Number.isFinite(hh) ? hh : 0, Number.isFinite(mm) ? mm : 0, 0, 0);
    } else {
      base.setHours(0, 0, 0, 0);
    }
    return base;
  },
  safeColor(color) {
    return /^#[0-9a-fA-F]{3,8}$/.test(color || '') ? color : 'var(--color-blue)';
  }
};

const STAT_TONE_CLASSES = {
  blue: 'bg-blue/15 text-blue-ink border-blue/30',
  orange: 'bg-orange/15 text-orange-ink border-orange/30',
  pink: 'bg-pink/15 text-pink-ink border-pink/30',
  green: 'bg-green/15 text-green-ink border-green/30',
};

const ClassManager = {
  activeClass: null,
  classes: [], // List of classes from schedule
  data: {
    classes: {} // Per-class storage { "Class Name": { students: [], reflections: [] } }
  },

  async init() {
    if (window.MySpaceShell) {
      window.MySpaceShell.init({
        appId: 'my-class',
        title: 'My Class',
        subtitle: 'Student & Progress Manager',
        icon: 'users',
        accent: 'green',
        themeKey: 'theme_my-class',
        cloudSettingsSection: 'class',
      });
    }

    if (typeof requirePro === 'function') await requirePro();

    // 1. Fetch Cloud Data if applicable
    if (window.Sync && !isSandbox()) {
      const user = await getUser();
      if (user) {
        console.info('[MyClass] Fetching cloud data...');
        await Sync.loadFromCloud(user.id);
      }
    }

    // 2. Load Data from Local (which now has cloud data if sync worked)
    await this.loadData();

    // 3. Fetch Classes from Schedule
    this.fetchClassesFromSchedule();

    // 4. Setup UI
    this.renderClassSelectors();
    this.setupSelectorSync();

    // 5. Initial state
    const lastClass = localStorage.getItem('kk_myclass_last_selected');
    if (lastClass && this.classes.some(c => c.name === lastClass)) {
      this.selectClass(lastClass);
    } else {
      this.updateUI();
    }

    // 6. Icons
    if (window.lucide) lucide.createIcons();

    // 7. Sync Badge
    this.updateSyncBadge();

    // 8. Keyboard Listeners
    this.setupKeyboardShortcuts();

    // 9. Global Listeners
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') ModalManager.closeAll();
    });

    // 10. Sync Listener
    window._syncRerender = () => {
      console.log('[MyClass] Sync re-render triggered');
      this.loadData().then(() => {
        this.fetchClassesFromSchedule();
        this.renderClassSelectors();
        this.updateUI();
      });
    };

    // 11. Exit Listener (Flush Save)
    window.addEventListener('beforeunload', () => {
      if (this._saveTimeout) {
        clearTimeout(this._saveTimeout);
        localStorage.setItem('prog_my-class', JSON.stringify(this.data));
      }
    });

    // 12. Rich Text Init
    ReflectionManager.init();
  },

  setupKeyboardShortcuts() {
    const studentInputs = ['studentNameInput', 'studentNickInput'];
    studentInputs.forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') StudentManager.save();
        });
      }
    });

    const skillInput = document.getElementById('skillNameInput');
    if (skillInput) {
      skillInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') SkillsManager.saveSkill();
      });
    }
  },

  async loadData() {
    const local = localStorage.getItem('prog_my-class');
    if (local) {
      try {
        this.data = JSON.parse(local);
        // Migration: Scale scores from 10 to 100
        if (!this.data.version || this.data.version < 2) {
          this.migrateTo100Scale();
          this.data.version = 2;
          this.saveData();
        }
      } catch (e) {
        console.error('[MyClass] Failed to parse local data', e);
      }
    }

    if (!this.data || !this.data.classes) {
      this.data = { classes: {} };
    }
  },

  _saveTimeout: null,

  async saveData() {
    if (window.Sync) Sync.setSyncBadge('syncing');

    if (this._saveTimeout) clearTimeout(this._saveTimeout);

    this._saveTimeout = setTimeout(async () => {
      try {
        localStorage.setItem('prog_my-class', JSON.stringify(this.data));

        if (window.Sync && !isSandbox()) {
          const user = await getUser();
          if (user) {
            console.info('[MyClass] Triggering debounced cloud sync...');
            await Sync.syncToCloud(user.id);
          }
        }
      } catch (e) {
        console.error('[MyClass] Save failed', e);
      } finally {
        this.updateSyncBadge();
        this._saveTimeout = null;
      }
    }, 1500);
  },

  migrateTo100Scale() {
    console.info('[MyClass] Migrating data to 100-point scale...');
    for (const className in this.data.classes) {
      const cls = this.data.classes[className];
      if (cls.students) {
        cls.students.forEach(s => {
          if (s.puScores) {
            for (const k in s.puScores) {
              const val = s.puScores[k];
              if (val !== '' && !isNaN(val) && val <= 10) {
                s.puScores[k] = val * 10;
              }
            }
          }
        });
      }
      if (cls.studentSkills) {
        for (const studentId in cls.studentSkills) {
          const skills = cls.studentSkills[studentId];
          for (const skillId in skills) {
            if (skills[skillId] <= 10) {
              skills[skillId] = skills[skillId] * 10;
            }
          }
        }
      }
      if (cls.skillSnapshots) {
        for (const studentId in cls.skillSnapshots) {
          cls.skillSnapshots[studentId].forEach(snap => {
            if (snap.levels) {
              for (const skillId in snap.levels) {
                if (snap.levels[skillId] <= 10) {
                  snap.levels[skillId] = snap.levels[skillId] * 10;
                }
              }
            }
          });
        }
      }
    }
  },

  fetchClassesFromSchedule() {
    const mastersRaw = localStorage.getItem('schedule_events');
    const promotedRaw = localStorage.getItem('schedule_promoted_instances');
    const redDays = JSON.parse(localStorage.getItem('schedule_red_days') || '[]');
    if (!mastersRaw) {
      this.classes = [];
      return;
    }

    try {
      const masters = JSON.parse(mastersRaw);
      const promoted = promotedRaw ? JSON.parse(promotedRaw) : [];
      const classMap = {};

      masters.forEach(evt => {
        if (evt.typeId === 'class' && evt.name) {
          if (!classMap[evt.name]) {
            classMap[evt.name] = {
              name: evt.name,
              color: MyClassUtils.safeColor(evt.color),
              events: []
            };
          }

          const targetClass = classMap[evt.name];
          targetClass.events.push(evt);

          if (evt.recurrence && evt.recurrence !== 'none' && window.Sync) {
            const rangeStart = MyClassUtils.parseDate(evt.date);
            if (rangeStart) {
              const rangeEnd = new Date(rangeStart);
              rangeEnd.setMonth(rangeEnd.getMonth() + 6);
              const clones = Sync.generateRecurrences(evt, rangeStart, rangeEnd);
              targetClass.events.push(...clones);
            }
          }
        }
      });

      Object.values(classMap).forEach(cls => {
        promoted.forEach(p => {
          if (p.name === cls.name && p.typeId === 'class') {
            const idx = cls.events.findIndex(e => e.id === p.id);
            if (idx !== -1) {
              cls.events[idx] = p;
            } else if (p.isRecurrence) {
              cls.events.push(p);
            }
          }
        });

        const uniqueEvents = {};
        cls.events.forEach(e => {
          const key = `${e.date}_${e.startTime}`;
          if (!uniqueEvents[key] || (!uniqueEvents[key]._modified && e._modified) || !uniqueEvents[key].isRecurrence) {
            uniqueEvents[key] = e;
          }
        });

        cls.events = Object.values(uniqueEvents)
          .filter(e => !(e.isRecurrence && redDays.includes(e.date)))
          .sort((a, b) => a.date.localeCompare(b.date) || (a.startTime || '').localeCompare(b.startTime || ''));
      });

      this.classes = Object.values(classMap);
    } catch (e) {
      console.error('[MyClass] Failed to fetch classes from schedule', e);
    }
  },

  renderClassSelectors() {
    const selectors = [
      document.getElementById('classSelector'),
      document.getElementById('classSelectorMobile')
    ];

    selectors.forEach(sel => {
      if (!sel) return;
      sel.innerHTML = '<option value="">Select a class...</option>' +
        this.classes.map(c =>
          `<option value="${MyClassUtils.escAttr(c.name)}" ${this.activeClass === c.name ? 'selected' : ''}>${MyClassUtils.esc(c.name)}</option>`
        ).join('');
    });
  },

  setupSelectorSync() {
    const desktop = document.getElementById('classSelector');
    const mobile = document.getElementById('classSelectorMobile');

    if (desktop && mobile) {
      desktop.addEventListener('change', (e) => {
        mobile.value = e.target.value;
        this.selectClass(e.target.value);
      });
      mobile.addEventListener('change', (e) => {
        desktop.value = e.target.value;
        this.selectClass(e.target.value);
      });
    }
  },

  selectClass(className) {
    if (!className) {
      this.activeClass = null;
      localStorage.removeItem('kk_myclass_last_selected');
    } else {
      this.activeClass = className;
      localStorage.setItem('kk_myclass_last_selected', className);

      if (!this.data.classes[className]) {
        this.data.classes[className] = {
          students: [],
          reflections: [],
          attendance: {},
          skills: [],
          studentSkills: {}
        };
      }
      const cd = this.data.classes[className];
      if (!cd.attendance) cd.attendance = {};
      if (!cd.skills) cd.skills = [];
      if (!cd.studentSkills) cd.studentSkills = {};
      if (!cd.skillSnapshots) cd.skillSnapshots = {};
    }

    this.renderClassSelectors();
    this.updateUI();
    if (window.lucide) lucide.createIcons();

    this.saveData();
  },

  updateUI() {
    const noClass = document.getElementById('noClassState');
    const workspace = document.getElementById('classWorkspace');
    const backBtn = document.getElementById('backToGridBtn');

    if (!this.activeClass) {
      noClass.classList.remove('hidden');
      workspace.classList.add('hidden');
      if (backBtn) backBtn.classList.add('hidden');
      this.renderClassCards();
      return;
    }

    noClass.classList.add('hidden');
    workspace.classList.remove('hidden');
    if (backBtn) backBtn.classList.remove('hidden');

    const classInfo = this.classes.find(c => c.name === this.activeClass);
    document.getElementById('classNameDisplay').textContent = this.activeClass;
    document.getElementById('classAvatar').textContent = this.activeClass.charAt(0);
    document.getElementById('classHeaderColor').style.backgroundColor = MyClassUtils.safeColor(classInfo?.color);

    const classData = this.data.classes[this.activeClass] || { students: [], reflections: [] };
    document.getElementById('studentCountBadge').textContent = `${classData.students.length} Students`;
    document.getElementById('reflectionCountBadge').textContent = `${classData.reflections.length} Reflections`;

    this.updateNextSession();

    TabManager.syncVisibility();
    TabManager.render();
  },

  renderClassCards() {
    const grid = document.getElementById('classGridLanding');
    const empty = document.getElementById('noScheduleState');
    if (!grid || !empty) return;

    if (!grid.dataset.bound) {
      grid.dataset.bound = '1';
      grid.addEventListener('click', (e) => {
        const card = e.target.closest('[data-select-class]');
        if (card) {
          this.selectClass(card.getAttribute('data-select-class'));
        }
      });
      grid.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const card = e.target.closest('[data-select-class]');
        if (card) {
          e.preventDefault();
          this.selectClass(card.getAttribute('data-select-class'));
        }
      });
    }

    if (this.classes.length === 0) {
      grid.classList.add('hidden');
      empty.classList.remove('hidden');
      this.renderLandingStats();
      return;
    }

    empty.classList.add('hidden');
    grid.classList.remove('hidden');

    this.renderLandingStats();

    const now = new Date();
    const todayStr = MyClassUtils.getDay(now);

    const classesWithNext = this.classes.map(c => {
      let nextEvent = null;
      let minDiff = Infinity;
      let isToday = false;

      c.events.forEach(e => {
        const evtDate = MyClassUtils.parseDateTime(e.date, e.startTime);
        if (!evtDate) return;
        const diff = evtDate.getTime() - now.getTime();
        if (diff >= 0 && diff < minDiff) {
          minDiff = diff;
          nextEvent = e;
          isToday = e.date === todayStr;
        }
      });

      if (!nextEvent) {
        c.events.forEach(e => {
          const evtDate = MyClassUtils.parseDateTime(e.date, e.startTime);
          if (!evtDate) return;
          const diff = now.getTime() - evtDate.getTime();
          if (diff >= 0 && diff < minDiff) {
            minDiff = diff;
            nextEvent = e;
          }
        });
      }

      return { ...c, nextEvent, isToday, minDiff };
    });

    classesWithNext.sort((a, b) => {
      const aTime = a.nextEvent ? MyClassUtils.parseDateTime(a.nextEvent.date, a.nextEvent.startTime)?.getTime() || 0 : 0;
      const bTime = b.nextEvent ? MyClassUtils.parseDateTime(b.nextEvent.date, b.nextEvent.startTime)?.getTime() || 0 : 0;
      const aUpcoming = aTime >= now.getTime();
      const bUpcoming = bTime >= now.getTime();
      if (aUpcoming && !bUpcoming) return -1;
      if (!aUpcoming && bUpcoming) return 1;
      return a.minDiff - b.minDiff;
    });

    const closestClass = classesWithNext.find(c => {
      if (!c.nextEvent) return false;
      const dt = MyClassUtils.parseDateTime(c.nextEvent.date, c.nextEvent.startTime);
      return dt ? dt.getTime() >= now.getTime() : false;
    });

    grid.innerHTML = classesWithNext.map(c => {
      const classData = this.data.classes[c.name] || { students: [], reflections: [] };
      const studentCount = classData.students?.length || 0;
      const reflectionCount = classData.reflections?.length || 0;
      const isClosest = closestClass && c.name === closestClass.name;

      let sessionLabel = 'No upcoming sessions';
      if (c.nextEvent) {
        const d = MyClassUtils.parseDate(c.nextEvent.date);
        const fmt = d ? d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : c.nextEvent.date;
        if (c.isToday || c.nextEvent.date === todayStr) {
          sessionLabel = `Today @ ${c.nextEvent.startTime || ''}`.trim();
        } else {
          sessionLabel = `${fmt} @ ${c.nextEvent.startTime || ''}`.trim();
        }
      }

      const safeName = MyClassUtils.esc(c.name);
      const safeAttr = MyClassUtils.escAttr(c.name);
      const safeInitial = MyClassUtils.esc(c.name.charAt(0));
      const safeColor = MyClassUtils.safeColor(c.color);

      return `
        <div role="button" tabindex="0" data-select-class="${safeAttr}" class="group ms-panel p-6 hover:-translate-y-1 transition-all duration-200 cursor-pointer relative overflow-hidden ${isClosest ? 'ring-2 ring-green/50' : ''}">
          ${isClosest ? `
            <div class="absolute top-3 right-3 flex items-center gap-1.5 px-2.5 py-1 bg-green text-on-green border border-line text-[9px] font-black uppercase tracking-widest rounded-full shadow-neo-sm animate-pulse">
              <i data-lucide="zap" class="w-3 h-3"></i> Next Up
            </div>
          ` : ''}
          <div class="flex items-start justify-between mb-4">
            <div class="w-12 h-12 rounded-xl bg-surface-muted border-2 border-line shadow-neo-sm relative overflow-hidden flex items-center justify-center group-hover:scale-105 transition-transform">
              <span class="absolute top-0 inset-x-0 h-2 border-b border-line" style="background: ${safeColor}"></span>
              <span class="font-heading font-bold text-xl text-ink uppercase pt-1">${safeInitial}</span>
            </div>
            <div class="text-right">
              <span class="text-[9px] font-black text-ink-muted uppercase tracking-widest">Enrolled</span>
              <div class="font-mono text-lg font-bold text-ink leading-none">${studentCount}</div>
            </div>
          </div>

          <h3 class="font-heading font-bold text-xl text-ink uppercase tracking-tight mb-1 truncate">${safeName}</h3>
          <p class="text-[11px] font-bold ${isClosest ? 'text-green-ink' : 'text-ink-muted'} mb-4 flex items-center gap-1">
            <i data-lucide="calendar" class="w-3 h-3"></i> ${MyClassUtils.esc(sessionLabel)}
          </p>

          <div class="flex items-center justify-between pt-4 border-t-2 border-line-muted">
            <div class="flex items-center gap-3">
              <div class="flex items-center gap-1.5">
                <i data-lucide="message-square" class="w-3.5 h-3.5 text-orange-ink"></i>
                <span class="font-mono text-[11px] font-bold text-ink-muted">${reflectionCount}</span>
              </div>
              <div class="flex items-center gap-1.5">
                <i data-lucide="clipboard-check" class="w-3.5 h-3.5 text-green-ink"></i>
                <span class="font-mono text-[11px] font-bold text-ink-muted">${Object.keys(classData.attendance || {}).length}</span>
              </div>
            </div>
            <span class="text-[10px] font-black uppercase text-blue-ink group-hover:translate-x-1 transition-transform">View Class →</span>
          </div>
        </div>
      `;
    }).join('');

    if (window.lucide) lucide.createIcons({ root: grid });
  },

  renderLandingStats() {
    const statsGrid = document.getElementById('landingStatsGrid');
    const hofList = document.getElementById('hallOfFameList');
    const todayBanner = document.getElementById('todayScheduleBanner');
    const todayList = document.getElementById('todaySessionsList');
    const todayLabel = document.getElementById('todayDateLabel');
    if (!statsGrid) return;

    const totalClasses = this.classes.length;
    let totalStudents = 0;
    let totalReflections = 0;
    let totalPossibleAttendance = 0;
    let totalPresentAttendance = 0;
    const allStudentsForHOF = [];

    const now = new Date();
    const todayStr = MyClassUtils.getDay(now);
    const currentTimeMin = now.getHours() * 60 + now.getMinutes();

    const todaySessions = [];
    let nextClassName = null;
    let nextClassTime = null;
    let minDiff = Infinity;

    this.classes.forEach(c => {
      const classData = this.data.classes[c.name];
      if (classData) {
        const classStudents = classData.students || [];
        totalStudents += classStudents.length;
        totalReflections += (classData.reflections || []).length;

        classStudents.forEach(s => {
          allStudentsForHOF.push({ ...s, className: c.name });
        });

        if (classStudents.length > 0 && classData.attendance) {
          const pastSessions = c.events.filter(e => e.date <= todayStr);
          totalPossibleAttendance += pastSessions.length * classStudents.length;

          pastSessions.forEach(s => {
            totalPresentAttendance += (classData.attendance[s.date] || []).length;
          });
        }
      }

      c.events.forEach(e => {
        if (e.date === todayStr) {
          todaySessions.push({ className: c.name, color: MyClassUtils.safeColor(c.color), time: e.startTime, endTime: e.endTime });
        }
        const evtDate = MyClassUtils.parseDateTime(e.date, e.startTime);
        if (evtDate) {
          const diff = evtDate.getTime() - now.getTime();
          if (diff >= 0 && diff < minDiff) {
            minDiff = diff;
            nextClassName = c.name;
            nextClassTime = e.startTime;
          }
        }
      });
    });

    const avgAttendance = totalPossibleAttendance > 0
      ? Math.round((totalPresentAttendance / totalPossibleAttendance) * 100)
      : 0;

    const stats = [
      { label: 'Active Classes', value: totalClasses, icon: 'book-open', color: 'blue', sub: 'In Current Schedule' },
      { label: 'Total Students', value: totalStudents, icon: 'users', color: 'orange', sub: 'Across All Classes' },
      { label: 'Reflections', value: totalReflections, icon: 'message-square', color: 'pink', sub: 'Gibbs Cycle Entries' },
      { label: 'Avg Attendance', value: avgAttendance + '%', icon: 'clipboard-check', color: 'green', sub: 'Past Sessions' }
    ];

    if (nextClassName && minDiff < 24 * 60 * 60 * 1000) {
      stats[3] = { label: 'Next Class', value: nextClassTime || 'Soon', icon: 'clock', color: 'green', sub: nextClassName };
    }

    statsGrid.innerHTML = stats.map(s => {
      const toneClass = STAT_TONE_CLASSES[s.color] || STAT_TONE_CLASSES.blue;
      return `
        <div class="ms-panel p-5 flex items-center gap-4 hover:scale-[1.02] transition-transform cursor-default">
          <div class="w-13 h-13 w-12 h-12 rounded-2xl flex items-center justify-center border-2 flex-shrink-0 ${toneClass}">
            <i data-lucide="${s.icon}" class="w-6 h-6"></i>
          </div>
          <div class="space-y-0.5 min-w-0">
            <div class="font-mono text-2xl font-bold text-ink leading-tight truncate">${MyClassUtils.esc(s.value)}</div>
            <div class="text-[10px] font-black text-ink-muted uppercase tracking-widest">${MyClassUtils.esc(s.label)}</div>
            <div class="text-[10px] font-bold text-ink-muted italic truncate">${MyClassUtils.esc(s.sub)}</div>
          </div>
        </div>
      `;
    }).join('');

    if (todayBanner && todayList && todayLabel) {
      if (!todayList.dataset.bound) {
        todayList.dataset.bound = '1';
        todayList.addEventListener('click', (e) => {
          const btn = e.target.closest('[data-select-class]');
          if (btn) {
            this.selectClass(btn.getAttribute('data-select-class'));
          }
        });
      }

      if (todaySessions.length > 0) {
        todayBanner.classList.remove('hidden');
        todayLabel.textContent = now.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
        todaySessions.sort((a, b) => (a.time || '').localeCompare(b.time || ''));
        todayList.innerHTML = todaySessions.map(s => {
          const sMin = s.time ? parseInt(s.time.split(':')[0], 10) * 60 + parseInt(s.time.split(':')[1], 10) : 0;
          const isPast = sMin < currentTimeMin;
          const isNow = Math.abs(sMin - currentTimeMin) < 60;
          const pillTone = isNow
            ? 'border-green bg-green/15 text-green-ink'
            : isPast
              ? 'border-line-muted bg-surface-muted text-ink-muted'
              : 'border-blue/40 bg-blue/10 text-blue-ink';
          return `
            <button type="button" data-select-class="${MyClassUtils.escAttr(s.className)}" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl border-2 ${pillTone} hover:scale-105 transition-transform">
              <div class="w-2.5 h-2.5 rounded-full border border-line" style="background:${s.color}"></div>
              <span class="text-xs font-bold">${MyClassUtils.esc(s.className)}</span>
              <span class="font-mono text-[10px] font-bold opacity-80">${MyClassUtils.esc(s.time || '')}${s.endTime ? '-' + MyClassUtils.esc(s.endTime) : ''}</span>
              ${isNow ? '<span class="text-[8px] font-black uppercase bg-green text-on-green px-1.5 py-0.5 rounded">Now</span>' : ''}
            </button>
          `;
        }).join('');
      } else {
        todayBanner.classList.add('hidden');
      }
    }

    if (hofList) {
      const topStudents = allStudentsForHOF
        .sort((a, b) => (b.stars || 0) - (a.stars || 0))
        .slice(0, 5);

      if (topStudents.length === 0) {
        hofList.innerHTML = `
          <div class="text-center py-4">
            <p class="text-[10px] font-bold text-ink-muted uppercase">No stars awarded yet</p>
          </div>
        `;
      } else {
        hofList.innerHTML = topStudents.map((s, idx) => `
          <div class="flex items-center justify-between p-3 rounded-2xl bg-surface-muted border-2 border-line-muted hover:border-orange/40 transition-colors">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-8 h-8 rounded-lg bg-orange/15 text-orange-ink border border-orange/30 flex items-center justify-center font-black text-xs shrink-0">
                ${idx + 1}
              </div>
              <div class="min-w-0">
                <div class="text-xs font-bold text-ink truncate">${MyClassUtils.esc(s.nick || s.name)}</div>
                <div class="text-[9px] font-black text-ink-muted uppercase tracking-widest truncate">${MyClassUtils.esc(s.className)}</div>
              </div>
            </div>
            <div class="flex items-center gap-1 text-orange-ink shrink-0">
              <span class="font-mono text-xs font-bold">${s.stars || 0}</span>
              <i data-lucide="star" class="w-3.5 h-3.5 fill-current"></i>
            </div>
          </div>
        `).join('');
      }
    }

    if (window.lucide) lucide.createIcons({ root: statsGrid });
    if (window.lucide && hofList) lucide.createIcons({ root: hofList });
    if (window.lucide && todayList) lucide.createIcons({ root: todayList });
  },

  updateNextSession() {
    const badge = document.getElementById('nextSessionBadge');
    const classInfo = this.classes.find(c => c.name === this.activeClass);
    if (!classInfo || !badge) return;

    const today = MyClassUtils.getDay(new Date());
    const upcoming = classInfo.events
      .filter(e => e.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date))[0];

    if (upcoming) {
      const d = MyClassUtils.parseDate(upcoming.date);
      const fmt = d ? d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : upcoming.date;
      document.getElementById('nextSessionText').textContent = `${fmt} @ ${upcoming.startTime || ''}`.trim();
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  },

  updateSyncBadge() {
    if (window.Sync) {
      const state = isSandbox() ? 'local' : 'synced';
      Sync.setSyncBadge(state);
    }
  },

  openAddStudent() {
    StudentManager.setEntryMode('single');
    ModalManager.open('studentModal');
    setTimeout(() => document.getElementById('studentNameInput')?.focus(), 100);
  }
};

const TabManager = {
  current: 'stats',

  syncVisibility() {
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.id === `tab-${this.current}`);
    });

    document.querySelectorAll('.tab-content').forEach(content => {
      content.classList.toggle('hidden', content.id !== `content-${this.current}`);
    });
  },

  switch(tabId) {
    this.current = tabId;
    this.syncVisibility();
    this.render();
    if (window.lucide) lucide.createIcons();
  },

  render() {
    switch (this.current) {
      case 'students': StudentManager.render(); break;
      case 'attendance': AttendanceManager.render(); break;
      case 'skills': SkillsManager.render(); break;
      case 'reflections': ReflectionManager.render(); break;
      case 'sessions': SessionManager.render(); break;
      case 'stats': StatsManager.render(); break;
      case 'comments': CommentsManager.render(); break;
      case 'reports': ReportManager.render(); break;
    }
    if (window.lucide) lucide.createIcons();
  }
};


const SessionManager = {
  render() {
    const body = document.getElementById('sessionTableBody');
    const mobileList = document.getElementById('sessionMobileList');
    const classInfo = ClassManager.classes.find(c => c.name === ClassManager.activeClass);
    if (!classInfo) return;

    const redDays = JSON.parse(localStorage.getItem('schedule_red_days') || '[]');
    const syllabusMap = JSON.parse(localStorage.getItem('schedule_class_units') || '{}');
    const allEvents = ClassManager.classes.flatMap(c => c.events);
    const todayStr = MyClassUtils.getDay(new Date());

    const events = [...classInfo.events].sort((a, b) => {
      const dateDiff = a.date.localeCompare(b.date);
      if (dateDiff !== 0) return dateDiff;
      return (a.startTime || '').localeCompare(b.startTime || '');
    });

    if (body) {
      if (!body.dataset.bound) {
        body.dataset.bound = '1';
        body.addEventListener('click', (e) => {
          const btn = e.target.closest('[data-reflection-date]');
          if (btn) ReflectionManager.openForSession(btn.getAttribute('data-reflection-date'));
        });
      }

      body.innerHTML = events.map((e) => {
        const session = window.Sync.getSessionForDate(classInfo.name, e.date, allEvents, redDays, syllabusMap, e.startTime);
        const title = session.override_type || session.lesson?.lesson || 'No Lesson Plan';
        const isPast = e.date < todayStr;
        const d = MyClassUtils.parseDate(e.date);
        const dateLabel = d ? d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : e.date;

        return `
          <tr class="border-b-2 border-line-muted transition-colors group">
            <td class="py-4">
              <div class="flex flex-col px-2">
                <span class="text-sm font-bold text-ink">${MyClassUtils.esc(dateLabel)}</span>
                <span class="font-mono text-[10px] text-ink-muted uppercase tracking-widest">${MyClassUtils.esc(e.startTime || '')}</span>
              </div>
            </td>
            <td class="py-4">
              <div class="text-sm font-semibold text-ink truncate max-w-xs">${MyClassUtils.esc(title)}</div>
            </td>
            <td class="py-4">
              <span class="px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase tracking-widest border ${isPast ? 'bg-green/15 text-green-ink border-green/30' : 'bg-blue/15 text-blue-ink border-blue/30'}">
                ${isPast ? 'Completed' : 'Upcoming'}
              </span>
            </td>
            <td class="py-4 text-right px-2">
              <button type="button" data-reflection-date="${MyClassUtils.escAttr(e.date)}"
                class="p-2 rounded-lg text-blue-ink hover:bg-blue/15 opacity-75 group-hover:opacity-100 focus-visible:opacity-100 transition-all"
                title="Add reflection for this session" aria-label="Add reflection for this session">
                <i data-lucide="message-square-plus" class="w-5 h-5"></i>
              </button>
            </td>
          </tr>
        `;
      }).join('');
    }

    if (mobileList) {
      if (!mobileList.dataset.bound) {
        mobileList.dataset.bound = '1';
        mobileList.addEventListener('click', (e) => {
          const btn = e.target.closest('[data-reflection-date]');
          if (btn) ReflectionManager.openForSession(btn.getAttribute('data-reflection-date'));
        });
      }

      mobileList.innerHTML = events.map((e) => {
        const session = window.Sync.getSessionForDate(classInfo.name, e.date, allEvents, redDays, syllabusMap, e.startTime);
        const title = session.override_type || session.lesson?.lesson || 'No Lesson Plan';
        const isPast = e.date < todayStr;
        const d = MyClassUtils.parseDate(e.date);
        const dateStr = d ? d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', weekday: 'short' }) : e.date;

        return `
          <div class="ms-card p-4 hover:-translate-y-1 transition-transform">
            <div class="flex items-center justify-between mb-3">
              <div class="flex items-center gap-2">
                <span class="text-[10px] font-black uppercase tracking-widest ${isPast ? 'text-green-ink' : 'text-blue-ink'}">${isPast ? 'Session Ended' : 'Upcoming'}</span>
                <span class="w-1 h-1 bg-line-muted rounded-full"></span>
                <span class="font-mono text-[10px] font-bold text-ink-muted uppercase tracking-widest">${MyClassUtils.esc(e.startTime || '')}</span>
              </div>
              <button type="button" data-reflection-date="${MyClassUtils.escAttr(e.date)}"
                class="w-8 h-8 flex items-center justify-center bg-blue/15 border border-blue/30 rounded-lg text-blue-ink"
                aria-label="Add reflection">
                <i data-lucide="message-square-plus" class="w-4 h-4"></i>
              </button>
            </div>
            <h4 class="font-heading font-bold text-lg text-ink uppercase leading-tight">${MyClassUtils.esc(dateStr)}</h4>
            <div class="mt-3 pt-3 border-t border-line-muted flex items-center justify-between gap-2">
              <span class="text-xs font-semibold text-ink-muted truncate max-w-[240px]">${MyClassUtils.esc(title)}</span>
              <i data-lucide="chevron-right" class="w-4 h-4 text-ink-muted shrink-0"></i>
            </div>
          </div>
        `;
      }).join('');
    }

    if (window.lucide) lucide.createIcons();
  }
};


var QuickActionManager = {
  activeType: null,

  openPicker(type) {
    this.activeType = type;
    const title = document.getElementById('quickActionTitle');
    const list = document.getElementById('quickActionClassList');

    if (type === 'reflection') {
      title.innerHTML = '<i data-lucide="pen-tool" class="w-6 h-6 text-orange-ink"></i> New Reflection';
    } else {
      title.innerHTML = '<i data-lucide="clipboard-check" class="w-6 h-6 text-green-ink"></i> Track Attendance';
    }

    if (!list.dataset.bound) {
      list.dataset.bound = '1';
      list.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-quick-class]');
        if (btn) {
          this.selectForAction(btn.getAttribute('data-quick-class'));
        }
      });
    }

    if (ClassManager.classes.length === 0) {
      list.innerHTML = `
        <div class="text-center py-8">
          <p class="text-xs font-bold text-ink-muted uppercase">No classes found in schedule</p>
        </div>
      `;
    } else {
      list.className = "grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar";
      list.innerHTML = ClassManager.classes.map(c => {
        const safeColor = MyClassUtils.safeColor(c.color);
        return `
          <button type="button" data-quick-class="${MyClassUtils.escAttr(c.name)}"
            class="w-full flex items-center gap-3 p-3 rounded-2xl bg-surface-muted border-2 border-line-muted hover:border-line hover:bg-card transition-all group">
            <div class="w-9 h-9 rounded-xl bg-card border-2 border-line shadow-neo-sm relative overflow-hidden flex items-center justify-center flex-shrink-0">
              <span class="absolute top-0 inset-x-0 h-1.5 border-b border-line" style="background: ${safeColor}"></span>
              <span class="font-heading font-bold text-xs text-ink uppercase pt-1">${MyClassUtils.esc(c.name.charAt(0))}</span>
            </div>
            <span class="font-heading font-bold text-xs text-ink uppercase tracking-tight text-left truncate">${MyClassUtils.esc(c.name)}</span>
          </button>
        `;
      }).join('');
    }

    if (window.lucide) lucide.createIcons({ root: title });
    if (window.lucide) lucide.createIcons({ root: list });

    ModalManager.open('quickActionModal');
  },

  selectForAction(className) {
    const type = this.activeType;
    ModalManager.closeAll();

    ClassManager.selectClass(className);

    setTimeout(() => {
      if (type === 'reflection') {
        ReflectionManager.openNew();
      } else if (type === 'attendance') {
        TabManager.switch('attendance');
      }
    }, 350);
  }
};

var ModalManager = {
  open(id) {
    const modal = document.getElementById(id);
    const backdrop = document.getElementById('modalBackdrop');
    if (!modal || !backdrop) return;

    modal.classList.remove('hidden');
    backdrop.classList.remove('hidden');

    setTimeout(() => {
      modal.classList.remove('opacity-0', 'scale-95');
      modal.classList.add('opacity-100', 'scale-100');
      backdrop.classList.remove('opacity-0');
      backdrop.classList.add('opacity-100');
    }, 10);

    document.body.style.overflow = 'hidden';
  },

  closeAll() {
    const backdrop = document.getElementById('modalBackdrop');
    const modals = document.querySelectorAll('[id$="Modal"]');

    modals.forEach(modal => {
      modal.classList.remove('opacity-100', 'scale-100');
      modal.classList.add('opacity-0', 'scale-95');
      setTimeout(() => modal.classList.add('hidden'), 300);
    });

    if (backdrop) {
      backdrop.classList.remove('opacity-100');
      backdrop.classList.add('opacity-0');
      setTimeout(() => backdrop.classList.add('hidden'), 300);
    }

    document.body.style.overflow = '';
  }
};

var Theme = {
  toggle() {
    if (window.MySpaceShell) {
      window.MySpaceShell.toggleDarkMode();
    }
  }
};

var UI = {
  showToast(message, type = 'success') {
    if (window.showToast) {
      window.showToast(message, type);
    }
  }
};
