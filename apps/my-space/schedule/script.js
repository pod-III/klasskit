/* ============================================
   SCRIPT.JS - Main Logic for Schedule Tool
   Semantic 10-Theme Soft Brutalism Overhaul
   ============================================ */

let events = [];
let currentWeekStart = getMonday(new Date());
let selectedEventId = null;
let weekDayCount = 5; // 5, 6, or 7
let viewMode = 'week'; // 'week', '3-day', 'day'
let currentDayOffset = 0;
let redDays = [];
let tempRedDays = [];
let isHolidayModalDirty = false;
let isDetailPanelDirty = false;

const StorageUtil = {
  load(key, fallback = null) {
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : fallback;
    } catch (e) {
      console.warn(`[Schedule] Error loading ${key}:`, e);
      return fallback;
    }
  },
  save(key, value) {
    try {
      localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
    } catch (e) {
      console.error(`[Schedule] Error saving ${key}:`, e);
    }
  }
};

const calendarWrapper = document.getElementById('calendar-wrapper');
const dayHeadersRow = document.getElementById('day-headers-row');
const timeGutter = document.getElementById('time-gutter');
const dayColumns = document.getElementById('day-columns');
const detailPanel = document.getElementById('detail-panel');
const templateList = document.getElementById('template-list');

/* ============================================
   1. Initialization & State Management
   ============================================ */

function init() {
  loadData();

  if (viewMode === 'day' || viewMode === '3-day') {
    const now = new Date();
    currentDayOffset = (now.getDay() + 6) % 7;
  }

  renderSidebar();
  renderCalendar();
  setupEventListeners();
  updateTimeIndicator();
  setupTouchSupport();
  updateViewModeUI();
  setInterval(updateTimeIndicator, 60000);

  setTimeout(scrollToCurrentTime, 250);
}

let touchGhost = null;
let lastDropTarget = null;
let touchStartX = 0;
let touchStartY = 0;
let pendingDragTarget = null;
let isTouchDragging = false;
let touchTimer = null;
let touchLastPos = null;

function setupTouchSupport() {
  document.addEventListener('touchstart', handleTouchStart, { passive: false });
  document.addEventListener('touchmove', handleTouchMove, { passive: false });
  document.addEventListener('touchend', handleTouchEnd);
}

function handleTouchStart(e) {
  if (e.target.closest('.resize-handle')) return;
  const target = e.target.closest('.template-chip, .event-block');
  if (!target) return;

  const touch = e.touches[0];
  touchStartX = touch.clientX;
  touchStartY = touch.clientY;
  touchLastPos = touch;
  pendingDragTarget = target;
  isTouchDragging = false;

  if (touchTimer) clearTimeout(touchTimer);

  touchTimer = setTimeout(() => {
    if (pendingDragTarget && !isTouchDragging) {
      if (window.navigator && window.navigator.vibrate) {
        window.navigator.vibrate(50);
      }
      startTouchDrag(touchLastPos);
    }
  }, 400);
}

function handleTouchMove(e) {
  if (!pendingDragTarget) return;

  const touch = e.touches[0];
  touchLastPos = touch;

  if (!isTouchDragging) {
    const dist = Math.hypot(touch.clientX - touchStartX, touch.clientY - touchStartY);
    if (dist > 10) {
      if (touchTimer) {
        clearTimeout(touchTimer);
        touchTimer = null;
      }
      pendingDragTarget = null;
    }
  }

  if (isTouchDragging && touchGhost) {
    e.preventDefault();
    updateGhostPosition(touch);

    const el = document.elementFromPoint(touch.clientX, touch.clientY);
    const dropTarget = el ? el.closest('.grid-cell') : null;

    if (dropTarget !== lastDropTarget) {
      if (lastDropTarget) lastDropTarget.classList.remove('drop-target');
      if (dropTarget) dropTarget.classList.add('drop-target');
      lastDropTarget = dropTarget;
    }
  }
}

function startTouchDrag(touch) {
  isTouchDragging = true;
  const target = pendingDragTarget;
  draggedType = target.dataset.type || null;
  draggedEventId = target.dataset.id || null;

  touchGhost = target.cloneNode(true);
  touchGhost.classList.add('drag-ghost');

  const rect = target.getBoundingClientRect();
  touchGhost.style.width = `${Math.min(rect.width, 160)}px`;

  document.body.appendChild(touchGhost);
  updateGhostPosition(touch);

  document.body.style.overflow = 'hidden';
  document.body.classList.add('dragging-active');
}

function handleTouchEnd() {
  if (touchTimer) {
    clearTimeout(touchTimer);
    touchTimer = null;
  }

  if (isTouchDragging && touchGhost) {
    if (lastDropTarget) {
      const dateStr = lastDropTarget.dataset.date;
      const timeStr = lastDropTarget.dataset.time;
      processDropAction(dateStr, timeStr, draggedType, draggedEventId);
      lastDropTarget.classList.remove('drop-target');
    }

    touchGhost.remove();
    document.body.style.overflow = '';
    document.body.classList.remove('dragging-active');
  }

  touchGhost = null;
  lastDropTarget = null;
  draggedType = null;
  draggedEventId = null;
  pendingDragTarget = null;
  isTouchDragging = false;
}

function updateGhostPosition(touch) {
  if (!touchGhost) return;
  touchGhost.style.left = `${touch.clientX - touchGhost.offsetWidth / 2}px`;
  touchGhost.style.top = `${touch.clientY - touchGhost.offsetHeight / 2}px`;
}

function scrollToCurrentTime() {
  const now = new Date();
  const h = now.getHours();
  const m = now.getMinutes();

  if (h < SCHEDULE_START_HOUR || h >= SCHEDULE_END_HOUR) return;

  const totalMinutes = (h * 60 + m) - (SCHEDULE_START_HOUR * 60);
  const topPx = (totalMinutes / 15) * 20;

  const wrapperHeight = calendarWrapper.clientHeight;
  const targetScroll = Math.max(0, topPx - (wrapperHeight / 3));

  calendarWrapper.scrollTo({
    top: targetScroll,
    behavior: 'smooth'
  });
}

function loadData() {
  const masters = StorageUtil.load('schedule_events', []);
  events = [...masters];

  masters.forEach((m) => {
    if (m.recurrence && m.recurrence !== 'none' && window.Sync) {
      const rangeStart = MySpaceShell.parseLocalDate(m.date) || new Date(m.date);
      const rangeEnd = new Date(rangeStart);
      rangeEnd.setMonth(rangeEnd.getMonth() + 6);
      const clones = generateRecurrences(m, rangeStart, rangeEnd);
      events.push(...clones);
    }
  });

  weekDayCount = parseInt(localStorage.getItem('schedule_week_day_count'), 10) || weekDayCount;
  viewMode = localStorage.getItem('schedule_view_mode') || viewMode;

  const savedStart = localStorage.getItem('schedule_start_hour');
  const savedEnd = localStorage.getItem('schedule_end_hour');
  if (savedStart && savedEnd) {
    updateScheduleRange(savedStart, savedEnd);
  }

  redDays = StorageUtil.load('schedule_red_days', []);
}

function loadClassAdmin() {
  return StorageUtil.load('schedule_class_admin', {});
}

function saveClassAdmin(data) {
  StorageUtil.save('schedule_class_admin', data);
  if (window.Sync) {
    Sync.fireCloudSave((userId) => Sync.cloudSaveClassAdmin(userId, data));
  }
}

function loadClassUnits() {
  return StorageUtil.load('schedule_class_units', {});
}

function saveData() {
  const masters = events.filter((e) => !e.isRecurrence);
  const promoted = events.filter((e) => e.isRecurrence && (window.Sync ? Sync.isPromoted(e) : false));

  StorageUtil.save('schedule_events', masters);
  StorageUtil.save('schedule_promoted_instances', promoted);
  StorageUtil.save('schedule_red_days', redDays);
  localStorage.setItem('schedule_week_day_count', weekDayCount);
  localStorage.setItem('schedule_view_mode', viewMode);

  updateStats();
  updateTodayList();

  if (window.Sync) {
    const rdsCopy = [...redDays];
    Sync.fireCloudSave(async (userId) => {
      await Promise.all([
        Sync.cloudSaveScheduleEvents(userId, [...masters, ...promoted]),
        Sync.cloudSaveSettings(userId, {
          dates: rdsCopy,
          schedule: {
            weekDayCount,
            viewMode,
            startHour: SCHEDULE_START_HOUR,
            endHour: SCHEDULE_END_HOUR,
            theme: localStorage.getItem('theme_schedule')
          }
        })
      ]);
    });
  }
}

function refreshRecurrences(masterId) {
  if (!masterId) return;

  events = events.filter((e) => e.originalEventId !== masterId);

  const master = events.find((e) => e.id === masterId);
  if (!master || master.recurrence === 'none') return;

  const rangeStart = MySpaceShell.parseLocalDate(master.date) || new Date(master.date);
  const rangeEnd = new Date(rangeStart);
  rangeEnd.setMonth(rangeEnd.getMonth() + 6);

  const newOccurrences = generateRecurrences(master, rangeStart, rangeEnd);
  events = [...events, ...newOccurrences];
}

/* ============================================
   2. Date Helpers
   ============================================ */

function getMonday(d) {
  const date = new Date(d);
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  date.setDate(diff);
  date.setHours(0, 0, 0, 0);
  return date;
}

function getTodayStr() {
  return getDayString(new Date());
}

