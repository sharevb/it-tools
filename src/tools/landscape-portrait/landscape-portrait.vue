<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useMessage } from 'naive-ui';
import { Download, Refresh } from '@vicons/tabler';
import { useITStorage } from '@/composable/queryParams';
import {
  type FillMode,
  type Size,
  getColorSplit,
  getGapAxis,
  getOrientedPresetSize,
  getPlacement,
  getStretchSegments,
  getSwappedSize,
  sanitizeSize,
  blurPixels,
} from './landscape-portrait.service';

const { t } = useI18n();
const message = useMessage();

const POST_SHORT = 1080;
const POST_LONG = 1350;
const WIDE_SHORT = 1080;
const WIDE_LONG = 1920;
const PREVIEW_MAX_SIDE = 1100;

type SizeOption = 'swap' | 'post' | 'wide' | 'custom';

// Photo state (never persisted)
const imageSrc = ref<string | null>(null);
const photoImage = ref<HTMLImageElement | null>(null);
const fileBaseName = ref('photo');
const naturalSize = ref<Size>({ width: 0, height: 0 });

// Persisted settings
const sizeOption = useITStorage<SizeOption>('landscape-portrait:size-option', 'swap');
const customWidth = useITStorage<number>('landscape-portrait:custom-width', 1080);
const customHeight = useITStorage<number>('landscape-portrait:custom-height', 1350);
const fillMode = useITStorage<FillMode>('landscape-portrait:fill-mode', 'blur');
const blurRadiusPercent = useITStorage<number>('landscape-portrait:blur-radius', 3);
const colorA = useITStorage<string>('landscape-portrait:color-a', '#8ec5e8');
const colorB = useITStorage<string>('landscape-portrait:color-b', '#3f7d3a');
const stretchDepthPercent = useITStorage<number>('landscape-portrait:stretch-depth', 6.25);
const position = useITStorage<number>('landscape-portrait:position', 50);
const format = useITStorage<'png' | 'jpeg'>('landscape-portrait:format', 'png');
const quality = useITStorage<number>('landscape-portrait:quality', 92);

const isExporting = ref(false);
const previewCanvas = ref<HTMLCanvasElement | null>(null);

const isSquareSource = computed(
  () => naturalSize.value.width === naturalSize.value.height && naturalSize.value.width > 0,
);

const postSize = computed(() =>
  getOrientedPresetSize({ photo: naturalSize.value, short: POST_SHORT, long: POST_LONG }),
);
const wideSize = computed(() =>
  getOrientedPresetSize({ photo: naturalSize.value, short: WIDE_SHORT, long: WIDE_LONG }),
);

const sizeOptions = computed(() => [
  { label: t('tools.landscape-portrait.texts.size-swap'), value: 'swap' },
  {
    label: t('tools.landscape-portrait.texts.size-post', {
      width: postSize.value.width,
      height: postSize.value.height,
    }),
    value: 'post',
  },
  {
    label: t('tools.landscape-portrait.texts.size-wide', {
      width: wideSize.value.width,
      height: wideSize.value.height,
    }),
    value: 'wide',
  },
  { label: t('tools.landscape-portrait.texts.size-custom'), value: 'custom' },
]);

const fillOptions = computed(() => [
  { label: t('tools.landscape-portrait.texts.fill-blur'), value: 'blur' },
  { label: t('tools.landscape-portrait.texts.fill-color'), value: 'color' },
  { label: t('tools.landscape-portrait.texts.fill-stretch'), value: 'stretch' },
  { label: t('tools.landscape-portrait.texts.fill-crop'), value: 'crop' },
]);

const outputSize = computed<Size>(() => {
  switch (sizeOption.value) {
    case 'swap':
      return getSwappedSize(naturalSize.value);
    case 'post':
      return postSize.value;
    case 'wide':
      return wideSize.value;
    case 'custom':
    default:
      return sanitizeSize({ width: customWidth.value, height: customHeight.value });
  }
});

const positionRatio = computed(() => position.value / 100);

const gapAxis = computed(() =>
  getGapAxis({ photo: naturalSize.value, output: outputSize.value, position: positionRatio.value }),
);

