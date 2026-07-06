import type {
  EligibilityDetailResponseDto,
  LenderEnum,
  ServiceabilityResponseDto,
  UserEligibilitySummaryResponseDto,
} from '@/api/types/mf-portfolio';

import {
  LAMF_ELIGIBILITY_BASE,
  LAMF_SERVICEABILITY_BASE,
  mfPortfolioGet,
  mfPortfolioPost,
} from './mf-portfolio-http';

export function getEligibilitySummaryApi(): Promise<UserEligibilitySummaryResponseDto> {
  return mfPortfolioGet<UserEligibilitySummaryResponseDto>(
    LAMF_ELIGIBILITY_BASE,
  );
}

export function getEligibilityDetailApi(
  lender?: LenderEnum,
): Promise<EligibilityDetailResponseDto> {
  const path = lender
    ? `${LAMF_ELIGIBILITY_BASE}/detail?lender=${encodeURIComponent(lender)}`
    : `${LAMF_ELIGIBILITY_BASE}/detail`;
  return mfPortfolioGet<EligibilityDetailResponseDto>(path);
}

export function recomputeEligibilityApi(
  lender: LenderEnum,
): Promise<EligibilityDetailResponseDto> {
  return mfPortfolioPost<EligibilityDetailResponseDto, Record<string, never>>(
    `${LAMF_ELIGIBILITY_BASE}/recompute/${encodeURIComponent(lender)}`,
    {},
  );
}

export function getServiceabilityApi(): Promise<ServiceabilityResponseDto> {
  return mfPortfolioGet<ServiceabilityResponseDto>(LAMF_SERVICEABILITY_BASE);
}
