---
name: update-icons
description: Install new app icons from media/app-icons/new icons/ as 256x256 WEBP files in media/app-icons/, wire iconImage in games.json, and remove processed source files. Use when the user asks to update or assign new app icons.
---

# Update App Icons

Assign new app icons staged in `media/app-icons/new icons/` to KlassKit apps in `media/app-icons/` and `games.json`.

## Procedure

1. **Inspect staged icons**:
   - List `media/app-icons/new icons/`.
   - View each image with `read_file` to visually match it to the target app ID(s).
   - Confirm each target app ID and existing `iconImage` field via `npm run app:find -- <query>` or a quick `node -e` lookup on `games.json`.

2. **Resize and install**:
   - Resize each image to `256x256` using Pillow (`Image.Resampling.LANCZOS`).
   - Save as WEBP (`quality=85, method=6`) to `media/app-icons/<app-id>.webp`.
   - Delete the processed source file from `media/app-icons/new icons/`.

3. **Update `games.json`**:
   - If the target app entry does not already have `"iconImage": "./media/app-icons/<app-id>.webp"`, add it to the entry.
   - If it already points to `./media/app-icons/<app-id>.webp`, no catalog edit is needed.

4. **Verify**:
   - Confirm `media/app-icons/new icons/` has no leftover processed files.
   - Run `npm run check` to validate `games.json` and repo checks.
