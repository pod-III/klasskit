---
trigger: glob
globs: "**/apps/**/*.html, **/apps/**/*.css, **/apps/**/*.js, **/components/**/*.js, **/js/**/*.js, **/admin/**/*.js, **/*.html, **/css/tailwind.input.css"
---

# Frontend & Apps Conventions

- **Stack:** Vanilla HTML/CSS/ES6+ JS, no bundler or framework. Tailwind CSS v3 is compiled from `css/tailwind.input.css` to `css/tailwind.generated.css`.
- **Styling:** Use semantic theme tokens only: `bg-canvas`, `bg-card`, `bg-surface-muted`, `text-ink`, `text-ink-muted`, `border-line`, `border-line-muted`, `shadow-hard*`, `.btn-chunky`, plus the `on-*` / `*-ink` contrast tokens. Never use hardcoded slate/palette classes (`bg-slate-*`, `text-white`, `dark:bg-slate-800`) or raw hex for theme chrome; all 10 themes and both light/dark modes must render.
- **Build:** Run `npm run css:build` after adding or changing Tailwind classes. Never edit `css/tailwind.generated.css` manually.
- **New app:** Follow the canonical boilerplate in `docs/DEVELOPMENT.md`; load `js/theme-init.js`, precompiled CSS, `supabase.js`, Lucide, and an auth guard (`requireAuth` / `requirePro` / `requireAdmin`).
- **Icons:** Lucide only (`<i data-lucide="icon-name"></i>`).
- **Persistence:** Structured state in `localStorage`; images/blobs in `IndexedDB` or via `uploadMedia()`. Never put `data:` URLs or strings over 10 KB into `saveProgress()`.
- **Reuse:** Prefer `KlassKitSets`, `KlassKitBulkImport`, `KlassKitMediaInput`, `input-modal`, and the `?player` BroadcastChannel pattern where applicable.
- **PWA / iframes:** Keep relative paths compatible with `serve` and `sw.js`.
- **Reference:** Read `ref/` only on demand.
