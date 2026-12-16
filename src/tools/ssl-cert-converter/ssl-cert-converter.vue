<script setup lang="ts">
import { Buffer } from 'node:buffer';
import { useI18n } from 'vue-i18n';
import Copy from '~icons/tabler/copy';
import Download from '~icons/tabler/download';
import {
  type ConvertedCertificate,
  convertCertificates,
  getCommonName,
  getDownloadBaseName,
} from './ssl-cert-converter.service';
import { useCopy } from '@/composable/copy';
import { formatBytes } from '@/utils/convert';

const { t } = useI18n();
const { copy } = useCopy();

const inputKeyOrCertificate = ref('');
const fileInput = ref() as Ref<Buffer>;
const passphrase = ref('');
const inputType = ref<'file' | 'content'>('file');
const uploadedFile = ref<{ name: string; size: number } | null>(null);

async function onUpload(file: File) {
  if (file) {
    fileInput.value = Buffer.from(await file.arrayBuffer());
    uploadedFile.value = { name: file.name, size: file.size };
    inputKeyOrCertificate.value = '';
  }
}

function downloadFile(data: ArrayBuffer | Buffer | string, fileName: string, fileType?: string) {
  const blob = new Blob([typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data)], {
    type: fileType || 'application/octet-stream',
  });
  const downloadUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = downloadUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  URL.revokeObjectURL(downloadUrl);
}

const convertedCertificates = computed(() => {
  const inputContent = inputKeyOrCertificate.value;
  const file = fileInput.value;
  let inputKeyOrCertificateValue: string | Buffer = '';
  if (inputType.value === 'file' && file) {
    inputKeyOrCertificateValue = file;
  } else if (inputType.value === 'content' && inputContent) {
    inputKeyOrCertificateValue = inputContent;
  }

  if (!inputKeyOrCertificateValue) {
    return null;
  }

  const converted = convertCertificates(inputKeyOrCertificateValue, passphrase.value);
  return converted?.length ? converted : null;
});

const hasInput = computed(() =>
  inputType.value === 'file' ? Boolean(uploadedFile.value) : inputKeyOrCertificate.value.trim() !== '',
);

const status = computed(() => {
  if (!hasInput.value) {
    return null;
  }

  const file = inputType.value === 'file' && uploadedFile.value ? uploadedFile.value : null;
  const source = file ? `${file.name} (${formatBytes(file.size)})` : '';
  const count = convertedCertificates.value?.length ?? 0;

  if (count === 0) {
    return {
      type: 'error' as const,
      title: file
        ? t('tools.ssl-cert-converter.texts.status-file-unreadable', { file: source })
        : t('tools.ssl-cert-converter.texts.status-content-unreadable'),
      message: t('tools.ssl-cert-converter.texts.status-unreadable-hint'),
    };
  }

  return {
    type: 'success' as const,
    title: file
      ? t('tools.ssl-cert-converter.texts.status-file-loaded', { file: source })
      : t('tools.ssl-cert-converter.texts.status-content-loaded'),
    message: foundMessage(convertedCertificates.value ?? []),
  };
});

/**
 * The passphrase field appears once the input turns out to need one, and then stays: when nothing could be read, or
 * when a PEM key is encrypted (the certificate next to it can be read, so the status is not an error then).
 */
const showPassphrase = ref(false);
watch(
  () => status.value?.type === 'error' || Boolean(convertedCertificates.value?.some((entry) => entry.keyEncrypted)),
  (needed) => {
    if (needed) {
      showPassphrase.value = true;
    }
  },
);

interface DownloadOption {
  extension: string;
  data: ArrayBuffer | Buffer | string;
  mimeType?: string;
}

interface OutputBlock {
  id: 'certificate-pem' | 'key-pem' | 'chain-pem';
  label: string;
  /** Short line shown above the content, e.g. the certificates of a chain. */
  summary?: string;
  text: string;
  downloads: DownloadOption[];
}

