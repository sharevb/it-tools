<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { generatePassphrase } from './passphrase-generator.service';
import { useCopy } from '@/composable/copy';
import { useQueryParamOrStorage } from '@/composable/queryParams';
import { computedRefreshable } from '@/composable/computedRefreshable';

import { zxcvbn, zxcvbnOptions } from '@zxcvbn-ts/core';
import * as zxcvbnCommonPackage from '@zxcvbn-ts/language-common';
import * as zxcvbnEnPackage from '@zxcvbn-ts/language-en';

const { t } = useI18n();

const count = useQueryParamOrStorage({ name: 'count', storageName: 'pass-generator:count', defaultValue: 1 });
const words = useQueryParamOrStorage({ name: 'words', storageName: 'pass-generator:words', defaultValue: 5 });
const numbers = useQueryParamOrStorage({ name: 'nums', storageName: 'pass-generator:nums', defaultValue: 0 });
const capitalize = useQueryParamOrStorage({
  name: 'capitalize',
  storageName: 'pass-generator:capitalize',
  defaultValue: false,
});
const saltChars = useQueryParamOrStorage({ name: 'salt', storageName: 'pass-generator:salt', defaultValue: '' });
const separator = useQueryParamOrStorage({ name: 'sep', storageName: 'pass-generator:sep', defaultValue: '-' });
const minLen = useQueryParamOrStorage({ name: 'minlen', storageName: 'pass-generator:minlen', defaultValue: 0 });
const maxLen = useQueryParamOrStorage({ name: 'maxlen', storageName: 'pass-generator:maxlen', defaultValue: 100 });

const [passphrases, refreshPassphrases] = computedRefreshable(() =>
  Array.from({ length: count.value }, () => {
    let maxIter = 1000;
    while (maxIter > 0) {
      const passphrase = generatePassphrase({
        wordCount: words.value,
        numberCount: numbers.value,
        capitalize: capitalize.value,
        separator: separator.value,
        salt: saltChars.value,
      });
      if (minLen.value <= passphrase.length && passphrase.length <= maxLen.value) {
        return passphrase;
      }
      maxIter -= 1;
    }
    return t(
      'tools.passphrase-generator.texts.cannot-generate-a-passphrase-of-minlen-value-maxlen-value-characters-please-retry',
      [minLen.value, maxLen.value],
    );
  }).join('\n'),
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

const passphrasesStrength = computed(() => {
  return passphrases.value
    .split('\n')
    .filter((passphrase) => !passphrase.match(/^#/))
    .map((passphrase) => {
      const result = zxcvbn(passphrase);
      const score = result.score;
      const labels = [
        t('tools.passphrase-generator.texts.very-weak'),
        t('tools.passphrase-generator.texts.weak'),
        t('tools.passphrase-generator.texts.fair'),
        t('tools.passphrase-generator.texts.strong'),
        t('tools.passphrase-generator.texts.very-strong'),
      ];
      const statuses = ['error', 'warning', 'info', 'success', 'success'] as const;
      const percent = (score / 4) * 100;
      const colorMap = ['#d32f2f', '#f57c00', '#fbc02d', '#388e3c', '#2e7d32'];
      return {
        passphrase,
        percent,
        label: labels[score],
        status: statuses[score],
        color: colorMap[score],
      };
    });
});

const { copy } = useCopy({
  source: passphrases,
  text: t('tools.passphrase-generator.texts.text-passphrase-s-copied-to-clipboard'),
});
</script>

<template>
  <div>
    <n-space justify="center" mb-3>
      <c-link target="_blank" to="/token-generator">
        {{ t('tools.passphrase-generator.texts.link-to-token-generator') }}
      </c-link>
    </n-space>

    <c-card>
      <n-space>
        <n-form-item :label="t('tools.passphrase-generator.texts.words-words', [words])" label-placement="left">
          <n-slider v-model:value="words" :step="1" :min="1" :max="512" mr-2 />
          <n-input-number-i18n v-model:value="words" size="small" />
        </n-form-item>
        <n-form-item
          :label="t('tools.passphrase-generator.texts.label-add-numbers-after-x-words')"
          label-placement="left"
        >
          <n-slider v-model:value="numbers" :step="1" :min="1" :max="words" mr-2 />
          <n-input-number-i18n v-model:value="numbers" :max="words" size="small" />
        </n-form-item>
      </n-space>

      <n-space>
        <n-form-item :label="t('tools.passphrase-generator.texts.label-min-passphrase-len')" label-placement="left">
          <n-input-number-i18n v-model:value="minLen" :max="maxLen" size="small" />
        </n-form-item>
        <n-form-item :label="t('tools.passphrase-generator.texts.label-max-passphrase-len')" label-placement="left">
          <n-input-number-i18n v-model:value="maxLen" :min="minLen" size="small" />
        </n-form-item>

        <n-form-item :label="t('tools.passphrase-generator.texts.label-capitalize')" label-placement="left">
          <n-switch v-model:value="capitalize" />
        </n-form-item>
        <n-form-item :label="t('tools.passphrase-generator.texts.label-separator')" label-placement="left">
          <c-input-text
            v-model:value="separator"
            :placeholder="t('tools.passphrase-generator.texts.placeholder-put-separator-char')"
          />
        </n-form-item>
      </n-space>

      <n-form-item :label="t('tools.passphrase-generator.texts.label-ending-salt-chars')" label-placement="left">
        <c-input-text
          v-model:value="saltChars"
          :placeholder="
            t('tools.passphrase-generator.texts.placeholder-put-characters-to-appended-to-end-of-passphrase')
          "
        />
      </n-form-item>

      <n-form-item
        :label="t('tools.passphrase-generator.texts.label-number-of-passphrase-to-generate')"
        label-placement="left"
      >
        <n-input-number-i18n v-model:value="count" size="small" />
      </n-form-item>

      <c-input-text
        v-model:value="passphrases"
        multiline
        :placeholder="t('tools.passphrase-generator.texts.placeholder-passphrase')"
        readonly
        rows="3"
        autosize
        class="passphrase-display"
        word-wrap
      />

      <div mt-5 flex justify-center gap-3>
        <c-button @click="copy()">
          {{ t('tools.passphrase-generator.texts.tag-copy') }}
        </c-button>
        <c-button @click="refreshPassphrases">
          {{ t('tools.passphrase-generator.texts.tag-refresh') }}
        </c-button>
      </div>

      <n-table v-if="passphrasesStrength.length" mt-3>
        <thead>
          <tr>
            <th>{{ t('tools.passphrase-generator.texts.tag-passphrase') }}</th>
            <th>{{ t('tools.passphrase-generator.texts.tag-strength') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in passphrasesStrength" :key="row.passphrase">
            <td>{{ row.passphrase }}</td>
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
::v-deep(.passphrase-display) {
  textarea {
    text-align: center;
  }
}
</style>
