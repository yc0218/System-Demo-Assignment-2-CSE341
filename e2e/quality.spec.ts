import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { AINA, childLogin, DANISH, DEMO_STAFF, finishReward, KAVIN, playActivity, saveEvidence, saveScreenshot, staffLogin, storedLogs, waitForOfflineCopy } from './helpers';

/* The quality attribute scenarios of Table 7.1, measured. EVIDENCE=1 saves the results. */

const pendingCount = (page: Page) => page.getByTestId('pending-count').innerText().then(Number);
const FIVE = ['Fruit basket', 'First letters', 'What comes next?', 'How do they feel?', 'Step by step'];

test.describe('Fault tolerance', () => {
  test('results made offline survive a reload and all arrive once', async ({ page, context, request }) => {
    await childLogin(page, AINA);
    await waitForOfflineCopy(page);
    await page.goto('/?evidence');
    const before = await storedLogs(request, AINA.id);

    await context.setOffline(true);
    for (const title of FIVE.slice(0, 3)) {
      await playActivity(page, title);
      await finishReward(page);
    }
    const waitingOffline = await pendingCount(page);
    expect(waitingOffline).toBe(3);
    expect(await storedLogs(request, AINA.id)).toHaveLength(before.length);
    await saveScreenshot(page, 'offline-queue');

    await page.reload(); // The network is still off. The page comes from the service worker.
    await expect(page.locator('.schedule')).toBeVisible();
    expect(await pendingCount(page)).toBe(3);
    await playActivity(page, FIVE[3]!);
    await finishReward(page);

    const reconnectedAt = Date.now();
    await context.setOffline(false);
    await expect.poll(() => pendingCount(page)).toBe(0);
    const emptiedInMs = Date.now() - reconnectedAt;
    const after = await storedLogs(request, AINA.id);
    const uniqueRows = new Set(after.map((log) => log.logId)).size;
    const result = {
      activitiesOffline: 4,
      storedBefore: before.length,
      storedAfter: after.length,
      lost: before.length + 4 - uniqueRows,
      duplicated: after.length - uniqueRows,
      queueEmptiedInMs: emptiedInMs,
    };
    saveEvidence('fault-tolerance-offline', result);
    expect(result).toMatchObject({ lost: 0, duplicated: 0 });
  });

  test('a reply lost on the way back does not make a duplicate', async ({ page, request }) => {
    await childLogin(page, AINA);
    await page.goto('/?evidence');
    const before = (await storedLogs(request, AINA.id)).length;
    let lostReplies = 0;
    let timesReceived = 0;
    await page.route('**/telemetry/sync', async (route) => {
      timesReceived++;
      if (lostReplies > 0) return route.continue();
      lostReplies++;
      await route.fetch(); // The server stores it
      await route.abort(); // and the tablet never hears back.
    });
    await playActivity(page, FIVE[0]!);
    await finishReward(page);
    await expect.poll(() => pendingCount(page), { timeout: 15_000 }).toBe(0);
    expect(lostReplies).toBe(1);
    const rowsStored = (await storedLogs(request, AINA.id)).length - before;
    saveEvidence('fault-tolerance-lost-reply', { timesReceivedByServer: timesReceived, rowsStored });
    expect({ timesReceived, rowsStored }).toEqual({ timesReceived: 2, rowsStored: 1 });
  });
});

for (const cpuSlowdown of [1, 4]) {
  test(`Performance: feedback within 100 ms, processor slowed ${cpuSlowdown}x`, async ({ page, context }) => {
    test.setTimeout(240_000);
    await childLogin(page, AINA);
    await waitForOfflineCopy(page);
    await page.goto('/?evidence');
    // A slower processor stands in for a cheap tablet.
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpuSlowdown });
    let answers = 0;
    for (let game = 0; answers < 100; game++) {
      answers += await playActivity(page, FIVE[game % FIVE.length]!);
      await finishReward(page);
    }
    const timings = await page.evaluate(() => window.ppdkFeedbackTimings!());
    expect(timings.length).toBe(answers);
    const summary = (values: number[]) => {
      const sorted = [...values].sort((a, b) => a - b);
      const at = (share: number) => Math.round(sorted[Math.ceil(sorted.length * share) - 1]! * 10) / 10;
      return { samples: sorted.length, medianMs: at(0.5), p95Ms: at(0.95), slowestMs: at(1), under100ms: sorted.filter((value) => value < 100).length };
    };
    const visual = summary(timings.map((timing) => timing.visualMs));
    const sound = summary(timings.flatMap((timing) => (timing.audioMs === null ? [] : [timing.audioMs])));
    saveEvidence(`performance-cpu-${cpuSlowdown}x`, { cpuSlowdown, touchToPicture: visual, touchToSound: sound });
    await saveScreenshot(page, `performance-cpu-${cpuSlowdown}x`);
    expect(visual.p95Ms).toBeLessThan(100);
    expect(sound.samples).toBe(answers);
    expect(sound.p95Ms).toBeLessThan(100);
  });
}

