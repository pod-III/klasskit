---
name: audit-games
description: Audit and fix a KlassKit game app so it includes a ready-to-play default example set, the playable game stage dominates the viewport during play, and it fits standard laptop / Chromebook screens (1366x768) without clipping or unnecessary scrolling.
---

# Audit Games Skill

Verify that a game in `apps/games/<slug>/` gives maximum screen focus to active gameplay and fits standard laptop/Chromebook displays (Acer/Asus, `1366×768`).

## 1. Locate Target
```bash
npm run app:find -- <slug>
```
Inspect only `apps/games/<slug>/index.html`, `style.css`, and the layout/viewport/state sections of `script.js`.

## 2. Game Layout & Chromebook Checklist
- **Game-First Screen Share**
  - During active play, the game stage/board occupies the **majority of the viewport** (ideally ≥ 70% of the main area).
  - Setup, word-list editors, instructions, and advanced settings collapse, hide, or move into a drawer/modal once the game starts.
  - Persistent header/toolbar chrome stays compact (minimal vertical height) so it never squeezes the board.
- **Standard Laptop / Chromebook Fit (`1366×768`)**
  - Full playable state (board/stage, essential HUD/scores, and primary action buttons) fits inside `1366×768` with **zero horizontal overflow** and **no awkward vertical scrolling** during play.
  - Cards, grids, canvases, and modals scale fluidly (`dvh`/`vh`/`clamp`/`minmax`) instead of fixed oversized pixel heights that clip on 768px-tall screens.
- **Playability & Classroom Ergonomics**
  - Core gameplay controls (next/submit, pause/reset, score, timer, mute) remain one-click accessible without cluttering the stage.
  - Text, game pieces, and interactive targets stay crisp and readable from across a classroom.
  - Uses semantic 10-theme tokens (`bg-canvas`, `bg-card`, `bg-surface-muted`, `text-ink`, `text-ink-muted`, `border-line`, `shadow-hard*`, `.btn-chunky`) — zero hardcoded `bg-slate-*`, `text-white`, or raw hex chrome.
- **Default Example Set**
  - Every game ships with a ready-to-play default example set (e.g., preloaded starter words/questions/cards or a one-click **Load Example** / **Try Sample** set) so a new user can start and test the game immediately without importing or creating content first.
  - Default example data works out of the box with no broken media links, empty states, or required setup steps before clicking Play/Start.
- **Empty Title / Subtitle Fallback to Placeholder**
  - Title and subtitle inputs default to empty (`value=""`) with meaningful `placeholder` text.
  - Whenever a title or subtitle input is left empty, rendered output (stage header, preview, or print view) automatically falls back to that input's `placeholder` text instead of showing blank space.
- **No Lost State**
  - Returning to setup/edit mode or toggling panels preserves the active word list, teams, scores, or settings cleanly.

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
