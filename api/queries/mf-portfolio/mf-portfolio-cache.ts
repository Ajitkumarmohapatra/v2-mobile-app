/**
 * The write seam for every `/api/v1/portfolio` and `/api/v1/lamf/eligibility`
 * entity.
 *
 * Two journeys here produce records through endpoints that are not the ones
 * their readers watch:
 *
 * - **Fetch** — the RTA OTP steps end in a terminal `FetchStepResponseDto`, and
 *   the holdings that step produced are read from a different key by a
 *   different screen.
 * - **Pledge** — `verifyPledgeOtp` returns the very rows `pledgeStatus` polls
 *   for, and the pledged units change what the eligibility endpoints will say.
 *
 * Both used to be published as invalidations only, so the screen that had just
 * been handed the new rows threw them away and asked again.
 */
import { MF_PORTFOLIO_QUERY_KEYS } from '@/api/queries/mf-portfolio/mf-portfolio-query-keys';
import type {
  FetchStepResponseDto,
  GetPortfolioResponseDto,
  ListPledgesResponseDto,
  PledgeStatusResponseDto,
  VerifyPledgeResponseDto,
} from '@/api/types/mf-portfolio';
import { FetchStatus, MfPortfolioPledgeStatus } from '@/api/types/mf-portfolio';
import {
  markStaleThenRecoverActive,
  orderByStatusRank,
  publishRecord,
} from '@/lib/query';
import type { QueryClient, QueryKey } from '@tanstack/react-query';

const RECOVERY_CONTEXT = {
  api: 'mf-portfolio/query-refresh',
  flow: 'mf_portfolio',
  action: 'refresh_active_query',
};

/** Reads derived from the holdings a fetch or a pledge changed. */
function derivedKeys(): QueryKey[] {
  return [
    MF_PORTFOLIO_QUERY_KEYS.eligibilitySummary,
    MF_PORTFOLIO_QUERY_KEYS.serviceability,
  ];
}

/**
 * Eligibility is read once per lender, so the seam knows the family is stale
 * without knowing which members a screen happens to have asked for.
 */
const ELIGIBILITY_DETAIL_PREFIX = [MF_PORTFOLIO_QUERY_KEYS.eligibilityDetails];

function isTerminalFetchStatus(status: FetchStatus): boolean {
  return (
    status === FetchStatus.COMPLETED ||
    status === FetchStatus.PARTIAL ||
    status === FetchStatus.FAILED
  );
}

/** Publish the holdings list. */
export function applyMfHoldings(
  queryClient: QueryClient,
  holdings: GetPortfolioResponseDto,
): GetPortfolioResponseDto {
  return publishRecord(queryClient, MF_PORTFOLIO_QUERY_KEYS.holdings, holdings);
}

/**
 * Publish one step of the RTA fetch journey.
 *
 * A terminal step is the moment new holdings exist. Nothing else observes it —
 * the holdings screen is not mounted during the OTP journey.
 */
export function applyMfFetchStep(
  queryClient: QueryClient,
  step: FetchStepResponseDto,
): FetchStepResponseDto {
  publishRecord(queryClient, MF_PORTFOLIO_QUERY_KEYS.fetchState, step);
  if (isTerminalFetchStatus(step.status)) {
    markStaleThenRecoverActive(
      queryClient,
      [MF_PORTFOLIO_QUERY_KEYS.holdings, ...derivedKeys()],
      { prefixKeys: ELIGIBILITY_DETAIL_PREFIX, context: RECOVERY_CONTEXT },
    );
  }
  return step;
}

const PLEDGE_RANKS: Record<string, number> = {
  [MfPortfolioPledgeStatus.INITIATED]: 0,
  [MfPortfolioPledgeStatus.PLEDGE_REQUEST_SENT]: 1,
  [MfPortfolioPledgeStatus.OTP_PENDING]: 2,
  [MfPortfolioPledgeStatus.OTP_VERIFIED]: 3,
  [MfPortfolioPledgeStatus.ACK_BY_RTA]: 4,
  [MfPortfolioPledgeStatus.PLEDGED]: 5,
  [MfPortfolioPledgeStatus.PARTIALLY_UNPLEDGED]: 5,
  [MfPortfolioPledgeStatus.RELEASED]: 5,
  [MfPortfolioPledgeStatus.FAILED]: 5,
};

const pledgeStatusIsFresher = orderByStatusRank<PledgeStatusResponseDto>(
  (status) => PLEDGE_RANKS[status.overallStatus] ?? null,
);

/**
 * Publish the pledge status.
 *
 * `verifyPledgeOtp` returns exactly this shape, so its response is published
 * here rather than discarded in favour of a refetch of the same rows.
 */
export function applyPledgeStatus(
  queryClient: QueryClient,
  status: PledgeStatusResponseDto | VerifyPledgeResponseDto,
): PledgeStatusResponseDto {
  const previous = queryClient.getQueryData<PledgeStatusResponseDto>(
    MF_PORTFOLIO_QUERY_KEYS.pledgeStatus,
  );
  const effective = publishRecord(
    queryClient,
    MF_PORTFOLIO_QUERY_KEYS.pledgeStatus,
    status,
    pledgeStatusIsFresher,
  );
  if (effective !== status) return effective;

  // The pledge list carries the same rows under a different key. Only patched
  // when it already exists: writing one from a status response would claim the
  // server has these pledges and no others.
  const pledgeList = queryClient.getQueryData<ListPledgesResponseDto>(
    MF_PORTFOLIO_QUERY_KEYS.pledges,
  );
  if (pledgeList) {
    queryClient.setQueryData<ListPledgesResponseDto>(
      MF_PORTFOLIO_QUERY_KEYS.pledges,
      { ...pledgeList, pledges: status.pledges },
    );
  }

  // Pledged units are collateral: how much can be borrowed against them is a
  // different endpoint's answer, and it is now wrong.
  if (previous?.overallStatus !== status.overallStatus) {
    markStaleThenRecoverActive(queryClient, derivedKeys(), {
      prefixKeys: ELIGIBILITY_DETAIL_PREFIX,
      context: RECOVERY_CONTEXT,
    });
  }

  return effective;
}

/** Publish the pledge list. */
export function applyPledges(
  queryClient: QueryClient,
  pledges: ListPledgesResponseDto,
): ListPledgesResponseDto {
  return publishRecord(queryClient, MF_PORTFOLIO_QUERY_KEYS.pledges, pledges);
}

/**
 * Everything a recomputed eligibility invalidates.
 *
 * The recompute endpoint returns a receipt, not a verdict, so there is nothing
 * to publish — only the reads it has just made stale.
 */
export function invalidateMfEligibility(queryClient: QueryClient): void {
  markStaleThenRecoverActive(
    queryClient,
    [MF_PORTFOLIO_QUERY_KEYS.holdings, ...derivedKeys()],
    { prefixKeys: ELIGIBILITY_DETAIL_PREFIX, context: RECOVERY_CONTEXT },
  );
}
