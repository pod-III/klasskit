/* ============================================
   ADMIN TRACKER LOGIC — Semantic 10-Theme Overhaul
   ============================================ */

let currentFilter = 'week'; // 'today', '3days', 'week', 'month', 'all'
let currentMode = 'lessons'; // 'lessons', 'units'
let currentView = 'table'; // 'cards', 'table'
let currentDrawerClass = null;
let unitPlanningMode = localStorage.getItem('kk_unit_planning_mode') === 'true';

/* ============================================
   DATA LAYER — Dual-mode: localStorage + Cloud
   ============================================ */

function loadScheduleEvents() {
  const mastersRaw = localStorage.getItem('schedule_events');
  const promotedRaw = localStorage.getItem('schedule_promoted_instances');
  let masters = [];
  if (mastersRaw) {
    try {
      const parsed = JSON.parse(mastersRaw);
      if (Array.isArray(parsed)) masters = parsed;
    } catch (_) {}
  }

  let promoted = [];
  if (promotedRaw) {
    try {
      const parsed = JSON.parse(promotedRaw);
      if (Array.isArray(parsed)) promoted = parsed;
    } catch (_) {}
  }

  let allEvents = [...masters];
  masters.forEach((m) => {
    if (m.recurrence && m.recurrence !== 'none' && window.Sync) {
      const rangeStart = MySpaceShell.parseLocalDate(m.date) || new Date(m.date);
      const rangeEnd = new Date(rangeStart);
      rangeEnd.setMonth(rangeEnd.getMonth() + 6);
      const clones = generateRecurrences(m, rangeStart, rangeEnd);
      allEvents = [...allEvents, ...clones];
    }
  });

  promoted.forEach((p) => {
    const idx = allEvents.findIndex((e) => e.id === p.id);
    if (idx !== -1) {
      allEvents[idx] = p;
    } else if (p.isRecurrence) {
      allEvents.push(p);
    }
  });

  return allEvents;
}

function loadRedDays() {
  const raw = localStorage.getItem('schedule_red_days');
  if (!raw) return [];
  try { return JSON.parse(raw); } catch { return []; }
}

function loadClassAdmin() {
  const raw = localStorage.getItem('schedule_class_admin');
  if (!raw) return {};
  try { return JSON.parse(raw); } catch { return {}; }
}

function saveClassAdmin(data) {
  localStorage.setItem('schedule_class_admin', JSON.stringify(data));
  if (window.Sync) {
    Sync.fireCloudSave((userId) => Sync.cloudSaveClassAdmin(userId, data));
  }
}

function loadClassUnits() {
  const raw = localStorage.getItem('schedule_class_units');
  if (!raw) return {};
  try { return JSON.parse(raw); } catch { return {}; }
}

function saveClassUnits(data) {
  localStorage.setItem('schedule_class_units', JSON.stringify(data));
  if (window.Sync) {
    Sync.fireCloudSave((userId) => Sync.cloudSaveClassUnits(userId, data));
  }
}

function getClassEvents() {
  const allEvents = loadScheduleEvents();
  return allEvents.filter((e) => e.typeId === 'class');
}

function get3DaysRange() {
  const now = new Date();
  const later = new Date(now);
  later.setDate(now.getDate() + 2);
  return { start: MySpaceShell.getDayStr(now), end: MySpaceShell.getDayStr(later) };
}

function getWeekRange() {
  const now = new Date();
  const day = now.getDay();
  const mon = new Date(now);
  mon.setDate(now.getDate() - ((day + 6) % 7));
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);
  return { start: MySpaceShell.getDayStr(mon), end: MySpaceShell.getDayStr(sun) };
}

function getMonthRange() {
  const now = new Date();
  const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return { start: MySpaceShell.getDayStr(firstDay), end: MySpaceShell.getDayStr(lastDay) };
}

function getClassInstances(masterName) {
  const allEvents = loadScheduleEvents();
  const redDays = loadRedDays();
  let filtered = allEvents
    .filter((e) => e.name === masterName && e.typeId === 'class')
    .filter((e) => !(e.isRecurrence && redDays.includes(e.date)))
    .filter((e) => {
      if (!e.isRecurrence && e.recurrence && e.recurrence !== 'none') {
        const hasClone = allEvents.some((other) =>
          other.isRecurrence &&
          (other.master_event_id === e.id || other.recurrence_id === e.id) &&
          other.date === e.date
        );
        return !hasClone;
      }
      return true;
    });

  if (currentFilter === 'today') {
    const today = getTodayStr();
    filtered = filtered.filter((e) => e.date === today);
  } else if (currentFilter === '3days') {
    const { start, end } = get3DaysRange();
    filtered = filtered.filter((e) => e.date >= start && e.date <= end);
  } else if (currentFilter === 'week') {
    const { start, end } = getWeekRange();
    filtered = filtered.filter((e) => e.date >= start && e.date <= end);
  } else if (currentFilter === 'month') {
    const { start, end } = getMonthRange();
    filtered = filtered.filter((e) => e.date >= start && e.date <= end);
  }

  return filtered.sort((a, b) => a.date.localeCompare(b.date) || (a.startTime || '').localeCompare(b.startTime || ''));
}

function getClassInstances_all(masterName) {
  const allEvents = loadScheduleEvents();
  const redDays = loadRedDays();
  return allEvents
    .filter((e) => e.name === masterName && e.typeId === 'class')
    .filter((e) => !(e.isRecurrence && redDays.includes(e.date)))
    .filter((e) => {
      if (!e.isRecurrence && e.recurrence && e.recurrence !== 'none') {
        const hasClone = allEvents.some((other) =>
          other.isRecurrence &&
          (other.master_event_id === e.id || other.recurrence_id === e.id) &&
          other.date === e.date
        );
        return !hasClone;
      }
      return true;
    })
    .sort((a, b) => a.date.localeCompare(b.date) || (a.startTime || '').localeCompare(b.startTime || ''));
}

function getUniqueClasses() {
  const masters = getClassEvents();
  const classMap = {};
  masters.forEach((evt) => {
    if (!classMap[evt.name]) {
      classMap[evt.name] = { name: evt.name, color: evt.color, events: [] };
    }
    classMap[evt.name].events.push(evt);
  });
  return Object.values(classMap);
}

/* ============================================
   ANALYSIS HELPERS
   ============================================ */

function getTodayStr() {
  return MySpaceShell.getDayStr(new Date());
}

function isInPast(dateStr) { return dateStr < getTodayStr(); }
function isUpcoming(dateStr) { return dateStr >= getTodayStr(); }

function isDateInFilter(dateStr) {
  if (currentFilter === 'today') return dateStr === getTodayStr();
  if (currentFilter === '3days') {
    const { start, end } = get3DaysRange();
    return dateStr >= start && dateStr <= end;
  }
  if (currentFilter === 'week') {
    const { start, end } = getWeekRange();
    return dateStr >= start && dateStr <= end;
  }
  if (currentFilter === 'month') {
    const { start, end } = getMonthRange();
    return dateStr >= start && dateStr <= end;
  }
  return true;
}

