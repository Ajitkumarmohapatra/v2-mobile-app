import type { BankAccountResponseDto, User } from '@/api/types/user.types';
import type { InvestmentOrderListResponse } from '@/api/types/wealth';
import {
  resolveOnboardingStep,
  stepToRoute,
  type OnboardingContext,
  type OnboardingStep,
} from '@/lib/signup/onboarding-flow';
import type { OnboardingRoutingProfileFacts } from '@/lib/signup/onboarding-step-policy';
import {
  resolveOrderListReadOutcome,
  type OrderListReadOutcome,
} from '@/lib/signup/welcome-story';
import { resolveActiveSetupOrderId } from '@/lib/wealth/sip-order-selection';
import type { Href } from 'expo-router';

export const ONBOARDING_CACHE_STALE_MS = 15 * 60 * 1000;
/**
 * Bumped from 1 when the lead resource left the checkpoint.
 *
 * The old snapshot carried a `lead` slot that decided whether intent and amount
 * were still owed. Migrating it forward would be migrating an answer to a
 * question nobody asks any more, so `migrate` deliberately discards it and the
 * next bootstrap re-reads the profile from the server.
 */
export const ONBOARDING_BOOTSTRAP_SCHEMA_VERSION = 2;

export interface SnapshotResource<T> {
  data: T | undefined;
  syncedAt: number | null;
  revision: number;
}

export type { OnboardingRoutingProfileFacts };

export interface OnboardingProfileFacts extends OnboardingRoutingProfileFacts {
  panVerified: boolean;
  emailVerified: boolean;
}

export type OnboardingProfileSource = Pick<
  User,
  | 'mobile'
  | 'isMobileVerified'
  | 'firstName'
  | 'panNumber'
  | 'isPanVerified'
  | 'email'
  | 'isEmailVerified'
>;

export interface OnboardingBankFacts {
  /** Present only when a complete list made the exact count authoritative. */
  bankAccountCount?: number;
  /** A returned row proves existence without pretending an unknown list has one row. */
  bankAccountKnownPositive?: true;
}

export function resolveBankAccountEvidence(
  facts: OnboardingBankFacts | undefined,
): { routingCount: number | undefined; exactCount: number | undefined } {
  const exactCount = facts?.bankAccountCount;
  return {
    routingCount: facts?.bankAccountKnownPositive
      ? Math.max(exactCount ?? 0, 1)
      : exactCount,
    exactCount,
  };
}

export interface OnboardingBootstrapSnapshot {
  ownerUserId: string | null;
  profile: SnapshotResource<OnboardingProfileFacts>;
  banks: SnapshotResource<OnboardingBankFacts>;
}

export interface OnboardingSnapshotResources {
  profile: OnboardingProfileFacts;
  banks: OnboardingBankFacts;
}

export type OnboardingSnapshotResourceKey = keyof OnboardingSnapshotResources;

export interface SnapshotResourceGuard<
  K extends OnboardingSnapshotResourceKey = OnboardingSnapshotResourceKey,
> {
  ownerUserId: string;
  ownerGeneration: number;
  resource: K;
  revision: number;
}

const hasText = (value: string | null | undefined): boolean =>
  Boolean(value?.trim());

const createEmptyResource = <T>(): SnapshotResource<T> => ({
  data: undefined,
  syncedAt: null,
  revision: 0,
});

export function createEmptyOnboardingBootstrapSnapshot(
  ownerUserId: string | null = null,
): OnboardingBootstrapSnapshot {
  return {
    ownerUserId,
    profile: createEmptyResource<OnboardingProfileFacts>(),
    banks: createEmptyResource<OnboardingBankFacts>(),
  };
}

/** Reduce the full user DTO to the four durable facts signup routing needs. */
export function normalizeOnboardingProfile(
  user: Pick<
    User,
    | 'mobile'
    | 'isMobileVerified'
    | 'firstName'
    | 'panNumber'
    | 'isPanVerified'
    | 'email'
    | 'isEmailVerified'
  >,
): OnboardingProfileFacts {
  return {
    mobileVerified: hasText(user.mobile) && user.isMobileVerified === true,
    hasFirstName: hasText(user.firstName),
    panVerified: hasText(user.panNumber) && user.isPanVerified === true,
    emailVerified: hasText(user.email) && user.isEmailVerified === true,
  };
}

/** Undefined is an unavailable read; an empty successful list is known zero. */
export function normalizeOnboardingBanks(
  banks: readonly BankAccountResponseDto[] | undefined,
): OnboardingBankFacts | undefined {
  if (banks === undefined) return undefined;
  return { bankAccountCount: banks.length };
}

export function isSnapshotResourceFresh<T>(
  resource: SnapshotResource<T>,
  now = Date.now(),
  staleMs = ONBOARDING_CACHE_STALE_MS,
): boolean {
  if (resource.data === undefined || resource.syncedAt === null) return false;
  const age = now - resource.syncedAt;
  return age >= 0 && age < staleMs;
}

export function getSameOwnerSnapshotData<
  K extends OnboardingSnapshotResourceKey,
>(
  snapshot: OnboardingBootstrapSnapshot,
  ownerUserId: string,
  resource: K,
): OnboardingSnapshotResources[K] | undefined {
  if (snapshot.ownerUserId !== ownerUserId) return undefined;
  return snapshot[resource].data as OnboardingSnapshotResources[K] | undefined;
}

/** Read-only owner lookup; lifecycle actions, never readers, change ownership. */
export function getOnboardingSnapshotForOwner(
  snapshot: OnboardingBootstrapSnapshot,
  ownerUserId: string | null | undefined,
): OnboardingBootstrapSnapshot | null {
  return ownerUserId && snapshot.ownerUserId === ownerUserId ? snapshot : null;
}

export function captureSnapshotResourceGuard<
  K extends OnboardingSnapshotResourceKey,
>(
  snapshot: OnboardingBootstrapSnapshot,
  ownerGeneration: number,
  resource: K,
): SnapshotResourceGuard<K> | null {
  const ownerUserId = snapshot.ownerUserId?.trim();
  if (!ownerUserId) return null;

  return {
    ownerUserId,
    ownerGeneration,
    resource,
    revision: snapshot[resource].revision,
  };
}

function replaceSnapshotResource<K extends OnboardingSnapshotResourceKey>(
  snapshot: OnboardingBootstrapSnapshot,
  resource: K,
  value: SnapshotResource<OnboardingSnapshotResources[K]>,
): OnboardingBootstrapSnapshot {
  return {
    ...snapshot,
    [resource]: value,
  } as OnboardingBootstrapSnapshot;
}

/** Apply a fetch only while both the captured owner and revision stay current. */
export function applyGuardedSnapshotResource<
  K extends OnboardingSnapshotResourceKey,
