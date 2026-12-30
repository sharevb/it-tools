import { describe, expect, it } from 'vitest';
import { svgToImageUrl } from './svg-previewer.service';

const decode = (url: string) => decodeURIComponent(url.slice(url.indexOf(',') + 1));

describe('svgToImageUrl', () => {
  it('adds the namespace an image needs when it is missing', () => {
    expect(decode(svgToImageUrl('<svg width="1"><path d=""/></svg>'))).toBe(
      '<svg xmlns="http://www.w3.org/2000/svg" width="1"><path d=""/></svg>',
    );
  });

  it('keeps an existing namespace, and is not fooled by a prefixed one', () => {
    const complete = '<svg width="1" xmlns="http://www.w3.org/2000/svg"/>';
    expect(decode(svgToImageUrl(complete))).toBe(complete);
    expect(decode(svgToImageUrl('<svg xmlns:xlink="http://www.w3.org/1999/xlink"/>'))).toContain(
      '<svg xmlns="http://www.w3.org/2000/svg"',
    );
  });

  it('drops blank lines before the XML declaration', () => {
    expect(decode(svgToImageUrl('\n <?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"/>'))).toMatch(
      /^<\?xml/,
    );
  });

  it('gives an address that cannot break out of an attribute', () => {
    expect(svgToImageUrl('<svg onload="alert(1)">#</svg>')).toMatch(/^data:image\/svg\+xml;charset=utf-8,[^"<>#\s]*$/);
  });
});
