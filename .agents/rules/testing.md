---
trigger: glob
globs: "**/tests/**, **/playwright.config.js"
---

# Playwright Testing Conventions

- **Config:** Tests live in `tests/` and run against `http://localhost:4173` (`npx serve . -p 4173`) with `serviceWorkers: 'block'` configured in `playwright.config.js`.
- **Execution:** Run targeted specs rather than the full 3-browser matrix during iteration (e.g., `npx playwright test tests/<spec>.spec.js --project=chromium`).
- **Isolation:** Keep tests deterministic; seed or clear `localStorage`/`IndexedDB` inside test setup rather than relying on prior state.
- **Assertions:** Prefer web-first locators (`getByRole`, `getByLabel`, `getByTestId`) and `await expect(...).toBeVisible()` over fixed `waitForTimeout` delays.
