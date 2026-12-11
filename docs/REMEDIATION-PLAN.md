# KlassKit Remediation — Neon Orchestra Brief & Work Plan

**Baseline:** `main` @ `023468b` · version `1.9.20` · 87 catalog modules · 2026-12-11
**Audience:** the Neon Orchestra (review agent → planning agent → parallel workers → verifier)
**Status:** proposed. Do not execute until Phase 0 review + owner decisions are complete.

---

## 0. Kickoff prompt (copy from here)

> You are the **Neon Orchestra Orchestrator** for the KlassKit repository.
>
> 1. Read, in this order: `AGENTS.md`, `GEMINI.md`, `STATE.md`, `docs/DEVELOPMENT.md`, `.agents/rules/frontend-apps.md`, `.agents/rules/testing.md`, then this file.
> 2. Treat this file as the working brief. Do **not** trust its numbers blindly: re-run the verification commands in §3 and mark every finding Confirmed / Refuted / Unclear.
> 3. Run **Phase 0 (Review)** only. Do not edit application code yet.
> 4. Produce `REVIEW.md` with: confirmed findings, refuted findings, missing findings, risks, and a proposed task DAG (task id, files, owner role, dependencies, acceptance criteria, verification command).
> 5. Stop and wait for the human owner to resolve decisions **D1–D6** in §11.
> 6. After approval, execute the phases in §7. One worker owns one task; never let two workers edit the same file. Verify every change with the commands in §8. Keep `STATE.md` under 40 lines and update it only on explicit checkpoint request.
>
> Hard rules: never edit `css/tailwind.generated.css` by hand; run `npm run css:build` when Tailwind classes change; use semantic theme tokens; every `apps/**/*.html` needs a real auth guard call; do not alter `bump.js` anchors, README counts, or `CACHE_NAME` except through `node bump.js`.

---

## 1. Mission

Reduce KlassKit’s largest correctness, security, maintainability, and consistency risks **without** changing the zero-build static architecture, breaking the 87 catalog modules, or regressing the 10 theme / light-dark experience.

**Non-goals:** framework migration, bundler introduction, backend rewrite, redesign, feature work, mass reformatting, or opportunistic refactors outside the task scope.

**Success looks like:**
- CI enforces the rules the repo claims to enforce.
- The frontend injection/supply-chain surface is inventoried and shrinking.
- Hardcoded palette usage is ratcheted downward instead of growing.
- Auth guards and storage isolation have no known gaps.
- CDN failure does not break Sandbox mode.
- Catalog, manifest, docs, and counts agree.

---

## 2. Read-first & hard constraints

### 2.1 Read-first

| File | Why |
|---|---|
| `AGENTS.md` | Non-negotiables |
| `GEMINI.md` | Canonical agent brief, commands, folder map |
| `STATE.md` | Current goal and completed work |
| `docs/DEVELOPMENT.md` | Boilerplate, catalog schema, storage conventions |
| `.agents/rules/frontend-apps.md` | Frontend/style/persistence rules by glob |
| `.agents/rules/testing.md` | Playwright conventions |
| `ref/` | Only when implementing the matching pattern |

### 2.2 Non-negotiables (from repo)

- **Never** edit `css/tailwind.generated.css`; run `npm run css:build` and commit the regenerated file.
- Use **semantic theme tokens** (`bg-canvas`, `bg-card`, `bg-surface-muted`, `text-ink`, `text-ink-muted`, `border-line`, `border-line-muted`, `shadow-hard*`, `.btn-chunky`, `on-*`, `*-ink`). No hardcoded slate/gray/white/black palette classes for theme chrome; all **10 themes** + dark must render.
- Every `apps/**/*.html` needs an auth guard (`requireAuth` / `requirePro` / `requireAdmin`) that is **actually invoked**.
- Vanilla HTML/CSS/ES6+; no bundler/framework.
- Structured state in `localStorage`; binary media in IndexedDB or `uploadMedia()`; never put `data:` URLs or >10 KB strings into `saveProgress()`.
- Preserve `bump.js` anchors in `README.md` and `CACHE_NAME` in `sw.js`.
- Prefer existing shared components: `KlassKitSets`, `KlassKitBulkImport`, `KlassKitMediaInput`, `input-modal`, `worksheet-view`, `app-bootstrap`, `?player` BroadcastChannel pattern.
- Tests: deterministic setup; web-first locators; no fixed `waitForTimeout`.

