// KlassKit Admin — Audit Logs & Announcements (RPC / Bounded Queries)

const AUDIT_SOURCE_STYLES = {
    session:      { label: 'Session',      cls: 'bg-pink/10 text-pink-ink border-pink/30' },
    tab_open:     { label: 'Tab Open',     cls: 'bg-orange/10 text-orange-ink border-orange/30' },
    progress:     { label: 'Progress',     cls: 'bg-blue/10 text-blue-ink border-blue/30' },
    tool_set:     { label: 'Saved Set',    cls: 'bg-blue/10 text-blue-ink border-blue/30' },
    note:         { label: 'Note',         cls: 'bg-green/10 text-green-ink border-green/30' },
    notes:        { label: 'Note',         cls: 'bg-green/10 text-green-ink border-green/30' },
    studio:       { label: 'Studio',       cls: 'bg-green/10 text-green-ink border-green/30' },
    admin_action: { label: 'Admin Action', cls: 'bg-pink/10 text-pink-ink border-pink/30' },
    sync:         { label: 'Sync',         cls: 'bg-blue/10 text-blue-ink border-blue/30' },
    manual:       { label: 'Manual Note',  cls: 'bg-orange/10 text-orange-ink border-orange/30' },
    error:        { label: 'Error',        cls: 'bg-pink/15 text-pink-ink border-pink/40' }
}

const AUDIT_LEVEL_STYLES = {
    debug: { label: 'Debug', cls: 'bg-surface-muted text-ink-muted border-line-muted' },
    info:  { label: 'Info',  cls: 'bg-blue/10 text-blue-ink border-blue/30' },
    audit: { label: 'Audit', cls: 'bg-green/10 text-green-ink border-green/30' },
    warn:  { label: 'Warn',  cls: 'bg-orange/10 text-orange-ink border-orange/30' },
    error: { label: 'Error', cls: 'bg-pink/15 text-pink-ink border-pink/40' }
}

let _adminLogsNeedsSetup = false
let _lastAnnPreviewType = null

function formatLogBytes(bytes) {
    return formatByteSize(bytes)
}

function setLogsViewMode(mode) {
    logsViewMode = mode === 'live' ? 'live' : 'saved'
    const savedBtn = document.getElementById('logsmode-saved')
    const liveBtn = document.getElementById('logsmode-live')
    if (savedBtn) {
        savedBtn.classList.toggle('active', logsViewMode === 'saved')
        savedBtn.setAttribute('aria-selected', String(logsViewMode === 'saved'))
    }
    if (liveBtn) {
        liveBtn.classList.toggle('active', logsViewMode === 'live')
        liveBtn.setAttribute('aria-selected', String(logsViewMode === 'live'))
    }
    const savedControls = document.getElementById('logsSavedControls')
    const levelBar = document.getElementById('logsLevelFilterBar')
    const setupBanner = document.getElementById('logsSetupBanner')
    if (savedControls) savedControls.classList.toggle('hidden', logsViewMode !== 'saved')
    if (levelBar) levelBar.classList.toggle('hidden', logsViewMode !== 'saved')
    if (setupBanner) setupBanner.classList.toggle('hidden', !(logsViewMode === 'saved' && _adminLogsNeedsSetup))
    if (logsViewMode !== 'saved') {
        document.getElementById('logsManualPanel')?.classList.add('hidden')
    }
    pagination.logs = 1
    renderLogsTable()
}

function setLogsLevelFilter(level) {
    logsLevelFilter = level || 'all'
    if (typeof setPillGroupActive === 'function') {
        setPillGroupActive('logslevel', logsLevelFilter, ['all', 'audit', 'info', 'warn', 'error', 'debug'])
    }
    pagination.logs = 1
    renderLogsTable()
}

function toggleManualLogPanel() {
    const panel = document.getElementById('logsManualPanel')
    if (!panel) return
    panel.classList.toggle('hidden')
    if (!panel.classList.contains('hidden')) {
        document.getElementById('manualLogAction')?.focus()
    }
}

