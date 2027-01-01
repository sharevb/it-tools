import { expect, test } from '@playwright/test';

test.describe('Languages written from right to left', () => {
  test('Arabic uses the Vazirmatn font of the app', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('locale', 'ar'));
    const font = page.waitForRequest(/vazirmatn-arabic.*\.woff2/);
    await page.goto('/crontab-generator');

    expect(new URL((await font).url()).origin).toBe(new URL(page.url()).origin);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    // WebKit leaves out the quotes around the name
    await expect(page.locator('body')).toHaveCSS('font-family', /^"?Vazirmatn Variable"?,/);
  });

  test('English does not download the font', async ({ page }) => {
    const fonts: string[] = [];
    page.on('request', (request) => /vazirmatn/.test(request.url()) && fonts.push(request.url()));
    await page.goto('/http-status-codes');

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('body')).not.toHaveCSS('font-family', /Vazirmatn/);
    expect(fonts).toEqual([]);
  });
});
