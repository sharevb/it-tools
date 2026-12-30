// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import {
  getExtensionFromMimeType,
  getMimeTypeFromBase64,
  getMimeTypeFromExtension,
  previewImageFromBase64,
  useDownloadFileFromBase64Refs,
} from './downloadBase64';

describe('downloadBase64', () => {
  describe('getMimeTypeFromBase64', () => {
    it('when the base64 string has a data URI, it returns the mime type', () => {
      expect(
        getMimeTypeFromBase64({ base64String: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAUA' }),
      ).to.deep.equal({ mimeType: 'image/png' });
      expect(
        getMimeTypeFromBase64({ base64String: 'data:image/jpg;base64,iVBORw0KGgoAAAANSUhEUgAAAAUA' }),
      ).to.deep.equal({ mimeType: 'image/jpg' });
    });

    it('when the base64 string has no data URI, it try to infer the mime type from the signature', () => {
      // https://en.wikipedia.org/wiki/List_of_file_signatures

      // PNG
      expect(getMimeTypeFromBase64({ base64String: 'iVBORw0KGgoAAAANSUhEUgAAAAUA' })).to.deep.equal({
        mimeType: 'image/png',
      });

      // GIF
      expect(getMimeTypeFromBase64({ base64String: 'R0lGODdh' })).to.deep.equal({ mimeType: 'image/gif' });
      expect(getMimeTypeFromBase64({ base64String: 'R0lGODlh' })).to.deep.equal({ mimeType: 'image/gif' });

      // JPG
      expect(getMimeTypeFromBase64({ base64String: '/9j/' })).to.deep.equal({ mimeType: 'image/jpeg' });

      // PDF
      expect(getMimeTypeFromBase64({ base64String: 'JVBERi0' })).to.deep.equal({ mimeType: 'application/pdf' });
    });

    it('when the base64 string has no data URI and no signature, it returns an undefined mimeType', () => {
      expect(getMimeTypeFromBase64({ base64String: 'JVBERi' })).to.deep.equal({ mimeType: undefined });
    });
  });

  describe('mime types and extensions', () => {
    it('the mime type is found from an extension', () => {
      expect(getMimeTypeFromExtension('png')).toBe('image/png');
    });

    it('the extension of a JPEG is found, even with the unofficial image/jpg mime type', () => {
      expect(['jpg', 'jpeg']).toContain(getExtensionFromMimeType('image/jpeg'));
      expect(getExtensionFromMimeType('image/jpg')).toBe(getExtensionFromMimeType('image/jpeg'));
    });
  });

  describe('useDownloadFileFromBase64Refs', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    function getDownloadedLink({ base64, extension }: { base64: string; extension: string }) {
      let link: { href: string; download: string } | undefined;
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
        link = { href: this.href, download: this.download };
      });
      useDownloadFileFromBase64Refs({
        source: ref(base64),
        filename: ref('file'),
        extension: ref(extension),
      }).download();
      return link;
    }

    it('the mime type comes from the extension when the content is not recognized', () => {
      expect(getDownloadedLink({ base64: 'aGVsbG8=', extension: 'csv' })).toEqual({
        href: 'data:text/csv;base64,aGVsbG8=',
        download: 'file.csv',
      });
    });

    it('an unknown extension falls back to a generic mime type', () => {
      expect(getDownloadedLink({ base64: 'aGVsbG8=', extension: 'nope' })?.href).toBe(
        'data:application/octet-stream;base64,aGVsbG8=',
      );
    });
  });

  describe('previewImageFromBase64', () => {
    it('a base64 string without data URI prefix is turned into a data URI', () => {
      document.body.innerHTML = '<div id="previewContainer"></div>';

      expect(previewImageFromBase64('iVBORw0KGgoAAAA').src).toBe('data:image/png;base64,iVBORw0KGgoAAAA');
      expect(previewImageFromBase64('data:image/gif;base64,R0lGODdh').src).toBe('data:image/gif;base64,R0lGODdh');
    });
  });
});
