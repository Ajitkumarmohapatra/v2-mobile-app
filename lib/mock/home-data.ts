export type HomeSipItem = {
  id: string;
  name: string;
  amount: string;
  cadence: string;
  value?: string;
  returns?: string;
  status?: 'mandate-pending';
};

export const HOME_FAQ_ITEMS = [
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

export const PENDING_SIP: HomeSipItem = {
  id: 'pending-1',
  name: 'BlinkGrowth Fund Basket',
  amount: '₹100',
  cadence: 'Daily',
  status: 'mandate-pending',
};

export const ACTIVE_SIPS: HomeSipItem[] = [
  {
    id: 'sip-1',
    name: 'InstaGrowth Fund Basket',
    amount: '₹500',
    cadence: 'Daily',
    value: '₹15,000',
    returns: '₹350 (+2.33)',
  },
  {
    id: 'sip-2',
    name: 'SnapGrowth Fund Basket',
    amount: '₹150',
    cadence: 'Daily',
    value: '₹10,000',
    returns: '₹210 (+2.10)',
  },
  {
    id: 'sip-3',
    name: 'GrowthX Fund Basket',
    amount: '₹200',
    cadence: 'Daily',
    value: '₹1,000',
    returns: '₹20 (+2.00)',
  },
];

export const ALLOCATION_ITEMS = [
  { label: 'Stocks', percent: 36, color: '#4F8EF7' },
  { label: 'FD', percent: 29, color: '#9B6BFF' },
  { label: 'Gold', percent: 25, color: '#E9B824' },
  { label: 'Others', percent: 10, color: '#4D4D4D' },
] as const;
