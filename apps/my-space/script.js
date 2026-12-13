/* ============================================
   DASHBOARD SCRIPT — My Space Landing Page
   ============================================ */

const State = {
  schedule: [],
  tasks: [],
  admin: {},
  classData: {},
  redDays: []
};

const StorageUtil = {
  load(key, fallback = null) {
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : fallback;
    } catch (e) {
      console.warn(`[MySpace] Error loading ${key}:`, e);
      return fallback;
    }
  }
};

function updateDateLabel() {
  const dateEl = document.getElementById('widget-date');
  if (dateEl) {
    const now = new Date();
    dateEl.textContent = now.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  }
}

async function init() {
  MySpaceShell.init({
    appId: 'myspace-home',
    title: 'My Space Dashboard',
    subtitle: 'Your Personal Teaching Hub',
    icon: 'layout-dashboard',
    accent: 'blue',
    themeKey: 'theme_myspace-home'
  });

  updateDateLabel();
  await requirePro();

  loadData();
  renderAll();

  window._syncRerender = () => {
    loadData();
    renderAll();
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
      console.error('[MySpace] Cloud init failed:', err);
      Sync.setSyncBadge('error');
    }
  } else if (window.Sync) {
    Sync.setSyncBadge('local');
  }
}

function loadData() {
  const masters = StorageUtil.load('schedule_events', []);
  const promoted = StorageUtil.load('schedule_promoted_instances', []);
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date(todayStart);
  todayEnd.setHours(23, 59, 59, 999);
  const todayStr = MySpaceShell.getDayStr(todayStart);

  const eventMap = new Map();

  // Add masters scheduled for today
  masters.forEach((m) => {
    if (m.date === todayStr) {
      eventMap.set(m.id, m);
    }
    if (m.recurrence && m.recurrence !== 'none' && window.Sync) {
      const clones = Sync.generateRecurrences(m, todayStart, todayEnd);
      clones.forEach((c) => eventMap.set(c.id, c));
    }
  });

  // Overlay promoted instances targeting today (e.g., rescheduled to today or edited)
  promoted.forEach((p) => {
    if (p.date === todayStr) {
      eventMap.set(p.id, p);
    } else if (eventMap.has(p.id)) {
      // Promoted instance moved off today
      eventMap.delete(p.id);
    }
  });

  State.schedule = Array.from(eventMap.values());
  State.redDays = StorageUtil.load('schedule_red_days', []);
  State.tasks = StorageUtil.load('klasskit_tasks', []);
  State.admin = StorageUtil.load('schedule_class_admin', {});
  State.classData = StorageUtil.load('prog_my-class', {});
}

function renderAll() {
  renderSchedule();
  renderTasks();
  renderAdmin();
  renderClass();
  updateShortcutCounts();
}

