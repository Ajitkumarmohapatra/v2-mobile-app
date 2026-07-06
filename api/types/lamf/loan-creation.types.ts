import { LenderEnum } from './lender.types';

export enum LoanStatusEnum {
  ACTIVE = 'active',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  SUBMITTED = 'submitted',
  IN_PROGRESS = 'in_progress',
}

export enum AgreementStatusEnum {
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  EXPIRED = 'expired',
  NOT_INITIATED = 'not_initiated',
  FAILED = 'failed',
}

export enum MandateStatusEnum {
  IN_PROGRESS = 'in_progress',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  NOT_INITIATED = 'not_initiated',
}

// --- Entities (Mapped for Frontend JSON Responses) ---
export interface LoanEntity {
  id: string;
  userId: string;
  lender: LenderEnum;
  status: LoanStatusEnum;
  bankAccountId: string | null;
  deviceIp: string | null;
  amount: number | null;
  processingFee: number | null;
  pfWithGst: number | null;
  interestRate: number | null;
  purposeOfLoan: string | null;
  sanctionAmount: number | null;
  availableAmount: number | null;
  principalOutstandingAmount: number | null;
  chargesDue: number | null;
  totalOutstandingAmount: number | null;
  tenure: number | null;
  loanStartDate: string | null; // Dates arrive as ISO strings
  loanEndDate: string | null;
  createdAt: string;
  updatedAt: string;
  expiresAt: string | null;
  metadata: Record<string, unknown> | null;
}

export interface LoanAgreementEntity {
  id: string;
  userId: string;
  loanId: string;
  lender: LenderEnum;
  status: AgreementStatusEnum;
  redirectUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LoanMandateEntity {
  id: string;
  userId: string;
  loanId: string;
  lender: LenderEnum;
  status: MandateStatusEnum;
  redirectUrl: string | null;
  bankAccountId: string | null;
  deviceIp: string | null;
  createdAt: string;
  updatedAt: string;
}

// --- DTOs ---
export interface SelectedPortfolioDto {
  id: string;
  units: number;
}

export interface SelectAmountDto {
  totalAmount: number;
  selectedPortfolio: SelectedPortfolioDto[];
}

export interface VerifyBankAccountRequestDto {
  bankAccountId: string;
}

export interface AgreementInitResponseDto {
  url?: string | null;
  status?: string | null;
}

export interface MandateInitResponseDto {
  url?: string | null;
  status?: string | null;
}

// Fully structured additional data definitions

// Shape of each item in the `fields` array returned by the API.
// The API returns objects, not plain strings — each has at minimum a `key`
// that identifies the field, plus optional display metadata.
export interface RequiredAdditionalField {
  key: string;
  label?: string;
  type?: string;
  required?: boolean;
  placeholder?: string;
}

export interface GetRequiredAdditionalDataResponseDto {
  // FIX: API returns `fields` (array of objects), not `requiredFields` (strings).
  fields: RequiredAdditionalField[];
  message?: string;
}

export interface SaveAdditionalDataRequestDto {
  additionalData: Record<string, string | number | boolean>;
}

export interface SuccessResponseDto {
  success: boolean;
  status?: string;
}

export interface StatusSuccessResponseDto {
  status: LoanStatusEnum;
  success: boolean;
}
