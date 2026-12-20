export { generateNumeronym };

const segmenter =
  typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;

function generateNumeronym(word: string): string {
  const letters = segmenter ? Array.from(segmenter.segment(word), ({ segment }) => segment) : Array.from(word);

  if (letters.length <= 3) {
    return word;
  }

  return `${letters.at(0)}${letters.length - 2}${letters.at(-1)}`;
}
