import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

// Tracks one-shot analytics events that must fire at most once per user, e.g.
// upper-funnel acquisition signals to Meta. Keyed by `${userId}:${eventName}`
// so a different user on the same device still gets their first emit, while
// the same user re-logging in stays suppressed. Survives logout intentionally;
// reinstall resets.
interface AnalyticsOnceState {
  firedEvents: Record<string, true>;
  markFired: (key: string) => void;
}

const useAnalyticsOnceStore = create<AnalyticsOnceState>()(
  persist(
    (set) => ({
      firedEvents: {},
      markFired: (key) =>
        set((state) =>
          state.firedEvents[key]
            ? state
            : { firedEvents: { ...state.firedEvents, [key]: true } },
        ),
    }),
    {
      name: 'analytics-once-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({ firedEvents: state.firedEvents }),
    },
  ),
);

function buildKey(userId: string, eventName: string): string {
  return `${userId}:${eventName}`;
}

export function hasFiredOnce(userId: string, eventName: string): boolean {
  return Boolean(
    useAnalyticsOnceStore.getState().firedEvents[buildKey(userId, eventName)],
  );
}

export function markFiredOnce(userId: string, eventName: string): void {
  useAnalyticsOnceStore.getState().markFired(buildKey(userId, eventName));
}
