/* ============================================
   TASKS SCRIPT — Task Center
   ============================================ */

const PROTECTED_CATEGORIES = new Set(['General', 'Events', 'Classes']);

let tasks = safeLoad('klasskit_tasks', []);
let categories = safeLoad('klasskit_categories', ['General', 'Events', 'Classes', 'Work', 'Personal']);
let currentTab = localStorage.getItem('tasks_current_tab') || 'All';
let timeFilter = localStorage.getItem('tasks_time_filter') || 'week';
let currentPriority = 'medium';
let editPriority = 'medium';
let currentSort = localStorage.getItem('tasks_current_sort') || 'deadline';
let searchQuery = '';
let editingId = null;

const taskListEl = document.getElementById('taskList');
const emptyStateEl = document.getElementById('emptyState');
const taskInput = document.getElementById('taskInput');
const taskDeadline = document.getElementById('taskDeadline');
const taskCategorySelect = document.getElementById('taskCategorySelect');
const categoryTabs = document.getElementById('categoryTabs');
const progressBar = document.getElementById('progressBar');
const progressPercent = document.getElementById('progressPercent');
const taskSearchInput = document.getElementById('taskSearchInput');

function safeLoad(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    console.warn(`[Tasks] Failed to load ${key}:`, e);
    return fallback;
  }
}

async function init() {
  MySpaceShell.init({
    appId: 'tasks',
    title: 'Task Center',
    subtitle: 'Unified Teacher To-Do Hub',
    icon: 'check-circle-2',
    accent: 'pink',
    themeKey: 'theme_tasks',
    cloudSettingsSection: 'task',
    rightSlotHtml: `
      <div class="hidden xl:flex flex-col items-end pr-1">
        <span id="currentDateLabel" class="font-mono text-[10px] font-bold uppercase text-ink-muted leading-none"></span>
        <span id="taskCountLabel" class="text-[11px] font-extrabold text-pink-ink leading-none mt-1">0 Tasks Active</span>
      </div>
    `
  });

  await requirePro();

  renderCategories();
  updateTimeFilterUI();
  const sortEl = document.getElementById('sortMode');
  if (sortEl) sortEl.value = currentSort;

  renderTasks();
  updateProgress();
  updateLabels();
  bindEvents();

  window._syncRerender = () => {
    tasks = safeLoad('klasskit_tasks', []);
    categories = safeLoad('klasskit_categories', ['General', 'Events', 'Classes', 'Work', 'Personal']);
    currentTab = localStorage.getItem('tasks_current_tab') || currentTab;
    timeFilter = localStorage.getItem('tasks_time_filter') || timeFilter;
    currentSort = localStorage.getItem('tasks_current_sort') || currentSort;
    renderCategories();
    updateTimeFilterUI();
    if (sortEl) sortEl.value = currentSort;
    renderTasks();
    updateProgress();
    updateLabels();
  };

  await loadCloud();
  if (window.lucide) lucide.createIcons();
}

function bindEvents() {
  if (taskInput) {
    taskInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') addTask();
    });
  }

  if (taskSearchInput) {
    taskSearchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value.trim().toLowerCase();
      renderTasks();
    });
  }

  if (categoryTabs) {
    categoryTabs.addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-delete-cat]');
      if (delBtn) {
        e.stopPropagation();
        deleteCategory(delBtn.getAttribute('data-delete-cat'));
        return;
      }
      const tabBtn = e.target.closest('[data-cat-tab]');
      if (tabBtn) {
        setTab(tabBtn.getAttribute('data-cat-tab'));
      }
    });
  }

  if (taskListEl) {
    taskListEl.addEventListener('click', (e) => {
      const toggleBtn = e.target.closest('[data-action="toggle"]');
      if (toggleBtn) {
        const id = toggleBtn.getAttribute('data-task-id');
        const source = toggleBtn.getAttribute('data-source') || '';
        const sourceId = toggleBtn.getAttribute('data-source-id') || '';
        const idx = parseInt(toggleBtn.getAttribute('data-index') ?? '-1', 10);
        toggleTask(id, source, sourceId, idx);
        return;
      }

      const editBtn = e.target.closest('[data-action="edit"]');
      if (editBtn) {
        openEditModal(editBtn.getAttribute('data-task-id'));
        return;
      }

      const delBtn = e.target.closest('[data-action="delete"]');
      if (delBtn) {
        deleteTask(delBtn.getAttribute('data-task-id'));
      }
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const modal = document.getElementById('editModal');
      if (modal && !modal.classList.contains('hidden')) {
        closeEditModal();
      }
    }
  });
}

