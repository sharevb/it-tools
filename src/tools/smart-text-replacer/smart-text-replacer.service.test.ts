import { describe, expect, it } from 'vitest';
import { addLineBreaks, highlightMatches } from './smart-text-replacer.service';

const payload = '<img src=x onerror=alert(1)>';
const escapedPayload = '&lt;img src=x onerror=alert(1)&gt;';

describe('smart-text-replacer', () => {
  describe('highlightMatches', () => {
    it('never lets the text through as HTML', () => {
      expect(highlightMatches({ text: payload, search: '', matchCase: false }).html).toBe(escapedPayload);
      expect(highlightMatches({ text: `a ${payload}`, search: 'a ', matchCase: true }).html).toBe(
        `<span class="highlight">a </span>${escapedPayload}`,
      );
      expect(highlightMatches({ text: payload, search: '<.*>', matchCase: false }).html).toBe(
        `<span class="outline">${escapedPayload}</span>`,
      );
    });

    it('searches the text as typed, not its escaped form', () => {
      expect(highlightMatches({ text: 'a & b', search: 'amp', matchCase: false }).count).toBe(0);
      expect(highlightMatches({ text: 'a & b', search: '&', matchCase: false })).toEqual({
        html: 'a <span class="highlight">&amp;</span> b',
        count: 1,
      });
    });

    it('counts matches and follows the match case option', () => {
      expect(highlightMatches({ text: 'Dolor dolor', search: 'dolor', matchCase: false })).toEqual({
        html: '<span class="outline">Dolor</span> <span class="highlight">dolor</span>',
        count: 2,
      });
      expect(highlightMatches({ text: 'Dolor dolor', search: 'dolor', matchCase: true }).count).toBe(1);
    });

    it('shows the plain text while the expression is incomplete', () => {
      expect(highlightMatches({ text: 'a(b', search: '(', matchCase: false })).toEqual({ html: 'a(b', count: 0 });
    });
  });

  describe('addLineBreaks', () => {
    it('adds the break before, after or in place of each match', () => {
      const options = { text: 'a,b', pattern: ',', matchCase: false };
      expect(addLineBreaks({ ...options, place: 'before' })).toBe('a\n,b');
      expect(addLineBreaks({ ...options, place: 'after' })).toBe('a,\nb');
      expect(addLineBreaks({ ...options, place: 'place' })).toBe('a\nb');
    });

    it('ignores an incomplete expression', () => {
      expect(addLineBreaks({ text: 'a[b', pattern: '[', place: 'before', matchCase: false })).toBe('a[b');
    });
  });
});
