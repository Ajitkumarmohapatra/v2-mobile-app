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

export const WITHDRAW_FAQ_ITEMS = [
  {
    id: 'borrow',
    question: 'How does borrowing against my funds work?',
    answer:
      'You can borrow against your invested funds without selling your SIP. Your investments continue to grow while you access instant cash.',
  },
  {
    id: 'withdraw',
    question: 'Will I lose growth if I withdraw my money?',
    answer:
      'Withdrawals reduce your invested amount, but you keep all growth earned up to that point. Partial withdrawals are supported.',
  },
  {
    id: 'both',
    question: 'Can I do both - grow & borrow?',
    answer:
      'Yes. You can keep investing via SIP while borrowing against your portfolio when you need liquidity.',
  },
] as const;

export type WithdrawFolio = {
  id: string;
  folioNumber: string;
  fundName: string;
  amount: string;
  returns: string;
};

export const WITHDRAW_FOLIOS: WithdrawFolio[] = [
  {
    id: 'folio-1',
    folioNumber: '23137709',
    fundName: 'SnapGrowth Fund Basket',
    amount: '₹17,000',
    returns: '₹350 (+2.33)',
  },
  {
    id: 'folio-2',
    folioNumber: '23137709',
    fundName: 'SnapGrowth Fund Basket',
    amount: '₹13,000',
    returns: '₹350 (+2.33)',
  },
  {
    id: 'folio-3',
    folioNumber: '23137709',
    fundName: 'SnapGrowth Fund Basket',
    amount: '₹10,000',
    returns: '₹350 (+2.33)',
  },
];

export const DEFAULT_SELECTED_FOLIO_IDS = ['folio-1', 'folio-2'];

export const WITHDRAW_TRACK_DETAILS = {
  fundsRemaining: '₹15,000',
  fund: 'InstaGrowth',
  status: 'Order in progress',
  bank: 'Axis Bank - 1234',
  transactionId: 'seg 861651g6851g',
  initiatedDate: '21 Jun 2025',
  initiatedTime: '5:30PM',
} as const;
