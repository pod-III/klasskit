// KlassKit Admin — Record Inspection & Delete Confirmation Modals

let lastViewModalDownload = null
let lastViewModalTabState = { mode: 'structured', structuredHtml: '', rawHtml: '' }
let _viewModalPrevFocus = null
let _deleteModalPrevFocus = null

function formatPayloadSize(text) {
    return formatByteSize(measureTextBytes(text))
}

function buildPayloadStructuredSummary(payload, rawText) {
    const sizeLabel = formatPayloadSize(rawText)
    if (payload && typeof payload === 'object') {
        const isArr = Array.isArray(payload)
        const keys = isArr ? [] : Object.keys(payload)
        const setArrayKey = !isArr ? SET_COLLECTION_KEYS.find(k => Array.isArray(payload[k])) : null
        const itemsCount = isArr ? payload.length : (setArrayKey ? payload[setArrayKey].length : keys.length)
        const metaChips = [
            `<span class="chip bg-blue/10 text-blue-ink border-blue/30">${escapeHtml(sizeLabel)}</span>`,
            `<span class="chip bg-orange/10 text-orange-ink border-orange/30">${isArr ? `${itemsCount} items` : (setArrayKey ? `${itemsCount} ${escapeHtml(setArrayKey)}` : `${keys.length} fields`)}</span>`,
            `<span class="chip bg-card text-ink-muted border-line-muted">${isArr ? 'Array' : 'Object'}</span>`
        ]
        const typeMeta = (v) => {
            if (Array.isArray(v)) return { badge: 'ARR', cls: 'text-orange-ink bg-orange/10', desc: `[${v.length} items]` }
            if (v === null || v === undefined) return { badge: 'NULL', cls: 'text-ink-muted bg-card', desc: 'null' }
            if (typeof v === 'object') return { badge: 'OBJ', cls: 'text-blue-ink bg-blue/10', desc: `{${Object.keys(v).length} keys}` }
            if (typeof v === 'boolean') return { badge: 'BOOL', cls: 'text-green-ink bg-green/10', desc: String(v) }
            if (typeof v === 'number') return { badge: 'NUM', cls: 'text-pink-ink bg-pink/10', desc: String(v) }
            return { badge: 'STR', cls: 'text-ink-muted bg-card', desc: String(v).slice(0, 64) }
        }
        const keyPreview = !isArr && keys.length
            ? `<div class="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">${keys.slice(0, 12).map(k => {
                const tm = typeMeta(payload[k])
                return `<div class="p-2.5 bg-card rounded-xl border border-line-muted flex items-center justify-between gap-2">
                    <div class="flex items-center gap-1.5 min-w-0">
                        <span class="px-1.5 py-0.2 rounded font-mono text-[8.5px] font-black flex-shrink-0 ${tm.cls}">${tm.badge}</span>
                        <span class="font-mono text-[11px] font-bold text-ink truncate">${escapeHtml(k)}</span>
                    </div>
                    <span class="font-mono text-[10px] text-ink-muted truncate max-w-[140px]">${escapeHtml(tm.desc)}</span>
                </div>`
            }).join('')}</div>`
            : ''
        return `
            <div class="mb-4 p-3.5 bg-surface-muted/50 rounded-2xl border-2 border-line-muted">
                <div class="flex flex-wrap items-center gap-1.5">${metaChips.join('')}</div>
                ${keyPreview}
                ${!isArr && keys.length > 12 ? `<div class="text-[10px] font-mono text-ink-muted mt-2">+${keys.length - 12} more fields — open Raw JSON to inspect all</div>` : ''}
            </div>
        `
    }
    return ''
}

