const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('My Space & My Class Smoke Tests (Sandbox Mode)', () => {
  test('My Space dashboard loads cleanly and renders core widgets', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);

    const response = await page.goto('/apps/my-space/index.html', { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);

    await expect(page.locator('header h1')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('header h1')).toContainText('My Space Dashboard');
    await expect(page.locator('#sync-badge')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#schedule-widget-content')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#admin-widget-content')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#tasks-widget-content')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#widget-date')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#widget-date')).toHaveText(/\S+/);

    errors.assertClean(expect, { console: true });
  });

  test('My Class loads cleanly in empty Sandbox state and fetches pu-comments.json', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);

    const puCommentsPromise = page.waitForResponse(
      (res) => res.url().includes('/apps/my-space/class/data/pu-comments.json') && res.status() === 200,
      { timeout: 15000 }
    );
    const response = await page.goto('/apps/my-space/class/index.html', { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);
    await puCommentsPromise;

    await expect(page.locator('#noClassState')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#noScheduleState')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#noScheduleState')).toContainText('No Classes Found');
    await expect(page.locator('#classWorkspace')).toBeHidden();

    errors.assertClean(expect, { console: true });
  });

  test('My Class opens a seeded class workspace and loads Comments and Reports tabs cleanly', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page, {
      storage: {
        schedule_events: [
          {
            id: 'smoke-cls-1',
            name: 'Grade 5A',
            typeId: 'class',
            date: '2026-11-27',
            startTime: '09:00',
            endTime: '10:00',
            color: '#1ea7fd',
          },
        ],
      },
    });

    const response = await page.goto('/apps/my-space/class/index.html', { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);

    await expect(page.locator('#classSelector option[value="Grade 5A"]')).toBeAttached({ timeout: 15000 });
    await page.locator('#classSelector').selectOption('Grade 5A');

    await expect(page.locator('#classWorkspace')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#classNameDisplay')).toHaveText('Grade 5A');

    await page.locator('#tab-students').click();
    await expect(page.locator('#content-students')).toBeVisible();

    await page.locator('#tab-comments').click();
    await expect(page.locator('#content-comments')).toBeVisible();

    const [reportCommentsResp] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes('/apps/my-space/class/data/report-comments.json') && res.status() === 200,
        { timeout: 15000 }
      ),
      page.locator('#tab-reports').click(),
    ]);
    expect(reportCommentsResp.status()).toBe(200);
    await expect(page.locator('#content-reports')).toBeVisible();

    errors.assertClean(expect, { console: true });
  });

  test('Dashboard shell, theme persistence, Sandbox My Class widget, and inline task toggle work cleanly at 1366x768', async ({ page }) => {
    const errors = trackErrors(page);
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    await page.setViewportSize({ width: 1366, height: 768 });
    await setupTestEnv(page, {
      storage: {
        schedule_events: [
          {
            id: 'dash-cls-1',
            name: 'Grade 6B',
            typeId: 'class',
            date: today,
            startTime: '10:00',
            endTime: '11:00',
            room: 'Room 204',
            color: '#1ea7fd',
          },
        ],
        schedule_class_admin: {
          'Grade 6B': [
            { id: 'adm-1', text: 'Print speaking cards', done: false, deadline: today },
          ],
        },
        klasskit_tasks: [
          {
            id: 'task-dash-1',
            text: 'Check homework folders',
            priority: 'high',
            category: 'General',
            completed: false,
            createdAt: '2026-11-27T08:00:00.000Z',
          },
        ],
        'prog_my-class': {
          version: 2,
          classes: {
            'Grade 6B': {
              students: [{ id: 'stu-1', name: 'Mina Lee', nick: 'Mina', stars: 5 }],
              reflections: [{ id: 'ref-1', date: today, description: 'Great warmup' }],
              attendance: {},
              skills: [],
              studentSkills: {},
            },
          },
        },
      },
    });

    await page.goto('/apps/my-space/index.html', { waitUntil: 'domcontentloaded' });

    await expect(page.locator('#ms-shell-header')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#class-widget')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#class-widget-content')).toContainText('Grade 6B');
    await expect(page.locator('#schedule-widget-content')).toContainText('Grade 6B');
    await expect(page.locator('#admin-widget-content')).toContainText('Grade 6B');
    await expect(page.locator('#tasks-widget-content')).toContainText('Check homework folders');

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);

    const wasDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    await page.locator('#ms-theme-toggle').click();
    await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(!wasDark);
    const savedTheme = await page.evaluate(() => localStorage.getItem('theme_myspace-home'));
    expect(savedTheme).toBe(!wasDark ? 'dark' : 'light');

    await page.locator('[data-dash-task-toggle="task-dash-1"]').click();
    await expect(page.locator('#tasks-widget-content')).toContainText('All caught up!');
    const completedFlag = await page.evaluate(() => {
      const list = JSON.parse(localStorage.getItem('klasskit_tasks') || '[]');
      return list.find((t) => String(t.id) === 'task-dash-1')?.completed;
    });
    expect(completedFlag).toBe(true);

    errors.assertClean(expect, { console: true });
  });

  test('My Class shell, theme persistence, and apostrophe class/student handling work cleanly at 1366x768', async ({ page }) => {
    const errors = trackErrors(page);
    await page.setViewportSize({ width: 1366, height: 768 });
    await setupTestEnv(page, {
      storage: {
        schedule_events: [
          {
            id: 'cls-apos-1',
            name: "Teacher's Lab",
            typeId: 'class',
            date: '2026-11-27',
            startTime: '14:00',
            endTime: '15:00',
            color: '#00d063',
          },
        ],
      },
    });

    await page.goto('/apps/my-space/class/index.html', { waitUntil: 'domcontentloaded' });

    await expect(page.locator('#ms-shell-header')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#classGridLanding')).toContainText("Teacher's Lab", { timeout: 15000 });

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);

    const wasDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    await page.locator('#ms-theme-toggle').click();
    await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(!wasDark);
    const savedTheme = await page.evaluate(() => localStorage.getItem('theme_my-class'));
    expect(savedTheme).toBe(!wasDark ? 'dark' : 'light');

    await page.locator('#classGridLanding [data-select-class]').first().click();
    await expect(page.locator('#classWorkspace')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#classNameDisplay')).toHaveText("Teacher's Lab");

    await page.locator('#tab-students').click();
    await page.locator('#classWorkspace button[onclick="ClassManager.openAddStudent()"]').click();
    await expect(page.locator('#studentModal')).toBeVisible();
    await page.fill('#studentNameInput', "Sam O'Neil");
    await page.locator('#saveStudentBtn').click();
    await expect(page.locator('#studentGrid')).toContainText("Sam O'Neil");

    errors.assertClean(expect, { console: true });
  });
});
