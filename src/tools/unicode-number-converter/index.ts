import { defineTool } from '../tool';
import { translate as t } from '@/plugins/i18n.plugin';

export const tool = defineTool({
  name: t('tools.unicode-number-converter.title'),
  path: '/unicode-number-converter',
  description: t('tools.unicode-number-converter.description'),
  keywords: [
    'unicode',
    'number',
    'numeral',
    'digit',
    'converter',
    'ascii',
    'english',
    'persian',
    'farsi',
    'arabic',
    'hindi',
    'indian',
    'chinese',
    'japanese',
    'thai',
    'fullwidth',
  ],
  component: () => import('./unicode-number-converter.vue'),
  icon: defineAsyncComponent(() => import('@vicons/tabler/es/Language')),
  createdAt: new Date('2026-12-30'),
  category: 'Text',
});
