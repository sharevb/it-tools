import { expect, it } from 'vitest';
import { translate as t } from '@/plugins/i18n.plugin';
import chain from './chain.test.pem?raw';
import { readCertificates } from './x509-certificate-viewer.service';

it('resolves the chain messages, field labels and tooltips through the app locale', () => {
  const prefix = 'tools.x509-certificate-viewer';
  expect(t(`${prefix}.chain`, { count: 3 })).toContain('3');
  expect(t(`${prefix}.matches`, { numbers: '#2' })).toContain('#2');
  expect(t(`${prefix}.missing`)).not.toBe(`${prefix}.missing`);

  for (const field of Object.keys(readCertificates(chain)[0].fields)) {
    for (const group of ['fields', 'hints']) {
      const key = `${prefix}.${group}.${field}`;
      expect(t(key)).not.toBe(key);
    }
  }
});
