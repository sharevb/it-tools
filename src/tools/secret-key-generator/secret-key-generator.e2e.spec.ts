import { expect, test } from '@playwright/test';

test.describe('Tool - Secret key generator', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/secret-key-generator');
  });

  test('Has correct title', async ({ page }) => {
    await expect(page).toHaveTitle('Secret key generator - IT Tools');
  });

  test('Generates a 256-bit key and keeps it out of the address and the storage', async ({ page }) => {
    const output = page.getByTestId('secret-key');
    await expect(output).toContainText(/[0-9a-f]{64}/);
    const key = (await output.innerText()).match(/[0-9a-f]{64}/)?.[0] ?? '';

    expect(page.url()).not.toContain(key);
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(key);

    await page.getByRole('button', { name: 'Generate new key' }).click();
    await expect(output).not.toContainText(key);
    await expect(output).toContainText(/[0-9a-f]{64}/);
  });
});
