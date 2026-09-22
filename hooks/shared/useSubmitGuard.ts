import { useCallback, useRef } from 'react';

import { useLatestRef } from '@/lib/utils';

export function useSubmitGuard<TArgs extends unknown[], TResult>(
  action: (...args: TArgs) => Promise<TResult>,
): (...args: TArgs) => Promise<TResult | undefined> {
  const inFlight = useRef(false);
  const actionRef = useLatestRef(action);

  return useCallback(
    async (...args: TArgs) => {
      if (inFlight.current) return undefined;
      inFlight.current = true;
      try {
        return await actionRef.current(...args);
      } finally {
        inFlight.current = false;
      }
    },
    [actionRef],
  );
}
