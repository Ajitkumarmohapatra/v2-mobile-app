import type { ReferralAttributionSource } from '@/lib/rewards/referral-source';
import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * The single source of truth for a referral code the *app* obtained on the
 * beneficiary's behalf — Play install referrer, or a deep link into an
 * installed app.
 *
 * Manually typed codes deliberately never land here. They live in the mobile
 * screen's own state for as long as the field is on screen, and the accepted
 * one is handed to `auth.otpRequest.referralCode` exactly as before. Keeping
 * the two apart is what lets the screen answer "was this code the user's doing
 * or ours?" — which is the whole of requirement 5's special-casing — without a
 * second flag that can disagree with the code it describes.
 *
 * `useInstallAttributionStore` remains the home of UTM/raw-referrer bookkeeping
 * for `POST /leads`; this store holds only the referral verdict. One capture
 * pipeline (`lib/rewards/referral-attribution`) writes to both.
 */

/** Where the automatic code stands with `GET /referrals/referrer`. */
export type ReferralValidationStatus =
  /** Captured, not yet checked (or the check could not be completed). */
  | 'pending'
  /** The API confirmed it. `referrerName` may still be null. */
  | 'validated'
  /** The API answered, and the answer was no. Never retried. */
  | 'rejected';

interface ReferralCapture {
  code: string;
  source: ReferralAttributionSource;
}

interface ReferralAttributionState {
  _hasHydrated: boolean;
  code: string | null;
  source: ReferralAttributionSource | null;
  status: ReferralValidationStatus | null;
  referrerName: string | null;
  capturedAt: string | null;
  /** Set once the code has been handed to a signup. Blocks all re-processing. */
  consumedAt: string | null;

  setHasHydrated: (hydrated: boolean) => void;
  captureReferral: (capture: ReferralCapture) => void;
  markValidated: (code: string, referrerName: string | null) => void;
  markRejected: (code: string) => void;
  markConsumed: (code: string) => void;
  clearReferralAttribution: () => void;
}

const initialState = {
  code: null,
  source: null,
  status: null,
  referrerName: null,
  capturedAt: null,
  consumedAt: null,
};

export const useReferralAttributionStore = create<ReferralAttributionState>()(
  persist(
    (set, get) => ({
      ...initialState,
      _hasHydrated: false,

      setHasHydrated: (hydrated) => set({ _hasHydrated: hydrated }),

      captureReferral: ({ code, source }) => {
        if (!code) return; // Never let an empty capture erase a real one.
        const state = get();

        // Already attributed to a signup. A later link belongs to a later
        // journey, not this one, and re-capturing here is how the same referral
        // would get applied twice or land on the wrong user.
        if (state.consumedAt) return;

        if (state.code === code) {
          // Same code arriving by a second route — nothing to change, and
          // resetting `status` here would re-run a lookup we already have.
          return;
        }

        // An install referrer only ever fills an empty slot: it describes how
        // the app got onto the device, so it must not displace a link the user
        // tapped afterwards. A deep link is a fresh, explicit intent and wins.
        if (state.code && source === 'install_referrer') return;

        set({
          code,
          source,
          status: 'pending',
          referrerName: null,
          capturedAt: new Date().toISOString(),
          consumedAt: null,
        });
      },

      markValidated: (code, referrerName) => {
        // Guarded on the code so a late response for a superseded capture
        // cannot mark the current one valid.
        if (get().code !== code) return;
        set({ status: 'validated', referrerName });
      },

      markRejected: (code) => {
        if (get().code !== code) return;
        set({ status: 'rejected', referrerName: null });
      },

      markConsumed: (code) => {
        if (get().code !== code) return;
        set({ consumedAt: new Date().toISOString() });
      },

      clearReferralAttribution: () => set(initialState),
    }),
    {
      name: 'referral-attribution-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({
        code: state.code,
        source: state.source,
        status: state.status,
        referrerName: state.referrerName,
        capturedAt: state.capturedAt,
        consumedAt: state.consumedAt,
      }),
      onRehydrateStorage: () => (state) => state?.setHasHydrated(true),
    },
  ),
);

/**
 * The automatic referral a screen should act on, or `''`.
 *
 * Empty before hydration, once consumed and once rejected — the three states in
 * which onboarding must behave exactly as it did before this flow existed.
 *
 * Returns a string rather than an object so it is safe to pass straight to
 * `useReferralAttributionStore(...)`: zustand v5 compares snapshots by
 * identity, and a selector that built a fresh object per call would re-render
 * forever.
 */
export function selectAutoReferralCode(
  state: ReferralAttributionState,
): string {
  if (!state._hasHydrated) return '';
  if (!state.code || state.consumedAt) return '';
  if (state.status === 'rejected') return '';
  return state.code;
}
