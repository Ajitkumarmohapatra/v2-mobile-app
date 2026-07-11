import type { HelpDrawerItem } from '@/components/ui/sheet/drawer-sheet';

/** FAQ copy for the SIP enter-amount help drawer (`4960:21772`). */
export const SIP_HELP_ITEMS: HelpDrawerItem[] = [
  {
    question: 'Can I pause or stop anytime?',
    answer:
      "Yes, there's Zero lock-in. Pause, stop, or withdraw whenever you want.",
  },
  {
    question: 'What if I miss a day?',
    answer: 'No penalty. Your SIP simply skips that day and resumes the next.',
  },
  {
    question: 'How are the returns calculated?',
    answer:
      'Projections use an illustrative 15% p.a* historical returns. Actual returns vary with the market and are never guaranteed.',
  },
  {
    question: 'How does borrowing against funds work?',
    answer:
      'Once your holdings reach ₹25K, you can borrow up to 70% of their value at 9.99% p.a.*, no credit check, and without selling your units.',
  },
  {
    question: 'Can I borrow against an old portfolio?',
    answer:
      'Yes, bring holdings you already own elsewhere and get a loan against them instantly. No need to switch apps.',
  },
  {
    question: 'Is my money safe?',
    answer:
      'You invest in SEBI-regulated mutual funds via an AMFI-registered, ISO 27001-certified platform. Your units stay in your name.',
  },
];