async function submitManualLogEntry(e) {
    e.preventDefault()
    const level = document.getElementById('manualLogLevel')?.value || 'info'
    const source = document.getElementById('manualLogSource')?.value || 'manual'
    const action = (document.getElementById('manualLogAction')?.value || '').trim()
    const toolKey = (document.getElementById('manualLogTool')?.value || '').trim() || null
    const label = (document.getElementById('manualLogLabel')?.value || '').trim()

    if (!action) {
        showToast('Enter an event action name', 'error')
        return
    }

    const submitBtn = document.getElementById('manualLogSubmitBtn')
    if (submitBtn) submitBtn.disabled = true
    try {
        const { data, error } = await callAdminRpc('admin_write_log', {
            p_level: level,
            p_source: source,
            p_action: action,
            p_user_id: null,
            p_tool_key: toolKey,
            p_label: label || null,
            p_metadata: { origin: 'admin_ui' }
        })
        if (error || !data?.ok) {
            showToast('Failed to save log entry: ' + (error?.message || 'Unknown error'), 'error')
            return
        }
        document.getElementById('manualLogForm')?.reset()
        document.getElementById('logsManualPanel')?.classList.add('hidden')
        showToast('Log entry saved to Supabase')
        adminRpcCapabilities.adminLogs = true
        _adminLogsNeedsSetup = false
        pagination.logs = 1
        await renderLogsTable()
    } finally {
        if (submitBtn) submitBtn.disabled = false
    }
}

async function syncLogsToSupabase() {
    const btn = document.getElementById('syncLogsBtn')
    const icon = btn?.querySelector('i, svg')
    if (icon) icon.classList.add('animate-spin')
    if (btn) btn.disabled = true
    try {
        const { data, error } = await callAdminRpc('admin_sync_logs', { p_since: null }, { silent: true })
        if (error) {
            if (error.code === 'PGRST202' || error.code === '42P01') {
                _adminLogsNeedsSetup = true
                adminRpcCapabilities.adminLogs = false
                document.getElementById('logsSetupBanner')?.classList.remove('hidden')
                showToast('Run supabase/sql/phase14_admin_logs.sql in Supabase SQL Editor first', 'error')
                return
            }
            showToast('Sync failed: ' + error.message, 'error')
            return
        }
        _adminLogsNeedsSetup = false
        adminRpcCapabilities.adminLogs = true
        document.getElementById('logsSetupBanner')?.classList.add('hidden')
        const act = Number(data?.inserted_activity) || 0
        const sess = Number(data?.inserted_sessions) || 0
        const total = Number(data?.total_logs) || 0
        const added = act + sess
        showToast(added > 0
            ? `Synced ${added} new event${added === 1 ? '' : 's'} (${act} activity, ${sess} sessions)`
            : `Already up to date (${total.toLocaleString()} archived logs)`)
        await renderLogsTable()
    } finally {
        if (icon) icon.classList.remove('animate-spin')
        if (btn) btn.disabled = false
    }
}

async function pruneOldLogs() {
    const daysEl = document.getElementById('pruneLogsDays')
    const days = Number(daysEl?.value) || 90
    const confirmed = await showConfirmModal(
        `Delete archived logs older than ${days} days from public.admin_logs? This cannot be undone.`,
        {
            title: `Prune Logs (> ${days}d)?`,
            confirmText: 'Prune Old Logs',
            cancelText: 'Cancel',
            icon: 'trash-2',
            iconColor: 'pink'
        }
    )
    if (!confirmed) return
    const { data, error } = await callAdminRpc('admin_prune_logs', { p_older_than_days: days, p_level: null })
    if (error || !data) {
        showToast('Failed to prune logs: ' + (error?.message || 'Unknown error'), 'error')
        return
    }
    const deleted = Number(data.deleted_count) || 0
    showToast(deleted > 0 ? `Pruned ${deleted.toLocaleString()} old log row(s)` : 'No logs older than cutoff')
    await renderLogsTable()
}

