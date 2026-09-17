import type {
  PendingInvestment,
  PendingPayment,
} from '@/api/types/wealth/portfolio.types';
import { z } from 'zod';

const amount = z.number().finite().nonnegative();
const date = z
  .string()
  .refine(
    (value) =>
      /^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(value) &&
      Number.isFinite(Date.parse(value)),
  )
  .nullable();
const id = z.string().trim().min(1);
const failureCode = z.enum([
  'insufficient_funds',
  'mandate_cancelled',
  'other',
]);
const cancellation = z.object({
  source: z.enum(['user', 'bank', 'plan']),
  at: date,
  code: z.string().nullable(),
});
const orderState = z
  .enum([
    'stopped',
    'not_collecting',
    'starts',
    'needs_you',
    'under_review',
    'getting_invested',
    'invested',
    'active',
  ])
  .nullable();

/** One debit in transit, as the ledger build itemises it on the summary and the order. */
const pendingInvestment = z.object({
  purchaseId: id,
  investmentOrderId: id.nullable(),
  amount,
  debitedOn: date,
  fundId: z.string().nullable(),
  fundName: z.string().nullable(),
  isin: z.string().nullable(),
  orderKind: z.string(),
  frequency: z.string().nullable(),
  expectedAllotmentAt: date,
});
const refundPendingPayment = pendingInvestment.extend({
  failedOn: date,
  failureReason: z.string().nullable(),
});

const orderFields = z.object({
  startDate: date.optional().catch(undefined),
  nextInstallmentDate: date.optional().catch(undefined),
  pendingAmount: amount.optional().catch(undefined),
  allottedCount: amount.int().optional().catch(undefined),
  failedCount: amount.int().optional().catch(undefined),
  cancellation: cancellation.nullable().optional().catch(undefined),
  orderState: orderState.optional().catch(undefined),
  earliestExpectedAllotmentAt: date.optional().catch(undefined),
  // Ledger build (core-server 4a0e63a) spellings.
  pendingInvestmentAmount: amount.optional().catch(undefined),
  refundPendingAmount: amount.optional().catch(undefined),
  firstAllotmentAt: date.optional().catch(undefined),
});
const summaryFields = z.object({
  pendingPayments: z
    .array(
      z.object({
        transactionId: id,
        investmentOrderId: id.nullable(),
        orderKind: z.enum(['daily', 'monthly', 'lumpsum', 'sip']).nullable(),
        amount,
        debitedOn: date,
        expectedAllotmentAt: date,
        latestAllotmentAt: date,
        late: z.boolean(),
      }),
    )
    .optional()
    .catch(undefined),
  earliestExpectedAllotmentAt: date.optional().catch(undefined),
  failedInvestmentAmount: amount.optional().catch(undefined),
  failedPayments: z
    .array(
      z.object({
        transactionId: id,
        investmentOrderId: id.nullable(),
        amount,
        failedOn: date,
        code: failureCode,
        retryable: z.boolean(),
        reason: z.string().nullable().optional().catch(undefined),
      }),
    )
    .optional()
    .catch(undefined),
  withdrawalsInProgress: z
    .array(
      z.object({
        redemptionOrderId: id,
        transactionId: id.nullable(),
        amount,
        requestedOn: date,
        stage: z.enum(['requested', 'sold', 'credited']),
        expectedCreditOn: date,
      }),
    )
    .optional()
    .catch(undefined),
  // Ledger build (core-server 4a0e63a) spellings.
  pendingInvestments: z.array(pendingInvestment).optional().catch(undefined),
  refundPendingAmount: amount.optional().catch(undefined),
  refundPendingPayments: z
    .array(refundPendingPayment)
    .optional()
    .catch(undefined),
});

/**
 * The ledger's itemised debit in the shape the dashboard strips were written
 * against. The strip's cadence comes from the order's frequency when the
 * summary names it, and falls back to the row's kind.
 */
export function toPendingPayment(entry: PendingInvestment): PendingPayment {
  const frequency = entry.frequency?.trim().toLowerCase();
  const kind = entry.orderKind?.trim().toLowerCase();
  return {
    transactionId: entry.purchaseId,
    investmentOrderId: entry.investmentOrderId,
    orderKind:
      kind === 'lumpsum'
        ? 'lumpsum'
        : frequency === 'daily' || frequency === 'monthly'
          ? frequency
          : kind === 'sip'
            ? 'sip'
            : null,
    amount: entry.amount,
    debitedOn: entry.debitedOn,
    expectedAllotmentAt: entry.expectedAllotmentAt,
    // The lateness policy is not published yet — never claimed from here.
    latestAllotmentAt: null,
    late: false,
  };
}

type DashboardOrderFields = z.infer<typeof orderFields> & {
  valueIncludesPending?: boolean;
};

/**
 * The proposed contract's fields, plus the ledger build's own spellings
 * folded onto them: `pendingInvestmentAmount` is the order's `pendingAmount`,
 * `firstAllotmentAt` stands in for `earliestExpectedAllotmentAt` (it is the
 * expected date until the recorded one exists — the only case the dashboard
 * reads it for). A ledger build also already counts pending money inside
 * `investedAmount` / `currentValue`, which `valueIncludesPending` records so
 * the app does not add it twice.
 */
export function normalizeDashboardOrder(raw: unknown): DashboardOrderFields {
  const result = orderFields.safeParse(raw);
  if (!result.success) return {};
  const fields = result.data;
  const ledger = fields.pendingInvestmentAmount !== undefined;
  return {
    ...fields,
    pendingAmount: fields.pendingAmount ?? fields.pendingInvestmentAmount,
    earliestExpectedAllotmentAt:
      fields.earliestExpectedAllotmentAt ?? fields.firstAllotmentAt,
    ...(ledger ? { valueIncludesPending: true } : {}),
  };
}

type DashboardSummaryFields = z.infer<typeof summaryFields> & {
  investedIncludesPending?: boolean;
};

/**
 * Same folding for the summary: the ledger's `pendingInvestments` become the
 * strip's `pendingPayments`, and `investedIncludesPending` records that
 * `totalInvestedAmount` / `currentMarketValue` already carry pending money.
 */
export function normalizeDashboardSummary(
  raw: unknown,
): DashboardSummaryFields {
  const result = summaryFields.safeParse(raw);
  if (!result.success) return {};
  const fields = result.data;
  const ledger = fields.pendingInvestments !== undefined;
  return {
    ...fields,
    pendingPayments:
      fields.pendingPayments ??
      fields.pendingInvestments?.map(toPendingPayment),
    ...(ledger ? { investedIncludesPending: true } : {}),
  };
}

const detailsLedgerFields = z.object({
  cancellation: cancellation.nullable().optional().catch(undefined),
  firstAllotmentAt: date.optional().catch(undefined),
  pendingInvestmentAmount: amount.optional().catch(undefined),
  refundPendingAmount: amount.optional().catch(undefined),
  orderState: orderState.optional().catch(undefined),
  pendingInvestments: z.array(pendingInvestment).optional().catch(undefined),
  refundPendingPayments: z
    .array(refundPendingPayment)
    .optional()
    .catch(undefined),
});

/** The ledger build's additions to `GET /investment-order/:id`; `{}` on older builds. */
export function normalizeOrderDetailsLedgerFields(
  raw: unknown,
): z.infer<typeof detailsLedgerFields> {
  const result = detailsLedgerFields.safeParse(raw);
  return result.success ? result.data : {};
}
