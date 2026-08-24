const UPSTREAM_ERROR_CODE = 'upstream_error';

interface PreVerificationFieldLike {
  code?: string | null;
}

interface PreVerificationResultLike {
  success?: boolean;
  pan?: PreVerificationFieldLike | null;
  name?: PreVerificationFieldLike | null;
  dob?: PreVerificationFieldLike | null;
}

interface ApiFailureLike {
  status?: unknown;
  errorCode?: unknown;
  message?: unknown;
  data?: unknown;
}

function isUpstreamErrorCode(value: unknown): boolean {
  return (
    typeof value === 'string' &&
    value.trim().toLowerCase() === UPSTREAM_ERROR_CODE
  );
}

function dataContainsUpstreamError(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;

  const data = value as Record<string, unknown>;
  if (isUpstreamErrorCode(data.code) || isUpstreamErrorCode(data.error)) {
    return true;
  }

  return ['pan', 'name', 'dob'].some((field) => {
    const candidate = data[field];
    return (
      Boolean(candidate) &&
      typeof candidate === 'object' &&
      isUpstreamErrorCode((candidate as Record<string, unknown>).code)
    );
  });
}

/** Provider or server failures only; validation and connectivity stay separate. */
export function isPanVerificationServiceFailure(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return (
      typeof error === 'string' &&
      error.toLowerCase().includes(UPSTREAM_ERROR_CODE)
    );
  }

  const failure = error as ApiFailureLike;
  const status =
    typeof failure.status === 'number' ? failure.status : undefined;

  return (
    (status !== undefined && status >= 500) ||
    isUpstreamErrorCode(failure.errorCode) ||
    (typeof failure.message === 'string' &&
      failure.message.toLowerCase().includes(UPSTREAM_ERROR_CODE)) ||
    dataContainsUpstreamError(failure.data)
  );
}

export function shouldShowPanVerificationDowntime(input: {
  remoteEnabled: boolean;
  result?: PreVerificationResultLike | null;
  error?: unknown;
}): boolean {
  if (input.remoteEnabled) return true;

  const result = input.result;
  if (result?.success === false) return true;
  if (
    result &&
    [result.pan, result.name, result.dob].some((field) =>
      isUpstreamErrorCode(field?.code),
    )
  ) {
    return true;
  }

  return isPanVerificationServiceFailure(input.error);
}
