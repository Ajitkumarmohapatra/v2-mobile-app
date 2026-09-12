import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { cn } from '@/lib/utils';
import type {
  TimelineMarkerKind,
  TransactionTimelineItem,
} from '@/lib/wealth/transaction-timeline';
import { Check, X } from 'lucide-react-native';
import { Text, View } from 'react-native';

const MARKER_SIZE = 24;
const ACTIVE_DOT_SIZE = 22;
const ROW_PADDING_Y = 12;

const MARKER_CLASS: Record<TimelineMarkerKind, string> = {
  done: 'bg-semantic-success',
  active: 'bg-semantic-success',
  failed: 'bg-semantic-error',
  pending: 'border border-border-strong bg-bg-card',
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
      {kind === 'active' ? (
        <View
          className="rounded-full bg-bg-card"
          style={{ height: ACTIVE_DOT_SIZE, width: ACTIVE_DOT_SIZE }}
        />
      ) : null}
      {kind === 'done' || kind === 'failed' ? (
        <NativeWindLucideIcon
          className="text-text-on-accent"
          icon={kind === 'failed' ? X : Check}
          size={13}
          strokeWidth={3}
        />
      ) : null}
    </View>
  );
}

function TimelineRow({
  item,
  last,
}: {
  item: TransactionTimelineItem;
  last: boolean;
}) {
  return (
    <View
      accessible
      accessibilityLabel={[item.label, item.detail].filter(Boolean).join('. ')}
      className="w-full flex-row gap-3"
      style={{ paddingVertical: ROW_PADDING_Y }}
    >
      {last ? null : (
        <View
          className="absolute w-px bg-border-strong"
          style={{
            left: (MARKER_SIZE - 1) / 2,
            top: MARKER_SIZE,
            bottom: -ROW_PADDING_Y,
          }}
        />
      )}
      <TimelineMarker kind={item.kind} />

      <View className="min-w-0 flex-1">
        <Text
          className={cn(
            'font-mulish-bold text-mobile-body-text leading-[150%]',
            item.kind === 'pending'
              ? 'text-text-secondary'
              : 'text-text-primary',
          )}
        >
          <Numerals className="font-mulish-bold">{item.label}</Numerals>
        </Text>
        {item.detail ? (
          <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
            <Numerals>{item.detail}</Numerals>
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export function TransactionTimeline({
  items,
}: {
  items: TransactionTimelineItem[];
}) {
  return (
    <View className="w-full">
      {items.map((item, index) => (
        <TimelineRow
          key={item.key}
          item={item}
          last={index === items.length - 1}
        />
      ))}
    </View>
  );
}
