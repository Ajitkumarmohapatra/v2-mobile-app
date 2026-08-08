import type { UTMParams } from '@/api/types/lead.types';
import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type InstallAttributionCaptureStatus =
  'captured' | 'empty' | 'unsupported' | 'failed';

type InstallAttributionCapture = {
  status: InstallAttributionCaptureStatus;
  rawReferrer: string | null;
  utm: UTMParams | null;
  referrerClickTimestampSeconds: number | null;
  installBeginTimestampSeconds: number | null;
  capturedAt: string;
  errorMessage: string | null;
};

interface InstallAttributionState {
  _hasHydrated: boolean;
  hasCheckedInstallReferrer: boolean;
  /**
   * Inconclusive install-referrer reads so far.
   *
   * A `failed` read is not an answer — Play was updating, or the service
   * refused the bind — so the flag above stays false and a later cold start
   * tries again. This counter is what stops "try again" from meaning "forever".
   */
  installReferrerAttempts: number;
  status: InstallAttributionCaptureStatus | null;
  rawReferrer: string | null;
  utm: UTMParams | null;
  referrerClickTimestampSeconds: number | null;
  installBeginTimestampSeconds: number | null;
  capturedAt: string | null;
  errorMessage: string | null;
  setHasHydrated: (hydrated: boolean) => void;
  setInstallAttribution: (capture: InstallAttributionCapture) => void;
  recordInstallReferrerFailure: (errorMessage: string | null) => void;
  /** Fill UTM from a deep link, only when the install carried none. */
  backfillUtm: (utm: UTMParams) => void;
  clearInstallAttribution: () => void;
}

const initialState = {
  hasCheckedInstallReferrer: false,
  installReferrerAttempts: 0,
  status: null,
  rawReferrer: null,
  utm: null,
  referrerClickTimestampSeconds: null,
  installBeginTimestampSeconds: null,
  capturedAt: null,
  errorMessage: null,
};

export const useInstallAttributionStore = create<InstallAttributionState>()(
  persist(
    (set, get) => ({
      ...initialState,
      _hasHydrated: false,
      setHasHydrated: (hydrated) => set({ _hasHydrated: hydrated }),
      setInstallAttribution: (capture) =>
        set({
          hasCheckedInstallReferrer: true,
          status: capture.status,
          rawReferrer: capture.rawReferrer,
          utm: capture.utm,
          referrerClickTimestampSeconds: capture.referrerClickTimestampSeconds,
          installBeginTimestampSeconds: capture.installBeginTimestampSeconds,
          capturedAt: capture.capturedAt,
          errorMessage: capture.errorMessage,
        }),
      recordInstallReferrerFailure: (errorMessage) =>
        set({
          installReferrerAttempts: get().installReferrerAttempts + 1,
          status: 'failed',
          errorMessage,
        }),
      backfillUtm: (utm) => {
        if (get().utm) return;
        set({ utm });
      },
      clearInstallAttribution: () => set(initialState),
    }),
    {
      name: 'install-attribution-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({
        hasCheckedInstallReferrer: state.hasCheckedInstallReferrer,
        installReferrerAttempts: state.installReferrerAttempts,
        status: state.status,
        rawReferrer: state.rawReferrer,
        utm: state.utm,
        referrerClickTimestampSeconds: state.referrerClickTimestampSeconds,
        installBeginTimestampSeconds: state.installBeginTimestampSeconds,
        capturedAt: state.capturedAt,
        errorMessage: state.errorMessage,
      }),
      onRehydrateStorage: () => (state) => state?.setHasHydrated(true),
    },
  ),
);
