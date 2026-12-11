# KlassKit

Interactive ELT (English Language Teaching) Activity Hub and classroom tool suite.

## Commands
```bash
npx serve . -p 3000              # local dev
npm run css:build                # rebuild precompiled Tailwind
npm run docs:build               # regenerate README library from games.json
npm run test:smoke               # catalog smoke test (Chromium)
npm run test:chromium            # full suite, Chromium only
python3 scratch/check_guards.py  # verify auth guards on apps/*.html
node bump.js patch --dry-run     # preview version/count sync
```

## Tech Stack
- **Frontend:** Vanilla HTML5, CSS3, JavaScript (no bundler)
- **Styling:** Tailwind CSS v3 (`tailwindcss` ^3.4.19) — build with `npm run css:build`
- **Backend / Auth:** Supabase (`supabase.js`; local SQL in `supabase/sql/`)
- **PWA / Serving:** Service Worker (`sw.js`), `manifest.json`, static server (`npx serve . -p 4173`)
- **Testing:** Playwright (`@playwright/test` ^1.58.2), 29 specs in `tests/`

## Folder Map
- `apps/printables/` — A4 printables and puzzle makers (22)
- `apps/tools/` — live teaching tools (22)
- `apps/games/` — classroom games (34)
- `apps/workshop/` — text/image/PDF utilities (4)
- `apps/my-space/` — Pro teacher workspace (5)
- `components/` — shared UI (`sets-library`, `bulk-import-modal`, `media-input`, `media-manager`, `input-modal`, `worksheet-view`, `app-bootstrap`)
- `js/` — theme/analytics scripts; Hub entry: `js/hub/app.js`
- `css/` — `tailwind.input.css`, generated `tailwind.generated.css`, `base.css`, `components.css`
- `admin/` — admin dashboard (`index.html`, `js/*.js`)
- `api/` — static auth/error HTML pages (confirmation, reset-password, 500, unauthorized)
- `supabase/sql/` — local SQL migrations (gitignored; no Edge Functions)
- `tests/` — Playwright specs (`playwright.config.js`)
- `scripts/` — repo tooling (`build-seo.mjs`, `build-readme-library.mjs`)
- `docs/` — developer reference (`DEVELOPMENT.md`)
- `ref/` — on-demand architecture/pattern docs
- `media/` — icons, SVG mark, WebP previews
- Root: `games.json` (87-entry catalog), `index.html`, `hub.html`, `login.html`, `sw.js`, `supabase.js`, `robots.txt`, `sitemap.xml`

## Core Conventions
- Keep apps static-friendly (no bundler/framework); never manually edit `css/tailwind.generated.css`.
- Use semantic theme tokens, not hardcoded slate/palette colors, so all 10 themes and dark mode work.
- Every `apps/**/*.html` needs an auth guard.
- Check `ref/` only on demand when implementing or matching existing patterns.

## Session State Rule
Read `STATE.md` at the start of a session. Update it only when asked to checkpoint, keeping it under 40 lines.
