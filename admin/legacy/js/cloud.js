// KlassKit Admin — Cloud Storage (Server-Paginated + SQL Reconciliation)

let cloudSearchTimeout = null

function debouncedCloudSearch() {
    clearTimeout(cloudSearchTimeout)
    cloudSearchTimeout = setTimeout(() => {
        pagination.cloud = 1
        renderCloudTable()
    }, 250)
}

function setCloudQuotaFilter(mode) {
    cloudQuotaFilter = mode || 'all'
    if (typeof setPillGroupActive === 'function') {
        setPillGroupActive('cloudfilter', cloudQuotaFilter, ['all', 'active', 'high'])
    }
    renderCloudTable()
}

function exportCloudCsv() {
    const rows = (lastLoadedCloudItems || []).map(p => {
        const used = Number(p.storage_usage) || 0
        const limit = Number(p.storage_limit) || getDefaultStorageQuota(p.role)
        const pct = limit > 0 ? Math.round((used / limit) * 100) : 0
        return [
            p.display_name || '',
            p.email || '',
            p.id || '',
            p.role || 'user',
            (used / (1024 * 1024)).toFixed(2),
            formatQuotaMb(limit),
            `${pct}%`
        ]
    })
    exportCsvRows(
        `klasskit-cloud-usage-${new Date().toISOString().slice(0, 10)}.csv`,
        ['Display Name', 'Email', 'User ID', 'Role', 'Used (MB)', 'Limit (MB)', 'Allocation %'],
        rows
    )
}

