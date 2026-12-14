// KlassKit Admin — App Inspector (Per-App Tab & Analytics)

let selectedAppId = null
let appCategoryFilter = 'all'
let appDetailSeq = 0
let appCharts = []
let appChartData = null
let lastLoadedAppDetail = null

const APP_RECORD_TAB_MAP = {
    lessonnotes: 'notes',
    'lesson-note': 'notes',
    schedule: 'schedule',
    'admin-tracker': 'classes',
    tasks: 'tasks',
    'my-class': 'myclass',
    spreadsheet: 'studio',
    'card-maker': 'studio',
    'puzzle-maker': 'studio',
    'worksheet-maker': 'studio',
    'lesson-parser': 'studio',
    'dnd-hub': 'studio'
}

function getAllCatalogAndObservedApps() {
    const map = new Map()

    // 1. Add all apps from games.json catalog
    ;(allGamesCatalog || []).forEach(g => {
        if (!g || !g.id || g.id === 'myspace-home') return
        const meta = getToolMeta(g.id)
        map.set(g.id, {
            id: g.id,
            title: g.title || meta.name,
            category: meta.category,
            icon: g.icon || meta.icon,
            color: meta.color,
            description: g.description || '',
            path: g.path || '',
            pro: Boolean(g.pro),
            active: g.active !== false,
            underConstruction: g.category === 'under-construction',
            savesAllTime: 0,
            usersAllTime: 0,
            saves7d: 0,
            users7d: 0
        })
    })

    // 2. Merge all-time tool stats from dashboardSummary
    ;(dashboardSummary?.tool_stats || []).forEach(row => {
        const meta = getToolMeta(row.canonical_tool)
        const id = meta.id
        if (!map.has(id)) {
            map.set(id, {
                id,
                title: meta.name,
                category: meta.category,
                icon: meta.icon,
                color: meta.color,
                description: '',
                path: '',
                pro: false,
                active: true,
                underConstruction: false,
                savesAllTime: 0,
                usersAllTime: 0,
                saves7d: 0,
                users7d: 0
            })
        }
        const entry = map.get(id)
        entry.savesAllTime += Number(row.saves) || 0
        entry.usersAllTime = Math.max(entry.usersAllTime, Number(row.users) || 0)
    })

    // 3. Merge 7D tool stats from dashboardSummary
    ;(dashboardSummary?.top_tools_week || []).forEach(row => {
        const meta = getToolMeta(row.canonical_tool)
        const entry = map.get(meta.id)
        if (entry) {
            entry.saves7d += Number(row.saves) || 0
            entry.users7d = Math.max(entry.users7d, Number(row.users) || 0)
        }
    })

    return Array.from(map.values()).sort((a, b) => {
        if (b.savesAllTime !== a.savesAllTime) return b.savesAllTime - a.savesAllTime
        if (b.usersAllTime !== a.usersAllTime) return b.usersAllTime - a.usersAllTime
        return a.title.localeCompare(b.title)
    })
}

function setAppCategoryFilter(cat) {
    appCategoryFilter = cat || 'all'
    ;['all', 'Tools', 'Games', 'Printables', 'Workshop', 'My Space'].forEach(c => {
        const btn = document.getElementById(`appcat-${c}`)
        if (btn) btn.classList.toggle('active', c === appCategoryFilter)
    })
    renderAppCatalogPicker()
}