function inspectSavedLogEntry(logId) {
    const entry = (lastLoadedLogsItems || []).find(item => String(item.id) === String(logId))
    if (!entry || typeof setViewModalState !== 'function') return
    const jsonText = JSON.stringify(entry, null, 2)
    const lvlStyle = AUDIT_LEVEL_STYLES[entry.level] || AUDIT_LEVEL_STYLES.info
    const srcStyle = AUDIT_SOURCE_STYLES[String(entry.source || '').toLowerCase()] || { label: entry.source || 'log', cls: 'bg-blue/10 text-blue-ink border-blue/30' }
    const structuredHtml = `
        <div class="space-y-3">
            <div class="flex flex-wrap gap-2">
                <span class="chip ${lvlStyle.cls}">${escapeHtml(lvlStyle.label)}</span>
                <span class="chip ${srcStyle.cls}">${escapeHtml(srcStyle.label)}</span>
                ${entry.canonical_tool ? `<span class="chip bg-surface-muted text-ink border-line-muted">${escapeHtml(getToolMeta(entry.canonical_tool).name)}</span>` : ''}
            </div>
            ${entry.label ? `<div class="p-3.5 bg-surface-muted/60 rounded-2xl border-2 border-line-muted text-sm text-ink whitespace-pre-wrap">${escapeHtml(entry.label)}</div>` : ''}
            ${buildPayloadStructuredSummary(entry.metadata || {}, JSON.stringify(entry.metadata || {}, null, 2))}
        </div>
    `
    setViewModalState({
        title: `Log #${entry.id} — ${String(entry.action || 'Event').replace(/_/g, ' ')}`,
        sub: `${new Date(entry.event_ts).toLocaleString()} · User: ${entry.display_name || entry.user_id || 'System'}`,
        html: `<pre class="text-green-ink whitespace-pre-wrap font-mono text-xs">${escapeHtml(jsonText)}</pre>`,
        structuredHtml,
        copyText: jsonText,
        downloadFilename: `admin-log-${entry.id}.json`
    })
}

const ANNOUNCEMENT_TYPE_STYLES = {
    info:    { icon: 'info',           accent: 'var(--color-blue)',   box: 'bg-blue/10 border-blue/30',     text: 'text-blue-ink',   badge: 'bg-blue/10 text-blue-ink border-blue/30' },
    update:  { icon: 'zap',            accent: 'var(--color-green)',  box: 'bg-green/10 border-green/30',   text: 'text-green-ink',  badge: 'bg-green/10 text-green-ink border-green/30' },
    feature: { icon: 'sparkles',       accent: 'var(--color-green)',  box: 'bg-green/10 border-green/30',   text: 'text-green-ink',  badge: 'bg-green/10 text-green-ink border-green/30' },
    alert:   { icon: 'alert-triangle', accent: 'var(--color-pink)',   box: 'bg-pink/10 border-pink/30',     text: 'text-pink-ink',   badge: 'bg-pink/10 text-pink-ink border-pink/30' },
    warning: { icon: 'alert-triangle', accent: 'var(--color-orange)', box: 'bg-orange/10 border-orange/30', text: 'text-orange-ink', badge: 'bg-orange/10 text-orange-ink border-orange/30' }
}

function setAuditSourceFilter(source) {
    auditSourceFilter = source || 'all'
    if (typeof setPillGroupActive === 'function') {
        setPillGroupActive('logsfilter', auditSourceFilter, ['all', 'saves', 'logs', 'session', 'tab_open'])
    }
    pagination.logs = 1
    renderLogsTable()
}

