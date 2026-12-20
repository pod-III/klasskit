// KlassKit Admin — Settings, Exclusions, Roles & Navigation

let exclusionSearchTimeout = null

function getStoredAdminSettings() {
    return readStoredAdminSettings()
}

function syncDefaultChartDaysUI(days) {
    ;[7, 14, 30, 90].forEach(d => {
        const dashBtn = document.getElementById(`range-${d}`)
        if (dashBtn) dashBtn.classList.toggle('active', d === days)
        const settingBtn = document.getElementById(`setting-range-${d}`)
        if (settingBtn) settingBtn.classList.toggle('active', d === days)
    })
}

function setDefaultChartDays(days) {
    const valid = [7, 14, 30, 90].includes(Number(days)) ? Number(days) : 14
    chartDaysWindow = valid
    syncDefaultChartDaysUI(valid)
    saveSettings({ refreshExclusions: false })
}

function setDefaultAutoRefresh(seconds) {
    const valid = [0, 30, 60].includes(Number(seconds)) ? Number(seconds) : 0
    if (typeof setAutoRefresh === 'function') setAutoRefresh(valid)
    updateStoredAdminSettings({
        defaultChartDays: chartDaysWindow || readStoredAdminSettings().defaultChartDays || 14,
        autoRefreshSeconds: valid
    })
    scheduleAdminSettingsCloudPush()
}

function selectAdminColorTheme(themeId, { skipCloud = false } = {}) {
    if (window.KlassKitTheme && typeof window.KlassKitTheme.setColorTheme === 'function') {
        window.KlassKitTheme.setColorTheme(themeId)
    }
    renderAdminThemePicker()
    if (typeof refreshAdminChartsTheme === 'function') refreshAdminChartsTheme()
    if (typeof renderSystemDiagnostics === 'function') renderSystemDiagnostics()
    if (!skipCloud && !_applyingCloudSettings) {
        scheduleAdminSettingsCloudPush()
    }
}

function renderAdminThemePicker() {
    const grid = document.getElementById('adminThemePickerGrid')
    if (!grid || !window.KlassKitTheme || !Array.isArray(window.KlassKitTheme.THEMES)) return
    const activeId = window.KlassKitTheme.getColorTheme()
    grid.innerHTML = window.KlassKitTheme.THEMES.map(theme => {
        const isActive = theme.id === activeId
        const swatches = (theme.swatches || []).slice(0, 4).map(hex =>
            `<span class="w-4 h-4 rounded-full border border-line/50 inline-block" style="background:${escapeHtml(hex)}"></span>`
        ).join('')
        return `
            <button type="button" onclick="selectAdminColorTheme('${escapeJsAttr(theme.id)}')"
                class="theme-swatch-btn ${isActive ? 'active' : ''}" aria-pressed="${isActive}">
                <div class="flex items-center justify-between gap-2 mb-1.5">
                    <span class="font-heading text-xs text-ink truncate">${escapeHtml(theme.label)}</span>
                    ${isActive ? '<span class="w-2 h-2 rounded-full bg-blue flex-shrink-0"></span>' : ''}
                </div>
                <div class="flex items-center gap-1">${swatches}</div>
            </button>
        `
    }).join('')
}

function renderSystemDiagnostics() {
    const container = document.getElementById('systemDiagnosticsGrid')
    if (!container) return
    const activeThemeId = window.KlassKitTheme ? window.KlassKitTheme.getColorTheme() : 'nusantara'
    const isDark = document.documentElement.classList.contains('dark')
    const catalogCount = Array.isArray(allGamesCatalog) ? allGamesCatalog.length : 0
    const tablesOk = `${healthyTablesCount}/${totalQueriedTables}`
    const tzMode = adminRpcCapabilities.dashboardTz ? 'Local TZ RPC' : 'Legacy RPC'
    const auditMode = adminRpcCapabilities.auditSourceFilter ? 'Filtered Audit' : 'Basic Audit'
    const syncLabels = {
        synced: 'Cloud Synced',
        syncing: 'Syncing…',
        setup: 'Setup Needed',
        error: 'Sync Error',
        local: 'Local Only'
    }
    const syncLabel = syncLabels[adminSettingsSyncState.status] || 'Local Only'
    const syncOk = adminSettingsSyncState.status === 'synced' || adminSettingsSyncState.status === 'local'

    const cards = [
        { label: 'Database Sync', value: `${tablesOk} tables`, ok: healthyTablesCount > 0, accent: 'green-ink' },
        { label: 'Settings Sync', value: syncLabel, ok: syncOk, accent: 'blue-ink' },
        { label: 'Catalog Apps', value: `${catalogCount} modules`, ok: catalogLoaded, accent: 'blue-ink' },
        { label: 'RPC Capabilities', value: `${tzMode} · ${auditMode}`, ok: true, accent: 'orange-ink' },
        { label: 'Active Theme', value: `${activeThemeId} (${isDark ? 'Dark' : 'Light'})`, ok: true, accent: 'pink-ink' }
    ]

    container.innerHTML = cards.map(c => `
        <div class="p-4 bg-surface-muted/60 rounded-2xl border-2 border-line-muted">
            <div class="text-[10px] font-black text-ink-muted uppercase tracking-widest mb-1.5">${escapeHtml(c.label)}</div>
            <div class="flex items-center gap-2 font-bold text-xs text-ink">
                <span class="w-2 h-2 rounded-full flex-shrink-0 ${c.ok ? 'bg-green' : 'bg-pink'}"></span>
                <span class="truncate">${escapeHtml(c.value)}</span>
            </div>
        </div>
    `).join('')
}

