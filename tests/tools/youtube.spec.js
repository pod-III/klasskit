const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Video Library (youtube)', () => {
  test('theme toggle, Bulk Import modal, search filter, view mode switch, and background player exit', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto('/apps/tools/youtube/index.html', { waitUntil: 'domcontentloaded' });

    await page.click('#theme-btn');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#theme-btn');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    await page.click('#view-list-btn');
    await page.click('#view-grid-btn');

    await page.click('#bulk-import-btn');
    await expect(page.locator('.kk-bulk-overlay.open, [id*="bulk-import"].open')).toBeVisible();
    await page.locator('.kk-bulk-overlay.open textarea, [id*="bulk-import"].open textarea').fill(
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ | Sample Lesson | Warmup'
    );
    await page.locator('.kk-bulk-overlay.open [data-role="confirm"], [id*="bulk-import"].open [data-role="confirm"]').click();

    await page.fill('#search-input', 'Sample');
    await page.click('#clear-search-btn');

    // Play video -> minimize to background mini-player -> switch to audio bar -> exit/stop completely
    const host = page.locator('#persistent-player-host');
    await page.locator('.video-card').first().click();
    await expect(page.locator('#view-player')).toHaveClass(/active/);
    await expect(host).toHaveAttribute('data-mode', 'full');

    await page.click('#minimize-player-btn');
    await expect(page.locator('#view-library')).toHaveClass(/active/);
    await expect(host).toHaveAttribute('data-mode', 'mini');
    await expect(page.locator('#mini-player-bar')).toBeVisible();
    await expect(page.locator('#mini-player-title')).toContainText('Sample Lesson');

    await page.click('#mini-to-audio-btn');
    await expect(host).toHaveAttribute('data-mode', 'audio');
    await expect(page.locator('#bg-audio-bar')).toBeVisible();
    await expect(page.locator('#audio-bar-title')).toContainText('Sample Lesson');

    await page.click('#audio-expand-btn');
    await expect(page.locator('#view-player')).toHaveClass(/active/);
    await expect(host).toHaveAttribute('data-mode', 'full');

    await page.click('#close-player-btn');
    await expect(page.locator('#view-library')).toHaveClass(/active/);
    await expect(host).toHaveAttribute('data-mode', 'closed');

    // Direct card button launches straight into background audio bar
    await page.locator('.video-card [data-action="bg-play"]').first().click();
    await expect(page.locator('#view-library')).toHaveClass(/active/);
    await expect(host).toHaveAttribute('data-mode', 'audio');
    await page.click('#audio-close-btn');
    await expect(host).toHaveAttribute('data-mode', 'closed');

    errors.assertClean(expect);
  });
});