>(
  snapshot: OnboardingBootstrapSnapshot,
  ownerGeneration: number,
  guard: SnapshotResourceGuard<K> | null,
  data: OnboardingSnapshotResources[K],
  syncedAt = Date.now(),
): OnboardingBootstrapSnapshot {
  if (
    !guard ||
    snapshot.ownerUserId !== guard.ownerUserId ||
    ownerGeneration !== guard.ownerGeneration ||
    snapshot[guard.resource].revision !== guard.revision
  ) {
    return snapshot;
  }

  return replaceSnapshotResource(snapshot, guard.resource, {
    data,
    syncedAt,
    revision: guard.revision,
  });
}

/** Authoritative mutations supersede in-flight reads by advancing revision. */
export function applyAuthoritativeSnapshotResource<
  K extends OnboardingSnapshotResourceKey,
>(
  snapshot: OnboardingBootstrapSnapshot,
  resource: K,
  data: OnboardingSnapshotResources[K],
  syncedAt = Date.now(),
): OnboardingBootstrapSnapshot {
  const current = snapshot[resource];
  return replaceSnapshotResource(snapshot, resource, {
    data,
    syncedAt,
    revision: current.revision + 1,
  });
}

export function isOnboardingOwnerGuardCurrent(
  snapshot: OnboardingBootstrapSnapshot,
  ownerGeneration: number,
  guard: OnboardingOwnerGuard | null,
): guard is OnboardingOwnerGuard {
  return Boolean(
    guard &&
    snapshot.ownerUserId === guard.ownerUserId &&
    ownerGeneration === guard.ownerGeneration,
  );
}

export function isOnboardingOwnerGuardCurrentForUser(
  snapshot: Pick<OnboardingBootstrapSnapshot, 'ownerUserId'>,
  ownerGeneration: number,
  guard: OnboardingOwnerGuard | null,
  currentUserId: string | null | undefined,
  expectedUserId: string,
): guard is OnboardingOwnerGuard {
  return Boolean(
    currentUserId === expectedUserId &&
    guard?.ownerUserId === expectedUserId &&
    snapshot.ownerUserId === guard.ownerUserId &&
    ownerGeneration === guard.ownerGeneration,
  );
}

export async function acceptOnboardingOwnerAttempt<TGuard, TResult>(
  guard: TGuard,
  operation: Promise<TResult>,
  isCurrent: (guard: TGuard) => boolean,
): Promise<TResult | undefined> {
  const result = await operation;
  return isCurrent(guard) ? result : undefined;
}

/** Apply an awaited mutation only to the ownership epoch that initiated it. */
export function applyGuardedAuthoritativeSnapshotResource<
  K extends OnboardingSnapshotResourceKey,
>(
  snapshot: OnboardingBootstrapSnapshot,
  ownerGeneration: number,
  guard: OnboardingOwnerGuard | null,
  resource: K,
  data: OnboardingSnapshotResources[K],
  syncedAt = Date.now(),
): OnboardingBootstrapSnapshot {
  if (!isOnboardingOwnerGuardCurrent(snapshot, ownerGeneration, guard)) {
    return snapshot;
  }
  return applyAuthoritativeSnapshotResource(snapshot, resource, data, syncedAt);
}

export type RuntimeOnboardingOrderEvidence = string | null | undefined;

export interface OnboardingOwnerGuard {
  ownerUserId: string;
  ownerGeneration: number;
}

type MobileOtpChannel = 'mobile' | 'email';

interface MobileOtpVariables {
  requestId: string;
  identifier: string;
  channel: MobileOtpChannel;
  generateAuth: boolean;
}

interface MobileOtpRequestSnapshot {
  requestId: string | null;
  identifier: string | null;
  channel: MobileOtpChannel | null;
}

interface MobileOtpResponse {
  token?: string;
  refreshToken?: string;
  user?: {
    id: string;
    firstName: string | null;
    middleName: string | null;
    lastName: string | null;
    email: string | null;
    mobile: string;
    status: User['status'];
    referralCode: string;
  };
}

export interface AuthenticatedMobileOtpCommitInput {
  variables: MobileOtpVariables;
  otpRequest: MobileOtpRequestSnapshot;
  response: MobileOtpResponse;
  currentCheckpointOwnerUserId?: string;
  currentStoredUserId?: string;
}

export interface AuthenticatedMobileOtpCommitDependencies {
  isOtpRequestCurrent: (snapshot: MobileOtpRequestSnapshot) => boolean;
  cleanupPreviousOwner: (incomingUserId: string) => void;
  claimOwner: (userId: string) => OnboardingOwnerGuard | null;
  setAuthUser: (user: { id: string; name?: string; phone?: string }) => void;
  setUser: (
    user: Partial<User>,
    options: { preserveExisting: boolean },
  ) => void;
  /**
   * Re-checked after the identity writes above and before the tokens below.
   *
   * The writes are synchronous, but the owner can still have changed underneath
   * them — a logout, or another account signing in — and the token is the one
   * write that must never land for a superseded owner.
   */
  isOwnerCurrent: (guard: OnboardingOwnerGuard) => boolean;
  setSession: (accessToken: string, refreshToken: string) => void;
  clearOtpRequest: () => void;
}

const normalizedMobileIdentity = (value: string | null | undefined): string =>
  value?.replace(/\D/g, '') ?? '';

const hasNonBlankText = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;

function ownsOtpRequest(
  variables: MobileOtpVariables,
  otpRequest: MobileOtpRequestSnapshot,
): boolean {
  return (
    variables.channel === 'mobile' &&
    otpRequest.channel === variables.channel &&
    otpRequest.requestId === variables.requestId &&
    normalizedMobileIdentity(otpRequest.identifier) ===
      normalizedMobileIdentity(variables.identifier) &&
    normalizedMobileIdentity(variables.identifier).length > 0
  );
}

export function isAuthenticatedMobileOtpResponseValid(
  variables: MobileOtpVariables,
  response: MobileOtpResponse,
): boolean {
  return Boolean(
    variables.generateAuth &&
    variables.channel === 'mobile' &&
    hasNonBlankText(variables.identifier) &&
    hasNonBlankText(response.user?.id) &&
    hasNonBlankText(response.token) &&
    hasNonBlankText(response.refreshToken),
  );
}

/**
 * Atomically installs an authenticated mobile response. Tokens are deliberately
 * the final identity write, after the previous owner/cache has been cleared and
 * the incoming owner facts have been installed.
 */
