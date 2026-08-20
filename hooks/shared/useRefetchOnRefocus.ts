import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';

/**
 * Re-read a query every time the user comes back to a screen.
 *
 * `refetchOnWindowFocus` is off globally (see `app/_layout.tsx`) so that
 * foregrounding the app does not fire every observer at once; focused screens
 * are expected to ask for the reads they own. This is that ask, for the reads
 * whose value can change without the user doing anything on the device —
 * an investment order's status moves on a webhook or on the nightly
 * reconciliation, so a screen kept in the expo-router stack (which does not
 * remount) can otherwise sit on a placed SIP that has since failed.
 *
 * The first focus is skipped: it lands with the query's own initial fetch
 * already in flight, and refetching there would only double it.
 */
export function useRefetchOnRefocus(
  refetch: () => unknown,
  enabled = true,
): void {
  const skipFirst = useRef(true);

  useFocusEffect(
    useCallback(() => {
      if (skipFirst.current) {
        skipFirst.current = false;
        return;
      }
      if (enabled) void refetch();
    }, [enabled, refetch]),
  );
}
