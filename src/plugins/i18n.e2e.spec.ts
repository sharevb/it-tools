import { expect, test } from '@playwright/test';

test.describe('Languages', () => {
  test('Texts that are read only once are translated too', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('locale', 'de'));
    await page.goto('/http-status-codes');

    await expect(page).toHaveTitle('HTTP-Statuscodes - IT Tools');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('HTTP-Statuscodes');
    await expect(page.getByText('1xx Informationsantwort')).toBeVisible();
  });

  test('The cron schedule is described in the language of the app', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('locale', 'de'));
    await page.goto('/crontab-generator');

    await expect(page.locator('.cron-string')).toContainText('Bei Minute 40, jede Stunde');
  });
});
