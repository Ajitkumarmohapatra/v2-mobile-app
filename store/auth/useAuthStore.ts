import { clearAllStores } from '@/store/reset-stores';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import authSecureStorage from './auth-storage';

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
  otpRequest: OtpRequestState;

  setHasHydrated: (state: boolean) => void;
  setAuth: (token: string, user: AuthUser) => void;
  setUser: (user: AuthUser | null) => void;
  setToken: (token: string) => void;
  setSession: (token: string, refreshToken: string) => void;
  clearAuth: () => void;
  logout: () => void;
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
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<AuthState>;
        return {
          ...current,
          ...saved,
          otpRequest: {
            ...createInitialOtpRequest(),
            ...(saved.otpRequest ?? {}),
          },
        };
      },
      onRehydrateStorage: () => (state, error) => {
        if (error || !state) {
          useAuthStore.setState({
            ...createClearedAuthState(),
            _hasHydrated: true,
          });
          return;
        }
        state.setHasHydrated(true);
      },
    },
  ),
);
