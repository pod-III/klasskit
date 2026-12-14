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

## `components/worksheet-view.js`
- Auto-wires `#view-switch[data-app]`, `#worksheet-view`, `#sheet-viewport`, `#sheet-scaled`, and `#print-area`.
- Exposes `window.__kkWorksheetView.fit()` to re-fit after regenerating worksheet content.

## `components/quick-custom.js` (`window.KlassKitQuickCustom`)
- Quick / Custom dual mode + live Worksheet Control Dock for worksheet printables. Load after `worksheet-view.js`; auto-mounts on `load` (skipped in `?player`).
- Opt in with data attributes on `.game-console`: `data-qc-app` (slug), `data-qc-input` (source textarea), `data-qc-build` (build button) — required; optional `data-qc-title`, `-hint`, `-label`, `-placeholder`, `-cta`, `-print`, `-print2`, `-key` (button selectors proxied by the dock).
- Injects `#ws-qc-pill`, `#ws-quick-panel` (in `<main>`), `#ws-sheet-dock` (in `#worksheet-view`); toggles `.kk-qc-quick/.kk-qc-custom/.kk-quick-editing` on the console. Styles live in `css/klasskit-print.css`. Mode persists in `localStorage['kk_qc_mode_<slug>']` (default `quick`).
- `mount(el)` → `{ setMode(mode), getMode(), openEditor(), build(), sync(), destroy() }`; `get(slug)`.
- Sidebar convention: `#controls`/`#sidebar` uses `md:w-[380px] lg:w-[400px]` with `.hidden-panel-desktop { margin-left: -380px / -400px }` so it never stretches in Game view.
