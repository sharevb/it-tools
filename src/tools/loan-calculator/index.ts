import { defineTool } from '../tool';
import { translate as t } from '@/plugins/i18n.plugin';

export const tool = defineTool({
  name: t('tools.loan-calculator.title'),
  path: '/loan-calculator',
  description: t('tools.loan-calculator.description'),
  keywords: [
    'loan',
    'calculator',
    'mortgage',
    'credit',
    'interest',
    'annuity',
    'linear',
    'installment',
    'schedule',
    'amortization',
    'repayment',
    'apr',
    'jalali',
    'vam',
  ],
  component: () => import('./loan-calculator.vue'),
  icon: defineAsyncComponent(() => import('@vicons/tabler/es/Calculator')),
  createdAt: new Date('2026-12-30'),
  category: 'Finance',
});