const colorLabels = computed(() =>
  gapAxis.value === 'vertical'
    ? { a: t('tools.landscape-portrait.texts.top-color'), b: t('tools.landscape-portrait.texts.bottom-color') }
    : { a: t('tools.landscape-portrait.texts.left-color'), b: t('tools.landscape-portrait.texts.right-color') },
);

const positionLabel = computed(() =>
  fillMode.value === 'crop'
    ? t('tools.landscape-portrait.texts.part-to-keep')
    : t('tools.landscape-portrait.texts.photo-position'),
);

function resetPositionAndFormatFor(file: File) {
  position.value = 50;
  format.value = file.type === 'image/jpeg' ? 'jpeg' : 'png';
}

function onUpload(file: File) {
  const reader = new FileReader();
  reader.onload = (e) => {
    const result = e.target?.result;
    if (typeof result !== 'string') {
      return;
    }
    const img = new Image();
    img.onload = () => {
      naturalSize.value = { width: img.naturalWidth, height: img.naturalHeight };
      photoImage.value = img;
      imageSrc.value = result;
      resetPositionAndFormatFor(file);
      nextTick(() => schedulePreview());
    };
    img.onerror = () => {
      message.error(t('tools.landscape-portrait.texts.error-open'));
    };
    img.src = result;
  };
  reader.onerror = () => {
    message.error(t('tools.landscape-portrait.texts.error-open'));
  };

  let baseName = file.name || 'photo';
  if (baseName.includes('.')) {
    baseName = baseName.substring(0, baseName.lastIndexOf('.'));
  }
  fileBaseName.value = baseName || 'photo';

  reader.readAsDataURL(file);
}

function changePhoto() {
  imageSrc.value = null;
  photoImage.value = null;
}

function drawCoveringBlur(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  photo: Size,
  w: number,
  h: number,
  pos: number,
) {
  const radius = (blurRadiusPercent.value / 100) * w;

  if (radius < 1) {
    const cover = getPlacement({ photo, output: { width: w, height: h }, mode: 'crop', position: pos });
    ctx.drawImage(img, cover.x, cover.y, cover.width, cover.height);
    return;
  }

  const smallScale = Math.min(1, 8 / radius, Math.sqrt(1_200_000 / (w * h)));
  const smallWidth = Math.max(1, Math.round(w * smallScale));
  const smallHeight = Math.max(1, Math.round(h * smallScale));

  const smallCanvas = document.createElement('canvas');
  smallCanvas.width = smallWidth;
  smallCanvas.height = smallHeight;
  const smallCtx = smallCanvas.getContext('2d');
  if (!smallCtx) {
    return;
  }

  const cover = getPlacement({
    photo,
    output: { width: smallWidth, height: smallHeight },
    mode: 'crop',
    position: pos,
  });
  smallCtx.drawImage(img, cover.x, cover.y, cover.width, cover.height);

  const imageData = smallCtx.getImageData(0, 0, smallWidth, smallHeight);
  const smallRadius = Math.max(1, Math.round(radius * smallScale));
  blurPixels({ data: imageData.data, width: smallWidth, height: smallHeight, radius: smallRadius });
  smallCtx.putImageData(imageData, 0, 0);

  ctx.drawImage(smallCanvas, 0, 0, smallWidth, smallHeight, 0, 0, w, h);
}