function getDisplayWeekRange() {
  if (viewMode === 'day') {
    const d = new Date(currentWeekStart);
    d.setDate(d.getDate() + currentDayOffset);
    return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  }
  if (viewMode === '3-day') {
    const start = new Date(currentWeekStart);
    start.setDate(start.getDate() + currentDayOffset);
    const end = new Date(start);
    end.setDate(end.getDate() + 2);

    const startStr = start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const endStr = end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    return `${startStr} – ${endStr}`;
  }
  const end = new Date(currentWeekStart);
  end.setDate(end.getDate() + (weekDayCount - 1));

  const startStr = currentWeekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const endStr = end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  return `${startStr} – ${endStr}`;
}

/* ============================================
   3. Sidebar Rendering
   ============================================ */

function renderSidebar() {
  templateList.innerHTML = '';
  EVENT_TYPES.forEach((type) => {
    const chip = document.createElement('div');
    chip.className = 'template-chip';
    chip.draggable = true;
    chip.dataset.type = type.id;
    chip.innerHTML = `
      <div class="chip-dot" style="background-color: ${type.defaultColor}"></div>
      <i data-lucide="${type.icon}" class="w-4 h-4"></i>
      <span>${MySpaceShell.escapeHtml(type.label)}</span>
    `;

    chip.addEventListener('dragstart', handleDragStartTemplate);
    chip.addEventListener('dragend', () => chip.classList.remove('dragging'));

    templateList.appendChild(chip);
  });
  if (window.lucide) lucide.createIcons({ root: templateList });
  updateStats();
  updateTodayList();
}

function updateStats() {
  const start = new Date(currentWeekStart);
  start.setHours(0, 0, 0, 0);
  const end = new Date(currentWeekStart);
  end.setDate(end.getDate() + 6);
  end.setHours(23, 59, 59, 999);

  let weekEvents = 0;
  let totalTasks = 0;
  const coveredClasses = [];

  events.forEach((evt) => {
    const evtDate = MySpaceShell.parseLocalDate(evt.date);
    if (!evtDate) return;

    if (evtDate >= start && evtDate <= end) {
      if (evt.isRecurrence && redDays.includes(evt.date)) return;

      if (evt.coveredBy) {
        coveredClasses.push(evt);
        return;
      }

      weekEvents++;
      if (evt.checklist) {
        totalTasks += evt.checklist.length;
      }
    }
  });

  const elEvents = document.getElementById('stat-events');
  const elTasks = document.getElementById('stat-tasks');
  if (elEvents) elEvents.textContent = weekEvents;
  if (elTasks) elTasks.textContent = totalTasks;

  const coveredCount = document.getElementById('covered-stats-count');
  if (coveredCount) coveredCount.textContent = coveredClasses.length;

  const coveredContainer = document.getElementById('sidebar-covered-classes');
  if (coveredContainer) {
    if (coveredClasses.length === 0) {
      coveredContainer.innerHTML = '<p class="text-[11px] text-ink-muted italic px-1">No covered classes.</p>';
    } else {
      coveredClasses.sort((a, b) => a.date.localeCompare(b.date) || (a.startTime || '').localeCompare(b.startTime || ''));

      coveredContainer.innerHTML = coveredClasses.map((evt) => {
        const evtDate = MySpaceShell.parseLocalDate(evt.date);
        const dateLabel = evtDate
          ? evtDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
          : evt.date;

        return `
          <div class="flex items-start gap-2 p-2 rounded-xl border-2 border-orange/35 bg-card transition-all group/cov">
            <div class="min-w-0 flex-1">
              <p class="text-xs font-extrabold leading-snug text-ink truncate">${MySpaceShell.escapeHtml(evt.name)}</p>
              <div class="flex items-center gap-1.5 mt-1">
                <span class="text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded bg-orange/15 text-orange-ink border border-orange/30">${MySpaceShell.escapeHtml(dateLabel)}</span>
                <span class="font-mono text-[9px] font-bold text-ink-muted">${MySpaceShell.escapeHtml(formatTimeDisplay(evt.startTime))}</span>
              </div>
              <div class="flex items-center gap-1 mt-1.5">
                <i data-lucide="user-check" class="w-3 h-3 text-orange-ink flex-shrink-0"></i>
                <span class="text-[10px] font-bold text-orange-ink truncate">${MySpaceShell.escapeHtml(evt.coveredBy)}</span>
              </div>
            </div>
            <button type="button" data-undo-cover="${MySpaceShell.escapeAttr(evt.id)}"
              class="flex-shrink-0 p-1 rounded-lg text-ink-muted hover:text-pink-ink hover:bg-pink/15 transition-colors"
              title="Remove coverage" aria-label="Remove coverage">
              <i data-lucide="x" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        `;
      }).join('');

      coveredContainer.querySelectorAll('[data-undo-cover]').forEach((btn) => {
        btn.addEventListener('click', () => undoCoveredClass(btn.getAttribute('data-undo-cover')));
      });

      if (window.lucide) lucide.createIcons({ root: coveredContainer });
    }
  }
}

function updateTodayList() {
  const container = document.getElementById('today-events-list');
  if (!container) return;

  container.innerHTML = '';

  const todayStr = getDayString(new Date());
  const isTodayRed = redDays.includes(todayStr);

  const todayEvents = events
    .filter((e) => e.date === todayStr)
    .filter((e) => !(isTodayRed && e.isRecurrence))
    .filter((e) => !e.coveredBy)
    .sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));

  if (todayEvents.length === 0) {
    container.innerHTML = '<p class="text-ink-muted text-xs font-semibold px-1">No events today</p>';
    return;
  }

  const fragment = document.createDocumentFragment();

  todayEvents.forEach((evt) => {
    const div = document.createElement('button');
    div.type = 'button';
    div.className = 'w-full text-left p-2.5 rounded-xl bg-surface-muted border-2 border-line-muted border-l-4 hover:border-line transition-colors flex flex-col gap-0.5 mb-1';
    div.style.borderLeftColor = safeEventHex(evt.color);

    div.onclick = () => {
      const evtDate = MySpaceShell.parseLocalDate(evt.date);
      if (evtDate) {
        const weekStart = getMonday(evtDate);
        if (currentWeekStart.getTime() !== weekStart.getTime()) {
          currentWeekStart = weekStart;
          renderCalendar();
        }
      }
      openDetailPanel(evt.id);
    };

    div.innerHTML = `
      <div class="font-bold text-ink truncate text-xs">${MySpaceShell.escapeHtml(evt.name)}</div>
      <div class="font-mono text-[10px] text-ink-muted font-bold uppercase tracking-tight">
        ${MySpaceShell.escapeHtml(formatTimeDisplay(evt.startTime))} • ${MySpaceShell.escapeHtml(evt.room || 'No Room')}
      </div>
    `;
    fragment.appendChild(div);
  });

  container.appendChild(fragment);
}

/* ============================================
   4. Calendar Rendering
   ============================================ */

function renderCalendar() {
  document.getElementById('week-label').textContent = getDisplayWeekRange();
  const isDayMode = viewMode === 'day';
  const is3DayMode = viewMode === '3-day';
  const numDays = isDayMode ? 1 : (is3DayMode ? 3 : weekDayCount);

  const gutterWidth = window.innerWidth <= 768 ? 44 : 58;
  dayHeadersRow.innerHTML = '<div class="time-gutter flex-none"></div>';
  dayHeadersRow.style.display = 'grid';
  dayHeadersRow.style.gridTemplateColumns = `${gutterWidth}px repeat(${numDays}, 1fr)`;
  const todayStr = getDayString(new Date());

  for (let i = 0; i < numDays; i++) {
    const dayDate = new Date(currentWeekStart);
    if (isDayMode || is3DayMode) {
      dayDate.setDate(dayDate.getDate() + currentDayOffset + i);
    } else {
      dayDate.setDate(dayDate.getDate() + i);
    }
    const dateStr = getDayString(dayDate);
    const isToday = dateStr === todayStr;
    const isRedDay = redDays.includes(dateStr);

    const header = document.createElement('div');
    header.className = `day-header flex flex-col items-center justify-center py-2 ${isToday ? 'today' : ''} ${isRedDay ? 'red-day' : ''}`;
    header.style.cursor = 'pointer';
    header.title = 'Click to toggle Day Off / Holiday';
    header.onclick = () => toggleRedDay(dateStr);

    header.innerHTML = `
      <span class="day-name-label text-[10px] font-extrabold opacity-75 uppercase">${dayDate.toLocaleDateString('en-US', { weekday: 'short' })}</span>
      <span class="day-number">${dayDate.getDate()}</span>
      ${isRedDay ? '<span class="text-[9px] font-extrabold text-pink-ink uppercase mt-0.5">Off</span>' : ''}
    `;
    dayHeadersRow.appendChild(header);
  }

  timeGutter.innerHTML = '';
  for (let i = 0; i <= TOTAL_SLOTS; i++) {
    const time = slotIndexToTime(i);
    const isHour = time.endsWith(':00');
    if (isHour) {
      const div = document.createElement('div');
      div.className = 'time-label';
      div.style.height = i === TOTAL_SLOTS ? '0' : '80px';
      div.innerHTML = `<span>${formatTimeDisplay(time).replace(' AM', '').replace(' PM', '')}</span>`;
      timeGutter.appendChild(div);
    }
  }

  calendarWrapper.style.setProperty('--slot-height', '20px');

  dayColumns.innerHTML = '';
  dayColumns.style.display = 'grid';
  dayColumns.style.gridTemplateColumns = `repeat(${numDays}, 1fr)`;

  for (let d = 0; d < numDays; d++) {
    const dayDate = new Date(currentWeekStart);
    if (isDayMode || is3DayMode) {
      dayDate.setDate(dayDate.getDate() + currentDayOffset + d);
    } else {
      dayDate.setDate(dayDate.getDate() + d);
    }
    const dayStr = getDayString(dayDate);
    const isDayRed = redDays.includes(dayStr);
    const isToday = dayStr === todayStr;

    const col = document.createElement('div');
    col.className = `day-column relative ${isDayRed ? 'red-day-bg' : ''} ${isToday ? 'today-col' : ''}`;
    col.dataset.date = dayStr;

    for (let i = 0; i < TOTAL_SLOTS; i++) {
      const line = document.createElement('div');
      line.className = `slot-line ${i % 4 === 0 ? 'hour-start' : ''}`;
      line.style.top = `${i * 20}px`;
      col.appendChild(line);

      const dropZone = document.createElement('div');
      dropZone.className = 'grid-cell absolute w-full';
      dropZone.style.top = `${i * 20}px`;
      dropZone.style.height = '20px';
      dropZone.dataset.time = slotIndexToTime(i);
      dropZone.dataset.date = dayStr;

      dropZone.addEventListener('dragover', handleDragOver);
      dropZone.addEventListener('dragleave', handleDragLeave);
      dropZone.addEventListener('drop', handleDrop);
      dropZone.addEventListener('dblclick', () => openEventModal(null, dayStr, slotIndexToTime(i)));

      col.appendChild(dropZone);
    }

    const dayEvents = events.filter((e) => e.date === dayStr);
    dayEvents.forEach((evt) => {
      if (isDayRed && evt.isRecurrence) return;
      if (evt.coveredBy) return;
      col.appendChild(createEventBlock(evt));
    });

    dayColumns.appendChild(col);
  }

  updateStats();
  updateTodayList();
  updateTimeIndicator();
}

