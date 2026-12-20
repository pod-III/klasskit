// KlassKit Admin — User Reviews View

let allUserReviews = []
let reviewsFilter = 'submitted'

function setReviewsFilter(nextFilter) {
    reviewsFilter = nextFilter || 'submitted'
    const ids = ['submitted', '5', '4', '3', 'low', 'all']
    ids.forEach((id) => {
        const btn = document.getElementById('revfilter-' + id)
        if (btn) btn.classList.toggle('active', id === reviewsFilter)
    })
    renderUserReviews()
}

function getFilteredReviews() {
    if (reviewsFilter === 'all') return allUserReviews
    if (reviewsFilter === 'submitted') return allUserReviews.filter(r => r.status === 'submitted')
    if (reviewsFilter === 'low') return allUserReviews.filter(r => r.status === 'submitted' && Number(r.rating) <= 2)
    const star = Number(reviewsFilter)
    if (star >= 1 && star <= 5) {
        return allUserReviews.filter(r => r.status === 'submitted' && Number(r.rating) === star)
    }
    return allUserReviews
}

function formatStarString(rating) {
    const n = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)))
    return '★'.repeat(n) + '☆'.repeat(5 - n)
}

async function loadUserReviews() {
    const tbody = document.getElementById('reviewsTableBody')
    if (tbody) {
        tbody.innerHTML = '<tr><td colspan="5" class="p-8 text-center text-ink-muted">Loading reviews…</td></tr>'
    }

    try {
        const { data, error } = await db.rpc('admin_list_user_reviews')
        if (error) throw error
        allUserReviews = Array.isArray(data) ? data : []
        renderUserReviews()
    } catch (err) {
        console.error('[AdminReviews] Failed to load reviews:', err)
        allUserReviews = []
        if (tbody) {
            const msg = escapeHtml(err?.message || 'Could not load reviews. Make sure phase18_user_reviews.sql has been applied.')
            tbody.innerHTML = `<tr><td colspan="5" class="p-8 text-center text-pink-ink font-bold">${msg}</td></tr>`
        }
    }
}

function renderUserReviews() {
    const submitted = allUserReviews.filter(r => r.status === 'submitted' && Number(r.rating) >= 1)
    const dismissed = allUserReviews.filter(r => r.status === 'dismissed')

    const totalSub = submitted.length
    const totalDis = dismissed.length
    const sumRatings = submitted.reduce((acc, r) => acc + Number(r.rating || 0), 0)
    const avg = totalSub > 0 ? (sumRatings / totalSub).toFixed(1) : '—'

    const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
    submitted.forEach((r) => {
        const k = Number(r.rating)
        if (k >= 1 && k <= 5) counts[k] += 1
    })
    const fiveStarShare = totalSub > 0 ? `${Math.round((counts[5] / totalSub) * 100)}%` : '—'

    const avgEl = document.getElementById('reviewsAvgRating')
    const subEl = document.getElementById('reviewsTotalSubmitted')
    const fiveEl = document.getElementById('reviewsFiveStarShare')
    const disEl = document.getElementById('reviewsTotalDismissed')
    if (avgEl) avgEl.textContent = avg
    if (subEl) subEl.textContent = String(totalSub)
    if (fiveEl) fiveEl.textContent = fiveStarShare
    if (disEl) disEl.textContent = String(totalDis)

    const distEl = document.getElementById('reviewsDistribution')
    if (distEl) {
        distEl.innerHTML = [5, 4, 3, 2, 1].map((star) => {
            const c = counts[star]
            const pct = totalSub > 0 ? Math.round((c / totalSub) * 100) : 0
            return `
                <div class="flex items-center gap-3">
                    <span class="w-8 font-heading font-bold text-ink shrink-0">${star}★</span>
                    <div class="flex-1 h-2.5 rounded-full bg-surface-muted border border-line-muted overflow-hidden">
                        <div class="h-full bg-orange rounded-full transition-all" style="width:${pct}%"></div>
                    </div>
                    <span class="w-16 text-right font-mono text-[11px] text-ink-muted shrink-0">${c} (${pct}%)</span>
                </div>
            `
        }).join('')
    }

    const filtered = getFilteredReviews()
    const visibleEl = document.getElementById('reviewsVisibleCount')
    if (visibleEl) visibleEl.textContent = `${filtered.length} shown`

    const tbody = document.getElementById('reviewsTableBody')
    if (!tbody) return

    if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="p-8 text-center text-ink-muted">No matching review entries yet.</td></tr>'
        return
    }

    tbody.innerHTML = filtered.map((row) => {
        const displayName = escapeHtml(row.display_name || 'Unnamed User')
        const email = escapeHtml(row.email || row.user_id || '')
        const isSubmitted = row.status === 'submitted'
        const ratingHtml = isSubmitted
            ? `<span class="font-bold text-orange tracking-wider whitespace-nowrap" title="${Number(row.rating)} / 5">${formatStarString(row.rating)}</span> <span class="text-xs font-mono text-ink-muted ml-1">${Number(row.rating)}</span>`
            : '<span class="chip bg-surface-muted text-ink-muted border-line-muted">Dismissed</span>'
        const commentHtml = row.comment
            ? `<span class="text-ink whitespace-pre-wrap break-words">${escapeHtml(row.comment)}</span>`
            : `<span class="text-ink-muted italic">${isSubmitted ? 'No comment' : '—'}</span>`
        const dateStr = row.created_at
            ? new Date(row.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
            : '—'
        return `
            <tr class="hover:bg-surface-muted/40 transition-colors">
                <td class="p-4 align-top">
                    <div class="font-bold text-ink leading-tight">${displayName}</div>
                    <div class="text-[11px] font-mono text-ink-muted mt-0.5 truncate max-w-[220px]">${email}</div>
                </td>
                <td class="p-4 align-top whitespace-nowrap">${ratingHtml}</td>
                <td class="p-4 align-top max-w-md">${commentHtml}</td>
                <td class="p-4 align-top font-mono text-xs text-ink">${Number(row.apps_used_count) || 0}</td>
                <td class="p-4 align-top font-mono text-xs text-ink-muted whitespace-nowrap">${escapeHtml(dateStr)}</td>
            </tr>
        `
    }).join('')
}

function exportUserReviewsCsv() {
    const filtered = getFilteredReviews()
    if (filtered.length === 0) {
        if (typeof showToast === 'function') showToast('No reviews to export', 'warning')
        return
    }
    exportCsvRows(
        `klasskit-user-reviews-${new Date().toISOString().slice(0, 10)}.csv`,
        ['user_id', 'display_name', 'email', 'role', 'status', 'rating', 'comment', 'apps_used_count', 'created_at'],
        filtered.map(r => [
            r.user_id || '',
            r.display_name || '',
            r.email || '',
            r.role || '',
            r.status || '',
            r.rating == null ? '' : r.rating,
            r.comment || '',
            Number(r.apps_used_count) || 0,
            r.created_at || ''
        ])
    )
}
