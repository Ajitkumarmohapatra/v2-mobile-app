import type { TransactionTimelineStep } from '@/api/types/wealth';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { cn } from '@/lib/utils';
import {
  formatTimelineStamp,
  timelineMarkerKind,
  type TimelineMarkerKind,
} from '@/lib/wealth/transaction-display';
import { Check, X } from 'lucide-react-native';
import { Fragment } from 'react';
import { Text, View } from 'react-native';

/** Marker column width — the connector centres on it. */
const MARKER_SIZE = 22;

const MARKER_CLASS: Record<TimelineMarkerKind, string> = {
  done: 'bg-semantic-success',
  failed: 'bg-semantic-error',
  pending: 'border-[1.5px] border-border-strong bg-bg-card',
};

/**
 * The line *below* a step carries that step's own state, so a completed step
 * draws a completed connector and everything after a failure reads as never
 * having happened.
 */
const CONNECTOR_CLASS: Record<TimelineMarkerKind, string> = {
  done: 'bg-semantic-success',
  failed: 'bg-semantic-error',
  pending: 'bg-border-strong',
};

function TimelineMarker({ kind }: { kind: TimelineMarkerKind }) {
  return (
    <View
      className={cn(
        'items-center justify-center rounded-full',
        MARKER_CLASS[kind],
      )}
      style={{ height: MARKER_SIZE, width: MARKER_SIZE }}
    >
      {kind === 'pending' ? null : (
        <NativeWindLucideIcon
          className="text-neutrals-white"
          icon={kind === 'failed' ? X : Check}
          size={13}
          strokeWidth={3}
        />
      )}
    </View>
  );
}

function TimelineRow({
  step,
  last,
}: {
  step: TransactionTimelineStep;
  last: boolean;
}) {
  const kind = timelineMarkerKind(step.state);
  const stamp = formatTimelineStamp(step.at);
  // `at` is the fact; `subtitle` is what core-server says while there is no
  // fact yet. Never both, and never a placeholder standing in for either.
  const detail = stamp ?? step.subtitle?.trim() ?? null;

  return (
    <View
      accessible
      accessibilityLabel={[step.label, detail].filter(Boolean).join('. ')}
      className="w-full flex-row gap-3"
    >
      <View className="items-center" style={{ width: MARKER_SIZE }}>
        <TimelineMarker kind={kind} />
        {last ? null : (
          <View className={cn('min-h-5 w-px flex-1', CONNECTOR_CLASS[kind])} />
        )}
      </View>

      <View className={cn('min-w-0 flex-1', last ? '' : 'pb-4')}>
        <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
          {step.label}
        </Text>
        {detail ? (
          <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
            <Numerals>{detail}</Numerals>
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/**
 * The order-status timeline, exactly as core-server published it.
 *
 * Steps are neither added, reordered nor relabelled here: an investment and a
 * withdrawal have different steps, and both arrive already sequenced with the
 * state of each.
 */
export function TransactionTimeline({
  steps,
}: {
  steps: TransactionTimelineStep[];
}) {
  return (
    <View className="w-full">
      {steps.map((step, index) => (
        <Fragment key={`${step.key}-${index}`}>
          <TimelineRow last={index === steps.length - 1} step={step} />
        </Fragment>
      ))}
    </View>
  );
}
