import { describe, expect, it } from 'vitest';
import { createI18n } from 'vue-i18n';
import { parse } from 'yaml';

const { globSync, readFileSync } = globalThis.process.getBuiltinModule('node:fs');

const files = globSync(['locales/*.yml', 'src/tools/*/locales/*.yml']);

// These two are about the codes themselves
const isLabelOfCode = (line: string) => /^\s*label-html-(?:decimal-amp-160|hexadecimal-amp-xa0):/.test(line);

function readTexts(file: string): Map<string, string> {
  const texts = new Map<string, string>();
  const visit = (value: unknown, path: string) => {
    if (value && typeof value === 'object') {
      Object.entries(value).forEach(([key, child]) => visit(child, `${path}/${key}`));
    } else {
      texts.set(path, String(value));
    }
  };
  visit(parse(readFileSync(file, 'utf8')), '');
  return texts;
}

/** The names between braces, which the app replaces with a value. */
const getPlaceholders = (text: string) =>
  [...new Set(text.match(/\{\s*\w+\s*\}/g))].map((name) => name.replace(/\s/g, '')).sort();

describe('translations', () => {
  it('have no HTML codes, because they are shown as plain text', () => {
    expect(files.length).toBeGreaterThan(20);

    const withCodes = files.flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .filter((line) => /&(?:#\d+|#x[\da-f]+|nbsp|amp|lt|gt|quot|apos);/i.test(line) && !isLabelOfCode(line))
        .map((line) => `${file}: ${line.trim()}`),
    );
    expect(withCodes).toEqual([]);
  });

  it.each(files)('%s can be displayed, with the same values as in English', (file) => {
    const english = readTexts(file.replace(/[^/]+\.yml$/, 'en.yml'));
    const problems: string[] = [];

    const texts = [...readTexts(file)];
    const messages = { en: Object.fromEntries(texts.map(([, text], index) => [`text${index}`, text])) };
    const { t } = createI18n({ legacy: false, locale: 'en', messages }).global;

    texts.forEach(([path, text], index) => {
      try {
        t(`text${index}`);
      } catch (error) {
        problems.push(`${path}: ${error}`);
      }

      const expected = getPlaceholders(english.get(path) ?? '');
      if (getPlaceholders(text).join() !== expected.join()) {
        problems.push(`${path}: expected ${expected.join() || 'no value'} in "${text}"`);
      }
    });
    expect(problems).toEqual([]);
  });
});
