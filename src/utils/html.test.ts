import { describe, expect, it } from 'vitest';
import { escapeHtml } from './html';

describe('escapeHtml', () => {
  it('escapes everything that could open a tag, an entity or an attribute', () => {
    expect(escapeHtml(`<img src=x onerror="alert('1')"> & more`)).toBe(
      '&lt;img src=x onerror=&quot;alert(&#39;1&#39;)&quot;&gt; &amp; more',
    );
  });

  it('leaves other text alone, line breaks included', () => {
    expect(escapeHtml('سلام\nworld 100%')).toBe('سلام\nworld 100%');
  });
});
