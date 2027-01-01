import type { NDateLocale, NLocale } from 'naive-ui';

type Loader = () => Promise<[{ default: NLocale }, { default: NDateLocale }]>;

const load = (common: Promise<{ default: NLocale }>, date: Promise<{ default: NDateLocale }>) =>
  Promise.all([common, date]);

/** The languages of the app that naive-ui also has: the others (Greek, Irish, Hindi) keep its texts in English. */
const loaders: Record<string, Loader> = {
  ar: () => load(import('naive-ui/es/locales/common/arDZ'), import('naive-ui/es/locales/date/arDZ')),
  da: () => load(import('naive-ui/es/locales/common/daDK'), import('naive-ui/es/locales/date/daDK')),
  de: () => load(import('naive-ui/es/locales/common/deDE'), import('naive-ui/es/locales/date/deDE')),
  es: () => load(import('naive-ui/es/locales/common/esAR'), import('naive-ui/es/locales/date/esAR')),
  fa: () => load(import('naive-ui/es/locales/common/faIR'), import('naive-ui/es/locales/date/faIR')),
  fr: () => load(import('naive-ui/es/locales/common/frFR'), import('naive-ui/es/locales/date/frFR')),
  id: () => load(import('naive-ui/es/locales/common/idID'), import('naive-ui/es/locales/date/idID')),
  it: () => load(import('naive-ui/es/locales/common/itIT'), import('naive-ui/es/locales/date/itIT')),
  ko: () => load(import('naive-ui/es/locales/common/koKR'), import('naive-ui/es/locales/date/koKR')),
  nl: () => load(import('naive-ui/es/locales/common/nlNL'), import('naive-ui/es/locales/date/nlNL')),
  no: () => load(import('naive-ui/es/locales/common/nbNO'), import('naive-ui/es/locales/date/nbNO')),
  pl: () => load(import('naive-ui/es/locales/common/plPL'), import('naive-ui/es/locales/date/plPL')),
  pt: () => load(import('naive-ui/es/locales/common/ptBR'), import('naive-ui/es/locales/date/ptBR')),
  ru: () => load(import('naive-ui/es/locales/common/ruRU'), import('naive-ui/es/locales/date/ruRU')),
  tr: () => load(import('naive-ui/es/locales/common/trTR'), import('naive-ui/es/locales/date/trTR')),
  uk: () => load(import('naive-ui/es/locales/common/ukUA'), import('naive-ui/es/locales/date/ukUA')),
  vi: () => load(import('naive-ui/es/locales/common/viVN'), import('naive-ui/es/locales/date/viVN')),
  zh: () => load(import('naive-ui/es/locales/common/zhCN'), import('naive-ui/es/locales/date/zhCN')),
  'zh-TW': () => load(import('naive-ui/es/locales/common/zhTW'), import('naive-ui/es/locales/date/zhTW')),
};

export async function loadNaiveLocale(locale: string) {
  const [common, date] = (await loaders[locale]?.()) ?? [];
  return { common: common?.default ?? null, date: date?.default ?? null };
}
