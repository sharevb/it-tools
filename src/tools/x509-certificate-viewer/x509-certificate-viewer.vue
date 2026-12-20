<script setup lang="ts">
import { ArrowDown, InfoCircle } from '@vicons/tabler';
import { useI18n } from 'vue-i18n';
import { certificatePaths, readCertificates } from './x509-certificate-viewer.service';

const { t } = useI18n();
const pem = ref('');
const file = ref<File>();
const mode = ref<'paste' | 'file'>('paste');

const result = computedAsync(async () => {
  const input = mode.value === 'paste' ? pem.value : file.value;
  if (!input || (typeof input === 'string' && !input.trim())) {
    return null;
  }

  try {
    const source = typeof input === 'string' ? input : await input.arrayBuffer();
    return readCertificates(source).map(({ fields, issuerMatches }) => ({
      name: fields.commonName || fields.subject,
      issuerMatches,
      entries: Object.entries(fields).filter(([, value]) => value),
    }));
  } catch {
    return false;
  }
}, null);

const paths = computed(() => (result.value ? certificatePaths(result.value) : []));
</script>

<template>
  <div>
    <c-card mb-3>
      <n-radio-group v-model:value="mode" mb-2>
        <n-radio value="paste" :label="t('tools.x509-certificate-viewer.paste')" />
        <n-radio value="file" :label="t('tools.x509-certificate-viewer.file')" />
      </n-radio-group>
      <c-input-text
        v-if="mode === 'paste'"
        v-model:value="pem"
        multiline
        rows="8"
        placeholder="-----BEGIN CERTIFICATE-----"
        data-test-id="input"
      />
      <c-file-upload v-else :title="t('tools.x509-certificate-viewer.upload')" @file-upload="file = $event" />
    </c-card>

    <n-alert v-if="result === false" type="error">
      {{ t('tools.x509-certificate-viewer.invalid') }}
    </n-alert>
    <template v-else-if="result">
      <n-alert v-if="result.length > 1" type="info" mb-3>
        {{ t('tools.x509-certificate-viewer.chain', { count: result.length }) }}
      </n-alert>
      <c-card v-if="paths.length" :title="t('tools.x509-certificate-viewer.diagram')" mb-3>
        <div v-for="(path, pathIndex) in paths" :key="pathIndex" class="chain-path">
          <template v-for="(level, depth) in path" :key="depth">
            <div v-if="depth" flex items-center gap-2 py-1 text-sm>
              <n-icon :size="20" :component="ArrowDown" />
              {{
                t(
                  level.length > 1
                    ? 'tools.x509-certificate-viewer.possibleIssuers'
                    : 'tools.x509-certificate-viewer.issuerLink',
                )
              }}
            </div>
            <div flex flex-wrap justify-center gap-2>
              <a v-for="number in level" :key="number" :href="`#certificate-${number}`" class="chain-node">
                <n-tag type="success" size="small">#{{ number }}</n-tag>
                <span>{{ result[number - 1].name }}</span>
              </a>
            </div>
          </template>
        </div>
      </c-card>
      <c-card v-for="(certificate, index) in result" :id="`certificate-${index + 1}`" :key="index" mb-3>
        <template v-if="result.length > 1">
          <h3 mt-0 break-all>#{{ index + 1 }} · {{ certificate.name }}</h3>
          <p>
            {{
              certificate.issuerMatches.length
                ? t('tools.x509-certificate-viewer.matches', { numbers: '#' + certificate.issuerMatches.join(', #') })
                : t('tools.x509-certificate-viewer.missing')
            }}
          </p>
        </template>
        <div v-for="[field, value] in certificate.entries" :key="field" mb-2>
          <div flex items-center gap-1>
            <label :for="`certificate-${index}-${field}`">
              {{ t(`tools.x509-certificate-viewer.fields.${field}`) }}
            </label>
            <n-tooltip :style="{ maxWidth: 'min(320px, 85vw)' }">
              <template #trigger>
                <button
                  type="button"
                  class="inline-flex cursor-help border-none bg-transparent p-0 text-inherit"
                  :aria-label="t(`tools.x509-certificate-viewer.hints.${field}`)"
                >
                  <n-icon :size="17" :component="InfoCircle" />
                </button>
              </template>
              {{ t(`tools.x509-certificate-viewer.hints.${field}`) }}
            </n-tooltip>
          </div>
          <input-copyable :id="`certificate-${index}-${field}`" :value="value" multiline autosize readonly />
        </div>
      </c-card>
    </template>
  </div>
</template>

<style scoped>
.chain-path {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.chain-path + .chain-path {
  margin-top: 1.25rem;
  padding-top: 1.25rem;
  border-top: 1px solid #8885;
}

.chain-node {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.5rem 0.9rem;
  border: 1px solid #8887;
  border-radius: 6px;
  color: inherit;
  text-decoration: none;
  overflow-wrap: anywhere;
}

.chain-node:hover,
.chain-node:focus-visible {
  border-color: currentColor;
  text-decoration: underline;
}

[id^='certificate-'] {
  scroll-margin-top: 5rem;
}
</style>
