import axios from 'axios';

export interface ApiError {
  status: number | null;
  code: string;
  message: string;
  details?: unknown;
}

/** Normalize axios / network errors into a stable ApiError shape. */
export function normalizeApiError(error: unknown): ApiError {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { code?: string; message?: string }
      | undefined;
    return {
      status: error.response?.status ?? null,
      code: data?.code ?? error.code ?? 'network_error',
      message: data?.message ?? error.message,
      details: error.response?.data,
    };
  }
  return {
    status: null,
    code: 'unknown_error',
    message: error instanceof Error ? error.message : 'Unexpected error',
  };
}