/* ============================================
   5. Partial UI Updates & Helpers
   ============================================ */

function safeEventHex(color) {
  if (/^#[0-9a-fA-F]{6}$/.test(color || '')) return color;
  if (/^#[0-9a-fA-F]{3}$/.test(color || '')) {
    const [, r, g, b] = color;
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return '#1ea7fd';
}

function getRgba(hex, alpha) {
  const valid = safeEventHex(hex);
  const r = parseInt(valid.slice(1, 3), 16);
  const g = parseInt(valid.slice(3, 5), 16);
  const b = parseInt(valid.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function createEventBlock(evt) {
  const startIndex = timeToSlotIndex(evt.startTime);
  const endIndex = timeToSlotIndex(evt.endTime);
  const height = Math.max(20, (endIndex - startIndex) * 20);
  const eventColor = safeEventHex(evt.color);

  const evtBlock = document.createElement('div');
  evtBlock.className = 'event-block';
  evtBlock.style.top = `${startIndex * 20}px`;
  evtBlock.style.height = `${height}px`;
  evtBlock.style.backgroundColor = getRgba(eventColor, 0.16);
  evtBlock.style.borderLeftColor = eventColor;
  evtBlock.dataset.id = evt.id;

  evtBlock.draggable = true;
  evtBlock.addEventListener('dragstart', handleDragStartEvent);
  evtBlock.addEventListener('dragend', (e) => e.currentTarget.classList.remove('opacity-50'));
  evtBlock.addEventListener('click', (e) => {
    e.stopPropagation();
    if (isDetailPanelDirty && selectedEventId !== evt.id) {
      buzzSaveButton();
      return;
    }
    openDetailPanel(evt.id);
  });

  let progressHtml = '';
  if (evt.checklist && evt.checklist.length > 0) {
    const done = evt.checklist.filter((i) => i.done).length;
    const total = evt.checklist.length;
    const pct = (done / total) * 100;
    progressHtml = `
      <div class="event-progress w-full">
        <div class="event-progress-fill" style="width: ${pct}%; background-color: ${eventColor};"></div>
      </div>
    `;
  }

  let notesHtml = '';
  if (evt.notes && evt.notes.trim() && height >= 44) {
    notesHtml = `<div class="event-notes text-[10px] text-ink-muted italic leading-tight pointer-events-none whitespace-pre-wrap mt-1 truncate">${MySpaceShell.escapeHtml(evt.notes.trim())}</div>`;
  }

  evtBlock.innerHTML = `
    <div class="event-title pr-4">${MySpaceShell.escapeHtml(evt.name)}</div>
    <div class="event-time">${MySpaceShell.escapeHtml(formatTimeDisplay(evt.startTime))} - ${MySpaceShell.escapeHtml(formatTimeDisplay(evt.endTime))}</div>
    ${progressHtml}
    ${notesHtml}
    ${evt.recurrence && evt.recurrence !== 'none' ? '<i data-lucide="repeat" class="event-recurrence-badge w-3 h-3"></i>' : ''}
    <div class="resize-handle" draggable="false" data-id="${MySpaceShell.escapeAttr(evt.id)}"></div>
  `;

  const handle = evtBlock.querySelector('.resize-handle');
  handle.addEventListener('mousedown', initResize);

  if (window.lucide) lucide.createIcons({ root: evtBlock });
  return evtBlock;
}

function updateEventUI(eventId) {
  if (!eventId) return;
  const evt = events.find((e) => e.id === eventId);
  const oldBlock = document.querySelector(`.event-block[data-id="${CSS.escape(eventId)}"]`);

  if (!evt) {
    if (oldBlock) oldBlock.remove();
    updateStats();
    updateTodayList();
    return;
  }

  const newBlock = createEventBlock(evt);

  if (oldBlock) {
    if (oldBlock.parentElement?.dataset.date !== evt.date) {
      oldBlock.remove();
      const newCol = document.querySelector(`.day-column[data-date="${evt.date}"]`);
      if (newCol) newCol.appendChild(newBlock);
    } else {
      oldBlock.replaceWith(newBlock);
    }
  } else {
    const col = document.querySelector(`.day-column[data-date="${evt.date}"]`);
    if (col) col.appendChild(newBlock);
  }

  updateStats();
  updateTodayList();
}

/* ============================================
   5b. Current Time Indicator
   ============================================ */

function updateTimeIndicator() {
  const existing = document.querySelector('.current-time-line');
  if (existing) existing.remove();

  const now = new Date();
  const h = now.getHours();
  const m = now.getMinutes();

  if (h < SCHEDULE_START_HOUR || h >= SCHEDULE_END_HOUR) return;

  const todayStr = getDayString(now);
  const dayCol = document.querySelector(`.day-column[data-date="${todayStr}"]`);

  if (dayCol) {
    const totalMinutes = (h * 60 + m) - (SCHEDULE_START_HOUR * 60);
    const topPx = (totalMinutes / 15) * 20;

    const line = document.createElement('div');
    line.className = 'current-time-line';
    line.style.top = `${topPx}px`;
    dayCol.appendChild(line);
  }
}

/* ============================================
   6. Drag & Drop Logic
   ============================================ */

let draggedType = null;
let draggedEventId = null;

function handleDragStartTemplate(e) {
  draggedType = e.target.dataset.type;
  draggedEventId = null;
  e.target.classList.add('dragging');
  e.dataTransfer.setData('text/plain', '');
}

function handleDragStartEvent(e) {
  draggedEventId = e.currentTarget.dataset.id;
  draggedType = null;
  const el = e.currentTarget;
  setTimeout(() => el.classList.add('opacity-50'), 0);
  e.dataTransfer.setData('text/plain', '');
}

function handleDragOver(e) {
  e.preventDefault();
  e.target.classList.add('drop-target');
}

function handleDragLeave(e) {
  e.target.classList.remove('drop-target');
}

function handleDrop(e) {
  e.preventDefault();
  e.target.classList.remove('drop-target');

  const dateStr = e.target.dataset.date;
  const timeStr = e.target.dataset.time;

  processDropAction(dateStr, timeStr, draggedType, draggedEventId);

  draggedType = null;
  draggedEventId = null;
}

function processDropAction(dateStr, timeStr, typeId, eventId) {
  if (!dateStr || !timeStr) return;

  if (typeId) {
    openEventModal(null, dateStr, timeStr, typeId);
  } else if (eventId) {
    const event = events.find((ev) => ev.id === eventId);
    if (event) {
      const startIndex = timeToSlotIndex(event.startTime);
      const endIndex = timeToSlotIndex(event.endTime);
      const durationSlots = endIndex - startIndex;

      event.date = dateStr;
      event.startTime = timeStr;

      let newEndIndex = timeToSlotIndex(timeStr) + durationSlots;
      if (newEndIndex > TOTAL_SLOTS) newEndIndex = TOTAL_SLOTS;
      event.endTime = slotIndexToTime(newEndIndex);

      if (!event.isRecurrence) {
        refreshRecurrences(eventId);
      } else if (window.Sync) {
        Sync.syncPromotedInstance(event);
      }
      saveData();
      renderCalendar();
      if (selectedEventId === event.id) openDetailPanel(event.id);
    }
  }
}

/* ============================================
   7. Resizing Logic
   ============================================ */
let isResizing = false;
let resizeEventId = null;
let startY = 0;
let startHeight = 0;
let currentBlock = null;

function initResize(e) {
  e.stopPropagation();
  e.preventDefault();
  isResizing = true;
  resizeEventId = e.target.dataset.id;
  currentBlock = e.target.parentElement;
  startY = e.clientY;
  startHeight = parseInt(document.defaultView.getComputedStyle(currentBlock).height, 10);

  document.documentElement.addEventListener('mousemove', doResize);
  document.documentElement.addEventListener('mouseup', stopResize);
}

function doResize(e) {
  if (!isResizing) return;
  const dy = e.clientY - startY;
  let newHeight = startHeight + dy;
  newHeight = Math.max(20, Math.round(newHeight / 20) * 20);
  currentBlock.style.height = `${newHeight}px`;
}

function stopResize() {
  if (!isResizing) return;
  isResizing = false;
  document.documentElement.removeEventListener('mousemove', doResize);
  document.documentElement.removeEventListener('mouseup', stopResize);

  const event = events.find((ev) => ev.id === resizeEventId);
  if (event) {
    const finalHeight = parseInt(currentBlock.style.height, 10);
    const slotsAdded = (finalHeight - startHeight) / 20;

    if (slotsAdded !== 0) {
      const currentEndIndex = timeToSlotIndex(event.endTime);
      let newEndIndex = currentEndIndex + slotsAdded;
      if (newEndIndex > TOTAL_SLOTS) newEndIndex = TOTAL_SLOTS;
      if (newEndIndex <= timeToSlotIndex(event.startTime)) newEndIndex = timeToSlotIndex(event.startTime) + 1;

      event.endTime = slotIndexToTime(newEndIndex);
      if (!event.isRecurrence) {
        refreshRecurrences(resizeEventId);
      } else if (window.Sync) {
        Sync.syncPromotedInstance(event);
      }
      saveData();
      updateEventUI(resizeEventId);
      if (selectedEventId === event.id) openDetailPanel(event.id);
    }
  }

  resizeEventId = null;
  currentBlock = null;
}

/* ============================================
   8. Detail Panel
   ============================================ */

function openDetailPanel(eventId, keepDirty = false) {
  if (!keepDirty) isDetailPanelDirty = false;
  selectedEventId = eventId;
  const event = events.find((e) => e.id === eventId);
  if (!event) return;

  detailPanel.dataset.eventId = eventId;

  const body = document.getElementById('detail-body');
  const safeIdAttr = MySpaceShell.escapeAttr(eventId);

  const colorOptions = COLOR_PALETTE.map((c) => `
    <button type="button" class="color-swatch-compact ${c.hex.toLowerCase() === (event.color || '').toLowerCase() ? 'active' : ''}"
      style="background-color: ${c.hex}; color: ${c.hex}"
      data-detail-color="${c.hex}"
      title="${MySpaceShell.escapeAttr(c.label)}" aria-label="${MySpaceShell.escapeAttr(c.label)}"></button>
  `).join('');

  const typeOptions = EVENT_TYPES.map((t) => `
    <option value="${MySpaceShell.escapeAttr(t.id)}" ${t.id === event.typeId ? 'selected' : ''}>${MySpaceShell.escapeHtml(t.label)}</option>
  `).join('');

  const recurrenceOptionsHtml = RECURRENCE_OPTIONS.map((r) => `
    <option value="${MySpaceShell.escapeAttr(r.id)}" ${r.id === event.recurrence ? 'selected' : ''}>${MySpaceShell.escapeHtml(r.label)}</option>
  `).join('');

  const checklistHtml = (event.checklist || []).map((item) => `
    <div class="checklist-item ${item.done ? 'done' : ''}">
      <input type="checkbox" ${item.done ? 'checked' : ''} data-chk-toggle="${MySpaceShell.escapeAttr(item.id)}">
      <input type="text" class="checklist-text" value="${MySpaceShell.escapeAttr(item.text)}" data-chk-text="${MySpaceShell.escapeAttr(item.id)}">
      <button type="button" class="checklist-delete" data-chk-del="${MySpaceShell.escapeAttr(item.id)}" aria-label="Delete task">
        <i data-lucide="x" class="w-4 h-4"></i>
      </button>
    </div>
  `).join('');

  const checklistProgress = event.checklist && event.checklist.length > 0
    ? (event.checklist.filter((i) => i.done).length / event.checklist.length) * 100
    : 0;

  body.innerHTML = `
    <div class="detail-section-title">
      <i data-lucide="calendar" class="w-3.5 h-3.5"></i>
      <span>Event Schedule</span>
    </div>

    <div class="mb-4">
      <input type="text" id="detail-field-name" class="panel-input text-base font-heading"
        value="${MySpaceShell.escapeAttr(event.name)}" placeholder="Event Name">
    </div>

    <div class="flex items-start gap-4 mb-4">
      <div class="flex-1">
        <label class="block text-[10px] font-extrabold text-ink-muted uppercase tracking-widest mb-1 px-1">Type</label>
        <select id="detail-field-type" class="panel-input">${typeOptions}</select>
      </div>
      <div class="flex-shrink-0">
        <label class="block text-[10px] font-extrabold text-ink-muted uppercase tracking-widest mb-1 px-1">Color</label>
        <div class="color-picker-compact" id="detail-color-picker">${colorOptions}</div>
      </div>
    </div>

    <div class="grid grid-cols-2 gap-3 mb-3">
      <div>
        <label class="block text-[10px] font-extrabold text-ink-muted uppercase tracking-widest mb-1 px-1">Date</label>
        <input type="date" id="detail-field-date" class="panel-input font-mono text-xs" value="${MySpaceShell.escapeAttr(event.date)}">
      </div>
      <div>
        <label class="block text-[10px] font-extrabold text-ink-muted uppercase tracking-widest mb-1 px-1">Room / Loc</label>
        <input type="text" id="detail-field-room" class="panel-input text-xs" value="${MySpaceShell.escapeAttr(event.room || '')}" placeholder="e.g. Room 204">
      </div>
    </div>

    <div class="bg-surface-muted p-3 rounded-xl border-2 border-line-muted mb-5">
      <div class="grid grid-cols-2 gap-3 mb-3">
        <div>
          <label class="block text-[10px] font-extrabold text-ink-muted uppercase tracking-widest mb-1 px-1">Start</label>
          <input type="time" id="detail-field-start" class="panel-input font-mono text-xs" value="${MySpaceShell.escapeAttr(event.startTime)}" step="900">
        </div>
        <div>
          <label class="block text-[10px] font-extrabold text-ink-muted uppercase tracking-widest mb-1 px-1">End</label>
          <input type="time" id="detail-field-end" class="panel-input font-mono text-xs" value="${MySpaceShell.escapeAttr(event.endTime)}" step="900">
        </div>
      </div>
      <div>
        <label class="block text-[10px] font-extrabold text-ink-muted uppercase tracking-widest mb-1 px-1">Repeat</label>
        <select id="detail-field-recurrence" class="panel-input text-xs">${recurrenceOptionsHtml}</select>
        <div id="detail-day-selector-container" class="${event.recurrence === 'custom-days' ? '' : 'hidden'} mt-3">
          <label class="block text-[10px] font-bold text-ink-muted mb-1 px-1">Select Days</label>
          ${getDaySelectorHtml(event.recurrenceDays || [])}
        </div>
        ${event.isRecurrence ? '<p class="text-[11px] text-orange-ink mt-2 font-bold flex items-start gap-1.5"><i data-lucide="info" class="w-3.5 h-3.5 flex-shrink-0 mt-0.5"></i><span>Recurring instance — repeat settings affect all; other edits apply to this date only.</span></p>' : ''}

        ${event.typeId === 'class' ? `
          <div class="mt-3 pt-3 border-t border-line-muted">
            <label class="flex items-center gap-2 cursor-pointer">
              <div class="chunky-check">
                <input type="checkbox" id="detail-field-grad" ${event.graduationClass ? 'checked' : ''}>
                <div class="box"></div>
              </div>
              <span class="text-[10px] font-extrabold text-ink-muted uppercase tracking-widest">Graduation Class</span>
            </label>
            ${event.graduationClass ? `
              <div class="mt-2 pl-7 animate-pop-in">
                <label class="block text-[9px] font-extrabold text-ink-muted uppercase tracking-widest mb-1">Ends repetition on:</label>
                <input type="date" id="detail-field-grad-date" class="panel-input font-mono py-1 text-xs" value="${MySpaceShell.escapeAttr(event.graduationDate || '')}">
              </div>
            ` : ''}
          </div>
        ` : ''}
      </div>
    </div>

    <div class="detail-section-title">
      <i data-lucide="check-square" class="w-3.5 h-3.5"></i>
      <span>Event Details</span>
    </div>

    ${event.typeId === 'class' && event.isRecurrence ? `
      <div class="bg-orange/10 p-3 rounded-xl border-2 border-orange/35 mb-4">
        <div class="flex items-center gap-2 mb-1.5">
          <i data-lucide="user-check" class="w-3.5 h-3.5 text-orange-ink"></i>
          <h4 class="text-[10px] font-extrabold uppercase tracking-widest text-orange-ink">Covered By</h4>
        </div>
        <p class="text-[11px] text-ink-muted font-semibold mb-2">If someone else covers this class, enter their name to hide it from the grid.</p>
        <input type="text" id="detail-field-covered" class="panel-input text-xs py-1.5" value="${MySpaceShell.escapeAttr(event.coveredBy || '')}" placeholder="e.g., Mr. Smith">
      </div>
    ` : ''}

    ${event.typeId === 'class' && event.isRecurrence ? `
      <div class="bg-pink/10 p-3 rounded-xl border-2 border-pink/35 mb-4">
        <div class="flex items-center gap-2 mb-2">
          <i data-lucide="star" class="w-3.5 h-3.5 text-pink-ink"></i>
          <h4 class="text-[10px] font-extrabold uppercase tracking-widest text-pink-ink">Lesson Override</h4>
        </div>
        <input type="text" id="detail-field-override" class="panel-input text-xs py-1.5" value="${MySpaceShell.escapeAttr(event.overrideType || '')}" placeholder="e.g., Review Day">
      </div>
    ` : ''}

    <div class="mb-5">
      <div class="flex items-center justify-between mb-2 px-1">
        <label class="text-[10px] font-extrabold text-ink-muted uppercase tracking-widest">Event Tasks</label>
        <span class="font-mono text-[11px] font-bold text-blue-ink">${Math.round(checklistProgress)}%</span>
      </div>
      <div class="checklist-progress mb-3">
        <div class="checklist-progress-fill bg-blue" style="width: ${checklistProgress}%"></div>
      </div>
      <div class="flex flex-col gap-1 mb-2" id="checklist-container">
        ${checklistHtml}
      </div>
      <div class="flex gap-2 mt-2">
        <input type="text" id="new-checklist-input" class="panel-input flex-1 text-xs py-1.5" placeholder="Add task...">
        <button type="button" id="add-checklist-btn" class="btn-chunky bg-blue text-on-blue px-3 py-1.5 rounded-xl" aria-label="Add Task">
          <i data-lucide="plus" class="w-4 h-4"></i>
        </button>
      </div>
    </div>

    <div class="mb-4">
      <label class="block text-[10px] font-extrabold text-ink-muted uppercase tracking-widest mb-1 px-1">Notes</label>
      <textarea id="detail-field-notes" class="panel-input panel-textarea text-xs" placeholder="General event notes...">${MySpaceShell.escapeHtml(event.notes || '')}</textarea>
    </div>

    ${event.typeId === 'class' ? `
      <div class="bg-pink/10 p-4 rounded-xl border-2 border-pink/35 mb-2 text-center flex flex-col items-center gap-2">
        <i data-lucide="layout-dashboard" class="w-6 h-6 text-pink-ink"></i>
        <h4 class="text-sm font-heading font-bold text-pink-ink">Class Admin &amp; Syllabus</h4>
        <p class="text-xs text-ink-muted font-semibold">Manage syllabus units, lessons, and class-wide tasks in Admin Tracker.</p>
        <button type="button" onclick="MySpaceShell.navigate('admin-tracker')"
          class="btn-chunky bg-pink text-on-pink px-4 py-2 rounded-xl text-xs gap-1.5 mt-1">
          <span>Open Admin Tracker</span>
          <i data-lucide="arrow-up-right" class="w-3.5 h-3.5"></i>
        </button>
      </div>
    ` : ''}
  `;

  // Wire detail panel field listeners safely without string-interpolating IDs
  body.querySelector('#detail-field-name')?.addEventListener('change', (e) => updateEventField(eventId, 'name', e.target.value));
  body.querySelector('#detail-field-type')?.addEventListener('change', (e) => updateEventField(eventId, 'typeId', e.target.value));
  body.querySelector('#detail-field-date')?.addEventListener('change', (e) => updateEventField(eventId, 'date', e.target.value));
  body.querySelector('#detail-field-room')?.addEventListener('change', (e) => updateEventField(eventId, 'room', e.target.value));
  body.querySelector('#detail-field-start')?.addEventListener('change', (e) => updateEventField(eventId, 'startTime', e.target.value));
  body.querySelector('#detail-field-end')?.addEventListener('change', (e) => updateEventField(eventId, 'endTime', e.target.value));
  body.querySelector('#detail-field-recurrence')?.addEventListener('change', (e) => {
    updateEventField(eventId, 'recurrence', e.target.value);
    toggleModalDaySelector(e.target.value, 'detail-day-selector-container');
  });
  body.querySelector('#detail-field-grad')?.addEventListener('change', (e) => {
    updateEventField(eventId, 'graduationClass', e.target.checked);
    openDetailPanel(eventId, true);
  });
  body.querySelector('#detail-field-grad-date')?.addEventListener('change', (e) => updateEventField(eventId, 'graduationDate', e.target.value));
  body.querySelector('#detail-field-covered')?.addEventListener('change', (e) => updateEventField(eventId, 'coveredBy', e.target.value));
  body.querySelector('#detail-field-override')?.addEventListener('change', (e) => updateEventField(eventId, 'overrideType', e.target.value));
  body.querySelector('#detail-field-notes')?.addEventListener('change', (e) => updateEventField(eventId, 'notes', e.target.value));

  body.querySelectorAll('[data-detail-color]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateEventField(eventId, 'color', btn.getAttribute('data-detail-color'));
      renderDetailPanelOptions();
    });
  });

  body.querySelectorAll('[data-chk-toggle]').forEach((cb) => {
    cb.addEventListener('change', () => toggleChecklistItem(eventId, cb.getAttribute('data-chk-toggle')));
  });
  body.querySelectorAll('[data-chk-text]').forEach((inp) => {
    inp.addEventListener('change', () => updateChecklistText(eventId, inp.getAttribute('data-chk-text'), inp.value));
  });
  body.querySelectorAll('[data-chk-del]').forEach((btn) => {
    btn.addEventListener('click', () => deleteChecklistItem(eventId, btn.getAttribute('data-chk-del')));
  });
  body.querySelector('#new-checklist-input')?.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') addChecklistItem(eventId);
  });
  body.querySelector('#add-checklist-btn')?.addEventListener('click', () => addChecklistItem(eventId));

  const footer = document.getElementById('detail-footer');
  footer.innerHTML = `
    <button type="button" data-detail-delete="${safeIdAttr}" class="btn-chunky bg-card text-pink-ink hover:bg-pink hover:text-on-pink px-3 py-2 rounded-xl text-xs" title="Delete">
      <i data-lucide="trash-2" class="w-4 h-4"></i>
    </button>
    <button type="button" data-detail-dup="${safeIdAttr}" class="btn-chunky bg-card text-ink hover:bg-surface-muted px-3 py-2 rounded-xl text-xs" title="Clone">
      <i data-lucide="copy" class="w-4 h-4"></i>
    </button>
    <button id="save-close-btn" type="button" onclick="closeDetailPanel()" class="btn-chunky bg-blue text-on-blue flex-1 py-2 rounded-xl text-xs gap-1.5">
      <i data-lucide="check" class="w-4 h-4"></i>
      <span>Done</span>
    </button>
  `;
  footer.querySelector('[data-detail-delete]')?.addEventListener('click', () => deleteEvent(eventId));
  footer.querySelector('[data-detail-dup]')?.addEventListener('click', () => duplicateEvent(eventId));

  if (window.lucide) lucide.createIcons({ root: detailPanel });
  detailPanel.classList.add('open');
}