// ── CLOUD SETTINGS SYNC ──
function getCurrentAdminSettingsPayload() {
    const stored = readStoredAdminSettings()
    const days = [7, 14, 30, 90].includes(Number(chartDaysWindow || stored.defaultChartDays))
        ? Number(chartDaysWindow || stored.defaultChartDays)
        : 14
    const refresh = [0, 30, 60].includes(Number(autoRefreshSeconds ?? stored.autoRefreshSeconds))
        ? Number(autoRefreshSeconds ?? stored.autoRefreshSeconds)
        : 0
    const isDark = document.documentElement.classList.contains('dark')
    const colorTheme = window.KlassKitTheme && typeof window.KlassKitTheme.getColorTheme === 'function'
        ? window.KlassKitTheme.getColorTheme()
        : null
    const excludedIds = getValidExcludedUserIds()
    return {
        defaultChartDays: days,
        autoRefreshSeconds: refresh,
        excludedIds,
        excluded_ids: excludedIds.join(', '),
        appearanceMode: isDark ? 'dark' : 'light',
        colorTheme
    }
}

function updateAdminSettingsSyncUI() {
    const badge = document.getElementById('settingsSyncBadge')
    const lastSyncEl = document.getElementById('settingsLastSyncText')
    const setupBanner = document.getElementById('settingsSetupBanner')

    const statusMeta = {
        synced: { text: 'Cloud Synced', cls: 'bg-green/10 text-green-ink border-green/30' },
        syncing: { text: 'Syncing…', cls: 'bg-blue/10 text-blue-ink border-blue/30' },
        setup: { text: 'Setup Required', cls: 'bg-orange/10 text-orange-ink border-orange/30' },
        error: { text: 'Sync Error', cls: 'bg-pink/10 text-pink-ink border-pink/30' },
        local: { text: 'Local Cache', cls: 'bg-surface-muted text-ink-muted border-line-muted' }
    }
    const meta = statusMeta[adminSettingsSyncState.status] || statusMeta.local

    if (badge) {
        badge.className = `chip ${meta.cls}`
        badge.textContent = meta.text
    }
    if (lastSyncEl) {
        if (adminSettingsSyncState.status === 'setup') {
            lastSyncEl.textContent = 'Run SQL migration to enable cloud sync'
        } else if (adminSettingsSyncState.status === 'error') {
            lastSyncEl.textContent = 'Changes saved locally; retry sync anytime'
        } else if (adminSettingsSyncState.lastSyncedAt) {
            lastSyncEl.textContent = `Last synced ${formatRelativeTime(parseTimestampMs(adminSettingsSyncState.lastSyncedAt))}`
        } else {
            lastSyncEl.textContent = 'Not synced to cloud yet'
        }
    }
    if (setupBanner) {
        setupBanner.classList.toggle('hidden', !adminSettingsSyncState.needsSetup)
    }
}

