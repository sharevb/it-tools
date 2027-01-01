import { describe, expect, it } from 'vitest';
import { markRightToLeft } from './rightToLeft';

describe('markRightToLeft', () => {
  it('marks Persian and Arabic texts that begin with a Latin word', () => {
    expect(markRightToLeft('JSON شما')).toBe('\u200FJSON شما');
    expect(markRightToLeft('(HTML) الخاص بك')).toBe('\u200F(HTML) الخاص بك');
  });

  it('leaves the other texts as they are', () => {
    for (const text of ['', '123', 'Your JSON', 'مبدل JSON', '«مبدل» JSON', 'JSON 数据', '40 دقیقه']) {
      expect(markRightToLeft(text)).toBe(text);
    }
  });
});
