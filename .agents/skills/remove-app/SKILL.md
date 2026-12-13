---
name: remove-app
description: Safely remove an app or page from KlassKit, cleaning up its directory, games.json entry, tests, hardcoded references, README, and sitemap without breaking the catalog.
---

# Remove App Skill

Cleanly decommission a KlassKit app or standalone page without leaving dangling references or breaking CI checks.

## 1. Locate & Audit References
1. Find the app's exact `id`, `category`, and `path` without reading `games.json`:
   ```bash
   npm run app:find -- <slug>
   ```
2. Search for any hardcoded references across the repo:
   ```bash
   grep -rn "<slug>" index.html hub.html sw.js js/ admin/ tests/ scripts/
   ```

## 2. Remove Files & References
1. Delete the app directory (e.g. `apps/<category>/<slug>/`) or target HTML page.
2. Remove the app's entry from `games.json` (and update `metadata.totalGames` to match the new `games` array length).
3. Remove or update any matching Playwright spec in `tests/` and any hardcoded links, precache entries, or special-case handlers found in Step 1 (`index.html`, `sw.js`, `js/`, `admin/`).

## 3. Regenerate & Verify
Rebuild generated catalog/SEO outputs and run fast verification:
```bash
npm run docs:build
node scripts/build-seo.mjs
npm run css:build
npm run check
npm run test:smoke
```
Confirm `git status` shows only the intended deletions and regenerated files (`games.json`, `README.md`, `sitemap.xml`, `css/tailwind.generated.css` if changed).