function applyCloudAdminSettings(remote) {
    if (!remote || typeof remote !== 'object') return false
    _applyingCloudSettings = true
    try {
        const nextDays = [7, 14, 30, 90].includes(Number(remote.defaultChartDays))
            ? Number(remote.defaultChartDays)
            : 14
        const nextRefresh = [0, 30, 60].includes(Number(remote.autoRefreshSeconds))
            ? Number(remote.autoRefreshSeconds)
            : 0
        const nextExcluded = typeof remote.excluded_ids === 'string'
            ? remote.excluded_ids
            : (Array.isArray(remote.excluded_ids) ? remote.excluded_ids.join(', ') : '')

        updateStoredAdminSettings({
            defaultChartDays: nextDays,
            autoRefreshSeconds: nextRefresh,
            excluded_ids: nextExcluded
        })

        chartDaysWindow = nextDays
        syncDefaultChartDaysUI(nextDays)

        if (typeof setAutoRefresh === 'function') {
            setAutoRefresh(nextRefresh)
        }

        const exclEl = document.getElementById('setting-excluded-ids')
        if (exclEl) exclEl.value = nextExcluded

        if (remote.appearanceMode === 'light' || remote.appearanceMode === 'dark') {
            const currentMode = document.documentElement.classList.contains('dark') ? 'dark' : 'light'
            if (remote.appearanceMode !== currentMode && typeof setAdminTheme === 'function') {
                setAdminTheme(remote.appearanceMode, { skipCloud: true })
            }
        }

        if (remote.colorTheme && window.KlassKitTheme && Array.isArray(window.KlassKitTheme.THEMES)) {
            const validTheme = window.KlassKitTheme.THEMES.some(t => t.id === remote.colorTheme)
            const currentTheme = typeof window.KlassKitTheme.getColorTheme === 'function'
                ? window.KlassKitTheme.getColorTheme()
                : null
            if (validTheme && remote.colorTheme !== currentTheme) {
                selectAdminColorTheme(remote.colorTheme, { skipCloud: true })
            }
        }

        _lastRenderedSummaryRef = null
        return true
    } finally {
        _applyingCloudSettings = false
    }
}

async function syncAdminSettingsFromCloud({ silent = true } = {}) {
    if (typeof db === 'undefined' || typeof callAdminRpc !== 'function') return { ok: false }
    adminSettingsSyncState.status = 'syncing'
    updateAdminSettingsSyncUI()

    const { data, error } = await callAdminRpc('admin_get_settings', {}, { silent: true })
    if (error) {
        if (isMissingRpcOrTableError(error)) {
            adminRpcCapabilities.adminSettings = false
            adminSettingsSyncState.needsSetup = true
            adminSettingsSyncState.status = 'setup'
            adminSettingsSyncState.error = null
            updateAdminSettingsSyncUI()
            renderSystemDiagnostics()
            return { ok: false, needsSetup: true }
        }
        adminSettingsSyncState.status = 'error'
        adminSettingsSyncState.error = error.message || 'Sync failed'
        updateAdminSettingsSyncUI()
        renderSystemDiagnostics()
        if (!silent) showToast('Failed to load cloud settings: ' + (error.message || 'Unknown error'), 'error')
        return { ok: false, error }
    }

    adminRpcCapabilities.adminSettings = true
    adminSettingsSyncState.needsSetup = false
    adminSettingsSyncState.error = null

    if (data && data.exists === true && data.settings) {
        applyCloudAdminSettings(data.settings)
        adminSettingsSyncState.status = 'synced'
        adminSettingsSyncState.lastSyncedAt = data.settings.updated_at || new Date().toISOString()
    } else {
        adminSettingsSyncState.status = 'local'
        adminSettingsSyncState.lastSyncedAt = null
    }

    updateAdminSettingsSyncUI()
    renderSystemDiagnostics()
    return { ok: true, exists: Boolean(data && data.exists) }
}

