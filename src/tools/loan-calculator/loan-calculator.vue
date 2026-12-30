<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { Base64 } from 'js-base64';
import { type CalendarName, addMonths, calendars, formatDay, parseDay } from './loan-calculator.dates';
import {
  type DayCount,
  type Loan,
  type LoanType,
  MAX_PAYMENTS,
  type PaymentsPerYear,
  getEffectiveRate,
  getSchedule,
  groupByYear,
  solveAmount,
  solveNumberOfPayments,
  solveRate,
  toCsv,
} from './loan-calculator.service';
import { useDownloadFileFromBase64 } from '@/composable/downloadBase64';
import { useITStorage } from '@/composable/queryParams';

type Unknown = 'payment' | 'amount' | 'term' | 'rate';

const { t, locale } = useI18n();
const text = (key: string, values: Record<string, unknown> = {}) => t(`tools.loan-calculator.texts.${key}`, values);

// A new object each time, because the form changes the one it gets
const createDefaults = () => ({
  type: 'annuity' as LoanType,
  unknown: 'payment' as Unknown,
  amount: 200_000 as number | null,
  rate: 6 as number | null,
  term: 30 as number | null,
  termUnit: 'years' as 'years' | 'months',
  payment: 1500 as number | null,
  paymentsPerYear: 12 as PaymentsPerYear,
  startDate: '',
  firstPaymentDate: '',
  calendar: 'gregorian' as CalendarName,
  endOfMonth: false,
  interestOnlyPayments: 0 as number | null,
  dayCount: '30E/360 ISDA' as DayCount,
  currency: '',
  upfrontFee: 0 as number | null,
  paymentFee: 0 as number | null,
  extraPayments: [] as {
    amount: number | null;
    date: string;
    paymentsPerYear: PaymentsPerYear | 0;
    count: number | null;
  }[],
  extraPaymentEffect: 'shorter-term' as 'shorter-term' | 'lower-payment',
});

const form = useITStorage('loan-calculator:loan', createDefaults(), undefined, { mergeDefaults: true });
const view = useITStorage<'payments' | 'years'>('loan-calculator:view', 'payments');

const now = new Date();
const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / (24 * 60 * 60 * 1000);
const todayText = computed(() => formatDay(today, form.value.calendar));

const dateRules = [
  {
    message: text('message-invalid-date'),
    validator: (value: string) => value === '' || parseDay(value) !== undefined,
  },
];
const startDay = computed(() => (form.value.startDate === '' ? today : parseDay(form.value.startDate)));
// Declared here, because a template would pass the value instead of the ref
const extraDateDependencies = [startDay];
const extraDateRules = [
  { message: text('message-invalid-date'), validator: (value: string) => parseDay(value) !== undefined },
  {
    message: text('message-extra-before-start'),
    validator: (value: string) =>
      (parseDay(value) ?? Number.POSITIVE_INFINITY) > (startDay.value ?? Number.NEGATIVE_INFINITY),
  },
];

const currencies = computed(() => {
  const names = new Intl.DisplayNames(locale.value, { type: 'currency' });
  return [
    { value: '', label: text('label-no-currency') },
    ...Intl.supportedValuesOf('currency').map((code) => ({
      value: code,
      label: `${code} - ${names.of(code) ?? code}`,
    })),
  ];
});
const numberFormat = computed(
  () =>
    new Intl.NumberFormat(
      locale.value,
      form.value.currency
        ? { style: 'currency', currency: form.value.currency, numberingSystem: 'latn' }
        : { minimumFractionDigits: 2, maximumFractionDigits: 2, numberingSystem: 'latn' },
    ),
);
const decimals = computed(() => numberFormat.value.resolvedOptions().maximumFractionDigits ?? 2);
const formatMoney = (value: number) => numberFormat.value.format(value);
const formatRate = (value: number) =>
  `${new Intl.NumberFormat(locale.value, { maximumFractionDigits: 3, numberingSystem: 'latn' }).format(value)} %`;

const unknown = computed(() => (form.value.type === 'annuity' ? form.value.unknown : 'payment'));

