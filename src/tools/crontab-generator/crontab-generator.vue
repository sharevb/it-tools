<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import cronstrue from 'cronstrue/i18n';
import * as ctz from 'countries-and-timezones';
import getTimezoneOffset from 'get-timezone-offset';
import {
  type CronType,
  getLastExecutionTimes,
  isCronValid,
  normalizeCronExpression,
} from './crontab-generator.service';
import { useStyleStore } from '@/stores/style.store';
import { useQueryParam, useQueryParamOrStorage } from '@/composable/queryParams';

const { t, locale } = useI18n();

// The names of the languages which differ in cronstrue; it has no Greek, Irish and Hindi
const cronstrueLocales: Record<string, string> = {
  no: 'nb',
  pt: 'pt_BR',
  zh: 'zh_CN',
  'zh-TW': 'zh_TW',
  el: 'en',
  ga: 'en',
  hi: 'en',
};
const cronstrueLocale = computed(() => cronstrueLocales[locale.value] ?? locale.value);

const styleStore = useStyleStore();

const cron = useQueryParam({ tool: 'crontab-gen', name: 'expr', defaultValue: '40 * * * *' });
const cronstrueConfig = reactive({
  verbose: true,
  dayOfWeekStartIndexZero: true,
  use24HourTimeFormat: true,
  throwExceptionOnParseError: true,
  monthStartIndexZero: false,
  tzOffset: new Date().getTimezoneOffset() / 60,
  locale: cronstrueLocale,
});

// getTimezoneOffset(tz.name, now) / 60
const browserTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const allTimezones = Object.values(ctz.getAllTimezones()).map((tz) => {
  const timezoneUTCDSTOffset =
    tz.utcOffset === tz.dstOffset ? tz.utcOffsetStr : `${tz.utcOffsetStr}/${tz.dstOffsetStr}`;
  return {
    value: tz.name,
    label: `${tz.name === browserTimezone ? `${t('ui.browser-timezone')} - ` : ''}${tz.name} (${timezoneUTCDSTOffset})`,
  };
});
const currentTimezone = useQueryParamOrStorage({
  name: 'tz',
  storageName: 'crongen:tz',
  defaultValue: browserTimezone,
});
watchEffect(() => {
  cronstrueConfig.tzOffset = -getTimezoneOffset(currentTimezone.value, new Date()) / 60;
});

const commonHelpers = [
  {
    symbol: '*',
    meaning: t('tools.crontab-generator.texts.meaning-any-value'),
    example: '* * * * *',
    equivalent: t('tools.crontab-generator.texts.equivalent-every-minute'),
  },
  {
    symbol: '-',
    meaning: t('tools.crontab-generator.texts.meaning-range-of-values'),
    example: '1-10 * * * *',
    equivalent: t('tools.crontab-generator.texts.equivalent-minutes-1-through-10'),
  },
  {
    symbol: ',',
    meaning: t('tools.crontab-generator.texts.meaning-list-of-values'),
    example: '1,10 * * * *',
    equivalent: t('tools.crontab-generator.texts.equivalent-at-minutes-1-and-10'),
  },
  {
    symbol: '/',
    meaning: t('tools.crontab-generator.texts.meaning-step-values'),
    example: '*/10 * * * *',
    equivalent: t('tools.crontab-generator.texts.equivalent-every-10-minutes'),
  },
];

