const RIGHT_TO_LEFT_MARK = '\u200F';
const startsLeftToRight = /^[^\p{L}]*(?![\p{Script=Arabic}])\p{L}/u;
const arabicWord = /\p{Script=Arabic}{2}/u;

/**
 * The first letter of a text decides its direction, which is wrong for Persian and Arabic sentences that begin with a
 * name such as JSON: their words would be in the wrong order. An invisible mark in front of them corrects it.
 */
export function markRightToLeft(text: string): string {
  return startsLeftToRight.test(text) && arabicWord.test(text) ? RIGHT_TO_LEFT_MARK + text : text;
}