function readLoan(): Loan | string {
  const { type, amount, rate, term, termUnit, payment, paymentsPerYear, calendar } = form.value;
  const [needsAmount, needsRate, needsTerm] = (['amount', 'rate', 'term'] as const).map(
    (name) => unknown.value !== name,
  );

  const firstPaymentDay = form.value.firstPaymentDate === '' ? undefined : parseDay(form.value.firstPaymentDate);
  if (startDay.value === undefined || (form.value.firstPaymentDate !== '' && firstPaymentDay === undefined)) {
    return text('message-invalid-date');
  }
  if (firstPaymentDay !== undefined && firstPaymentDay <= startDay.value) {
    return text('message-first-payment-before-start');
  }
  if (needsAmount && !(Number(amount) > 0)) {
    return text('message-invalid-amount');
  }
  if (needsRate && (rate === null || rate < 0 || rate > 1000)) {
    return text('message-invalid-rate');
  }
  if (unknown.value !== 'payment' && !(Number(payment) > 0)) {
    return text('message-invalid-payment');
  }

  const numberOfPayments = needsTerm
    ? Math.floor((Number(term) * paymentsPerYear) / (termUnit === 'years' ? 1 : 12) + 1e-9)
    : MAX_PAYMENTS;
  if (numberOfPayments < 1 || numberOfPayments > MAX_PAYMENTS) {
    return text('message-invalid-term', { max: MAX_PAYMENTS });
  }
  const interestOnlyPayments = type === 'interest-only' ? 0 : (form.value.interestOnlyPayments ?? 0);
  if (interestOnlyPayments >= numberOfPayments) {
    return text('message-invalid-interest-only');
  }

  return {
    type,
    amount: needsAmount ? Number(amount) : 1,
    rate: needsRate ? Number(rate) : 0,
    numberOfPayments,
    paymentsPerYear,
    startDay: startDay.value,
    firstPaymentDay,
    endOfMonth: form.value.endOfMonth,
    interestOnlyPayments,
    dayCount: form.value.dayCount,
    calendar,
    extraPayments: form.value.extraPayments.flatMap(({ amount, date, paymentsPerYear, count }) => {
      const firstDay = parseDay(date);
      return firstDay !== undefined && Number(amount) > 0
        ? [{ amount: Number(amount), firstDay, paymentsPerYear, count: count ?? undefined }]
        : [];
    }),
    extraPaymentEffect: unknown.value === 'term' ? 'shorter-term' : form.value.extraPaymentEffect,
    upfrontFee: form.value.upfrontFee ?? 0,
    paymentFee: form.value.paymentFee ?? 0,
    decimals: decimals.value,
  };
}

/** The loan with its unknown value filled in, or what prevents it. */
const solved = computed<{ loan?: Loan; error?: string }>(() => {
  const loan = readLoan();
  if (typeof loan === 'string') {
    return { error: loan };
  }

  const payment = Number(form.value.payment);
  switch (unknown.value) {
    case 'amount':
      return { loan: { ...loan, amount: solveAmount(loan, payment) } };
    case 'term': {
      const numberOfPayments = solveNumberOfPayments(loan, payment);
      return numberOfPayments === undefined
        ? { error: text('message-payment-too-low') }
        : { loan: { ...loan, numberOfPayments, payment } };
    }
    case 'rate': {
      const rate = solveRate(loan, payment);
      return rate === undefined ? { error: text('message-no-rate') } : { loan: { ...loan, rate } };
    }
    default:
      return { loan };
  }
});

const result = computed(() => {
  const { loan } = solved.value;
  if (!loan) {
    return undefined;
  }

  const schedule = getSchedule(loan);
  const base = loan.extraPayments?.length ? getSchedule({ ...loan, extraPayments: [] }) : undefined;
  return { loan, schedule, base, effectiveRate: getEffectiveRate(loan) };
});

function formatDuration(numberOfPayments: number, paymentsPerYear: number) {
  const months = (numberOfPayments * 12) / paymentsPerYear;
  return text('label-duration', { payments: numberOfPayments, years: Math.floor(months / 12), months: months % 12 });
}

