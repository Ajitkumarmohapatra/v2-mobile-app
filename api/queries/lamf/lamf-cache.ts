/**
 * The write seam for the LAMF entities.
 *
 * The loan is the entity almost everything here describes: an amount selection,
 * a verified bank account, saved additional data, an agreement and a mandate
 * are all steps of one record read through `loan-details`. Each mutation used
 * to invalidate that key on its own, which is correct but partial — the ones
 * whose response *is* the loan's new status published nothing, so the screen
 * that had just been told the answer went back and asked for it.
 *
 * A transaction is the other multi-key entity: `transactions/:id` and the
 * filtered lists it appears in. The status sync endpoint returns the row and
 * only its detail key learned.
 */
import { LAMF_QUERY_KEYS } from '@/api/queries/lamf/lamf-query-keys';
import type { KycStatusResponseDto } from '@/api/types/lamf/kyc.types';
import type { FetchStepResponseDto } from '@/api/types/lamf/portfolio-v1.types';
import { PortfolioFetchStatus } from '@/api/types/lamf/portfolio-v1.types';
import type { EligibilityResponseDto } from '@/api/types/lamf/portfolio.types';
import type {
  TransactionEntity,
  TransactionResponseDto,
} from '@/api/types/lamf/transaction.types';
import { TransactionStatus } from '@/api/types/lamf/transaction.types';
import {
  markStaleThenRecoverActive,
  mergeIntoArrayList,
  orderByEvery,
  orderByStatusRank,
  orderByTimestamp,
  publishRecord,
} from '@/lib/query';
import type { QueryClient } from '@tanstack/react-query';

const RECOVERY_CONTEXT = {
  api: 'lamf/query-refresh',
  flow: 'lamf',
  action: 'refresh_active_query',
};

// ── Loan ─────────────────────────────────────────────────────────────────────

/**
 * Every read the loan's own state feeds.
 *
 * For the mutations whose response is a receipt (`{ success }`) rather than the
 * loan: nothing to publish, only reads to re-ask, one at a time so a multi-step
 * screen does not spend its route budget in one tick.
 */
export function invalidateLoanState(
  queryClient: QueryClient,
  options?: { includeAdditionalData?: boolean },
): void {
  markStaleThenRecoverActive(
    queryClient,
    [
      LAMF_QUERY_KEYS.loanDetails,
      ...(options?.includeAdditionalData
        ? [LAMF_QUERY_KEYS.loanAdditionalData]
        : []),
    ],
    { context: RECOVERY_CONTEXT },
  );
}

/**
 * An agreement or mandate step changes the loan's status as well as its own
 * redirect URL, and the loan is what the flow screens branch on.
 */
export function invalidateLoanStep(
  queryClient: QueryClient,
  step: 'agreement' | 'mandate',
): void {
  markStaleThenRecoverActive(
    queryClient,
    [
      step === 'agreement'
        ? LAMF_QUERY_KEYS.loanAgreement
        : LAMF_QUERY_KEYS.loanMandate,
      LAMF_QUERY_KEYS.loanDetails,
    ],
    { context: RECOVERY_CONTEXT },
  );
}

// ── Transactions ─────────────────────────────────────────────────────────────

const TRANSACTION_RANKS: Record<string, number> = {
  [TransactionStatus.INITIATED]: 0,
  [TransactionStatus.IN_PROGRESS]: 1,
  [TransactionStatus.PROCESSING]: 1,
  [TransactionStatus.SUCCESS]: 2,
  [TransactionStatus.FAILED]: 2,
  [TransactionStatus.REVERSED]: 3,
};

/**
 * A transaction carries both an `updatedAt` and a status the server moves
 * forward, so both are checked: a write is refused if either says it is older.
 */
const transactionIsFresher = orderByEvery<TransactionEntity>(
  orderByTimestamp((transaction) => transaction.updatedAt),
  orderByStatusRank(
    (transaction) => TRANSACTION_RANKS[transaction.status] ?? null,
  ),
);

/**
 * Publish one transaction to its detail key and to every filtered list it
 * appears in.
 *
 * The lists are keyed by their filters, so there is no single list key to
 * patch — every cached variant is visited. A transaction that no cached list
 * carries is left alone rather than inserted, because whether it belongs in a
 * given filter is the server's judgement, not ours.
 */
export function applyLamfTransaction(
  queryClient: QueryClient,
  transaction: TransactionEntity,
): TransactionEntity {
  const id = transaction.id?.trim();
  if (!id) return transaction;

  const effective = publishRecord(
    queryClient,
    LAMF_QUERY_KEYS.transactionDetail(id),
    transaction,
    transactionIsFresher,
  );
  if (effective !== transaction) return effective;

  const lists = queryClient
    .getQueryCache()
    .findAll({ queryKey: LAMF_QUERY_KEYS.transactionLists() });
  for (const list of lists) {
    mergeIntoArrayList<TransactionResponseDto>(queryClient, list.queryKey, {
      id,
      identify: (row) => row.id,
      update: (row) => ({ ...row, status: transaction.status }),
      onMissing: 'ignore',
    });
  }

  return effective;
}

/** A new transaction is a row no cached list can be patched into. */
export function invalidateLamfTransactions(queryClient: QueryClient): void {
  markStaleThenRecoverActive(queryClient, [], {
    prefixKeys: [LAMF_QUERY_KEYS.transactionLists()],
    context: RECOVERY_CONTEXT,
  });
}

// ── KYC ──────────────────────────────────────────────────────────────────────

/** Publish the LAMF KYC status. */
export function applyLamfKycStatus(
  queryClient: QueryClient,
  status: KycStatusResponseDto,
): KycStatusResponseDto {
  return publishRecord(queryClient, LAMF_QUERY_KEYS.kycStatus, status);
}

/** The init and photo-verification steps return receipts, not a status. */
export function invalidateLamfKycStatus(queryClient: QueryClient): void {
  markStaleThenRecoverActive(queryClient, [LAMF_QUERY_KEYS.kycStatus], {
    context: { ...RECOVERY_CONTEXT, flow: 'lamf_kyc' },
  });
}

// ── Portfolio (v1 and v2) ────────────────────────────────────────────────────

/**
 * Publish one step of the v1 RTA fetch journey.
 *
 * The OTP screen reads the fetch state and the holdings screen reads the
 * portfolio; only a step that leaves `AWAITING_OTP` has changed the second.
 */
export function applyPortfolioV1FetchStep(
  queryClient: QueryClient,
  step: FetchStepResponseDto,
): FetchStepResponseDto {
  publishRecord(queryClient, LAMF_QUERY_KEYS.portfolioV1FetchState, step);
  if (step.status !== PortfolioFetchStatus.AWAITING_OTP) {
    markStaleThenRecoverActive(queryClient, [LAMF_QUERY_KEYS.portfolioV1], {
      context: RECOVERY_CONTEXT,
    });
  }
  return step;
}

/** Publish the v2 portfolio. A null body is the server saying "none yet". */
export function applyLamfPortfolio(
  queryClient: QueryClient,
  portfolio: EligibilityResponseDto | null,
): EligibilityResponseDto | null {
  return publishRecord(queryClient, LAMF_QUERY_KEYS.portfolio, portfolio);
}

/** A completed pledge or unpledge changes what the portfolio reports. */
export function invalidateLamfPortfolio(queryClient: QueryClient): void {
  markStaleThenRecoverActive(queryClient, [LAMF_QUERY_KEYS.portfolio], {
    context: RECOVERY_CONTEXT,
  });
}
