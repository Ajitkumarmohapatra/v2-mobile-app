import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import type { SipTimelineMilestone } from '@/lib/wealth/sip-success-timeline';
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

function TimelineRow({
  milestone,
  last,
}: {
  milestone: SipTimelineMilestone;
  last: boolean;
}) {
  const done = milestone.state === 'done';

  return (
    <View
      accessible
      accessibilityLabel={`${milestone.title}. ${milestone.description}. ${
        done ? 'Completed' : 'Upcoming'
      }`}
      className="w-full flex-row gap-3"
    >
      <View style={{ width: MARKER_SIZE }} className="items-center">
        <TimelineMarker done={done} />
        {/* The connector carries the state of the step it leaves, so a
            completed step's line reads as progress already made. */}
        {last ? null : (
          <View
            className={`min-h-6 w-px flex-1 ${done ? 'bg-brand-decorative' : 'bg-border-strong'}`}
          />
        )}
      </View>

      <View className={`min-w-0 flex-1 ${last ? '' : 'pb-5'}`}>
        <Text className="font-mulish-medium text-mobile-body-text leading-[150%] text-text-primary">
          <Numerals>{milestone.title}</Numerals>
        </Text>
        <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
          <Numerals>{milestone.description}</Numerals>
        </Text>
      </View>
    </View>
  );
}

export interface OrderTimelineCardProps {
  milestones: SipTimelineMilestone[];
  /** The one action left to the user — keeping the first debit funded. */
  reminder: string;
  title?: string;
}

/**
 * What happens next to the order that just went live: activation, the first
 * debit, and when the units land — followed by the balance reminder that is
 * the only thing the user still has to do.
 */
export function OrderTimelineCard({
  milestones,
  reminder,
  title = 'Order timeline',
}: OrderTimelineCardProps) {
  return (
    <View className="w-full gap-4 rounded-small-card border border-brand-decorative bg-bg-card p-4">
      <View className="w-full flex-row items-center gap-3">
        <View className="size-10 items-center justify-center rounded-[10px] bg-bg-icon-bg">
          <NativeWindLucideIcon
            className="text-brand-icons"
            icon={CalendarDays}
            size={20}
          />
        </View>
        <Text className="min-w-0 flex-1 font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
          {title}
        </Text>
      </View>

      <View className="h-px w-full bg-border-subtle" />

      <View className="w-full">
        {milestones.map((milestone, index) => (
          <TimelineRow
            key={milestone.key}
            last={index === milestones.length - 1}
            milestone={milestone}
          />
        ))}
      </View>

      <View className="w-full flex-row items-start gap-2 rounded-small-card border border-semantic-warning bg-semantic-warn-bg p-3">
        <NativeWindLucideIcon
          className="text-semantic-warning"
          icon={ShieldCheck}
          size={18}
          strokeWidth={1.9}
        />
        <Text className="min-w-0 flex-1 font-mulish-bold text-mobile-body-text leading-[150%] text-semantic-warning">
          <Numerals>{reminder}</Numerals>
        </Text>
      </View>
    </View>
  );
}
