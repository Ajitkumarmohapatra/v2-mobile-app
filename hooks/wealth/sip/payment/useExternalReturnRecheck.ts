import { useAuthStore } from '@/store/auth';
import { useCallback, useEffect, useRef } from 'react';
import type { AppStateStatus } from 'react-native';
import { AppState } from 'react-native';

export function useExternalReturnRecheck(input: {
  enabled: boolean;
  onReturn: () => void | Promise<void>;
}) {
  const { enabled, onReturn } = input;

  const sessionReady = useAuthStore(
    (state) => state._hasHydrated && Boolean(state.token),
  );

  const closed = useRef(false);
  const inFlight = useRef(false);
  const deferred = useRef(false);
  const appState = useRef<AppStateStatus>(AppState.currentState);

  const handler = useRef(onReturn);
  handler.current = onReturn;
  const armed = useRef(enabled);
  armed.current = enabled;
  const ready = useRef(sessionReady);
  ready.current = sessionReady;

  useEffect(() => {
    closed.current = false;
    return () => {
      closed.current = true;
    };
  }, []);

  const run = useCallback(async () => {
    if (closed.current || !armed.current) {
      deferred.current = false;
      return;
    }
    if (inFlight.current) return;
    if (!ready.current) {
      deferred.current = true;
      return;
    }
    deferred.current = false;
    inFlight.current = true;
    try {
      await handler.current();
    } finally {
      inFlight.current = false;
    }
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      const previous = appState.current;
      appState.current = next;
      if (next !== 'active') return;
      if (previous !== 'background' && previous !== 'inactive') return;
      void run();
    });
    return () => subscription.remove();
  }, [run]);

  useEffect(() => {
    if (!sessionReady || !deferred.current) return;
    void run();
  }, [run, sessionReady]);

  const onBrowserSheetResolved = useCallback(() => {
    void run();
  }, [run]);

  return { onBrowserSheetResolved };
}