function renderDetailPanelOptions() {
  const event = events.find((e) => e.id === selectedEventId);
  if (!event) return;
  const picker = document.getElementById('detail-color-picker');
  if (!picker) return;
  picker.innerHTML = COLOR_PALETTE.map((c) => `
    <button type="button" class="color-swatch-compact ${c.hex.toLowerCase() === (event.color || '').toLowerCase() ? 'active' : ''}"
      style="background-color: ${c.hex}; color: ${c.hex}"
      data-detail-color="${c.hex}"
      title="${MySpaceShell.escapeAttr(c.label)}" aria-label="${MySpaceShell.escapeAttr(c.label)}"></button>
  `).join('');
  picker.querySelectorAll('[data-detail-color]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateEventField(event.id, 'color', btn.getAttribute('data-detail-color'));
      renderDetailPanelOptions();
    });
  });
}

function closeDetailPanel() {
  detailPanel.classList.remove('open');
  selectedEventId = null;
  isDetailPanelDirty = false;
}

function updateEventField(id, field, value) {
  let event = events.find((e) => e.id === id);
  if (!event) return;
  isDetailPanelDirty = true;

  const recurrenceFields = ['recurrence', 'recurrenceDays', 'graduationClass', 'graduationDate'];
  if (recurrenceFields.includes(field) && event.isRecurrence && event.originalEventId) {
    const masterId = event.originalEventId;
    const master = events.find((e) => e.id === masterId);
    if (master) {
      id = masterId;
      event = master;
    } else {
      showToast('Original event not found', 'warning');
      return;
    }
  }

  if (event.isRecurrence && !recurrenceFields.includes(field)) {
    event._modified = true;
  }

  if (field === 'startTime' || field === 'endTime') {
    const start = field === 'startTime' ? value : event.startTime;
    const end = field === 'endTime' ? value : event.endTime;

    if (timeToMinutes(start) >= timeToMinutes(end)) {
      showToast('End time must be after start time', 'warning');
      openDetailPanel(id);
      return;
    }
  }

  event[field] = value;
  event.updatedAt = new Date().toISOString();

  if (field === 'typeId') {
    const newType = getEventType(value);
    const oldType = EVENT_TYPES.find((t) => event.name === t.label);
    if (oldType) event.name = newType.label;
    event.color = newType.defaultColor;
  }

  if (recurrenceFields.includes(field) && !event.isRecurrence) {
    refreshRecurrences(id);
  }

  saveData();
  renderCalendar();

  if (window.Sync) Sync.syncPromotedInstance(event);

  if (field === 'date') {
    const evtDate = MySpaceShell.parseLocalDate(value);
    if (evtDate) {
      const weekStart = getMonday(evtDate);
      if (currentWeekStart.getTime() !== weekStart.getTime()) {
        currentWeekStart = weekStart;
        renderCalendar();
      }
    }
  }

  if (['typeId', 'recurrence', 'recurrenceDays', 'graduationClass', 'graduationDate', 'coveredBy'].includes(field)) {
    selectedEventId = null;
    openDetailPanel(id, true);
  }
}

