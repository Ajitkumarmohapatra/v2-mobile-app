import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * Most identities we keep a seed for. A shared device only ever cycles through
 * a handful of logins; the cap stops the map growing without bound. Record key
 * order is insertion order, so the oldest identity is the one evicted.
 */
const MAX_TRACKED_IDENTITIES = 8;

interface AvatarState {
  /**
   * Opaque identity key → avatar seed. The key is a one-way hash of the user
   * id (see `avatarIdentityKey`), so no user identifier is written to disk.
   */
  seeds: Record<string, string>;

  _hasHydrated: boolean;
  setHasHydrated: (state: boolean) => void;

  /**
   * Writes `seed` for `key` **only if that identity has no seed yet**. An
   * established avatar is immutable for the lifetime of the app's local data.
   */
  ensureSeed: (key: string, seed: string) => void;
}

function withEviction(
  seeds: Record<string, string>,
  key: string,
  seed: string,
): Record<string, string> {
  const keys = Object.keys(seeds);
  const kept =
    keys.length < MAX_TRACKED_IDENTITIES
      ? keys
      : keys.slice(keys.length - MAX_TRACKED_IDENTITIES + 1);

  const next: Record<string, string> = {};
  for (const existing of kept) next[existing] = seeds[existing];
  next[key] = seed;
  return next;
}

/**
 * Persisted avatar identities, one seed per user, keyed by a hash of the user
 * id. Deliberately **not** wiped by `clearAllStores()` on logout: the avatar is
 * installation-local identity data, and the same user signing back in must get
 * the same face. Seeds are opaque random strings derived from no user data, so
 * nothing here is recoverable into PII.
 */
export const useAvatarStore = create<AvatarState>()(
  persist(
    (set) => ({
      seeds: {},
      _hasHydrated: false,

      setHasHydrated: (state) => set({ _hasHydrated: state }),

      ensureSeed: (key, seed) =>
        set((state) =>
          state.seeds[key]
            ? state
            : { seeds: withEviction(state.seeds, key, seed) },
        ),
    }),
    {
      name: 'avatar-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({ seeds: state.seeds }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);