function getCurrentMinutes() {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

function toMinutes(timeStr) {
  if (!timeStr || !timeStr.includes(':')) return -1;
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

function renderSchedule() {
  const container = document.getElementById('schedule-widget-content');
  const noteEl = document.getElementById('schedule-summary-note');
  if (!container) return;

  const todayStr = MySpaceShell.getDayStr(new Date());
  const isRedDay = State.redDays.includes(todayStr);

  const todayEvents = State.schedule
    .filter((e) => e.date === todayStr)
    .filter((e) => !(isRedDay && e.isRecurrence))
    .sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));

  const nowMins = getCurrentMinutes();
  let nextFound = false;

  if (noteEl) {
    if (isRedDay) {
      noteEl.textContent = 'Marked as Day Off / Holiday';
    } else if (todayEvents.length === 0) {
      noteEl.textContent = 'No sessions scheduled today';
    } else {
      noteEl.textContent = `${todayEvents.length} session${todayEvents.length !== 1 ? 's' : ''} today`;
    }
  }

  if (todayEvents.length === 0) {
    container.innerHTML = `
      <div class="ms-empty-state flex flex-col items-center justify-center py-10 px-6 text-center">
        <div class="w-12 h-12 rounded-2xl bg-orange/15 border-2 border-orange/35 text-orange-ink flex items-center justify-center mb-3">
          <i data-lucide="${isRedDay ? 'palmtree' : 'calendar-x'}" class="w-6 h-6"></i>
        </div>
        <p class="font-heading font-bold text-sm uppercase tracking-wider text-ink">
          ${isRedDay ? 'Holiday / Off Day' : 'No classes scheduled today'}
        </p>
        <p class="text-xs font-semibold text-ink-muted mt-1">
          ${isRedDay ? 'Recurring sessions are paused for this date.' : 'Add sessions in My Schedule to see your daily timeline.'}
        </p>
      </div>
    `;
  } else {
    container.innerHTML = todayEvents.map((evt) => {
      const startM = toMinutes(evt.startTime);
      const endM = toMinutes(evt.endTime);
      const isNow = startM !== -1 && endM !== -1 && nowMins >= startM && nowMins < endM;
      const isNext = !isNow && !nextFound && startM > nowMins;
      if (isNext) nextFound = true;

      const color = /^#[0-9a-fA-F]{3,8}$/.test(evt.color || '') ? evt.color : 'var(--color-blue)';
      const safeName = MySpaceShell.escapeHtml(evt.name || 'Untitled');
      const safeRoom = MySpaceShell.escapeHtml(evt.room || 'No Room');
      const safeType = MySpaceShell.escapeHtml(evt.typeId || 'class');
      const safeCovered = evt.coveredBy ? MySpaceShell.escapeHtml(evt.coveredBy) : '';

      let statusPill = '';
      if (safeCovered) {
        statusPill = `<span class="px-2 py-0.5 rounded-md bg-orange/15 text-orange-ink border border-orange/35 text-[10px] font-extrabold uppercase">Covered: ${safeCovered}</span>`;
      } else if (isNow) {
        statusPill = '<span class="px-2 py-0.5 rounded-md bg-blue text-on-blue text-[10px] font-extrabold uppercase">Now</span>';
      } else if (isNext) {
        statusPill = '<span class="px-2 py-0.5 rounded-md bg-green/15 text-green-ink border border-green/35 text-[10px] font-extrabold uppercase">Next Up</span>';
      }

      return `
        <div class="schedule-item group ${isNow ? 'is-now' : ''} ${safeCovered ? 'opacity-70' : ''}">
          <div class="time-slot">
            <div>${MySpaceShell.escapeHtml(formatTime(evt.startTime))}</div>
            <div class="text-[10px] text-ink-muted font-semibold">${MySpaceShell.escapeHtml(formatTime(evt.endTime))}</div>
          </div>
          <div class="w-1.5 self-stretch rounded-full flex-shrink-0" style="background-color: ${color}"></div>
          <div class="class-info">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="class-name truncate">${safeName}</span>
              ${statusPill}
            </div>
            <div class="class-meta">
              <span class="inline-flex items-center gap-1">
                <i data-lucide="map-pin" class="w-3 h-3"></i>
                ${safeRoom}
              </span>
              <span aria-hidden="true">•</span>
              <span class="uppercase tracking-wider">${safeType}</span>
            </div>
          </div>
          <button type="button" onclick="MySpaceShell.navigate('schedule')"
            class="ms-icon-btn w-8 h-8 opacity-75 group-hover:opacity-100"
            title="View in Schedule" aria-label="View in Schedule">
            <i data-lucide="arrow-up-right" class="w-4 h-4"></i>
          </button>
        </div>
      `;
    }).join('');
  }

  if (window.lucide) lucide.createIcons({ root: container });
}

function toggleDashboardTask(taskId) {
  let updated = false;
  State.tasks = State.tasks.map((t) => {
    if (String(t.id) === String(taskId)) {
      updated = true;
      return { ...t, completed: !t.completed };
    }
    return t;
  });

  if (!updated) return;
  localStorage.setItem('klasskit_tasks', JSON.stringify(State.tasks));

  if (window.Sync && Sync.isCloudMode()) {
    Sync.fireCloudSave(async (userId) => {
      await Sync.cloudSaveTasks(userId, State.tasks);
    });
  }

  renderTasks();
  updateShortcutCounts();
}

