import { translate as t } from '@/plugins/i18n.plugin';
import { defineTool } from '../tool';

export const tool = defineTool({
  name: t('tools.look-alike-detector.title'),
  path: '/look-alike-detector',
  description: t('tools.look-alike-detector.description'),
  keywords: ['look', 'alike', 'detector', 'url', 'unicode', 'phishing'],
  component: () => import('./look-alike-detector.vue'),
  icon: defineAsyncComponent(() => import('@vicons/tabler/es/EqualNot')),
  createdAt: new Date('2026-12-20'),
  category: 'Text',
});
