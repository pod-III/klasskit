# KlassKit Agent Instructions

`GEMINI.md` is the canonical agent brief: read it first, then `STATE.md` at session start.
`.agents/rules/*.md` apply by glob; `docs/DEVELOPMENT.md`, `ref/`, and `README.md` are on-demand.

Non-negotiables:
- Never edit `css/tailwind.generated.css`; run `npm run css:build`.
- Use semantic theme tokens (10 themes), never hardcoded slate/palette colors.
- Every `apps/**/*.html` needs an auth guard.