function renderTasks() {
  const container = document.getElementById('tasks-widget-content');
  if (!container) return;

  const prioOrder = { high: 0, medium: 1, low: 2 };
  const incompleteTasks = State.tasks
    .filter((t) => !t.completed)
    .sort((a, b) => (prioOrder[a.priority] ?? 2) - (prioOrder[b.priority] ?? 2))
    .slice(0, 5);

  if (incompleteTasks.length === 0) {
    container.innerHTML = `
      <div class="ms-empty-state flex flex-col items-center justify-center py-8 px-4 text-center">
        <div class="w-10 h-10 rounded-xl bg-green/15 border-2 border-green/35 text-green-ink flex items-center justify-center mb-2">
          <i data-lucide="check-circle-2" class="w-5 h-5"></i>
        </div>
        <p class="font-heading font-bold text-xs uppercase tracking-widest text-ink">All caught up!</p>
        <p class="text-[11px] font-semibold text-ink-muted mt-1">No active personal tasks remaining.</p>
      </div>
    `;
  } else {
    const badgeStyles = {
      high: 'bg-pink/15 text-pink-ink border-pink/35',
      medium: 'bg-orange/15 text-orange-ink border-orange/35',
      low: 'bg-blue/15 text-blue-ink border-blue/35'
    };

    container.innerHTML = incompleteTasks.map((t) => {
      const prio = ['high', 'medium', 'low'].includes(t.priority) ? t.priority : 'low';
      const safeText = MySpaceShell.escapeHtml(t.text || '');
      const safeId = MySpaceShell.escapeAttr(t.id);

      return `
        <div class="dashboard-task-item">
          <button type="button"
            class="dash-task-check text-ink-muted"
            data-dash-task-toggle="${safeId}"
            title="Mark task complete"
            aria-label="Mark task complete">
            <i data-lucide="check" class="w-3.5 h-3.5 opacity-0 hover:opacity-100"></i>
          </button>
          <button type="button"
            onclick="MySpaceShell.navigate('tasks')"
            class="flex-1 min-w-0 text-left font-bold text-sm text-ink truncate hover:underline">
            ${safeText}
          </button>
          <span class="px-2 py-0.5 rounded-md border text-[10px] font-extrabold uppercase tracking-wider flex-shrink-0 ${badgeStyles[prio]}">
            ${MySpaceShell.escapeHtml(prio)}
          </span>
        </div>
      `;
    }).join('');

    container.querySelectorAll('[data-dash-task-toggle]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleDashboardTask(btn.getAttribute('data-dash-task-toggle'));
      });
    });
  }

  if (window.lucide) lucide.createIcons({ root: container });
}

