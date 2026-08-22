/**
 * Static product copy for the Withdraw-vs-Borrow comparison table.
 *
 * Fixed facts about the two products, not data — there is no endpoint behind
 * this and there should not be. The per-user figures the table also shows
 * come from the redeemable balance; see `BorrowComparisonTable`.
 */
export type ComparisonCell = {
  lines: string[];
  tone?: 'primary' | 'secondary' | 'error' | 'brand';
  emphasis?: 'semibold' | 'extrabold';
};

export type ComparisonRow = {
  id: string;
  feature: string;
  featureTone?: 'primary' | 'secondary';
  withdraw: ComparisonCell;
  borrow: ComparisonCell;
};

/**
 * The rows that state fixed facts about the two products.
 *
 * "You receive" is deliberately absent: both of its figures come from the
 * user's own redeemable balance, so the table builds that row itself. See
 * `BorrowComparisonTable`.
 */
export const WITHDRAW_COMPARISON_ROWS: ComparisonRow[] = [
  {
    id: 'goals',
    feature: 'Investment goals',
    withdraw: { lines: ['Breaks'], tone: 'error', emphasis: 'semibold' },
    borrow: {
      lines: ['Stays', 'intact'],
      tone: 'brand',
      emphasis: 'extrabold',
    },
  },
  {
    id: 'time',
    feature: 'Money within',
    featureTone: 'primary',
    withdraw: { lines: ['3 days'], tone: 'secondary', emphasis: 'semibold' },
    borrow: {
      lines: ['up to ', '₹10,990*'],
      tone: 'brand',
      emphasis: 'extrabold',
    },
  },
  {
    id: 'cost',
    feature: 'Cost',
    withdraw: {
      lines: ['Exit load ', 'may apply'],
      tone: 'secondary',
      emphasis: 'semibold',
    },
    borrow: { lines: ['9.99% p.a.*'], tone: 'brand', emphasis: 'extrabold' },
  },
  {
    id: 'tax',
    feature: 'Tax',
    withdraw: {
      lines: ['Capital ', 'gains tax'],
      tone: 'error',
      emphasis: 'semibold',
    },
    borrow: {
      lines: ['No tax', 'event'],
      tone: 'brand',
      emphasis: 'extrabold',
    },
  },
  {
    id: 'growth',
    feature: 'Future growth',
    withdraw: { lines: ['Stops'], tone: 'error', emphasis: 'semibold' },
    borrow: {
      lines: ['Keeps ', 'growing'],
      tone: 'brand',
      emphasis: 'extrabold',
    },
  },
];
