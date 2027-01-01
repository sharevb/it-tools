<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import {
  type MlDsaParameterSet,
  generateKeyPair,
  mlDsaParameterSets,
  signMessage,
  verifyMessage,
} from './ml-dsa-keys-signatures.service';
import { useITStorage } from '@/composable/queryParams';

const { t } = useI18n();

const parameterSet = useITStorage<MlDsaParameterSet>('ml-dsa-keys-signatures:parameter-set', 'ML-DSA-65');

// The keys only live here: they are never stored, nor put in the address.
const publicKey = ref('');
const privateKey = ref('');
const message = ref('');
const signature = ref('');
const signError = ref('');

function refreshKeys() {
  const keys = generateKeyPair(parameterSet.value);
  publicKey.value = keys.publicKey;
  privateKey.value = keys.privateKey;
  signature.value = '';
}

function sign() {
  signError.value = '';
  try {
    signature.value = signMessage(message.value, privateKey.value);
  } catch (e: any) {
    signature.value = '';
    signError.value = e.toString();
  }
}

const verification = computed(() => {
  if (!signature.value.trim() || !publicKey.value.trim()) {
    return undefined;
  }
  try {
    return { valid: verifyMessage(message.value, signature.value, publicKey.value), error: '' };
  } catch (e: any) {
    return { valid: false, error: e.toString() };
  }
});

watch(parameterSet, refreshKeys);
watch(privateKey, () => {
  signError.value = '';
});
refreshKeys();
</script>

<template>
  <div>
    <c-select
      v-model:value="parameterSet"
      :label="t('tools.ml-dsa-keys-signatures.texts.label-parameter-set')"
      label-position="left"
      :options="mlDsaParameterSets.map((value) => ({ value, label: value }))"
      mb-3
    />
    <div mb-3 flex justify-center>
      <c-button @click="refreshKeys">
        {{ t('tools.ml-dsa-keys-signatures.texts.button-generate') }}
      </c-button>
    </div>

    <c-input-text
      v-model:value="privateKey"
      :label="t('tools.ml-dsa-keys-signatures.texts.label-private-key')"
      multiline
      monospace
      raw-text
      rows="4"
      test-id="private-key"
      mb-3
    />
    <c-input-text
      v-model:value="publicKey"
      :label="t('tools.ml-dsa-keys-signatures.texts.label-public-key')"
      multiline
      monospace
      raw-text
      rows="6"
      test-id="public-key"
      mb-3
    />
    <c-input-text
      v-model:value="message"
      :label="t('tools.ml-dsa-keys-signatures.texts.label-message')"
      multiline
      raw-text
      rows="3"
      test-id="message"
      mb-3
    />
    <div mb-3 flex justify-center>
      <c-button @click="sign">
        {{ t('tools.ml-dsa-keys-signatures.texts.button-sign') }}
      </c-button>
    </div>
    <c-alert v-if="signError" type="error" mb-3>
      {{ signError }}
    </c-alert>

    <c-input-text
      v-model:value="signature"
      :label="t('tools.ml-dsa-keys-signatures.texts.label-signature')"
      multiline
      monospace
      raw-text
      rows="6"
      test-id="signature"
      mb-3
    />
    <c-alert v-if="verification" :type="verification.valid ? 'success' : 'error'" data-test-id="verification">
      {{
        verification.error ||
        (verification.valid
          ? t('tools.ml-dsa-keys-signatures.texts.text-valid')
          : t('tools.ml-dsa-keys-signatures.texts.text-invalid'))
      }}
    </c-alert>
  </div>
</template>