function renderAdmin() {
  const container = document.getElementById('admin-widget-content');
  const badge = document.getElementById('admin-alert-badge');
  if (!container) return;

  const todayStr = MySpaceShell.getDayStr(new Date());
  const alerts = Object.entries(State.admin)
    .map(([className, tasks]) => {
      const list = Array.isArray(tasks) ? tasks : [];
      const pending = list.filter((t) => !t.done).length;
      const overdue = list.filter((t) => !t.done && t.deadline && t.deadline < todayStr).length;
      return { name: className, pending, overdue };
    })
    .filter((a) => a.pending > 0)
    .sort((a, b) => b.overdue - a.overdue || b.pending - a.pending);

  const totalPending = alerts.reduce((sum, a) => sum + a.pending, 0);
  const totalOverdue = alerts.reduce((sum, a) => sum + a.overdue, 0);

  if (badge) {
    if (totalOverdue > 0) {
      badge.className = 'ms-badge bg-pink text-on-pink';
      badge.textContent = `${totalOverdue} Overdue`;
    } else if (totalPending > 0) {
      badge.className = 'ms-badge bg-orange/15 text-orange-ink border-orange/35';
      badge.textContent = `${totalPending} Pending`;
    } else {
      badge.className = 'ms-badge bg-green/15 text-green-ink border-green/35';
      badge.textContent = 'All Clear';
    }
  }

  if (alerts.length === 0) {
    container.innerHTML = `
      <div class="ms-empty-state flex items-center gap-3 p-4">
        <div class="w-9 h-9 rounded-xl bg-green/15 border-2 border-green/35 text-green-ink flex items-center justify-center flex-shrink-0">
          <i data-lucide="check-circle-2" class="w-5 h-5"></i>
        </div>
        <div>
          <p class="text-sm font-extrabold text-ink">All class planning is up to date!</p>
          <p class="text-xs font-semibold text-ink-muted">No pending admin checklists across your classes.</p>
        </div>
      </div>
    `;
  } else {
    container.innerHTML = alerts.slice(0, 4).map((a) => `
      <button type="button" onclick="MySpaceShell.navigate('admin-tracker')"
        class="w-full flex items-center justify-between p-3 rounded-xl bg-surface-muted border-2 border-line-muted hover:border-line transition-colors text-left">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-9 h-9 rounded-xl ${a.overdue > 0 ? 'bg-pink text-on-pink' : 'bg-blue text-on-blue'} border-2 border-line flex items-center justify-center flex-shrink-0 shadow-hard-xs">
            <i data-lucide="clipboard-list" class="w-4 h-4"></i>
          </div>
          <div class="min-w-0">
            <div class="text-sm font-extrabold text-ink truncate">${MySpaceShell.escapeHtml(a.name)}</div>
            <div class="text-[11px] font-bold ${a.overdue > 0 ? 'text-pink-ink' : 'text-blue-ink'} uppercase tracking-wider">
              ${a.pending} pending${a.overdue > 0 ? ` • ${a.overdue} overdue` : ''}
            </div>
          </div>
        </div>
        <i data-lucide="chevron-right" class="w-4 h-4 text-ink-muted flex-shrink-0"></i>
      </button>
    `).join('');
  }

  if (window.lucide) lucide.createIcons({ root: container });
}

