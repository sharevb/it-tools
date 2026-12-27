import { defineAsyncComponent } from 'vue';
import { defineTool } from '../tool';
import { translate } from '@/plugins/i18n.plugin';

export const tool = defineTool({
  name: translate('tools.landscape-portrait.title'),
  path: '/landscape-portrait',
  description: translate('tools.landscape-portrait.description'),
  keywords: ['landscape', 'portrait', 'photo', 'image', 'blur', 'background', 'story', 'vertical', 'orientation'],
  component: () => import('./landscape-portrait.vue'),
  icon: defineAsyncComponent(() => import('@vicons/tabler/es/ArrowsShuffle')),
  createdAt: new Date('2026-12-26'),
  category: 'Images',
});
