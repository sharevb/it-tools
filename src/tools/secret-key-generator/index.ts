import { defineTool } from '../tool';
import { translate as t } from '@/plugins/i18n.plugin';

export const tool = defineTool({
  name: t('tools.secret-key-generator.title'),
  path: '/secret-key-generator',
  description: t('tools.secret-key-generator.description'),
  keywords: [
    'secret',
    'key',
    'generator',
    'random',
    'signing',
    'hmac',
    'jwt',
    'django',
    'session',
    'hex',
    'base64',
    'base64url',
  ],
  component: () => import('./secret-key-generator.vue'),
  icon: defineAsyncComponent(() => import('@vicons/tabler/es/Key')),
  createdAt: new Date('2026-12-30'),
  category: 'Crypto',
});
