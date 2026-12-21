<script setup lang="ts">
import convert from 'xml-js';
import { formatXml, isValidXML } from '../xml-formatter/xml-formatter.service';
import { withDefaultOnError } from '@/utils/defaults';
import type { UseValidationRule } from '@/composable/validation';
import { useITStorage } from '@/composable/queryParams';

const { t } = useI18n();
const defaultValue = '<a x="1.234" y="It\'s"/>';

const autoRepair = useITStorage('xml-to-json:auto-repair', true);

function transformer(value: string) {
  return withDefaultOnError(() => {
    return JSON.stringify(
      convert.xml2js(
        formatXml(value, {
          indentation: ' '.repeat(2),
          collapseContent: true,
          lineSeparator: '\n',
          strictMode: !autoRepair.value,
        }),
        { compact: true },
      ),
      null,
      2,
    );
  }, '');
}

const rules: UseValidationRule<string>[] = [
  {
    validator: (v: string) => isValidXML(v, { strictMode: !autoRepair.value }),
    message: t('tools.xml-to-json.error'),
  },
];
const rulesWatch = [autoRepair];
</script>

<template>
  <n-space justify="center">
    <n-form-item :label="t('tools.xml-to-json.label-auto-repair')" label-placement="left">
      <n-switch v-model:value="autoRepair" />
    </n-form-item>
  </n-space>
  <format-transformer
    :input-label="t('tools.xml-to-json.input')"
    :input-default="defaultValue"
    :input-placeholder="t('tools.xml-to-json.input-placeholder')"
    :output-label="t('tools.xml-to-json.output')"
    output-language="json"
    :transformer="transformer"
    :input-validation-rules="rules"
    :input-validation-watch="rulesWatch"
  />
</template>