---

## 3. Verified baseline (re-verify before planning)

All numbers below were measured on the baseline commit. Commands are in §8.1.

| Signal | Value | Notes |
|---|---:|---|
| Catalog modules | **87** | `game` 34, `tool` 22, `printable` 22, `myspace` 5, `workshop` 4; 11 `pro` |
| Catalog integrity | **0** missing paths, **0** duplicate IDs | `games.json` self-consistent |
| HTML files under `apps/` | **107** | 84 catalogued + 23 sub-pages/editors |
| Test files / specs / test cases | **31 / 30 / ~89** | `catalog.spec.js` loads all 87 apps by category |
| Playwright projects | 3 browsers | `test:chromium` is the fast loop |
| `innerHTML` uses | **~1,043** | apps 893, js 56, admin 60, components 34 |
| Inline event-handler attributes | **2,329** | app HTML |
| External CDN `<script>` tags | **297** | apps |
| External scripts with SRI | **0** | no `integrity=` |
| CSP configured in repo | **0** | hosting may add one; unverified |
| `bg-slate-*` / `text-slate-*` / `text-white` | **3,031 / 2,219 / 1,884** | app HTML+JS; inventory, not all wrong |
| `text-white` in Hub/root | 3 (`hub.html`) | root pages are mostly clean |
| `lucide@latest` pages | **6** | all DnD pages + worksheet-maker |
| `lucide` versions | 1.16.0 ×93, 0.469.0 ×1, latest ×6 | drift |
| `canvas-confetti` versions | 1.6.0 ×39, 1.9.3 ×2 | drift |
| `tone` URLs | 2 URLs, same 14.8.49 | normalize |
| React dev + Babel standalone | **1 page** | `apps/games/dnd/pages/dnd-print/index.html` |
| Pages loading Supabase SDK | **99** | all pinned `2.105.4` |
| Unguarded pages (actual call check) | **1** | `apps/games/dnd/pages/character/reserve/index.html` |
| IndexedDB names vs registry | 32 vs 40; 1 missing | `DnDRosterDB` not in `KNOWN_APP_IDB_NAMES` |
| SQL files local / tracked | **10 / 0** | gitignored intentionally per `GEMINI.md`; see D1 |
| Shared component adoption | sets 62, bulk-import 45, input-modal 46, media-input 16, worksheet-view 9, app-bootstrap **1** | of 107 pages |
| Theme init | `theme-init.js` 47; inline theme sync 22 | drift |
| Inline styles | 50 files / 70 `<style>` blocks | |
| Largest JS | clock 163 KB, roar-snore art 153 KB, chutes-ladders 140 KB | maintainability hotspots |
| Manifest description | “75+ interactive classroom tools…” | stale vs 87 |
| SW precache | 54 entries; `./` is not a file | quirk |

> If a number differs by >10% from the table, update the baseline in `REVIEW.md` and re-scope.

---

## 4. Findings ledger

| ID | Severity | Finding | Evidence | Confidence | Decision |
|---|---|---|---|---|---|
| F-01 | P0 | Theme-token non-negotiable is widely violated | 3,031 `bg-slate-*`, 2,219 `text-slate-*`, 1,884 `text-white`, 49+ inline hex in apps | High | D2 |
| F-02 | P0 | Large unaudited XSS surface; no CSP/SRI | ~1,043 `innerHTML`, 2,329 inline handlers, 297 CDN scripts, 0 SRI, 0 CSP | High | D3, D5 |
| F-03 | P1 | `supabase.js` hard-depends on CDN at top level | `const { createClient } = supabase`; 99 pages load SDK | High | D3 |
| F-04 | P1 | Guard check is presence-based; one real unguarded page | `scratch/check_guards.py`; reserve page; `DnDRosterDB` missing from registry | High | D4 |
| F-05 | P1 | Dependency/version drift | `lucide@latest` ×6, 0.469 ×1, confetti 1.6/1.9, 2 Tone URLs, React dev + Babel | High | D3 |
| F-06 | P1 | Shared infrastructure adoption uneven | `app-bootstrap` 1; inline theme 22; 70 inline `<style>` blocks | High | — |
| F-07 | P2 | Schema/migrations not in source control | 10 SQL files, 0 tracked; intentional per brief | High | D1 |
| F-08 | P2 | Manifest/docs drift | manifest “75+” vs 87; GEMINI says 29 specs, actual 30 | High | — |
| F-09 | P2 | Hub first-load weight | ~2.4 MB referenced assets; 279 KB Tailwind; eager hero images | Medium | D6 |
| F-10 | P2 | Accessibility unmeasured | no axe checks; prior scan found images without `alt` | Medium | — |
| F-11 | P2 | No lint/format enforcement | no ESLint/Prettier config | High | — |

