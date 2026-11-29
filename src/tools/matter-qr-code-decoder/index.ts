import { defineTool } from '../tool';
import { translate as t } from '@/plugins/i18n.plugin';

export const tool = defineTool({
  name: t('tools.matter-qr-code-decoder.title'),
  path: '/matter-qr-code-decoder',
  description: t('tools.matter-qr-code-decoder.description'),
  keywords: [
    'matter',
    'qrcode',
    'qr-code',
    'decoder',
    'onboarding',
    'payload',
    'pairing',
    'setup',
    'code',
    'discriminator',
    'passcode',
    'smart',
    'home',
    'iot',
  ],
  component: () => import('./matter-qr-code-decoder.vue'),
  icon: defineAsyncComponent(() => import('@vicons/tabler/es/Qrcode')),
  createdAt: new Date('2026-11-28'),
  category: 'Barcodes',
});