export function commitAuthenticatedMobileOtpSession(
  input: AuthenticatedMobileOtpCommitInput,
  dependencies: AuthenticatedMobileOtpCommitDependencies,
): boolean {
  const { response, variables, otpRequest } = input;
  const userId = response.user?.id?.trim();
  const identifier = variables.identifier?.trim();
  const accessToken = response.token?.trim();
  const refreshToken = response.refreshToken?.trim();
  if (
    !isAuthenticatedMobileOtpResponseValid(variables, response) ||
    !hasNonBlankText(userId) ||
    !hasNonBlankText(identifier) ||
    !hasNonBlankText(accessToken) ||
    !hasNonBlankText(refreshToken) ||
    !response.user ||
    !ownsOtpRequest(variables, otpRequest) ||
    !dependencies.isOtpRequestCurrent(otpRequest)
  ) {
    return false;
  }

  const checkpointOwnerUserId = input.currentCheckpointOwnerUserId?.trim();
  const storedUserId = input.currentStoredUserId?.trim();
  const presentOwnerSignals = [checkpointOwnerUserId, storedUserId].filter(
    hasNonBlankText,
  );
  const hasConflictingOwner = presentOwnerSignals.some(
    (ownerId) => ownerId !== userId,
  );
  const preserveExisting = storedUserId === userId && !hasConflictingOwner;
  if (hasConflictingOwner) {
    dependencies.cleanupPreviousOwner(userId);
  }
  const guard = dependencies.claimOwner(userId);
  if (!guard || guard.ownerUserId !== userId) return false;

  const fullName = [response.user.firstName, response.user.lastName]
    .filter(hasNonBlankText)
    .join(' ');
  dependencies.setAuthUser({
    id: userId,
    ...(fullName ? { name: fullName } : {}),
    phone: identifier,
  });
  const {
    email: _maskedEmail,
    mobile: _maskedMobile,
    ...safeUserFields
  } = response.user;
  dependencies.setUser(
    {
      ...safeUserFields,
      id: userId,
      mobile: identifier,
      isMobileVerified: true,
    },
    { preserveExisting },
  );
  if (!dependencies.isOwnerCurrent(guard)) return false;
  dependencies.setSession(accessToken, refreshToken);
  dependencies.clearOtpRequest();
  return true;
}

export interface GuardedFullUserResponseDependencies {
  isOwnerCurrent: (guard: OnboardingOwnerGuard) => boolean;
  applyCheckpoint: (guard: OnboardingOwnerGuard, user: User) => boolean;
  setExactQuery: (userId: string, user: User) => void;
  setUser: (user: User) => void;
}

export function commitGuardedFullUserResponse(
  input: { guard: OnboardingOwnerGuard | null; user: User },
  dependencies: GuardedFullUserResponseDependencies,
): boolean {
  const { guard, user } = input;
  if (
    !guard ||
    user.id !== guard.ownerUserId ||
    !dependencies.isOwnerCurrent(guard) ||
    !dependencies.applyCheckpoint(guard, user) ||
    !dependencies.isOwnerCurrent(guard)
  ) {
    return false;
  }
  dependencies.setExactQuery(user.id, user);
  dependencies.setUser(user);
  return true;
}

export function applyAcceptedFullFetch<T>(
  accepted: boolean,
  value: T,
  setLegacyValue: (value: T) => void,
): boolean {
  if (!accepted) return false;
  setLegacyValue(value);
  return true;
}

export interface GuardedVerifiedEmailDependencies {
  isOwnerCurrent: (guard: OnboardingOwnerGuard) => boolean;
  markCheckpointVerified: (guard: OnboardingOwnerGuard) => boolean;
  getExactQuery: (userId: string) => User | undefined;
  setExactQuery: (userId: string, user: User) => void;
  mergeUser: (patch: Pick<User, 'email' | 'isEmailVerified'>) => void;
}

export function commitGuardedVerifiedEmail(
  input: {
    guard: OnboardingOwnerGuard | null;
    userId: string;
    email: string;
  },
  dependencies: GuardedVerifiedEmailDependencies,
): boolean {
  const email = input.email.trim();
  const { guard, userId } = input;
  if (
    !guard ||
    guard.ownerUserId !== userId ||
    !email ||
    !dependencies.isOwnerCurrent(guard) ||
    !dependencies.markCheckpointVerified(guard) ||
    !dependencies.isOwnerCurrent(guard)
  ) {
    return false;
  }
  const cached = dependencies.getExactQuery(userId);
  if (cached?.id === userId) {
    dependencies.setExactQuery(userId, {
      ...cached,
      email,
      isEmailVerified: true,
    });
  }
  dependencies.mergeUser({ email, isEmailVerified: true });
  return true;
}

export function commitGuardedUnverifiedEmail(
  input: {
    guard: OnboardingOwnerGuard | null;
    userId: string;
    email: string;
  },
  dependencies: {
    isOwnerCurrent: (guard: OnboardingOwnerGuard) => boolean;
    markCheckpointUnverified: (guard: OnboardingOwnerGuard) => boolean;
    getExactQuery: (userId: string) => User | undefined;
    setExactQuery: (userId: string, user: User) => void;
    mergeUser: (patch: Pick<User, 'email' | 'isEmailVerified'>) => void;
  },
): boolean {
  const email = input.email.trim();
  const { guard, userId } = input;
  if (
    !guard ||
    guard.ownerUserId !== userId ||
    !email ||
    !dependencies.isOwnerCurrent(guard)
  ) {
    return false;
  }
  dependencies.markCheckpointUnverified(guard);
  if (!dependencies.isOwnerCurrent(guard)) return false;
  const cached = dependencies.getExactQuery(userId);
  if (cached?.id === userId) {
    dependencies.setExactQuery(userId, {
      ...cached,
      email,
      isEmailVerified: false,
    });
  }
  dependencies.mergeUser({ email, isEmailVerified: false });
  return true;
}

export const resolveUserProfileQueryEnabled = (
  userId: string | null | undefined,
  enabled = true,
): boolean => Boolean(userId && enabled);

export async function reconcileProfileAfterSuccessfulStatus<T>(
  successful: boolean,
  reconcile: () => Promise<T>,
): Promise<T | undefined> {
  return successful ? reconcile() : undefined;
}

export async function reconcileNullableFullUserResponse<T>(
  response: T | null,
  reconcile: () => Promise<T>,
): Promise<T> {
  return response ?? reconcile();
}

export type BankRowMutationMode = 'create' | 'update';

export function reconcileBankAccountRow(
  existingList: readonly BankAccountResponseDto[] | undefined,
  row: BankAccountResponseDto,
  mode: BankRowMutationMode,
): BankAccountResponseDto[] | undefined {
  if (existingList === undefined) return undefined;
  const rowIndex = existingList.findIndex((account) => account.id === row.id);
  if (rowIndex < 0) {
    return mode === 'create' ? [...existingList, row] : undefined;
  }
  return existingList.map((account, index) =>
    index === rowIndex ? row : account,
  );
}

/**
 * A returned mutation row proves that at least one account exists, but it does
 * not prove that a previously cached complete list is still complete.
 */
export function recordKnownPositiveBankExistence(
  _current: OnboardingBankFacts | undefined,
): OnboardingBankFacts {
  return { bankAccountKnownPositive: true };
}