**Refuted / stale from earlier analysis (do not repeat):**
- “CI only syntax-checks a subset”: **refuted** — CI now runs `node --check` across `js admin/js components apps tests`.
- “Only 7 Playwright specs / sample-only catalog”: **refuted** — 30 specs; `catalog.spec.js` loads all 87 apps by category.
- “6 themes”: **refuted** — repo documents 10 themes.
- “SQL simply forgot to commit”: **not confirmed** — `GEMINI.md` says gitignored intentionally. Treat as a decision, not a bug.

---

## 5. Workstreams

Each workstream is independently shippable. Tasks use `WS-xx.y` IDs and must have one owner and one verification command.

### WS-01 — Guardrails & CI ratchets (P0, small, low risk)

**Goal:** make the repo’s stated rules machine-enforced before fixing the backlog.

| Task | Work | Acceptance |
|---|---|---|
| WS-01.1 | Add `scripts/check-theme-tokens.mjs`: scan app/component/root HTML+JS for forbidden palette classes and raw theme-chrome hex; support a checked-in `scripts/theme-token-baseline.json` with per-file counts. Exit non-zero when a count **increases**. | Script runs on repo; baseline committed; CI step added. |
| WS-01.2 | Add `scripts/check-external-deps.mjs`: fail on `@latest`, unpinned major URLs, duplicate library versions, and CDN scripts without `integrity` (allowlist for intentional exceptions). | Pinned-only rule enforced; allowlist documented. |
| WS-01.3 | Strengthen auth guard check: resolve each `<script src>`, ignore definition-only files, require an actual `requireAuth/Pro/Admin(` call in the page or its own scripts; support explicit exemptions with a reason. | New strict mode passes on repo except documented exemptions; add unit fixtures. |
| WS-01.4 | Fix `manifest.json` description/count and clean the SW precache `./` entry. | Manifest says 87; SW precache entries all exist; `bump.js` still works. |
| WS-01.5 | Add these checks to `.github/workflows/playwright.yml` before Playwright. | CI is green on a no-op PR. |

**Verification:** `node scripts/check-theme-tokens.mjs && node scripts/check-external-deps.mjs && python3 scratch/check_guards.py --strict`

**Risk:** false positives. Mitigation: baseline + allowlist, ratchet only.

---

### WS-02 — Auth & storage correctness (P0/P1, small, low risk)

| Task | Work | Acceptance |
|---|---|---|
| WS-02.1 | Decide fate of `apps/games/dnd/pages/character/reserve/index.html`. If dead: delete. If kept: load `supabase.js`, add a real guard, and add `DnDRosterDB` to `KNOWN_APP_IDB_NAMES`. | No unguarded catalog/sub-page; no unknown IDB names. |
| WS-02.2 | Add a Playwright/Node test asserting every `apps/**/*.html` actually calls a guard (allowlist only documented redirect stubs). | Test fails if a new page omits the call. |
| WS-02.3 | Add a test that every `indexedDB.open(<name>)`/`DB_NAME` in `apps/` is covered by `KNOWN_APP_IDB_NAMES` or the cloud prefix. | Registry drift caught in CI. |

**Verification:** `python3 scratch/check_guards.py --strict` + targeted Playwright.

---

### WS-03 — Frontend security hardening (P0/P1, large, medium risk)

**Goal:** shrink the injection surface and make CDN trust explicit, without a big-bang rewrite.

