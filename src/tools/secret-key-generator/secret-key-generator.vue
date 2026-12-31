<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { type SecretKeyEncoding, encodeKey, generateKeyBytes } from './secret-key-generator.service';
import { useITStorage } from '@/composable/queryParams';

const { t } = useI18n();

const bits = useITStorage('secret-key-generator:bits', 256);
const encoding = useITStorage<SecretKeyEncoding>('secret-key-generator:encoding', 'hex');

// The key only lives here: it is never stored, nor put in the address.
const keyBytes = shallowRef(generateKeyBytes(bits.value));
const key = computed(() => encodeKey(keyBytes.value, encoding.value));

function refresh() {
  keyBytes.value = generateKeyBytes(bits.value);
}

watch(bits, refresh);
</script>

<template>
  <div>
    <c-select
      v-model:value="bits"
      :label="t('tools.secret-key-generator.texts.label-size')"
      label-position="left"
      label-width="100px"
      :options="
        [128, 192, 256, 384, 512].map((value) => ({
          value,
          label: t('tools.secret-key-generator.texts.label-size-option', { bits: value, bytes: value / 8 }),
        }))
      "
      mb-3
    />
    <c-select
      v-model:value="encoding"
      :label="t('tools.secret-key-generator.texts.label-encoding')"
      label-position="left"
      label-width="100px"
      :options="[
        { value: 'hex', label: 'Hex' },
        { value: 'base64', label: 'Base64' },
        { value: 'base64url', label: 'Base64URL' },
      ]"
      mb-3
    />
    <textarea-copyable :value="key" word-wrap data-test-id="secret-key" mb-3 />
    <div flex justify-center>
      <c-button @click="refresh">
        {{ t('tools.secret-key-generator.texts.button-generate') }}
      </c-button>
    </div>
  </div>
</template>
