# Shared Component APIs

Compact reference for `components/*.js` so you do not need to read full component sources (e.g. 114 KB `sets-library.js`).

## `components/sets-library.js` (`window.KlassKitSets`)
- `KlassKitSets.create(config)` — creates a library/persistence controller.
  - Key config: `appId`, `cloudToolKey`, `useToolSetsTable`, `accentColor` (`'blue'|'pink'|'orange'|'green'`), `unitLabel`, `unitLabelPlural`, `title`, `storageKey`, `libraryKey`, `metaKey`, `themeClass`, `onToast(msg, type)`.
  - Returned methods: `initLocal()`, `runLegacyImport()`, `syncFromCloud()`, `syncNow()`, `markDirty()`, `flush()`, `manualSave()`, `openSaveModal()`, `closeSaveModal()`, `saveSetWithTitle()`, `openLibrary()`, `closeLibrary()`, `toggleLibrary()`, `renderLibrary()`, `renderBar()`, `loadSet(id)`, `duplicateSet(id)`, `deleteSet(id)`, `deleteSets(ids)`, `createNew()`, `detachActiveSet()`, `setActive(id)`, `exportJSON()`, `triggerImportJSON()`, `confirm(...)`, `getSets()`, `getActiveId()`, `getActiveTitle()`, `isDirty()`, `getState()`.
- Static helpers: `VERSION`, `mergeSets`, `normalizeSetRecord`.

## `components/bulk-import-modal.js` (`window.KlassKitBulkImport`)
- `KlassKitBulkImport.create({ title, subtitle, accentColor, unitLabel, unitLabelPlural, guideItems, tips, placeholder, template, options, parse(text), onImport(result, optionValues), onCopyTemplate })`
- `KlassKitBulkImport.mountPresets(...)` → `{ reload, getPresets }`
- Helpers: `splitImportBlocks`, `extractTaggedSpans`, `LEVEL_TONES`, `escapeHtml`.

## `components/media-input.js` (`window.KlassKitMediaInput`)
- `uploadFile`, `resolveUrl`, `applyImgSrc`, `waitForImages`, `promptImageUrl({ title, currentUrl, toolId, setId })`, `pickFromLibrary({ title, onSelect })`, `loadMediaManager()`, `extractClipboardImage`, `normalizeImageUrl`, `normalizeImageMap`, `mountWordImagePanel(...)` → `{ render }`.

## `components/media-manager.js` (`window.MediaManager`)
- Self-contained flat per-user media library modal (auto-injects `#media-manager-modal` on demand if not in DOM).
- `open({ picker, multiple, title, onSelect })`, `pick({ title, multiple, onSelect })` (returns `Promise<string|string[]|null>` with `kkmedia://<id>` or data URL), `close()`, `loadData()`.

## `components/picture-bank.js` (`window.KlassKitPictureBank`)
- `KlassKitPictureBank.mount(containerEl, config)` — standardized per-set Picture Bank tray (upload, drop, Ctrl+V paste, multi-select Library picker, numbered tiles, drag-to-slot `text/klasskit-img`, click-to-place, Auto-Fill).
  - Key config: `toolId`, `title`, `hint`, `getSetId()`, `getPool()`, `setPool(next)`, `storeFile`, `resolveSrc`, `onAssign(src)`, `onAutoFill(pool)`, `onRemoveSrc(src)`, `onClearAll(srcs)`, `onChange()`, `onToast(msg, type)`.
  - Returned controller: `{ render(), addFiles(files), addFromLibrary(), ensure(src, name), getPool(), clear(), destroy() }`.

## `components/input-modal.js` (globals on `window`)
- `showInputModal({ title, description, placeholder, confirmText, cancelText, icon, iconColor, defaultValue, validation, onConfirm, onCancel })`
- `hideInputModal()`, `quickPrompt(...)`, `showAlertModal(...)`, `showConfirmModal(...)` (returns `Promise<boolean>`).

## `components/modal-toast.js` (`window.KlassKitModalToast`)
- Standardized Soft Brutalism toast notifications, promise-based confirm dialog, and generic modal shell using 10-theme semantic tokens (auto-injects `#kk-modal-toast-styles`, `#toast-container`, and `#kk-confirm-modal`).
- `toast(message, type = 'info', { duration, icon })` (alias `showToast`) → `{ el, dismiss }`.
- `confirm(title, message, { variant: 'danger'|'primary', confirmText, cancelText, icon })` (alias `showConfirm`) → `Promise<boolean>`.
- `openModal(targetOrOptions, extraOptions)`, `closeModal(target)`, `createModal({ id, title, subtitle, icon, accent, maxWidth, body, actions, onOpen, onClose, closeOnBackdrop })`.
- Conditionally aliases `window.showToast` and `window.showConfirm` if not already defined.

## `components/app-bootstrap.js` (`window.KlassKitBootstrap`)
- `BRAND_COLORS`, `readStoredTheme(key)`, `resolveIsDark(toolKey)`, `applyTheme(...)`, `syncTheme(...)`, `configureTailwind(...)`, `ensureAuth()`, `refreshIcons()`.

