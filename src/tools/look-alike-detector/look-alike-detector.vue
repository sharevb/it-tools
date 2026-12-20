<template>
  <div>
    <n-space justify="center" mb-1>
      <n-radio-group v-model:value="mode">
        <n-radio-button value="url">{{ t('tools.look-alike-detector.texts.tag-url-detector') }}</n-radio-button>

        <n-radio-button value="unicode">{{ t('tools.look-alike-detector.texts.tag-unicode-detector') }}</n-radio-button>
      </n-radio-group>
    </n-space>

    <n-form-item
      :label="
        mode === 'url'
          ? t('tools.look-alike-detector.texts.url-or-domain-to-analyze')
          : t('tools.look-alike-detector.texts.text-to-analyze')
      "
    >
      <n-input
        v-model:value="input"
        type="textarea"
        :rows="3"
        :placeholder="
          mode === 'url' ? 'https://раураl.com' : t('tools.look-alike-detector.texts.text-to-analyze-placeholder')
        "
        clearable
        mb-1
      />
    </n-form-item>

    <n-form-item
      :label="t('tools.look-alike-detector.texts.label-reference-optional')"
      :feedback="
        mode === 'url'
          ? t('tools.look-alike-detector.texts.enter-a-legitimate-domain-or-url-to-compare-against')
          : t('tools.look-alike-detector.texts.enter-the-expected-text-to-compare-against')
      "
      mb-1
    >
      <n-input
        v-model:value="reference"
        type="textarea"
        :rows="3"
        :placeholder="mode === 'url' ? 'paypal.com' : 'paypal'"
        clearable
      />
    </n-form-item>

    <n-space vertical mb-1>
      <n-checkbox v-model:checked="detectMixedScripts">{{
        t('tools.look-alike-detector.texts.tag-detect-mixed-unicode-scripts')
      }}</n-checkbox>

      <n-checkbox v-model:checked="detectInvisible">{{
        t('tools.look-alike-detector.texts.tag-detect-invisible-and-formatting-characters')
      }}</n-checkbox>

      <n-checkbox v-model:checked="detectConfusables">{{
        t('tools.look-alike-detector.texts.tag-detect-visually-confusable-characters')
      }}</n-checkbox>
    </n-space>

    <n-space justify="center" mb-1>
      <n-button type="primary" :disabled="!input.trim()" @click="analyze">{{
        t('tools.look-alike-detector.texts.tag-analyze')
      }}</n-button>

      <n-button @click="loadExample">{{ t('tools.look-alike-detector.texts.tag-load-example') }}</n-button>

      <n-button @click="reset">{{ t('tools.look-alike-detector.texts.tag-reset') }}</n-button>
    </n-space>

    <n-card :title="t('tools.look-alike-detector.texts.title-result')" v-if="result" mt-3>
      <n-alert :type="riskType" :title="riskTitle" :show-icon="true" mb-1>
        {{ riskDescription }}
      </n-alert>

      <n-card v-if="result.url" :title="t('tools.look-alike-detector.texts.title-url-analysis')" size="small" mb-1>
        <n-descriptions bordered label-placement="left" :column="1">
          <n-descriptions-item :label="t('tools.look-alike-detector.texts.label-hostname')">
            <code>{{ result.url.hostname }}</code>
          </n-descriptions-item>

          <n-descriptions-item :label="t('tools.look-alike-detector.texts.label-unicode-hostname')">
            <code>{{ result.url.unicodeHostname }}</code>
          </n-descriptions-item>

          <n-descriptions-item :label="t('tools.look-alike-detector.texts.label-ascii-punycode')">
            <code>{{ result.url.asciiHostname }}</code>
          </n-descriptions-item>

          <n-descriptions-item :label="t('tools.look-alike-detector.texts.label-internationalized-domain')">
            <n-tag :type="result.url.isInternationalized ? 'warning' : 'success'">
              {{ result.url.isInternationalized ? 'Yes' : 'No' }}
            </n-tag>
          </n-descriptions-item>

          <n-descriptions-item
            v-if="result.url.referenceHostname"
            :label="t('tools.look-alike-detector.texts.label-reference-hostname')"
          >
            <code>{{ result.url.referenceHostname }}</code>
          </n-descriptions-item>

          <n-descriptions-item
            v-if="result.url.sameHostname !== null"
            :label="t('tools.look-alike-detector.texts.label-exact-hostname-match')"
          >
            <n-tag :type="result.url.sameHostname ? 'success' : 'warning'">
              {{ result.url.sameHostname ? 'Yes' : 'No' }}
            </n-tag>
          </n-descriptions-item>
        </n-descriptions>
      </n-card>

      <n-card :title="t('tools.look-alike-detector.texts.title-detected-issues')" size="small" mb-1>
        <n-text v-if="result.findings.length === 0">{{
          t('tools.look-alike-detector.texts.tag-no-issues-detected-by-the-enabled-checks')
        }}</n-text>

        <n-space v-else vertical>
          <n-alert
            v-for="finding in result.findings"
            :key="finding.id"
            :type="finding.type"
            :title="finding.title"
            :show-icon="true"
          >
            {{ finding.description }}
          </n-alert>
        </n-space>
      </n-card>

      <n-card
        v-if="result.characters.length > 0"
        :title="t('tools.look-alike-detector.texts.title-suspicious-characters')"
        size="small"
        mb-1
      >
        <n-data-table
          :columns="columns"
          :data="result.characters"
          :pagination="{ pageSize: 10 }"
          :bordered="false"
          :scroll-x="600"
        />
      </n-card>

      <n-card :title="t('tools.look-alike-detector.texts.title-unicode-scripts')" size="small" mb-1>
        <n-space>
          <n-tag v-for="script in result.scripts" :key="script" type="info">
            {{ script }}
          </n-tag>

          <n-text v-if="result.scripts.length === 0">{{
            t('tools.look-alike-detector.texts.tag-no-recognized-letter-scripts')
          }}</n-text>
        </n-space>
      </n-card>

      <n-card
        v-if="result.comparison"
        :title="t('tools.look-alike-detector.texts.title-look-alike-comparison')"
        size="small"
        mb-1
      >
        <n-descriptions bordered :column="1">
          <n-descriptions-item :label="t('tools.look-alike-detector.texts.label-original')">
            <code>{{ result.comparison.original }}</code>
          </n-descriptions-item>

          <n-descriptions-item :label="t('tools.look-alike-detector.texts.label-reference')">
            <code>{{ result.comparison.reference }}</code>
          </n-descriptions-item>

          <n-descriptions-item :label="t('tools.look-alike-detector.texts.label-comparable-form')">
            <code>{{ result.comparison.normalized }}</code>
          </n-descriptions-item>

          <n-descriptions-item :label="t('tools.look-alike-detector.texts.label-reference-form')">
            <code>{{ result.comparison.normalizedReference }}</code>
          </n-descriptions-item>

          <n-descriptions-item :label="t('tools.look-alike-detector.texts.label-result')">
            <n-tag :type="result.comparison.lookAlike ? 'error' : 'success'">
              {{ result.comparison.lookAlike ? 'Potential look-alike' : 'No match detected' }}
            </n-tag>
          </n-descriptions-item>
        </n-descriptions>
      </n-card>
    </n-card>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