const summary = computed(() => {
  if (!result.value) {
    return [];
  }

  const { loan, schedule, base, effectiveRate } = result.value;
  const isInterestOnly = loan.type === 'interest-only';
  return [
    {
      id: 'payment',
      label: text(loan.type === 'linear' ? 'label-first-payment' : 'label-regular-payment'),
      value: formatMoney(schedule.regularPayment),
    },
    { id: 'amount', label: text('label-amount'), value: formatMoney(loan.amount), hidden: unknown.value !== 'amount' },
    { id: 'rate', label: text('label-rate'), value: formatRate(loan.rate), hidden: unknown.value !== 'rate' },
    { id: 'term', label: text('label-term'), value: formatDuration(schedule.numberOfPayments, loan.paymentsPerYear) },
    { id: 'last-date', label: text('label-last-payment-date'), value: formatDay(schedule.lastDay, loan.calendar) },
    { id: 'interest', label: text('label-total-interest'), value: formatMoney(schedule.totalInterest) },
    {
      id: 'fees',
      label: text('label-total-fees'),
      value: formatMoney(schedule.totalFees),
      hidden: schedule.totalFees === 0,
    },
    { id: 'total', label: text('label-total-paid'), value: formatMoney(schedule.totalPaid) },
    {
      id: 'remaining',
      label: text('label-remaining-balance'),
      value: formatMoney(schedule.remainingBalance),
      hidden: !isInterestOnly && schedule.remainingBalance === 0,
    },
    {
      id: 'effective-rate',
      label: text('label-effective-rate'),
      value: effectiveRate === undefined ? '-' : formatRate(effectiveRate),
    },
    {
      id: 'saved',
      label: text('label-interest-saved'),
      value: formatMoney((base?.totalInterest ?? 0) - schedule.totalInterest),
      hidden: !base,
    },
    {
      id: 'fewer',
      label: text('label-payments-saved'),
      value: String((base?.numberOfPayments ?? 0) - schedule.numberOfPayments),
      hidden: !base,
    },
  ].filter(({ hidden }) => !hidden);
});

const amountColumns = computed(() => [
  { key: 'payment' as const, title: text('column-payment') },
  { key: 'interest' as const, title: text('column-interest') },
  { key: 'principal' as const, title: text('column-principal') },
  { key: 'extra' as const, title: text('column-extra') },
  { key: 'balance' as const, title: text('column-balance') },
]);

const table = computed(() => {
  if (!result.value) {
    return [];
  }

  const { loan, schedule } = result.value;
  return view.value === 'years'
    ? groupByYear(schedule.rows, loan.calendar, loan.decimals).map((row) => ({
        ...row,
        id: String(row.year),
        date: '',
      }))
    : schedule.rows.map((row) => ({ ...row, id: String(row.number ?? '+'), date: formatDay(row.day, loan.calendar) }));
});
const hasExtra = computed(() => (result.value?.schedule.totalExtra ?? 0) > 0);
const leadingColumns = computed(() =>
  view.value === 'years'
    ? [{ key: 'id' as const, title: text('column-year') }]
    : [
        { key: 'id' as const, title: '#' },
        { key: 'date' as const, title: text('column-date') },
      ],
);

const columns = computed(() => [
  ...leadingColumns.value.map((column) => ({ ...column, width: column.key === 'id' ? 70 : 120 })),
  ...amountColumns.value
    .filter(({ key }) => key !== 'extra' || hasExtra.value)
    .map(({ key, title }) => ({
      key,
      title,
      align: 'right' as const,
      minWidth: 110,
      render: (row: (typeof table.value)[number]) => formatMoney(row[key]),
    })),
]);

const csv = computed(() =>
  toCsv([
    [...leadingColumns.value, ...amountColumns.value].map(({ title }) => title),
    ...table.value.map((row) => [...leadingColumns.value, ...amountColumns.value].map(({ key }) => row[key])),
  ]),
);
const { download } = useDownloadFileFromBase64({
  // The mark at the beginning tells spreadsheets that the file is in UTF-8
  source: computed(() => `data:text/csv;base64,${Base64.encode(`\uFEFF${csv.value}`)}`),
  filename: 'loan-schedule.csv',
});

function addExtraPayment() {
  const { calendar, extraPayments } = form.value;
  const nextYear = addMonths(startDay.value ?? today, 12, calendars[calendar]);
  extraPayments.push({ amount: 1000, date: formatDay(nextYear, calendar), paymentsPerYear: 0, count: null });
}

function reset() {
  form.value = createDefaults();
}