export interface GuardedBankRowResponseDependencies {
  isOwnerCurrent: (guard: OnboardingOwnerGuard) => boolean;
  applyExactBanks: (
    guard: OnboardingOwnerGuard,
    banks: readonly BankAccountResponseDto[],
  ) => boolean;
  markKnownPositive: (guard: OnboardingOwnerGuard) => boolean;
  setExactQuery: (
    userId: string,
    banks: readonly BankAccountResponseDto[],
  ) => void;
}

export function commitGuardedBankRowResponse(
  input: {
    guard: OnboardingOwnerGuard | null;
    row: BankAccountResponseDto;
    existingList: readonly BankAccountResponseDto[] | undefined;
    mode: BankRowMutationMode;
  },
  dependencies: GuardedBankRowResponseDependencies,
): boolean {
  const { guard } = input;
  if (!guard || !dependencies.isOwnerCurrent(guard)) return false;
  const exactList = reconcileBankAccountRow(
    input.existingList,
    input.row,
    input.mode,
  );
  if (!exactList) {
    if (input.mode === 'update' && input.existingList !== undefined) {
      return false;
    }
    return dependencies.markKnownPositive(guard);
  }
  if (!dependencies.applyExactBanks(guard, exactList)) return false;
  if (!dependencies.isOwnerCurrent(guard)) return false;
  dependencies.setExactQuery(guard.ownerUserId, exactList);
  return true;
}

export async function completeProviderBankOutcome<T>(
  status: string,
  reconcile: () => Promise<T>,
  navigate: () => void,
): Promise<boolean> {
  if (status !== 'SUCCESS') return false;
  const result = await reconcile();
  if (result === false) return false;
  navigate();
  return true;
}

export function hasProviderBankListProgress(
  banks: readonly BankAccountResponseDto[],
  baselineBankAccountIds: readonly string[] | null,
): boolean {
  if (baselineBankAccountIds === null) return false;
  const baseline = new Set(baselineBankAccountIds);
  return banks.some((bank) => !baseline.has(bank.id));
}

export type OnboardingBootstrapSyncState =
  'idle' | 'synchronizing' | 'ready' | 'stale' | 'error';

export interface OnboardingSynchronizationState {
  syncState: OnboardingBootstrapSyncState;
  syncError: unknown | undefined;
  failedResource: BootstrapRequiredResource | undefined;
}

export function applyGuardedOnboardingSynchronization(
  current: OnboardingSynchronizationState,
  currentOwner: OnboardingOwnerGuard,
  guard: OnboardingOwnerGuard | null,
  next: OnboardingSynchronizationState,
): OnboardingSynchronizationState {
  return guard &&
    guard.ownerUserId === currentOwner.ownerUserId &&
    guard.ownerGeneration === currentOwner.ownerGeneration
    ? next
    : current;
}

export function normalizeRuntimeOrderEvidence(
  value: RuntimeOnboardingOrderEvidence,
): RuntimeOnboardingOrderEvidence {
  if (value === null || value === undefined) return value;
  const investmentOrderId = value.trim();
  return investmentOrderId || undefined;
}

export function applyGuardedRuntimeOrderEvidence(
  current: RuntimeOnboardingOrderEvidence,
  currentOwner: OnboardingOwnerGuard,
  guard: OnboardingOwnerGuard | null,
  next: RuntimeOnboardingOrderEvidence,
): RuntimeOnboardingOrderEvidence {
  if (
    !guard ||
    guard.ownerUserId !== currentOwner.ownerUserId ||
    guard.ownerGeneration !== currentOwner.ownerGeneration
  ) {
    return current;
  }
  return normalizeRuntimeOrderEvidence(next);
}

/**
 * A 404 invalidates only the matching order's evidence. Preserve a newer order
 * and undefined (not yet read) evidence, even if an old screen reports the 404.
 */
export function forgetRuntimeOrderEvidenceFor(
  current: RuntimeOnboardingOrderEvidence,
  investmentOrderId: string,
): RuntimeOnboardingOrderEvidence {
  const id = investmentOrderId.trim();
  if (!id || current !== id) return current;
  return null;
}

type PersistedOnboardingBootstrapSnapshot = Pick<
  OnboardingBootstrapSnapshot,
  'ownerUserId' | 'profile' | 'banks'
>;