function getClassStats(className) {
  const allEvents = loadScheduleEvents();
  const redDays = loadRedDays();
  const syllabusMap = loadClassUnits();

  const instances = getClassInstances(className);
  const total = instances.length;
  let taught = 0;
  let planned = 0;
  let skipped = 0;
  let upcoming = 0;
  let covered = 0;

  instances.forEach((evt) => {
    if (evt.coveredBy) {
      covered++;
      return;
    }

    const session = window.Sync.getSessionForDate(className, evt.date, allEvents, redDays, syllabusMap, evt.startTime);

    let status = 'not_ready';
    if (session.override_type) {
      status = 'ready';
    } else if (session.lesson) {
      status = session.lesson.status || (session.lesson.is_completed ? 'completed' : 'not_ready');
    }

    if (status === 'completed') {
      taught++;
      planned++;
    } else if (status === 'ready') {
      planned++;
      if (isUpcoming(evt.date)) upcoming++;
      else skipped++;
    } else {
      if (isInPast(evt.date)) skipped++;
      else upcoming++;
    }
  });

  const activeUnits = new Set();
  instances.forEach((evt) => {
    if (evt.coveredBy) return;
    const session = window.Sync.getSessionForDate(className, evt.date, allEvents, redDays, syllabusMap, evt.startTime);
    if (session.lesson && session.lesson.unit) {
      activeUnits.add(session.lesson.unit);
    }
  });

  const syllabus = syllabusMap[className] || [];
  let allPlanned = true;
  if (activeUnits.size > 0) {
    activeUnits.forEach((unitName) => {
      const firstLesson = syllabus.find((l) => (l.unit || '(No Unit)') === unitName);
      if (!firstLesson || firstLesson.unitStatus !== 'planned') {
        allPlanned = false;
      }
    });
  }

  return { total, taught, planned, ready: planned - taught, skipped, upcoming, covered, instances, allPlanned };
}

function getStatusBadgeMeta(statusId) {
  switch (statusId) {
    case 'taught':
    case 'completed':
      return { label: 'Taught', cls: 'bg-green text-on-green' };
    case 'ready':
      return { label: 'Ready', cls: 'bg-blue text-on-blue' };
    case 'override':
      return { label: 'Override', cls: 'bg-pink text-on-pink' };
    case 'covered':
      return { label: 'Covered', cls: 'bg-orange text-on-orange' };
    case 'not_ready':
      return { label: 'Not Ready', cls: 'bg-pink text-on-pink' };
    case 'draft':
    default:
      return { label: 'Draft', cls: 'bg-surface-muted text-ink-muted' };
  }
}

function getHeaderStatusObj(stats) {
  if (stats.total === 0) return getStatusBadgeMeta('not_ready');
  if (stats.taught === stats.total) return getStatusBadgeMeta('taught');
  if (stats.skipped > 0) return getStatusBadgeMeta('not_ready');
  return getStatusBadgeMeta('ready');
}

function safeHexColor(hex) {
  return /^#[0-9a-fA-F]{3,8}$/.test(hex || '') ? hex : 'var(--color-blue)';
}

/* ============================================
   RENDERING
   ============================================ */

function renderClassGrid() {
  const grid = document.getElementById('class-grid');
  const tableContainer = document.getElementById('class-table-view');
  const emptyState = document.getElementById('empty-state');
  if (!grid || !tableContainer) return;

  grid.innerHTML = '';

  const allClasses = getUniqueClasses();
  const filteredClasses = allClasses.filter((cls) => getClassStats(cls.name).total > 0);

  if (filteredClasses.length === 0) {
    if (emptyState) emptyState.classList.remove('hidden');
    grid.classList.add('hidden');
    tableContainer.classList.add('hidden');
    recalculateGlobalStats();
    updatePlanningModeUI();
    if (window.lucide) lucide.createIcons();
    return;
  }

  if (emptyState) emptyState.classList.add('hidden');

  if (currentView === 'cards') {
    grid.classList.remove('hidden');
    tableContainer.classList.add('hidden');
    filteredClasses.forEach((cls) => {
      const stats = getClassStats(cls.name);
      grid.appendChild(createClassCard(cls.name, cls.color, stats));
    });
  } else {
    grid.classList.add('hidden');
    tableContainer.classList.remove('hidden');
    renderTableView(filteredClasses);
  }

  recalculateGlobalStats();
  updatePlanningModeUI();
  if (window.lucide) lucide.createIcons();
}

function scrollToToday() {
  const todayBadge = document.querySelector('th [data-today-badge]');
  if (todayBadge) {
    const th = todayBadge.closest('th');
    if (th) th.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }
}