async function renderCloudTable() {
    const body = document.getElementById('cloudTableBody')
    if (!body) return

    const seq = ++reqSeq.cloud
    if (body.children.length === 0) {
        body.innerHTML = '<tr><td colspan="4" class="px-8 py-12 text-center text-ink-muted font-bold">Loading cloud storage nodes…</td></tr>'
    } else {
        body.classList.add('opacity-50')
    }

    try {
        const excludedIds = getValidExcludedUserIds()
        const cloudSearchEl = document.getElementById('cloudSearchInput')
        const globalSearchEl = document.getElementById('searchInput')
        const searchTerm = ((cloudSearchEl ? cloudSearchEl.value : '') || (globalSearchEl ? globalSearchEl.value : '')).trim()
        const conf = sortConfig.cloud || { col: 'usage', dir: 'desc' }

        const { data, error } = await callAdminRpc('admin_list_users', {
            p_excluded_ids: excludedIds,
            p_search: searchTerm,
            p_role_filter: 'all',
            p_tool_filter: '',
            p_sort_col: conf.col,
            p_sort_dir: conf.dir,
            p_page: pagination.cloud || 1,
            p_page_size: PAGE_SIZE
        })

        if (seq !== reqSeq.cloud) return
        if (error || !data) {
            body.innerHTML = renderErrorRow(4, 'Failed to load cloud storage breakdown', 'renderCloudTable()', 'px-8 py-12')
            return
        }

        const total = Number(data.total) || 0
        const cloudPages = Math.ceil(total / PAGE_SIZE) || 1
        if (pagination.cloud > cloudPages) {
            pagination.cloud = cloudPages
            return renderCloudTable()
        }

        const pagedProfiles = Array.isArray(data.items) ? data.items : []
        pagedProfiles.forEach(p => {
            allProfiles[p.id] = { ...(allProfiles[p.id] || {}), ...p }
        })

        const filteredProfiles = pagedProfiles.filter(p => {
            const used = Number(p.storage_usage) || 0
            const limit = Number(p.storage_limit) || getDefaultStorageQuota(p.role)
            const pct = limit > 0 ? Math.round((used / limit) * 100) : 0
            if (cloudQuotaFilter === 'active') return used > 0
            if (cloudQuotaFilter === 'high') return pct >= 75
            return true
        })
        lastLoadedCloudItems = filteredProfiles

        const pageFilterNote = cloudQuotaFilter !== 'all'
            ? `${filteredProfiles.length} of ${pagedProfiles.length} on this page match filter`
            : ''
        if (typeof updatePaginationBar === 'function') {
            updatePaginationBar('cloud', total, pagination.cloud, PAGE_SIZE, pageFilterNote)
        } else {
            pagination.lastFilteredCounts.cloud = total
            const cloudPageInfo = document.getElementById('cloud-page-info')
            if (cloudPageInfo) {
                const base = total > 0
                    ? `Page ${pagination.cloud} of ${cloudPages} (${total} users)`
                    : 'Page 1 of 1 (0 users)'
                cloudPageInfo.textContent = pageFilterNote ? `${pageFilterNote} · ${base}` : base
            }
        }

        if (!filteredProfiles.length) {
            body.innerHTML = `<tr><td colspan="4" class="px-8 py-12 text-center text-ink-muted font-bold">
                ${cloudQuotaFilter !== 'all' ? 'No users on this page match the quota filter. Try Next or switch back to All.' : 'No cloud storage users match your filter'}
            </td></tr>`
        } else {
            body.innerHTML = filteredProfiles.map(p => {
                const used = Number(p.storage_usage) || 0
                const limit = Number(p.storage_limit) || getDefaultStorageQuota(p.role)
                const percent = Math.min(100, Math.round((used / limit) * 100))
                const usedMB = (used / (1024 * 1024)).toFixed(1)
                const limitMB = formatQuotaMb(limit)
                const barColor = percent < 60 ? 'bg-green' : (percent < 85 ? 'bg-orange' : 'bg-pink')
                const name = p.display_name || '—'
                const initial = name[0]?.toUpperCase() || '?'

                return `
                    <tr class="group hover:bg-surface-muted/50 transition-all">
                        <td class="px-8 py-5">
                            <button type="button" onclick="viewUser('${escapeJsAttr(p.id)}')" class="flex items-center gap-4 text-left group/node cursor-pointer">
                                <div class="w-10 h-10 rounded-xl bg-surface-muted border-3 border-line flex items-center justify-center font-heading text-ink-muted group-hover/node:border-blue group-hover/node:text-blue-ink transition-colors text-xs flex-shrink-0">${escapeHtml(initial)}</div>
                                <div>
                                    <div class="font-bold text-ink text-sm tracking-tight group-hover/node:text-blue-ink transition-colors">${escapeHtml(name)}</div>
                                    <div class="text-[9px] text-ink-muted font-mono">ID: ${escapeHtml(p.id.slice(0, 8))} · ${escapeHtml((p.role || 'user').toUpperCase())}</div>
                                </div>
                            </button>
                        </td>
                        <td class="px-8 py-5">
                            <div class="flex flex-col">
                                <span class="font-mono text-xs text-ink font-bold">${usedMB} MB</span>
                                <span class="text-[9px] text-ink-muted uppercase font-black">Quota: ${limitMB} MB</span>
                            </div>
                        </td>
                        <td class="px-8 py-5">
                            <div class="flex items-center gap-4">
                                <div class="flex-1 h-3 bg-canvas border-2 border-line-muted rounded-full overflow-hidden p-0.5 min-w-[120px]">
                                    <div class="h-full ${barColor} rounded-full transition-all duration-700" style="width: ${percent}%"></div>
                                </div>
                                <span class="text-[10px] font-black ${percent > 85 ? 'text-pink-ink' : 'text-blue-ink'} w-8">${percent}%</span>
                            </div>
                        </td>
                        <td class="px-8 py-5 text-right">
                            <div class="inline-flex items-center gap-2">
                                <button type="button" onclick="syncUserStorage('${escapeJsAttr(p.id)}')" id="sync-btn-${escapeHtml(p.id)}" title="Recalculate User Cloud Storage"
                                    class="neo-btn !p-2 hover:!border-blue transition-all group/sync">
                                    <i data-lucide="refresh-cw" class="w-3.5 h-3.5 text-ink-muted group-hover/sync:text-blue-ink sync-icon-${escapeHtml(p.id)}"></i>
                                </button>
                                <button type="button" onclick="openDeleteModal('${escapeJsAttr(p.id)}', 'cloud-storage')" id="delete-storage-btn-${escapeHtml(p.id)}" title="Clear User Cloud Storage"
                                    class="neo-btn !p-2 hover:!border-pink transition-all group/btn">
                                    <i data-lucide="trash-2" class="w-3.5 h-3.5 text-ink-muted group-hover/btn:text-pink-ink delete-storage-icon-${escapeHtml(p.id)}"></i>
                                </button>
                            </div>
                        </td>
                    </tr>
                `
            }).join('')
        }

        // Update Summary across all eligible profiles
        const storageSummary = data.storage_summary || {}
        const totalUsed = Number(storageSummary.total_used) || 0
        const totalLimit = Number(storageSummary.total_limit) || 0
        const globalUsedMB = (totalUsed / (1024 * 1024)).toFixed(1)
        const globalLimitMB = (totalLimit / (1024 * 1024)).toFixed(0)
        const globalPercent = totalLimit > 0 ? Math.min(100, Math.round((totalUsed / totalLimit) * 100)) : 0

        const globalStorageUsed = document.getElementById('globalStorageUsed')
        const globalStorageBar = document.getElementById('globalStorageBar')
        const globalStoragePercent = document.getElementById('globalStoragePercent')

        if (globalStorageUsed) globalStorageUsed.textContent = `${globalUsedMB} MB / ${globalLimitMB} MB`
        if (globalStoragePercent) globalStoragePercent.textContent = `${globalPercent}%`

        if (globalStorageBar) {
            globalStorageBar.style.width = `${globalPercent}%`
            const colorClass = globalPercent > 90 ? 'bg-pink storage-bar-pink' : (globalPercent > 70 ? 'bg-orange storage-bar-orange' : 'bg-blue storage-bar-blue')
            globalStorageBar.className = `h-full rounded-full transition-all duration-1000 ${colorClass}`
        }

        const globalActiveUsers = document.getElementById('globalActiveUsers')
        if (globalActiveUsers) globalActiveUsers.textContent = Number(storageSummary.active_nodes) || 0

        updateSortIcons('cloud')
        lucide.createIcons({ root: body })
    } finally {
        if (seq === reqSeq.cloud) body.classList.remove('opacity-50')
    }
}

