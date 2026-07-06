import { create } from 'zustand';

import {
  type PortfolioSummaryDto,
  PortfolioJourneyStatus,
} from '@/api/types/lamf/portfolio.types';

interface PortfolioState {
  // ── Fetch journey ────────────────────────────────────────
  journeyId: string | null;
  journeyStatus: PortfolioJourneyStatus | null;
  maskedMobile: string | null;
  rtaOtp1: string | null;
  rtaOtp2: string | null;
  otpLength: number | null;
  portfolioSummary: PortfolioSummaryDto | null;

  setJourneyData: (
    id: string,
    status: PortfolioJourneyStatus,
    opts?: {
      mobile?: string | null;
      rtaOtp1?: string | null;
      rtaOtp2?: string | null;
      otpLength?: number | null;
    },
  ) => void;
  setPortfolioSummary: (summary: PortfolioSummaryDto) => void;
  resetFetchJourney: () => void;

  // ── Pledge journey ───────────────────────────────────────
  pledgeJourneyId: string | null;
  pledgeStatus: PortfolioJourneyStatus | null;
  pledgeMaskedMobile: string | null;
  pledgeOtpLength: number;

  setPledgeJourneyData: (
    id: string,
    status: PortfolioJourneyStatus,
    opts?: { mobile?: string | null; otpLength?: number },
  ) => void;

  // ── Shared ───────────────────────────────────────────────
  resetPortfolioState: () => void;
}

const DEFAULT_PLEDGE_OTP_LENGTH = 6;

export const usePortfolioStore = create<PortfolioState>((set) => ({
  journeyId: null,
  journeyStatus: null,
  maskedMobile: null,
  rtaOtp1: null,
  rtaOtp2: null,
  otpLength: null,
  portfolioSummary: null,

  pledgeJourneyId: null,
  pledgeStatus: null,
  pledgeMaskedMobile: null,
  pledgeOtpLength: DEFAULT_PLEDGE_OTP_LENGTH,

  setJourneyData: (id, status, opts) =>
    set((prev) => ({
      journeyId: id,
      journeyStatus: status,
      maskedMobile:
        opts && 'mobile' in opts ? (opts.mobile ?? null) : prev.maskedMobile,
      rtaOtp1:
        opts && 'rtaOtp1' in opts ? (opts.rtaOtp1 ?? null) : prev.rtaOtp1,
      rtaOtp2:
        opts && 'rtaOtp2' in opts ? (opts.rtaOtp2 ?? null) : prev.rtaOtp2,
      otpLength:
        opts && 'otpLength' in opts ? (opts.otpLength ?? null) : prev.otpLength,
    })),

  setPortfolioSummary: (summary) => set({ portfolioSummary: summary }),

  resetFetchJourney: () =>
    set({
      journeyId: null,
      journeyStatus: null,
      maskedMobile: null,
      rtaOtp1: null,
      rtaOtp2: null,
      otpLength: null,
    }),

  setPledgeJourneyData: (id, status, opts) =>
    set((prev) => ({
      pledgeJourneyId: id,
      pledgeStatus: status,
      pledgeMaskedMobile:
        opts && 'mobile' in opts
          ? (opts.mobile ?? null)
          : prev.pledgeMaskedMobile,
      pledgeOtpLength:
        opts && 'otpLength' in opts
          ? (opts.otpLength ?? prev.pledgeOtpLength)
          : prev.pledgeOtpLength,
    })),

  resetPortfolioState: () =>
    set({
      journeyId: null,
      journeyStatus: null,
      maskedMobile: null,
      rtaOtp1: null,
      rtaOtp2: null,
      otpLength: null,
      portfolioSummary: null,
      pledgeJourneyId: null,
      pledgeStatus: null,
      pledgeMaskedMobile: null,
      pledgeOtpLength: DEFAULT_PLEDGE_OTP_LENGTH,
    }),
}));