export function partializeOnboardingBootstrapSnapshot(
  state: OnboardingBootstrapSnapshot,
): PersistedOnboardingBootstrapSnapshot {
  return {
    ownerUserId: state.ownerUserId,
    profile: state.profile,
    banks: state.banks,
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const sanitizeRevision = (value: unknown): number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0
    ? value
    : 0;

const sanitizeSyncedAt = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? value
    : null;

function canonicalizeResource<T>(
  value: unknown,
  canonicalizeData: (data: unknown) => T | undefined,
): SnapshotResource<T> {
  if (!isRecord(value)) {
    return { data: undefined, syncedAt: null, revision: 0 };
  }
  const data = canonicalizeData(value.data);
  if (data === undefined) {
    return { data: undefined, syncedAt: null, revision: 0 };
  }
  return {
    data,
    syncedAt: sanitizeSyncedAt(value.syncedAt),
    revision: sanitizeRevision(value.revision),
  };
}

const canonicalizeProfileFacts = (
  value: unknown,
): OnboardingProfileFacts | undefined => {
  if (
    !isRecord(value) ||
    typeof value.mobileVerified !== 'boolean' ||
    typeof value.hasFirstName !== 'boolean' ||
    typeof value.panVerified !== 'boolean' ||
    typeof value.emailVerified !== 'boolean'
  ) {
    return undefined;
  }
  return {
    mobileVerified: value.mobileVerified,
    hasFirstName: value.hasFirstName,
    panVerified: value.panVerified,
    emailVerified: value.emailVerified,
  };
};

const canonicalizeBankFacts = (
  value: unknown,
): OnboardingBankFacts | undefined => {
  if (!isRecord(value)) return undefined;
  if (
    typeof value.bankAccountCount === 'number' &&
    Number.isInteger(value.bankAccountCount) &&
    value.bankAccountCount >= 0
  ) {
    return { bankAccountCount: value.bankAccountCount };
  }
  return value.bankAccountKnownPositive === true
    ? { bankAccountKnownPositive: true }
    : undefined;
};

/** Rebuild omitted `undefined` fields and reject raw/malformed persisted DTOs. */
export function canonicalizeOnboardingBootstrapSnapshot(
  persisted: unknown,
): OnboardingBootstrapSnapshot {
  if (!isRecord(persisted)) return createEmptyOnboardingBootstrapSnapshot();
  const ownerUserId =
    typeof persisted.ownerUserId === 'string' && persisted.ownerUserId.trim()
      ? persisted.ownerUserId.trim()
      : null;
  if (!ownerUserId) return createEmptyOnboardingBootstrapSnapshot();

  return {
    ownerUserId,
    profile: canonicalizeResource(persisted.profile, canonicalizeProfileFacts),
    banks: canonicalizeResource(persisted.banks, canonicalizeBankFacts),
  };
}

export type BootstrapReason = 'login' | 'retry' | 'session' | 'foreground';
export type BootstrapRequiredResource = 'profile' | 'banks' | 'orders';
export type OnboardingBootstrapResultStatus = 'fresh' | 'stale' | 'unavailable';

export interface OnboardingBootstrapResult {
  status: OnboardingBootstrapResultStatus;
  route: Href | null;
  step: OnboardingStep | null;
  error: unknown | undefined;
  failedResource: BootstrapRequiredResource | undefined;
  bankAccountCount: number | undefined;
  investmentOrderId: string | null;
  fetchedProfilePanVerified: boolean | undefined;
  orderListReadOutcome: OrderListReadOutcome;
  orderListReadError: unknown | undefined;
}

export interface BootstrapOnboardingInput {
  userId: string;
  reason: BootstrapReason;
  requiredResource?: BootstrapRequiredResource;
}

export interface OnboardingCoordinatorState extends OnboardingBootstrapSnapshot {
  ownerGeneration: number;
  runtimeOrderEvidence: RuntimeOnboardingOrderEvidence;
}

/**
 * Whether a session/foreground event can change its next onboarding route.
 *
 * The order list is the thing that moved here. It is runtime-only — never
 * persisted, because an order's status changes server-side and a remembered
 * "you have one" is exactly the claim that must not survive a relaunch — so an
 * incomplete user whose evidence has not been read this session is stale by
 * definition. Once it *has* been read, a foreground event cannot change the
 * answer, and refetching on every return from the UPI app would be noise.
 */
export function isOnboardingSessionStale(
  state: OnboardingCoordinatorState,
  userId: string,
  now = Date.now(),
): boolean {
  if (state.ownerUserId !== userId) return true;
  if (!isSnapshotResourceFresh(state.profile, now)) return true;

  const profile = state.profile.data;
  if (!profile?.mobileVerified) return false;

  if (profile.panVerified && profile.emailVerified) {
    if (!isSnapshotResourceFresh(state.banks, now)) return true;
    if (
      state.banks.data?.bankAccountKnownPositive ||
      (state.banks.data?.bankAccountCount ?? 0) > 0
    ) {
      return false;
    }
  }

  return state.runtimeOrderEvidence === undefined;
}

export interface OnboardingOwnerPreparation {
  guard: OnboardingOwnerGuard;
  ready?: Promise<void>;
}

export interface OnboardingBootstrapCoordinatorDependencies {
  now: () => number;
  prepareOwner: (userId: string) => OnboardingOwnerPreparation;
  readState: () => OnboardingCoordinatorState;
  captureFetchGuard: <K extends OnboardingSnapshotResourceKey>(
    resource: K,
  ) => SnapshotResourceGuard<K> | null;
  fetchProfile: (userId: string, signal: AbortSignal) => Promise<User>;
  applyProfileFetch: (
    guard: SnapshotResourceGuard<'profile'> | null,
    profile: User,
    syncedAt?: number,
  ) => boolean;
  fetchBanks: (
    userId: string,
    signal: AbortSignal,
  ) => Promise<readonly BankAccountResponseDto[]>;
  applyBanksFetch: (
    guard: SnapshotResourceGuard<'banks'> | null,
    banks: readonly BankAccountResponseDto[],
    syncedAt?: number,
  ) => boolean;
  fetchOrders: (signal: AbortSignal) => Promise<InvestmentOrderListResponse>;
  readCachedOrders: () => InvestmentOrderListResponse | undefined;
  rememberedOrderId: () => string;
  setRuntimeOrderEvidence: (
    guard: OnboardingOwnerGuard | null,
    evidence: RuntimeOnboardingOrderEvidence,
  ) => boolean;
  startSynchronization: (guard: OnboardingOwnerGuard | null) => boolean;
  finishSynchronization: (guard: OnboardingOwnerGuard | null) => boolean;
  markSynchronizationStale: (
    guard: OnboardingOwnerGuard | null,
    error: unknown,
  ) => boolean;
  failSynchronization: (
    guard: OnboardingOwnerGuard | null,
    resource: BootstrapRequiredResource,
    error: unknown,
  ) => boolean;
}

export interface OnboardingBootstrapCoordinator {
  bootstrapOnboarding: (
    input: BootstrapOnboardingInput,
  ) => Promise<OnboardingBootstrapResult>;
}

interface OnboardingInFlightRecord {
  guard: OnboardingOwnerGuard;
  controller: AbortController;
  attemptedResources: Set<OnboardingSnapshotResourceKey | 'orders'>;
  hasDiagnosticError: boolean;
  firstDiagnosticError: unknown;
  passiveReason: Extract<BootstrapReason, 'session' | 'foreground'> | undefined;
  passiveCompleted: boolean;
  loginRequested: boolean;
  loginCompleted: boolean;
  profileRetryRequested: boolean;
  profileRetryCompleted: boolean;
  bankRetryRequested: boolean;
  bankRetryCompleted: boolean;
  orderRetryRequested: boolean;
  orderRetryCompleted: boolean;
  fetchedProfilePanVerified: boolean | undefined;
  orderListReadOutcome: OrderListReadOutcome;
  orderListReadError: unknown | undefined;
  promise: Promise<OnboardingBootstrapResult>;
}

type SelectedBootstrapPass =
  | { kind: 'login'; input: BootstrapOnboardingInput }
  | { kind: 'profile-retry'; input: BootstrapOnboardingInput }
  | { kind: 'bank-retry'; input: BootstrapOnboardingInput }
  | { kind: 'order-retry'; input: BootstrapOnboardingInput }
  | { kind: 'passive'; input: BootstrapOnboardingInput };

class RequiredOnboardingResourceError extends Error {
  constructor(readonly resource: BootstrapRequiredResource) {
    super(`Required onboarding resource is unavailable: ${resource}`);
    this.name = 'RequiredOnboardingResourceError';
  }
}

class SupersededOnboardingBootstrapError extends Error {
  constructor() {
    super('Onboarding bootstrap was superseded by a newer owner');
    this.name = 'SupersededOnboardingBootstrapError';
  }
}

function contextFromCoordinatorState(
  state: OnboardingCoordinatorState,
): OnboardingContext {
  const runtimeOrderEvidence = state.runtimeOrderEvidence;
  const bankEvidence = resolveBankAccountEvidence(state.banks.data);
  return {
    profile: state.profile.data,
    bankAccountCount: bankEvidence.routingCount,
    investmentOrderId:
      typeof runtimeOrderEvidence === 'string' ? runtimeOrderEvidence : null,
    investmentOrdersUnknown: runtimeOrderEvidence === undefined,
  };
}

/** True once nothing about the account can send the user back into setup. */
function isAccountComplete(state: OnboardingCoordinatorState): boolean {
  const profile = state.profile.data;
  if (!profile?.panVerified || !profile.emailVerified) return false;
  const { routingCount } = resolveBankAccountEvidence(state.banks.data);
  return (routingCount ?? 0) > 0;
}

function resultFromState(
  state: OnboardingCoordinatorState,
  status: Exclude<OnboardingBootstrapResultStatus, 'unavailable'>,
  error?: unknown,
): OnboardingBootstrapResult {
  const context = contextFromCoordinatorState(state);
  const step = resolveOnboardingStep(context);
  return {
    status,
    route: step
      ? stepToRoute(step, { investmentOrderId: context.investmentOrderId })
      : null,
    step,
    error,
    failedResource: undefined,
    bankAccountCount: state.banks.data?.bankAccountCount,
    investmentOrderId: context.investmentOrderId ?? null,
    fetchedProfilePanVerified: undefined,
    orderListReadOutcome: 'not_read',
    orderListReadError: undefined,
  };
}

const unavailableResult = (
  resource: BootstrapRequiredResource,
  error: unknown,
): OnboardingBootstrapResult => ({
  status: 'unavailable',
  route: null,
  step: null,
  error,
  failedResource: resource,
  bankAccountCount: undefined,
  investmentOrderId: null,
  fetchedProfilePanVerified: undefined,
  orderListReadOutcome: 'not_read',
  orderListReadError: undefined,
});

interface BootstrapPassOutcome {
  result: OnboardingBootstrapResult;
  diagnosticError?: unknown;
}

/** One imperative onboarding operation per user/ownership generation. */
export function createOnboardingBootstrapCoordinator(
  dependencies: OnboardingBootstrapCoordinatorDependencies,
): OnboardingBootstrapCoordinator {
  const inFlight = new Map<string, OnboardingInFlightRecord>();

  const isRecordCurrent = (record: OnboardingInFlightRecord): boolean => {
    const state = dependencies.readState();
    return (
      !record.controller.signal.aborted &&
      state.ownerUserId === record.guard.ownerUserId &&
      state.ownerGeneration === record.guard.ownerGeneration
    );
  };

  const assertRecordCurrent = (record: OnboardingInFlightRecord): void => {
    if (!isRecordCurrent(record)) {
      throw new SupersededOnboardingBootstrapError();
    }
  };

  const requestPass = (
    record: OnboardingInFlightRecord,
    input: BootstrapOnboardingInput,
  ) => {
    if (input.reason === 'login') {
      record.loginRequested = true;
    } else if (input.reason === 'retry') {
      if (input.requiredResource === 'banks') record.bankRetryRequested = true;
      else if (input.requiredResource === 'orders')
        record.orderRetryRequested = true;
      else record.profileRetryRequested = true;
    } else if (!record.passiveReason) {
      record.passiveReason = input.reason;
    }
  };

  const selectPass = (
    record: OnboardingInFlightRecord,
  ): SelectedBootstrapPass | null => {
    if (record.loginRequested) {
      return record.loginCompleted
        ? null
        : {
            kind: 'login',
            input: { userId: record.guard.ownerUserId, reason: 'login' },
          };
    }
    if (record.profileRetryRequested && !record.profileRetryCompleted) {
      return {
        kind: 'profile-retry',
        input: {
          userId: record.guard.ownerUserId,
          reason: 'retry',
          requiredResource: 'profile',
        },
      };
    }
    if (record.bankRetryRequested && !record.bankRetryCompleted) {
      return {
        kind: 'bank-retry',
        input: {
          userId: record.guard.ownerUserId,
          reason: 'retry',
          requiredResource: 'banks',
        },
      };
    }
    if (record.orderRetryRequested && !record.orderRetryCompleted) {
      return {
        kind: 'order-retry',
        input: {
          userId: record.guard.ownerUserId,
          reason: 'retry',
          requiredResource: 'orders',
        },
      };
    }
    if (
      record.profileRetryRequested ||
      record.bankRetryRequested ||
      record.orderRetryRequested
    )
      return null;
    if (!record.passiveCompleted && record.passiveReason) {
      return {
        kind: 'passive',
        input: {
          userId: record.guard.ownerUserId,
          reason: record.passiveReason,
        },
      };
    }
    return null;
  };

  const completePass = (
    record: OnboardingInFlightRecord,
    pass: SelectedBootstrapPass,
  ) => {
    if (pass.kind === 'login') record.loginCompleted = true;
    else if (pass.kind === 'profile-retry') record.profileRetryCompleted = true;
    else if (pass.kind === 'bank-retry') record.bankRetryCompleted = true;
    else if (pass.kind === 'order-retry') record.orderRetryCompleted = true;
    else record.passiveCompleted = true;
  };

  const readUsableResult = (
    status: 'fresh' | 'stale',
    diagnosticError?: unknown,
  ): BootstrapPassOutcome => ({
    result: resultFromState(dependencies.readState(), status, diagnosticError),
    diagnosticError,
  });

  const fetchProfile = async (
    input: BootstrapOnboardingInput,
    record: OnboardingInFlightRecord,
    forced: boolean,
  ): Promise<BootstrapPassOutcome | null> => {
    assertRecordCurrent(record);
    if (input.reason === 'retry' && input.requiredResource !== 'profile') {
      return null;
    }
    if (record.attemptedResources.has('profile')) return null;
    const before = dependencies.readState();
    const requiredByRetry =
      input.reason === 'retry' && input.requiredResource === 'profile';
    /**
     * A freshly verified mobile always re-reads the profile.
     *
     * The OTP response used to be allowed to stand in for it when it said the
     * user had no first name, which short-circuited straight to the name screen.
     * With that screen gone the substitution has nothing to serve and would
     * actively hurt: the amount step needs the authoritative PAN, email and
     * order facts, and the OTP response carries none of them.
     */
    const shouldFetch =
      forced ||
      requiredByRetry ||
      !isSnapshotResourceFresh(before.profile, dependencies.now());
    if (!shouldFetch) return null;

    record.attemptedResources.add('profile');
    const guard = dependencies.captureFetchGuard('profile');
    try {
      const profile = await dependencies.fetchProfile(
        input.userId,
        record.controller.signal,
      );
      assertRecordCurrent(record);
      const profileAccepted = dependencies.applyProfileFetch(
        guard,
        profile,
        dependencies.now(),
      );
      if (profileAccepted) {
        record.fetchedProfilePanVerified =
          normalizeOnboardingProfile(profile).panVerified;
      }
      return null;
    } catch (error) {
      if (!isRecordCurrent(record))
        throw new SupersededOnboardingBootstrapError();
      if (dependencies.readState().profile.data !== undefined) {
        return readUsableResult('stale', error);
      }
      return { result: unavailableResult('profile', error) };
    }
  };

  const fetchBanks = async (
    input: BootstrapOnboardingInput,
    record: OnboardingInFlightRecord,
    forced: boolean,
    /**
     * The identity sequence has reached the bank decision and cannot answer
     * without the count, so the read happens whatever resource the retry was
     * targeting. Without this, retrying a failed *order* read would succeed and
     * then resolve to no step at all, leaving the screen with nothing to show.
     */
    requiredForDecision = false,
  ): Promise<BootstrapPassOutcome | null> => {
    assertRecordCurrent(record);
    if (
      !requiredForDecision &&
      input.reason === 'retry' &&
      input.requiredResource !== 'banks'
    ) {
      return null;
    }
    if (record.attemptedResources.has('banks')) return null;
    const before = dependencies.readState();
    const requiredByRetry =
      input.reason === 'retry' && input.requiredResource === 'banks';
    const shouldFetch =
      forced ||
      requiredByRetry ||
      !isSnapshotResourceFresh(before.banks, dependencies.now());
    if (!shouldFetch) return null;

    record.attemptedResources.add('banks');
    const guard = dependencies.captureFetchGuard('banks');
    try {
      const banks = await dependencies.fetchBanks(
        input.userId,
        record.controller.signal,
      );
      assertRecordCurrent(record);
      dependencies.applyBanksFetch(guard, banks, dependencies.now());
      return null;
    } catch (error) {
      if (!isRecordCurrent(record))
        throw new SupersededOnboardingBootstrapError();
      if (dependencies.readState().banks.data !== undefined) {
        return readUsableResult('stale', error);
      }
      return { result: unavailableResult('banks', error) };
    }
  };

  /**
   * The order list, for any account that is not already complete.
   *
   * This used to be asked only of a user whose lead said `invest` and whose
   * intent answer was still owed. Both of those inputs are gone, and the
   * requirement is now the plain one: every incomplete user is investment-first,
   * so the order the amount step produces is the evidence that decides whether
   * they still owe us that step. A failure that leaves the evidence unknown is
   * reported as unavailable rather than read as "no order" — answering that
   * question from a blank is what created a second order for a user who was
   * already halfway through setting one up.
   */
  const refreshOrders = async (
    input: BootstrapOnboardingInput,
    record: OnboardingInFlightRecord,
  ): Promise<BootstrapPassOutcome | null> => {
    assertRecordCurrent(record);
    /**
     * A retry aimed elsewhere still reads the order list when it is unknown.
     *
     * Targeting exists so a retry does not re-request what already succeeded —
     * and an order list that has never been read this session did not succeed.
     * Skipping it here made a *successful* bank retry fail the pass one line
     * later on unknown order evidence, so the user was shown a second error
     * screen, naming a different resource, for one problem.
     */
    if (
      input.reason === 'retry' &&
      input.requiredResource !== 'orders' &&
      dependencies.readState().runtimeOrderEvidence !== undefined
    ) {
      return null;
    }
    if (record.attemptedResources.has('orders')) return null;
    record.attemptedResources.add('orders');
    try {
      const response = await dependencies.fetchOrders(record.controller.signal);
      assertRecordCurrent(record);
      record.orderListReadOutcome = resolveOrderListReadOutcome(response);
      record.orderListReadError = undefined;
      dependencies.setRuntimeOrderEvidence(
        record.guard,
        resolveActiveSetupOrderId(
          response.data,
          dependencies.rememberedOrderId(),
        ),
      );
      return null;
    } catch (error) {
      if (!isRecordCurrent(record))
        throw new SupersededOnboardingBootstrapError();
      record.orderListReadOutcome = 'error';
      record.orderListReadError = error;
      const cached = dependencies.readCachedOrders();
      if (cached) {
        dependencies.setRuntimeOrderEvidence(
          record.guard,
          resolveActiveSetupOrderId(
            cached.data,
            dependencies.rememberedOrderId(),
          ),
        );
        return readUsableResult('stale', error);
      }
      if (dependencies.readState().runtimeOrderEvidence !== undefined) {
        return readUsableResult('stale', error);
      }
      return { result: unavailableResult('orders', error) };
    }
  };

  const runPass = async (
    input: BootstrapOnboardingInput,
    record: OnboardingInFlightRecord,
    forcedLogin: boolean,
  ): Promise<BootstrapPassOutcome> => {
    assertRecordCurrent(record);
    const targetedRetry = input.reason === 'retry';
    const profileOutcome = await fetchProfile(input, record, forcedLogin);
    assertRecordCurrent(record);
    if (profileOutcome?.result.status === 'unavailable') return profileOutcome;

    let diagnosticError = profileOutcome?.diagnosticError;
    let state = dependencies.readState();
    // Nothing below this can be asked of an unauthenticated profile, and the
    // mobile step needs no resource beyond the one already read.
    if (
      resolveOnboardingStep(contextFromCoordinatorState(state)) === 'mobile'
    ) {
      return readUsableResult(
        diagnosticError ? 'stale' : 'fresh',
        diagnosticError,
      );
    }
    if (!state.profile.data) {
      const error = new RequiredOnboardingResourceError('profile');
      return { result: unavailableResult('profile', error) };
    }

    if (targetedRetry && input.requiredResource === 'profile') {
      const result = readUsableResult(
        diagnosticError ? 'stale' : 'fresh',
        diagnosticError,
      );
      if (result.result.step !== null) return result;
      /**
       * The profile came back and still does not decide a step, so something
       * after it is the blocker — and which one has to be named accurately,
       * because it is what the retry button will ask for next.
       *
       * This used to always say `banks`, back when banks were the only late
       * unknown. The order list is now read for every incomplete user and sits
       * *before* the bank decision, so an unknown order list is the more likely
       * answer and naming banks there costs the user an extra failed round trip
       * under a label that does not match what went wrong.
       */
      const resource: BootstrapRequiredResource =
        state.runtimeOrderEvidence === undefined ? 'orders' : 'banks';
      const error = new RequiredOnboardingResourceError(resource);
      return {
        result: unavailableResult(resource, error),
        diagnosticError,
      };
    }

    /**
     * Completion is settled before a single order is read.
     *
     * A verified identity plus one bank account is the whole definition of
     * "this user owes us nothing", and it is checked here so that order state —
     * which moves on its own, and which a cancelled SIP empties entirely —
     * can never reopen an onboarding the user has already closed.
     */
    const identityVerified =
      state.profile.data.panVerified && state.profile.data.emailVerified;
    if (identityVerified) {
      const bankOutcome = await fetchBanks(input, record, forcedLogin);
      assertRecordCurrent(record);
      if (bankOutcome?.result.status === 'unavailable') return bankOutcome;
      diagnosticError ??= bankOutcome?.diagnosticError;
      state = dependencies.readState();
      if (!state.banks.data) {
        const error = new RequiredOnboardingResourceError('banks');
        return { result: unavailableResult('banks', error) };
      }
      if (isAccountComplete(state)) {
        return readUsableResult(
          diagnosticError ? 'stale' : 'fresh',
          diagnosticError,
        );
      }
    }

    // Incomplete. Every such user is investment-first, so the order list is
    // required evidence rather than something only some flows need.
    const orderOutcome = await refreshOrders(input, record);
    assertRecordCurrent(record);
    if (orderOutcome?.result.status === 'unavailable') return orderOutcome;
    diagnosticError ??= orderOutcome?.diagnosticError;

    state = dependencies.readState();
    if (state.runtimeOrderEvidence === undefined) {
      // A pass that could not read orders — a bank-targeted retry, say — must
      // not report a resolved-but-empty answer. Naming the resource is what
      // gives the screen a retry to offer.
      const error = new RequiredOnboardingResourceError('orders');
      return { result: unavailableResult('orders', error) };
    }

    // The identity sequence reached the bank decision, which is the only
    // remaining unknown. Everything before it is already answered.
    if (resolveOnboardingStep(contextFromCoordinatorState(state)) === null) {
      const bankOutcome = await fetchBanks(input, record, forcedLogin, true);
      assertRecordCurrent(record);
      if (bankOutcome?.result.status === 'unavailable') return bankOutcome;
      diagnosticError ??= bankOutcome?.diagnosticError;
      state = dependencies.readState();
      if (!state.banks.data) {
        const error = new RequiredOnboardingResourceError('banks');
        return { result: unavailableResult('banks', error) };
      }
    }

    return readUsableResult(
      diagnosticError ? 'stale' : 'fresh',
      diagnosticError,
    );
  };

  const bootstrapOnboarding = (
    input: BootstrapOnboardingInput,
  ): Promise<OnboardingBootstrapResult> => {
    const preparation = dependencies.prepareOwner(input.userId);
    for (const active of inFlight.values()) {
      if (
        active.guard.ownerUserId !== preparation.guard.ownerUserId ||
        active.guard.ownerGeneration !== preparation.guard.ownerGeneration
      ) {
        active.controller.abort();
      }
    }
    const existing = inFlight.get(input.userId);
    if (
      existing &&
      existing.guard.ownerUserId === preparation.guard.ownerUserId &&
      existing.guard.ownerGeneration === preparation.guard.ownerGeneration
    ) {
      requestPass(existing, input);
      return existing.promise;
    }
    if (existing) existing.controller.abort();

    const controller = new AbortController();
    const record: OnboardingInFlightRecord = {
      guard: preparation.guard,
      controller,
      attemptedResources: new Set(),
      hasDiagnosticError: false,
      firstDiagnosticError: undefined,
      passiveReason: undefined,
      passiveCompleted: false,
      loginRequested: false,
      loginCompleted: false,
      profileRetryRequested: false,
      profileRetryCompleted: false,
      bankRetryRequested: false,
      bankRetryCompleted: false,
      orderRetryRequested: false,
      orderRetryCompleted: false,
      fetchedProfilePanVerified: undefined,
      orderListReadOutcome: 'not_read',
      orderListReadError: undefined,
      promise: undefined as unknown as Promise<OnboardingBootstrapResult>,
    };
    requestPass(record, input);
    record.promise = (async () => {
      dependencies.startSynchronization(record.guard);
      try {
        await preparation.ready;
        assertRecordCurrent(record);
        let outcome: BootstrapPassOutcome | undefined;
        while (true) {
          const pass = selectPass(record);
          if (!pass) break;
          outcome = await runPass(pass.input, record, pass.kind === 'login');
          completePass(record, pass);
          if (
            (outcome.result.status === 'stale' ||
              outcome.diagnosticError !== undefined) &&
            !record.hasDiagnosticError
          ) {
            record.hasDiagnosticError = true;
            record.firstDiagnosticError =
              outcome.diagnosticError ?? outcome.result.error;
          }
          if (outcome.result.status === 'unavailable') {
            /**
             * A profile retry that ends by naming a *later* resource is not the
             * end of the run when the caller has already asked for that
             * resource too: the queued pass can still resolve it, and breaking
             * here would report a failure the very next iteration was about to
             * fix. Orders joined banks in this set when they became required
             * evidence for every incomplete user.
             */
            const queuedPassCanResolve =
              pass.kind === 'profile-retry' &&
              ((outcome.result.failedResource === 'banks' &&
                record.bankRetryRequested &&
                !record.bankRetryCompleted) ||
                (outcome.result.failedResource === 'orders' &&
                  record.orderRetryRequested &&
                  !record.orderRetryCompleted));
            if (!queuedPassCanResolve) break;
          }
        }
        assertRecordCurrent(record);
        outcome ??= readUsableResult('fresh');
        if (
          outcome.result.status !== 'unavailable' &&
          record.hasDiagnosticError
        ) {
          outcome = readUsableResult('stale', record.firstDiagnosticError);
        }

        if (outcome.result.status === 'unavailable') {
          dependencies.failSynchronization(
            record.guard,
            outcome.result.failedResource!,
            outcome.result.error,
          );
        } else if (outcome.result.status === 'stale') {
          dependencies.markSynchronizationStale(
            record.guard,
            outcome.result.error,
          );
        } else {
          dependencies.finishSynchronization(record.guard);
        }
        return {
          ...outcome.result,
          fetchedProfilePanVerified: record.fetchedProfilePanVerified,
          orderListReadOutcome: record.orderListReadOutcome,
          orderListReadError: record.orderListReadError,
        };
      } catch (error) {
        if (!isRecordCurrent(record)) {
          return {
            ...unavailableResult(
              'profile',
              error instanceof SupersededOnboardingBootstrapError
                ? error
                : new SupersededOnboardingBootstrapError(),
            ),
            fetchedProfilePanVerified: record.fetchedProfilePanVerified,
            orderListReadOutcome: record.orderListReadOutcome,
            orderListReadError: record.orderListReadError,
          };
        }
        const state = dependencies.readState();
        const fallback = resultFromState(state, 'stale', error);
        const result = fallback.step
          ? fallback
          : unavailableResult('profile', error);
        if (result.status === 'stale') {
          dependencies.markSynchronizationStale(record.guard, error);
        } else {
          dependencies.failSynchronization(record.guard, 'profile', error);
        }
        return {
          ...result,
          fetchedProfilePanVerified: record.fetchedProfilePanVerified,
          orderListReadOutcome: record.orderListReadOutcome,
          orderListReadError: record.orderListReadError,
        };
      } finally {
        if (inFlight.get(input.userId) === record) {
          inFlight.delete(input.userId);
        }
      }
    })();
    inFlight.set(input.userId, record);
    return record.promise;
  };

  return { bootstrapOnboarding };
}
