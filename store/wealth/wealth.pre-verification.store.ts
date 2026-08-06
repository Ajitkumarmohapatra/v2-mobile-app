import type { WealthPreVerificationResponse } from '@/api/types/wealth';
import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * How long a completed readiness run counts as "already done".
 *
 * `POST /wealth/pre-verification` is what re-enters core-server's FP onboarding
 * chain (`USER_PAN_VERIFIED` → `handleStartOnboarding`), so it has to run at
 * least once after the user's profile is complete. It is idempotent but not
 * free — it polls FP synchronously — so a run this recent is reused rather than
 * repeated by the screens downstream of it.
 *
 * Short on purpose: the stamp is persisted, and a user resuming a SIP the next
 * day should be re-checked, not trusted.
 */
export const PRE_VERIFICATION_FRESH_MS = 10 * 60 * 1000;

interface WealthPreVerificationState {
  result: WealthPreVerificationResponse | null;
  /**
   * Epoch ms of the last *completed* run, stamped alongside {@link result}.
   *
   * Kept beside the result rather than derived from it: the response body says
   * nothing about when it was obtained, and freshness is the only thing that
   * lets the consent guard skip a run the readiness screen just made.
   */
  lastRunAt: number | null;
  _hasHydrated: boolean;

  setHasHydrated: (value: boolean) => void;
  setPreVerificationResult: (
    result: WealthPreVerificationResponse | null,
  ) => void;
  clearPreVerification: () => void;
}

export const useWealthPreVerificationStore =
  create<WealthPreVerificationState>()(
    persist(
      (set) => ({
        result: null,
        lastRunAt: null,
        _hasHydrated: false,

        setHasHydrated: (value) => set({ _hasHydrated: value }),
        setPreVerificationResult: (result) =>
          set({ result, lastRunAt: result ? Date.now() : null }),
        clearPreVerification: () => set({ result: null, lastRunAt: null }),
      }),
      {
        name: 'wealth-pre-verification-storage-key',
        storage: createJSONStorage(() => zustandStorage),
        partialize: (state) => ({
          result: state.result,
          lastRunAt: state.lastRunAt,
        }),
        onRehydrateStorage: () => (state) => {
          state?.setHasHydrated(true);
        },
      },
    ),
  );

/**
 * True when readiness ran recently *and* came back verified.
 *
 * A run that reported `panVerified: false` is deliberately not fresh: that is
 * precisely the response for which core-server never emits `USER_PAN_VERIFIED`,
 * so the FP investment account cannot have been provisioned by it and the next
 * screen must ask again rather than assume.
 */
export function isPreVerificationFresh(
  state: Pick<WealthPreVerificationState, 'result' | 'lastRunAt'>,
  now: number = Date.now(),
): boolean {
  if (state.result?.panVerified !== true) return false;
  if (state.lastRunAt == null) return false;
  return now - state.lastRunAt < PRE_VERIFICATION_FRESH_MS;
}
