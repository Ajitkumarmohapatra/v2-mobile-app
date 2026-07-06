import { LenderEnum } from './lender.types';

export interface LenderOfferDto {
  id: string;
  lender: LenderEnum;
  interestRate: number;
  processingFee: number;
  pfWithGst: number;
  tenure: number;
  minAmount: number;
  maxAmount: number;
  isOpsOverride: boolean;
  validFrom?: string | null;
  validTo?: string | null;
  notes?: string | null;
}

export interface OffersResponseDto {
  lenders: LenderOfferDto[];
}