const standardHelpers = [
  ...commonHelpers,
  {
    symbol: '@yearly',
    meaning: t('tools.crontab-generator.texts.meaning-once-every-year-at-midnight-of-1-january'),
    example: '@yearly',
    equivalent: '0 0 1 1 *',
  },
  {
    symbol: '@annually',
    meaning: t('tools.crontab-generator.texts.meaning-same-as', { name: '@yearly' }),
    example: '@annually',
    equivalent: '0 0 1 1 *',
  },
  {
    symbol: '@monthly',
    meaning: t('tools.crontab-generator.texts.meaning-once-a-month-at-midnight-on-the-first-day'),
    example: '@monthly',
    equivalent: '0 0 1 * *',
  },
  {
    symbol: '@weekly',
    meaning: t('tools.crontab-generator.texts.meaning-once-a-week-at-midnight-on-sunday-morning'),
    example: '@weekly',
    equivalent: '0 0 * * 0',
  },
  {
    symbol: '@daily',
    meaning: t('tools.crontab-generator.texts.meaning-once-a-day-at-midnight'),
    example: '@daily',
    equivalent: '0 0 * * *',
  },
  {
    symbol: '@midnight',
    meaning: t('tools.crontab-generator.texts.meaning-same-as', { name: '@daily' }),
    example: '@midnight',
    equivalent: '0 0 * * *',
  },
  {
    symbol: '@hourly',
    meaning: t('tools.crontab-generator.texts.meaning-once-an-hour-at-the-beginning-of-the-hour'),
    example: '@hourly',
    equivalent: '0 * * * *',
  },
  {
    symbol: '@reboot',
    meaning: t('tools.crontab-generator.texts.meaning-run-at-startup'),
    example: '@reboot',
    equivalent: '',
  },
];

const awsHelpers = [
  ...commonHelpers,
  {
    symbol: '?',
    meaning: t('tools.crontab-generator.texts.meaning-one-or-another-in-the-day-of-month-field-you-7'),
    example: '9 * 7,9,11 5 ? 2021',
    equivalent: t('tools.crontab-generator.texts.equivalent-at-9-minutes-past-the-hour-every-hour-on-day-7'),
  },
  {
    symbol: 'L',
    meaning: t('tools.crontab-generator.texts.meaning-the-l-wildcard-in-the-day-of-month-or-day-of'),
    example: '9 * L 5 ? 2019,2020',
    equivalent: t('tools.crontab-generator.texts.equivalent-at-9-minutes-past-the-hour-every-hour-on-the'),
  },
  {
    symbol: 'W',
    meaning: t('tools.crontab-generator.texts.meaning-the-w-wildcard-in-the-day-of-month-field-a-in'),
    example: '19 4 3W 9 ? 2019,2020',
    equivalent: t('tools.crontab-generator.texts.equivalent-at-04-19-am-on-the-weekday-nearest-day-3-of-in'),
  },
  {
    symbol: '#',
    meaning: t('tools.crontab-generator.texts.meaning-the-wildcard-in-the-day-of-week-field-the-of-3'),
    example: '9 8-20 ? 12 3#5 2019,2020',
    equivalent: t('tools.crontab-generator.texts.equivalent-at-9-minutes-past-the-hour-between-08-00-am-08'),
  },
];

const defaultAWSCronExpression = '0 0 ? * 1 *';
const defaultStandardCronExpression = '40 * * * *';
const cronType = ref<CronType>('standard');
watch(cronType, (newCronType) => {
  if (newCronType === 'aws') {
    if (!cron.value || cron.value === defaultStandardCronExpression) {
      cron.value = defaultAWSCronExpression;
    }
  } else if (newCronType === 'standard') {
    if (!cron.value || cron.value === defaultAWSCronExpression) {
      cron.value = defaultStandardCronExpression;
    }
  }
});

const getHelpers = computed(() => {
  if (cronType.value === 'aws') {
    return awsHelpers;
  }
  return standardHelpers;
});

const cronString = computed(() => {
  if (isCronValid(cron.value)) {
    try {
      return cronstrue.toString(normalizeCronExpression(cron.value), cronstrueConfig);
    } catch (e: any) {
      return e.toString();
    }
  }
  return ' ';
});

const cronValidationRules = [
  {
    validator: (value: string) => isCronValid(value, cronType.value),
    message: t('tools.crontab-generator.texts.message-this-cron-is-invalid'),
  },
];

const executionTimesString = computed(() => {
  if (isCronValid(cron.value)) {
    try {
      const lastExecutionTimes = getLastExecutionTimes(cron.value, currentTimezone.value);
      if (lastExecutionTimes.length === 0) {
        return ' ';
      }
      const executionTimesString = lastExecutionTimes.join('\n');
      return `${t('tools.crontab-generator.texts.text-next-execution-times')}\n${executionTimesString}`;
    } catch (e: any) {
      return e.toString();
    }
  }
  return ' ';
});
</script>

