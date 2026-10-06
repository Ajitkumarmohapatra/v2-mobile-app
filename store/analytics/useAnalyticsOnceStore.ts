import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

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

export function hasFiredOncePersisted(key: string): boolean {
  return Boolean(useAnalyticsOnceStore.getState().firedEvents[key]);
}

export function markFiredOncePersisted(key: string): void {
  useAnalyticsOnceStore.getState().markFired(key);
}