function switchViewModalMode(mode) {
    lastViewModalTabState.mode = mode
    const structuredPane = document.getElementById('viewModalStructuredPane')
    const rawPane = document.getElementById('viewModalRawPane')
    const btnStruct = document.getElementById('viewModalModeStructured')
    const btnRaw = document.getElementById('viewModalModeRaw')
    if (structuredPane) structuredPane.classList.toggle('hidden', mode !== 'structured')
    if (rawPane) rawPane.classList.toggle('hidden', mode !== 'raw')
    if (btnStruct) {
        btnStruct.classList.toggle('active', mode === 'structured')
        btnStruct.setAttribute('aria-selected', String(mode === 'structured'))
    }
    if (btnRaw) {
        btnRaw.classList.toggle('active', mode === 'raw')
        btnRaw.setAttribute('aria-selected', String(mode === 'raw'))
    }
}

function setViewModalState({ title, sub, html, copyText = '', structuredHtml = '', downloadFilename = '' }) {
    const modalBg = document.getElementById('viewModalBg')
    const wasHidden = modalBg?.classList.contains('hidden')
    if (wasHidden && document.activeElement instanceof HTMLElement) {
        _viewModalPrevFocus = document.activeElement
    }

    lastViewModalCopyText = copyText
    lastViewModalDownload = downloadFilename && copyText ? { filename: downloadFilename, text: copyText } : null
    document.getElementById('viewModalTitle').textContent = title
    document.getElementById('viewModalSub').textContent = sub

    const contentEl = document.getElementById('viewModalContent')
    if (structuredHtml) {
        lastViewModalTabState = { mode: 'structured', structuredHtml, rawHtml: html }
        contentEl.innerHTML = `
            <div class="flex items-center gap-1.5 mb-4" role="tablist">
                <button type="button" id="viewModalModeStructured" role="tab" aria-selected="true" onclick="switchViewModalMode('structured')" class="range-pill active">Structured View</button>
                <button type="button" id="viewModalModeRaw" role="tab" aria-selected="false" onclick="switchViewModalMode('raw')" class="range-pill">Raw JSON</button>
            </div>
            <div id="viewModalStructuredPane" role="tabpanel">${structuredHtml}</div>
            <div id="viewModalRawPane" role="tabpanel" class="hidden">${html}</div>
        `
    } else {
        lastViewModalTabState = { mode: 'raw', structuredHtml: '', rawHtml: html }
        contentEl.innerHTML = html
    }

    const copyBtn = document.getElementById('viewModalCopyBtn')
    if (copyBtn) copyBtn.classList.toggle('hidden', !copyText)
    const dlBtn = document.getElementById('viewModalDownloadBtn')
    if (dlBtn) dlBtn.classList.toggle('hidden', !lastViewModalDownload)
    if (modalBg) {
        modalBg.classList.remove('hidden')
        createIconsIn(modalBg)
        if (wasHidden) {
            modalBg.querySelector('button[aria-label="Close modal"]')?.focus()
        }
    }
}

function downloadViewModalContent() {
    if (!lastViewModalDownload) return
    const mime = lastViewModalDownload.filename.endsWith('.txt') ? 'text/plain;charset=utf-8' : 'application/json'
    try {
        downloadBlobFile(lastViewModalDownload.filename, lastViewModalDownload.text, mime)
    } catch (err) {
        console.error('[Admin] Modal download error:', err)
        showToast('Failed to download file', 'error')
    }
}

function copyViewModalContent() {
    if (!lastViewModalCopyText) return
    copyTextToClipboard(lastViewModalCopyText, 'Modal content copied')
}

function showModalLoading(title, sub) {
    setViewModalState({
        title,
        sub,
        html: '<div class="text-ink-muted text-xs font-mono py-6 text-center">Loading full record from database…</div>',
        copyText: ''
    })
}

function showModalError(title, sub, msg) {
    setViewModalState({
        title,
        sub,
        html: `<div class="text-pink-ink text-xs font-mono">${escapeHtml(msg)}</div>`,
        copyText: ''
    })
}