const { t } = useI18n();
import { computed, h, ref } from 'vue';

import {
  NAlert,
  NButton,
  NCard,
  NCheckbox,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
  NFormItem,
  NInput,
  NRadioButton,
  NRadioGroup,
  NSpace,
  NTag,
  NText,
  type DataTableColumns,
} from 'naive-ui';

import { confusables, rectifyConfusion } from 'unicode-confusables';

import punycode from 'punycode';

type Mode = 'url' | 'unicode';

type RiskLevel = 'low' | 'medium' | 'high';

type AlertType = 'success' | 'info' | 'warning' | 'error';

interface Finding {
  id: string;
  type: AlertType;
  title: string;
  description: string;
}

interface SuspiciousCharacter {
  index: number;
  character: string;
  codePoint: string;
  script: string;
  similarTo: string;
  invisible: boolean;
}

interface UrlAnalysis {
  hostname: string;
  unicodeHostname: string;
  asciiHostname: string;
  isInternationalized: boolean;
  referenceHostname: string | null;
  sameHostname: boolean | null;
}

interface Comparison {
  original: string;
  reference: string;
  normalized: string;
  normalizedReference: string;
  lookAlike: boolean;
}

interface AnalysisResult {
  risk: RiskLevel;
  findings: Finding[];
  characters: SuspiciousCharacter[];
  scripts: string[];
  url: UrlAnalysis | null;
  comparison: Comparison | null;
}

