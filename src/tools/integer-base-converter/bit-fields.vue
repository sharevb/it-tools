<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useThemeVars } from 'naive-ui';
import {
  type BitField,
  type IgnoredReason,
  extractBitField,
  formatBitFieldBinary,
  getBitCoverage,
  getBitFieldLabel,
  getBitFieldShortLabel,
  getDisplayedBitCount,
  getOverlappingFields,
  isSingleBit,
  parseBitPositions,
  removeBitPositionToken,
  toggleBitPosition,
  toggleBitRange,
} from './bit-fields.model';
import { convertBase } from './integer-base-converter.model';
import { useCopy } from '@/composable/copy';
import { useQueryParamOrStorage } from '@/composable/queryParams';
import { useStyleStore } from '@/stores/style.store';

const props = defineProps<{ value: bigint | null }>();

const { t } = useI18n();
const themeVars = useThemeVars();
const styleStore = useStyleStore();
const { copy } = useCopy();

const MAX_DRAWN_BITS = 256;

const positions = useQueryParamOrStorage({ name: 'bits', storageName: 'int-base-conv:bits', defaultValue: '' });
const selectedBases = useQueryParamOrStorage({ name: 'fbases', storageName: 'int-base-conv:fbases', defaultValue: '' });
const customBase = useQueryParamOrStorage({ name: 'fcbase', storageName: 'int-base-conv:fcbase', defaultValue: 32 });

const baseOptions = computed(() => [
  { key: 'hex', label: t('tools.integer-base-converter.bit-fields.base-hex') },
  { key: 'oct', label: t('tools.integer-base-converter.bit-fields.base-octal') },
  { key: 'b64', label: t('tools.integer-base-converter.bit-fields.base-base64') },
  { key: 'custom', label: t('tools.integer-base-converter.bit-fields.base-custom') },
  { key: 'dec', label: t('tools.integer-base-converter.bit-fields.base-decimal') },
]);
const activeBases = computed(() => new Set(selectedBases.value.split(',').filter(Boolean)));
function toggleBase(key: string) {
  const next = new Set(activeBases.value);
  if (next.has(key)) {
    next.delete(key);
  } else {
    next.add(key);
  }
  selectedBases.value = baseOptions.value
    .map(({ key }) => key)
    .filter((k) => next.has(k))
    .join(',');
}

function toBase(value: bigint, base: number) {
  return convertBase({ value: value.toString(10), fromBase: 10, toBase: base });
}

// Field value columns, in a fixed order with decimal last
const valueColumns = computed(() => {
  const base = Math.min(64, Math.max(2, Math.round(customBase.value) || 32));
  const columns: { key: string; header: string; format: (v: bigint) => string }[] = [];
  const active = activeBases.value;
  if (active.has('hex')) {
    columns.push({
      key: 'hex',
      header: t('tools.integer-base-converter.bit-fields.base-hex'),
      format: (v) => `0x${v.toString(16).toUpperCase()}`,
    });
  }
  if (active.has('oct')) {
    columns.push({
      key: 'oct',
      header: t('tools.integer-base-converter.bit-fields.base-octal'),
      format: (v) => `0o${v.toString(8)}`,
    });
  }
  if (active.has('b64')) {
    columns.push({
      key: 'b64',
      header: t('tools.integer-base-converter.bit-fields.base-base64'),
      format: (v) => toBase(v, 64),
    });
  }
  if (active.has('custom')) {
    columns.push({
      key: 'custom',
      header: t('tools.integer-base-converter.bit-fields.header-base-n', [base]),
      format: (v) => toBase(v, base),
    });
  }
  if (active.has('dec')) {
    columns.push({
      key: 'dec',
      header: t('tools.integer-base-converter.bit-fields.header-dec'),
      format: (v) => v.toString(10),
    });
  }
  return columns;
});

const parsed = computed(() => parseBitPositions(positions.value));
const fields = computed(() => parsed.value.fields);
const coverage = computed(() => getBitCoverage(fields.value));
const hasRange = computed(() => fields.value.some((field) => !isSingleBit(field)));

