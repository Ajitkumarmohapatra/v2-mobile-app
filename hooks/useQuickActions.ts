import { isWeb } from '@/config/env';
import { logWarn } from '@/lib/observability';
import * as QuickActions from 'expo-quick-actions';
import { useQuickActionCallback } from 'expo-quick-actions/hooks';
import { useEffect } from 'react';
import { Linking, Platform } from 'react-native';

const CTO_EMAIL = 'varun.bhandia@blinkmoney.in';

const ACTIONS: QuickActions.Action[] = [
  {
    id: 'report_bug',
    title:
      Platform.OS === 'android' ? 'Issues? Mail our CTO' : 'Bugs or any issue?',
    subtitle: 'Mail our CTO',
    icon:
      Platform.OS === 'ios'
        ? 'symbol:envelope.circle.fill'
        : 'quick_action_mail',
    params: { url: `mailto:${CTO_EMAIL}` },
  },
];

// Module-level so the hook's effect (keyed on the callback) doesn't re-fire.
function openActionUrl(action: QuickActions.Action): void {
  const url = action.params?.url;
  if (typeof url !== 'string') return;
  Linking.openURL(url).catch((error) =>
    logWarn('Quick action could not open URL', error),
  );
}

/** App-icon long-press shortcuts to reach the CTO. */
export function useQuickActions(): void {
  useEffect(() => {
    if (isWeb) return;
    QuickActions.setItems(ACTIONS).catch((error) =>
      logWarn('Quick actions setup failed', error),
    );
  }, []);

  useQuickActionCallback(openActionUrl);
}