const mode = ref<Mode>('url');

const input = ref('');
const reference = ref('');

const detectMixedScripts = ref(true);
const detectInvisible = ref(true);
const detectConfusables = ref(true);

const result = ref<AnalysisResult | null>(null);

// --------------------------------------------------
// Unicode script detection
// --------------------------------------------------

const SCRIPT_NAMES = [
  'Latin',
  'Cyrillic',
  'Greek',
  'Han',
  'Hiragana',
  'Katakana',
  'Hangul',
  'Arabic',
  'Hebrew',
  'Devanagari',
  'Thai',
  'Armenian',
  'Georgian',
  'Bengali',
  'Tamil',
  'Telugu',
  'Gujarati',
  'Gurmukhi',
  'Malayalam',
  'Kannada',
] as const;

const SCRIPT_REGEXES = SCRIPT_NAMES.map((name) => ({
  name,
  regex: new RegExp(`\\p{Script=${name}}`, 'u'),
}));

function getScript(character: string): string {
  for (const entry of SCRIPT_REGEXES) {
    if (entry.regex.test(character)) {
      return entry.name;
    }
  }

  if (/\p{Letter}/u.test(character)) {
    return 'Other';
  }

  return 'Common';
}

function getScripts(text: string): string[] {
  const scripts = new Set<string>();

  for (const character of text) {
    const script = getScript(character);

    if (script !== 'Common') {
      scripts.add(script);
    }
  }

  return [...scripts];
}

// --------------------------------------------------
// Invisible characters
// --------------------------------------------------

const INVISIBLE_REGEX =
  // oxlint-disable-next-line no-misleading-character-class
  /[\u00AD\u034F\u061C\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFE00-\uFE0F\uFEFF\u{E0100}-\u{E01EF}]/u;

function isInvisible(character: string): boolean {
  return INVISIBLE_REGEX.test(character);
}

// --------------------------------------------------
// Confusable characters
// --------------------------------------------------

function normalizeLookAlikes(text: string): string {
  return rectifyConfusion(text.normalize('NFD')).normalize('NFD');
}

function codePointHex(character: string): string {
  const point = character.codePointAt(0);

  if (point === undefined) {
    return '';
  }

  return `U+${point.toString(16).toUpperCase().padStart(4, '0')}`;
}

function analyzeCharacters(text: string): SuspiciousCharacter[] {
  const characters = [...text];

  const mappings = confusables(text);

  const results: SuspiciousCharacter[] = [];

  characters.forEach((character, index) => {
    const mapping = mappings[index];

    const similarTo = mapping?.similarTo ?? '';

    const invisible = isInvisible(character);

    // Avoid flagging ordinary ASCII mappings
    // such as "m" -> "rn" in normal text.
    const suspiciousConfusable =
      character.codePointAt(0)! > 127 && mapping?.similarTo !== undefined && mapping.similarTo !== character;

    if ((detectConfusables.value && suspiciousConfusable) || (detectInvisible.value && invisible)) {
      results.push({
        index: index + 1,
        character: invisible ? '(invisible)' : character,
        codePoint: codePointHex(character),
        script: getScript(character),
        similarTo,
        invisible,
      });
    }
  });

  return results;
}

// --------------------------------------------------
// URL parsing
// --------------------------------------------------

