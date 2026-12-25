---
name: crossword-aesthetic
description: Apply KlassKit's Crossword Soft Brutalism aesthetic as the visual uniformity standard for other printables and games (frame, cards, controls, tiles, press physics, 10-theme contrast, and Quick/Custom dock polish).
---

# Crossword Aesthetic Standard

Use [apps/printables/crossword](../../../apps/printables/crossword) as the reference look and feel when aligning another KlassKit **printable** or **game** for visual uniformity. Keep all core logic, IDs, `data-*` hooks, and print engines intact.

## 1. Console Frame & Chrome (No Glass Blur)
- Wrap the app in a crisp Soft Brutalism frame (`.game-console`):
  - `background: var(--bg-secondary)` (no `backdrop-filter: blur(...)`)
  - `border: 3px solid var(--border-primary)`
  - `border-radius: 1.5rem` (`rounded-3xl`)
  - `box-shadow: var(--shadow-hard-md)`
- Sidebars (`#controls`), Quick Dock (`#ws-quick-panel`), and secondary stage panels (e.g., Clues/Score/Info panels) use solid `bg-card` with `border-3 border-line` — replace `glass-panel`, `border-[1px]`, and soft `shadow-xl`.
- Panel header bars use crisp bottom dividers (`border-b-2 border-line`), with `bg-surface-muted` for neutral headers or solid `bg-blue text-on-blue` for primary stage side-panels.

## 2. Header Identity & Action Strip
- Brand mark: `w-8 h-8` (Quick Dock) or `w-9 h-9` (Custom Studio) rounded icon badge (`rounded-xl bg-blue text-on-blue border-2 border-line shadow-hard-sm`) containing a Lucide icon.
- Title: `font-heading` (`Fredoka`) paired with a compact subtitle (`bg-ink text-card text-[9px] font-heading font-bold uppercase tracking-widest` for `Quick Setup`, or `text-[10px] text-ink-muted font-extrabold uppercase tracking-widest` for `Custom Studio`).
- Quick action strip (`New Set`, `Example`, `Library`): 3-column grid of tactile mini-buttons with `border-2 border-line`, `rounded-xl`, `bg-card`, `shadow-[2px_2px_0_var(--shadow-color)]`, hover lift `translate(-1px, -1px)`, active press `translate(2px, 2px)` with `box-shadow: none`.

## 3. Cards, Segmented Controls & Toggle Chips
- **Section Cards:** Group controls into `bg-card border-2 border-line rounded-2xl overflow-hidden shadow-hard-sm` cards with a `bg-surface-muted border-b-2 border-line` header bar and a `w-6 h-6 rounded-lg` icon badge.
- **Segmented Tabs / Option Pills:** Put related tabs or pills inside a tray (`background: var(--bg-tertiary); border: 2px solid var(--border-ink); border-radius: 0.75rem; padding: 0.2rem; gap: 0.2rem;`).
  - Active item: `background: var(--color-blue); color: var(--on-blue); border-color: var(--border-ink); box-shadow: 2px 2px 0 var(--shadow-color);`.
- **Toggle Chips:** Wrap checkboxes in clickable `border-2 border-line rounded-xl bg-tertiary` labels with colored `accent-blue` / `accent-green` inputs.
- **Value Badges:** Display numeric sliders/counts in `font-mono` pills (e.g., `bg-blue/10 text-blue-ink border border-blue/25 px-1.5 py-0.5 rounded-md text-[11px]`).
- **Collapsible Secondary Sections:** Use `<details>` with a `bg-surface-muted` summary bar and a rotating Lucide `chevron-down`.

## 4. Tactile Buttons & Press Physics (`.btn-chunky`)
- Border: `border: 2px solid var(--border-primary)` (never `1px solid var(--border-secondary)`).
- Shadow: `box-shadow: var(--shadow-hard-sm)`.
- Hover (`:not(:disabled)`): `transform: translate(-2px, -2px); box-shadow: var(--shadow-hard-md); filter: brightness(105%);`.
- Active (`:not(:disabled)`): `transform: translate(2px, 2px); box-shadow: none !important;`.
- Typography: `font-family: 'Fredoka', sans-serif; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em;`.

## 5. Stage Tiles, Cards & Interactive Elements
- Active board tiles/cells: `border: 2px solid var(--border-primary)`, `border-radius: 8px`, `box-shadow: 3px 3px 0px var(--shadow-color)`.
- Focused/selected tile: solid accent fill, `border-color: var(--border-primary)`, `box-shadow: var(--shadow-hard-md)` (never soft `--shadow-lg`), paired with `--on-*` text token.
- Highlighted related items (row/word/group): tinted with `color-mix(in srgb, var(--accent-blue) 18%, var(--bg-secondary))` and `border-color: color-mix(in srgb, var(--accent-blue) 60%, var(--border-primary))`.
- Correct/locked and error states keep `border-color: var(--border-primary)` and pair solid fills (`--accent-green`, `--accent-pink`) with `--on-green` / `--on-pink` input/text color.

## 6. 10-Theme Contrast & Token Discipline
- On light/card/surface backgrounds, **always** use ink variants for accent text and icons: `text-blue-ink`, `text-pink-ink`, `text-green-ink`, `text-orange-ink` (never raw `text-blue` / `text-pink` / `text-green` / `text-orange`).
- On solid accent fills, **always** pair with `text-on-blue`, `text-on-green`, `text-on-orange`, `text-on-pink`.
- Never use hardcoded palette classes (`bg-slate-*`, `text-white`, `bg-white`, `dark:bg-*`) for app chrome.
- For **printables**, keep `#print-area` paper variables pinned inside `#print-area` and preserve `components/worksheet-view.js` and `#ws-sheet-dock` hooks untouched.

## 7. Floating Stage Toolbar & Ergonomics
- Keep floating icon/label buttons compact (`p-2` or `px-2.5 py-2 bg-card border-2 border-line rounded-xl shadow-hard-sm hover:translate-y-[-2px]`).
- Use Lucide icons (`<i data-lucide="..."></i>`) across all chrome and call `lucide.createIcons()` when injecting dynamic markup.
- Ensure primary stage, sidebars, and docks fit comfortably on `1366×768` classroom laptops/projectors without clipping.

## 8. Verify
1. Run build and static checks:
   ```bash
   npm run css:build
   npm run check
   ```
2. Run the app's Playwright spec (check `tests/` with `find tests -name "*<slug>*"`), or `npm run test:smoke` if none exists:
   ```bash
   npx playwright test tests/<category>/<slug>.spec.js --project=chromium --reporter=line --max-failures=1
   ```
