import { expect, test } from '@playwright/test';

test.describe('Tool - Unicode number converter', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/unicode-number-converter');
  });

  test('Has correct title', async ({ page }) => {
    await expect(page).toHaveTitle('Unicode number converter - IT Tools');
  });

  test('Converts numbers and keeps the text', async ({ page }) => {
    await page.getByTestId('input').fill('سفارش ۱۲۳ و ٤٥٦ 三百二十五');
    await expect(page.getByTestId('area-content')).toHaveText('سفارش 123 و 456 325');

    await page.getByTestId('chinese').click();
    await expect(page.getByTestId('area-content')).toHaveText('سفارش 123 و 456 三百二十五');
  });
});
