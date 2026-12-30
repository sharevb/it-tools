<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { svgToImageUrl } from './svg-previewer.service';

const svgContent = ref<string | undefined>(undefined);
const backgroundColor = ref<string>('#ffffff');
const imageUrl = computed(() => svgToImageUrl(svgContent.value ?? ''));
const invalid = ref(false);
watch(imageUrl, () => (invalid.value = false));

const { t } = useI18n();

function readAsTextAsync(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsText(file);
    reader.onload = () => resolve(reader.result?.toString() ?? '');
    reader.onerror = (error) => reject(error);
  });
}

async function onFileUploaded(uploadedFile: File) {
  svgContent.value = await readAsTextAsync(uploadedFile);
}
</script>

<template>
  <div style="padding: 16px">
    <c-file-upload
      :title="t('tools.svg-previewer.texts.title-upload-a-svg-file')"
      paste-image
      accept=".svg"
      mb-1
      @file-upload="onFileUploaded"
    />

    <c-input-text
      v-model:value="svgContent"
      :title="t('tools.svg-previewer.texts.title-raw-svg-content')"
      rows="6"
      multiline
      :placeholder="t('tools.svg-previewer.texts.placeholder-paste-raw-svg-content-here')"
      mb-1
    />

    <n-form-item :label="t('tools.svg-previewer.texts.label-select-background')" label-placement="left" mb-1>
      <NColorPicker v-model:value="backgroundColor" />
    </n-form-item>

    <NCard :title="t('tools.svg-previewer.texts.title-svg-preview')" style="margin-top: 16px; min-height: 300px">
      <div
        v-if="svgContent"
        :style="{
          backgroundColor,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          width: '100%',
          height: '100%',
          overflow: 'auto',
        }"
      >
        <n-alert v-if="invalid" type="error">{{ t('tools.svg-previewer.texts.tag-invalid-svg') }}</n-alert>
        <img
          v-else
          :src="imageUrl"
          :alt="t('tools.svg-previewer.texts.title-svg-preview')"
          data-test-id="svg-preview"
          style="max-width: 100%"
          @error="invalid = true"
        />
      </div>
      <NEmpty v-else :description="t('tools.svg-previewer.texts.message-no-svg')" />
    </NCard>
  </div>
</template>
