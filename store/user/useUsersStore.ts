import type { User } from '@/api/types/user.types';
import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

type EditingSection = 'NONE' | 'BASIC_DETAILS' | 'BANK_ACCOUNT';

const MASKED_MOBILE_PATTERN = /[*xX]/;

function isMaskedMobile(value: unknown): value is string {
  return typeof value === 'string' && MASKED_MOBILE_PATTERN.test(value);
}

function isUnmaskedMobile(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    !isMaskedMobile(value)
  );
}

function resolveStoreMobile(
  incomingMobile: unknown,
  currentMobile: string | null | undefined,
): string | undefined {
  if (typeof incomingMobile !== 'string') {
    return undefined;
  }

  const trimmedMobile = incomingMobile.trim();

  if (!MASKED_MOBILE_PATTERN.test(trimmedMobile)) {
    return trimmedMobile;
  }

  return isUnmaskedMobile(currentMobile) ? currentMobile.trim() : '';
}

function sanitizeUserForStore<T extends Partial<User> | null>(
  user: T,
  currentUser?: Partial<User> | null,
): T {
  if (!user || !('mobile' in user)) {
    return user;
  }

  const mobile = resolveStoreMobile(user.mobile, currentUser?.mobile);
  if (mobile === undefined) {
    return user;
  }

  return { ...user, mobile } as T;
}

interface UsersState {
  /** Persisted: full user profile loaded from the API. */
  user: User | null;

  /** Ephemeral UI state – not persisted. */
  fetchedPan: string | null;
  editingProfileSection: EditingSection;

  _hasHydrated: boolean;
  setHasHydrated: (state: boolean) => void;

  // Actions
  setUser: (user: User) => void;
  /** Shallow-merge into persisted user (no-op if user is null). */
  mergeUser: (patch: Partial<User>) => void;
  clearUser: () => void;
  setFetchedPan: (pan: string | null) => void;
  setEditingProfileSection: (section: EditingSection) => void;
  resetUsersState: () => void;
}

export const useUserStore = create<UsersState>()(
  persist(
    (set) => ({
      user: null,
      fetchedPan: null,
      editingProfileSection: 'NONE',
      _hasHydrated: false,

      setHasHydrated: (state) => set({ _hasHydrated: state }),

      setUser: (user) =>
        set((state) => ({
          user: sanitizeUserForStore(user, state.user) as User,
        })),
      mergeUser: (patch) =>
        set((state) =>
          state.user
            ? {
                user: sanitizeUserForStore(
                  { ...state.user, ...patch },
                  state.user,
                ) as User,
              }
            : state,
        ),
      clearUser: () => set({ user: null }),
      setFetchedPan: (pan) => set({ fetchedPan: pan }),
      setEditingProfileSection: (section) =>
        set({ editingProfileSection: section }),
      resetUsersState: () =>
        set({ user: null, fetchedPan: null, editingProfileSection: 'NONE' }),
    }),
    {
      name: 'users-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      // Persist only the user object — within it strip sensitive PII that backend
      // currently over-fetches (panNumber, dateOfBirth). These re-hydrate from
      // GET /users/{id} when next screen needs them. Reduces blast radius if MMKV
      // storage is exfiltrated from a compromised device.
      partialize: (state) => ({
        user: state.user
          ? {
              ...sanitizeUserForStore(state.user),
              panNumber: null,
              dateOfBirth: null,
            }
          : null,
      }),

      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as { user?: User | null };
        return {
          ...current,
          user: saved.user ? (sanitizeUserForStore(saved.user) as User) : null,
          _hasHydrated: true,
        };
      },
      onRehydrateStorage: () => (state, error) => {
        if (!error && state) return;

        // Deferred, and that is the whole point.
        //
        // This storage is synchronous MMKV, so zustand runs hydration inline
        // inside `create()` — this callback fires *before* the `useUserStore`
        // binding below exists. Referencing it directly throws a TDZ
        // `ReferenceError` that zustand's internal try/catch swallows, so the
        // recovery silently never ran and `_hasHydrated` stayed false forever:
        // `app/index.tsx` waits on that flag and the splash is already hidden,
        // which is a blank screen on every launch with no way out. A microtask
        // is late enough for the binding to be initialised.
        queueMicrotask(() => {
          useUserStore.setState({ user: null, _hasHydrated: true });
        });
      },
    },
  ),
);

export const useUsersStore = useUserStore;
