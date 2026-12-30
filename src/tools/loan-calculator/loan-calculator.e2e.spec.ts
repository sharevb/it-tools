import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.describe('Tool - Loan calculator', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/loan-calculator');
    await page.getByTestId('start-date').fill('2026-01-15');
  });

  test('Has correct title', async ({ page }) => {
    await expect(page).toHaveTitle('Loan calculator - IT Tools');
  });

  test('Calculates the payment and the schedule', async ({ page }) => {
    await expect(page.getByTestId('summary-payment')).toContainText('1,199.10');
    await expect(page.getByTestId('summary-last-date')).toContainText('2056-01-15');
    await expect(page.getByTestId('schedule')).toContainText('2026-02-15');
    await expect(page.getByTestId('summary-saved')).toHaveCount(0);

    await page.getByTestId('amount').locator('input').fill('100000');
    await page.getByTestId('amount').locator('input').blur();
    await expect(page.getByTestId('summary-payment')).toContainText('599.55');

    await page.getByTestId('reset').click();
    await expect(page.getByTestId('summary-payment')).toContainText('1,199.10');
  });

  test('Finds the duration from the payment', async ({ page }) => {
    await page.getByTestId('unknown').click();
    await page.locator('.c-select-dropdown').getByText('Duration', { exact: true }).click();
    await expect(page.getByTestId('summary-term')).toContainText('221 payments (18 years, 5 months)');

    await page.getByTestId('payment').locator('input').fill('900');
    await page.getByTestId('payment').locator('input').blur();
    await expect(page.getByTestId('error')).toContainText('too low');
  });

  test('Shows what an extra payment saves', async ({ page }) => {
    await page.getByTestId('add-extra-payment').click();
    await expect(page.getByTestId('extra-payment').locator('input').nth(1)).toHaveValue('2027-01-15');
    await expect(page.getByTestId('summary-saved')).toBeVisible();
    // 1000 becomes 1000 * 1.005 ** 348 = 5672 at the end, which is 4 whole payments of 1199.10
    await expect(page.getByTestId('summary-fewer')).toContainText('4');

    await page.getByTestId('extra-payment').locator('input').nth(1).fill('2026-01-15');
    await expect(page.getByTestId('extra-payment')).toContainText('has to come after the start');
  });

  test('Uses jalali dates', async ({ page }) => {
    await page.getByTestId('calendar').click();
    await page.getByText('Jalali (Persian)').last().click();
    await page.getByTestId('start-date').fill('1405/10/09');
    await expect(page.getByTestId('schedule')).toContainText('1405/11/09');
    await expect(page.getByTestId('summary-last-date')).toContainText('1435/10/09');
  });

  test('Downloads the schedule', async ({ page }) => {
    const downloading = page.waitForEvent('download');
    await page.getByTestId('download-csv').click();
    const download = await downloading;
    expect(download.suggestedFilename()).toBe('loan-schedule.csv');

    const lines = (await readFile(await download.path(), 'utf8')).replace('\uFEFF', '').split('\n');
    expect(lines[0]).toBe('#,Date,Payment,Interest,Principal,Extra payment,Balance');
    expect(lines[1]).toBe('1,2026-02-15,1199.1,1000,199.1,0,199800.9');
    expect(lines).toHaveLength(361);
  });
});
