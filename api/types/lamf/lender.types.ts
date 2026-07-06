export enum LenderEnum {
  BAJAJ = 'BAJAJ',
  DSP_FINANCE = 'DSP_FINANCE',
  SURYODAY = 'SURYODAY',
  GROMO = 'GROMO',
}

/** Body for POST /lender/users/:userId/assign */
export interface AssignLenderDto {
  lender: LenderEnum;
}

/** @deprecated Use `AssignLenderDto` */
export type AssignLenderPayload = AssignLenderDto;

export interface AssignLenderResponse {
  lender: LenderEnum | string;
}

export interface LenderRedirectionUrlResponse {
  redirectionUrl: string;
}

export interface LenderServiceabilityResponse {
  isEligible: boolean;
  maxEligibility: number;
  lenders: {
    bajaj: boolean;
    dsp: boolean;
    suryoday: boolean;
    gromo: boolean;
  };
}

export interface DspFinanceMetadata {
  voltCustomerCode?: string;
  onboardedAt?: string;
  requestReferenceId?: string;
}

export type LenderMetadata = DspFinanceMetadata | Record<string, never>;
