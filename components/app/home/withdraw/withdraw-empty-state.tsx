import { Badge } from '@/components/ui-v2/badge';
import { Card } from '@/components/ui-v2/card';
import { PageHeading } from '@/components/ui-v2/page';
import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';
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
  hasInvestments?: boolean;
}

const EMPTY_STATE_COPY = {
  withInvestments: {
    highlightedText: 'Nothing available',
    trailingText: 'to withdraw yet.',
    description:
      'Money still getting invested becomes available once units are allotted and redeemable.',
  },
  withoutInvestments: {
    highlightedText: 'No investments',
    trailingText: 'yet.',
    description:
      'Once you start a daily SIP, money becomes withdrawable 2–3 working days after each instalment. No lock-in, no penalty for stopping.',
  },
};

export function WithdrawEmptyState({
  className,
  hasInvestments = false,
}: WithdrawEmptyStateProps) {
  const copy = hasInvestments
    ? EMPTY_STATE_COPY.withInvestments
    : EMPTY_STATE_COPY.withoutInvestments;
  return (
    <View className={cn('w-full gap-6', className)}>
      <ReadyToWithdrawCard amount={0} settlingAmount={null} />

      <View className="w-full gap-2">
        <PageHeading
          highlightedText={copy.highlightedText}
          trailingText={copy.trailingText}
        />
        <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
          {copy.description}
        </Text>
      </View>

      {hasInvestments ? null : (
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
              <View
                key={step.day}
                className="w-full flex-row items-center gap-2"
              >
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
      )}
    </View>
  );
}
