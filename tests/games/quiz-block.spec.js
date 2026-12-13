const { test, expect } = require('@playwright/test');
const { TINY_PNG_DATA_URL, setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Quiz Block (quiz-block)', () => {
  test('syncs board, question reveal without answer leak, timer, and scoreboard to student window', async ({ context }) => {
    test.setTimeout(60000);
    await setupTestEnv(context);

    const hostPage = await context.newPage();
    await hostPage.emulateMedia({ reducedMotion: 'reduce' });
    const hostErrors = trackErrors(hostPage);

    await hostPage.goto('/apps/games/quiz-block/index.html', { waitUntil: 'domcontentloaded' });
    await expect(hostPage.locator('#presets-list button').first()).toBeVisible({ timeout: 15000 });

    const studentPage = await context.newPage();
    await studentPage.emulateMedia({ reducedMotion: 'reduce' });
    const studentErrors = trackErrors(studentPage);

    await studentPage.goto('/apps/games/quiz-block/index.html?player=1', { waitUntil: 'domcontentloaded' });
    await expect(studentPage.locator('#student-waiting-overlay')).toBeVisible({ timeout: 10000 });

    // Host opens first built-in preset board
    await hostPage.locator('#presets-list button').first().click();

    // Student window transitions from waiting overlay to live board
    await expect(studentPage.locator('#student-waiting-overlay')).toBeHidden({ timeout: 10000 });
    await expect(studentPage.locator('#student-view-badge')).toBeVisible();
    await expect(studentPage.locator('#header-actions-bar')).toBeHidden();
    await expect(studentPage.locator('#game-board button').first()).toBeVisible();

    // Host clicks first tile -> opens question modal on both windows without leaking answer
    await hostPage.locator('#game-board button').first().click();
    await expect(hostPage.locator('#modal-play')).toBeVisible();
    await expect(studentPage.locator('#modal-play')).toBeVisible();

    const { expectedQuestion, expectedAnswer } = await hostPage.evaluate(() => ({
      expectedQuestion: (document.getElementById('play-text')?.textContent || '').trim(),
      expectedAnswer: (document.getElementById('play-answer')?.textContent || '').trim(),
    }));
    expect(expectedQuestion.length).toBeGreaterThan(0);
    expect(expectedAnswer.length).toBeGreaterThan(0);

    await expect(studentPage.locator('#play-text')).toHaveText(expectedQuestion);
    await expect(studentPage.locator('#view-answer')).toBeHidden();
    await expect(studentPage.locator('#play-answer')).toHaveText('');
    await expect(studentPage.locator('#play-q-actions')).toBeHidden();

    // Host starts countdown timer -> Student timer readout ticks down
    const initialTimerText = (await studentPage.locator('#play-timer-readout').textContent())?.trim();
    await hostPage.locator('#btn-timer').click();
    await expect(hostPage.locator('#btn-timer-label')).toHaveText('Restart Timer');
    await studentPage.bringToFront();
    await expect(studentPage.locator('#play-timer-readout')).not.toHaveText(initialTimerText || '', { timeout: 10000 });

    // Host reveals answer -> Student view displays answer
    await hostPage.bringToFront();
    await hostPage.locator('#play-q-actions button:has-text("Reveal Answer")').click();
    await expect(hostPage.locator('#view-answer')).toBeVisible();
    await studentPage.bringToFront();
    await expect(studentPage.locator('#view-answer')).toBeVisible({ timeout: 10000 });
    await expect(studentPage.locator('#play-answer')).toHaveText(expectedAnswer);
    await expect(studentPage.locator('#play-award-section')).toBeHidden();

    // Host awards points to Team 1 and closes modal -> Student scoreboard & visited tile update
    await hostPage.bringToFront();
    await hostPage.locator('#play-award-teams button:has-text("+")').first().click();
    await hostPage.locator('#play-continue-btn').click();

    await studentPage.bringToFront();
    await expect(studentPage.locator('#modal-play')).toBeHidden({ timeout: 10000 });
    await expect(studentPage.locator('#scoreboard-container')).toContainText('100');
    await expect(studentPage.locator('#game-board button').first()).toBeDisabled();

    hostErrors.assertClean(expect);
    studentErrors.assertClean(expect);
  });

  test('image-only tile marks ready and renders without Edit Me in play & student view', async ({ context }) => {
    await setupTestEnv(context);
    const hostPage = await context.newPage();
    const studentPage = await context.newPage();
    await hostPage.emulateMedia({ reducedMotion: 'reduce' });
    await studentPage.emulateMedia({ reducedMotion: 'reduce' });
    const hostErrors = trackErrors(hostPage);
    const studentErrors = trackErrors(studentPage);

    await hostPage.setViewportSize({ width: 1280, height: 850 });
    await hostPage.goto('/apps/games/quiz-block/index.html', { waitUntil: 'domcontentloaded' });
    await studentPage.goto('/apps/games/quiz-block/index.html?player=1', { waitUntil: 'domcontentloaded' });

    await expect(hostPage.locator('#presets-list button').first()).toBeVisible({ timeout: 15000 });
    await hostPage.locator('#presets-list button').first().click();
    await hostPage.waitForSelector('#game-board button');

    // Enter Design Mode and make first tile an image-only question
    await hostPage.click('#btn-edit-toggle');
    await hostPage.locator('#game-board button').first().click();
    await expect(hostPage.locator('#modal-edit')).toBeVisible();

    await hostPage.fill('#edit-q', '');
    await hostPage.fill('#edit-img-url', TINY_PNG_DATA_URL);
    await expect(hostPage.locator('#edit-img-preview')).toHaveAttribute('src', TINY_PNG_DATA_URL);
    await hostPage.click('#modal-edit button:text-is("Save")');

    // Design Mode tile should be Ready ✓ (not Needs Edit)
    await expect(hostPage.locator('#game-board button').first()).toContainText('Ready ✓');
    await expect(hostPage.locator('#game-board button').first()).not.toContainText('Needs Edit');

    // Exit Design Mode and open the tile in Play Mode
    await hostPage.click('#btn-edit-toggle');
    await hostPage.locator('#game-board button').first().click();

    await expect(hostPage.locator('#modal-play')).toBeVisible();
    await expect(hostPage.locator('#play-image')).toBeVisible();
    await expect(hostPage.locator('#play-image')).toHaveAttribute('src', TINY_PNG_DATA_URL);
    await expect(hostPage.locator('#play-text')).toBeHidden();

    // Student view should also receive and display only the image
    await expect(studentPage.locator('#modal-play')).toBeVisible();
    await expect(studentPage.locator('#play-image')).toBeVisible();
    await expect(studentPage.locator('#play-image')).toHaveAttribute('src', TINY_PNG_DATA_URL);
    await expect(studentPage.locator('#play-text')).toBeHidden();

    hostErrors.assertClean(expect);
    studentErrors.assertClean(expect);
  });
});
