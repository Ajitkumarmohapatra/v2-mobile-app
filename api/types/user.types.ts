import type { LenderEnum } from './lamf/lender.types';

// --- Enums ---

export enum UserStatusEnum {
  INITIATED = 'INITIATED',
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  BLOCKED = 'blocked',
}

export enum PortfolioHoldingsStatusEnum {
  NOT_FETCHED = 'not_fetched',
  FETCHING = 'fetching',
  SUCCESS = 'success',
  FAILED = 'failed',
}

/** KYC status on the user profile (distinct from the LAMF KYC flow status). */
export enum UserKycStatusEnum {
  PENDING = 'PENDING',
  INITIATED = 'INITIATED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  EXPIRED = 'EXPIRED',
}

export enum LoanStatusEnum {
  PENDING = 'PENDING',
  ACTIVE = 'ACTIVE',
  DISBURSED = 'DISBURSED',
  CLOSED = 'CLOSED',
  REJECTED = 'REJECTED',
  CANCELLED = 'CANCELLED',
}

export enum PledgeStatusEnum {
  AVAILABLE_FOR_PLEDGE = 'AVAILABLE_FOR_PLEDGE',
  PLEDGE_INITIATED = 'PLEDGE_INITIATED',
  PLEDGE_COMPLETED = 'PLEDGE_COMPLETED',
  PLEDGE_FAILED = 'PLEDGE_FAILED',
  RELEASE_INITIATED = 'RELEASE_INITIATED',
  RELEASED = 'RELEASED',
}

export type DeviceAttributionPlatform = 'ios' | 'android';

/**
 * `POST /api/v1/users/device` — the identifiers that let the backend match an
 * authenticated user back to the ad click that produced the install.
 *
 * Every field but `platform` is optional because every one of them is a consent
 * decision the OS can refuse: `anonId` needs the Meta SDK to have initialised,
 * `advertisingId` needs ATT on iOS and limit-ad-tracking off on Android.
 */
export interface DeviceAttributionPayload {
  platform: DeviceAttributionPlatform;
  /** Meta anonymous install ID, stored server-side as `metaAnonId`. */
  anonId?: string;
  /** IDFA / GAID, only when the user has consented. */
  advertisingId?: string;
  appVersion?: string;
  /**
   * Device descriptors below feed Meta's `extinfo` array server-side. They
   * describe the handset, never the person — model, OS and screen are shared
   * by millions of devices, which is what makes them safe to send onward.
   */
  buildVersion?: string;
  osVersion?: string;
  deviceModel?: string;
  locale?: string;
  timezone?: string;
  screenWidth?: number;
  screenHeight?: number;
  screenDensity?: number;
}

export interface DeviceAttributionResponse {
  success: boolean;
}

export type IsoDateString = string;
export type MaritalStatus = 'Single' | 'Married';
export type ResidentialStatus = 'resident_individual';
export type ResidenceType = 'owned' | 'rented' | 'parental';
export type Occupation = 'Salaried' | 'Self-Employed';
export type NatureOfBusiness =
  | 'Retail & Manufacturing'
  | 'Medical & Health'
  | 'Agriculture'
  | 'Real Estate / Construction'
  | 'Banking / Finance'
  | 'Information Technology'
  | 'Hotel Industry'
  | 'Others (E-commerce, Education, Export-Import, Services etc.)'
  | 'Investment Income'
  | 'Rental Income';
export type AnnualIncome =
  | 'Upto Rs. 5 Lakhs'
  | 'Rs. 5 Lakhs to Rs. 10 Lakhs'
  | 'Rs. 10 Lakhs to Rs. 25 Lakhs'
  | 'Above Rs. 25 Lakhs';

/** Nest `IncomeSlab` — `UpdateUserDto.incomeSlab` must be exactly one of these strings. */
export enum IncomeSlab {
  UPTO_RS_5_LAKHS = 'Upto Rs. 5 Lakhs',
  RS_5_LAKHS_TO_RS_10_LAKHS = 'Rs. 5 Lakhs to Rs. 10 Lakhs',
  RS_10_LAKHS_TO_RS_25_LAKHS = 'Rs. 10 Lakhs to Rs. 25 Lakhs',
  ABOVE_RS_25_LAKHS = 'Above Rs. 25 Lakhs',
}