function renderTableView(classes) {
  const dateSet = new Set();
  const allEvents = loadScheduleEvents();
  const redDays = loadRedDays();
  const syllabusMap = loadClassUnits();
  const adminData = loadClassAdmin();
  const classDataMap = {};

  classes.forEach((cls) => {
    const stats = getClassStats(cls.name);
    const adminTasks = window.Sync.getAdminDataForClass(cls.name, adminData) || [];

    classDataMap[cls.name] = {
      color: cls.color,
      stats,
      instancesByDate: {},
      tasksByDate: {}
    };

    stats.instances.forEach((evt) => {
      dateSet.add(evt.date);
      if (!classDataMap[cls.name].instancesByDate[evt.date]) {
        classDataMap[cls.name].instancesByDate[evt.date] = [];
      }
      classDataMap[cls.name].instancesByDate[evt.date].push(evt);
    });

    adminTasks.forEach((task) => {
      if (task.deadline && !task.done && isDateInFilter(task.deadline)) {
        dateSet.add(task.deadline);
        if (!classDataMap[cls.name].tasksByDate[task.deadline]) {
          classDataMap[cls.name].tasksByDate[task.deadline] = [];
        }
        classDataMap[cls.name].tasksByDate[task.deadline].push(task);
      }
    });
  });

  const sortedDates = Array.from(dateSet).sort();
  const thead = document.getElementById('table-header-row');
  const tbody = document.getElementById('table-body');
  const todayStr = getTodayStr();

  let headerHtml = '<th class="p-3 font-heading text-[11px] uppercase tracking-widest text-ink-muted sticky left-0 z-20 w-44">Class</th>';
  sortedDates.forEach((dateStr) => {
    const isToday = dateStr === todayStr;
    headerHtml += `
      <th class="p-3.5 font-heading text-xs whitespace-nowrap ${isToday ? 'text-blue-ink' : 'text-ink'}">
        <div class="flex items-center gap-1.5">
          ${isToday ? '<span data-today-badge class="px-2 py-0.5 rounded-md bg-blue text-on-blue text-[10px] border border-line">TODAY</span>' : ''}
          <span class="font-mono">${MySpaceShell.escapeHtml(formatDate(dateStr))}</span>
        </div>
      </th>
    `;
  });
  thead.innerHTML = headerHtml;

  let bodyHtml = '';
  classes.forEach((cls) => {
    const cdata = classDataMap[cls.name];
    const headerStatus = getHeaderStatusObj(cdata.stats);
    const safeClassAttr = MySpaceShell.escapeAttr(cls.name);
    const safeClassHtml = MySpaceShell.escapeHtml(cls.name);
    const color = safeHexColor(cdata.color);

    const syllabus = syllabusMap[cls.name] || [];
    const unitStatusMap = {};
    syllabus.forEach((item) => {
      const u = item.unit || '(No Unit)';
      if (!unitStatusMap[u]) unitStatusMap[u] = item.unitStatus || 'unplanned';
    });

    bodyHtml += '<tr class="group">';
    bodyHtml += `
      <td class="p-3 sticky left-0 z-10 cursor-pointer" data-open-drawer="${safeClassAttr}">
        <div class="flex items-center gap-2.5">
          <div class="w-1.5 h-9 rounded-full flex-shrink-0" style="background:${color}"></div>
          <div class="flex-1 min-w-0">
            <div class="font-heading font-bold text-xs text-ink leading-tight truncate max-w-[125px]">${safeClassHtml}</div>
            <div class="mt-1 flex flex-wrap gap-1 items-center">
              <span class="px-1.5 py-0.5 rounded text-[8px] font-heading font-bold uppercase tracking-wider border border-line ${headerStatus.cls}">${headerStatus.label}</span>
              ${unitPlanningMode ? `
                <span class="px-1.5 py-0.5 rounded text-[8px] font-extrabold uppercase tracking-wider border ${cdata.stats.allPlanned ? 'bg-green/15 text-green-ink border-green/35' : 'bg-pink/15 text-pink-ink border-pink/35'}">
                  ${cdata.stats.allPlanned ? 'Units OK' : 'Unplanned'}
                </span>
              ` : ''}
            </div>
            <div class="font-mono text-[9px] font-bold uppercase tracking-wider text-ink-muted mt-1">${cdata.stats.total} Sess</div>
          </div>
        </div>
      </td>
    `;

    sortedDates.forEach((dateStr) => {
      bodyHtml += '<td class="p-3 align-top min-w-[200px]">';

      const instances = cdata.instancesByDate[dateStr] || [];
      const tasks = cdata.tasksByDate[dateStr] || [];

      if (instances.length === 0 && tasks.length === 0) {
        bodyHtml += '<div class="h-full flex items-center pt-4"><div class="w-full h-0.5 bg-line-muted/50 rounded-full mx-3"></div></div>';
      } else {
        bodyHtml += '<div class="space-y-2.5">';

        instances.forEach((inst) => {
          if (inst.coveredBy) {
            bodyHtml += `
              <div class="p-2.5 rounded-xl border-2 border-orange/45 bg-orange/15 cursor-pointer" data-open-drawer="${safeClassAttr}">
                <div class="flex items-center justify-between gap-2 mb-1">
                  <span class="px-1.5 py-0.5 rounded text-[9px] font-heading font-bold uppercase tracking-wider bg-orange text-on-orange border border-line">Covered</span>
                  <span class="font-mono text-[10px] font-bold text-ink-muted whitespace-nowrap">${MySpaceShell.escapeHtml(formatTime(inst.startTime))}</span>
                </div>
                <div class="text-xs font-bold text-orange-ink flex items-center gap-1.5">
                  <i data-lucide="user-check" class="w-3.5 h-3.5 flex-shrink-0"></i>
                  <span class="truncate">${MySpaceShell.escapeHtml(inst.coveredBy)}</span>
                </div>
              </div>
            `;
            return;
          }

          const session = window.Sync.getSessionForDate(cls.name, inst.date, allEvents, redDays, syllabusMap, inst.startTime);
          const ls = session.lesson?.status || (session.lesson?.is_completed ? 'completed' : 'draft');
          const statusMeta = session.override_type
            ? getStatusBadgeMeta('override')
            : getStatusBadgeMeta(ls === 'completed' ? 'taught' : (ls === 'ready' ? 'ready' : 'draft'));

          const title = session.override_type || session.lesson?.lesson || 'No Lesson Planned';
          const unitName = session.lesson?.unit;
          const unitStatus = unitName ? unitStatusMap[unitName] : null;

          const unitLabel = unitName ? `
            <div class="flex items-center justify-between mt-1.5 gap-2">
              <span class="text-[10px] font-extrabold uppercase tracking-wider text-ink-muted truncate flex items-center gap-1">
                <i data-lucide="layers" class="w-3 h-3 flex-shrink-0"></i>
                <span class="truncate">${MySpaceShell.escapeHtml(unitName)}</span>
              </span>
              ${unitPlanningMode ? `
                <span class="text-[9px] font-extrabold uppercase tracking-wider ${unitStatus === 'planned' ? 'text-green-ink' : 'text-pink-ink'} flex items-center gap-0.5 flex-shrink-0">
                  <i data-lucide="${unitStatus === 'planned' ? 'check' : 'alert-circle'}" class="w-2.5 h-2.5"></i>
                  ${MySpaceShell.escapeHtml(unitStatus || 'unplanned')}
                </span>
              ` : ''}
            </div>
          ` : '';

          bodyHtml += `
            <div class="p-2.5 rounded-xl border-2 border-line bg-card shadow-hard-xs hover:-translate-y-0.5 transition-transform cursor-pointer" data-open-drawer="${safeClassAttr}">
              <div class="flex items-center justify-between gap-2 mb-1">
                <button type="button"
                  data-cycle-lesson="${safeClassAttr}"
                  data-lesson-index="${session.sequenceIndex}"
                  class="px-2 py-0.5 rounded-md text-[9px] font-heading font-bold uppercase tracking-wider border border-line shadow-hard-xs hover:brightness-105 ${statusMeta.cls}">
                  ${statusMeta.label}
                </button>
                <span class="font-mono text-[10px] font-bold text-ink-muted whitespace-nowrap">${MySpaceShell.escapeHtml(formatTime(inst.startTime))}</span>
              </div>
              <div class="text-xs font-bold leading-snug text-ink line-clamp-2">${MySpaceShell.escapeHtml(title)}</div>
              ${unitLabel}
            </div>
          `;
        });

        tasks.forEach((task) => {
          const isOverdue = task.deadline < todayStr;
          bodyHtml += `
            <div class="p-2.5 rounded-xl border-2 ${isOverdue ? 'border-pink bg-pink/10' : 'border-orange bg-orange/10'} flex items-start gap-2 cursor-pointer" data-open-drawer="${safeClassAttr}">
              <i data-lucide="${isOverdue ? 'alert-octagon' : 'alert-circle'}" class="w-4 h-4 mt-0.5 ${isOverdue ? 'text-pink-ink' : 'text-orange-ink'} flex-shrink-0"></i>
              <div class="min-w-0">
                <div class="text-xs font-bold leading-tight text-ink">${MySpaceShell.escapeHtml(task.text)}</div>
                <div class="text-[9px] font-extrabold uppercase tracking-wider mt-1 ${isOverdue ? 'text-pink-ink' : 'text-orange-ink'}">${isOverdue ? 'OVERDUE TASK' : 'DUE TODAY'}</div>
              </div>
            </div>
          `;
        });

        bodyHtml += '</div>';
      }

      bodyHtml += '</td>';
    });

    bodyHtml += '</tr>';
  });

  tbody.innerHTML = bodyHtml;
}

function renderCardHeader(className, color, stats, headerStatus) {
  const hasSkipped = stats.skipped > 0;
  return `
    <div class="card-header">
      <div class="card-color-strip" style="background:${safeHexColor(color)}"></div>
      <div class="card-title-area">
        <h3 class="font-heading font-bold truncate">${MySpaceShell.escapeHtml(className)}</h3>
        <div class="card-meta">
          <span class="font-mono">${stats.total} Lessons</span>
          ${hasSkipped ? `<span>•</span><span class="text-pink-ink flex items-center gap-1"><span class="skipped-dot"></span> ${stats.skipped} Skipped</span>` : ''}
          ${stats.covered > 0 ? `<span>•</span><span class="text-orange-ink">${stats.covered} Covered</span>` : ''}
        </div>
      </div>
      <div class="flex flex-col items-end gap-1.5 flex-shrink-0">
        <span class="px-2.5 py-1 rounded-lg text-[10px] font-heading font-bold uppercase tracking-wider border-2 border-line shadow-hard-xs ${headerStatus.cls}">
          ${headerStatus.label}
        </span>
        ${unitPlanningMode ? `
          <span class="px-2 py-0.5 rounded-md text-[9px] font-extrabold uppercase tracking-wider border ${stats.allPlanned ? 'bg-green/15 text-green-ink border-green/35' : 'bg-pink/15 text-pink-ink border-pink/35'}">
            ${stats.allPlanned ? 'Units Planned' : 'Planning Needed'}
          </span>
        ` : ''}
      </div>
    </div>
  `;
}