function render(canvas: HTMLCanvasElement, renderScale: number) {
  const img = photoImage.value;
  if (!img) {
    return;
  }

  const output = outputSize.value;
  const w = Math.max(1, Math.round(output.width * renderScale));
  const h = Math.max(1, Math.round(output.height * renderScale));
  canvas.width = w;
  canvas.height = h;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, w, h);

  if (format.value === 'jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
  }

  const photo = naturalSize.value;
  const scaledOutput = { width: w, height: h };
  const pos = positionRatio.value;
  const mode = fillMode.value;

  if (mode === 'crop') {
    const placement = getPlacement({ photo, output: scaledOutput, mode: 'crop', position: pos });
    ctx.drawImage(img, placement.x, placement.y, placement.width, placement.height);
    return;
  }

  if (mode === 'blur') {
    drawCoveringBlur(ctx, img, photo, scaledOutput.width, scaledOutput.height, pos);
    const placement = getPlacement({ photo, output: scaledOutput, mode: 'blur', position: pos });
    ctx.drawImage(img, placement.x, placement.y, placement.width, placement.height);
    return;
  }

  if (mode === 'color') {
    const split = getColorSplit({ photo, output: scaledOutput, position: pos });
    ctx.fillStyle = colorA.value;
    if (split.axis === 'vertical') {
      ctx.fillRect(0, 0, w, split.at);
    } else {
      ctx.fillRect(0, 0, split.at, h);
    }
    ctx.fillStyle = colorB.value;
    if (split.axis === 'vertical') {
      ctx.fillRect(0, split.at, w, h - split.at);
    } else {
      ctx.fillRect(split.at, 0, w - split.at, h);
    }
    const placement = getPlacement({ photo, output: scaledOutput, mode: 'color', position: pos });
    ctx.drawImage(img, placement.x, placement.y, placement.width, placement.height);
    return;
  }

  // stretch
  const { isVertical, segments } = getStretchSegments({
    photo,
    output: scaledOutput,
    depth: stretchDepthPercent.value / 100,
    position: pos,
  });
  for (const segment of segments) {
    const [sourceFrom, sourceTo] = segment.source;
    const [targetFrom, targetTo] = segment.target;
    if (isVertical) {
      ctx.drawImage(img, 0, sourceFrom, photo.width, sourceTo - sourceFrom, 0, targetFrom, w, targetTo - targetFrom);
    } else {
      ctx.drawImage(img, sourceFrom, 0, sourceTo - sourceFrom, photo.height, targetFrom, 0, targetTo - targetFrom, h);
    }
  }
}

let previewFrame = 0;
function schedulePreview() {
  cancelAnimationFrame(previewFrame);
  previewFrame = requestAnimationFrame(() => {
    if (!previewCanvas.value || !photoImage.value) {
      return;
    }
    const output = outputSize.value;
    const previewScale = Math.min(1, PREVIEW_MAX_SIDE / Math.max(output.width, output.height));
    render(previewCanvas.value, previewScale);
  });
}

watch(
  [
    sizeOption,
    customWidth,
    customHeight,
    fillMode,
    blurRadiusPercent,
    colorA,
    colorB,
    stretchDepthPercent,
    position,
    format,
  ],
  () => schedulePreview(),
);

function getOutputSuffix(size: Size): 'portrait' | 'landscape' | 'converted' {
  if (size.height > size.width) {
    return 'portrait';
  }
  if (size.width > size.height) {
    return 'landscape';
  }
  return 'converted';
}

async function downloadImage() {
  if (!photoImage.value) {
    return;
  }
  isExporting.value = true;

  try {
    const canvas = document.createElement('canvas');
    render(canvas, 1);

    const mime = format.value === 'jpeg' ? 'image/jpeg' : 'image/png';
    const qualityValue = format.value === 'jpeg' ? quality.value / 100 : undefined;

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, mime, qualityValue);
    });

    if (!blob) {
      message.error(t('tools.landscape-portrait.texts.error-export'));
      return;
    }

    const extension = format.value === 'jpeg' ? 'jpg' : 'png';
    const suffix = getOutputSuffix(outputSize.value);
    const objectUrl = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = `${fileBaseName.value}-${suffix}.${extension}`;
    link.click();

    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  } catch {
    message.error(t('tools.landscape-portrait.texts.error-export'));
  } finally {
    isExporting.value = false;
  }
}
</script>

