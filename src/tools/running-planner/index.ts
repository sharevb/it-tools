import { translate as t } from '@/plugins/i18n.plugin';
import { defineTool } from '../tool';

export const tool = defineTool({
  name: t('tools.running-planner.title'),
  path: '/running-planner',
  description: t('tools.running-planner.description'),
  keywords: ['running', 'pace', 'marathon', 'planner'],
  component: () => import('./running-planner.vue'),
  icon: defineAsyncComponent(() => import('@vicons/tabler/es/Run')),
  createdAt: new Date('2026-11-29'),
  category: 'Data',
});
