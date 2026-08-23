import { logWarn } from '@/lib/observability/logging';
import { clearAllPersistedData, clearAllStores } from '@/store/reset-stores';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import authSecureStorage, { isAuthStorageUnavailable } from './auth-storage';

export interface AuthUser {
  id: string;
  name?: string;
  phone?: string;
}

interface OtpRequestState {
  requestId: string | null;
  identifier: string | null;
  channel: 'email' | 'mobile' | null;
  referralCode: string | null;
  requestedAt: number | null;
}

interface AuthState {
  token: string | null;
  refreshToken: string | null;
  user: AuthUser | null;
  _hasHydrated: boolean;
  /**
   * The keychain could not be read this launch, so the empty session in memory
   * is a placeholder and not a fact. Nothing has been deleted — the store on
   * disk is intact and writes are suppressed until a read succeeds.
   */
  _storageUnavailable: boolean;
  otpRequest: OtpRequestState;

  setHasHydrated: (state: boolean) => void;
  setAuth: (token: string, user: AuthUser) => void;
  setUser: (user: AuthUser | null) => void;
  setToken: (token: string) => void;
  setSession: (token: string, refreshToken: string) => void;
  clearAuth: () => void;
  logout: () => void;
  forceLogout: (reason: ForcedLogoutReason) => void;
  setOtpRequest: (payload: {
    requestId: string;
    identifier: string;
    channel: 'email' | 'mobile';
    referralCode?: string | null;
    requestedAt?: number | null;
  }) => void;
  clearOtpRequest: () => void;
}

const createInitialOtpRequest = (): OtpRequestState => ({
  requestId: null,
  identifier: null,
  channel: null,
  referralCode: null,
  requestedAt: null,
});

/**
 * Why a session was thrown away without the user asking.
 *
 * - `partial-session` — a token with no user behind it. What a v1 → v2 store
 *   update produces, because the token lives in SecureStore (which survives)
 *   and the user id lived in v1's encrypted MMKV instance (which v2 did not
 *   open). Left alone this lands someone on the OTP screen still holding a
 *   bearer token.
 * - `migration-invalid` — a v1 blob that came across but did not parse into
 *   anything a session can be built from.
 */
export type ForcedLogoutReason = 'partial-session' | 'migration-invalid';

const createClearedAuthState = () => ({
  token: null,
  refreshToken: null,
  user: null,
  otpRequest: createInitialOtpRequest(),
});

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      refreshToken: null,
      user: null,
      _hasHydrated: false,
      _storageUnavailable: false,
      otpRequest: createInitialOtpRequest(),

      setHasHydrated: (state) => set({ _hasHydrated: state }),
      setAuth: (token, user) => set({ token, user }),
      setUser: (user) => set({ user }),
      setToken: (token) => set({ token }),
      setSession: (token, refreshToken) => set({ token, refreshToken }),
      clearAuth: () => set(createClearedAuthState()),
      logout: () => {
        clearAllStores();
        set(createClearedAuthState());
      },
      /**
       * Tear down a session the app cannot trust, completely.
       *
       * The half-authenticated state is the thing to avoid: a token that
       * survives next to a user record that does not is worse than being
       * signed out, because every screen behind the gate believes it is
       * authenticated and every request carries a bearer token nobody can
       * account for. So this wipes all three physical stores and the
       * SecureStore item, then reports hydrated with an empty session — the
       * launch gate reads that and sends the user to signup with nothing left
       * behind.
       *
       * Only for a session that was READ and found unusable. A session that
       * could not be read is a different thing entirely and must never come
       * here — see the `onRehydrateStorage` note below.
       */
      forceLogout: (reason) => {
        logWarn(`[auth] forced logout (${reason})`);
        clearAllPersistedData();
        // Overwrites the SecureStore blob; `removeItem` is write-based on
        // purpose, so a failed keychain delete cannot leave the token intact.
        void useAuthStore.persist.clearStorage();
        set({ ...createClearedAuthState(), _hasHydrated: true });
      },
      setOtpRequest: (payload) =>
        set({
          otpRequest: {
            requestId: payload.requestId,
            identifier: payload.identifier,
            channel: payload.channel,
            referralCode: payload.referralCode ?? null,
            requestedAt: payload.requestedAt ?? Date.now(),
          },
        }),
      clearOtpRequest: () => set({ otpRequest: createInitialOtpRequest() }),
    }),
    {
      name: 'auth-storage-key',
      storage: createJSONStorage(() => authSecureStorage),
      partialize: (state) => ({
        token: state.token,
        refreshToken: state.refreshToken,
        user: state.user,
        otpRequest: state.otpRequest,
      }),
      /**
       * `_hasHydrated` is set HERE, not from `onRehydrateStorage`.
       *
       * This is load-bearing. zustand wraps `set` so that every state change
       * writes the store back to storage, and hydration itself uses the raw
       * unwrapped setter — so `merge` does not write, but a
       * `setHasHydrated(true)` called after hydration does. That made the flag
       * flip the app's one and only post-hydration write.
       *
       * The consequence was a permanent logout from a momentary fault: if the
       * keychain read came back empty for any reason, the store hydrated to an
       * empty session and then *persisted* that empty session over the real
       * token, so every launch afterwards found a genuinely empty blob. A cold
       * first launch after an OTA is exactly when a slow keychain read is most
       * likely, which is why it read as "OTA logs everyone out". Setting the
       * flag during merge keeps hydration read-only.
       */
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<AuthState>;
        return {
          ...current,
          ...saved,
          otpRequest: {
            ...createInitialOtpRequest(),
            ...(saved.otpRequest ?? {}),
          },
          _hasHydrated: true,
        };
      },
      onRehydrateStorage: () => (state, error) => {
        if (!error && state) {
          // `merge` already flipped `_hasHydrated`, and calling a setter here
          // would trigger a write-back. See `merge`.
          return;
        }

        // The read failed. Do NOT wipe anything.
        //
        // "Unreadable" is not "invalid": a locked iOS device
        // (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`) or an Android keystore that is not
        // ready after a reboot both produce this, and a background push can
        // mount the app in exactly that state. The session is intact on disk —
        // it just cannot be read for the next few minutes or hours, which no
        // retry budget can wait out. Wiping here would delete a live account's
        // data over a fault that resolves itself on unlock, and the MMKV wipes
        // would succeed while the keychain write failed, leaving the token
        // behind and everything else gone.
        //
        // So: report hydrated with an empty session so the UI stops waiting,
        // flag it, and let the foreground retry in `app/_layout.tsx` rehydrate.
        // `auth-storage` suppresses writes while a read is failing, so the
        // placeholder below cannot reach disk.
        //
        // Deferred because zustand invokes this synchronously from `create()`
        // when the storage is synchronous, before the binding below exists.
        queueMicrotask(() => {
          if (isAuthStorageUnavailable()) {
            useAuthStore.setState({
              _hasHydrated: true,
              _storageUnavailable: true,
            });
            return;
          }

          // A different failure: the blob WAS read and could not be turned into
          // a session — malformed JSON, or a shape `merge` could not use. Here
          // the data is genuinely unusable rather than temporarily unreachable,
          // so leaving it would reproduce the same failure on every launch.
          // Clear it out properly instead of half-writing over it.
          useAuthStore.getState().forceLogout('migration-invalid');
        });
      },
    },
  ),
);
