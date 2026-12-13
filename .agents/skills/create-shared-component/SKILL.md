---
name: create-shared-component
description: Design and implement a reusable KlassKit UI or utility component in components/ following repo IIFE conventions, theme tokens, API documentation, and verification.
---

# Create Shared Component Skill

Build a reusable no-build component in `components/<name>.js` for KlassKit apps without scanning unrelated modules.

## 1. Check Existing Components First
Read [docs/COMPONENT-APIS.md](file:///home/fahrul/Programming/klasskit/docs/COMPONENT-APIS.md) (and `ref/` only if implementing a documented pattern like `ref/broadcast_channel_pattern.md` or `ref/modal_toast_pattern.md`) to avoid duplicating existing helpers (`KlassKitSets`, `KlassKitBulkImport`, `KlassKitMediaInput`, `input-modal`, `KlassKitBootstrap`, `worksheet-view`).

## 2. Design & Implement `components/<kebab-name>.js`
Follow KlassKit's vanilla IIFE pattern:
- **Wrapper:** `(function (global) { 'use strict'; ... global.KlassKit<PascalName> = { ... }; })(typeof window !== 'undefined' ? window : globalThis);`
- **No-build & safe:** Zero bundler/ESM `import` syntax; guard `document`/`window` access cleanly.
- **Styling:**
  - Use semantic theme tokens (`bg-canvas`, `bg-card`, `bg-surface-muted`, `text-ink`, `text-ink-muted`, `border-line`, `border-line-muted`, `shadow-hard*`, `.btn-chunky`, `--on-*` / `--*-ink`) so all 10 themes and light/dark modes work automatically.
  - If injecting component CSS, guard with a unique `<style id="kk-<name>-styles">` element so repeated mounts stay idempotent.
- **Icons & XSS safety:**
  - Use Lucide icons (`<i data-lucide="..."></i>`) and hydrate safely (`global.lucide?.createIcons?.({ root })`).
  - Escape untrusted strings before `innerHTML` interpolation.
- **Lifecycle & Cleanup:**
  - Expose clean controller methods (`destroy()`, `render()`, `update()`, etc.) and avoid leaking duplicate global listeners.
- **Catalog / Bootstrap:**
  - If Tailwind classes were added inside `components/`, run `npm run css:build`.

## 3. Document & Wire
1. Add a concise entry (global name, config keys, returned methods) to [docs/COMPONENT-APIS.md](file:///home/fahrul/Programming/klasskit/docs/COMPONENT-APIS.md) so future sessions do not need to read the full component source.
2. If migrating or wiring into an app, load `<script defer src="../../../components/<kebab-name>.js"></script>` before `./script.js`.

## 4. Verify
```bash
node --check components/<kebab-name>.js
npm run check
npm run test:smoke
```
If testing a specific consumer app or new spec, run:
```bash
npx playwright test tests/<spec>.spec.js --project=chromium --reporter=line --max-failures=1
```
