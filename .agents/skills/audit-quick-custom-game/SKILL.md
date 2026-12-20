---
name: audit-quick-custom-game
description: Audit and fix a KlassKit game app's Quick / Custom dual-mode setup UX against the Hangman reference implementation (apps/games/hangman), including mode pill placement, localStorage persistence, Quick/Custom feature split, state handoff, 1366x768 fit, and 10-theme semantic tokens.
---

# Audit Quick / Custom Mode (Games) Skill

Verify that a game in `apps/games/<slug>/` implements `Quick` / `Custom` dual-mode setup matching KlassKit's game standard (modeled on `apps/games/hangman`).

## 1. Locate Target
```bash
npm run app:find -- <slug>
```
Inspect only `apps/games/<slug>/index.html`, `style.css`, and the mode-switching/setup/state sections of `script.js`.

## 2. Game Quick / Custom Checklist
- **Naming & Persistence**
  - Uses `Quick` and `Custom` labels (`Quick Setup` / `Custom Setup` headings).
  - Defaults to `quick` on first load when no `localStorage` key (`kk_<slug>_mode`) is saved, and persists changes in `localStorage`.
- **Mode Pill Placement & Play-State Hiding**
  - Top-center `.qc-pill` (`#qc-mode-wrap`, `role="tablist"`, `aria-selected`) is visible on the setup screen.
  - Hides cleanly during active gameplay so the playable stage dominates the viewport, and reappears when returning to setup.
- **Quick Mode Essentials (Fast Classroom Launch)**
  - Keeps setup compact and fits `1366×768` with minimal scrolling.
  - Exposes the core content input, count badge, compact **Library** and **New Set** triggers (`.quick-only`), and one-click **Starter topic chips** (or example set loader).
  - Hides advanced config/bulk tools (`.custom-only`) so teachers can launch in seconds.
- **Custom Mode Essentials (Full Teacher Control)**
  - Reveals advanced tools via `.custom-only`: **Bulk Import / AI** trigger, inline `sets-library` slot (if supported), and deeper game rules/options.
- **State Handoff**
  - Switching `Quick` ↔ `Custom` shares the same inputs/state and never loses entered words, prompts, teams, or settings.
  - Returning from active play to setup preserves the current set and settings.
- **Semantic 10-Theme Tokens**
  - Uses semantic tokens (`bg-canvas`, `bg-card`, `bg-surface-muted`, `text-ink`, `text-ink-muted`, `border-line`, `shadow-hard*`, `.btn-chunky`, `--on-*` / `--*-ink`) — zero hardcoded `bg-slate-*`, `text-white`, `dark:bg-slate-*`, or raw hex chrome.

## 3. Verify
Run after any edits:
```bash
node --check apps/games/<slug>/script.js
npm run css:build
npm run check
npm run test:smoke
```
Skip `npm run css:build` if no Tailwind classes changed.

## 4. Output Format
Return a concise **Pass / Fail** table for the target game with:
- Requirement
- Status (`Pass` / `Fail` / `N/A`)
- File path & line number(s)
- Fix applied or needed