/* ============================================
   9. Checklist Logic
   ============================================ */

function toggleChecklistItem(eventId, itemId) {
  const event = events.find((e) => e.id === eventId);
  if (!event) return;
  isDetailPanelDirty = true;
  const item = event.checklist.find((i) => i.id === itemId);
  if (item) {
    item.done = !item.done;
    saveData();
    if (window.Sync) Sync.syncPromotedInstance(event);
    updateEventUI(eventId);
    openDetailPanel(eventId, true);
  }
}

function updateChecklistText(eventId, itemId, text) {
  const event = events.find((e) => e.id === eventId);
  if (!event) return;
  isDetailPanelDirty = true;
  const item = event.checklist.find((i) => i.id === itemId);
  if (item) {
    item.text = text;
    saveData();
    if (window.Sync) Sync.syncPromotedInstance(event);
  }
}

function addChecklistItem(eventId) {
  const input = document.getElementById('new-checklist-input');
  const text = input?.value.trim();
  if (!text) return;

  const event = events.find((e) => e.id === eventId);
  if (event) {
    isDetailPanelDirty = true;
    event.checklist.push({
      id: `chk_${Date.now()}`,
      text,
      done: false
    });
    saveData();
    if (window.Sync) Sync.syncPromotedInstance(event);
    renderCalendar();
    openDetailPanel(eventId, true);
  }
}

