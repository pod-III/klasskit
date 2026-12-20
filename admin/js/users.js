// KlassKit Admin — Shared Table/Filter Helpers & Users View

// ── SHARED UI & CLIPBOARD HELPERS ──
function updateSearchClearBtn() {
    const input = document.getElementById('searchInput')
    const btn = document.getElementById('searchClearBtn')
    if (!input || !btn) return
    btn.classList.toggle('hidden', !input.value.trim())
}

function clearSearchInput() {
    const input = document.getElementById('searchInput')
    if (!input) return
    input.value = ''
    updateSearchClearBtn()
    resetPagination()
    applyFilters()
    input.focus()
}

function onToolFilterChange() {
    resetPagination()
    applyFilters()
}

function resetPagination(keys) {
    const targetKeys = keys || ['users', 'progress', 'notes', 'schedule', 'classes', 'classesUnits', 'tasks', 'myclass', 'studio', 'cloud', 'logs']
    targetKeys.forEach(k => {
        if (k in pagination) pagination[k] = 1
    })
}

async function copyTextToClipboard(text, successMsg = 'Copied to clipboard') {
    const value = text == null ? '' : String(text)
    if (!value) return
    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(value)
        } else {
            const ta = document.createElement('textarea')
            ta.value = value
            ta.style.position = 'fixed'
            ta.style.opacity = '0'
            document.body.appendChild(ta)
            ta.select()
            document.execCommand('copy')
            ta.remove()
        }
        showToast(successMsg)
    } catch (err) {
        console.error('[Copy] Failed:', err)
        showToast('Failed to copy to clipboard', 'error')
    }
}

function setPillGroupActive(prefix, activeKey, keys) {
    keys.forEach(k => {
        const el = document.getElementById(`${prefix}-${k}`)
        if (el) el.classList.toggle('active', k === activeKey)
    })
}

function setUserRoleFilter(role) {
    userRoleFilter = role
    setPillGroupActive('userfilter', role, ['all', 'user', 'pro', 'admin', 'active7d', 'logs_only'])
    resetPagination(['users'])
    applyFilters()
}

function setNotesStatusFilter(status) {
    notesStatusFilter = status
    setPillGroupActive('notesfilter', status, ['all', 'active', 'trashed'])
    resetPagination(['notes'])
    applyFilters()
}

function setTasksStatusFilter(status) {
    tasksStatusFilter = status
    setPillGroupActive('tasksfilter', status, ['all', 'pending', 'completed'])
    resetPagination(['tasks'])
    applyFilters()
}

function setStudioTypeFilter(type) {
    studioTypeFilter = type || 'all'
    const sel = document.getElementById('studioTypeFilter')
    if (sel && sel.value !== studioTypeFilter) sel.value = studioTypeFilter
    resetPagination(['studio'])
    applyFilters()
}

function updatePaginationBar(key, total, page, pageSize, note = '') {
    const totalCount = Number(total) || 0
    const size = Number(pageSize) || PAGE_SIZE
    const totalPages = Math.ceil(totalCount / size) || 1
    const safePage = Math.min(Math.max(Number(page) || 1, 1), totalPages)
    pagination[key] = safePage

    if (!pagination.lastFilteredCounts) pagination.lastFilteredCounts = {}
    pagination.lastFilteredCounts[key] = totalCount

    const start = (safePage - 1) * size
    const end = Math.min(start + size, totalCount)

    const infoEl = document.getElementById(`${key}-page-info`)
    if (infoEl) {
        const base = totalCount > 0
            ? `Showing ${start + 1}–${end} of ${totalCount} · Page ${safePage} of ${totalPages}`
            : '0 items · Page 1 of 1'
        infoEl.textContent = note ? `${note} · ${base}` : base
    }

    const prevBtn = document.getElementById(`${key}-prev-btn`)
    const nextBtn = document.getElementById(`${key}-next-btn`)
    if (prevBtn) {
        const atStart = safePage <= 1
        prevBtn.disabled = atStart
        prevBtn.classList.toggle('opacity-40', atStart)
        prevBtn.classList.toggle('cursor-not-allowed', atStart)
    }
    if (nextBtn) {
        const atEnd = safePage >= totalPages
        nextBtn.disabled = atEnd
        nextBtn.classList.toggle('opacity-40', atEnd)
        nextBtn.classList.toggle('cursor-not-allowed', atEnd)
    }
}

