import { Badge } from '@/components/ui-v2/badge';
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
  skipped: 'border border-border-subtle bg-bg-chip',
};

type TimelineVariant = 'default' | 'withdrawal';

const DEFAULT_CONNECTOR_STYLE = {
  left: (MARKER_SIZE - 1) / 2,
  top: MARKER_SIZE,
  bottom: -ROW_PADDING_Y,
};

function DefaultTimelineMarker({ kind }: { kind: TimelineMarkerKind }) {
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

function withdrawalMarkerCircleClass(
  kind: TimelineMarkerKind,
  isChecked: boolean,
): string {
  if (isChecked) return 'bg-brand-secondary';
  if (kind === 'failed') return 'bg-semantic-error';
  if (kind === 'active') return 'border-2 border-brand-secondary bg-bg-card';
  if (kind === 'skipped') return 'border-2 border-border bg-bg-chip';
  return 'border-2 border-border bg-bg-card';
}

function WithdrawalTimelineMarker({
  kind,
  completed,
}: {
  kind: TimelineMarkerKind;
  completed?: boolean;
}) {
  const isChecked =
    kind === 'done' || (kind === 'active' && completed === true);
  const isFailed = kind === 'failed';
  return (
    <View
      className={cn(
        'size-8 items-center justify-center rounded-full',
        kind === 'active' && 'bg-brand-secondary/10',
      )}
    >
      <View
        className={cn(
          'size-6 items-center justify-center rounded-full',
          withdrawalMarkerCircleClass(kind, isChecked),
        )}
      >
        {isChecked || isFailed ? (
          <NativeWindLucideIcon
            icon={isFailed ? X : Check}
            size={13}
            strokeWidth={3}
            className="text-neutrals-white"
          />
        ) : null}
      </View>
    </View>
  );
}

function TimelineConnector({ variant }: { variant: TimelineVariant }) {
  if (variant === 'withdrawal') {
    return <View className="absolute -bottom-3 left-4 top-8 w-0.5 bg-border" />;
  }
  return (
    <View
      className="absolute w-px bg-border-strong"
      style={DEFAULT_CONNECTOR_STYLE}
    />
  );
}

function TimelineRow({
  item,
  isLast,
  variant,
}: {
  item: TransactionTimelineItem;
  isLast: boolean;
  variant: TimelineVariant;
}) {
  const isWithdrawalVariant = variant === 'withdrawal';
  const isCurrentStep = isWithdrawalVariant && item.kind === 'active';
  const isMutedLabel = item.kind === 'pending' || item.kind === 'skipped';
  const accessibilityLabel = [
    item.label,
    isCurrentStep ? 'Current step' : null,
    item.detail,
    item.dateLabel,
  ]
    .filter(Boolean)
    .join('. ');

  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel}
      className={
        isWithdrawalVariant
          ? 'w-full flex-row gap-2 py-3'
          : 'w-full flex-row gap-3'
      }
      style={
        isWithdrawalVariant ? undefined : { paddingVertical: ROW_PADDING_Y }
      }
    >
      {isLast ? null : <TimelineConnector variant={variant} />}
      {isWithdrawalVariant ? (
        <WithdrawalTimelineMarker kind={item.kind} completed={item.completed} />
      ) : (
        <DefaultTimelineMarker kind={item.kind} />
      )}

      <View className="min-w-0 flex-1">
        <View className="flex-row flex-wrap items-center gap-2">
          <Text
            className={cn(
              'font-mulish-bold text-mobile-body-text leading-[150%]',
              isMutedLabel ? 'text-text-secondary' : 'text-text-primary',
            )}
          >
            <Numerals className="font-mulish-bold">{item.label}</Numerals>
          </Text>
          {isCurrentStep ? (
            <Badge
              variant="custom"
              size="xs"
              className="bg-brand-secondary px-2 py-0"
              textClassName="text-neutrals-white"
            >
              NOW
            </Badge>
          ) : null}
        </View>
        {item.detail ? (
          <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
            <Numerals>{item.detail}</Numerals>
          </Text>
        ) : null}
        {item.dateLabel ? (
          <Text className="font-mulish-bold text-mobile-secondary-text leading-[150%] text-text-primary">
            <Numerals className="font-mulish-bold">{item.dateLabel}</Numerals>
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export function TransactionTimeline({
  items,
  variant = 'default',
}: {
  items: TransactionTimelineItem[];
  variant?: TimelineVariant;
}) {
  return (
    <View className="w-full">
      {items.map((item, index) => (
        <TimelineRow
          key={item.key}
          item={item}
          isLast={index === items.length - 1}
          variant={variant}
        />
      ))}
    </View>
  );
}
