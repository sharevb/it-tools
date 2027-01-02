import { expect, test } from '@playwright/test';

test.describe('Tool - ML-DSA keys and signatures', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/ml-dsa-keys-signatures');
  });

  test('Has correct title', async ({ page }) => {
    await expect(page).toHaveTitle('ML-DSA keys and signatures - IT Tools');
  });

  test('Signs a message, notices a change, and stores no key', async ({ page }) => {
    const privateKey = await page.getByTestId('private-key').inputValue();
    expect(privateKey).toContain('BEGIN PRIVATE KEY');

    await page.getByTestId('message').fill('Hello');
    await page.getByRole('button', { name: 'Sign', exact: true }).click();
    await expect(page.getByTestId('verification')).toContainText('The signature is valid');

    await page.getByTestId('message').fill('Hello!');
    await expect(page.getByTestId('verification')).toContainText('The signature is not valid');

    const secret = privateKey.split('\n')[1];
    expect(page.url()).not.toContain(secret);
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(secret);
  });
});
