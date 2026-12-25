# KlassKit Developer Reference

Single source of truth for engineering rules, app boilerplate, catalog schema, and storage conventions. Keep this file lean; put long-lived patterns in `ref/` and session notes in `STATE.md`.

## 1. Non-Negotiable Engineering Rules & CI Checks
Every push/PR to `main` runs `.github/workflows/playwright.yml`, which enforces:
1. **Auth Guard Required on Every App HTML**: Every `.html` page inside `apps/` must reference `requireAuth`, `requirePro`, or `requireAdmin` in HTML or an included JS file. Checked by `python3 scratch/check_guards.py` (only `apps/games/dnd-hub/pages/character/reserve/index.html` is exempted).
2. **Precompiled Tailwind CSS Only**: Never add `cdn.tailwindcss.com`. Always link `css/tailwind.generated.css` and run `npm run css:build` after adding or changing Tailwind classes. CI fails if `git diff --exit-code css/tailwind.generated.css` is dirty.
3. **JS Syntax Check**: CI runs `node --check` on `js/hub/*.js`, `admin/js/*.js`, `components/*.js`, `apps/games/quizblock/script.js`, and `tests/*.spec.js`.
4. **Soft Brutalism & Theme Token Discipline**: Use semantic tokens (`bg-canvas`, `bg-card`, `bg-surface-muted`, `text-ink`, `text-ink-muted`, `border-line`, `border-line-muted`, `.btn-chunky`, `Fredoka`/`Nunito`, Lucide icons) so all **10 themes** and **Light/Dark modes** render cleanly without hardcoded slate assumptions.
5. **Storage & Payload Rules**:
   - Store structured user inputs/configs in `localStorage` (prefer `window.KlassKitSets` for saveable multi-set apps).
   - Store binary images/media in `IndexedDB` locally or via `uploadMedia()` in Cloud mode. Never store `data:` URLs or >10 KB strings inside `saveProgress()` (`sanitizeCloudPayload()` strips them).
6. **Preserve `bump.js` Anchors**: Do not alter the regex-matched headings, counts, or tree comments in `README.md` or `CACHE_NAME` in `sw.js`.

## 2. Canonical New-App Boilerplate
Model new standalone activities (3 directory levels deep, e.g., `apps/<category>/<slug>/index.html`) after `apps/tools/roar-snore/index.html`:

```html
<!DOCTYPE html>
<html lang="en" class="kk-app">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>My Activity | KlassKit</title>
  <link rel="icon" type="image/x-icon" href="../../../media/icon.ico" />
  <link rel="icon" type="image/webp" href="../../../media/icon.webp" />

  <!-- Pre-paint dark mode, 10-theme palette, and iframe sync -->
  <script src="../../../js/theme-init.js"></script>

  <!-- Fonts -->
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Nunito:wght@400;600;700;800&family=JetBrains+Mono:wght@500;700&display=swap" rel="stylesheet" />

  <!-- Precompiled Tailwind & Shared Styles -->
  <link rel="stylesheet" href="../../../css/tailwind.generated.css" />
  <link rel="stylesheet" href="../../../css/base.css" />
  <link rel="stylesheet" href="../../../css/components.css" />
  <!-- Optional for A4 printables: <link rel="stylesheet" href="../../../css/klasskit-print.css" /> -->
  <link rel="stylesheet" href="./style.css" />

  <!-- Auth, Icons & Shared Components -->
  <script defer src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.105.4"></script>
  <script defer src="/supabase.js"></script>
  <script defer src="https://unpkg.com/lucide@1.16.0"></script>
  <!-- Optional: ../../../components/sets-library.js, bulk-import-modal.js, media-input.js, input-modal.js -->
  <script defer src="./script.js"></script>
  <script defer src="/js/analytics.js"></script>
</head>
<body class="min-h-screen flex flex-col">
  <script>
    window.addEventListener('DOMContentLoaded', async () => {
      await requireAuth(); // or requirePro() / requireAdmin()
      if (window.lucide) lucide.createIcons();
    });
  </script>
</body>
</html>
```

## 3. `games.json` Entry Schema
Every app registered in `games.json` follows this schema:

```json
{
  "id": "my-activity",
  "title": "My Activity",
  "category": "tool",
  "path": "./apps/tools/my-activity/index.html",
  "icon": "sparkles",
  "color": "text-blue",
  "description": "Concise one-line card subtitle",
  "tags": ["vocabulary", "interactive", "tool"],
  "difficulty": "easy",
  "ageRange": "6-14",
  "featured": false,
  "active": true,
  "pro": false,
  "new": true,
  "guide": {
    "short": "One-paragraph summary shown in the Hub activity guide.",
    "steps": [
      "Step 1 instructions.",
      "Step 2 instructions.",
      "Step 3 instructions."
    ]
  }
}
```
- Valid `category` values: `printable`, `tool`, `game`, `workshop`, `myspace`, `under-construction`.
- Optional access flags: `"pro": true`, `"adminOnly": true`.
- After adding or editing catalog entries, run `npm run docs:build` to regenerate the README library tables.

## 4. Storage Key, Iframe & URL Conventions
- **Device Preference Keys** *(retained across Sandbox/Cloud switches)*: `theme_hub`, `klasskit_colorTheme`, `klasskit_reduceMotion`, `soundMuted`, `theme_*`, `sound_*`, `*_zoom`, plus exact keys in `DEVICE_PREF_EXACT_KEYS` (`supabase.js`).
- **System Keys**: `kk_mode`, `kk_storage_owner`, `kk_current_user_id`, `kk_cloud_idb_registry`, `after_login`, `sb-*`.
- **App Data Keys** *(isolated per mode & backed up in `KlassKit_SandboxVault`)*: `prog_<toolKey>` (`saveProgress` / `loadProgress`), `klasskit_<appId>_v1`, `klasskit_<appId>_sets_v1`, `klasskit_<appId>_v1__meta`.
- **Hub → Iframe Theme Sync**: `Theme.syncToIframe()` updates `iframe.contentDocument.documentElement` directly when same-origin and sends `postMessage({ type: 'klasskit:theme-sync', dark, colorTheme }, window.location.origin)`.
- **URL Query Parameters**: `?player` / `?player=1` (Broadcast window), `?home=1` (stay on `index.html` instead of auto-redirecting to `hub.html`).

## 5. Architecture Pattern Docs (`ref/`)
| Document | Topic & Current Usage Note |
| :--- | :--- |
| [`ref/broadcast_channel_pattern.md`](../ref/broadcast_channel_pattern.md) | Standard Host/Broadcast `?player` sync protocol (`player-ready`, `resource-ref`, 16ms-throttled `state-update`, `.player-mode` CSS, `cast` icon) |
| [`ref/sets_management_pattern.md`](../ref/sets_management_pattern.md) | Set library lifecycle; for new or updated apps, use the drop-in [`components/sets-library.js`](../components/sets-library.js) implementation |
| [`ref/modal_toast_pattern.md`](../ref/modal_toast_pattern.md) | Confirm modal & toast patterns; use `css/tailwind.generated.css` instead of the legacy Tailwind CDN `<head>` snippet shown in the doc |
| [`ref/tooltip-design.md`](../ref/tooltip-design.md) | Singleton `[data-tooltip]` overlay specification |