const USER_CELL_STYLES = {
    blue: 'bg-blue/20 border-blue/30 text-blue-ink group-hover/user:border-blue',
    orange: 'bg-orange/20 border-orange/30 text-orange-ink group-hover/user:border-orange',
    pink: 'bg-pink/20 border-pink/30 text-pink-ink group-hover/user:border-pink',
    green: 'bg-green/20 border-green/30 text-green-ink group-hover/user:border-green'
}

const CHIP_COLOR_STYLES = {
    blue: 'bg-blue/10 text-blue-ink border-blue/30',
    orange: 'bg-orange/10 text-orange-ink border-orange/30',
    pink: 'bg-pink/10 text-pink-ink border-pink/30',
    green: 'bg-green/10 text-green-ink border-green/30'
}

function renderUserCell(userId, color = 'blue', showSubId = true, displayNameFallback = null) {
    const uid = String(userId || '')
    const profile = allProfiles[uid]
    const name = displayNameFallback || profile?.display_name || '—'
    const initial = name[0]?.toUpperCase() || '?'
    const badgeCls = USER_CELL_STYLES[color] || USER_CELL_STYLES.blue
    return `
        <button type="button" onclick="viewUser('${escapeJsAttr(uid)}')" title="Inspect user profile"
            class="flex items-center gap-2 text-left group/user rounded-lg focus:outline-none">
            <div class="w-7 h-7 rounded-lg border-2 flex items-center justify-center text-xs font-heading flex-shrink-0 transition-colors ${badgeCls}">${escapeHtml(initial)}</div>
            <div class="min-w-0">
                <div class="font-bold text-ink text-sm truncate group-hover/user:text-blue-ink transition-colors">${escapeHtml(name)}</div>
                ${showSubId ? `<div class="font-mono text-[10px] text-ink-muted">${escapeHtml(uid.slice(0, 8))}...</div>` : ''}
            </div>
        </button>`
}

async function filterDataByUser(userId, preferredTool = '') {
    const searchInput = document.getElementById('searchInput')
    const toolFilter = document.getElementById('toolFilter')
    if (searchInput) searchInput.value = userId
    if (toolFilter) {
        if (preferredTool) {
            const targetCanonical = resolveCanonicalToolId(preferredTool)
            const options = Array.from(toolFilter.options)
            const matchedOption = options.find(o => o.value === preferredTool) ||
                options.find(o => o.value && resolveCanonicalToolId(o.value) === targetCanonical)
            toolFilter.value = matchedOption ? matchedOption.value : ''
        } else {
            toolFilter.value = ''
        }
    }
    updateSearchClearBtn()
    closeViewModal()
    resetPagination()

    if (preferredTool && TOOL_TAB_MAP[preferredTool]) {
        setDataTab(TOOL_TAB_MAP[preferredTool], { load: false })
        setView('data-details')
        return
    }

    setDataTab('progress', { load: false })
    setView('data-details')
}

// ── TOOL FILTER & SERVER DISPATCH PIPELINE ──
function populateToolFilter(distinctKeys = []) {
    const toolsSet = new Set([
        ...(Array.isArray(distinctKeys) ? distinctKeys.filter(k => k && k !== 'klasskit_hub' && k !== 'hub') : []),
        'lesson-note',
        'schedule',
        'admin-tracker',
        'tasks',
        'my-class',
        'spreadsheet',
        'card-maker',
        'puzzle-maker',
        'worksheet-maker',
        'lesson-parser',
        'dnd-hub'
    ])
    const tools = [...toolsSet].sort()
    const sel = document.getElementById('toolFilter')
    if (!sel) return
    const previous = sel.value
    sel.innerHTML = '<option value="">All tools</option>' +
        tools.map(t => {
            const meta = getToolMeta(t)
            return `<option value="${escapeHtml(t)}">${escapeHtml(meta.name)} (${escapeHtml(t)})</option>`
        }).join('')
    if (previous && tools.includes(previous)) sel.value = previous
}

function getGlobalFilterParams() {
    const searchInput = document.getElementById('searchInput')
    const toolFilter = document.getElementById('toolFilter')
    return {
        search: searchInput ? searchInput.value.trim() : '',
        tool: toolFilter ? toolFilter.value : '',
        excludedIds: getValidExcludedUserIds()
    }
}

