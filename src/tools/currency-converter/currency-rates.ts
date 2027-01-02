import { format, isToday, subDays } from 'date-fns';
import { toPlainNumber } from '@/ui/n-input-number-i18n/n-input-number-i18n.utils';

// Exchange rates from https://github.com/fawazahmed0/exchange-api, read the way currency-exchanger-js did, but from a
// configurable base URL so an intranet mirror of the package's file layout can be used instead of jsDelivr.

/**
 * Root of the @fawazahmed0/currency-api package, which serves `v1/currencies/<code>.json`.
 * It has one version per day, so `{date}` is a day like 2026-12-30 or `latest`.
 */
export const DEFAULT_CURRENCY_API_URL = 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@{date}/';

/** Day of the oldest published rates */
export const FIRST_RATES_DAY = '2024-03-02';

/** Published days are missing now and then: the rates of the last published day before are used, up to this many days */
const MAX_MISSING_DAYS = 7;

export interface CurrencyRates {
  /** Day of the rates, as told by the source */
  date: string;
  /** Rates of one unit of the base currency in every other currency, keyed by lowercase currency code */
  rates: Record<string, number>;
}

/** A mirror without `{date}` in its URL only has one version of the rates */
export function hasDailyRates(baseUrl: string) {
  return baseUrl.includes('{date}');
}

export function currencyRatesUrl(baseUrl: string, currency: string, day = 'latest') {
  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return `${base.replaceAll('{date}', day)}v1/currencies/${currency.trim().toLowerCase()}.json`;
}

/** The latest rates for today, else the rates of the given day */
export async function fetchCurrencyRates({
  baseUrl,
  currency,
  date = new Date(),
  fetchFn = fetch,
}: {
  baseUrl: string;
  currency: string;
  date?: Date | number;
  fetchFn?: (url: string) => Promise<Response>;
}): Promise<CurrencyRates> {
  const isPastDay = hasDailyRates(baseUrl) && !isToday(date);

  let response = await fetchFn(currencyRatesUrl(baseUrl, currency, isPastDay ? toDay(date) : 'latest'));
  for (let missing = 1; isPastDay && response.status === 404 && missing <= MAX_MISSING_DAYS; missing++) {
    response = await fetchFn(currencyRatesUrl(baseUrl, currency, toDay(subDays(date, missing))));
  }
  if (!response.ok) {
    throw new Error(`No currency rates: ${response.status}`);
  }

  const data = await response.json();
  return { date: data.date, rates: data[currency.trim().toLowerCase()] };
}

/** Whether there are no rates for this day: before the first ones or in the future */
export function isDayWithoutRates(date: Date | number) {
  return toDay(date) < FIRST_RATES_DAY || toDay(date) > toDay(new Date());
}

function toDay(date: Date | number) {
  return format(date, 'yyyy-MM-dd');
}

/** `amount` of the base currency converted with `rates` (NaN when the target currency is unknown, like before) */
export function convertWithRates(rates: Record<string, number>, amount: number, toCurrency: string) {
  return amount * rates[toCurrency.trim().toLowerCase()];
}

/** All digits, also for tiny results such as 1 IRR in USD, without the rounding noise of the multiplication */
export function formatConverted(value: number) {
  return toPlainNumber(Number(value.toPrecision(15)));
}

/** Options that show, and can be searched by, the currency code and the name */
export function currencyOptions(names: Record<string, string>) {
  return Object.entries(names).map(([currency, name]) => ({
    value: currency,
    label: name ? `${currency.toUpperCase()} - ${name}` : currency.toUpperCase(),
  }));
}
