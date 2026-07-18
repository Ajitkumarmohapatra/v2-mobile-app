import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export interface WealthMandateSessionSnapshot {
  investmentOrderId: string | null;
  redirectUrl: string | null;
  status: string | null;
  failureReason: string | null;
}

const createEmptyMandateSession = (): WealthMandateSessionSnapshot => ({
  investmentOrderId: null,
  redirectUrl: null,
  status: null,
  failureReason: null,
});

interface WealthMandateSessionState {
  session: WealthMandateSessionSnapshot;

  setMandateSession: (patch: Partial<WealthMandateSessionSnapshot>) => void;
  resetMandateSession: () => void;
}

export const useWealthMandateSessionStore = create<WealthMandateSessionState>()(
  persist(
    (set) => ({
      session: createEmptyMandateSession(),

      setMandateSession: (patch) =>
        set((state) => ({
          session: { ...state.session, ...patch },
        })),
      resetMandateSession: () => set({ session: createEmptyMandateSession() }),
    }),
    {
      name: 'wealth-mandate-session-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({ session: state.session }),
    },
  ),
);
