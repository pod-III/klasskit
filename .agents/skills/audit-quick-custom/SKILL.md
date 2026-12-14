---
name: audit-quick-custom
description: Audit and verify an app's Quick / Custom dual-mode UX, default state, state handoff, 1366x768 projector ergonomics, and 10-theme semantic tokens.
---

# Audit Quick / Custom Mode Skill

Verify that an app's `Quick` / `Custom` dual-mode implementation matches KlassKit's standard (modeled on `apps/tools/team-picker`, upgraded to semantic 10-theme tokens).

## 1. Locate Target
```bash
npm run app:find -- <slug>
```
Inspect only the target app's `index.html`, `style.css`, and mode-switching/state sections of `script.js`.

## 2. Quick / Custom Checklist
- **Naming & Default:**
  - Uses `Quick` and `Custom` labels (not `Simple`/`Pro` or `Simple`/`Complex`).
  - Defaults to `Quick` on first load when no `localStorage` preference is saved, and persists mode changes in `localStorage`.
- **Mode Pill & Semantic 10-Theme Tokens:**
  - Top-center `Quick` | `Custom` toggle pill is visible in both modes.
  - Uses current semantic tokens (`bg-canvas`, `bg-card`, `bg-surface-muted`, `text-ink`, `text-ink-muted`, `border-line`, `shadow-hard*`, `.btn-chunky`, `--on-*` / `--*-ink`) — zero hardcoded `bg-slate-*`, `text-white`, `dark:bg-slate-*`, or raw hex chrome.
- **Category-Specific Quick Mode Ergonomics (Desktop / Projector / TV):**
  - Advanced sidebars/panels collapse or hide cleanly in `Quick` mode.
  - **Printables WITH Game Mode:** App-owned Quick UI tailored to its input model (e.g., table, dual list, or side-by-side Quick Dock / centered setup), paired with `#view-switch`, `#ws-sheet-dock`, and Game `Edit Board` / `Settings`.
  - **Printables WITHOUT Game Mode:** Compact Quick setup tailored to the printable + live preview; no `#view-switch` or Game toolbar.
  - **Games & Tools:** Live stage-first Quick Dock (like `apps/tools/spin-the-wheel`) or compact Quick setup tailored to live play; no print/worksheet dock.
  - Fits `1366×768` without awkward scrolling, with high-contrast projector/TV readability.
- **State Handoff:**
  - Switching `Quick` → `Custom` transfers/syncs the user's entered items or configuration into `Custom` mode (no lost input).

## 3. Verify
```bash
node --check apps/<category>/<slug>/script.js
npm run css:build
npm run check
npm run test:smoke
```
Return a concise Pass / Fail checklist with exact file paths, line numbers, and any fixes needed.
