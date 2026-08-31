import { logApiError } from '@/lib/observability';
import { Linking } from 'react-native';

const SUPPORT_EMAIL = 'support@blinkmoney.in';
const SUPPORT_WHATSAPP_NUMBER = '919004311470';
const SUPPORT_MESSAGE = 'Hi BlinkMoney Team, I need some help!';

/** `wa.me` deep link — the number lives here so no screen hardcodes it. */
export function supportWhatsAppUrl(message: string = SUPPORT_MESSAGE): string {
  return `https://wa.me/${SUPPORT_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

export function openSupportEmail(context: {
  flow: string;
  screen: string;
}): void {
  void Linking.openURL(`mailto:${SUPPORT_EMAIL}`).catch((error) => {
    logApiError(error, {
      api: 'support_email',
      flow: context.flow,
      screen: context.screen,
      action: 'open',
      safePayload: { support_open_failed: true },
    });
  });
}

export function openSupportWhatsApp(context: {
  flow: string;
  screen: string;
  reference?: string | null;
}): void {
  const reference = context.reference?.trim();
  const message = reference
    ? `${SUPPORT_MESSAGE} (Order ID: ${reference})`
    : SUPPORT_MESSAGE;
  void Linking.openURL(supportWhatsAppUrl(message)).catch((error) => {
    logApiError(error, {
      api: 'support_whatsapp',
      flow: context.flow,
      screen: context.screen,
      action: 'open',
      safePayload: { support_open_failed: true },
    });
  });
}
