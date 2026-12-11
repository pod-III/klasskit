# KlassKit — Phase 0 Review (`REVIEW.md`)

**Reviewer output for `docs/REMEDIATION-PLAN.md`**
**Baseline:** `main` @ `023468b` + 35 uncommitted paths · version `1.9.20` · 87 catalog modules · 2026-12-11
**Method:** static re-scan only. Commands from plan §8.1 re-run. No application code edited. Playwright not executed (browsers not installed); no live Supabase access.

---

## 1. Verdict

The plan's direction is sound, but **three findings must be rewritten before planning** and **two are already fixed in the tree**:

- **F-03 (Supabase CDN hard-dependency) is REFUTED.** `supabase.js` already guards with `typeof supabase !== 'undefined'` and binds `_createSupabaseClient`/`db` to `null` on failure. Nothing throws at top level.
- **"One unguarded page" is CONFIRMED, but "11 unguarded" is a false alarm** — the other 10 `pages/*.html` hits are redirect stubs that the guard script intentionally exempts. Only `dnd/pages/character/reserve/index.html` genuinely lacks a guard, and it is **orphaned** (zero inbound links).
- **Unknown IndexedDB names = 2, not 1:** `DnDRosterDB` (reserve page) **and** `KlassKitFcPlayImgDB` (`apps/games/fc-play/index.html:676`).
- **The theme-token backlog is already shrinking in the working tree.** Uncommitted printables work dropped `bg-slate` 3,538→3,031, `text-slate` 2,658→2,219, `text-white` 2,127→1,883. Treat the dirty tree as an in-flight WS-04 batch, not as noise.
- **New P0-level process risk:** the working tree is dirty with 35 paths, `docs/` and `AGENTS.md` are untracked, and `README.md` is regenerated. Phase 1 must start from a committed baseline or the ratchets will measure the wrong thing.

Net: the codebase is healthier than the plan assumes on resilience and guards, and **worse than assumed on two points** (second IDB drift; uncommitted-baseline hazard). Security surface (innerHTML/handlers/CDN/no CSP) and palette drift remain the real backlog.

---

## 2. Re-verified baseline

| Signal | Plan figure | Actual now | Verdict |
|---|---:|---:|---|
| Version (package/lock/SW/README/catalog) | 1.9.20 | **1.9.20 in sync** | Confirmed |
| Catalog entries / metadata / pro | 87 / 87 / 11 | **87 / 87 / 11** | Confirmed |
| Catalog missing paths / duplicate IDs | 0 / 0 | **0 / 0** | Confirmed |
| Category split | 34/22/22/5/4 | **34/22/22/5/4** | Confirmed |
| HTML under `apps/` | 107 | **110** (all tracked) | Adjusted |
| Playwright specs / test cases | 30 / ~89 | **30 / 89** | Confirmed |
| `innerHTML` uses (apps/js/admin/components) | ~1,043 | **893 / 56 / 60 / 34 = 1,043** | Confirmed |
| Inline event handlers (app HTML) | 2,329 | **2,329** | Confirmed |
| External CDN `<script>` tags | 297 | **297** | Confirmed |
| External scripts with SRI | 0 | **0** | Confirmed |
| CSP configured | 0 | **0** (no `_headers`/hosting config in repo) | Confirmed (unverifiable at host) |
| `bg-slate-*` (apps HTML, working tree) | 3,031 | **3,031** | Confirmed |
| `text-slate-*` (apps HTML, working tree) | 2,219 | **2,219** | Confirmed |
| `text-white` (apps HTML, working tree) | 1,884 | **1,883** | Confirmed |
| Same counts at `HEAD` (apps HTML) | — | **3,538 / 2,658 / 2,127** | New (shows in-flight migration) |
| `lucide@latest` pages | 6 | **6** | Confirmed |
| Lucide versions | 1.16.0×93, 0.469×1, latest×6 | **same** | Confirmed |
| `canvas-confetti` | 1.6.0×39, 1.9.3×2 | **same** | Confirmed |
| Tone URLs | 2 (same 14.8.49) | **same** | Confirmed |
| React dev + Babel standalone | 1 page | **1** (`dnd-print`) | Confirmed |
| Pages loading Supabase SDK | 99 | **99** (all `2.105.4`) + **99 load `supabase.js`** | Confirmed |
| Unguarded pages (real call) | 1 | **1** (reserve) | Confirmed |
| Unknown IDB names | 1 | **2** (`DnDRosterDB`, `KlassKitFcPlayImgDB`) | Adjusted |
| SQL files local / tracked | 10 / 0 | **10 / 0** | Confirmed |
| Component adoption | sets 62, bulk 45, input 46, media 16, ws-view 9, bootstrap 1 | **identical** | Confirmed |
| Theme init | 47 pages + 22 inline copies | **47 + 22** | Confirmed |
| Inline `<style>` | 50 files / 70 blocks | **50 / 70** | Confirmed |
| Manifest description | stale "75+" | **"75+…"** | Confirmed |
| SW precache | 54 entries, `./` present | **54, `./` present, 0 missing files** | Confirmed |
| Hub local asset weight | ~2.4 MB | **2.45 MB** (largest: whiteboard preview 339 KB, Tailwind 283 KB) | Confirmed |
| CI scope | all-JS `node --check` + guards + Playwright | **plus `docs:build` → README diff check** | Confirmed (stronger) |

