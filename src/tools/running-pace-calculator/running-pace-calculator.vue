<script setup lang="ts">
import { useI18n } from 'vue-i18n';
const { t } = useI18n();
import * as runPace from 'run-pace';

// Inputs
const length = ref<string>('');
const time = ref<string>('');
const pace = ref<string>('');

// Options
const unit = ref<'km' | 'mile'>('km');
const speed = ref<boolean>(false);

// Output
const result = ref<string>('');
const resultType = ref<string>('');
const error = ref<string>('');

function calculateStuff() {
  result.value = '';
  error.value = '';

  const options: any = {
    length: length.value,
    time: time.value,
    pace: pace.value,
  };

  // Unit selection
  if (unit.value === 'km') {
    options.metric = true;
  }
  if (unit.value === 'mile') {
    options.imperial = true;
  }

  options.speed = speed.value;

  try {
    if (options.time && options.length && options.pace) {
      throw new Error(
        t('tools.running-pace-calculator.texts.only-two-of-time-length-and-pace-may-be-provided-at-any-time'),
      );
    } else if (options.time && options.pace) {
      if (options.speed) {
        throw new Error(
          t('tools.running-pace-calculator.texts.speed-is-only-valid-when-only-pace-is-given-or-calculated'),
        );
      }
      resultType.value = t('tools.token-generator.length');
      result.value = `${runPace.calculateLength(options)}`;
    } else if (options.time && options.length) {
      const label = options.speed
        ? t('tools.running-pace-calculator.texts.speed')
        : t('tools.running-pace-calculator.texts.pace');
      resultType.value = label;
      result.value = `${runPace.calculatePace(options)}`;
    } else if (options.pace && options.length) {
      if (options.speed) {
        throw new Error(
          t('tools.running-pace-calculator.texts.speed-is-only-valid-when-only-pace-is-given-or-calculated-0'),
        );
      }
      resultType.value = t('tools.ttl-calculator.texts.label-time');
      result.value = `${runPace.calculateTime(options)}`;
    } else if (options.pace && options.speed) {
      resultType.value = t('tools.running-pace-calculator.texts.speed-0');
      result.value = `${runPace.paceToSpeed(options)}`;
    } else {
      throw new Error(
        t(
          'tools.running-pace-calculator.texts.two-of-time-length-and-pace-must-be-provided-nspeed-is-only-valid-when-pace-is-given-or-calculated',
        ),
      );
    }
  } catch (e: any) {
    error.value = e.message;
  }
}
</script>

<template>
  <div>
    <NForm label-placement="left" label-width="70px">
      <NFormItem :label="$t('tools.running-pace-calculator.texts.label-presets')">
        <n-space>
          <NButton size="small" @click="length = '100m'">100m</NButton>
          <NButton size="small" @click="length = '200m'">200m</NButton>
          <NButton size="small" @click="length = '400m'">400m</NButton>
          <NButton size="small" @click="length = '800m'">800m</NButton>
          <NButton size="small" @click="length = '1km'">1km</NButton>
          <NButton size="small" @click="length = '5km'">5km</NButton>
          <NButton size="small" @click="length = '10km'">10km</NButton>
          <NButton size="small" @click="length = '21.0975km'">{{
            $t('tools.running-pace-calculator.texts.half-marathon')
          }}</NButton>
          <NButton size="small" @click="length = '42.195km'">{{
            $t('tools.running-pace-calculator.texts.marathon')
          }}</NButton>
          <NButton size="small" @click="length = '50km'">50km</NButton>
        </n-space>
      </NFormItem>

      <NFormItem :label="t('tools.running-pace-calculator.texts.label-length')">
        <NInput
          v-model:value="length"
          :placeholder="t('tools.running-pace-calculator.texts.placeholder-e-g-10km-or-100m')"
          clearable
        />
      </NFormItem>

      <NFormItem :label="t('tools.running-pace-calculator.texts.label-time')">
        <NInput
          v-model:value="time"
          :placeholder="t('tools.running-pace-calculator.texts.placeholder-e-g-45-00-or-45min-or-1h30m')"
          clearable
        />
      </NFormItem>

      <NFormItem :label="t('tools.running-pace-calculator.texts.label-pace')">
        <NInput
          v-model:value="pace"
          :placeholder="t('tools.running-pace-calculator.texts.placeholder-e-g-4-30-km')"
          clearable
        />
      </NFormItem>

      <n-space justify="center">
        <NFormItem :label="t('tools.running-pace-calculator.texts.label-unit')">
          <NRadioGroup v-model:value="unit">
            <NRadio value="km">{{ t('tools.running-pace-calculator.texts.tag-km') }}</NRadio>
            <NRadio value="mile">{{ t('tools.running-pace-calculator.texts.tag-mile') }}</NRadio>
          </NRadioGroup>
        </NFormItem>
        <NFormItem
          :label="t('tools.running-pace-calculator.texts.label-output-speed-in-instead-of-pace')"
          label-width="auto"
        >
          <NSwitch v-model:value="speed" />
        </NFormItem>
      </n-space>
    </NForm>

    <n-space justify="center" mb-2>
      <NButton type="primary" @click="calculateStuff">{{
        t('tools.running-pace-calculator.texts.tag-calculate')
      }}</NButton>
    </n-space>

    <c-alert v-if="error">
      {{ error }}
    </c-alert>

    <c-card v-if="result" :title="t('tools.running-pace-calculator.texts.title-result')">
      <input-copyable
        :label="$t('tools.running-pace-calculator.texts.resulttype', [resultType])"
        label-position="left"
        :value="result"
      />
    </c-card>
  </div>
</template>
