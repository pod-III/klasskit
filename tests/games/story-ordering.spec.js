const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors, assertModernGameChrome } = require('../helpers/test-env');

test.describe('Story Ordering (story-ordering)', () => {
  test('zero Tone.js, legacy load on open stage, tap-to-swap & up/down, hint & reveal, multi-story Bulk Import + KlassKitSets', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page, {
      storage: {
        storyOrderSentences_v2: [
          'First, wake up early.',
          'Next, eat breakfast.',
          'Then, take the bus.',
          'Finally, start class.',
        ].join('\n'),
      },
    });
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/games/story-ordering/index.html', { waitUntil: 'domcontentloaded' });

    // Ensure Tone.js CDN was removed
    await expect(page.locator('script[src*="tone"]')).toHaveCount(0);

    // Non-blocking boot directly shows 4 timeline cards
    await expect(page.locator('#setup-modal')).not.toHaveClass(/open/);
    const cards = page.locator('#sentences-container .sentence-card');
    await expect(cards).toHaveCount(4);

    await assertModernGameChrome(page, expect, {
      themeBtn: '#theme-toggle-btn',
      themeKey: 'theme_story-ordering',
      restoreLight: false,
    });

    // Tap-to-swap card 0 and card 1
    const c0Before = (await cards.nth(0).locator('.flex-1').innerText()).trim();
    const c1Before = (await cards.nth(1).locator('.flex-1').innerText()).trim();
    await cards.nth(0).click();
    await expect(cards.nth(0)).toHaveClass(/is-selected/);
    await cards.nth(1).click();
    expect((await cards.nth(0).locator('.flex-1').innerText()).trim()).toBe(c1Before);
    expect((await cards.nth(1).locator('.flex-1').innerText()).trim()).toBe(c0Before);

    // Move Up button reverses swap
    await cards.nth(1).locator('[data-action="up"]').click();
    expect((await cards.nth(0).locator('.flex-1').innerText()).trim()).toBe(c0Before);

    // Check & Hint lock slot #1
    await page.click('#check-btn');
    await page.click('#hint-btn');
    await expect(page.locator('#sentences-container .sentence-card[data-locked="true"]')).not.toHaveCount(0);

    // Reveal solves the story
    await page.click('#reveal-btn');
    await expect(page.locator('#message-box')).toHaveAttribute('data-tone', 'success');
    await expect(page.locator('#sentences-container .sentence-card[data-locked="true"]')).toHaveCount(4);

    // Multi-story Bulk Import + KlassKitSets
    await page.click('#settings-btn');
    await expect(page.locator('#setup-modal')).toHaveClass(/open/);
    await page.click('#bulk-import-btn');
    await expect(page.locator('#so-bulk-import')).toHaveClass(/open/);

    await page.fill('#so-bulk-import-textarea', '## Story A\nOne.\nTwo.\nThree.\n---\n## Story B\nAlpha.\nBeta.\nGamma.');
    await page.click('#so-bulk-import [data-role="confirm"]');
    await expect(page.locator('#so-bulk-import')).not.toHaveClass(/open/);

    await page.locator('[data-kk-inline-action="save"]').click();
    await page.fill('#story-ordering-save-modal [data-role="name-input"]', 'Two Stories Pack');
    await page.click('#story-ordering-save-modal [data-role="save-confirm"]');
    await expect(page.locator('[data-kk-inline-set-id]')).toContainText('Two Stories Pack');

    await page.click('#start-game-btn');
    await expect(page.locator('#story-deck-nav')).toBeVisible();
    await expect(page.locator('#story-deck-label')).toContainText('Story A (1 of 2)');

    await page.click('#next-story-btn');
    await expect(page.locator('#story-deck-label')).toContainText('Story B (2 of 2)');
    await expect(page.locator('#sentences-container')).toContainText('Alpha.');

    // Reload persists KlassKitSets deck
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#story-deck-nav')).toBeVisible();
    await expect(page.locator('#story-deck-label')).toContainText('Story A (1 of 2)');

    errors.assertClean(expect);
  });
});