const reasonLabels = computed<Record<IgnoredReason, string>>(() => ({
  negative: t('tools.integer-base-converter.bit-fields.reason-negative'),
  invalid: t('tools.integer-base-converter.bit-fields.reason-invalid'),
  'too-large': t('tools.integer-base-converter.bit-fields.reason-too-large'),
  duplicate: t('tools.integer-base-converter.bit-fields.reason-duplicate'),
}));
const ignoredMessage = computed(() =>
  parsed.value.ignored.length
    ? t('tools.integer-base-converter.bit-fields.ignored', [
        parsed.value.ignored.map(({ token, reason }) => `"${token}" (${reasonLabels.value[reason]})`).join(', '),
      ])
    : '',
);

const displayedBitCount = computed(() => (props.value === null ? 0 : getDisplayedBitCount(props.value, fields.value)));
const drawnBitCount = computed(() => Math.min(displayedBitCount.value, MAX_DRAWN_BITS));
// Bytes from the most significant one, each listing its bits from MSB to LSB
const bytes = computed(() =>
  Array.from({ length: drawnBitCount.value / 8 }, (_, i) => {
    const start = drawnBitCount.value - 8 * (i + 1);
    return Array.from({ length: 8 }, (_, j) => start + 7 - j);
  }),
);

function bitValue(bit: number) {
  return props.value === null ? 0 : Number((props.value >> BigInt(bit)) & 1n);
}
function selectionCount(bit: number) {
  return coverage.value.get(bit)?.length ?? 0;
}
function bitTitle(bit: number) {
  const parents = (coverage.value.get(bit) ?? []).map((i) => fields.value[i]).filter((field) => !isSingleBit(field));
  const count = selectionCount(bit);
  return [
    t('tools.integer-base-converter.bit-fields.bit-title', [bit]),
    parents.length
      ? t('tools.integer-base-converter.bit-fields.bit-in-fields', [parents.map(getBitFieldShortLabel).join(', ')])
      : '',
    count > 1 ? t('tools.integer-base-converter.bit-fields.bit-selected-times', [count]) : '',
  ]
    .filter(Boolean)
    .join(', ');
}

const rows = computed(() => {
  if (props.value === null) {
    return [];
  }
  const value = props.value;
  return fields.value.map((field, index) => {
    const single = isSingleBit(field);
    const binary = formatBitFieldBinary(value, field);
    const fieldValue = extractBitField(value, field);
    const values = single ? [] : valueColumns.value.map((column) => column.format(fieldValue));
    const overlaps = getOverlappingFields(fields.value, index).map((i) => getBitFieldShortLabel(fields.value[i]));
    return {
      index,
      field,
      single,
      label: getBitFieldLabel(field),
      binary,
      values,
      all: single ? binary : [`0b${binary}`, ...values].join(', '),
      overlaps,
    };
  });
});
const allValues = computed(() => rows.value.map((row) => (row.single ? row.binary : `0b${row.binary}`)).join(', '));
const allAsText = computed(() => rows.value.map((row) => `${row.label} = ${row.all}`).join('\n'));

// Last bit clicked on the strip (start of a Shift+click field), and the single bit that click added
const lastClickedBit = ref<number | null>(null);
const justAddedBit = ref<number | null>(null);

// Copy with a short flash on the clicked element
const flashed = ref('');
async function copyValue(text: string, key: string) {
  await copy(text, {
    notificationMessage: t('tools.integer-base-converter.bit-fields.copied', [text.replace(/\n/g, ' | ')]),
  });
  flashed.value = key;
  setTimeout(() => {
    if (flashed.value === key) {
      flashed.value = '';
    }
  }, 700);
}

function removeField(field: BitField) {
  positions.value = removeBitPositionToken(positions.value, field.tokenIndex);
  justAddedBit.value = null;
}
function clearAll() {
  positions.value = '';
  justAddedBit.value = null;
  lastClickedBit.value = null;
}

