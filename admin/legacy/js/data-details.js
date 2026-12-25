// KlassKit Admin — Data Details (Lazy 7-Tab Record Browser)

async function loadDataDetailsTab(includeTabCounts = true) {
    const seq = ++reqSeq.data
    const { search, tool, excludedIds } = getGlobalFilterParams()
    const activeTab = currentDataTab === 'classes'
        ? (scheduleClassTab === 'units' ? 'classesUnits' : 'classes')
        : currentDataTab

    const tabBodyIds = {
        progress: 'progressTableBody',
        notes: 'notesTableBody',
        schedule: 'scheduleTableBody',
        classes: 'classAdminTableBody',
        classesUnits: 'classUnitsTableBody',
        tasks: 'tasksTableBody',
        myclass: 'myclassTableBody',
        studio: 'studioTableBody'
    }
    const activeBody = document.getElementById(tabBodyIds[activeTab] || '')
    const cols = activeTab === 'schedule' ? 6 : 5
    if (activeBody) {
        if (activeBody.children.length === 0) {
            activeBody.innerHTML = `<tr><td colspan="${cols}" class="text-center py-12 text-ink-muted font-bold">Loading records…</td></tr>`
        } else {
            activeBody.classList.add('opacity-50')
        }
    }

    try {
        const statusFilter = activeTab === 'notes'
            ? notesStatusFilter
            : activeTab === 'tasks'
                ? tasksStatusFilter
                : activeTab === 'studio'
                    ? studioTypeFilter
                    : 'all'

        const conf = sortConfig[activeTab] || { col: 'updated_at', dir: 'desc' }

        const { data, error } = await callAdminRpc('admin_list_records', {
            p_tab: activeTab,
            p_excluded_ids: excludedIds,
            p_search: search,
            p_tool_filter: tool,
            p_status_filter: statusFilter,
            p_sort_col: conf.col,
            p_sort_dir: conf.dir,
            p_page: pagination[activeTab] || 1,
            p_page_size: PAGE_SIZE,
            p_include_tab_counts: includeTabCounts
        })

        if (seq !== reqSeq.data) return
        if (error || !data) {
            showToast('Failed to load records', 'error')
            if (activeBody) {
                activeBody.innerHTML = renderErrorRow(cols, 'Failed to load records', `loadDataDetailsTab(${includeTabCounts ? 'true' : 'false'})`)
            }
            return
        }

        const total = Number(data.total) || 0
        const totalPages = Math.ceil(total / PAGE_SIZE) || 1
        if ((pagination[activeTab] || 1) > totalPages) {
            pagination[activeTab] = totalPages
            return loadDataDetailsTab(includeTabCounts)
        }

        const items = Array.isArray(data.items) ? data.items : []
        items.forEach(item => {
            if (item.user_id && item.display_name) {
                allProfiles[item.user_id] = { ...(allProfiles[item.user_id] || {}), id: item.user_id, display_name: item.display_name }
            }
        })

        if (data.tab_counts) {
            const tc = data.tab_counts
            const classAdminLen = Number(tc.classesAdmin) || 0
            const classUnitsLen = Number(tc.classesUnits) || 0
            const countMap = {
                progressCount: `${Number(tc.progress) || 0} row${tc.progress === 1 ? '' : 's'}`,
                notesCount: `${Number(tc.notes) || 0} note${tc.notes === 1 ? '' : 's'}`,
                scheduleCount: `${Number(tc.schedule) || 0} event${tc.schedule === 1 ? '' : 's'}`,
                classAdminCount: `${classAdminLen} class${classAdminLen === 1 ? '' : 'es'}`,
                classUnitsCount: `${classUnitsLen} class${classUnitsLen === 1 ? '' : 'es'}`,
                tasksCount: `${Number(tc.tasks) || 0} task${tc.tasks === 1 ? '' : 's'}`,
                myclassCount: `${Number(tc.myclass) || 0} class${tc.myclass === 1 ? '' : 'es'}`,
                studioCount: `${Number(tc.studio) || 0} item${tc.studio === 1 ? '' : 's'}`
            }
            Object.entries(countMap).forEach(([id, text]) => {
                const el = document.getElementById(id)
                if (el) el.textContent = text
            })

            const tabBadgeCounts = {
                'datatab-count-progress': Number(tc.progress) || 0,
                'datatab-count-notes': Number(tc.notes) || 0,
                'datatab-count-schedule': Number(tc.schedule) || 0,
                'datatab-count-classes': classAdminLen + classUnitsLen,
                'datatab-count-tasks': Number(tc.tasks) || 0,
                'datatab-count-myclass': Number(tc.myclass) || 0,
                'datatab-count-studio': Number(tc.studio) || 0,
                'classtab-count-admin': classAdminLen,
                'classtab-count-units': classUnitsLen
            }
            Object.entries(tabBadgeCounts).forEach(([id, count]) => {
                const el = document.getElementById(id)
                if (el) el.textContent = count
            })
        }

        updatePaginationBar(activeTab, total, pagination[activeTab], PAGE_SIZE)

        if (activeTab === 'progress') renderProgressTable(items)
        else if (activeTab === 'notes') renderNotesTable(items)
        else if (activeTab === 'schedule') renderScheduleTable(items)
        else if (activeTab === 'classes') renderClassesView(items, 'admin')
        else if (activeTab === 'classesUnits') renderClassesView(items, 'units')
        else if (activeTab === 'tasks') renderTasksTable(items)
        else if (activeTab === 'myclass') renderMyClassTable(items)
        else if (activeTab === 'studio') renderStudioTable(items)

        updateSortIcons(activeTab)
    } finally {
        if (seq === reqSeq.data && activeBody) activeBody.classList.remove('opacity-50')
    }
}

