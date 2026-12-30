<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import JSON5 from 'json5';
import { useValidation } from '@/composable/validation';

const { t } = useI18n();

const url = ref('');
const method = ref('POST'); // Default method set to POST for body support
const bodyType = ref('json'); // Default body type
const jsonData = ref('');

const headers = ref([{ key: '', value: '' }]);
const formData = ref([{ key: '', value: '' }]);

const methods = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'];

const optionsList = [
  { key: 'compressed', description: t('tools.curl-generator.texts.option-request-compressed-response') },
  { key: 'compressed-ssh', description: t('tools.curl-generator.texts.option-enable-ssh-compression') },
  { key: 'fail', description: t('tools.curl-generator.texts.option-fail-silently-on-http-errors') },
  {
    key: 'fail-early',
    description: t('tools.curl-generator.texts.option-fail-on-first-transfer-error-do-not-continue'),
  },
  { key: 'head', description: t('tools.curl-generator.texts.option-show-document-info-only') },
  { key: 'include', description: t('tools.curl-generator.texts.option-include-protocol-response-headers-in-output') },
  { key: 'insecure', description: t('tools.curl-generator.texts.option-allow-insecure-server-connections-when-using') },
  { key: 'ipv4', description: t('tools.curl-generator.texts.option-resolve-names-to-ipv4-addresses') },
  { key: 'ipv6', description: t('tools.curl-generator.texts.option-resolve-names-to-ipv6-addresses') },
  { key: 'list-only', description: t('tools.curl-generator.texts.option-list-only-mode') },
  { key: 'location', description: t('tools.curl-generator.texts.option-follow-redirects') },
  {
    key: 'location-trusted',
    description: t('tools.curl-generator.texts.option-follow-redirects-and-send-auth-to-other-hosts'),
  },
  { key: 'no-keepalive', description: t('tools.curl-generator.texts.option-disable-tcp-keepalive-on-connection') },
  { key: 'show-error', description: t('tools.curl-generator.texts.option-show-error-even-when-silent-mode-is-used') },
  { key: 'silent', description: t('tools.curl-generator.texts.option-suppress-output') },
  { key: 'ssl', description: t('tools.curl-generator.texts.option-try-ssl-tls-connection') },
  { key: 'sslv2', description: t('tools.curl-generator.texts.option-use-sslv2') },
  { key: 'sslv3', description: t('tools.curl-generator.texts.option-use-sslv3') },
  { key: 'verbose', description: t('tools.curl-generator.texts.option-increase-output-verbosity') },
];

const selectedOptions = ref<Record<string, boolean>>({});

const curlCommand = computed(() => {
  let command = `curl -X ${method.value} "${url.value}"`;

  headers.value.forEach(({ key, value }) => {
    if (key && value) {
      command += ` -H "${key}: ${value}"`;
    }
  });

  if (bodyType.value === 'json' && jsonData.value) {
    command += ` -H "Content-Type: application/json" --data '${JSON.stringify(JSON5.parse(jsonData.value))}'`;
  } else if (bodyType.value === 'form-data') {
    formData.value.forEach(({ key, value }) => {
      if (key && value) {
        command += ` -F "${key}=${value}"`;
      }
    });
  }

  optionsList.forEach(({ key }) => {
    if (selectedOptions.value[key]) {
      command += ` --${key}`;
    }
  });

  return command;
});

const jsonBodyValidation = useValidation({
  source: jsonData,
  rules: [
    {
      message: t('tools.curl-generator.texts.message-invalid-json-string'),
      validator: (value) => !value || JSON5.parse(value),
    },
  ],
});
</script>

<template>
  <div>
    <NFormItem :label="t('tools.curl-generator.texts.label-url')" label-placement="left">
      <NInput v-model:value="url" :placeholder="t('tools.curl-generator.texts.placeholder-enter-url')" />
    </NFormItem>
    <NFormItem :label="t('tools.curl-generator.texts.label-method')" label-placement="left">
      <NSelect v-model:value="method" :options="methods.map((m) => ({ label: m, value: m }))" />
    </NFormItem>

    <NRadioGroup v-model:value="bodyType" mb-2>
      <NRadio value="json">
        {{ t('tools.curl-generator.texts.tag-json-body') }}
      </NRadio>
      <NRadio value="form-data">
        {{ t('tools.curl-generator.texts.tag-multipart-form-data') }}
      </NRadio>
    </NRadioGroup>

    <c-card v-if="bodyType === 'json'" :title="t('tools.curl-generator.texts.title-json-body')" mb-2>
      <c-input-text
        v-model:value="jsonData"
        multiline
        rows="6"
        :placeholder="t('tools.curl-generator.texts.placeholder-enter-json-body')"
        :validation="jsonBodyValidation"
      />
    </c-card>

    <c-card v-else :title="t('tools.curl-generator.texts.title-form-entries')" mb-2>
      <NDynamicInput
        v-model:value="formData"
        preset="pair"
        :key-placeholder="t('tools.curl-generator.texts.placeholder-key')"
        :value-placeholder="t('tools.curl-generator.texts.placeholder-value')"
      />
    </c-card>

    <c-card :title="t('tools.curl-generator.texts.title-http-headers')" mb-2>
      <NDynamicInput
        v-model:value="headers"
        preset="pair"
        :key-placeholder="t('tools.curl-generator.texts.placeholder-header')"
        :value-placeholder="t('tools.curl-generator.texts.placeholder-value')"
      />
    </c-card>

    <c-card :title="t('tools.curl-generator.texts.title-options')" mb-2>
      <template v-for="option in optionsList" :key="option.key">
        <NCheckbox v-model:checked="selectedOptions[option.key]">
          {{ `--${option.key}` }} <em>({{ option.description }})</em>
        </NCheckbox>
      </template>
    </c-card>

    <c-card :title="t('tools.curl-generator.texts.title-generated-curl-command')">
      <textarea-copyable :value="curlCommand" />
    </c-card>
  </div>
</template>
