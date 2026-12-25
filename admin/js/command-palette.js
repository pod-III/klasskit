// KlassKit Admin — Command Palette (Ctrl+K / Cmd+K)

let _cmdPaletteOpen = false
let _cmdPaletteIndex = 0
let _cmdPaletteItems = []
let _cmdPaletteUserMatches = []
let _cmdPaletteUserSearchSeq = 0
let _cmdPaletteSearchTimer = null
let _cmdPalettePrevFocus = null
let _cmdPaletteDelegated = false

const CMD_PALETTE_DATA_TABS = [
    { id: 'progress', title: 'Data: Progress', subtitle: 'Tool progress workspaces', icon: 'bar-chart-2' },
    { id: 'notes', title: 'Data: Lesson Notes', subtitle: 'Active & trashed teacher notes', icon: 'book-open' },
    { id: 'schedule', title: 'Data: Schedules', subtitle: 'Master schedule events', icon: 'calendar' },
    { id: 'classes', title: 'Data: Tracker', subtitle: 'Admin tasks & unit planning', icon: 'clipboard-check' },
    { id: 'tasks', title: 'Data: Tasks', subtitle: 'Teacher to-do items', icon: 'check-square' },
    { id: 'myclass', title: 'Data: My Class', subtitle: 'Student rosters & logs', icon: 'graduation-cap' },
    { id: 'studio', title: 'Data: Studio & Makers', subtitle: 'Sheets, makers, parser & VTT', icon: 'layers' }
]

function buildCommandPaletteStaticItems() {
    const views = ADMIN_VIEWS.map(v => ({
        id: `view:${v.id}`,
        group: 'Views',
        title: v.title,
        subtitle: v.subtitle,
        icon: v.icon,
        shortcut: v.key,
        searchText: `${v.title} ${v.subtitle} ${v.id} ${v.group}`.toLowerCase(),
        run: () => setView(v.id)
    }))

    const tabs = CMD_PALETTE_DATA_TABS.map(t => ({
        id: `datatab:${t.id}`,
        group: 'Data Tabs',
        title: t.title,
        subtitle: t.subtitle,
        icon: t.icon,
        shortcut: '',
        searchText: `${t.title} ${t.subtitle} ${t.id}`.toLowerCase(),
        run: () => {
            setDataTab(t.id, { load: false })
            setView('data-details')
        }
    }))

    const actions = [
        {
            id: 'act:refresh',
            group: 'Quick Actions',
            title: 'Refresh All Data',
            subtitle: 'Reload dashboard summary and current view',
            icon: 'refresh-cw',
            shortcut: 'R',
            searchText: 'refresh reload fetch sync data',
            run: () => fetchData()
        },
        {
            id: 'act:export-json',
            group: 'Quick Actions',
            title: 'Export Dashboard JSON',
            subtitle: 'Download loaded dashboard snapshot',
            icon: 'download',
            shortcut: '',
            searchText: 'export download json overview summary',
            run: () => exportDashboardSummary()
        },
        {
            id: 'act:theme',
            group: 'Quick Actions',
            title: 'Toggle Light / Dark Mode',
            subtitle: 'Switch admin appearance mode',
            icon: 'sun-moon',
            shortcut: '',
            searchText: 'theme dark light mode appearance',
            run: () => toggleAdminTheme()
        },
        {
            id: 'act:sidebar',
            group: 'Quick Actions',
            title: 'Toggle Compact Sidebar Rail',
            subtitle: 'Collapse or expand desktop navigation',
            icon: 'panel-left',
            shortcut: '',
            searchText: 'sidebar rail collapse expand compact menu',
            run: () => {
                if (typeof toggleSidebarCollapse === 'function') toggleSidebarCollapse()
            }
        },
        {
            id: 'act:clear-filters',
            group: 'Quick Actions',
            title: 'Clear All Filters',
            subtitle: 'Reset search, tool, and tab filters',
            icon: 'filter-x',
            shortcut: '',
            searchText: 'clear reset filters search',
            run: () => clearFilters()
        },
        {
            id: 'act:sync-storage',
            group: 'Quick Actions',
            title: 'Sync All Cloud Storage',
            subtitle: 'Reconcile storage quotas for every user',
            icon: 'hard-drive',
            shortcut: '',
            searchText: 'sync reconcile storage cloud quota',
            run: () => syncAllStorage()
        },
        {
            id: 'act:sync-logs',
            group: 'Quick Actions',
            title: 'Sync Logs to Supabase',
            subtitle: 'Archive latest activity into admin_logs',
            icon: 'scroll-text',
            shortcut: '',
            searchText: 'sync archive logs supabase audit',
            run: () => syncLogsToSupabase()
        },
        {
            id: 'act:hub',
            group: 'Quick Actions',
            title: 'Back to KlassKit Hub',
            subtitle: 'Return to teacher workspace',
            icon: 'arrow-left',
            shortcut: '',
            searchText: 'hub home back exit',
            run: () => { window.location.href = '../hub.html' }
        },
        {
            id: 'act:legacy',
            group: 'Quick Actions',
            title: 'Open Legacy Admin Backup',
            subtitle: 'Launch original untouched dashboard',
            icon: 'history',
            shortcut: '',
            searchText: 'legacy backup original old admin',
            run: () => { window.location.href = './legacy/index.html' }
        }
    ]

    return [...views, ...actions, ...tabs]
}

