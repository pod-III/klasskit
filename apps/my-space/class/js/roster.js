/**
 * MY CLASS — Roster, Student Progress, Stats & Attendance Managers
 */

const ROSTER_TONE_CLASSES = {
  blue: 'bg-blue/15 text-blue-ink border-blue/30',
  orange: 'bg-orange/15 text-orange-ink border-orange/30',
  pink: 'bg-pink/15 text-pink-ink border-pink/30',
  green: 'bg-green/15 text-green-ink border-green/30',
};

const StudentManager = {
  entryMode: 'single',
  _activeProgressStudentId: null,
  _themeListenerBound: false,

  copyToClipboard() {
    const classData = ClassManager.data.classes[ClassManager.activeClass];
    if (!classData || !classData.students || classData.students.length === 0) {
      UI.showToast('No students to copy', 'warning');
      return;
    }

    const namesString = classData.students
      .map(s => s.name || '')
      .filter(name => name.trim() !== '')
      .join(',');

    navigator.clipboard.writeText(namesString).then(() => {
      UI.showToast('Student names copied for spreadsheets!', 'success');
    }).catch(err => {
      console.error('Failed to copy text: ', err);
      UI.showToast('Failed to copy to clipboard', 'error');
    });
  },

  bindGridEvents(grid) {
    if (!grid || grid.dataset.bound) return;
    grid.dataset.bound = '1';
    grid.addEventListener('click', (e) => {
      const progressBtn = e.target.closest('[data-progress-id]');
      if (progressBtn) {
        this.openProgress(progressBtn.getAttribute('data-progress-id'));
        return;
      }
      const editBtn = e.target.closest('[data-edit-id]');
      if (editBtn) {
        this.edit(editBtn.getAttribute('data-edit-id'));
        return;
      }
      const deleteBtn = e.target.closest('[data-delete-id]');
      if (deleteBtn) {
        this.delete(deleteBtn.getAttribute('data-delete-id'));
        return;
      }
      const starBtn = e.target.closest('[data-star-id]');
      if (starBtn) {
        this.updateStars(
          starBtn.getAttribute('data-star-id'),
          parseInt(starBtn.getAttribute('data-star-delta') || '0', 10)
        );
      }
    });
  },

  render() {
    const grid = document.getElementById('studentGrid');
    const empty = document.getElementById('noStudentsState');
    const classData = ClassManager.data.classes[ClassManager.activeClass];
    if (!grid || !empty) return;

    this.bindGridEvents(grid);

    if (!classData || classData.students.length === 0) {
      grid.innerHTML = '';
      empty.classList.remove('hidden');
      return;
    }

    empty.classList.add('hidden');

    const fourWeeksAgo = new Date();
    fourWeeksAgo.setDate(fourWeeksAgo.getDate() - 28);
    const cutoffStr = MyClassUtils.getDay(fourWeeksAgo);

    grid.innerHTML = classData.students.map(s => {
      const attendanceEntries = Object.entries(classData.attendance || {});
      const studentAttendance = attendanceEntries.filter(([, list]) => list.includes(s.id));
      const totalSessions = attendanceEntries.length;
      const attendancePct = totalSessions > 0 ? Math.round((studentAttendance.length / totalSessions) * 100) : 0;

      const recentAbsences = attendanceEntries.filter(([date, list]) => {
        return date >= cutoffStr && !list.includes(s.id);
      }).length;

      const studentSkills = classData.studentSkills?.[s.id] || {};
      const skillValues = Object.values(studentSkills);
      const avgSkill = skillValues.length > 0 ? (skillValues.reduce((a, b) => a + b, 0) / skillValues.length).toFixed(1) : '—';
      const lowSkills = Object.entries(studentSkills)
        .filter(([, val]) => val > 0 && val <= 3)
        .map(([id]) => classData.skills.find(sk => sk.id === id)?.name)
        .filter(Boolean);

      const warnings = [];
      if (recentAbsences >= 2) warnings.push(`Missed ${recentAbsences} sessions in 4w`);
      if (lowSkills.length > 0) warnings.push(`Low: ${lowSkills.slice(0, 2).join(', ')}${lowSkills.length > 2 ? '...' : ''}`);

      const displayName = s.nick || s.name || 'Student';
      const safeId = MyClassUtils.escAttr(s.id);

      return `
      <div class="student-card ms-panel p-5 hover:-translate-y-1 transition-transform overflow-hidden flex flex-col">
        <!-- Header: Avatar + Identity + Actions -->
        <div class="flex items-start justify-between gap-3 mb-3">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-12 h-12 bg-blue/15 rounded-2xl flex items-center justify-center text-blue-ink font-heading font-bold text-xl border-2 border-blue/30 flex-shrink-0">
              ${MyClassUtils.esc(displayName.charAt(0).toUpperCase())}
            </div>
            <div class="min-w-0">
              <h4 class="font-heading font-bold text-lg leading-tight text-ink truncate">${MyClassUtils.esc(displayName)}</h4>
              <p class="text-[10px] font-black text-ink-muted uppercase tracking-widest mt-0.5 truncate">${s.nick ? MyClassUtils.esc(s.name) : 'No Nickname'}</p>
            </div>
          </div>
          <div class="flex items-center gap-1 flex-shrink-0">
            <button type="button" data-progress-id="${safeId}" class="p-1.5 text-ink-muted hover:text-green-ink transition-colors rounded-lg hover:bg-surface-muted" title="View Progress" aria-label="View Progress">
              <i data-lucide="activity" class="w-4 h-4"></i>
            </button>
            <button type="button" data-edit-id="${safeId}" class="p-1.5 text-ink-muted hover:text-blue-ink transition-colors rounded-lg hover:bg-surface-muted" title="Edit Notes" aria-label="Edit Notes">
              <i data-lucide="pencil" class="w-4 h-4"></i>
            </button>
            <button type="button" data-delete-id="${safeId}" class="p-1.5 text-ink-muted hover:text-pink-ink transition-colors rounded-lg hover:bg-surface-muted" title="Remove Student" aria-label="Remove Student">
              <i data-lucide="trash-2" class="w-4 h-4"></i>
            </button>
          </div>
        </div>

        <!-- Warning Chips -->
        ${warnings.length > 0 ? `
          <div class="flex flex-wrap gap-1.5 mb-3">
            ${warnings.map(w => `
              <div class="inline-flex items-center gap-1 px-2 py-0.5 bg-pink/15 border border-pink/30 text-pink-ink text-[9px] font-black rounded-full uppercase">
                <i data-lucide="alert-triangle" class="w-2.5 h-2.5"></i> ${MyClassUtils.esc(w)}
              </div>
            `).join('')}
          </div>
        ` : ''}

        <!-- Stats Bar -->
        <div class="grid grid-cols-3 gap-2 mb-4">
          <div class="text-center p-2.5 rounded-xl bg-surface-muted border border-line-muted">
            <div class="text-[9px] font-black text-ink-muted uppercase tracking-wider mb-1">Attendance</div>
            <div class="font-mono font-bold text-base text-ink leading-none">${attendancePct}<span class="text-xs">%</span></div>
            <div class="font-mono text-[9px] font-bold text-ink-muted mt-0.5">${studentAttendance.length}/${totalSessions}</div>
          </div>
          <div class="text-center p-2.5 rounded-xl bg-surface-muted border border-line-muted">
            <div class="text-[9px] font-black text-ink-muted uppercase tracking-wider mb-1">Skills</div>
            <div class="font-mono font-bold text-base text-ink leading-none">${MyClassUtils.esc(avgSkill)}</div>
            <div class="font-mono text-[9px] font-bold text-ink-muted mt-0.5">${skillValues.length} rated</div>
          </div>
          <div class="text-center p-2.5 rounded-xl bg-surface-muted border border-line-muted">
            <div class="text-[9px] font-black text-ink-muted uppercase tracking-wider mb-1">Stars</div>
            <div class="flex items-center justify-center gap-1">
              <button type="button" data-star-id="${safeId}" data-star-delta="-1" class="w-5 h-5 rounded-md bg-card border border-line flex items-center justify-center text-ink hover:bg-surface-muted text-xs font-black" aria-label="Remove star">-</button>
              <span class="font-mono font-bold text-base text-blue-ink leading-none w-5 text-center">${s.stars || 0}</span>
              <button type="button" data-star-id="${safeId}" data-star-delta="1" class="w-5 h-5 rounded-md bg-blue text-on-blue border border-line flex items-center justify-center hover:brightness-110 text-xs font-black" aria-label="Award star">+</button>
            </div>
          </div>
        </div>

        <!-- Notes -->
        <div class="mt-auto pt-3 border-t-2 border-line-muted">
          <div class="flex items-start gap-2">
            <i data-lucide="quote" class="w-3.5 h-3.5 text-ink-muted mt-0.5 flex-shrink-0"></i>
            <p class="text-xs font-medium text-ink-muted line-clamp-2 leading-relaxed">
              ${s.notes ? MyClassUtils.esc(s.notes) : '<span class="italic opacity-70">No notes yet. Click edit to add observations.</span>'}
            </p>
          </div>
        </div>
      </div>
    `;
    }).join('');

    if (window.lucide) lucide.createIcons({ root: grid });
  },

  setEntryMode(mode) {
    this.entryMode = mode;
    const isSingle = mode === 'single';

    document.getElementById('form-single').classList.toggle('hidden', !isSingle);
    document.getElementById('form-bulk').classList.toggle('hidden', isSingle);

    document.getElementById('mode-single').className = isSingle
      ? 'flex-1 py-2.5 rounded-xl font-black text-[10px] uppercase transition-all bg-blue text-on-blue shadow-neo-sm'
      : 'flex-1 py-2.5 rounded-xl font-black text-[10px] uppercase transition-all text-ink-muted hover:text-ink';
    document.getElementById('mode-bulk').className = !isSingle
      ? 'flex-1 py-2.5 rounded-xl font-black text-[10px] uppercase transition-all bg-blue text-on-blue shadow-neo-sm'
      : 'flex-1 py-2.5 rounded-xl font-black text-[10px] uppercase transition-all text-ink-muted hover:text-ink';

    document.getElementById('saveStudentBtn').textContent = isSingle ? 'Add Student' : 'Add Students';
  },

  save() {
    if (this.entryMode === 'bulk') {
      this.saveBulk();
    } else {
      this.saveSingle();
    }
  },

  saveSingle() {
    const name = document.getElementById('studentNameInput').value.trim();
    const nick = document.getElementById('studentNickInput').value.trim();

    if (!name) return;

    const newStudent = {
      id: crypto.randomUUID(),
      name,
      nick,
      stars: 0,
      notes: '',
      joinedAt: new Date().toISOString()
    };

    this.addStudentToData(newStudent);

    document.getElementById('studentNameInput').value = '';
    document.getElementById('studentNickInput').value = '';

    this.finalizeSave();
  },

  saveBulk() {
    const bulkText = document.getElementById('studentBulkInput').value.trim();
    if (!bulkText) return;

    const names = bulkText.split('\n').map(n => n.trim()).filter(n => n !== '');
    if (names.length === 0) return;

    names.forEach(name => {
      const newStudent = {
        id: crypto.randomUUID(),
        name,
        nick: '',
        stars: 0,
        notes: '',
        joinedAt: new Date().toISOString()
      };
      this.addStudentToData(newStudent);
    });

    document.getElementById('studentBulkInput').value = '';
    this.finalizeSave();
  },

  addStudentToData(student) {
    const classData = ClassManager.data.classes[ClassManager.activeClass];
    if (!classData.students) classData.students = [];
    classData.students.push(student);
  },

  finalizeSave() {
    ClassManager.saveData();
    ModalManager.closeAll();
    ClassManager.updateUI();
    UI.showToast('Students added successfully!', 'success');
  },

  async delete(id) {
    const confirmed = await showConfirmModal('Are you sure you want to remove this student?', {
      title: 'Remove Student?',
      confirmText: 'Remove',
      cancelText: 'Keep',
      icon: 'user-x',
      iconColor: 'pink'
    });
    if (!confirmed) return;

    const classData = ClassManager.data.classes[ClassManager.activeClass];
    classData.students = classData.students.filter(s => s.id !== id);

    ClassManager.saveData();
    this.render();
    ClassManager.updateUI();
    UI.showToast('Student removed', 'info');
  },

  updateStars(id, delta) {
    const classData = ClassManager.data.classes[ClassManager.activeClass];
    const student = classData.students.find(s => s.id === id);
    if (student) {
      student.stars = Math.max(0, (student.stars || 0) + delta);
      ClassManager.saveData();
      this.render();
    }
  },

  async edit(id) {
    const classData = ClassManager.data.classes[ClassManager.activeClass];
    const student = classData.students.find(s => s.id === id);
    if (!student) return;

    const newNotes = await quickPrompt('Edit notes for ' + (student.nick || student.name), student.notes || '');
    if (newNotes !== null) {
      student.notes = newNotes;
      ClassManager.saveData();
      this.render();
    }
  },

  openProgress(id) {
    const classData = ClassManager.data.classes[ClassManager.activeClass];
    const student = classData?.students.find(s => s.id === id);
    if (!student) return;

    this._activeProgressStudentId = id;
    if (!this._themeListenerBound) {
      this._themeListenerBound = true;
      window.addEventListener('klasskit:theme-change', () => {
        const modal = document.getElementById('progressModal');
        if (modal && !modal.classList.contains('hidden') && this._activeProgressStudentId) {
          this.renderProgressChart(this._activeProgressStudentId);
        }
      });
    }

    const studentSkills = classData.studentSkills?.[id] || {};
    const skills = classData.skills || [];

    const attendanceEntries = Object.entries(classData.attendance || {});
    const studentAttendance = attendanceEntries.filter(([, list]) => list.includes(id));
    const totalSessions = attendanceEntries.length;
    const attendancePct = totalSessions > 0 ? Math.round((studentAttendance.length / totalSessions) * 100) : 0;

    const skillValues = Object.values(studentSkills).filter(v => v > 0);
    const avgSkill = skillValues.length > 0 ? (skillValues.reduce((a, b) => a + b, 0) / skillValues.length).toFixed(1) : '—';
    const topSkillEntry = Object.entries(studentSkills)
      .filter(([, val]) => val > 0)
      .sort((a, b) => b[1] - a[1])[0];
    const topSkill = topSkillEntry ? skills.find(s => s.id === topSkillEntry[0])?.name || '—' : '—';

    document.getElementById('progressAvatar').textContent = (student.nick || student.name || '?').charAt(0).toUpperCase();
    document.getElementById('progressName').textContent = student.nick || student.name;
    document.getElementById('progressMeta').textContent = ClassManager.activeClass;
    document.getElementById('progressAttendance').textContent = attendancePct + '%';
    document.getElementById('progressAttendanceSub').textContent = `${studentAttendance.length}/${totalSessions} sessions`;
    document.getElementById('progressSkillAvg').textContent = avgSkill;
    document.getElementById('progressSkillCount').textContent = `${skillValues.length} rated`;
    document.getElementById('progressStars').textContent = student.stars || 0;
    document.getElementById('progressTopSkill').textContent = topSkill;
    document.getElementById('progressNotes').innerHTML = student.notes
      ? MyClassUtils.esc(student.notes)
      : '<span class="italic text-ink-muted opacity-70">No notes yet.</span>';

    const timeline = document.getElementById('progressSnapshotTimeline');
    const snapshots = classData.skillSnapshots?.[id] || [];
    if (snapshots.length === 0) {
      timeline.innerHTML = '<p class="text-xs text-ink-muted italic">No snapshots yet. Open the Skills tab and click Snapshot to save one.</p>';
    } else {
      timeline.innerHTML = snapshots.slice().reverse().map((snap, idx, arr) => {
        const d = /^\d{4}-\d{2}-\d{2}$/.test(String(snap.date || ''))
          ? MyClassUtils.parseDate(snap.date)
          : new Date(snap.date);
        const dateStr = d && !Number.isNaN(d.getTime())
          ? d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
          : String(snap.date || '');
        const timeStr = d && !Number.isNaN(d.getTime())
          ? d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
          : '';
        const snapSkillEntries = Object.entries(snap.ratings || {}).filter(([, val]) => val > 0);
        const avgSnap = snapSkillEntries.length > 0
          ? (snapSkillEntries.reduce((a, b) => a + b[1], 0) / snapSkillEntries.length).toFixed(1)
          : '—';
        return `
          <div class="flex gap-3">
            <div class="flex flex-col items-center gap-1 pt-1">
              <div class="w-2.5 h-2.5 rounded-full bg-green border-2 border-line shadow-sm"></div>
              ${idx < arr.length - 1 ? '<div class="w-0.5 flex-1 bg-line-muted"></div>' : '<div class="w-0.5 flex-1"></div>'}
            </div>
            <div class="flex-1 pb-4">
              <div class="flex items-center justify-between mb-1">
                <span class="text-[10px] font-black text-ink uppercase tracking-wider">${MyClassUtils.esc(dateStr)}</span>
                <span class="font-mono text-[10px] font-bold text-ink-muted">${MyClassUtils.esc(timeStr)}</span>
              </div>
              <div class="bg-surface-muted rounded-xl border border-line-muted p-3">
                <div class="flex flex-wrap gap-2 mb-2">
                  ${snapSkillEntries.slice(0, 6).map(([skid, val]) => {
                    const skName = skills.find(s => s.id === skid)?.name || '?';
                    return `<span class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue/15 text-blue-ink border border-blue/30">${MyClassUtils.esc(skName)}: ${val}</span>`;
                  }).join('')}
                  ${snapSkillEntries.length > 6 ? `<span class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-card border border-line-muted text-ink-muted">+${snapSkillEntries.length - 6} more</span>` : ''}
                </div>
                ${snap.notes ? `<p class="text-xs text-ink-muted italic leading-relaxed">${MyClassUtils.esc(snap.notes)}</p>` : ''}
                <div class="mt-1.5 flex items-center gap-2">
                  <span class="text-[9px] font-black text-ink-muted uppercase tracking-wider">Avg</span>
                  <span class="font-mono text-xs font-bold text-blue-ink">${avgSnap}</span>
                </div>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    const barsContainer = document.getElementById('progressSkillBars');
    if (skills.length === 0) {
      barsContainer.innerHTML = '<p class="text-xs text-ink-muted italic">No skills defined for this class.</p>';
    } else {
      barsContainer.innerHTML = skills.map(sk => {
        const val = studentSkills[sk.id] || 0;
        const pct = Math.min(100, Math.max(0, val));
        return `
          <div class="flex items-center gap-3">
            <span class="text-[10px] font-black uppercase text-ink-muted w-24 text-right tracking-wider flex-shrink-0 truncate">${MyClassUtils.esc(sk.name)}</span>
            <div class="flex-1 h-3 bg-surface-muted border border-line-muted rounded-full overflow-hidden">
              <div class="h-full bg-blue rounded-full transition-all duration-500" style="width: ${pct}%"></div>
            </div>
            <span class="font-mono text-xs font-bold text-ink w-8 text-right flex-shrink-0">${val}</span>
          </div>
        `;
      }).join('');
    }

    this.renderProgressChart(id);

    ModalManager.open('progressModal');
    if (window.lucide) lucide.createIcons();
  },

  renderProgressChart(id) {
    const canvas = document.getElementById('progressRadarChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (window._progressRadarChart) window._progressRadarChart.destroy();

    const classData = ClassManager.data.classes[ClassManager.activeClass];
    const studentSkills = classData?.studentSkills?.[id] || {};
    const skills = classData?.skills || [];

    const getTokenColor = (cssVar, alpha) => window.MySpaceShell
      ? window.MySpaceShell.getTokenColor(cssVar, alpha)
      : `rgba(30, 167, 253, ${alpha})`;

    const areaColor = getTokenColor('--color-blue-rgb', 0.22);
    const lineColor = getTokenColor('--color-blue-rgb', 1);
    const pointSurface = getTokenColor('--surface-card-rgb', 1);
    const gridColor = getTokenColor('--border-primary-rgb', 0.2);
    const tickColor = getTokenColor('--text-secondary-rgb', 0.85);

    if (skills.length > 0 && typeof Chart !== 'undefined') {
      window._progressRadarChart = new Chart(ctx, {
        type: 'radar',
        data: {
          labels: skills.map(s => s.name),
          datasets: [{
            label: 'Current Rating',
            data: skills.map(s => studentSkills[s.id] || 0),
            backgroundColor: areaColor,
            borderColor: lineColor,
            pointBackgroundColor: lineColor,
            pointBorderColor: pointSurface,
            pointHoverBackgroundColor: pointSurface,
            pointHoverBorderColor: lineColor,
            borderWidth: 2,
            pointRadius: 4
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            r: {
              beginAtZero: true,
              max: 100,
              ticks: { stepSize: 20, color: tickColor, backdropColor: 'transparent' },
              grid: { color: gridColor },
              angleLines: { color: gridColor },
              pointLabels: { color: tickColor, font: { family: 'Fredoka', size: 11, weight: '700' } }
            }
          },
          plugins: {
            legend: { display: false }
          }
        }
      });
    } else if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }
};


const StatsManager = {
  render() {
    const grid = document.getElementById('statsGrid');
    const empty = document.getElementById('noStatsState');
    const classData = ClassManager.data.classes[ClassManager.activeClass];
    const classInfo = ClassManager.classes.find(c => c.name === ClassManager.activeClass);
    if (!grid || !empty) return;

    if (!classData || (classData.students.length === 0 && classData.reflections.length === 0)) {
      grid.innerHTML = '';
      empty.classList.remove('hidden');
      return;
    }

    empty.classList.add('hidden');

    const redDays = JSON.parse(localStorage.getItem('schedule_red_days') || '[]');
    const syllabusMap = JSON.parse(localStorage.getItem('schedule_class_units') || '{}');
    const allEvents = ClassManager.classes.flatMap(c => c.events);

    let taught = 0;
    const totalSessions = classInfo?.events.length || 0;

    if (classInfo) {
      classInfo.events.forEach(evt => {
        if (evt.coveredBy) return;

        const session = window.Sync.getSessionForDate(classInfo.name, evt.date, allEvents, redDays, syllabusMap, evt.startTime);

        let status = 'not_ready';
        if (session.override_type) {
          status = 'ready';
        } else if (session.lesson) {
          status = session.lesson.status || (session.lesson.is_completed ? 'completed' : 'not_ready');
        }

        if (status === 'completed') {
          taught++;
        }
      });
    }

    const curriculumPct = totalSessions > 0 ? Math.round((taught / totalSessions) * 100) : 0;

    const attendanceEntries = Object.entries(classData.attendance || {});
    let totalAttendancePct = 0;
    if (attendanceEntries.length > 0 && classData.students.length > 0) {
      const sum = attendanceEntries.reduce((acc, [, list]) => {
        return acc + (list.length / classData.students.length);
      }, 0);
      totalAttendancePct = Math.round((sum / attendanceEntries.length) * 100);
    }

    const inputSkillsCount = (classData.skills || []).filter(s => s.type === 'input').length;
    const outputSkillsCount = (classData.skills || []).filter(s => s.type === 'output').length;

    const stats = [
      { label: 'Class Size', value: classData.students.length, sub: 'Active Students', icon: 'users', color: 'blue' },
      { label: 'Attendance', value: totalAttendancePct + '%', sub: `${attendanceEntries.length} Sessions`, icon: 'clipboard-check', color: 'green' },
      { label: 'Skills', value: inputSkillsCount + outputSkillsCount, sub: `${inputSkillsCount} In / ${outputSkillsCount} Out`, icon: 'target', color: 'pink' },
      { label: 'Reflections', value: classData.reflections.length, sub: 'Gibbs Cycle', icon: 'message-square', color: 'orange' },
      { label: 'Avg Mastery', value: this.calculateAvgStars(classData) + ' ★', sub: 'Class Score', icon: 'star', color: 'blue' },
      { label: 'Curriculum', value: `${taught}/${totalSessions}`, sub: `${curriculumPct}% Course Progress`, icon: 'calendar', color: 'pink' }
    ];

    grid.innerHTML = stats.map(s => {
      const toneClass = ROSTER_TONE_CLASSES[s.color] || ROSTER_TONE_CLASSES.blue;
      return `
        <div class="ms-panel p-6 hover:scale-[1.02] transition-transform cursor-default">
          <div class="flex items-start justify-between mb-4">
            <div class="w-12 h-12 rounded-2xl flex items-center justify-center border-2 ${toneClass}">
              <i data-lucide="${s.icon}" class="w-6 h-6"></i>
            </div>
            <span class="text-[10px] font-black text-ink-muted uppercase tracking-widest">Live</span>
          </div>
          <div class="space-y-1">
            <h4 class="font-mono text-3xl font-bold text-ink tracking-tight">${MyClassUtils.esc(s.value)}</h4>
            <p class="text-[10px] font-black text-ink-muted uppercase tracking-[0.1em]">${MyClassUtils.esc(s.label)}</p>
            <p class="text-[10px] font-bold text-ink-muted italic mt-1">${MyClassUtils.esc(s.sub)}</p>
          </div>
        </div>
      `;
    }).join('');

    if (window.lucide) lucide.createIcons({ root: grid });
  },

  calculateAvgStars(classData) {
    if (!classData.students || classData.students.length === 0) return 0;
    const total = classData.students.reduce((sum, s) => sum + (s.stars || 0), 0);
    return (total / classData.students.length).toFixed(1);
  }
};

const AttendanceManager = {
  showTimes: false,
  currentFilter: 'all',

  setFilter(filter) {
    this.currentFilter = filter;
    document.querySelectorAll('.att-filter-btn').forEach(btn => {
      btn.classList.toggle('active', btn.id === `att-filter-${filter}`);
    });
    this.render();
  },

  render() {
    const header = document.getElementById('attendanceTableHeader');
    const body = document.getElementById('attendanceTableBody');
    const empty = document.getElementById('noAttendanceState');
    const summary = document.getElementById('attendanceSummary');
    const container = document.getElementById('attendanceTableContainer');

    if (!header || !body || !empty || !summary || !container) {
      console.warn('Attendance DOM elements missing');
      return;
    }

    if (!header.dataset.bound) {
      header.dataset.bound = '1';
      header.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-mark-session]');
        if (btn) this.markSessionPresent(btn.getAttribute('data-mark-session'));
      });
    }

    if (!body.dataset.bound) {
      body.dataset.bound = '1';
      body.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-att-student][data-att-date]');
        if (btn) {
          this.toggle(btn.getAttribute('data-att-student'), btn.getAttribute('data-att-date'));
        }
      });
    }

    const classData = ClassManager.data.classes[ClassManager.activeClass];
    const classInfo = ClassManager.classes.find(c => c.name === ClassManager.activeClass);

    if (!classData || !classInfo) return;

    const todayStr = MyClassUtils.getDay(new Date());
    const todayDate = MyClassUtils.parseDate(todayStr);

    let sessions = [...classInfo.events].sort((a, b) => a.date.localeCompare(b.date));

    if (this.currentFilter !== 'all') {
      sessions = sessions.filter(s => {
        const sDate = MyClassUtils.parseDate(s.date);
        if (!sDate || !todayDate) return false;
        const diffDays = (sDate - todayDate) / (1000 * 60 * 60 * 24);

        switch (this.currentFilter) {
          case 'today':
            return s.date === todayStr;
          case '3days':
            return diffDays >= -1 && diffDays <= 2;
          case 'week': {
            const startOfWeek = new Date(todayDate);
            startOfWeek.setDate(todayDate.getDate() - todayDate.getDay());
            const endOfWeek = new Date(startOfWeek);
            endOfWeek.setDate(startOfWeek.getDate() + 6);
            return sDate >= startOfWeek && sDate <= endOfWeek;
          }
          case 'month':
            return sDate.getMonth() === todayDate.getMonth() && sDate.getFullYear() === todayDate.getFullYear();
          default:
            return true;
        }
      });
    }

    if (sessions.length === 0 || classData.students.length === 0) {
      empty.classList.remove('hidden');
      container.classList.add('hidden');
      summary.classList.add('hidden');
      empty.querySelector('p').textContent = this.currentFilter === 'all'
        ? 'No sessions found for this class.'
        : `No sessions found for the "${this.currentFilter}" filter.`;
      return;
    }

    empty.classList.add('hidden');
    container.classList.remove('hidden');
    summary.classList.remove('hidden');

    const toggleLabel = document.querySelector('#att-time-toggle-btn span') || document.querySelector('[onclick="AttendanceManager.toggleTimeView()"] span');
    if (toggleLabel) toggleLabel.textContent = this.showTimes ? 'Hide Times' : 'Show Times';

    header.innerHTML = `
      <tr>
        <th class="sticky left-0 bg-surface-muted z-10 text-left !p-4 min-w-[160px] border-r-2 border-line-muted text-ink-muted">Student</th>
        ${sessions.map(s => {
          const d = MyClassUtils.parseDate(s.date);
          const weekdayLabel = d ? d.toLocaleDateString(undefined, { weekday: 'short' }) : '';
          const dayLabel = d ? d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : s.date;
          const isFuture = s.date > todayStr;
          return `
            <th class="text-center !p-3 min-w-[100px] border-r border-line-muted ${isFuture ? 'opacity-60' : ''}">
              <div class="flex flex-col items-center">
                <span class="text-[10px] font-black text-ink-muted uppercase tracking-widest">${MyClassUtils.esc(weekdayLabel)}</span>
                <span class="text-xs font-bold text-ink">${MyClassUtils.esc(dayLabel)}</span>
                ${this.showTimes ? `<span class="font-mono text-[10px] font-bold text-blue-ink mt-1">${MyClassUtils.esc(s.startTime || '')}</span>` : ''}

                <button type="button" data-mark-session="${MyClassUtils.escAttr(s.date)}" class="mt-2 p-1.5 bg-green/15 text-green-ink border border-green/35 hover:bg-green hover:text-on-green rounded-lg transition-all shadow-neo-sm" title="Mark all present for this session" aria-label="Mark all present for ${MyClassUtils.escAttr(dayLabel)}">
                  <i data-lucide="check-square" class="w-3.5 h-3.5"></i>
                </button>
              </div>
            </th>
          `;
        }).join('')}
      </tr>
    `;

    body.innerHTML = classData.students.map(student => {
      const displayName = student.nick || student.name || 'Student';
      return `
        <tr class="border-b-2 border-line-muted">
          <td class="sticky left-0 bg-card z-10 !p-4 border-r-2 border-line-muted">
            <div class="flex items-center gap-2">
              <div class="w-7 h-7 rounded-lg bg-blue/15 flex items-center justify-center text-blue-ink font-black text-[10px] border border-blue/30 shrink-0">
                ${MyClassUtils.esc(displayName.charAt(0).toUpperCase())}
              </div>
              <span class="text-xs font-bold text-ink truncate max-w-[120px]">${MyClassUtils.esc(displayName)}</span>
            </div>
          </td>
          ${sessions.map(s => {
            const isPresent = (classData.attendance?.[s.date] || []).includes(student.id);
            const isFuture = s.date > todayStr;
            const btnClass = isPresent
              ? 'bg-green text-on-green border-2 border-line shadow-neo-sm scale-105'
              : isFuture
                ? 'bg-surface-muted/60 text-ink-muted border border-line-muted'
                : 'bg-surface-muted text-ink-muted border border-line-muted hover:border-line hover:text-ink';
            return `
              <td class="text-center !p-2 border-r border-line-muted ${isFuture ? 'bg-surface-muted/30' : ''}">
                <button type="button" data-att-student="${MyClassUtils.escAttr(student.id)}" data-att-date="${MyClassUtils.escAttr(s.date)}"
                  class="w-10 h-10 rounded-xl transition-all flex items-center justify-center mx-auto ${btnClass}"
                  aria-label="Toggle attendance for ${MyClassUtils.escAttr(displayName)} on ${MyClassUtils.escAttr(s.date)}">
                  <i data-lucide="${isPresent ? 'check' : 'minus'}" class="w-4 h-4"></i>
                </button>
              </td>
            `;
          }).join('')}
        </tr>
      `;
    }).join('');

    const allPastSessions = classInfo.events.filter(s => s.date <= todayStr);
    const totalPossible = classData.students.length * allPastSessions.length;
    let totalPresent = 0;
    allPastSessions.forEach(s => {
      totalPresent += (classData.attendance?.[s.date] || []).length;
    });
    const avgPct = totalPossible > 0 ? Math.round((totalPresent / totalPossible) * 100) : 0;

    summary.innerHTML = `
      <div class="flex items-center gap-3 px-4 py-1.5 bg-green/15 border-2 border-green/35 rounded-xl">
        <div class="font-mono text-green-ink font-bold text-lg">${avgPct}%</div>
        <div class="text-[9px] font-black text-ink-muted uppercase leading-tight">Avg Class<br>Attendance</div>
      </div>
    `;

    if (window.lucide) lucide.createIcons();
  },

  toggleTimeView() {
    this.showTimes = !this.showTimes;
    this.render();
  },

  markSessionPresent(date) {
    const classData = ClassManager.data.classes[ClassManager.activeClass];
    if (!classData) return;

    if (classData.students.length === 0) {
      UI.showToast('No students in this class', 'warning');
      return;
    }

    if (!classData.attendance) classData.attendance = {};
    if (!classData.attendance[date]) classData.attendance[date] = [];

    const arr = classData.attendance[date];
    let added = 0;
    classData.students.forEach(student => {
      if (!arr.includes(student.id)) {
        arr.push(student.id);
        added++;
      }
    });

    if (added === 0) {
      UI.showToast('All students already marked present', 'info');
      return;
    }

    ClassManager.saveData();
    this.render();
    UI.showToast(`Marked ${added} students as present`, 'success');
  },

  toggle(studentId, date) {
    const classData = ClassManager.data.classes[ClassManager.activeClass];
    if (!classData.attendance) classData.attendance = {};
    if (!classData.attendance[date]) classData.attendance[date] = [];

    const arr = classData.attendance[date];
    const idx = arr.indexOf(studentId);
    if (idx >= 0) {
      arr.splice(idx, 1);
    } else {
      arr.push(studentId);
    }

    ClassManager.saveData();
    this.render();
  }
};
