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

    await page.getByRole('spinbutton').first().fill('32');
    await expect(password).toHaveValue(/^.{32}$/);
  });
});
