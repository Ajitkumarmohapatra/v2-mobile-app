import type { FaqItem } from '@/lib/faq/faq-page';

/**
 * FAQ copy for the history list and a single transaction's details.
 *
 * These two screens used to share the dashboard's borrow-and-withdraw answers,
 * which had nothing to do with the question a user actually arrives with here —
 * why a row says what it says. The statuses named below are the ones
 * `TRANSACTION_STATUS_LABELS` renders, and the fields are the rows
 * `useTransactionDetail` builds, so they stay true as long as those do.
 */
export const HISTORY_FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: 'What do the statuses on my transactions mean?',
    answer:
      'Processing means the order has gone to the fund house and has not come back yet. Confirmed means your payment reached them. Invested and Completed mean units have been bought and are yours. Failed means the order did not go through and nothing was debited. Cancelled means it was stopped before it was placed, and Reversed means money that had moved has been returned.',
  },
  {
    question: 'Why is my order still Processing?',
    answer:
      'Mutual fund orders are placed at the fund house’s next cut-off, so a day or so between paying and seeing units is normal. Nothing is needed from you while it waits, and no second payment is collected — please do not start another order for the same fund, as that would place two.',
  },
  {
    question: "Money left my account but I can't see any units yet.",
    answer:
      'That gap is expected. The debit date and the unit allocation date are two different things: your money is collected first, then units are bought at that day’s fund price (NAV) shortly after. This screen updates on its own once the fund house confirms the allotment.',
  },
  {
    question: 'What are the folio number, NAV and units on a transaction?',
    answer:
      'The folio number is your account number with the fund house. NAV is the fund’s price per unit on the day your money was invested, and units are how much of the fund that bought you. Your holding’s value is simply your units multiplied by the fund’s NAV today, which is why it moves daily.',
  },
  {
    question: 'A transaction shows Failed — was I charged?',
    answer:
      'No. A failed transaction means nothing was successfully debited for it. If a ₹1 authorisation was taken while setting up AutoPay, that is refunded automatically. If money did leave your account and the order still shows failed, contact us with the transaction ID on this screen.',
  },
];
