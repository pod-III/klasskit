---
name: implement-app
description: Implement an attached HTML/prototype file as a KlassKit activity module with theme tokens, auth guard, catalog registration, and verification.
---

# Implement App Skill

Convert an attached standalone HTML/prototype file into a compliant KlassKit module without unnecessary repo exploration.

## 1. Classify & Check Collision
1. Pick `category` (`printable` | `tool` | `game` | `workshop` | `myspace`), `slug` (kebab-case), and access guard (`requireAuth` | `requirePro` | `requireAdmin`).
2. Check for existing IDs/paths without reading `games.json`:
   ```bash
   npm run app:find -- <slug>
   ```

## 2. Scaffold `apps/<category>/<slug>/`
Read `docs/DEVELOPMENT.md` (Section 2 boilerplate) and `docs/COMPONENT-APIS.md` (if using shared components) instead of scanning existing apps or full `components/*.js` sources.

Split the attached prototype into:
- `index.html`:
  - Remove any `cdn.tailwindcss.com` script or inline Tailwind config.
  - Include `../../../js/theme-init.js`, `../../../css/tailwind.generated.css`, `../../../css/base.css`, `../../../css/components.css`, `./style.css`, `/supabase.js`, Lucide (`lucide@1.16.0`), `./script.js`, and `/js/analytics.js`.
  - For printables, also link `../../../css/klasskit-print.css`.
  - Call `await requireAuth()` (or `requirePro()` / `requireAdmin()`) on `DOMContentLoaded`.
- `style.css`:
  - Replace hardcoded palette colors (`bg-slate-*`, `text-white`, raw hex chrome) with semantic tokens (`bg-canvas`, `bg-card`, `bg-surface-muted`, `text-ink`, `text-ink-muted`, `border-line`, `border-line-muted`, `shadow-hard*`, `.btn-chunky`, `--on-*` / `--*-ink`).
  - Ensure all 10 themes + light/dark modes render cleanly.
- `script.js`:
  - Use Lucide icons (`<i data-lucide="..."></i>` + `lucide.createIcons()`).
  - Keep structured state in `localStorage` and binary/image data in `IndexedDB` or `uploadMedia()` (never `data:` URLs or >10 KB strings in `saveProgress()`).
  - Reuse `KlassKitSets`, `KlassKitBulkImport`, `KlassKitMediaInput`, `showInputModal`/`showConfirmModal`, and `worksheet-view.js` where applicable.
  - **Quick / Custom Mode (when the app has rich setup/options):**
    - Default to `Quick` mode (`localStorage` key `kk_<slug>_mode`), with a top-center `Quick` | `Custom` pill styled with semantic 10-theme tokens (`bg-card`, `border-line`, `text-ink`, `--on-*`).
    - In `Quick` mode, hide sidebars/advanced panels and show a compact, `1366×768` desktop/projector/TV-friendly layout: one forgiving input, ≤2 core controls, and one primary CTA.
    - **State handoff:** Sync entered items/values when switching `Quick` → `Custom` so users never re-enter data.

## 3. Register & Sync
1. Add the module entry to `games.json` (schema in `docs/DEVELOPMENT.md` Section 3; set `"pro": true` if `requirePro()`).
   - Set `"color"` to match the app's `category`: `game` → `"text-green"`, `tool` → `"text-blue"`, `printable` → `"text-orange"`, `workshop` → `"text-pink"`.
2. Rebuild generated assets:
   ```bash
   npm run css:build
   npm run docs:build
   node scripts/build-seo.mjs
   ```

## 4. Verify
Run checks in order of speed:
```bash
node --check apps/<category>/<slug>/script.js
npm run check
npm run test:smoke
```
If adding a dedicated Playwright spec in `tests/`, run it with:
```bash
npx playwright test tests/<slug>.spec.js --project=chromium --reporter=line --max-failures=1
```
