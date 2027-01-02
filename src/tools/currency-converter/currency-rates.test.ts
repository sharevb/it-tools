import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_CURRENCY_API_URL,
  convertWithRates,
  currencyOptions,
  currencyRatesUrl,
  fetchCurrencyRates,
  formatConverted,
  hasDailyRates,
  isDayWithoutRates,
} from './currency-rates';

function ratesServer(days: string[]) {
  return vi.fn<(url: string) => Promise<Response>>(async (url) => {
    const day = url.match(/currency-api@([\w-]+)\//)![1];
    return days.includes(day)
      ? new Response(JSON.stringify({ date: day, eur: { usd: 1.1 } }))
      : new Response('Not found', { status: 404 });
  });
}

describe('currency-rates', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('builds the jsDelivr URL by default', () => {
    expect(currencyRatesUrl(DEFAULT_CURRENCY_API_URL, ' EUR ')).to.equal(
      'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/eur.json',
    );
  });

  it('builds mirror URLs with or without a trailing slash', () => {
    expect(currencyRatesUrl('https://intranet.example/currency-api/', 'usd')).to.equal(
      'https://intranet.example/currency-api/v1/currencies/usd.json',
    );
    expect(currencyRatesUrl('https://intranet.example/currency-api', 'usd')).to.equal(
      'https://intranet.example/currency-api/v1/currencies/usd.json',
    );
  });

  it('fetches the rates of the base currency and converts with them', async () => {
    const fetchFn = vi.fn<(url: string) => Promise<Response>>(
      async () => new Response(JSON.stringify({ date: '2026-10-04', eur: { usd: 1.1, sek: 11.5 } })),
    );

    const { date, rates } = await fetchCurrencyRates({
      baseUrl: 'https://intranet.example/currency-api/',
      currency: 'EUR',
      date: new Date(2025, 5, 1),
      fetchFn,
    });

    expect(fetchFn).toHaveBeenCalledWith('https://intranet.example/currency-api/v1/currencies/eur.json');
    expect(date).to.equal('2026-10-04');
    expect(convertWithRates(rates, 2, 'USD')).to.equal(2.2);
    expect(convertWithRates(rates, 2, 'xyz')).toBeNaN();
  });

  it('fetches the latest rates for today and those of the day for a past day', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 30, 23, 30) });
    const fetchFn = ratesServer(['latest', '2025-06-01']);
    const query = { baseUrl: DEFAULT_CURRENCY_API_URL, currency: 'eur', fetchFn };

    expect((await fetchCurrencyRates({ ...query, date: new Date(2026, 11, 30) })).date).to.equal('latest');
    expect((await fetchCurrencyRates(query)).date).to.equal('latest');
    expect((await fetchCurrencyRates({ ...query, date: new Date(2025, 5, 1) })).date).to.equal('2025-06-01');
    expect(fetchFn).toHaveBeenCalledTimes(3);
  });

  it('uses the last published day before a missing one', async () => {
    const fetchFn = ratesServer(['2025-02-27', '2025-03-02']);
    const query = { baseUrl: DEFAULT_CURRENCY_API_URL, currency: 'eur', fetchFn };

    expect((await fetchCurrencyRates({ ...query, date: new Date(2025, 2, 1) })).date).to.equal('2025-02-27');
    await expect(fetchCurrencyRates({ ...query, date: new Date(2025, 0, 1) })).rejects.toThrow('404');
  });

  it('only offers days with rates', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 30, 12) });

    expect(isDayWithoutRates(new Date(2024, 2, 1))).to.equal(true);
    expect(isDayWithoutRates(new Date(2024, 2, 2))).to.equal(false);
    expect(isDayWithoutRates(new Date(2026, 11, 30, 23))).to.equal(false);
    expect(isDayWithoutRates(new Date(2026, 11, 31))).to.equal(true);
    expect(hasDailyRates(DEFAULT_CURRENCY_API_URL)).to.equal(true);
    expect(hasDailyRates('https://intranet.example/currency-api/')).to.equal(false);
  });

  it('writes the results of extreme rates with all digits', () => {
    expect(formatConverted(convertWithRates({ usd: 4.9200616e-7 }, 1, 'usd'))).to.equal('0.00000049200616');
    expect(formatConverted(convertWithRates({ irr: 2032494.86875608 }, 1000, 'irr'))).to.equal('2032494868.75608');
    expect(formatConverted(2.2)).to.equal('2.2');
  });

  it('labels the currencies with code and name', () => {
    expect(currencyOptions({ usd: 'US Dollar', kas: '' })).to.deep.equal([
      { value: 'usd', label: 'USD - US Dollar' },
      { value: 'kas', label: 'KAS' },
    ]);
  });
});
