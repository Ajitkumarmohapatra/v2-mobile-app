const hasText = (value: string | null | undefined): boolean =>
  Boolean(value?.trim());

export type OnboardingStep =
  'mobile' | 'amount' | 'pan' | 'email' | 'bank' | 'done';

export interface OnboardingRoutingProfileFacts {
  mobileVerified: boolean;
  hasFirstName: boolean;
  panVerified?: boolean;
  emailVerified?: boolean;
}

export interface OnboardingStepFacts {
  profile: OnboardingRoutingProfileFacts | undefined;
  bankAccountCount?: number;
  investmentOrderId?: string | null;
  investmentOrdersUnknown?: boolean;
}

export function resolveOnboardingStep(
  facts: OnboardingStepFacts,
): OnboardingStep | null {
  const {
    profile,
    bankAccountCount,
    investmentOrderId,
    investmentOrdersUnknown,
  } = facts;

  if (!profile) return null;
  if (!profile.mobileVerified) return 'mobile';
  if (
    typeof profile.panVerified !== 'boolean' ||
    typeof profile.emailVerified !== 'boolean'
  ) {
    return null;
  }

  if (profile.panVerified && profile.emailVerified) {
    if (bankAccountCount === undefined) return null;
    if (bankAccountCount > 0) return 'done';
  }

  if (investmentOrdersUnknown) return null;
  if (!hasText(investmentOrderId)) return 'amount';

  if (!profile.panVerified || !profile.hasFirstName) return 'pan';
  if (!profile.emailVerified) return 'email';
  if (bankAccountCount === undefined) return null;
  if (bankAccountCount <= 0) return 'bank';
  return 'done';
}

export function isPanNameRepair(
  profile: OnboardingRoutingProfileFacts | undefined,
): boolean {
  return Boolean(profile?.panVerified === true && !profile.hasFirstName);
}
