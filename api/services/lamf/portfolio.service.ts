import { apiRequest, type CustomAxiosRequestConfig } from '@/api/client';
import type {
  EligibilityResponseDto,
  InitPortfolioFetchRequestDto,
  InitPortfolioFetchResponseDto,
  PledgeInitResponseDto,
  PledgeSubmitOtpRequestDto,
  PledgeSubmitOtpResponseDto,
  SubmitOtpRequestDto,
  SubmitOtpResponseDto,
  UnpledgePreviewResponseDto,
  UnpledgeRequestDto,
  UnpledgeSubmitResponseDto,
} from '@/api/types/lamf/portfolio.types';

const PORTFOLIO_BASE = '/api/v2/portfolio';

// ── Fetch flow ───────────────────────────────────────────────────────────────

export function initPortfolioFetchApi(
  body?: InitPortfolioFetchRequestDto | void,
): Promise<InitPortfolioFetchResponseDto> {
  return apiRequest<
    InitPortfolioFetchResponseDto,
    InitPortfolioFetchRequestDto | Record<string, never>
  >(`${PORTFOLIO_BASE}/fetch/init`, 'POST', body ?? {});
}

export function submitPortfolioOtpApi(
  body: SubmitOtpRequestDto,
): Promise<SubmitOtpResponseDto> {
  return apiRequest<SubmitOtpResponseDto, SubmitOtpRequestDto>(
    `${PORTFOLIO_BASE}/fetch/submit-otp`,
    'POST',
    body,
  );
}

/**
 * GET /api/v2/portfolio — eligibility + holdings summary (JWT user inferred server-side).
 * Backend may return `null` while sync is pending.
 */
export function getPortfolioApi(
  config?: CustomAxiosRequestConfig,
): Promise<EligibilityResponseDto | null> {
  return apiRequest<EligibilityResponseDto | null>(
    PORTFOLIO_BASE,
    'GET',
    undefined,
    config,
  );
}

// ── Pledge flow ──────────────────────────────────────────────────────────────

export function initPledgeApi(): Promise<PledgeInitResponseDto> {
  return apiRequest<PledgeInitResponseDto, Record<string, never>>(
    `${PORTFOLIO_BASE}/pledge/init`,
    'POST',
    {},
  );
}

export function submitPledgeOtpApi(
  body: PledgeSubmitOtpRequestDto,
): Promise<PledgeSubmitOtpResponseDto> {
  return apiRequest<PledgeSubmitOtpResponseDto, PledgeSubmitOtpRequestDto>(
    `${PORTFOLIO_BASE}/pledge/submit-otp`,
    'POST',
    body,
  );
}

// ── Unpledge flow ────────────────────────────────────────────────────────────

export function unpledgePreviewApi(
  body: UnpledgeRequestDto,
): Promise<UnpledgePreviewResponseDto> {
  return apiRequest<UnpledgePreviewResponseDto, UnpledgeRequestDto>(
    `${PORTFOLIO_BASE}/unpledge/preview`,
    'POST',
    body,
  );
}

export function unpledgeSubmitApi(
  body: UnpledgeRequestDto,
): Promise<UnpledgeSubmitResponseDto> {
  return apiRequest<UnpledgeSubmitResponseDto, UnpledgeRequestDto>(
    `${PORTFOLIO_BASE}/unpledge/submit`,
    'POST',
    body,
  );
}
