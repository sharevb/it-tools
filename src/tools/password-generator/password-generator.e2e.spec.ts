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

    const lengthInput = page.getByTestId('password-length-input').locator('input');
    await lengthInput.fill('32');
    await lengthInput.press('Enter');
    await expect(password).toHaveValue(/^.{32}$/);
  });

  test('Shows an alert when no password can be generated', async ({ page }) => {
    const password = page.locator('.password-display textarea');

    // Uppercase, lowercase, numbers and symbols, in that order
    for (const index of [0, 1, 2, 3]) {
      await page.locator('.n-switch').nth(index).click();
    }

    await expect(password).toHaveValue('');
    await expect(page.getByText('No password could be generated with the current settings.')).toBeVisible();
  });
});
