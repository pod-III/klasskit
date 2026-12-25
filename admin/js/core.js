// KlassKit Admin — State, RPC Helpers & Catalog Initialization

let allProfiles = {} // Incremental cache for display names/emails across views & modals
let allAnnouncements = []
let dashboardSummary = null
let dashboardSummaryContext = null
let allGamesCatalog = []
let catalogLoaded = false
let healthyTablesCount = 0
let totalQueriedTables = 21

let scheduleClassTab = 'admin'
let currentDataTab = 'progress'
let userRoleFilter = 'all'
let notesStatusFilter = 'all'
let tasksStatusFilter = 'all'
let studioTypeFilter = 'all'
let auditSourceFilter = 'all'
let logsViewMode = 'saved' // 'saved' (public.admin_logs) | 'live' (admin_list_audit_events)
let logsLevelFilter = 'all'
let cloudQuotaFilter = 'all'
let annStatusFilter = 'all'
let lastViewModalCopyText = ''
let charts = {}
let chartDaysWindow = 14
let topToolsMode = 'week' // 'week' | 'all'
let toolsChartMetric = 'saves' // 'saves' | 'users'
let autoRefreshSeconds = 0
let autoRefreshTimer = null
let lastLoadedUsersItems = []
let lastLoadedCloudItems = []
let lastLoadedLogsItems = []
let pendingDelete = null
let currentView = 'dashboard'

let reqSeq = {
    dashboard: 0,
    users: 0,
    cloud: 0,
    data: 0,
    logs: 0,
    announcements: 0,
    exclusions: 0
}

let sortConfig = {
    users: { col: 'active', dir: 'desc' },
    progress: { col: 'updated_at', dir: 'desc' },
    notes: { col: 'updated_at', dir: 'desc' },
    cloud: { col: 'usage', dir: 'desc' },
    schedule: { col: 'date', dir: 'desc' },
    classes: { col: 'class_name', dir: 'asc' },
    classesUnits: { col: 'class_name', dir: 'asc' },
    tasks: { col: 'created_at', dir: 'desc' },
    myclass: { col: 'updated_at', dir: 'desc' },
    studio: { col: 'updated_at', dir: 'desc' }
}

let pagination = {
    users: 1,
    progress: 1,
    notes: 1,
    cloud: 1,
    logs: 1,
    schedule: 1,
    classes: 1,
    classesUnits: 1,
    tasks: 1,
    myclass: 1,
    studio: 1,
    lastFilteredCounts: {}
}
const PAGE_SIZE = 25
const LOGS_PAGE_SIZE = 50
const DEFAULT_STORAGE_QUOTA = 2621440 // 2.5 MB standard tier default
const PRO_STORAGE_QUOTA = 26214400 // 25 MB pro/admin tier default
const ADMIN_VIEWS = [
    { id: 'dashboard', title: 'Dashboard', subtitle: 'Live telemetry & overview', group: 'Overview', icon: 'layout-dashboard', key: '1' },
    { id: 'users', title: 'User Management', subtitle: 'Accounts, roles & quotas', group: 'People & Apps', icon: 'users', key: '2' },
    { id: 'profile', title: 'User Profile', subtitle: 'Deep-dive account inspector', group: 'People & Apps', icon: 'user-round', key: '3' },
    { id: 'app', title: 'App Inspector', subtitle: 'Catalog adoption & app telemetry', group: 'People & Apps', icon: 'blocks', key: '4' },
    { id: 'data-details', title: 'Data Details', subtitle: '7-tab live record browser', group: 'Data & Ops', icon: 'database', key: '5' },
    { id: 'cloud', title: 'Cloud Storage', subtitle: 'Media nodes & quota sync', group: 'Data & Ops', icon: 'hard-drive', key: '6' },
    { id: 'logs', title: 'System Logs', subtitle: 'Archived audit & live stream', group: 'Data & Ops', icon: 'scroll-text', key: '7' },
    { id: 'announcements', title: 'Announcements', subtitle: 'Hub banners & broadcasts', group: 'Engage & System', icon: 'megaphone', key: '8' },
    { id: 'reviews', title: 'User Reviews', subtitle: 'Ratings & teacher feedback', group: 'Engage & System', icon: 'star', key: '0' },
    { id: 'settings', title: 'Settings', subtitle: 'Preferences, filters & diagnostics', group: 'Engage & System', icon: 'settings', key: '9' }
]
const ADMIN_VIEW_MAP = Object.fromEntries(ADMIN_VIEWS.map(v => [v.id, v]))
const VALID_ADMIN_VIEWS = new Set(ADMIN_VIEWS.map(v => v.id))
const VIEW_KEYS_MAP = Object.fromEntries(ADMIN_VIEWS.map(v => [v.key, v.id]))
const SIDEBAR_COLLAPSE_KEY = 'kk_admin_sidebar_collapsed'
const _textEncoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null

