import { CollapsibleCard } from '@/components/app/wealth/sip/invest/confirm/collapsible-card';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import type { InvestmentTimelineMilestone } from '@/lib/wealth/sip-success-timeline';
import { CalendarDays, Check, ShieldCheck } from 'lucide-react-native';
import { Text, View } from 'react-native';

/** Dot column width — the connector centres on it. */
const MARKER_SIZE = 24;

function TimelineMarker({ done }: { done: boolean }) {
  return (
    <View
      className={
        done
          ? 'items-center justify-center rounded-pill bg-brand-decorative'
          : 'items-center justify-center rounded-pill border-[1.5px] border-border-strong bg-bg-card'
      }
      style={{ height: MARKER_SIZE, width: MARKER_SIZE }}
    >
      {done ? (
        <NativeWindLucideIcon
          className="text-neutrals-white"
          icon={Check}
          size={14}
          strokeWidth={3}
        />
      ) : null}
    </View>
  );
}

/** The step the user is waiting on, named in words as well as in colour. */
function NextBadge({ label }: { label: string }) {
  return (
    <View className="shrink-0 rounded-md bg-brand-decorative px-1.5 py-0.5">
      <Text className="font-mulish-bold text-mobile-chip-text leading-[120%] text-neutrals-white">
        {label}
      </Text>
    </View>
  );
}

function TimelineRow({
  milestone,
  last,
}: {
  milestone: InvestmentTimelineMilestone;
  last: boolean;
}) {
  const done = milestone.state === 'done';

  return (
    <View
      accessible
      accessibilityLabel={`${milestone.title}. ${milestone.description}. ${
        done ? 'Completed' : milestone.badge ? 'Next' : 'Upcoming'
      }`}
      className="w-full flex-row gap-3"
    >
      <View style={{ width: MARKER_SIZE }} className="items-center">
        <TimelineMarker done={done} />
        {last ? null : (
          <View
            className={`min-h-6 w-px flex-1 ${done ? 'bg-brand-decorative' : 'bg-border-strong'}`}
          />
        )}
      </View>

      <View className={`min-w-0 flex-1 ${last ? '' : 'pb-5'}`}>
        <View className="w-full flex-row flex-wrap items-center gap-2">
          <Text className="min-w-0 shrink font-mulish-medium text-mobile-body-text leading-[150%] text-text-primary">
            <Numerals>{milestone.title}</Numerals>
          </Text>
          {milestone.badge ? <NextBadge label={milestone.badge} /> : null}
        </View>
        <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
          <Numerals>{milestone.description}</Numerals>
        </Text>
      </View>
    </View>
  );
}

export interface OrderTimelineCardProps {
  milestones: InvestmentTimelineMilestone[];
  /**
   * The one action left to the user — keeping the first debit funded.
   *
   * Omitted when there is no debit ahead of the order. A one-time purchase has
   * already been paid for, so asking the user to keep the amount available
   * names money that has left their account.
   */
  reminder?: string;
  title?: string;
}

/**
 * What happens next to the order that just went live: the mandate the bank has
 * approved, the first debit, and when the units land — followed by the balance
 * reminder that is the only thing the user still has to do, on the orders that
 * still have one.
 *
 * The reminder sits inside the collapsible body with the steps it refers to: a
 * warning left stranded under a folded card would name a date the user can no
 * longer see.
 */
export function OrderTimelineCard({
  milestones,
  reminder,
  title = 'Where your money is',
}: OrderTimelineCardProps) {
  return (
    <CollapsibleCard
      className="border border-brand-decorative"
      icon={CalendarDays}
      title={title}
    >
      <View className="w-full">
        {milestones.map((milestone, index) => (
          <TimelineRow
            key={milestone.key}
            last={index === milestones.length - 1}
            milestone={milestone}
          />
        ))}
      </View>

      {reminder ? (
        <View className="w-full flex-row items-center gap-3 rounded-lg border border-semantic-warning bg-semantic-warn-bg p-2">
          <NativeWindLucideIcon
            className="text-semantic-warning"
            icon={ShieldCheck}
            size={16}
            strokeWidth={1.6}
          />
          <Text className="min-w-0 flex-1 font-mulish text-mobile-secondary-text leading-[150%] text-semantic-warning">
            <Numerals>{reminder}</Numerals>
          </Text>
        </View>
      ) : null}
    </CollapsibleCard>
  );
}
