import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, type APIRequestContext, type Page } from '@playwright/test';
import type { ReportData } from '@ppdk/shared-contracts';
import { DEMO_CHILDREN, DEMO_STAFF } from '../server-api/src/seed';

export const [AINA, DANISH, MEI_XIN, KAVIN, SOFIA] = DEMO_CHILDREN as [Child, Child, Child, Child, Child];
type Child = (typeof DEMO_CHILDREN)[number];
export { DEMO_STAFF };

export async function childLogin(page: Page, child: Child) {
  await page.goto('/');
  await page.getByRole('button', { name: child.name }).tap();
  for (const icon of child.passcode) await page.getByRole('button', { name: icon, exact: true }).tap();
  await expect(page.locator('.schedule')).toBeVisible();
}

export async function staffLogin(page: Page, staff: { email: string; password: string }) {
  await page.goto('/#staff');
  await page.getByLabel('Email').fill(staff.email);
  await page.getByLabel('Password').fill(staff.password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible();
}

/** Solves an activity with the Help button, one tap at a time. Returns the number of answers. */
export async function playActivity(page: Page, title: string): Promise<number> {
  await page.locator('.strip-card', { hasText: title }).tap();
  let taps = 0;
  const reward = page.locator('.reward-stars');
  while (!(await reward.isVisible())) {
    const tile = page.locator('.tile-hint:not([aria-disabled="true"])').first();
    if (!(await tile.isVisible())) {
      const locked = page.locator('.tile[aria-disabled="true"]').first();
      await locked.waitFor({ state: 'detached' });
      if (await reward.isVisible()) break;
      await page.getByRole('button', { name: 'Help' }).tap();
    }
    await tile.tap();
    taps++;
  }
  return taps;
}

export async function finishReward(page: Page) {
  await page.getByRole('button', { name: 'Done' }).tap();
  await expect(page.locator('.schedule')).toBeVisible();
}

/** What the server has stored, read through the teacher's report. */
export async function storedLogs(request: APIRequestContext, studentId: string) {
  const login = await request.post('/api/v1/auth/staff-login', { data: { email: DEMO_STAFF.teacher.email, password: DEMO_STAFF.teacher.password } });
  const { token } = (await login.json()) as { token: string };
  const response = await request.get(`/api/v1/teacher/students/${studentId}/report`, { headers: { Authorization: `Bearer ${token}` } });
  return ((await response.json()) as ReportData).logs;
}

export const waitForOfflineCopy = (page: Page) => page.waitForFunction(() => navigator.serviceWorker.controller !== null);

/** Set EVIDENCE=1 to update docs/evidence. An ordinary test run leaves it alone. */
export function saveEvidence(name: string, data: unknown) {
  if (!process.env.EVIDENCE) return;
  mkdirSync('docs/evidence', { recursive: true });
  writeFileSync(`docs/evidence/${name}.json`, `${JSON.stringify(data, null, 2)}\n`);
}
export async function saveScreenshot(page: Page, name: string) {
  if (process.env.EVIDENCE) await page.screenshot({ path: `docs/evidence/${name}.png` });
}