| Task | Work | Acceptance |
|---|---|---|
| WS-03.1 | Inventory `innerHTML` assignments into: static markup, escaped interpolation, unescaped user data. Start with import/export + shared components: `components/bulk-import-modal.js`, `components/sets-library.js`, `components/worksheet-view.js`, `components/media-input.js`, `apps/worksheets/*`, `apps/printables/*` editors. | `docs/security/innerhtml-inventory.md` with triage and top sinks. |
| WS-03.2 | Centralize one safe-rendering helper (or reuse an existing one) and adopt it in the highest-risk import paths. Prefer `textContent`/DOM construction; never build HTML from imported JSON without escaping. | New tests with hostile JSON fixtures prove no script execution. |
| WS-03.3 | Add SRI or vendor the critical CDN scripts (Supabase SDK first, then Lucide/Tone/confetti). Coordinate with D3. | All external scripts either carry `integrity` or are vendored. |
| WS-03.4 | Add a report-only CSP in the host header file (Cloudflare Pages `_headers` if applicable) after inventory; collect violations from the smoke suite; then enforce. | Report-only deployed; no critical violations on hub/admin/top apps. |
| WS-03.5 | Reduce inline handlers opportunistically in files already being edited; do not mass-rewrite. | No increase in inline-handler count; ratchet in WS-01.1. |

**Verification:** hostile-import Playwright tests; CSP report; `npm run test:chromium`.

---

### WS-04 — Theme-token migration (P0/P1, very large, medium risk)

**Goal:** bring the codebase back under the declared semantic-token rule, safely and incrementally.

| Task | Work | Acceptance |
|---|---|---|
| WS-04.1 | Produce a mapping table (slate/white/black → `canvas/card/surface/ink/line/on-*`) and a per-file inventory, sorted by count. | `docs/security/theme-token-inventory.md` committed. |
| WS-04.2 | Fix root shells first: `hub.html`, `admin/index.html`, `components/*`, `js/*`. | Root/admin/components have 0 forbidden theme-chrome classes. |
| WS-04.3 | Migrate top 10 offenders in batches (clock, my-space/class, text-workshop, image-workshop, lesson-note, quiz-block, youtube, presentation-maker + simple, chutes-ladders, tenses-101). | Each batch: visual check in light/dark + 2 themes; counts drop; no behavior change. |
| WS-04.4 | Audit print/canvas/SVG exceptions; allowlist only where tokens cannot apply, with a code comment. | Allowlist entries justified. |
| WS-04.5 | Add a Playwright theme-matrix smoke: hub + 3 representative apps × {legacy light, legacy dark, paper, nusantara, earthy} — assert no unreadable computed contrast or console errors. | Test passes; no hardcoded chrome remains in scope. |

**Rules:** no blind search/replace; `text-white` → `text-on-*` depends on the background; verify contrast. Never edit generated CSS manually; run `npm run css:build` and commit the result.

**Verification:** `npm run css:build && git diff --exit-code css/tailwind.generated.css` after committing the build; `npm run test:chromium`.

---

### WS-05 — Dependency & PWA hygiene (P1/P2, small/medium)

| Task | Work | Acceptance |
|---|---|---|
| WS-05.1 | Replace `lucide@latest` (6 pages) with `lucide@1.16.0`; consolidate `0.469.0` if compatible. | No `@latest`; one Lucide version. |
| WS-05.2 | Consolidate `canvas-confetti` to one version and `tone` to one URL; test sound/confetti apps. | One version each; apps smoke-clean. |
| WS-05.3 | Remove React dev + `@babel/standalone` from `dnd-print`: precompile JSX or rewrite that page in vanilla/lucide. | No `react.development`/Babel in production; print output verified. |
| WS-05.4 | Make `manifest.json` and `sw.js` counts/entries correct; ensure `bump.js` covers the manifest description if possible. | Manifest matches 87; SW precache clean. |

**Verification:** `node scripts/check-external-deps.mjs`; targeted DnD + soundboard + confetti specs.

---

### WS-06 — Resilience to CDN/SDK failure (P1, small/medium)

| Task | Work | Acceptance |
|---|---|---|
| WS-06.1 | Harden `supabase.js`: guard `typeof supabase === 'undefined'`; do not throw at top level; expose stubs or clear errors; sandbox must still work. | A page in sandbox mode loads and `requireAuth()` resolves with SDK unavailable. |
| WS-06.2 | Vendor the Supabase SDK locally (preferred) or add SRI + ensure the SW caches it; update all 99 pages consistently via a script. | Offline/CDN-blocked sandbox test passes. |
| WS-06.3 | Add a Playwright test that aborts the CDN route and asserts no `pageerror` and a usable sandbox UI. | Test is part of core-infrastructure suite. |

**Verification:** `npx playwright test tests/core-infrastructure.spec.js --project=chromium`.

