<script setup lang="ts">
import { createToken } from './token-generator.service';
import { useCopy } from '@/composable/copy';
import { useQueryParamOrStorage } from '@/composable/queryParams';
import { computedRefreshable } from '@/composable/computedRefreshable';

import { zxcvbn, zxcvbnOptions } from '@zxcvbn-ts/core';
import * as zxcvbnCommonPackage from '@zxcvbn-ts/language-common';
import * as zxcvbnEnPackage from '@zxcvbn-ts/language-en';

const count = useQueryParamOrStorage({ name: 'count', storageName: 'token-generator:count', defaultValue: 1 });
const length = useQueryParamOrStorage({ name: 'length', storageName: 'token-generator:length', defaultValue: 64 });
const withUppercase = useQueryParamOrStorage({
  name: 'uppercase',
  storageName: 'token-generator:uppercase',
  defaultValue: true,
});
const withLowercase = useQueryParamOrStorage({
  name: 'lowercase',
  storageName: 'token-generator:lowercase',
  defaultValue: true,
});
const withNumbers = useQueryParamOrStorage({
  name: 'numbers',
  storageName: 'token-generator:numbers',
  defaultValue: true,
});
const withSymbols = useQueryParamOrStorage({
  name: 'symbols',
  storageName: 'token-generator:symbols',
  defaultValue: false,
});
const deniedChars = useQueryParamOrStorage({ name: 'deny', storageName: 'token-generator:deny', defaultValue: '' });
const allowAmbiguousChars = useQueryParamOrStorage({
  name: 'allow',
  storageName: 'token-generator:allow-ambiguous',
  defaultValue: false,
});
const { t } = useI18n();

const [tokens, refreshTokens] = computedRefreshable(() =>
  Array.from({ length: count.value < 1 ? 1 : count.value }, () =>
    createToken({
      length: length.value,
      withUppercase: withUppercase.value,
      withLowercase: withLowercase.value,
      withNumbers: withNumbers.value,
      withSymbols: withSymbols.value,
      allowAmbiguousChars: allowAmbiguousChars.value,
      deniedChars: deniedChars.value,
    }),
  ).join('\n'),
);

const options = {
  dictionary: {
    ...zxcvbnCommonPackage.dictionary,
    ...zxcvbnEnPackage.dictionary,
  },
  graphs: zxcvbnCommonPackage.adjacencyGraphs,
  translations: zxcvbnEnPackage.translations,
};
zxcvbnOptions.setOptions(options);

const tokensStrength = computed(() => {
  return tokens.value.split('\n').map((token) => {
    const result = zxcvbn(token);
    const score = result.score;
    const labels = [
      t('tools.token-generator.tool.texts.very-weak'),
      t('tools.token-generator.tool.texts.weak'),
      t('tools.token-generator.tool.texts.fair'),
      t('tools.token-generator.tool.texts.strong'),
      t('tools.token-generator.tool.texts.very-strong'),
    ];
    const statuses = ['error', 'warning', 'info', 'success', 'success'] as const;
    const percent = (score / 4) * 100;
    const colorMap = ['#d32f2f', '#f57c00', '#fbc02d', '#388e3c', '#2e7d32'];
    return {
      token,
      percent,
      label: labels[score],
      status: statuses[score],
      color: colorMap[score],
    };
  });
});

const { copy } = useCopy({ source: tokens, text: t('tools.token-generator.copied') });
</script>

<template>
  <div>
    <n-space justify="center" mb-3>
      <c-link target="_blank" to="/passphrase-generator">
        {{ t('tools.passphrase-generator.texts.link-to-passphase-generator') }}
      </c-link>
    </n-space>

    <c-card>
      <n-form label-placement="left" label-width="140">
        <n-space justify="center">
          <n-form-item :label="t('tools.token-generator.uppercase')">
            <n-switch v-model:value="withUppercase" />
          </n-form-item>

          <n-form-item :label="t('tools.token-generator.lowercase')">
            <n-switch v-model:value="withLowercase" />
          </n-form-item>
          <n-form-item :label="t('tools.token-generator.numbers')">
            <n-switch v-model:value="withNumbers" />
          </n-form-item>

          <n-form-item :label="t('tools.token-generator.symbols')">
            <n-switch v-model:value="withSymbols" />
          </n-form-item>
        </n-space>
      </n-form>

      <n-form-item
        :label="t('tools.token-generator.texts.label-denied-characters-ie-visually-similar-oo01li-or-punctuations')"
        label-placement="top"
      >
        <c-input-text
          v-model:value="deniedChars"
          :placeholder="t('tools.token-generator.texts.placeholder-put-characters-to-deny-from-token')"
        />
      </n-form-item>

      <n-form-item :label="t('tools.token-generator.texts.label-allow-ambiguous-characters')" label-placement="left">
        <n-switch v-model:value="allowAmbiguousChars" />
      </n-form-item>

      <n-form-item :label="`${t('tools.token-generator.length')} (${length})`" label-placement="left">
        <n-slider v-model:value="length" :step="1" :min="1" :max="512" mr-2 />
        <n-input-number-i18n v-model:value="length" :min="1" :max="512" size="small" />
      </n-form-item>

      <n-form-item :label="t('tools.token-generator.texts.label-number-of-token-to-generate')" label-placement="left">
        <n-slider v-model:value="count" :step="1" :min="1" mr-2 />
        <n-input-number-i18n v-model:value="count" :min="1" size="small" />
      </n-form-item>

      <c-input-text
        v-model:value="tokens"
        multiline
        :placeholder="t('tools.token-generator.tokenPlaceholder')"
        readonly
        rows="3"
        autosize
        class="token-display"
        word-wrap
      />

      <div mt-5 flex justify-center gap-3>
        <c-button @click="copy()">
          {{ t('tools.token-generator.button.copy') }}
        </c-button>
        <c-button @click="refreshTokens">
          {{ t('tools.token-generator.button.refresh') }}
        </c-button>
      </div>

      <n-table v-if="tokensStrength.length" mt-3>
        <thead>
          <tr>
            <th>{{ t('tools.token-generator.texts.tag-token') }}</th>
            <th>{{ t('tools.token-generator.texts.tag-strength') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in tokensStrength" :key="row.token">
            <td>{{ row.token }}</td>
            <td>
              <n-progress
                :percentage="row.percent"
                :color="row.color"
                :status="row.status"
                indicator-placement="inside"
              >
                {{ row.percent }}% - {{ row.label }}
              </n-progress>
            </td>
          </tr>
        </tbody>
      </n-table>
    </c-card>
  </div>
</template>

<style scoped lang="less">
::v-deep(.token-display) {
  textarea {
    text-align: center;
  }
}
</style>
