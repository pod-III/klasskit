import { test, expect } from '@playwright/test';
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

const URL = '/apps/tools/lesson-planner/index.html';

test.describe('Lesson Planner Pro — Calm Guided Studio & KlassKitSets Overhaul', () => {
  test.beforeEach(async ({ page }) => {
    await setupTestEnv(page);
  });

  test('boots cleanly in Step 1 with KlassKitSets library bar & collapsed optional disclosures', async ({ page }) => {
    const errors = trackErrors(page);

    await page.goto(URL);
    await expect(page.locator('h1')).toContainText('LESSON PLANNER');

    // KlassKitSets inline bar mounted with seed lessons (2)
    const libBar = page.locator('#lessonLibraryBar');
    await expect(libBar.locator('[data-kk-bar="open-library"]')).toContainText('2');
    await expect(libBar.locator('[data-kk-sets-sync]')).toHaveText(/Local|Cloud/);

    // Only Step 1 (Context & Aim) panel is visible on boot
    await expect(page.locator('[data-step-panel="context"]')).not.toHaveClass(/is-hidden/);
    await expect(page.locator('[data-step-panel="language"]')).toHaveClass(/is-hidden/);
    await expect(page.locator('[data-step-panel="stages"]')).toHaveClass(/is-hidden/);
    await expect(page.locator('[data-step-panel="closure"]')).toHaveClass(/is-hidden/);

    // Optional disclosures collapsed by default; reveal fields when clicked
    const classDisc = page.locator('#classDetailsDisclosure');
    await expect(classDisc).not.toHaveAttribute('open', '');
    await classDisc.locator('summary').click();
    await expect(classDisc).toHaveAttribute('open', '');
    await expect(page.locator('#fTeacher')).toBeVisible();

    errors.assertClean(expect);
  });

  test('4-step navigation, Bloom SMART Aim vague verb warning & debounced Undo/Redo', async ({ page }) => {
    await page.goto(URL);

    // Pick L6 Create -> design
    await page.locator('[data-bloom-level="6"]').first().click();
    await page.locator('[data-bloom-verb="design"]').click();
    await expect(page.locator('#lockedVerbPill')).toHaveText('design');

    // Trigger vague verb warning
    const goalInput = page.locator('#fAimGoal');
    await goalInput.fill('know how to use future tense');
    await expect(page.locator('#vagueVerbAlert')).not.toHaveClass(/is-hidden/);

    await page.waitForTimeout(700);
    await goalInput.fill('a 4-shop town map and present it');
    await expect(page.locator('#vagueVerbAlert')).toHaveClass(/is-hidden/);
    await expect(page.locator('#fullAimPreview')).toContainText('design a 4-shop town map');

    // Debounced Undo & Redo
    await page.waitForTimeout(700);
    await page.locator('#undoBtn').click();
    await expect(goalInput).toHaveValue('know how to use future tense');
    await page.locator('#redoBtn').click();
    await expect(goalInput).toHaveValue('a 4-shop town map and present it');

    // Step 1 -> Step 2 -> Step 3 -> Step 4 via footer & tabs
    await page.locator('[data-step-panel="context"] [data-go-step="language"]').click();
    await expect(page.locator('[data-step-panel="language"]')).not.toHaveClass(/is-hidden/);

    // Step 2: CCQ starter chip + recycle chip + extra material
    await page.locator('[data-ccq-starter]').first().click();
    await expect(page.locator('#fCcqs')).not.toHaveValue('');
    await page.locator('#langRecycleChips [data-recycle-term]').first().click();
    await page.locator('#extraMaterialInput').fill('Flashcard Set');
    await page.locator('#addExtraMaterialBtn').click();
    await expect(page.locator('#mainMaterialsChips')).toContainText('Flashcard Set');

    await page.locator('[data-step-panel="language"] [data-go-step="stages"]').click();
    await expect(page.locator('[data-step-panel="stages"]')).not.toHaveClass(/is-hidden/);
  });

  test('Step 3 Lesson Flow: summary-first stage cards, suggested next stage, step timing & Auto-Fit', async ({ page }) => {
    await page.goto(URL);
    await page.locator('[data-step-btn="stages"]').click();

    // Summary-first: Stage 1 expanded, Stage 2 collapsed
    const rows = page.locator('.stage-row');
    await expect(rows).toHaveCount(9);
    await expect(rows.nth(0)).not.toHaveClass(/is-collapsed/);
    await expect(rows.nth(1)).toHaveClass(/is-collapsed/);

    // Click Stage 2 header summary to expand it in place
    await rows.nth(1).locator('.stage-summary-btn').click();
    await expect(rows.nth(1)).not.toHaveClass(/is-collapsed/);

    // Contextual Suggested Next Stage bar adds a stage and auto-expands it
    await page.locator('#suggestedStagesRow [data-suggest-type]').first().click();
    await expect(page.locator('#statStages')).toHaveText('10');

    // Step timing +5 and -1 on Stage 1 in place
    const firstTiming = page.locator('[data-stage-field="timing"]').first();
    const beforeVal = parseInt(await firstTiming.inputValue(), 10);
    await page.locator('[data-stage-action="step-up"]').first().click();
    await expect(firstTiming).toHaveValue(String(beforeVal + 5));
    await page.locator('[data-stage-action="step-down-1"]').first().click();
    await expect(firstTiming).toHaveValue(String(beforeVal + 4));

    // Step 3 Target Mins syncs back to Step 1 Target Mins
    await page.locator('#fStagesTargetMins').fill('90');
    await expect(page.locator('#fMinsRequired')).toHaveValue('90');
    await page.locator('#fStagesTargetMins').fill('80');

    // Teach from Stage 2 opens Live Teach directly at Stage 2
    await page.locator('[data-stage-action="teach-from-here"]').nth(1).click();
    await expect(page.locator('#liveTeachModal')).toHaveClass(/open/);
    await expect(page.locator('#liveStageCounter')).toHaveText('Stage 2 of 10');
    await page.keyboard.press('Escape');
    await expect(page.locator('#liveTeachModal')).not.toHaveClass(/open/);

    // Add stage material tag in place -> syncs to Prep count
    await page.locator('[data-stage-field="mat-input"]').first().fill('Mini Whiteboard');
    await page.locator('[data-stage-action="add-mat"]').first().click();

    // Auto-Fit Time balances to 0m left
    await page.locator('#autoFitBtn').click();
    await expect(page.locator('#statPlanned')).toHaveText('80m');
    await expect(page.locator('#statLeft')).toHaveText('0m');

    // Check material appears in Co-Pilot Prep drawer
    await page.locator('#openPrepDrawerBtn').click();
    await expect(page.locator('#copilotDrawer')).toHaveClass(/open/);
    await expect(page.locator('#sidebarMaterialsList')).toContainText('Mini Whiteboard');
  });

  test('Co-Pilot Drawer 8-point audit navigation & KlassKitSets persistence across reload', async ({ page }) => {
    await page.goto(URL);

    // Open Coach drawer & verify 8 audit items
    await page.locator('#openCoachDrawerBtn').click();
    await expect(page.locator('#copilotDrawer')).toHaveClass(/open/);
    await expect(page.locator('#auditList .audit-item')).toHaveCount(8);

    // Clicking Closure audit jumps to Step 4 Closure & closes drawer
    await page.locator('#auditList .audit-item[data-audit-step="closure"]').click();
    await expect(page.locator('#copilotDrawer')).not.toHaveClass(/open/);
    await expect(page.locator('[data-step-panel="closure"]')).not.toHaveClass(/is-hidden/);

    // Save lesson into KlassKitSets library
    await page.locator('[data-kk-bar="save"]').click();
    const nameInput = page.locator('.kk-sets-modal-overlay.open [data-role="name-input"]');
    await expect(nameInput).toBeVisible();
    await nameInput.fill('Saved Job Fair Lesson');
    await page.locator('.kk-sets-modal-overlay.open [data-role="save-confirm"]').click();

    await expect(page.locator('[data-kk-bar="open-library"]')).toContainText('3');

    // Verify saved lesson appears in Step 1 Previous Lesson select
    await page.locator('[data-step-btn="context"]').click();
    await expect(page.locator('#prevLessonSelect')).toContainText('Saved Job Fair Lesson');

    // Reload page and confirm KlassKitSets persisted library
    await page.reload();
    await expect(page.locator('[data-kk-bar="open-library"]')).toContainText('3');
    await page.locator('[data-kk-bar="open-library"]').click();
    await expect(page.locator('.kk-sets-drawer-overlay')).toHaveClass(/open/);
    await expect(page.locator('.kk-sets-drawer-overlay [data-role="list"]')).toContainText('Saved Job Fair Lesson');
  });

  test('Live Teach Mode & Printed Course Binder Outcome', async ({ page }) => {
    await page.goto(URL);

    // Live Teach Mode
    await page.locator('#launchLiveTeachBtn').click();
    await expect(page.locator('#liveTeachModal')).toHaveClass(/open/);
    await expect(page.locator('#liveStageCounter')).toHaveText('Stage 1 of 9');

    await page.locator('[data-live-stage-idx="2"]').click();
    await expect(page.locator('#liveStageCounter')).toHaveText('Stage 3 of 9');
    await expect(page.locator('[data-live-stage-idx="0"]')).toHaveClass(/is-done/);

    const autoBtn = page.locator('#liveAutoAdvanceBtn');
    await autoBtn.click();
    await expect(autoBtn).toContainText('Auto-Next: On');

    await page.locator('#livePlusMinBtn').click();
    await page.locator('#livePlayPauseBtn').click();
    await expect(page.locator('#livePlayLabel')).toHaveText('Pause');

    await page.keyboard.press('Escape');
    await expect(page.locator('#liveTeachModal')).not.toHaveClass(/open/);

    // Print / Course Binder Outcome
    await page.locator('#openPrintBtn').click();
    await expect(page.locator('#printModal')).toHaveClass(/open/);
    const printContent = page.locator('#printContent');
    await expect(printContent).toContainText('Course Binder Lesson Plan');
    await expect(printContent).toContainText('Job Fair Speaking');
    await expect(printContent).toContainText('Target Language');
    await expect(printContent).toContainText('Showcase');
    await expect(page.locator('#downloadMarkdownBtn')).toBeVisible();
    await expect(page.locator('#exportCurrentJsonBtn')).toBeVisible();

    await page.locator('#printModeBinderBtn').click();
    await expect(page.locator('#binderPickerWrap')).not.toHaveClass(/is-hidden/);
  });

  test('Desktop 2-column studio layout (1280x800) & zero overflow on mobile (390x844)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(URL);

    // Desktop renders 2-column grid with sticky Co-Pilot panel visible beside main canvas
    const layout = await page.evaluate(() => {
      const mainBox = document.querySelector('.lp-studio-canvas').getBoundingClientRect();
      const copilotBox = document.querySelector('#copilotDrawer .lp-copilot-panel').getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollWidth > window.innerWidth,
        sideBySide: copilotBox.left >= mainBox.right - 1 && copilotBox.width >= 300
      };
    });
    expect(layout.overflow).toBe(false);
    expect(layout.sideBySide).toBe(true);

    await page.setViewportSize({ width: 390, height: 844 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});
