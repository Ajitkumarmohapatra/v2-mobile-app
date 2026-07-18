/** Static home FAQ copy (product content, not API data). */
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