/** Nest `OccupationType` — `UpdateUserDto.occupationType` must match exactly. */
export enum OccupationType {
  BUSINESS = 'business',
  PROFESSIONAL = 'professional',
  RETIRED = 'retired',
  HOUSEWIFE = 'housewife',
  STUDENT = 'student',
  PUBLIC_SECTOR = 'public_sector',
  PRIVATE_SECTOR = 'private_sector',
  GOVERNMENT_SECTOR = 'government_sector',
  OTHERS = 'others',
}

/** Nest `PepDetails` — `UpdateUserDto.pepDetails` must match exactly. */
export enum PepDetails {
  PEP_EXPOSED = 'pep_exposed',
  PEP_RELATED = 'pep_related',
  NOT_APPLICABLE = 'not_applicable',
}

/** Nest `SourceOfWealth` — `UpdateUserDto.sourceOfWealth` must match exactly. */
export enum SourceOfWealth {
  SALARY = 'salary',
  BUSINESS = 'business',
  GIFT = 'gift',
  ANCESTRAL_PROPERTY = 'ancestral_property',
  RENTAL_INCOME = 'rental_income',
  PRIZE_MONEY = 'prize_money',
  ROYALTY = 'royalty',
  OTHERS = 'others',
}

export type Qualification =
  | 'No formal education'
  | 'Below 10th'
  | '10th / 12th Pass / Diploma'
  | 'Graduate'
  | 'Post Graduate & Above';

// --- Core Entity ---

export interface User {
  id: string;
  email: string | null;
  mobile: string;

  // Name
  firstName: string | null;
  middleName: string | null;
  lastName: string | null;
  fatherName: string | null;
  motherName: string | null;
  spouseName: string | null;

  // Status
  status: UserStatusEnum;
  loanStatus: LoanStatusEnum;
  pledgeStatus: PledgeStatusEnum;

  // Verification flags
  isPanVerified: boolean;
  isMobileVerified: boolean;
  isEmailVerified: boolean;
  panNumber: string | null;
  aadhaarLastFour: string | null;

  // KYC
  regularKycStatus: UserKycStatusEnum;
  vcipKycStatus: UserKycStatusEnum;
  regularKycVerifiedAt: IsoDateString | null;
  vcipKycVerifiedAt: IsoDateString | null;

  // Portfolio
  portfolioHoldingsStatus: PortfolioHoldingsStatusEnum;
  portfolioHoldingsLastFetchedAt: IsoDateString | null;

  // Personal details
  dateOfBirth: IsoDateString | null;
  gender: string | null;
  maritalStatus: MaritalStatus | null;
  residentialStatus: ResidentialStatus | null;

  // Address
  houseNo: string | null;
  addressLine1: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  district: string | null;
  areaLocality: string | null;
  landmark: string | null;
  residenceType: ResidenceType | null;

  // Occupation & income
  occupation: Occupation | null;
  natureOfBusiness: NatureOfBusiness | null;
  annualIncome: AnnualIncome | null;
  qualification: Qualification | null;
  incomeSlab: string | null;
  occupationType: string | null;

  // Wealth / compliance
  sourceOfWealth: string | null;
  pepDetails: string | null;

  // Lender
  lender: LenderEnum | null;
  signature: string | null;

  // Referral
  referralCode: string | null;
  referredBy: string | null;

  // Timestamps
  createdAt: string;
  updatedAt: string;
}

// --- Requests & Responses (DTOs) ---

export type UpdateUserDto = Partial<
  Pick<
    User,
    | 'firstName'
    | 'lastName'
    | 'middleName'
    | 'email'
    | 'dateOfBirth'
    | 'gender'
    | 'panNumber'
    | 'aadhaarLastFour'
    | 'houseNo'
    | 'addressLine1'
    | 'city'
    | 'state'
    | 'district'
    | 'pincode'
    | 'areaLocality'
    | 'landmark'
    | 'residenceType'
    | 'occupation'
    | 'natureOfBusiness'
    | 'annualIncome'
    | 'qualification'
    | 'maritalStatus'
    | 'fatherName'
    | 'spouseName'
    | 'motherName'
    | 'sourceOfWealth'
    | 'pepDetails'
    | 'occupationType'
    | 'incomeSlab'
  >
>;

export interface BasicDetailsDto {
  firstName?: string;
  lastName?: string;
  email?: string;
  dateOfBirth?: string;
  gender?: string;
}

export interface BasicDetailsResponseDto {
  success: boolean;
  message?: string;
  user?: User;
}

/**
 * POST /users/:userId/bank-accounts — mirrors Nest CreateBankAccountDto.
 * Backend validation expects: 9-18 digit account number, 11-char IFSC
 * (`AAAA0XXXXXX`), a bank name that starts with a letter and uses only
 * letters/spaces, an optional branch name that starts with a letter and uses
 * only letters/spaces/comma/period, and a 2-100 char account-holder name.
 */
