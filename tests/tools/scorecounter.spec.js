const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Scoreboard (scorecounter)', () => {
  test('theme toggle, step size & display modes, and team score increment', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/tools/scoreboard/index.html', { waitUntil: 'domcontentloaded' });

    await page.click('#themeBtn');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#themeBtn');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    await expect(page.locator('#scoreGrid > *').first()).toBeVisible();
    await page.click('button[onclick="toggleSettings()"]');
    await expect(page.locator('#settingsPanel')).toBeVisible();
    await page.click('#step-5');
    await page.locator('#scoreGrid button[onclick*=", 1)"]').first().click();
    await expect(page.locator('#scoreGrid > *').first()).toContainText('5');

    // Switch to stars mode
    await page.click('#mode-stars');

    errors.assertClean(expect);
  });

  test('leader badge, undo, bars goal, podium, shortcuts, and 1366x768 layout', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto('/apps/tools/scoreboard/index.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#scoreGrid .score-card')).toHaveCount(2);

    // Keyboard shortcut '1' increments first team by 1 and shows leader badge
    await page.keyboard.press('1');
    await expect(page.locator('#scoreGrid .score-card').first()).toContainText('1');
    await expect(page.locator('#scoreGrid .score-card').first().locator('.leader-badge')).toContainText('Lead');

    // Undo restores score to 0
    await page.click('#undoBtn');
    await expect(page.locator('#scoreGrid .score-card').first().locator('#score-1')).toHaveText('0');

    // Bars mode + Goal badge
    await page.click('button[onclick="toggleSettings()"]');
    await page.click('#mode-bars');
    await page.click('#step-10');
    await page.keyboard.press('1');
    await expect(page.locator('#scoreGrid .score-card').first().locator('.goal-badge')).toContainText('Goal');

    // Winner podium opens and closes on Escape
    await page.keyboard.press('w');
    await expect(page.locator('#podiumModal')).toBeVisible();
    await expect(page.locator('#podiumTitle')).toContainText('Team 1');
    await page.keyboard.press('Escape');
    await expect(page.locator('#podiumModal')).toBeHidden();

    // Focus mode toggles cleanly
    await page.keyboard.press('f');
    await expect(page.locator('body')).toHaveClass(/is-focus-mode/);
    await expect(page.locator('#focusExitBtn')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('body')).not.toHaveClass(/is-focus-mode/);

    // No horizontal overflow on 1366x768 projector viewport
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(overflow).toBe(false);

    // Add Team with safe escaping check via localStorage reload
    await page.evaluate(() => {
      localStorage.setItem('klasskit_scorecounter_data', JSON.stringify({
        teams: [{ id: 1, name: '"><img src=x onerror=window.__xss=1>', score: 3, color: 'blue', type: 'team' }],
        soundEnabled: true,
        scoringMode: 'number',
        scoreStep: 1,
        barTarget: 10,
        autoFitCols: 0,
        updatedAt: Date.now() + 10000
      }));
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#scoreGrid .score-card')).toHaveCount(1);
    const xss = await page.evaluate(() => window.__xss === 1);
    expect(xss).toBe(false);

    errors.assertClean(expect);
  });
});
