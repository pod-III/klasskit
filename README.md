# 🍎 KlassKit: The Ultimate Classroom Command Center

![Version](https://img.shields.io/badge/version-1.9.20-blue?style=for-the-badge)
![Activities](https://img.shields.io/badge/activities-87%20Active-green?style=for-the-badge)
![Status](https://img.shields.io/badge/status-Active%20Development-orange?style=for-the-badge)
![Aesthetic](https://img.shields.io/badge/aesthetic-Soft%20Brutalism-pink?style=for-the-badge)
![Themes](https://img.shields.io/badge/themes-9%20Palettes%20%2B%20Dark%20Mode-purple?style=for-the-badge)

KlassKit is a curated, **no-build ecosystem of 87 active interactive tools, printables, and classroom games** (plus 0 modules in active development) built for ELT (English Language Teaching) and modern classrooms. Tailored for students aged 3–18, it turns any browser into a fast, zero-installation teaching workspace optimized for classroom projectors and 1366×768 Chromebooks.

> **Live Site:** [klasskit.fun](https://klasskit.fun) · **Catalog Registry:** [`games.json`](./games.json) · **Pattern Docs:** [`ref/`](./ref)

---

## 📑 Table of Contents

- [🌟 The KlassKit Experience](#-the-klasskit-experience)
- [🛡️ Operating Modes: Sandbox vs. Cloud & Storage Isolation](#️-operating-modes-sandbox-vs-cloud--storage-isolation)
- [🎨 Design System: Soft Brutalism & 9-Theme Engine](#-design-system-soft-brutalism--9-theme-engine)
- [🏗️ System Architecture & Core Subsystems](#️-system-architecture--core-subsystems)
- [🧩 The KlassKit Library (85 Active Modules)](#-the-klasskit-library)
- [🛡️ Admin Panel](#️-admin-panel)
- [📁 Repository Structure](#-repository-structure)
- [🤖 AI Assistant & Developer Reference](#-ai-assistant--developer-reference)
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
- **⚙️ Hub Settings & Theme Picker**: Structured 4-section settings modal (`Appearance`, `Library & Tabs`, `Audio & Timer`, `Data & Controls`) supporting 9 color palettes, Blackboard Dark Mode, Reduce Motion (`klasskit_reduceMotion`), synthesized UI click SFX (`AudioEngine`), live Announcements, a 10 MB storage usage meter, and the integrated **Media Manager**.
- **📚 Standardized App Tooling**:
  - **My Library (`components/sets-library.js`)**: Local-first workspace auto-persistence, optional inline saved-set sidebar or slide-over set drawer, Save/Rename/Save-as-Copy modal, `Ctrl/Cmd+S`, JSON backup, and 30-day tombstone cloud merge across **50 apps**.
  - **Guided Bulk Import (`components/bulk-import-modal.js`)**: Copyable AI-ready templates, syntax guides, live parser previews, and validation badges/warnings across **26 apps**.
  - **Dual-Window Student View (`BroadcastChannel`)**: Teacher host controls synced in real time to a dedicated `?player` / `?player=1` projector window across **19 apps**.
  - **Unified A4 Print Identity (`css/klasskit-print.css`)**: Consistent A4 headers (`Name`/`Date` lines), `"Made with KlassKit"` footers, and edge-to-edge Full-Board-on-Paper print themes across **13 printables**.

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

## 🎨 Design System: Soft Brutalism & 9-Theme Engine

KlassKit pairs a tactile **Soft Brutalism** aesthetic with a centralized 9-theme CSS token engine (`css/base.css`, `css/tailwind.input.css`, `js/theme-init.js`).

### 🧱 Core Visual Rules
- **Typography**: `Fredoka` (`font-heading`, bold/uppercase with tight tracking) for titles, buttons, and badges; `Nunito` (`font-body`, weights 400/600/700/800) for body copy; `JetBrains Mono` (`font-mono`) for timers, shortcuts, and numeric readouts (plus display/handwriting utilities `font-hand`, `font-bebas`, `font-cinzel`, `font-lora`, `font-sigCaveat`, `font-sigDancing`, `font-sigPacifico` in `tailwind.config.js`).
- **Tactile Surfaces & Press Physics**: `2px–4px` dark borders (`border-line`, `border-3`, `border-4`), rounded corners (`rounded-xl`, `rounded-2xl`, `rounded-[2rem]` — never sharp 90° corners), extruded hard shadows (`shadow-hard-sm`, `shadow-hard`, `shadow-hard-md`, `shadow-hard-lg`), and `.btn-chunky` buttons that lift on hover (`translateY(-2px)`) and press flat on click (`translateY(4px)`).
- **Glassmorphism & Grid Canvas**: Frosted panels (`backdrop-filter: blur(16px)`) over a `32px` grid overlay canvas (`--grid-color`), paired with **Lucide Icons** (`lucide@1.16.0`), `animate-pop-in` / `animate-slide-down` micro-interactions, `focus-visible` outlines, and `prefers-reduced-motion` / `hub-reduce-motion` safeguards.
- **Custom Breakpoints (`tailwind.config.js`)**: `xs: 475px`, `ipad: 820px`, `3xl: 1600px`, `4xl: 1920px`.

### 🎨 9 Brand Color Themes (Light + Dark + Dynamic SVG Logo)
`js/theme-init.js` runs synchronously in `<head>` to prevent first-paint flashes, sets `html.dark` and `data-theme`, dynamically re-renders the SVG K-logo favicon & `<meta name="theme-color">`, and syncs theme changes across browser tabs (`storage` event) and workspace iframes (`postMessage` `'klasskit:theme-sync'`).

| Theme ID (`data-theme`) | Display Name | Aesthetic | Primary Swatches |
| :--- | :--- | :--- | :--- |
| `rainbow` *(default, attr omitted)* | **Rainbow** | Colorful KlassKit (`#f8fafc` / `#020617` OLED) | `#ff4785` `#ff7e33` `#00d063` `#1ea7fd` |
| `earthy` | **Earthy** | Warm Parchment & Terracotta | `#4d6b45` `#a84a32` `#c9963b` `#efe8d8` |
| `sky` | **Sky** | Airy & High-Energy | `#1da1f2` `#ffe066` `#8ba3e3` `#f2f8fd` |
| `forest` | **Forest** | Botanical & Calm | `#183b2b` `#108a4e` `#b5ce4b` `#f4f1e4` |
| `sunset-coral` | **Sunset Coral** | Warm Editorial | `#d43f35` `#e5a135` `#b85612` `#fff8ee` |
| `berry-pop` | **Berry Pop** | Expressive & High-Energy | `#c0267d` `#6b2158` `#f472b6` `#faf5ff` |
| `solaris-gold` | **Solaris Gold** | High-Contrast Command | `#facc15` `#18181b` `#f59e0b` `#f8f9fa` |
| `cobalt-lime` | **Cobalt & Lime** | Fresh Modern SaaS | `#a3e635` `#0f294a` `#38bdf8` `#f4f8fb` |
| `paper` | **B&W Paper** | Ink & Worksheet Minimal | `#111111` `#52525b` `#d4d4d8` `#faf9f6` |

> Older stored theme names are automatically migrated in `js/theme-init.js`: `classic` and `legacy` → `rainbow`, `pastel` → `berry-pop`, `botanical` → `sunset-coral`, `oceanic` → `cobalt-lime`, `monochrome` → `paper`.

### 🖍️ Semantic Tokens & Print Chrome
- **Semantic Tailwind Tokens (`tailwind.config.js`)**: `bg-canvas`, `bg-card`, `bg-surface-muted`, `bg-glass`, `text-ink`, `text-ink-muted`, `border-line`, `border-line-muted`, contrast foregrounds (`text-on-pink`, `text-on-orange`, `text-on-green`, `text-on-blue`), high-contrast text accents (`text-pink-ink`, `text-orange-ink`, `text-green-ink`, `text-blue-ink`, `text-hero-accent`), plus an automatic `.bg-{color}.text-white` safety rule in `css/tailwind.input.css`.
- **Unified Print Identity (`css/klasskit-print.css`)**: Provides `.kk-print-header` (customizable student fields + `.kk-print-badge`), `.kk-print-brand-footer` (`Made with KlassKit`), and full-bleed board print backgrounds (`#print-area.print-full-board[data-board-background="grass"|"road"|"wood"]`). Handouts use the shared header where practical; Note Maker uses matching SVG artwork to preserve its editable fields and exports, while customizable worksheets and specialized cut-outs and boards retain their own layouts.

---

## 🏗️ System Architecture & Core Subsystems

KlassKit is a **zero-bundler, vanilla ES6+ static Single Page Application** backed by **precompiled Tailwind CSS v3** and **Supabase**:

- **Zero Runtime Tailwind CDN**: Every root page, `/admin/`, `/api/`, and **100 HTML files under `apps/`** link the precompiled `css/tailwind.generated.css` stylesheet (0 files load `cdn.tailwindcss.com`).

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
| `js/theme-init.js` | `window.KlassKitTheme` | Hub, Admin, Login, 24+ Apps | Pre-paint dark/color-theme init, dynamic SVG favicon, live cross-tab & `postMessage` iframe sync |
| `js/analytics.js` | *(IIFE)* | Root & Apps | Cookieless Cloudflare Web Analytics beacon (skipped on `localhost`, `127.0.0.1`, `file:`, `.local`, `.vercel.app`, `.pages.dev`) |
| `supabase.js` | `db`, `requireAuth`, `requirePro`, `requireAdmin`, `isSandbox`, `getUser`, `getCloudUser`, `getUserProfile`, `saveProgress`, `loadProgress`, `uploadMedia`, `compressImage`, `resolveMediaUrl(s)`, `getUserStorageUsage`, `saveDndSave`/`loadDndSaves`/`deleteDndSave`, `vtt*` | All Guarded Pages | Auth, guards, Sandbox Vault, IDB prefix isolation, sanitized cloud progress sync, WebP media uploads, and VTT APIs |
| `components/sets-library.js` | `window.KlassKitSets` | 50 Apps | Local-first workspace + optional inline saved-set sidebar or `My Library` slide-over drawer, Save/Rename/Save-as-Copy modal, `Ctrl/Cmd+S`, 30-day tombstone cloud merge, non-destructive legacy migration, JSON export/import |
| `components/bulk-import-modal.js` | `window.KlassKitBulkImport` | 26 Apps | Guided copy-template + AI-ready prompt templates + live parser preview modal with counts, badges, and warnings |
| `components/input-modal.js` | `showInputModal`, `quickPrompt`, `showAlertModal`, `showConfirmModal` | Hub, Admin, Apps | Standardized Soft Brutalism modal prompts and confirmation dialogs |
| `components/media-manager.js` | `MediaManager` | Hub | Unified Sandbox `IndexedDB` + Cloud Storage (`klasskit-media`) file browser, search/sort, bulk deletion, and quota reconciliation |
| `components/app-bootstrap.js` | `window.KlassKitBootstrap` | 1 App (`domino-maker`) | Legacy app bootstrap helper (superseded for new apps by `js/theme-init.js` + `css/tailwind.generated.css`) |
| `apps/my-space/shared/sync.js` | `window.Sync` | My Space (`schedule`, `admin-tracker`, `tasks`) | Dual-mode Supabase/localStorage sync layer with recurrence promotion logic |

### 🖥️ Dual-Window Student View (`BroadcastChannel`, 21 Apps)
Following [`ref/broadcast_channel_pattern.md`](./ref/broadcast_channel_pattern.md), teacher host views open a second projector window with `?player` (or `?player=1`):
- On load, the student window pings `player-ready`; the host replies with `resource-ref` and 60fps-throttled (16ms) `state-update` messages.
- Heavy assets stay in local `IndexedDB` instead of being re-sent every tick, and `.player-mode` CSS hides teacher answers/notes while keeping spatial card layout intact.
- **Supported in 21 apps**:
  - **Printables (6)**: `Crossword`, `Cryptogram`, `Line Connect`, `Roll & Read`, `Word Search`, `Word Snake`
  - **Games (15)**: `RPG Hub` (Arcane VTT `dnd-map`), `Flashcard Displayer`, `Magic Cups`, `Fix-Em`, `Hangman`, `Mystery Tiles`, `Quiz Maker`, `Quiz Block`, `Reveal Pic`, `Spell It`, `Unscramble Word`, `Word Animator`, `Flashcards`, `Word Rush`, `Word Sort`

### 📴 PWA & Service Worker (`sw.js`, `manifest.json`)
- Versioned cache `klasskit-v1.9.6` (automatically updated by `bump.js`) pre-caches core HTML shells, Hub/Admin scripts, shared components, CSS, and media previews.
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
- **Hardening & Security (`supabase/sql/phase1`–`phase6`)**:
  - Row Level Security (RLS) across user tables, `protect_profile_role` and `protect_storage_limit` triggers, atomic storage quota triggers (`sync_storage_on_insert`, `sync_storage_on_update`, `sync_storage_on_delete`), `sanitizeCloudPayload()` (strips raw `data:` URLs and strings `> 10,000` chars before writing to `user_progress`), and `private.*` / `public.admin_*` RPCs.
- **Media Pipeline (`klasskit-media` Private Bucket)**:
  - Images (except SVGs) are compressed client-side via `browser-image-compression` (`maxSizeMB: 0.2`, `maxWidthOrHeight: 800`, `image/webp`) against a default **10 MB** user quota, stored privately under `{user_id}/{toolId}/...`, and resolved via batched/cached Signed URLs (`resolveMediaUrls`).
- **Automated Backups (`.github/workflows/supabase-backup.yml`)**:
  - Runs every 12 hours (`00:00` & `12:00 UTC`), dumping PostgreSQL 17 (`pg_dump --format=custom`) and syncing `klasskit-media` via `.github/scripts/sync-supabase-storage.mjs` to Cloudflare R2 (`klasskit-supabase-backups`).

---

## 🧩 The KlassKit Library

The catalog in `games.json` organizes **87 active modules** into five core zones, plus **0 Work in Progress** modules:

> **Legend:** `PRO` = Requires `pro` or `admin` role in Cloud mode · `?player` = Supports Dual-Window `BroadcastChannel` Student View

### 🖨️ Printables (22)
*Ready-to-print A4 worksheets, handouts, flashcards, and classroom board puzzles.*

| Printable | ID & Path | Description |
| :--- | :--- | :--- |
| **Bingo Maker** | `bingomaker` · [`apps/printables/bingo/`](./apps/printables/bingo/index.html) | Interactive Bingo Studio |
| **Cards Maker** | `card-maker` · [`apps/printables/card-maker/`](./apps/printables/card-maker/index.html) | Flashcard generator; smaller grids move overflow cards to additional pages, and replacing cards or removing pictures requires confirmation. Removing pictures from a workspace leaves saved-set images intact. |
| **Crossword** `?player` | `crossword` · [`apps/printables/crossword/`](./apps/printables/crossword/index.html) | Dynamic Puzzle Studio |
| **Cryptogram** `?player` | `cryptogram` · [`apps/printables/cryptogram/`](./apps/printables/cryptogram/index.html) | Number Cipher Secret Code & Vocabulary Decoder Maker |
| **Dice Maker** | `dice-maker` · [`apps/printables/dice-maker/`](./apps/printables/dice-maker/index.html) | Printable 3D Paper Dice & Cube Net Maker |
| **Domino Maker** | `domino-maker` · [`apps/printables/domino-maker/`](./apps/printables/domino-maker/index.html) | Printable Domino Card Maker |
| **Info Gap Maker** | `info-gap` · [`apps/printables/info-gap/`](./apps/printables/info-gap/index.html) | Paired Speaking & Reading Handout Builder |
| **Interview Maker** | `interview-maker` · [`apps/printables/interview-maker/`](./apps/printables/interview-maker/index.html) | Customizable Class Survey & Interview Sheet |
| **Labyrinth Quest** | `labyrinth-quest` · [`apps/printables/labyrinth-quest/`](./apps/printables/labyrinth-quest/index.html) | Point-Hunting Classroom Maze & Prompt Maker |
| **Line Connect** `?player` | `line-connect` · [`apps/printables/line-connect/`](./apps/printables/line-connect/index.html) | Multi-Column Line Matching Worksheet Maker |
| **Maze Maker** | `maze-maker` · [`apps/printables/maze-maker/`](./apps/printables/maze-maker/index.html) | Word Path & Wall Maze Handout Generator |
| **Note Maker** | `note-maker` · [`apps/printables/note-maker/`](./apps/printables/note-maker/index.html) | Precision Vector A4 Note Paper Generator |
| **Paper Grass** | `paper-grass` · [`apps/printables/paper-grass/`](./apps/printables/paper-grass/index.html) | Tear-Strip Sentence Puzzles |
| **Path Board** | `path-board` · [`apps/printables/path-board/`](./apps/printables/path-board/index.html) | Printable Path Board Game Maker |
| **Puzzle Maker** | `puzzle-maker` · [`apps/printables/puzzle-maker/`](./apps/printables/puzzle-maker/index.html) | Printable Puzzle Line Maker |
| **Roll & Read** `?player` | `roll-and-read` · [`apps/printables/roll-and-read/`](./apps/printables/roll-and-read/index.html) | 1 & 2 Dice Roll & Read / Roll & Speak 6×6 ESL Grid Maker |
| **Running Dictation** | `running-dictation` · [`apps/printables/running-dictation/`](./apps/printables/running-dictation/index.html) | Wall Reading & Cloze Worksheet Generator |
| **Slides & Ladders** | `chutes-ladders` · [`apps/printables/chutes-ladders/`](./apps/printables/chutes-ladders/index.html) | Printable Slides & Ladders Board Maker |
| **Tracing Maker** | `tracing-maker` · [`apps/printables/tracing-maker/`](./apps/printables/tracing-maker/index.html) | Handwriting & Fun Path Tracing Sheet Maker |
| **Word Search** `?player` | `wordsearch` · [`apps/printables/word-search/`](./apps/printables/word-search/index.html) | The Hidden Word Quest |
| **Word Snake** `?player` | `word-snake` · [`apps/printables/word-snake/`](./apps/printables/word-snake/index.html) | Printable Word Snake Puzzle Maker |
| **Worksheet Maker** | `worksheet-maker` · [`apps/printables/worksheet-maker/`](./apps/printables/worksheet-maker/index.html) | Universal Worksheet Generator |

### 🧰 Teaching Tools (22)
*Essential utilities for real-time classroom management, sound monitoring, and live instruction.*

| Tool | ID & Path | Description |
| :--- | :--- | :--- |
| **Activity Bank** | `actbank` · [`apps/tools/act/`](./apps/tools/act/index.html) | 140+ Curated Activities, Lesson Flow Builder & Live Teach Mode |
| **Class Tally** | `classtally` · [`apps/tools/class-tally/`](./apps/tools/class-tally/index.html) | Positive Engagement Tracker |
| **Clock** | `clockcalendar` · [`apps/tools/clock/`](./apps/tools/clock/index.html) | Precision Time Management |
| **Lesson Planner** `PRO` | `lesson-planner` · [`apps/tools/lesson-planner/`](./apps/tools/lesson-planner/index.html) | Pro ESL Course Binder, Live Teach Pacer & Pedagogy Coach |
| **Notes** | `lessonnotes` · [`apps/tools/lesson-note/`](./apps/tools/lesson-note/index.html) | Smart Pedagogical Journal |
| **Observation Form** `PRO` | `obs` · [`apps/tools/obs/`](./apps/tools/obs/index.html) | Classroom Observation Form |
| **Poster Studio** | `poster-studio` · [`apps/tools/poster-studio/`](./apps/tools/poster-studio/index.html) | Creative Poster Lab |
| **Voice Meter** | `roar-snore` · [`apps/tools/roar-snore/`](./apps/tools/roar-snore/index.html) | Classroom Sound Monitor, Quiet Beast, Roar Battle & Bouncy Lab |
| **Scoreboard** | `scoreboard` · [`apps/tools/scorecounter/`](./apps/tools/scorecounter/index.html) | High-Visibility Score Hub |
| **Scrambler** | `scrambler` · [`apps/tools/word-scrambler/`](./apps/tools/word-scrambler/index.html) | Word & Sentence Scramble Studio |
| **Slides** | `presentations` · [`apps/tools/presentation-maker/`](./apps/tools/presentation-maker/index.html) | Dynamic Slide Engine |
| **Smart Dictionary** | `smart-dictionary` · [`apps/tools/dictionary/`](./apps/tools/dictionary/index.html) | Interactive Vocabulary Builder, Spotlight Cards & Word Bank |
| **Speedy Slides** | `speedyslides` · [`apps/tools/presentation-maker/simple/`](./apps/tools/presentation-maker/simple/index.html) | Rapid Slide Generator |
| **Spin Wheel** | `spinwheel` · [`apps/tools/spin-the-wheel/`](./apps/tools/spin-the-wheel/index.html) | Premium Randomizer Wheel |
| **Task Assigner** | `taskassigner` · [`apps/tools/task-assigner/`](./apps/tools/task-assigner/index.html) | Smart Responsibility Assigner |
| **Teacher Library** `PRO` | `library` · [`apps/tools/library/`](./apps/tools/library/index.html) | Teacher’s Resource Library |
| **Team Picker** | `teampicker` · [`apps/tools/team-picker/`](./apps/tools/team-picker/index.html) | Instant Group Generator |
| **Tense Diver** | `tenses-101` · [`apps/tools/tenses-101/`](./apps/tools/tenses-101/index.html) | Grammar Tense Exploration |
| **Tracer Whiteboard** | `tracer-whiteboard` · [`apps/tools/tracer/`](./apps/tools/tracer/index.html) | Interactive Handwriting & Shape Tracing Studio |
| **Video Library** | `youtube` · [`apps/tools/youtube/`](./apps/tools/youtube/index.html) | Curated Video Resource Library |
| **Whiteboard** | `whiteboard` · [`apps/tools/whiteboard/`](./apps/tools/whiteboard/index.html) | Infinite Canvas for Ideas |
| **Word List** | `wordlist` · [`apps/tools/random-word-list/`](./apps/tools/random-word-list/index.html) | Precision Word Selector |

### 🎮 Classroom Games (34)
*High-engagement battles, team challenges, and language games.*

| Game | ID & Path | Description |
| :--- | :--- | :--- |
| **Card Match** | `cardmatch` · [`apps/games/card-match/`](./apps/games/card-match/index.html) | Visual Memory Challenge |
| **Detective Game** `PRO` | `dg` · [`apps/games/dg/`](./apps/games/dg/index.html) | Narrative Deduction Game |
| **Fill in The Blank** | `fillit` · [`apps/games/fill-it/`](./apps/games/fill-it/index.html) | Grammar Mastery Tool |
| **Fix-Em** `?player` | `fixem` · [`apps/games/fix-em/`](./apps/games/fix-em/index.html) | Grammar Error Detective |
| **Flashcard Displayer** `?player` | `fc-play` · [`apps/games/fc-play/`](./apps/games/fc-play/index.html) | Interactive Flashcard Display Board |
| **Flashcards** `?player` | `word-flashcard` · [`apps/games/word-flashcard/`](./apps/games/word-flashcard/index.html) | Digital Flashcard Suite |
| **Four in a Row** | `connect-four` · [`apps/games/connect-four/`](./apps/games/connect-four/index.html) | Strategic Team Battle |
| **Freeze Dance** | `freezedance` · [`apps/games/freeze-dance/`](./apps/games/freeze-dance/index.html) | High-Energy Movement Game |
| **Guess the Emoji** | `guessemoji` · [`apps/games/emoji-game/`](./apps/games/emoji-game/index.html) | Emoji Decryption Quiz |
| **Hangman** `?player` | `hangman` · [`apps/games/hangman/`](./apps/games/hangman/index.html) | The Ultimate Word Rescue |
| **Hot Seat** | `hotseat` · [`apps/games/hot-seat/`](./apps/games/hot-seat/index.html) | The Pressure Guessing Game |
| **Magic Cups** `?player` | `findball` · [`apps/games/find-the-ball/`](./apps/games/find-the-ball/index.html) | The Great Cup Shuffle |
| **Memory Block** | `simon-memory` · [`apps/games/memory-block/`](./apps/games/memory-block/index.html) | Sensory Pattern Challenge |
| **Memory Card** | `cardmemory` · [`apps/games/card-memory/`](./apps/games/card-memory/index.html) | The Memory Blitz |
| **Mystery Tiles** `?player` | `mystery-tiles` · [`apps/games/mystery-tiles/`](./apps/games/mystery-tiles/index.html) | Surprise Tile Quiz & Power-Up Team Battle |
| **Quiz Block** `?player` | `quizblock` · [`apps/games/quiz-block/`](./apps/games/quiz-block/index.html) | Block-Based Quiz Battle |
| **Quiz Maker** `?player` | `quiz` · [`apps/games/quiz/`](./apps/games/quiz/index.html) | Pro Quiz Creation Engine |
| **Reveal Pic** `?player` | `reveal-picture-game` · [`apps/games/reveal-picture-game/`](./apps/games/reveal-picture-game/index.html) | The Tile Reveal Mystery |
| **Role & Speak** | `role-and-speak` · [`apps/games/role-and-speak/`](./apps/games/role-and-speak/index.html) | Dice-Powered Grammar Jam |
| **RPG Hub** `PRO` `?player` | `dnd-hub` · [`apps/games/dnd/`](./apps/games/dnd/index.html) | Fantasy RPG toolkit with character roster, arcane tabletop VTT (`dnd-map`), and dungeon printer |
| **Secret Code** | `secret-code` · [`apps/games/secret-code/`](./apps/games/secret-code/index.html) | Crypto-Linguistic Challenge |
| **Spell It** `?player` | `spellit` · [`apps/games/spell-the-word/`](./apps/games/spell-the-word/index.html) | Phonics Spelling Arena |
| **Stop the Bus** | `stopthebus` · [`apps/games/stop-the-bus/`](./apps/games/stop-the-bus/index.html) | High-Speed Vocabulary Race |
| **Story Dice** | `storydice` · [`apps/games/story-dice/`](./apps/games/story-dice/index.html) | Creative Story Catalyst |
| **Story Order** | `story-ordering` · [`apps/games/story-ordering/`](./apps/games/story-ordering/index.html) | Narrative Logic Studio |
| **This or That** | `this-or-that` · [`apps/games/this-or-that/`](./apps/games/this-or-that/index.html) | Dynamic Opinion Poll |
| **Tic-Tac-Toe** | `tictactoe` · [`apps/games/tic-tac-toe/`](./apps/games/tic-tac-toe/index.html) | Classic Grid Strategy |
| **Undercover** | `undercover` · [`apps/games/undercover/`](./apps/games/undercover/index.html) | Social Deduction Mystery |
| **Unscramble Sentence** | `sentence-unscrambler` · [`apps/games/sentence-unscrambler/`](./apps/games/sentence-unscrambler/index.html) | Grammar Flow Engine |
| **Unscramble Word** `?player` | `unscramble` · [`apps/games/unscramble/`](./apps/games/unscramble/index.html) | Precision Spelling Challenge |
| **Who Is It?** | `guesswho` · [`apps/games/guess-who/`](./apps/games/guess-who/index.html) | Character Deduction Battle |
| **Word Animator** `?player` | `wordanimator` · [`apps/games/word-animator/`](./apps/games/word-animator/index.html) | High-Speed Flash Words |
| **Word Rush** `?player` | `word-rush` · [`apps/games/word-rush/`](./apps/games/word-rush/index.html) | The Final Countdown Race |
| **Word Sort** `?player` | `word-sort` · [`apps/games/word-sort/`](./apps/games/word-sort/index.html) | Strategic Categorization Battle |

### 🛠️ Classroom Workshop (4)
*Utilities for prepping texts, visuals, PDFs, and lesson materials.*

| Tool | ID & Path | Description |
| :--- | :--- | :--- |
| **Image Workshop** | `image-workshop` · [`apps/workshop/image-workshop/`](./apps/workshop/image-workshop/index.html) | Advanced Image Utility Lab |
| **Lesson Extractor** `PRO` | `lesson-parser` · [`apps/workshop/lesson-parser/`](./apps/workshop/lesson-parser/index.html) | Smart Lesson Content Parser |
| **PDF Studio** | `pdf-studio` · [`apps/workshop/pdf-studio/`](./apps/workshop/pdf-studio/index.html) | Merge, Organize, Split & Sign PDFs Locally |
| **Text Workshop** | `text-workshop` · [`apps/workshop/text-workshop/`](./apps/workshop/text-workshop/index.html) | Pro Text Processing Suite |

### 🏡 My Space (5 — Pro / Admin)
*Personal teacher workspace for planning, tasks, schedules, and student records.*

| App | ID & Path | Description |
| :--- | :--- | :--- |
| **My Admin** `PRO` | `admin-tracker` · [`apps/my-space/admin-tracker/`](./apps/my-space/admin-tracker/index.html) | Strategic Admin & Planning Hub |
| **My Class** `PRO` | `my-class` · [`apps/my-space/class/`](./apps/my-space/class/index.html) | Advanced Classroom Manager |
| **My Schedule** `PRO` | `schedule` · [`apps/my-space/schedule/`](./apps/my-space/schedule/index.html) | Professional Weekly Planner |
| **My Space** `PRO` | `myspace-home` · [`apps/my-space/`](./apps/my-space/index.html) | Your Personal Workspace Dashboard |
| **My Task** `PRO` | `tasks` · [`apps/my-space/tasks/`](./apps/my-space/tasks/index.html) | Smart Productivity Hub |

### 🚧 Work in Progress (0)
*No active WIP prototypes at this time.*

### 🧭 Multi-Page Sub-Modules & Editors
Several parent modules host specialized sub-pages and editors:
- **RPG Hub (`apps/games/dnd/pages/`)**: `character`, `dnd-map` (Arcane Tabletop VTT with `?player`), `dnd-print`, `soundboard`
- **Reveal Pic (`apps/games/reveal-picture-game/pages/`)**: `blur.html`, `tiles.html`, `zoom.html`
- **Spin Wheel (`apps/tools/spin-the-wheel/pages/`)**: `wheel.html`, `card.html`, `elim.html`, `odd.html`, `pencil.html`
- **Image Workshop (`apps/workshop/image-workshop/pages/`)**: `converter.html`, `editor.html`, `remove-bg.html`, `splitter.html`
- **Text Workshop (`apps/workshop/text-workshop/pages/`)**: `analyzer.html`, `case.html`, `formatter.html`
- **Other Sub-Apps / Editors**: `apps/tools/presentation-maker/simple/` (`Speedy Slides`), `apps/games/dg/editor/` (`Detective Game` editor), `apps/tools/library/editor.html` (`Teacher Library` editor)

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
├── games.json                    # Central catalog registry (87 entries, 87 active)
├── manifest.json                 # PWA manifest
├── sw.js                         # Service Worker (Network-First nav, SWR assets, bypass API)
├── supabase.js                   # Auth, guards, Sandbox Vault, IDB isolation, sync & media APIs
├── bump.js                       # Version bumper (games.json, README.md, sw.js, package*.json)
├── package.json                  # Scripts (css:build, css:watch) & Playwright dev dependencies
├── tailwind.config.js            # Shared Tailwind CSS v3 config, tokens, breakpoints & safelist
├── playwright.config.js          # Cross-browser E2E config (serves on :4173, blocks SW)
├── serve.json                    # Local static server config ("cleanUrls": false)
│
├── js/
│   ├── theme-init.js             # Pre-paint dark/color-theme init, dynamic favicon & live sync
│   ├── analytics.js              # Cookieless Cloudflare Web Analytics loader
│   └── hub/                      # Hub modules (core, ui, views, workspace, timer, app)
│
├── apps/                         # Self-contained activity modules (85 active)
│   ├── printables/               # A4 printable generators & word puzzle makers (22)
│   ├── tools/                    # Live teaching tools & classroom utilities (22)
│   ├── games/                    # Interactive classroom games (34)
│   ├── workshop/                 # Text, image, PDF, & lesson parser utilities (4)
│   └── my-space/                 # Teacher productivity suite (5, Pro/Admin) + shared/sync.js
│
├── components/                   # Shared UI modules (sets-library, bulk-import-modal, input-modal, media-manager, app-bootstrap)
├── css/                          # Precompiled Tailwind (tailwind.input/generated) + base, components, home, side-panel, api, klasskit-print
├── admin/                        # Admin dashboard (index.html, style.css, js/*.js)
├── api/                          # Auth & error pages (confirmation, reset-password, 500, unauthorized)
├── supabase/sql/                 # Schema, RLS, VTT, storage triggers, and admin RPC SQL migrations
├── media/                        # App icons, SVG mark, and WebP previews
├── tests/                        # Playwright E2E specs (catalog, dnd, hub, lesson-note, my-space, quiz-block, worksheet-maker)
├── ref/                          # Architecture pattern guides (BroadcastChannel, modals/toasts, sets, tooltips)
├── scratch/                      # Maintenance scripts (check_guards.py, fix_paths.js)
└── .github/
    ├── workflows/                # CI (playwright.yml) & scheduled DB/storage backups (supabase-backup.yml)
    └── scripts/                  # Backup storage sync script (sync-supabase-storage.mjs)
```

---

## 🤖 AI Assistant & Developer Reference

Use this section as the single source of truth when building, debugging, or refactoring features in KlassKit.

### 1. Non-Negotiable Engineering Rules & CI Checks
Every push/PR to `main` runs `.github/workflows/playwright.yml`, which enforces:
1. **Auth Guard Required on Every App HTML**: Every `.html` page inside `apps/` must reference `requireAuth`, `requirePro`, or `requireAdmin` in HTML or an included JS file. Checked by `python3 scratch/check_guards.py` (only `apps/games/dnd/pages/character/reserve/index.html` is exempted).
2. **Precompiled Tailwind CSS Only**: Never add `cdn.tailwindcss.com`. Always link `css/tailwind.generated.css` and run `npm run css:build` after adding or changing Tailwind classes. CI fails if `git diff --exit-code css/tailwind.generated.css` is dirty.
3. **JS Syntax Check**: CI runs `node --check` on `js/hub/*.js`, `admin/js/*.js`, `components/*.js`, `apps/games/quiz-block/script.js`, and `tests/*.spec.js`.
4. **Soft Brutalism & Theme Token Discipline**: Use semantic tokens (`bg-canvas`, `bg-card`, `bg-surface-muted`, `text-ink`, `text-ink-muted`, `border-line`, `border-line-muted`, `.btn-chunky`, `Fredoka`/`Nunito`, Lucide icons) so all **9 themes** and **Light/Dark modes** render cleanly without hardcoded slate assumptions.
5. **Storage & Payload Rules**:
   - Store structured user inputs/configs in `localStorage` (prefer `window.KlassKitSets` for saveable multi-set apps).
   - Store binary images/media in `IndexedDB` locally or via `uploadMedia()` in Cloud mode. Never store `data:` URLs or >10 KB strings inside `saveProgress()` (`sanitizeCloudPayload()` strips them).
6. **Preserve `bump.js` Anchors**: Do not alter the regex-matched headings, counts, or tree comments in `README.md` or `CACHE_NAME` in `sw.js`.

### 2. Canonical New-App Boilerplate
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

  <!-- Pre-paint dark mode, 9-theme palette, and iframe sync -->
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
  <!-- Optional: ../../../components/sets-library.js, bulk-import-modal.js, input-modal.js -->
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

### 3. `games.json` Entry Schema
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

### 4. Storage Key, Iframe & URL Conventions
- **Device Preference Keys** *(retained across Sandbox/Cloud switches)*: `theme_hub`, `klasskit_colorTheme`, `klasskit_reduceMotion`, `soundMuted`, `theme_*`, `sound_*`, `*_zoom`, plus exact keys in `DEVICE_PREF_EXACT_KEYS` (`supabase.js`).
- **System Keys**: `kk_mode`, `kk_storage_owner`, `kk_current_user_id`, `kk_cloud_idb_registry`, `after_login`, `sb-*`.
- **App Data Keys** *(isolated per mode & backed up in `KlassKit_SandboxVault`)*: `prog_<toolKey>` (`saveProgress` / `loadProgress`), `klasskit_<appId>_v1`, `klasskit_<appId>_sets_v1`, `klasskit_<appId>_v1__meta`.
- **Hub → Iframe Theme Sync**: `Theme.syncToIframe()` updates `iframe.contentDocument.documentElement` directly when same-origin and sends `postMessage({ type: 'klasskit:theme-sync', dark, colorTheme }, window.location.origin)`.
- **URL Query Parameters**: `?player` / `?player=1` (Student View window), `?home=1` (stay on `index.html` instead of auto-redirecting to `hub.html`).

### 5. Architecture Pattern Docs (`ref/`)
| Document | Topic & Current Usage Note |
| :--- | :--- |
| [`ref/broadcast_channel_pattern.md`](./ref/broadcast_channel_pattern.md) | Standard Host/Student `?player` sync protocol (`player-ready`, `resource-ref`, 16ms-throttled `state-update`, `.player-mode` CSS) |
| [`ref/sets_management_pattern.md`](./ref/sets_management_pattern.md) | Set library lifecycle; for new or updated apps, use the drop-in [`components/sets-library.js`](./components/sets-library.js) implementation |
| [`ref/modal_toast_pattern.md`](./ref/modal_toast_pattern.md) | Confirm modal & toast patterns; use `css/tailwind.generated.css` instead of the legacy Tailwind CDN `<head>` snippet shown in the doc |
| [`ref/tooltip-design.md`](./ref/tooltip-design.md) | Singleton `[data-tooltip]` overlay specification |

---

## 🛠️ Technology Stack

- **Frontend Engine**: Vanilla ES6+ JavaScript (no-build static SPA)
- **Styling**: Tailwind CSS v3.4 CLI (`css/tailwind.generated.css`) + CSS Custom Properties (`css/base.css` 9-theme Soft Brutalism system)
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
Playwright starts `npx serve . -p 4173` automatically (`serviceWorkers: 'block'`) and runs 7 E2E suites in `tests/` (`catalog`, `dnd`, `hub`, `lesson-note`, `my-space`, `quiz-block`, `worksheet-maker`):

```bash
# Run cross-browser E2E tests
npx playwright test

# Verify all apps/ HTML files include an auth guard
python3 scratch/check_guards.py

# Check Tailwind build is clean
npm run css:build && git diff --exit-code css/tailwind.generated.css
```

### Version Management
Keep version numbers and catalog counts synchronized across `games.json`, `README.md`, `sw.js`, `package.json`, and `package-lock.json`:

```bash
node bump.js 1.9.20          # Explicit version (or: patch | minor | major)
node bump.js patch --dry-run
```

### Contributing a New Activity
1. Create your self-contained module under `apps/<category>/<slug>/` using the canonical boilerplate above (`js/theme-init.js`, `css/tailwind.generated.css`, `supabase.js`, and an auth guard).
2. Add the entry to `games.json` (`printable`, `tool`, `game`, `workshop`, `myspace`, or `under-construction`).
3. Run `npm run css:build`, verify `python3 scratch/check_guards.py`, and run `npx playwright test`.
4. Your module automatically inherits Hub **Tabs, Tab Groups, Split Screen, Pins, Fuzzy Search, Floating Timer, and 9-Theme Light/Dark Sync**.

---

## 🙏 Credits & Vision

Built with ❤️ by **Fahrul Ahyan**.
KlassKit is a passion project dedicated to teachers everywhere. It is, and always will be, **100% Free**.

*Current Version: 1.9.20 — Active Development.*
