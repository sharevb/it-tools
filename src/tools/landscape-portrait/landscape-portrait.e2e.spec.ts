import { test, expect } from '@playwright/test';

test.describe('Tool - Landscape portrait', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/landscape-portrait');
  });

  test('Has correct title', async ({ page }) => {
    await expect(page).toHaveTitle('Landscape ↔ Portrait - IT Tools');
  });
});