// ── SORTING & PAGINATION HELPERS ──
function toggleSort(tableView, col) {
    const conf = sortConfig[tableView]
    if (!conf) return
    if (conf.col === col) {
        conf.dir = conf.dir === 'asc' ? 'desc' : 'asc'
    } else {
        conf.col = col
        const descDefaultCols = new Set(['active', 'storage', 'records', 'updated_at', 'created_at', 'date', 'usage', 'limit', 'percent'])
        conf.dir = descDefaultCols.has(col) ? 'desc' : 'asc'
    }

    pagination[tableView] = 1
    if (tableView === 'cloud') renderCloudTable()
    else applyFilters()
}

function changePage(tableView, delta) {
    const size = tableView === 'logs' ? LOGS_PAGE_SIZE : PAGE_SIZE
    const count = pagination.lastFilteredCounts?.[tableView] || 0
    const maxPages = Math.ceil(count / size) || 1

    pagination[tableView] = (pagination[tableView] || 1) + delta
    if (pagination[tableView] < 1) pagination[tableView] = 1
    if (pagination[tableView] > maxPages) pagination[tableView] = maxPages

    if (tableView === 'cloud') renderCloudTable()
    else if (tableView === 'logs' && typeof renderLogsTable === 'function') renderLogsTable()
    else applyFilters()
}

function updateSortIcons(targetView = null) {
    const views = targetView ? { [targetView]: sortConfig[targetView] } : sortConfig
    Object.keys(views).forEach(view => {
        document.querySelectorAll(`[id^="sort-${view}-"]`).forEach(el => {
            el.innerHTML = ''
        })
        const conf = views[view]
        if (!conf) return
        const el = document.getElementById(`sort-${view}-${conf.col}`)
        if (el) {
            const icon = conf.dir === 'asc' ? 'chevron-up' : 'chevron-down'
            el.innerHTML = `<i data-lucide="${icon}" class="w-3 h-3 text-blue-ink"></i>`
            lucide.createIcons({ root: el })
        }
    })
}

