import { type Page, expect, test } from '@playwright/test';

// Page routes don't see the requests of a service worker
test.use({ serviceWorkers: 'block' });

async function openWithRates(page: Page, query: string) {
  const rates: Record<string, object> = { irr: { usd: 4.9200616e-7 }, usd: { irr: 2032494.86875608, mmk: 2099.5 } };
  await page.route('**/v1/currencies/*.json', (route) => {
    const [, day, currency] = route
      .request()
      .url()
      .match(/currency-api@([\w-]+)\/.*?(\w+)\.json/)!;
    const past = day === '2025-06-01' && currency === 'usd' ? { irr: 42002.57430125 } : undefined;
    return route.fulfill({ json: { date: day, [currency]: past ?? rates[currency] ?? {} } });
  });
  await page.goto(`/currency-converter?${query}`);
}

test.describe('Tool - Currency converter', () => {
  test('Shows all digits of very small results', async ({ page }) => {
    await openWithRates(page, 'from=irr&amount=1&to=[{"name":"usd"}]');

    await expect(page.locator('.n-dynamic-input input')).toHaveValue('0.00000049200616');
  });

  test('Currencies are found by their code', async ({ page }) => {
    await openWithRates(page, 'from=irr&amount=1&to=[{"name":"usd"}]');

    const from = page.locator('.c-select').first();
    await from.locator('.c-select-input').click();
    await from.locator('.search-input').fill('usd');
    await expect(from.locator('.c-select-dropdown-option').first()).toHaveText('USD - US Dollar');
    await from.locator('.search-input').press('Enter');

    const to = page.locator('.n-dynamic-input .c-select');
    await to.locator('.c-select-input').click();
    await to.locator('.search-input').fill('mmk');
    await expect(to.locator('.c-select-dropdown-option').first()).toHaveText('MMK - Burmese Kyat');
    await to.locator('.search-input').press('Enter');

    await expect(page.locator('.n-dynamic-input input')).toHaveValue('2099.5');
  });

  test('Converts with the rates of the chosen day', async ({ page }) => {
    await openWithRates(page, 'from=usd&amount=1&to=[{"name":"irr"}]');
    await expect(page.locator('.n-dynamic-input input')).toHaveValue('2032494.86875608');

    const date = page.locator('.n-date-picker input');
    await date.fill('2025-06-01');
    await date.press('Enter');

    await expect(page.locator('.n-dynamic-input input')).toHaveValue('42002.57430125');
    await expect(page.getByText('Converted currencies (2025-06-01)')).toBeVisible();
  });

  test('Reads a single comma in the amount as thousands', async ({ page }) => {
    await openWithRates(page, 'from=irr&amount=1&to=[{"name":"usd"}]');

    const amount = page.locator('.n-input-number input');
    await amount.fill('100,000');
    await amount.blur();

    await expect(amount).toHaveValue('100000');
    await expect(page.locator('.n-dynamic-input input')).toHaveValue('0.049200616');
  });
});