async function openClassModal(id, type) {
    const table = type === 'admin' ? 'myspace_class_admin' : 'myspace_class_units'
    const label = type === 'admin' ? 'Admin Tasks' : 'Syllabus Units'
    showModalLoading(`Loading ${label}…`, `ID: ${id}`)

    const { data, error } = await callAdminRpc('admin_get_record_detail', {
        p_table: table,
        p_id: String(id),
        p_user_id: null
    })
    if (error || !data?.record) {
        return showModalError(label, `ID: ${id}`, error?.message || 'Record not found')
    }
    const item = data.record
    const owner = data.owner_name || String(item.user_id || '').slice(0, 8)
    const payload = type === 'admin' ? item.tasks : item.syllabus
    const jsonText = JSON.stringify(payload, null, 2)
    const entries = Array.isArray(payload) ? payload : []
    const doneCount = entries.filter(e => e && (e.done || e.completed)).length
    const hasDoneFlags = entries.some(e => e && (e.done !== undefined || e.completed !== undefined))
    const pct = entries.length > 0 ? Math.round((doneCount / entries.length) * 100) : 0
    const structuredHtml = entries.length
        ? `<div class="space-y-3">
            ${hasDoneFlags ? `
            <div class="p-3 bg-surface-muted/60 rounded-xl border border-line-muted">
                <div class="flex justify-between text-[11px] mb-1.5">
                    <span class="font-bold text-ink">Completion</span>
                    <span class="font-mono font-bold text-green-ink">${doneCount}/${entries.length} (${pct}%)</span>
                </div>
                <div class="h-2 bg-canvas rounded-full overflow-hidden border border-line-muted">
                    <div class="h-full bg-green rounded-full" style="width:${pct}%"></div>
                </div>
            </div>` : ''}
            <div class="space-y-1.5">${entries.map((entry, idx) => `
            <div class="p-2.5 bg-surface-muted/65 rounded-xl border border-line-muted flex items-center justify-between gap-3">
                <span class="font-bold text-xs text-ink flex items-center gap-2">
                    <span class="font-mono text-[10px] text-ink-muted w-5">#${idx + 1}</span>
                    ${escapeHtml(entry.title || entry.name || entry.text || `Item ${idx + 1}`)}
                </span>
                ${entry.done !== undefined || entry.completed !== undefined
                    ? `<span class="chip ${entry.done || entry.completed ? 'bg-green/10 text-green-ink border-green/30' : 'bg-orange/10 text-orange-ink border-orange/30'}">${entry.done || entry.completed ? 'Done' : 'Pending'}</span>`
                    : ''}
            </div>
        `).join('')}</div></div>`
        : buildPayloadStructuredSummary(payload, jsonText)

    setViewModalState({
        title: `${item.class_name} — ${label}`,
        sub: `${owner} · ${item.created_at ? new Date(item.created_at).toLocaleDateString() : '—'}`,
        html: `<pre class="text-green-ink whitespace-pre-wrap font-mono text-xs">${escapeHtml(jsonText)}</pre>`,
        structuredHtml,
        copyText: jsonText,
        downloadFilename: `klasskit-${type}-${id}.json`
    })
}

async function openNoteModal(noteId, userId = null) {
    showModalLoading('Loading Note…', `ID: ${noteId}`)

    const { data, error } = await callAdminRpc('admin_get_record_detail', {
        p_table: 'notes',
        p_id: String(noteId),
        p_user_id: userId || null
    })
    if (error || !data?.record) {
        return showModalError('Lesson Note', `ID: ${noteId}`, error?.message || 'Note not found')
    }
    const note = data.record
    const owner = data.owner_name || String(note.user_id || '').slice(0, 8)
    const folderLabel = note.folder_id ? (data.folder_name || note.folder_id) : 'Root'
    const content = note.content || ''
    const ts = parseTimestampMs(note.updated_at)
    const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0
    const structuredHtml = `
        <div class="space-y-3">
            <div class="flex flex-wrap gap-2">
                <span class="chip bg-orange/10 text-orange-ink border-orange/30">Folder: ${escapeHtml(folderLabel)}</span>
                <span class="chip bg-blue/10 text-blue-ink border-blue/30">${wordCount} words · ${content.length} chars</span>
                ${note.deleted ? '<span class="chip bg-pink/15 text-pink-ink border-pink/40">TRASHED</span>' : '<span class="chip bg-green/10 text-green-ink border-green/30">Active</span>'}
            </div>
            <div class="p-4 bg-surface-muted/60 rounded-2xl border-2 border-line-muted text-sm text-ink whitespace-pre-wrap leading-relaxed">${escapeHtml(content || '(Empty note)')}</div>
        </div>
    `
    setViewModalState({
        title: `${owner} — ${note.title || 'Untitled'}`,
        sub: `Folder: ${folderLabel}${note.deleted ? ' · TRASHED' : ''} · Updated ${ts ? new Date(ts).toLocaleString() : '—'}`,
        html: `<pre class="text-ink whitespace-pre-wrap font-mono text-xs">${escapeHtml(content || '(Empty note)')}</pre>`,
        structuredHtml,
        copyText: content,
        downloadFilename: `note-${noteId}.txt`
    })
}

