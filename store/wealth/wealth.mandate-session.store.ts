import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * The AutoPay attempt clock — and nothing else.
 *
 * This store used to mirror the mandate: its status, the bank's failure reason,
 * and the authorization URL. That made it a second source of truth competing
 * with `GET /investment-order/:id/mandate/status`, and the two disagreed in both
 * directions — a persisted status outliving the order it was written for, and a
 * freshly-issued URL being cleared out from under the screen that was about to
 * render it by whichever effect happened to run next.
 *
 * Status now comes from the server, every time. The link is transient and owned
 * by the screen that opens it — it is single-use, so persisting it could only
 * ever hand someone a dead page. What genuinely has to survive the hand-off to a
 * bank app (or an app restart mid-authorization) is *when the attempt started*,
 * because the mandate status has no expiry of its own: without it, a bank that
 * never answers leaves the screen polling — and the user waiting — forever.
 */
export interface WealthMandateSessionSnapshot {
  investmentOrderId: string | null;
  /** Epoch ms the current authorization attempt began. */
  startedAt: number | null;
}

/** Longest we keep waiting on a bank before offering the user a way out. */
export const MANDATE_WAIT_LIMIT_MS = 10 * 60 * 1000;

const createEmptyMandateSession = (): WealthMandateSessionSnapshot => ({
  investmentOrderId: null,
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

/** The clock only counts for the order it was started against. */
export function isMandateAttemptFor(
  session: WealthMandateSessionSnapshot,
  investmentOrderId: string,
): boolean {
  return (
    Boolean(investmentOrderId) &&
    session.investmentOrderId === investmentOrderId &&
    session.startedAt != null
  );
}

interface WealthMandateSessionState {
  session: WealthMandateSessionSnapshot;

  /** Start (or restart) the clock for one order. */
  startMandateAttempt: (investmentOrderId: string) => void;
  resetMandateSession: () => void;
}

export const useWealthMandateSessionStore = create<WealthMandateSessionState>()(
  persist(
    (set) => ({
      session: createEmptyMandateSession(),

      startMandateAttempt: (investmentOrderId) =>
        set({ session: { investmentOrderId, startedAt: Date.now() } }),
      resetMandateSession: () => set({ session: createEmptyMandateSession() }),
    }),
    {
      name: 'wealth-mandate-session-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({ session: state.session }),
      // v1 persisted `redirectUrl`/`status`/`failureReason` alongside the clock.
      // Keeping them would resurrect the stale-status reads this store exists to
      // end, so the migration drops everything but the two fields above.
      version: 2,
      migrate: (persisted) => {
        const legacy = (
          persisted as { session?: Partial<WealthMandateSessionSnapshot> }
        )?.session;
        return {
          session: {
            investmentOrderId: legacy?.investmentOrderId ?? null,
            startedAt:
              typeof legacy?.startedAt === 'number' ? legacy.startedAt : null,
          },
        } as { session: WealthMandateSessionSnapshot };
      },
    },
  ),
);
