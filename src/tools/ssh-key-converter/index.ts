import { defineTool } from '../tool';

export const tool = defineTool({
  name: 'SSH Key Format Converter',
  path: '/ssh-key-converter',
  description: 'Convert SSH keys between different formats',
  keywords: ['ssh', 'key', 'rfc4716', 'pkcs1', 'pem', 'pkcs8', 'converter'],
  component: () => import('./ssh-key-converter.vue'),
  icon: defineAsyncComponent(() => import('@vicons/tabler/es/ShieldChevron')),
  createdAt: new Date('2026-11-29'),
  category: 'Crypto',
});
