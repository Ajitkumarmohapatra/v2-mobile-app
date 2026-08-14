import { useFocusEffect, usePathname } from 'expo-router';
import { useCallback } from 'react';
import { Keyboard } from 'react-native';

const warned = new Set<string>();

/** Why a page body cannot answer the keyboard, or `null` when it can. */
export type MissingKeyboardAwareness = 'not-aware' | 'not-scrollable';

const COPY: Record<MissingKeyboardAwareness, string> = {
  'not-aware':
    'but its <Page> does not set keyboardAware. The focused input can end up ' +
    'behind the keyboard or the footer. Add keyboardAware to that <Page>.',
  'not-scrollable':
    'but its <Page> sets scrollable={false}. A static column has nothing to ' +
    'scroll, so anything under the keyboard is unreachable. Drop ' +
    'scrollable={false} on the <Page> that owns the input.',
};

export function useMissingKeyboardAwarenessWarning(
  missing: MissingKeyboardAwareness | null,
) {
  const pathname = usePathname();

  useFocusEffect(
    useCallback(() => {
      if (!__DEV__ || !missing) return;

      const subscription = Keyboard.addListener('keyboardDidShow', () => {
        const key = `${pathname}:${missing}`;
        if (warned.has(key)) return;
        warned.add(key);
        console.warn(
          `[Page] A keyboard opened on "${pathname}", ${COPY[missing]}\n` +
            'Ignore this if the input is inside a Drawer or Dialog — those ' +
            'handle the keyboard themselves.',
        );
      });

      return () => subscription.remove();
    }, [missing, pathname]),
  );
}
