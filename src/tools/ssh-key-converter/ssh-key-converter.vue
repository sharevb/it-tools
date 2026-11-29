<template>
  <div>
    <n-grid :cols="2" :x-gap="12">
      <n-gi>
        <n-form-item :label="t('tools.ssh-key-converter.texts.label-source-format')">
          <n-select v-model:value="sourceFormat" :options="sourceOptions" />
        </n-form-item>
      </n-gi>

      <n-gi>
        <n-form-item :label="t('tools.ssh-key-converter.texts.label-target-format')">
          <n-select v-model:value="targetFormat" :options="targetOptions" />
        </n-form-item>
      </n-gi>
    </n-grid>

    <n-form-item :label="t('tools.ssh-key-converter.texts.label-input-key')" label-placement="top">
      <n-input
        v-model:value="inputKey"
        type="textarea"
        :rows="12"
        :placeholder="t('tools.ssh-key-converter.texts.placeholder-paste-ssh-key-here')"
      />
    </n-form-item>

    <n-alert v-if="error" type="error">
      {{ error }}
    </n-alert>

    <n-card v-if="outputKey" :title="t('tools.ssh-key-converter.texts.title-output-key')" type="info" size="small" mb-1>
      <textarea-copyable :value="outputKey" readonly />
    </n-card>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
const { t } = useI18n();
import sshpk from 'sshpk';
import { detectFormat, openSSHToRFC4716, rfc4716ToOpenSSH, type KeyFormat } from './ssh-key-converter.service';
import { useQueryParamOrStorage } from '@/composable/queryParams';

const inputKey = ref('');
const error = ref('');

const sourceFormat = ref<KeyFormat>('auto');
const targetFormat = useQueryParamOrStorage<KeyFormat>({
  name: 'fmt',
  storageName: 'ssh-key-conv:fmt',
  defaultValue: 'rfc4716',
});

const sourceOptions = [
  { label: t('tools.ssh-key-converter.texts.label-auto-detect'), value: 'auto' },
  { label: t('tools.ssh-key-converter.texts.label-openssh'), value: 'ssh' },
  { label: t('tools.ssh-key-converter.texts.label-rfc4716'), value: 'rfc4716' },
  { label: t('tools.ssh-key-converter.texts.label-pem'), value: 'pem' },
  { label: t('tools.ssh-key-converter.texts.label-pkcs8'), value: 'pkcs8' },
];

const targetOptions = [
  { label: t('tools.ssh-key-converter.texts.label-openssh'), value: 'ssh' },
  { label: t('tools.ssh-key-converter.texts.label-rfc4716'), value: 'rfc4716' },
  { label: t('tools.ssh-key-converter.texts.label-pem'), value: 'pem' },
  { label: t('tools.ssh-key-converter.texts.label-pkcs8'), value: 'pkcs8' },
];

function parseKey(key: string, format: KeyFormat) {
  try {
    return sshpk.parseKey(key, format as any);
  } catch {
    return sshpk.parsePrivateKey(key, format as any);
  }
}

const outputKey = computed(() => {
  error.value = '';

  try {
    const actualFormat = sourceFormat.value === 'auto' ? detectFormat(inputKey.value) : sourceFormat.value;

    let normalized = inputKey.value;

    if (actualFormat === 'rfc4716') {
      normalized = rfc4716ToOpenSSH(inputKey.value);
    }

    if (targetFormat.value === 'rfc4716') {
      let openssh: string;

      if (actualFormat === 'rfc4716') {
        openssh = rfc4716ToOpenSSH(inputKey.value);
      } else {
        const key = parseKey(normalized, actualFormat);

        openssh = key.toString('ssh');
      }

      return openSSHToRFC4716(openssh);
    }

    const key = parseKey(normalized, actualFormat === 'rfc4716' ? 'ssh' : actualFormat);

    return key.toString(targetFormat.value as any);
  } catch (e: any) {
    error.value = e.toString();
  }
});
</script>