function getCommandPaletteMatches(query) {
    const q = String(query || '').trim().toLowerCase()
    const baseItems = buildCommandPaletteStaticItems()
    let matched = q
        ? baseItems.filter(item => item.searchText.includes(q))
        : baseItems.slice(0, 14)

    if (q) {
        const appsSource = activeCatalogGames.length ? activeCatalogGames : allGamesCatalog
        const appMatches = []
        for (let i = 0; i < appsSource.length && appMatches.length < 8; i++) {
            const g = appsSource[i]
            if (!g || !g.id || g.id === 'myspace-home') continue
            const hay = `${g.title || ''} ${g.id} ${g.category || ''}`.toLowerCase()
            if (hay.includes(q)) {
                const meta = getToolMeta(g.id)
                appMatches.push({
                    id: `app:${g.id}`,
                    group: 'Apps',
                    title: g.title || meta.name,
                    subtitle: `${meta.category} · ${g.id}`,
                    icon: g.icon || meta.icon || 'box',
                    shortcut: '',
                    run: () => viewApp(g.id)
                })
            }
        }
        matched = matched.concat(appMatches)

        if (_cmdPaletteUserMatches.length) {
            const userItems = _cmdPaletteUserMatches.map(u => ({
                id: `user:${u.id}`,
                group: 'Users',
                title: u.display_name || String(u.id).slice(0, 8),
                subtitle: u.email || u.id,
                icon: 'user-round',
                shortcut: '',
                run: () => viewUser(u.id)
            }))
            matched = matched.concat(userItems)
        }
    }

    return matched.slice(0, 28)
}

function renderCommandPaletteResults() {
    const listEl = document.getElementById('cmdPaletteResults')
    const inputEl = document.getElementById('cmdPaletteInput')
    if (!listEl) return

    const q = inputEl ? inputEl.value : ''
    _cmdPaletteItems = getCommandPaletteMatches(q)
    if (_cmdPaletteIndex >= _cmdPaletteItems.length) _cmdPaletteIndex = 0
    if (_cmdPaletteIndex < 0) _cmdPaletteIndex = 0

    if (!_cmdPaletteItems.length) {
        listEl.innerHTML = '<div class="py-10 text-center text-xs font-bold text-ink-muted">No matching views, actions, apps, or users.</div>'
        return
    }

    let html = ''
    let lastGroup = ''
    _cmdPaletteItems.forEach((item, idx) => {
        if (item.group !== lastGroup) {
            lastGroup = item.group
            html += `<div class="px-3 pt-3 pb-1 text-[10px] font-black uppercase tracking-widest text-ink-muted">${escapeHtml(lastGroup)}</div>`
        }
        const active = idx === _cmdPaletteIndex
        html += `
            <button type="button" data-cmd-idx="${idx}"
                class="cmd-item w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left transition-colors ${active ? 'is-active' : ''}">
                <div class="flex items-center gap-2.5 min-w-0">
                    <span class="w-7 h-7 rounded-lg bg-surface-muted border border-line-muted flex items-center justify-center flex-shrink-0">
                        <i data-lucide="${escapeHtml(item.icon || 'chevron-right')}" class="w-3.5 h-3.5 text-blue-ink"></i>
                    </span>
                    <div class="min-w-0">
                        <div class="text-xs font-bold text-ink truncate">${escapeHtml(item.title)}</div>
                        <div class="text-[10px] text-ink-muted truncate">${escapeHtml(item.subtitle || '')}</div>
                    </div>
                </div>
                ${item.shortcut ? `<kbd class="px-1.5 py-0.5 rounded-md bg-surface-muted border border-line-muted font-mono text-[10px] text-ink-muted flex-shrink-0">${escapeHtml(item.shortcut)}</kbd>` : ''}
            </button>`
    })

    listEl.innerHTML = html
    createIconsIn(listEl)
    const activeBtn = listEl.querySelector('.cmd-item.is-active')
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
        activeBtn.scrollIntoView({ block: 'nearest' })
    }
}

