# KlassKit

Interactive ELT Activity Hub (no-build static HTML5/CSS3/JS + Tailwind v3 + Supabase + Playwright).

## Commands
```bash
npx serve . -p 3000            # local dev
npm run css:build              # rebuild css/tailwind.generated.css
npm run docs:build             # regenerate README library from games.json
npm run seo:build              # regenerate SEO files/sitemap
npm run app:find -- <query>    # query games.json (avoid reading whole file)
npm run check                  # syntax (core dirs) + games.json + auth guards
node --check <app.js>          # syntax check edited apps/**/*.js before tests
npm run test:smoke             # catalog smoke test (Chromium)
npm run test:agent             # fail-fast Chromium (--reporter=line --max-failures=1)
npm run test:chromium          # full Chromium suite
node bump.js patch --dry-run   # preview version/count sync
```

## Folder Map
- `apps/{printables,tools,games,workshop,my-space}/` — standalone activities
- `components/` — shared UI (`sets-library`, `bulk-import-modal`, `media-input`, `media-manager`, `input-modal`, `worksheet-view`, `app-bootstrap`)
- `js/` — theme/analytics; Hub entry: `js/hub/app.js`
- `css/` — `tailwind.input.css`, `tailwind.generated.css` (generated), `base.css`, `components.css`
- `admin/`, `api/`, `tests/`, `scripts/`, `media/`, `supabase/sql/` (gitignored)
- Root: `games.json` (catalog source of truth), `index.html`, `hub.html`, `login.html`, `sw.js`, `supabase.js`

## Non-Negotiables
- Never edit `css/tailwind.generated.css`; run `npm run css:build` after Tailwind class changes.
- Use semantic theme tokens (10 themes + light/dark), never hardcoded slate/palette colors.
- Every `apps/**/*.html` needs an auth guard (`requireAuth` / `requirePro` / `requireAdmin`).

## Efficiency Rules
- Skip reading `css/tailwind.generated.css`, `games.json`, `README.md`, and `docs/REMEDIATION-PLAN.md` in full; use `grep` or `npm run app:find`.
- Read `docs/COMPONENT-APIS.md` before `components/*.js`; load `docs/DEVELOPMENT.md` or `ref/` only on demand.
- Read `STATE.md` at session start; update only when asked to checkpoint (<40 lines).
