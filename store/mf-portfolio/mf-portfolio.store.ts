import { create } from 'zustand';

import {
  FetchStatus,
  type FetchStepResponseDto,
  type InitPledgeResponseDto,
  type PledgeSelectionItemDto,
  type Rta,
  type VerifyPledgeResponseDto,
} from '@/api/types/mf-portfolio';

export type RtaOtpStepStatus = 'pending' | 'submitting' | 'done' | 'failed';

export interface RtaOtpStep {
  rta: Rta;
  maskedMobile: string;
  otpLength: number;
  status: RtaOtpStepStatus;
  errorMessage?: string;
}

interface MfPortfolioState {
  // ── Fetch journey ──────────────────────────────────────────
  fetchSteps: RtaOtpStep[];
  terminalFetch: FetchStepResponseDto | null;

  setFetchSteps: (steps: RtaOtpStep[]) => void;
  upsertFetchStep: (step: RtaOtpStep) => void;
  patchFetchStep: (rta: Rta, patch: Partial<RtaOtpStep>) => void;
  setTerminalFetch: (response: FetchStepResponseDto | null) => void;
  applyFetchResponse: (response: FetchStepResponseDto) => void;
  resetFetch: () => void;

  // ── Pledge journey ─────────────────────────────────────────
  pledgeDraft: PledgeSelectionItemDto[];
  pledgeSession: InitPledgeResponseDto | null;
  verifyResult: VerifyPledgeResponseDto | null;

  setPledgeDraft: (selections: PledgeSelectionItemDto[]) => void;
  clearPledgeDraft: () => void;
  setPledgeSession: (session: InitPledgeResponseDto | null) => void;
  setVerifyResult: (result: VerifyPledgeResponseDto | null) => void;
  resetPledge: () => void;

  // ── Shared ─────────────────────────────────────────────────
  resetMfPortfolioState: () => void;
}

const INITIAL_STATE = {
  fetchSteps: [] as RtaOtpStep[],
  terminalFetch: null as FetchStepResponseDto | null,
  pledgeDraft: [] as PledgeSelectionItemDto[],
  pledgeSession: null as InitPledgeResponseDto | null,
  verifyResult: null as VerifyPledgeResponseDto | null,
};

function isTerminal(status: FetchStatus): boolean {
  return (
    status === FetchStatus.COMPLETED ||
    status === FetchStatus.PARTIAL ||
    status === FetchStatus.FAILED
  );
}

export const useMfPortfolioStore = create<MfPortfolioState>((set) => ({
  ...INITIAL_STATE,

  setFetchSteps: (fetchSteps) => set({ fetchSteps }),

  upsertFetchStep: (step) =>
    set((prev) => {
      const exists = prev.fetchSteps.some((s) => s.rta === step.rta);
      const next = exists
        ? prev.fetchSteps.map((s) => (s.rta === step.rta ? step : s))
        : [...prev.fetchSteps, step];
      return { fetchSteps: next };
    }),

  patchFetchStep: (rta, patch) =>
    set((prev) => ({
      fetchSteps: prev.fetchSteps.map((s) =>
        s.rta === rta ? { ...s, ...patch } : s,
      ),
    })),

  setTerminalFetch: (terminalFetch) => set({ terminalFetch }),

  applyFetchResponse: (response) =>
    set((prev) => {
      const advanced = prev.fetchSteps.map<RtaOtpStep>((step) =>
        step.status === 'submitting' ? { ...step, status: 'done' } : step,
      );

      let next = advanced;
      if (response.status === FetchStatus.AWAITING_OTP && response.current) {
        const current = response.current;
        const exists = advanced.some((s) => s.rta === current.rta);
        next = exists
          ? advanced
          : [
              ...advanced,
              {
                rta: current.rta,
                maskedMobile: current.maskedMobile,
                otpLength: current.otpLength,
                status: 'pending',
              },
            ];
      }

      return {
        fetchSteps: next,
        terminalFetch: isTerminal(response.status) ? response : null,
      };
    }),

  resetFetch: () => set({ fetchSteps: [], terminalFetch: null }),

  setPledgeDraft: (pledgeDraft) => set({ pledgeDraft }),
  clearPledgeDraft: () => set({ pledgeDraft: [] }),
  setPledgeSession: (pledgeSession) => set({ pledgeSession }),
  setVerifyResult: (verifyResult) => set({ verifyResult }),
  resetPledge: () =>
    set({ pledgeDraft: [], pledgeSession: null, verifyResult: null }),

  resetMfPortfolioState: () => set({ ...INITIAL_STATE }),
}));
