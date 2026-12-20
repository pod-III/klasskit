/* ============================================================================
   GRAMMAR DIVER — UNIFIED GRAMMAR REGISTRY, FORMATTER & LAZY SEARCH INDEX
   Combines TenseDiverData (16 tenses + verbs) with GrammarTopicsCore (34)
   and GrammarTopicsAdvanced (31) into one fast lookup & search layer.
   Exposes window.GrammarIndex
   ============================================================================ */
(function () {
    'use strict';

    const CEFR_ORDER = ['A1', 'A2', 'B1', 'B2', 'C1'];
    const CEFR_RANK = new Map(CEFR_ORDER.map((lvl, idx) => [lvl, idx]));

    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    /**
     * Safely formats lightweight inline markup (`code`, **bold**, *italic*, ~~strike~~)
     * by escaping HTML FIRST so untrusted text can never inject elements or attributes.
     */
    function formatRichText(raw) {
        let safe = escapeHtml(raw);
        safe = safe.replace(/`([^`]+)`/g, '<code class="gd-code">$1</code>');
        safe = safe.replace(/\*\*([^*]+)\*\*/g, '<strong class="gd-hl">$1</strong>');
        safe = safe.replace(/~~([^~]+)~~/g, '<del class="opacity-70">$1</del>');
        safe = safe.replace(/(^|[\s(])\*([^*\s][^*]*?)\*(?=[\s.,;:!?)']|$)/g, '$1<em class="italic font-bold">$2</em>');
        return safe;
    }

    /**
     * Strip simple markdown tokens for plain-text snippets, TTS, and search indexing.
     */
    function stripRichText(raw) {
        return String(raw ?? '')
            .replace(/`([^`]+)`/g, '$1')
            .replace(/\*\*([^*]+)\*\*/g, '$1')
            .replace(/~~([^~]+)~~/g, '$1')
            .replace(/\*([^*]+)\*/g, '$1')
            .trim();
    }

    /**
     * Highlight matching query terms inside already-escaped text.
     */
    function highlightMatch(rawText, query) {
        const plain = stripRichText(rawText);
        const safe = escapeHtml(plain);
        const q = String(query || '').trim();
        if (!q) return safe;
        const escapedQ = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        try {
            const re = new RegExp(`(${escapedQ})`, 'gi');
            return safe.replace(re, '<mark class="gd-match">$1</mark>');
        } catch (e) {
            return safe;
        }
    }

    function normalizeForSearch(str) {
        return String(str ?? '')
            .toLowerCase()
            .replace(/[`*~]/g, '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function createRegistry() {
        const td = window.TenseDiverData || { TENSE_GROUPS: [], TENSE_ORDER: [], TENSES: {}, VERBS: [] };
        const core = window.GrammarTopicsCore || { GROUPS: [], TOPICS: {} };
        const adv = window.GrammarTopicsAdvanced || { GROUPS: [], TOPICS: {} };

        const GROUPS = [];
        const ENTRIES_BY_ID = new Map();
        const ENTRY_ORDER = [];
        const GROUP_BY_ID = new Map();
        const GROUP_BY_ENTRY_ID = new Map();
        const TENSE_GROUP_META = [];

        // 1. Unified "Verb Tenses" section containing the 4 sub-groups (16 tenses)
        const tenseKeys = [];
        const tenseMetaMap = new Map();
        (td.TENSE_GROUPS || []).forEach((tg) => {
            TENSE_GROUP_META.push(tg);
            (tg.keys || []).forEach((k) => {
                const t = td.TENSES[k];
                if (!t) return;
                tenseKeys.push(k);
                tenseMetaMap.set(k, tg);
                const normalized = {
                    ...t,
                    id: k,
                    kind: 'tense',
                    catId: 'tenses',
                    subCat: t.cat,
                    catLabel: `${t.cat} Tense`,
                    cefr: t.cefr || 'B1',
                    summary: t.desc || '',
                    related: Array.isArray(t.related) ? t.related : []
                };
                ENTRIES_BY_ID.set(k, normalized);
                ENTRY_ORDER.push(k);
                GROUP_BY_ENTRY_ID.set(k, 'tenses');
            });
        });

        const tensesGroup = {
            id: 'tenses',
            kind: 'tense',
            color: 'blue',
            label: 'Verb Tenses',
            subtitle: '16 timelines, formulas & sentence lab',
            icon: 'compass',
            keys: tenseKeys,
            subGroups: TENSE_GROUP_META
        };
        GROUPS.push(tensesGroup);
        GROUP_BY_ID.set('tenses', tensesGroup);

        // 2. Grammar dictionary groups (Core + Advanced)
        const allGrammarGroups = [].concat(core.GROUPS || [], adv.GROUPS || []);
        const allGrammarTopics = Object.assign({}, core.TOPICS || {}, adv.TOPICS || {});

        allGrammarGroups.forEach((g) => {
            const validKeys = [];
            (g.keys || []).forEach((k) => {
                const topic = allGrammarTopics[k];
                if (!topic) return;
                validKeys.push(k);
                const normalized = {
                    ...topic,
                    id: k,
                    kind: 'grammar',
                    catId: g.id,
                    cat: topic.cat || g.label,
                    color: topic.color || g.color || 'blue',
                    cefr: topic.cefr || 'B1',
                    summary: topic.summary || '',
                    signals: Array.isArray(topic.signals) ? topic.signals : [],
                    keywords: Array.isArray(topic.keywords) ? topic.keywords : [],
                    patterns: Array.isArray(topic.patterns) ? topic.patterns : [],
                    examples: Array.isArray(topic.examples) ? topic.examples : [],
                    usage: Array.isArray(topic.usage) ? topic.usage : [],
                    mistakes: Array.isArray(topic.mistakes) ? topic.mistakes : [],
                    related: Array.isArray(topic.related) ? topic.related : [],
                    quiz: Array.isArray(topic.quiz) ? topic.quiz : []
                };
                ENTRIES_BY_ID.set(k, normalized);
                ENTRY_ORDER.push(k);
                GROUP_BY_ENTRY_ID.set(k, g.id);
            });
            if (validKeys.length) {
                const groupRec = {
                    id: g.id,
                    kind: 'grammar',
                    color: g.color || 'blue',
                    label: g.label,
                    subtitle: g.subtitle || '',
                    icon: g.icon || 'book-open',
                    keys: validKeys
                };
                GROUPS.push(groupRec);
                GROUP_BY_ID.set(g.id, groupRec);
            }
        });

        // Lazy search index state
        let _entryDocs = null;
        let _verbDocs = null;
        let _verbVersion = 0;
        let _builtVerbVersion = -1;

        function buildEntryDocs() {
            const docs = [];
            for (let i = 0; i < ENTRY_ORDER.length; i += 1) {
                const id = ENTRY_ORDER[i];
                const e = ENTRIES_BY_ID.get(id);
                if (!e) continue;

                const isTense = e.kind === 'tense';
                const formulaText = isTense
                    ? [e.shortFormula, e.formulas?.pos, e.formulas?.neg, e.formulas?.q].filter(Boolean).join(' · ')
                    : (e.patterns || []).map((p) => `${p.label}: ${p.formula}`).join(' · ');

                const signalsText = (e.signals || []).join(' ');
                const keywordsText = (e.keywords || []).join(' ');
                const usageText = (e.usage || []).map((u) => `${u.title} ${u.detail}`).join(' ');
                const tableText = e.table
                    ? [e.table.headers.join(' ')].concat(e.table.rows.map((r) => r.join(' '))).join(' ')
                    : '';
                const examplesText = isTense
                    ? [e.examples?.pos, e.examples?.neg, e.examples?.q].filter(Boolean).join(' ')
                    : (e.examples || []).map((ex) => `${ex.text} ${ex.note || ''}`).join(' ');
                const mistakeText = isTense
                    ? [e.mistake?.wrong, e.mistake?.right, e.mistake?.tip].filter(Boolean).join(' ')
                    : (e.mistakes || []).map((m) => `${m.wrong} ${m.right} ${m.tip}`).join(' ');

                docs.push({
                    id,
                    kind: e.kind,
                    catId: e.catId,
                    cat: isTense ? `${e.subCat} Tense` : e.cat,
                    color: e.color,
                    cefr: e.cefr,
                    title: e.title,
                    subtitle: isTense ? e.shortFormula : stripRichText(e.summary).slice(0, 110),
                    titleLow: normalizeForSearch(e.title),
                    catLow: normalizeForSearch(`${e.cat} ${e.subCat || ''} ${isTense ? 'tense verb' : 'grammar'}`),
                    keywordsLow: normalizeForSearch(`${keywordsText} ${signalsText}`),
                    formulaLow: normalizeForSearch(formulaText),
                    bodyLow: normalizeForSearch(`${e.summary} ${usageText} ${tableText}`),
                    examplesLow: normalizeForSearch(examplesText),
                    mistakesLow: normalizeForSearch(mistakeText),
                    formulaRaw: stripRichText(formulaText),
                    signalsRaw: signalsText,
                    examplesRaw: stripRichText(examplesText),
                    mistakesRaw: stripRichText(mistakeText)
                });
            }
            return docs;
        }

        function buildVerbDocs(customVerbs) {
            const getAllVerbs = td.getAllVerbs || ((c) => c || []);
            const verbs = getAllVerbs(customVerbs);
            return verbs.map((v) => ({
                id: `verb:${v.id}`,
                verbId: v.id,
                kind: 'verb',
                catId: 'verbs',
                cat: v.stative ? 'Stative Verb' : (v.type === 'regular' ? 'Regular Verb' : 'Irregular Verb'),
                color: v.stative ? 'orange' : (v.type === 'regular' ? 'green' : 'pink'),
                cefr: 'A1',
                title: v.base,
                subtitle: `${v.base} → ${v.v2} → ${v.v3} · ${v.ving}`,
                baseLow: normalizeForSearch(v.base),
                searchLow: v._search || normalizeForSearch(`${v.base} ${v.v2} ${v.v3} ${v.v1s} ${v.ving} ${v.type}${v.stative ? ' stative' : ''}`)
            }));
        }

        function ensureEntryDocs() {
            if (!_entryDocs) _entryDocs = buildEntryDocs();
            return _entryDocs;
        }

        function ensureVerbDocs(customVerbs) {
            if (!_verbDocs || _builtVerbVersion !== _verbVersion) {
                _verbDocs = buildVerbDocs(customVerbs);
                _builtVerbVersion = _verbVersion;
            }
            return _verbDocs;
        }

        function invalidateVerbs() {
            _verbVersion += 1;
            _verbDocs = null;
        }

        function matchesToken(text, tok, wordRe) {
            if (!text || !tok) return false;
            return wordRe ? wordRe.test(text) : text.includes(tok);
        }

        function buildTokenMatcher(tok) {
            if (tok.length <= 3 && /^[a-z0-9']+$/i.test(tok)) {
                const escaped = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                return new RegExp(`(?:^|[^a-z0-9'])${escaped}(?:$|[^a-z0-9'])`, 'i');
            }
            return null;
        }

        function search(query, options = {}) {
            const q = normalizeForSearch(query);
            const scope = options.scope || 'all'; // 'all' | 'tense' | 'grammar' | 'verb'
            const cefr = options.cefr || 'all';
            const customVerbs = options.customVerbs || [];
            const limit = typeof options.limit === 'number' ? options.limit : 40;
            const tokens = q ? q.split(' ').filter(Boolean) : [];
            const tokenMatchers = tokens.map(buildTokenMatcher);
            const qCompact = q.replace(/\s+/g, '');

            const hits = [];

            if (scope !== 'verb') {
                const entryDocs = ensureEntryDocs();
                for (let i = 0; i < entryDocs.length; i += 1) {
                    const d = entryDocs[i];
                    if (scope !== 'all' && d.kind !== scope) continue;
                    if (cefr !== 'all' && d.cefr !== cefr) continue;

                    if (!tokens.length) {
                        hits.push({
                            ...d,
                            score: d.kind === 'tense' ? 10 : 5,
                            matchLabel: d.kind === 'tense' ? 'Tense' : 'Grammar',
                            snippet: d.subtitle
                        });
                        continue;
                    }

                    let score = 0;
                    let matchLabel = 'Rule';
                    let snippet = d.subtitle;
                    let matchedAll = true;
                    const titleNoPunct = d.titleLow.replace(/[\/\-–—().,]+/g, ' ').replace(/\s+/g, ' ');

                    for (let t = 0; t < tokens.length; t += 1) {
                        const tok = tokens[t];
                        const re = tokenMatchers[t];
                        let tokScore = 0;

                        if (d.titleLow === q) tokScore = 200;
                        else if (d.titleLow.startsWith(tok)) tokScore = 95;
                        else if (matchesToken(titleNoPunct, tok, re)) tokScore = 72;
                        else if (matchesToken(d.keywordsLow, tok, re)) {
                            tokScore = 52;
                            if (matchLabel === 'Rule') {
                                matchLabel = 'Signal';
                                snippet = d.signalsRaw || d.subtitle;
                            }
                        } else if (matchesToken(d.formulaLow, tok, re)) {
                            tokScore = 44;
                            if (matchLabel === 'Rule') {
                                matchLabel = 'Formula';
                                snippet = d.formulaRaw || d.subtitle;
                            }
                        } else if (matchesToken(d.catLow, tok, re)) {
                            tokScore = 36;
                            if (matchLabel === 'Rule') matchLabel = 'Category';
                        } else if (matchesToken(d.bodyLow, tok, re)) {
                            tokScore = 24;
                        } else if (matchesToken(d.examplesLow, tok, re)) {
                            tokScore = 20;
                            if (matchLabel === 'Rule') {
                                matchLabel = 'Example';
                                snippet = d.examplesRaw.slice(0, 120);
                            }
                        } else if (matchesToken(d.mistakesLow, tok, re)) {
                            tokScore = 18;
                            if (matchLabel === 'Rule') {
                                matchLabel = 'Mistake';
                                snippet = d.mistakesRaw.slice(0, 120);
                            }
                        }

                        if (!tokScore) {
                            matchedAll = false;
                            break;
                        }
                        score += tokScore;
                    }

                    if (matchedAll && score > 0) {
                        if (tokens.length > 1 && (titleNoPunct.includes(q) || titleNoPunct.replace(/\s+/g, '').includes(qCompact))) {
                            score += 120;
                        }
                        if (d.titleLow === q) matchLabel = 'Exact';
                        hits.push({ ...d, score, matchLabel, snippet });
                    }
                }
            }

            if ((scope === 'all' || scope === 'verb') && cefr === 'all') {
                const verbDocs = ensureVerbDocs(customVerbs);
                for (let i = 0; i < verbDocs.length; i += 1) {
                    const v = verbDocs[i];
                    if (!tokens.length) {
                        if (scope === 'verb') {
                            hits.push({ ...v, score: 10, matchLabel: 'Verb', snippet: v.subtitle });
                        }
                        continue;
                    }

                    let score = 0;
                    let matchedAll = true;
                    for (let t = 0; t < tokens.length; t += 1) {
                        const tok = tokens[t];
                        if (v.baseLow === tok) score += 130;
                        else if (v.baseLow.startsWith(tok)) score += 75;
                        else if (v.searchLow.includes(tok)) score += 40;
                        else {
                            matchedAll = false;
                            break;
                        }
                    }
                    if (matchedAll && score > 0) {
                        hits.push({
                            ...v,
                            score: scope === 'all' ? score - 8 : score,
                            matchLabel: 'Verb',
                            snippet: v.subtitle
                        });
                    }
                }
            }

            hits.sort((a, b) => {
                if (b.score !== a.score) return b.score - a.score;
                return a.title.localeCompare(b.title);
            });

            return hits.slice(0, limit);
        }

        function getCefrRange(group) {
            if (!group || !group.keys || !group.keys.length) return '';
            let minR = Infinity;
            let maxR = -1;
            group.keys.forEach((k) => {
                const e = ENTRIES_BY_ID.get(k);
                const r = CEFR_RANK.has(e?.cefr) ? CEFR_RANK.get(e.cefr) : -1;
                if (r >= 0) {
                    if (r < minR) minR = r;
                    if (r > maxR) maxR = r;
                }
            });
            if (minR === Infinity) return '';
            return minR === maxR ? CEFR_ORDER[minR] : `${CEFR_ORDER[minR]}–${CEFR_ORDER[maxR]}`;
        }

        function getEntry(id) {
            return ENTRIES_BY_ID.get(id) || null;
        }

        function getRelated(id) {
            const e = ENTRIES_BY_ID.get(id);
            if (!e || !Array.isArray(e.related)) return [];
            return e.related.map((rid) => ENTRIES_BY_ID.get(rid)).filter(Boolean);
        }

        return {
            CEFR_ORDER,
            GROUPS,
            GROUP_BY_ID,
            GROUP_BY_ENTRY_ID,
            ENTRIES_BY_ID,
            ENTRY_ORDER,
            TOTAL_COUNT: ENTRY_ORDER.length,
            TENSE_COUNT: tenseKeys.length,
            GRAMMAR_COUNT: ENTRY_ORDER.length - tenseKeys.length,
            getEntry,
            getRelated,
            getCefrRange,
            search,
            invalidateVerbs,
            escapeHtml,
            formatRichText,
            stripRichText,
            highlightMatch
        };
    }

    let _instance = null;
    window.GrammarIndex = {
        get() {
            if (!_instance) _instance = createRegistry();
            return _instance;
        },
        escapeHtml,
        formatRichText,
        stripRichText,
        highlightMatch
    };
})();
