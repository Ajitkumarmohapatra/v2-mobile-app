import { applyBankAccounts, applyUser } from '@/api/queries/user/users-cache';
import { USERS_QUERY_KEYS } from '@/api/queries/user/useUsersQueries';
import {
  WEALTH_QUERY_KEYS,
  fetchWealthOrders,
} from '@/api/queries/wealth/useWealthQueries';
import {
  getUserApi,
  getUserBankAccountsApi,
} from '@/api/services/users.service';
import type { InvestmentOrderListResponse } from '@/api/types/wealth';
import { queryClient } from '@/lib/http';
import {
  applyAcceptedFullFetch,
  createOnboardingBootstrapCoordinator,
  type BootstrapOnboardingInput,
  type OnboardingCoordinatorState,
} from '@/lib/signup/onboarding-bootstrap';
import { fetchOnboardingQuery } from '@/lib/signup/onboarding-query';
import { useOnboardingBootstrapStore } from '@/store/onboarding';
import { readSipOrderContext } from '@/store/wealth';

function coordinatorState(): OnboardingCoordinatorState {
  const state = useOnboardingBootstrapStore.getState();
  return {
    ownerUserId: state.ownerUserId,
    ownerGeneration: state.ownerGeneration,
    profile: state.profile,
    banks: state.banks,
    runtimeOrderEvidence: state.runtimeOrderEvidence,
  };
}

const coordinator = createOnboardingBootstrapCoordinator({
  now: Date.now,
  prepareOwner: (userId) => {
    const store = useOnboardingBootstrapStore.getState();
    const previousOwner = store.ownerUserId;
    let ready: Promise<void> | undefined;
    if (previousOwner !== userId) {
      const cancellations = [
        queryClient.cancelQueries({ queryKey: WEALTH_QUERY_KEYS.root }),
      ];
      if (previousOwner) {
        cancellations.push(
          queryClient.cancelQueries({
            queryKey: USERS_QUERY_KEYS.detail(previousOwner),
            exact: true,
          }),
          queryClient.cancelQueries({
            queryKey: USERS_QUERY_KEYS.bankAccounts(previousOwner),
            exact: true,
          }),
        );
        queryClient.removeQueries({
          queryKey: USERS_QUERY_KEYS.detail(previousOwner),
          exact: true,
        });
        queryClient.removeQueries({
          queryKey: USERS_QUERY_KEYS.bankAccounts(previousOwner),
          exact: true,
        });
      }
      queryClient.removeQueries({ queryKey: WEALTH_QUERY_KEYS.root });
      store.claimOwner(userId);
      ready = Promise.all(cancellations).then(() => undefined);
    }
    const guard = useOnboardingBootstrapStore.getState().captureOwnerGuard();
    if (!guard) throw new Error('Onboarding owner could not be claimed');
    return { guard, ready };
  },
  readState: coordinatorState,
  captureFetchGuard: (resource) =>
    useOnboardingBootstrapStore.getState().captureFetchGuard(resource),
  /**
   * The bootstrap's reads publish through the seams too.
   *
   * `persist: false` because the checkpoint below is what decides whether this
   * response still belongs to the current owner; until it says yes, the
   * response may reach the query cache (ordered against whatever is there) but
   * not the persisted store the router reads at cold start.
   */
  fetchProfile: (userId, signal) =>
    fetchOnboardingQuery(
      queryClient,
      USERS_QUERY_KEYS.detail(userId),
      signal,
      async (querySignal) =>
        applyUser(
          queryClient,
          await getUserApi(userId, { signal: querySignal }),
          {
            persist: false,
          },
        ),
    ),
  applyProfileFetch: (guard, profile, syncedAt) =>
    applyAcceptedFullFetch(
      useOnboardingBootstrapStore
        .getState()
        .applyProfileFetch(guard, profile, syncedAt),
      profile,
      // The checkpoint decides whether this response is still ours to keep; the
      // seam is what writes it, so the query cache and the persisted store are
      // never updated by two different callers with two different answers.
      (acceptedProfile) => {
        applyUser(queryClient, acceptedProfile);
      },
    ),
  fetchBanks: (userId, signal) =>
    fetchOnboardingQuery(
      queryClient,
      USERS_QUERY_KEYS.bankAccounts(userId),
      signal,
      async (querySignal) =>
        applyBankAccounts(
          queryClient,
          userId,
          await getUserBankAccountsApi(userId, { signal: querySignal }),
        ),
    ),
  applyBanksFetch: (guard, banks, syncedAt) =>
    useOnboardingBootstrapStore
      .getState()
      .applyBanksFetch(guard, banks, syncedAt),
  fetchOrders: (signal) =>
    fetchOnboardingQuery(
      queryClient,
      WEALTH_QUERY_KEYS.orders,
      signal,
      fetchWealthOrders,
    ),
  readCachedOrders: () =>
    queryClient.getQueryData<InvestmentOrderListResponse>(
      WEALTH_QUERY_KEYS.orders,
    ),
  rememberedOrderId: readSipOrderContext,
  setRuntimeOrderEvidence: (guard, evidence) =>
    useOnboardingBootstrapStore
      .getState()
      .setRuntimeOrderEvidence(guard, evidence),
  startSynchronization: (guard) =>
    useOnboardingBootstrapStore.getState().startSynchronization(guard),
  finishSynchronization: (guard) =>
    useOnboardingBootstrapStore.getState().finishSynchronization(guard),
  markSynchronizationStale: (guard, error) =>
    useOnboardingBootstrapStore
      .getState()
      .markSynchronizationStale(guard, error),
  failSynchronization: (guard, resource, error) =>
    useOnboardingBootstrapStore
      .getState()
      .failSynchronization(guard, resource, error),
});

export const bootstrapOnboarding = (input: BootstrapOnboardingInput) =>
  coordinator.bootstrapOnboarding(input);