function renderAppCatalogPicker() {
    const container = document.getElementById('app-search-results')
    if (!container) return

    const q = (document.getElementById('app-search')?.value || '').trim().toLowerCase()
    const apps = getAllCatalogAndObservedApps().filter(app => {
        if (appCategoryFilter !== 'all' && app.category !== appCategoryFilter) return false
        if (!q) return true
        return (
            app.title.toLowerCase().includes(q) ||
            app.id.toLowerCase().includes(q) ||
            app.category.toLowerCase().includes(q) ||
            app.description.toLowerCase().includes(q)
        )
    })

    if (!apps.length) {
        container.innerHTML = '<p class="text-xs text-ink-muted col-span-full py-2">No matching apps found.</p>'
        return
    }

    container.innerHTML = apps.map(app => {
        const isSelected = selectedAppId === app.id
        return `
            <button type="button" onclick="viewApp('${escapeJsAttr(app.id)}')"
                class="text-left p-2.5 rounded-xl border-2 transition-all flex items-center justify-between gap-2 cursor-pointer ${
                    isSelected
                        ? 'bg-blue/10 border-blue text-ink'
                        : 'bg-surface-muted/70 hover:bg-surface-muted border-line-muted hover:border-blue text-ink'
                }">
                <div class="flex items-center gap-2.5 min-w-0">
                    <div class="w-8 h-8 rounded-lg bg-card border border-line-muted flex items-center justify-center flex-shrink-0">
                        <i data-lucide="${escapeHtml(app.icon)}" class="w-4 h-4" style="color:${app.color}"></i>
                    </div>
                    <div class="min-w-0">
                        <div class="text-xs font-bold truncate">${escapeHtml(app.title)}</div>
                        <div class="text-[10px] text-ink-muted truncate">${escapeHtml(app.category)}${app.pro ? ' · Pro' : ''}</div>
                    </div>
                </div>
                <div class="text-right flex-shrink-0">
                    ${app.savesAllTime > 0
                        ? `<div class="text-[11px] font-mono font-bold text-ink">${app.savesAllTime}</div><div class="text-[9px] font-mono text-ink-muted">${app.usersAllTime}u</div>`
                        : '<span class="text-[9px] font-bold uppercase text-ink-muted">Dormant</span>'}
                </div>
            </button>
        `
    }).join('')
    lucide.createIcons({ root: container })
}

function destroyAppCharts() {
    appCharts.forEach(chart => chart.destroy())
    appCharts = []
}

function renderAppCharts() {
    destroyAppCharts()
    if (!appChartData) return

    const colors = getAdminChartColors()
    const { activity, sources } = appChartData

    const activityCanvas = document.getElementById('app-activity-chart')
    if (activityCanvas && activity.length) {
        appCharts.push(new Chart(activityCanvas, {
            type: 'bar',
            data: {
                labels: activity.map(item => {
                    const date = new Date(`${item.date}T12:00:00`)
                    return isNaN(date.getTime()) ? item.date : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
                }),
                datasets: [
                    { label: 'Saves / Records', data: activity.map(item => item.saves), backgroundColor: colors.blue, borderRadius: 3 },
                    { label: 'Tab Opens / Sessions', data: activity.map(item => item.logs), backgroundColor: colors.orange, borderRadius: 3 }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { labels: { color: colors.tickColor } } },
                scales: {
                    x: { stacked: true, ticks: { color: colors.tickColor }, grid: { display: false } },
                    y: { stacked: true, beginAtZero: true, ticks: { color: colors.tickColor, precision: 0 }, grid: { color: colors.gridColor } }
                }
            }
        }))
    }

    const sourcesCanvas = document.getElementById('app-sources-chart')
    if (sourcesCanvas && sources.length) {
        const sourcePalette = [colors.blue, colors.green, colors.orange, colors.pink]
        appCharts.push(new Chart(sourcesCanvas, {
            type: 'bar',
            data: {
                labels: sources.map(s => s.label),
                datasets: [{
                    label: 'Events',
                    data: sources.map(s => s.count),
                    backgroundColor: sources.map((_, i) => sourcePalette[i % sourcePalette.length]),
                    borderRadius: 5
                }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    x: { beginAtZero: true, ticks: { color: colors.tickColor, precision: 0 }, grid: { color: colors.gridColor } },
                    y: { ticks: { color: colors.yLabelColor }, grid: { display: false } }
                }
            }
        }))
    }
}

function jumpToAppLogs(appId) {
    if (!appId) return
    const toolFilter = document.getElementById('toolFilter')
    if (toolFilter) {
        const canonical = resolveCanonicalToolId(appId)
        const opts = Array.from(toolFilter.options)
        const match = opts.find(o => o.value === appId) || opts.find(o => o.value && resolveCanonicalToolId(o.value) === canonical)
        if (match) {
            toolFilter.value = match.value
        } else {
            const opt = document.createElement('option')
            opt.value = canonical
            opt.textContent = `${getToolMeta(canonical).name} (${canonical})`
            toolFilter.appendChild(opt)
            toolFilter.value = canonical
        }
    }
    if (typeof resetPagination === 'function') resetPagination()
    if (typeof setView === 'function') setView('logs')
}