**Environment note:** `git status` is **not clean**. 35 paths changed: docs (`GEMINI.md`, `README.md`, `STATE.md`, `.agents/rules/frontend-apps.md`), CI, `package.json`, `js/theme-init.js`, `css/tailwind.generated.css`, and 10 printables (bingo, card-maker, crossword, info-gap, line-connect, maze-maker, roll-and-read, word-search, word-snake, worksheet-maker). Untracked: `AGENTS.md`, `.agents/state/`, `docs/`, `scripts/build-readme-library.mjs`, `tests/_migration-smoke.spec.js`.

---

## 3. Findings ledger — verdicts

| ID | Plan severity | Verdict | Evidence | Required change |
|---|---|---|---|---|
| **F-01** Palette/token violation | P0 | **Confirmed** | 3,031 `bg-slate-*`, 2,219 `text-slate-*`, 1,883 `text-white` in app HTML (working tree); 49 inline hex attrs | Keep. Note migration already underway; scope via D2 |
| **F-02** XSS surface / no CSP/SRI | P0 | **Confirmed** | 1,043 `innerHTML`; 2,329 inline handlers; 297 CDN scripts; 0 SRI; 0 CSP | Keep. Highest real-world risk |
| **F-03** `supabase.js` throws if CDN absent | P1 | **REFUTED** | `supabase.js:12-15` guards `typeof supabase`; `db = null` fallback | Drop from Phase 2; keep only a *test* that proves the fallback works |
| **F-04** Guard check presence-based; 1 gap | P1 | **Confirmed (1 page)** | `check_guards.py` output: only reserve page; 10 other hits are redirect stubs it exempts | Keep, but reserve page is **orphaned** (see F-12) |
| **F-05** Dependency drift | P1 | **Confirmed** | lucide latest×6 / 0.469×1; confetti 1.6/1.9; 2 Tone URLs; React dev+Babel | Keep |
| **F-06** Uneven shared infra | P1 | **Confirmed** | `app-bootstrap` 1 page; inline theme 22; 70 inline `<style>` | Keep |
| **F-07** SQL not in source control | P2 | **Confirmed as decision** | 10 files, 0 tracked; intentional per `GEMINI.md` | Keep as D1; not a bug |
| **F-08** Manifest/docs drift | P2 | **Confirmed** | manifest "75+…" vs 87; README/GEMINI being edited now | Keep; fix after baseline commit |
| **F-09** Hub weight | P2 | **Confirmed** | 2.45 MB local refs; hero previews 339/177/170 KB | Keep |
| **F-10** Accessibility unmeasured | P2 | **Unclear** | No axe config; not measured this pass | Keep as "unknown, likely gap" |
| **F-11** No lint/format | P2 | **Confirmed** | No ESLint/Prettier/biome config | Keep |
| **F-12 (new)** Orphan reserve page | P1 | **New** | 0 inbound refs; opens `DnDRosterDB`; `lucide@latest`; hardcoded palette; no guard/supabase | Delete (recommended) or fully wire |
| **F-13 (new)** Second IDB drift | P2 | **New** | `KlassKitFcPlayImgDB` missing from `KNOWN_APP_IDB_NAMES` | Register or document |
| **F-14 (new)** Dirty baseline hazard | P1 | **New** | 35 uncommitted paths; `docs/` untracked; README regenerated | Commit/stash before ratchets |
| **F-15 (new)** Hosting headers unknown | P2 | **New** | No `_headers`/`netlify.toml`/`vercel.json` in repo | Owner must name host for CSP work |

