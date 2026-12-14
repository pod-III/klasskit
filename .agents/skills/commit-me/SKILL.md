---
name: commit-me
description: >-
  Smart commit workflow for KlassKit. Use when the user asks to commit changes,
  run "commit me", or organize/stage/commit working tree edits into clean,
  logical, conventional commits with pre-commit verification.
---

# Commit Me (Smart Commit Workflow)

Organize uncommitted changes into clean, atomic commits matching KlassKit's conventions, with lightweight verification before committing.

## Instructions

1. **Inspect working tree**
   - Run `git status -sb` and `git diff --stat`.
   - Review diffs for modified files (`git diff`) and inspect untracked files to understand what each change does.
   - Check for files that should **not** be committed (secrets, `.env*`, temporary `scratch/` artifacts, debug logs). Warn the user and leave them unstaged.

2. **Run pre-commit sanity checks**
   - Run `npm run check` (fast syntax + catalog + auth-guard check).
   - For modified/added `.js` files, `npm run check` or `node --check <file.js>` must pass.
   - Check if `games.json` changed without `README.md` (`npm run docs:build`), or if Tailwind classes changed without `css/tailwind.generated.css` (`npm run css:build`). Mention or run them if needed.
   - If a test file was modified or a feature has a dedicated Playwright spec, run the targeted spec (e.g. `npx playwright test <spec> --project=chromium`) if quick and appropriate, or note what was/wasn't run.

3. **Group into logical atomic commits**
   - Separate unrelated changes into distinct commits (e.g., shared `components/` + `docs/COMPONENT-APIS.md`, a specific app feature + its tests, an unrelated app fix, docs/chore updates).
   - Keep coupled files together (e.g., an app's HTML/CSS/JS and its spec, or a shared component and its API doc).
   - Use KlassKit's conventional commit style (no scope required, lowercase imperative subject, <= 72 chars):
     - `feat: ...`
     - `fix: ...`
     - `refactor: ...`
     - `test: ...`
     - `docs: ...`
     - `chore: ...`

4. **Confirm or execute**
   - If there are multiple commit groups, ambiguous boundaries, or warnings (e.g., failing check or untracked temp files), present the proposed commit plan (group number, commit message, file list) and ask the user to confirm before running `git commit`.
   - If there is a single clear commit group and all checks pass (or once the user confirms), stage each group's exact files with `git add -- <files>` (never `git add -A` blindly) and commit with `git commit -m "<message>"`.
   - Never `--amend`, `--no-verify`, or `git push` unless the user explicitly asks.

5. **Report**
   - Run `git log -n <count> --oneline` and `git status -sb` after committing and report the created commit hashes, messages, and any remaining unstaged/untracked files.
