import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { AINA, childLogin, DEMO_STAFF, finishReward, MEI_XIN, playActivity, saveScreenshot, SOFIA, staffLogin, storedLogs } from './helpers';

/* One test for each use case in Figure 6.1. UC5 (offline) is in quality.spec.ts. */

test('UC1 to UC4: a child logs in, plays all five areas, earns stars and sees the trophy board', async ({ page, request }) => {
  const before = (await storedLogs(request, AINA.id)).length;
  await childLogin(page, AINA);
  await saveScreenshot(page, 'child-schedule');
  for (const title of ['Fruit basket', 'First letters', 'What comes next?', 'How do they feel?', 'Step by step']) {
    await playActivity(page, title);
    await expect(page.locator('.reward-stars')).toHaveAttribute('aria-label', '3 of 3 stars');
    await finishReward(page);
  }
  await expect(page.getByText('All done today')).toBeVisible();
  await page.getByRole('button', { name: /My stars/ }).tap();
  await expect(page.getByText('Tried everything')).toBeVisible();
  await saveScreenshot(page, 'child-trophies');
  await expect.poll(async () => (await storedLogs(request, AINA.id)).length).toBe(before + 5);
});

test('UC3: a new child earns badges with the first activity', async ({ page }) => {
  await childLogin(page, SOFIA);
  await playActivity(page, 'Fruit basket');
  await expect(page.locator('.reward-badges .badge-earned')).toHaveCount(2);
  await saveScreenshot(page, 'child-reward');
});

test('UC2: tiles can be dragged as well as tapped', async ({ page }) => {
  await childLogin(page, MEI_XIN);
  await page.locator('.strip-card', { hasText: 'Fruit basket' }).tap();
  const tile = (await page.locator('.tile').first().boundingBox())!;
  const basket = (await page.locator('.container').boundingBox())!;
  await page.mouse.move(tile.x + 30, tile.y + 30);
  await page.mouse.down();
  await page.mouse.move(basket.x + basket.width / 2, basket.y + basket.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(page.locator('.container-count')).toHaveText('1');
});

test('UC3: a wrong answer is gentle, and help appears after the second one', async ({ page }) => {
  await childLogin(page, MEI_XIN);
  await page.locator('.strip-card', { hasText: 'First letters' }).tap();
  const letter = (await page.locator('.prompt').innerText()).at(-2)!.toLowerCase();
  const labels = await page.locator('.tile').evaluateAll((tiles) => tiles.map((tile) => (tile as HTMLElement).dataset.tile!));
  const wrong = page.locator(`[data-tile="${labels.find((label) => !label.startsWith(letter))}"]`);
  await wrong.tap();
  await expect(page.getByText('Try again')).toBeVisible();
  await expect(page.locator('.tile-hint')).toHaveCount(0);
  await wrong.tap();
  await expect(page.locator('.tile-hint')).toHaveCount(1);
  await saveScreenshot(page, 'child-hint');
});

test('UC6 to UC10: a teacher logs in, changes settings, assigns, tracks and exports', async ({ page, browser }) => {
  await staffLogin(page, DEMO_STAFF.teacher);
  await expect(page.getByRole('navigation', { name: 'My class' }).getByRole('button')).toHaveCount(4);
  await expect(page.locator('.week-chart')).toBeVisible();
  await saveScreenshot(page, 'teacher-progress');

  const csv = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download CSV' }).click();
  expect(readFileSync(await (await csv).path(), 'utf8')).toContain('Date,Time,Activity,Area,Level');
  const pdf = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF report' }).click();
  expect(readFileSync(await (await pdf).path()).subarray(0, 5).toString()).toBe('%PDF-');

  await page.getByRole('button', { name: /Mei Xin/ }).click();
  await page.getByRole('tab', { name: 'Sensory settings' }).click();
  await page.getByLabel('High contrast').check();
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByText('Saved. It applies')).toBeVisible();
  await saveScreenshot(page, 'teacher-sensory');

  await page.getByRole('tab', { name: 'Activities' }).click();
  await page.getByRole('checkbox', { name: /First letters/ }).uncheck();
  await page.getByLabel('Level for Fruit basket').selectOption('3');
  await page.getByRole('button', { name: 'Save activities' }).click();
  await expect(page.getByText('Saved. The child sees it')).toBeVisible();

  const tablet = await (await browser.newContext({ hasTouch: true })).newPage();
  await childLogin(tablet, MEI_XIN);
  await expect(tablet.locator('html')).toHaveAttribute('data-contrast', 'high');
  await expect(tablet.locator('.strip-card')).toHaveCount(4);
  await tablet.close();
});

test('UC11 and UC12: an administrator adds a child, changes a role and turns an activity off', async ({ page, browser }) => {
  await staffLogin(page, DEMO_STAFF.admin);
  await page.getByLabel('Name', { exact: true }).fill('Hana');
  await page.getByRole('button', { name: 'Add person' }).click();
  await expect(page.getByText('Added Hana')).toBeVisible();
  await page.getByLabel('Role of Cikgu Lim').selectOption('admin');
  await expect(page.getByText('Cikgu Lim is now administrator')).toBeVisible();
  await page.getByLabel('Role of Cikgu Lim').selectOption('teacher');

  const tablet = await (await browser.newContext({ hasTouch: true })).newPage();
  await tablet.goto('/');
  await expect(tablet.getByRole('button', { name: 'Hana' })).toBeVisible();

  await page.getByRole('tab', { name: 'Activities' }).click();
  await page.getByRole('button', { name: 'Turn off Step by step' }).click();
  await expect(page.getByText('Step by step is turned off')).toBeVisible();
  await childLogin(tablet, AINA);
  await expect(tablet.locator('.strip-card')).toHaveCount(4);
  await page.getByRole('button', { name: 'Turn on Step by step' }).click();
  await expect(page.getByText('Step by step is turned on')).toBeVisible();
});
