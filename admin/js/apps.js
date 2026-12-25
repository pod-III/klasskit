// KlassKit Admin — App Inspector Studio (Per-App Catalog & Telemetry)

let selectedAppId = null
let appCategoryFilter = 'all'
let appDetailSeq = 0
let appCharts = []
let appChartData = null
let lastLoadedAppDetail = null
let appSearchTimeout = null
let _cachedObservedApps = null
let _cachedObservedAppsKey = null

function getAllCatalogAndObservedApps() {
    const cacheKey = `${catalogLoaded ? activeCatalogGames.length : 0}:${dashboardSummaryContext?.loaded_at || ''}`
    if (_cachedObservedApps && _cachedObservedAppsKey === cacheKey) return _cachedObservedApps
    const map = new Map()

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

    ;(dashboardSummary?.top_tools_week || []).forEach(row => {
        const meta = getToolMeta(row.canonical_tool)
        const entry = map.get(meta.id)
        if (entry) {
            entry.saves7d += Number(row.saves) || 0
            entry.users7d = Math.max(entry.users7d, Number(row.users) || 0)
        }
    })

    const result = Array.from(map.values()).sort((a, b) => {
        if (b.savesAllTime !== a.savesAllTime) return b.savesAllTime - a.savesAllTime
        if (b.usersAllTime !== a.usersAllTime) return b.usersAllTime - a.usersAllTime
        return a.title.localeCompare(b.title)
    })
    _cachedObservedApps = result
    _cachedObservedAppsKey = cacheKey
    return result
}

function scheduleAppSearch() {
    clearTimeout(appSearchTimeout)
    appSearchTimeout = setTimeout(() => {
        renderAppCatalogPicker()
    }, 150)
}

function setAppCategoryFilter(cat) {
    appCategoryFilter = cat || 'all'
    ;['all', 'Tools', 'Games', 'Printables', 'Worlds', 'Workshop', 'My Space'].forEach(c => {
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
        container.innerHTML = `<div class="col-span-full py-4 text-center text-xs text-ink-muted font-bold">No apps match "${escapeHtml(q || appCategoryFilter)}".</div>`
        return
    }

    container.innerHTML = apps.map(app => {
        const isSelected = selectedAppId === app.id
        const iconBg = colorWithAlpha(app.color, 0.14)
        const iconBorder = colorWithAlpha(app.color, 0.4)
        return `
            <button type="button" onclick="viewApp('${escapeJsAttr(app.id)}')"
                class="app-picker-tile ${isSelected ? 'is-selected' : ''} text-left p-2.5 rounded-xl flex items-center justify-between gap-2 cursor-pointer">
                <div class="flex items-center gap-2.5 min-w-0">
                    <div class="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style="background:${iconBg}; border:1.5px solid ${iconBorder}">
                        <i data-lucide="${escapeHtml(app.icon)}" class="w-4 h-4" style="color:${escapeHtml(app.color)}"></i>
                    </div>
                    <div class="min-w-0">
                        <div class="text-xs font-bold text-ink truncate">${escapeHtml(app.title)}</div>
                        <div class="text-[10px] text-ink-muted truncate flex items-center gap-1">
                            <span>${escapeHtml(app.category)}</span>
                            ${app.pro ? '<span class="text-orange-ink font-black">· PRO</span>' : ''}
                            ${app.underConstruction ? '<span class="text-pink-ink font-black">· WIP</span>' : ''}
                        </div>
                    </div>
                </div>
                <div class="text-right flex-shrink-0 tabular-nums">
                    ${app.savesAllTime > 0
                        ? `<div class="text-[11px] font-mono font-bold text-ink leading-none">${app.savesAllTime}</div><div class="text-[9px] font-mono text-ink-muted mt-0.5">${app.usersAllTime}u</div>`
                        : '<span class="text-[9px] font-black uppercase text-ink-muted bg-card px-1.5 py-0.5 rounded border border-line-muted">Idle</span>'}
                </div>
            </button>
        `
    }).join('')
    createIconsIn(container)
}

function destroyAppCharts() {
    appCharts.forEach(chart => chart.destroy())
    appCharts = []
}

function renderAppCharts() {
    destroyAppCharts()
    if (!appChartData) return

    const colors = getAdminChartColors()
    const tooltipBase = {
        backgroundColor: colors.tooltipBg,
        borderColor: colors.tooltipBorder,
        borderWidth: 2,
        titleFont: { family: 'Fredoka', size: 13, weight: '700' },
        bodyFont: { family: 'Nunito', size: 12, weight: '700' },
        titleColor: colors.tooltipTitle,
        bodyColor: colors.tooltipBody,
        padding: 10,
        cornerRadius: 12
    }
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
                    { label: 'Saves / Records', data: activity.map(item => item.saves), backgroundColor: colors.blue, borderRadius: 4 },
                    { label: 'Tab Opens / Sessions', data: activity.map(item => item.logs), backgroundColor: colors.orange, borderRadius: 4 }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { labels: { color: colors.tickColor, font: { family: 'Nunito', weight: 'bold', size: 11 }, usePointStyle: true } }, tooltip: tooltipBase },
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
                    borderRadius: 6
                }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false }, tooltip: tooltipBase },
                scales: {
                    x: { beginAtZero: true, ticks: { color: colors.tickColor, precision: 0 }, grid: { color: colors.gridColor } },
                    y: { ticks: { color: colors.yLabelColor, font: { family: 'Fredoka', weight: '600', size: 11 } }, grid: { display: false } }
                }
            }
        }))
    }
}