async function openScheduleModal(id, userId = null) {
    showModalLoading('Loading Schedule Event…', `ID: ${id}`)

    const { data, error } = await callAdminRpc('admin_get_record_detail', {
        p_table: 'myspace_events',
        p_id: String(id),
        p_user_id: userId || null
    })
    if (error || !data?.record) {
        return showModalError('Schedule Event', `ID: ${id}`, error?.message || 'Event not found')
    }
    const ev = data.record
    const owner = data.owner_name || String(ev.user_id || '').slice(0, 8)
    const jsonText = JSON.stringify(ev, null, 2)
    const structuredHtml = `
        <div class="p-4 bg-surface-muted/60 rounded-2xl border-2 border-line-muted space-y-3">
            <div class="flex items-center gap-3">
                <span class="w-4 h-4 rounded-full border border-line" style="background:${escapeHtml(ev.color || 'var(--color-orange)')}"></span>
                <span class="font-heading text-base text-ink">${escapeHtml(ev.name || 'Untitled Event')}</span>
            </div>
            <div class="flex flex-wrap gap-2">
                <span class="chip bg-blue/10 text-blue-ink border-blue/30">Date: ${escapeHtml(ev.date || '—')}</span>
                <span class="chip bg-orange/10 text-orange-ink border-orange/30">Recurrence: ${escapeHtml(ev.recurrence || 'none')}</span>
                <span class="chip bg-green/10 text-green-ink border-green/30">Type: ${escapeHtml(ev.type_id || 'other')}</span>
            </div>
            ${ev.notes ? `<div class="text-xs text-ink-muted whitespace-pre-wrap pt-2 border-t border-line-muted">${escapeHtml(ev.notes)}</div>` : ''}
        </div>
    `
    setViewModalState({
        title: `Schedule Event — ${ev.name || 'Untitled Event'}`,
        sub: `Owner: ${owner} · Date: ${ev.date || '—'} · Type: ${ev.type_id || 'other'}`,
        html: `<pre class="text-green-ink whitespace-pre-wrap font-mono text-xs">${escapeHtml(jsonText)}</pre>`,
        structuredHtml,
        copyText: jsonText,
        downloadFilename: `schedule-event-${id}.json`
    })
}

async function openViewModal(userId, toolKey) {
    const meta = getToolMeta(toolKey)
    const profile = allProfiles[userId]
    showModalLoading(`${profile?.display_name || String(userId).slice(0, 8)} — ${meta.name}`, `Tool key: ${toolKey}`)

    const { data, error } = await callAdminRpc('admin_get_record_detail', {
        p_table: 'user_progress',
        p_id: String(toolKey),
        p_user_id: userId
    })
    if (error || !data?.record) {
        return showModalError(`${meta.name} (${toolKey})`, `User: ${userId}`, error?.message || 'Progress record not found')
    }
    const row = data.record
    const owner = data.owner_name || profile?.display_name || String(userId).slice(0, 8)
    const jsonText = JSON.stringify(row.data, null, 2)
    setViewModalState({
        title: `${owner} — ${meta.name} (${toolKey})`,
        sub: `Updated ${row.updated_at ? new Date(row.updated_at).toLocaleString() : '—'}`,
        html: `<pre class="text-green-ink whitespace-pre-wrap font-mono text-xs">${escapeHtml(jsonText)}</pre>`,
        structuredHtml: buildPayloadStructuredSummary(row.data, jsonText) || `<div class="p-4 bg-surface-muted/60 rounded-2xl border-2 border-line-muted text-xs text-ink font-mono">${escapeHtml(jsonText)}</div>`,
        copyText: jsonText,
        downloadFilename: `${toolKey}-${String(userId).slice(0, 8)}.json`
    })
}

