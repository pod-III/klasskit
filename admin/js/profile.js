// KlassKit Admin — User Profile Inspector & Charts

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
    results.textContent = 'Searching users…'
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
        results.innerHTML = '<p class="text-xs text-pink-ink font-bold">Failed to search users.</p>'
        return
    }
    if (!data.matches.length) {
        results.innerHTML = '<p class="text-xs text-ink-muted">No matching users found.</p>'
        return
    }
    results.innerHTML = data.matches.map(profile => `
        <button type="button" onclick="viewUser('${escapeJsAttr(profile.id)}')"
            class="w-full text-left px-3 py-2 rounded-xl hover:bg-surface-muted text-sm text-ink transition-colors">
            <span class="font-bold">${escapeHtml(profile.display_name || 'Unknown')}</span>
            <span class="text-xs text-ink-muted ml-1">${escapeHtml(profile.email || profile.id)}</span>
        </button>`).join('') +
        (data.matches.length === 50 ? '<p class="text-xs text-ink-muted pt-1">Showing up to 50 results. Refine your search to find others.</p>' : '')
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
                    borderRadius: 5
                }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false }, tooltip: tooltipBase },
                scales: {
                    x: { beginAtZero: true, ticks: { color: colors.tickColor, precision: 0 }, grid: { color: colors.gridColor } },
                    y: { ticks: { color: colors.yLabelColor }, grid: { display: false } }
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
                    { label: 'Saved records / items', data: activity.map(item => Number(item.saves) || 0), backgroundColor: colors.blue, borderRadius: 3 },
                    { label: 'Tab history / sessions', data: activity.map(item => Number(item.logs) || 0), backgroundColor: colors.orange, borderRadius: 3 }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { labels: { color: colors.tickColor } }, tooltip: tooltipBase },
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
    const activityTotal = activity.reduce((sum, item) => sum + (Number(item.total) || 0), 0)
    const formatCount = value => Number(value).toLocaleString()

    return `
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div class="neo bg-surface-muted p-4 border-2 border-line-muted">
                <div class="text-[10px] text-ink-muted uppercase font-black mb-1">Top tool by recorded activity</div>
                <div class="font-heading text-lg text-blue-ink">${tools.length ? escapeHtml(tools[0].meta.name) : '—'}</div>
                <div class="text-xs text-ink-muted tabular-nums">${tools.length ? `${formatCount(tools[0].count)} recorded` : 'No tool activity'}</div>
            </div>
            <div class="neo bg-surface-muted p-4 border-2 border-line-muted">
                <div class="text-[10px] text-ink-muted uppercase font-black mb-1">Tools with activity</div>
                <div class="font-heading text-lg text-orange-ink tabular-nums">${formatCount(tools.length)}</div>
                <div class="text-xs text-ink-muted tabular-nums">${formatCount(total)} recorded across tools</div>
            </div>
            <div class="neo bg-surface-muted p-4 border-2 border-line-muted">
                <div class="text-[10px] text-ink-muted uppercase font-black mb-1">Recorded in last 14 days</div>
                <div class="font-heading text-lg text-green-ink tabular-nums">${activity.length ? formatCount(activityTotal) : '—'}</div>
                <div class="text-xs text-ink-muted">${activity.length ? 'Based on recorded timestamps' : 'Not available'}</div>
            </div>
            <div class="neo bg-surface-muted p-4 border-2 border-line-muted">
                <div class="text-[10px] text-ink-muted uppercase font-black mb-1">Account created</div>
                <div class="font-heading text-lg text-pink-ink tabular-nums">${data.profile.created_at && parseTimestampMs(data.profile.created_at) ? escapeHtml(new Date(parseTimestampMs(data.profile.created_at)).toLocaleDateString()) : '—'}</div>
                <div class="text-xs text-ink-muted">Last sign-in: ${data.profile.last_sign_in_at && parseTimestampMs(data.profile.last_sign_in_at) ? escapeHtml(new Date(parseTimestampMs(data.profile.last_sign_in_at)).toLocaleDateString()) : '—'}</div>
            </div>
        </div>
        <p class="text-xs text-ink-muted">Recorded activity combines saved records or items with available tab history. It is not time spent or a complete count of uses: saved records use their latest timestamp and tab history may retain only the latest open per tool.</p>
        <div class="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <div class="neo bg-surface-muted p-4 border-2 border-line-muted">
                <h3 class="font-heading text-sm text-ink">Most active tools</h3>
                <p class="text-xs text-ink-muted mb-3">Top 10 by all-time recorded activity, excluding sessions.</p>
                ${tools.length ? '<div class="h-64"><canvas id="profile-tools-chart" role="img" aria-label="Top tools by recorded activity; full values are listed in the tool breakdown below"></canvas></div>' : '<p class="text-xs text-ink-muted py-6">No tool activity recorded.</p>'}
            </div>
            <div class="neo bg-surface-muted p-4 border-2 border-line-muted">
                <h3 class="font-heading text-sm text-ink">Recorded activity over time</h3>
                <p class="text-xs text-ink-muted mb-3">Last 14 days, grouped by the timestamps currently available. Includes sessions.</p>
                ${activity.length ? `
                <div class="h-64"><canvas id="profile-activity-chart" role="img" aria-label="Recorded activity over the last 14 days; daily values are available below"></canvas></div>
                <details class="mt-3 text-xs text-ink-muted">
                    <summary class="cursor-pointer font-bold text-ink">Daily values</summary>
                    <div class="overflow-x-auto">
                        <table class="w-full text-left mt-2">
                            <thead><tr class="border-b border-line-muted"><th class="p-2">Date</th><th class="p-2">Saved items</th><th class="p-2">Tab history / sessions</th><th class="p-2">Total</th></tr></thead>
                            <tbody>${activity.map(item => `<tr class="border-b border-line-muted"><td class="p-2">${escapeHtml(item.date)}</td><td class="p-2 font-mono tabular-nums">${formatCount(Number(item.saves) || 0)}</td><td class="p-2 font-mono tabular-nums">${formatCount(Number(item.logs) || 0)}</td><td class="p-2 font-mono tabular-nums">${formatCount(Number(item.total) || 0)}</td></tr>`).join('')}</tbody>
                        </table>
                    </div>
                </details>` : '<p class="text-xs text-ink-muted py-6">Daily activity is not available from this server.</p>'}
            </div>
        </div>
        <div class="neo bg-surface-muted p-4 border-2 border-line-muted">
            <h3 class="font-heading text-sm text-ink mb-1">Adopted Tools & Activity Volume (${tools.length})</h3>
            <p class="text-xs text-ink-muted mb-3">All-time ranking. Select a tool key to inspect its data. A dash means the server did not provide that breakdown.</p>
            ${tools.length ? `
            <div class="overflow-x-auto">
                <table id="profile-tool-breakdown" class="w-full text-xs text-left">
                    <thead><tr class="border-b border-line-muted text-ink-muted">
                        <th class="p-2">Tool</th><th class="p-2">Recorded</th><th class="p-2">Saved items</th><th class="p-2">Tab history</th><th class="p-2">Latest</th>
                    </tr></thead>
                    <tbody>${tools.map(item => `
                        <tr class="border-b border-line-muted">
                            <td class="p-2"><div class="font-bold text-ink">${escapeHtml(item.meta.name)}</div><div class="text-ink-muted">${escapeHtml(item.meta.category)} · ${item.keys.map(key => `<button type="button" onclick="filterDataByUser('${escapeJsAttr(userId)}', '${escapeJsAttr(key)}')" class="text-blue-ink hover:underline">${escapeHtml(key)}</button>`).join(', ')}</div></td>
                            <td class="p-2 font-mono tabular-nums">${formatCount(item.count)}</td>
                            <td class="p-2 font-mono tabular-nums">${item.saves == null ? '—' : formatCount(item.saves)}</td>
                            <td class="p-2 font-mono tabular-nums">${item.tab_opens == null ? '—' : formatCount(item.tab_opens)}</td>
                            <td class="p-2 whitespace-nowrap tabular-nums">${parseTimestampMs(item.last_ts) ? escapeHtml(new Date(parseTimestampMs(item.last_ts)).toLocaleString()) : '—'}</td>
                        </tr>`).join('')}</tbody>
                </table>
            </div>` : '<p class="text-xs text-ink-muted">No tool activity recorded.</p>'}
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
    detail.innerHTML = '<p class="text-xs text-ink-muted">Loading user profile…</p>'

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
        detail.innerHTML = `<div class="space-y-2"><p class="text-pink-ink font-bold text-xs">${escapeHtml(error?.message || 'Profile not found')}</p><button type="button" onclick="viewUser('${escapeJsAttr(userId)}')" class="neo-btn px-3 py-1.5 bg-surface-muted text-ink rounded-xl text-xs">Retry</button></div>`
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
    const isExcluded = getExcludedUserIds().includes(userId)
    const formatTs = (ts) => {
        const ms = parseTimestampMs(ts)
        return ms ? new Date(ms).toLocaleString() : '—'
    }

    const usedBytes = Number(profile.storage_usage) || 0
    const limitBytes = Number(profile.storage_limit) || getDefaultStorageQuota(role)
    const usedMB = (usedBytes / (1024 * 1024)).toFixed(2)
    const limitMB = formatQuotaMb(limitBytes)
    const storagePct = Math.min(100, Math.round((usedBytes / limitBytes) * 100))

    const html = `
        <div class="space-y-5 text-ink">
            <div class="flex flex-wrap items-center justify-between gap-2 pb-1">
                <div class="flex flex-wrap items-center gap-2">
                    <button type="button" onclick="copyTextToClipboard('${escapeJsAttr(userId)}', 'User ID copied')"
                        class="neo-btn px-3 py-1.5 bg-surface-muted text-ink rounded-xl text-xs">
                        <i data-lucide="copy" class="w-3.5 h-3.5 text-blue-ink"></i> Copy User ID
                    </button>
                    ${email !== '—' ? `
                    <button type="button" onclick="copyTextToClipboard('${escapeJsAttr(email)}', 'Email copied')"
                        class="neo-btn px-3 py-1.5 bg-surface-muted text-ink rounded-xl text-xs">
                        <i data-lucide="mail" class="w-3.5 h-3.5 text-orange-ink"></i> Copy Email
                    </button>` : ''}
                    <button type="button" onclick="toggleProfileExclusion('${escapeJsAttr(userId)}')"
                        class="neo-btn px-3 py-1.5 rounded-xl text-xs ${isExcluded ? 'bg-pink/15 text-pink-ink border-pink/40' : 'bg-surface-muted text-ink'}">
                        <i data-lucide="filter" class="w-3.5 h-3.5"></i> ${isExcluded ? 'Excluded from Analytics' : 'Exclude from Analytics'}
                    </button>
                    <button type="button" onclick="exportLoadedProfileJson()"
                        class="neo-btn px-3 py-1.5 bg-surface-muted text-ink rounded-xl text-xs">
                        <i data-lucide="download" class="w-3.5 h-3.5 text-green-ink"></i> Export JSON
                    </button>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    <select aria-label="Change user role" onchange="updateRole('${escapeJsAttr(userId)}', this.value)"
                        class="role-select bg-card border-2 border-line-muted rounded-xl text-xs font-black uppercase px-3 py-1.5 outline-none focus:border-blue cursor-pointer text-ink">
                        <option value="user" ${role === 'user' ? 'selected' : ''}>👤 User</option>
                        <option value="pro" ${role === 'pro' ? 'selected' : ''}>⭐ Pro</option>
                        <option value="admin" ${role === 'admin' ? 'selected' : ''}>🛡️ Admin</option>
                    </select>
                    <button type="button" onclick="filterDataByUser('${escapeJsAttr(userId)}')"
                        class="neo-btn px-3.5 py-1.5 bg-blue text-on-blue rounded-xl text-xs">
                        <i data-lucide="database" class="w-3.5 h-3.5"></i> View User's Data →
                    </button>
                </div>
            </div>

            ${profileOverview(userId, data)}

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div class="neo bg-surface-muted p-3.5 border-2 border-line-muted">
                    <div class="text-[10px] text-ink-muted uppercase font-black mb-1">Email / Auth</div>
                    <div class="text-xs text-ink font-bold break-all">${escapeHtml(email)}</div>
                </div>
                <div class="neo bg-surface-muted p-3.5 border-2 border-line-muted">
                    <div class="text-[10px] text-ink-muted uppercase font-black mb-1">User ID</div>
                    <div class="text-[11px] text-ink-muted font-mono break-all">${escapeHtml(userId)}</div>
                </div>
                <div class="neo bg-surface-muted p-3.5 border-2 border-line-muted">
                    <div class="flex justify-between text-[10px] text-ink-muted uppercase font-black mb-1">
                        <span>Cloud Storage</span>
                        <span class="text-blue-ink font-mono tabular-nums">${storagePct}%</span>
                    </div>
                    <div class="text-xs text-ink font-bold mb-1.5 tabular-nums">${usedMB} MB / ${limitMB} MB</div>
                    <div class="h-1.5 bg-card rounded-full overflow-hidden border border-line-muted">
                        <div class="h-full bg-blue rounded-full" style="width:${storagePct}%"></div>
                    </div>
                </div>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div class="neo bg-card p-3 text-center border-2 border-line-muted">
                    <div class="text-xl font-heading text-blue-ink tabular-nums mb-0.5">${Number(counts.progress_rows) || 0}</div>
                    <div class="text-[9px] uppercase font-bold text-ink-muted">Tool Rows</div>
                </div>
                <div class="neo bg-card p-3 text-center border-2 border-line-muted">
                    <div class="text-xl font-heading text-orange-ink tabular-nums mb-0.5">${Number(counts.notes) || 0}</div>
                    <div class="text-[9px] uppercase font-bold text-ink-muted">Notes</div>
                </div>
                <div class="neo bg-card p-3 text-center border-2 border-line-muted">
                    <div class="text-xl font-heading text-green-ink tabular-nums mb-0.5">${Number(counts.classes) || 0}</div>
                    <div class="text-[9px] uppercase font-bold text-ink-muted">Classes (${Number(counts.total_students) || 0} stu)</div>
                </div>
                <div class="neo bg-card p-3 text-center border-2 border-line-muted">
                    <div class="text-xl font-heading text-pink-ink tabular-nums mb-0.5">${Number(counts.events) || 0}</div>
                    <div class="text-[9px] uppercase font-bold text-ink-muted">Events</div>
                </div>
                <div class="neo bg-card p-3 text-center border-2 border-line-muted">
                    <div class="text-xl font-heading text-blue-ink tabular-nums mb-0.5">${Number(counts.tasks_completed) || 0}/${Number(counts.tasks) || 0}</div>
                    <div class="text-[9px] uppercase font-bold text-ink-muted">Tasks Done</div>
                </div>
                <div class="neo bg-card p-3 text-center border-2 border-line-muted">
                    <div class="text-xl font-heading text-orange-ink tabular-nums mb-0.5">${Number(counts.studio_workshop) || 0}</div>
                    <div class="text-[9px] uppercase font-bold text-ink-muted">Studio & Workshop</div>
                </div>
            </div>

            ${hasPhase6Telemetry ? `
            <div class="neo bg-surface-muted p-4 border-2 border-line-muted">
                <h3 class="font-heading text-sm text-ink mb-3 flex items-center gap-2">
                    <i data-lucide="activity" class="w-4 h-4 text-green-ink"></i>
                    Hub Telemetry & Sessions
                    <span class="text-[10px] font-mono font-normal text-ink-muted ml-auto tabular-nums">${Number(counts.active_days) || 0} active days · ${Number(counts.total_activity) || 0} total actions</span>
                </h3>
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div class="bg-card p-2.5 rounded-xl border border-line-muted">
                        <div class="text-[10px] font-bold uppercase text-ink-muted">Cloud Saves</div>
                        <div class="font-heading text-lg text-blue-ink tabular-nums">${Number(counts.total_saves) || 0}</div>
                    </div>
                    <div class="bg-card p-2.5 rounded-xl border border-line-muted">
                        <div class="text-[10px] font-bold uppercase text-ink-muted">Tab Opens</div>
                        <div class="font-heading text-lg text-orange-ink tabular-nums">${Number(counts.tab_opens) || 0}</div>
                    </div>
                    <div class="bg-card p-2.5 rounded-xl border border-line-muted">
                        <div class="text-[10px] font-bold uppercase text-ink-muted">Sessions</div>
                        <div class="font-heading text-lg text-green-ink tabular-nums">${Number(counts.sessions) || 0}</div>
                        ${(counts.sessions_7d !== undefined || counts.sessions_30d !== undefined) ? `<div class="text-[10px] font-mono text-ink-muted tabular-nums">7d: ${Number(counts.sessions_7d) || 0} · 30d: ${Number(counts.sessions_30d) || 0}</div>` : ''}
                    </div>
                    <div class="bg-card p-2.5 rounded-xl border border-line-muted">
                        <div class="text-[10px] font-bold uppercase text-ink-muted">Audit Logs</div>
                        <div class="font-heading text-lg text-pink-ink tabular-nums">${Number(counts.total_logs) || 0}</div>
                    </div>
                </div>
            </div>` : ''}

            ${openTabs.length ? `
            <div class="neo bg-surface-muted p-4 border-2 border-line-muted">
                <h3 class="font-heading text-sm text-ink mb-3 flex items-center gap-2">
                    <i data-lucide="panel-top" class="w-4 h-4 text-orange-ink"></i>
                    Open Workspace Tabs (${openTabs.length})
                </h3>
                <div class="flex flex-wrap gap-2">
                    ${openTabs.map(tab => {
                        const meta = getToolMeta(tab.gameId || '')
                        const label = tab.title || meta.name || tab.gameId || 'Tab'
                        return `<span class="chip ${tab.pinned ? 'bg-orange/15 text-orange-ink border-orange/40' : 'bg-card text-ink border-line-muted'}">
                            ${tab.pinned ? '📌 ' : ''}${escapeHtml(label)}
                        </span>`
                    }).join('')}
                </div>
            </div>` : ''}

            ${recentSessions.length ? `
            <div class="neo bg-surface-muted p-4 border-2 border-line-muted">
                <h3 class="font-heading text-sm text-ink mb-3 flex items-center gap-2">
                    <i data-lucide="monitor-smartphone" class="w-4 h-4 text-green-ink"></i>
                    Recent Hub Sessions (${recentSessions.length})
                </h3>
                <div class="space-y-1.5 text-xs">
                    ${recentSessions.map(s => `
                        <div class="flex flex-wrap justify-between items-center gap-2 bg-card px-3 py-2 rounded-xl border border-line-muted">
                            <span class="font-bold text-ink truncate max-w-[260px]" title="${escapeHtml(s.device || 'Browser')}">${escapeHtml(s.device || 'Browser')}</span>
                            <span class="font-mono text-[11px] text-ink-muted tabular-nums">Last seen: ${escapeHtml(formatTs(s.last_seen || s.created_at))}</span>
                        </div>`).join('')}
                </div>
            </div>` : ''}

            ${recentLogs.length ? `
            <div class="neo bg-surface-muted p-4 border-2 border-line-muted">
                <h3 class="font-heading text-sm text-ink mb-3 flex items-center gap-2">
                    <i data-lucide="scroll-text" class="w-4 h-4 text-pink-ink"></i>
                    Recent Audit Events (${recentLogs.length})
                </h3>
                <div class="space-y-1.5 max-h-56 overflow-y-auto scrollbar text-xs">
                    ${recentLogs.map(log => {
                        const badgeCls = (log.source === 'tab_open' || log.action_type === 'Tab_Open')
                            ? 'bg-orange/10 text-orange-ink border-orange/30'
                            : ((log.source === 'session' || log.action_type === 'Session_Login')
                                ? 'bg-green/10 text-green-ink border-green/30'
                                : 'bg-blue/10 text-blue-ink border-blue/30')
                        const target = log.label || log.canonical_tool || log.tool_key || 'hub'
                        return `
                        <div class="flex flex-wrap items-center justify-between gap-2 bg-card px-3 py-1.5 rounded-xl border border-line-muted">
                            <div class="flex items-center gap-2 min-w-0">
                                <span class="chip ${badgeCls}">${escapeHtml(log.action_type || 'event')}</span>
                                <span class="font-bold text-ink truncate">${escapeHtml(target)}</span>
                                ${log.source ? `<span class="font-mono text-[10px] text-ink-muted">${escapeHtml(log.source)}</span>` : ''}
                            </div>
                            <span class="font-mono text-[11px] text-ink-muted whitespace-nowrap tabular-nums">${escapeHtml(formatTs(log.event_ts))}</span>
                        </div>`
                    }).join('')}
                </div>
            </div>` : ''}

            <div class="neo bg-surface-muted p-4 border-2 border-line-muted">
                <h3 class="font-heading text-sm text-ink mb-3 flex items-center gap-2"><i data-lucide="book-open" class="w-4 h-4 text-orange-ink"></i> Recent Notes</h3>
                ${recentNotes.length ? `
                <ul class="space-y-1.5 text-xs">
                    ${recentNotes.map(n => `
                        <li>
                            <button type="button" onclick="openNoteModal('${escapeJsAttr(n.id)}', '${escapeJsAttr(userId)}')"
                                class="w-full flex justify-between items-center border-b border-line-muted pb-2 pt-1 px-2 rounded-lg hover:bg-card transition-colors text-left">
                                <span class="font-bold text-ink truncate mr-4 flex items-center gap-2">
                                    ${escapeHtml(n.title || 'Untitled')}
                                    ${n.deleted ? '<span class="px-1.5 py-0.5 rounded bg-pink/20 text-pink-ink text-[9px] font-black uppercase">Trash</span>' : ''}
                                </span>
                                <span class="text-ink-muted font-mono whitespace-nowrap flex items-center gap-2 tabular-nums">
                                    ${escapeHtml(formatTs(n.updated_at))}
                                    <i data-lucide="external-link" class="w-3 h-3 text-blue-ink"></i>
                                </span>
                            </button>
                        </li>`).join('')}
                </ul>
                ` : '<div class="text-xs text-ink-muted italic">No notes</div>'}
            </div>
        </div>
    `

    const roleLabel = role === 'pro' ? '⭐ PRO USER' : role === 'admin' ? '🛡️ ADMIN' : '👤 USER'
    const lastActiveStr = profile.last_active_ts ? formatTs(profile.last_active_ts) : 'Never'
    detail.innerHTML = `<div class="mb-4">
        <h2 class="font-heading text-lg text-ink">${escapeHtml(name)} — Profile Details</h2>
        <p class="text-xs text-ink-muted">Role: ${escapeHtml(roleLabel)} · Last Active: ${escapeHtml(lastActiveStr)}</p>
    </div>${html}`
    lucide.createIcons({ root: detail })
    renderProfileCharts()
}
