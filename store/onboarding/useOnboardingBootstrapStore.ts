import type { LeadResponse } from '@/api/types/lead.types';
import type { BankAccountResponseDto } from '@/api/types/user.types';
import type { SignupProductInterest } from '@/lib/signup/intent';
import {
  ONBOARDING_BOOTSTRAP_SCHEMA_VERSION,
  applyGuardedAuthoritativeSnapshotResource,
  applyGuardedOnboardingSynchronization,
  applyGuardedRuntimeOrderEvidence,
  applyGuardedSnapshotResource,
  applyOwnerBoundLeadProductInterest,
  canonicalizeOnboardingBootstrapSnapshot,
  captureSnapshotResourceGuard,
  createEmptyOnboardingBootstrapSnapshot,
  getOnboardingSnapshotForOwner,
  isOnboardingOwnerGuardCurrent,
  mergeOnboardingLeadFacts,
  normalizeOnboardingBanks,
  normalizeOnboardingLead,
  normalizeOnboardingProfile,
  partializeOnboardingBootstrapSnapshot,
  recordKnownPositiveBankExistence,
  type BootstrapRequiredResource,
  type OnboardingBootstrapSnapshot,
  type OnboardingBootstrapSyncState,
  type OnboardingOtpFacts,
  type OnboardingOwnerGuard,
  type OnboardingProfileSource,
  type OnboardingSnapshotResourceKey,
  type RuntimeOnboardingOrderEvidence,
  type SnapshotResourceGuard,
} from '@/lib/signup/onboarding-bootstrap';
import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type { OnboardingBootstrapSyncState };

interface OnboardingBootstrapState extends OnboardingBootstrapSnapshot {
  /** Runtime-only fence changed by every owner transition. */
  ownerGeneration: number;
  _hasHydrated: boolean;
  syncState: OnboardingBootstrapSyncState;
  syncError: unknown | undefined;
  failedResource: BootstrapRequiredResource | undefined;
  runtimeOrderEvidence: RuntimeOnboardingOrderEvidence;
  otpFacts: OnboardingOtpFacts | undefined;

  setHasHydrated: (value: boolean) => void;
  claimOwner: (ownerUserId: string) => void;
  clearOwner: () => void;
  getSnapshotForOwner: (
    ownerUserId: string,
  ) => OnboardingBootstrapSnapshot | null;
  captureFetchGuard: <K extends OnboardingSnapshotResourceKey>(
    resource: K,
  ) => SnapshotResourceGuard<K> | null;
  captureOwnerGuard: () => OnboardingOwnerGuard | null;
  seedOtpFacts: (
    guard: OnboardingOwnerGuard | null,
    facts: OnboardingOtpFacts,
  ) => boolean;
  applyProfileFetch: (
    guard: SnapshotResourceGuard<'profile'> | null,
    user: OnboardingProfileSource,
    syncedAt?: number,
  ) => boolean;
  applyLeadFetch: (
    guard: SnapshotResourceGuard<'lead'> | null,
    lead: Pick<LeadResponse, 'productInterest'>,
    syncedAt?: number,
  ) => boolean;
  applyBanksFetch: (
    guard: SnapshotResourceGuard<'banks'> | null,
    banks: readonly BankAccountResponseDto[],
    syncedAt?: number,
  ) => boolean;
  applyProfileMutation: (
    guard: OnboardingOwnerGuard | null,
    user: OnboardingProfileSource,
    syncedAt?: number,
  ) => boolean;
  applyLeadMutation: (
    guard: OnboardingOwnerGuard | null,
    lead: Pick<LeadResponse, 'productInterest'>,
    syncedAt?: number,
  ) => boolean;
  applyBanksMutation: (
    guard: OnboardingOwnerGuard | null,
    banks: readonly BankAccountResponseDto[],
    syncedAt?: number,
  ) => boolean;
  markBankAccountKnownPositive: (
    guard: OnboardingOwnerGuard | null,
    syncedAt?: number,
  ) => boolean;
  setProductInterest: (
    guard: OnboardingOwnerGuard | null,
    productInterest: SignupProductInterest,
  ) => boolean;
  markEmailVerified: (guard: OnboardingOwnerGuard | null) => boolean;
  markEmailUnverified: (guard: OnboardingOwnerGuard | null) => boolean;
  setRuntimeOrderEvidence: (
    guard: OnboardingOwnerGuard | null,
    evidence: RuntimeOnboardingOrderEvidence,
  ) => boolean;
  startSynchronization: (guard: OnboardingOwnerGuard | null) => boolean;
  finishSynchronization: (guard: OnboardingOwnerGuard | null) => boolean;
  markSynchronizationStale: (
    guard: OnboardingOwnerGuard | null,
    error: unknown,
  ) => boolean;
  failSynchronization: (
    guard: OnboardingOwnerGuard | null,
    resource: BootstrapRequiredResource,
    error: unknown,
  ) => boolean;
  resetOnboardingBootstrap: () => void;
}

