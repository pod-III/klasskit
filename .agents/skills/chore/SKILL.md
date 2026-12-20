---
name: chore
description: >-
  Post-session maintenance chore for KlassKit to audit and sync games.json,
  README.md, sitemap.xml, sw.js, docs/COMPONENT-APIS.md, Tailwind CSS, version
  metadata, and marketing counts after a long batch of changes. Use when the
  user asks to run "chore", sync meta files, update README/games.json/sitemap,
  or tidy up project metadata before committing or releasing.
---

# Chore (Meta-File Sync & Hygiene)

Bring all KlassKit metadata, generated artifacts, and catalog docs back in sync after a long stretch of edits without manually reading huge files like `games.json` or `README.md`.

## 1. Run the Meta Audit First

Start with the read-only drift audit helper instead of loading `games.json` or `README.md` into context:

```bash
node .agents/skills/chore/scripts/audit-meta.mjs
```

It inspects:
- **Version alignment**: `games.json`, `package.json`, `package-lock.json` (root + `packages[""]`), `sw.js` (`CACHE_NAME`), and `README.md` badge/footer lines.
- **`games.json` integrity**: schema fields, duplicate IDs, invalid categories, missing files on disk, unregistered app directories under `apps/`, `metadata.totalGames`, `lastUpdated`, and the `bump.js` vs `tests/core/catalog.spec.js` count nuance.
- **`README.md` drift**: generated library markers, badge/intro/TOC/heading/tree counts, `pro` count, live feature adoption counts (`sets-library.js`, `bulk-import-modal.js`, Dual-Window `?player`, `klasskit-print.css`), `tests/` spec count, and omitted `components/`, `scripts/`, and `docs/` entries.
- **`docs/COMPONENT-APIS.md` & `sw.js`**: undocumented `components/*.js` files, broken `PRE_CACHE_ASSETS` entries, and uncached core files in `components/`, `admin/js/`, `js/hub/`, and `css/`.
- **SEO & marketing counts**: `sitemap.xml` URL count and stale `XX+` claims in `manifest.json`, `index.html`, `hub.html`, and `scripts/build-seo.mjs`.

## 2. Inspect Scope of Recent Work

Review what changed since the last chore commit (adjust range as needed):

```bash
git status -sb
git log -n 15 --oneline
```

Use targeted `grep` / `npm run app:find -- <query>` for any affected app entries instead of opening all of `games.json`.

## 3. Update Source Metadata

Fix **source** metadata before running generators:

1. **`games.json`**
   - Register any new/moved apps and remove deleted ones (update `path`, `category`, `title`, `description`, `tags`, `pro`, `active`, `guide.short`, `guide.steps`).
   - Update `metadata.totalGames` to match active non-WIP entries (`active && category !== 'under-construction'`).
   - Update `lastUpdated` to today's local date (`YYYY-MM-DD`).
   - Keep `bump.js` anchors intact.
2. **Version bump (only if requested or releasing)**
   - Preview first with `node bump.js patch --dry-run` (or `minor` / `major` / `x.y.z`).
   - Only run `node bump.js <type>` when the user wants a version bump; otherwise keep versions aligned if any file drifted.
3. **`sw.js`**
   - Remove any deleted paths from `PRE_CACHE_ASSETS`.
   - Add newly created core shell assets (`components/*.js`, `admin/js/*.js`, `js/hub/*.js`, shared `css/*.css`) if they are loaded offline / across apps. Do **not** add `css/tailwind.input.css`.
4. **`docs/COMPONENT-APIS.md`**
   - Document any newly added or changed `components/*.js` modules concisely.
5. **Marketing `XX+` counts (confirm before changing copy)**
   - If `manifest.json`, `index.html`, `hub.html`, or `scripts/build-seo.mjs` lag well behind the active count (e.g., `75+` when 90+ apps exist), report them and update consistently if the user approves (remember to update `scripts/build-seo.mjs` rather than only editing `hub.html`, because `seo:build` overwrites `hub.html` head tags).

## 4. Regenerate Generated Files

Run the generators in order:

```bash
npm run docs:build
npm run seo:build
npm run css:build
```

- `npm run docs:build` regenerates the `README.md` library tables and primary counts from `games.json`.
- `npm run seo:build` updates `<title>`, `<meta name="description">`, and `<link rel="canonical">` for `hub.html` and public app pages, and regenerates `sitemap.xml`.
- `npm run css:build` rebuilds `css/tailwind.generated.css` (never edit it by hand).

## 5. Sync Manual `README.md` Sections

`npm run docs:build` does **not** update every line in `README.md`. Fix any remaining items flagged by `audit-meta.mjs`:
- Tree counts (`apps/`, `printables/`, `tools/`, `games/`, `workshop/`, `my-space/`, `games.json`, `tests/` spec count)
- Prose feature counts (`sets-library.js`, `bulk-import-modal.js`, Dual-Window Student View, `klasskit-print.css`, Pro-Gated Modules)
- Tree file listings (`components/`, `scripts/`, `docs/`)
- New Hub/Admin capabilities or multi-page sub-modules if changed during the session
- Preserve all `bump.js` regex anchors (see `docs/DEVELOPMENT.md`).

## 6. Verify Everything

Re-run the meta audit and fast repo checks:

```bash
node .agents/skills/chore/scripts/audit-meta.mjs
npm run check
```

If `games.json`, app paths, or `apps/` HTML files changed, also run:

```bash
npm run test:smoke
```

## 7. Report Concisely

Finish with a short summary of:
- Files updated (grouped as source meta vs generated outputs)
- Remaining warnings intentionally left alone (e.g., version bump skipped, marketing copy awaiting approval, uncached SW files)
- Verification results (`audit-meta.mjs`, `npm run check`, and `npm run test:smoke` if run)
- Do **not** commit or bump version unless the user asked (offer `/commit-me` or the `commit-me` skill if appropriate).