function updateCommandPaletteActiveHighlight() {
    const listEl = document.getElementById('cmdPaletteResults')
    if (!listEl) return
    listEl.querySelectorAll('.cmd-item').forEach(btn => {
        const idx = Number(btn.getAttribute('data-cmd-idx'))
        btn.classList.toggle('is-active', idx === _cmdPaletteIndex)
    })
    const activeBtn = listEl.querySelector('.cmd-item.is-active')
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
        activeBtn.scrollIntoView({ block: 'nearest' })
    }
}

function executeCommandPaletteItem(index) {
    const item = _cmdPaletteItems[index]
    if (!item || typeof item.run !== 'function') return
    closeCommandPalette()
    item.run()
}

function scheduleCommandPaletteSearch(rawQuery) {
    _cmdPaletteIndex = 0
    const q = String(rawQuery || '').trim()
    clearTimeout(_cmdPaletteSearchTimer)
    if (q.length < 2) {
        _cmdPaletteUserMatches = []
        renderCommandPaletteResults()
        return
    }
    renderCommandPaletteResults()
    const seq = ++_cmdPaletteUserSearchSeq
    _cmdPaletteSearchTimer = setTimeout(async () => {
        if (!_cmdPaletteOpen || typeof callAdminRpc !== 'function') return
        const { data, error } = await callAdminRpc('admin_search_profiles', {
            p_search: q,
            p_selected_ids: [],
            p_limit: 5
        }, { silent: true })
        if (!_cmdPaletteOpen || seq !== _cmdPaletteUserSearchSeq) return
        _cmdPaletteUserMatches = (!error && Array.isArray(data?.matches)) ? data.matches : []
        renderCommandPaletteResults()
    }, 220)
}

function bindCommandPaletteEvents() {
    if (_cmdPaletteDelegated) return
    const listEl = document.getElementById('cmdPaletteResults')
    const inputEl = document.getElementById('cmdPaletteInput')
    if (!listEl || !inputEl) return
    _cmdPaletteDelegated = true

    listEl.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-cmd-idx]')
        if (!btn) return
        executeCommandPaletteItem(Number(btn.getAttribute('data-cmd-idx')))
    })

    listEl.addEventListener('mousemove', (e) => {
        const btn = e.target.closest('button[data-cmd-idx]')
        if (!btn) return
        const idx = Number(btn.getAttribute('data-cmd-idx'))
        if (idx !== _cmdPaletteIndex) {
            _cmdPaletteIndex = idx
            updateCommandPaletteActiveHighlight()
        }
    })

    inputEl.addEventListener('input', (e) => {
        scheduleCommandPaletteSearch(e.target.value)
    })

    inputEl.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault()
            if (_cmdPaletteItems.length) {
                _cmdPaletteIndex = (_cmdPaletteIndex + 1) % _cmdPaletteItems.length
                updateCommandPaletteActiveHighlight()
            }
        } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            if (_cmdPaletteItems.length) {
                _cmdPaletteIndex = (_cmdPaletteIndex - 1 + _cmdPaletteItems.length) % _cmdPaletteItems.length
                updateCommandPaletteActiveHighlight()
            }
        } else if (e.key === 'Enter') {
            e.preventDefault()
            executeCommandPaletteItem(_cmdPaletteIndex)
        } else if (e.key === 'Escape') {
            e.preventDefault()
            closeCommandPalette()
        }
    })
}

function openCommandPalette() {
    const bg = document.getElementById('cmdPaletteBg')
    const inputEl = document.getElementById('cmdPaletteInput')
    if (!bg || !inputEl) return
    bindCommandPaletteEvents()
    if (!_cmdPaletteOpen && document.activeElement instanceof HTMLElement) {
        _cmdPalettePrevFocus = document.activeElement
    }
    _cmdPaletteOpen = true
    _cmdPaletteIndex = 0
    _cmdPaletteUserMatches = []
    inputEl.value = ''
    bg.classList.remove('hidden')
    renderCommandPaletteResults()
    requestAnimationFrame(() => inputEl.focus())
}

function closeCommandPalette() {
    const bg = document.getElementById('cmdPaletteBg')
    if (!_cmdPaletteOpen || !bg) return false
    _cmdPaletteOpen = false
    clearTimeout(_cmdPaletteSearchTimer)
    bg.classList.add('hidden')
    if (_cmdPalettePrevFocus && typeof _cmdPalettePrevFocus.focus === 'function') {
        _cmdPalettePrevFocus.focus()
    }
    _cmdPalettePrevFocus = null
    return true
}

function toggleCommandPalette() {
    if (_cmdPaletteOpen) closeCommandPalette()
    else openCommandPalette()
}