function renderActiveFilterBanner() {
    const banner = document.getElementById('activeFilterBanner')
    const chipsEl = document.getElementById('activeFilterChips')
    if (!banner || !chipsEl) return

    const { search, tool } = getGlobalFilterParams()
    const filterableViews = new Set(['users', 'data-details', 'logs', 'cloud', 'dashboard'])
    if (!filterableViews.has(currentView) || (!search && !tool)) {
        banner.classList.add('hidden')
        chipsEl.innerHTML = ''
        return
    }

    const parts = []
    if (search) {
        const matchedProfile = allProfiles[search]
        if (matchedProfile) {
            parts.push(`<span class="chip bg-blue/10 text-blue-ink border-blue/40">User: ${escapeHtml(matchedProfile.display_name || search.slice(0, 8))}</span>`)
            parts.push(`<button type="button" onclick="viewUser('${escapeJsAttr(search)}')" class="text-[11px] font-heading text-blue-ink hover:underline">Inspect Profile →</button>`)
        } else {
            parts.push(`<span class="chip bg-blue/10 text-blue-ink border-blue/40">Search: "${escapeHtml(search)}"</span>`)
        }
    }
    if (tool) {
        const meta = getToolMeta(tool)
        parts.push(`<span class="chip bg-orange/10 text-orange-ink border-orange/40">Tool: ${escapeHtml(meta.name)}</span>`)
    }
    if (currentView === 'dashboard' && search) {
        parts.push(`<span class="text-[11px] text-ink-muted">Filtering Dashboard tool breakdown · <button type="button" onclick="setView('users')" class="font-bold text-blue-ink hover:underline">Search Users →</button></span>`)
    }

    chipsEl.innerHTML = parts.join('')
    banner.classList.remove('hidden')
}

async function applyFilters() {
    updateSearchClearBtn()
    renderActiveFilterBanner()
    if (currentView === 'users') {
        await loadUsersView()
    } else if (currentView === 'data-details') {
        await loadDataDetailsTab(true)
    } else if (currentView === 'logs') {
        if (typeof renderLogsTable === 'function') await renderLogsTable()
    } else if (currentView === 'cloud') {
        if (typeof renderCloudTable === 'function') await renderCloudTable()
    } else if (currentView === 'dashboard' && typeof renderToolsPerformanceSection === 'function' && dashboardSummary) {
        renderToolsPerformanceSection(dashboardSummary)
    }
}

function clearFilters() {
    const searchInput = document.getElementById('searchInput')
    const toolFilter = document.getElementById('toolFilter')
    if (searchInput) searchInput.value = ''
    if (toolFilter) toolFilter.value = ''
    userRoleFilter = 'all'
    notesStatusFilter = 'all'
    tasksStatusFilter = 'all'
    studioTypeFilter = 'all'
    auditSourceFilter = 'all'
    logsLevelFilter = 'all'
    cloudQuotaFilter = 'all'
    setPillGroupActive('userfilter', 'all', ['all', 'user', 'pro', 'admin', 'active7d', 'logs_only'])
    setPillGroupActive('notesfilter', 'all', ['all', 'active', 'trashed'])
    setPillGroupActive('tasksfilter', 'all', ['all', 'pending', 'completed'])
    setPillGroupActive('logsfilter', 'all', ['all', 'saves', 'logs', 'session', 'tab_open'])
    setPillGroupActive('logslevel', 'all', ['all', 'audit', 'info', 'warn', 'error', 'debug'])
    setPillGroupActive('cloudfilter', 'all', ['all', 'active', 'high'])
    const studioSel = document.getElementById('studioTypeFilter')
    if (studioSel) studioSel.value = 'all'
    updateSearchClearBtn()
    resetPagination()
    applyFilters()
}

