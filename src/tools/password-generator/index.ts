import { translate as t } from '@/plugins/i18n.plugin';
import { defineTool } from '../tool';

export const tool = defineTool({
  name: t('tools.password-generator.title'),
  path: '/password-generator',
  description: t('tools.password-generator.description'),
  keywords: ['password', 'generator', 'random', 'secure', 'uppercase', 'lowercase', 'numbers', 'symbols'],
  component: () => import('./password-generator.vue'),
  icon: defineAsyncComponent(() => import('@vicons/material/es/PasswordRound')),
  createdAt: new Date('2026-12-03'),
  category: 'Generators',
});
