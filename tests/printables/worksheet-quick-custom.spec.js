const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

const APPS = [
  { slug: 'wordsearch', sidebar: '#controls', input: '#word-input' },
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

      // Quick is the default and opens with the Quick Dock side-by-side next to the live Worksheet
      await expect(page.locator('#ws-qc-pill')).toBeVisible();
      await expect(page.locator('#btn-qc-quick')).toHaveClass(/active/);
      await expect(page.locator(app.sidebar)).toBeHidden();
      await expect(page.locator('#ws-quick-panel')).toBeVisible();
      await expect(page.locator('#worksheet-view')).toBeVisible();
      await expect(page.locator('#ws-sheet-dock')).toBeVisible();
      await expect(page.locator('#ws-quick-example-btn')).toBeVisible();
      await expect(page.locator('#ws-quick-library-btn')).toBeVisible();

      const quickBox = await page.locator('#ws-quick-panel').boundingBox();
      const sheetBox = await page.locator('#worksheet-view').boundingBox();
      expect(quickBox.x + quickBox.width).toBeLessThanOrEqual(sheetBox.x + 2);

      // Quick dock collapse & re-open from worksheet dock
      await page.click('#ws-quick-collapse-btn');
      await expect(page.locator('#ws-quick-panel')).toBeHidden();
      await expect(page.locator('#ws-dock-edit-quick')).toBeVisible();
      await expect(page.locator('#ws-dock-edit-quick')).toContainText('Quick');
      await page.click('#ws-dock-edit-quick');
      await expect(page.locator('#ws-quick-panel')).toBeVisible();
      await expect(page.locator('#ws-dock-custom')).toContainText('Settings');

      // Quick -> Custom handoff via top pill
      const quick = page.locator('#ws-quick-input');
      await quick.fill('ALPHA\nBRAVO\nCHARLIE');

      // Clicking Example when input is non-empty prompts a confirmation warning
      await page.click('#ws-quick-example-btn');
      const confirmModal = page.locator('#kk-qc-confirm-modal:not(.hidden), #universalInputModal:not(.hidden)');
      await expect(confirmModal).toBeVisible();
      await confirmModal.locator('[data-kk-cm="no"], #inputModalCancel').first().click();
      await expect(quick).toHaveValue('ALPHA\nBRAVO\nCHARLIE');

      await page.click('#btn-qc-custom');
      await expect(page.locator(app.sidebar)).toBeVisible();
      await expect(page.locator('#ws-quick-panel')).toBeHidden();
      await expect(page.locator(app.input)).toHaveValue('ALPHA\nBRAVO\nCHARLIE');

      // Sidebar keeps the same fixed width in Worksheet and Game views
      await page.click('#view-switch [data-view="worksheet"]');
      await expect(page.locator('#ws-sheet-dock')).toBeVisible();
      await expect(page.locator('#ws-dock-edit-quick')).toBeHidden();
      await expect(page.locator('#ws-dock-custom')).toBeVisible();
      await expect(page.locator('#ws-dock-custom')).toContainText('Quick');
      await page.click('#ws-dock-custom');
      await expect(page.locator('#btn-qc-quick')).toHaveClass(/active/);
      await expect(page.locator('#ws-dock-edit-quick')).toBeHidden();
      await expect(page.locator('#ws-dock-custom')).toContainText('Settings');
      await page.click('#ws-dock-custom');
      await expect(page.locator('#btn-qc-custom')).toHaveClass(/active/);
      await expect(page.locator('#ws-dock-edit-quick')).toBeHidden();
      await expect(page.locator('#ws-dock-custom')).toContainText('Quick');
      const wsWidth = (await page.locator(app.sidebar).boundingBox()).width;

      await page.click('#view-switch [data-view="game"]');
      await expect(page.locator('#ws-sheet-dock')).toBeHidden();
      await expect(page.locator('#ws-inline-edit-btn')).toBeVisible();
      const gameWidth = (await page.locator(app.sidebar).boundingBox()).width;
      expect(Math.abs(wsWidth - gameWidth)).toBeLessThan(2);
      expect(gameWidth).toBeLessThanOrEqual(420);

      // Mode and entered items persist across reload
      await page.waitForTimeout(250);
      await page.reload({ waitUntil: 'load' });
      await expect(page.locator('#btn-qc-custom')).toHaveClass(/active/);
      await expect(page.locator('#ws-quick-panel')).toBeHidden();
      await expect(page.locator(app.sidebar)).toBeVisible();
      await expect(page.locator(app.input)).toHaveValue('ALPHA\nBRAVO\nCHARLIE');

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

  test('crossword Quick panel toggles 2-column Word & Clue table with Add Row and persists tab/items', async ({ page }) => {
    await setupTestEnv(page);
    await page.goto('/apps/printables/crossword/index.html', { waitUntil: 'load' });
    await page.fill('#ws-quick-input', 'APPLE : Red fruit\nPEAR : Green fruit');
    await page.click('#cw-qtab-table');
    await expect(page.locator('#cw-quick-rows .cw-qrow')).toHaveCount(2);
    await page.click('#cw-quick-add-row');
    await expect(page.locator('#cw-quick-rows .cw-qrow')).toHaveCount(3);
    await page.waitForTimeout(250);
    await page.reload({ waitUntil: 'load' });
    await expect(page.locator('#cw-qtab-table')).toHaveClass(/active/);
    await expect(page.locator('#cw-quick-rows .cw-qrow')).toHaveCount(2);
    await expect(page.locator('#word-input')).toHaveValue('APPLE : Red fruit\nPEAR : Green fruit');
  });

  test('word-search Quick size/case settings persist across Custom switch and reload', async ({ page }) => {
    await setupTestEnv(page);
    await page.goto('/apps/printables/wordsearch/index.html', { waitUntil: 'load' });
    await page.fill('#ws-quick-input', 'CAT, DOG, BIRD');
    await page.click('[data-quick-size="8"]');
    await page.click('[data-quick-case="lower"]');
    await expect(page.locator('[data-quick-size="8"]')).toHaveClass(/active/);
    await expect(page.locator('[data-quick-case="lower"]')).toHaveClass(/active/);
    await page.click('#btn-qc-custom');
    await page.waitForTimeout(250);
    await page.reload({ waitUntil: 'load' });
    await expect(page.locator('#btn-qc-custom')).toHaveClass(/active/);
    await expect(page.locator('#size-slider')).toHaveValue('8');
    await expect(page.locator('input[name="ws-letter-case"][value="lower"]')).toBeChecked();
    await page.click('#btn-qc-quick');
    await expect(page.locator('[data-quick-size="8"]')).toHaveClass(/active/);
    await expect(page.locator('[data-quick-case="lower"]')).toHaveClass(/active/);
  });

  test('line-connect Quick Columns tab persists across reload', async ({ page }) => {
    await setupTestEnv(page);
    await page.goto('/apps/printables/line-connect/index.html', { waitUntil: 'load' });
    await page.fill('#ws-quick-input', 'cat, kucing\ndog, anjing');
    await page.click('#lc-qtab-cols');
    await page.waitForTimeout(250);
    await page.reload({ waitUntil: 'load' });
    await expect(page.locator('#lc-qtab-cols')).toHaveClass(/active/);
    await expect(page.locator('#lc-qcols-rows .kk-qp-row')).toHaveCount(2);
  });

  test('paper-grass, bingo, domino-maker persist Custom mode and Quick settings across reload', async ({ page }) => {
    await setupTestEnv(page);

    // paper-grass
    await page.goto('/apps/printables/paper-grass/index.html', { waitUntil: 'load' });
    await page.selectOption('#quickPuzzleMode', 'fix');
    await page.fill('#quickSentencesInput', 'She go to school | She goes to school');
    await page.waitForTimeout(350);
    await page.click('#btn-qc-custom');
    await page.waitForTimeout(200);
    await page.reload({ waitUntil: 'load' });
    await expect(page.locator('#btn-qc-custom')).toHaveClass(/active/);
    await expect(page.locator('#sentencesInput')).toHaveValue('She go to school | She goes to school');
    await expect(page.locator('#mode-fix')).toHaveClass(/active/);
    await page.click('#btn-qc-quick');
    await expect(page.locator('#quickPuzzleMode')).toHaveValue('fix');

    // bingo
    await page.goto('/apps/printables/bingomaker/index.html', { waitUntil: 'load' });
    await page.selectOption('#quickGridSize', '4');
    await page.fill('#quickWordInput', 'One, Two, Three, Four');
    await page.click('#btn-qc-custom');
    await page.waitForTimeout(250);
    await page.reload({ waitUntil: 'load' });
    await expect(page.locator('#btn-qc-custom')).toHaveClass(/active/);
    await expect(page.locator('#gridSize')).toHaveValue('4');
    await expect(page.locator('#wordInput')).toHaveValue('One, Two, Three, Four');
    await page.click('#btn-qc-quick');
    await expect(page.locator('#quickGridSize')).toHaveValue('4');

    // domino-maker
    await page.goto('/apps/printables/domino-maker/index.html', { waitUntil: 'load' });
    await page.fill('#quickSetSize', '24');
    await page.locator('#quickSetSize').dispatchEvent('change');
    await page.fill('#quickWordList', 'SUN\nMOON\nSTAR\nCLOUD');
    await page.click('#btn-qc-custom');
    await page.waitForTimeout(250);
    await page.reload({ waitUntil: 'load' });
    await expect(page.locator('#btn-qc-custom')).toHaveClass(/active/);
    await expect(page.locator('#setSize')).toHaveValue('24');
    await expect(page.locator('#wordList')).toHaveValue('SUN\nMOON\nSTAR\nCLOUD');
    await page.click('#btn-qc-quick');
    await expect(page.locator('#quickSetSize')).toHaveValue('24');
  });

  test('word-search and crossword auto-fit Game mode grid when switching from Worksheet mode', async ({ page }) => {
    await setupTestEnv(page);

    // word-search: generate in Worksheet mode, then switch to Game mode
    await page.goto('/apps/printables/wordsearch/index.html', { waitUntil: 'load' });
    await page.fill('#ws-quick-input', 'APPLE, BANANA, ORANGE, GRAPE');
    await page.click('#ws-quick-build-btn');
    await expect(page.locator('#worksheet-view')).toBeVisible();
    await page.click('#view-switch [data-view="game"]');
    await page.waitForTimeout(100);
    const wsCellSize = await page.locator('.grid-cell').first().evaluate((el) => parseFloat(el.style.width) || el.getBoundingClientRect().width);
    expect(wsCellSize).toBeGreaterThan(24);

    // crossword: generate in Worksheet mode, then switch to Game mode
    await page.goto('/apps/printables/crossword/index.html', { waitUntil: 'load' });
    await page.fill('#ws-quick-input', 'APPLE : Red fruit\nBANANA : Yellow fruit\nGRAPE : Purple fruit');
    await page.click('#ws-quick-build-btn');
    await expect(page.locator('#worksheet-view')).toBeVisible();
    await page.click('#view-switch [data-view="game"]');
    await page.waitForTimeout(100);
    const cwCellSize = await page.locator('.cw-cell.filled').first().evaluate((el) => parseFloat(el.style.width) || el.getBoundingClientRect().width);
    expect(cwCellSize).toBeGreaterThan(30);
  });
});