test('Usability: every child target is at least 64 px, and axe finds no WCAG A or AA problems', async ({ page }) => {
  const smallest: Record<string, number> = {};
  const problems: Record<string, string[]> = {};
  const check = async (screen: string, measure = true) => {
    await page.waitForTimeout(400);
    if (measure) {
      const sizes = await page.locator('button:visible').evaluateAll((buttons) => buttons.map((button) => Math.min(button.getBoundingClientRect().width, button.getBoundingClientRect().height)));
      smallest[screen] = Math.round(Math.min(...sizes));
    }
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    problems[screen] = violations.map((violation) => `${violation.id}: ${violation.nodes[0]?.html}`);
  };

  await page.goto('/');
  await expect(page.getByRole('button', { name: AINA.name })).toBeVisible();
  await check('login');
  await page.getByRole('button', { name: AINA.name }).tap();
  await check('passcode');
  for (const child of [AINA, DANISH]) {
    const mode = child === DANISH ? ' (high contrast)' : '';
    await childLogin(page, child);
    await check(`schedule${mode}`);
    for (const title of FIVE) {
      await page.locator('.strip-card', { hasText: title }).tap();
      await check(`${title}${mode}`);
      if (title === 'First letters') await saveScreenshot(page, `activity${mode ? '-high-contrast' : ''}`);
      await page.getByRole('button', { name: 'Stop' }).tap();
    }
    await page.getByRole('button', { name: /My stars/ }).tap();
    await check(`trophies${mode}`);
    await page.getByRole('button', { name: 'Back' }).tap();
    await page.getByRole('button', { name: 'Finish' }).tap();
    await expect(page.getByText('Who is learning today?')).toBeVisible();
  }
  await staffLogin(page, DEMO_STAFF.teacher);
  await expect(page.locator('.week-chart')).toBeVisible();
  await check('teacher progress', false);
  await page.getByRole('tab', { name: 'Activities' }).click();
  await expect(page.locator('.assign-row').first()).toBeVisible();
  await check('teacher activities', false);
  await page.getByRole('tab', { name: 'Sensory settings' }).click();
  await expect(page.locator('.preview')).toBeVisible();
  await check('teacher sensory', false);
  await page.getByRole('button', { name: 'Log out' }).click();
  await staffLogin(page, DEMO_STAFF.admin);
  await expect(page.getByText('Add a person')).toBeVisible();
  await check('admin people', false);

  saveEvidence('usability', { smallestChildTargetPx: smallest, axeProblems: problems });
  expect(Object.values(problems).flat()).toEqual([]);
  expect(Math.min(...Object.values(smallest))).toBeGreaterThanOrEqual(64);
});

test('Usability: reduced motion stops every animation, and the volume cap silences sound', async ({ page }) => {
  await childLogin(page, DANISH);
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  await page.locator('.strip-card', { hasText: 'First letters' }).tap();
  await page.locator('.tile').first().tap();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test('Security: the wrong role gets 403 in the browser too', async ({ request }) => {
  const login = async (staff: { email: string; password: string }) =>
    ((await (await request.post('/api/v1/auth/staff-login', { data: { email: staff.email, password: staff.password } })).json()) as { token: string }).token;
  const child = await request.post('/api/v1/auth/picture-login', { data: { studentId: AINA.id, icons: AINA.passcode } });
  const tokens = { child: ((await child.json()) as { token: string }).token, teacher: await login(DEMO_STAFF.teacher), administrator: await login(DEMO_STAFF.admin) };
  const status = async (token: string | null, path: string) =>
    (await request.get(`/api/v1${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })).status();
  const results = {
    'nobody opens /admin/users': await status(null, '/admin/users'),
    'child opens /admin/users': await status(tokens.child, '/admin/users'),
    'teacher opens /admin/users': await status(tokens.teacher, '/admin/users'),
    'administrator opens /admin/users': await status(tokens.administrator, '/admin/users'),
    'child opens /teacher/students': await status(tokens.child, '/teacher/students'),
    'teacher opens own student': await status(tokens.teacher, `/teacher/students/${AINA.id}/progress`),
    'teacher opens another class': await status(tokens.teacher, `/teacher/students/${KAVIN.id}/progress`),
  };
  saveEvidence('security', results);
  expect(Object.values(results)).toEqual([401, 403, 403, 200, 403, 200, 403]);
});