// ── LOGS ──
async function renderLogsTable() {
    const body = document.getElementById('logsTableBody')
    if (!body) return

    const seq = ++reqSeq.logs
    if (body.children.length === 0) {
        body.innerHTML = renderSkeletonRows(4, 6, 'px-4 py-3')
    } else {
        body.classList.add('opacity-50')
    }

    try {
        const excludedIds = getValidExcludedUserIds()
        const searchInput = document.getElementById('searchInput')
        const toolFilter = document.getElementById('toolFilter')
        const search = searchInput ? searchInput.value.trim() : ''
        const tool = toolFilter ? toolFilter.value : ''
        const page = pagination.logs || 1
        const offset = (page - 1) * LOGS_PAGE_SIZE

        let data = null
        let error = null
        const isSavedMode = logsViewMode === 'saved'

        if (isSavedMode) {
            ;({ data, error } = await callAdminRpc('admin_list_logs', {
                p_excluded_ids: excludedIds,
                p_search: search,
                p_tool_filter: tool,
                p_source_filter: auditSourceFilter || 'all',
                p_level_filter: logsLevelFilter || 'all',
                p_limit: LOGS_PAGE_SIZE,
                p_offset: offset
            }, { silent: true }))

            if (error && (error.code === 'PGRST202' || error.code === '42P01')) {
                _adminLogsNeedsSetup = true
                adminRpcCapabilities.adminLogs = false
                document.getElementById('logsSetupBanner')?.classList.remove('hidden')
                body.innerHTML = `<tr><td colspan="4" class="px-6 py-12 text-center text-ink-muted font-bold">
                    <div class="space-y-3 max-w-md mx-auto">
                        <div>Saved Logs table (<span class="font-mono text-blue-ink">public.admin_logs</span>) is not installed yet.</div>
                        <p class="text-xs font-normal">Run <span class="font-mono">supabase/sql/phase14_admin_logs.sql</span> in Supabase SQL Editor, then click Sync Now.</p>
                        <button type="button" onclick="setLogsViewMode('live')" class="neo-btn px-3 py-1.5 bg-blue text-on-blue rounded-xl text-xs">View Live Stream</button>
                    </div>
                </td></tr>`
                return
            }
            if (!error) {
                _adminLogsNeedsSetup = false
                adminRpcCapabilities.adminLogs = true
                document.getElementById('logsSetupBanner')?.classList.add('hidden')
            }
        } else {
            ;({ data, error } = await callAuditEventsRpc({
                p_excluded_ids: excludedIds,
                p_search: search,
                p_tool_filter: tool,
                p_source_filter: auditSourceFilter || 'all',
                p_limit: LOGS_PAGE_SIZE,
                p_offset: offset
            }))
        }

        if (seq !== reqSeq.logs) return
        if (error || !data) {
            body.innerHTML = renderErrorRow(4, 'Failed to load audit events', 'renderLogsTable()', 'px-6 py-12')
            return
        }

        const storageChip = document.getElementById('logsTableSizeChip')
        const lastSyncEl = document.getElementById('logsLastSyncText')
        if (isSavedMode && storageChip) {
            const bytes = Number(data.table_bytes) || 0
            storageChip.textContent = `${formatLogBytes(bytes)} DB`
            storageChip.classList.remove('hidden')
            if (lastSyncEl) {
                const lastSync = data.summary?.last_synced_at
                lastSyncEl.textContent = lastSync ? `Last sync: ${formatRelativeTime(parseTimestampMs(lastSync))}` : 'Not synced yet'
            }
            if (data.summary) {
                const lvlCounts = {
                    all: Number(data.summary.total_all) || 0,
                    audit: Number(data.summary.audit_count) || 0,
                    info: Number(data.summary.info_count) || 0,
                    warn: Number(data.summary.warn_count) || 0,
                    error: Number(data.summary.error_count) || 0,
                    debug: Number(data.summary.debug_count) || 0
                }
                Object.entries(lvlCounts).forEach(([k, val]) => {
                    const el = document.getElementById(`logslevel-count-${k}`)
                    if (el) el.textContent = val
                })
            }
        } else if (storageChip) {
            storageChip.classList.add('hidden')
        }

        const total = Number(data.total) || 0
        const totalPages = Math.ceil(total / LOGS_PAGE_SIZE) || 1
        if (page > totalPages) {
            pagination.logs = totalPages
            return renderLogsTable()
        }

        const logEntries = Array.isArray(data.items) ? data.items : []
        lastLoadedLogsItems = logEntries

        if (typeof updatePaginationBar === 'function') {
            updatePaginationBar('logs', total, page, LOGS_PAGE_SIZE)
        }

        const logsCountChip = document.getElementById('logsCountChip')
        if (logsCountChip) {
            logsCountChip.textContent = `${total} ${isSavedMode ? 'saved' : 'live'} event${total === 1 ? '' : 's'}`
        }

        if (!logEntries.length) {
            body.innerHTML = renderEmptyRow(4, {
                icon: 'scroll-text',
                title: isSavedMode ? 'No saved logs yet' : 'No matching audit events',
                subtitle: isSavedMode ? 'Click Sync Now to archive existing activity & sessions, or add a manual log.' : 'Try clearing search, source, or tool filters.',
                actionHtml: `${isSavedMode ? '<button type="button" onclick="syncLogsToSupabase()" class="neo-btn !px-3 !py-1.5 bg-blue text-on-blue text-xs">Sync Now</button>' : ''}${(search || tool || auditSourceFilter !== 'all' || (isSavedMode && logsLevelFilter !== 'all')) ? '<button type="button" onclick="clearFilters()" class="neo-btn !px-3 !py-1.5 bg-surface-muted text-ink text-xs">Clear Filters</button>' : ''}`
            })
            createIconsIn(body)
            return
        }

        body.innerHTML = logEntries.map(entry => {
            const hasUser = Boolean(entry.user_id)
            const name = entry.display_name || (hasUser ? String(entry.user_id).slice(0, 8) : 'System')
            const tsMs = parseTimestampMs(entry.event_ts)
            const tsDate = new Date(entry.event_ts)
            const time = tsDate.toLocaleTimeString()
            const date = tsDate.toLocaleDateString()
            const rel = formatRelativeTime(tsMs)
            const initial = name[0]?.toUpperCase() || '?'
            const hasTool = Boolean(entry.canonical_tool || entry.tool_key)
            const meta = hasTool ? getToolMeta(entry.canonical_tool || entry.tool_key) : null
            const srcKey = String(entry.source || 'saves').toLowerCase()
            const srcStyle = AUDIT_SOURCE_STYLES[srcKey] || { label: srcKey.replace(/_/g, ' '), cls: 'bg-blue/10 text-blue-ink border-blue/30' }
            const lvlKey = String(entry.level || 'info').toLowerCase()
            const lvlStyle = AUDIT_LEVEL_STYLES[lvlKey] || AUDIT_LEVEL_STYLES.info
            const actionText = String(entry.action || entry.action_type || 'Saved record').replace(/_/g, ' ')

            return `<tr class="group transition-all hover:bg-surface-muted/60 border-l-4 border-transparent hover:border-blue">
                <td class="px-4 py-2.5" title="${escapeHtml(tsDate.toLocaleString())}">
                    <div class="flex flex-col tabular-nums">
                        <span class="text-ink font-mono text-xs font-bold">${escapeHtml(time)}</span>
                        <span class="text-[9px] text-ink-muted font-mono">${escapeHtml(rel)} · ${escapeHtml(date)}</span>
                    </div>
                </td>
                <td class="px-4 py-2.5">
                  ${hasUser ? `
                  <button type="button" onclick="viewUser('${escapeJsAttr(entry.user_id)}')" class="flex items-center gap-2.5 text-left cursor-pointer">
                    <div class="w-7 h-7 rounded-lg bg-surface-muted border-2 border-line-muted flex items-center justify-center text-[10px] font-black text-ink-muted group-hover:border-blue group-hover:text-blue-ink transition-colors">${escapeHtml(initial)}</div>
                    <div class="flex flex-col">
                        <span class="text-ink font-bold text-xs tracking-tight group-hover:text-blue-ink transition-colors">${escapeHtml(name)}</span>
                        <span class="text-[9px] text-ink-muted font-mono">ID: ${escapeHtml(String(entry.user_id || '').slice(0, 8))}</span>
                    </div>
                  </button>` : `
                  <div class="flex items-center gap-2.5">
                    <div class="w-7 h-7 rounded-lg bg-blue/10 border-2 border-blue/30 flex items-center justify-center text-[10px] font-black text-blue-ink">S</div>
                    <div class="flex flex-col">
                        <span class="text-ink font-bold text-xs">System</span>
                        <span class="text-[9px] text-ink-muted font-mono">${escapeHtml(srcStyle.label)}</span>
                    </div>
                  </div>`}
                </td>
                <td class="px-4 py-2.5">
                  <div class="flex flex-col gap-0.5">
                    <div class="flex items-center gap-1.5 flex-wrap">
                      ${isSavedMode ? `<span class="chip !text-[9px] !py-0 !px-2 ${lvlStyle.cls}">${escapeHtml(lvlStyle.label)}</span>` : `<div class="w-2 h-2 rounded-full shrink-0" style="background:${escapeHtml(meta?.color || 'var(--color-blue)')}"></div>`}
                      <span class="text-ink font-black text-[10px] uppercase tracking-widest">${escapeHtml(actionText)}</span>
                      <span class="chip !text-[9px] !py-0 !px-2 ${srcStyle.cls}">${escapeHtml(srcStyle.label)}</span>
                    </div>
                    ${entry.label ? `<span class="text-[10px] text-ink-muted font-mono truncate max-w-[340px]" title="${escapeHtml(String(entry.label))}">${escapeHtml(String(entry.label))}</span>` : ''}
                  </div>
                </td>
                <td class="px-4 py-2.5">
                  <div class="flex items-center justify-between gap-2">
                    ${meta ? `
                    <div class="flex flex-col gap-0.5 items-start">
                      <button type="button" onclick="jumpToToolData('${escapeJsAttr(meta.id)}')" title="Inspect ${escapeHtml(meta.name)} records"
                          class="chip bg-surface-muted border-line-muted hover:border-blue w-fit cursor-pointer transition-colors" style="color:${escapeHtml(meta.color)}">${escapeHtml(meta.name)}</button>
                      <span class="text-[9px] font-mono text-ink-muted">${escapeHtml(entry.tool_key)}</span>
                    </div>` : '<span class="text-xs text-ink-muted">—</span>'}
                    ${isSavedMode && entry.id !== undefined ? `
                    <button type="button" onclick="inspectSavedLogEntry('${escapeJsAttr(entry.id)}')" title="Inspect full log entry & metadata"
                        class="neo-btn !px-2 !py-1 bg-surface-muted text-ink rounded-lg text-[10px] opacity-80 group-hover:opacity-100">
                        <i data-lucide="eye" class="w-3 h-3"></i>
                    </button>` : ''}
                  </div>
                </td>
              </tr>`
        }).join('')
        createIconsIn(body)
    } finally {
        if (seq === reqSeq.logs) body.classList.remove('opacity-50')
    }
}

