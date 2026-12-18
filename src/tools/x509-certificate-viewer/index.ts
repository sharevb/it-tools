import { defineTool } from '../tool';
import { translate as t } from '@/plugins/i18n.plugin';

export const tool = defineTool({
  name: t('tools.x509-certificate-viewer.title'),
  path: '/x509-certificate-viewer',
  description: t('tools.x509-certificate-viewer.description'),
  keywords: [
    'x509',
    'ssl',
    'tls',
    'certificate',
    'viewer',
    'parser',
    'pem',
    'der',
    'issuer',
    'common name',
    'chain',
    'bundle',
  ],
  component: () => import('./x509-certificate-viewer.vue'),
  icon: defineAsyncComponent(() => import('@vicons/tabler/es/FileCertificate')),
  createdAt: new Date('2026-12-18'),
  category: 'Crypto',
});
