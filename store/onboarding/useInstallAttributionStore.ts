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
  referrerClickTimestampServerSeconds: number | null;
  installBeginTimestampServerSeconds: number | null;
  installVersion: string | null;
  googlePlayInstant: boolean | null;
  capturedAt: string;
  errorMessage: string | null;
};

interface InstallAttributionState {
  _hasHydrated: boolean;
  hasCheckedInstallReferrer: boolean;
  installReferrerAttempts: number;
  status: InstallAttributionCaptureStatus | null;
  rawReferrer: string | null;
  utm: UTMParams | null;
  referrerClickTimestampSeconds: number | null;
  installBeginTimestampSeconds: number | null;
  /** Google-signed copies of the two timestamps above. */
  referrerClickTimestampServerSeconds: number | null;
  installBeginTimestampServerSeconds: number | null;
  installVersion: string | null;
  googlePlayInstant: boolean | null;
  capturedAt: string | null;
  errorMessage: string | null;
  /**
   * iOS Apple Search Ads token. Captured on a different path from the Android
   * Play referrer — and cached only for reference, since it is refetched at
   * send time — so the referrer read must never clear it.
   */
  adServicesToken: string | null;
  setHasHydrated: (hydrated: boolean) => void;
  setInstallAttribution: (capture: InstallAttributionCapture) => void;
  recordInstallReferrerFailure: (errorMessage: string | null) => void;
  setAdServicesToken: (token: string | null) => void;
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
  referrerClickTimestampServerSeconds: null,
  installBeginTimestampServerSeconds: null,
  installVersion: null,
  googlePlayInstant: null,
  capturedAt: null,
  errorMessage: null,
  adServicesToken: null,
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
          referrerClickTimestampServerSeconds:
            capture.referrerClickTimestampServerSeconds,
          installBeginTimestampServerSeconds:
            capture.installBeginTimestampServerSeconds,
          installVersion: capture.installVersion,
          googlePlayInstant: capture.googlePlayInstant,
          capturedAt: capture.capturedAt,
          errorMessage: capture.errorMessage,
        }),
      recordInstallReferrerFailure: (errorMessage) =>
        set({
          installReferrerAttempts: get().installReferrerAttempts + 1,
          status: 'failed',
          errorMessage,
        }),
      setAdServicesToken: (token) => set({ adServicesToken: token }),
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
        referrerClickTimestampServerSeconds:
          state.referrerClickTimestampServerSeconds,
        installBeginTimestampServerSeconds:
          state.installBeginTimestampServerSeconds,
        installVersion: state.installVersion,
        googlePlayInstant: state.googlePlayInstant,
        capturedAt: state.capturedAt,
        errorMessage: state.errorMessage,
        adServicesToken: state.adServicesToken,
      }),
      onRehydrateStorage: () => (state) => state?.setHasHydrated(true),
    },
  ),
);
