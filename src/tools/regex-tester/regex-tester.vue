<script setup lang="ts">
import RandExp from 'randexp';
import { render } from '@regexper/render';
import type { ShadowRootExpose } from 'vue-shadow-dom';
import { matchRegex } from './regex-tester.service';
import { useValidation } from '@/composable/validation';
import { useQueryParamOrStorage } from '@/composable/queryParams';

const regex = useQueryParamOrStorage({ name: 'regex', storageName: 'regex-tester:regex', defaultValue: '' });
const text = ref('');
const global = useQueryParamOrStorage({ storageName: 'regex-tester:g', name: 'global', defaultValue: true });
const ignoreCase = useQueryParamOrStorage({ storageName: 'regex-tester:i', name: 'igncase', defaultValue: false });
const multiline = useQueryParamOrStorage({ storageName: 'regex-tester:m', name: 'multi', defaultValue: false });
const dotAll = useQueryParamOrStorage({ storageName: 'regex-tester:da', name: 'dotall', defaultValue: true });
const unicode = useQueryParamOrStorage({ storageName: 'regex-tester:u', name: 'uni', defaultValue: true });
const unicodeSets = useQueryParamOrStorage({ storageName: 'regex-tester:us', name: 'unisets', defaultValue: false });
const keepEmptyMatches = useQueryParamOrStorage({
  storageName: 'regex-tester:kem',
  name: 'keep-empty-matches',
  defaultValue: false,
});
const visualizerSVG = ref<ShadowRootExpose>();
const { t } = useI18n();

const regexValidation = useValidation({
  source: regex,
  rules: [
    {
      message: t('tools.regex-tester.texts.message-invalid-regex-0'),
      validator: (value) => new RegExp(value),
      getErrorMessage: (value) => {
        const _ = new RegExp(value);
        return '';
      },
    },
  ],
});
const results = computed(() => {
  let flags = 'd';
  if (global.value) {
    flags += 'g';
  }
  if (ignoreCase.value) {
    flags += 'i';
  }
  if (multiline.value) {
    flags += 'm';
  }
  if (dotAll.value) {
    flags += 's';
  }
  if (unicode.value) {
    flags += 'u';
  } else if (unicodeSets.value) {
    flags += 'v';
  }

  try {
    return matchRegex(regex.value, text.value, flags, keepEmptyMatches.value);
  } catch (_) {
    return [];
  }
});

