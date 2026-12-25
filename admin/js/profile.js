// KlassKit Admin — User Profile Dossier & Charts

let selectedProfileId = null
let profileSearchTimeout = null
let profileSearchSeq = 0
let profileDetailSeq = 0
let profileCharts = []
let profileChartData = null
let lastLoadedProfileDetail = null

function scheduleProfileSearch() {
    clearTimeout(profileSearchTimeout)
    const seq = ++profileSearchSeq
    const search = document.getElementById('profile-search').value.trim()
    const results = document.getElementById('profile-search-results')
    if (!search) {
        results.innerHTML = ''
        return
    }
    results.innerHTML = '<div class="flex items-center gap-2 text-xs text-ink-muted py-1.5"><span class="w-2 h-2 rounded-full bg-blue pulse"></span>Searching users…</div>'
    profileSearchTimeout = setTimeout(() => searchProfiles(search, seq), 300)
}

async function searchProfiles(search, seq) {
    const results = document.getElementById('profile-search-results')
    const { data, error } = await callAdminRpc('admin_search_profiles', {
        p_search: search,
        p_selected_ids: [],
        p_limit: 50
    })
    if (seq !== profileSearchSeq) return
    if (error || !data || !Array.isArray(data.matches)) {
        results.innerHTML = '<p class="text-xs text-pink-ink font-bold py-1.5">Failed to search users.</p>'
        return
    }
    if (!data.matches.length) {
        results.innerHTML = '<p class="text-xs text-ink-muted py-1.5">No matching users found.</p>'
        return
    }
    results.innerHTML = `<div class="grid grid-cols-1 md:grid-cols-2 gap-1.5 pt-1">${data.matches.map(profile => {
        const name = profile.display_name || 'Unknown'
        const roleMeta = getRoleMeta(profile.role)
        const isSelected = selectedProfileId === profile.id
        return `
        <button type="button" onclick="viewUser('${escapeJsAttr(profile.id)}')"
            class="app-picker-tile ${isSelected ? 'is-selected' : ''} w-full text-left px-3 py-2 rounded-xl flex items-center justify-between gap-2.5 cursor-pointer">
            <div class="flex items-center gap-2.5 min-w-0">
                ${renderAvatarBadge(name, profile.role, 'w-8 h-8 text-xs')}
                <div class="min-w-0">
                    <div class="flex items-center gap-1.5">
                        <span class="font-bold text-xs text-ink truncate">${escapeHtml(name)}</span>
                        ${roleMeta.shortBadge}
                    </div>
                    <div class="text-[10.5px] font-mono text-ink-muted truncate">${escapeHtml(profile.email || profile.id)}</div>
                </div>
            </div>
            <i data-lucide="chevron-right" class="w-3.5 h-3.5 text-ink-muted flex-shrink-0"></i>
        </button>`
    }).join('')}</div>` +
        (data.matches.length === 50 ? '<p class="text-[11px] text-ink-muted pt-1.5">Showing up to 50 results. Refine your search to find others.</p>' : '')
    createIconsIn(results)
}

function destroyProfileCharts() {
    profileCharts.forEach(chart => chart.destroy())
    profileCharts = []
}

