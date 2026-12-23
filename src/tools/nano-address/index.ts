import { translate as t } from '@/plugins/i18n.plugin';
import { defineTool } from '../tool';

export const tool = defineTool({
  name: t('tools.nano-address.title'),
  path: '/nano-address',
  description: t('tools.nano-address.description'),
  keywords: [
    'nano',
    'xno',
    'xrb',
    'crypto',
    'address',
    'public',
    'key',
    'checksum',
    'validate',
    'raw',
    'unit',
    'converter',
  ],
  component: () => import('./nano-address.vue'),
  icon: defineAsyncComponent(() => import('@vicons/tabler/es/ZoomMoney')),
  createdAt: new Date('2026-12-23'),
  category: 'Crypto',
});
