# 🍎 KlassKit: The Ultimate Classroom Command Center

![Version](https://img.shields.io/badge/version-1.9.45-blue?style=for-the-badge)
![Activities](https://img.shields.io/badge/activities-100%20Active-green?style=for-the-badge)
![Status](https://img.shields.io/badge/status-Active%20Development-orange?style=for-the-badge)
![Aesthetic](https://img.shields.io/badge/aesthetic-Soft%20Brutalism-pink?style=for-the-badge)
![Themes](https://img.shields.io/badge/themes-10%20Palettes%20%2B%20Dark%20Mode-purple?style=for-the-badge)

KlassKit is a curated, **no-build ecosystem of 100 active interactive tools, printables, and classroom games** (plus 3 modules in active development) built for ELT (English Language Teaching) and modern classrooms. Tailored for students aged 3–18, it turns any browser into a fast, zero-installation teaching workspace optimized for classroom projectors and 1366×768 Chromebooks.

> **Live Site:** [klasskit.fun](https://klasskit.fun) · **Catalog Registry:** [`games.json`](./games.json) · **Pattern Docs:** [`ref/`](./ref)

---

## 📑 Table of Contents

- [🌟 The KlassKit Experience](#-the-klasskit-experience)
- [🛡️ Operating Modes: Sandbox vs. Cloud & Storage Isolation](#️-operating-modes-sandbox-vs-cloud--storage-isolation)
- [🎨 Design System: Soft Brutalism & 10-Theme Engine](#-design-system-soft-brutalism--10-theme-engine)
- [🏗️ System Architecture & Core Subsystems](#️-system-architecture--core-subsystems)
- [🧩 The KlassKit Library (100 Active Modules)](#-the-klasskit-library)
- [🛡️ Admin Panel](#️-admin-panel)
- [📁 Repository Structure](#-repository-structure)
- [🤖 Developer Reference](./docs/DEVELOPMENT.md)
- [🛠️ Technology Stack](#️-technology-stack)
- [🚀 Get Started](#-get-started)
- [🙏 Credits & Vision](#-credits--vision)

---

## 🌟 The KlassKit Experience

KlassKit isn't a loose folder of widgets—it is a unified classroom workspace designed to remove setup friction during live lessons.

### 🚪 Public Entry & Navigation Flow
- **Landing Page (`index.html`)**: Public showcase and mode selector. Returning users with `localStorage.kk_mode` set are automatically redirected to `hub.html`; append `?home=1` (`index.html?home=1`) to revisit the marketing page.
- **Auth Gateway (`login.html`)**: Email & password Sign In, Sign Up (confirming via `api/confirmation.html`), and Forgot Password recovery (via `api/reset-password.html`).
- **Activity Hub (`hub.html`)**: Main multi-tab classroom workspace shell loading activities inside isolated same-origin iframes.

### ⚡ Core Hub Capabilities
- **📑 Multi-Tab Workspace, Tab Groups & Split Screen**: Keep up to **20 persistent activity tabs** open (`openTabs`), organize them into **8 color-coded collapsible tab groups** (`tabGroups`: Blue, Pink, Green, Orange, Purple, Teal, Red, Amber), drag-reorder tabs, or run two tools side-by-side in **Split Screen** (stacking vertically on mobile).
- **🔍 Discovery, Pinning & View Modes**: Press `/` anywhere to fuzzy-search across titles, descriptions, and tags. Switch between **Icons**, **Cards**, and **List** layouts, filter by category/difficulty/tags, sort (`A–Z`, `Z–A`, `Recently Used`, `Pinned First`), pin favorite activities, and resume from the **Recently Used** bar (up to 5 recent apps).
- **⏱️ Universal Floating Timer & Focus Mode**: Draggable countdown timer floating above every workspace tab with `1m`, `2m`, `3m`, `5m`, and `10m` presets, custom durations, synthesized Web Audio alarm, and distraction-free Focus Mode.
- **⚙️ Hub Settings & Theme Picker**: Structured 4-section settings modal (`Appearance`, `Library & Tabs`, `Audio & Timer`, `Data & Controls`) supporting 10 color palettes, Blackboard Dark Mode, Reduce Motion (`klasskit_reduceMotion`), synthesized UI click SFX (`AudioEngine`), live Announcements, a 10 MB storage usage meter, and the integrated **Media Manager**.
- **📚 Standardized App Tooling**:
  - **My Library (`components/sets-library.js`)**: Local-first workspace auto-persistence, optional inline saved-set sidebar or slide-over set drawer, Save/Rename/Save-as-Copy modal, `Ctrl/Cmd+S`, JSON backup, and 30-day tombstone cloud merge across **64 apps**.
  - **Guided Bulk Import (`components/bulk-import-modal.js`)**: Copyable AI-ready templates, syntax guides, live parser previews, and validation badges/warnings across **53 apps**.
  - **Dual-Window Broadcast (`BroadcastChannel`)**: Teacher host controls synced in real time to a dedicated `?player` / `?player=1` projector window across **22 apps**.
  - **Unified A4 Print Identity (`css/klasskit-print.css`)**: Consistent A4 headers (`Name`/`Date` lines), `"Made with KlassKit"` footers, and edge-to-edge Full-Board-on-Paper print themes across **21 apps**.

### ⌨️ Unified Keyboard Shortcuts
Press `?` outside text inputs to open the Hub shortcuts modal. The Hub also attaches bubble-phase `keydown` listeners into loaded same-origin activity iframes so app-level shortcuts run first (`e.preventDefault()`), while unhandled shortcuts bubble seamlessly to the Hub:

| Shortcut | Action |
| :--- | :--- |
| `?` | Toggle Keyboard Shortcuts Guide |
| `/` | Focus Library Search |
| `Alt + H` | Return Home |
| `F` | Toggle My Space Fullscreen |
| `Alt + 1–8` | Switch to Open Tab 1–8 |
| `Ctrl + Tab` | Next / Previous Tab |
| `Ctrl + R` | Reload Active Tool |
| `Ctrl + W` | Close Active Tab |
| `Esc` | Close Overlays / Exit Focus Mode / Return Home |

### 📽️ Built for Projectors & 1366×768 Chromebooks
- **High-Visibility Typography**: Large `Fredoka` display headings paired with legible `Nunito` UI text tuned for classroom projectors and interactive whiteboards.
- **1366×768 Viewport Ergonomics**: Core stages and sidebars fit standard school laptops without awkward clipping or page scrolling.
- **Washout-Resistant Contrast**: Distinct `2px–4px` borders, hard extruded shadows, and accessible `--on-*` / `--*-ink` contrast tokens stay crisp under bright fluorescent lighting.

---

## 🛡️ Operating Modes: Sandbox vs. Cloud & Storage Isolation

KlassKit supports two isolated modes depending on classroom privacy, connectivity, and device sharing:

| Capability | 🧪 KlassKit Sandbox (Local) | ☁️ KlassKit Cloud |
| :--- | :--- | :--- |
| **Setup** | Instant / No Account (`kk_mode = 'sandbox'`) | Email & Password Account (`login.html`, Supabase Auth) |
| **Privacy** | 100% On-Device | Supabase PostgreSQL with Row Level Security (RLS) + private `klasskit-media` bucket |
| **Connectivity** | Offline-ready PWA after load (`sw.js`) | Requires internet for sync (caches last data locally in `localStorage`) |
| **Persistence** | `localStorage` + unprefixed `IndexedDB` | Cloud PostgreSQL + `kk_cloud_*` prefixed `IndexedDB` + Signed Media URLs |
| **Roles & Access** | `Guest Teacher` in Hub (`pro` apps hidden in Hub) | `teacher`, `pro`, or `admin` (`profiles.role`) |

### 🔒 Shared-Computer Storage Isolation (`supabase.js`)
Classroom laptops are frequently shared between teachers. `supabase.js` enforces strict separation between Sandbox and Cloud data:
1. **Automatic IndexedDB Namespacing**: `supabase.js` patches `IDBFactory.prototype.open` and `deleteDatabase` at load time (`__kkIdbPatched`). Whenever `kk_mode !== 'sandbox'`, every app database (except `KlassKit_SandboxVault`) is transparently prefixed with `kk_cloud_` and tracked in `kk_cloud_idb_registry`.
2. **Sandbox Vault (`KlassKit_SandboxVault`)**: On Cloud login (`prepareCloudSession`), local Sandbox app entries are snapshotted into `KlassKit_SandboxVault` before clearing app storage for the Cloud user. On sign-out or mode switch (`teardownCloudSession`), cached Cloud `localStorage` keys and `kk_cloud_*` IndexedDBs are wiped and the user's Sandbox snapshot is restored (`restoreSandboxVaultSnapshot`).
3. **One-Time Cloud Import**: If a newly signed-in Cloud account has no cloud records and a non-empty Sandbox snapshot exists, `checkAndOfferSandboxImport()` prompts to migrate local Sandbox work into Cloud storage.
4. **Device vs. App Key Separation**: Device preferences (`theme_hub`, `klasskit_colorTheme`, `klasskit_reduceMotion`, `soundMuted`, `theme_*`, `sound_*`, `*_zoom`) persist across mode switches, whereas app data keys are cleanly isolated.

### 🎟️ Role-Based Access & Pro-Gated Modules (11)
Three user roles exist in `profiles.role`: **`teacher`** (default), **`pro`**, and **`admin`**.

- **11 catalog entries carry `"pro": true`**:
  - All 5 **My Space** apps (`myspace-home`, `tasks`, `schedule`, `my-class`, `admin-tracker`)
  - 3 **Teaching Tools** (`lesson-planner`, `library`, `obs`)
  - 2 **Classroom Games** (`dg`, `dnd-hub`)
  - 1 **Classroom Workshop** (`lesson-parser`)
- **Guard Behavior**:
  - In `hub.html`, `State.isPro()` hides `pro: true` entries from Sandbox (`Guest Teacher`) and `teacher` accounts.
  - On direct page load, `requireAuth()` allows Sandbox mode or any signed-in user; `requirePro()` permits Sandbox mode for local offline use/testing while redirecting non-pro Cloud accounts to `/api/unauthorized.html`; `requireAdmin()` blocks Sandbox mode (redirects to `/hub.html`) and non-admin Cloud accounts (redirects to `/api/unauthorized.html`).

---

## 🎨 Design System: Soft Brutalism & 10-Theme Engine

KlassKit pairs a tactile **Soft Brutalism** aesthetic with a centralized 10-theme CSS token engine (`css/base.css`, `css/tailwind.input.css`, `js/theme-init.js`).

### 🧱 Core Visual Rules
- **Typography**: `Fredoka` (`font-heading`, bold/uppercase with tight tracking) for titles, buttons, and badges; `Nunito` (`font-body`, weights 400/600/700/800) for body copy; `JetBrains Mono` (`font-mono`) for timers, shortcuts, and numeric readouts (plus display/handwriting utilities `font-hand`, `font-bebas`, `font-cinzel`, `font-lora`, `font-sigCaveat`, `font-sigDancing`, `font-sigPacifico` in `tailwind.config.js`).
- **Tactile Surfaces & Press Physics**: `2px–4px` dark borders (`border-line`, `border-3`, `border-4`), rounded corners (`rounded-xl`, `rounded-2xl`, `rounded-[2rem]` — never sharp 90° corners), extruded hard shadows (`shadow-hard-sm`, `shadow-hard`, `shadow-hard-md`, `shadow-hard-lg`), and `.btn-chunky` buttons that lift on hover (`translateY(-2px)`) and press flat on click (`translateY(4px)`).
- **Glassmorphism & Grid Canvas**: Frosted panels (`backdrop-filter: blur(16px)`) over a `32px` grid overlay canvas (`--grid-color`), paired with **Lucide Icons** (`lucide@1.16.0`), `animate-pop-in` / `animate-slide-down` micro-interactions, `focus-visible` outlines, and `prefers-reduced-motion` / `hub-reduce-motion` safeguards.
- **Custom Breakpoints (`tailwind.config.js`)**: `xs: 475px`, `ipad: 820px`, `3xl: 1600px`, `4xl: 1920px`.

### 🎨 10 Brand Color Themes (Light + Dark + Dynamic SVG Logo)
`js/theme-init.js` runs synchronously in `<head>` to prevent first-paint flashes, sets `html.dark` and `data-theme`, dynamically re-renders the SVG K-logo favicon & `<meta name="theme-color">`, and syncs theme changes across browser tabs (`storage` event) and workspace iframes (`postMessage` `'klasskit:theme-sync'`).

| Theme ID (`data-theme`) | Display Name | Aesthetic | Primary Swatches |
| :--- | :--- | :--- | :--- |
| `nusantara` *(default)* | **Nusantara** | Batik Indigo & Gold (`#faf7f0` / `#15223d`) | `#26468f` `#e5a229` `#c95b34` `#faf7f0` |
| `rainbow` | **Rainbow** | Colorful KlassKit (`#f8fafc` / `#020617` OLED) | `#ff4785` `#ff7e33` `#00d063` `#1ea7fd` |
| `earthy` | **Earthy** | Warm Parchment & Terracotta | `#4d6b45` `#a84a32` `#c9963b` `#efe8d8` |
| `sky` | **Sky** | Airy & High-Energy | `#1da1f2` `#ffe066` `#8ba3e3` `#f2f8fd` |
| `forest` | **Forest** | Botanical & Calm | `#183b2b` `#108a4e` `#b5ce4b` `#f4f1e4` |
| `sunset-coral` | **Sunset Coral** | Warm Editorial | `#d43f35` `#e5a135` `#b85612` `#fff8ee` |
| `berry-pop` | **Berry Pop** | Expressive & High-Energy | `#c0267d` `#6b2158` `#f472b6` `#faf5ff` |
| `solaris-gold` | **Solaris Gold** | High-Contrast Command | `#facc15` `#18181b` `#f59e0b` `#f8f9fa` |
| `cobalt-lime` | **Cobalt & Lime** | Fresh Modern SaaS | `#a3e635` `#0f294a` `#38bdf8` `#f4f8fb` |
| `paper` | **B&W Paper** | Ink & Worksheet Minimal | `#111111` `#52525b` `#d4d4d8` `#faf9f6` |

> Older stored theme names are automatically migrated in `js/theme-init.js`: `classic` and `legacy` → `rainbow`, `pastel` → `berry-pop`, `botanical` → `sunset-coral`, `oceanic` → `cobalt-lime`, `monochrome` → `paper`; missing or unknown IDs fall back to `nusantara`.

### 🖍️ Semantic Tokens & Print Chrome
- **Semantic Tailwind Tokens (`tailwind.config.js`)**: `bg-canvas`, `bg-card`, `bg-surface-muted`, `bg-glass`, `text-ink`, `text-ink-muted`, `border-line`, `border-line-muted`, contrast foregrounds (`text-on-pink`, `text-on-orange`, `text-on-green`, `text-on-blue`), high-contrast text accents (`text-pink-ink`, `text-orange-ink`, `text-green-ink`, `text-blue-ink`, `text-hero-accent`), plus an automatic `.bg-{color}.text-white` safety rule in `css/tailwind.input.css`.
- **Unified Print Identity (`css/klasskit-print.css`)**: Provides `.kk-print-header` (customizable student fields + `.kk-print-badge`), `.kk-print-brand-footer` (`Made with KlassKit`), and full-bleed board print backgrounds (`#print-area.print-full-board[data-board-background="grass"|"road"|"wood"]`). Handouts use the shared header where practical; Note Maker uses matching SVG artwork to preserve its editable fields and exports, while customizable worksheets and specialized cut-outs and boards retain their own layouts.

---

## 🏗️ System Architecture & Core Subsystems

KlassKit is a **zero-bundler, vanilla ES6+ static Single Page Application** backed by **precompiled Tailwind CSS v3** and **Supabase**:

- **Zero Runtime Tailwind CDN**: Every root page, `/admin/`, `/api/`, and **121 HTML files under `apps/`** link the precompiled `css/tailwind.generated.css` stylesheet (0 files load `cdn.tailwindcss.com`).

### 🧩 Hub Shell Modules (`js/hub/`)
| File | Responsibility |
| :--- | :--- |
| `js/hub/core.js` | `CONFIG`, `State`, `Storage` (`HubStorage`), `AudioEngine` (Web Audio API SFX), `Theme`, `HubSettings` registry, and global tooltips |
| `js/hub/ui.js` | `UI` helpers, `Hero` stats/greeting, `StorageManager` quota meter, `Announcements`, `RecentGames`, `HistoryManager`, and `PinnedGames` |
| `js/hub/views.js` | `GameGrid` rendering, `ViewMode` (`cards`/`icons`/`list`), `ViewManager`, `LandingPage`, `LibraryFilters`, `MySpace` host shell, and `InputPopup` |
| `js/hub/workspace.js` | `TabManager` — up to 20 tabs, 8-color tab groups, drag-and-drop reordering, Split Screen layout, and tab context menus |
| `js/hub/timer.js` | `Timer` — draggable floating countdown widget with presets (`1m`–`10m`), Web Audio alarm, and persisted coordinates |
| `js/hub/app.js` | `App` lifecycle, `GameModal`, global search, `ShortcutsModal`, `SettingsModal`, `ThemePicker`, auth indicator, display name modal, and `MobileUI` |

### 🧱 Shared Components & Platform Scripts
| File | Global Export(s) | Adoption | Purpose |
| :--- | :--- | :--- | :--- |
| `js/theme-init.js` | `window.KlassKitTheme` | Hub, Admin, Login, 81 Apps | Pre-paint dark/color-theme init, dynamic SVG favicon, live cross-tab & `postMessage` iframe sync |
| `js/analytics.js` | *(IIFE)* | Root & Apps | Cookieless Cloudflare Web Analytics beacon (skipped on `localhost`, `127.0.0.1`, `file:`, `.local`, `.vercel.app`, `.pages.dev`) |
| `supabase.js` | `db`, `requireAuth`, `requirePro`, `requireAdmin`, `isSandbox`, `getUser`, `getCloudUser`, `getUserProfile`, `saveProgress`, `loadProgress`, `uploadMedia`, `compressImage`, `resolveMediaUrl(s)`, `getUserStorageUsage`, `saveDndSave`/`loadDndSaves`/`deleteDndSave`, `vtt*` | All Guarded Pages | Auth, guards, Sandbox Vault, IDB prefix isolation, sanitized cloud progress sync, WebP media uploads, and VTT APIs |
| `components/sets-library.js` | `window.KlassKitSets` | 64 Apps | Local-first workspace + optional inline saved-set sidebar or `My Library` slide-over drawer, Save/Rename/Save-as-Copy modal, `Ctrl/Cmd+S`, 30-day tombstone cloud merge, non-destructive legacy migration, JSON export/import |
| `components/bulk-import-modal.js` | `window.KlassKitBulkImport` | 53 Apps | Guided copy-template + AI-ready prompt templates + live parser preview modal with counts, badges, and warnings |
| `components/input-modal.js` | `showInputModal`, `quickPrompt`, `showAlertModal`, `showConfirmModal` | Hub, Admin, Apps | Standardized Soft Brutalism modal prompts and confirmation dialogs |
| `components/media-manager.js` | `MediaManager` | Hub | Unified Sandbox `IndexedDB` + Cloud Storage (`klasskit-media`) file browser, search/sort, bulk deletion, and quota reconciliation |
| `components/media-input.js` | `window.KlassKitMediaInput` | 27 Apps | Shared image upload, compression/Cloud Storage routing, signed URL resolution, URL/paste modals, and print image waiting |
| `components/worksheet-view.js` | *(IIFE)* | 10 Printables | Worksheet/Game view switch that scales the print area on screen and restores it for `window.print()` |
| `components/app-bootstrap.js` | `window.KlassKitBootstrap` | 3 Apps (`tracer-whiteboard`, `domino-maker`, `whiteboard`) | Legacy app bootstrap helper (superseded for new apps by `js/theme-init.js` + `css/tailwind.generated.css`) |
| `apps/my-space/shared/sync.js` | `window.Sync` | My Space (`schedule`, `admin-tracker`, `tasks`) | Dual-mode Supabase/localStorage sync layer with recurrence promotion logic |

### 📡 Dual-Window Broadcast (`BroadcastChannel`, 22 Apps)
Following [`ref/broadcast_channel_pattern.md`](./ref/broadcast_channel_pattern.md), teacher host views open a second projector window with `?player` (or `?player=1`):
- On load, the Broadcast window pings `player-ready`; the host replies with `resource-ref` and 60fps-throttled (16ms) `state-update` messages.
- Heavy assets stay in local `IndexedDB` instead of being re-sent every tick, and `.player-mode` CSS hides teacher answers/notes while keeping spatial card layout intact.
- **Supported in 22 apps**:
  - **Printables (6)**: `Crossword`, `Cryptogram`, `Line Connect`, `Roll & Read`, `Word Search and Snake`, `Snake Puzzle`
  - **Tools (1)**: `Spin Wheel`
  - **Games (15)**: `RPG Hub` (Arcane VTT `dnd-map`), `Flashcard Displayer`, `Magic Cups`, `Fix-Em`, `Hangman`, `Mystery Tiles`, `Quiz Maker`, `Quiz Block`, `Reveal Pic`, `Spell It`, `Unscramble Word`, `Word Animator`, `Flashcards`, `Word Rush`, `Word Sort`

### 📴 PWA & Service Worker (`sw.js`, `manifest.json`)
- Versioned cache `klasskit-v1.9.28` (automatically updated by `bump.js`) pre-caches core HTML shells, Hub/Admin scripts, shared components, CSS, and media previews.
- **Fetch Strategy**:
  - `supabase.co` and `cloudflareinsights.com`: **Bypassed (Network-Only)**
  - HTML navigations (`request.mode === 'navigate'`): **Network-First** with `404.html` and offline shell fallbacks
  - Static assets (JS, CSS, JSON, images): **Stale-While-Revalidate**

### 🗄️ Supabase Backend, Media Pipeline & Backups
- **Database Tables (`supabase/sql/`)**:
  - **Core**: `profiles`, `user_progress`, `announcements`, `storage_quotas`, `notes`, `note_folders`, `spreadsheets`
  - **My Space**: `myspace_events`, `myspace_settings`, `myspace_class_admin`, `myspace_class_units`, `myspace_tasks`, `myspace_task_categories`, `myspace_my_class`, `myspace_clock`, `myspace_clock_schedules`
  - **Dedicated App Tables**: `tools_cardmaker`, `tools_puzzlemaker`, `tools_worksheetmaker`, `tools_dnd`, `workshop_lessonparser`, `workshop_lessonparser_modules`
  - **Arcane VTT (`RPG Hub`)**: `vtt_campaigns`, `vtt_maps`, `vtt_wall_data`, `vtt_tokens`, `vtt_token_library`, `vtt_fog_shapes`, `vtt_waypoints`
- **Hardening & Security (`supabase/sql/phase1`–`phase12`, plus `tools_dnd_vtt.sql` and `tools_lessonplanner.sql`)**:
  - Row Level Security (RLS) across user tables, `protect_profile_role` and `protect_storage_limit` triggers, atomic storage quota triggers (`sync_storage_on_insert`, `sync_storage_on_update`, `sync_storage_on_delete`), `sanitizeCloudPayload()` (strips raw `data:` URLs and strings `> 10,000` chars before writing to `user_progress`), and `private.*` / `public.admin_*` RPCs.
- **Media Pipeline (`klasskit-media` Private Bucket)**:
  - Images (except SVGs) are compressed client-side via `browser-image-compression` (`maxSizeMB: 0.2`, `maxWidthOrHeight: 800`, `image/webp`) against a default **10 MB** user quota, stored privately under `{user_id}/{toolId}/...`, and resolved via batched/cached Signed URLs (`resolveMediaUrls`).
- **Automated Backups (`.github/workflows/supabase-backup.yml`)**:
  - Runs every 12 hours (`00:00` & `12:00 UTC`), dumping PostgreSQL 17 (`pg_dump --format=custom`) and syncing `klasskit-media` via `.github/scripts/sync-supabase-storage.mjs` to Cloudflare R2 (`klasskit-supabase-backups`).

---

## 🧩 The KlassKit Library

The catalog in `games.json` organizes **100 active modules** into five core zones, plus **3 Work in Progress** modules:

<!-- BEGIN GENERATED LIBRARY: npm run docs:build -->

> **Legend:** `PRO` = Requires `pro` or `admin` role in Cloud mode · `?player` = Supports Dual-Window `BroadcastChannel` Broadcast

### 🖨️ Printables (26)

*Ready-to-print A4 worksheets, handouts, flashcards, and classroom board puzzles.*

| Printable | ID & Path | Description |
| :--- | :--- | :--- |
| **Bingo Maker** | `bingomaker` · [`apps/printables/bingomaker/`](./apps/printables/bingomaker/index.html) | Custom Printable Bingo Card Generator & Live Caller |
| **Cards Maker** | `card-maker` · [`apps/printables/card-maker/`](./apps/printables/card-maker/index.html) | Flashcard generator; smaller grids move overflow cards to additional pages, and replacing cards or removing pictures requires confirmation. Removing pictures from a workspace leaves saved-set images intact. |
| **Crossword** `?player` | `crossword` · [`apps/printables/crossword/`](./apps/printables/crossword/index.html) | Printable Crossword Puzzle Sheet Maker |
| **Cryptogram** `?player` | `cryptogram` · [`apps/printables/cryptogram/`](./apps/printables/cryptogram/index.html) | Number Cipher & Vocabulary Decoder Maker |
| **Dice Maker** | `dice-maker` · [`apps/printables/dice-maker/`](./apps/printables/dice-maker/index.html) | Printable 3D Paper Dice & Cube Maker |
| **Domino Maker** | `domino-maker` · [`apps/printables/domino-maker/`](./apps/printables/domino-maker/index.html) | Printable Domino Matching Card Maker |
| **Info Gap Maker** | `info-gap` · [`apps/printables/info-gap/`](./apps/printables/info-gap/index.html) | Paired Speaking & Reading Handout Maker |
| **Survey Maker** | `interview-maker` · [`apps/printables/interview-maker/`](./apps/printables/interview-maker/index.html) | Printable Class Survey & Mingle Sheet |
| **Labyrinth Quest** | `labyrinth-quest` · [`apps/printables/labyrinth-quest/`](./apps/printables/labyrinth-quest/index.html) | Point-Hunting Classroom Maze Sheet Maker |
| **Line Connect** `?player` | `line-connect` · [`apps/printables/line-connect/`](./apps/printables/line-connect/index.html) | Multi-Column Line Matching Sheet Maker |
| **Maze Maker** | `maze-maker` · [`apps/printables/maze-maker/`](./apps/printables/maze-maker/index.html) | Word Path & Wall Maze Handout Maker |
| **Note Maker** | `note-maker` · [`apps/printables/note-maker/`](./apps/printables/note-maker/index.html) | Printable A4 Lined & Grid Note Maker |
| **Paper Grass** | `paper-grass` · [`apps/printables/paper-grass/`](./apps/printables/paper-grass/index.html) | Tear-Strip Sentence Puzzle Sheet Maker |
| **Path Board** | `path-board` · [`apps/printables/path-board/`](./apps/printables/path-board/index.html) | Printable Path Board Game Sheet Maker |
| **Puzzle Maker** | `puzzle-maker` · [`apps/printables/puzzle-maker/`](./apps/printables/puzzle-maker/index.html) | Printable Jigsaw, Cut-Out & Scrambled Picture Puzzle Maker |
| **Roll & Read** `?player` | `roll-and-read` · [`apps/printables/roll-and-read/`](./apps/printables/roll-and-read/index.html) | Dice Roll & Read 6×6 ESL Grid Maker |
| **Running Dictation** | `running-dictation` · [`apps/printables/running-dictation/`](./apps/printables/running-dictation/index.html) | Wall Poster, Sentence Strips & Dictation Worksheet Maker |
| **Slides & Ladders** | `chutes-ladders` · [`apps/printables/chutes-ladders/`](./apps/printables/chutes-ladders/index.html) | Printable Slides & Ladders Board Maker |
| **Tracing Maker** | `tracing-maker` · [`apps/printables/tracing-maker/`](./apps/printables/tracing-maker/index.html) | Handwriting, Paths, Shapes & Name Mat Maker |
| **Word Search and Snake** `?player` | `wordsearch` · [`apps/printables/wordsearch/`](./apps/printables/wordsearch/index.html) | Printable Word Search & Snake Maker |
| **Snake Puzzle** `?player` | `word-snake` · [`apps/printables/word-snake/`](./apps/printables/word-snake/index.html) | Printable Word Snake Puzzle Sheet Maker |
| **Worksheet Maker** | `worksheet-maker` · [`apps/printables/worksheet-maker/`](./apps/printables/worksheet-maker/index.html) | Custom Printable Classroom Worksheet Maker |
| **Fill in The Blank** | `fillit-printable` · [`apps/printables/fillit/`](./apps/printables/fillit/index.html) | Printable Cloze & Gap-Fill Worksheet Maker |
| **Word Sort Worksheet** | `word-sort-printable` · [`apps/printables/word-sort/`](./apps/printables/word-sort/index.html) | Printable Category Sorting Sheet Maker |
| **Fix-Em Worksheet** | `fixem-printable` · [`apps/printables/fixem/`](./apps/printables/fixem/index.html) | Printable Grammar Error-Hunt Sheet Maker |
| **Secret Code Worksheet** | `secret-code-printable` · [`apps/printables/secret-code/`](./apps/printables/secret-code/index.html) | Printable Secret Code Decoder Worksheet |

### 🧰 Teaching Tools (23)

*Essential utilities for real-time classroom management, sound monitoring, and live instruction.*

| Tool | ID & Path | Description |
| :--- | :--- | :--- |
| **Activity Bank** | `actbank` · [`apps/tools/actbank/`](./apps/tools/actbank/index.html) | Curated ESL Activities & Lesson Flow Bank |
| **Class Tally** | `classtally` · [`apps/tools/classtally/`](./apps/tools/classtally/index.html) | Positive Classroom Engagement Tally Tool |
| **Clock** `?player` | `clockcalendar` · [`apps/tools/clockcalendar/`](./apps/tools/clockcalendar/index.html) | Projector Classroom Clock & Timer Widget |
| **Notes** | `lessonnotes` · [`apps/tools/lessonnotes/`](./apps/tools/lessonnotes/index.html) | Auto-Saving Digital Lesson Plan Notebook |
| **Poster Studio** `?player` | `poster-studio` · [`apps/tools/poster-studio/`](./apps/tools/poster-studio/index.html) | Classroom Poster & Anchor Chart Maker |
| **Voice Meter 2D** | `roar-snore` · [`apps/tools/roar-snore/`](./apps/tools/roar-snore/index.html) | Classroom Sound Monitor (2D): Quiet Beast, Roar Battle, Voice Gauge & Bouncy Lab |
| **Scoreboard** `?player` | `scoreboard` · [`apps/tools/scoreboard/`](./apps/tools/scoreboard/index.html) | High-Visibility Classroom Team Scoreboard |
| **Scrambler** | `scrambler` · [`apps/tools/scrambler/`](./apps/tools/scrambler/index.html) | Word & Sentence Scramble Display Tool |
| **Slides** `?player` | `presentations` · [`apps/tools/presentations/`](./apps/tools/presentations/index.html) | Quick Text-to-Slide Classroom Presenter |
| **Smart Dictionary** | `smart-dictionary` · [`apps/tools/smart-dictionary/`](./apps/tools/smart-dictionary/index.html) | Interactive Vocabulary Cards & Word Bank |
| **Speedy Slides** `?player` | `speedyslides` · [`apps/tools/presentations/simple/`](./apps/tools/presentations/simple/index.html) | Fast Minimal Classroom Slide Builder |
| **Spin Wheel** `?player` | `spinwheel` · [`apps/tools/spinwheel/`](./apps/tools/spinwheel/index.html) | 4-in-1 Picker Wheel & Elimination Grid |
| **Task Assigner** | `taskassigner` · [`apps/tools/taskassigner/`](./apps/tools/taskassigner/index.html) | Classroom Jobs & Student Role Assigner |
| **Teacher Library** `PRO` | `library` · [`apps/tools/library/`](./apps/tools/library/index.html) | Teaching Guides & Classic Book Reader |
| **Team Picker** `?player` | `teampicker` · [`apps/tools/teampicker/`](./apps/tools/teampicker/index.html) | Instant Random Team & Group Generator |
| **Grammar Diver** | `tenses-101` · [`apps/tools/tenses-101/`](./apps/tools/tenses-101/index.html) | English Grammar Dictionary & Tense Explorer |
| **Video Library** | `youtube` · [`apps/tools/youtube/`](./apps/tools/youtube/index.html) | Curated Classroom Video & Audio Player |
| **Whiteboard** `?player` | `whiteboard` · [`apps/tools/whiteboard/`](./apps/tools/whiteboard/index.html) | Infinite Digital Canvas & Drawing Board |
| **Word List** | `wordlist` · [`apps/tools/wordlist/`](./apps/tools/wordlist/index.html) | Projector Word List & Random Picker |
| **Classroom Studio** | `classroom-studio` · [`apps/tools/classroom-studio/`](./apps/tools/classroom-studio/index.html) | Multi-Slide, Flashcard & Poster Studio |
| **Happy House** | `happy-house` · [`apps/tools/happy-house/`](./apps/tools/happy-house/index.html) | Living Cutaway Dollhouse Classroom World |
| **Media Deck** | `media-deck` · [`apps/tools/media-deck/`](./apps/tools/media-deck/index.html) | Instant Multi-Media Classroom Slide Deck |
| **Voice Meter 3D** | `roar-snore-3d` · [`apps/tools/roar-snore-3d/`](./apps/tools/roar-snore-3d/index.html) | 3D Classroom Sound Monitor with 6 guardian beasts, bell, timer & star rewards |

### 🎮 Classroom Games (37)

*High-engagement battles, team challenges, and language games.*

| Game | ID & Path | Description |
| :--- | :--- | :--- |
| **Tracer Whiteboard** `?player` | `tracer-whiteboard` · [`apps/games/tracer-whiteboard/`](./apps/games/tracer-whiteboard/index.html) | Interactive Handwriting & Shape Tracing |
| **Fill It** `?player` | `fillit` · [`apps/games/fillit/`](./apps/games/fillit/index.html) | Fill-in-the-Blank Grammar & Word Bank |
| **Card Match** `?player` | `cardmatch` · [`apps/games/cardmatch/`](./apps/games/cardmatch/index.html) | Visual Pair & Memory Matching Game |
| **Detective Game** `PRO` `?player` | `dg` · [`apps/games/dg/`](./apps/games/dg/index.html) | Narrative Mystery & Deduction Team Game |
| **Fix-Em** `?player` | `fixem` · [`apps/games/fixem/`](./apps/games/fixem/index.html) | Grammar Error Detective Team Challenge |
| **Flashcard Displayer** `?player` | `fc-play` · [`apps/games/fc-play/`](./apps/games/fc-play/index.html) | Interactive Flashcard Display Board Game |
| **Flashcards** `?player` | `word-flashcard` · [`apps/games/word-flashcard/`](./apps/games/word-flashcard/index.html) | Digital Flashcard Flip & Review Suite |
| **Four in a Row** `?player` | `connect-four` · [`apps/games/connect-four/`](./apps/games/connect-four/index.html) | Two-Team & AI Four-in-a-Row Strategy |
| **Freeze Dance** `?player` | `freezedance` · [`apps/games/freezedance/`](./apps/games/freezedance/index.html) | High-Energy Classroom Movement & Freeze |
| **Guess the Emoji** `?player` | `guessemoji` · [`apps/games/guessemoji/`](./apps/games/guessemoji/index.html) | Guess the Phrase from Emoji Clues |
| **Hangman** `?player` | `hangman` · [`apps/games/hangman/`](./apps/games/hangman/index.html) | Classic Word Rescue & Letter Guessing |
| **Hot Seat** `?player` | `hotseat` · [`apps/games/hotseat/`](./apps/games/hotseat/index.html) | Fast-Paced Taboo & Guessing Challenge |
| **Magic Cups** `?player` | `findball` · [`apps/games/findball/`](./apps/games/findball/index.html) | Illustrated Cup Shuffle & Memory Game |
| **Memory Block** `?player` | `simon-memory` · [`apps/games/simon-memory/`](./apps/games/simon-memory/index.html) | Sensory Color & Pattern Memory Game |
| **Memory Card** `?player` | `cardmemory` · [`apps/games/cardmemory/`](./apps/games/cardmemory/index.html) | Fast-Paced Memory Card Blitz Game |
| **Mystery Tiles** `?player` | `mystery-tiles` · [`apps/games/mystery-tiles/`](./apps/games/mystery-tiles/index.html) | Surprise Tile Quiz & Power-Up Battle |
| **Quiz Block** `?player` | `quizblock` · [`apps/games/quizblock/`](./apps/games/quizblock/index.html) | Block-Based Team Quiz Battle Game |
| **Quiz Maker** `?player` | `quiz` · [`apps/games/quiz/`](./apps/games/quiz/index.html) | Interactive Classroom Quiz Game Builder |
| **Reveal Pic** `?player` | `reveal-picture-game` · [`apps/games/reveal-picture-game/`](./apps/games/reveal-picture-game/index.html) | Tile, Blur & Zoom Picture Reveal Game |
| **Role & Speak** `?player` | `role-and-speak` · [`apps/games/role-and-speak/`](./apps/games/role-and-speak/index.html) | Dice-Powered Speaking & Grammar Challenge |
| **RPG Hub** `PRO` `?player` | `dnd-hub` · [`apps/games/dnd-hub/`](./apps/games/dnd-hub/index.html) | Fantasy RPG toolkit with character roster, arcane tabletop VTT (`dnd-map`), and dungeon printer |
| **Secret Code** `?player` | `secret-code` · [`apps/games/secret-code/`](./apps/games/secret-code/index.html) | Caesar, Number & Mirror Cipher Game |
| **Spell It** `?player` | `spellit` · [`apps/games/spellit/`](./apps/games/spellit/index.html) | Interactive Phonics & Spelling Arena |
| **Stop the Bus** `?player` | `stopthebus` · [`apps/games/stopthebus/`](./apps/games/stopthebus/index.html) | High-Speed Category Vocabulary Race |
| **Story Dice** `?player` | `storydice` · [`apps/games/storydice/`](./apps/games/storydice/index.html) | 3D Storytelling Dice Tabletop & Speaking Prompts |
| **Story Order** `?player` | `story-ordering` · [`apps/games/story-ordering/`](./apps/games/story-ordering/index.html) | Interactive Story Sequencing Game |
| **This or That** `?player` | `this-or-that` · [`apps/games/this-or-that/`](./apps/games/this-or-that/index.html) | Classroom Opinion & Movement Icebreaker |
| **Tic-Tac-Toe** `?player` | `tictactoe` · [`apps/games/tictactoe/`](./apps/games/tictactoe/index.html) | Grid Strategy, AI & Vanishing Mode |
| **Undercover** | `undercover` · [`apps/games/undercover/`](./apps/games/undercover/index.html) | Social Deduction Word & Role Mystery |
| **Unscramble Sentence** `?player` | `sentence-unscrambler` · [`apps/games/sentence-unscrambler/`](./apps/games/sentence-unscrambler/index.html) | Drag-and-Drop Sentence Order Practice |
| **Unscramble Word** `?player` | `unscramble` · [`apps/games/unscramble/`](./apps/games/unscramble/index.html) | Timed Letter & Word Spelling Challenge |
| **Who Is It?** `?player` | `guesswho` · [`apps/games/guesswho/`](./apps/games/guesswho/index.html) | Character Question & Deduction Battle |
| **Word Animator** `?player` | `wordanimator` · [`apps/games/wordanimator/`](./apps/games/wordanimator/index.html) | Animated Flash Word Display Game |
| **Word Rush** `?player` | `word-rush` · [`apps/games/word-rush/`](./apps/games/word-rush/index.html) | High-Speed Countdown Vocabulary Race |
| **Word Sort** `?player` | `word-sort` · [`apps/games/word-sort/`](./apps/games/word-sort/index.html) | Strategic Category Sorting Team Battle |
| **Detective Stories** `?player` | `detective-stories` · [`apps/games/detective-stories/`](./apps/games/detective-stories/index.html) | ESL Yes/No Lateral-Thinking Mystery Game |
| **Magic Cups 3D** `?player` | `findball-3d` · [`apps/games/findball-3d/`](./apps/games/findball-3d/index.html) | 3D Cup Shuffle & Memory Game with 10 hollow sculpted cups, 6 diorama scenes, parabolic arc swaps & Challenge Cards |

### 🛠️ Classroom Workshop (4)

*Utilities for prepping texts, visuals, PDFs, and lesson materials.*

| Tool | ID & Path | Description |
| :--- | :--- | :--- |
| **Image Studio** | `image-workshop` · [`apps/workshop/image-workshop/`](./apps/workshop/image-workshop/index.html) | Classroom Image, Cutout & PDF Studio |
| **Lesson Studio** `PRO` | `lesson-parser` · [`apps/workshop/lesson-parser/`](./apps/workshop/lesson-parser/index.html) | Lesson Vocabulary & Grammar Extraction Studio |
| **PDF Studio** | `pdf-studio` · [`apps/workshop/pdf-studio/`](./apps/workshop/pdf-studio/index.html) | Local PDF Merge, Booklet & Annotator Studio |
| **Text Studio** | `text-workshop` · [`apps/workshop/text-workshop/`](./apps/workshop/text-workshop/index.html) | Classroom Text, Formatting & OCR Studio |

### 🌍 Worlds (5)

*Interactive 2D and 3D rooms, houses, and town maps for prepositions, directions, and speaking.*

| World | ID & Path | Description |
| :--- | :--- | :--- |
| **Town Map Maker** | `town-map-maker` · [`apps/worlds/town-map-maker/`](./apps/worlds/town-map-maker/index.html) | ESL Directions, Vocabulary & Procedural Maps |
| **Room Maker** | `room-forge` · [`apps/worlds/room-forge/`](./apps/worlds/room-forge/index.html) | 2D Floor Plans, Furniture & ESL Prepositions |
| **3D Town** | `3d-mini-town-navigator` · [`apps/worlds/3d-mini-town-navigator/`](./apps/worlds/3d-mini-town-navigator/index.html) | Sunnybrook 3D Coastal Town Driving & Directions |
| **3D House** | `3d-preposition-house` · [`apps/worlds/3d-preposition-house/`](./apps/worlds/3d-preposition-house/index.html) | 3D Two-Story House & Prepositions Practice |
| **World Items** | `world-items` · [`apps/worlds/world-items/`](./apps/worlds/world-items/index.html) | Illustrated ESL Scenes, Worksheets & 200 Items |

### 🏡 My Space (5 — Pro / Admin)

*Personal teacher workspace for planning, tasks, schedules, and student records.*

| App | ID & Path | Description |
| :--- | :--- | :--- |
| **My Admin** `PRO` | `admin-tracker` · [`apps/my-space/admin-tracker/`](./apps/my-space/admin-tracker/index.html) | Unit & Lesson Progress Admin Tracker |
| **My Class** `PRO` | `my-class` · [`apps/my-space/class/`](./apps/my-space/class/index.html) | Class Roster & Student Progress Tracker |
| **My Schedule** `PRO` | `schedule` · [`apps/my-space/schedule/`](./apps/my-space/schedule/index.html) | Weekly Timetable & Lesson Schedule Manager |
| **My Space** `PRO` | `myspace-home` · [`apps/my-space/`](./apps/my-space/index.html) | Unified Teacher Workspace & Live Dashboard |
| **My Task** `PRO` | `tasks` · [`apps/my-space/tasks/`](./apps/my-space/tasks/index.html) | Classroom Priority & Daily Task Tracker |

### 🚧 Work in Progress (3)

*Prototypes under active development — usable in class, but still changing.*

| Module | ID & Path | Description |
| :--- | :--- | :--- |
| **Lesson Planner** `PRO` | `lesson-planner` · [`apps/wip/lesson-planner/`](./apps/wip/lesson-planner/index.html) | Pro ESL Course Binder & Lesson Pacer |
| **Observation Form** `PRO` | `obs` · [`apps/wip/obs/`](./apps/wip/obs/index.html) | Structured Classroom Observation Form |
| **CSV Studio** | `csv-studio` · [`apps/wip/csv-studio/`](./apps/wip/csv-studio/index.html) | Edit, Clean & Print Lesson CSV Tables |

<!-- END GENERATED LIBRARY -->

### 🧭 Multi-Page Sub-Modules & Editors
Several parent modules host specialized sub-pages and editors:
- **RPG Hub (`apps/games/dnd-hub/pages/`)**: `character`, `dnd-map` (Arcane Tabletop VTT with `?player`), `dnd-print`, `soundboard`
- **Reveal Pic (`apps/games/reveal-picture-game/pages/`)**: `blur.html`, `tiles.html`, `zoom.html`
- **Spin Wheel (`apps/tools/spinwheel/pages/`)**: `elim.html`, `odd.html`, `pencil.html`, `wheel.html`
- **Image Studio (`apps/workshop/image-workshop/pages/`)**: `converter.html`, `editor.html`, `remove-bg.html`, `splitter.html`
- **Text Workshop (`apps/workshop/text-workshop/pages/`)**: `analyzer.html`, `case.html`, `formatter.html`
- **Other Sub-Apps / Editors**: `apps/tools/presentations/simple/` (`Speedy Slides`), `apps/games/dg/editor/` (`Detective Game` editor), `apps/tools/library/editor.html` (`Teacher Library` editor)

---

## 🛡️ Admin Panel

A dedicated dashboard at [`/admin/`](./admin/index.html) provides system-wide oversight for authorized `admin` users (`requireAdmin()`):

- **8 Workspace Views**: `Dashboard`, `Users`, `Profile`, `Data Details`, `Cloud Usage`, `System Logs`, `Announcements`, and `Settings`.
- **Modular JS Architecture (`admin/js/`)**: `core.js`, `stats.js`, `users.js`, `cloud.js`, `audit.js`, and `settings.js`, visualized with **Chart.js 4.5.1** and powered by server-side `admin_*` Supabase RPCs (`phase3_admin_rpcs.sql`, `phase6_admin_user_breakdown.sql`).
- **Operational Capabilities**: Filter/search users and records (`/`), inspect per-user Cloud Sync and My Space details, exclude test users from analytics, reconcile `storage_quotas`, inspect unified audit logs, and publish Hub announcements.
- **Analysis export**: Download the currently loaded dashboard RPC summary as JSON, including its load time, chart window, timezone offset (JavaScript `getTimezoneOffset` minutes, when supported), and excluded user IDs. This is a summary, not a complete export of user records; its ranked and recent lists are limited by the RPC. It can contain identifiable users and activity, so review it before sharing with an AI service. Search the Profile view by name, email, or ID to inspect a user's activity and data breakdown, including accounts excluded from dashboard analytics.
- **Profile overview**: The profile ranks tools by recorded activity and charts the available 14-day activity breakdown from `phase6_admin_user_breakdown.sql`. Saved records/items are attributed to their latest timestamps and tab history can retain only the latest open per tool; these figures are not usage duration or a complete event history. Older RPCs still show their available tool totals, with daily activity and detailed columns marked unavailable.

---

## 📁 Repository Structure

```text
klasskit/
├── index.html                    # Public landing / marketing page (?home=1 bypasses redirect)
├── hub.html                      # Main activity hub & multi-tab workspace shell
├── login.html                    # Email/password auth gateway & reset flow
├── 404.html                      # Custom fallback page (with SW 404 detection marker)
├── games.json                    # Central catalog registry (103 entries, 100 active)
├── manifest.json                 # PWA manifest
├── sw.js                         # Service Worker (Network-First nav, SWR assets, bypass API)
├── supabase.js                   # Auth, guards, Sandbox Vault, IDB isolation, sync & media APIs
├── bump.js                       # Version bumper (games.json, README.md, sw.js, package*.json)
├── package.json                  # Scripts (css:build, css:watch, docs:build, seo:build, app:find, check, test:smoke, test:agent, test:chromium) & dev dependencies
├── tailwind.config.js            # Shared Tailwind CSS v3 config, tokens, breakpoints & safelist
├── playwright.config.js          # Cross-browser E2E config (serves on :4173, blocks SW)
├── serve.json                    # Local static server config ("cleanUrls": false)
├── robots.txt                    # Crawl rules (private routes disallowed)
├── sitemap.xml                   # Generated public URL map
├── docs/                         # Developer reference (DEVELOPMENT.md)
│
├── js/
│   ├── theme-init.js             # Pre-paint dark/color-theme init, dynamic favicon & live sync
│   ├── analytics.js              # Cookieless Cloudflare Web Analytics loader
│   └── hub/                      # Hub modules (core, ui, views, workspace, timer, app)
│
├── apps/                         # Self-contained activity modules (100 active)
│   ├── printables/               # A4 printable generators & word puzzle makers (26)
│   ├── tools/                    # Live teaching tools & classroom utilities (23)
│   ├── games/                    # Interactive classroom games (37)
│   ├── workshop/                 # Text, image, PDF, & lesson parser utilities (4)
│   ├── worlds/                   # Interactive 2D/3D rooms, houses, & town maps (5)
│   ├── my-space/                 # Teacher productivity suite (5, Pro/Admin) + shared/sync.js
│   └── wip/                      # Work-in-progress prototypes under active development (3)
│
├── components/                   # Shared UI modules (sets-library, bulk-import-modal, media-input, media-manager, input-modal, worksheet-view, app-bootstrap)
├── css/                          # Precompiled Tailwind (tailwind.input/generated) + base, components, home, side-panel, api, klasskit-print
├── admin/                        # Admin dashboard (index.html, style.css, js/*.js)
├── api/                          # Auth & error pages (confirmation, reset-password, 500, unauthorized)
├── supabase/sql/                 # Local SQL migrations (gitignored; no Edge Functions)
├── media/                        # App icons, SVG mark, and WebP previews
├── tests/                        # Playwright E2E specs (94 files; see package.json scripts)
├── ref/                          # Architecture pattern guides (BroadcastChannel, modals/toasts, sets, tooltips)
├── scratch/                      # Maintenance scripts (check_guards.py, fix_paths.js)
├── scripts/                      # Repo tooling (build-readme-library.mjs, build-seo.mjs, find-app.mjs, verify-fast.mjs)
└── .github/
    ├── workflows/                # CI (playwright.yml) & scheduled DB/storage backups (supabase-backup.yml)
    └── scripts/                  # Backup storage sync script (sync-supabase-storage.mjs)
```

---

## 🤖 Developer Reference

See [`docs/DEVELOPMENT.md`](./docs/DEVELOPMENT.md) for engineering rules, the canonical app boilerplate, the `games.json` schema, and storage/URL conventions.

---

## 🛠️ Technology Stack

- **Frontend Engine**: Vanilla ES6+ JavaScript (no-build static SPA)
- **Styling**: Tailwind CSS v3.4 CLI (`css/tailwind.generated.css`) + CSS Custom Properties (`css/base.css` 10-theme Soft Brutalism system)
- **Backend, Auth & DB**: Supabase JS v2.105.4 (`supabase.js`), PostgreSQL 17 with RLS, private `klasskit-media` bucket, and RPCs
- **Local Persistence & Sync**: `localStorage`, `IndexedDB` (with `kk_cloud_` isolation), `BroadcastChannel`, and Service Worker (`sw.js`)
- **UI & Media Libraries**: Lucide Icons `1.16.0`, Chart.js `4.5.1` (Admin), `browser-image-compression` `2.0.2`, Web Audio API
- **Analytics & Backups**: Cookieless Cloudflare Web Analytics (`js/analytics.js`) & scheduled PostgreSQL + R2 backups
- **Testing & CI**: Playwright `1.58.2` (`chromium`, `firefox`, `webkit`) via GitHub Actions

---

## 🚀 Get Started

### Local Development
KlassKit serves directly as static files (`serve.json` sets `"cleanUrls": false`):

```bash
# Clone the repository
git clone https://github.com/pod-III/klasskit.git
cd klasskit

# Serve locally (no build step required for existing styles)
npx serve . -p 3000

# Optional: Install dev dependencies for Tailwind CSS rebuilds & Playwright E2E tests
npm install

# Rebuild precompiled Tailwind CSS (required after editing Tailwind classes anywhere in root/admin/api/apps)
npm run css:build
# Or watch during development:
npm run css:watch
```

### Testing & CI Checks
Playwright starts `npx serve . -p 4173` automatically (`serviceWorkers: 'block'`) and runs **94 E2E specs** in `tests/` (catalog, hub, admin, printables, and per-app wave suites):

```bash
# Run the full cross-browser matrix
npx playwright test

# Faster iteration: Chromium only
npm run test:chromium

# Catalog integrity smoke test
npm run test:smoke

# Verify all apps/ HTML files include an auth guard
python3 scratch/check_guards.py

# Check Tailwind build is clean
npm run css:build && git diff --exit-code css/tailwind.generated.css

# Sync README library tables from games.json
npm run docs:build
```

### Version Management
Keep version numbers and catalog counts synchronized across `games.json`, `README.md`, `sw.js`, `package.json`, and `package-lock.json`:

```bash
node bump.js 1.9.45          # Explicit version (or: patch | minor | major)
node bump.js patch --dry-run
```

### Contributing a New Activity
1. Create your self-contained module under `apps/<category>/<slug>/` using the canonical boilerplate in [`docs/DEVELOPMENT.md`](./docs/DEVELOPMENT.md) (`js/theme-init.js`, `css/tailwind.generated.css`, `supabase.js`, and an auth guard).
2. Add the entry to `games.json` (`printable`, `tool`, `game`, `workshop`, `myspace`, or `under-construction`).
3. Run `npm run css:build`, `npm run docs:build`, verify `python3 scratch/check_guards.py`, and run `npx playwright test`.
4. Your module automatically inherits Hub **Tabs, Tab Groups, Split Screen, Pins, Fuzzy Search, Floating Timer, and 10-Theme Light/Dark Sync**.

---

## 🙏 Credits & Vision

Built with ❤️ by **Fahrul Ahyan**.
KlassKit is a passion project dedicated to teachers everywhere. It is, and always will be, **100% Free**.

*Current Version: 1.9.45 — Active Development.*
