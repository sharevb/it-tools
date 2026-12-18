<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { decodeMatterQrPayload, formatHex, formatManualPairingCode } from './matter-qr-code-decoder.service';
import type { CKeyValueListItems } from '@/ui/c-key-value-list/c-key-value-list.types';
import { useQueryParam } from '@/composable/queryParams';

const { t } = useI18n();

const input = useQueryParam({ tool: 'matter-qr', name: 'payload', defaultValue: 'MT:-24J0AFN00KA0648G00' });

const decoded = computed(() => {
  if (!input.value.trim()) {
    return { payloads: [], error: '' };
  }
  try {
    return { payloads: decodeMatterQrPayload(input.value), error: '' };
  } catch (error: any) {
    return { payloads: [], error: error.message as string };
  }
});

const results = computed(() =>
  decoded.value.payloads.map((payload) => {
    const items: CKeyValueListItems = [
      {
        label: t('tools.matter-qr-code-decoder.texts.label-manual-pairing-code'),
        value: formatManualPairingCode(payload.manualPairingCode),
        showCopyButton: true,
      },
      {
        label: t('tools.matter-qr-code-decoder.texts.label-long-manual-pairing-code'),
        value: payload.longManualPairingCode ? formatManualPairingCode(payload.longManualPairingCode) : null,
        hideOnNil: true,
        showCopyButton: true,
      },
      {
        label: t('tools.matter-qr-code-decoder.texts.label-passcode'),
        value: String(payload.passcode).padStart(8, '0'),
        showCopyButton: true,
      },
      {
        label: t('tools.matter-qr-code-decoder.texts.label-discriminator'),
        value: `${payload.discriminator} (${formatHex(payload.discriminator, 3)})`,
        showCopyButton: true,
      },
      {
        label: t('tools.matter-qr-code-decoder.texts.label-short-discriminator'),
        value: `${payload.shortDiscriminator} (${formatHex(payload.shortDiscriminator, 1)})`,
      },
      {
        label: t('tools.matter-qr-code-decoder.texts.label-vendor-id'),
        value: `${payload.vendorId} (${formatHex(payload.vendorId, 4)})${
          payload.vendorId >= 0xfff1 && payload.vendorId <= 0xfff4
            ? ` - ${t('tools.matter-qr-code-decoder.texts.test-vendor')}`
            : ''
        }`,
        showCopyButton: true,
      },
      {
        label: t('tools.matter-qr-code-decoder.texts.label-product-id'),
        value: `${payload.productId} (${formatHex(payload.productId, 4)})`,
        showCopyButton: true,
      },
      {
        label: t('tools.matter-qr-code-decoder.texts.label-commissioning-flow'),
        value: `${payload.commissioningFlowName} (${payload.commissioningFlow})`,
      },
      {
        label: t('tools.matter-qr-code-decoder.texts.label-discovery-capabilities'),
        value: `${payload.discoveryCapabilityNames.join(', ') || t('tools.matter-qr-code-decoder.texts.none')} (${formatHex(payload.discoveryCapabilities, 2)})`,
      },
      {
        label: t('tools.matter-qr-code-decoder.texts.label-version'),
        value: payload.version,
      },
      {
        label: t('tools.matter-qr-code-decoder.texts.label-raw-payload'),
        value: payload.rawHex,
        showCopyButton: true,
      },
    ];
    return { payload, items };
  }),
);
</script>

<template>
  <div>
    <c-card>
      <c-input-text
        v-model:value="input"
        :label="t('tools.matter-qr-code-decoder.texts.label-matter-qr-code-payload')"
        :placeholder="t('tools.matter-qr-code-decoder.texts.placeholder-matter-qr-code-payload')"
        clearable
        autocomplete="off"
        autocorrect="off"
        autocapitalize="off"
        spellcheck="false"
        font-mono
        data-test-id="matter-input"
      />
      <div mt-2 op-70>
        {{ t('tools.matter-qr-code-decoder.texts.hint-qr-code-decoder') }}
        <c-link to="/qr-code-decoder">
          {{ t('tools.matter-qr-code-decoder.texts.link-qr-code-decoder') }}
        </c-link>
      </div>
    </c-card>

    <c-alert v-if="decoded.error" type="error" mt-3 data-test-id="matter-error">
      {{ decoded.error }}
    </c-alert>

    <c-card
      v-for="(result, index) in results"
      :key="index"
      :title="results.length > 1 ? t('tools.matter-qr-code-decoder.texts.title-device', [index + 1]) : undefined"
      mt-3
    >
      <c-alert v-for="warning in result.payload.warnings" :key="warning" type="warning" mb-3>
        {{ warning }}
      </c-alert>

      <c-key-value-list :items="result.items" data-test-id="matter-info" />

      <template v-if="result.payload.optionalData.length">
        <n-divider>{{ t('tools.matter-qr-code-decoder.texts.title-optional-data') }}</n-divider>
        <c-key-value-list
          :items="
            result.payload.optionalData.map((element) => ({
              label: `${element.name} [${element.type}]`,
              value: element.value,
              showCopyButton: true,
            }))
          "
        />
      </template>
    </c-card>
  </div>
</template>
