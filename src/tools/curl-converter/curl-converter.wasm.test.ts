import { describe, expect, it } from 'vitest';

// vite.config.ts replaces the imports of these modules with an empty one, for the browser
const { readFileSync, realpathSync } = globalThis.process.getBuiltinModule('node:fs');
const { createRequire } = globalThis.process.getBuiltinModule('node:module');

const root = new URL('../../../', import.meta.url).pathname;
const curlconverter = realpathSync(`${root}node_modules/curlconverter`);
const webTreeSitter = createRequire(`${curlconverter}/package.json`).resolve('web-tree-sitter/tree-sitter.wasm');

// Both files are served from public/, away from the packages that load them. A copy from another
// version can fail in the browser only, so they have to be replaced whenever the packages change.
describe('curl converter parser files', () => {
  it.each([
    ['tree-sitter.wasm', webTreeSitter],
    ['tree-sitter-bash.wasm', `${curlconverter}/dist/tree-sitter-bash.wasm`],
  ])('%s is the one of the installed package', (name, original) => {
    expect(readFileSync(`${root}public/${name}`).equals(readFileSync(original))).toBe(true);
  });
});