function renderProgressTable(rows) {
    const body = document.getElementById('progressTableBody')
    if (!body) return
    if (!rows.length) {
        body.innerHTML = '<tr><td colspan="5" class="text-center py-12 text-ink-muted font-bold">No progress rows found</td></tr>'
        return
    }

    body.innerHTML = rows.map(row => {
        const meta = getToolMeta(row.tool_key)
        const preview = row.preview || 'Saved workspace'
        const date = row.updated_at ? new Date(row.updated_at).toLocaleString() : '—'

        return `<tr class="group transition-colors hover:bg-surface-muted/50">
          <td class="px-5 py-3">${renderUserCell(row.user_id, 'blue', true, row.display_name)}</td>
          <td class="px-5 py-3">
            <div class="flex flex-col gap-0.5">
              <span class="chip bg-orange/10 text-orange-ink border-orange/30 w-fit">${escapeHtml(meta.name)}</span>
              <span class="font-mono text-[9px] text-ink-muted">${escapeHtml(row.tool_key)}</span>
            </div>
          </td>
          <td class="hidden md:table-cell px-5 py-3 max-w-[260px]">
            <span class="text-xs text-ink-muted truncate block" title="${escapeHtml(preview)}">${escapeHtml(preview)}</span>
          </td>
          <td class="px-5 py-3 text-xs text-ink-muted whitespace-nowrap tabular-nums">${escapeHtml(date)}</td>
          <td class="px-5 py-3">
            <div class="flex items-center justify-end gap-2 opacity-100 md:opacity-75 md:group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
              <button type="button" onclick="openViewModal('${escapeJsAttr(row.user_id)}','${escapeJsAttr(row.tool_key)}')"
                class="neo-btn px-3 py-1.5 bg-blue text-on-blue rounded-xl text-xs">
                <i data-lucide="eye" class="w-3 h-3"></i> View
              </button>
              <button type="button" onclick="openDeleteModal('${escapeJsAttr(row.user_id)}','${escapeJsAttr(row.tool_key)}','','${escapeJsAttr(row.display_name || '')}')" title="Delete progress row" aria-label="Delete progress row"
                class="neo-btn px-3 py-1.5 bg-pink text-on-pink rounded-xl text-xs">
                <i data-lucide="trash-2" class="w-3 h-3"></i>
              </button>
            </div>
          </td>
        </tr>`
    }).join('')
    lucide.createIcons({ root: body })
}

