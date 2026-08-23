import { queryClient } from '@/lib/http';
import {
  useConsentsStore,
  useLeadStore,
  useOnboardingBootstrapStore,
  useSignupDraftStore,
} from '@/store/onboarding';
import { clearAllStorage, clearV1Session } from '@/store/persistence';
import { useUserStore } from '@/store/user';
import { useKycStore } from './lamf/lamf.kyc.store';
import { useLenderStore } from './lamf/lamf.lender.store';
import { useLoanCreationStore } from './lamf/lamf.loan-creation.store';
import { usePortfolioStore } from './lamf/lamf.portfolio.store';
import { usePostLoanStore } from './lamf/lamf.post-loan.store';
import { useServiceabilityStore } from './lamf/lamf.serviceability.store';
import { useTransactionStore } from './lamf/lamf.transaction.store';
import { useMfPortfolioStore } from './mf-portfolio/mf-portfolio.store';
import {
  useInvestmentOrderFlowStore,
  useWealthBankFetchStore,
  useWealthConsentPaymentStore,
  useWealthKycSessionStore,
  useWealthMandateSessionStore,
  useWealthPreVerificationStore,
  useWealthRedemptionFlowStore,
  useWealthSipContextStore,
} from './wealth';

/**
 * Wipes the React Query cache, all persisted MMKV stores, and resets in-memory state.
 * Called on logout and 401-driven session expiry to prevent cross-user / shared-device leaks.
 *
 * `useAvatarStore` is deliberately excluded: it holds opaque random avatar seeds
 * keyed by a hash of the user id, so it carries no PII and leaks nothing across
 * users, and clearing it would hand the same person a new face on every login.
 *
 * `useReferralAttributionStore` and `useInstallAttributionStore` are excluded
 * for a different reason: they describe the *install*, not the session. Their
 * `consumedAt` / `hasCheckedInstallReferrer` marks are what stop an install
 * referrer from being re-read and re-attributed, so wiping them on logout would
 * let the next signup on the device inherit the first user's referral — the
 * exact mis-attribution the flow is built to prevent. Nothing in either store
 * is user data; the worst it holds is a referrer's display name, which the
 * beneficiary was shown anyway.
 */
export const clearAllStores = (): void => {
  // Drop cached server data first so no in-flight or stale query can repopulate a wiped store.
  queryClient.clear();

  const persistedStoreClearers = [
    () => useUserStore.persist.clearStorage(),
    () => useConsentsStore.persist.clearStorage(),
    () => useLeadStore.persist.clearStorage(),
    () => useOnboardingBootstrapStore.persist.clearStorage(),
    () => useSignupDraftStore.persist.clearStorage(),
    () => useInvestmentOrderFlowStore.persist.clearStorage(),
    () => useWealthPreVerificationStore.persist.clearStorage(),
    () => useWealthKycSessionStore.persist.clearStorage(),
    () => useWealthMandateSessionStore.persist.clearStorage(),
    () => useWealthConsentPaymentStore.persist.clearStorage(),
    () => useWealthRedemptionFlowStore.persist.clearStorage(),
    // Both name one user's in-flight work: the SIP they were setting up, and
    // the ₹1 verification attempt running against their bank. On a shared
    // device the next person to sign in must inherit neither.
    () => useWealthSipContextStore.persist.clearStorage(),
    () => useWealthBankFetchStore.persist.clearStorage(),
    () => useLenderStore.persist.clearStorage(),
    () => useKycStore.persist.clearStorage(),
    () => useServiceabilityStore.persist.clearStorage(),
    () => useLoanCreationStore.persist.clearStorage(),
    () => useTransactionStore.persist.clearStorage(),
    () => usePostLoanStore.persist.clearStorage(),
  ];

  const inMemoryResetters = [
    () => useUserStore.getState().resetUsersState(),
    () => useConsentsStore.getState().resetConsentsState(),
    () => useLeadStore.getState().clearLead(),
    () => useOnboardingBootstrapStore.getState().resetOnboardingBootstrap(),
    () => useSignupDraftStore.getState().resetSignupDraft(),
    () => useInvestmentOrderFlowStore.getState().clearInvestmentOrderFlow(),
    () => useWealthPreVerificationStore.getState().clearPreVerification(),
    () => useWealthKycSessionStore.getState().resetKycSession(),
    () => useWealthMandateSessionStore.getState().resetMandateSession(),
    () => useWealthConsentPaymentStore.getState().resetConsentPaymentSession(),
    () => useWealthRedemptionFlowStore.getState().resetRedemptionFlow(),
    () => useWealthSipContextStore.getState().clearSipOrder(),
    () => useWealthBankFetchStore.getState().resetBankFetchSession(),
    () => useWealthBankFetchStore.getState().clearBankFetchCompletion(),
    () => useLenderStore.getState().resetLender(),
    () => usePortfolioStore.getState().resetPortfolioState(),
    () => useMfPortfolioStore.getState().resetMfPortfolioState(),
    () => useKycStore.getState().resetKycJourney(),
    () => useServiceabilityStore.getState().resetServiceabilityState(),
    () => useLoanCreationStore.getState().resetLoanJourney(),
    () => useTransactionStore.getState().resetFilters(),
    () => usePostLoanStore.getState().closeReportViewer(),
  ];

  persistedStoreClearers.forEach((clear) => clear());
  inMemoryResetters.forEach((reset) => reset());
};

export const clearAllPersistedData = (): void => {
  clearAllStores();
  clearAllStorage();
  clearV1Session();
};