type PersistedOnboardingBootstrapState = ReturnType<
  typeof partializeOnboardingBootstrapSnapshot
>;

const createRuntimeState = () => ({
  syncState: 'idle' as const,
  syncError: undefined,
  failedResource: undefined,
  runtimeOrderEvidence: undefined as RuntimeOnboardingOrderEvidence,
  otpFacts: undefined,
});

const snapshotFromState = (
  state: OnboardingBootstrapSnapshot,
): OnboardingBootstrapSnapshot => ({
  ownerUserId: state.ownerUserId,
  profile: state.profile,
  lead: state.lead,
  banks: state.banks,
});

export function selectOnboardingSnapshotForOwner(
  state: OnboardingBootstrapSnapshot,
  ownerUserId: string | null | undefined,
): OnboardingBootstrapSnapshot | null {
  if (!ownerUserId || state.ownerUserId !== ownerUserId) return null;
  return snapshotFromState(state);
}

export function selectOnboardingProductInterest(
  state: OnboardingBootstrapSnapshot,
  ownerUserId: string | null | undefined,
): SignupProductInterest | undefined {
  const snapshot = selectOnboardingSnapshotForOwner(state, ownerUserId);
  return snapshot?.lead.data?.productInterest ?? undefined;
}

export const useOnboardingBootstrapStore = create<OnboardingBootstrapState>()(
  persist<OnboardingBootstrapState, [], [], PersistedOnboardingBootstrapState>(
    (set, get) => ({
      ...createEmptyOnboardingBootstrapSnapshot(),
      ownerGeneration: 0,
      _hasHydrated: false,
      ...createRuntimeState(),

      setHasHydrated: (value) => set({ _hasHydrated: value }),
      claimOwner: (ownerUserId) => {
        const nextOwner = ownerUserId.trim();
        if (!nextOwner) {
          get().clearOwner();
          return;
        }
        set((state) => {
          if (state.ownerUserId === nextOwner) return state;
          return {
            ...createEmptyOnboardingBootstrapSnapshot(nextOwner),
            ownerGeneration: state.ownerGeneration + 1,
            ...createRuntimeState(),
          };
        });
      },
      clearOwner: () =>
        set((state) => ({
          ...createEmptyOnboardingBootstrapSnapshot(),
          ownerGeneration: state.ownerGeneration + 1,
          ...createRuntimeState(),
        })),
      getSnapshotForOwner: (ownerUserId) => {
        const snapshot = snapshotFromState(get());
        return getOnboardingSnapshotForOwner(snapshot, ownerUserId);
      },
      captureFetchGuard: (resource) => {
        const state = get();
        return captureSnapshotResourceGuard(
          state,
          state.ownerGeneration,
          resource,
        );
      },
      captureOwnerGuard: () => {
        const state = get();
        const ownerUserId = state.ownerUserId?.trim();
        return ownerUserId
          ? { ownerUserId, ownerGeneration: state.ownerGeneration }
          : null;
      },
      seedOtpFacts: (guard, facts) => {
        const state = get();
        if (
          !isOnboardingOwnerGuardCurrent(state, state.ownerGeneration, guard)
        ) {
          return false;
        }
        set({ otpFacts: facts });
        return true;
      },
      applyProfileFetch: (guard, user, syncedAt = Date.now()) => {
        const state = get();
        const updated = applyGuardedSnapshotResource(
          state,
          state.ownerGeneration,
          guard,
          normalizeOnboardingProfile(user),
          syncedAt,
        );
        if (updated === state) return false;
        set({ ...updated, otpFacts: undefined });
        return true;
      },
      applyLeadFetch: (guard, lead, syncedAt = Date.now()) => {
        const state = get();
        const updated = applyGuardedSnapshotResource(
          state,
          state.ownerGeneration,
          guard,
          mergeOnboardingLeadFacts(
            state.lead.data,
            normalizeOnboardingLead(lead),
          ),
          syncedAt,
        );
        if (updated === state) return false;
        set({ ...updated });
        return true;
      },
      applyBanksFetch: (guard, banks, syncedAt = Date.now()) => {
        const state = get();
        const facts = normalizeOnboardingBanks(banks);
        if (!facts) return false;
        const updated = applyGuardedSnapshotResource(
          state,
          state.ownerGeneration,
          guard,
          facts,
          syncedAt,
        );
        if (updated === state) return false;
        set({ ...updated });
        return true;
      },
      applyProfileMutation: (guard, user, syncedAt = Date.now()) => {
        const state = get();
        const updated = applyGuardedAuthoritativeSnapshotResource(
          state,
          state.ownerGeneration,
          guard,
          'profile',
          normalizeOnboardingProfile(user),
          syncedAt,
        );
        if (updated === state) return false;
        set({ ...updated, otpFacts: undefined });
        return true;
      },
      applyLeadMutation: (guard, lead, syncedAt = Date.now()) => {
        const state = get();
        const facts = mergeOnboardingLeadFacts(
          state.lead.data,
          normalizeOnboardingLead(lead),
        );
        const updated = applyGuardedAuthoritativeSnapshotResource(
          state,
          state.ownerGeneration,
          guard,
          'lead',
          facts,
          syncedAt,
        );
        if (updated === state) return false;
        set({ ...updated });
        return true;
      },
      applyBanksMutation: (guard, banks, syncedAt = Date.now()) => {
        const state = get();
        const facts = normalizeOnboardingBanks(banks);
        if (!facts) return false;
        const updated = applyGuardedAuthoritativeSnapshotResource(
          state,
          state.ownerGeneration,
          guard,
          'banks',
          facts,
          syncedAt,
        );
        if (updated === state) return false;
        set({ ...updated });
        return true;
      },
      markBankAccountKnownPositive: (guard, syncedAt = Date.now()) => {
        const state = get();
        const facts = recordKnownPositiveBankExistence(state.banks.data);
        const updated = applyGuardedAuthoritativeSnapshotResource(
          state,
          state.ownerGeneration,
          guard,
          'banks',
          facts,
          syncedAt,
        );
        if (updated === state) return false;
        set({ ...updated });
        return true;
      },
      setProductInterest: (guard, productInterest) => {
        const state = get();
        const updated = applyOwnerBoundLeadProductInterest(
          state,
          state.ownerGeneration,
          guard,
          productInterest,
        );
        if (updated === state) return false;
        set({ ...updated });
        return true;
      },
      markEmailVerified: (guard) => {
        const state = get();
        if (!state.profile.data) return false;
        const updated = applyGuardedAuthoritativeSnapshotResource(
          state,
          state.ownerGeneration,
          guard,
          'profile',
          { ...state.profile.data, emailVerified: true },
        );
        if (updated === state) return false;
        set({ ...updated });
        return true;
      },
      markEmailUnverified: (guard) => {
        const state = get();
        if (!state.profile.data) return false;
        const updated = applyGuardedAuthoritativeSnapshotResource(
          state,
          state.ownerGeneration,
          guard,
          'profile',
          { ...state.profile.data, emailVerified: false },
        );
        if (updated === state) return false;
        set({ ...updated });
        return true;
      },
      setRuntimeOrderEvidence: (guard, runtimeOrderEvidence) => {
        const state = get();
        if (!state.ownerUserId) return false;
        const currentOwner = {
          ownerUserId: state.ownerUserId,
          ownerGeneration: state.ownerGeneration,
        };
        const next = applyGuardedRuntimeOrderEvidence(
          state.runtimeOrderEvidence,
          currentOwner,
          guard,
          runtimeOrderEvidence,
        );
        if (
          !guard ||
          guard.ownerUserId !== currentOwner.ownerUserId ||
          guard.ownerGeneration !== currentOwner.ownerGeneration
        ) {
          return false;
        }
        set({ runtimeOrderEvidence: next });
        return true;
      },
      startSynchronization: (guard) => {
        const state = get();
        if (!state.ownerUserId) return false;
        const next = applyGuardedOnboardingSynchronization(
          state,
          {
            ownerUserId: state.ownerUserId,
            ownerGeneration: state.ownerGeneration,
          },
          guard,
          {
            syncState: 'synchronizing',
            syncError: undefined,
            failedResource: undefined,
          },
        );
        if (next === state) return false;
        set(next);
        return true;
      },
      finishSynchronization: (guard) => {
        const state = get();
        if (!state.ownerUserId) return false;
        const next = applyGuardedOnboardingSynchronization(
          state,
          {
            ownerUserId: state.ownerUserId,
            ownerGeneration: state.ownerGeneration,
          },
          guard,
          {
            syncState: 'ready',
            syncError: undefined,
            failedResource: undefined,
          },
        );
        if (next === state) return false;
        set(next);
        return true;
      },
      markSynchronizationStale: (guard, syncError) => {
        const state = get();
        if (!state.ownerUserId) return false;
        const next = applyGuardedOnboardingSynchronization(
          state,
          {
            ownerUserId: state.ownerUserId,
            ownerGeneration: state.ownerGeneration,
          },
          guard,
          {
            syncState: 'stale',
            syncError,
            failedResource: undefined,
          },
        );
        if (next === state) return false;
        set(next);
        return true;
      },
      failSynchronization: (guard, failedResource, syncError) => {
        const state = get();
        if (!state.ownerUserId) return false;
        const next = applyGuardedOnboardingSynchronization(
          state,
          {
            ownerUserId: state.ownerUserId,
            ownerGeneration: state.ownerGeneration,
          },
          guard,
          { syncState: 'error', syncError, failedResource },
        );
        if (next === state) return false;
        set(next);
        return true;
      },
      resetOnboardingBootstrap: () =>
        set((state) => ({
          ...createEmptyOnboardingBootstrapSnapshot(),
          ownerGeneration: state.ownerGeneration + 1,
          ...createRuntimeState(),
        })),
    }),
    {
      name: 'onboarding-bootstrap-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      version: ONBOARDING_BOOTSTRAP_SCHEMA_VERSION,
      partialize: partializeOnboardingBootstrapSnapshot,
      migrate: (persistedState, version) =>
        version === ONBOARDING_BOOTSTRAP_SCHEMA_VERSION
          ? canonicalizeOnboardingBootstrapSnapshot(persistedState)
          : createEmptyOnboardingBootstrapSnapshot(),
      merge: (persistedState, currentState) => ({
        ...currentState,
        ...canonicalizeOnboardingBootstrapSnapshot(persistedState),
      }),
      onRehydrateStorage: () => (state, error) => {
        if (error || !state) {
          useOnboardingBootstrapStore.setState({
            ...createEmptyOnboardingBootstrapSnapshot(),
            ...createRuntimeState(),
            _hasHydrated: true,
          });
          return;
        }
        state.setHasHydrated(true);
      },
    },
  ),
);
