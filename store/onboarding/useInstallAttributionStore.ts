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
  hasCheckedInstallReferrer: boolean;
  status: InstallAttributionCaptureStatus | null;
  rawReferrer: string | null;
  utm: UTMParams | null;
  referrerClickTimestampSeconds: number | null;
  installBeginTimestampSeconds: number | null;
  capturedAt: string | null;
  errorMessage: string | null;
  setInstallAttribution: (capture: InstallAttributionCapture) => void;
  clearInstallAttribution: () => void;
}

const initialState = {
  hasCheckedInstallReferrer: false,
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
    (set) => ({
      ...initialState,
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
      clearInstallAttribution: () => set(initialState),
    }),
    {
      name: 'install-attribution-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({
        hasCheckedInstallReferrer: state.hasCheckedInstallReferrer,
        status: state.status,
        rawReferrer: state.rawReferrer,
        utm: state.utm,
        referrerClickTimestampSeconds: state.referrerClickTimestampSeconds,
        installBeginTimestampSeconds: state.installBeginTimestampSeconds,
        capturedAt: state.capturedAt,
        errorMessage: state.errorMessage,
      }),
    },
  ),
);
