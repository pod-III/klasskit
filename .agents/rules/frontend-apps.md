---
trigger: glob
globs: "**/apps/**/*.html, **/apps/**/*.css, **/apps/**/*.js, **/components/**/*.js, **/js/**/*.js, **/admin/**/*.js, **/*.html, **/css/tailwind.input.css"
---

# Frontend & Apps Conventions

- **Styling tokens:** Use semantic tokens only (`bg-canvas`, `bg-card`, `bg-surface-muted`, `text-ink`, `text-ink-muted`, `border-line`, `border-line-muted`, `shadow-hard*`, `.btn-chunky`, plus `on-*` / `*-ink` contrast tokens). Never use hardcoded slate/palette classes (`bg-slate-*`, `text-white`, `dark:bg-slate-800`) or raw hex for theme chrome.
- **New app:** Follow the boilerplate in `docs/DEVELOPMENT.md` (`js/theme-init.js`, precompiled CSS, `supabase.js`, Lucide, auth guard).
- **Icons:** Lucide only (`<i data-lucide="icon-name"></i>`).
- **Persistence:** Structured state in `localStorage`; images/blobs in `IndexedDB` or via `uploadMedia()`. Never put `data:` URLs or strings over 10 KB into `saveProgress()`.
- **Reuse:** Prefer `KlassKitSets`, `KlassKitBulkImport`, `KlassKitMediaInput`, `input-modal`, and the `?player` BroadcastChannel pattern where applicable.
- **PWA / iframes:** Keep relative paths compatible with `serve` and `sw.js`.
