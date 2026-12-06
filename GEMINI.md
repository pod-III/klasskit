# KlassKit

Interactive ELT (English Language Teaching) Activity Hub and classroom tool suite.

## Tech Stack
- **Frontend:** Vanilla HTML5, CSS3, ES Modules JavaScript (no bundler)
- **Styling:** Tailwind CSS v3 (`tailwindcss` ^3.4.19) — build with `npm run css:build` or `npm run css:watch`
- **Backend / Auth:** Supabase (`supabase/`, `supabase.js`)
- **PWA / Serving:** Service Worker (`sw.js`), `manifest.json`, static server (`npx serve . -p 4173`)
- **Testing:** Playwright (`@playwright/test` ^1.58.2) in `tests/`

## Folder Map
- `apps/` — Individual classroom apps and interactive games
- `components/` — Shared UI components
- `js/` — Core application scripts (entry: `js/hub/app.js`)
- `css/` — `tailwind.input.css` and generated `tailwind.generated.css`
- `admin/` — Admin views and utilities
- `api/` — API helpers/endpoints
- `supabase/` — Supabase migrations/functions; `supabase.js` at root
- `tests/` — Playwright E2E test suites (`playwright.config.js`)
- `ref/` — On-demand reference and pattern docs (read only when needed)
- `media/` — Static images, audio, and assets

## Core Conventions
- Keep apps static-friendly (vanilla JS/HTML/CSS); rebuild CSS via `npm run css:build` after Tailwind class changes.
- Persist user/app input in `localStorage`; store images/binary assets in `IndexedDB`.
- Use Lucide icons (`<i data-lucide="..."></i>`) and support `.dark` mode classes.
- Never manually edit `css/tailwind.generated.css`.

## Session State Rule
Always read STATE.md at the start of a session and update it when asked to checkpoint.
