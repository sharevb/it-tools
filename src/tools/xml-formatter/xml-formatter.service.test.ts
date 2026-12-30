// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { formatXml, isValidXML } from './xml-formatter.service';

describe('xml-formatter service', () => {
  describe('formatXml', () => {
    it('converts XML into a human readable format', () => {
      const initString = '<hello><world>foo</world><world>bar</world></hello>';

      expect(formatXml(initString)).toMatchInlineSnapshot(`
        "<hello>
            <world>
                foo
            </world>
            <world>
                bar
            </world>
        </hello>"
      `);
    });

    it('returns an empty string if the input is not valid XML', () => {
      const initString = 'hello world';

      expect(formatXml(initString)).toEqual('');
    });
  });

  describe('strict mode, when auto repair is off', () => {
    const strict = { strictMode: true };

    it.each(['<a><b>1</a>', '<a><b></a></b>', '<a>', '<a x=1/>', 'hello'])('rejects %s', (xml) => {
      expect(isValidXML(xml, strict)).toBe(false);
      expect(formatXml(xml, strict)).toBe('');
    });

    it('accepts well-formed XML', () => {
      const xml = '<?xml version="1.0"?>\n<a x="1"><!-- note --><b/></a>';
      expect(isValidXML(xml, strict)).toBe(true);
      expect(isValidXML('', strict)).toBe(true);
      expect(formatXml(xml, strict)).toContain('<b/>');
    });
  });
});
