import { logWarn } from '@/lib/observability/logging';
import zustandStorage from '@/store/persistence';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * Remembers which SIPs have already had their 7-day retention event reported,
 * so the event fires at most once per user per SIP — across launches, logouts
 * and, as far as the platform allows, reinstalls.
 *
 * WHY A SECOND STORE
 *
 * `useAnalyticsOnceStore` is keyed by event name and holds one flag per user;
 * this one holds a flag per *order*, which grows without bound if the two share
 * a record. Separate persist keys also mean a corrupted retention record can be
 * dropped without losing the upper-funnel once-flags.
 *
 * SURVIVING A REINSTALL
 *
 * MMKV lives in the app sandbox and is erased by an uninstall. Two platform
 * mechanisms bring the record back, neither of them guaranteed:
 *
 *  - iOS: keychain items outlive the app, so the mirror below is read back on
 *    the next install and unioned into the fresh MMKV record. This is the
 *    reliable half.
 *  - Android: keystore-backed SecureStore is wiped with the app, but the
 *    manifest sets `android:allowBackup="true"`, so Google Auto Backup restores
 *    the MMKV file itself when the user has backup enabled. Best effort.
 *
 * What is left over — an Android reinstall with no backup, inside the firing
 * window — can re-report a SIP once. The window in `lib/wealth/sip-retention.ts`
 * is what keeps that from being common, and Google Ads should count this
 * conversion action "One" per click so the residue is deduped ad-side too.
 */

const KEYCHAIN_ITEM = 'blinkmoney.sip-retention.fired.v1';

/**
 * Keychain items are small by design, and this one is rewritten on every mark.
 * 200 keys is far more SIPs than a user will ever hold, and the oldest entries
 * are the safest to lose: they are the ones already past the firing window.
 */
const MAX_MIRRORED_KEYS = 200;

interface SipRetentionState {
  /** `${userId}:${orderId}` -> reported. Insertion-ordered; oldest first. */
  firedKeys: Record<string, true>;
  _hasHydrated: boolean;
  markFired: (key: string) => void;
}

function readKeychainKeys(): string[] {
  try {
    const raw = SecureStore.getItem(KEYCHAIN_ITEM);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((value): value is string => typeof value === 'string');
  } catch (err) {
    if (__DEV__) logWarn('[sip-retention] keychain read failed', err);
    return [];
  }
}

function writeKeychainKeys(keys: string[]): void {
  try {
    SecureStore.setItem(
      KEYCHAIN_ITEM,
      JSON.stringify(keys.slice(-MAX_MIRRORED_KEYS)),
      { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK },
    );
  } catch (err) {
    if (__DEV__) logWarn('[sip-retention] keychain write failed', err);
  }
}

const useSipRetentionStore = create<SipRetentionState>()(
  persist(
    (set) => ({
      firedKeys: {},
      _hasHydrated: false,

      markFired: (key) =>
        set((state) => {
          if (state.firedKeys[key]) return state;
          const firedKeys = { ...state.firedKeys, [key]: true as const };
          writeKeychainKeys(Object.keys(firedKeys));
          return { firedKeys };
        }),
    }),
    {
      name: 'sip-retention-once-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({ firedKeys: state.firedKeys }),
      /**
       * Hydration completes here rather than in `onRehydrateStorage`: a setter
       * called from there runs after the store object exists but before the
       * module binding is assigned, which throws on synchronous storage and
       * leaves the flag false forever.
       */
      merge: (persisted, current) => {
        const persistedKeys =
          (persisted as Partial<SipRetentionState> | undefined)?.firedKeys ??
          {};
        const firedKeys: Record<string, true> = { ...persistedKeys };
        for (const key of readKeychainKeys()) firedKeys[key] = true;
        return { ...current, firedKeys, _hasHydrated: true };
      },
    },
  ),
);

/**
 * Make sure the persisted record is loaded before anything reads it — emitting
 * against an empty record would re-report every SIP on the first orders read of
 * a cold start.
 *
 * `merge` normally does this during `create`, because both storage backends are
 * synchronous. But zustand skips `merge` entirely when `getItem` throws, and the
 * flag would then stay false for the life of the process, silently disabling the
 * signal; so a caller that finds it false rebuilds what it can from the keychain
 * mirror. That is only sound because hydration is synchronous: by the time an
 * orders response has come back, it has either finished or failed — never "not
 * started". A marker written in between is not lost either, since `merge` unions
 * the keychain mirror it was already written to.
 */
export function ensureSipRetentionReady(): void {
  if (useSipRetentionStore.getState()._hasHydrated) return;
  const firedKeys: Record<string, true> = {
    ...useSipRetentionStore.getState().firedKeys,
  };
  for (const key of readKeychainKeys()) firedKeys[key] = true;
  useSipRetentionStore.setState({ firedKeys, _hasHydrated: true });
}

function buildKey(userId: string, orderId: string): string {
  return `${userId}:${orderId}`;
}

export function hasReportedSipRetention(
  userId: string,
  orderId: string,
): boolean {
  return Boolean(
    useSipRetentionStore.getState().firedKeys[buildKey(userId, orderId)],
  );
}

export function markSipRetentionReported(
  userId: string,
  orderId: string,
): void {
  useSipRetentionStore.getState().markFired(buildKey(userId, orderId));
}
