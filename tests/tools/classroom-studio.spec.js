import { test, expect } from '@playwright/test';
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Classroom Studio', () => {
  test('boots with 4-slide lesson deck, supports adding/switching slides and presentation mode', async ({ page }) => {
    await setupTestEnv(page);
    const errors = trackErrors(page);

    await page.goto('/apps/tools/classroom-studio/index.html', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.fabric && window.fabric.Canvas));

    // Boots with 4-slide deck
    await expect(page.locator('#page-count-badge')).toHaveText('1 / 4');
    await expect(page.locator('#filmstrip-list .slide-thumb-card')).toHaveCount(4);

    // Add a new slide
    await page.click('#btn-add-page');
    await expect(page.locator('#page-count-badge')).toHaveText('2 / 5');
    await expect(page.locator('#filmstrip-list .slide-thumb-card')).toHaveCount(5);

    // Switch back to slide 1
    await page.locator('#filmstrip-list .slide-thumb-card').first().click();
    await expect(page.locator('#page-count-badge')).toHaveText('1 / 5');

    // Open speaker notes drawer and edit notes
    await page.click('#btn-toggle-notes');
    await expect(page.locator('#speaker-notes-drawer')).toBeVisible();
    await page.fill('#input-speaker-notes', 'Ask warm-up question here');

    // Switch tool tabs & click add heading
    await page.click('button[data-tab="text"]');
    await page.click('#btn-add-h1');

    // Enter Presentation Mode
    await page.click('#btn-present');
    await expect(page.locator('#presentation-overlay')).toBeVisible();
    await expect(page.locator('#pres-counter')).toHaveText('1 / 5');

    // Toggle speaker notes in Presentation Mode and verify note text
    await page.click('#btn-pres-notes');
    await expect(page.locator('#pres-notes-card')).toBeVisible();
    await expect(page.locator('#pres-notes-text')).toHaveText('Ask warm-up question here');

    // Navigate to next slide in Presentation Mode
    await page.click('#btn-pres-next');
    await expect(page.locator('#pres-counter')).toHaveText('2 / 5');

    // Toggle Laser & Chalk modes
    await page.click('#btn-pres-laser');
    await page.click('#btn-pres-chalk');

    // Exit Presentation Mode
    await page.click('#btn-pres-exit');
    await expect(page.locator('#presentation-overlay')).toBeHidden();

    errors.assertClean(expect, { console: false });
  });
});