// Strip selection: click toggles a bit, drag or Shift+click adds a field
const drag = ref<{ start: number; end: number; moved: boolean; shift: boolean } | null>(null);

function toggleBit(bit: number) {
  const isListed = fields.value.some((field) => field.lo === bit && field.hi === bit);
  positions.value = toggleBitPosition(positions.value, bit);
  justAddedBit.value = isListed ? null : bit;
}
function addRange(from: number, to: number, fromShift = false) {
  positions.value = toggleBitRange(positions.value, from, to, {
    replaceBit: fromShift && justAddedBit.value !== null ? justAddedBit.value : undefined,
  });
  justAddedBit.value = null;
}
function isInDragPreview(bit: number) {
  if (!drag.value?.moved) {
    return false;
  }
  return bit >= Math.min(drag.value.start, drag.value.end) && bit <= Math.max(drag.value.start, drag.value.end);
}
function bitAt(x: number, y: number) {
  const element = (document.elementFromPoint(x, y) as HTMLElement | null)?.closest<HTMLElement>('[data-bit]');
  return element ? Number(element.dataset.bit) : null;
}
function onPointerDown(event: PointerEvent, bit: number) {
  if (event.button !== 0) {
    return;
  }
  event.preventDefault();
  (event.currentTarget as HTMLElement).focus();
  drag.value = { start: bit, end: bit, moved: false, shift: event.shiftKey };
}
function onPointerMove(event: PointerEvent) {
  if (!drag.value) {
    return;
  }
  const bit = bitAt(event.clientX, event.clientY);
  if (bit !== null && bit !== drag.value.end) {
    drag.value.end = bit;
    drag.value.moved ||= bit !== drag.value.start;
  }
}
function onPointerUp() {
  if (!drag.value) {
    return;
  }
  const { start, end, moved, shift } = drag.value;
  drag.value = null;
  if (moved) {
    justAddedBit.value = null;
    addRange(start, end);
    lastClickedBit.value = end;
  } else if (shift && lastClickedBit.value !== null) {
    addRange(lastClickedBit.value, start, true);
    lastClickedBit.value = start;
  } else {
    toggleBit(start);
    lastClickedBit.value = start;
  }
}
useEventListener(document, 'pointermove', onPointerMove);
useEventListener(document, 'pointerup', onPointerUp);
useEventListener(document, 'pointercancel', () => (drag.value = null));

// Keyboard: one tab stop on the strip, arrows move, Enter/Space toggles, Shift+Enter adds a field
const focusedBit = ref(0);
const stripRef = ref<HTMLElement | null>(null);
watch(drawnBitCount, (count) => {
  if (focusedBit.value >= count) {
    focusedBit.value = 0;
  }
});
function focusBit(bit: number) {
  focusedBit.value = Math.min(drawnBitCount.value - 1, Math.max(0, bit));
  nextTick(() => stripRef.value?.querySelector<HTMLElement>(`[data-bit="${focusedBit.value}"]`)?.focus());
}
function onBitKeydown(event: KeyboardEvent, bit: number) {
  const moves: Record<string, number> = {
    ArrowLeft: bit + 1,
    ArrowRight: bit - 1,
    ArrowUp: bit + 8,
    ArrowDown: bit - 8,
    Home: drawnBitCount.value - 1,
    End: 0,
  };
  if (event.key in moves) {
    event.preventDefault();
    focusBit(moves[event.key]);
    return;
  }
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    if (event.shiftKey && lastClickedBit.value !== null) {
      addRange(lastClickedBit.value, bit, true);
    } else {
      toggleBit(bit);
    }
    lastClickedBit.value = bit;
  }
}

