import { ActivityInvestmentValueRow } from '@/components/app/home/activity-investment-value-row';
import { FundLogo } from '@/components/app/wealth/sip/fund-logo';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import {
  ACTIVITY_STATUS_LABEL,
  type ActivityReturnsLine,
  type ActivitySipItem,
  type ActivityStatusKey,
} from '@/lib/home/activity-model';
import { cn } from '@/lib/utils';
import { ChartNoAxesCombined, ChevronRight } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

function ColumnLabel({ children }: { children: string }) {
  return (
    <Text className="font-mulish text-mobile-tertiary-text uppercase leading-[150%] text-text-secondary">
      {children}
    </Text>
  );
}

const STATUS_PILL: Record<ActivityStatusKey, { box: string; text: string }> = {
  active: {
    box: 'border-semantic-success bg-semantic-succ-bg',
    text: 'text-semantic-success',
  },
  cancelled: {
    box: 'border-semantic-error bg-semantic-error-bg',
    text: 'text-semantic-error',
  },
  failed: {
    box: 'border-semantic-error bg-semantic-error-bg',
    text: 'text-semantic-error',
  },
};

/**
 * The status word on the card.
 *
 * On every card, not only the stopped ones: this list mixes statuses under one
 * cadence, so an unmarked card would read as "the normal one" — and which
 * status is normal depends on the section filter, not on the SIP.
 */
function StatusPill({ statusKey }: { statusKey: ActivityStatusKey }) {
  const style = STATUS_PILL[statusKey];
  return (
    <View className={cn('rounded-pill border px-2 py-0.5', style.box)}>
      <Text
        className={cn('text-mobile-chip-text leading-[120%]', style.text)}
        numberOfLines={1}
      >
        {ACTIVITY_STATUS_LABEL[statusKey]}
      </Text>
    </View>
  );
}

function ReturnsStrip({ line }: { line: ActivityReturnsLine }) {
  return (
    <View className="w-full flex-row items-center gap-1.5">
      <NativeWindLucideIcon
        className="text-text-highlighted-text"
        icon={ChartNoAxesCombined}
        size={12}
      />
      <Text
        className="min-w-0 flex-1 font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary"
        numberOfLines={1}
      >
        <Numerals>
          {`${line.rateText} · ${line.comparisonText}${
            line.indicative ? ' · indicative' : ''
          }`}
        </Numerals>
      </Text>
    </View>
  );
}

/**
 * One SIP, as the Activity screen lists it.
 *
 * Distinct from `SipBasketCard`, which compresses a SIP to a single line for
 * the Invest dashboard. This one is the money view: what went in, what it is
 * worth now, and how that rate compares to leaving it in an FD.
 */
export function ActivitySipCard({
  item,
  returns,
  onPress,
}: {
  item: ActivitySipItem;
  returns: ActivityReturnsLine | null;
  onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      className="w-full gap-3  rounded-xl border-[0.5px] border-border-subtle bg-bg-card p-3"
      disabled={!onPress}
      onPress={onPress}
    >
      <View className="w-full flex-row items-center gap-3">
        <View className="aspect-square h-fit rounded-full border border-text-highlighted-text p-1">
          <FundLogo fundName={item.name} size="md" />
        </View>
        <View className="min-w-0 flex-1 gap-0">
          <Text
            className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary"
            numberOfLines={2}
          >
            {item.displayName || item.name}
          </Text>
          {item.cadenceLabel ? (
            <ColumnLabel>{item.cadenceLabel}</ColumnLabel>
          ) : null}
        </View>
        {item.growStatusLabel ? (
          <Text className="font-mulish-bold text-mobile-tertiary-text text-text-secondary">
            {item.growStatusLabel}
          </Text>
        ) : item.statusKey ? (
          <StatusPill statusKey={item.statusKey} />
        ) : null}
        {onPress ? (
          <NativeWindLucideIcon
            className="text-text-secondary"
            icon={ChevronRight}
            size={18}
          />
        ) : null}
      </View>

      <ActivityInvestmentValueRow
        currentValue={item.currentValue}
        gainPercentage={item.gainPercentage}
        investedValue={item.investedValue}
      />

      {item.dateLine ? (
        <Text className="font-mulish text-mobile-tertiary-text text-text-secondary">
          {item.dateLine}
        </Text>
      ) : null}
      {returns ? <ReturnsStrip line={returns} /> : null}

      <View className="h-px w-full bg-border-subtle" />

      <View className="w-full flex-row items-center justify-between gap-2">
        <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
          <Numerals>{item.instalmentText}</Numerals>
        </Text>
        {item.goal ? (
          <View className="rounded-pill bg-bg-chip px-2 py-0.5">
            <Text
              className="text-mobile-chip-text leading-[120%] text-text-primary"
              numberOfLines={1}
            >
              {item.goal}
            </Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}
