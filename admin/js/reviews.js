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
        tbody.innerHTML = renderSkeletonRows(5, 4, 'px-4 py-3')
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
            tbody.innerHTML = renderErrorRow(5, err?.message || 'Could not load reviews. Apply phase18_user_reviews.sql.', 'loadUserReviews()')
            createIconsIn(tbody)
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
        const barColors = { 5: 'bg-green', 4: 'bg-blue', 3: 'bg-orange', 2: 'bg-pink', 1: 'bg-pink' }
        distEl.innerHTML = [5, 4, 3, 2, 1].map((star) => {
            const c = counts[star]
            const pct = totalSub > 0 ? Math.round((c / totalSub) * 100) : 0
            return `
                <button type="button" onclick="setReviewsFilter('${star <= 2 ? 'low' : star}')"
                    class="w-full flex items-center gap-3 group hover:bg-surface-muted/60 px-2 py-1 rounded-lg transition-colors cursor-pointer">
                    <span class="w-8 font-heading font-bold text-ink shrink-0 text-left">${star}★</span>
                    <div class="flex-1 h-2.5 rounded-full bg-surface-muted border border-line-muted overflow-hidden">
                        <div class="h-full ${barColors[star]} rounded-full transition-all duration-500" style="width:${pct}%"></div>
                    </div>
                    <span class="w-16 text-right font-mono text-[11px] text-ink-muted shrink-0 tabular-nums">${c} (${pct}%)</span>
                </button>
            `
        }).join('')
    }

    const filtered = getFilteredReviews()
    const visibleEl = document.getElementById('reviewsVisibleCount')
    if (visibleEl) visibleEl.textContent = `${filtered.length} shown`

    const tbody = document.getElementById('reviewsTableBody')
    if (!tbody) return

    if (filtered.length === 0) {
        tbody.innerHTML = renderEmptyRow(5, {
            icon: 'star',
            title: 'No matching reviews',
            subtitle: 'Try switching rating filters or wait for new submissions.',
            actionHtml: reviewsFilter !== 'all' ? '<button type="button" onclick="setReviewsFilter(\'all\')" class="neo-btn !px-3 !py-1.5 bg-surface-muted text-ink text-xs">Show All</button>' : ''
        })
        createIconsIn(tbody)
        return
    }

    tbody.innerHTML = filtered.map((row) => {
        const rawName = row.display_name || 'Unnamed User'
        const displayName = escapeHtml(rawName)
        const email = escapeHtml(row.email || row.user_id || '')
        const isSubmitted = row.status === 'submitted'
        const ratingNum = Number(row.rating) || 0
        const ratingBadgeCls = ratingNum >= 4 ? 'bg-green/10 text-green-ink border-green/35' : (ratingNum === 3 ? 'bg-orange/10 text-orange-ink border-orange/35' : 'bg-pink/15 text-pink-ink border-pink/40')
        const ratingHtml = isSubmitted
            ? `<div class="flex items-center gap-1.5 whitespace-nowrap">
                <span class="font-bold text-orange tracking-wider text-xs" title="${ratingNum} / 5">${formatStarString(ratingNum)}</span>
                <span class="chip !text-[9.5px] !py-0 !px-1.5 ${ratingBadgeCls}">${ratingNum}/5</span>
               </div>`
            : '<span class="chip bg-surface-muted text-ink-muted border-line-muted">Dismissed</span>'
        const commentHtml = row.comment
            ? `<div class="review-quote text-xs text-ink whitespace-pre-wrap break-words leading-relaxed">${escapeHtml(row.comment)}</div>`
            : `<span class="text-xs text-ink-muted italic">${isSubmitted ? 'No comment left' : '—'}</span>`
        const dateStr = row.created_at
            ? new Date(row.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
            : '—'
        return `
            <tr class="hover:bg-surface-muted/40 transition-colors">
                <td class="px-4 py-3 align-top">
                    <div class="flex items-center gap-2.5">
                        ${renderAvatarBadge(rawName, row.role || 'user', 'w-8 h-8 text-xs')}
                        <div class="min-w-0">
                            <div class="font-bold text-ink text-xs leading-tight truncate">${displayName}</div>
                            <div class="text-[10.5px] font-mono text-ink-muted mt-0.5 truncate max-w-[200px]">${email}</div>
                        </div>
                    </div>
                </td>
                <td class="px-4 py-3 align-top whitespace-nowrap">${ratingHtml}</td>
                <td class="px-4 py-3 align-top max-w-md">${commentHtml}</td>
                <td class="px-4 py-3 align-top whitespace-nowrap">
                    <span class="chip bg-blue/10 text-blue-ink border-blue/30 tabular-nums">${Number(row.apps_used_count) || 0} apps</span>
                </td>
                <td class="px-4 py-3 align-top font-mono text-xs text-ink-muted whitespace-nowrap tabular-nums">${escapeHtml(dateStr)}</td>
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
