const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

const rootDir = path.resolve(__dirname, '../..');
const catalog = JSON.parse(fs.readFileSync(path.join(rootDir, 'games.json'), 'utf8'));

test.describe('Catalog Integrity (games.json)', () => {
  test('all catalog entries have unique IDs and valid file paths on disk', () => {
    expect(Array.isArray(catalog.games)).toBe(true);
    expect(catalog.games.length).toBeGreaterThan(0);

    const seenIds = new Set();
    const missingPaths = [];
    const duplicateIds = [];

    for (const entry of catalog.games) {
      expect(entry.id).toBeTruthy();
      expect(entry.title).toBeTruthy();
      expect(entry.category).toBeTruthy();
      expect(entry.path).toBeTruthy();

      if (seenIds.has(entry.id)) {
        duplicateIds.push(entry.id);
      }
      seenIds.add(entry.id);

      const relPath = entry.path.replace(/^\.\//, '');
      const fullPath = path.join(rootDir, relPath);
      if (!fs.existsSync(fullPath)) {
        missingPaths.push(`${entry.id} -> ${entry.path}`);
      }
    }

    expect(duplicateIds).toEqual([]);
    expect(missingPaths).toEqual([]);

    const activeCount = catalog.games.filter((g) => g.category !== 'under-construction').length;
    expect(catalog.metadata?.totalGames).toBe(activeCount);
  });
});

test.describe('Full Catalog Smoke Sweep (Sandbox Mode)', () => {
  const categories = [...new Set(catalog.games.map((g) => g.category))];

  for (const category of categories) {
    const entries = catalog.games.filter((g) => g.category === category);

    test(`all ${entries.length} "${category}" apps load cleanly without errors or local 404s`, async ({ context }) => {
      test.setTimeout(120000);
      await setupTestEnv(context, { sandbox: true, clearStorage: true });

      const failures = [];

      for (const entry of entries) {
        const url = '/' + entry.path.replace(/^\.\//, '');
        const page = await context.newPage();
        await page.emulateMedia({ reducedMotion: 'reduce' });
        const errors = trackErrors(page);

        try {
          const response = await page.goto(url, { waitUntil: 'domcontentloaded' });
          const status = response?.status();
          if (status !== 200) {
            failures.push(`${entry.id} (${url}): HTTP ${status}`);
            continue;
          }

          const bodyVisible = await page.locator('body').isVisible();
          if (!bodyVisible) {
            failures.push(`${entry.id} (${url}): body not visible`);
          }

          if (errors.pageErrors.length > 0) {
            failures.push(`${entry.id} (${url}): pageerror -> ${errors.pageErrors.join(' | ')}`);
          }
          if (errors.failedLocalRequests.length > 0) {
            failures.push(`${entry.id} (${url}): local HTTP error -> ${errors.failedLocalRequests.join(' | ')}`);
          }
        } catch (err) {
          failures.push(`${entry.id} (${url}): exception -> ${err.message}`);
        } finally {
          await page.close();
        }
      }

      expect(failures).toEqual([]);
    });
  }
});
