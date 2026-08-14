import type { UserStatusEnum } from './user.types';

export enum ChannelEnum {
  EMAIL = 'email',
  MOBILE = 'mobile',
}

export type OtpErrorCode =
  | 'OTP_RATE_LIMIT_EXCEEDED'
  | 'OTP_MAX_ATTEMPTS_EXCEEDED'
  | 'OTP_EXPIRED'
  | 'OTP_NOT_FOUND'
  | 'INVALID_OTP';

/** Subset returned by /auth/otp/verify and /auth/login. `email` and `mobile` are masked. */
export interface LoginUserDto {
  id: string;
  firstName: string | null;
  middleName: string | null;
  lastName: string | null;
  /** Masked, e.g. `j****@example.com`. Do NOT persist as truth. */
  email: string | null;
  /** Masked, e.g. `+91******1234`. Do NOT persist as truth. */
  mobile: string;
  status: UserStatusEnum;
  referralCode: string;
}

export interface OtpRequestPayload {
  channel: ChannelEnum;
  identifier: string;
  referralCode?: string | null;
}

export interface OtpRequestResponse {
  requestId: string | Record<string, unknown> | null;
  success: boolean;
  error?: string | null;
}

export interface OtpVerifyPayload {
  requestId: string;
  otpCode: string;
  identifier: string;
  channel: ChannelEnum;
  generateAuth: boolean;
  referralCode?: string | null;
}

export interface OtpVerifyResponse {
  token?: string;
  refreshToken?: string;
  tokenExpires?: number;
  loggedInAt?: string;
  user: LoginUserDto;
}

export interface VerifyEmailWithGooglePayload {
  idToken: string;
}

export interface VerifyEmailWithGoogleResponse {
  success: boolean;
  email: string;
  alreadyVerified: boolean;
}
