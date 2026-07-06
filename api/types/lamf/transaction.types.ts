// --- Enums ---
export enum TransactionType {
  DISBURSEMENT = 'DISBURSEMENT',
  REPAYMENT = 'REPAYMENT',
  ADD_CHARGES = 'ADD_CHARGES',
  CHARGE_KNOCK_OFF = 'CHARGE_KNOCK_OFF',
  REFUND = 'REFUND',
  INTEREST_PAYMENT = 'INTEREST_PAYMENT',
  INTEREST_APPLIED = 'INTEREST_APPLIED',
  ADD_PENALTY = 'ADD_PENALTY',
  OTHERS = 'OTHERS',
  REPAYMENT_REVERSAL = 'REPAYMENT_REVERSAL',
  DISBURSEMENT_REVERSAL = 'DISBURSEMENT_REVERSAL',
  CHARGE_KNOCK_OFF_REVERSAL = 'CHARGE_KNOCK_OFF_REVERSAL',
}

export enum TransactionCategory {
  CREDIT = 'CREDIT',
  DEBIT = 'DEBIT',
}

export enum TransactionStatus {
  INITIATED = 'INITIATED',
  IN_PROGRESS = 'IN_PROGRESS',
  PROCESSING = 'PROCESSING',
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
  REVERSED = 'REVERSED',
}

// --- Entities (Mapped for Frontend) ---
export interface TransactionEntity {
  id: string;
  userId: string;
  loanId: string;
  amount: number;
  type: TransactionType;
  category: TransactionCategory;
  status: TransactionStatus;
  lenderId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

// --- Requests (DTOs) ---
export interface InitDisbursementDto {
  amount: number;
}

export interface InitRepaymentDto {
  loanId: string;
  amount: number;
  redirectUrl?: string;
}

export interface TransactionFilterDto {
  loanId?: string;
  type?: TransactionType;
  startDate?: string;
  endDate?: string;
}

// --- Responses (DTOs) ---
export interface RepaymentResponseDto {
  transactionId: string;
  paymentLink: string | null;
  status: string;
  amount: number;
}

export interface TransactionResponseDto {
  id: string;
  amount: number;
  status: string;
  createdAt: string;
}

export interface DisbursementStatusDto {
  status: string;
  failureReason?: string | null;
  timestamp?: string | null;
}

export interface TransactionStatusDto {
  status: string;
  failureReason?: string | null;
  timestamp?: string | null;
  utr?: string | null;
}

export interface RepaymentResultDto {
  success: boolean;
  status: string;
  paymentLink?: string | null;
}
