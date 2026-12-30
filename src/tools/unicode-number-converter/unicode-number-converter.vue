<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { convertUnicodeNumbers } from './unicode-number-converter.service';
import { useITStorage } from '@/composable/queryParams';

const { t } = useI18n();

const chineseNumerals = useITStorage('unicode-number-converter:chinese', true);
const separators = useITStorage('unicode-number-converter:separators', true);
const styledNumbers = useITStorage('unicode-number-converter:styled', false);

const transformer = computed(() => {
  const options = {
    chineseNumerals: chineseNumerals.value,
    separators: separators.value,
    styledNumbers: styledNumbers.value,
  };
  return (text: string) => convertUnicodeNumbers(text, options);
});
</script>

<template>
  <div style="flex: 0 0 100%">
    <div mx-auto mb-4 max-w-600px flex flex-col gap-2>
      <n-checkbox v-model:checked="chineseNumerals" data-test-id="chinese">
        {{ t('tools.unicode-number-converter.texts.label-chinese-numerals') }}
        <div text-13px op-70>
          {{ t('tools.unicode-number-converter.texts.note-chinese-numerals') }}
        </div>
      </n-checkbox>
      <n-checkbox v-model:checked="separators">
        {{ t('tools.unicode-number-converter.texts.label-separators') }}
      </n-checkbox>
      <n-checkbox v-model:checked="styledNumbers">
        {{ t('tools.unicode-number-converter.texts.label-styled-numbers') }}
      </n-checkbox>
    </div>
  </div>

  <format-transformer
    :input-label="t('tools.unicode-number-converter.texts.label-input')"
    :input-placeholder="t('tools.unicode-number-converter.texts.placeholder-input')"
    :output-label="t('tools.unicode-number-converter.texts.label-output')"
    :transformer="transformer"
  />
</template>