function exportLoadedAppJson() {
    if (!lastLoadedAppDetail) {
        showToast('No app data loaded to export', 'error')
        return
    }
    const payload = {
        format: 'klasskit_admin_app_detail',
        version: 1,
        exported_at: new Date().toISOString(),
        ...lastLoadedAppDetail
    }
    let url
    let link
    try {
        url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }))
        link = document.createElement('a')
        link.href = url
        link.download = `klasskit-app-${lastLoadedAppDetail.app.id}-${new Date().toISOString().slice(0, 10)}.json`
        document.body.appendChild(link)
        link.click()
    } catch (err) {
        console.error('[Admin] Failed to export app JSON:', err)
        showToast('Failed to export app JSON', 'error')
    } finally {
        if (link) link.remove()
        if (url) setTimeout(() => URL.revokeObjectURL(url), 1000)
    }
}

async function viewApp(appId) {
    if (!appId) return
    const canonicalId = resolveCanonicalToolId(appId)
    selectedAppId = canonicalId

    if (currentView === 'app' && typeof syncHashForView === 'function') {
        syncHashForView('app')
    }
    const seq = ++appDetailSeq
    if (currentView !== 'app') {
        if (typeof closeViewModal === 'function') closeViewModal()
        setView('app')
        document.getElementById('admin-main-scroll')?.scrollTo({ top: 0 })
    }

    renderAppCatalogPicker()
    const detail = document.getElementById('app-detail')
    if (!detail) return

    destroyAppCharts()
    appChartData = null
    lastLoadedAppDetail = null
    detail.innerHTML = '<p class="text-xs text-ink-muted">Loading app analytics…</p>'

    await loadGamesCatalog()
    const allApps = getAllCatalogAndObservedApps()
    const appInfo = allApps.find(a => a.id === canonicalId) || (() => {
        const meta = getToolMeta(canonicalId)
        return {
            id: canonicalId,
            title: meta.name,
            category: meta.category,
            icon: meta.icon,
            color: meta.color,
            description: '',
            path: '',
            pro: false,
            active: true,
            underConstruction: false,
            savesAllTime: 0,
            usersAllTime: 0,
            saves7d: 0,
            users7d: 0
        }
    })()

    const excludedIds = getValidExcludedUserIds()
    const recordTab = APP_RECORD_TAB_MAP[canonicalId] || 'progress'

    // Fetch recent audit events & saved records for this app in parallel
    const auditParams = {
        p_excluded_ids: excludedIds,
        p_search: '',
        p_tool_filter: canonicalId,
        p_limit: 100,
        p_offset: 0
    }
    const auditPromise = adminRpcCapabilities.auditSourceFilter
        ? callAdminRpc('admin_list_audit_events', { ...auditParams, p_source_filter: 'all' }, { silent: true }).then(res => {
            if (res.error?.code === 'PGRST202') {
                adminRpcCapabilities.auditSourceFilter = false
                return callAdminRpc('admin_list_audit_events', auditParams, { silent: true })
            }
            return res
        })
        : callAdminRpc('admin_list_audit_events', auditParams, { silent: true })

    const recordsPromise = callAdminRpc('admin_list_records', {
        p_tab: recordTab,
        p_excluded_ids: excludedIds,
        p_search: '',
        p_tool_filter: canonicalId,
        p_status_filter: 'all',
        p_sort_col: 'updated_at',
        p_sort_dir: 'desc',
        p_page: 1,
        p_page_size: 20,
        p_include_tab_counts: false
    }, { silent: true })

    const [auditRes, recordsRes] = await Promise.all([auditPromise, recordsPromise])
    if (seq !== appDetailSeq) return

    const auditItems = Array.isArray(auditRes?.data?.items) ? auditRes.data.items : []
    const auditTotal = Number(auditRes?.data?.total) || auditItems.length
    const recordItems = Array.isArray(recordsRes?.data?.items) ? recordsRes.data.items : []
    const recordsTotal = Number(recordsRes?.data?.total) || recordItems.length

    // Build daily activity series (last 14 days) from fetched audit events
    const dayMap = new Map()
    const today = new Date()
    for (let i = 13; i >= 0; i--) {
        const d = new Date(today)
        d.setDate(today.getDate() - i)
        const key = d.toISOString().slice(0, 10)
        dayMap.set(key, { date: key, saves: 0, logs: 0 })
    }

    const sourceCounts = new Map()
    const userMap = new Map()

    auditItems.forEach(ev => {
        const ms = parseTimestampMs(ev.event_ts)
        if (ms > 0) {
            const key = new Date(ms).toISOString().slice(0, 10)
            if (dayMap.has(key)) {
                const bucket = dayMap.get(key)
                const src = String(ev.source || '').toLowerCase()
                if (src === 'session' || src === 'tab_open') bucket.logs += 1
                else bucket.saves += 1
            }
        }
        const srcKey = String(ev.source || 'saves').toLowerCase()
        const srcLabel = (typeof AUDIT_SOURCE_STYLES !== 'undefined' && AUDIT_SOURCE_STYLES[srcKey]?.label) || srcKey.replace(/_/g, ' ')
        sourceCounts.set(srcLabel, (sourceCounts.get(srcLabel) || 0) + 1)

        if (ev.user_id) {
            const existing = userMap.get(ev.user_id) || {
                user_id: ev.user_id,
                display_name: ev.display_name || String(ev.user_id).slice(0, 8),
                events: 0,
                records: 0,
                latestMs: 0
            }
            existing.events += 1
            if (ms > existing.latestMs) existing.latestMs = ms
            userMap.set(ev.user_id, existing)
        }
    })

    recordItems.forEach(rec => {
        if (!rec.user_id) return
        const ms = parseTimestampMs(rec.updated_at || rec.created_at)
        const existing = userMap.get(rec.user_id) || {
            user_id: rec.user_id,
            display_name: rec.display_name || String(rec.user_id).slice(0, 8),
            events: 0,
            records: 0,
            latestMs: 0
        }
        existing.records += 1
        if (ms > existing.latestMs) existing.latestMs = ms
        userMap.set(rec.user_id, existing)
    })

    const topUsers = Array.from(userMap.values())
        .sort((a, b) => (b.events + b.records) - (a.events + a.records) || b.latestMs - a.latestMs)
        .slice(0, 12)

    const activitySeries = Array.from(dayMap.values())
    const sourcesSeries = Array.from(sourceCounts.entries())
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count)

    appChartData = { activity: activitySeries, sources: sourcesSeries }
    lastLoadedAppDetail = {
        app: appInfo,
        stats: {
            saves_all_time: appInfo.savesAllTime,
            users_all_time: appInfo.usersAllTime,
            saves_7d: appInfo.saves7d,
            users_7d: appInfo.users7d,
            audit_total: auditTotal,
            records_total: recordsTotal
        },
        top_users: topUsers,
        recent_audit_events: auditItems.slice(0, 20),
        recent_records: recordItems.slice(0, 20)
    }

    const launchHref = appInfo.path ? `../${appInfo.path.replace(/^\.\//, '')}` : ''

    detail.innerHTML = `
        <div class="space-y-5 text-ink">
            <div class="flex flex-wrap items-center justify-between gap-2 pb-1">
                <div class="flex flex-wrap items-center gap-2">
                    <button type="button" onclick="copyTextToClipboard('${escapeJsAttr(appInfo.id)}', 'App ID copied')"
                        class="neo-btn px-3 py-1.5 bg-surface-muted text-ink rounded-xl text-xs">
                        <i data-lucide="copy" class="w-3.5 h-3.5 text-blue-ink"></i> Copy App ID
                    </button>
                    <button type="button" onclick="exportLoadedAppJson()"
                        class="neo-btn px-3 py-1.5 bg-surface-muted text-ink rounded-xl text-xs">
                        <i data-lucide="download" class="w-3.5 h-3.5 text-green-ink"></i> Export JSON
                    </button>
                    ${launchHref ? `
                    <a href="${escapeHtml(launchHref)}" target="_blank" rel="noopener noreferrer"
                        class="neo-btn px-3 py-1.5 bg-surface-muted text-ink rounded-xl text-xs">
                        <i data-lucide="external-link" class="w-3.5 h-3.5 text-orange-ink"></i> Open App
                    </a>` : ''}
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    <button type="button" onclick="jumpToAppLogs('${escapeJsAttr(appInfo.id)}')"
                        class="neo-btn px-3 py-1.5 bg-surface-muted text-ink rounded-xl text-xs">
                        <i data-lucide="scroll-text" class="w-3.5 h-3.5 text-orange-ink"></i> System Logs →
                    </button>
                    <button type="button" onclick="jumpToToolData('${escapeJsAttr(appInfo.id)}')"
                        class="neo-btn px-3.5 py-1.5 bg-blue text-on-blue rounded-xl text-xs">
                        <i data-lucide="database" class="w-3.5 h-3.5"></i> View Records →
                    </button>
                </div>
            </div>

            <div class="neo bg-surface-muted p-4 border-2 border-line-muted flex flex-wrap items-center justify-between gap-4">
                <div class="flex items-center gap-3.5 min-w-0">
                    <div class="w-12 h-12 rounded-2xl bg-card border-2 border-line flex items-center justify-center flex-shrink-0">
                        <i data-lucide="${escapeHtml(appInfo.icon)}" class="w-6 h-6" style="color:${appInfo.color}"></i>
                    </div>
                    <div class="min-w-0">
                        <div class="flex items-center gap-2 flex-wrap">
                            <h3 class="font-heading text-xl text-ink">${escapeHtml(appInfo.title)}</h3>
                            <span class="chip bg-card border-line-muted text-ink-muted">${escapeHtml(appInfo.category)}</span>
                            ${appInfo.pro ? '<span class="chip bg-orange/15 text-orange-ink border-orange/40">Pro</span>' : '<span class="chip bg-green/15 text-green-ink border-green/40">Free</span>'}
                            ${appInfo.underConstruction ? '<span class="chip bg-pink/15 text-pink-ink border-pink/40">Under Construction</span>' : ''}
                        </div>
                        <p class="text-xs text-ink-muted mt-0.5">${escapeHtml(appInfo.description || `Tool ID: ${appInfo.id}`)}</p>
                    </div>
                </div>
                <div class="text-[11px] font-mono text-ink-muted bg-card px-2.5 py-1 rounded-lg border border-line-muted">
                    ${escapeHtml(appInfo.id)}
                </div>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                <div class="neo bg-card p-3 text-center border-2 border-line-muted">
                    <div class="text-xl font-heading text-blue mb-0.5">${appInfo.savesAllTime.toLocaleString()}</div>
                    <div class="text-[9px] uppercase font-bold text-ink-muted">All-Time Saves</div>
                </div>
                <div class="neo bg-card p-3 text-center border-2 border-line-muted">
                    <div class="text-xl font-heading text-orange mb-0.5">${appInfo.saves7d.toLocaleString()}</div>
                    <div class="text-[9px] uppercase font-bold text-ink-muted">7D Saves</div>
                </div>
                <div class="neo bg-card p-3 text-center border-2 border-line-muted">
                    <div class="text-xl font-heading text-green mb-0.5">${appInfo.usersAllTime.toLocaleString()}</div>
                    <div class="text-[9px] uppercase font-bold text-ink-muted">Unique Teachers (${appInfo.users7d} 7D)</div>
                </div>
                <div class="neo bg-card p-3 text-center border-2 border-line-muted">
                    <div class="text-xl font-heading text-ink mb-0.5">${recordsTotal.toLocaleString()}</div>
                    <div class="text-[9px] uppercase font-bold text-ink-muted">Saved Records (${escapeHtml(recordTab)})</div>
                </div>
                <div class="neo bg-card p-3 text-center border-2 border-line-muted">
                    <div class="text-xl font-heading text-pink mb-0.5">${auditTotal.toLocaleString()}</div>
                    <div class="text-[9px] uppercase font-bold text-ink-muted">Audit Events</div>
                </div>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div class="neo bg-surface-muted p-4 border-2 border-line-muted">
                    <div class="flex items-center justify-between mb-3">
                        <h4 class="font-heading text-sm text-ink">14-Day Activity (Latest 100 Events)</h4>
                    </div>
                    <div class="h-52 relative">
                        ${auditItems.length
                            ? '<canvas id="app-activity-chart"></canvas>'
                            : '<div class="h-full flex items-center justify-center text-xs text-ink-muted font-bold">No recent audit events for this app</div>'}
                    </div>
                </div>
                <div class="neo bg-surface-muted p-4 border-2 border-line-muted">
                    <div class="flex items-center justify-between mb-3">
                        <h4 class="font-heading text-sm text-ink">Event Sources</h4>
                    </div>
                    <div class="h-52 relative">
                        ${sourcesSeries.length
                            ? '<canvas id="app-sources-chart"></canvas>'
                            : '<div class="h-full flex items-center justify-center text-xs text-ink-muted font-bold">No event source breakdown available</div>'}
                    </div>
                </div>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div class="neo bg-surface-muted p-4 border-2 border-line-muted space-y-2.5">
                    <div class="flex items-center justify-between">
                        <h4 class="font-heading text-sm text-ink">Active Users (Sampled)</h4>
                        <span class="text-[10px] font-mono text-ink-muted">${topUsers.length} user${topUsers.length === 1 ? '' : 's'}</span>
                    </div>
                    <div class="space-y-1.5 max-h-72 overflow-y-auto scrollbar pr-1">
                        ${topUsers.length ? topUsers.map(u => `
                            <button type="button" onclick="viewUser('${escapeJsAttr(u.user_id)}')"
                                class="w-full flex items-center justify-between p-2.5 bg-card hover:border-blue border border-line-muted rounded-xl text-left transition-colors cursor-pointer">
                                <div class="min-w-0 pr-2">
                                    <div class="text-xs font-bold text-ink truncate">${escapeHtml(u.display_name)}</div>
                                    <div class="text-[10px] font-mono text-ink-muted">${formatRelativeTime(u.latestMs)}</div>
                                </div>
                                <div class="flex items-center gap-1.5 flex-shrink-0 text-[10px] font-mono">
                                    ${u.events ? `<span class="px-2 py-0.5 rounded-lg bg-surface-muted text-ink">${u.events} ev</span>` : ''}
                                    ${u.records ? `<span class="px-2 py-0.5 rounded-lg bg-blue/10 text-blue-ink">${u.records} rec</span>` : ''}
                                </div>
                            </button>
                        `).join('') : '<p class="text-xs text-ink-muted py-4 text-center">No user activity recorded for this app yet.</p>'}
                    </div>
                </div>

                <div class="neo bg-surface-muted p-4 border-2 border-line-muted space-y-2.5">
                    <div class="flex items-center justify-between">
                        <h4 class="font-heading text-sm text-ink">Recent Audit Events</h4>
                        <span class="text-[10px] font-mono text-ink-muted">Latest ${Math.min(15, auditItems.length)}</span>
                    </div>
                    <div class="space-y-1.5 max-h-72 overflow-y-auto scrollbar pr-1">
                        ${auditItems.length ? auditItems.slice(0, 15).map(ev => {
                            const srcKey = String(ev.source || 'saves').toLowerCase()
                            const srcStyle = (typeof AUDIT_SOURCE_STYLES !== 'undefined' && AUDIT_SOURCE_STYLES[srcKey]) || { label: srcKey.replace(/_/g, ' '), cls: 'bg-blue/10 text-blue border-blue/30' }
                            const name = ev.display_name || String(ev.user_id || '').slice(0, 8)
                            const ms = parseTimestampMs(ev.event_ts)
                            return `
                                <div class="p-2.5 bg-card border border-line-muted rounded-xl flex items-center justify-between gap-2">
                                    <div class="min-w-0">
                                        <div class="flex items-center gap-1.5 flex-wrap">
                                            <button type="button" onclick="viewUser('${escapeJsAttr(ev.user_id)}')" class="text-xs font-bold text-ink hover:text-blue-ink truncate cursor-pointer">${escapeHtml(name)}</button>
                                            <span class="chip !text-[9px] !py-0 !px-1.5 ${srcStyle.cls}">${escapeHtml(srcStyle.label)}</span>
                                        </div>
                                        ${ev.label ? `<div class="text-[10px] text-ink-muted font-mono truncate mt-0.5">${escapeHtml(String(ev.label))}</div>` : ''}
                                    </div>
                                    <span class="text-[10px] font-mono text-ink-muted flex-shrink-0">${formatRelativeTime(ms)}</span>
                                </div>
                            `
                        }).join('') : '<p class="text-xs text-ink-muted py-4 text-center">No recent audit events.</p>'}
                    </div>
                </div>
            </div>
        </div>
    `

    lucide.createIcons({ root: detail })
    renderAppCharts()
}