let catalogById = new Map()
let activeCatalogGames = []
let _themeSnapshot = null
let _themeSnapshotDark = null
const TOOL_TAB_MAP = {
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
const HTML_ESCAPE_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const HTML_ESCAPE_RE = /[&<>"']/g

let settingsTimeout = null
let searchTimeout = null
let _missingRpcWarned = false
let _refreshIconEls = null

function escapeHtml(value) {
    if (value == null) return ''
    return String(value).replace(HTML_ESCAPE_RE, ch => HTML_ESCAPE_MAP[ch])
}

function escapeJsAttr(val) {
    const jsEscaped = String(val == null ? '' : val)
        .replace(/\\/g, '\\\\')
        .replace(/'/g, "\\'")
        .replace(/\r/g, '\\r')
        .replace(/\n/g, '\\n')
    return escapeHtml(jsEscaped)
}

function getDefaultStorageQuota(role) {
    return (role === 'pro' || role === 'admin') ? PRO_STORAGE_QUOTA : DEFAULT_STORAGE_QUOTA
}

function formatQuotaMb(bytes) {
    const mb = bytes / (1024 * 1024)
    return Number.isInteger(mb) ? String(mb) : mb.toFixed(1)
}

function formatByteSize(bytes) {
    const n = Number(bytes) || 0
    if (n < 1024) return `${n} B`
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
    return `${(n / (1024 * 1024)).toFixed(2)} MB`
}

function measureTextBytes(text) {
    if (!text) return 0
    return _textEncoder ? _textEncoder.encode(text).length : text.length
}

function localDateKey(input = Date.now()) {
    const d = input instanceof Date ? input : new Date(input)
    if (isNaN(d.getTime())) return ''
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${y}-${m}-${day}`
}

function createIconsIn(root) {
    if (!window.lucide || typeof window.lucide.createIcons !== 'function') return
    if (root) window.lucide.createIcons({ root })
    else window.lucide.createIcons()
}

function renderStorageBar(usedBytes, limitBytes, widthClass = 'w-24') {
    const used = Number(usedBytes) || 0
    const limit = Number(limitBytes) || DEFAULT_STORAGE_QUOTA
    const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0
    const barColor = pct < 60 ? 'bg-green' : (pct < 85 ? 'bg-orange' : 'bg-pink')
    return {
        pct,
        barColor,
        usedMB: (used / (1024 * 1024)).toFixed(1),
        limitMB: formatQuotaMb(limit),
        html: `<div class="h-1.5 ${widthClass} bg-surface-muted rounded-full overflow-hidden border border-line-muted"><div class="h-full ${barColor} rounded-full transition-all duration-500" style="width:${pct}%"></div></div>`
    }
}

function updateNavBadges() {
    const excludedCount = getValidExcludedUserIds().length
    const settingsDot = document.getElementById('nav-badge-settings-dot')
    if (settingsDot) settingsDot.classList.toggle('hidden', excludedCount === 0)

    const usersBadge = document.getElementById('nav-badge-users')
    if (usersBadge && dashboardSummary?.community?.total_users != null) {
        const count = Number(dashboardSummary.community.total_users) || 0
        usersBadge.textContent = count > 0 ? String(count) : ''
        usersBadge.classList.toggle('hidden', count === 0)
    }

    const annBadge = document.getElementById('nav-badge-announcements')
    if (annBadge && Array.isArray(allAnnouncements) && allAnnouncements.length > 0) {
        const liveCount = allAnnouncements.filter(a => a.is_active).length
        annBadge.textContent = liveCount > 0 ? String(liveCount) : ''
        annBadge.classList.toggle('hidden', liveCount === 0)
    }

    const appsBadge = document.getElementById('nav-badge-app')
    if (appsBadge && activeCatalogGames.length > 0) {
        appsBadge.textContent = String(activeCatalogGames.length)
        appsBadge.classList.remove('hidden')
    }
}

function readStoredAdminSettings() {
    try {
        const saved = localStorage.getItem('kk_admin_settings')
        return saved ? JSON.parse(saved) : {}
    } catch (e) {
        console.error('[Admin] Failed to parse saved settings:', e)
        return {}
    }
}

function updateStoredAdminSettings(patch = {}) {
    const prev = readStoredAdminSettings()
    const next = {
        defaultChartDays: chartDaysWindow || prev.defaultChartDays || 14,
        autoRefreshSeconds: autoRefreshSeconds ?? prev.autoRefreshSeconds ?? 0,
        excluded_ids: prev.excluded_ids || '',
        ...patch
    }
    localStorage.setItem('kk_admin_settings', JSON.stringify(next))
    return next
}

function downloadBlobFile(filename, content, mimeType = 'application/octet-stream') {
    let url
    let link
    try {
        url = URL.createObjectURL(new Blob([content], { type: mimeType }))
        link = document.createElement('a')
        link.href = url
        link.download = filename
        document.body.appendChild(link)
        link.click()
        return true
    } finally {
        if (link) link.remove()
        if (url) setTimeout(() => URL.revokeObjectURL(url), 1000)
    }
}

function exportJsonFile(filename, payload, errorMsg = 'Failed to export JSON') {
    try {
        downloadBlobFile(filename, JSON.stringify(payload, null, 2), 'application/json')
        return true
    } catch (error) {
        console.error('[Admin] JSON export failed:', error)
        showToast(errorMsg, 'error')
        return false
    }
}

function colorWithAlpha(color, alpha = 0.14) {
    const raw = String(color || '').trim()
    const rgbMatch = raw.match(/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i)
    if (rgbMatch) return `rgba(${rgbMatch[1]}, ${rgbMatch[2]}, ${rgbMatch[3]}, ${alpha})`
    const hexMatch = raw.match(/^#([0-9a-f]{6})$/i)
    if (hexMatch) {
        const n = parseInt(hexMatch[1], 16)
        return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`
    }
    return `rgb(var(--color-blue-rgb) / ${alpha})`
}

function getRoleMeta(role) {
    const r = String(role || 'user').toLowerCase()
    if (r === 'admin') {
        return {
            key: 'admin',
            label: 'Admin',
            shortBadge: '<span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-pink/15 border border-pink/40 text-[9px] font-black text-pink-ink uppercase tracking-wider whitespace-nowrap">🛡️ Admin</span>',
            avatarCls: 'bg-pink/15 border-2 border-pink/45 text-pink-ink',
            selectCls: 'text-pink-ink border-pink/40',
            chipCls: 'bg-pink/15 text-pink-ink border-pink/40'
        }
    }
    if (r === 'pro') {
        return {
            key: 'pro',
            label: 'Pro',
            shortBadge: '<span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-orange/15 border border-orange/40 text-[9px] font-black text-orange-ink uppercase tracking-wider whitespace-nowrap">⭐ Pro</span>',
            avatarCls: 'bg-orange/15 border-2 border-orange/45 text-orange-ink',
            selectCls: 'text-orange-ink border-orange/40',
            chipCls: 'bg-orange/15 text-orange-ink border-orange/40'
        }
    }
    return {
        key: 'user',
        label: 'User',
        shortBadge: '',
        avatarCls: 'bg-blue/15 border-2 border-blue/40 text-blue-ink',
        selectCls: 'text-ink-muted border-line-muted',
        chipCls: 'bg-surface-muted text-ink-muted border-line-muted'
    }
}

function renderAvatarBadge(name, role = 'user', sizeClass = 'w-8 h-8 text-sm') {
    const initial = String(name || '?').trim()[0]?.toUpperCase() || '?'
    const meta = getRoleMeta(role)
    return `<div class="${sizeClass} rounded-xl flex items-center justify-center font-heading flex-shrink-0 ${meta.avatarCls}">${escapeHtml(initial)}</div>`
}

function renderSkeletonRows(colspan, count = 5, cellClass = 'px-4 py-3') {
    const cols = Math.max(1, Number(colspan) || 4)
    return Array.from({ length: count }, (_, idx) => {
        const w = idx % 2 === 0 ? 'w-3/4' : 'w-1/2'
        return `<tr aria-hidden="true">${Array.from({ length: cols }, (_, c) =>
            `<td class="${cellClass}"><div class="kk-skeleton h-3.5 rounded-lg ${c === 0 ? 'w-4/5' : (c === cols - 1 ? 'w-12 ml-auto' : w)}"></div></td>`
        ).join('')}</tr>`
    }).join('')
}

function renderEmptyRow(colspan, { icon = 'inbox', title = 'No records found', subtitle = '', actionHtml = '', cellClass = 'px-4 py-12' } = {}) {
    return `<tr><td colspan="${colspan}" class="${cellClass} text-center">
        <div class="flex flex-col items-center gap-2 max-w-sm mx-auto">
            <div class="w-10 h-10 rounded-xl bg-surface-muted border-2 border-line-muted flex items-center justify-center text-ink-muted">
                <i data-lucide="${escapeHtml(icon)}" class="w-5 h-5"></i>
            </div>
            <div class="font-heading text-sm text-ink">${escapeHtml(title)}</div>
            ${subtitle ? `<p class="text-xs text-ink-muted leading-relaxed">${escapeHtml(subtitle)}</p>` : ''}
            ${actionHtml ? `<div class="pt-1 flex items-center justify-center gap-2 flex-wrap">${actionHtml}</div>` : ''}
        </div>
    </td></tr>`
}

function renderEmptyCard({ icon = 'inbox', title = 'Nothing selected', subtitle = '', actionHtml = '' } = {}) {
    return `<div class="py-10 px-4 text-center flex flex-col items-center gap-2 max-w-sm mx-auto">
        <div class="w-11 h-11 rounded-2xl bg-surface-muted border-2 border-line-muted flex items-center justify-center text-ink-muted">
            <i data-lucide="${escapeHtml(icon)}" class="w-5 h-5"></i>
        </div>
        <div class="font-heading text-sm text-ink">${escapeHtml(title)}</div>
        ${subtitle ? `<p class="text-xs text-ink-muted leading-relaxed">${escapeHtml(subtitle)}</p>` : ''}
        ${actionHtml ? `<div class="pt-1 flex items-center justify-center gap-2 flex-wrap">${actionHtml}</div>` : ''}
    </div>`
}

async function withButtonBusy(btn, iconSelector, fn, spinClass = 'animate-spin') {
    const icon = iconSelector ? (typeof iconSelector === 'string' ? document.querySelector(iconSelector) : iconSelector) : btn?.querySelector('i, svg')
    if (icon) icon.classList.add(spinClass)
    if (btn) btn.disabled = true
    try {
        return await fn()
    } finally {
        if (icon) icon.classList.remove(spinClass)
        if (btn) btn.disabled = false
    }
}

function renderErrorRow(colspan, message, retryExpr = '', cellClass = 'px-4 py-12') {
    const retryBtn = retryExpr
        ? `<button type="button" onclick="${escapeHtml(retryExpr)}" class="neo-btn !px-3 !py-1.5 bg-surface-muted text-ink text-xs"><i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i> Retry</button>`
        : ''
    return `<tr><td colspan="${colspan}" class="${cellClass} text-center">
        <div class="flex flex-col items-center gap-2.5 max-w-sm mx-auto">
            <div class="w-10 h-10 rounded-xl bg-pink/15 border-2 border-pink/40 flex items-center justify-center text-pink-ink">
                <i data-lucide="alert-circle" class="w-5 h-5"></i>
            </div>
            <div class="text-pink-ink font-heading text-sm">${escapeHtml(message)}</div>
            ${retryBtn}
        </div>
    </td></tr>`
}

function resolveToolFilterOption(toolId) {
    const toolFilter = document.getElementById('toolFilter')
    if (!toolFilter || !toolId) return resolveCanonicalToolId(toolId)
    const canonical = resolveCanonicalToolId(toolId)
    const opts = Array.from(toolFilter.options)
    const match = opts.find(o => o.value === toolId) || opts.find(o => o.value && resolveCanonicalToolId(o.value) === canonical)
    if (match) {
        toolFilter.value = match.value
    } else {
        const opt = document.createElement('option')
        opt.value = canonical
        opt.textContent = `${getToolMeta(canonical).name} (${canonical})`
        toolFilter.appendChild(opt)
        toolFilter.value = canonical
    }
    return canonical
}

const adminRpcCapabilities = {
    dashboardTz: true,
    auditSourceFilter: true,
    userDetailTz: true,
    adminLogs: true,
    adminSettings: true
}
const adminSettingsSyncState = {
    status: 'local', // 'local' | 'syncing' | 'synced' | 'setup' | 'error'
    lastSyncedAt: null,
    needsSetup: false,
    error: null
}
let _settingsPushTimeout = null
let _applyingCloudSettings = false
let _lastRenderedSummaryRef = null
let _chartsThemeDirty = false
let _catalogLoadPromise = null

// ── CANONICAL TOOL KEY MAPPING ──
const RAW_TOOL_TO_CATALOG_ID = {
    // Games
    'magic_cups': 'findball',
    'findball': 'findball',
    'connect_n': 'tictactoe',
    'tictactoe': 'tictactoe',
    'spell_word': 'spellit',
    'spellit': 'spellit',
    'secret_code': 'secret-code',
    'secret-code': 'secret-code',
    'stop_the_bus': 'stopthebus',
    'stopthebus': 'stopthebus',
    'card-match': 'cardmatch',
    'card-match-text-definition': 'cardmatch',
    'card-match-text-text': 'cardmatch',
    'card-match-text-img': 'cardmatch',
    'card-match-img-img': 'cardmatch',
    'cardmatch': 'cardmatch',
    'card-memory': 'cardmemory',
    'cardmemory': 'cardmemory',
    'undercover': 'undercover',
    'quiz_maker': 'quiz',
    'quiz_maker_v2': 'quiz',
    'quiz_maker_v3': 'quiz',
    'quiz': 'quiz',
    'hangman': 'hangman',
    'word-animator': 'wordanimator',
    'wordanimator': 'wordanimator',
    'sentence_unscrambler': 'sentence-unscrambler',
    'sentence-unscrambler': 'sentence-unscrambler',
    'guess_who': 'guesswho',
    'guesswho': 'guesswho',
    'crossword': 'crossword',
    'word_sort': 'word-sort',
    'word-sort': 'word-sort',
    'unscramble': 'unscramble',
    'this_or_that': 'this-or-that',
    'this-or-that': 'this-or-that',
    'quiz_block': 'quizblock',
    'quizblock': 'quizblock',
    'freeze_dance': 'freezedance',
    'freezedance': 'freezedance',
    'role_speak': 'role-and-speak',
    'role-and-speak': 'role-and-speak',
    'story_dice': 'storydice',
    'storydice': 'storydice',
    'memory_block': 'simon-memory',
    'simon-memory': 'simon-memory',
    'fill_it': 'fillit',
    'fillit': 'fillit',
    'story_ordering': 'story-ordering',
    'story-ordering': 'story-ordering',
    'connect_four': 'connect-four',
    'connect-four': 'connect-four',
    'emoji_game': 'guessemoji',
    'guessemoji': 'guessemoji',
    'flashcard_displayer_library_v2': 'fc-play',
    'flashcard_displayer_session': 'fc-play',
    'fc-play': 'fc-play',
    'fix_em': 'fixem',
    'fixem': 'fixem',
    'word_flashcard': 'word-flashcard',
    'word-flashcard': 'word-flashcard',
    'hot_seat': 'hotseat',
    'hotseat': 'hotseat',
    'word_rush': 'word-rush',
    'word-rush': 'word-rush',
    'word_search': 'wordsearch',
    'wordsearch': 'wordsearch',
    'reveal_picture': 'reveal-picture-game',
    'reveal-picture-game': 'reveal-picture-game',
    'mystery_tiles': 'mystery-tiles',
    'mystery-tiles': 'mystery-tiles',
    'paper_grass': 'paper-grass',
    'paper-grass': 'paper-grass',
    'dnd-hub': 'dnd-hub',
    'tools_dnd': 'dnd-hub',
    'vtt_maps': 'dnd-hub',
    'vtt_campaigns': 'dnd-hub',

    // Tools
    'spreadsheet': 'spreadsheet',
    'spreadsheets': 'spreadsheet',
    'tracer_settings': 'tracer-whiteboard',
    'tracer-whiteboard': 'tracer-whiteboard',
    'act_lesson_plan': 'actbank',
    'act_custom_workspace': 'actbank',
    'act_bank_v2': 'actbank',
    'actbank': 'actbank',
    'bingo_presets_data': 'bingomaker',
    'bingomaker': 'bingomaker',
    'card_maker_state': 'card-maker',
    'card_maker_sets': 'card-maker',
    'tools_cardmaker': 'card-maker',
    'card-maker': 'card-maker',
    'domino-maker': 'domino-maker',
    'domino-maker-workspace': 'domino-maker',
    'class_tally': 'classtally',
    'class_tally_sets': 'classtally',
    'classtally': 'classtally',
    'clock_data': 'clockcalendar',
    'clockcalendar': 'clockcalendar',
    'myspace_clock': 'clockcalendar',
    'down_time_screen_data': 'downtimescreen',
    'downtimescreen': 'downtimescreen',
    'media-player': 'media-player',
    'puzzle-maker': 'puzzle-maker',
    'tools_puzzlemaker': 'puzzle-maker',
    'lesson-note': 'lessonnotes',
    'lessonnotes': 'lessonnotes',
    'notes': 'lessonnotes',
    'poster_studio_data': 'poster-studio',
    'poster-studio': 'poster-studio',
    'scorecounter_data': 'scoreboard',
    'scoreboard': 'scoreboard',
    'word_scrambler_data': 'scrambler',
    'scrambler': 'scrambler',
    'presentation_data': 'presentations',
    'presentations': 'presentations',
    'dictionary_data': 'smart-dictionary',
    'smart-dictionary': 'smart-dictionary',
    'speedy_slides_data': 'speedyslides',
    'speedyslides': 'speedyslides',
    'elimgrid_library_v2': 'spinwheel',
    'elimgrid_session_state': 'spinwheel',
    'weighted_odds_library_v2': 'spinwheel',
    'weighted_odds_session_state': 'spinwheel',
    'multispin_library_v2': 'spinwheel',
    'multispin_session_state': 'spinwheel',
    'class_spinner_library_v2': 'spinwheel',
    'class_spinner_session_state': 'spinwheel',
    'cardpicker_library_v2': 'spinwheel',
    'multispin_wheel_data': 'spinwheel',
    'card_picker_data': 'spinwheel',
    'weighted_odds_data': 'spinwheel',
    'elimination_grid_data': 'spinwheel',
    'elimination_picker_data': 'spinwheel',
    'pencil_spinner_data': 'spinwheel',
    'class_spinner_data': 'spinwheel',
    'spin_odds_data': 'spinwheel',
    'spinwheel': 'spinwheel',
    'task_assigner_presets': 'taskassigner',
    'taskassigner': 'taskassigner',
    'team_picker_data': 'teampicker',
    'teampicker': 'teampicker',
    'whiteboard_canvas_data': 'whiteboard',
    'whiteboard_settings': 'whiteboard',
    'whiteboard': 'whiteboard',
    'randomizer_words_data': 'wordlist',
    'wordlist': 'wordlist',
    'worksheet-maker': 'worksheet-maker',
    'tools_worksheetmaker': 'worksheet-maker',
    'youtube-library': 'youtube',
    'youtube-categories': 'youtube',
    'youtube-playlists': 'youtube',
    'youtube': 'youtube',
    'word-snake': 'word-snake',
    'info-gap': 'info-gap',
    'running-dictation': 'running-dictation',
    'interview-maker': 'interview-maker',
    'path-board': 'path-board',
    'chutes-ladders': 'chutes-ladders',
    'tracing-maker': 'tracing-maker',
    'dice-maker': 'dice-maker',
    'maze-maker': 'maze-maker',
    'labyrinth-quest': 'labyrinth-quest',
    'klasskit_note_maker_v1': 'note-maker',
    'note-maker': 'note-maker',
    'kk_tenses_state_v2': 'tenses-101',
    'tenses-101': 'tenses-101',
    'kk_library_reader_v1': 'library',
    'kk_library_editor_v1': 'library',
    'library': 'library',
    'obsFormV3': 'obs',
    'obs': 'obs',
    'kk_lesson_planner_saved_v1': 'lesson-planner',
    'kk_lesson_planner_draft_v1': 'lesson-planner',
    'lesson_planner': 'lesson-planner',
    'lesson-planner': 'lesson-planner',
    'klasskit_roar_snore_v3': 'roar-snore',
    'roar-snore': 'roar-snore',

    // Workshop
    'workshop_analyzer': 'text-workshop',
    'workshop_formatter': 'text-workshop',
    'workshop_case': 'text-workshop',
    'text-workshop': 'text-workshop',
    'workshop_splitter': 'image-workshop',
    'workshop_editor': 'image-workshop',
    'image-workshop': 'image-workshop',
    'pu-helper': 'pu-helper',
    'report-helper-state': 'report-helper',
    'report-helper-archive': 'report-helper',
    'report-helper': 'report-helper',
    'workshop_lessonparser': 'lesson-parser',
    'lesson-parser': 'lesson-parser',
    'pdf-studio': 'pdf-studio',

    // My Space
    'myspace-home': 'myspace-home',
    'tasks': 'tasks',
    'myspace_tasks': 'tasks',
    'klasskit_tasks': 'tasks',
    'schedule': 'schedule',
    'myspace_events': 'schedule',
    'schedule_events': 'schedule',
    'my-class': 'my-class',
    'myspace_my_class': 'my-class',
    'admin-tracker': 'admin-tracker',
    'myspace_class_admin': 'admin-tracker',
    'myspace_class_units': 'admin-tracker',
    'schedule_class_admin': 'admin-tracker',
    'schedule_class_units': 'admin-tracker',
    'admin_tracker_data': 'admin-tracker',

    // WIP
    'poster_data': 'poster-studio',
    'poster': 'poster'
}

// ── THEME CONTROLS & CACHED DYNAMIC TOKENS ──
function getLocalTzOffsetMin() {
    return new Date().getTimezoneOffset()
}

function invalidateThemeCache() {
    _themeSnapshot = null
    _themeSnapshotDark = null
}

function getThemeCssVar(name, fallback = '') {
    try {
        const val = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
        return val || fallback
    } catch (_) {
        return fallback
    }
}

function getThemeRgbString(rgbVarName, fallback = '30 167 253') {
    const raw = getThemeCssVar(rgbVarName, fallback).replace(/,/g, ' ').trim()
    return raw || fallback
}

function rgbTripletToColor(triplet, alpha = null) {
    const parts = String(triplet || '').trim().split(/\s+/).filter(Boolean)
    if (parts.length < 3) {
        const fallback = '38 70 143'.split(' ')
        const [fr, fg, fb] = fallback
        return alpha == null ? `rgb(${fr}, ${fg}, ${fb})` : `rgba(${fr}, ${fg}, ${fb}, ${alpha})`
    }
    const [r, g, b] = parts
    return alpha == null ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function mixRgbTriplets(a, b) {
    const pa = String(a || '').trim().split(/\s+/).map(Number)
    const pb = String(b || '').trim().split(/\s+/).map(Number)
    if (pa.length < 3 || pb.length < 3 || pa.some(Number.isNaN) || pb.some(Number.isNaN)) return a || '30 167 253'
    return `${Math.round((pa[0] + pb[0]) / 2)} ${Math.round((pa[1] + pb[1]) / 2)} ${Math.round((pa[2] + pb[2]) / 2)}`
}

function getThemeSnapshot() {
    const isDark = document.documentElement.classList.contains('dark')
    if (_themeSnapshot && _themeSnapshotDark === isDark) return _themeSnapshot

    const blueRgb = getThemeRgbString('--color-blue-rgb', '30 167 253')
    const orangeRgb = getThemeRgbString('--color-orange-rgb', '255 126 51')
    const pinkRgb = getThemeRgbString('--color-pink-rgb', '255 71 133')
    const greenRgb = getThemeRgbString('--color-green-rgb', '0 208 99')
    const worldRgb = mixRgbTriplets(blueRgb, greenRgb)
    const textPrimary = getThemeCssVar('--text-primary', 'currentColor')
    const textSecondary = getThemeCssVar('--text-secondary', 'currentColor')
    const surfaceCard = getThemeCssVar('--surface-card', 'transparent')
    const borderPrimary = getThemeCssVar('--border-primary', textPrimary)
    const borderSecondaryRgb = getThemeRgbString('--border-secondary-rgb', isDark ? '51 65 85' : '226 232 240')

    _themeSnapshotDark = isDark
    _themeSnapshot = {
        isDark,
        blueRgb,
        orangeRgb,
        greenRgb,
        pinkRgb,
        worldRgb,
        blue: rgbTripletToColor(blueRgb),
        orange: rgbTripletToColor(orangeRgb),
        green: rgbTripletToColor(greenRgb),
        pink: rgbTripletToColor(pinkRgb),
        world: rgbTripletToColor(worldRgb),
        textPrimary,
        textSecondary,
        surfaceCard,
        borderPrimary,
        borderSecondaryRgb,
        categories: {
            'My Space':   { color: rgbTripletToColor(orangeRgb), rgb: orangeRgb, icon: 'layout-dashboard' },
            'Tools':      { color: rgbTripletToColor(blueRgb),   rgb: blueRgb,   icon: 'wrench' },
            'Workshop':   { color: rgbTripletToColor(pinkRgb),   rgb: pinkRgb,   icon: 'sparkles' },
            'Games':      { color: rgbTripletToColor(greenRgb),  rgb: greenRgb,  icon: 'gamepad-2' },
            'Printables': { color: rgbTripletToColor(orangeRgb), rgb: orangeRgb, icon: 'printer' },
            'Worlds':     { color: rgbTripletToColor(worldRgb),  rgb: worldRgb,  icon: 'compass' }
        }
    }
    return _themeSnapshot
}

function getThemeCategoryPalette() {
    return getThemeSnapshot().categories
}

function syncAdminThemeUI() {
    const isDark = document.documentElement.classList.contains('dark')
    const btn = document.getElementById('theme-toggle')
    if (btn) btn.setAttribute('aria-pressed', String(isDark))

    const lightBtn = document.getElementById('setting-theme-light')
    const darkBtn = document.getElementById('setting-theme-dark')
    if (lightBtn) lightBtn.classList.toggle('active', !isDark)
    if (darkBtn) darkBtn.classList.toggle('active', isDark)
}

function isMissingRpcOrTableError(error) {
    if (!error) return false
    const code = error.code || ''
    const msg = String(error.message || '')
    return code === '42883' || code === 'PGRST202' || code === '42P01'
        || msg.includes('Could not find the function')
        || msg.includes('does not exist')
}

function setAdminTheme(mode, { skipCloud = false } = {}) {
    const isDark = mode === 'dark'
    if (window.KlassKitTheme && typeof window.KlassKitTheme.setDark === 'function') {
        window.KlassKitTheme.setDark(isDark)
    } else {
        document.documentElement.classList.toggle('dark', isDark)
        localStorage.setItem('theme_hub', JSON.stringify(isDark ? 'dark' : 'light'))
    }
    invalidateThemeCache()
    syncAdminThemeUI()
    if (typeof refreshAdminChartsTheme === 'function') refreshAdminChartsTheme()
    if (!skipCloud && !_applyingCloudSettings && typeof scheduleAdminSettingsCloudPush === 'function') {
        scheduleAdminSettingsCloudPush()
    }
}

function toggleAdminTheme() {
    const isDark = !document.documentElement.classList.contains('dark')
    setAdminTheme(isDark ? 'dark' : 'light')
}

window.addEventListener('klasskit:theme-change', () => {
    invalidateThemeCache()
    syncAdminThemeUI()
    if (typeof refreshAdminChartsTheme === 'function') refreshAdminChartsTheme()
    if (dashboardSummary && currentView === 'dashboard' && typeof updateStats === 'function') {
        updateStats({ force: true })
    }
})

window.addEventListener('storage', (e) => {
    if (e.key === 'theme_hub' || e.key === 'klasskit_colorTheme') {
        if (window.KlassKitTheme && typeof window.KlassKitTheme.applyMode === 'function') {
            window.KlassKitTheme.applyMode()
            if (typeof window.KlassKitTheme.applyColorTheme === 'function') {
                window.KlassKitTheme.applyColorTheme()
            }
        } else {
            try {
                const t = JSON.parse(localStorage.getItem('theme_hub'))
                document.documentElement.classList.toggle('dark', t === 'dark')
            } catch (_) {}
        }
        invalidateThemeCache()
        syncAdminThemeUI()
        if (typeof refreshAdminChartsTheme === 'function') refreshAdminChartsTheme()
    }
})

// ── AUTO REFRESH & URL HASH ROUTING ──
function setAutoRefresh(seconds) {
    const valid = [0, 30, 60].includes(Number(seconds)) ? Number(seconds) : 0
    autoRefreshSeconds = valid
    if (autoRefreshTimer) {
        clearInterval(autoRefreshTimer)
        autoRefreshTimer = null
    }
    if (valid > 0) {
        autoRefreshTimer = setInterval(() => {
            if (!document.hidden) fetchData({ silent: true })
        }, valid * 1000)
    }
    syncAutoRefreshUI()
}

window.addEventListener('beforeunload', () => {
    if (autoRefreshTimer) {
        clearInterval(autoRefreshTimer)
        autoRefreshTimer = null
    }
})

function syncAutoRefreshUI() {
    ;[0, 30, 60].forEach(sec => {
        const settingBtn = document.getElementById(`setting-autorefresh-${sec}`)
        if (settingBtn) settingBtn.classList.toggle('active', sec === autoRefreshSeconds)
    })
    const headerSelect = document.getElementById('autoRefreshSelect')
    if (headerSelect && Number(headerSelect.value) !== autoRefreshSeconds) {
        headerSelect.value = String(autoRefreshSeconds)
    }
}

function syncHashForView(view) {
    try {
        let nextHash = `#${view}`
        if (view === 'profile' && selectedProfileId) {
            nextHash = `#profile/${encodeURIComponent(selectedProfileId)}`
        } else if (view === 'app' && typeof selectedAppId !== 'undefined' && selectedAppId) {
            nextHash = `#app/${encodeURIComponent(selectedAppId)}`
        }
        if (window.location.hash !== nextHash) {
            history.replaceState(null, '', nextHash)
        }
    } catch (_) {}
}

function getInitialRouteFromHash() {
    const raw = String(window.location.hash || '').replace(/^#/, '').trim()
    if (!raw) return { view: 'dashboard', profileId: null, appId: null }
    if (raw.startsWith('profile/')) {
        const pid = decodeURIComponent(raw.slice('profile/'.length))
        return { view: 'profile', profileId: pid || null, appId: null }
    }
    if (raw.startsWith('app/')) {
        const aid = decodeURIComponent(raw.slice('app/'.length))
        return { view: 'app', profileId: null, appId: aid || null }
    }
    return { view: VALID_ADMIN_VIEWS.has(raw) ? raw : 'dashboard', profileId: null, appId: null }
}

// ── INIT ──
async function init() {
    loadGamesCatalog()
    const { user, profile } = await requireAdmin()
    const name = profile.display_name || user.email?.split('@')[0] || 'Admin'
    document.getElementById('adminName').textContent = name
    document.getElementById('adminAvatar').textContent = name[0].toUpperCase()
    const overlay = document.getElementById('loadingOverlay')
    if (overlay) {
        overlay.style.opacity = '0'
        setTimeout(() => overlay.remove(), 400)
    }
    syncAdminThemeUI()
    if (typeof applySidebarCollapseState === 'function') applySidebarCollapseState()
    createIconsIn()
    loadSettings({ fetchExclusions: false })
    if (typeof syncAdminSettingsFromCloud === 'function') {
        await syncAdminSettingsFromCloud({ silent: true })
    }
    const initialRoute = getInitialRouteFromHash()
    if (initialRoute.view !== 'dashboard' && typeof setView === 'function') {
        if (initialRoute.view === 'profile' && initialRoute.profileId && typeof viewUser === 'function') {
            await loadDashboardSummary()
            await viewUser(initialRoute.profileId)
            return
        }
        if (initialRoute.view === 'app' && initialRoute.appId && typeof viewApp === 'function') {
            await loadDashboardSummary()
            await viewApp(initialRoute.appId)
            return
        }
        setView(initialRoute.view, { skipHash: true })
    }
    await fetchData()
}

// Register Service Worker
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('../sw.js')
            .then(reg => console.log('SW Registered!', reg))
            .catch(err => console.log('SW Reg error:', err));
    });
}

function getValidExcludedUserIds() {
    return getExcludedUserIds().filter(id => {
        if (typeof isValidUuid === 'function') return isValidUuid(id)
        return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
    })
}

async function callAdminRpc(fnName, params = {}, { silent = false } = {}) {
    const { data, error } = await db.rpc(fnName, params)
    if (error) {
        if (!silent) console.error(`[AdminRPC] ${fnName} failed:`, error)
        const isMissing = error.code === '42883' || error.code === 'PGRST202' || String(error.message || '').includes('Could not find the function')
        if (!silent && isMissing && !_missingRpcWarned) {
            _missingRpcWarned = true
            showToast('Admin RPC missing — run supabase/sql/phase3_admin_rpcs.sql in SQL Editor', 'error')
        }
        return { data: null, error }
    }
    return { data, error: null }
}

async function callAuditEventsRpc(baseParams, { silent = false } = {}) {
    if (adminRpcCapabilities.auditSourceFilter) {
        const res = await callAdminRpc('admin_list_audit_events', {
            ...baseParams,
            p_source_filter: baseParams.p_source_filter || 'all'
        }, { silent: true })
        if (res.error?.code === 'PGRST202') {
            adminRpcCapabilities.auditSourceFilter = false
            const { p_source_filter: _ignored, ...legacyParams } = baseParams
            return callAdminRpc('admin_list_audit_events', legacyParams, { silent })
        }
        if (res.error && !silent) {
            console.error('[AdminRPC] admin_list_audit_events failed:', res.error)
        }
        return res
    }
    const { p_source_filter: _ignored, ...legacyParams } = baseParams
    return callAdminRpc('admin_list_audit_events', legacyParams, { silent })
}

async function logAdminEvent({
    level = 'audit',
    source = 'admin_action',
    action = 'Admin_Action',
    userId = null,
    toolKey = null,
    label = '',
    metadata = {},
    dedupeKey = null
} = {}) {
    if (!adminRpcCapabilities.adminLogs || typeof db === 'undefined') return null
    const { data, error } = await callAdminRpc('admin_write_log', {
        p_level: level,
        p_source: source,
        p_action: action,
        p_user_id: userId || null,
        p_tool_key: toolKey || null,
        p_label: label || null,
        p_metadata: metadata && typeof metadata === 'object' ? metadata : {},
        p_dedupe_key: dedupeKey || null
    }, { silent: true })
    if (error) {
        if (error.code === 'PGRST202' || error.code === '42P01') {
            adminRpcCapabilities.adminLogs = false
        }
        return null
    }
    return data
}

function loadGamesCatalog() {
    if (catalogLoaded) return Promise.resolve()
    if (_catalogLoadPromise) return _catalogLoadPromise
    _catalogLoadPromise = (async () => {
        try {
            const gamesRes = await fetch('../games.json')
            if (!gamesRes.ok) throw new Error(`HTTP ${gamesRes.status}`)
            const gamesData = await gamesRes.json()
            allGamesCatalog = gamesData.games || []
            const catDisplayNames = {
                'myspace': 'My Space',
                'tool': 'Tools',
                'printable': 'Printables',
                'workshop': 'Workshop',
                'world': 'Worlds',
                'game': 'Games',
                'under-construction': 'Tools'
            }
            const toolCategoryMap = {}
            const toolTitleMap = {}
            const toolIconMap = {}
            const nextMap = new Map()
            const nextActive = []
            allGamesCatalog.forEach(g => {
                if (!g || !g.id) return
                const cat = g.id === 'lessonnotes' ? 'My Space' : (catDisplayNames[g.category] || 'Tools')
                toolCategoryMap[g.id] = cat
                toolTitleMap[g.id] = g.title
                toolIconMap[g.id] = g.icon || 'box'
                nextMap.set(g.id, g)
                if (g.category !== 'under-construction' && g.id !== 'myspace-home') {
                    nextActive.push(g)
                }
            })
            catalogById = nextMap
            activeCatalogGames = nextActive
            window.toolCategoryMap = toolCategoryMap
            window.toolTitleMap = toolTitleMap
            window.toolIconMap = toolIconMap
            catalogLoaded = true
            updateNavBadges()
            if (dashboardSummary && typeof updateStats === 'function' && currentView === 'dashboard') {
                updateStats({ force: true })
            }
        } catch (e) {
            console.warn('[Admin] Failed to load games.json:', e)
            _catalogLoadPromise = null
        }
    })()
    return _catalogLoadPromise
}

async function loadDashboardSummary() {
    const seq = ++reqSeq.dashboard
    const excludedIds = getValidExcludedUserIds()
    const catalogPromise = loadGamesCatalog()

    const timezoneOffset = getLocalTzOffsetMin()
    const baseParams = {
        p_excluded_ids: excludedIds,
        p_days: chartDaysWindow || 14
    }
    let data = null
    let error = null
    let usedTimezone = false

    if (adminRpcCapabilities.dashboardTz) {
        usedTimezone = true
        ;({ data, error } = await callAdminRpc('admin_dashboard_summary', {
            ...baseParams,
            p_tz_offset_min: timezoneOffset
        }, { silent: true }))

        if (error?.code === 'PGRST202') {
            adminRpcCapabilities.dashboardTz = false
            usedTimezone = false
            ;({ data, error } = await callAdminRpc('admin_dashboard_summary', baseParams))
        } else if (error) {
            console.error('[AdminRPC] admin_dashboard_summary failed:', error)
        }
    } else {
        ;({ data, error } = await callAdminRpc('admin_dashboard_summary', baseParams))
    }

    if (seq !== reqSeq.dashboard) return false
    if (error || !data) {
        healthyTablesCount = 0
        await catalogPromise
        updateStats({ force: true })
        return false
    }

    dashboardSummary = data
    dashboardSummaryContext = {
        loaded_at: new Date().toISOString(),
        chart_days: baseParams.p_days,
        excluded_user_ids: excludedIds,
        timezone_offset_minutes: usedTimezone ? timezoneOffset : null
    }
    totalQueriedTables = Number(data.total_tables ?? data.healthy_tables ?? 21)
    healthyTablesCount = Number(data.healthy_tables ?? 21)

    if (Array.isArray(data.top_teachers)) {
        data.top_teachers.forEach(t => {
            if (t.user_id) {
                allProfiles[t.user_id] = {
                    ...(allProfiles[t.user_id] || {}),
                    id: t.user_id,
                    display_name: t.display_name,
                    role: t.role
                }
            }
        })
    }

    await catalogPromise
    updateNavBadges()
    updateStats()
    if (typeof populateToolFilter === 'function') {
        populateToolFilter(data.distinct_tool_keys || [])
    }
    return true
}

function exportDashboardSummary() {
    if (!dashboardSummary || !dashboardSummaryContext) {
        showToast('Dashboard data is not available to export', 'error')
        return
    }
    const exportedAt = new Date()
    const payload = {
        format: 'klasskit_admin_dashboard',
        version: 1,
        exported_at: exportedAt.toISOString(),
        context: dashboardSummaryContext,
        summary: dashboardSummary
    }
    exportJsonFile(
        `klasskit-dashboard-${exportedAt.toISOString().slice(0, 10)}.json`,
        payload,
        'Failed to export dashboard data'
    )
}

async function refreshCurrentView() {
    if (currentView === 'users' && typeof loadUsersView === 'function') {
        await loadUsersView()
    } else if (currentView === 'profile' && selectedProfileId) {
        await viewUser(selectedProfileId)
    } else if (currentView === 'app') {
        if (typeof renderAppCatalogPicker === 'function') renderAppCatalogPicker()
        if (typeof selectedAppId !== 'undefined' && selectedAppId && typeof viewApp === 'function') {
            await viewApp(selectedAppId)
        }
    } else if (currentView === 'data-details' && typeof loadDataDetailsTab === 'function') {
        await loadDataDetailsTab(true)
    } else if (currentView === 'cloud' && typeof renderCloudTable === 'function') {
        await renderCloudTable()
    } else if (currentView === 'logs' && typeof renderLogsTable === 'function') {
        await renderLogsTable()
    } else if (currentView === 'announcements' && typeof loadAnnouncements === 'function') {
        await loadAnnouncements()
    } else if (currentView === 'reviews' && typeof loadUserReviews === 'function') {
        await loadUserReviews()
    } else if (currentView === 'settings' && typeof renderExcludedUserPicker === 'function') {
        await renderExcludedUserPicker()
    }
}

// ── FETCH ──
async function fetchData({ silent = false } = {}) {
    if (!_refreshIconEls) _refreshIconEls = document.querySelectorAll('.refreshIcon')
    _refreshIconEls.forEach(i => i.classList.add('animate-spin'))
    try {
        loadGamesCatalog()
        const ok = await loadDashboardSummary()
        await refreshCurrentView()

        const lastRefreshed = document.getElementById('lastRefreshed')
        if (lastRefreshed) lastRefreshed.textContent = 'Updated ' + new Date().toLocaleTimeString()
        if (ok && !silent) showToast('Data refreshed')
    } finally {
        _refreshIconEls.forEach(i => i.classList.remove('animate-spin'))
    }
}

function exportCsvRows(filename, headers, rows) {
    if (!Array.isArray(rows) || rows.length === 0) {
        showToast('No loaded rows to export', 'error')
        return
    }
    const escapeCell = (val) => {
        const str = val == null ? '' : String(val)
        return /[",\r\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str
    }
    const csvLines = [
        headers.map(escapeCell).join(','),
        ...rows.map(r => r.map(escapeCell).join(','))
    ]
    try {
        downloadBlobFile(filename, csvLines.join('\r\n'), 'text/csv;charset=utf-8;')
        showToast(`Exported ${rows.length} rows to CSV`)
    } catch (err) {
        console.error('[Admin] Failed to export CSV:', err)
        showToast('Failed to export CSV', 'error')
    }
}

function jumpToToolData(toolId) {
    if (!toolId) return
    const canonicalId = resolveToolFilterOption(toolId)
    if (typeof resetPagination === 'function') resetPagination()
    if (typeof setDataTab === 'function') {
        setDataTab(TOOL_TAB_MAP[canonicalId] || 'progress', { load: false })
    }
    if (typeof setView === 'function') setView('data-details')
}

// ── TIMESTAMP & TOOL RESOLUTION HELPERS ──
function parseTimestampMs(raw) {
    if (raw === undefined || raw === null || raw === '') return 0
    if (raw instanceof Date) return isNaN(raw.getTime()) ? 0 : raw.getTime()
    const num = Number(raw)
    if (!isNaN(num) && num > 0) {
        const ms = num < 1e11 ? num * 1000 : num
        return ms
    }
    const parsed = new Date(raw).getTime()
    return isNaN(parsed) ? 0 : parsed
}

function formatRelativeTime(tsMs) {
    if (!tsMs || tsMs <= 0) return '—'
    const diffSec = Math.max(0, Math.floor((Date.now() - tsMs) / 1000))
    if (diffSec < 60) return 'Just now'
    const diffMin = Math.floor(diffSec / 60)
    if (diffMin < 60) return `${diffMin}m ago`
    const diffHr = Math.floor(diffMin / 60)
    if (diffHr < 24) return `${diffHr}h ago`
    const diffDays = Math.floor(diffHr / 24)
    if (diffDays < 7) return `${diffDays}d ago`
    return new Date(tsMs).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function resolveCanonicalToolId(rawKey) {
    if (!rawKey) return 'unknown'
    if (Object.hasOwn(RAW_TOOL_TO_CATALOG_ID, rawKey)) return RAW_TOOL_TO_CATALOG_ID[rawKey]
    const normalized = String(rawKey).toLowerCase().replace(/_/g, '-')
    if (Object.hasOwn(RAW_TOOL_TO_CATALOG_ID, normalized)) return RAW_TOOL_TO_CATALOG_ID[normalized]
    if (catalogById.has(rawKey)) return rawKey
    if (catalogById.has(normalized)) return normalized
    return rawKey
}

// ── TOAST SYSTEM ──
const TOAST_STYLES = {
    success: { border: 'border-green text-green-ink', icon: 'check-circle' },
    error:   { border: 'border-pink text-pink-ink',   icon: 'alert-circle' },
    warning: { border: 'border-orange text-orange-ink', icon: 'alert-triangle' },
    info:    { border: 'border-blue text-blue-ink',   icon: 'info' }
}

function showToast(msg, type = 'success') {
    const container = document.getElementById('toast-container')
    if (!container) return
    const style = TOAST_STYLES[type] || TOAST_STYLES.success
    const toast = document.createElement('div')
    toast.setAttribute('role', 'status')
    toast.className = `neo px-4 py-3 min-w-[240px] max-w-sm flex items-center gap-3 animate-slide-in pointer-events-auto cursor-pointer bg-card border-2 ${style.border}`
    toast.innerHTML = `
        <i data-lucide="${style.icon}" class="w-5 h-5 shrink-0"></i>
        <span class="text-sm font-bold text-ink">${escapeHtml(msg)}</span>
    `
    let dismissed = false
    const dismiss = () => {
        if (dismissed) return
        dismissed = true
        toast.classList.remove('animate-slide-in')
        toast.classList.add('animate-slide-out')
        setTimeout(() => toast.remove(), 320)
    }
    toast.addEventListener('click', dismiss)
    container.appendChild(toast)
    createIconsIn(toast)
    setTimeout(dismiss, 3200)
}

// ── SEARCH DEBOUNCE ──
function debouncedSearch() {
    updateSearchClearBtn()
    clearTimeout(searchTimeout)
    searchTimeout = setTimeout(() => {
        if (typeof resetPagination === 'function') resetPagination()
        applyFilters()
    }, 300)
}

// ── STATS HELPERS ──
function getExcludedUserIds() {
    const settings = readStoredAdminSettings()
    return (settings.excluded_ids || '').split(',').map(id => id.trim()).filter(Boolean)
}

function getToolMeta(toolKey) {
    const canonicalId = resolveCanonicalToolId(toolKey)
    const toolMap = window.toolCategoryMap || {}
    const titleMap = window.toolTitleMap || {}
    const iconMap = window.toolIconMap || {}

    const displayName = titleMap[canonicalId] || canonicalId
        .replace(/_/g, '-')
        .split('-')
        .map(w => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ')

    let cat = toolMap[canonicalId]
    if (!cat) {
        const k = canonicalId.toLowerCase()
        if (k.includes('game') || k.includes('quiz') || k === 'cardmatch' || k === 'cardmemory' || k === 'connect-four' || k === 'dnd-hub') cat = 'Games'
        else if (k.includes('note') || k.includes('schedule') || k.includes('admin') || k === 'my-class' || k === 'tasks') cat = 'My Space'
        else if (k.includes('workshop') || k.includes('parser') || k.includes('helper')) cat = 'Workshop'
        else cat = 'Tools'
    }

    const categories = getThemeCategoryPalette()

    return {
        id: canonicalId,
        name: displayName,
        category: cat,
        color: categories[cat]?.color || getThemeSnapshot().blue,
        icon: iconMap[canonicalId] || categories[cat]?.icon || 'box'
    }
}

const SET_COLLECTION_KEYS = ['sets', 'word_sets', 'wordSets', 'presets', 'collections', 'reports', 'activities', 'library', 'playlists']

function setChartDays(days) {
    chartDaysWindow = days
    ;[7, 14, 30, 90].forEach(d => {
        const btn = document.getElementById(`range-${d}`)
        if (btn) btn.classList.toggle('active', d === days)
    })
    loadDashboardSummary()
}

function setTopToolsMode(mode) {
    topToolsMode = mode
    const btnWeek = document.getElementById('topToolsBtnWeek')
    const btnAll = document.getElementById('topToolsBtnAll')
    if (btnWeek) btnWeek.classList.toggle('active', mode === 'week')
    if (btnAll) btnAll.classList.toggle('active', mode === 'all')
    if (typeof renderTopToolsCard === 'function' && dashboardSummary) {
        renderTopToolsCard(dashboardSummary)
    } else {
        updateStats({ force: true })
    }
}

function setToolsChartMetric(metric) {
    toolsChartMetric = metric
    const btnSaves = document.getElementById('toolsMetricSaves')
    const btnUsers = document.getElementById('toolsMetricUsers')
    if (btnSaves) btnSaves.classList.toggle('active', metric === 'saves')
    if (btnUsers) btnUsers.classList.toggle('active', metric === 'users')
    if (typeof renderToolsPerformanceSection === 'function' && dashboardSummary) {
        renderToolsPerformanceSection(dashboardSummary)
    } else {
        updateStats({ force: true })
    }
}

function countStudentsInClassRow(cls) {
    if (typeof cls.student_count === 'number') return cls.student_count
    if (Array.isArray(cls.students)) return cls.students.length
    return 0
}
