---
name: refactor
description: Refactor KlassKit apps, shared components, or scripts to improve runtime speed, DOM/rendering efficiency, memory and storage footprint, and code leanness without changing behavior or breaking tests.
---

# Refactor Skill (Speed & Efficiency)

Refactor `apps/<category>/<slug>/`, `components/`, or `js/` to eliminate performance bottlenecks, redundant work, and code bloat while preserving exact behavior, data compatibility, auth guards, and tests.

## 1. Locate, Scope & Baseline
1. Find the target app without reading `games.json`:
   ```bash
   npm run app:find -- <slug>
   ```
2. Read only the relevant functions/blocks in the target files (check `docs/COMPONENT-APIS.md` before modifying `components/*.js`).
3. Check whether `tests/<slug>.spec.js` exists and note all selectors, `data-*` attributes, `localStorage` / `IndexedDB` keys, public window/module APIs, and `requireAuth` / `requirePro` / `requireAdmin` guards that must remain intact.
4. Identify the real bottlenecks first (hot loops, repeated DOM queries/reflows, listener leaks, redundant serialization, duplicated logic) rather than guessing or doing blind micro-optimizations.

## 2. Speed & Efficiency Playbook

### DOM & Rendering Efficiency
- **Batch DOM writes:** Build nodes with `DocumentFragment` or a single `replaceChildren(...)` / `innerHTML` pass instead of calling `appendChild` inside loops.
- **Avoid layout thrashing:** Never interleave DOM writes with layout reads (`offsetWidth`, `getBoundingClientRect()`, `scrollHeight`) inside loops; read measurements first, then apply writes, and animate with `transform` / `opacity`.
- **Event delegation:** Attach one delegated listener on a parent container for dynamic lists/grids instead of binding listeners to every item.
- **Scope Lucide & reflows:** Avoid running `lucide.createIcons()` across the entire document on every minor state update; scope to the updated container or re-run only when icons change.
- **Throttle & rAF:** Debounce `input` / persistence handlers, throttle `resize` / `scroll`, and use `requestAnimationFrame` for visual/canvas loops (canceling or pausing when hidden or idle).

### Algorithmic & Hot-Path Efficiency
- **O(1) lookups:** Replace nested array scans (`includes`, `indexOf`, `find` inside loops) with `Set` or `Map`.
- **Hoist & cache:** Cache repeated `document.querySelector` lookups, compiled `RegExp` instances, and parsed JSON outside loops and event handlers.
- **Single-pass transforms:** Collapse redundant chained `.filter().map().filter()` passes on hot or large datasets into a single loop when clarity is preserved.

### Memory, Storage & Initialization
- **Clean teardown:** Revoke `URL.createObjectURL(...)`, disconnect observers, close unused `BroadcastChannel` / timers, and avoid accumulating duplicate event listeners on re-render.
- **Lean persistence:** Debounce `localStorage` writes; never store `data:` URLs or >10 KB strings in `saveProgress()`.
- **Lazy initialization:** Defer heavy setup (e.g., `AudioContext`, offscreen canvases, large starter datasets) until first user interaction.

### Code Leanness & Deduplication
- Extract repeated logic into small, single-purpose helpers with shallow nesting and early returns.
- Replace repetitive `if/else` variant branches with lookup tables/maps.
- Reuse existing shared KlassKit helpers/components (`docs/COMPONENT-APIS.md`) instead of reimplementing modals, toasts, media inputs, or storage wrappers.
- Remove dead code and unused variables while preserving unrelated comments and docstrings.

## 3. Non-Negotiables
- Preserve user-facing behavior, `Quick`/`Custom` modes, backward-compatible `localStorage`/`IndexedDB` keys, and auth guards.
- Keep semantic 10-theme tokens intact; never introduce hardcoded palette/hex colors or edit `css/tailwind.generated.css` directly.
- Keep refactors local and readable—do not over-engineer tiny scripts into unnecessary abstractions.

## 4. Verify
Run fast-to-slow checks after the final edit:
```bash
node --check <modified-file.js>
npm run check
```
- If HTML/Tailwind classes changed, run `npm run css:build`.
- If `tests/<slug>.spec.js` exists, run:
  ```bash
  npx playwright test tests/<slug>.spec.js --project=chromium --reporter=line --max-failures=1
  ```
- Otherwise, run `npm run test:smoke` (or `npm run test:agent` for shared components/core JS).
