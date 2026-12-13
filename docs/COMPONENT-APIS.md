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
- `open({ picker, title, onSelect })`, `pick({ title, onSelect })` (returns `Promise<string|null>` with `kkmedia://<id>` or data URL), `close()`, `loadData()`.

## `components/input-modal.js` (globals on `window`)
- `showInputModal({ title, description, placeholder, confirmText, cancelText, icon, iconColor, defaultValue, validation, onConfirm, onCancel })`
- `hideInputModal()`, `quickPrompt(...)`, `showAlertModal(...)`, `showConfirmModal(...)` (returns `Promise<boolean>`).

## `components/app-bootstrap.js` (`window.KlassKitBootstrap`)
- `BRAND_COLORS`, `readStoredTheme(key)`, `resolveIsDark(toolKey)`, `applyTheme(...)`, `syncTheme(...)`, `configureTailwind(...)`, `ensureAuth()`, `refreshIcons()`.

## `components/worksheet-view.js`
- Auto-wires `#view-switch[data-app]`, `#worksheet-view`, `#sheet-viewport`, `#sheet-scaled`, and `#print-area`.
- Exposes `window.__kkWorksheetView.fit()` to re-fit after regenerating worksheet content.