function closeViewModal() {
    const modalBg = document.getElementById('viewModalBg')
    if (!modalBg || modalBg.classList.contains('hidden')) return
    modalBg.classList.add('hidden')
    lastViewModalCopyText = ''
    lastViewModalDownload = null
    if (_viewModalPrevFocus && typeof _viewModalPrevFocus.focus === 'function') {
        _viewModalPrevFocus.focus()
    }
    _viewModalPrevFocus = null
}

async function openTaskModal(id) {
    showModalLoading('Loading Task Detail…', `ID: ${id}`)

    const { data, error } = await callAdminRpc('admin_get_record_detail', {
        p_table: 'myspace_tasks',
        p_id: String(id),
        p_user_id: null
    })
    if (error || !data?.record) {
        return showModalError('Task Detail', `ID: ${id}`, error?.message || 'Task not found')
    }
    const task = data.record
    const owner = data.owner_name || 'User'
    const jsonText = JSON.stringify(task, null, 2)
    const structuredHtml = `
        <div class="space-y-3">
            <div class="flex flex-wrap gap-2">
                <span class="chip ${task.completed ? 'bg-green/10 text-green-ink border-green/30' : 'bg-blue/10 text-blue-ink border-blue/30'}">${task.completed ? 'Completed' : 'Pending'}</span>
                <span class="chip bg-orange/10 text-orange-ink border-orange/30">${escapeHtml(task.category || 'General')}</span>
                ${task.priority ? `<span class="chip ${task.priority === 'high' ? 'bg-pink/10 text-pink-ink border-pink/30' : 'bg-surface-muted text-ink-muted border-line-muted'}">Priority: ${escapeHtml(task.priority)}</span>` : ''}
            </div>
            <div class="p-4 bg-surface-muted/60 rounded-2xl border-2 border-line-muted text-sm font-bold text-ink">${escapeHtml(task.text || '—')}</div>
            ${buildPayloadStructuredSummary(task, jsonText)}
        </div>
    `
    setViewModalState({
        title: `Task Detail — ${owner}`,
        sub: `ID: ${task.id} · Created: ${task.created_at ? new Date(task.created_at).toLocaleString() : '—'}`,
        html: `<pre class="text-green-ink whitespace-pre-wrap font-mono text-xs">${escapeHtml(jsonText)}</pre>`,
        structuredHtml,
        copyText: jsonText,
        downloadFilename: `task-${id}.json`
    })
}

