export const PAN_PROFILE_REFRESH_ATTEMPTS = 2;
export const PAN_PROFILE_REFRESH_INTERVAL_MS = 1_000;
export const PAN_PROFILE_MINIMUM_DISPLAY_MS = 1_000;

export interface PanVerificationProfile {
  isPanVerified?: boolean;
  panNumber?: string | null;
  firstName?: string | null;
  dateOfBirth?: string | null;
}

export function isVerifiedPanProfile(profile: PanVerificationProfile): boolean {
  return Boolean(
    profile.isPanVerified === true &&
    profile.panNumber?.trim() &&
    profile.firstName?.trim() &&
    profile.dateOfBirth,
  );
}

export interface PanProfileRefreshOptions<TProfile> {
  fetchProfile: () => Promise<TProfile>;
  isVerified: (profile: TProfile) => boolean;
  isCurrent: () => boolean;
  delay: (milliseconds: number) => Promise<void>;
  maxAttempts?: number;
  intervalMs?: number;
  minimumDisplayMs?: number;
}

export type PanProfileRefreshResult<TProfile> =
  | { status: 'verified'; profile: TProfile; attempts: number }
  | { status: 'unverified'; profile: TProfile; attempts: number }
  | { status: 'unavailable'; error: unknown; attempts: number }
  | { status: 'cancelled'; attempts: number };

export async function runPanProfileRefresh<TProfile>({
  fetchProfile,
  isVerified,
  isCurrent,
  delay,
  maxAttempts = PAN_PROFILE_REFRESH_ATTEMPTS,
  intervalMs = PAN_PROFILE_REFRESH_INTERVAL_MS,
  minimumDisplayMs = PAN_PROFILE_MINIMUM_DISPLAY_MS,
}: PanProfileRefreshOptions<TProfile>): Promise<
  PanProfileRefreshResult<TProfile>
> {
  const minimumDisplay = delay(minimumDisplayMs);
  let latestProfile: TProfile | null = null;
  let latestError: unknown;
  let completedAttempts = 0;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    if (!isCurrent()) {
      await minimumDisplay;
      return { status: 'cancelled', attempts: completedAttempts };
    }
    try {
      latestProfile = await fetchProfile();
      completedAttempts = attempt;
      if (!isCurrent()) {
        await minimumDisplay;
        return { status: 'cancelled', attempts: completedAttempts };
      }
      if (isVerified(latestProfile)) {
        await minimumDisplay;
        if (!isCurrent()) {
          return { status: 'cancelled', attempts: completedAttempts };
        }
        return {
          status: 'verified',
          profile: latestProfile,
          attempts: attempt,
        };
      }
    } catch (error) {
      completedAttempts = attempt;
      latestError = error;
    }
    if (!isCurrent()) {
      await minimumDisplay;
      return { status: 'cancelled', attempts: completedAttempts };
    }
    if (attempt < maxAttempts) {
      await delay(intervalMs);
      if (!isCurrent()) {
        await minimumDisplay;
        return { status: 'cancelled', attempts: completedAttempts };
      }
    }
  }

  await minimumDisplay;
  if (!isCurrent()) {
    return { status: 'cancelled', attempts: completedAttempts };
  }
  return latestProfile
    ? {
        status: 'unverified',
        profile: latestProfile,
        attempts: completedAttempts,
      }
    : {
        status: 'unavailable',
        error: latestError,
        attempts: completedAttempts,
      };
}
