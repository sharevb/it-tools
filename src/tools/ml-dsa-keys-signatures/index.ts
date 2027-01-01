import { defineTool } from '../tool';
import { translate as t } from '@/plugins/i18n.plugin';

export const tool = defineTool({
  name: t('tools.ml-dsa-keys-signatures.title'),
  path: '/ml-dsa-keys-signatures',
  description: t('tools.ml-dsa-keys-signatures.description'),
  keywords: [
    'ml-dsa',
    'ml-dsa-44',
    'ml-dsa-65',
    'ml-dsa-87',
    'dilithium',
    'fips 204',
    'post-quantum',
    'pqc',
    'key',
    'pair',
    'generator',
    'public',
    'private',
    'sign',
    'verify',
    'signature',
    'pem',
  ],
  component: () => import('./ml-dsa-keys-signatures.vue'),
  icon: defineAsyncComponent(() => import('@vicons/tabler/es/Signature')),
  createdAt: new Date('2026-12-31'),
  category: 'Crypto',
});
