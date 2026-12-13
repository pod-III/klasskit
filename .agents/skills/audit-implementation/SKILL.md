---
name: audit-implementation
description: Audit and verify an externally implemented KlassKit page/app against repo rules, theme tokens, auth guards, catalog registration, and automated checks.
---

# Audit Implementation Skill

Double-check an app or page implemented outside this session (e.g. by another agent or manual edit) and report any gaps or fix them cleanly.

## 1. Locate Target
1. Find the app entry without reading `games.json`:
   ```bash
   npm run app:find -- <slug>
   ```
2. Inspect only the target files (`index.html`, `style.css`, `script.js`, and any matching test in `tests/`).

## 2. Static Checklist
Verify every item against the target files:
- **Auth Guard:** Calls `requireAuth()`, `requirePro()`, or `requireAdmin()` on load, matching `"pro"` / `"adminOnly"` in `games.json`.
- **Styles & Head:** Loads `../../../js/theme-init.js`, `../../../css/tailwind.generated.css`, `../../../css/base.css`, `../../../css/components.css`, `./style.css`, `/supabase.js`, and Lucide (`lucide@1.16.0`). No `cdn.tailwindcss.com`.
- **Semantic Tokens & Soft Brutalism:** Uses `bg-canvas`, `bg-card`, `bg-surface-muted`, `text-ink`, `text-ink-muted`, `border-line`, `border-line-muted`, `shadow-hard*`, `.btn-chunky`, `Fredoka`/`Nunito`/`JetBrains Mono`, and Lucide `<i data-lucide="...">` icons. No hardcoded `bg-slate-*`, `text-white`, `dark:bg-*`, or raw hex chrome.
- **Storage Safety:** Structured state in `localStorage`; images/blobs in `IndexedDB` or `uploadMedia()`; no `data:` URLs or >10 KB strings in `saveProgress()`.
- **Catalog & Generated Docs:** Registered in `games.json` with valid `category`, `path`, and `guide`; if missing or stale, update `games.json` and run `npm run docs:build` + `node scripts/build-seo.mjs`.
- **Printables (if applicable):** Links `../../../css/klasskit-print.css` and preserves `#print-area` / `worksheet-view.js` hooks.

## 3. Run Automated Verification
```bash
node --check apps/<category>/<slug>/script.js
npm run css:build
npm run check
npm run test:smoke
```
If a dedicated spec exists in `tests/`, also run:
```bash
npx playwright test tests/<slug>.spec.js --project=chromium --reporter=line --max-failures=1
```

## 4. Report Concisely
Return a compact Pass / Fail checklist citing only observed file paths, line numbers, and command outputs. If fixes are requested, apply them and re-run `npm run check` + `npm run test:smoke`.
