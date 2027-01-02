<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { code, countries, country } from 'currency-codes-ts';
import {
  DEFAULT_CURRENCY_API_URL,
  convertWithRates,
  currencyOptions,
  fetchCurrencyRates,
  formatConverted,
  hasDailyRates,
  isDayWithoutRates,
} from './currency-rates';
import moneysData from './moneys.json';
import { useQueryParam, useQueryParamOrStorage } from '@/composable/queryParams';
import { getToolsSettingString, toolsSettings } from '@/tools-settings';

const { t } = useI18n();

const allCurrencies = currencyOptions(moneysData);
const otherCurrencies = useQueryParamOrStorage<{ name: string }[]>({
  name: 'to',
  storageName: 'currency-conv:others',
  defaultValue: [{ name: 'usd' }],
});
const currentCurrency = useQueryParamOrStorage<string>({
  name: 'from',
  storageName: 'currency-conv:cur',
  defaultValue: 'eur',
});
const amount = useQueryParam({ tool: 'currency-conv', name: 'amount', defaultValue: 1 });
const currentDatetime = ref<number | null>(Date.now());

// An intranet mirror of the currency-api files, configured in tools-settings.json
const currencyApiUrl = getToolsSettingString(toolsSettings, 'currency-converter', 'url') || DEFAULT_CURRENCY_API_URL;

// One fetch covers all targets
const isLoadingRates = ref(false);
const fetchedRates = computedAsync(
  () =>
    fetchCurrencyRates({
      baseUrl: currencyApiUrl,
      currency: currentCurrency.value,
      date: currentDatetime.value ?? undefined,
    }).catch(() => undefined),
  undefined,
  { evaluating: isLoadingRates },
);
// No results rather than those of another currency or day while loading
const currencyRates = computed(() => (isLoadingRates.value ? undefined : fetchedRates.value));

function convertTo(currency: string) {
  return currencyRates.value
    ? formatConverted(convertWithRates(currencyRates.value.rates, amount.value, currency))
    : '';
}

const convertedTitle = computed(() => {
  const title = t('tools.currency-converter.texts.title-converted-currencies');
  return currencyRates.value ? `${title} (${currencyRates.value.date})` : title;
});

const countryToCurrenciesInput = ref('France');
const allCountries = countries();
const countryToCurrenciesOutput = computed(() => country(countryToCurrenciesInput.value));

const currencyToCountriesInput = ref('eur');
const currencyToCountriesOutput = computed(() => code(currencyToCountriesInput.value));
</script>

<template>
  <div>
    <c-card :title="t('tools.currency-converter.texts.title-currency-converter')" mb-2>
      <c-select
        v-model:value="currentCurrency"
        :label="t('tools.currency-converter.texts.label-from')"
        label-position="left"
        searchable
        :options="allCurrencies"
        mb-2
      />
      <n-form-item :label="t('tools.currency-converter.texts.label-amount')" label-placement="left" mb-2>
        <n-input-number-i18n v-model:value="amount" :min="0" />
      </n-form-item>

      <n-form-item
        v-if="hasDailyRates(currencyApiUrl)"
        :label="t('tools.currency-converter.texts.label-for-date')"
        label-placement="left"
        mb-2
      >
        <n-date-picker v-model:value="currentDatetime" type="date" :is-date-disabled="isDayWithoutRates" />
      </n-form-item>

      <c-card :title="convertedTitle">
        <n-dynamic-input v-model:value="otherCurrencies" show-sort-button :on-create="() => ({ name: 'eur' })">
          <template #default="{ value }">
            <div max-w-350px w-full flex flex-wrap items-center gap-1>
              <c-select
                v-model:value="value.name"
                searchable
                :placeholder="t('tools.currency-converter.texts.placeholder-please-select-a-currency')"
                :options="allCurrencies"
                w-full
              />
              <input-copyable readonly :value="convertTo(value.name)" />
            </div>
          </template>
        </n-dynamic-input>
      </c-card>
    </c-card>

    <c-card :title="t('tools.currency-converter.texts.title-country-to-currencies')" mb-2>
      <c-select
        v-model:value="countryToCurrenciesInput"
        :label="t('tools.currency-converter.texts.label-country')"
        label-position="left"
        searchable
        :options="allCountries"
      />

      <n-divider />

      <ul>
        <li v-for="(currency, ix) in countryToCurrenciesOutput" :key="ix">
          {{ currency.currency }} [{{ currency.code }}/{{ currency.number }} -
          {{
            $t('tools.currency-converter.texts.tag-digits-also-in', {
              digits: currency.digits,
              countries: currency.countries?.join(', '),
            })
          }}
        </li>
      </ul>
    </c-card>

    <c-card :title="t('tools.currency-converter.texts.title-currencies-to-countries')" mb-2>
      <c-select
        v-model:value="currencyToCountriesInput"
        :label="t('tools.currency-converter.texts.label-currency')"
        label-position="left"
        searchable
        :options="allCurrencies"
      />

      <n-divider />

      <n-p v-if="currencyToCountriesOutput">
        {{ currencyToCountriesOutput.currency }} [{{ currencyToCountriesOutput.code }}/{{
          currencyToCountriesOutput.number
        }}
        - {{ $t('tools.currency-converter.texts.tag-digits', { digits: currencyToCountriesOutput.digits }) }}
      </n-p>

      <ul v-if="currencyToCountriesOutput">
        <li v-for="(countryName, ix) in currencyToCountriesOutput.countries" :key="ix">
          {{ countryName }}
        </li>
      </ul>
    </c-card>
  </div>
</template>