// Mouse hover links the strip and the table (not on touch, where hover would stick)
const hoveredBit = ref<number | null>(null);
const hoveredRow = ref<number | null>(null);
function isBitHighlighted(bit: number) {
  if (hoveredRow.value === null) {
    return false;
  }
  const field = fields.value[hoveredRow.value];
  return !!field && bit >= field.lo && bit <= field.hi;
}
function isRowHighlighted(index: number) {
  if (hoveredRow.value === index) {
    return true;
  }
  return hoveredBit.value !== null && (coverage.value.get(hoveredBit.value) ?? []).includes(index);
}
function onBitHover(event: PointerEvent, bit: number | null) {
  hoveredBit.value = event.pointerType === 'mouse' && !drag.value ? bit : null;
}
function onRowHover(event: PointerEvent, index: number | null) {
  hoveredRow.value = event.pointerType === 'mouse' ? index : null;
}

const colors = computed(() => ({
  primary: themeVars.value.primaryColor,
  primaryStrong: themeVars.value.primaryColorPressed,
  badge: styleStore.isDarkTheme ? themeVars.value.primaryColorHover : themeVars.value.primaryColorPressed,
  border: themeVars.value.borderColor,
  muted: themeVars.value.textColor3,
  text: themeVars.value.textColor1,
  card: themeVars.value.cardColor,
  hover: themeVars.value.hoverColor,
  error: themeVars.value.errorColor,
  warning: themeVars.value.warningColor,
  highlight: styleStore.isDarkTheme ? 'rgba(240, 160, 32, 0.15)' : 'rgba(240, 160, 32, 0.12)',
}));
</script>