---

### WS-07 — Performance budgets (P2, medium)

| Task | Work | Acceptance |
|---|---|---|
| WS-07.1 | Measure hub + top 5 apps: transfer size, LCP, CLS, TBT on throttled Chromebook profile (Playwright/Lighthouse). | Baseline report committed. |
| WS-07.2 | Reduce hub hero weight: lazy/responsive hero images, `fetchpriority`, avoid eager non-critical previews. | LCP/transfer improves vs baseline; no layout shift. |
| WS-07.3 | Evaluate Tailwind CSS size (279 KB) and page-level payload; split only if measurement justifies it. | Decision documented; no speculative refactor. |
| WS-07.4 | Refactor a monolith only when touching it for another task (clock, roar-snore art, chutes-ladders). | Smaller diff, tests still pass. |

**Verification:** performance report + `npm run test:chromium`.

---

### WS-08 — Accessibility (P2, medium)

| Task | Work | Acceptance |
|---|---|---|
| WS-08.1 | Add axe-core smoke for `hub.html`, `admin/index.html`, and 3 representative apps. | No serious/critical violations. |
| WS-08.2 | Fix missing `alt`, focus traps/return focus in shared modals, and keyboard reachability in changed components. | axe clean; manual keyboard pass. |
| WS-08.3 | Verify `prefers-reduced-motion` and dark/light contrast on changed surfaces. | No regressions. |

**Verification:** axe Playwright spec + manual checklist.

---

### WS-09 — Test coverage (P1/P2, small/medium)

| Task | Work | Acceptance |
|---|---|---|
| WS-09.1 | Keep `catalog.spec.js` as the all-87 load smoke; add assertions for no console errors and no local 404s if not already covered. | All 87 pages load cleanly. |
| WS-09.2 | Add strict guard, IDB registry, dependency-pin, CDN-failure, theme-matrix, and axe tests from WS-01/02/04/06/08. | All new tests pass in Chromium; CI time reasonable. |
| WS-09.3 | Update `GEMINI.md`/`README.md`/`DEVELOPMENT.md` counts and commands when tests/components change. | Docs match reality. |

**Verification:** `npm run test:chromium` + `npm run test:smoke`.

---

### WS-10 — Documentation & checkpoint (P2, small)

| Task | Work | Acceptance |
|---|---|---|
| WS-10.1 | Update `GEMINI.md` (29→30 specs, component list, counts), `README.md` via existing scripts where applicable, and `STATE.md` only on checkpoint request. | Docs consistent; `STATE.md` <40 lines. |
| WS-10.2 | Record owner decisions D1–D6 and outcomes. | Decision log updated. |

**Verification:** `node bump.js patch --dry-run`; doc diff review.

---

## 6. Execution phases & gates

| Phase | Contents | Gate |
|---|---|---|
| **0. Review** | Orchestrator re-runs §8.1; creates `REVIEW.md`; confirms/refutes findings; drafts DAG. No code. | Human resolves D1–D6. |
| **1. Guardrails + quick wins** | WS-01, WS-02, WS-05.1/.2, WS-10.1. | CI green; no behavior change; baseline ratchets active. |
| **2. Security + resilience** | WS-03.1/.2/.3, WS-06, WS-09 new tests. | Hostile-import tests pass; sandbox works with CDN blocked; SRI/vendor done. |
| **3. Theme migration** | WS-04 in batches. | Counts drop; theme matrix passes; generated CSS in sync. |
| **4. Perf + a11y + docs** | WS-07, WS-08, remaining WS-09/10. | Budgets/report; axe clean; docs accurate. |
| **5. Release** | Full release checklist. | All gates green; owner sign-off. |

Do not start Phase 3 before Phase 1 ratchets exist, or the backlog will regrow while it is being fixed.

---

## 7. Orchestration protocol (Neon Orchestra)

### 7.1 Roles

| Role | Responsibilities | May edit? |
|---|---|---|
| Orchestrator | Owns the DAG, assigns tasks, enforces gates, resolves conflicts | No app code |
| Reviewer | Re-verifies findings, challenges severity, finds missing risks | No |
| Planner | Turns confirmed findings into tasks with files/acceptance/verification | Docs only |
| Worker | Implements exactly one task; runs its verification; reports diff | Only task-owned files |
| Verifier | Runs full checks, inspects diffs, checks theme matrix and generated CSS | No (read-only) |