// ── USERS VIEW (Server-Paginated) ──
async function loadUsersView() {
    const body = document.getElementById('usersTableBody')
    if (!body) return

    const seq = ++reqSeq.users
    if (body.children.length === 0) {
        body.innerHTML = '<tr><td colspan="8" class="text-center py-12 text-ink-muted font-bold">Loading users…</td></tr>'
    } else {
        body.classList.add('opacity-50')
    }

    try {
        const { search, tool, excludedIds } = getGlobalFilterParams()
        const conf = sortConfig.users || { col: 'active', dir: 'desc' }

        const { data, error } = await callAdminRpc('admin_list_users', {
            p_excluded_ids: excludedIds,
            p_search: search,
            p_role_filter: userRoleFilter,
            p_tool_filter: tool,
            p_sort_col: conf.col,
            p_sort_dir: conf.dir,
            p_page: pagination.users || 1,
            p_page_size: PAGE_SIZE
        })

        if (seq !== reqSeq.users) return
        if (error || !data) {
            body.innerHTML = renderErrorRow(8, 'Failed to load users', 'loadUsersView()')
            return
        }

        const total = Number(data.total) || 0
        const totalPages = Math.ceil(total / PAGE_SIZE) || 1
        if ((pagination.users || 1) > totalPages) {
            pagination.users = totalPages
            return loadUsersView()
        }

        const roleCounts = data.role_counts || {}
        Object.entries(roleCounts).forEach(([k, val]) => {
            const el = document.getElementById(`userfilter-count-${k}`)
            if (el) el.textContent = Number(val) || 0
        })

        const countEl = document.getElementById('userCount')
        if (countEl) countEl.textContent = `${total} user${total === 1 ? '' : 's'}`

        updatePaginationBar('users', total, pagination.users, PAGE_SIZE)

        const items = Array.isArray(data.items) ? data.items : []
        lastLoadedUsersItems = items
        items.forEach(p => {
            allProfiles[p.id] = { ...(allProfiles[p.id] || {}), ...p }
        })

        renderUsersTable(items)
        updateSortIcons('users')
    } finally {
        if (seq === reqSeq.users) body.classList.remove('opacity-50')
    }
}

function exportUsersCsv() {
    const rows = (lastLoadedUsersItems || []).map(u => [
        u.display_name || '',
        u.email || '',
        u.id || '',
        u.role || 'user',
        ((Number(u.storage_usage) || 0) / (1024 * 1024)).toFixed(2),
        Number(u.saves_count ?? u.records_count) || 0,
        Number(u.logs_count) || 0,
        u.last_tool_used || '',
        u.last_active_ts || ''
    ])
    exportCsvRows(
        `klasskit-users-${new Date().toISOString().slice(0, 10)}.csv`,
        ['Display Name', 'Email', 'User ID', 'Role', 'Storage (MB)', 'Saves', 'Logs', 'Last Tool', 'Last Active'],
        rows
    )
}