async function pushAdminSettingsToCloud({ manual = false } = {}) {
    if (_applyingCloudSettings || typeof db === 'undefined' || typeof callAdminRpc !== 'function') return { ok: false }
    if (!adminRpcCapabilities.adminSettings && !manual) {
        adminSettingsSyncState.status = 'setup'
        updateAdminSettingsSyncUI()
        return { ok: false, needsSetup: true }
    }

    const payload = getCurrentAdminSettingsPayload()
    adminSettingsSyncState.status = 'syncing'
    updateAdminSettingsSyncUI()

    const { data, error } = await callAdminRpc('admin_upsert_settings', {
        p_default_chart_days: payload.defaultChartDays,
        p_auto_refresh_seconds: payload.autoRefreshSeconds,
        p_excluded_ids: payload.excludedIds,
        p_appearance_mode: payload.appearanceMode,
        p_color_theme: payload.colorTheme,
        p_metadata: {}
    }, { silent: true })

    if (error) {
        if (isMissingRpcOrTableError(error)) {
            adminRpcCapabilities.adminSettings = false
            adminSettingsSyncState.needsSetup = true
            adminSettingsSyncState.status = 'setup'
            adminSettingsSyncState.error = null
            updateAdminSettingsSyncUI()
            renderSystemDiagnostics()
            if (manual) showToast('Run supabase/sql/phase17_admin_settings.sql in Supabase SQL Editor first', 'error')
            return { ok: false, needsSetup: true }
        }
        adminSettingsSyncState.status = 'error'
        adminSettingsSyncState.error = error.message || 'Save failed'
        updateAdminSettingsSyncUI()
        renderSystemDiagnostics()
        if (manual) showToast('Cloud sync failed: ' + (error.message || 'Unknown error'), 'error')
        return { ok: false, error }
    }

    adminRpcCapabilities.adminSettings = true
    adminSettingsSyncState.needsSetup = false
    adminSettingsSyncState.error = null
    adminSettingsSyncState.status = 'synced'
    adminSettingsSyncState.lastSyncedAt = data?.settings?.updated_at || new Date().toISOString()
    updateAdminSettingsSyncUI()
    renderSystemDiagnostics()
    if (manual) showToast('Settings synced to cloud')
    return { ok: true, data }
}

function scheduleAdminSettingsCloudPush() {
    if (_applyingCloudSettings) return
    clearTimeout(_settingsPushTimeout)
    _settingsPushTimeout = setTimeout(() => {
        pushAdminSettingsToCloud({ manual: false })
    }, 450)
}

async function syncAdminSettingsNow() {
    const btn = document.getElementById('syncSettingsBtn')
    if (btn) btn.disabled = true
    try {
        await pushAdminSettingsToCloud({ manual: true })
    } finally {
        if (btn) btn.disabled = false
    }
}

// ── SETTINGS ──
function debouncedSaveSettings() {
    clearTimeout(settingsTimeout)
    settingsTimeout = setTimeout(() => saveSettings({ refreshExclusions: false }), 500)
}

async function saveSettings({ refreshExclusions = false } = {}) {
    const prev = readStoredAdminSettings()
    const exclEl = document.getElementById('setting-excluded-ids')
    updateStoredAdminSettings({
        defaultChartDays: chartDaysWindow || prev.defaultChartDays || 14,
        autoRefreshSeconds: autoRefreshSeconds ?? prev.autoRefreshSeconds ?? 0,
        excluded_ids: exclEl ? exclEl.value : (prev.excluded_ids || '')
    })
    scheduleAdminSettingsCloudPush()
    _lastRenderedSummaryRef = null
    await loadDashboardSummary()
    if (currentView !== 'settings' || refreshExclusions) {
        await refreshCurrentView()
    }
}

function loadSettings({ fetchExclusions = true } = {}) {
    const settings = getStoredAdminSettings()
    const savedDays = Number(settings.defaultChartDays)
    if ([7, 14, 30, 90].includes(savedDays)) {
        chartDaysWindow = savedDays
    }
    syncDefaultChartDaysUI(chartDaysWindow || 14)

    const savedAutoRefresh = Number(settings.autoRefreshSeconds)
    if (typeof setAutoRefresh === 'function') {
        setAutoRefresh([0, 30, 60].includes(savedAutoRefresh) ? savedAutoRefresh : 0)
    }

    const excl = document.getElementById('setting-excluded-ids')
    if (excl) excl.value = settings.excluded_ids || ''

    if (typeof syncAdminThemeUI === 'function') syncAdminThemeUI()
    renderAdminThemePicker()
    updateAdminSettingsSyncUI()
    renderSystemDiagnostics()
    if (fetchExclusions) {
        renderExcludedUserPicker()
    }
}

