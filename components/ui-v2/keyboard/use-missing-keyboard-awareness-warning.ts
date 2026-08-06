import { useFocusEffect, usePathname } from 'expo-router';
import { useCallback } from 'react';
import { Keyboard } from 'react-native';

const warned = new Set<string>();

export function useMissingKeyboardAwarenessWarning(keyboardAware: boolean) {
  const pathname = usePathname();

  useFocusEffect(
    useCallback(() => {
      if (!__DEV__ || keyboardAware) return;

      const subscription = Keyboard.addListener('keyboardDidShow', () => {
        if (warned.has(pathname)) return;
        warned.add(pathname);
        console.warn(
          `[Page] A keyboard opened on "${pathname}", but its <Page> does not set ` +
            'keyboardAware. The focused input can end up behind the keyboard or ' +
            'the footer. Add keyboardAware to that <Page>.\n' +
            'Ignore this if the input is inside a Drawer or Dialog — those handle ' +
            'the keyboard themselves.',
        );
      });

      return () => subscription.remove();
    }, [keyboardAware, pathname]),
  );
}