function renderNotesTable(rows) {
    const body = document.getElementById('notesTableBody')
    if (!body) return
    if (!rows.length) {
        body.innerHTML = '<tr><td colspan="5" class="text-center py-12 text-ink-muted font-bold">No notes found</td></tr>'
        return
    }

    body.innerHTML = rows.map(note => {
        const ts = parseTimestampMs(note.updated_at)
        const date = ts ? new Date(ts).toLocaleString() : '—'
        const folderName = note.folder_name || note.folder_id || '—'
        const snippet = note.snippet || ''

        return `<tr class="group transition-colors hover:bg-surface-muted/50">
          <td class="px-5 py-3">${renderUserCell(note.user_id, 'orange', true, note.display_name)}</td>
          <td class="px-5 py-3 max-w-[280px]">
            <div class="flex items-center gap-2">
              <span class="font-bold text-ink truncate">${escapeHtml(note.title || 'Untitled')}</span>
              ${note.deleted ? '<span class="px-1.5 py-0.5 rounded bg-pink/20 text-pink-ink text-[9px] font-black uppercase flex-shrink-0">Trash</span>' : ''}
            </div>
            ${snippet ? `<div class="text-[11px] text-ink-muted truncate mt-0.5">${escapeHtml(snippet)}</div>` : ''}
          </td>
          <td class="hidden md:table-cell px-5 py-3">
            ${note.folder_id ? `<span class="chip bg-orange/10 text-orange-ink border-orange/30">${escapeHtml(folderName)}</span>` : '<span class="text-xs text-ink-muted italic">Root</span>'}
          </td>
          <td class="hidden sm:table-cell px-5 py-3 text-xs text-ink-muted whitespace-nowrap tabular-nums">${escapeHtml(date)}</td>
          <td class="px-5 py-3">
            <div class="flex items-center justify-end gap-2 opacity-100 md:opacity-75 md:group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
              <button type="button" onclick="openNoteModal('${escapeJsAttr(note.id)}','${escapeJsAttr(note.user_id)}')"
                class="neo-btn px-3 py-1.5 bg-blue text-on-blue rounded-xl text-xs">
                <i data-lucide="eye" class="w-3 h-3"></i> View
              </button>
              <button type="button" onclick="openDeleteModal('${escapeJsAttr(note.id)}','note','${escapeJsAttr(note.user_id)}','${escapeJsAttr(note.title || 'Untitled')}')" title="Delete note" aria-label="Delete note"
                class="neo-btn px-3 py-1.5 bg-pink text-on-pink rounded-xl text-xs">
                <i data-lucide="trash-2" class="w-3 h-3"></i>
              </button>
            </div>
          </td>
        </tr>`
    }).join('')
    lucide.createIcons({ root: body })
}

function renderScheduleTable(rows) {
    const body = document.getElementById('scheduleTableBody')
    if (!body) return
    if (!rows || !rows.length) {
        body.innerHTML = '<tr><td colspan="6" class="text-center py-12 text-ink-muted font-bold">No schedule events found</td></tr>'
        return
    }
    const recurrenceLabels = { none: 'One-time', weekly: 'Weekly', daily: 'Daily', monthly: 'Monthly' }
    body.innerHTML = rows.map(ev => {
        const recLabel = recurrenceLabels[ev.recurrence] || ev.recurrence || 'One-time'
        const isRecurring = ev.recurrence && ev.recurrence !== 'none'
        return `<tr class="group transition-colors hover:bg-surface-muted/50">
          <td class="px-5 py-3">${renderUserCell(ev.user_id, 'orange', true, ev.display_name)}</td>
          <td class="px-5 py-3">
            <div class="flex items-center gap-2">
              <div class="w-3 h-3 rounded-full flex-shrink-0 border border-line/40" style="background:${escapeHtml(ev.color || 'var(--color-orange)')}"></div>
              <span class="font-bold text-ink">${escapeHtml(ev.name || 'Untitled Event')}</span>
            </div>
          </td>
          <td class="px-5 py-3">
            <span class="chip bg-blue/10 text-blue-ink border-blue/30">${escapeHtml(ev.type_id || 'other')}</span>
          </td>
          <td class="px-5 py-3 text-xs text-ink whitespace-nowrap font-mono tabular-nums">${escapeHtml(ev.date || '—')}</td>
          <td class="hidden md:table-cell px-5 py-3">
            <span class="chip ${isRecurring ? 'bg-orange/10 text-orange-ink border-orange/30' : 'bg-surface-muted text-ink-muted border-line-muted'}">${escapeHtml(recLabel)}</span>
          </td>
          <td class="px-5 py-3">
            <div class="flex items-center justify-end gap-2 opacity-100 md:opacity-75 md:group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
              <button type="button" onclick="openScheduleModal('${escapeJsAttr(ev.id)}', '${escapeJsAttr(ev.user_id || '')}')"
                class="neo-btn px-3 py-1.5 bg-blue text-on-blue rounded-xl text-xs">
                <i data-lucide="eye" class="w-3 h-3"></i> View
              </button>
            </div>
          </td>
        </tr>`
    }).join('')
    lucide.createIcons({ root: body })
}