function deleteChecklistItem(eventId, itemId) {
  const event = events.find((e) => e.id === eventId);
  if (event) {
    isDetailPanelDirty = true;
    event.checklist = event.checklist.filter((i) => i.id !== itemId);
    saveData();
    if (window.Sync) Sync.syncPromotedInstance(event);
    updateEventUI(eventId);
    openDetailPanel(eventId, true);
  }
}

/* ============================================
   10. Event CRUD & Modals
   ============================================ */

function openEventModal(eventObj = null, dateStr = null, timeStr = null, typeId = 'class') {
  const modal = document.getElementById('event-modal');
  const type = getEventType(typeId);

  let name = type.label;
  let tId = typeId;
  let color = type.defaultColor;
  let date = dateStr || getDayString(new Date());
  let start = timeStr || '08:00';
  let end = timeStr ? slotIndexToTime(timeToSlotIndex(timeStr) + 4) : '09:00';
  let room = '';
  let notes = '';
  let isEdit = false;

  if (eventObj) {
    isEdit = true;
    name = eventObj.name;
    tId = eventObj.typeId;
    color = eventObj.color;
    date = eventObj.date;
    start = eventObj.startTime;
    end = eventObj.endTime;
    room = eventObj.room;
    notes = eventObj.notes;
  }

  const typeOptions = EVENT_TYPES.map((t) => `
    <option value="${MySpaceShell.escapeAttr(t.id)}" ${t.id === tId ? 'selected' : ''}>${MySpaceShell.escapeHtml(t.label)}</option>
  `).join('');

  const recurrenceOptions = `
    <div class="space-y-1">
      <label for="modal-recurrence" class="block text-[10px] font-extrabold text-ink-muted uppercase tracking-wider">Repeat</label>
      <select id="modal-recurrence" class="panel-input text-xs" onchange="toggleModalDaySelector(this.value)">
        ${RECURRENCE_OPTIONS.map((opt) => `<option value="${MySpaceShell.escapeAttr(opt.id)}" ${eventObj && eventObj.recurrence === opt.id ? 'selected' : ''}>${MySpaceShell.escapeHtml(opt.label)}</option>`).join('')}
      </select>
      <div id="modal-day-selector-container" class="${eventObj && eventObj.recurrence === 'custom-days' ? '' : 'hidden'} mt-2">
        <label class="block text-[10px] font-bold text-ink-muted mb-1">Select Days</label>
        ${getDaySelectorHtml(eventObj ? eventObj.recurrenceDays : [])}
      </div>
    </div>`;

  const colorOptions = COLOR_PALETTE.map((c) => `
    <button type="button" class="color-swatch ${c.hex.toLowerCase() === (color || '').toLowerCase() ? 'active' : ''}"
      data-hex="${c.hex}"
      style="background-color: ${c.hex}; color: ${c.hex}"
      title="${MySpaceShell.escapeAttr(c.label)}" aria-label="${MySpaceShell.escapeAttr(c.label)}"></button>
  `).join('');

  modal.innerHTML = `
    <div class="modal-backdrop" onclick="if(event.target===this) closeEventModal()">
      <div class="modal-card flex flex-col">
        <div class="p-4 md:p-5 border-b-2 border-line flex items-center justify-between">
          <h2 class="font-heading font-bold text-xl text-ink flex items-center gap-2">
            <i data-lucide="${isEdit ? 'edit' : 'plus-circle'}" class="w-5 h-5 text-blue-ink"></i>
            <span>${isEdit ? 'Edit Event' : 'New Event'}</span>
          </h2>
          <button type="button" onclick="closeEventModal()" class="ms-icon-btn w-8 h-8" aria-label="Close Event Window">
            <i data-lucide="x" class="w-4 h-4"></i>
          </button>
        </div>

        <div class="p-5 overflow-y-auto custom-scrollbar flex flex-col gap-4">
          <input type="hidden" id="modal-color" value="${MySpaceShell.escapeAttr(color)}">
          <input type="hidden" id="modal-id" value="${eventObj ? MySpaceShell.escapeAttr(eventObj.id) : ''}">

          <div>
            <label for="modal-name" class="block text-[10px] font-extrabold text-ink-muted uppercase tracking-widest mb-1">Name</label>
            <input type="text" id="modal-name" class="panel-input text-base font-heading" value="${MySpaceShell.escapeAttr(name)}">
          </div>

          <div class="grid grid-cols-2 gap-4">
            <div>
              <label for="modal-type" class="block text-[10px] font-extrabold text-ink-muted uppercase tracking-widest mb-1">Type</label>
              <select id="modal-type" class="panel-input text-xs">${typeOptions}</select>
            </div>
            <div>
              <label class="block text-[10px] font-extrabold text-ink-muted uppercase tracking-widest mb-1">Color</label>
              <div class="color-picker-grid" id="modal-color-picker">${colorOptions}</div>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-4">
            <div>
              <label for="modal-date" class="block text-[10px] font-extrabold text-ink-muted uppercase tracking-widest mb-1">Date</label>
              <input type="date" id="modal-date" class="panel-input font-mono text-xs" value="${MySpaceShell.escapeAttr(date)}">
            </div>
            <div>
              <label for="modal-room" class="block text-[10px] font-extrabold text-ink-muted uppercase tracking-widest mb-1">Room / Location</label>
              <input type="text" id="modal-room" class="panel-input text-xs" value="${MySpaceShell.escapeAttr(room)}" placeholder="e.g. Lab">
            </div>
          </div>

          <div class="grid grid-cols-2 gap-4">
            <div>
              <label for="modal-start" class="block text-[10px] font-extrabold text-ink-muted uppercase tracking-widest mb-1">Start Time</label>
              <input type="time" id="modal-start" class="panel-input font-mono text-xs" value="${MySpaceShell.escapeAttr(start)}" step="900">
            </div>
            <div>
              <label for="modal-end" class="block text-[10px] font-extrabold text-ink-muted uppercase tracking-widest mb-1">End Time</label>
              <input type="time" id="modal-end" class="panel-input font-mono text-xs" value="${MySpaceShell.escapeAttr(end)}" step="900">
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            ${recurrenceOptions}
            <div id="graduation-container" class="${tId === 'class' ? '' : 'hidden'} flex flex-col gap-1">
              <label class="block text-[10px] font-extrabold text-ink-muted uppercase tracking-wider">Graduation (Ends repeat)</label>
              <div class="flex items-center gap-2">
                <input type="checkbox" id="modal-grad-check" class="w-4 h-4 rounded" ${eventObj && eventObj.graduationClass ? 'checked' : ''} onchange="document.getElementById('modal-grad-date').disabled = !this.checked">
                <input type="date" id="modal-grad-date" class="panel-input font-mono flex-1 py-1.5 text-xs" value="${eventObj ? MySpaceShell.escapeAttr(eventObj.graduationDate || '') : ''}" ${eventObj && eventObj.graduationClass ? '' : 'disabled'}>
              </div>
            </div>
          </div>

          <div>
            <label for="modal-notes" class="block text-[10px] font-extrabold text-ink-muted uppercase tracking-widest mb-1">Notes</label>
            <textarea id="modal-notes" class="panel-input panel-textarea text-xs" placeholder="Add descriptions or notes here...">${MySpaceShell.escapeHtml(notes || '')}</textarea>
          </div>
        </div>

        <div class="p-4 border-t-2 border-line flex justify-end gap-2 bg-surface-muted rounded-b-2xl">
          <button type="button" onclick="closeEventModal()" class="btn-chunky bg-card text-ink px-5 py-2 rounded-xl text-xs">Cancel</button>
          <button type="button" onclick="saveEventFromModal()" class="btn-chunky bg-blue text-on-blue px-5 py-2 rounded-xl text-xs">Save</button>
        </div>
      </div>
    </div>
  `;

  modal.querySelectorAll('#modal-color-picker .color-swatch').forEach((btn) => {
    btn.addEventListener('click', () => {
      modal.querySelectorAll('#modal-color-picker .color-swatch').forEach((el) => el.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('modal-color').value = btn.getAttribute('data-hex');
    });
  });

  modal.querySelector('#modal-type')?.addEventListener('change', (e) => {
    const t = getEventType(e.target.value);
    document.getElementById('graduation-container').classList.toggle('hidden', e.target.value !== 'class');
    document.getElementById('modal-color').value = t.defaultColor;
    modal.querySelectorAll('#modal-color-picker .color-swatch').forEach((el) => {
      el.classList.toggle('active', el.getAttribute('data-hex').toLowerCase() === t.defaultColor.toLowerCase());
    });
    const nameEl = document.getElementById('modal-name');
    if (nameEl && (EVENT_TYPES.some((x) => x.id !== e.target.value && x.label === nameEl.value) || !nameEl.value)) {
      nameEl.value = t.label;
    }
  });

  if (window.lucide) lucide.createIcons({ root: modal });
  modal.classList.remove('hidden');
}

function closeEventModal() {
  document.getElementById('event-modal').classList.add('hidden');
}

function saveEventFromModal() {
  const id = document.getElementById('modal-id').value;
  const name = document.getElementById('modal-name').value || 'New Event';
  const typeId = document.getElementById('modal-type').value;
  const color = document.getElementById('modal-color').value;
  const date = document.getElementById('modal-date').value;
  const start = document.getElementById('modal-start').value;
  const end = document.getElementById('modal-end').value;
  const room = document.getElementById('modal-room').value;
  const recurrence = document.getElementById('modal-recurrence').value;
  const notes = document.getElementById('modal-notes').value;
  const graduationClass = document.getElementById('modal-grad-check').checked;
  const graduationDate = document.getElementById('modal-grad-date').value;

  const recurrenceDays = [];
  if (recurrence === 'custom-days') {
    document.querySelectorAll('#modal-day-selector-container .day-btn.active').forEach((btn) => {
      recurrenceDays.push(parseInt(btn.dataset.day, 10));
    });
  }

  if (timeToMinutes(start) >= timeToMinutes(end)) {
    showToast('End time must be after start time', 'warning');
    return;
  }

  let targetId = id;
  if (id) {
    const evt = events.find((e) => e.id === id);
    if (evt) {
      evt.name = name;
      evt.typeId = typeId;
      evt.color = color;
      evt.date = date;
      evt.startTime = start;
      evt.endTime = end;
      evt.room = room;
      evt.recurrence = recurrence;
      evt.recurrenceDays = recurrenceDays;
      evt.notes = notes;
      evt.graduationClass = graduationClass;
      evt.graduationDate = graduationDate;
      evt.updatedAt = new Date().toISOString();
    }
  } else {
    const newEvt = createEventObject({
      name,
      typeId,
      colorHex: color,
      date,
      startTime: start,
      endTime: end,
      room,
      notes,
      recurrence,
      recurrenceDays
    });
    newEvt.graduationClass = graduationClass;
    newEvt.graduationDate = graduationDate;
    events.push(newEvt);
    targetId = newEvt.id;
  }

  refreshRecurrences(targetId);
  saveData();

  if (id) {
    updateEventUI(id);
  } else {
    renderCalendar();
  }
  closeEventModal();
}

async function deleteEvent(id) {
  const event = events.find((e) => e.id === id);
  if (!event) return;

  if (event.isRecurrence) {
    const isSeriesDelete = await window.showConfirm('Delete this event? It is a recurring event. This will delete the main event and all future occurrences.');
    if (isSeriesDelete) {
      const masterId = event.originalEventId;
      if (!masterId) {
        window.showToast('Error: Master event ID not found', 'error');
        return;
      }
      events = events.filter((e) => e.id !== masterId && e.originalEventId !== masterId);
      saveData();

      if (window.Sync) {
        Sync.fireCloudSave((userId) => Sync.cloudDeleteScheduleEvent(userId, masterId, true));
      }

      renderCalendar();
      closeDetailPanel();
      window.showToast('Recurring series deleted', 'info');
      return;
    }

    const choice = await window.showConfirm('Delete only this occurrence? Click "Confirm" for this date only, or "Cancel" to skip.');
    if (choice) {
      if (window.Sync && Sync.isPromoted(event)) {
        Sync.fireCloudSave((userId) => Sync.cloudDeleteScheduleEvent(userId, id, false));
      }

      if (!redDays.includes(event.date)) {
        redDays.push(event.date);
        saveData();
      }

      renderCalendar();
      closeDetailPanel();
      window.showToast('Occurrence deleted', 'info');
    }
    return;
  }

  if (!(await window.showConfirm('Are you sure you want to delete this event?'))) return;
  events = events.filter((e) => e.id !== id && e.originalEventId !== id);
  saveData();

  if (window.Sync) {
    Sync.fireCloudSave((userId) => Sync.cloudDeleteScheduleEvent(userId, id, true));
  }

  renderCalendar();
  closeDetailPanel();
  window.showToast('Event deleted', 'info');
}

function duplicateEvent(id) {
  const source = events.find((e) => e.id === id);
  if (!source) return;

  const clone = JSON.parse(JSON.stringify(source));
  clone.id = `evt_${Date.now()}`;
  clone.name = `${clone.name} (Copy)`;
  const d = MySpaceShell.parseLocalDate(clone.date) || new Date(clone.date);
  d.setDate(d.getDate() + 1);
  clone.date = getDayString(d);

  clone.recurrence = 'none';
  clone.isRecurrence = false;
  clone.originalEventId = null;
  clone.checklist.forEach((i) => {
    i.id = `chk_${Date.now()}_${Math.random()}`;
    i.done = false;
  });

  events.push(clone);
  saveData();

  currentWeekStart = getMonday(d);
  renderCalendar();
  openDetailPanel(clone.id);
  showToast('Event duplicated', 'success');
}

/* ============================================
   11. Navigation & Actions
   ============================================ */

function goToNextWeek() {
  if (viewMode === 'day') currentDayOffset++;
  else if (viewMode === '3-day') currentDayOffset += 3;
  else currentWeekStart.setDate(currentWeekStart.getDate() + 7);
  renderCalendar();
  updateStats();
}

function goToPrevWeek() {
  if (viewMode === 'day') currentDayOffset--;
  else if (viewMode === '3-day') currentDayOffset -= 3;
  else currentWeekStart.setDate(currentWeekStart.getDate() - 7);
  renderCalendar();
  updateStats();
}

function goToToday() {
  const now = new Date();
  currentWeekStart = getMonday(now);
  currentDayOffset = (viewMode === 'day' || viewMode === '3-day') ? (now.getDay() + 6) % 7 : 0;
  renderCalendar();
  updateStats();
  setTimeout(scrollToCurrentTime, 100);
}

function toggleMobileSidebar() {
  document.getElementById('sidebar')?.classList.toggle('mobile-open');
}

function cycleDayCount() {
  if (weekDayCount === 5) weekDayCount = 6;
  else if (weekDayCount === 6) weekDayCount = 7;
  else weekDayCount = 5;

  localStorage.setItem('schedule_week_day_count', weekDayCount);
  const label = document.getElementById('day-count-label');
  if (label) label.textContent = `${weekDayCount} days`;
  renderCalendar();
}

function toggleViewMode() {
  if (viewMode === 'week') viewMode = '3-day';
  else if (viewMode === '3-day') viewMode = 'day';
  else viewMode = 'week';

  localStorage.setItem('schedule_view_mode', viewMode);
  updateViewModeUI();
  renderCalendar();
}

function updateViewModeUI() {
  const btn = document.getElementById('view-mode-btn');
  if (!btn) return;

  let icon = 'calendar-days';
  let label = 'Week View';

  if (viewMode === 'day') {
    icon = 'calendar';
    label = 'Day View';
  } else if (viewMode === '3-day') {
    icon = 'calendar-range';
    label = '3-Day View';
  }

  btn.innerHTML = `
    <i data-lucide="${icon}" class="w-3.5 h-3.5"></i>
    <span class="hidden sm:inline">${label}</span>
  `;
  if (window.lucide) lucide.createIcons({ root: btn });

  const dayCountBtn = document.getElementById('day-count-btn');
  if (dayCountBtn) {
    dayCountBtn.style.display = viewMode === 'week' ? 'inline-flex' : 'none';
    const dayLabel = document.getElementById('day-count-label');
    if (dayLabel) dayLabel.textContent = `${weekDayCount} days`;
  }
}

function getDaySelectorHtml(selectedDays = []) {
  const days = ['M', 'T', 'W', 'Th', 'F', 'Sa', 'Su'];
  return `
    <div class="day-selector flex gap-1.5 flex-wrap">
      ${days.map((d, i) => `
        <button type="button"
          data-day="${i}"
          onclick="toggleRecurrenceDay(this)"
          class="day-btn w-7 h-7 rounded-full border-2 border-line text-[10px] font-bold transition-all ${selectedDays.includes(i) ? 'active bg-blue text-on-blue' : 'bg-card text-ink-muted'}">
          ${d}
        </button>
      `).join('')}
    </div>
  `;
}

function toggleRecurrenceDay(btn) {
  btn.classList.toggle('active');
  const isActive = btn.classList.contains('active');
  btn.classList.toggle('bg-blue', isActive);
  btn.classList.toggle('text-on-blue', isActive);
  btn.classList.toggle('bg-card', !isActive);
  btn.classList.toggle('text-ink-muted', !isActive);

  const panel = btn.closest('#detail-panel');
  if (panel && panel.classList.contains('open') && selectedEventId) {
    const activeDays = Array.from(panel.querySelectorAll('.day-btn.active')).map((b) => parseInt(b.dataset.day, 10));
    updateEventField(selectedEventId, 'recurrenceDays', activeDays);
  }
}

function toggleModalDaySelector(value, containerId = 'modal-day-selector-container') {
  document.getElementById(containerId)?.classList.toggle('hidden', value !== 'custom-days');
}

function toggleRedDay(dateStr) {
  const index = redDays.indexOf(dateStr);
  if (index === -1) {
    redDays.push(dateStr);
    showToast(`Marked ${dateStr} as a holiday`, 'info');
  } else {
    redDays.splice(index, 1);
    showToast(`Removed holiday status for ${dateStr}`, 'info');
  }
  saveData();
  renderCalendar();
}

function openSettingsModal() {
  const modal = document.getElementById('settings-modal');
  if (!modal.classList.contains('hidden')) {
    closeSettingsModal();
    return;
  }

  document.getElementById('setting-start-hour').value = `${String(SCHEDULE_START_HOUR).padStart(2, '0')}:00`;
  document.getElementById('setting-end-hour').value = `${String(SCHEDULE_END_HOUR).padStart(2, '0')}:00`;
  modal.classList.remove('hidden');
}

function closeSettingsModal() {
  document.getElementById('settings-modal').classList.add('hidden');
}

function saveSettings() {
  const startVal = document.getElementById('setting-start-hour').value;
  const endVal = document.getElementById('setting-end-hour').value;

  if (!startVal || !endVal) {
    showToast('Please select both start and end times', 'warning');
    return;
  }

  const start = parseInt(startVal.split(':')[0], 10);
  const end = parseInt(endVal.split(':')[0], 10);

  if (start >= end) {
    showToast('Start time must be before end time', 'warning');
    return;
  }

  updateScheduleRange(start, end);
  localStorage.setItem('schedule_start_hour', start);
  localStorage.setItem('schedule_end_hour', end);

  renderCalendar();
  closeSettingsModal();
  showToast('Settings saved successfully', 'success');
}

/* ============================================
   12. Holiday / Day Off Manager
   ============================================ */

function openHolidaysModal(isInitial = true) {
  const modal = document.getElementById('holidays-modal');
  const body = document.getElementById('holidays-body');

  if (isInitial) {
    document.getElementById('settings-modal')?.classList.add('hidden');
    tempRedDays = [...redDays];
    isHolidayModalDirty = false;
  }

  const now = new Date();
  let html = '';
  for (let i = 0; i < 6; i++) {
    const monthDate = new Date(now.getFullYear(), now.getMonth() + i, 1);
    html += renderHolidayMonth(monthDate);
  }

  body.innerHTML = html;
  if (window.lucide) lucide.createIcons({ root: modal });
  modal.classList.remove('hidden');
}

function buzzSaveButton() {
  const saveBtn = document.getElementById('save-close-btn');
  if (saveBtn) {
    saveBtn.classList.remove('animate-shake');
    void saveBtn.offsetWidth;
    saveBtn.classList.add('animate-shake');
    if (window.navigator && window.navigator.vibrate) {
      window.navigator.vibrate(50);
    }
  }
}

function saveHolidays() {
  redDays = [...tempRedDays];
  isHolidayModalDirty = false;
  saveData();
  renderCalendar();
  closeHolidaysModal(true);
  showToast('Holidays updated', 'success');
}

function closeHolidaysModal(force = false) {
  if (!force && isHolidayModalDirty) {
    const saveBtn = document.getElementById('holiday-save-btn');
    if (saveBtn) {
      saveBtn.classList.remove('animate-shake');
      void saveBtn.offsetWidth;
      saveBtn.classList.add('animate-shake');
      if (window.navigator && window.navigator.vibrate) window.navigator.vibrate(100);
    }
    return;
  }
  document.getElementById('holidays-modal').classList.add('hidden');
  isHolidayModalDirty = false;
}

function toggleTempRedDay(dateStr) {
  isHolidayModalDirty = true;
  const index = tempRedDays.indexOf(dateStr);
  if (index === -1) tempRedDays.push(dateStr);
  else tempRedDays.splice(index, 1);
  openHolidaysModal(false);
}

function renderHolidayMonth(date) {
  const year = date.getFullYear();
  const month = date.getMonth();
  const monthName = date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const firstDay = new Date(year, month, 1);
  const startDay = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  let gridHtml = '<div class="holiday-grid">';
  for (let i = 0; i < startDay; i++) gridHtml += '<div class="holiday-day muted"></div>';

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const isOff = tempRedDays.includes(dateStr);
    gridHtml += `<div class="holiday-day ${isOff ? 'off' : ''}" onclick="toggleTempRedDay('${dateStr}')">${d}</div>`;
  }
  gridHtml += '</div>';

  return `
    <div class="month-container">
      <h3 class="holiday-month-title">${MySpaceShell.escapeHtml(monthName)}</h3>
      <div class="grid grid-cols-7 text-center text-[9px] font-extrabold text-ink-muted uppercase mb-2 tracking-tight">
        <span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span>
      </div>
      ${gridHtml}
    </div>
  `;
}