function updateLabels() {
  const now = new Date();
  const dateLabelEl = document.getElementById('currentDateLabel');
  if (dateLabelEl) {
    dateLabelEl.textContent = now.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });
  }

  const allTasks = [...tasks, ...getExternalTasks()];
  const activeCount = allTasks.filter((t) => !t.completed).length;
  const countEl = document.getElementById('taskCountLabel');
  if (countEl) {
    countEl.textContent = `${activeCount} Task${activeCount !== 1 ? 's' : ''} Active`;
  }
}

async function save() {
  localStorage.setItem('klasskit_tasks', JSON.stringify(tasks));
  localStorage.setItem('klasskit_categories', JSON.stringify(categories));
  localStorage.setItem('tasks_current_tab', currentTab);
  localStorage.setItem('tasks_time_filter', timeFilter);
  localStorage.setItem('tasks_current_sort', currentSort);

  renderTasks();
  updateProgress();
  updateLabels();
  saveCloud();
}

async function saveCloud() {
  if (window.Sync && Sync.isCloudMode()) {
    Sync.fireCloudSave(async (userId) => {
      await Promise.all([
        Sync.cloudSaveTasks(userId, tasks),
        Sync.cloudSaveTaskCategories(userId, categories),
        Sync.cloudSaveSettings(userId, {
          task: {
            currentTab,
            timeFilter,
            currentSort,
            theme: localStorage.getItem('theme_tasks')
          }
        })
      ]);
    });
  }
}

async function loadCloud() {
  if (window.Sync && Sync.isCloudMode()) {
    try {
      const userId = await Sync.getCachedUserId();
      if (userId) {
        Sync.setSyncBadge('syncing');
        const [cloudTasks, cloudCats] = await Promise.all([
          Sync.cloudLoadTasks(userId),
          Sync.cloudLoadTaskCategories(userId)
        ]);

        if (cloudTasks) tasks = cloudTasks;
        if (cloudCats) categories = cloudCats;

        renderCategories();
        renderTasks();
        updateProgress();
        updateLabels();
        Sync.setSyncBadge('synced');
        return;
      }
    } catch (err) {
      console.error('[Tasks] Cloud load failed:', err);
      Sync.setSyncBadge('error');
      return;
    }
  }
  if (window.Sync) Sync.setSyncBadge('local');
}

function renderCategories() {
  const selects = [taskCategorySelect, document.getElementById('editTaskCategory')];
  selects.forEach((sel) => {
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = categories
      .map((cat) => `<option value="${MySpaceShell.escapeAttr(cat)}">${MySpaceShell.escapeHtml(cat)}</option>`)
      .join('');
    if (prev && categories.includes(prev)) sel.value = prev;
  });

  if (currentTab !== 'All' && !categories.includes(currentTab)) {
    currentTab = 'All';
  }

  const tabs = ['All', ...categories];
  categoryTabs.innerHTML = tabs.map((tab) => {
    const canDelete = tab !== 'All' && !PROTECTED_CATEGORIES.has(tab);
    const safeTab = MySpaceShell.escapeHtml(tab);
    const safeAttr = MySpaceShell.escapeAttr(tab);
    return `
      <button type="button" data-cat-tab="${safeAttr}" class="category-tab ${currentTab === tab ? 'active' : ''}">
        <span>${safeTab}</span>
        ${canDelete ? `<span class="category-tab-delete" data-delete-cat="${safeAttr}" title="Delete category" aria-label="Delete ${safeAttr}">&times;</span>` : ''}
      </button>
    `;
  }).join('');
}

function setTab(tab) {
  currentTab = tab;
  renderCategories();
  save();
}

async function promptAddCategory() {
  const raw = await quickPrompt('Enter new category name:', '');
  const name = raw ? raw.trim() : '';
  if (!name) return;
  if (name === 'All' || categories.includes(name)) {
    if (window.showToast) showToast('Category already exists', 'warning');
    return;
  }
  categories.push(name);
  renderCategories();
  save();
}

async function deleteCategory(cat) {
  if (!cat || PROTECTED_CATEGORIES.has(cat)) return;
  const confirmed = await showConfirmModal(`Delete category "${cat}"? Tasks in it will move to General.`, {
    title: 'Delete Category?',
    confirmText: 'Delete',
    cancelText: 'Keep',
    icon: 'trash-2',
    iconColor: 'pink'
  });
  if (!confirmed) return;

  categories = categories.filter((c) => c !== cat);
  tasks = tasks.map((t) => (t.category === cat ? { ...t, category: 'General' } : t));
  if (currentTab === cat) currentTab = 'All';
  renderCategories();
  save();
}

