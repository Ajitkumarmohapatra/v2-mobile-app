import { FundLogo } from '@/components/app/wealth/sip/fund-logo';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { cn } from '@/lib/utils';
import { ChevronRight } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import type { HomeSipItem, HomeSipStatusTone } from './sip-basket-card';

const STATUS_TEXT: Record<HomeSipStatusTone, string> = {
  success: 'text-semantic-success',
  warning: 'text-semantic-warning',
  danger: 'text-semantic-error',
  muted: 'text-text-secondary',
  info: 'text-semantic-info',
};

export function SipActiveRow({
  item,
  className,
  onPress,
}: {
  item: HomeSipItem;
  className?: string;
  onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      className={cn(
        'w-full flex-row items-center gap-4 bg-transparent py-3',
        onPress && 'active:opacity-70',
        className,
      )}
      disabled={!onPress}
      onPress={onPress}
    >
      <View className="aspect-square h-fit rounded-full border border-text-highlighted-text p-1">
        <FundLogo fundName={item.name} size="md" />
      </View>

      <View className="min-w-0 flex-1 gap-0.5">
        <Text
          className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary"
          numberOfLines={1}
        >
          {item.displayName || item.name}
        </Text>
        <Text
          className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary"
          numberOfLines={2}
        >
          <Numerals>
            {[item.amount, item.cadence.toLowerCase(), item.dateNote]
              .filter(Boolean)
              .join(' · ')}
          </Numerals>
        </Text>
        {item.firstPayment ? (
          <Text className="font-mulish text-mobile-tertiary-text leading-150 text-text-secondary">
            All set! First payment on{' '}
            <Text className="font-mulish-bold text-text-primary">
              <Numerals className="font-mulish-bold">
                {item.firstPayment}
              </Numerals>
            </Text>
          </Text>
        ) : item.dateLine ? (
          <Text className="font-mulish text-mobile-tertiary-text leading-150 text-text-secondary">
            {item.dateLine}
          </Text>
        ) : null}
      </View>

      <View className="shrink-0 flex-row items-center gap-3">
        {item.value || item.status ? (
          <View className="max-w-32 items-end gap-1">
            {item.value ? (
              <Text className="font-mulish-bold text-mobile-body-text text-text-primary">
                <Numerals className="font-mulish-bold">{item.value}</Numerals>
              </Text>
            ) : null}
            {item.status ? (
              <Text
                className={cn(
                  'font-mulish-bold text-mobile-tertiary-text',
                  STATUS_TEXT[item.status.tone],
                )}
              >
                {item.status.label}
              </Text>
            ) : null}
          </View>
        ) : null}
        <NativeWindLucideIcon
          className="text-text-secondary"
          icon={ChevronRight}
          size={18}
        />
      </View>
    </Pressable>
  );
}

/** Hairline between two rows. Never above the first or below the last. */
export function SipRowDivider() {
  return <View className="h-px w-full bg-border-subtle" />;
}
