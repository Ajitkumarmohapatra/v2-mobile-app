import type { UTMParams } from '@/api/types/lead.types';
import type { InstallReferrerSyncPayload } from '@/lib/attribution/attribution-sync-core';
import {
  attributionStorage,
  readV1InstallAttribution,
} from '@/store/persistence';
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
   * Delivery state for `POST /leads/install-referrer`.
   *
   * Capturing a referrer is only half the job — it is not attribution until the
   * backend has it. These three fields are the outbox: `syncPayload` holds what
   * still needs delivering, `syncedAt` records that the backend acknowledged
   * it, and `syncAttempts` bounds the retries. See
   * `lib/attribution/attribution-sync.ts`.
   */
  syncPayload: InstallReferrerSyncPayload | null;
  syncAttempts: number;
  syncedAt: string | null;
  /** Set when the backend rejected the payload as invalid — never retry it. */
  syncPermanentError: string | null;
  recoveryPayload: InstallReferrerSyncPayload | null;
  recoveryAttempts: number;

  setHasHydrated: (hydrated: boolean) => void;
  setInstallAttribution: (capture: InstallAttributionCapture) => void;
  recordInstallReferrerFailure: (errorMessage: string | null) => void;
  /** Fill UTM from a deep link, only when the install carried none. */
  backfillUtm: (utm: UTMParams) => void;

  /** Queue a payload for delivery. No-op once the backend has acknowledged. */
  enqueueSync: (payload: InstallReferrerSyncPayload) => void;
  recordSyncAttempt: () => void;
  markSynced: (recoveryPayload: InstallReferrerSyncPayload | null) => void;
  markSyncPermanentlyFailed: (reason: string) => void;
  recordRecoveryAttempt: () => void;
  setRecoveryPayload: (payload: InstallReferrerSyncPayload | null) => void;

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
  syncPayload: null,
  syncAttempts: 0,
  syncedAt: null,
  syncPermanentError: null,
  recoveryPayload: null,
  recoveryAttempts: 0,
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
      backfillUtm: (utm) => {
        if (get().utm) return;
        set({ utm });
      },

      enqueueSync: (payload) => {
        const state = get();
        // First touch is immutable. Once the backend has acknowledged this
        // install, nothing the app does later — a re-login, a deep link, a
        // second signup attempt on the same device — may queue another write.
        if (state.syncedAt) return;
        if (state.syncPermanentError) return;
        set({ syncPayload: payload, syncAttempts: 0 });
      },
      recordSyncAttempt: () => set({ syncAttempts: get().syncAttempts + 1 }),
      markSynced: (recoveryPayload) =>
        set({
          syncedAt: new Date().toISOString(),
          syncPayload: null,
          syncPermanentError: null,
          recoveryPayload,
          recoveryAttempts: 0,
        }),
      markSyncPermanentlyFailed: (reason) =>
        set({ syncPayload: null, syncPermanentError: reason }),
      recordRecoveryAttempt: () =>
        set({ recoveryAttempts: get().recoveryAttempts + 1 }),
      setRecoveryPayload: (payload) => set({ recoveryPayload: payload }),

      clearInstallAttribution: () => set(initialState),
    }),
    {
      name: 'install-attribution-storage-key',
      // Encrypted, dedicated instance — the raw referrer carries Meta
      // ciphertext and Google click ids. See `attribution-storage.native.ts`.
      storage: createJSONStorage(() => attributionStorage),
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
        syncPayload: state.syncPayload,
        syncAttempts: state.syncAttempts,
        syncedAt: state.syncedAt,
        syncPermanentError: state.syncPermanentError,
        recoveryPayload: state.recoveryPayload,
        recoveryAttempts: state.recoveryAttempts,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        adoptV1InstallAttribution(state);
        state.setHasHydrated(true);
      },
    },
  ),
);

/**
 * Carry v1's "already read the Play referrer" fact across the upgrade.
 *
 * v1 and v2 ship under one package id, so upgrading keeps v1's files. Both use
 * the persist key `install-attribution-storage-key`, but v1 wrote it to a
 * different MMKV instance, so v2 rehydrates blank on an upgraded device,
 * concludes it has never asked Play for the referrer, and asks — and Play
 * re-serves the original referrer for a further 90 days. A user who installed
 * from a campaign a year ago and simply updated the app would be re-attributed
 * as a brand new campaign install, and their referral code re-consumed.
 *
 * Runs once, on the rehydrate that finds no v2 state. Only the fields that
 * decide "has this install already been handled" are adopted; the campaign data
 * itself is left behind, because v1 already delivered it to the backend and the
 * backend's first-touch guard owns it from there.
 */
function adoptV1InstallAttribution(state: InstallAttributionState): void {
  if (state.hasCheckedInstallReferrer) return;
  if (state.syncedAt) return;

  const v1Snapshot = readV1InstallAttribution();
  if (!v1Snapshot) return;

  try {
    const parsed = JSON.parse(v1Snapshot) as {
      state?: { hasCheckedInstallReferrer?: unknown; status?: unknown };
    };
    if (parsed?.state?.hasCheckedInstallReferrer !== true) return;

    // Deferred: `attributionStorage` is synchronous MMKV, so zustand runs this
    // inline inside `create()` and the `useInstallAttributionStore` binding
    // does not exist yet. Calling it directly throws a TDZ `ReferenceError`
    // that zustand's internal try/catch swallows, so the adoption silently
    // no-opped on exactly the devices it exists for — upgraded installs — and
    // Play's referrer was re-read and the install re-attributed.
    queueMicrotask(() => {
      useInstallAttributionStore.setState({
        hasCheckedInstallReferrer: true,
        status:
          typeof parsed.state?.status === 'string'
            ? (parsed.state.status as InstallAttributionCaptureStatus)
            : 'empty',
        // v1 already POSTed this install's referrer. Marking it synced stops
        // the outbox re-sending an install the backend recorded long ago.
        syncedAt: new Date().toISOString(),
        errorMessage: 'migrated_from_v1',
      });
    });
  } catch {
    // Unparseable v1 blob: treat as absent. The worst case is a re-read of a
    // referrer the backend will deduplicate on first-touch anyway.
  }
}
