---
trigger: glob
globs: "**/apps/**, **/components/**, **/js/**, **/admin/**, *.html, **/css/tailwind.input.css"
---

# Frontend & Apps Conventions

- **Stack:** Vanilla HTML, JavaScript (no bundler/framework), and Tailwind CSS v3 (`css/tailwind.input.css` -> `css/tailwind.generated.css`).
- **Styling:** Use Tailwind utility classes with `.dark` variants (`dark:bg-slate-800`, `dark:text-white`, etc.) and Soft Brutalism styling (rounded corners, distinct borders, hard shadows, `.btn-chunky`). Run `npm run css:build` after adding new Tailwind classes.
- **Icons:** Use Lucide icons (`<i data-lucide="icon-name"></i>`).
- **Persistence:** Persist structured state/inputs in `localStorage` and images/blobs in `IndexedDB`.
- **PWA:** Keep relative paths compatible with `serve` and `sw.js` caching.
- **Reference Docs:** Check `ref/` only on demand if you need existing component or app patterns.