function renderAdminStrip(tasks) {
  const adminTotal = tasks.length;
  const adminPlanned = tasks.filter((t) => t.done).length;
  if (adminTotal === 0) return '';

  const todayStr = getTodayStr();
  return `
    <div class="card-section">
      <div class="card-section-label mb-1.5">
        <i data-lucide="layout-dashboard" class="w-3 h-3"></i>
        <span>Class Admin</span>
        <span class="ml-auto font-mono">${adminPlanned}/${adminTotal}</span>
      </div>
      <div class="flex gap-1 w-full h-2 mb-1.5">
        ${tasks.map((t) => {
          const isOverdue = !t.done && t.deadline && t.deadline < todayStr;
          const barCls = t.done ? 'bg-green' : (isOverdue ? 'bg-pink' : 'bg-surface-muted');
          return `<div class="flex-1 h-full rounded-sm border border-line-muted ${barCls}" title="${MySpaceShell.escapeAttr(t.text)}"></div>`;
        }).join('')}
      </div>
      <div class="flex justify-between w-full gap-1">
        ${tasks.map((t) => {
          const isOverdue = !t.done && t.deadline && t.deadline < todayStr;
          return `
            <span class="flex-1 text-[9px] leading-tight uppercase tracking-wider ${isOverdue ? 'text-pink-ink' : 'text-ink-muted'} font-extrabold truncate text-center" title="${MySpaceShell.escapeAttr(t.text)}">
              ${MySpaceShell.escapeHtml(t.text)}
            </span>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function renderNextUpSection(instances, mode, classSyllabus, className) {
  let quickHtml = '';
  const allEvents = loadScheduleEvents();
  const redDays = loadRedDays();
  const syllabusMap = loadClassUnits();

  if (mode === 'lessons') {
    const next3 = instances.filter((e) => isUpcoming(e.date)).slice(0, 3);
    quickHtml = next3.length > 0 ? `<div class="space-y-1.5 mt-2">` + next3.map((l) => {
      if (l.coveredBy) {
        return `
          <div class="flex items-center gap-2 opacity-80">
            <span class="px-1.5 py-0.5 rounded text-[9px] font-heading font-bold uppercase tracking-wider bg-orange text-on-orange border border-line flex-shrink-0">Covered</span>
            <span class="text-xs font-bold truncate flex-1 text-orange-ink">${MySpaceShell.escapeHtml(l.coveredBy)}</span>
            <span class="font-mono text-[10px] text-ink-muted font-bold whitespace-nowrap">${MySpaceShell.escapeHtml(formatDate(l.date))}</span>
          </div>
        `;
      }

      const session = window.Sync.getSessionForDate(className, l.date, allEvents, redDays, syllabusMap, l.startTime);
      const ls = session.lesson?.status || (session.lesson?.is_completed ? 'completed' : 'draft');
      const statusMeta = session.override_type
        ? getStatusBadgeMeta('override')
        : getStatusBadgeMeta(ls === 'completed' ? 'taught' : (ls === 'ready' ? 'ready' : 'draft'));
      const title = session.override_type || session.lesson?.lesson || 'No Lesson Planned';

      return `
        <div class="flex items-center gap-2">
          <span class="px-1.5 py-0.5 rounded text-[9px] font-heading font-bold uppercase tracking-wider border border-line flex-shrink-0 ${statusMeta.cls}">${statusMeta.label}</span>
          <span class="text-xs font-bold truncate flex-1 text-ink">${MySpaceShell.escapeHtml(title)}</span>
          <span class="font-mono text-[10px] text-ink-muted font-bold whitespace-nowrap">${MySpaceShell.escapeHtml(formatDate(l.date))}</span>
        </div>
      `;
    }).join('') + `</div>` : '<p class="text-xs text-ink-muted font-semibold py-1 italic">No upcoming lessons</p>';
  } else {
    const unitMap = {};
    classSyllabus.forEach((item) => {
      const u = item.unit || '(No Unit)';
      if (!unitMap[u]) unitMap[u] = { total: 0, completed: 0 };
      unitMap[u].total++;
      if (item.status === 'completed' || item.is_completed) unitMap[u].completed++;
    });

    const units = Object.keys(unitMap).slice(0, 3);
    quickHtml = units.length > 0 ? `<div class="space-y-1.5 mt-2">` + units.map((u) => {
      const uStats = unitMap[u];
      const done = uStats.completed === uStats.total;
      const badgeCls = done ? 'bg-green text-on-green' : 'bg-blue text-on-blue';
      const label = done ? 'Taught' : 'Active';

      return `
        <div class="flex items-center gap-2">
          <span class="px-1.5 py-0.5 rounded text-[9px] font-heading font-bold uppercase tracking-wider border border-line flex-shrink-0 ${badgeCls}">${label}</span>
          <span class="text-xs font-bold truncate flex-1 text-ink">${MySpaceShell.escapeHtml(u)}</span>
          <span class="font-mono text-[10px] text-ink-muted font-bold whitespace-nowrap">${uStats.total > 0 ? `${uStats.completed}/${uStats.total}` : ''}</span>
        </div>
      `;
    }).join('') + `</div>` : '<p class="text-xs text-ink-muted font-semibold py-1 italic">No active units</p>';
  }

  return `
    <div class="card-section pb-0 border-none">
      <div class="card-section-label">
        <i data-lucide="calendar" class="w-3 h-3"></i>
        <span>${mode === 'units' ? 'Syllabus Units' : 'Next Up'}</span>
      </div>
      <div>${quickHtml}</div>
    </div>
  `;
}

function createClassCard(className, color, stats) {
  const adminTasks = window.Sync.getAdminDataForClass(className, loadClassAdmin());
  const classSyllabus = loadClassUnits()[className] || [];
  const headerStatus = getHeaderStatusObj(stats);

  const card = document.createElement('div');
  card.className = `tracker-card ${stats.skipped > 0 ? 'has-skipped' : ''}`;
  card.setAttribute('data-class', className);
  card.setAttribute('data-color', color || '');
  card.onclick = () => openDrawer(className);

  card.innerHTML = `
    ${renderCardHeader(className, color, stats, headerStatus)}
    <div class="card-body">
      ${renderAdminStrip(adminTasks)}
      ${renderNextUpSection(stats.instances, currentMode, classSyllabus, className)}
    </div>
  `;

  return card;
}

function recalculateGlobalStats() {
  const allClasses = getUniqueClasses();
  const adminData = loadClassAdmin();
  const unitData = loadClassUnits();
  const todayStr = getTodayStr();
  const allEvents = loadScheduleEvents();
  const redDays = loadRedDays();

  const stats = {
    classes: 0,
    lessons: { total: 0, upcoming: 0, ready: 0, finished: 0, skipped: 0 },
    syllabus: { total: 0, finished: 0, unitsTotal: 0, unitsPlanned: 0 },
    admin: { total: 0, pending: 0, done: 0, overdue: 0 }
  };

  allClasses.forEach((cls) => {
    const cStats = getClassStats(cls.name);
    if (cStats.total > 0) {
      stats.classes++;
      stats.lessons.total += cStats.total;
      stats.lessons.ready += cStats.ready;
      stats.lessons.finished += cStats.taught;
      stats.lessons.skipped += cStats.skipped;
      stats.lessons.upcoming += cStats.upcoming;
    }

    const tasks = window.Sync.getAdminDataForClass(cls.name, adminData);
    if (tasks) {
      tasks.forEach((t) => {
        stats.admin.total++;
        if (t.done) stats.admin.done++;
        else {
          stats.admin.pending++;
          if (t.deadline && t.deadline < todayStr) stats.admin.overdue++;
        }
      });
    }

    const syllabus = unitData[cls.name] || [];
    stats.syllabus.total += syllabus.length;

    const activeUnitsInView = new Set();
    cStats.instances.forEach((evt) => {
      const session = window.Sync.getSessionForDate(cls.name, evt.date, allEvents, redDays, unitData, evt.startTime);
      if (session.lesson && session.lesson.unit) {
        activeUnitsInView.add(session.lesson.unit);
      }
    });

    stats.syllabus.unitsTotal += activeUnitsInView.size;
    activeUnitsInView.forEach((unitName) => {
      const firstLesson = syllabus.find((l) => (l.unit || '(No Unit)') === unitName);
      if (firstLesson && firstLesson.unitStatus === 'planned') {
        stats.syllabus.unitsPlanned++;
      }
    });

    syllabus.forEach((item) => {
      if (item.is_completed) stats.syllabus.finished++;
    });
  });

  updateGlobalStats(stats);
}

function updateGlobalStats(data) {
  const circ = 213.6;

  const l = data.lessons;
  const lpPct = l.total > 0 ? Math.round(((l.ready + l.finished) / l.total) * 100) : 0;
  const ringLessons = document.getElementById('ring-lessons');
  if (ringLessons) {
    ringLessons.style.strokeDashoffset = circ - (lpPct / 100) * circ;
    ringLessons.style.stroke = l.skipped > 0 ? 'var(--color-orange)' : 'var(--color-blue)';
  }
  const set = (id, val) => { const e = document.getElementById(id); if (e) e.textContent = val; };
  set('pct-lessons', `${lpPct}%`);
  set('stat-progress', `${l.ready + l.finished}/${l.total}`);
  set('stat-lessons-upcoming', l.upcoming);
  set('stat-lessons-ready', l.ready);
  set('stat-lessons-finished', l.finished);
  set('stat-lessons-skipped', l.skipped);

  const s = data.syllabus;
  const sPct = s.total > 0 ? Math.round((s.finished / s.total) * 100) : 0;
  const ringUnits = document.getElementById('ring-units');
  if (ringUnits) ringUnits.style.strokeDashoffset = circ - (sPct / 100) * circ;
  set('pct-units', `${sPct}%`);
  set('stat-units', `${s.finished}/${s.total}`);
  set('stat-units-draft', s.total);
  set('stat-units-finished', s.finished);
  set('stat-units-planned', s.unitsPlanned);

  const plannerWrapper = document.getElementById('stat-units-planned-wrapper');
  if (plannerWrapper) {
    plannerWrapper.classList.toggle('hidden', !(unitPlanningMode && s.unitsTotal > 0));
  }

  const a = data.admin;
  const aPct = a.total > 0 ? Math.round((a.done / a.total) * 100) : 0;
  const ringAdmin = document.getElementById('ring-admin');
  if (ringAdmin) {
    ringAdmin.style.strokeDashoffset = circ - (aPct / 100) * circ;
    ringAdmin.style.stroke = a.overdue > 0 ? 'var(--color-pink)' : 'var(--color-orange)';
  }
  set('pct-admin', `${aPct}%`);
  set('stat-admin', `${a.done}/${a.total}`);
  set('stat-admin-pending', a.pending);
  set('stat-admin-done', a.done);
  set('stat-admin-overdue', a.overdue);

  const overdueBadge = document.getElementById('stat-overdue-badge');
  if (overdueBadge) overdueBadge.classList.toggle('hidden', a.overdue <= 0);

  if (l.skipped > 0 && !window._skippedToasted) {
    const msg = `${l.skipped} skipped lesson${l.skipped > 1 ? 's' : ''} — past classes with no plan assigned.`;
    if (window.showToast) window.showToast(msg, 'warning');
    window._skippedToasted = true;
  }
}

function formatDate(dateStr) {
  const d = MySpaceShell.parseLocalDate(dateStr);
  if (!d) return dateStr || '';
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

function formatTime(timeStr) {
  if (!timeStr) return '';
  const [h, m] = timeStr.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${period}`;
}

/* ============================================
   FILTER & VIEW CONTROLS
   ============================================ */

function setFilter(mode) {
  currentFilter = mode;
  document.querySelectorAll('.toolbar-right .toolbar-btn').forEach((b) => b.classList.remove('active'));
  const btn = document.getElementById(`filter-${mode}`);
  if (btn) btn.classList.add('active');
  updateFilterLabel(mode);
  renderClassGrid();
  if (currentDrawerClass) openDrawer(currentDrawerClass);
}

function setView(view) {
  currentView = view;
  document.getElementById('view-cards')?.classList.toggle('active', view === 'cards');
  document.getElementById('view-table')?.classList.toggle('active', view === 'table');
  renderClassGrid();
}

function setMode(mode) {
  currentMode = mode;
  document.getElementById('mode-lessons')?.classList.toggle('active', mode === 'lessons');
  document.getElementById('mode-units')?.classList.toggle('active', mode === 'units');
  renderClassGrid();
}

function updateFilterLabel(mode) {
  const el = document.getElementById('filter-range-label');
  if (!el) return;
  if (mode === 'today') {
    const today = new Date();
    el.textContent = today.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
  } else if (mode === '3days') {
    const { start, end } = get3DaysRange();
    const fmt = (s) => MySpaceShell.parseLocalDate(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    el.textContent = `${fmt(start)} – ${fmt(end)}`;
  } else if (mode === 'week') {
    const { start, end } = getWeekRange();
    const fmt = (s) => MySpaceShell.parseLocalDate(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    el.textContent = `${fmt(start)} – ${fmt(end)}`;
  } else if (mode === 'month') {
    const now = new Date();
    el.textContent = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  } else {
    el.textContent = 'All lessons';
  }
}

/* ============================================
   DRAWER
   ============================================ */

function openDrawer(className) {
  currentDrawerClass = className;
  const drawerOverlay = document.getElementById('drawer-overlay');
  const drawerPanel = document.getElementById('drawer-panel');
  renderLessonsDrawer(className);

  if (drawerOverlay) drawerOverlay.classList.add('open');
  if (drawerPanel) drawerPanel.classList.add('open');
  if (window.lucide) lucide.createIcons();
}

function renderLessonsDrawer(className) {
  const allEvents = loadScheduleEvents();
  const redDays = loadRedDays();
  const syllabusMap = loadClassUnits();

  const classSyllabus = syllabusMap[className] || [];
  const adminTasks = window.Sync.getAdminDataForClass(className, loadClassAdmin()) || [];
  const instances = getClassInstances(className);
  const allInstances = getClassInstances_all(className);

  const drawerTitle = document.getElementById('drawer-title');
  const drawerSubtitle = document.getElementById('drawer-subtitle');
  const drawerBody = document.getElementById('drawer-body');

  if (drawerTitle) drawerTitle.textContent = className;
  if (drawerSubtitle) drawerSubtitle.textContent = `${instances.length} lessons • ${classSyllabus.length} planned`;

  const todayStr = getTodayStr();
  const safeClassAttr = MySpaceShell.escapeAttr(className);

  const adminHtml = adminTasks.map((task) => {
    const safeTaskId = MySpaceShell.escapeAttr(task.id);
    const isOverdue = task.deadline && !task.done && task.deadline < todayStr;
    return `
      <div class="flex flex-col mb-2 bg-card rounded-xl border-2 border-line-muted p-2.5">
        <div class="flex items-center justify-between group/task gap-2">
          <label class="chunky-check flex-1 min-w-0">
            <input type="checkbox" ${task.done ? 'checked' : ''} data-action="toggle-admin-task" data-class="${safeClassAttr}" data-task-id="${safeTaskId}">
            <div class="box"></div>
            <span class="text-xs font-bold text-ink truncate ${task.done ? 'line-through text-ink-muted' : ''}">${MySpaceShell.escapeHtml(task.text)}</span>
          </label>
          <div class="flex gap-1 items-center flex-shrink-0">
            <button type="button" data-action="toggle-deadline-panel" data-panel-id="ca-deadline-${safeTaskId}"
              class="p-1.5 text-ink-muted hover:text-blue-ink rounded-lg transition-colors" title="Set Deadline">
              <i data-lucide="calendar" class="w-4 h-4"></i>
            </button>
            <button type="button" data-action="delete-admin-task" data-class="${safeClassAttr}" data-task-id="${safeTaskId}"
              class="delete-btn p-1.5 rounded-lg transition-colors" title="Delete Task">
              <i data-lucide="trash-2" class="w-4 h-4"></i>
            </button>
          </div>
        </div>

        ${task.deadline && !task.done ? `
          <div class="ml-8 mt-1 font-mono text-[10px] font-bold ${isOverdue ? 'text-pink-ink' : 'text-ink-muted'}">
            <i data-lucide="clock" class="w-3 h-3 inline-block mr-0.5 align-text-bottom"></i>
            ${isOverdue ? 'Overdue: ' : 'Due: '}${MySpaceShell.escapeHtml(formatDate(task.deadline))}
          </div>
        ` : ''}

        <div id="ca-deadline-${safeTaskId}" class="hidden mt-2 ml-8 bg-surface-muted p-2.5 rounded-xl border-2 border-line-muted">
          <label class="block text-[10px] font-extrabold text-ink-muted uppercase tracking-widest mb-1">Deadline</label>
          <div class="flex items-center gap-2 mb-2">
            <input type="date" class="edit-input font-mono flex-1 py-1 px-2 text-xs"
              value="${MySpaceShell.escapeAttr(task.deadline || '')}"
              data-action="set-task-deadline" data-class="${safeClassAttr}" data-task-id="${safeTaskId}">
            <button type="button" data-action="clear-task-deadline" data-class="${safeClassAttr}" data-task-id="${safeTaskId}"
              class="text-[10px] font-extrabold text-ink-muted hover:text-pink-ink uppercase tracking-wider px-2 py-1">Clear</button>
          </div>
          <div class="flex flex-wrap gap-1.5">
            ${[1, 3, 7, 14].map((days) => `
              <button type="button" data-action="set-task-days" data-class="${safeClassAttr}" data-task-id="${safeTaskId}" data-days="${days}"
                class="px-2 py-1 bg-card border border-line-muted rounded-lg text-[10px] font-bold uppercase text-ink-muted hover:bg-blue hover:text-on-blue transition-colors">
                ${days === 7 ? '1 Week' : days === 14 ? '2 Weeks' : `${days} Day${days > 1 ? 's' : ''}`}
              </button>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }).join('');

  let html = `
    <div class="mb-8 p-4 md:p-5 bg-surface-muted border-2 border-line rounded-2xl relative overflow-hidden">
      <div class="absolute top-0 left-0 w-1.5 h-full bg-blue"></div>
      <div class="flex flex-col mb-3">
        <h4 class="font-heading text-base font-bold text-ink flex items-center gap-2">
          <i data-lucide="check-square" class="w-4 h-4 text-blue-ink"></i>
          <span>Class-Wide Tasks</span>
        </h4>
        <p class="text-xs text-ink-muted font-semibold mt-0.5">
          Things to do once for the whole class (e.g. print materials, set up gradebook)
        </p>
      </div>
      <div class="mb-3 flex gap-2">
        <input type="text" id="drawer-new-admin-input"
          class="edit-input flex-1 py-2 px-3 text-sm"
          placeholder="+ Add new task..."
          data-class="${safeClassAttr}">
        <button type="button" data-action="add-admin-task" data-class="${safeClassAttr}"
          class="btn-chunky px-4 py-2 bg-blue text-on-blue rounded-xl text-xs">Add</button>
      </div>
      <div class="space-y-1.5">
        ${adminHtml || '<p class="text-[11px] font-bold text-ink-muted uppercase tracking-widest text-center py-2">No tasks yet</p>'}
      </div>
    </div>
  `;

  const groupedSyllabus = {};
  classSyllabus.forEach((item, index) => {
    const u = item.unit || '(No Unit)';
    if (!groupedSyllabus[u]) groupedSyllabus[u] = [];
    groupedSyllabus[u].push({ ...item, originalIndex: index });
  });

  html += `
    <div class="mb-6">
      <div class="flex items-center justify-between mb-4">
        <h4 class="font-heading text-base font-bold text-ink">Syllabus</h4>
        <button type="button" data-action="add-unit" data-class="${safeClassAttr}"
          class="btn-chunky px-3 py-1.5 bg-blue text-on-blue rounded-xl text-xs">+ Add Unit</button>
      </div>
      <div class="space-y-5">
  `;

  if (Object.keys(groupedSyllabus).length === 0) {
    html += `
      <div class="ms-empty-state text-center py-8 px-4">
        <p class="text-xs text-ink-muted font-bold">No syllabus created yet. Add your first unit.</p>
      </div>
    `;
  } else {
    Object.entries(groupedSyllabus).forEach(([unitName, lessons]) => {
      const unitBaseIndex = parseInt(lessons[0]?.unitStartIndex || 1, 10);
      const unitStatus = lessons[0]?.unitStatus || 'unplanned';
      const isPlanned = unitStatus === 'planned';
      const safeUnitAttr = MySpaceShell.escapeAttr(unitName);

      html += `
        <div class="unit-group p-4 bg-card rounded-2xl border-2 border-line shadow-hard-sm">
          <div class="flex flex-wrap items-start justify-between mb-3 gap-2">
            <div class="flex-1 min-w-[200px] flex flex-col gap-2">
              <div class="flex items-center gap-2 bg-surface-muted px-3 py-1.5 rounded-xl border-2 border-line-muted focus-within:border-blue">
                <input type="text"
                  class="text-sm font-heading font-bold uppercase tracking-wide text-ink bg-transparent border-none outline-none w-full"
                  value="${safeUnitAttr}"
                  placeholder="Unit Name"
                  data-action="rename-unit" data-class="${safeClassAttr}" data-unit="${safeUnitAttr}">
                <div class="flex items-center gap-1 px-2 py-0.5 bg-card rounded-lg border border-line-muted flex-shrink-0">
                  <span class="text-[9px] font-extrabold uppercase text-ink-muted">L#</span>
                  <input type="number"
                    class="w-9 bg-transparent border-none font-mono text-xs font-bold text-blue-ink p-0 text-center outline-none"
                    value="${unitBaseIndex}"
                    data-action="unit-start-index" data-class="${safeClassAttr}" data-unit="${safeUnitAttr}">
                </div>
              </div>

              ${unitPlanningMode ? `
                <div class="flex items-center gap-2 pl-1">
                  <span class="text-[10px] font-extrabold uppercase tracking-wider text-ink-muted">Unit Planning:</span>
                  <button type="button" data-action="toggle-unit-status" data-class="${safeClassAttr}" data-unit="${safeUnitAttr}"
                    class="flex items-center gap-1.5 px-2.5 py-1 rounded-xl border-2 border-line font-heading font-bold uppercase text-[10px] tracking-wider transition-all ${isPlanned ? 'bg-green text-on-green' : 'bg-surface-muted text-ink-muted'}">
                    <i data-lucide="${isPlanned ? 'check-circle' : 'circle'}" class="w-3 h-3"></i>
                    <span>${MySpaceShell.escapeHtml(unitStatus)}</span>
                  </button>
                </div>
              ` : ''}
            </div>

            <div class="flex items-center gap-2">
              <button type="button" data-action="add-lesson" data-class="${safeClassAttr}" data-unit="${safeUnitAttr}"
                class="btn-chunky px-3 py-1.5 bg-surface-muted text-ink rounded-xl text-[10px]">+ Lesson</button>
              <button type="button" data-action="delete-unit" data-class="${safeClassAttr}" data-unit="${safeUnitAttr}"
                class="p-1.5 rounded-lg text-ink-muted hover:text-on-pink hover:bg-pink border-2 border-transparent hover:border-line transition-all"
                title="Delete Unit" aria-label="Delete Unit">
                <i data-lucide="trash-2" class="w-4 h-4"></i>
              </button>
            </div>
          </div>

          <div class="space-y-2">
      `;

      lessons.forEach((item, i) => {
        const index = item.originalIndex;
        const inst = allInstances[index];
        const isCovered = inst && inst.coveredBy;
        const dateHtml = inst
          ? `<span class="font-mono text-[10px] font-bold text-ink-muted ml-1 whitespace-nowrap flex items-center gap-1"><i data-lucide="calendar" class="w-3 h-3"></i>${MySpaceShell.escapeHtml(formatDate(inst.date))}</span>`
          : '';

        if (isCovered) {
          html += `
            <div class="flex items-center gap-3 p-2.5 bg-orange/15 border-2 border-orange/40 rounded-xl">
              <span class="flex-shrink-0 w-16 py-1.5 rounded-xl text-[10px] font-heading font-bold uppercase tracking-wider text-center bg-orange text-on-orange border-2 border-line">Cover</span>
              <div class="flex-1 min-w-0 flex items-center gap-2.5 flex-wrap">
                <span class="font-mono text-xs font-bold text-ink-muted w-8 flex-shrink-0 text-center bg-surface-muted py-1 rounded-md border border-line-muted">${unitBaseIndex + i}</span>
                <span class="text-sm font-bold text-orange-ink flex items-center gap-1.5 truncate">
                  <i data-lucide="user-check" class="w-3.5 h-3.5 flex-shrink-0"></i>
                  <span class="truncate">${MySpaceShell.escapeHtml(inst.coveredBy)}</span>
                </span>
                ${dateHtml}
              </div>
            </div>
          `;
          return;
        }

        const resolvedStatus = item.status || (item.is_completed ? 'completed' : 'not_ready');
        const statusMap = {
          not_ready: { label: 'Draft', cls: 'bg-surface-muted text-ink-muted' },
          ready: { label: 'Ready', cls: 'bg-blue text-on-blue' },
          completed: { label: 'Done', cls: 'bg-green text-on-green' }
        };
        const s = statusMap[resolvedStatus] || statusMap.not_ready;

        html += `
          <div class="flex items-center gap-2.5 p-2.5 bg-surface-muted border-2 border-line-muted rounded-xl group/lesson hover:border-line transition-colors">
            <button type="button" data-action="cycle-lesson" data-class="${safeClassAttr}" data-index="${index}"
              class="flex-shrink-0 w-16 py-1.5 rounded-xl text-[10px] font-heading font-bold uppercase tracking-wider border-2 border-line shadow-hard-xs active:translate-y-0.5 ${s.cls}">
              ${s.label}
            </button>
            <span class="font-mono text-xs font-bold text-ink-muted w-8 flex-shrink-0 text-center bg-card py-1 rounded-md border border-line-muted">
              ${unitBaseIndex + i}
            </span>
            <input type="text"
              class="edit-input flex-1 min-w-0 py-1 px-2 text-sm bg-card"
              value="${MySpaceShell.escapeAttr(item.lesson || '')}"
              placeholder="Lesson Name"
              data-action="rename-lesson" data-class="${safeClassAttr}" data-index="${index}">
            ${dateHtml}
            <button type="button" data-action="delete-lesson" data-class="${safeClassAttr}" data-index="${index}"
              class="p-1.5 text-ink-muted hover:text-pink-ink rounded-lg transition-colors flex-shrink-0"
              title="Delete Lesson" aria-label="Delete Lesson">
              <i data-lucide="trash-2" class="w-4 h-4"></i>
            </button>
          </div>
        `;
      });

      html += '</div></div>';
    });
  }

  html += '</div></div>';

  if (drawerBody) {
    drawerBody.innerHTML = html;
    if (window.lucide) lucide.createIcons({ root: drawerBody });
  }
}

function closeDrawer() {
  currentDrawerClass = null;
  document.getElementById('drawer-overlay')?.classList.remove('open');
  document.getElementById('drawer-panel')?.classList.remove('open');
}

function bindDelegatedEvents() {
  const tableView = document.getElementById('class-table-view');
  if (tableView) {
    tableView.addEventListener('click', (e) => {
      const cycleBtn = e.target.closest('[data-cycle-lesson]');
      if (cycleBtn) {
        e.stopPropagation();
        const cls = cycleBtn.getAttribute('data-cycle-lesson');
        const idx = parseInt(cycleBtn.getAttribute('data-lesson-index'), 10);
        if (!Number.isNaN(idx) && idx >= 0) {
          cycleSyllabusLessonStatus(cls, idx);
        }
        return;
      }

      const drawerTrigger = e.target.closest('[data-open-drawer]');
      if (drawerTrigger) {
        openDrawer(drawerTrigger.getAttribute('data-open-drawer'));
      }
    });
  }

  const drawerBody = document.getElementById('drawer-body');
  if (drawerBody) {
    drawerBody.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.getAttribute('data-action');
      const cls = btn.getAttribute('data-class');
      const taskId = btn.getAttribute('data-task-id');
      const unit = btn.getAttribute('data-unit');
      const idx = parseInt(btn.getAttribute('data-index') ?? '-1', 10);

      if (action === 'toggle-deadline-panel') {
        document.getElementById(btn.getAttribute('data-panel-id'))?.classList.toggle('hidden');
      } else if (action === 'delete-admin-task') {
        deleteClassAdminTask(cls, taskId);
      } else if (action === 'clear-task-deadline') {
        setTaskDeadline(cls, taskId, '');
      } else if (action === 'set-task-days') {
        setTaskDeadlineDays(cls, taskId, parseInt(btn.getAttribute('data-days'), 10));
      } else if (action === 'add-admin-task') {
        const input = document.getElementById('drawer-new-admin-input');
        if (input && input.value.trim()) {
          addClassAdminTask(cls, input.value);
          input.value = '';
        }
      } else if (action === 'add-unit') {
        addSyllabusUnit(cls);
      } else if (action === 'toggle-unit-status') {
        toggleSyllabusUnitStatus(cls, unit);
      } else if (action === 'add-lesson') {
        addSyllabusLesson(cls, unit);
      } else if (action === 'delete-unit') {
        deleteSyllabusUnit(cls, unit);
      } else if (action === 'cycle-lesson') {
        cycleSyllabusLessonStatus(cls, idx);
      } else if (action === 'delete-lesson') {
        deleteSyllabusLesson(cls, idx);
      }
    });

    drawerBody.addEventListener('change', (e) => {
      const target = e.target.closest('[data-action]');
      if (!target) return;
      const action = target.getAttribute('data-action');
      const cls = target.getAttribute('data-class');
      const taskId = target.getAttribute('data-task-id');
      const unit = target.getAttribute('data-unit');
      const idx = parseInt(target.getAttribute('data-index') ?? '-1', 10);

      if (action === 'toggle-admin-task') {
        toggleClassAdminTask(cls, taskId, target.checked);
      } else if (action === 'set-task-deadline') {
        setTaskDeadline(cls, taskId, target.value);
      } else if (action === 'rename-unit') {
        updateSyllabusUnitName(cls, unit, target.value);
      } else if (action === 'unit-start-index') {
        updateSyllabusUnitStartIndex(cls, unit, target.value);
      } else if (action === 'rename-lesson') {
        updateSyllabusLesson(cls, idx, 'lesson', target.value);
      }
    });

    drawerBody.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.id === 'drawer-new-admin-input') {
        const cls = e.target.getAttribute('data-class');
        if (e.target.value.trim()) {
          addClassAdminTask(cls, e.target.value);
          e.target.value = '';
        }
      }
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && currentDrawerClass) {
      closeDrawer();
    }
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  MySpaceShell.init({
    appId: 'admin-tracker',
    title: 'Admin Tracker',
    subtitle: 'Syllabus & Lesson Readiness',
    icon: 'clipboard-check',
    accent: 'blue',
    themeKey: 'theme_admin-tracker',
    cloudSettingsSection: 'admin_tracker'
  });

  await requirePro();

  bindDelegatedEvents();
  renderClassGrid();
  updateFilterLabel(currentFilter);
  if (window.lucide) lucide.createIcons();

  window._syncRerender = () => {
    unitPlanningMode = localStorage.getItem('kk_unit_planning_mode') === 'true';
    updatePlanningModeUI();
    renderClassGrid();
    if (currentDrawerClass) renderLessonsDrawer(currentDrawerClass);
  };

  if (window.Sync && Sync.isCloudMode()) {
    try {
      const user = await getUser();
      if (user && !user.is_sandbox) {
        await Sync.handleFirstCloudLogin(user.id);
      } else {
        Sync.setSyncBadge('local');
      }
    } catch (err) {
      console.error('[Admin] Cloud init failed:', err);
      Sync.setSyncBadge('error');
    }
  } else if (window.Sync) {
    Sync.setSyncBadge('local');
  }
});

window.addEventListener('storage', (e) => {
  if (['schedule_events', 'schedule_red_days', 'schedule_class_admin', 'schedule_class_units', 'schedule_promoted_instances'].includes(e.key)) {
    renderClassGrid();
    if (currentDrawerClass) renderLessonsDrawer(currentDrawerClass);
  }
});

/* ============================================
   CLASS ADMIN ACTIONS
   ============================================ */

function addClassAdminTask(className, text) {
  if (!text.trim()) return;
  const data = loadClassAdmin();
  if (!data[className]) data[className] = [];
  data[className].push({
    id: (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now().toString(),
    text: text.trim(),
    done: false,
    deadline: null
  });
  saveClassAdmin(data);
  renderLessonsDrawer(className);
  renderClassGrid();
}

function toggleClassAdminTask(className, taskId, isDone) {
  const data = loadClassAdmin();
  const tasks = data[className] || [];
  const task = tasks.find((t) => t.id === taskId);
  if (task) task.done = isDone;
  saveClassAdmin(data);
  renderLessonsDrawer(className);
  renderClassGrid();
}

function deleteClassAdminTask(className, taskId) {
  const data = loadClassAdmin();
  const tasks = data[className] || [];
  data[className] = tasks.filter((t) => t.id !== taskId);
  saveClassAdmin(data);
  renderLessonsDrawer(className);
  renderClassGrid();
}

function setTaskDeadline(className, taskId, dateStr) {
  const data = loadClassAdmin();
  const tasks = data[className] || [];
  const task = tasks.find((t) => t.id === taskId);
  if (task) task.deadline = dateStr || null;
  saveClassAdmin(data);
  renderLessonsDrawer(className);
  renderClassGrid();
}

function setTaskDeadlineDays(className, taskId, days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  setTaskDeadline(className, taskId, getDayString(d));
}

/* ============================================
   SYLLABUS CRUD
   ============================================ */

function addSyllabusLesson(className, unitName = '(No Unit)') {
  const data = loadClassUnits();
  if (!data[className]) data[className] = [];

  const unitLessons = data[className].filter((l) => l.unit === unitName);
  const firstLesson = unitLessons[0];
  const unitBaseIndex = parseInt(firstLesson?.unitStartIndex || 1, 10);
  const lessonNumber = unitBaseIndex + unitLessons.length;

  data[className].push({
    index: data[className].length,
    unit: unitName,
    lesson: `Lesson ${lessonNumber}`,
    status: 'not_ready'
  });

  saveClassUnits(data);
  renderLessonsDrawer(className);
  renderClassGrid();
}

async function addSyllabusUnit(className) {
  const unitName = await window.showPrompt('Enter unit name:');
  if (unitName && unitName.trim()) {
    addSyllabusLesson(className, unitName.trim());
  }
}

function updateSyllabusUnitName(className, oldUnitName, newUnitName) {
  if (!newUnitName.trim()) return;
  const data = loadClassUnits();
  if (data[className]) {
    data[className].forEach((item) => {
      if (item.unit === oldUnitName) item.unit = newUnitName.trim();
    });
    saveClassUnits(data);
    renderLessonsDrawer(className);
    renderClassGrid();
  }
}

function updateSyllabusUnitStartIndex(className, unitName, newStart) {
  const val = parseInt(newStart, 10);
  if (Number.isNaN(val)) return;
  const data = loadClassUnits();
  if (data[className]) {
    const firstLesson = data[className].find((item) => item.unit === unitName);
    if (firstLesson) {
      firstLesson.unitStartIndex = val;
      saveClassUnits(data);
      renderLessonsDrawer(className);
      renderClassGrid();
    }
  }
}

function toggleSyllabusUnitStatus(className, unitName) {
  const data = loadClassUnits();
  if (data[className]) {
    const firstLesson = data[className].find((item) => item.unit === unitName);
    if (firstLesson) {
      const current = firstLesson.unitStatus || 'unplanned';
      firstLesson.unitStatus = current === 'planned' ? 'unplanned' : 'planned';
      saveClassUnits(data);
      renderLessonsDrawer(className);
      renderClassGrid();
    }
  }
}

function toggleUnitPlanningMode() {
  unitPlanningMode = !unitPlanningMode;
  localStorage.setItem('kk_unit_planning_mode', unitPlanningMode);
  updatePlanningModeUI();
  renderClassGrid();

  if (window.Sync) {
    Sync.fireCloudSave(async (userId) => {
      await Sync.cloudSaveSettings(userId, {
        admin_tracker: {
          unitPlanningMode,
          theme: localStorage.getItem('theme_admin-tracker')
        }
      });
    });
  }
}

function updatePlanningModeUI() {
  const btn = document.getElementById('unit-planning-toggle');
  if (!btn) return;
  btn.className = `flex items-center gap-1.5 px-3 py-2 rounded-xl border-2 border-line text-[11px] font-heading font-bold uppercase tracking-wider shadow-hard-xs transition-all hover:-translate-y-0.5 ${
    unitPlanningMode ? 'bg-orange text-on-orange' : 'bg-card text-ink'
  }`;
  btn.innerHTML = `<i data-lucide="layers" class="w-3.5 h-3.5"></i> <span>Unit Planning: ${unitPlanningMode ? 'ON' : 'OFF'}</span>`;
  if (window.lucide) lucide.createIcons({ root: btn });
}

async function deleteSyllabusUnit(className, unitName) {
  if (!(await window.showConfirm(`Are you sure you want to delete "${unitName}" and all its lessons?`))) return;
  const data = loadClassUnits();
  if (data[className]) {
    data[className] = data[className].filter((item) => item.unit !== unitName);
    data[className].forEach((item, i) => { item.index = i; });
    saveClassUnits(data);
    renderLessonsDrawer(className);
    renderClassGrid();
  }
}

function cycleSyllabusLessonStatus(className, index) {
  const data = loadClassUnits();
  if (data[className] && data[className][index]) {
    const currentStatus = data[className][index].status || (data[className][index].is_completed ? 'completed' : 'not_ready');
    const statuses = ['not_ready', 'ready', 'completed'];
    const nextStatus = statuses[(statuses.indexOf(currentStatus) + 1) % statuses.length];
    data[className][index].status = nextStatus;
    data[className][index].is_completed = nextStatus === 'completed';
    saveClassUnits(data);
    renderLessonsDrawer(className);
    renderClassGrid();
  }
}

function updateSyllabusLesson(className, index, field, value) {
  const data = loadClassUnits();
  if (data[className] && data[className][index]) {
    data[className][index][field] = value;
    saveClassUnits(data);
    renderLessonsDrawer(className);
    renderClassGrid();
  }
}

async function deleteSyllabusLesson(className, index) {
  const data = loadClassUnits();
  if (data[className] && data[className][index]) {
    const lessonName = data[className][index].lesson || 'this lesson';
    if (!(await window.showConfirm(`Are you sure you want to delete "${lessonName}"?`))) return;
    const deletedLesson = data[className][index];
    const unitOfDeleted = deletedLesson?.unit;
    const oldUnitStart = deletedLesson?.unitStartIndex;

    data[className].splice(index, 1);

    if (oldUnitStart !== undefined) {
      const nextFirst = data[className].find((item) => item.unit === unitOfDeleted);
      if (nextFirst) nextFirst.unitStartIndex = oldUnitStart;
    }

    data[className].forEach((item, i) => { item.index = i; });
    saveClassUnits(data);
    renderLessonsDrawer(className);
    renderClassGrid();
  }
}

function toggleTheme() {
  return MySpaceShell.toggleDarkMode();
}
