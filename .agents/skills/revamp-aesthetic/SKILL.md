---
name: revamp-aesthetic
description: Revamp an existing KlassKit app's UI/CSS to match the repo's Soft Brutalism design system, semantic 10-theme tokens, and 1366x768 projector ergonomics.
---

# Revamp Aesthetic Skill

Upgrade an existing app in `apps/<category>/<slug>/` to KlassKit's Soft Brutalism + 10-theme design system without altering core game/tool logic.

## 1. Locate & Audit Target
1. Find the app path without reading `games.json`:
   ```bash
   npm run app:find -- <slug>
   ```
2. Read only the target app's `index.html` and `style.css` (plus UI-rendering sections of `script.js` if HTML strings are built in JS).
3. Audit for violations:
   - Hardcoded palette/dark-mode classes (`bg-slate-*`, `text-slate-*`, `text-white`, `dark:bg-*`) or raw hex colors for chrome.
   - `cdn.tailwindcss.com` instead of `../../../css/tailwind.generated.css` + `../../../js/theme-init.js`.
   - Sharp 90° corners, soft drop shadows instead of hard extruded shadows, or non-Lucide UI icons.

## 2. Apply Soft Brutalism & Semantic Tokens
- **Head & Stylesheets:** Ensure `../../../js/theme-init.js` loads in `<head>` before paint, and link `../../../css/tailwind.generated.css`, `../../../css/base.css`, `../../../css/components.css`, `./style.css` (plus `../../../css/klasskit-print.css` for printables).
- **Color & Surface Tokens:**
  - Use `bg-canvas`, `bg-card`, `bg-surface-muted`, `text-ink`, `text-ink-muted`, `border-line`, `border-line-muted`, and `--on-*` / `--*-ink` contrast tokens so all **10 themes + Light/Dark modes** render cleanly.
- **Tactile Surfaces & Press Physics:**
  - `2px–4px` borders (`border-line`, `border-3`, `border-4`), rounded corners (`rounded-xl`, `rounded-2xl`, `rounded-[2rem]`), hard shadows (`shadow-hard-sm`, `shadow-hard`, `shadow-hard-md`, `shadow-hard-lg`), and `.btn-chunky` for primary/tactile buttons.
- **Typography & Icons:**
  - `Fredoka` (`font-heading`) for headings/badges/buttons, `Nunito` (`font-body`) for UI/body, `JetBrains Mono` (`font-mono`) for timers/counters.
  - Replace inline SVG/emoji UI icons with Lucide (`<i data-lucide="icon-name"></i>`) and call `lucide.createIcons()`.
- **Teacher-Friendly Copy (`rename` skill):** Apply `.agents/skills/rename/SKILL.md` to replace technical/developer UI jargon (like `Preset`, `Config`, `Render`) with clear, classroom-natural copy while preserving `Quick`/`Custom` labels and internal selectors.
- **Ergonomics & Print:**
  - Keep primary stages and sidebars fitting comfortably in `1366×768` viewports without clipping.
  - For printables, preserve `#print-area` and `components/worksheet-view.js` hooks.

## 3. Rebuild & Verify
```bash
npm run css:build
npm run check
```
If the app has a Playwright spec, run a fast targeted check:
```bash
npx playwright test tests/<slug>.spec.js --project=chromium --reporter=line --max-failures=1
```
Otherwise run `npm run test:smoke` to confirm the module still loads cleanly.
