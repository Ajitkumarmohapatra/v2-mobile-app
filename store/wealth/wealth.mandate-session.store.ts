import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export interface WealthMandateSessionSnapshot {
  investmentOrderId: string | null;
  redirectUrl: string | null;
  status: string | null;
  failureReason: string | null;
  /**
   * Epoch ms the attempt began. The mandate status has no expiry of its own, so
   * without this a bank that never resolves leaves the screen polling — and the
   * user waiting — forever.
   */
  startedAt: number | null;
}

/** Longest we keep waiting on a bank before offering the user a way out. */
export const MANDATE_WAIT_LIMIT_MS = 10 * 60 * 1000;

const createEmptyMandateSession = (): WealthMandateSessionSnapshot => ({
  investmentOrderId: null,
  redirectUrl: null,
  status: null,
  failureReason: null,
  startedAt: null,
});

/** True when the attempt has been running longer than we are willing to wait. */
export function isMandateWaitExhausted(
  session: WealthMandateSessionSnapshot,
  now: number = Date.now(),
): boolean {
  if (!session.startedAt) return false;
  return now - session.startedAt > MANDATE_WAIT_LIMIT_MS;
}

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
