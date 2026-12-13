# KlassKit

Interactive ELT Activity Hub and classroom tool suite (no-build static HTML5/CSS3/JS + Tailwind CSS v3 + Supabase + Playwright).

## Commands
```bash
npx serve . -p 3000              # local dev
npm run css:build                # rebuild precompiled Tailwind
npm run docs:build               # regenerate README library from games.json
npm run app:find -- <query>      # query games.json without reading 85 KB
npm run check                    # fast syntax + catalog + auth-guard check
npm run test:smoke               # catalog smoke test (Chromium)
npm run test:agent               # fail-fast Chromium run (--reporter=line -x)
npm run test:chromium            # full suite, Chromium only
node --check <file.js>           # fast JS syntax check before Playwright
python3 scratch/check_guards.py  # verify auth guards on apps/**/*.html
node bump.js patch --dry-run     # preview version/count sync
```

## Folder Map
- `apps/printables/`, `apps/tools/`, `apps/games/`, `apps/workshop/`, `apps/my-space/` — standalone activities
- `components/` — shared UI (`sets-library`, `bulk-import-modal`, `media-input`, `media-manager`, `input-modal`, `worksheet-view`, `app-bootstrap`)
- `js/` — theme/analytics; Hub entry: `js/hub/app.js`
- `css/` — `tailwind.input.css`, generated `tailwind.generated.css`, `base.css`, `components.css`
- `admin/`, `api/`, `tests/`, `scripts/`, `media/`, `supabase/sql/` (gitignored)
- `docs/DEVELOPMENT.md`, `ref/`, `README.md` — on-demand references (do not preload)
- Root: `games.json` (catalog source of truth), `index.html`, `hub.html`, `login.html`, `sw.js`, `supabase.js`

## Non-Negotiables
- Never edit `css/tailwind.generated.css`; run `npm run css:build` after Tailwind class changes.
- Use semantic theme tokens (10 themes + light/dark), never hardcoded slate/palette colors.
- Every `apps/**/*.html` needs an auth guard (`requireAuth` / `requirePro` / `requireAdmin`).

## Token-Efficiency Rules
- Do not read `css/tailwind.generated.css`, `README.md`, or `docs/REMEDIATION-PLAN.md` for code/catalog discovery; use `grep`/`npm run app:find`.
- Read `docs/COMPONENT-APIS.md` before `components/*.js`, and read `ref/` or `docs/DEVELOPMENT.md` only on demand.
- Read `STATE.md` at session start; update it only when asked to checkpoint (keep under 40 lines).
