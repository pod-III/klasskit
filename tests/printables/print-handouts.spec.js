const { test, expect } = require('@playwright/test');
const fs = require('node:fs/promises');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

for (const app of [
  {
    name: 'info-gap',
    sections: ['.page-studenta', '.page-studentb', '.page-teacher'],
    buttons: ['#print-a-btn', '#print-b-btn', '#print-key-btn'],
    fields: ['Name:', 'Partner:', 'Date:'],
    content: ['#print-a-content', '#print-b-content', '#print-key-passage'],
  },
  {
    name: 'running-dictation',
    sections: ['.page-wall-text', '.page-worksheet', '.page-teacher-key'],
    buttons: ['#print-wall-btn', '#print-sheet-btn', '#print-key-btn'],
    fields: ['Runner:', 'Writer:', 'Date:'],
    content: ['#print-wall-content', '#print-ws-content', '#print-key-passage'],
  },
]) {
  test(`${app.name} keeps its print modes and handout fields`, async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.goto(`/apps/printables/${app.name}/index.html`, { waitUntil: 'domcontentloaded' });
    if (app.name === 'info-gap' || app.name === 'running-dictation') await page.locator('#btn-qc-custom').click();
    await page.locator('#activity-title').fill('My Activity');
    await page.locator('#source-text').fill('The friendly cat sits beside the sunny window.');

    for (let i = 0; i < app.buttons.length; i++) {
      await page.emulateMedia({ media: 'screen' });
      await page.locator(app.buttons[i]).click();
      await page.emulateMedia({ media: 'print' });
      for (let j = 0; j < app.sections.length; j++) {
        const section = page.locator(app.sections[j]);
        if (j === i) {
          await expect(section).toBeVisible();
          await expect(section.locator('.print-title-text')).toHaveText('My Activity');
          await expect(page.locator(app.content[j])).not.toBeEmpty();
        } else {
          await expect(section).toBeHidden();
        }
      }
    }

    for (const orientation of ['portrait', 'landscape']) {
      await page.emulateMedia({ media: 'screen' });
      if (app.name === 'info-gap') await page.locator('[data-studio-tab="sheet"]').click();
      await page.locator(`input[name="page-orient"][value="${orientation}"]`).check({ force: true });
      await page.locator('#print-all-btn').click();
      await page.emulateMedia({ media: 'print' });
      await expect(page.locator('html')).toHaveAttribute('data-orient', orientation);
      for (const selector of app.sections) {
        const section = page.locator(selector);
        await expect(section).toBeVisible();
        const bounds = await section.boundingBox();
        const footer = await section.locator('.kk-print-brand-footer').boundingBox();
        expect(bounds.height).toBeLessThanOrEqual((orientation === 'portrait' ? 297 : 210) * 96 / 25.4);
        expect(footer.y + footer.height).toBeLessThanOrEqual(bounds.y + bounds.height);
      }
      const student = page.locator(app.sections[app.name === 'info-gap' ? 0 : 1]);
      await expect(student.locator('.kk-print-header')).toBeVisible();
      await expect(student.locator('.kk-meta-line')).toHaveText(app.fields);
      await expect(student.locator('.kk-line')).toHaveCount(3);
      const title = await student.locator('.kk-print-title').boundingBox();
      const meta = await student.locator('.kk-print-meta').boundingBox();
      expect(title.x + title.width).toBeLessThanOrEqual(meta.x);
      await expect(page.locator(app.sections[2]).locator('.kk-print-badge')).toHaveText('Teacher Answer Key');
      for (const selector of app.sections) {
        const mark = page.locator(selector).locator('.kk-print-brand-mark');
        await expect(mark).toHaveText('Made with KlassKit');
        await expect(mark.locator('.kk-brand-dots, .kk-brand-dot')).toHaveCount(0);
      }
    }

    errors.assertClean(expect);
  });
}

test('Survey Maker retains editable title and date in the shared print header', async ({ page }) => {
  const errors = trackErrors(page);
  await setupTestEnv(page);
  await page.goto('/apps/printables/interview-maker/index.html', { waitUntil: 'domcontentloaded' });
  await page.locator('#doc-title').fill('Class Survey');
  await page.locator('#doc-date').fill('Friday');
  await page.locator('#print-btn').click();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('#ws-quick-panel')).toBeHidden();
  await expect(page.locator('#sidebar')).toBeHidden();
  await expect(page.locator('.workspace-topbar')).toBeHidden();
  const header = page.locator('#paper-sheet .kk-print-header');
  await expect(header).toBeVisible();
  await expect(header.locator('#doc-title')).toHaveText('Class Survey');
  await expect(header.locator('#doc-date')).toHaveText('Friday');
  await expect(header.locator('.kk-meta-line')).toHaveText(['Name:', 'Class:']);
  const firstThBg = await page.locator('#headers-row th[contenteditable]').first().evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(firstThBg).not.toBe('rgba(0, 0, 0, 0)');
  await expect(page.locator('#paper-sheet .kk-print-brand-footer')).toBeVisible();
  await expect(page.locator('#paper-sheet .kk-print-brand-mark')).toHaveText('Made with KlassKit');
  errors.assertClean(expect);
});