function exportLogsCsv() {
    const rows = (lastLoadedLogsItems || []).map(entry => [
        entry.event_ts || '',
        entry.level || 'info',
        entry.display_name || '',
        entry.user_id || '',
        entry.source || '',
        entry.action || entry.action_type || '',
        entry.tool_key || '',
        entry.canonical_tool || '',
        entry.label || ''
    ])
    exportCsvRows(
        `klasskit-${logsViewMode === 'saved' ? 'admin-logs' : 'audit-stream'}-${new Date().toISOString().slice(0, 10)}.csv`,
        ['Timestamp', 'Level', 'User Name', 'User ID', 'Source', 'Action', 'Tool Key', 'Canonical Tool', 'Label'],
        rows
    )
}

function exportLogsJson() {
    if (!Array.isArray(lastLoadedLogsItems) || !lastLoadedLogsItems.length) {
        showToast('No loaded logs to export', 'error')
        return
    }
    const payload = {
        format: 'klasskit_admin_logs',
        version: 1,
        mode: logsViewMode,
        exported_at: new Date().toISOString(),
        logs: lastLoadedLogsItems
    }
    exportJsonFile(
        `klasskit-admin-logs-${new Date().toISOString().slice(0, 10)}.json`,
        payload,
        'Failed to export logs JSON'
    )
}