## `components/theme-picker.js` (`window.KlassKitThemePicker`)
- Reusable Soft Brutalism 10-theme color-palette dropdown backed by `window.KlassKitTheme` (auto-injects `#kk-theme-picker-styles`).
- Auto-mounts elements with `[data-kk-theme-picker]` (optional `data-align="left|right"`, `data-close-on-select="true"`).
- Reserved for `index.html` (the Hub uses its own `#hub-theme-picker`); do not mount inside individual activity apps under `apps/` or in `admin/`.
- `mount(target, { id, align, closeOnSelect, triggerClass, onChange })` → `{ el, open(), close(), toggle(), sync(), destroy() }`, `autoMount()`, `ensureStyles()`.

## `components/card-back.js` (`window.KlassKitCardBack`)
- Theme-aware, container-query responsive Soft Brutalism card back using KlassKit's live `--logo-*` monogram tokens (auto-injects `#kk-card-back-styles`).
- `render({ variant: 'default'|'question'|'missing', number, label, showPill, showCornerQuestion })` → HTML string, `ensureStyles()`.

## `components/student-view.js` (`window.KlassKitStudentView`)
- Universal single-window Broadcast controller backed by `student-view.html` and `BroadcastChannel('klasskit-student-view')`. Open once on a projector/second screen, then click **Broadcast** in any app/tool to switch the same window (preserving fullscreen). Automatically mutes all audio/media/Web Audio/TTS/YouTube embeds inside Broadcast windows to prevent double audio (load before app scripts that create/cache `Audio`/`AudioContext`; `setMuted(false)` restores). Use the `cast` Lucide icon (`data-lucide="cast"`) and **Broadcast** terminology consistently across pages and apps.
- Auto-wires `[data-kk-student-view]` containers, `[data-kk-sv-open]`, `[data-kk-sv-broadcast]`, and `[data-kk-sv-stop]` buttons on host windows (skipped when `?player` or `?sv` is in URL). Control APIs (`open`, `broadcast`, `sendLoad`, `sendUpdate`, `setBlank`, `toggleBlank`, `standby`, `stop`, `close`) are no-ops inside player windows.
- `open()` reuses a window owned by another tab via the channel (may return `null`). Outgoing messages queue until the window answers (`sv-ready`/`sv-pong`, 10 s timeout); `student-view.html` heartbeats every 5 s.
- `student-view.html` supports iframe app mode (`sv-load`), direct card mode (`sv-update`, HTML sanitized — no scripts/handlers/iframes/styles), and muted video-only YouTube mode (`sv-update` with `mode: 'youtube'`, `videoId`, `currentTime`, `playing`, `seek`). `broadcast()` treats `data`/`title`/`body`/`html`/`image`/`videoId`/non-iframe `mode` as direct payloads.
- API: `open(opts)`, `broadcast(opts)`, `sendLoad(payload)`, `sendUpdate(payload)`, `setBlank(bool)`, `toggleBlank()`, `standby()`, `stop()`, `isMuted()`, `setMuted(bool)`, `close()`, `ping(ms)`, `getStatus()`, `isConnected()`, `isPlayerWindow()`, `isEmbedded()`, `onStatusChange(cb)`, `onMessage(cb)`, `mount(target, opts)` → `{ el, sync(), open(), broadcast(), stop(), destroy() }`, `autoWire(root)`, `destroy()`.

## `components/worksheet-view.js`
- Auto-wires `#view-switch[data-app]`, `#worksheet-view`, `#sheet-viewport`, `#sheet-scaled`, and `#print-area`.
- Exposes `window.__kkWorksheetView.fit()` to re-fit after regenerating worksheet content.

## `components/custom-prompts-print.js` (`window.KlassKitPromptsPrint`)
- Shared modal + multi-page A4 print renderer for board-game prompts (Paper Grass tear-off strips, Cut Cards dashed grid, Large Sheet rows) matching Crossword & Word Search UX.
- `KlassKitPromptsPrint.open({ title, modalTitle, unitLabelPlural, footerNote, showTagOptionLabel, items: [{ badge, tag, tagTone, text, answer }] })`, `close()`, `cleanup()`.
- Unlocks multi-page `@media print` via `html[data-kk-prompts-print="1"]` and cleans up automatically on `afterprint`.

## Quick / Custom Mode Pattern (Per-App, Category-Specific)
- Quick / Custom is implemented per-app rather than via a shared UI injector, so each app tailors its Quick input and layout to its own mechanic and category:
  - **Printables WITH Game Mode** (`worksheet-view.js` apps): Owns `#ws-qc-pill`, `#ws-quick-panel` (side-by-side dock or centered setup screen depending on the app), `#ws-sheet-dock`, and Game `Settings` / `Edit Board`.
  - **Printables WITHOUT Game Mode**: Top-center `#ws-qc-pill` + compact Quick setup tailored to the printable (no `#view-switch` or Game toolbar).
  - **Games & Tools**: Live stage-first Quick Dock (like `apps/tools/spinwheel`) or compact Quick setup tailored to live play (no print dock).
- Shared styles for `#ws-qc-pill`, `#ws-sheet-dock`, and `.kk-qp-*` live in `css/klasskit-print.css`.
- Sidebar convention: `#controls`/`#sidebar` uses `md:w-[380px] lg:w-[400px]` with `.hidden-panel-desktop { margin-left: -380px / -400px }` so it never stretches in Game view.
