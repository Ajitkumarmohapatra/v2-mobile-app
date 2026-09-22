import { logWarn } from '@/lib/observability/logging';
import zustandStorage from '@/store/persistence';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

const KEYCHAIN_ITEM = 'blinkmoney.sip-retention.fired.v1';
const MAX_MIRRORED_KEYS = 200;

interface SipRetentionState {
  reportedSipKeys: Record<string, true>;
  hasHydrated: boolean;
  markSipReported: (sipKey: string) => void;
}

function readReportedSipKeysFromPersistedState(
  persistedState: unknown,
): Record<string, true> {
  if (!persistedState || typeof persistedState !== 'object') return {};
  if (!('reportedSipKeys' in persistedState)) return {};

  const reportedSipKeys = persistedState.reportedSipKeys;
  if (
    !reportedSipKeys ||
    typeof reportedSipKeys !== 'object' ||
    Array.isArray(reportedSipKeys)
  ) {
    return {};
  }

  const validReportedSipKeys: Record<string, true> = {};
  for (const [sipKey, isReported] of Object.entries(reportedSipKeys)) {
    if (isReported === true) validReportedSipKeys[sipKey] = true;
  }
  return validReportedSipKeys;
}

function readReportedSipKeysFromKeychain(): string[] {
  try {
    const storedSipKeys = SecureStore.getItem(KEYCHAIN_ITEM);
    if (!storedSipKeys) return [];

    const parsedSipKeys: unknown = JSON.parse(storedSipKeys);
    if (!Array.isArray(parsedSipKeys)) return [];

    return parsedSipKeys.filter(
      (sipKey): sipKey is string => typeof sipKey === 'string',
    );
  } catch (error) {
    if (__DEV__) logWarn('[sip-retention] keychain read failed', error);
    return [];
  }
}

function writeReportedSipKeysToKeychain(reportedSipKeys: string[]): void {
  try {
    SecureStore.setItem(
      KEYCHAIN_ITEM,
      JSON.stringify(reportedSipKeys.slice(-MAX_MIRRORED_KEYS)),
      { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK },
    );
  } catch (error) {
    if (__DEV__) logWarn('[sip-retention] keychain write failed', error);
  }
}

const useSipRetentionStore = create<SipRetentionState>()(
  persist(
    (set) => ({
      reportedSipKeys: {},
      hasHydrated: false,

      markSipReported: (sipKey) =>
        set((state) => {
          if (state.reportedSipKeys[sipKey]) return state;

          const reportedSipKeys: Record<string, true> = {
            ...state.reportedSipKeys,
            [sipKey]: true,
          };
          writeReportedSipKeysToKeychain(Object.keys(reportedSipKeys));
          return { reportedSipKeys };
        }),
    }),
    {
      name: 'sip-retention-once-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({ reportedSipKeys: state.reportedSipKeys }),
      merge: (persisted, current) => {
        const reportedSipKeys: Record<string, true> = {
          ...readReportedSipKeysFromPersistedState(persisted),
        };

        for (const sipKey of readReportedSipKeysFromKeychain()) {
          reportedSipKeys[sipKey] = true;
        }

        return { ...current, reportedSipKeys, hasHydrated: true };
      },
    },
  ),
);

export function ensureSipRetentionReady(): void {
  const retentionState = useSipRetentionStore.getState();
  if (retentionState.hasHydrated) return;

  const reportedSipKeys: Record<string, true> = {
    ...retentionState.reportedSipKeys,
  };
  for (const sipKey of readReportedSipKeysFromKeychain()) {
    reportedSipKeys[sipKey] = true;
  }

  useSipRetentionStore.setState({ reportedSipKeys, hasHydrated: true });
}

function buildSipRetentionKey(userId: string, orderId: string): string {
  return `${userId}:${orderId}`;
}

export function hasReportedSipRetention(
  userId: string,
  orderId: string,
): boolean {
  return Boolean(
    useSipRetentionStore.getState().reportedSipKeys[
      buildSipRetentionKey(userId, orderId)
    ],
  );
}

export function markSipRetentionReported(
  userId: string,
  orderId: string,
): void {
  useSipRetentionStore
    .getState()
    .markSipReported(buildSipRetentionKey(userId, orderId));
}
