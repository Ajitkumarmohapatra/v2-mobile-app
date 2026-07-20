/**
 * Auth-flow helpers.
 *
 * Onboarding step resolution lives in `@/lib/signup/onboarding-flow` — it is
 * the single source of truth for what comes next. Do not add route decisions
 * here; two competing chains is how a user ends up skipping a step.
 */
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
