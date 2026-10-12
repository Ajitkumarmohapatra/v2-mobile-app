export interface WithdrawableFolio {
  folioNumber: string;
  investmentOrderId: string | null;
  withdrawableAmount: number;
}

export interface WithdrawalPayoutBank {
  bankName: string;
  accountLast4: string | null;
  isVerified: boolean;
}

export interface WithdrawalPreview {
  payoutBank: WithdrawalPayoutBank | null;
  tradeDate: string;
  tradesToday: boolean;
  usuallyPaidOutBy: string;
  latestBy: string;
}

export interface WithdrawalFolioAmount {
  folioNumber: string;
  amount: number;
}

export interface PlaceWithdrawalPayload {
  investmentOrderId: string | null;
  folios: WithdrawalFolioAmount[];
}

export interface PlaceWithdrawalResponse {
  withdrawalId: string;
  requestId: string;
}

export interface VerifyWithdrawalPayload {
  withdrawalId: string;
  requestId: string;
  otpCode: string;
}

export enum WithdrawalPhase {
  QUEUED = 'queued',
  PLACED = 'placed',
  PROCESSING = 'processing',
  PAID_OUT = 'paid_out',
  PARTLY_PAID_OUT = 'partly_paid_out',
  NOT_ACCEPTED = 'not_accepted',
  CANCELLED = 'cancelled',
  REVERSED = 'reversed',
}

export interface RecentWithdrawal {
  id: string;
  amount: number;
  phase: WithdrawalPhase | string;
  isLate: boolean;
  investmentOrderId: string | null;
  tradeDate: string;
  usuallyPaidOutBy: string;
  latestBy: string;
  endedAt: string | null;
}