/** "2 certificates found · 1 private key": what the input turned out to contain. */
function foundMessage(entries: ConvertedCertificate[]) {
  const certificates = entries.filter((entry) => entry.pem).length;
  const keys = entries.filter((entry) => entry.key).length;
  const parts = [];
  if (certificates || !keys) {
    parts.push(t('tools.ssl-cert-converter.texts.status-entries-found', { count: certificates }, certificates));
  }
  if (keys) {
    parts.push(t('tools.ssl-cert-converter.texts.status-keys-found', { count: keys }, keys));
  }
  return parts.join(' · ');
}

/**
 * Title of a converted entry: the certificate's CN, else its keystore alias, else the uploaded file name.
 * A private key without certificate is titled as such.
 */
function titleOf(cert: ConvertedCertificate) {
  if (!cert.pem && cert.key) {
    return t('tools.ssl-cert-converter.texts.label-private-key');
  }
  const alias = cert.alias && cert.alias !== '#default' ? cert.alias : null;
  const fileName = inputType.value === 'file' ? uploadedFile.value?.name : null;
  return getCommonName(cert.pem) ?? alias ?? fileName ?? t('tools.ssl-cert-converter.texts.label-untitled-certificate');
}

/** Keystore alias, shown next to the title only when it adds something (JKS stores). */
function aliasOf(cert: ConvertedCertificate) {
  return cert.alias && cert.alias !== '#default' && cert.alias !== titleOf(cert) ? cert.alias : null;
}

/**
 * The outputs of one entry: one block per distinct content, each downloadable under its usual extensions.
 * DER is the same certificate in binary form, so it is a download of the certificate block, not a block of its own.
 */
function blocksOf(cert: ConvertedCertificate): OutputBlock[] {
  const blocks: OutputBlock[] = [];
  if (cert.pem) {
    const downloads: DownloadOption[] = [
      { extension: '.crt', data: cert.pem, mimeType: 'application/x-x509-ca-cert' },
      { extension: '.pem', data: cert.pem, mimeType: 'application/x-pem-file' },
    ];
    if (cert.der) {
      downloads.push({
        extension: '.der',
        data: cert.der,
        mimeType: 'application/x-x509-ca-cert',
      });
    }
    blocks.push({
      id: 'certificate-pem',
      label: t('tools.ssl-cert-converter.texts.label-certificate-pem'),
      text: cert.pem,
      downloads,
    });
  }
  if (cert.key) {
    blocks.push({
      id: 'key-pem',
      label: t('tools.ssl-cert-converter.texts.label-key-pem'),
      summary: cert.keyEncrypted ? t('tools.ssl-cert-converter.texts.key-encrypted-hint') : undefined,
      text: cert.key,
      downloads: [
        { extension: '.key', data: cert.key, mimeType: 'application/x-pem-file' },
        { extension: '.key.pem', data: cert.key, mimeType: 'application/x-pem-file' },
      ],
    });
  }
  if (cert.chain.length) {
    const chain = cert.chain.join('');
    blocks.push({
      id: 'chain-pem',
      label: t('tools.ssl-cert-converter.texts.label-chain', { count: cert.chain.length }, cert.chain.length),
      summary: cert.chain.map((certificate) => getCommonName(certificate) ?? '?').join(' → '),
      text: chain,
      downloads: [
        { extension: '.chain.pem', data: chain, mimeType: 'application/x-pem-file' },
        ...(cert.pem
          ? [{ extension: '.fullchain.pem', data: cert.pem + chain, mimeType: 'application/x-pem-file' }]
          : []),
      ],
    });
  }
  return blocks;
}

/** Downloads are named after the certificate; a key without certificate after the uploaded file. */
function downloadBaseNameOf(cert: ConvertedCertificate, fileName: string | null | undefined) {
  if (!cert.pem) {
    return getDownloadBaseName(fileName ? '#default' : 'private-key', fileName);
  }
  return getDownloadBaseName(titleOf(cert), fileName);
}

function downloadBlock(cert: ConvertedCertificate, download: DownloadOption) {
  const fileName = inputType.value === 'file' ? uploadedFile.value?.name : null;
  downloadFile(download.data, `${downloadBaseNameOf(cert, fileName)}${download.extension}`, download.mimeType);
}

function downloadMenuOf(block: OutputBlock) {
  return block.downloads.map(({ extension }) => ({ label: extension, key: extension }));
}

