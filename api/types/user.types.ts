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

export type TrackingPermissionStatus =
  'authorized' | 'denied' | 'restricted' | 'not_determined';

export interface DeviceAttributionPayload {
  platform: DeviceAttributionPlatform;
  anonId: string | null;
  advertisingId: string | null;
  attStatus: TrackingPermissionStatus | null;
  appVersion?: string;
  /**
   * Device descriptors below feed Meta's `extinfo` array server-side. They
   * describe the handset, never the person — model, OS and screen are shared
   * by millions of devices, which is what makes them safe to send onward.
   */
  buildVersion?: string;
  osName?: string;
  osVersion?: string;
  deviceModel?: string;
  brand?: string;
  manufacturer?: string;
  deviceType?: string;
  isPhysicalDevice?: boolean;
  locale?: string;
  timezone?: string;
  networkType?: string;
  carrier?: string;
  screenWidth?: number;
  screenHeight?: number;
  screenDensity?: number;
}

export interface DeviceAttributionResponse {
  success: boolean;
}

export type SupportDevicePlatform = 'ios' | 'android' | 'web';

/**
 * `POST /api/v1/users/devices` — the support device record CX sees on a
 * customer's profile. Separate from `DeviceAttributionPayload` on purpose: it
 * carries no advertising or Meta identifiers, does not depend on tracking
 * consent, and is sent in every environment, not just prod.
 *
 * The backend takes the user from the auth token and sets first/last seen.
 * An omitted field never overwrites a stored value.
 */
export interface SupportDevicePayload {
  /** Random UUID v4 kept in app storage. Not a hardware ID. */
  installId: string;
  platform: SupportDevicePlatform;
  deviceBrand?: string;
  deviceManufacturer?: string;
  deviceModel?: string;
  deviceType?: string;
  isPhysicalDevice?: boolean;
  osName?: string;
  osVersion?: string;
  browserName?: string;
  browserVersion?: string;
  userAgent?: string;
  appVersion?: string;
  buildNumber?: string;
  runtimeVersion?: string;
  updateId?: string;
  updateChannel?: string;
  /** Logical screen size in points (iOS) / dp (Android) / CSS px (web). */
  screenWidth?: number;
  screenHeight?: number;
  /** Device pixel ratio, e.g. 2.75. */
  screenScale?: number;
  networkType?: string;
  carrier?: string;
  /** BCP 47, e.g. en-IN. */
  locale?: string;
  /** IANA, e.g. Asia/Kolkata. */
  timezone?: string;
}

export interface SkanConversionValueResponse {
  fineValue: number;
  coarseValue: 'low' | 'medium' | 'high';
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

export type BankAccountVerificationFailureCode =
  'NAME_MATCH_FAILED' | 'BANK_REJECTED' | 'ATTEMPTS_EXCEEDED';

export type BankAccountVerificationStatus = 'PENDING' | 'VERIFIED' | 'FAILED';

export interface BankAccountVerificationDto {
  status: BankAccountVerificationStatus;
  failureCode: BankAccountVerificationFailureCode | null;
  nameOnPan: string | null;
  nameAtBank: string | null;
  message: string | null;
  reasons: string[];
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
  isVerified?: boolean;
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

export interface BankFetchAccountDto extends BankAccountVerificationDto {
  bankAccountId: string | null;
}

export interface BankFetchStatusResponseDto {
  transactionId: string;
  status: BankFetchStatus;
  bankAccount?: BankFetchAccountDto | null;
}

export const BANK_ACCOUNT_NOT_VERIFIED_ERROR = 'BANK_ACCOUNT_NOT_VERIFIED';

export interface BankAccountNotVerifiedErrorBody {
  error: typeof BANK_ACCOUNT_NOT_VERIFIED_ERROR;
  message: string;
  bankAccountId: string;
  verification: BankAccountVerificationDto;
}
