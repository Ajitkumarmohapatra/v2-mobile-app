import type { SelectedPortfolioDto } from '@/api/types/lamf/loan-creation.types';
import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface LoanCreationState {
  requestedLoanAmount: number | null;
  selectedPortfolios: SelectedPortfolioDto[];
  activeStep: number;
  agreementRedirectUrl: string | null;
  mandateRedirectUrl: string | null;

  setRequestedLoanAmount: (amount: number | null) => void;
  setSelectedPortfolios: (portfolios: SelectedPortfolioDto[]) => void;
  setActiveStep: (step: number) => void;
  setAgreementRedirectUrl: (url: string | null) => void;
  setMandateRedirectUrl: (url: string | null) => void;
  resetLoanJourney: () => void;
}

export const useLoanCreationStore = create<LoanCreationState>()(
  persist(
    (set) => ({
      requestedLoanAmount: null,
      selectedPortfolios: [],
      activeStep: 0,
      agreementRedirectUrl: null,
      mandateRedirectUrl: null,

      setRequestedLoanAmount: (amount) => set({ requestedLoanAmount: amount }),
      setSelectedPortfolios: (portfolios) =>
        set({ selectedPortfolios: portfolios }),
      setActiveStep: (step) => set({ activeStep: step }),
      setAgreementRedirectUrl: (url) => set({ agreementRedirectUrl: url }),
      setMandateRedirectUrl: (url) => set({ mandateRedirectUrl: url }),
      resetLoanJourney: () =>
        set({
          requestedLoanAmount: null,
          selectedPortfolios: [],
          activeStep: 0,
          agreementRedirectUrl: null,
          mandateRedirectUrl: null,
        }),
    }),
    {
      name: 'lamf-loan-creation-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({
        requestedLoanAmount: state.requestedLoanAmount,
        selectedPortfolios: state.selectedPortfolios,
        activeStep: state.activeStep,
        agreementRedirectUrl: state.agreementRedirectUrl,
        mandateRedirectUrl: state.mandateRedirectUrl,
      }),
    },
  ),
);
