import type { User } from '@/api/types/user.types';
import { ROUTES } from '@/lib/routes';
import type { Href } from 'expo-router';

type BasicProfileUser = Pick<
  User,
  | 'firstName'
  | 'lastName'
  | 'dateOfBirth'
  | 'gender'
  | 'panNumber'
  | 'isEmailVerified'
  | 'isPanVerified'
>;

const REQUIRED_PROFILE_FIELDS = ['dateOfBirth', 'gender', 'panNumber'] as const;

const hasText = (value: string | null | undefined): boolean =>
  Boolean(value?.trim());

const hasName = (
  user: Pick<User, 'firstName' | 'lastName'> | null | undefined,
): boolean =>
  Boolean(
    user && [user.firstName, user.lastName].some((part) => hasText(part)),
  );

export const hasCompleteBasicProfile = (
  user:
    | Pick<
        User,
        | 'firstName'
        | 'lastName'
        | 'dateOfBirth'
        | 'gender'
        | 'panNumber'
        | 'isPanVerified'
      >
    | null
    | undefined,
): boolean =>
  hasName(user) &&
  REQUIRED_PROFILE_FIELDS.every((field) => hasText(user?.[field] ?? null));

export const getPostLoginRoute = (
  user: BasicProfileUser | null | undefined,
): Href | null => {
  if (!user?.isEmailVerified) return '/signup/verify/email';
  if (!user.isPanVerified || !hasCompleteBasicProfile(user)) {
    return ROUTES.panDetails;
  }
  return null;
};

export const getMobileOtpSuccessRoute = (
  user: Pick<User, 'firstName' | 'lastName'> | null | undefined,
): Href => (hasName(user) ? ROUTES.home : ROUTES.signupName);

export const resolveOtpRequestId = (requestId: unknown): string | null => {
  if (typeof requestId === 'string') {
    const trimmed = requestId.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  if (!requestId || typeof requestId !== 'object') {
    return null;
  }

  const record = requestId as Record<string, unknown>;
  const directRequestId = record.requestId;
  if (typeof directRequestId === 'string') {
    const trimmed = directRequestId.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  const id = record.id;
  if (typeof id === 'string') {
    const trimmed = id.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  try {
    return JSON.stringify(requestId);
  } catch {
    return null;
  }
};
