import { Linking } from 'react-native';

import { logApiError } from '@/lib/observability';

const SUPPORT_EMAIL = 'support@blinkmoney.in';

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