test('Note Maker preserves editable fields and its branded SVG exports', async ({ page }) => {
  const errors = trackErrors(page);
  await setupTestEnv(page);
  await page.goto('/apps/printables/note-maker/index.html', { waitUntil: 'domcontentloaded' });
  await page.locator('#qc-btn-custom').click();
  const svg = page.locator('#a4-svg');
  await expect(svg.locator('#note-print-header')).toContainText('NOTE PAPER');
  await expect(svg.locator('#note-print-header')).toContainText('Name:');
  await page.locator('#input-headerLeft').fill('SUBJECT & TOPIC:');
  await page.locator('#input-headerRight').fill('DATE:');
  await expect(svg.locator('#note-print-header')).toContainText('SUBJECT & TOPIC:');
  await expect(svg.locator('#note-print-footer')).toContainText('Made with KlassKit');

  await page.locator('label.toggle-container:has(#input-showHeader)').click();
  await expect(svg.locator('#note-print-header')).toHaveCount(0);
  await expect(svg.locator('#note-print-footer')).toBeVisible();
  await page.locator('label.toggle-container:has(#input-showHeader)').click();
  await page.locator('#input-headerLeft').fill('NAME:');
  await expect(svg.locator('#note-print-header text').filter({ hasText: /^name:$/i })).toHaveCount(1);
  await page.locator('#input-headerLeft').fill('SUBJECT & TOPIC:');
  await page.locator('label:has(> #input-showPageNumber)').click();
  await page.locator('#input-pageNumberText').fill('Page 1 of 3');
  await page.locator('#input-marginBottom').fill('0');

  for (const style of ['lined', 'cornell', 'dots', 'grid', 'handwriting', 'music', 'blank']) {
    await page.locator(`.style-option[data-style="${style}"]`).click();
    await expect(svg).toContainText('Page 1 of 3');
    const geometry = await svg.evaluate((node) => {
      const children = [...node.children].slice(1, -1);
      return children.map((child) => {
        const box = child.getBBox();
        return box.y + box.height;
      });
    });
    expect(Math.max(...geometry)).toBeLessThan(287);
  }

  const downloadPromise = page.waitForEvent('download');
  await page.locator('button[onclick="exportSVG()"]').click();
  const download = await downloadPromise;
  const exported = await fs.readFile(await download.path(), 'utf8');
  expect(exported).toContain('SUBJECT &amp; TOPIC:');
  expect(exported).toContain('Made with');
  expect(exported).toContain('KlassKit');
  expect(exported).toContain('Page 1 of 3');

  await page.emulateMedia({ media: 'print' });
  await expect(svg.locator('#note-print-header')).toBeVisible();
  await expect(svg.locator('#note-print-footer')).toBeVisible();
  errors.assertClean(expect);
});

for (const app of [
  { name: 'dice-maker', button: '#download-svg-btn' },
  { name: 'tracing-maker', button: '#download-svg-btn' },
  { name: 'chutes-ladders', button: '#export-svg-btn' },
]) {
  test(`${app.name} exports its footer without colored dots`, async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.goto(`/apps/printables/${app.name}/index.html`, { waitUntil: 'domcontentloaded' });
    if (app.name === 'chutes-ladders') await page.click('#btn-qc-custom'); // export lives in the Custom sidebar
    if (app.name === 'dice-maker') await page.click('#qc-btn-custom'); // export lives in the Custom sidebar
    const downloadPromise = page.waitForEvent('download');
    await page.locator(app.button).click();
    const download = await downloadPromise;
    const exported = await fs.readFile(await download.path(), 'utf8');
    const footerMatch = exported.match(/<g\b[^>]*>(?:(?!<\/?g\b)[\s\S])*?Made with(?:(?!<\/?g\b)[\s\S])*?<\/g>/);
    expect(footerMatch).not.toBeNull();
    expect(footerMatch[0]).toContain('KlassKit');
    expect(footerMatch[0]).not.toContain('<circle');
    errors.assertClean(expect);
  });
}
