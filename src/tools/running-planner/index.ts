import { defineTool } from '../tool';

export const tool = defineTool({
  name: 'Running Pace Planner',
  path: '/running-planner',
  description: 'Running pace planner tool to help you plan your running pace and training schedule.',
  keywords: ['running', 'pace', 'marathon', 'planner'],
  component: () => import('./running-planner.vue'),
  icon: defineAsyncComponent(() => import('@vicons/tabler/es/Run')),
  createdAt: new Date('2026-11-29'),
  category: 'Data',
});