function parseUrl(value: string): URL {
  const trimmed = value.trim();

  if (!trimmed) {
    throw new Error(t('tools.look-alike-detector.texts.empty-url'));
  }

  // Support URLs without a protocol.
  const normalized = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  const url = new URL(normalized);

  if (!['http:', 'https:'].includes(url.protocol) || !url.hostname) {
    throw new Error(t('tools.look-alike-detector.texts.unsupported-or-invalid-url'));
  }

  return url;
}

function analyzeUrl(value: string, referenceValue: string): UrlAnalysis {
  const url = parseUrl(value);

  const asciiHostname = url.hostname.toLowerCase();

  const unicodeHostname = punycode.toUnicode(asciiHostname);

  let referenceHostname: string | null = null;
  let sameHostname: boolean | null = null;

  if (referenceValue.trim()) {
    const referenceUrl = parseUrl(referenceValue);

    referenceHostname = referenceUrl.hostname.toLowerCase();

    sameHostname = asciiHostname === referenceHostname;
  }

  return {
    hostname: unicodeHostname,
    unicodeHostname,
    asciiHostname,
    isInternationalized: asciiHostname.includes('xn--'),
    referenceHostname,
    sameHostname,
  };
}

// --------------------------------------------------
// Comparison
// --------------------------------------------------

function compareStrings(original: string, expected: string): Comparison {
  const normalized = normalizeLookAlikes(original);

  const normalizedReference = normalizeLookAlikes(expected);

  return {
    original,
    reference: expected,
    normalized,
    normalizedReference,
    lookAlike: original !== expected && normalized === normalizedReference,
  };
}

// --------------------------------------------------
// Main analysis
// --------------------------------------------------

function analyze(): void {
  result.value = null;

  if (!input.value.trim()) {
    return;
  }

  const findings: Finding[] = [];

  let text = input.value;
  let expected = reference.value;

  let url: UrlAnalysis | null = null;

  // URL mode
  if (mode.value === 'url') {
    try {
      url = analyzeUrl(input.value, reference.value);

      // Analyze the Unicode representation.
      text = url.unicodeHostname;

      if (url.referenceHostname) {
        expected = punycode.toUnicode(url.referenceHostname);
      }

      if (url.isInternationalized) {
        findings.push({
          id: 'idn',
          type: 'warning',
          title: t('tools.look-alike-detector.texts.internationalized-domain'),
          description: t(
            'tools.look-alike-detector.texts.this-domain-contains-an-idn-label-encoded-using-punycode-internationalized-domains-are-not-inherently-malicious-but-their-characters-should-be-inspected',
          ),
        });
      }

      if (url.sameHostname === false) {
        findings.push({
          id: 'hostname-mismatch',
          type: 'warning',
          title: t('tools.look-alike-detector.texts.different-hostname'),
          description: t('tools.look-alike-detector.texts.the-entered-hostname-differs-from-the-reference-hostname'),
        });
      }
    } catch {
      result.value = {
        risk: 'medium',
        findings: [
          {
            id: 'invalid-url',
            type: 'error',
            title: t('tools.look-alike-detector.texts.invalid-url'),
            description: t('tools.look-alike-detector.texts.enter-a-valid-http-or-https-url-or-hostname'),
          },
        ],
        characters: [],
        scripts: [],
        url: null,
        comparison: null,
      };

      return;
    }
  }

  // Unicode scripts
  const scripts = getScripts(text);

  if (detectMixedScripts.value && scripts.length > 1) {
    findings.push({
      id: 'mixed-scripts',
      type: 'warning',
      title: t('tools.look-alike-detector.texts.multiple-unicode-scripts'),
      description: t(
        'tools.look-alike-detector.texts.detected-scripts-scripts-join-mixed-scripts-can-indicate-a-spoofing-attempt-although-legitimate-multilingual-text-may-also-use-them',
        [scripts.join(', ')],
      ),
    });
  }

  // Suspicious characters
  const characters = analyzeCharacters(text);

  const invisibleCharacters = characters.filter((character) => character.invisible);

  const confusableCharacters = characters.filter((character) => !character.invisible);

  if (invisibleCharacters.length > 0) {
    findings.push({
      id: 'invisible',
      type: 'error',
      title: t('tools.look-alike-detector.texts.invisible-characters-detected'),
      description: t(
        'tools.look-alike-detector.texts.invisiblecharacters-length-invisible-or-formatting-character-s-were-detected',
        [invisibleCharacters.length],
      ),
    });
  }

  if (confusableCharacters.length > 0) {
    findings.push({
      id: 'confusables',
      type: 'warning',
      title: t('tools.look-alike-detector.texts.confusable-unicode-characters'),
      description: t(
        'tools.look-alike-detector.texts.confusablecharacters-length-potentially-confusing-unicode-character-s-were-detected',
        [confusableCharacters.length],
      ),
    });
  }

  // Reference comparison
  let comparison: Comparison | null = null;

  if (expected.trim()) {
    comparison = compareStrings(text, expected);

    if (comparison.lookAlike) {
      findings.push({
        id: 'lookalike-match',
        type: 'error',
        title: t('tools.look-alike-detector.texts.potential-impersonation-detected'),
        description: t(
          'tools.look-alike-detector.texts.the-entered-value-differs-from-the-reference-but-produces-the-same-normalized-look-alike-form',
        ),
      });
    }
  }

  // Risk classification
  let risk: RiskLevel = 'low';

  if (findings.some((finding) => finding.type === 'error')) {
    risk = 'high';
  } else if (findings.length > 0) {
    risk = 'medium';
  }

  result.value = {
    risk,
    findings,
    characters,
    scripts,
    url,
    comparison,
  };
}