// ── ANNOUNCEMENTS LOGIC ──
async function loadAnnouncements() {
    const seq = ++reqSeq.announcements
    const { data, error } = await db
        .from('announcements')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100)

    if (seq !== reqSeq.announcements) return
    if (error) {
        console.warn('[Admin] Failed to load announcements:', error.message)
        showToast('Failed to load announcements', 'error')
        return
    }
    allAnnouncements = data || []
    if (typeof updateNavBadges === 'function') updateNavBadges()
    renderAnnouncements()
}

async function saveAnnouncement(e) {
    e.preventDefault()
    const id = document.getElementById('announcementId').value
    const payload = {
        title: document.getElementById('annTitle').value,
        type: document.getElementById('annType').value,
        content: document.getElementById('annContent').value,
        is_active: document.getElementById('annActive').checked
    }

    let res
    if (id) {
        res = await db.from('announcements').update(payload).eq('id', id)
    } else {
        res = await db.from('announcements').insert([payload])
    }

    if (res.error) {
        showToast('Error saving: ' + res.error.message, 'error')
    } else {
        logAdminEvent({
            level: 'audit',
            source: 'admin_action',
            action: id ? 'Announcement_Updated' : 'Announcement_Created',
            label: payload.title,
            metadata: { type: payload.type, is_active: payload.is_active }
        })
        showToast('Announcement saved')
        resetAnnForm()
        await loadAnnouncements()
    }
}

function setAnnouncementStatusFilter(status) {
    annStatusFilter = status || 'all'
    if (typeof setPillGroupActive === 'function') {
        setPillGroupActive('annfilter', annStatusFilter, ['all', 'active', 'draft'])
    }
    renderAnnouncements()
}