<template>
  <div>
    <c-card v-if="!imageSrc">
      <div flex flex-col items-center justify-center gap-6 py-12>
        <c-file-upload
          accept="image/*"
          paste-image
          :title="t('tools.landscape-portrait.texts.drag-drop')"
          w-full
          @file-upload="onUpload"
        />
      </div>
    </c-card>

    <n-grid v-else cols="1 900:12" x-gap="24" y-gap="24">
      <n-gi span="1 900:5">
        <c-card>
          <div flex flex-col items-center gap-4>
            <div flex items-center justify-between w-full>
              <div text-lg font-bold class="max-w-220px truncate">
                {{ fileBaseName }}
              </div>
              <c-button type="warning" size="small" @click="changePhoto">
                <n-icon :component="Refresh" class="mr-1" />
                {{ t('tools.landscape-portrait.texts.change-image') }}
              </c-button>
            </div>

            <canvas ref="previewCanvas" class="preview-canvas" w-full />

            <div text-center text-xs text-gray-400>
              {{ naturalSize.width }} × {{ naturalSize.height }} → {{ outputSize.width }} × {{ outputSize.height }}
            </div>
          </div>
        </c-card>
      </n-gi>

      <n-gi span="1 900:7">
        <c-card>
          <div flex flex-col gap-6>
            <n-form label-placement="left" label-width="140" label-align="right">
              <n-form-item :label="t('tools.landscape-portrait.texts.size')">
                <c-select v-model:value="sizeOption" :options="sizeOptions" w-full />
              </n-form-item>

              <n-form-item v-if="sizeOption === 'swap' && isSquareSource">
                <div text-sm text-gray-400>
                  {{ t('tools.landscape-portrait.texts.already-square') }}
                </div>
              </n-form-item>

              <n-form-item v-if="sizeOption === 'custom'" :label="t('tools.landscape-portrait.texts.width')">
                <n-input-number v-model:value="customWidth" :min="1" :max="12000" w-full />
              </n-form-item>
              <n-form-item v-if="sizeOption === 'custom'" :label="t('tools.landscape-portrait.texts.height')">
                <n-input-number v-model:value="customHeight" :min="1" :max="12000" w-full />
              </n-form-item>

              <n-form-item :label="t('tools.landscape-portrait.texts.fill')">
                <c-select v-model:value="fillMode" :options="fillOptions" w-full />
              </n-form-item>

              <n-form-item v-if="fillMode === 'blur'" :label="t('tools.landscape-portrait.texts.blur-radius')">
                <div w-full flex items-center gap-4>
                  <n-slider v-model:value="blurRadiusPercent" :min="0" :max="10" :step="0.5" class="flex-1" />
                  <span w-60px text-right font-mono
                    >{{ Math.round((blurRadiusPercent / 100) * outputSize.width) }}px</span
                  >
                </div>
              </n-form-item>

              <template v-if="fillMode === 'color'">
                <n-form-item :label="colorLabels.a">
                  <n-color-picker v-model:value="colorA" :modes="['hex'] as any" w-full />
                </n-form-item>
                <n-form-item :label="colorLabels.b">
                  <n-color-picker v-model:value="colorB" :modes="['hex'] as any" w-full />
                </n-form-item>
              </template>

              <n-form-item v-if="fillMode === 'stretch'" :label="t('tools.landscape-portrait.texts.stretch-depth')">
                <div w-full flex items-center gap-4>
                  <n-slider v-model:value="stretchDepthPercent" :min="0.25" :max="25" :step="0.25" class="flex-1" />
                  <span w-60px text-right font-mono>
                    {{ Math.round((stretchDepthPercent / 100) * Math.min(naturalSize.width, naturalSize.height)) }}px
                  </span>
                </div>
              </n-form-item>

              <n-form-item :label="positionLabel">
                <div w-full flex items-center gap-4>
                  <n-slider v-model:value="position" :min="0" :max="100" :step="1" class="flex-1" />
                  <span w-50px text-right font-mono>{{ position }}%</span>
                </div>
              </n-form-item>
            </n-form>

            <n-divider class="my-2" />

            <n-form label-placement="left" label-width="140" label-align="right">
              <n-form-item :label="t('tools.landscape-portrait.texts.format')">
                <c-select
                  v-model:value="format"
                  :options="[
                    { label: 'PNG', value: 'png' },
                    { label: 'JPEG', value: 'jpeg' },
                  ]"
                  w-full
                />
              </n-form-item>

              <n-form-item v-if="format === 'jpeg'" :label="t('tools.landscape-portrait.texts.quality')">
                <div w-full flex items-center gap-4>
                  <n-slider v-model:value="quality" :min="50" :max="100" :step="1" class="flex-1" />
                  <span w-50px text-right font-mono>{{ quality }}%</span>
                </div>
              </n-form-item>
            </n-form>

            <c-button type="primary" size="large" :disabled="isExporting" class="mt-4 w-full" @click="downloadImage">
              <n-icon :component="Download" class="mr-2 text-lg" />
              {{ t('tools.landscape-portrait.texts.download') }}
            </c-button>
          </div>
        </c-card>
      </n-gi>
    </n-grid>
  </div>
</template>

<style lang="less" scoped>
.preview-canvas {
  max-width: 100%;
  height: auto;
  border-radius: 8px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.15);
}
</style>