function renderClassesView(rows, subTab = 'admin') {
    const isAdmin = subTab === 'admin'
    const body = document.getElementById(isAdmin ? 'classAdminTableBody' : 'classUnitsTableBody')
    if (!body) return
    if (!rows || !rows.length) {
        body.innerHTML = `<tr><td colspan="5" class="text-center py-12 text-ink-muted font-bold">No ${isAdmin ? 'admin classes' : 'class units'} found</td></tr>`
        return
    }
    body.innerHTML = rows.map(cls => {
        const count = Number(isAdmin ? cls.task_count : cls.unit_count) || 0
        const noun = isAdmin ? 'task' : 'unit'
        const created = cls.created_at ? new Date(cls.created_at).toLocaleDateString() : '—'
        return `<tr class="group transition-colors hover:bg-surface-muted/50">
          <td class="px-5 py-3">${renderUserCell(cls.user_id, 'orange', false, cls.display_name)}</td>
          <td class="px-5 py-3"><span class="font-bold text-ink">${escapeHtml(cls.class_name || 'Untitled Class')}</span></td>
          <td class="px-5 py-3"><span class="chip bg-orange/10 text-orange-ink border-orange/30">${count} ${noun}${count !== 1 ? 's' : ''}</span></td>
          <td class="hidden sm:table-cell px-5 py-3 text-xs text-ink-muted tabular-nums">${escapeHtml(created)}</td>
          <td class="px-5 py-3">
            <div class="flex items-center justify-end gap-2 opacity-100 md:opacity-75 md:group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
              <button type="button" onclick="openClassModal('${escapeJsAttr(cls.id)}','${isAdmin ? 'admin' : 'units'}')" class="neo-btn px-3 py-1.5 bg-blue text-on-blue rounded-xl text-xs">
                <i data-lucide="eye" class="w-3 h-3"></i> View
              </button>
            </div>
          </td>
        </tr>`
    }).join('')
    lucide.createIcons({ root: body })
}

function setClassTab(tab) {
    scheduleClassTab = tab
    document.getElementById('classview-admin')?.classList.toggle('hidden', tab !== 'admin')
    document.getElementById('classview-units')?.classList.toggle('hidden', tab !== 'units')
    const adminBtn = document.getElementById('classtab-admin')
    const unitsBtn = document.getElementById('classtab-units')
    if (adminBtn) {
        adminBtn.className = `neo-btn px-4 py-2 ${tab === 'admin' ? 'bg-orange text-on-orange font-bold' : 'bg-surface-muted text-ink'} rounded-xl text-sm`
        adminBtn.setAttribute('aria-selected', String(tab === 'admin'))
    }
    if (unitsBtn) {
        unitsBtn.className = `neo-btn px-4 py-2 ${tab === 'units' ? 'bg-orange text-on-orange font-bold' : 'bg-surface-muted text-ink'} rounded-xl text-sm`
        unitsBtn.setAttribute('aria-selected', String(tab === 'units'))
    }
    if (currentView === 'data-details' && currentDataTab === 'classes') {
        loadDataDetailsTab(false)
    }
}

function setDataTab(tab, { load = true } = {}) {
    currentDataTab = tab
    const tabs = ['progress', 'notes', 'schedule', 'classes', 'tasks', 'myclass', 'studio']
    tabs.forEach(t => {
        const btn = document.getElementById('datatab-' + t)
        const view = document.getElementById('dataview-' + t)
        const active = t === tab
        if (btn) {
            btn.className = `neo-btn px-4 py-2 ${active ? 'bg-blue text-on-blue font-bold' : 'bg-surface-muted text-ink'} rounded-xl text-sm`
            btn.setAttribute('aria-selected', String(active))
        }
        if (view) {
            view.classList.toggle('hidden', !active)
        }
    })
    if (load && currentView === 'data-details') {
        loadDataDetailsTab(false)
    }
}

function renderTasksTable(tasks) {
    const body = document.getElementById('tasksTableBody')
    if (!body) return

    if (!tasks || !tasks.length) {
        body.innerHTML = '<tr><td colspan="5" class="text-center py-12 text-ink-muted font-bold">No tasks found</td></tr>'
        return
    }

    body.innerHTML = tasks.map(task => {
        const statusColor = task.completed ? 'green' : (task.priority === 'high' ? 'pink' : 'blue')
        const statusLabel = task.completed ? 'Completed' : (task.priority || 'Medium')
        const statusCls = CHIP_COLOR_STYLES[statusColor] || CHIP_COLOR_STYLES.blue

        return `<tr class="group transition-colors hover:bg-surface-muted/50">
            <td class="px-5 py-3">${renderUserCell(task.user_id, 'blue', false, task.display_name)}</td>
            <td class="px-5 py-3"><span class="font-bold text-ink ${task.completed ? 'line-through opacity-60' : ''}">${escapeHtml(task.text)}</span></td>
            <td class="px-5 py-3"><span class="chip bg-surface-muted text-ink-muted border-line-muted">${escapeHtml(task.category || 'General')}</span></td>
            <td class="px-5 py-3"><span class="chip ${statusCls}">${escapeHtml(statusLabel)}</span></td>
            <td class="px-5 py-3 text-right">
                <button type="button" onclick="openTaskModal('${escapeJsAttr(task.id)}')" class="neo-btn px-3 py-1.5 bg-surface-muted text-ink rounded-xl text-xs opacity-100 md:opacity-75 md:group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
                    <i data-lucide="eye" class="w-3 h-3"></i> View
                </button>
            </td>
        </tr>`
    }).join('')
    lucide.createIcons({ root: body })
}