function onDownloadSelect(cert: ConvertedCertificate, block: OutputBlock, extension: string) {
  const download = block.downloads.find((option) => option.extension === extension);
  if (download) {
    downloadBlock(cert, download);
  }
}
</script>

<template>
  <div>
    <c-card :title="t('tools.ssl-cert-converter.texts.title-input')">
      <n-radio-group v-model:value="inputType" name="radiogroup" mb-2 flex justify-center>
        <n-space>
          <n-radio value="file" :label="t('tools.ssl-cert-converter.texts.label-file')" />
          <n-radio value="content" :label="t('tools.ssl-cert-converter.texts.label-content')" />
        </n-space>
      </n-radio-group>

      <c-file-upload
        v-if="inputType === 'file'"
        :title="t('tools.ssl-cert-converter.texts.title-drag-and-drop-a-pem-der-jks-or-pkcs-12-file-here')"
        @file-upload="onUpload"
      />

      <c-input-text
        v-if="inputType === 'content'"
        v-model:value="inputKeyOrCertificate"
        :label="t('tools.ssl-cert-converter.texts.label-paste-your-certificate-store')"
        :placeholder="t('tools.ssl-cert-converter.texts.placeholder-your-certificate-store')"
        multiline
        rows="8"
        data-test-id="input"
      />

      <c-alert v-if="status" :type="status.type" :title="status.title" mt-3 data-test-id="status">
        {{ status.message }}
      </c-alert>

      <c-input-text
        v-if="showPassphrase"
        v-model:value="passphrase"
        :label="t('tools.ssl-cert-converter.texts.label-passphrase-for-encrypted-certificate-store')"
        :placeholder="t('tools.ssl-cert-converter.texts.placeholder-passphrase-for-encrypted-certificate-store')"
        type="password"
        mt-3
        data-test-id="pass"
      />
    </c-card>

    <n-divider />

    <c-alert v-if="!hasInput">
      {{ t('tools.ssl-cert-converter.texts.tag-please-provide-an-input') }}
    </c-alert>

    <div v-for="(cert, ix) in convertedCertificates" :key="ix" mb-6>
      <h3 mb-2 mt-0 data-test-id="certificate-title">
        {{ titleOf(cert) }}
        <span v-if="aliasOf(cert)" text-sm font-normal op-60>({{ aliasOf(cert) }})</span>
      </h3>

      <c-card flex flex-col gap-4>
        <c-collapse v-for="block in blocksOf(cert)" :key="block.id" :data-test-id="`block-${block.id}`">
          <template #title>
            <div ml-2 flex flex-1 items-center justify-between gap-2>
              <span font-bold>{{ block.label }}</span>

              <div flex gap-2 @click.stop>
                <c-tooltip
                  v-if="block.downloads.length === 1"
                  :tooltip="t('textareaCopyable.download')"
                  position="left"
                >
                  <c-button
                    circle
                    :aria-label="t('textareaCopyable.download')"
                    :data-test-id="`download-${block.id}`"
                    @click="downloadBlock(cert, block.downloads[0])"
                  >
                    <n-icon size="20" :component="Download" />
                  </c-button>
                </c-tooltip>
                <n-dropdown
                  v-else
                  :options="downloadMenuOf(block)"
                  trigger="click"
                  @select="(extension: string) => onDownloadSelect(cert, block, extension)"
                >
                  <c-button circle :aria-label="t('textareaCopyable.download')" :data-test-id="`download-${block.id}`">
                    <n-icon size="20" :component="Download" />
                  </c-button>
                </n-dropdown>

                <c-tooltip :tooltip="t('textareaCopyable.copy')" position="left">
                  <c-button
                    circle
                    :aria-label="t('textareaCopyable.copy')"
                    :data-test-id="`copy-${block.id}`"
                    @click="copy(block.text)"
                  >
                    <n-icon size="20" :component="Copy" />
                  </c-button>
                </c-tooltip>
              </div>
            </div>
          </template>

          <div v-if="block.summary" mb-2 text-sm op-70 :data-test-id="`summary-${block.id}`">
            {{ block.summary }}
          </div>
          <textarea-copyable :value="block.text" copy-placement="none" word-wrap />
        </c-collapse>
      </c-card>
    </div>
  </div>
</template>