function toggleDarkMode() {
  return MySpaceShell.toggleDarkMode();
}

function exportSchedule() {
  const exportData = events.filter((e) => !e.isRecurrence || (window.Sync && Sync.isPromoted(e)));
  const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const downloadAnchorNode = document.createElement('a');
  downloadAnchorNode.setAttribute('href', url);
  downloadAnchorNode.setAttribute('download', `schedule_backup_${new Date().toISOString().slice(0, 10)}.json`);
  document.body.appendChild(downloadAnchorNode);
  downloadAnchorNode.click();
  downloadAnchorNode.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('Schedule exported', 'success');
}

function triggerImport() {
  document.getElementById('importInput').click();
}

function processImport(input) {
  const file = input.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const importedData = JSON.parse(e.target.result);
      if (Array.isArray(importedData)) {
        events = importedData;
        saveData();
        renderCalendar();
        showToast('Schedule restored successfully', 'success');
      } else {
        showToast('Invalid backup file format', 'error');
      }
    } catch (_) {
      showToast('Error parsing file', 'error');
    }
    input.value = '';
  };
  reader.readAsText(file);
}

/* ============================================
   13. Event Listeners & Startup
   ============================================ */

function setupEventListeners() {
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!document.getElementById('holidays-modal').classList.contains('hidden')) {
        closeHolidaysModal();
      } else if (document.getElementById('settings-modal') && !document.getElementById('settings-modal').classList.contains('hidden')) {
        closeSettingsModal();
      } else if (!document.getElementById('event-modal').classList.contains('hidden')) {
        closeEventModal();
      } else {
        closeDetailPanel();
      }
    }
  });

  document.addEventListener('mousedown', (e) => {
    if (selectedEventId) {
      const panel = document.getElementById('detail-panel');
      const modal = document.getElementById('event-modal');
      const isInsidePanel = panel && panel.contains(e.target);
      const isInsideModal = modal && !modal.classList.contains('hidden') && modal.contains(e.target);

      if (!isInsidePanel && !isInsideModal && !e.target.closest('.event-block')) {
        if (!isDetailPanelDirty) {
          closeDetailPanel();
        } else {
          buzzSaveButton();
        }
      }
    }
  });

  document.body.addEventListener('dragover', (e) => {
    e.preventDefault();
  });
}