async function deleteUserCloudStorage(userId) {
    const btn = document.getElementById(`delete-storage-btn-${userId}`)
    const icon = document.querySelector(`.delete-storage-icon-${userId}`)
    if (icon) icon.classList.add('animate-pulse')
    if (btn) btn.disabled = true

    try {
        const result = await clearUserStorage(userId)

        let nextUsage = 0
        try {
            const { data: reconciled } = await callAdminRpc('admin_reconcile_storage_quotas', { p_user_id: userId })
            if (reconciled) {
                nextUsage = Number(reconciled.storage_usage) || 0
            }
        } catch (_) { /* non-fatal; triggers already decremented storage_usage */ }

        if (allProfiles[userId]) {
            allProfiles[userId].storage_usage = nextUsage
        }

        if (currentView === 'cloud') await renderCloudTable()
        if (currentView === 'users' && typeof loadUsersView === 'function') await loadUsersView()
        await loadDashboardSummary()

        if (typeof logAdminEvent === 'function') {
            logAdminEvent({
                level: 'audit',
                source: 'admin_action',
                action: 'Storage_Cleared',
                userId,
                label: `Deleted ${result.deletedCount} cloud media files`,
                metadata: { deleted_count: result.deletedCount, remaining_bytes: nextUsage }
            })
        }
        showToast(`Cleared cloud storage (${result.deletedCount} files deleted)`)
    } catch (err) {
        console.error('[ClearStorage] Error:', err)
        showToast(`Failed to clear storage: ${err.message}`, 'error')
    } finally {
        if (icon) icon.classList.remove('animate-pulse')
        if (btn) btn.disabled = false
    }
}

async function syncUserStorage(userId) {
    const btn = document.getElementById(`sync-btn-${userId}`)
    const icon = document.querySelector(`.sync-icon-${userId}`)
    if (icon) icon.classList.add('animate-spin')
    if (btn) btn.disabled = true

    try {
        const { data, error } = await callAdminRpc('admin_reconcile_storage_quotas', { p_user_id: userId })
        if (error) throw error

        if (allProfiles[userId] && data) {
            allProfiles[userId].storage_usage = Number(data.storage_usage) || 0
        }

        if (currentView === 'cloud') await renderCloudTable()
        if (currentView === 'users' && typeof loadUsersView === 'function') await loadUsersView()
        await loadDashboardSummary()
        if (typeof logAdminEvent === 'function') {
            logAdminEvent({
                level: 'audit',
                source: 'admin_action',
                action: 'Storage_Reconciled',
                userId,
                label: `Reconciled storage usage (${Number(data?.storage_usage) || 0} bytes)`
            })
        }
        showToast('User storage reconciled')
    } catch (err) {
        console.error('[Sync] Error:', err)
        showToast(`Failed to sync storage: ${err.message}`, 'error')
    } finally {
        if (icon) icon.classList.remove('animate-spin')
        if (btn) btn.disabled = false
    }
}

async function syncAllStorage() {
    const btn = document.getElementById('syncAllBtn')
    const icon = btn ? btn.querySelector('i, svg') : null
    if (icon) icon.classList.add('animate-spin')
    if (btn) btn.disabled = true

    try {
        const { data, error } = await callAdminRpc('admin_reconcile_storage_quotas', { p_user_id: null })
        if (error) throw error

        if (currentView === 'cloud') await renderCloudTable()
        await loadDashboardSummary()
        if (typeof logAdminEvent === 'function') {
            logAdminEvent({
                level: 'audit',
                source: 'admin_action',
                action: 'Storage_Reconciled_All',
                label: `Checked ${data?.total_users || 0} users (${data?.updated_users || 0} updated)`,
                metadata: { total_users: data?.total_users || 0, updated_users: data?.updated_users || 0 }
            })
        }
        showToast(`Sync complete! Checked ${data?.total_users || 0} users (${data?.updated_users || 0} updated).`)
    } catch (err) {
        console.error('[SyncAll] Error:', err)
        showToast(`Sync All failed: ${err.message}`, 'error')
    } finally {
        if (icon) icon.classList.remove('animate-spin')
        if (btn) btn.disabled = false
    }
}

// Keyboard shortcuts
document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeViewModal(); closeDeleteModal(); return }
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : ''
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) return

    if (e.key === '/') {
        const searchEl = document.getElementById('searchInput')
        if (searchEl) {
            e.preventDefault()
            searchEl.focus()
            searchEl.select()
        }
        return
    }

    if (e.key === 'r' || e.key === 'R') {
        if (typeof fetchData === 'function') fetchData()
        return
    }

    if (VIEW_KEYS_MAP[e.key] && typeof setView === 'function') {
        setView(VIEW_KEYS_MAP[e.key])
    }
})

init()
