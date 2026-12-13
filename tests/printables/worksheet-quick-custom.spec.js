const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

const APPS = [
  { slug: 'word-search', sidebar: '#controls', input: '#word-input' },
  { slug: 'crossword', sidebar: '#controls', input: '#word-input' },
  { slug: 'chutes-ladders', sidebar: '#sidebar', input: '#prompt-input' },
  { slug: 'roll-and-read', sidebar: '#sidebar', input: '#words-input' },
  { slug: 'path-board', sidebar: '#sidebar', input: '#prompt-input' },
  { slug: 'line-connect', sidebar: '#sidebar', input: '#chains-input' },
  { slug: 'word-snake', sidebar: '#sidebar', input: '#word-input' },
  { slug: 'maze-maker', sidebar: '#sidebar', input: '#target-input' },
  { slug: 'cryptogram', sidebar: '#sidebar', input: '#content-input' },
  { slug: 'labyrinth-quest', sidebar: '#sidebar', input: '#prompts-input' },
];

test.describe('Worksheet printables: Quick / Custom + fixed sidebar', () => {
  for (const app of APPS) {
    test(`${app.slug}: Quick default, handoff, dock, Settings, and sidebar width stable across views`, async ({ page }) => {
      const errors = trackErrors(page);
      await setupTestEnv(page);
      await page.setViewportSize({ width: 1366, height: 768 });
      await page.goto(`/apps/printables/${app.slug}/index.html`, { waitUntil: 'domcontentloaded' });

      // Quick is the default and opens on the Quick input screen on first launch
      await expect(page.locator('#ws-qc-pill')).toBeVisible();
      await expect(page.locator('#btn-qc-quick')).toHaveClass(/active/);
      await expect(page.locator(app.sidebar)).toBeHidden();
      await expect(page.locator('#ws-quick-panel')).toBeVisible();
      await expect(page.locator('#ws-quick-example-btn')).toBeVisible();
      await expect(page.locator('#ws-quick-library-btn')).toBeVisible();

      // Quick -> Custom handoff via top pill
      const quick = page.locator('#ws-quick-input');
      await quick.fill('ALPHA\nBRAVO\nCHARLIE');

      // Clicking Example when input is non-empty prompts a confirmation warning
      await page.click('#ws-quick-example-btn');
      const confirmModal = page.locator('#kk-qc-confirm-modal, #universalInputModal');
      await expect(confirmModal).toBeVisible();
      await confirmModal.locator('[data-kk-cm="no"], #inputModalCancel').first().click();
      await expect(quick).toHaveValue('ALPHA\nBRAVO\nCHARLIE');

      await page.click('#btn-qc-custom');
      await expect(page.locator(app.sidebar)).toBeVisible();
      await expect(page.locator(app.input)).toHaveValue('ALPHA\nBRAVO\nCHARLIE');

      // Sidebar keeps the same fixed width in Worksheet and Game views
      await page.click('#view-switch [data-view="worksheet"]');
      await expect(page.locator('#ws-sheet-dock')).toBeVisible();
      await expect(page.locator('#ws-dock-custom')).toBeVisible();
      const wsWidth = (await page.locator(app.sidebar).boundingBox()).width;

      await page.click('#view-switch [data-view="game"]');
      await expect(page.locator('#ws-sheet-dock')).toBeHidden();
      await expect(page.locator('#ws-inline-edit-btn')).toBeVisible();
      const gameWidth = (await page.locator(app.sidebar).boundingBox()).width;
      expect(Math.abs(wsWidth - gameWidth)).toBeLessThan(2);
      expect(gameWidth).toBeLessThanOrEqual(420);

      // Mode persists
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.locator('#btn-qc-custom')).toHaveClass(/active/);

      // No horizontal overflow on a 1366x768 projector
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(4);

      errors.assertClean(expect);
    });
  }

  test('maze-maker & labyrinth-quest: Key button previews Answer Key live without printing', async ({ page }) => {
    for (const slug of ['maze-maker', 'labyrinth-quest']) {
      await setupTestEnv(page);
      await page.goto(`/apps/printables/${slug}/index.html`, { waitUntil: 'domcontentloaded' });
      await page.evaluate(() => {
        window.__printCalls = 0;
        window.print = () => { window.__printCalls++; };
      });
      await page.click('#ws-quick-build-btn');
      await page.click('#ws-dock-key');
      await expect(page.locator('#ws-dock-key')).toHaveClass(/is-active/);
      await expect(page.locator('#print-area')).toHaveClass(/show-answers/);
      expect(await page.evaluate(() => window.__printCalls)).toBe(0);
    }
  });

  test('maze-maker Quick panel includes both Path Words and Decoy Words', async ({ page }) => {
    await setupTestEnv(page);
    await page.goto('/apps/printables/maze-maker/index.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#ws-quick-input')).toBeVisible();
    await expect(page.locator('#ws-quick-input2')).toBeVisible();
    await page.fill('#ws-quick-input2', 'TRAP1, TRAP2');
    await expect(page.locator('#decoy-input')).toHaveValue('TRAP1, TRAP2');
  });

  test('line-connect accepts comma-separated chains and toggles interactive columns', async ({ page }) => {
    await setupTestEnv(page);
    await page.goto('/apps/printables/line-connect/index.html', { waitUntil: 'domcontentloaded' });
    await page.fill('#ws-quick-input', 'cat, kucing\ndog, anjing');
    await page.click('#lc-qtab-cols');
    await expect(page.locator('#lc-qcols-rows .kk-qp-row')).toHaveCount(2);
    await page.click('#lc-qcols-add');
    await expect(page.locator('#lc-qcols-rows .kk-qp-row')).toHaveCount(3);
  });

  test('crossword Quick panel toggles 2-column Word & Clue table with Add Row', async ({ page }) => {
    await setupTestEnv(page);
    await page.goto('/apps/printables/crossword/index.html', { waitUntil: 'domcontentloaded' });
    await page.fill('#ws-quick-input', 'APPLE : Red fruit\nPEAR : Green fruit');
    await page.click('#cw-qtab-table');
    await expect(page.locator('#cw-quick-rows .cw-qrow')).toHaveCount(2);
    await page.click('#cw-quick-add-row');
    await expect(page.locator('#cw-quick-rows .cw-qrow')).toHaveCount(3);
  });
});