const sample = computed(() => {
  try {
    const randexp = new RandExp(new RegExp(regex.value.replace(/\(\?\<[^\>]*\>/g, '(?:')));
    return randexp.gen();
  } catch (_) {
    return '';
  }
});

watchEffect(async () => {
  const regexValue = regex.value;
  // shadow root is required:
  // @regexper/render append a <defs><style> that broke svg transparency of icons in the whole site
  const visualizer = visualizerSVG.value?.shadow_root;
  if (visualizer) {
    while (visualizer.lastChild) {
      visualizer.removeChild(visualizer.lastChild);
    }
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    try {
      await render(regexValue, svg);
    } catch (_) {}
    visualizer.appendChild(svg);
  }
});

tryOnBeforeUnmount(() => {
  const visualizer = visualizerSVG.value?.shadow_root;
  if (visualizer) {
    visualizer.parentElement?.removeChild(visualizer);
  }
});
</script>

<template>
  <div>
    <c-card :title="t('tools.regex-tester.regex')" mb-1>
      <c-input-text
        v-model:value="regex"
        :label="t('tools.regex-tester.regex-input')"
        :placeholder="t('tools.regex-tester.regex-input-placeholder')"
        multiline
        rows="3"
        :validation="regexValidation"
      />
      <c-link target="_blank" to="/regex-memo" mb-1 mt-1>
        {{ t('tools.regex-tester.link') }}
      </c-link>
      <n-space>
        <n-checkbox v-model:checked="global">
          <span :title="t('tools.regex-tester.global')"
            >{{ t('tools.regex-tester.texts.tag-global-search') }}<code>{{ t('tools.regex-tester.texts.tag-g') }}</code
            >{{ t('tools.regex-tester.texts.tag-') }}</span
          >
        </n-checkbox>
        <n-checkbox v-model:checked="ignoreCase">
          <span :title="t('tools.regex-tester.ignoreCase')"
            >{{ t('tools.regex-tester.texts.tag-case-insensitive-search')
            }}<code>{{ t('tools.regex-tester.texts.tag-i') }}</code
            >{{ t('tools.regex-tester.texts.tag-') }}</span
          >
        </n-checkbox>
        <n-checkbox v-model:checked="multiline">
          <span :title="t('tools.regex-tester.multiline')"
            >{{ t('tools.regex-tester.texts.tag-multiline') }}<code>{{ t('tools.regex-tester.texts.tag-m') }}</code
            >{{ t('tools.regex-tester.texts.tag-') }}</span
          >
        </n-checkbox>
        <n-checkbox v-model:checked="dotAll">
          <span :title="t('tools.regex-tester.dotAll')"
            >{{ t('tools.regex-tester.texts.tag-singleline') }}<code>{{ t('tools.regex-tester.texts.tag-s') }}</code
            >{{ t('tools.regex-tester.texts.tag-') }}</span
          >
        </n-checkbox>
        <n-checkbox v-model:checked="unicode">
          <span :title="t('tools.regex-tester.unicode')"
            >{{ t('tools.regex-tester.texts.tag-unicode') }}<code>{{ t('tools.regex-tester.texts.tag-u') }}</code
            >{{ t('tools.regex-tester.texts.tag-') }}</span
          >
        </n-checkbox>
        <n-checkbox v-model:checked="unicodeSets">
          <span :title="t('tools.regex-tester.unicodeSets')"
            >{{ t('tools.regex-tester.texts.tag-unicode-sets') }}<code>{{ t('tools.regex-tester.texts.tag-v') }}</code
            >{{ t('tools.regex-tester.texts.tag-') }}</span
          >
        </n-checkbox>
        <n-checkbox v-model:checked="keepEmptyMatches">
          {{ t('tools.regex-tester.texts.tag-keep-empty-matches') }}
        </n-checkbox>
      </n-space>

      <n-divider />

      <c-input-text
        v-model:value="text"
        :label="t('tools.regex-tester.text-input')"
        :placeholder="t('tools.regex-tester.text-input-placeholder')"
        multiline
        rows="5"
      />
    </c-card>

    <c-card :title="t('tools.regex-tester.matches')" mb-1 mt-3>
      <n-table v-if="results?.length > 0">
        <thead>
          <tr>
            <th scope="col">
              {{ t('tools.regex-tester.text-index') }}
            </th>
            <th scope="col">
              {{ t('tools.regex-tester.value') }}
            </th>
            <th scope="col">
              {{ t('tools.regex-tester.captures') }}
            </th>
            <th scope="col">
              {{ t('tools.regex-tester.groups') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="match of results" :key="match.index">
            <td>{{ match.index }}</td>
            <td>{{ match.value }}</td>
            <td>
              <ul>
                <li v-for="capture in match.captures" :key="capture.name">
                  "{{ capture.name }}" = {{ capture.value }} [{{ capture.start }} - {{ capture.end }}]
                </li>
              </ul>
            </td>
            <td>
              <ul>
                <li v-for="group in match.groups" :key="group.name">
                  "{{ group.name }}" = {{ group.value }} [{{ group.start }} - {{ group.end }}]
                </li>
              </ul>
            </td>
          </tr>
        </tbody>
      </n-table>
      <c-alert v-else>
        {{ t('tools.regex-tester.no-match') }}
      </c-alert>
    </c-card>

    <c-card :title="t('tools.regex-tester.sample')" mt-3>
      <pre style="white-space: pre-wrap; word-break: break-all">{{ sample }}</pre>
    </c-card>

    <c-card :title="t('tools.regex-tester.diagram')" style="overflow-x: scroll" mt-3>
      <shadow-root ref="visualizerSVG">&#xA0;</shadow-root>
    </c-card>
  </div>
</template>
