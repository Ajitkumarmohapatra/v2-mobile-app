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
  startDate: date.optional(),
  nextInstallmentDate: date.optional(),
  pendingAmount: amount.optional(),
  allottedCount: amount.int().optional(),
  failedCount: amount.int().optional(),
  cancellation: cancellation.nullable().optional(),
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
    .optional(),
  earliestExpectedAllotmentAt: date.optional(),
});
const summaryFields = z.object({
  pendingPayments: z
    .array(
      z.object({
        transactionId: id,
        investmentOrderId: id.nullable(),
        orderKind: z.enum(['daily', 'monthly', 'lumpsum']).nullable(),
        amount,
        debitedOn: date,
        expectedAllotmentAt: date,
        latestAllotmentAt: date,
        late: z.boolean(),
      }),
    )
    .optional(),
  earliestExpectedAllotmentAt: date.optional(),
  failedInvestmentAmount: amount.optional(),
  failedPayments: z
    .array(
      z.object({
        transactionId: id,
        investmentOrderId: id.nullable(),
        amount,
        failedOn: date,
        code: failureCode,
        retryable: z.boolean(),
      }),
    )
    .optional(),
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
    .optional(),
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