async function openMyClassRowModal(id) {
    showModalLoading('Loading Class Data…', `ID: ${id}`)

    const { data, error } = await callAdminRpc('admin_get_record_detail', {
        p_table: 'myspace_my_class',
        p_id: String(id),
        p_user_id: null
    })
    if (error || !data?.record) {
        return showModalError('Class Data', `ID: ${id}`, error?.message || 'Class record not found')
    }
    const cls = data.record
    const owner = data.owner_name || 'Unknown'
    const classPayload = {
        students: cls.students ?? [],
        attendance: cls.attendance ?? {},
        skills: cls.skills ?? [],
        student_skills: cls.student_skills ?? {},
        reflections: cls.reflections ?? []
    }
    const jsonText = JSON.stringify(classPayload, null, 2)
    const students = Array.isArray(classPayload.students) ? classPayload.students : []
    const attDates = Object.keys(classPayload.attendance || {})
    const reflections = Array.isArray(classPayload.reflections) ? classPayload.reflections : []
    const structuredHtml = `
        <div class="space-y-4">
            <div class="flex flex-wrap gap-2">
                <span class="chip bg-green/10 text-green-ink border-green/30">${students.length} Students</span>
                <span class="chip bg-blue/10 text-blue-ink border-blue/30">${attDates.length} Attendance Dates</span>
                <span class="chip bg-orange/10 text-orange-ink border-orange/30">${reflections.length} Reflections</span>
            </div>
            ${students.length ? `
                <div class="p-3.5 bg-surface-muted/60 rounded-2xl border-2 border-line-muted">
                    <div class="text-[10px] font-black uppercase tracking-widest text-ink-muted mb-2">Student Roster</div>
                    <div class="flex flex-wrap gap-1.5">${students.map(s => `<span class="px-2.5 py-1 rounded-lg bg-card border border-line-muted text-xs font-bold text-ink">${escapeHtml(s.name || s.id || 'Student')}</span>`).join('')}</div>
                </div>
            ` : ''}
        </div>
    `
    setViewModalState({
        title: `Class Data — ${cls.class_name}`,
        sub: `Teacher: ${owner} · Updated: ${cls.updated_at ? new Date(cls.updated_at).toLocaleString() : '—'}`,
        html: `<pre class="text-green-ink whitespace-pre-wrap font-mono text-xs">${escapeHtml(jsonText)}</pre>`,
        structuredHtml,
        copyText: jsonText,
        downloadFilename: `my-class-${id}.json`
    })
}

async function openStudioModal(table, id) {
    showModalLoading(`Inspecting ${table}…`, `ID: ${id}`)

    const { data, error } = await callAdminRpc('admin_get_record_detail', {
        p_table: table,
        p_id: String(id),
        p_user_id: null
    })
    if (error || !data?.record) {
        return showModalError(`Inspecting ${table}`, `ID: ${id}`, error?.message || 'Record not found')
    }
    const rec = data.record
    const uid = data.owner_id || rec.user_id || rec.owner_id
    const owner = data.owner_name || uid || 'Unknown'
    const title = rec.title || rec.unit_title || rec.name || id
    const jsonText = JSON.stringify(rec, null, 2)
    setViewModalState({
        title: `${title} (${table})`,
        sub: `Owner: ${owner}`,
        html: `<pre class="text-green-ink whitespace-pre-wrap font-mono text-xs">${escapeHtml(jsonText)}</pre>`,
        structuredHtml: buildPayloadStructuredSummary(rec, jsonText) || `<div class="p-4 bg-surface-muted/60 rounded-2xl border-2 border-line-muted text-xs text-ink font-mono">${escapeHtml(jsonText)}</div>`,
        copyText: jsonText,
        downloadFilename: `${table}-${id}.json`
    })
}

// ── DELETE CONFIRMATION MODAL ──
function openDeleteModal(idOrUser, toolOrType, extraUserId = '', extraTitle = '') {
    let title = 'Delete Item?'
    let msg = 'This action cannot be undone.'

    if (toolOrType === 'announcement') {
        const ann = allAnnouncements.find(a => String(a.id) === String(idOrUser))
        title = 'Delete Announcement?'
        msg = `Permanently delete "${ann?.title || extraTitle || 'this announcement'}"?`
        pendingDelete = { id: idOrUser, type: 'announcement' }
    } else if (toolOrType === 'note') {
        title = 'Delete Note?'
        msg = `Permanently delete note "${extraTitle || 'Untitled'}"?`
        pendingDelete = { id: idOrUser, userId: extraUserId || null, type: 'note' }
    } else if (toolOrType === 'cloud-storage') {
        const profile = allProfiles[idOrUser]
        const name = profile?.display_name || extraTitle || String(idOrUser).slice(0, 8)
        const usedMB = ((profile?.storage_usage || 0) / (1024 * 1024)).toFixed(1)
        title = 'Clear Cloud Storage?'
        msg = `Permanently delete all cloud media files (${usedMB} MB) for "${name}"? This cannot be undone.`
        pendingDelete = { userId: idOrUser, type: 'cloud-storage' }
    } else {
        const profile = allProfiles[idOrUser]
        const name = extraTitle || profile?.display_name || String(idOrUser).slice(0, 8)
        title = 'Delete Progress?'
        msg = `This will permanently delete "${toolOrType}" data for ${name}.`
        pendingDelete = { userId: idOrUser, toolKey: toolOrType, type: 'progress' }
    }

    if (document.activeElement instanceof HTMLElement) {
        _deleteModalPrevFocus = document.activeElement
    }
    document.getElementById('deleteModalTitle').textContent = title
    document.getElementById('deleteModalMsg').textContent = msg
    const modalBg = document.getElementById('deleteModalBg')
    modalBg.classList.remove('hidden')
    modalBg.querySelector('button[data-modal-cancel]')?.focus()
}

