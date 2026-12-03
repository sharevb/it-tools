import { expect, test } from '@playwright/test';

test.describe('Tool - Password generator', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/password-generator');
  });

  test('Has correct title', async ({ page }) => {
    await expect(page).toHaveTitle('Password generator - IT Tools');
  });

  test('Generates a password with the requested length', async ({ page }) => {
    const password = page.locator('.password-display textarea');

    await expect(password).toHaveValue(/^.{20}$/);

    const lengthInput = page.getByPlaceholder('Please Input').first();
    await lengthInput.fill('32');
    await lengthInput.press('Enter');
    await expect(password).toHaveValue(/^.{32}$/);
  });
});