function renderProfileCharts() {
    destroyProfileCharts()
    if (!profileChartData) return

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
    const { tools, activity } = profileChartData
    const toolCanvas = document.getElementById('profile-tools-chart')
    if (toolCanvas && tools.length) {
        profileCharts.push(new Chart(toolCanvas, {
            type: 'bar',
            data: {
                labels: tools.slice(0, 10).map(item => item.meta.name),
                datasets: [{
                    label: 'Recorded activity',
                    data: tools.slice(0, 10).map(item => item.count),
                    backgroundColor: tools.slice(0, 10).map(item => item.meta.color),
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

    const activityCanvas = document.getElementById('profile-activity-chart')
    if (activityCanvas && activity.length) {
        profileCharts.push(new Chart(activityCanvas, {
            type: 'bar',
            data: {
                labels: activity.map(item => {
                    const date = new Date(`${item.date}T12:00:00`)
                    return isNaN(date.getTime()) ? item.date : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
                }),
                datasets: [
                    { label: 'Saved records / items', data: activity.map(item => Number(item.saves) || 0), backgroundColor: colors.blue, borderRadius: 4 },
                    { label: 'Tab history / sessions', data: activity.map(item => Number(item.logs) || 0), backgroundColor: colors.orange, borderRadius: 4 }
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
}

function profileOverview(userId, data) {
    const toolGroups = new Map()
    ;(Array.isArray(data.canonical_counts) ? data.canonical_counts : []).forEach(item => {
        const meta = getToolMeta(item.canonical_tool)
        if (!toolGroups.has(meta.id)) {
            toolGroups.set(meta.id, { meta, keys: [], count: 0, saves: 0, tab_opens: 0, last_ts: null })
        }
        const tool = toolGroups.get(meta.id)
        tool.keys.push(item.canonical_tool)
        tool.count += Number(item.count) || 0
        tool.saves = tool.saves == null || item.saves == null ? null : tool.saves + (Number(item.saves) || 0)
        tool.tab_opens = tool.tab_opens == null || item.tab_opens == null ? null : tool.tab_opens + (Number(item.tab_opens) || 0)
        if (parseTimestampMs(item.last_ts) > parseTimestampMs(tool.last_ts)) tool.last_ts = item.last_ts
    })
    const tools = Array.from(toolGroups.values()).sort((a, b) => b.count - a.count || a.meta.name.localeCompare(b.meta.name))
    const activity = Array.isArray(data.activity_breakdown) ? data.activity_breakdown : []
    profileChartData = { tools, activity }
    const total = tools.reduce((sum, item) => sum + item.count, 0)
    const maxToolCount = tools.length ? Math.max(1, tools[0].count) : 1
    const activityTotal = activity.reduce((sum, item) => sum + (Number(item.total) || 0), 0)
    const formatCount = value => Number(value).toLocaleString()
    const createdMs = parseTimestampMs(data.profile.created_at)
    const lastSignInMs = parseTimestampMs(data.profile.last_sign_in_at)

    return `
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div class="inspector-subcard p-3.5 border-kk-blue/60">
                <div class="flex items-center justify-between mb-1">
                    <span class="text-[9.5px] text-ink-muted uppercase font-black tracking-wider">Top tool by recorded activity</span>
                    <i data-lucide="award" class="w-3.5 h-3.5 text-blue-ink flex-shrink-0"></i>
                </div>
                <div class="font-heading text-lg text-blue-ink truncate">${tools.length ? escapeHtml(tools[0].meta.name) : '—'}</div>
                <div class="text-[11px] text-ink-muted font-mono tabular-nums">${tools.length ? `${formatCount(tools[0].count)} recorded` : 'No tool activity'}</div>
            </div>
            <div class="inspector-subcard p-3.5 border-kk-orange/60">
                <div class="flex items-center justify-between mb-1">
                    <span class="text-[9.5px] text-ink-muted uppercase font-black tracking-wider">Tools with activity</span>
                    <i data-lucide="blocks" class="w-3.5 h-3.5 text-orange-ink flex-shrink-0"></i>
                </div>
                <div class="font-heading text-lg text-orange-ink tabular-nums">${formatCount(tools.length)}</div>
                <div class="text-[11px] text-ink-muted font-mono tabular-nums">${formatCount(total)} recorded across tools</div>
            </div>
            <div class="inspector-subcard p-3.5 border-kk-green/60">
                <div class="flex items-center justify-between mb-1">
                    <span class="text-[9.5px] text-ink-muted uppercase font-black tracking-wider">Recorded in last 14 days</span>
                    <i data-lucide="trending-up" class="w-3.5 h-3.5 text-green-ink flex-shrink-0"></i>
                </div>
                <div class="font-heading text-lg text-green-ink tabular-nums">${activity.length ? formatCount(activityTotal) : '—'}</div>
                <div class="text-[11px] text-ink-muted">${activity.length ? 'Based on recorded timestamps' : 'Not available'}</div>
            </div>
            <div class="inspector-subcard p-3.5 border-kk-pink/60">
                <div class="flex items-center justify-between mb-1">
                    <span class="text-[9.5px] text-ink-muted uppercase font-black tracking-wider">Account created</span>
                    <i data-lucide="calendar" class="w-3.5 h-3.5 text-pink-ink flex-shrink-0"></i>
                </div>
                <div class="font-heading text-lg text-pink-ink tabular-nums">${createdMs ? escapeHtml(new Date(createdMs).toLocaleDateString()) : '—'}</div>
                <div class="text-[11px] text-ink-muted">Last sign-in: ${lastSignInMs ? escapeHtml(new Date(lastSignInMs).toLocaleDateString()) : '—'}</div>
            </div>
        </div>

        <p class="text-[11px] text-ink-muted leading-relaxed bg-surface-muted/50 border border-line-muted rounded-xl px-3.5 py-2 flex items-start gap-2">
            <i data-lucide="info" class="w-3.5 h-3.5 text-blue-ink flex-shrink-0 mt-0.5"></i>
            <span>Recorded activity combines saved records or items with available tab history. It is not time spent or a complete count of uses: saved records use their latest timestamp and tab history may retain only the latest open per tool.</span>
        </p>

        <div class="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <div class="inspector-subcard p-4">
                <div class="flex items-center justify-between mb-2">
                    <div>
                        <h3 class="font-heading text-sm text-ink">Most active tools</h3>
                        <p class="text-[11px] text-ink-muted">Top 10 by all-time recorded activity, excluding sessions.</p>
                    </div>
                    <span class="chip bg-blue/10 text-blue-ink border-blue/30">${tools.length}</span>
                </div>
                ${tools.length ? '<div class="h-60"><canvas id="profile-tools-chart" role="img" aria-label="Top tools by recorded activity; full values are listed in the tool breakdown below"></canvas></div>' : renderEmptyCard({ icon: 'bar-chart-2', title: 'No tool activity recorded', subtitle: 'This account has not saved or opened tools yet.' })}
            </div>
            <div class="inspector-subcard p-4">
                <div class="flex items-center justify-between mb-2">
                    <div>
                        <h3 class="font-heading text-sm text-ink">Recorded activity over time</h3>
                        <p class="text-[11px] text-ink-muted">Last 14 days, grouped by recorded timestamps. Includes sessions.</p>
                    </div>
                    ${activity.length ? `<span class="chip bg-green/10 text-green-ink border-green/30">${formatCount(activityTotal)} total</span>` : ''}
                </div>
                ${activity.length ? `
                <div class="h-60"><canvas id="profile-activity-chart" role="img" aria-label="Recorded activity over the last 14 days; daily values are available below"></canvas></div>
                <details class="mt-2.5 text-xs text-ink-muted bg-surface-muted/40 rounded-xl border border-line-muted px-3 py-2">
                    <summary class="cursor-pointer font-bold text-ink select-none">Daily values</summary>
                    <div class="overflow-x-auto mt-2">
                        <table class="admin-table w-full text-left">
                            <thead><tr class="border-b border-line-muted text-[10px] uppercase tracking-wider text-ink-muted"><th class="p-2">Date</th><th class="p-2">Saved items</th><th class="p-2">Tab history / sessions</th><th class="p-2">Total</th></tr></thead>
                            <tbody class="divide-y divide-line-muted">${activity.map(item => `<tr><td class="p-2 font-mono">${escapeHtml(item.date)}</td><td class="p-2 font-mono tabular-nums">${formatCount(Number(item.saves) || 0)}</td><td class="p-2 font-mono tabular-nums">${formatCount(Number(item.logs) || 0)}</td><td class="p-2 font-mono font-bold text-ink tabular-nums">${formatCount(Number(item.total) || 0)}</td></tr>`).join('')}</tbody>
                        </table>
                    </div>
                </details>` : renderEmptyCard({ icon: 'calendar-x', title: 'Daily activity is not available from this server', subtitle: 'Timezone-aware profile telemetry RPC is required.' })}
            </div>
        </div>

        <div class="inspector-subcard overflow-hidden">
            <div class="px-4 py-3 border-b-2 border-line-muted bg-surface-muted/35 flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h3 class="font-heading text-sm text-ink">Adopted Tools &amp; Activity Volume (${tools.length})</h3>
                    <p class="text-[11px] text-ink-muted">All-time ranking. Select a tool key to inspect its data. A dash means the server did not provide that breakdown.</p>
                </div>
            </div>
            ${tools.length ? `
            <div class="overflow-x-auto">
                <table id="profile-tool-breakdown" class="admin-table w-full text-xs text-left">
                    <thead><tr class="border-b-2 border-line-muted text-[10px] font-black uppercase tracking-wider text-ink-muted">
                        <th class="px-4 py-2.5">Tool</th>
                        <th class="px-4 py-2.5">Recorded</th>
                        <th class="px-4 py-2.5">Saved items</th>
                        <th class="px-4 py-2.5">Tab history</th>
                        <th class="px-4 py-2.5">Latest</th>
                    </tr></thead>
                    <tbody class="divide-y divide-line-muted">${tools.map(item => {
                        const pct = Math.max(4, Math.round((item.count / maxToolCount) * 100))
                        const iconBg = colorWithAlpha(item.meta.color, 0.14)
                        const iconBorder = colorWithAlpha(item.meta.color, 0.38)
                        return `
                        <tr>
                            <td class="px-4 py-2.5">
                                <div class="flex items-center gap-2.5">
                                    <span class="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0" style="background:${iconBg}; border:1.5px solid ${iconBorder}">
                                        <i data-lucide="${escapeHtml(item.meta.icon)}" class="w-3.5 h-3.5" style="color:${escapeHtml(item.meta.color)}"></i>
                                    </span>
                                    <div class="min-w-0">
                                        <div class="font-bold text-ink">${escapeHtml(item.meta.name)}</div>
                                        <div class="text-[10.5px] text-ink-muted flex flex-wrap items-center gap-x-1">
                                            <span>${escapeHtml(item.meta.category)}</span>
                                            <span>·</span>
                                            ${item.keys.map(key => `<button type="button" onclick="filterDataByUser('${escapeJsAttr(userId)}', '${escapeJsAttr(key)}')" class="text-blue-ink hover:underline font-mono cursor-pointer">${escapeHtml(key)}</button>`).join(', ')}
                                        </div>
                                        <div class="h-1 w-32 bg-canvas rounded-full overflow-hidden mt-1">
                                            <div class="h-full rounded-full" style="width:${pct}%; background:${escapeHtml(item.meta.color)}"></div>
                                        </div>
                                    </div>
                                </div>
                            </td>
                            <td class="px-4 py-2.5 font-mono font-bold text-ink tabular-nums">${formatCount(item.count)}</td>
                            <td class="px-4 py-2.5 font-mono tabular-nums">${item.saves == null ? '—' : formatCount(item.saves)}</td>
                            <td class="px-4 py-2.5 font-mono tabular-nums">${item.tab_opens == null ? '—' : formatCount(item.tab_opens)}</td>
                            <td class="px-4 py-2.5 whitespace-nowrap font-mono text-[11px] text-ink-muted tabular-nums">${parseTimestampMs(item.last_ts) ? escapeHtml(new Date(parseTimestampMs(item.last_ts)).toLocaleString()) : '—'}</td>
                        </tr>`
                    }).join('')}</tbody>
                </table>
            </div>` : renderEmptyCard({ icon: 'layers', title: 'No tool activity recorded', subtitle: 'No saved sets, progress rows, or tab opens found.' })}
        </div>`
}

function exportLoadedProfileJson() {
    if (!lastLoadedProfileDetail?.profile) {
        showToast('No loaded profile to export', 'error')
        return
    }
    const uid = lastLoadedProfileDetail.profile.id || 'user'
    exportJsonFile(`klasskit-profile-${String(uid).slice(0, 8)}.json`, lastLoadedProfileDetail, 'Failed to export profile')
}

async function viewUser(userId) {
    selectedProfileId = userId
    if (currentView === 'profile' && typeof syncHashForView === 'function') syncHashForView('profile')
    const seq = ++profileDetailSeq
    if (currentView !== 'profile') {
        closeViewModal()
        setView('profile')
        document.getElementById('admin-main-scroll')?.scrollTo({ top: 0 })
    }
    const detail = document.getElementById('profile-detail')
    if (!detail) return
    destroyProfileCharts()
    profileChartData = null
    lastLoadedProfileDetail = null
    detail.innerHTML = `<div class="space-y-3" aria-hidden="true">
        <div class="kk-skeleton h-20 rounded-2xl w-full"></div>
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">${'<div class="kk-skeleton h-20 rounded-2xl"></div>'.repeat(4)}</div>
        <div class="kk-skeleton h-56 rounded-2xl w-full"></div>
    </div>`

    let data = null
    let error = null
    if (adminRpcCapabilities.userDetailTz) {
        ;({ data, error } = await callAdminRpc('admin_get_user_detail', {
            p_user_id: userId,
            p_tz_offset_min: getLocalTzOffsetMin()
        }, { silent: true }))
        if (error?.code === 'PGRST202') {
            adminRpcCapabilities.userDetailTz = false
            const retry = await callAdminRpc('admin_get_user_detail', { p_user_id: userId })
            data = retry.data
            error = retry.error
        } else if (error) {
            showToast('Error loading user detail: ' + error.message, 'error')
        }
    } else {
        ;({ data, error } = await callAdminRpc('admin_get_user_detail', { p_user_id: userId }))
    }
    if (seq !== profileDetailSeq) return
    if (error || !data?.profile) {
        detail.innerHTML = renderEmptyCard({
            icon: 'alert-circle',
            title: error?.message || 'Profile not found',
            subtitle: 'Could not load this user dossier from Supabase.',
            actionHtml: `<button type="button" onclick="viewUser('${escapeJsAttr(userId)}')" class="neo-btn !px-3 !py-1.5 bg-surface-muted text-ink text-xs"><i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i> Retry</button>`
        })
        createIconsIn(detail)
        return
    }

    lastLoadedProfileDetail = data
    const profile = data.profile
    allProfiles[userId] = { ...(allProfiles[userId] || {}), ...profile }

    const counts = data.counts || {}
    const recentNotes = Array.isArray(data.recent_notes) ? data.recent_notes : []
    const openTabs = Array.isArray(data.open_tabs) ? data.open_tabs : []
    const recentSessions = Array.isArray(data.recent_sessions) ? data.recent_sessions : []
    const recentLogs = Array.isArray(data.recent_logs) ? data.recent_logs : []

    const hasPhase6Telemetry = counts.total_activity !== undefined || counts.total_logs !== undefined || counts.sessions !== undefined || counts.tab_opens !== undefined
    const name = profile.display_name || String(userId).slice(0, 8)
    const email = profile.email || '—'
    const role = profile.role || 'user'
    const roleMeta = getRoleMeta(role)
    const isExcluded = getExcludedUserIds().includes(userId)
    const formatTs = (ts) => {
        const ms = parseTimestampMs(ts)
        return ms ? new Date(ms).toLocaleString() : '—'
    }

    const usedBytes = Number(profile.storage_usage) || 0
    const limitBytes = Number(profile.storage_limit) || getDefaultStorageQuota(role)
    const storageUi = renderStorageBar(usedBytes, limitBytes, 'w-full')
    const lastActiveMs = parseTimestampMs(profile.last_active_ts)
    const lastActiveStr = lastActiveMs ? `${formatRelativeTime(lastActiveMs)} (${new Date(lastActiveMs).toLocaleDateString()})` : 'Never'

    detail.innerHTML = `
        <div class="space-y-4 text-ink">
            <!-- Hero Profile Dossier Header -->
            <div class="p-4 rounded-2xl bg-surface-muted/60 border-2 border-line-muted flex flex-wrap items-center justify-between gap-4">
                <div class="flex items-center gap-3.5 min-w-0">
                    ${renderAvatarBadge(name, role, 'w-14 h-14 text-2xl shadow-hard-xs')}
                    <div class="min-w-0">
                        <div class="flex items-center gap-2 flex-wrap">
                            <h2 class="font-heading text-xl text-ink leading-tight">${escapeHtml(name)} — Profile Details</h2>
                            ${roleMeta.shortBadge || '<span class="chip bg-card text-ink-muted border-line-muted">User</span>'}
                            ${isExcluded ? '<span class="chip bg-pink/15 text-pink-ink border-pink/40">Excluded</span>' : ''}
                        </div>
                        <div class="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-ink-muted">
                            <span class="font-semibold text-ink">${escapeHtml(email)}</span>
                            <button type="button" onclick="copyTextToClipboard('${escapeJsAttr(userId)}', 'User ID copied')" title="Copy full User ID"
                                class="inline-flex items-center gap-1 font-mono text-[10.5px] bg-card px-2 py-0.5 rounded-md border border-line-muted hover:border-blue hover:text-blue-ink cursor-pointer">
                                ${escapeHtml(userId.slice(0, 12))}… <i data-lucide="copy" class="w-3 h-3"></i>
                            </button>
                            <span class="font-mono text-[11px]">Last active: ${escapeHtml(lastActiveStr)}</span>
                        </div>
                    </div>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    <select aria-label="Change user role" onchange="updateRole('${escapeJsAttr(userId)}', this.value)"
                        class="role-select bg-card border-2 rounded-xl text-xs font-black uppercase px-2.5 py-1.5 outline-none focus:border-blue cursor-pointer ${roleMeta.selectCls}">
                        <option value="user" ${role === 'user' ? 'selected' : ''}>👤 User</option>
                        <option value="pro" ${role === 'pro' ? 'selected' : ''}>⭐ Pro</option>
                        <option value="admin" ${role === 'admin' ? 'selected' : ''}>🛡️ Admin</option>
                    </select>
                    <button type="button" onclick="toggleProfileExclusion('${escapeJsAttr(userId)}')"
                        class="neo-btn !px-3 !py-1.5 text-xs ${isExcluded ? 'bg-pink/15 text-pink-ink border-pink/40' : 'bg-surface-muted text-ink'}">
                        <i data-lucide="filter" class="w-3.5 h-3.5"></i> ${isExcluded ? 'Include' : 'Exclude'}
                    </button>
                    <button type="button" onclick="exportLoadedProfileJson()" class="neo-btn !px-3 !py-1.5 bg-surface-muted text-ink text-xs">
                        <i data-lucide="download" class="w-3.5 h-3.5 text-green-ink"></i> Export JSON
                    </button>
                    <button type="button" onclick="filterDataByUser('${escapeJsAttr(userId)}')" class="neo-btn !px-3.5 !py-1.5 bg-blue text-on-blue text-xs">
                        <i data-lucide="database" class="w-3.5 h-3.5"></i> View User's Data →
                    </button>
                </div>
            </div>

            ${profileOverview(userId, data)}

            <!-- Secondary 2-Column Account Bento -->
            <div class="grid grid-cols-1 xl:grid-cols-12 gap-4">
                <div class="xl:col-span-5 space-y-4">
                    <!-- Storage & Identity -->
                    <div class="inspector-subcard p-4 space-y-3">
                        <div class="flex items-center justify-between">
                            <h3 class="font-heading text-sm text-ink flex items-center gap-2"><i data-lucide="hard-drive" class="w-4 h-4 text-blue-ink"></i> Cloud Storage</h3>
                            <span class="font-mono text-xs font-bold text-blue-ink tabular-nums">${storageUi.pct}%</span>
                        </div>
                        <div class="text-xs text-ink font-bold tabular-nums">${storageUi.usedMB} MB <span class="text-ink-muted font-normal">/ ${storageUi.limitMB} MB quota</span></div>
                        ${storageUi.html}
                        <div class="pt-2 border-t border-line-muted flex flex-wrap gap-2">
                            <button type="button" onclick="copyTextToClipboard('${escapeJsAttr(userId)}', 'User ID copied')" class="neo-btn !px-2.5 !py-1 bg-surface-muted text-ink text-[11px]"><i data-lucide="copy" class="w-3 h-3 text-blue-ink"></i> Copy ID</button>
                            ${email !== '—' ? `<button type="button" onclick="copyTextToClipboard('${escapeJsAttr(email)}', 'Email copied')" class="neo-btn !px-2.5 !py-1 bg-surface-muted text-ink text-[11px]"><i data-lucide="mail" class="w-3 h-3 text-orange-ink"></i> Copy Email</button>` : ''}
                        </div>
                    </div>

                    <!-- 6-Tile Ecosystem Counts -->
                    <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        <div class="inspector-subcard p-3 text-center">
                            <div class="text-xl font-heading text-blue-ink tabular-nums">${Number(counts.progress_rows) || 0}</div>
                            <div class="text-[9.5px] uppercase font-black text-ink-muted">Tool Rows</div>
                        </div>
                        <div class="inspector-subcard p-3 text-center">
                            <div class="text-xl font-heading text-orange-ink tabular-nums">${Number(counts.notes) || 0}</div>
                            <div class="text-[9.5px] uppercase font-black text-ink-muted">Notes</div>
                        </div>
                        <div class="inspector-subcard p-3 text-center">
                            <div class="text-xl font-heading text-green-ink tabular-nums">${Number(counts.classes) || 0}</div>
                            <div class="text-[9.5px] uppercase font-black text-ink-muted">Classes (${Number(counts.total_students) || 0})</div>
                        </div>
                        <div class="inspector-subcard p-3 text-center">
                            <div class="text-xl font-heading text-pink-ink tabular-nums">${Number(counts.events) || 0}</div>
                            <div class="text-[9.5px] uppercase font-black text-ink-muted">Events</div>
                        </div>
                        <div class="inspector-subcard p-3 text-center">
                            <div class="text-xl font-heading text-blue-ink tabular-nums">${Number(counts.tasks_completed) || 0}/${Number(counts.tasks) || 0}</div>
                            <div class="text-[9.5px] uppercase font-black text-ink-muted">Tasks Done</div>
                        </div>
                        <div class="inspector-subcard p-3 text-center">
                            <div class="text-xl font-heading text-orange-ink tabular-nums">${Number(counts.studio_workshop) || 0}</div>
                            <div class="text-[9.5px] uppercase font-black text-ink-muted">Studio</div>
                        </div>
                    </div>

                    ${hasPhase6Telemetry ? `
                    <div class="inspector-subcard p-4">
                        <h3 class="font-heading text-sm text-ink mb-3 flex items-center gap-2">
                            <i data-lucide="activity" class="w-4 h-4 text-green-ink"></i>
                            Hub Telemetry &amp; Sessions
                            <span class="text-[10px] font-mono font-normal text-ink-muted ml-auto tabular-nums">${Number(counts.active_days) || 0}d · ${Number(counts.total_activity) || 0} actions</span>
                        </h3>
                        <div class="grid grid-cols-2 gap-2">
                            <div class="bg-surface-muted/60 p-2.5 rounded-xl border border-line-muted">
                                <div class="text-[9.5px] font-black uppercase text-ink-muted">Cloud Saves</div>
                                <div class="font-heading text-lg text-blue-ink tabular-nums">${Number(counts.total_saves) || 0}</div>
                            </div>
                            <div class="bg-surface-muted/60 p-2.5 rounded-xl border border-line-muted">
                                <div class="text-[9.5px] font-black uppercase text-ink-muted">Tab Opens</div>
                                <div class="font-heading text-lg text-orange-ink tabular-nums">${Number(counts.tab_opens) || 0}</div>
                            </div>
                            <div class="bg-surface-muted/60 p-2.5 rounded-xl border border-line-muted">
                                <div class="text-[9.5px] font-black uppercase text-ink-muted">Sessions</div>
                                <div class="font-heading text-lg text-green-ink tabular-nums">${Number(counts.sessions) || 0}</div>
                                ${(counts.sessions_7d !== undefined || counts.sessions_30d !== undefined) ? `<div class="text-[10px] font-mono text-ink-muted tabular-nums">7d: ${Number(counts.sessions_7d) || 0} · 30d: ${Number(counts.sessions_30d) || 0}</div>` : ''}
                            </div>
                            <div class="bg-surface-muted/60 p-2.5 rounded-xl border border-line-muted">
                                <div class="text-[9.5px] font-black uppercase text-ink-muted">Audit Logs</div>
                                <div class="font-heading text-lg text-pink-ink tabular-nums">${Number(counts.total_logs) || 0}</div>
                            </div>
                        </div>
                    </div>` : ''}

                    ${openTabs.length ? `
                    <div class="inspector-subcard p-4">
                        <h3 class="font-heading text-sm text-ink mb-2.5 flex items-center gap-2">
                            <i data-lucide="panel-top" class="w-4 h-4 text-orange-ink"></i>
                            Open Workspace Tabs (${openTabs.length})
                        </h3>
                        <div class="flex flex-wrap gap-1.5">
                            ${openTabs.map(tab => {
                                const meta = getToolMeta(tab.gameId || '')
                                const label = tab.title || meta.name || tab.gameId || 'Tab'
                                return `<span class="chip ${tab.pinned ? 'bg-orange/15 text-orange-ink border-orange/40' : 'bg-surface-muted text-ink border-line-muted'}">
                                    ${tab.pinned ? '📌 ' : ''}${escapeHtml(label)}
                                </span>`
                            }).join('')}
                        </div>
                    </div>` : ''}
                </div>

                <div class="xl:col-span-7 space-y-4">
                    ${recentSessions.length ? `
                    <div class="inspector-subcard p-4">
                        <h3 class="font-heading text-sm text-ink mb-2.5 flex items-center gap-2">
                            <i data-lucide="monitor-smartphone" class="w-4 h-4 text-green-ink"></i>
                            Recent Hub Sessions (${recentSessions.length})
                        </h3>
                        <div class="space-y-1.5 text-xs">
                            ${recentSessions.map(s => `
                                <div class="flex flex-wrap justify-between items-center gap-2 bg-surface-muted/60 px-3 py-2 rounded-xl border border-line-muted">
                                    <span class="font-bold text-ink truncate max-w-[300px]" title="${escapeHtml(s.device || 'Browser')}">${escapeHtml(s.device || 'Browser')}</span>
                                    <span class="font-mono text-[10.5px] text-ink-muted tabular-nums">${escapeHtml(formatTs(s.last_seen || s.created_at))}</span>
                                </div>`).join('')}
                        </div>
                    </div>` : ''}

                    ${recentLogs.length ? `
                    <div class="inspector-subcard p-4">
                        <h3 class="font-heading text-sm text-ink mb-2.5 flex items-center gap-2">
                            <i data-lucide="scroll-text" class="w-4 h-4 text-pink-ink"></i>
                            Recent Audit Events (${recentLogs.length})
                        </h3>
                        <div class="space-y-1.5 max-h-60 overflow-y-auto scrollbar pr-1 text-xs">
                            ${recentLogs.map(log => {
                                const badgeCls = (log.source === 'tab_open' || log.action_type === 'Tab_Open')
                                    ? 'bg-orange/10 text-orange-ink border-orange/30'
                                    : ((log.source === 'session' || log.action_type === 'Session_Login')
                                        ? 'bg-green/10 text-green-ink border-green/30'
                                        : 'bg-blue/10 text-blue-ink border-blue/30')
                                const target = log.label || log.canonical_tool || log.tool_key || 'hub'
                                return `
                                <div class="flex flex-wrap items-center justify-between gap-2 bg-surface-muted/55 px-3 py-1.5 rounded-xl border border-line-muted">
                                    <div class="flex items-center gap-2 min-w-0">
                                        <span class="chip ${badgeCls}">${escapeHtml(log.action_type || 'event')}</span>
                                        <span class="font-bold text-ink truncate">${escapeHtml(target)}</span>
                                    </div>
                                    <span class="font-mono text-[10.5px] text-ink-muted whitespace-nowrap tabular-nums">${escapeHtml(formatTs(log.event_ts))}</span>
                                </div>`
                            }).join('')}
                        </div>
                    </div>` : ''}

                    <div class="inspector-subcard p-4">
                        <h3 class="font-heading text-sm text-ink mb-2.5 flex items-center gap-2">
                            <i data-lucide="book-open" class="w-4 h-4 text-orange-ink"></i>
                            Recent Notes (${recentNotes.length})
                        </h3>
                        ${recentNotes.length ? `
                        <ul class="space-y-1.5 text-xs">
                            ${recentNotes.map(n => `
                                <li>
                                    <button type="button" onclick="openNoteModal('${escapeJsAttr(n.id)}', '${escapeJsAttr(userId)}')"
                                        class="w-full flex justify-between items-center py-2 px-3 rounded-xl bg-surface-muted/55 hover:bg-surface-muted border border-line-muted hover:border-blue transition-colors text-left cursor-pointer">
                                        <span class="font-bold text-ink truncate mr-3 flex items-center gap-2">
                                            ${escapeHtml(n.title || 'Untitled')}
                                            ${n.deleted ? '<span class="px-1.5 py-0.5 rounded bg-pink/20 text-pink-ink text-[9px] font-black uppercase">Trash</span>' : ''}
                                        </span>
                                        <span class="text-ink-muted font-mono text-[10.5px] whitespace-nowrap flex items-center gap-1.5 tabular-nums">
                                            ${escapeHtml(formatTs(n.updated_at))}
                                            <i data-lucide="external-link" class="w-3 h-3 text-blue-ink"></i>
                                        </span>
                                    </button>
                                </li>`).join('')}
                        </ul>
                        ` : '<div class="text-xs text-ink-muted italic py-2">No notes saved yet.</div>'}
                    </div>
                </div>
            </div>
        </div>
    `
    createIconsIn(detail)
    renderProfileCharts()
}
