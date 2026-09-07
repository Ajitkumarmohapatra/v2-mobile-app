import { queryClient } from '@/lib/http';
import {
  useConsentsStore,
  useLeadStore,
  useOnboardingBootstrapStore,
  useSignupDraftStore,
  useWelcomeStoryStore,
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

export const clearAllStores = (): void => {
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
    () => useWelcomeStoryStore.getState().cancelWelcomeStory(),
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
