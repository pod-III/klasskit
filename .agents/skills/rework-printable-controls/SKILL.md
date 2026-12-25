---
name: rework-printable-controls
description: Rework and reimagine a KlassKit printable app's Quick Dock and Custom Studio control panels using Soft Brutalism cards, recessed segmented tracks, semantic 10-theme tokens, bidirectional Quick ↔ Custom sync, and 1366x768 projector ergonomics.
---

# Rework Printable Controls Skill

Use this skill to upgrade an `apps/printables/<slug>/` app's **Quick** and **Custom** control panels to the polished standard established in `card-maker`, `crossword`, and `cryptogram`.

## 1. Locate & Audit Target
1. List the app directory without reading `games.json` in full:
   ```bash
   ls -la apps/printables/<slug>
   ```
2. Read the Quick Dock (`#ws-quick-panel`), Custom Sidebar (`#controls` or `#sidebar`), and relevant control styles & JS listeners (`index.html`, `style.css`, and `script.js` if split).
3. Identify pain points:
   - Missing everyday controls in Quick mode (orientation, size, layout, hints/extras, New Set / Example / Library, Print).
   - Thin `1px` borders, bare dashed dividers, or messy wrapped toolbars in Custom mode.
   - Missing live sync between Quick Dock controls and Custom Studio inputs.

## 2. Rework Quick Dock (`#ws-quick-panel`)
- **Header:** Soft Brutalism icon badge (`w-8 h-8 rounded-xl border-2 border-line shadow-hard-sm` with colored semantic accent + Lucide icon), app title, `Quick Setup` pill (`bg-ink text-card`), and collapse button.
- **Action Strip:** Clean 3-button row outside the editor card: **New Set**, **Example**, and **Library** with distinct colored Lucide icons (`file-plus-2`, `sparkles`, `folder-heart`).
- **Editor Card:** Keep content input clean with mode/view switcher (if applicable) in a recessed track (`gap`, `p-1`, `rounded-xl`, `bg-surface-muted` / `var(--bg-tertiary)`, `border-2 border-line`) and a live count badge.
- **Quick Sheet Controls Card:** Compact `bg-card border-2 border-line rounded-2xl p-3 shadow-hard-sm` exposing only the highest-value classroom knobs:
  - `Page` (`Port` / `Land`)
  - Compact `S` / `M` / `L` size control (font, box, or image size as relevant)
  - Print layout or mode pills (e.g. `1-Page` / `2-Page` / `Grid`, or `Full` / `Hide` / `None`)
  - 1–2 tactile toggle chips for common extras (e.g. `Counts (5)`, `Word Bank`, `Show Key`)
- **Footer:** Primary **Build** CTA (`btn-chunky`) paired with a compact **Print** icon button beside it.

## 3. Rework Custom Studio (`#controls` / `#sidebar`)
- **Header:** Matching icon badge + app title + `Custom Studio` subtitle + mobile close button.
- **Tab Switcher:** Wrap section tabs inside a recessed segmented group (`.seg-group` / `border-2 border-line rounded-xl p-1`).
- **Section Cards:** Replace flat `border-t-2 border-dashed` dividers and `1px` borders with tactile cards:
  - Outer card: `bg-card border-2 border-line rounded-2xl overflow-hidden shadow-hard-sm`
  - Header strip: `px-3 py-2 bg-surface-muted border-b-2 border-line` with a `w-6 h-6 rounded-lg` colored Lucide icon badge and uppercase `font-heading` label.
- **Input Toolbar:** Keep content textarea headers tidy on two clean rows when crowded (label + count/auto-save on top; `Tidy` / `No Repeats` / `Clear` / `PASTE LIST` below).
- **Footer Hierarchy:** Make the primary student print button visually distinct (`bg-green text-on-green`), teacher key secondary accent (`bg-orange text-on-orange`), and alternate layouts neutral (`bg-card text-ink`).
- **Teacher-Friendly Copy:** Prefer plain classroom language (`No Repeats` over `Dedupe`, `Flip-Back Speed` over `Mismatch Delay`, etc.).

## 4. Bidirectional Quick ↔ Custom Sync & Tokens
- Wire every Quick Dock control directly to the existing Custom input/radio/slider (`checked = true` + dispatch `change`/`input` event, or call the shared setter) so there is zero duplicated state logic.
- Sync active `.active` / `aria-pressed` states whenever Custom controls change.
- Use **only semantic 10-theme tokens** (`bg-canvas`, `bg-card`, `bg-surface-muted`, `text-ink`, `text-ink-muted`, `border-line`, `border-line-muted`, `--on-*`, `--*-ink`) — zero hardcoded `slate-*`, `text-white`, or raw hex chrome.
- Never alter `#print-area` paper pinning or break `@media print` / `kk-sheet-screen`.
- Ensure controls fit comfortably on `1366×768` viewports.

## 5. Verify
Run after edits:
```bash
node --check apps/printables/<slug>/script.js   # if script.js exists
npm run css:build                               # if Tailwind classes changed
npm run check
```
Return a concise summary of the Quick Dock and Custom Studio upgrades and verification results.