// ── EXCLUSION PICKER (Server-Searched, Preserves Off-Page Exclusions) ──
async function renderExcludedUserPicker() {
    const list = document.getElementById('exclusion-list')
    const chips = document.getElementById('excluded-chips')
    if (!list || !chips) return

    const seq = ++reqSeq.exclusions
    const excluded = getValidExcludedUserIds()
    const rawExcluded = getExcludedUserIds()
    const searchEl = document.getElementById('exclusion-search')
    const searchTerm = searchEl ? searchEl.value.trim() : ''

    const { data, error } = await callAdminRpc('admin_search_profiles', {
        p_search: searchTerm,
        p_selected_ids: excluded,
        p_limit: 50
    })

    if (seq !== reqSeq.exclusions) return
    if (error || !data) {
        list.innerHTML = '<div class="text-xs text-pink-ink font-bold italic p-3 text-center">Failed to search users</div>'
        return
    }

    const selectedProfiles = Array.isArray(data.selected) ? data.selected : []
    const matchedProfiles = Array.isArray(data.matches) ? data.matches : []

    selectedProfiles.forEach(p => { allProfiles[p.id] = { ...(allProfiles[p.id] || {}), ...p } })
    matchedProfiles.forEach(p => { allProfiles[p.id] = { ...(allProfiles[p.id] || {}), ...p } })

    const selectedMap = Object.fromEntries(selectedProfiles.map(p => [p.id, p]))

    // Render chips across ALL excluded IDs (even when filtered out of search list)
    if (!rawExcluded.length) {
        chips.innerHTML = '<span class="text-xs text-ink-muted italic">No users excluded</span>'
    } else {
        chips.innerHTML = rawExcluded.map(id => {
            const p = selectedMap[id] || allProfiles[id]
            const name = p?.display_name || id.slice(0, 8)
            return `<div class="inline-flex items-center gap-2 px-3 py-1 bg-pink/10 border border-pink/30 rounded-full text-xs text-pink-ink font-bold animate-pop-in">
                ${escapeHtml(name)}
                <button type="button" onclick="removeExcludedUser('${escapeJsAttr(id)}')" class="hover:text-ink transition-colors" title="Remove" aria-label="Remove excluded user"><i data-lucide="x" class="w-3 h-3"></i></button>
            </div>`
        }).join('')
        lucide.createIcons({ root: chips })
    }

    if (!matchedProfiles.length) {
        list.innerHTML = '<div class="text-xs text-ink-muted italic p-3 text-center">No matching users found</div>'
        return
    }

    const excludedSet = new Set(excluded)
    list.innerHTML = matchedProfiles.map(profile => {
        const name = profile.display_name || 'Unknown'
        const initial = name[0]?.toUpperCase() || '?'
        const isExcluded = excludedSet.has(profile.id)
        return `<label class="exclusion-item flex items-center gap-3 p-2 hover:bg-surface-muted rounded-xl cursor-pointer transition-colors ${isExcluded ? 'bg-pink/5' : ''}">
            <input type="checkbox" value="${escapeHtml(profile.id)}" ${isExcluded ? 'checked' : ''} onchange="updateExcludedUsers()" class="w-4 h-4 rounded cursor-pointer exclusion-checkbox">
            <div class="w-7 h-7 rounded-lg bg-blue/20 border-2 border-blue/30 flex items-center justify-center text-blue-ink text-xs font-heading flex-shrink-0">${escapeHtml(initial)}</div>
            <span class="text-sm text-ink font-bold">${escapeHtml(name)}</span>
            <span class="text-[10px] text-ink-muted font-mono ml-auto">${escapeHtml(profile.id.slice(0, 8))}...</span>
        </label>`
    }).join('')
}

function updateExcludedUsers() {
    const list = document.getElementById('exclusion-list')
    if (!list) return
    const excludedSet = new Set(getExcludedUserIds())
    list.querySelectorAll('input.exclusion-checkbox').forEach(cb => {
        if (cb.checked) excludedSet.add(cb.value)
        else excludedSet.delete(cb.value)
    })
    const textarea = document.getElementById('setting-excluded-ids')
    if (textarea) textarea.value = Array.from(excludedSet).join(', ')
    saveSettings({ refreshExclusions: true })
}

function removeExcludedUser(id) {
    const textarea = document.getElementById('setting-excluded-ids')
    if (!textarea) return
    const current = getExcludedUserIds().filter(x => x !== id)
    textarea.value = current.join(', ')
    saveSettings({ refreshExclusions: true })
}

async function toggleProfileExclusion(userId) {
    if (!userId) return
    const current = getExcludedUserIds()
    const exists = current.includes(userId)
    const next = exists ? current.filter(id => id !== userId) : [...current, userId]
    const textarea = document.getElementById('setting-excluded-ids')
    if (textarea) textarea.value = next.join(', ')
    const prev = readStoredAdminSettings()
    updateStoredAdminSettings({
        defaultChartDays: chartDaysWindow || prev.defaultChartDays || 14,
        autoRefreshSeconds: autoRefreshSeconds ?? prev.autoRefreshSeconds ?? 0,
        excluded_ids: next.join(', ')
    })
    scheduleAdminSettingsCloudPush()
    _lastRenderedSummaryRef = null
    showToast(exists ? 'User included in analytics' : 'User excluded from analytics')
    await loadDashboardSummary()
    if (currentView === 'profile' && selectedProfileId === userId && typeof viewUser === 'function') {
        await viewUser(userId)
    }
}

