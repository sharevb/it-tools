<script setup lang="ts">
import { computedRefreshable } from '@/composable/computedRefreshable';
import { useCopy } from '@/composable/copy';
import { useQueryParamOrStorage } from '@/composable/queryParams';
import { createPassword } from './password-generator.service';

const { t } = useI18n();

const count = useQueryParamOrStorage({ name: 'count', storageName: 'password-generator:count', defaultValue: 1 });
const length = useQueryParamOrStorage({ name: 'length', storageName: 'password-generator:length', defaultValue: 20 });
const withUppercase = useQueryParamOrStorage({
  name: 'uppercase',
  storageName: 'password-generator:uppercase',
  defaultValue: true,
});
const withLowercase = useQueryParamOrStorage({
  name: 'lowercase',
  storageName: 'password-generator:lowercase',
  defaultValue: true,
});
const withNumbers = useQueryParamOrStorage({
  name: 'numbers',
  storageName: 'password-generator:numbers',
  defaultValue: true,
});
const withSymbols = useQueryParamOrStorage({
  name: 'symbols',
  storageName: 'password-generator:symbols',
  defaultValue: true,
});
const excludeSimilar = useQueryParamOrStorage({
  name: 'exclude-similar',
  storageName: 'password-generator:exclude-similar',
  defaultValue: true,
});
const customCharacters = useQueryParamOrStorage({
  name: 'custom',
  storageName: 'password-generator:custom',
  defaultValue: '',
});
const minLetters = useQueryParamOrStorage({
  name: 'min-letters',
  storageName: 'password-generator:min-letters',
  defaultValue: 0,
});
const minNumbers = useQueryParamOrStorage({
  name: 'min-numbers',
  storageName: 'password-generator:min-numbers',
  defaultValue: 0,
});
const minSymbols = useQueryParamOrStorage({
  name: 'min-symbols',
  storageName: 'password-generator:min-symbols',
  defaultValue: 0,
});

const hasLetters = computed(() => withUppercase.value || withLowercase.value);
// A minimum cannot be satisfied when its character type is disabled, so it is ignored in that case
const effectiveMinLetters = computed(() => (hasLetters.value ? minLetters.value : 0));
const effectiveMinNumbers = computed(() => (withNumbers.value ? minNumbers.value : 0));
const effectiveMinSymbols = computed(() => (withSymbols.value ? minSymbols.value : 0));
const minimumsExceedLength = computed(
  () => effectiveMinLetters.value + effectiveMinNumbers.value + effectiveMinSymbols.value > length.value,
);

const [passwords, refreshPasswords] = computedRefreshable(() =>
  Array.from({ length: count.value < 1 ? 1 : count.value }, () =>
    createPassword({
      length: length.value,
      withUppercase: withUppercase.value,
      withLowercase: withLowercase.value,
      withNumbers: withNumbers.value,
      withSymbols: withSymbols.value,
      excludeSimilar: excludeSimilar.value,
      customCharacters: customCharacters.value,
      minLetters: effectiveMinLetters.value,
      minNumbers: effectiveMinNumbers.value,
      minSymbols: effectiveMinSymbols.value,
    }),
  ).join('\n'),
);

const { copy } = useCopy({ source: passwords, text: t('tools.password-generator.copied') });

// createPassword returns an empty string when the current settings cannot produce a password
const hasEmptyPasswords = computed(() => passwords.value.split('\n').every((password) => password === ''));
</script>

<template>
  <div>
    <n-space justify="center" mb-3>
      <c-link target="_blank" to="/passphrase-generator">
        {{ t('tools.password-generator.linkToPassphraseGenerator') }}
      </c-link>
    </n-space>

    <c-card>
      <n-form label-placement="left" label-width="140">
        <n-space justify="center">
          <n-form-item :label="t('tools.password-generator.uppercase')">
            <n-switch v-model:value="withUppercase" />
          </n-form-item>
          <n-form-item :label="t('tools.password-generator.lowercase')">
            <n-switch v-model:value="withLowercase" />
          </n-form-item>
          <n-form-item :label="t('tools.password-generator.numbers')">
            <n-switch v-model:value="withNumbers" />
          </n-form-item>
          <n-form-item :label="t('tools.password-generator.symbols')">
            <n-switch v-model:value="withSymbols" />
          </n-form-item>
        </n-space>
      </n-form>

      <n-form label-placement="left">
        <n-space justify="center" align="center" :size="24">
          <n-form-item :label="t('tools.password-generator.excludeSimilar')">
            <n-switch v-model:value="excludeSimilar" />
          </n-form-item>
          <n-form-item :label="t('tools.password-generator.minLetters')">
            <n-input-number-i18n
              v-model:value="minLetters"
              :min="0"
              :max="length"
              :disabled="!hasLetters"
              size="small"
              class="w-24"
            />
          </n-form-item>
          <n-form-item :label="t('tools.password-generator.minNumbers')">
            <n-input-number-i18n
              v-model:value="minNumbers"
              :min="0"
              :max="length"
              :disabled="!withNumbers"
              size="small"
              class="w-24"
            />
          </n-form-item>
          <n-form-item :label="t('tools.password-generator.minSymbols')">
            <n-input-number-i18n
              v-model:value="minSymbols"
              :min="0"
              :max="length"
              :disabled="!withSymbols"
              size="small"
              class="w-24"
            />
          </n-form-item>
        </n-space>
      </n-form>

      <n-form-item :label="t('tools.password-generator.customCharacters')" label-placement="top">
        <c-input-text
          v-model:value="customCharacters"
          :placeholder="t('tools.password-generator.customCharactersPlaceholder')"
        />
      </n-form-item>

      <n-form-item :label="`${t('tools.password-generator.length')} (${length})`" label-placement="left">
        <n-slider v-model:value="length" :step="1" :min="4" :max="128" mr-2 />
        <n-input-number-i18n
          v-model:value="length"
          :min="4"
          :max="128"
          size="small"
          data-test-id="password-length-input"
        />
      </n-form-item>

      <div v-if="minimumsExceedLength" mb-3>
        <n-text type="warning">
          {{ t('tools.password-generator.minimumsExceedLength') }}
        </n-text>
      </div>

      <n-form-item :label="t('tools.password-generator.count')" label-placement="left">
        <n-slider v-model:value="count" :step="1" :min="1" :max="50" mr-2 />
        <n-input-number-i18n v-model:value="count" :min="1" :max="50" size="small" />
      </n-form-item>

      <n-alert v-if="hasEmptyPasswords" type="warning" mb-3>
        {{ t('tools.password-generator.noPasswordGenerated') }}
      </n-alert>

      <c-input-text
        v-model:value="passwords"
        multiline
        :placeholder="t('tools.password-generator.passwordPlaceholder')"
        readonly
        rows="3"
        autosize
        class="password-display"
        word-wrap
      />

      <div mt-5 flex justify-center gap-3>
        <c-button @click="copy()">
          {{ t('tools.password-generator.copy') }}
        </c-button>
        <c-button @click="refreshPasswords">
          {{ t('tools.password-generator.refresh') }}
        </c-button>
      </div>
    </c-card>
  </div>
</template>

<style scoped lang="less">
::v-deep(.password-display) {
  textarea {
    text-align: center;
  }
}
</style>