function jumpToAppLogs(appId) {
    if (!appId) return
    resolveToolFilterOption(appId)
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
    exportJsonFile(
        `klasskit-app-${lastLoadedAppDetail.app.id}-${new Date().toISOString().slice(0, 10)}.json`,
        payload,
        'Failed to export app JSON'
    )
}

function exportAppUsersCsv() {
    const users = lastLoadedAppDetail?.top_users || []
    const appId = lastLoadedAppDetail?.app?.id || 'app'
    exportCsvRows(
        `klasskit-app-${appId}-users-${new Date().toISOString().slice(0, 10)}.csv`,
        ['Display Name', 'User ID', 'Sampled Events', 'Sampled Records', 'Last Seen'],
        users.map(u => [
            u.display_name || '',
            u.user_id || '',
            u.events || 0,
            u.records || 0,
            u.latestMs ? new Date(u.latestMs).toISOString() : ''
        ])
    )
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
    detail.innerHTML = `<div class="space-y-3" aria-hidden="true">
        <div class="kk-skeleton h-20 rounded-2xl w-full"></div>
        <div class="grid grid-cols-2 lg:grid-cols-5 gap-3">${'<div class="kk-skeleton h-16 rounded-2xl"></div>'.repeat(5)}</div>
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">${'<div class="kk-skeleton h-52 rounded-2xl"></div>'.repeat(2)}</div>
    </div>`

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
    const recordTab = TOOL_TAB_MAP[canonicalId] || 'progress'

    const [auditRes, recordsRes] = await Promise.all([
        callAuditEventsRpc({
            p_excluded_ids: excludedIds,
            p_search: '',
            p_tool_filter: canonicalId,
            p_source_filter: 'all',
            p_limit: 100,
            p_offset: 0
        }, { silent: true }),
        callAdminRpc('admin_list_records', {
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
    ])
    if (seq !== appDetailSeq) return

    const auditItems = Array.isArray(auditRes?.data?.items) ? auditRes.data.items : []
    const auditTotal = Number(auditRes?.data?.total) || auditItems.length
    const recordItems = Array.isArray(recordsRes?.data?.items) ? recordsRes.data.items : []
    const recordsTotal = Number(recordsRes?.data?.total) || recordItems.length

    const dayMap = new Map()
    const today = new Date()
    for (let i = 13; i >= 0; i--) {
        const d = new Date(today)
        d.setDate(today.getDate() - i)
        const key = localDateKey(d)
        dayMap.set(key, { date: key, saves: 0, logs: 0 })
    }

    const sourceCounts = new Map()
    const userMap = new Map()

    auditItems.forEach(ev => {
        const ms = parseTimestampMs(ev.event_ts)
        if (ms > 0) {
            const key = localDateKey(ms)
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
    const maxUserScore = topUsers.length ? Math.max(1, topUsers[0].events + topUsers[0].records) : 1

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
    const heroIconBg = colorWithAlpha(appInfo.color, 0.16)
    const heroIconBorder = colorWithAlpha(appInfo.color, 0.45)

    detail.innerHTML = `
        <div class="space-y-4 text-ink">
            <!-- Unified Hero App Header -->
            <div class="p-4 rounded-2xl bg-surface-muted/60 border-2 border-line-muted flex flex-wrap items-center justify-between gap-4">
                <div class="flex items-center gap-3.5 min-w-0 flex-1">
                    <div class="w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-hard-xs" style="background:${heroIconBg}; border:2px solid ${heroIconBorder}">
                        <i data-lucide="${escapeHtml(appInfo.icon)}" class="w-7 h-7" style="color:${escapeHtml(appInfo.color)}"></i>
                    </div>
                    <div class="min-w-0">
                        <div class="flex items-center gap-2 flex-wrap">
                            <h3 class="font-heading text-xl text-ink leading-tight">${escapeHtml(appInfo.title)}</h3>
                            <span class="chip bg-card border-line-muted text-ink-muted">${escapeHtml(appInfo.category)}</span>
                            ${appInfo.pro ? '<span class="chip bg-orange/15 text-orange-ink border-orange/40">Pro</span>' : '<span class="chip bg-green/15 text-green-ink border-green/40">Free</span>'}
                            ${appInfo.underConstruction ? '<span class="chip bg-pink/15 text-pink-ink border-pink/40">WIP</span>' : ''}
                        </div>
                        <p class="text-xs text-ink-muted mt-0.5 line-clamp-2">${escapeHtml(appInfo.description || `Catalog module ID: ${appInfo.id}`)}</p>
                    </div>
                </div>
                <div class="flex flex-wrap items-center gap-1.5">
                    <button type="button" onclick="copyTextToClipboard('${escapeJsAttr(appInfo.id)}', 'App ID copied')" title="Copy App ID"
                        class="neo-btn !px-2.5 !py-1.5 bg-surface-muted text-ink text-xs">
                        <i data-lucide="copy" class="w-3.5 h-3.5 text-blue-ink"></i> ${escapeHtml(appInfo.id)}
                    </button>
                    <button type="button" onclick="exportLoadedAppJson()" class="neo-btn !px-2.5 !py-1.5 bg-surface-muted text-ink text-xs">
                        <i data-lucide="download" class="w-3.5 h-3.5 text-green-ink"></i> JSON
                    </button>
                    <button type="button" onclick="exportAppUsersCsv()" class="neo-btn !px-2.5 !py-1.5 bg-surface-muted text-ink text-xs">
                        <i data-lucide="file-spreadsheet" class="w-3.5 h-3.5 text-blue-ink"></i> CSV
                    </button>
                    ${launchHref ? `
                    <a href="${escapeHtml(launchHref)}" target="_blank" rel="noopener noreferrer" class="neo-btn !px-2.5 !py-1.5 bg-surface-muted text-ink text-xs">
                        <i data-lucide="external-link" class="w-3.5 h-3.5 text-orange-ink"></i> Open
                    </a>` : ''}
                    <button type="button" onclick="jumpToAppLogs('${escapeJsAttr(appInfo.id)}')" class="neo-btn !px-2.5 !py-1.5 bg-surface-muted text-ink text-xs">
                        <i data-lucide="scroll-text" class="w-3.5 h-3.5 text-orange-ink"></i> Logs
                    </button>
                    <button type="button" onclick="jumpToToolData('${escapeJsAttr(appInfo.id)}')" class="neo-btn !px-3 !py-1.5 bg-blue text-on-blue text-xs">
                        <i data-lucide="database" class="w-3.5 h-3.5"></i> Records →
                    </button>
                </div>
            </div>

            <!-- 5-Tile Metric Strip -->
            <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                <div class="inspector-subcard p-3 text-center border-kk-blue/60">
                    <div class="text-xl font-heading text-blue-ink tabular-nums">${appInfo.savesAllTime.toLocaleString()}</div>
                    <div class="text-[9.5px] uppercase font-black text-ink-muted">All-Time Saves</div>
                </div>
                <div class="inspector-subcard p-3 text-center border-kk-orange/60">
                    <div class="text-xl font-heading text-orange-ink tabular-nums">${appInfo.saves7d.toLocaleString()}</div>
                    <div class="text-[9.5px] uppercase font-black text-ink-muted">7D Saves</div>
                </div>
                <div class="inspector-subcard p-3 text-center border-kk-green/60">
                    <div class="text-xl font-heading text-green-ink tabular-nums">${appInfo.usersAllTime.toLocaleString()}</div>
                    <div class="text-[9.5px] uppercase font-black text-ink-muted">Teachers (${appInfo.users7d} 7D)</div>
                </div>
                <div class="inspector-subcard p-3 text-center">
                    <div class="text-xl font-heading text-ink tabular-nums">${recordsTotal.toLocaleString()}</div>
                    <div class="text-[9.5px] uppercase font-black text-ink-muted">Records (${escapeHtml(recordTab)})</div>
                </div>
                <div class="inspector-subcard p-3 text-center border-kk-pink/60">
                    <div class="text-xl font-heading text-pink-ink tabular-nums">${auditTotal.toLocaleString()}</div>
                    <div class="text-[9.5px] uppercase font-black text-ink-muted">Audit Events</div>
                </div>
            </div>

            <!-- Charts Row -->
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div class="inspector-subcard p-4">
                    <h4 class="font-heading text-sm text-ink mb-2">14-Day Activity (Latest 100 Events)</h4>
                    <div class="h-52 relative">
                        ${auditItems.length
                            ? '<canvas id="app-activity-chart"></canvas>'
                            : renderEmptyCard({ icon: 'bar-chart-2', title: 'No recent events', subtitle: 'No audit events recorded for this app yet.' })}
                    </div>
                </div>
                <div class="inspector-subcard p-4">
                    <h4 class="font-heading text-sm text-ink mb-2">Event Sources</h4>
                    <div class="h-52 relative">
                        ${sourcesSeries.length
                            ? '<canvas id="app-sources-chart"></canvas>'
                            : renderEmptyCard({ icon: 'pie-chart', title: 'No source breakdown', subtitle: 'Waiting for events from this app.' })}
                    </div>
                </div>
            </div>

            <!-- Active Users & Recent Timeline -->
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div class="inspector-subcard p-4 space-y-2.5">
                    <div class="flex items-center justify-between">
                        <h4 class="font-heading text-sm text-ink flex items-center gap-2"><i data-lucide="users" class="w-4 h-4 text-blue-ink"></i> Active Users (Sampled)</h4>
                        <span class="chip bg-surface-muted text-ink-muted border-line-muted">${topUsers.length}</span>
                    </div>
                    <div class="space-y-1.5 max-h-72 overflow-y-auto scrollbar pr-1">
                        ${topUsers.length ? topUsers.map(u => {
                            const score = u.events + u.records
                            const pct = Math.max(8, Math.round((score / maxUserScore) * 100))
                            return `
                            <button type="button" onclick="viewUser('${escapeJsAttr(u.user_id)}')"
                                class="w-full p-2.5 bg-surface-muted/60 hover:bg-surface-muted border border-line-muted hover:border-blue rounded-xl text-left transition-colors cursor-pointer group">
                                <div class="flex items-center justify-between gap-2 mb-1">
                                    <div class="flex items-center gap-2.5 min-w-0">
                                        ${renderAvatarBadge(u.display_name, allProfiles[u.user_id]?.role || 'user', 'w-7 h-7 text-xs')}
                                        <div class="min-w-0">
                                            <div class="text-xs font-bold text-ink truncate group-hover:text-blue-ink transition-colors">${escapeHtml(u.display_name)}</div>
                                            <div class="text-[10px] font-mono text-ink-muted">${formatRelativeTime(u.latestMs)}</div>
                                        </div>
                                    </div>
                                    <div class="flex items-center gap-1 flex-shrink-0 text-[10px] font-mono tabular-nums">
                                        ${u.events ? `<span class="px-1.5 py-0.5 rounded bg-card border border-line-muted text-ink">${u.events} ev</span>` : ''}
                                        ${u.records ? `<span class="px-1.5 py-0.5 rounded bg-blue/10 border border-blue/30 text-blue-ink">${u.records} rec</span>` : ''}
                                    </div>
                                </div>
                                <div class="h-1 bg-canvas rounded-full overflow-hidden">
                                    <div class="h-full rounded-full bg-blue" style="width:${pct}%"></div>
                                </div>
                            </button>`
                        }).join('') : renderEmptyCard({ icon: 'user-x', title: 'No users yet', subtitle: 'No user activity recorded for this app.' })}
                    </div>
                </div>

                <div class="inspector-subcard p-4 space-y-2.5">
                    <div class="flex items-center justify-between">
                        <h4 class="font-heading text-sm text-ink flex items-center gap-2"><i data-lucide="activity" class="w-4 h-4 text-green-ink"></i> Recent Audit Events</h4>
                        <span class="chip bg-surface-muted text-ink-muted border-line-muted">Latest ${Math.min(15, auditItems.length)}</span>
                    </div>
                    <div class="space-y-1.5 max-h-72 overflow-y-auto scrollbar pr-1">
                        ${auditItems.length ? `<div class="timeline-rail space-y-1.5">${auditItems.slice(0, 15).map(ev => {
                            const srcKey = String(ev.source || 'saves').toLowerCase()
                            const srcStyle = (typeof AUDIT_SOURCE_STYLES !== 'undefined' && AUDIT_SOURCE_STYLES[srcKey]) || { label: srcKey.replace(/_/g, ' '), cls: 'bg-blue/10 text-blue-ink border-blue/30' }
                            const name = ev.display_name || String(ev.user_id || '').slice(0, 8)
                            const ms = parseTimestampMs(ev.event_ts)
                            return `
                                <div class="relative flex items-start justify-between gap-2 py-1.5 pr-2 rounded-xl hover:bg-surface-muted/60">
                                    <div class="flex items-start gap-2.5 min-w-0">
                                        <span class="relative z-10 w-7 h-7 rounded-lg bg-card border-2 border-line-muted flex items-center justify-center text-[10px] font-heading text-ink-muted flex-shrink-0">${escapeHtml(String(name)[0]?.toUpperCase() || '?')}</span>
                                        <div class="min-w-0">
                                            <div class="flex items-center gap-1.5 flex-wrap">
                                                <button type="button" onclick="viewUser('${escapeJsAttr(ev.user_id)}')" class="text-xs font-bold text-ink hover:text-blue-ink truncate cursor-pointer">${escapeHtml(name)}</button>
                                                <span class="chip !text-[9px] !py-0 !px-1.5 ${srcStyle.cls}">${escapeHtml(srcStyle.label)}</span>
                                            </div>
                                            ${ev.label ? `<div class="text-[10px] text-ink-muted font-mono truncate mt-0.5">${escapeHtml(String(ev.label))}</div>` : ''}
                                        </div>
                                    </div>
                                    <span class="text-[10px] font-mono text-ink-muted flex-shrink-0 mt-0.5">${formatRelativeTime(ms)}</span>
                                </div>`
                        }).join('')}</div>` : renderEmptyCard({ icon: 'scroll-text', title: 'No recent events', subtitle: 'Audit events for this app will stream here.' })}
                    </div>
                </div>
            </div>
        </div>
    `

    createIconsIn(detail)
    renderAppCharts()
}
