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
const orderFields = z.object({
  startDate: date.optional().catch(undefined),
  nextInstallmentDate: date.optional().catch(undefined),
  pendingAmount: amount.optional().catch(undefined),
  allottedCount: amount.int().optional().catch(undefined),
  failedCount: amount.int().optional().catch(undefined),
  cancellation: cancellation.nullable().optional().catch(undefined),
  orderState: z
    .enum([
      'stopped',
      'not_collecting',
      'starts',
      'needs_you',
      'getting_invested',
      'invested',
      'active',
    ])
    .nullable()
    .optional()
    .catch(undefined),
  earliestExpectedAllotmentAt: date.optional().catch(undefined),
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
});
export function normalizeDashboardOrder(
  raw: unknown,
): z.infer<typeof orderFields> {
  const result = orderFields.safeParse(raw);
  return result.success ? result.data : {};
}
export function normalizeDashboardSummary(
  raw: unknown,
): z.infer<typeof summaryFields> {
  const result = summaryFields.safeParse(raw);
  return result.success ? result.data : {};
}