**Refuted/stale (do not repeat):** "supabase.js hard-depends on CDN"; "CI only checks a subset"; "7 Playwright specs / sample-only catalog"; "6 themes"; "SQL merely forgotten".

---

## 4. Risk ranking (for Phase 1 scope)

| Rank | Risk | Why it wins |
|---|---|---|
| 1 | **Uncommitted baseline** (F-14) | Ratchets, diffs, and `README`/CSS freshness checks are invalid until the tree is committed. Blocks everything else. |
| 2 | **XSS surface + no CSP** (F-02) | Teacher-imported JSON/localStorage tokens are a plausible exploit path; also blocks safe adoption of new CDN features. |
| 3 | **Palette drift** (F-01) | Declared non-negotiable is violated at scale; affects 10-theme product promise. Already partially in flight. |
| 4 | **Dependency drift** (F-05) | `@latest` = unreviewed code execution on every load; Babel-in-production is a correctness risk. |
| 5 | **Guard/orphan/IDB gaps** (F-04, F-12, F-13) | Small blast radius but cheap to close and cheap to regress. |
| 6 | **SQL provenance** (F-07) | Real DR/audit risk, but a process decision (D1), not code. |
| 7 | Perf/a11y/docs (F-08, F-09, F-10, F-11) | Real but lower urgency; measure before optimizing. |

---

## 5. Proposed Phase 1 task DAG

Sequenced so each task has disjoint file ownership and a single verification command. Max 3 parallel workers.

### Step 0 (blocking, no branch) — commit the working tree
- **T0** `chore: checkpoint in-flight printables theme batch + docs tooling`
  - Files: all 35 current changes + untracked `AGENTS.md`, `docs/`, `scripts/build-readme-library.mjs`, `tests/_migration-smoke.spec.js`, `.agents/state/`.
  - Accept: `git status` clean; CI green on the commit.
  - Verify: `npm run css:build && git diff --exit-code css/tailwind.generated.css && npm run docs:build && git diff --exit-code README.md`.
  - **Blocks all ratchet work.**

### Lane A — Guardrails (no overlap with B/C)
- **T1** `scripts/check-theme-tokens.mjs` + `scripts/theme-token-baseline.json`
  - Baseline from the **post-T0** tree. Fail only on increase.
  - Files: new script, baseline JSON, `.github/workflows/playwright.yml`.
- **T2** `scripts/check-external-deps.mjs`
  - Fail on `@latest`, duplicate lib versions, unpinned CDN, missing `integrity` (allowlist file with reasons).
  - Files: new script, allowlist, workflow.
- **T3** Strict guard mode in `scratch/check_guards.py` (`--strict`)
  - Require an actual `requireAuth/Pro/Admin(` call, resolve `<script src>`, documented exemptions with reason. Keep redirect-stub exemption.
  - Files: `scratch/check_guards.py`, workflow.

### Lane B — Correctness quick wins
- **T4** Resolve reserve page (**D4**): delete if orphan (evidence: 0 inbound refs), else load `supabase.js` + guard + register IDB.
- **T5** IDB registry drift: add `KlassKitFcPlayImgDB` (and backfill any future open) + a Node test that greps `indexedDB.open`/`DB_NAME` in `apps/` against the registry.
- **T6** Manifest + SW hygiene: fix description to 87; remove `./` precache entry (or replace with `./index.html`); confirm `bump.js` coverage.

