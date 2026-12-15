---
name: rename
description: Rename technical or developer-jargon UI copy (like "preset", "config", "render") in KlassKit apps and components to clear, teacher-friendly classroom language without breaking code or tests.
---

# Rename Skill (Teacher-Friendly UI Copy)

Audit and replace technical or developer-oriented UI labels, headings, placeholders, tooltips, and toast messages in `apps/<category>/<slug>/` or `components/` with warm, plain-English classroom copy—without breaking selectors, state keys, or tests.

## 1. Locate & Scope Target
1. Find the target app path without reading `games.json`:
   ```bash
   npm run app:find -- <slug>
   ```
2. Read only the relevant UI/copy sections of `index.html` and `script.js` (or the target file in `components/`).
3. Check if a Playwright spec exists at `tests/<slug>.spec.js` and note any assertions that match visible UI text (`getByText`, `getByRole(..., { name })`, `toContainText`).

## 2. Safe-Rename Rules
- **Only rename user-facing copy:**
  - Visible HTML text, headings, tab labels, button labels, helper text, empty states
  - `placeholder`, `title`, and `aria-label` attributes
  - JS-rendered UI strings, `showToast(...)`, `confirm(...)` / `alert(...)`, and status badges
- **Do NOT rename:**
  - KlassKit's standardized mode labels **`Quick`** and **`Custom`**
  - Internal JS variable/function names, `id` attributes, CSS classes, or `data-*` attributes (e.g., keep `PRESETS`, `data-preset`, `loadPreset` intact unless refactoring code is explicitly requested)
  - `localStorage` keys, URL query params, Supabase/API payloads, or `games.json` slugs
- **Ergonomics & Tone:**
  - Keep button and tab labels short (1–3 words) so `1366×768` sidebars and projector/TV views stay clean and scannable.
  - Preserve existing Lucide icons (`<i data-lucide="..."></i>`), semantic theme tokens, and unrelated comments.

## 3. Teacher-Friendly Terminology Guide

| Technical / Jargon | Teacher-Friendly Alternatives | Notes |
| --- | --- | --- |
| `Preset` / `Presets` / `Quick Presets` | `Starter Ideas` / `Ready-to-Use` / `Sample Packs` / `Templates` | Use `Ready-to-Use` or `Starter Ideas` for classroom content; `Templates` for page/board layouts. |
| `Config` / `Configuration` / `Parameters` | `Setup` / `Activity Settings` / `Options` | Prefer `Setup` for initial creation, `Options` for tweaks. |
| `Render` / `Generate` / `Compile` | `Create` / `Build` / `Make` / `Update Preview` | Use action verbs teachers expect (`Create Worksheet`, `Build Board`). |
| `Seed` / `RNG` / `Randomize` | `Shuffle` / `Mix Up` / `Pick Randomly` | Keep `Shuffle` for lists/cards; `Mix Up` for games. |
| `Delimiter` / `Separator` / `Array` | `Separate with commas or new lines` / `Word List` | Explain the format plainly in helper text or placeholder. |
| `Grid Dimensions` / `Matrix` | `Board Size` / `Rows & Columns` | Match the classroom object (`Board Size`, `Card Size`). |
| `Reset State` / `Clear Cache` / `Flush` | `Start Fresh` / `Clear Board` / `Reset Activity` | Pair destructive resets with clear confirmation copy. |
| `Export JSON` / `Import JSON` / `Payload` | `Save Backup` / `Load Backup` | If `.json` must be mentioned, write `Save Backup (.json)`. |
| `Sync` / `Persist` / `LocalStorage` | `Save` / `Saved automatically` / `Saved in browser` | Reassure teachers without exposing storage internals. |
| `Instance` / `Session` / `Module` | `Activity` / `Game` / `Class` | Use `Activity` as the default noun across KlassKit. |
| `Validation Error` / `Invalid Input` | `Please add at least 2 items` / `Check your list` | State what to do next rather than reporting an error type. |
| `Viewport` / `Canvas` | `Live Preview` / `Board Preview` | Use `Live Preview` for printable/setup previews. |

## 4. Apply & Verify
1. Edit the visible UI copy in the target files, and update any affected visible-text assertions in `tests/<slug>.spec.js` if applicable.
2. Run syntax and repo checks:
   ```bash
   node --check apps/<category>/<slug>/script.js
   npm run check
   ```
   *(Skip `node --check` if no `.js` file was modified.)*
3. If the target has a Playwright spec, run it:
   ```bash
   npx playwright test tests/<slug>.spec.js --project=chromium --reporter=line --max-failures=1
   ```
   Otherwise run `npm run test:smoke` to confirm the module loads cleanly.