function setPriority(val) {
  currentPriority = val;
  ['low', 'medium', 'high'].forEach((level) => {
    const btn = document.getElementById(`prio-${level}`);
    if (!btn) return;
    btn.className = 'prio-btn';
    if (level === val) btn.classList.add(`active-${val}`);
  });
}

function setEditPriority(val) {
  editPriority = val;
  ['low', 'medium', 'high'].forEach((level) => {
    const btn = document.getElementById(`edit-prio-${level}`);
    if (!btn) return;
    btn.className = 'prio-btn';
    if (level === val) btn.classList.add(`active-${val}`);
  });
}

function addTask() {
  const text = taskInput.value.trim();
  if (!text) return;

  const newTask = {
    id: Date.now(),
    text,
    deadline: taskDeadline.value || null,
    category: taskCategorySelect.value || 'General',
    priority: currentPriority,
    completed: false,
    createdAt: new Date().toISOString()
  };

  tasks.unshift(newTask);
  taskInput.value = '';
  taskDeadline.value = '';
  save();
}

function toggleTask(id, source = '', sourceId = '', index = -1) {
  const internalTask = tasks.find((t) => String(t.id) === String(id));
  if (internalTask) {
    tasks = tasks.map((t) => (String(t.id) === String(id) ? { ...t, completed: !t.completed } : t));
    save();
    return;
  }

  if (source === 'event') {
    toggleEventChecklistItem(sourceId, parseInt(index, 10));
  } else if (source === 'class') {
    toggleClassAdminTask(sourceId, id);
  }
}

function toggleEventChecklistItem(eventId, index) {
  const events = safeLoad('schedule_events', []);
  const promoted = safeLoad('schedule_promoted_instances', []);

  let target = promoted.find((e) => String(e.id) === String(eventId)) || events.find((e) => String(e.id) === String(eventId));

  if (!target && String(eventId).includes('_recur_')) {
    const parts = String(eventId).split('_recur_');
    const masterId = parts[0];
    const dateStr = parts[1];
    const master = events.find((e) => String(e.id) === String(masterId));
    if (master) {
      target = {
        ...master,
        id: eventId,
        date: dateStr,
        isRecurrence: true,
        originalEventId: masterId,
        checklist: (master.checklist || []).map((item) => ({ ...item, done: false }))
      };
      promoted.push(target);
    }
  }

  if (target && target.checklist && target.checklist[index]) {
    target.checklist[index].done = !target.checklist[index].done;

    if (target.isRecurrence) {
      const pIdx = promoted.findIndex((e) => String(e.id) === String(target.id));
      if (pIdx !== -1) promoted[pIdx] = target;
      else promoted.push(target);
    } else {
      const eIdx = events.findIndex((e) => String(e.id) === String(target.id));
      if (eIdx !== -1) events[eIdx] = target;
    }

    localStorage.setItem('schedule_events', JSON.stringify(events));
    localStorage.setItem('schedule_promoted_instances', JSON.stringify(promoted));

    if (window.Sync) {
      Sync.fireCloudSave(async (userId) => {
        await Sync.cloudSaveScheduleEvents(userId, [...events, ...promoted]);
      });
    }
    renderTasks();
    updateProgress();
    updateLabels();
  }
}

function toggleClassAdminTask(className, taskId) {
  const adminData = safeLoad('schedule_class_admin', {});
  if (adminData[className]) {
    adminData[className] = adminData[className].map((t) => (String(t.id) === String(taskId) ? { ...t, done: !t.done } : t));
    localStorage.setItem('schedule_class_admin', JSON.stringify(adminData));

    if (window.Sync) {
      Sync.fireCloudSave(async (userId) => {
        await Sync.cloudSaveClassAdmin(userId, adminData);
      });
    }
    renderTasks();
    updateProgress();
    updateLabels();
  }
}

function updateTimeFilter(filter) {
  timeFilter = filter;
  updateTimeFilterUI();
  save();
}

function updateTimeFilterUI() {
  document.querySelectorAll('.time-filter-btn').forEach((btn) => {
    btn.classList.remove('is-active');
  });
  const active = document.getElementById(`tf-${timeFilter}`);
  if (active) active.classList.add('is-active');
}