function updateAnnouncementPreview() {
    const preview = document.getElementById('annPreviewBox')
    if (!preview) return
    const title = (document.getElementById('annTitle')?.value || '').trim() || 'Announcement Title'
    const type = document.getElementById('annType')?.value || 'info'
    const content = (document.getElementById('annContent')?.value || '').trim() || 'Your live Hub banner message preview will appear here as you type...'
    const isActive = document.getElementById('annActive')?.checked !== false
    const style = ANNOUNCEMENT_TYPE_STYLES[type] || ANNOUNCEMENT_TYPE_STYLES.info

    const existingTitle = document.getElementById('annPreviewTitleText')
    if (existingTitle && _lastAnnPreviewType === type) {
        existingTitle.textContent = title
        const badge = document.getElementById('annPreviewTypeBadge')
        if (badge) badge.textContent = type
        const draft = document.getElementById('annPreviewDraftBadge')
        if (draft) draft.classList.toggle('hidden', isActive)
        const bodyEl = document.getElementById('annPreviewBodyText')
        if (bodyEl) bodyEl.textContent = content
        return
    }

    _lastAnnPreviewType = type
    preview.innerHTML = `
        <div class="ann-card rounded-xl border-2 border-line-muted bg-surface-muted/75 overflow-hidden" style="--ann-accent:${style.accent}">
            <div class="p-3.5 pl-4 flex items-start gap-3">
                <div class="w-8 h-8 rounded-lg border-2 flex items-center justify-center flex-shrink-0 ${style.box}">
                    <i data-lucide="${style.icon}" class="w-4 h-4 ${style.text}"></i>
                </div>
                <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-1.5 flex-wrap mb-1">
                        <span id="annPreviewTitleText" class="font-heading text-xs text-ink">${escapeHtml(title)}</span>
                        <span id="annPreviewTypeBadge" class="chip !text-[9px] !py-0 !px-2 ${style.badge}">${escapeHtml(type)}</span>
                        <span id="annPreviewDraftBadge" class="chip !text-[9px] !py-0 !px-2 bg-card text-ink-muted border-line-muted ${isActive ? 'hidden' : ''}">DRAFT</span>
                    </div>
                    <p id="annPreviewBodyText" class="text-xs text-ink-muted whitespace-pre-wrap break-words leading-relaxed">${escapeHtml(content)}</p>
                </div>
            </div>
        </div>
    `
    createIconsIn(preview)
}

async function toggleAnnouncementActive(id) {
    const ann = allAnnouncements.find(a => String(a.id) === String(id))
    if (!ann) return
    const nextActive = !ann.is_active
    const { error } = await db
        .from('announcements')
        .update({ is_active: nextActive })
        .eq('id', ann.id)
    if (error) {
        showToast('Error updating status: ' + error.message, 'error')
        return
    }
    logAdminEvent({
        level: 'audit',
        source: 'admin_action',
        action: nextActive ? 'Announcement_Published' : 'Announcement_Paused',
        label: ann.title,
        metadata: { announcement_id: ann.id }
    })
    showToast(nextActive ? 'Announcement published' : 'Announcement paused as draft')
    await loadAnnouncements()
}