function renderClass() {
  const container = document.getElementById('class-widget-content');
  if (!container) return;

  const classes = State.classData.classes || {};
  const classList = Object.keys(classes);

  if (classList.length === 0) {
    container.innerHTML = `
      <div class="ms-empty-state p-6 text-center flex flex-col items-center gap-3">
        <div class="w-11 h-11 rounded-2xl bg-green/15 border-2 border-green/35 text-green-ink flex items-center justify-center">
          <i data-lucide="users" class="w-5 h-5"></i>
        </div>
        <p class="text-xs font-extrabold text-ink-muted uppercase tracking-wider leading-relaxed">
          No students tracked yet.<br>Open My Class to build your rosters.
        </p>
        <button type="button" onclick="MySpaceShell.navigate('my-class')"
          class="btn-chunky bg-green text-on-green text-xs px-4 py-2 rounded-xl">
          Open My Class
        </button>
      </div>
    `;
    if (window.lucide) lucide.createIcons({ root: container });
    return;
  }

  let totalStudents = 0;
  let totalReflections = 0;
  let maxStars = -1;
  let topStudent = null;

  classList.forEach((c) => {
    const data = classes[c];
    const students = data.students || [];
    totalStudents += students.length;
    totalReflections += data.reflections?.length || 0;

    students.forEach((s) => {
      const stars = s.stars || 0;
      if (stars > maxStars) {
        maxStars = stars;
        topStudent = { ...s, className: c };
      }
    });
  });

  const topLabel = topStudent ? MySpaceShell.escapeHtml(topStudent.nick || topStudent.name || '?') : '';
  const topClass = topStudent ? MySpaceShell.escapeHtml(topStudent.className || '') : '';

  container.innerHTML = `
    <div class="space-y-3">
      <div class="grid grid-cols-2 gap-3">
        <div class="p-3.5 rounded-2xl bg-blue/10 border-2 border-blue/30">
          <div class="font-mono text-2xl font-bold text-blue-ink">${totalStudents}</div>
          <div class="text-[10px] font-extrabold text-ink-muted uppercase tracking-wider mt-0.5">Total Students</div>
        </div>
        <div class="p-3.5 rounded-2xl bg-pink/10 border-2 border-pink/30">
          <div class="font-mono text-2xl font-bold text-pink-ink">${totalReflections}</div>
          <div class="text-[10px] font-extrabold text-ink-muted uppercase tracking-wider mt-0.5">Reflections</div>
        </div>
      </div>

      ${topStudent ? `
        <div class="p-3.5 rounded-2xl bg-orange/10 border-2 border-orange/30 flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-10 h-10 rounded-xl bg-orange text-on-orange border-2 border-line flex items-center justify-center font-heading font-bold flex-shrink-0">
              ${MySpaceShell.escapeHtml((topStudent.nick || topStudent.name || '?').charAt(0).toUpperCase())}
            </div>
            <div class="min-w-0">
              <div class="text-sm font-extrabold text-ink truncate">${topLabel}</div>
              <div class="text-[10px] font-bold text-orange-ink uppercase tracking-wider truncate">${topClass}</div>
            </div>
          </div>
          <div class="text-right flex-shrink-0">
            <div class="font-mono text-sm font-bold text-orange-ink flex items-center justify-end gap-1">
              <span>${topStudent.stars || 0}</span>
              <i data-lucide="star" class="w-3.5 h-3.5 fill-current"></i>
            </div>
            <div class="text-[9px] font-extrabold text-ink-muted uppercase tracking-widest">Top Stars</div>
          </div>
        </div>
      ` : ''}

      <button type="button" onclick="MySpaceShell.navigate('my-class')"
        class="w-full p-3.5 rounded-2xl bg-green/10 border-2 border-green/35 hover:border-line transition-colors text-left group">
        <div class="flex justify-between items-center mb-2">
          <span class="text-xs font-extrabold text-green-ink uppercase tracking-wider">Active Classes</span>
          <i data-lucide="arrow-right" class="w-3.5 h-3.5 text-green-ink group-hover:translate-x-1 transition-transform"></i>
        </div>
        <div class="space-y-1.5">
          ${classList.slice(0, 3).map((c) => `
            <div class="flex items-center justify-between text-xs">
              <span class="font-bold text-ink truncate pr-2">${MySpaceShell.escapeHtml(c)}</span>
              <span class="font-mono text-[11px] font-bold text-ink-muted flex-shrink-0">${classes[c].students?.length || 0} students</span>
            </div>
          `).join('')}
        </div>
      </button>
    </div>
  `;

  if (window.lucide) lucide.createIcons({ root: container });
}

function updateShortcutCounts() {
  const todayStr = MySpaceShell.getDayStr(new Date());
  const isRedDay = State.redDays.includes(todayStr);
  const todayCount = State.schedule
    .filter((e) => e.date === todayStr && !(isRedDay && e.isRecurrence))
    .length;

  const adminPending = Object.values(State.admin).reduce((sum, list) => {
    return sum + (Array.isArray(list) ? list.filter((t) => !t.done).length : 0);
  }, 0);

  const classCount = Object.keys(State.classData.classes || {}).length;
  const activeTasks = State.tasks.filter((t) => !t.completed).length;

  const schedBadge = document.getElementById('shortcut-schedule-count');
  const adminBadge = document.getElementById('shortcut-admin-count');
  const classBadge = document.getElementById('shortcut-class-count');
  const tasksBadge = document.getElementById('shortcut-tasks-count');

  if (schedBadge) schedBadge.textContent = `${todayCount} today`;
  if (adminBadge) adminBadge.textContent = `${adminPending} pending`;
  if (classBadge) classBadge.textContent = `${classCount} class${classCount !== 1 ? 'es' : ''}`;
  if (tasksBadge) tasksBadge.textContent = `${activeTasks} active`;
}

function formatTime(timeStr) {
  if (!timeStr) return '';
  const [h, m] = timeStr.split(':');
  let hours = parseInt(h, 10);
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${hours}:${m} ${ampm}`;
}

function toggleDarkMode() {
  return MySpaceShell.toggleDarkMode();
}

window.addEventListener('load', init);

window.addEventListener('storage', () => {
  loadData();
  renderAll();
});