### 7.2 Parallelization rules

- **One task → one worker → one branch/worktree.** Suggested branch: `remediation/WS-xx.y-short-slug`.
- **Disjoint file ownership.** If two tasks touch the same file, serialize them. Shared files (`supabase.js`, `sw.js`, `manifest.json`, `games.json`, `css/tailwind.input.css`, `js/theme-init.js`, `components/*`) require an explicit lock/turn.
- **Maximum parallelism:** 3–4 workers. More increases merge/conflict cost in a no-bundler repo.
- **No drive-by edits.** A worker may not reformat or “fix” unrelated code. If it spots an issue, file it as a new finding for the Reviewer.
- **Generated CSS:** only workers who change Tailwind classes run `npm run css:build`; they must commit the regenerated file. Others must not touch it.
- **Version/count changes:** only the WS-10 owner runs `node bump.js`; no one edits `CACHE_NAME`, README count anchors, or `games.json` metadata ad hoc.

### 7.3 Commit & PR rules

- Conventional commits: `fix(security): ...`, `chore(ci): ...`, `refactor(theme): ...`.
- One logical change per commit; mention task ID in the body.
- PR description must include: task ID, files, verification commands/results, screenshots for visual changes, and rollback notes.
- Never force-push `main`; use PRs.

### 7.4 Checkpoints

- On explicit checkpoint request, use the `checkpoint` skill to rewrite `STATE.md` (<40 lines) with current goal, completed, in progress, next steps.
- Do not update `STATE.md` after every task; it is session state, not a changelog.

---

## 8. Verification

### 8.1 Baseline re-verification (Phase 0)

```bash
# Repo/version/catalog
git log --oneline -5
node -e "const g=require('./games.json');console.log(g.version,g.games.length,g.metadata.totalGames)"
node -e "const p=require('./package.json');console.log(p.version)"

# Integrity
python3 scratch/check_guards.py
grep -R "lucide@latest" -l apps --include=*.html
grep -RhoE "canvas-confetti@[0-9.]+" apps --include=*.html | sort | uniq -c
grep -RhoE "lucide@[0-9a-zA-Z.]+" apps --include=*.html | sort | uniq -c

# Surface inventory (counts, not decisions)
grep -rn --include=*.js "innerHTML" apps components js admin | wc -l
grep -rhoE 'on(click|change|input|submit|keydown|keyup|load|error|pointerdown|touchstart)="' apps --include=*.html | wc -l
grep -rhoE '<script[^>]*src="https://[^"]+"' apps --include=*.html | wc -l
grep -rhoE '<script[^>]*src="https://[^"]+"[^>]*integrity=' apps --include=*.html | wc -l
```

### 8.2 Per-task minimum

```bash
node --check <changed-js>
npm run css:build && git diff --exit-code css/tailwind.generated.css   # only if classes changed
python3 scratch/check_guards.py                                        # unaffected or stricter
npx playwright test <targeted-spec> --project=chromium --workers=2
```

### 8.3 Pre-merge / release

```bash
npm run test:smoke
npm run test:chromium
python3 scratch/check_guards.py
npm run css:build && git diff --exit-code css/tailwind.generated.css
node bump.js patch --dry-run
```

---

## 9. Definition of done

A task is done only when:

- [ ] Scope matches the task; no unrelated edits.
- [ ] Acceptance criteria in §5 are met.
- [ ] Verification commands pass and results are pasted into the PR.
- [ ] New behavior has a test (or a documented reason it cannot be tested).
- [ ] `css/tailwind.generated.css` is regenerated and committed **only** by the task that changed classes.
- [ ] No new hardcoded palette classes; theme-token baseline did not increase.
- [ ] No `@latest` dependency added; no unpinned CDN script added.
- [ ] Every touched `apps/**/*.html` still has a real guard call.
- [ ] Docs/counts updated if the change alters them.
- [ ] Reviewer/Verifier sign-off recorded.

---

## 10. Risks & rollback

