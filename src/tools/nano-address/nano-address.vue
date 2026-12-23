<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { NanoAddressError, decodeAddress, publicKeyToAddress, rawToXno, xnoToRaw } from './nano-address.service';
import type { CKeyValueListItems } from '@/ui/c-key-value-list/c-key-value-list.types';

const { t } = useI18n();

function errorText(error: unknown): string {
  if (error instanceof NanoAddressError) {
    return t(`tools.nano-address.texts.error-${error.code}`);
  }
  return (error as Error).message;
}

const addressInput = ref('nano_3t6k35gi95xu6tergt6p69ck76ogmitsa8mnijtpxm9fkcm736xtoncuohr3');
const decoded = computedAsync(
  async () => {
    if (!addressInput.value.trim()) {
      return { items: [] as CKeyValueListItems, error: '' };
    }
    try {
      const result = await decodeAddress(addressInput.value);
      const items: CKeyValueListItems = [
        { label: t('tools.nano-address.texts.label-valid'), value: t('tools.nano-address.texts.yes') },
        { label: t('tools.nano-address.texts.label-public-key'), value: result.publicKey, showCopyButton: true },
        { label: t('tools.nano-address.texts.label-checksum'), value: result.checksum },
        { label: t('tools.nano-address.texts.label-prefix'), value: `${result.prefix}_` },
        { label: t('tools.nano-address.texts.label-normalized-address'), value: result.address, showCopyButton: true },
      ];
      return { items, error: '' };
    } catch (error) {
      return { items: [] as CKeyValueListItems, error: errorText(error) };
    }
  },
  { items: [] as CKeyValueListItems, error: '' },
);

const publicKeyInput = ref('');
const encoded = computedAsync(
  async () => {
    if (!publicKeyInput.value.trim()) {
      return { address: '', error: '' };
    }
    try {
      return { address: await publicKeyToAddress(publicKeyInput.value), error: '' };
    } catch (error) {
      return { address: '', error: errorText(error) };
    }
  },
  { address: '', error: '' },
);

const rawInput = ref('1000000000000000000000000000000');
const rawAsXno = computed(() => {
  try {
    return rawInput.value.trim() ? rawToXno(rawInput.value) : '';
  } catch {
    return t('tools.nano-address.texts.error-invalid-raw');
  }
});

const xnoInput = ref('0.001');
const xnoAsRaw = computed(() => {
  try {
    return xnoInput.value.trim() ? xnoToRaw(xnoInput.value) : '';
  } catch {
    return t('tools.nano-address.texts.error-invalid-xno');
  }
});
</script>

<template>
  <div>
    <c-card :title="t('tools.nano-address.texts.title-decode')">
      <c-input-text
        v-model:value="addressInput"
        :label="t('tools.nano-address.texts.label-address')"
        placeholder="nano_..."
        clearable
        autocomplete="off"
        autocorrect="off"
        autocapitalize="off"
        spellcheck="false"
        font-mono
        data-test-id="nano-address-input"
      />
      <c-alert v-if="decoded.error" type="error" mt-3 data-test-id="nano-address-error">
        {{ decoded.error }}
      </c-alert>
      <c-key-value-list v-else-if="decoded.items.length" :items="decoded.items" mt-3 data-test-id="nano-address-info" />
    </c-card>

    <c-card :title="t('tools.nano-address.texts.title-encode')" mt-3>
      <c-input-text
        v-model:value="publicKeyInput"
        :label="t('tools.nano-address.texts.label-public-key-hex')"
        :placeholder="t('tools.nano-address.texts.placeholder-public-key-hex')"
        clearable
        spellcheck="false"
        font-mono
      />
      <c-alert v-if="encoded.error" type="error" mt-3>
        {{ encoded.error }}
      </c-alert>
      <c-text-copyable v-else-if="encoded.address" :value="encoded.address" mt-3 font-mono />
    </c-card>

    <c-card :title="t('tools.nano-address.texts.title-units')" mt-3>
      <c-input-text
        v-model:value="rawInput"
        :label="t('tools.nano-address.texts.label-raw')"
        spellcheck="false"
        font-mono
      />
      <c-text-copyable :value="rawAsXno" mt-2 mb-4 font-mono />
      <c-input-text
        v-model:value="xnoInput"
        :label="t('tools.nano-address.texts.label-xno')"
        spellcheck="false"
        font-mono
      />
      <c-text-copyable :value="xnoAsRaw" mt-2 font-mono />
      <div mt-3 op-70>
        {{ t('tools.nano-address.texts.hint-units') }}
      </div>
    </c-card>
  </div>
</template>