const paymentsPerYearOptions = computed(() => [
  { value: 12, label: text('option-monthly') },
  { value: 4, label: text('option-quarterly') },
  { value: 2, label: text('option-half-yearly') },
  { value: 1, label: text('option-yearly') },
]);
</script>

<template>
  <div class="loan-calculator">
    <c-card :title="text('title-loan')" mb-4>
      <div class="fields">
        <c-select
          v-model:value="form.type"
          :label="text('label-type')"
          :options="[
            { value: 'annuity', label: text('option-annuity') },
            { value: 'linear', label: text('option-linear') },
            { value: 'interest-only', label: text('option-interest-only') },
          ]"
          data-test-id="type"
        />
        <c-select
          v-if="form.type === 'annuity'"
          v-model:value="form.unknown"
          :label="text('label-unknown')"
          :options="[
            { value: 'payment', label: text('label-regular-payment') },
            { value: 'amount', label: text('label-amount') },
            { value: 'term', label: text('label-term') },
            { value: 'rate', label: text('label-rate') },
          ]"
          data-test-id="unknown"
        />

        <label v-if="unknown !== 'amount'">
          <span>{{ text('label-amount') }}</span>
          <n-input-number-i18n v-model:value="form.amount" :min="0" :show-button="false" data-test-id="amount" />
        </label>
        <label v-if="unknown !== 'rate'">
          <span>{{ text('label-rate') }} (%)</span>
          <n-input-number-i18n v-model:value="form.rate" :min="0" :show-button="false" data-test-id="rate" />
        </label>
        <div v-if="unknown !== 'term'" flex items-end gap-2>
          <label flex-1>
            <span>{{ text('label-term') }}</span>
            <n-input-number-i18n v-model:value="form.term" :min="0" :show-button="false" data-test-id="term" />
          </label>
          <c-select
            v-model:value="form.termUnit"
            :options="[
              { value: 'years', label: text('option-years') },
              { value: 'months', label: text('option-months') },
            ]"
            flex-1
            data-test-id="term-unit"
          />
        </div>
        <label v-if="unknown !== 'payment'">
          <span>{{ text('label-regular-payment') }}</span>
          <n-input-number-i18n v-model:value="form.payment" :min="0" :show-button="false" data-test-id="payment" />
        </label>
        <c-select
          v-model:value="form.paymentsPerYear"
          :label="text('label-frequency')"
          :options="paymentsPerYearOptions"
          data-test-id="frequency"
        />
        <c-select
          v-model:value="form.currency"
          :label="text('label-currency')"
          :options="currencies"
          searchable
          data-test-id="currency"
        />
        <c-select
          v-model:value="form.calendar"
          :label="text('label-calendar')"
          :options="[
            { value: 'gregorian', label: text('option-gregorian') },
            { value: 'jalali', label: text('option-jalali') },
          ]"
          data-test-id="calendar"
        />
        <c-input-text
          v-model:value="form.startDate"
          :label="text('label-start-date')"
          :placeholder="todayText"
          :validation-rules="dateRules"
          raw-text
          test-id="start-date"
        />
      </div>

      <n-collapse mt-4>
        <n-collapse-item :title="text('title-more-options')" name="more">
          <div class="fields">
            <c-input-text
              v-model:value="form.firstPaymentDate"
              :label="text('label-first-payment-date')"
              :placeholder="text('placeholder-first-payment-date')"
              :validation-rules="dateRules"
              raw-text
              test-id="first-payment-date"
            />
            <label v-if="form.type !== 'interest-only'">
              <span>{{ text('label-interest-only-payments') }}</span>
              <n-input-number-i18n
                v-model:value="form.interestOnlyPayments"
                :min="0"
                :precision="0"
                data-test-id="interest-only-payments"
              />
            </label>
            <c-select
              v-model:value="form.dayCount"
              :label="text('label-day-count')"
              :options="[
                { value: '30E/360 ISDA', label: text('option-30e-360-isda') },
                { value: '30E/360', label: text('option-30e-360') },
                { value: 'A/365', label: text('option-actual-365') },
                { value: 'A/360', label: text('option-actual-360') },
                { value: 'A/A', label: text('option-actual-actual') },
              ]"
              data-test-id="day-count"
            />
            <label>
              <span>{{ text('label-upfront-fee') }}</span>
              <n-input-number-i18n
                v-model:value="form.upfrontFee"
                :min="0"
                :show-button="false"
                data-test-id="upfront-fee"
              />
            </label>
            <label>
              <span>{{ text('label-payment-fee') }}</span>
              <n-input-number-i18n
                v-model:value="form.paymentFee"
                :min="0"
                :show-button="false"
                data-test-id="payment-fee"
              />
            </label>
            <n-checkbox v-model:checked="form.endOfMonth" :disabled="form.firstPaymentDate !== ''" self-end pb-1>
              {{ text('label-end-of-month') }}
            </n-checkbox>
          </div>
        </n-collapse-item>
      </n-collapse>
    </c-card>

    <c-card :title="text('title-extra-payments')" mb-4>
      <div
        v-for="(extra, index) of form.extraPayments"
        :key="index"
        class="fields extra"
        mb-3
        data-test-id="extra-payment"
      >
        <label>
          <span>{{ text('label-extra-amount') }}</span>
          <n-input-number-i18n v-model:value="extra.amount" :min="0" :show-button="false" />
        </label>
        <c-input-text
          v-model:value="extra.date"
          :label="text(extra.paymentsPerYear === 0 ? 'label-extra-date' : 'label-extra-first-date')"
          :placeholder="todayText"
          :validation-rules="extraDateRules"
          :validation-watch="extraDateDependencies"
          raw-text
        />
        <c-select
          v-model:value="extra.paymentsPerYear"
          :label="text('label-extra-frequency')"
          :options="[{ value: 0, label: text('option-once') }, ...paymentsPerYearOptions]"
        />
        <div flex items-end gap-2 self-end>
          <label v-if="extra.paymentsPerYear !== 0" flex-1>
            <span>{{ text('label-extra-count') }}</span>
            <n-input-number-i18n
              v-model:value="extra.count"
              :min="1"
              :precision="0"
              :show-button="false"
              :placeholder="text('placeholder-extra-count')"
            />
          </label>
          <c-button @click="form.extraPayments.splice(index, 1)">
            {{ text('button-remove') }}
          </c-button>
        </div>
      </div>

      <div flex flex-wrap items-center gap-4>
        <c-button data-test-id="add-extra-payment" @click="addExtraPayment">
          {{ text('button-add-extra-payment') }}
        </c-button>
        <n-radio-group
          v-if="form.extraPayments.length > 0 && unknown !== 'term'"
          v-model:value="form.extraPaymentEffect"
        >
          <n-radio value="shorter-term" :label="text('option-shorter-term')" />
          <n-radio value="lower-payment" :label="text('option-lower-payment')" />
        </n-radio-group>
      </div>
    </c-card>

    <c-alert v-if="solved.error" data-test-id="error" mb-4>
      {{ solved.error }}
    </c-alert>

    <template v-else>
      <c-card :title="text('title-summary')" mb-4>
        <div class="summary">
          <n-statistic v-for="{ id, label, value } of summary" :key="id" :label="label" :data-test-id="`summary-${id}`">
            {{ value }}
          </n-statistic>
        </div>
      </c-card>

      <c-card :title="text('title-schedule')">
        <div mb-3 flex flex-wrap items-center justify-between gap-2>
          <n-radio-group v-model:value="view">
            <n-radio-button value="payments" :label="text('option-by-payment')" />
            <n-radio-button value="years" :label="text('option-by-year')" />
          </n-radio-group>
          <div flex gap-2>
            <c-button data-test-id="reset" @click="reset">
              {{ text('button-reset') }}
            </c-button>
            <c-button type="primary" data-test-id="download-csv" @click="download">
              {{ text('button-download-csv') }}
            </c-button>
          </div>
        </div>
        <n-data-table
          :columns="columns"
          :data="table"
          :max-height="600"
          :scroll-x="650"
          size="small"
          virtual-scroll
          data-test-id="schedule"
        />
      </c-card>
    </template>
  </div>
</template>

<style lang="less" scoped>
.loan-calculator {
  flex: 1 1 100%;
  max-width: 900px;
}

.fields {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 12px 16px;
  align-items: start;

  &.extra {
    grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  }

  label > span {
    display: block;
    margin-bottom: 5px;
  }
}

.summary {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 16px;

  ::v-deep(.n-statistic-value__content) {
    font-size: 20px;
  }
}
</style>
