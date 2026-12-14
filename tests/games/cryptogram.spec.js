const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

const readKeyCells = (page, root) => page.evaluate((sel) => {
  const container = document.querySelector(sel);
  if (!container) return [];
  return [...container.querySelectorAll('.cg-key-cell')].map((g) => ({
    num: Number(g.querySelector('.cg-key-num')?.textContent),
    letter: g.querySelector('.cg-key-letter')?.textContent ?? '',
    writein: g.classList.contains('cg-key-writein'),
    x: Number(g.querySelector('rect')?.getAttribute('x')),
    y: Number(g.querySelector('rect')?.getAttribute('y')),
  })).sort((a, b) => (a.y - b.y) || (a.x - b.x));
}, root);

const pickRadio = (page, name, value) => page.evaluate(([n, v]) => {
  const input = document.querySelector(`input[name="${n}"][value="${v}"]`);
  input.checked = true;
  input.dispatchEvent(new Event('change', { bubbles: true }));
}, [name, value]);

test.describe('Cryptogram', () => {
  test('hidden key is ordered by code number (never A–Z) and No Key mode drops the key', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/apps/printables/cryptogram/index.html', { waitUntil: 'domcontentloaded' });
    await page.click('#btn-qc-custom'); // default is Quick; Custom reveals the sidebar

    // Full key: A–Z letters, shuffled code numbers.
    await expect(page.locator('#svg-wrapper .cg-key-cell')).toHaveCount(26);
    const fullKey = await readKeyCells(page, '#svg-wrapper');
    expect(fullKey).toHaveLength(26);
    expect(fullKey.map((c) => c.letter).join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ');

    // Hidden key: letters hidden, and the grid reads 1…26 so a card's position
    // never reveals which letter it belongs to.
    await pickRadio(page, 'key-visibility', 'partial');
    await expect(page.locator('#svg-wrapper .cg-key-cell')).toHaveCount(26);
    const hiddenKey = await readKeyCells(page, '#svg-wrapper');
    expect(hiddenKey.map((c) => c.num)).toEqual(Array.from({ length: 26 }, (_, i) => i + 1));
    const revealed = hiddenKey.filter((c) => c.letter && c.letter !== '?');
    expect(revealed).toHaveLength(2); // default 2 starter hints
    for (const cell of revealed) {
      // A visible hint sits at its code-number rank, not at its A–Z position.
      expect(hiddenKey.indexOf(cell)).toBe(cell.num - 1);
    }

    // On print, Hidden Key replaces '?' with empty write-in space and uses bigger key cards.
    await page.click('#print-btn');
    await expect(page.locator('#print-svg-container .cg-key-cell')).toHaveCount(26);
    const printHiddenKey = await readKeyCells(page, '#print-svg-container');
    expect(printHiddenKey.some((c) => c.letter === '?')).toBe(false);
    expect(printHiddenKey.filter((c) => c.letter !== '')).toHaveLength(2);
    expect(printHiddenKey.filter((c) => c.letter === '')).toHaveLength(24);
    const screenCardH = await page.locator('#svg-wrapper .cg-key-cell rect.cg-key-card').first().getAttribute('height');
    const printCardH = await page.locator('#print-svg-container .cg-key-cell rect.cg-key-card').first().getAttribute('height');
    expect(Number(printCardH)).toBeGreaterThan(Number(screenCardH));

    // No Key: the on-screen key bar disappears entirely.
    await pickRadio(page, 'key-visibility', 'none');
    await expect(page.locator('#svg-wrapper .cg-key-cell')).toHaveCount(0);
    expect(await page.locator('#svg-wrapper .cg-slot').count()).toBeGreaterThan(0);

    // …but the printed handout gets a blank Code Breaker grid to write in.
    await page.click('#print-btn');
    await expect(page.locator('#print-svg-container .cg-key-writein')).toHaveCount(26);
    const writeIn = await readKeyCells(page, '#print-svg-container');
    expect(writeIn.every((c) => c.writein && c.letter === '')).toBe(true);
    expect(writeIn.map((c) => c.num)).toEqual(Array.from({ length: 26 }, (_, i) => i + 1));
    await expect(page.locator('#print-svg-container svg')).toContainText('CODE BREAKER');

    // The teacher answer key always restores the full A–Z key.
    await page.click('#print-key-btn');
    await expect(page.locator('#print-svg-container .cg-key-cell')).toHaveCount(26);
    await expect(page.locator('#print-svg-container .cg-key-writein')).toHaveCount(0);
    const teacherKey = await readKeyCells(page, '#print-svg-container');
    expect(teacherKey.map((c) => c.letter).join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ');

    errors.assertClean(expect);
  });
});
