import { expect, it } from 'vitest';

const { globSync, readFileSync } = globalThis.process.getBuiltinModule('node:fs');

// These two are about the codes themselves
const isLabelOfCode = (line: string) => /^\s*label-html-(?:decimal-amp-160|hexadecimal-amp-xa0):/.test(line);

it('has no HTML codes in the translations, because they are shown as plain text', () => {
  const files = globSync(['locales/*.yml', 'src/tools/*/locales/*.yml']);
  expect(files.length).toBeGreaterThan(20);

  const withCodes = files.flatMap((file) =>
    readFileSync(file, 'utf8')
      .split('\n')
      .filter((line) => /&(?:#\d+|#x[\da-f]+|nbsp|amp|lt|gt|quot|apos);/i.test(line) && !isLabelOfCode(line))
      .map((line) => `${file}: ${line.trim()}`),
  );
  expect(withCodes).toEqual([]);
});
