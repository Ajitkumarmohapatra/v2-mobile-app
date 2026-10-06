import { isWeb } from '@/config/env';
import {
  logCrashBreadcrumb,
  logWarn,
  recordCrashError,
} from '@/lib/observability';
import * as QuickActions from 'expo-quick-actions';
import { useQuickActionCallback } from 'expo-quick-actions/hooks';
import { useEffect } from 'react';
import { AppState, Linking, Platform } from 'react-native';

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

function registerQuickActions(trigger: 'mount' | 'foreground'): void {
  if (QuickActions.maxCount === undefined) {
    logCrashBreadcrumb('Quick actions: native module not detected');
  }
  QuickActions.setItems(ACTIONS)
    .then(() => logCrashBreadcrumb(`Quick actions registered (${trigger})`))
    .catch((error) => {
      logWarn('Quick actions setup failed', error);
      recordCrashError(error, {
        feature: 'quick_actions',
        trigger,
        platform: Platform.OS,
      });
    });
}

export function useQuickActions(): void {
  useEffect(() => {
    if (isWeb) return;
    registerQuickActions('mount');
    if (Platform.OS !== 'android') return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') registerQuickActions('foreground');
    });
    return () => sub.remove();
  }, []);

  useQuickActionCallback(openActionUrl);
}