function filterExclusionList() {
    clearTimeout(exclusionSearchTimeout)
    exclusionSearchTimeout = setTimeout(() => {
        renderExcludedUserPicker()
    }, 250)
}

// ── USER MANAGEMENT ──
async function updateRole(userId, newRole) {
    const row = allProfiles[userId] || { display_name: userId.slice(0, 8) }

    const roleLabels = { user: '👤 User', pro: '⭐ Pro', admin: '🛡️ Admin' }
    const roleDisplay = roleLabels[newRole] || newRole.toUpperCase()
    const confirmed = await showConfirmModal(`Change role for ${row.display_name || userId} to ${roleDisplay}?`, {
        title: 'Change Role?',
        confirmText: 'Change',
        cancelText: 'Cancel',
        icon: 'shield',
        iconColor: 'blue'
    })
    if (!confirmed) {
        if (typeof loadUsersView === 'function') loadUsersView()
        return
    }

    const { error } = await db
        .from('profiles')
        .update({ role: newRole })
        .eq('id', userId)

    if (error) {
        showToast('Error updating role: ' + error.message, 'error')
        if (typeof loadUsersView === 'function') loadUsersView()
    } else {
        const previousRole = allProfiles[userId]?.role || 'user'
        allProfiles[userId] = { ...(allProfiles[userId] || {}), role: newRole }
        if (typeof logAdminEvent === 'function') {
            logAdminEvent({
                level: 'audit',
                source: 'admin_action',
                action: 'Role_Changed',
                userId,
                label: `Role changed from ${previousRole} to ${newRole}`,
                metadata: { from: previousRole, to: newRole }
            })
        }
        showToast('User role updated')
        await loadDashboardSummary()
        if (currentView === 'users' && typeof loadUsersView === 'function') {
            await loadUsersView()
        } else if (currentView === 'profile' && selectedProfileId === userId && typeof viewUser === 'function') {
            await viewUser(userId)
        }
    }
}

function toggleSidebar() {
    const sb = document.getElementById('sidebar')
    const overlay = document.getElementById('mobileOverlay')
    if (sb) sb.classList.toggle('-translate-x-full')
    if (overlay) overlay.classList.toggle('hidden')
}

// ── NAV ──
function setView(view, { skipHash = false } = {}) {
    const sb = document.getElementById('sidebar')
    if (sb && !sb.classList.contains('-translate-x-full') && window.innerWidth < 1024) {
        toggleSidebar()
    }

    ADMIN_VIEWS.forEach(entry => {
        const v = entry.id
        const active = v === view
        const viewEl = document.getElementById('view-' + v)
        if (viewEl) viewEl.classList.toggle('hidden', !active)

        if (active) {
            const viewTitle = document.getElementById('view-title')
            if (viewTitle) viewTitle.textContent = entry.title
        }

        const btn = document.getElementById('nav-' + v)
        if (btn) {
            btn.classList.toggle('active', active)
            btn.classList.toggle('text-ink-muted', !active)
            btn.classList.toggle('text-ink', active)
            if (active) btn.setAttribute('aria-current', 'page')
            else btn.removeAttribute('aria-current')
        }
    })
    currentView = view
    if (!skipHash && typeof syncHashForView === 'function') syncHashForView(view)
    if (typeof renderActiveFilterBanner === 'function') renderActiveFilterBanner()
    if (view === 'dashboard') updateStats()
    if (view === 'profile' && typeof renderProfileCharts === 'function') renderProfileCharts()
    if (view === 'app') {
        if (typeof renderAppCatalogPicker === 'function') renderAppCatalogPicker()
        if (typeof renderAppCharts === 'function') renderAppCharts()
    }
    if (view === 'users' && typeof loadUsersView === 'function') loadUsersView()
    if (view === 'data-details' && typeof loadDataDetailsTab === 'function') loadDataDetailsTab(true)
    if (view === 'cloud' && typeof renderCloudTable === 'function') renderCloudTable()
    if (view === 'logs' && typeof renderLogsTable === 'function') renderLogsTable()
    if (view === 'announcements' && typeof loadAnnouncements === 'function') loadAnnouncements()
    if (view === 'reviews' && typeof loadUserReviews === 'function') loadUserReviews()
    if (view === 'settings') loadSettings({ fetchExclusions: true })
}