function renderUsersTable(users) {
    const body = document.getElementById('usersTableBody')
    if (!body) return
    if (!users.length) {
        const { search, tool } = getGlobalFilterParams()
        const hasFilters = Boolean(search || tool || userRoleFilter !== 'all')
        body.innerHTML = `<tr><td colspan="8" class="text-center py-12 text-ink-muted font-bold">
            <div class="space-y-3">
                <div>No users match the current filter</div>
                ${hasFilters ? '<button type="button" onclick="clearFilters()" class="neo-btn px-3 py-1.5 bg-surface-muted text-ink rounded-xl text-xs">Clear Filters</button>' : ''}
            </div>
        </td></tr>`
        return
    }

    const today = new Date()
    today.setHours(0, 0, 0, 0)

    body.innerHTML = users.map(profile => {
        const uid = profile.id
        const name = profile.display_name || '—'
        const email = profile.email || ''
        const role = profile.role || 'user'
        const userToolIds = Array.isArray(profile.tools_list) ? profile.tools_list : []
        const recordsCount = Number(profile.records_count) || 0
        const hasBreakdown = profile.saves_count !== undefined && profile.logs_count !== undefined
        const savesCount = Number(profile.saves_count ?? recordsCount) || 0
        const logsCount = Number(profile.logs_count) || 0
        const tabOpensCount = Number(profile.tab_opens_count) || 0
        const sessionsCount = Number(profile.sessions_count) || 0

        let activeDate = 'Never'
        let activeDotClass = 'bg-ink-muted/40'
        const latestTs = parseTimestampMs(profile.last_active_ts)
        const activeTitle = latestTs > 0 ? new Date(latestTs).toLocaleString() : 'No recorded activity'

        if (latestTs > 0) {
            const thatDay = new Date(latestTs)
            thatDay.setHours(0, 0, 0, 0)
            const diffDays = Math.round((today - thatDay) / (1000 * 60 * 60 * 24))

            if (diffDays === 0) { activeDate = 'Today'; activeDotClass = 'bg-green' }
            else if (diffDays === 1) { activeDate = 'Yesterday'; activeDotClass = 'bg-green' }
            else if (diffDays < 7) { activeDate = `${diffDays} days ago`; activeDotClass = 'bg-blue' }
            else activeDate = thatDay.toLocaleDateString()
        }

        const initial = name[0]?.toUpperCase() || '?'
        const isAdmin = role === 'admin'
        const isPro = role === 'pro'

        const avatarClass = isAdmin
            ? 'bg-pink/15 border-2 border-pink/40 text-pink-ink'
            : isPro
                ? 'bg-orange/15 border-2 border-orange/40 text-orange-ink'
                : 'bg-blue/15 border-2 border-blue/40 text-blue-ink'

        const selectClass = isAdmin
            ? 'text-pink-ink border-pink/40'
            : isPro
                ? 'text-orange-ink border-orange/40'
                : 'text-ink-muted border-line-muted'

        const displayTools = userToolIds.slice(0, 4)
        const extraToolsCount = Math.max(0, userToolIds.length - displayTools.length)
        const usedBytes = Number(profile.storage_usage) || 0
        const limitBytes = Number(profile.storage_limit) || getDefaultStorageQuota(profile.role)
        const storagePct = Math.min(100, Math.round((usedBytes / limitBytes) * 100))
        const barColor = storagePct < 60 ? 'bg-green' : (storagePct < 85 ? 'bg-orange' : 'bg-pink')
        const lastToolId = profile.last_tool_used || ''
        const lastToolTs = parseTimestampMs(profile.last_tool_ts)
        const lastToolMeta = lastToolId ? getToolMeta(lastToolId) : null
        const lastToolTimeLabel = lastToolTs > 0 ? formatRelativeTime(lastToolTs) : ''
        const lastToolTimeTitle = lastToolTs > 0 ? new Date(lastToolTs).toLocaleString() : ''

        const activitySummaryText = hasBreakdown
            ? `${savesCount} saves · ${logsCount} logs${(tabOpensCount || sessionsCount) ? ` (${tabOpensCount}o/${sessionsCount}s)` : ''}`
            : (recordsCount > 0 ? `${recordsCount} saved records` : 'No saved records')

        return `<tr class="group transition-colors hover:bg-surface-muted/50">
          <td class="px-5 py-3">
            <button type="button" onclick="viewUser('${escapeJsAttr(uid)}')" class="flex items-center gap-3 text-left group/name focus:outline-none">
              <div class="w-8 h-8 rounded-lg flex items-center justify-center font-heading text-sm flex-shrink-0 ${avatarClass}">${escapeHtml(initial)}</div>
              <div class="min-w-0">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="font-bold text-ink group-hover/name:text-blue-ink transition-colors">${escapeHtml(name)}</span>
                  ${isAdmin ? '<span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-pink/15 border border-pink/40 text-[9px] font-black text-pink-ink uppercase tracking-wider">🛡️ Admin</span>' : ''}
                  ${isPro ? '<span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-orange/15 border border-orange/40 text-[9px] font-black text-orange-ink uppercase tracking-wider">⭐ Pro</span>' : ''}
                </div>
                <div class="text-[10px] text-ink-muted font-mono truncate max-w-[240px]">
                  ${email ? `${escapeHtml(email)} · ` : ''}${activitySummaryText}
                </div>
              </div>
            </button>
          </td>
          <td class="hidden md:table-cell px-5 py-3">
            <div class="inline-flex items-center gap-1.5">
              <span class="font-mono text-xs text-ink-muted" title="${escapeHtml(uid)}">${escapeHtml(uid.slice(0, 10))}…</span>
              <button type="button" onclick="copyTextToClipboard('${escapeJsAttr(uid)}', 'User ID copied')" title="Copy full User ID" aria-label="Copy full User ID"
                class="p-1 rounded-md text-ink-muted hover:text-blue-ink hover:bg-surface-muted transition-colors">
                <i data-lucide="copy" class="w-3 h-3"></i>
              </button>
            </div>
          </td>
          <td class="px-5 py-3">
            <select aria-label="Change role for ${escapeHtml(name)}" onchange="updateRole('${escapeJsAttr(uid)}', this.value)"
              class="role-select bg-card border-2 rounded-lg text-[10px] font-black uppercase px-2 py-1 outline-none focus:border-blue transition-colors cursor-pointer ${selectClass}">
              <option value="user" ${role === 'user' ? 'selected' : ''}>👤 User</option>
              <option value="pro" ${isPro ? 'selected' : ''}>⭐ Pro</option>
              <option value="admin" ${isAdmin ? 'selected' : ''}>🛡️ Admin</option>
            </select>
          </td>
          <td class="px-5 py-3">
            <div class="flex flex-col gap-1">
                <div class="flex justify-between items-center w-24 tabular-nums">
                    <span class="text-[10px] font-bold text-ink">${(usedBytes / (1024 * 1024)).toFixed(1)} MB</span>
                    <span class="text-[10px] text-ink-muted font-mono">${storagePct}%</span>
                </div>
                <div class="w-24 h-1.5 bg-surface-muted rounded-full overflow-hidden border border-line-muted">
                    <div class="h-full ${barColor}" style="width: ${storagePct}%"></div>
                </div>
            </div>
          </td>
          <td class="hidden lg:table-cell px-5 py-3">
            ${userToolIds.length === 0 ? '<span class="text-xs text-ink-muted italic">No activity yet</span>' :
                `<div class="flex flex-wrap gap-1">
              ${displayTools.map(t => {
                    const meta = getToolMeta(t)
                    return `<button type="button" onclick="filterDataByUser('${escapeJsAttr(uid)}', '${escapeJsAttr(t)}')" class="chip bg-blue/10 text-blue-ink border-blue/30 hover:bg-blue/20 transition-colors cursor-pointer" title="Filter ${escapeHtml(meta.name)} data for ${escapeHtml(name)}">${escapeHtml(meta.name)}</button>`
                }).join('')}
              ${extraToolsCount > 0 ? `<button type="button" onclick="viewUser('${escapeJsAttr(uid)}')" class="chip bg-surface-muted text-ink-muted border-line-muted hover:text-ink transition-colors cursor-pointer">+${extraToolsCount} more</button>` : ''}
            </div>`}
          </td>
          <td class="hidden md:table-cell px-5 py-3">
            ${lastToolMeta ? `
              <div class="flex flex-col gap-0.5 items-start">
                <button type="button" onclick="filterDataByUser('${escapeJsAttr(uid)}', '${escapeJsAttr(lastToolId)}')"
                  class="chip bg-surface-muted border-line-muted hover:border-blue transition-colors cursor-pointer"
                  style="color:${escapeHtml(lastToolMeta.color)}"
                  title="Filter ${escapeHtml(lastToolMeta.name)} data for ${escapeHtml(name)}">${escapeHtml(lastToolMeta.name)}</button>
                ${lastToolTimeLabel ? `<span class="text-[10px] text-ink-muted font-mono" title="${escapeHtml(lastToolTimeTitle)}">${escapeHtml(lastToolTimeLabel)}</span>` : ''}
              </div>
            ` : '<span class="text-xs text-ink-muted italic">—</span>'}
          </td>
          <td class="px-5 py-3 text-xs text-ink-muted font-bold whitespace-nowrap tabular-nums" title="${escapeHtml(activeTitle)}">
            <div class="inline-flex items-center gap-1.5">
              <span class="w-2 h-2 rounded-full flex-shrink-0 ${activeDotClass}"></span>
              <span>${escapeHtml(activeDate)}</span>
            </div>
          </td>
          <td class="px-5 py-3">
            <div class="flex items-center justify-end gap-1.5 opacity-100 md:opacity-75 md:group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
              <button type="button" onclick="filterDataByUser('${escapeJsAttr(uid)}')" title="View user's records in Data Details"
                class="neo-btn px-2.5 py-1.5 bg-surface-muted text-ink rounded-xl text-xs">
                <i data-lucide="database" class="w-3 h-3"></i> Data
              </button>
              <button type="button" onclick="viewUser('${escapeJsAttr(uid)}')" title="Inspect profile details"
                class="neo-btn px-3 py-1.5 bg-blue text-on-blue rounded-xl text-xs">
                <i data-lucide="eye" class="w-3 h-3"></i> Details
              </button>
            </div>
          </td>
        </tr>`
    }).join('')
    lucide.createIcons({ root: body })
}