<template>
  <div class="bit-fields">
    <h3 class="title">
      {{ t('tools.integer-base-converter.bit-fields.title') }}
    </h3>
    <p class="hint">
      {{ t('tools.integer-base-converter.bit-fields.hint') }}
    </p>

    <c-input-text
      v-model:value="positions"
      :label="t('tools.integer-base-converter.bit-fields.label-positions')"
      :placeholder="t('tools.integer-base-converter.bit-fields.placeholder-positions')"
      label-position="left"
      label-width="110px"
      label-align="right"
      clearable
      raw-text
      autocomplete="off"
      spellcheck="false"
      test-id="bit-positions"
    />

    <n-alert
      v-if="ignoredMessage"
      type="warning"
      :show-icon="false"
      class="ignored"
      data-test-id="bit-positions-ignored"
    >
      {{ ignoredMessage }}
    </n-alert>

    <template v-if="value !== null">
      <div
        ref="stripRef"
        class="strip"
        role="group"
        :aria-label="t('tools.integer-base-converter.bit-fields.strip-label')"
        @pointerleave="hoveredBit = null"
      >
        <div v-for="(byteBits, byteIndex) in bytes" :key="byteIndex" class="byte">
          <button
            v-for="bit in byteBits"
            :key="bit"
            type="button"
            class="bit"
            :class="{
              selected: selectionCount(bit) > 0,
              multiple: selectionCount(bit) > 1,
              preview: isInDragPreview(bit),
              linked: isBitHighlighted(bit),
            }"
            :data-bit="bit"
            :data-count="selectionCount(bit)"
            :tabindex="bit === focusedBit ? 0 : -1"
            :aria-pressed="selectionCount(bit) > 0"
            :title="bitTitle(bit)"
            @pointerdown="onPointerDown($event, bit)"
            @pointerover="onBitHover($event, bit)"
            @keydown="onBitKeydown($event, bit)"
            @focus="focusedBit = bit"
          >
            <span class="bit-value">{{ bitValue(bit) }}</span>
            <span class="bit-index">{{ bit }}</span>
          </button>
        </div>
      </div>

      <div class="under-strip">
        <p class="how-to">
          {{ t('tools.integer-base-converter.bit-fields.how-to') }}
        </p>
        <div class="legend">
          <span><i class="swatch" />{{ t('tools.integer-base-converter.bit-fields.legend-selected') }}</span>
          <span><i class="swatch strong" />{{ t('tools.integer-base-converter.bit-fields.legend-multiple') }}</span>
        </div>
      </div>
      <p v-if="displayedBitCount > MAX_DRAWN_BITS" class="drawn-note">
        {{ t('tools.integer-base-converter.bit-fields.drawn-note', [MAX_DRAWN_BITS - 1, displayedBitCount]) }}
      </p>

      <div class="bases" :class="{ dim: !hasRange }">
        <span class="bases-label">{{ t('tools.integer-base-converter.bit-fields.values-in') }}</span>
        <template v-for="option in baseOptions" :key="option.key">
          <c-button
            size="small"
            :type="activeBases.has(option.key) ? 'primary' : 'default'"
            :aria-pressed="activeBases.has(option.key)"
            :data-test-id="`bit-fields-base-${option.key}`"
            @click="toggleBase(option.key)"
          >
            {{ option.label }}
          </c-button>
          <n-input-number
            v-if="option.key === 'custom' && activeBases.has('custom')"
            v-model:value="customBase"
            :min="2"
            :max="64"
            :precision="0"
            size="small"
            class="custom-base"
            :aria-label="t('tools.integer-base-converter.bit-fields.custom-base')"
          />
        </template>
        <span v-if="!hasRange" class="bases-note">{{
          t('tools.integer-base-converter.bit-fields.values-in-note')
        }}</span>
      </div>

      <p v-if="!rows.length" class="empty">
        {{ t('tools.integer-base-converter.bit-fields.empty') }}
      </p>

      <div v-else class="table-wrapper">
        <table class="results" data-test-id="bit-fields-results">
          <thead>
            <tr>
              <th>{{ t('tools.integer-base-converter.bit-fields.header-field') }}</th>
              <th>{{ t('tools.integer-base-converter.bit-fields.header-binary') }}</th>
              <template v-if="hasRange">
                <th v-for="column in valueColumns" :key="column.key" class="num">
                  {{ column.header }}
                </th>
              </template>
              <th class="actions">
                <button
                  type="button"
                  class="icon-button clear-all"
                  :title="t('tools.integer-base-converter.bit-fields.clear-all')"
                  :aria-label="t('tools.integer-base-converter.bit-fields.clear-all')"
                  @click="clearAll"
                >
                  <icon-mdi-close />
                </button>
              </th>
            </tr>
          </thead>
          <tbody @pointerleave="hoveredRow = null">
            <tr
              v-for="row in rows"
              :key="`${row.field.tokenIndex}-${row.label}`"
              :class="{ linked: isRowHighlighted(row.index) }"
              @pointerover="onRowHover($event, row.index)"
            >
              <td class="label-cell">
                <button
                  type="button"
                  class="cell"
                  :class="{ flashed: flashed === `${row.index}-all` }"
                  :title="t('tools.integer-base-converter.bit-fields.copy-value', [row.all])"
                  @click="copyValue(row.all, `${row.index}-all`)"
                >
                  <span class="mono">{{ row.label }}</span>
                  <icon-mdi-content-copy class="copy-icon" />
                  <small v-if="row.overlaps.length">
                    {{
                      row.single
                        ? t('tools.integer-base-converter.bit-fields.also-in', [row.overlaps.join(', ')])
                        : t('tools.integer-base-converter.bit-fields.overlaps', [row.overlaps.join(', ')])
                    }}
                  </small>
                </button>
              </td>
              <td class="value-cell" :data-label="t('tools.integer-base-converter.bit-fields.header-binary')">
                <button
                  type="button"
                  class="cell mono strong"
                  :class="{ one: row.single && row.binary === '1', flashed: flashed === `${row.index}-bin` }"
                  :title="t('tools.integer-base-converter.bit-fields.copy-value', [row.binary])"
                  @click="copyValue(row.binary, `${row.index}-bin`)"
                >
                  {{ row.binary }}<icon-mdi-content-copy class="copy-icon" />
                </button>
              </td>
              <template v-if="hasRange">
                <td
                  v-for="(column, columnIndex) in valueColumns"
                  :key="column.key"
                  class="value-cell num"
                  :class="{ blank: row.single }"
                  :data-label="column.header"
                >
                  <button
                    v-if="!row.single"
                    type="button"
                    class="cell mono"
                    :class="{ flashed: flashed === `${row.index}-${column.key}` }"
                    :title="t('tools.integer-base-converter.bit-fields.copy-value', [row.values[columnIndex]])"
                    @click="copyValue(row.values[columnIndex], `${row.index}-${column.key}`)"
                  >
                    {{ row.values[columnIndex] }}<icon-mdi-content-copy class="copy-icon" />
                  </button>
                </td>
              </template>
              <td class="actions">
                <button
                  type="button"
                  class="icon-button"
                  :aria-label="t('tools.integer-base-converter.bit-fields.remove', [row.label])"
                  :title="t('tools.integer-base-converter.bit-fields.remove', [row.label])"
                  @click="removeField(row.field)"
                >
                  <icon-mdi-close />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="rows.length" class="copy-all">
        <c-button @click="copyValue(allValues, 'values')">
          {{ t('tools.integer-base-converter.bit-fields.copy-values') }}
        </c-button>
        <c-button @click="copyValue(allAsText, 'text')">
          {{ t('tools.integer-base-converter.bit-fields.copy-as-text') }}
        </c-button>
      </div>
    </template>
  </div>