function getDateRangeStrings(filter) {
  const now = new Date();
  const start = MySpaceShell.getDayStr(now);
  const end = new Date(now);

  if (filter === 'today') {
    return { start, end: start };
  }
  if (filter === '3days') {
    end.setDate(now.getDate() + 2);
    return { start, end: MySpaceShell.getDayStr(end) };
  }
  if (filter === 'week') {
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1);
    const mon = new Date(now);
    mon.setDate(diff);
    const sun = new Date(mon);
    sun.setDate(mon.getDate() + 6);
    return { start: MySpaceShell.getDayStr(mon), end: MySpaceShell.getDayStr(sun) };
  }
  return null;
}

function getExternalTasks() {
  const externalTasks = [];
  const redDays = safeLoad('schedule_red_days', []);
  const range = getDateRangeStrings(timeFilter);

  const events = safeLoad('schedule_events', []);
  const promoted = safeLoad('schedule_promoted_instances', []);

  let allOccurrences = [];
  events.forEach((evt) => {
    if (range) {
      if (evt.date >= range.start && evt.date <= range.end && !redDays.includes(evt.date)) {
        allOccurrences.push(evt);
      }
    } else if (!redDays.includes(evt.date)) {
      allOccurrences.push(evt);
    }

    if (evt.recurrence && evt.recurrence !== 'none' && window.Sync) {
      const genStart = range ? MySpaceShell.parseLocalDate(range.start) : new Date();
      genStart.setHours(0, 0, 0, 0);

      const genEnd = range ? MySpaceShell.parseLocalDate(range.end) : new Date();
      if (!range) genEnd.setMonth(genEnd.getMonth() + 1);
      genEnd.setHours(23, 59, 59, 999);

      const clones = Sync.generateRecurrences(evt, genStart, genEnd)
        .filter((c) => !redDays.includes(c.date));
      allOccurrences = [...allOccurrences, ...clones];
    }
  });

  allOccurrences = allOccurrences.map((occ) => {
    const p = promoted.find((item) => String(item.id) === String(occ.id));
    return p || occ;
  });

  allOccurrences.forEach((evt) => {
    if (evt.typeId !== 'class' && evt.checklist && evt.checklist.length > 0) {
      evt.checklist.forEach((item, idx) => {
        externalTasks.push({
          id: `evt-${evt.id}-${idx}`,
          externalId: `evt-${evt.id}-${idx}`,
          text: item.text,
          completed: !!item.done,
          category: 'Events',
          subcategory: evt.name,
          source: 'event',
          sourceId: evt.id,
          index: idx,
          priority: 'medium',
          deadline: evt.date || null,
          createdAt: evt.createdAt || new Date().toISOString()
        });
      });
    }
  });

  const adminData = safeLoad('schedule_class_admin', {});
  Object.entries(adminData).forEach(([className, classTasks]) => {
    (classTasks || []).forEach((t) => {
      externalTasks.push({
        id: t.id,
        externalId: t.id,
        text: t.text,
        completed: !!t.done,
        category: 'Classes',
        subcategory: className,
        source: 'class',
        sourceId: className,
        priority: 'medium',
        deadline: t.deadline || null,
        createdAt: t.createdAt || new Date().toISOString()
      });
    });
  });

  return externalTasks;
}

async function deleteTask(id) {
  const confirmed = await showConfirmModal('Delete this task?', {
    title: 'Delete Task?',
    confirmText: 'Delete',
    cancelText: 'Keep',
    icon: 'trash-2',
    iconColor: 'pink'
  });
  if (confirmed) {
    tasks = tasks.filter((t) => String(t.id) !== String(id));
    save();
  }
}

function clearDone() {
  tasks = tasks.filter((t) => !t.completed);
  save();
}