function renderAnnouncements() {
    const list = document.getElementById('annList')
    const count = document.getElementById('annCount')
    if (!list) return

    const filtered = allAnnouncements.filter(ann => {
        if (annStatusFilter === 'active') return Boolean(ann.is_active)
        if (annStatusFilter === 'draft') return !ann.is_active
        return true
    })

    if (count) count.textContent = `${filtered.length} of ${allAnnouncements.length} items`
    updateAnnouncementPreview()

    if (!filtered.length) {
        list.innerHTML = renderEmptyCard({
            icon: 'megaphone',
            title: allAnnouncements.length ? 'No broadcasts match filter' : 'No announcements yet',
            subtitle: allAnnouncements.length ? 'Switch to All to see paused or live broadcasts.' : 'Use the Broadcast composer on the left to publish your first Hub banner.'
        })
        createIconsIn(list)
        return
    }

    list.innerHTML = filtered.map(ann => {
        const date = new Date(ann.created_at).toLocaleDateString()
        const style = ANNOUNCEMENT_TYPE_STYLES[ann.type] || ANNOUNCEMENT_TYPE_STYLES.info
        const accentColor = ann.is_active ? style.accent : 'var(--border-secondary)'

        return `
            <div class="ann-card p-5 pl-6 hover:bg-surface-muted/50 group" style="--ann-accent:${accentColor}">
                <div class="flex items-start justify-between gap-4">
                    <div class="flex gap-3.5 min-w-0 flex-1">
                        <div class="w-9 h-9 rounded-xl border-2 flex items-center justify-center flex-shrink-0 ${style.box}">
                            <i data-lucide="${style.icon}" class="w-4 h-4 ${style.text}"></i>
                        </div>
                        <div class="min-w-0 flex-1">
                            <div class="flex items-center gap-2 mb-1 flex-wrap">
                                <h3 class="font-heading text-sm text-ink tracking-tight">${escapeHtml(ann.title)}</h3>
                                <span class="chip ${style.badge}">${escapeHtml(ann.type)}</span>
                                ${ann.is_active
                                    ? '<span class="chip bg-green/10 text-green-ink border-green/35">LIVE</span>'
                                    : '<span class="chip bg-surface-muted text-ink-muted border-line-muted">DRAFT</span>'}
                            </div>
                            <p class="text-xs text-ink-muted leading-relaxed max-w-2xl whitespace-pre-wrap">${escapeHtml(ann.content)}</p>
                            <div class="flex items-center justify-between flex-wrap gap-2.5 mt-3 pt-2.5 border-t border-line-muted/60">
                                <span class="inline-flex items-center gap-1.5 text-[10.5px] font-mono text-ink-muted">
                                    <i data-lucide="calendar" class="w-3 h-3"></i>
                                    ${date}
                                </span>
                                <div class="flex items-center gap-1.5">
                                    <button type="button" onclick="toggleAnnouncementActive('${escapeJsAttr(ann.id)}')"
                                        class="neo-btn !px-2.5 !py-1 !text-[10.5px] bg-surface-muted text-orange-ink">
                                        <i data-lucide="${ann.is_active ? 'pause' : 'play'}" class="w-3 h-3"></i> ${ann.is_active ? 'Pause' : 'Publish'}
                                    </button>
                                    <button type="button" onclick="editAnnouncement('${escapeJsAttr(ann.id)}')"
                                        class="neo-btn !px-2.5 !py-1 !text-[10.5px] bg-surface-muted text-blue-ink">
                                        <i data-lucide="pencil" class="w-3 h-3"></i> Edit
                                    </button>
                                    <button type="button" onclick="openDeleteModal('${escapeJsAttr(ann.id)}', 'announcement')"
                                        class="neo-btn !px-2 !py-1 !text-[10.5px] bg-surface-muted text-pink-ink" title="Delete announcement" aria-label="Delete announcement">
                                        <i data-lucide="trash-2" class="w-3 h-3"></i>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `
    }).join('')
    createIconsIn(list)
}

function editAnnouncement(id) {
    const ann = allAnnouncements.find(a => String(a.id) === String(id))
    if (!ann) return
    document.getElementById('announcementId').value = ann.id
    document.getElementById('annTitle').value = ann.title
    document.getElementById('annType').value = ann.type
    document.getElementById('annContent').value = ann.content
    document.getElementById('annActive').checked = ann.is_active
    const editBanner = document.getElementById('annEditingBanner')
    const submitBtn = document.getElementById('annSubmitBtn')
    if (editBanner) editBanner.classList.remove('hidden')
    if (submitBtn) submitBtn.textContent = 'Update Broadcast'
    updateAnnouncementPreview()
    const scrollEl = document.getElementById('admin-main-scroll')
    if (scrollEl) {
        scrollEl.scrollTo({ top: 0, behavior: 'smooth' })
    } else {
        window.scrollTo({ top: 0, behavior: 'smooth' })
    }
    document.getElementById('annTitle')?.focus()
}

function resetAnnForm() {
    const form = document.getElementById('announcementForm')
    const id = document.getElementById('announcementId')
    const editBanner = document.getElementById('annEditingBanner')
    const submitBtn = document.getElementById('annSubmitBtn')
    if (form) form.reset()
    if (id) id.value = ''
    if (editBanner) editBanner.classList.add('hidden')
    if (submitBtn) submitBtn.textContent = 'Publish Broadcast'
    updateAnnouncementPreview()
}
