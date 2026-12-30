import { lookup as getMimeTypeFromExtension, extension as lookupExtension } from 'mime-types';
import type { MaybeRef, Ref } from 'vue';
import * as _ from 'es-toolkit/compat';
import { get } from '@vueuse/core';

export {
  getMimeTypeFromBase64,
  getMimeTypeFromExtension,
  getExtensionFromMimeType,
  useDownloadFileFromBase64,
  useDownloadFileFromBase64Refs,
  previewImageFromBase64,
};

const commonMimeTypesSignatures = {
  JVBERi0: 'application/pdf',
  R0lGODdh: 'image/gif',
  R0lGODlh: 'image/gif',
  iVBORw0KGgo: 'image/png',
  '/9j/': 'image/jpeg',
};

function getMimeTypeFromBase64({ base64String }: { base64String: string }) {
  const [, mimeTypeFromBase64] = base64String.match(/data:(.*?);base64/i) ?? [];

  if (mimeTypeFromBase64) {
    return { mimeType: mimeTypeFromBase64 };
  }

  const inferredMimeType = _.find(commonMimeTypesSignatures, (_mimeType, signature) =>
    base64String.startsWith(signature),
  );

  if (inferredMimeType) {
    return { mimeType: inferredMimeType };
  }

  return { mimeType: undefined };
}

function getExtensionFromMimeType(mimeType: string) {
  // image/jpg is not a registered mime type, but it is common in data URIs
  return lookupExtension(mimeType === 'image/jpg' ? 'image/jpeg' : mimeType);
}

function getFileExtensionFromMimeType({
  mimeType,
  defaultExtension = 'txt',
}: {
  mimeType: string | undefined;
  defaultExtension?: string;
}) {
  if (mimeType) {
    return getExtensionFromMimeType(mimeType) || defaultExtension;
  }

  return defaultExtension;
}

function downloadFromBase64({
  sourceValue,
  filename,
  extension,
  fileMimeType,
}: {
  sourceValue: string;
  filename?: string;
  extension?: string;
  fileMimeType?: string;
}) {
  if (sourceValue === '') {
    throw new Error('Base64 string is empty');
  }

  const defaultExtension = extension ?? 'txt';
  const { mimeType } = getMimeTypeFromBase64({ base64String: sourceValue });
  let base64String = sourceValue;
  if (!mimeType) {
    const targetMimeType = fileMimeType ?? (getMimeTypeFromExtension(defaultExtension) || 'application/octet-stream');
    base64String = `data:${targetMimeType};base64,${sourceValue}`;
  }

  const cleanExtension = extension ?? getFileExtensionFromMimeType({ mimeType, defaultExtension });
  let cleanFileName = filename ?? `file.${cleanExtension}`;
  if (extension && !cleanFileName.endsWith(`.${extension}`)) {
    cleanFileName = `${cleanFileName}.${cleanExtension}`;
  }

  const a = document.createElement('a');
  a.href = base64String;
  a.download = cleanFileName;
  a.click();
}

function useDownloadFileFromBase64({
  source,
  filename,
  extension,
}: {
  source: MaybeRef<string>;
  filename?: MaybeRef<string>;
  extension?: MaybeRef<string>;
}) {
  return {
    download() {
      downloadFromBase64({ sourceValue: get(source), filename: get(filename), extension: get(extension) });
    },
  };
}

function previewImageFromBase64(base64String: string): HTMLImageElement {
  if (base64String === '') {
    throw new Error('Base64 string is empty');
  }

  let dataUriBase64String = base64String;
  if (!base64String.startsWith('data:')) {
    const mimeType = getMimeTypeFromBase64({ base64String }).mimeType ?? 'application/octet-stream';
    dataUriBase64String = `data:${mimeType};base64,${base64String}`;
  }

  const img = document.createElement('img');
  img.src = dataUriBase64String;

  const container = document.createElement('div');
  container.appendChild(img);

  const previewContainer = document.getElementById('previewContainer');
  if (previewContainer) {
    previewContainer.innerHTML = '';
    previewContainer.appendChild(container);
  } else {
    throw new Error('Preview container element not found');
  }

  return img;
}

function useDownloadFileFromBase64Refs({
  source,
  filename,
  extension,
}: {
  source: Ref<string>;
  filename?: Ref<string>;
  extension?: Ref<string>;
}) {
  return {
    download() {
      downloadFromBase64({ sourceValue: source.value, filename: filename?.value, extension: extension?.value });
    },
  };
}