function undoCoveredClass(eventId) {
  const event = events.find((e) => e.id === eventId);
  if (!event) return;

  event.coveredBy = '';
  event.updatedAt = new Date().toISOString();

  saveData();
  renderCalendar();

  if (window.Sync) Sync.syncPromotedInstance(event);
  showToast('Coverage removed — class restored', 'success');
}

window._syncRerender = function () {
  loadData();
  renderSidebar();
  renderCalendar();
};

document.addEventListener('DOMContentLoaded', async () => {
  MySpaceShell.init({
    appId: 'schedule',
    title: 'My Schedule',
    subtitle: 'Weekly Teaching Planner',
    icon: 'calendar-days',
    accent: 'orange',
    themeKey: 'theme_schedule',
    cloudSettingsSection: 'schedule'
  });

  await requirePro();
  init();

  if (window.Sync && Sync.isCloudMode()) {
    document.querySelectorAll('.cloud-hide').forEach((el) => el.classList.add('hidden'));
    try {
      const user = await getUser();
      if (user && !user.is_sandbox) {
        await Sync.handleFirstCloudLogin(user.id);
      } else {
        Sync.setSyncBadge('local');
      }
    } catch (err) {
      console.error('[Schedule] Cloud init failed:', err);
      Sync.setSyncBadge('error');
    }
  } else if (window.Sync) {
    Sync.setSyncBadge('local');
  }
});