function renderMyClassTable(rows) {
    const body = document.getElementById('myclassTableBody')
    if (!body) return

    if (!rows || !rows.length) {
        body.innerHTML = '<tr><td colspan="5" class="text-center py-12 text-ink-muted font-bold">No class records found</td></tr>'
        return
    }

    body.innerHTML = rows.map(cls => {
        const updated = cls.updated_at ? new Date(cls.updated_at).toLocaleDateString() : '—'
        const stuCount = Number(cls.student_count) || 0
        const attDays = Number(cls.att_days) || 0
        const refCount = Number(cls.ref_count) || 0

        return `<tr class="group transition-colors hover:bg-surface-muted/50">
            <td class="px-5 py-3">${renderUserCell(cls.user_id, 'orange', false, cls.display_name)}</td>
            <td class="px-5 py-3"><span class="font-bold text-ink">${escapeHtml(cls.class_name)}</span></td>
            <td class="px-5 py-3">
                <div class="flex flex-wrap gap-1.5">
                    <span class="chip bg-green/10 text-green-ink border-green/30">${stuCount} student${stuCount === 1 ? '' : 's'}</span>
                    ${attDays > 0 ? `<span class="chip bg-blue/10 text-blue-ink border-blue/30">${attDays} att day${attDays === 1 ? '' : 's'}</span>` : ''}
                    ${refCount > 0 ? `<span class="chip bg-orange/10 text-orange-ink border-orange/30">${refCount} refl</span>` : ''}
                </div>
            </td>
            <td class="px-5 py-3 text-xs text-ink-muted font-mono tabular-nums">${escapeHtml(updated)}</td>
            <td class="px-5 py-3 text-right">
                <button type="button" onclick="openMyClassRowModal('${escapeJsAttr(cls.id)}')" class="neo-btn px-3 py-1.5 bg-surface-muted text-ink rounded-xl text-xs opacity-100 md:opacity-75 md:group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
                    <i data-lucide="eye" class="w-3 h-3"></i> View
                </button>
            </td>
        </tr>`
    }).join('')
    lucide.createIcons({ root: body })
}

function renderStudioTable(items) {
    const body = document.getElementById('studioTableBody')
    if (!body) return

    if (!items || !items.length) {
        body.innerHTML = '<tr><td colspan="5" class="text-center py-12 text-ink-muted font-bold">No studio, maker, or workshop items found</td></tr>'
        return
    }

    body.innerHTML = items.map(item => {
        const tsMs = parseTimestampMs(item.ts)
        const dateStr = tsMs ? new Date(tsMs).toLocaleString() : '—'
        const chipCls = CHIP_COLOR_STYLES[item.color] || CHIP_COLOR_STYLES.blue

        return `<tr class="group transition-colors hover:bg-surface-muted/50">
            <td class="px-5 py-3">${renderUserCell(item.user_id, item.color, true, item.display_name)}</td>
            <td class="px-5 py-3">
                <span class="chip ${chipCls}">${escapeHtml(item.type_label)}</span>
            </td>
            <td class="px-5 py-3">
                <span class="font-bold text-ink">${escapeHtml(item.title)}</span>
            </td>
            <td class="px-5 py-3 text-xs text-ink-muted font-mono whitespace-nowrap tabular-nums">${escapeHtml(dateStr)}</td>
            <td class="px-5 py-3 text-right">
                <button type="button" onclick="openStudioModal('${escapeJsAttr(item.table)}', '${escapeJsAttr(item.id)}')" class="neo-btn px-3 py-1.5 bg-blue text-on-blue rounded-xl text-xs opacity-100 md:opacity-75 md:group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
                    <i data-lucide="eye" class="w-3 h-3"></i> Inspect
                </button>
            </td>
        </tr>`
    }).join('')
    lucide.createIcons({ root: body })
}