| Risk | Mitigation |
|---|---|
| Theme migration changes visual hierarchy | Batch by app; screenshot light/dark + 2 themes; no blind sed; revert batch on regression |
| Security changes break imports | Hostile + happy-path fixtures; feature-flag or stage per component |
| Vendoring SDK changes 99 pages | Script the rewrite; test one page per category first; keep CDN fallback until verified |
| CSP blocks inline scripts | Report-only first; collect violations; enforce after handler cleanup |
| CI ratchets block unrelated work | Baseline + allowlist; only fail on increases; document how to update intentionally |
| Parallel workers conflict | Disjoint ownership, locks for shared files, max 3–4 workers |
| SQL decision stalls | Timebox D1; proceed with non-SQL work in parallel |

Rollback: each workstream is independently revertible; never combine a security fix and a theme migration in one commit.

---

## 11. Owner decisions required (D1–D6)

| ID | Decision | Options | Recommendation |
|---|---|---|---|
| D1 | SQL/migrations source control | (a) keep gitignored + encrypted/private backup, (b) commit to private repo, (c) move to `supabase/migrations` and track | (c) if collaboration/DR matters; otherwise (a) with a documented restore drill |
| D2 | Theme migration scope | (a) all 107 pages, (b) root/admin/components + top 10 apps + ratchet, (c) new code only | (b): fix high-traffic + ratchet to stop growth |
| D3 | CDN trust model | (a) SRI on pinned CDN, (b) vendor critical libs locally, (c) both | (c): vendor Supabase SDK, SRI the rest |
| D4 | DnD reserve page | (a) delete if orphan, (b) guard + register `DnDRosterDB` | Verify links first; delete if truly orphan |
| D5 | Threat model | (a) personal/classroom only, (b) shared devices/multi-tenant cloud, (c) public content imports | At least (b)+(c); informs XSS/CSP urgency |
| D6 | Performance budgets | Set after WS-07.1 baseline | Budget LCP/transfer after measuring, not before |

---

## 12. Copy-paste role prompts

### 12.1 Reviewer

> You are the **Reviewer** for KlassKit. Read `AGENTS.md`, `GEMINI.md`, `STATE.md`, `docs/DEVELOPMENT.md`, `.agents/rules/*.md`, and `docs/REMEDIATION-PLAN.md`. Re-run the §8.1 commands. For every finding in §4, mark **Confirmed / Refuted / Unclear** with exact evidence (file:line, count, command output). Add any missing high-severity finding. Do not edit application code. Output `REVIEW.md` with: confirmed findings, refuted findings, new findings, severity changes, open decisions, and a risk-ranked shortlist for Phase 1. Stop after writing the review.

### 12.2 Planner

> You are the **Planner** for KlassKit. Input: `REVIEW.md` + `docs/REMEDIATION-PLAN.md`. Produce a task DAG for Phase 1 only, then a backlog for later phases. Each task must include: ID, goal, exact files, approach, acceptance criteria, verification command, dependencies, owner role, and whether it touches shared files. Respect disjoint file ownership and the max-3–4 worker limit. Do not edit app code. Output `PLAN-PHASE-1.md`. Stop for approval.

### 12.3 Worker (template)

> You are a **Worker** on task `<WS-xx.y>`. Read `AGENTS.md`, `GEMINI.md`, `STATE.md`, the relevant `.agents/rules` file, and the task in `PLAN-PHASE-1.md`. Implement **only** this task; do not reformat or fix unrelated code. Follow semantic-token and shared-component rules. Run the task’s verification commands and paste results. If Tailwind classes changed, run `npm run css:build` and include the regenerated file. If you discover a new issue, report it instead of fixing it. Output: summary, files changed, verification output, risks, and rollback note.

### 12.4 Verifier

> You are the **Verifier** for KlassKit. Given a branch and task ID, run the task’s verification plus `npm run test:smoke`, `python3 scratch/check_guards.py`, and the generated-CSS diff check. Inspect the diff for scope creep, hardcoded palette classes, new unpinned CDN scripts, and missing guard calls. For visual changes, check light/dark + 2 themes. Report **PASS / FAIL** with exact command output and blocking issues. Do not edit code.

---

## 13. Suggested first three PRs

1. **PR-1 (WS-01 + WS-02):** guardrails, strict guard check, manifest/SW cleanup, reserve-page decision. Low risk, immediate value.
2. **PR-2 (WS-05.1/.2 + WS-06):** pin Lucide/confetti/Tone, harden/vendor Supabase, add CDN-failure test. Medium risk, high resilience value.
3. **PR-3 (WS-04.1/.2):** theme-token inventory + root/admin/components migration. Establishes the ratchet and proves the approach before the app batches.