function closeDeleteModal() {
    const modalBg = document.getElementById('deleteModalBg')
    if (!modalBg || modalBg.classList.contains('hidden')) return
    modalBg.classList.add('hidden')
    pendingDelete = null
    if (_deleteModalPrevFocus && typeof _deleteModalPrevFocus.focus === 'function') {
        _deleteModalPrevFocus.focus()
    }
    _deleteModalPrevFocus = null
}

async function executeDelete() {
    if (!pendingDelete) return

    let shouldClose = true
    try {
        if (pendingDelete.type === 'announcement') {
            const { error } = await db.from('announcements').delete().eq('id', pendingDelete.id)
            if (error) showToast('Error: ' + error.message, 'error')
            else {
                if (typeof logAdminEvent === 'function') {
                    logAdminEvent({
                        level: 'audit',
                        source: 'admin_action',
                        action: 'Announcement_Deleted',
                        label: `Deleted announcement ${pendingDelete.id}`,
                        metadata: { announcement_id: pendingDelete.id }
                    })
                }
                showToast('Announcement deleted')
                if (typeof loadAnnouncements === 'function') await loadAnnouncements()
            }
        } else if (pendingDelete.type === 'note') {
            let query = db.from('notes').delete().eq('id', pendingDelete.id)
            if (pendingDelete.userId) query = query.eq('user_id', pendingDelete.userId)
            const { error } = await query
            if (error) showToast('Error: ' + error.message, 'error')
            else {
                if (typeof logAdminEvent === 'function') {
                    logAdminEvent({
                        level: 'audit',
                        source: 'admin_action',
                        action: 'Note_Deleted',
                        userId: pendingDelete.userId || null,
                        toolKey: 'lesson-note',
                        label: `Deleted note ${pendingDelete.id}`,
                        metadata: { note_id: pendingDelete.id }
                    })
                }
                showToast('Note deleted')
                await loadDashboardSummary()
                if (currentView === 'data-details') await loadDataDetailsTab(true)
            }
        } else if (pendingDelete.type === 'cloud-storage') {
            const { userId } = pendingDelete
            shouldClose = false
            closeDeleteModal()
            await deleteUserCloudStorage(userId)
            return
        } else {
            const { userId, toolKey } = pendingDelete
            const { error } = await db
                .from('user_progress')
                .delete()
                .match({ user_id: userId, tool_key: toolKey })

            if (error) showToast('Error: ' + error.message, 'error')
            else {
                if (typeof logAdminEvent === 'function') {
                    logAdminEvent({
                        level: 'audit',
                        source: 'admin_action',
                        action: 'Progress_Deleted',
                        userId,
                        toolKey,
                        label: `Deleted progress row for ${toolKey}`
                    })
                }
                showToast('Progress data deleted')
                await loadDashboardSummary()
                if (currentView === 'data-details') await loadDataDetailsTab(true)
            }
        }
    } finally {
        if (shouldClose) closeDeleteModal()
    }
}