const riskType = computed<AlertType>(() => {
  switch (result.value?.risk) {
    case 'high':
      return 'error';

    case 'medium':
      return 'warning';

    default:
      return 'success';
  }
});

const riskTitle = computed(() => {
  switch (result.value?.risk) {
    case 'high':
      return t('tools.look-alike-detector.texts.high-risk-indicators-detected');

    case 'medium':
      return t('tools.look-alike-detector.texts.potentially-suspicious-content');

    default:
      return t('tools.look-alike-detector.texts.no-suspicious-indicators-detected');
  }
});

const riskDescription = computed(() => {
  switch (result.value?.risk) {
    case 'high':
      return t('tools.look-alike-detector.texts.one-or-more-significant-warning-indicators-were-detected');

    case 'medium':
      return t('tools.look-alike-detector.texts.some-characteristics-require-additional-verification');

    default:
      return t(
        'tools.look-alike-detector.texts.no-issues-were-found-by-the-enabled-checks-this-does-not-establish-that-the-content-is-safe',
      );
  }
});

const columns: DataTableColumns<SuspiciousCharacter> = [
  {
    title: t('tools.look-alike-detector.texts.position'),
    key: 'index',
    width: 90,
  },
  {
    title: t('tools.look-alike-detector.texts.character'),
    key: 'character',
    render(row) {
      return h('code', null, row.character);
    },
  },
  {
    title: t('tools.look-alike-detector.texts.code-point'),
    key: 'codePoint',
  },
  {
    title: t('tools.look-alike-detector.texts.script'),
    key: 'script',
  },
  {
    title: t('tools.look-alike-detector.texts.similar-to'),
    key: 'similarTo',
    render(row) {
      return h('code', null, row.similarTo || '—');
    },
  },
  {
    title: t('tools.look-alike-detector.texts.invisible'),
    key: 'invisible',
    render(row) {
      return h(
        NTag,
        {
          type: row.invisible ? 'error' : 'default',
          size: 'small',
        },
        {
          default: () =>
            row.invisible ? t('tools.look-alike-detector.texts.yes') : t('tools.look-alike-detector.texts.no'),
        },
      );
    },
  },
];

function loadExample(): void {
  if (mode.value === 'url') {
    // Cyrillic characters impersonating Latin letters.
    input.value = 'https://раураl.com';
    reference.value = 'https://paypal.com';
  } else {
    input.value = 'раураl';
    reference.value = 'paypal';
  }

  analyze();
}

function reset(): void {
  input.value = '';
  reference.value = '';
  result.value = null;
}
</script>
