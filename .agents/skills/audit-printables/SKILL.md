---
name: audit-printables
description: Audit and fix a KlassKit printable app for font/module size controls, portrait/landscape orientation, empty default title/subtitle placeholders with new-set and bulk-import sync, and Quick mode essentials (orientation, example set, library set).
---

# Audit Printables Skill

Verify that a printable in `apps/printables/<slug>/` meets KlassKit's printable standards so the same checklist can be run consistently across multiple chats.

## 1. Locate Target
```bash
npm run app:find -- <slug>
```
Inspect only `apps/printables/<slug>/index.html`, `style.css`, and the relevant state/render/import sections of `script.js`.

## 2. Printable Standards Checklist
- **Font / Module Size Control**
  - Exposes a clear control (slider, stepper, or size toggle) for font size and/or module/cell/card size.
  - Changes apply to both the live worksheet preview and `@media print` output, and persist or stay in sync between modes.
- **Portrait / Landscape Control**
  - Includes a working `Portrait` / `Landscape` orientation toggle.
  - Updates preview page dimensions/aspect ratio and print orientation (`@page` / print class).
  - Available in **both** `Custom` mode and `Quick` mode.
- **Empty Title / Subtitle Default Placeholders**
  - Title and subtitle inputs default to empty (`value=""`) with helpful `placeholder` attributes — no hardcoded sample title/subtitle baked into the value on first load.
  - When title or subtitle is empty, the worksheet preview and print output **fall back to the placeholder text** (no awkward empty gaps or blank headers).
- **Title / Subtitle Sync on New Set & Bulk Import**
  - Starting a **new set** resets or updates both title and subtitle (does not leave stale text from the previous set).
  - **Bulk importing** updates title and subtitle as well (applies imported title/subtitle if present, or resets/clears stale values when replacing the set).
- **Quick Mode Essentials**
  - `Quick` mode includes:
    - `Portrait` / `Landscape` orientation toggle
    - **New Set** button (starts a fresh blank set and resets title/subtitle)
    - **Example set** trigger (loads a sample set cleanly)
    - **Library set** picker/trigger (opens `sets-library` or loads saved sets)
  - Fits `1366×768` cleanly and uses semantic 10-theme tokens (no hardcoded `bg-slate-*` / `text-white` / raw hex chrome).

## 3. Verify
Run after any edits:
```bash
node --check apps/printables/<slug>/script.js
npm run css:build
npm run check
npm run test:smoke
```
Skip `npm run css:build` if no Tailwind classes changed.

## 4. Output Format
Return a concise **Pass / Fail** table for the target printable with:
- Requirement
- Status (`Pass` / `Fail` / `N/A`)
- File path & line number(s)
- Fix applied or needed