<template>
  <c-card>
    <div mx-auto max-w-sm>
      <c-input-text
        v-model:value="cron"
        size="large"
        :placeholder="t('tools.crontab-generator.texts.placeholder-')"
        :validation-rules="cronValidationRules"
        mb-3
      />
    </div>

    <n-radio-group v-model:value="cronType" name="radiogroup" mb-2 flex justify-center>
      <n-space>
        <n-radio value="standard" :label="t('tools.crontab-generator.texts.label-unix-standard')" />
        <n-radio value="aws" :label="t('tools.crontab-generator.texts.label-aws')" />
      </n-space>
    </n-radio-group>

    <div class="cron-string">
      {{ cronString }}
    </div>

    <div class="cron-execution-string">
      {{ executionTimesString }}
    </div>

    <n-divider />

    <div flex justify-center>
      <n-form :show-feedback="false" label-width="170" label-placement="left">
        <n-form-item :label="t('tools.crontab-generator.texts.label-verbose')">
          <n-switch v-model:value="cronstrueConfig.verbose" />
        </n-form-item>
        <n-form-item :label="t('tools.crontab-generator.texts.label-use-24-hour-time-format')">
          <n-switch v-model:value="cronstrueConfig.use24HourTimeFormat" />
        </n-form-item>
        <n-form-item :label="t('tools.crontab-generator.texts.label-days-start-at-0')">
          <n-switch v-model:value="cronstrueConfig.dayOfWeekStartIndexZero" />
        </n-form-item>
        <n-form-item :label="t('tools.crontab-generator.texts.label-months-start-at-0')">
          <n-switch v-model:value="cronstrueConfig.monthStartIndexZero" />
        </n-form-item>
        <c-select
          v-model:value="currentTimezone"
          searchable
          :label="t('tools.crontab-generator.texts.label-timezone')"
          :options="allTimezones"
        />
      </n-form>
    </div>
  </c-card>
  <c-card>
    <pre v-if="cronType === 'standard'">
      -- Standard CRON Syntax --
┌──────────── [optional] seconds (0 - 59)
| ┌────────── minute (0 - 59)
| | ┌──────── hour (0 - 23)
| | | ┌────── day of month (1 - 31)
| | | | ┌──── month (1 - 12) OR jan,feb,mar,apr ...
| | | | | ┌── day of week (0 - 6, sunday=0) OR sun,mon ...
| | | | | |
* * * * * * command</pre
    >

    <pre v-if="cronType === 'aws'">
      -- AWS CRON Syntax --
┌──────────── minute (0 - 59)
| ┌────────── hour (0 - 23)
| | ┌──────── day of month (1 - 31) OR ? OR L OR W
| | | ┌────── month (1 - 12) OR jan,feb,mar,apr ...
| | | | ┌──── day of week (0 - 6, sunday=0) OR sun,mon OR L ...
| | | | | ┌── year
| | | | | |
* * * * * *</pre
    >

    <div v-if="styleStore.isSmallScreen">
      <c-card v-for="{ symbol, meaning, example, equivalent } in getHelpers" :key="symbol" mb-3 important:border-none>
        <div>
          {{ t('tools.crontab-generator.texts.tag-symbol') }}<strong>{{ symbol }}</strong>
        </div>
        <div>
          {{ t('tools.crontab-generator.texts.tag-meaning') }}<strong>{{ meaning }}</strong>
        </div>
        <div>
          {{ t('tools.crontab-generator.texts.tag-example')
          }}<strong
            ><code>{{ example }}</code></strong
          >
        </div>
        <div>
          {{ t('tools.crontab-generator.texts.tag-equivalent') }}<strong>{{ equivalent }}</strong>
        </div>
      </c-card>
    </div>

    <c-table v-else :data="getHelpers" />
  </c-card>
</template>

<style lang="less" scoped>
::v-deep(input) {
  font-size: 30px;
  font-family: monospace;
  padding: 5px;
  text-align: center;
}

.cron-string {
  text-align: center;
  font-size: 22px;
  opacity: 0.8;
  margin: 5px 0 15px;
}

pre {
  overflow: auto;
  padding: 10px 0;
}

.cron-execution-string {
  text-align: center;
  font-size: 14px;
  opacity: 0.8;
  margin: 5px 0 15px;
  white-space: pre-wrap;
}
</style>