### Lane C — Dependencies (touches app HTML only)
- **T7** Replace `lucide@latest` (6 pages) with `1.16.0`; evaluate `0.469.0` page for consolidation.
- **T8** Unify `canvas-confetti` → 1.9.3 (verify the 39 confetti call sites still behave) and Tone → one URL.
  - *Serialize with T7 if both touch the same DnD/printable pages; otherwise disjoint.*

### Gate
- All of T1–T8 merged; CI green; `git status` clean; baseline ratchets active.
- Do **not** start WS-03/WS-04 bulk work until T1/T2/T3 exist.

**Deferred from Phase 1 (with reasons):** WS-06 Supabase vendoring (F-03 refuted; only add the *fallback test*), CSP (needs host decision D7), theme bulk migration (only ratchet + continue the already-started printables batch), perf/a11y (need measurement first).

---

## 6. Owner decisions — updated

| ID | Status | New evidence | Recommendation |
|---|---|---|---|
| **D1** SQL source control | Open | 10 files / 0 tracked; intentionally ignored | Keep gitignored **only** with a documented encrypted backup + restore drill; otherwise move to tracked `supabase/migrations`. Timebox. |
| **D2** Theme scope | **Partly decided in flight** | Working tree already migrated 10 printables; counts dropped ~15% | Approve scope (b) root/admin/components + top 10 + ratchet, and **formalize** the in-flight printables batch as a PR. |
| **D3** CDN trust | Open | `supabase.js` already degrades safely; 0 SRI | SRI + pin for all libs; vendor only if offline-first is a product goal. Lower urgency than plan implied. |
| **D4** Reserve page | **Evidence now sufficient** | 0 inbound links; orphan; `lucide@latest`; no guard | **Delete.** |
| **D5** Threat model | Open | 99 pages share localStorage auth tokens; imports are user-supplied | Assume shared devices + public imports → F-02 stays P0. |
| **D6** Perf budgets | Open | 2.45 MB hub; no measurement yet | Measure in WS-07 before setting budgets. |
| **D7 (new)** Hosting | Open | No `_headers`/host config in repo | Name the host (Cloudflare Pages / Netlify / other) so CSP can be shipped correctly. |

---

## 7. Corrections to apply to `docs/REMEDIATION-PLAN.md`

1. §3 table: HTML `107 → 110`; unknown IDB `1 → 2`; add "working tree dirty, 35 paths" note; add palette `@HEAD` row.
2. §4: mark **F-03 Refuted**; adjust F-04 to "1 orphan page (10 others are redirect stubs)"; add F-12/F-13/F-14/F-15.
3. §5 WS-06: remove the "guard `supabase.js`" task (already done); keep the CDN-failure test and optional vendoring.
4. §5 WS-02.2: state the redirect-stub exemption explicitly, so implementers don't flag 10 false positives.
5. §6 Phase 1: insert **T0 commit-the-tree** as a hard prerequisite.
6. §11: add **D7 hosting**; update D2/D4 with new evidence.

---

## 8. Reviewer sign-off

- **Confirmed:** F-01, F-02, F-04 (1 page), F-05, F-06, F-07 (as decision), F-08, F-09, F-11.
- **Refuted:** F-03.
- **Adjusted:** IDB drift (2 names), HTML count (110), palette delta (HEAD vs tree).
- **New:** F-12 (orphan page), F-13 (second IDB), F-14 (dirty baseline), F-15 (host unknown).
- **Unclear:** F-10 (a11y unmeasured), CSP at the host layer.

**Recommendation:** Approve T0 immediately, then Phase 1 Lanes A–C. Treat F-02 as the top engineering risk after the baseline is committed. Do not expand scope to WS-03/04 bulk or WS-07/08 until the ratchets and measurements exist.