export type BankAccountType = 'SAVINGS' | 'CURRENT';

export enum BankVerificationStatusEnum {
  PENDING = 'PENDING',
  VERIFIED = 'VERIFIED',
  FAILED = 'FAILED',
  NOT_INITIATED = 'NOT_INITIATED',
}

export type BankVerificationStatus = `${BankVerificationStatusEnum}`;

export interface CreateBankAccountDto {
  accountNumber: string;
  ifscCode: string;
  bankName: string;
  branchName: string;
  accountHolderName: string;
  accountType: BankAccountType | string;
}

export interface UpdateBankAccountDto {
  accountNumber?: string;
  ifscCode?: string;
  accountHolderName?: string;
  accountType?: BankAccountType | string;
}

/** Mirrors core-server `BankAccountVerificationFailureCode`. */
export type BankAccountVerificationFailureCode =
  'NAME_MISMATCH' | 'BANK_REJECTED' | 'ATTEMPTS_EXCEEDED';

/** The row's own verdict — never `NOT_INITIATED`, which only the log endpoint says. */
export type BankAccountVerificationStatus = 'PENDING' | 'VERIFIED' | 'FAILED';

/**
 * Mirrors core-server `BankAccountVerificationDto`: the investing partner's
 * verdict on an account. `message` is backend-owned, user-facing copy
 * (e.g. the name-mismatch explanation with both names) and is shown verbatim.
 */
export interface BankAccountVerificationDto {
  status: BankAccountVerificationStatus;
  /** Why verification failed; null unless `status` is FAILED. */
  failureCode: BankAccountVerificationFailureCode | null;
  /** Name on the PAN, as the investing partner compared it. */
  nameOnPan: string | null;
  /** Account holder name the bank reported for this account. */
  nameAtBank: string | null;
  /** What to show the user for this account; null once verified. */
  message: string | null;
}

/** GET /users/:userId/bank-accounts — aligned with Nest BankAccountResponseDto. */
export interface BankAccountResponseDto {
  id: string;
  accountNumber: string;
  bankName: string;
  accountHolderName: string;
  branchName?: string;
  ifscCode?: string;
  accountType?: string;
  /** True only once the investing partner has verified the account. */
  isVerified?: boolean;
  /** Optional only for a server that predates the field. */
  verification?: BankAccountVerificationDto;
}

export interface BankVerificationStatusResponseDto {
  bankAccountId: string;
  status: BankVerificationStatus;
  remarks: string | null;
  updatedAt: string | null;
}

/** Mirrors `BankVerificationAttemptStatus` in core-server. */
export type BankFetchStatus =
  'CREATED' | 'SUCCESS' | 'FAILURE' | 'EXPIRED' | 'ERROR';

/** `POST /api/v1/bank/verification/initiate` — starts the ₹1 UPI pull. */
export interface InitiateBankFetchResponseDto {
  transactionId: string;
  status: BankFetchStatus;
  /** UPI link to open. Nullable in core-server, so callers must guard. */
  verificationLink: string | null;
  /** ISO date; nullable in core-server. */
  expiresAt: string | null;
}

/** The account a successful ₹1 pull fetched; `bankAccountId` is null until saved. */
export interface BankFetchAccountDto extends BankAccountVerificationDto {
  bankAccountId: string | null;
}

/**
 * `GET /api/v1/bank/verification/status`.
 *
 * `status` is the ₹1 pull itself. `bankAccount` is the investing partner's
 * verdict on the fetched account — null until the pull succeeds, and optional
 * for a server that predates the field. The account number and IFSC are never
 * sent to the client.
 */
export interface BankFetchStatusResponseDto {
  transactionId: string;
  status: BankFetchStatus;
  bankAccount?: BankFetchAccountDto | null;
}

/** `data.error` of the 400 core-server returns for an unverified investing bank. */
export const BANK_ACCOUNT_NOT_VERIFIED_ERROR = 'BANK_ACCOUNT_NOT_VERIFIED';

/**
 * Body of that 400, from `POST /wealth/investment-order` (linking `bankId`)
 * and `GET /wealth/investment-order/:id/mandate/url`.
 */
export interface BankAccountNotVerifiedErrorBody {
  error: typeof BANK_ACCOUNT_NOT_VERIFIED_ERROR;
  message: string;
  bankAccountId: string;
  verification: BankAccountVerificationDto;
}
