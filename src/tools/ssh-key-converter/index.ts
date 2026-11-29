import { translate as t } from '@/plugins/i18n.plugin';
import { defineTool } from '../tool';

export const tool = defineTool({
  name: t('tools.ssh-key-converter.title'),
  path: '/ssh-key-converter',
  description: t('tools.ssh-key-converter.description'),
  keywords: ['ssh', 'key', 'rfc4716', 'pkcs1', 'pem', 'pkcs8', 'converter'],
  component: () => import('./ssh-key-converter.vue'),
  icon: defineAsyncComponent(() => import('@vicons/tabler/es/ShieldChevron')),
  createdAt: new Date('2026-11-29'),
  category: 'Crypto',
});
