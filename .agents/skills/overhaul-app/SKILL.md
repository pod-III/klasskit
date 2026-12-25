---
name: overhaul-app
description: Overhaul an existing KlassKit app with richer features, classroom UX, shared KlassKit components, and Soft Brutalism polish while preserving its core mechanic and spirit.
---

# Overhaul App Skill

Elevate an existing KlassKit app's features, UX, and visual polish while keeping its core teaching mechanic, data compatibility, and identity intact.

## 1. Locate & Preserve Core Spirit
1. Find the app without reading `games.json`:
   ```bash
   npm run app:find -- <slug>
   ```
2. Inspect the target `index.html`, `style.css`, and `script.js` to identify:
   - The **core loop / teaching goal** (what makes this app distinct—preserve and sharpen it, do not replace it with a generic template).
   - Existing `localStorage` / `IndexedDB` keys and `requireAuth` / `requirePro` / `requireAdmin` guard (preserve backward-compatible data loading).

## 2. Plan On-Spirit Upgrades
Check [docs/COMPONENT-APIS.md](file:///home/fahrul/Programming/klasskit/docs/COMPONENT-APIS.md) first (and `ref/` only if implementing a specific pattern like `ref/broadcast_channel_pattern.md`). Upgrade only what genuinely improves the app:
- **Richer Gameplay / Tooling:** Meaningful teacher/student options (difficulty, timer/round modes, undo/reset, live preview, keyboard navigation, clear empty/win states, optional Web Audio SFX with mute toggle).
- **Classroom & Projector Ergonomics (`1366×768`):** Collapsible setup/controls vs. clean, high-contrast presentation stage; no awkward page scrolling during live use.
- **Quick / Custom Dual-Mode (for apps with rich setup):**
  - Default to `Quick` mode (`kk_<slug>_mode` in `localStorage`) with a top-center `Quick` | `Custom` pill using the latest semantic 10-theme tokens (never legacy `slate-*` or hardcoded hex).
  - Keep `Quick` compact and readable for desktop, projector, and TV use: hide sidebars/advanced panels, provide one forgiving input + minimal controls + one primary CTA fitting cleanly in `1366×768`.
  - **State handoff:** Carry over entered items/settings when switching `Quick` → `Custom` so users can seamlessly upgrade mid-session.
- **Shared KlassKit Integrations:**
  - `KlassKitSets` for saveable custom sets + Cloud sync.
  - `KlassKitBulkImport` for fast AI-template / list paste import.
  - `KlassKitMediaInput` for word/card image uploads when visuals fit.
  - `showInputModal` / `showConfirmModal` instead of native `prompt()` / `confirm()`.
  - Dual-window `?player` Broadcast (`BroadcastChannel`) with `data-lucide="cast"` for teacher-led projector games.
  - For printables: `css/klasskit-print.css` + `components/worksheet-view.js` (`#print-area`, `#view-switch`).
- **Teacher-Friendly Copy (`rename` skill):** Apply `.agents/skills/rename/SKILL.md` to replace developer/technical UI jargon (like `Preset`, `Config`, `Render`, `Delimiter`) with clear, classroom-natural language while keeping `Quick`/`Custom` labels and internal selectors intact.
- **Soft Brutalism & 10-Theme Polish:**
  - Semantic tokens (`bg-canvas`, `bg-card`, `bg-surface-muted`, `text-ink`, `text-ink-muted`, `border-line`, `border-line-muted`, `shadow-hard*`, `.btn-chunky`, `--on-*` / `--*-ink`), `Fredoka`/`Nunito`/`JetBrains Mono`, and Lucide icons (`<i data-lucide="...">`).
  - No hardcoded `slate-*` / `text-white` / raw hex chrome, no `cdn.tailwindcss.com`, and no `data:` URLs or >10 KB strings in `saveProgress()`.

## 3. Sync & Verify
1. If new capabilities change how the app is used, update its `description`, `tags`, and `guide` (`short`, `steps`) in `games.json`, then run:
   ```bash
   npm run docs:build
   node scripts/build-seo.mjs
   ```
2. Rebuild CSS and run fast-to-slow verification:
   ```bash
   node --check apps/<category>/<slug>/script.js
   npm run css:build
   npm run check
   npm run test:smoke
   ```
   If the app has a Playwright spec, also run:
   ```bash
   npx playwright test tests/<slug>.spec.js --project=chromium --reporter=line --max-failures=1
   ```