</template>

<style lang="less" scoped>
.bit-fields {
  .title {
    margin: 0 0 4px;
    font-size: 18px;
    font-weight: 500;
  }

  .hint,
  .how-to,
  .drawn-note,
  .bases-note,
  .empty {
    margin: 0;
    font-size: 13px;
    color: v-bind('colors.muted');
  }

  .hint {
    margin-bottom: 12px;
  }

  .ignored {
    margin-top: 6px;
    font-size: 13px;
  }

  .mono {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  }
}

.strip {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 16px 14px;
  margin: 20px 0 4px;
  user-select: none;
}

.byte {
  display: flex;
  gap: 2px;

  .bit:nth-child(5) {
    margin-left: 6px;
  }
}

.bit {
  position: relative;
  width: 26px;
  padding: 3px 0 2px;
  border: 1px solid v-bind('colors.border');
  border-radius: 3px;
  background: transparent;
  color: v-bind('colors.text');
  text-align: center;
  cursor: pointer;
  touch-action: none;
  font: inherit;

  .bit-value {
    display: block;
    font:
      600 15px/1.3 ui-monospace,
      SFMono-Regular,
      Menlo,
      Consolas,
      monospace;
  }

  .bit-index {
    display: block;
    font-size: 10px;
    color: v-bind('colors.muted');
  }

  &:focus-visible {
    outline: 2px solid v-bind('colors.primary');
    outline-offset: 1px;
  }

  &.selected {
    background: v-bind('colors.primary');
    border-color: v-bind('colors.primary');
    color: #fff;

    .bit-index {
      color: rgba(255, 255, 255, 0.8);
    }
  }

  &.multiple {
    background: v-bind('colors.primaryStrong');
    border-color: v-bind('colors.primaryStrong');

    &::after {
      content: attr(data-count);
      position: absolute;
      top: -11px;
      right: -7px;
      min-width: 15px;
      height: 15px;
      padding: 0 3px;
      border: 1px solid v-bind('colors.badge');
      border-radius: 8px;
      background: v-bind('colors.card');
      color: v-bind('colors.badge');
      font: 600 10px/13px sans-serif;
    }
  }

  &.preview {
    outline: 2px dashed v-bind('colors.primary');
    outline-offset: 1px;
  }

  &.linked {
    box-shadow:
      0 0 0 2px v-bind('colors.card'),
      0 0 0 4px #f0a020;
  }
}

@media (hover: hover) {
  .bit:hover {
    border-color: v-bind('colors.primary');
  }
}

.under-strip {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: baseline;
  gap: 4px 16px;
  margin: 4px 0 6px;
}