function openEditModal(id) {
  const task = tasks.find((t) => String(t.id) === String(id));
  if (!task) return;
  editingId = task.id;
  document.getElementById('editTaskInput').value = task.text || '';
  document.getElementById('editTaskDeadline').value = task.deadline || '';
  document.getElementById('editTaskCategory').value = task.category || 'General';
  setEditPriority(task.priority || 'medium');

  const modal = document.getElementById('editModal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  setTimeout(() => document.getElementById('editTaskInput')?.focus(), 20);
}

function closeEditModal() {
  const modal = document.getElementById('editModal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
  editingId = null;
}

function saveTaskEdit() {
  const text = document.getElementById('editTaskInput').value.trim();
  if (!text) return;

  tasks = tasks.map((t) => (String(t.id) === String(editingId) ? {
    ...t,
    text,
    deadline: document.getElementById('editTaskDeadline').value || null,
    category: document.getElementById('editTaskCategory').value,
    priority: editPriority
  } : t));

  closeEditModal();
  save();
}

function updateSort(mode) {
  currentSort = mode;
  save();
}

function renderTasks() {
  taskListEl.innerHTML = '';

  const externalTasks = getExternalTasks();
  const allTasks = [...tasks, ...externalTasks];
  const range = getDateRangeStrings(timeFilter);

  let filtered = allTasks;
  if (currentTab !== 'All') {
    filtered = filtered.filter((t) => t.category === currentTab);
  }

  if (range) {
    filtered = filtered.filter((t) => {
      if (!t.deadline) return false;
      return t.deadline >= range.start && t.deadline <= range.end;
    });
  }

  if (searchQuery) {
    filtered = filtered.filter((t) => {
      const hay = `${t.text || ''} ${t.category || ''} ${t.subcategory || ''}`.toLowerCase();
      return hay.includes(searchQuery);
    });
  }

  filtered.sort((a, b) => {
    if (a.completed !== b.completed) {
      return a.completed ? 1 : -1;
    }

    if (currentSort === 'deadline') {
      if (!a.deadline && !b.deadline) return new Date(b.createdAt) - new Date(a.createdAt);
      if (!a.deadline) return 1;
      if (!b.deadline) return -1;
      return a.deadline.localeCompare(b.deadline);
    }
    if (currentSort === 'priority') {
      const map = { high: 3, medium: 2, low: 1 };
      if ((map[b.priority] || 0) !== (map[a.priority] || 0)) {
        return (map[b.priority] || 0) - (map[a.priority] || 0);
      }
      return new Date(b.createdAt) - new Date(a.createdAt);
    }
    return new Date(b.createdAt) - new Date(a.createdAt);
  });

  if (filtered.length === 0) {
    emptyStateEl.classList.remove('hidden');
  } else {
    emptyStateEl.classList.add('hidden');
  }

  let hasCompletedSeparator = false;
  const nowStart = new Date();
  nowStart.setHours(0, 0, 0, 0);
  const todayStr = MySpaceShell.getDayStr(nowStart);

  filtered.forEach((task) => {
    if (task.completed && !hasCompletedSeparator) {
      const separator = document.createElement('div');
      separator.className = 'flex items-center gap-4 py-4 opacity-75';
      separator.innerHTML = `
        <div class="h-0.5 flex-1 bg-line-muted rounded-full"></div>
        <span class="font-heading font-bold text-xs uppercase tracking-[0.2em] text-ink-muted">Completed Tasks</span>
        <div class="h-0.5 flex-1 bg-line-muted rounded-full"></div>
      `;
      taskListEl.appendChild(separator);
      hasCompletedSeparator = true;
    }

    const card = document.createElement('div');
    const isExternal = !!task.source;
    card.className = `todo-card p-4 md:p-5 flex items-start gap-4 ${task.completed ? 'opacity-65' : ''}`;

    let deadlineHtml = '';
    if (task.deadline) {
      const d = MySpaceShell.parseLocalDate(task.deadline);
      if (d) {
        const isOverdue = d < nowStart && !task.completed;
        const isToday = task.deadline === todayStr;

        let colorClass = 'text-ink-muted bg-surface-muted border-line-muted';
        if (isOverdue) colorClass = 'text-pink-ink bg-pink/15 border-pink/40';
        else if (isToday) colorClass = 'text-orange-ink bg-orange/15 border-orange/40';

        deadlineHtml = `
          <span class="deadline-badge inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-bold text-[10px] uppercase ${colorClass}">
            <i data-lucide="calendar" class="w-3 h-3"></i>
            ${isOverdue ? 'Overdue: ' : (isToday ? 'Today: ' : '')}${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
          </span>
        `;
      }
    }

    const prioColors = {
      high: 'bg-pink/15 text-pink-ink border-pink/35',
      medium: 'bg-orange/15 text-orange-ink border-orange/35',
      low: 'bg-blue/15 text-blue-ink border-blue/35'
    };
    const prio = ['high', 'medium', 'low'].includes(task.priority) ? task.priority : 'medium';

    const subcategoryHtml = task.subcategory ? `
      <span class="px-2.5 py-1 rounded-lg border border-blue/35 bg-blue/10 text-blue-ink font-extrabold text-[10px] uppercase tracking-wider inline-flex items-center gap-1">
        <i data-lucide="${task.source === 'event' ? 'calendar' : 'graduation-cap'}" class="w-3 h-3"></i>
        ${MySpaceShell.escapeHtml(task.subcategory)}
      </span>
    ` : '';

    const safeId = MySpaceShell.escapeAttr(task.id);
    const safeSource = MySpaceShell.escapeAttr(task.source || '');
    const safeSourceId = MySpaceShell.escapeAttr(task.sourceId || '');
    const safeIdx = task.index !== undefined ? String(task.index) : '-1';

    card.innerHTML = `
      <button type="button"
        data-action="toggle"
        data-task-id="${safeId}"
        data-source="${safeSource}"
        data-source-id="${safeSourceId}"
        data-index="${safeIdx}"
        aria-label="${task.completed ? 'Mark incomplete' : 'Mark complete'}"
        class="w-9 h-9 rounded-xl border-2 border-line flex-shrink-0 flex items-center justify-center transition-all shadow-hard-xs ${task.completed ? 'bg-green text-on-green shadow-none' : 'bg-card text-ink hover:border-blue'}">
        ${task.completed ? '<i data-lucide="check" class="w-5 h-5 stroke-[3px]"></i>' : ''}
      </button>

      <div class="flex-1 min-w-0">
        <h4 class="font-bold text-base text-ink leading-snug break-words ${task.completed ? 'line-through text-ink-muted' : ''}">${MySpaceShell.escapeHtml(task.text)}</h4>
        <div class="flex flex-wrap items-center gap-2 mt-2">
          <span class="px-2.5 py-1 rounded-lg border border-line-muted bg-surface-muted text-ink-muted font-extrabold text-[10px] uppercase tracking-wider">${MySpaceShell.escapeHtml(task.category)}</span>
          ${subcategoryHtml}
          <span class="px-2.5 py-1 rounded-lg border font-extrabold text-[10px] uppercase tracking-wider ${prioColors[prio]}">${MySpaceShell.escapeHtml(prio)}</span>
          ${deadlineHtml}
        </div>
      </div>

      <div class="flex items-center gap-1 flex-shrink-0">
        ${!isExternal ? `
          <button type="button" data-action="edit" data-task-id="${safeId}"
            class="p-2 rounded-lg text-ink-muted hover:text-orange-ink hover:bg-surface-muted transition-colors"
            aria-label="Edit task">
            <i data-lucide="edit-3" class="w-4 h-4"></i>
          </button>
          <button type="button" data-action="delete" data-task-id="${safeId}"
            class="p-2 rounded-lg text-ink-muted hover:text-pink-ink hover:bg-surface-muted transition-colors"
            aria-label="Delete task">
            <i data-lucide="trash-2" class="w-4 h-4"></i>
          </button>
        ` : `
          <span class="px-2.5 py-1 rounded-full bg-surface-muted text-ink-muted font-extrabold text-[9px] uppercase tracking-widest border border-line-muted">Synced</span>
        `}
      </div>
    `;

    taskListEl.appendChild(card);
  });

  if (window.lucide) lucide.createIcons({ root: taskListEl });
}

function updateProgress() {
  const allTasks = [...tasks, ...getExternalTasks()];
  if (allTasks.length === 0) {
    progressBar.style.width = '0%';
    progressPercent.textContent = '0%';
    return;
  }
  const done = allTasks.filter((t) => t.completed).length;
  const percent = Math.round((done / allTasks.length) * 100);
  progressBar.style.width = `${percent}%`;
  progressPercent.textContent = `${percent}%`;
}

function exportTasks() {
  const data = { tasks, categories, version: '2.0', exportedAt: new Date().toISOString() };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `klasskit_tasks_${new Date().toISOString().split('T')[0]}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function importTasks(input) {
  const file = input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = JSON.parse(e.target.result);
      if (Array.isArray(data.tasks)) {
        tasks = [...data.tasks, ...tasks].filter((t, i, arr) => arr.findIndex((x) => x.id === t.id) === i);
        if (Array.isArray(data.categories)) {
          categories = [...new Set([...categories, ...data.categories])];
        }
        renderCategories();
        save();
      } else {
        throw new Error('Missing tasks array');
      }
    } catch (_) {
      showAlertModal('Invalid file format', {
        title: 'Import Error',
        icon: 'file-x',
        iconColor: 'pink'
      });
    } finally {
      input.value = '';
    }
  };
  reader.readAsText(file);
}

function toggleTheme() {
  return MySpaceShell.toggleDarkMode();
}

init();
