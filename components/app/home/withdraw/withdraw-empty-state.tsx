import { Text, View } from 'react-native';

import { Badge } from '@/components/ui-v2/badge';
import { Card } from '@/components/ui-v2/card';
import { PageHeading } from '@/components/ui-v2/page';
import { cn } from '@/lib/utils';

import { ReadyToWithdrawCard } from './ready-to-withdraw-card';

interface TimelineStep {
  day: string;
  detail: string;
  /** The instalment is withdrawable from this day on. */
  unlocked?: boolean;
}

/**
 * The daily-SIP settlement cycle, stated as the three days it actually takes.
 *
 * Copy only — the amount is the entry ticket for a daily SIP, not a value read
 * back from an order, because in this state the user has no order to read.
 */
const TIMELINE_STEPS: TimelineStep[] = [
  { day: 'Day 1', detail: '₹50 invested' },
  { day: 'Day 2', detail: "units allotted at that day's NAV" },
  { day: 'Day 3', detail: 'yours to withdraw', unlocked: true },
];

export interface WithdrawEmptyStateProps {
  className?: string;
}

/**
 * Withdraw screen with nothing to withdraw.
 *
 * Rendered whenever the redeemable balance is ₹0 — both for a user who has
 * never invested and for one whose instalments are all still settling. The
 * balance card is kept so the screen answers "how much can I take out?" with
 * the same surface it always does, rather than swapping in an unrelated
 * empty-state card.
 */
export function WithdrawEmptyState({ className }: WithdrawEmptyStateProps) {
  return (
    <View className={cn('w-full gap-6', className)}>
      <ReadyToWithdrawCard amount={0} settlingAmount={null} />

      <View className="w-full gap-2">
        <PageHeading highlightedText="No investments" trailingText="yet." />
        <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
          Once you start a daily SIP, money becomes withdrawable 2–3 working
          days after each instalment. No lock-in, no penalty for stopping.
        </Text>
      </View>

      <Card
        border
        bg="card"
        contentClassName="gap-4"
        padding="card"
        width="fill"
      >
        <Text className="font-mulish-extrabold text-mobile-eyebrow-text uppercase leading-[150%] text-text-secondary">
          How it would work
        </Text>

        <View className="w-full gap-3">
          {TIMELINE_STEPS.map((step) => (
            <View key={step.day} className="w-full flex-row items-center gap-2">
              <View
                className={cn(
                  'h-3 w-3 rounded-full',
                  step.unlocked
                    ? 'bg-brand-accent'
                    : 'border border-border-strong',
                )}
              />
              <Text className="min-w-0 flex-1 font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
                {step.day}{' '}
                <Text className="font-mulish text-text-secondary">
                  {step.detail}
                </Text>
              </Text>
              {step.unlocked ? <Badge size="xs">unlocked</Badge> : null}
            </View>
          ))}
        </View>
      </Card>
    </View>
  );
}