.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  margin-left: auto;
  font-size: 12px;
  color: v-bind('colors.muted');

  span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .swatch {
    display: inline-block;
    width: 12px;
    height: 12px;
    border-radius: 2px;
    background: v-bind('colors.primary');

    &.strong {
      background: v-bind('colors.primaryStrong');
    }
  }
}

.drawn-note {
  text-align: right;
}

.bases {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin: 14px 0 0;

  .bases-label {
    margin-right: 4px;
    font-size: 13px;
    color: v-bind('colors.muted');
  }

  &.dim .c-button,
  &.dim .custom-base {
    opacity: 0.55;
  }

  .custom-base {
    width: 90px;
  }
}

.empty {
  padding-top: 12px;
}

.table-wrapper {
  margin-top: 12px;
  overflow-x: auto;
}

.results {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;

  th {
    padding: 6px 8px;
    border-bottom: 1px solid v-bind('colors.border');
    text-align: left;
    font-weight: 500;
    white-space: nowrap;
    color: v-bind('colors.muted');
  }

  td {
    padding: 4px;
    border-bottom: 1px solid v-bind('colors.border');
    white-space: nowrap;
  }

  .num {
    text-align: right;
  }

  .actions {
    width: 36px;
    text-align: center;
  }

  tr.linked td {
    background: v-bind('colors.highlight');
  }

  small {
    display: block;
    font-size: 11px;
    color: v-bind('colors.muted');
  }
}

.cell {
  width: 100%;
  padding: 4px 6px;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: v-bind('colors.text');
  font: inherit;
  text-align: inherit;
  cursor: pointer;

  &.strong {
    font-weight: 600;
  }

  &.one {
    color: v-bind('colors.primary');
  }

  &:focus-visible {
    outline: none;
    background: v-bind('colors.hover');

    .copy-icon {
      opacity: 1;
    }
  }

  &.flashed {
    background: v-bind('colors.primary');
    color: #fff;

    .copy-icon {
      color: #fff;
    }
  }

  .copy-icon {
    margin-left: 6px;
    font-size: 12px;
    vertical-align: -1px;
    color: v-bind('colors.primary');
    opacity: 0;
  }
}

@media (hover: hover) {
  .cell:hover {
    background: v-bind('colors.hover');

    .copy-icon {
      opacity: 1;
    }
  }
}

@media (hover: none) {
  .cell .copy-icon {
    opacity: 0.4;
  }
}

.icon-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: v-bind('colors.muted');
  font-size: 16px;
  cursor: pointer;

  &.clear-all {
    color: v-bind('colors.error');
    font-size: 18px;
  }

  &:focus-visible {
    outline: 2px solid v-bind('colors.primary');
  }
}

@media (hover: hover) {
  .icon-button:hover {
    background: v-bind('colors.hover');
    color: v-bind('colors.error');
  }
}

.copy-all {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}

// Phones: each result becomes a small card
@media (max-width: 600px) {
  .table-wrapper {
    overflow-x: visible;
  }

  .results {
    thead tr {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid v-bind('colors.border');
    }

    thead th {
      display: none;
      border: 0;

      &:first-child,
      &:last-child {
        display: block;
      }
    }

    tbody tr {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      padding: 4px 0;
      border-bottom: 1px solid v-bind('colors.border');
    }

    td {
      padding: 1px 0;
      border: 0;
      white-space: normal;
    }

    .label-cell {
      grid-column: 1;
      grid-row: 1;
    }

    td.actions {
      grid-column: 2;
      grid-row: 1;
    }

    .value-cell {
      display: flex;
      grid-column: 1 / -1;
      align-items: center;
      text-align: left;

      &::before {
        content: attr(data-label);
        flex: none;
        width: 80px;
        padding-left: 6px;
        font-size: 12px;
        color: v-bind('colors.muted');
      }

      .cell {
        width: auto;
      }

      &.blank {
        display: none;
      }
    }
  }
}
</style>
