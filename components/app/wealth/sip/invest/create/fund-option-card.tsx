import { Pressable, Text, View } from 'react-native';

import { Numerals } from '@/components/ui-v2/numerals';
import { haptics } from '@/lib/feedback';
import { cn } from '@/lib/utils';

export interface FundOptionCardProps {
  title: string;
  subtitle: string;
  planType: string;
  minimum: number;
  supported: boolean;
  selected: boolean;
  /**
   * Category · risk · return, straight from the fund's fact sheet.
   *
   * Empty for a fund that publishes none — the card then shows what it always
   * showed rather than a gap or a guess.
   */
  facts?: string[];
  onSelect: () => void;
  onDetails: () => void;
}

/** Accessible fund selector: list fields plus the fund's own published facts. */
export function FundOptionCard({
  title,
  subtitle,
  planType,
  minimum,
  supported,
  selected,
  facts = [],
  onSelect,
  onDetails,
}: FundOptionCardProps) {
  return (
    <View
      className={cn(
        'w-full gap-2 rounded-small-card border bg-bg-card p-3',
        selected ? 'border-brand-secondary' : 'border-border-default',
        !supported && 'opacity-60',
      )}
    >
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ selected, disabled: !supported }}
        className="w-full flex-row items-start gap-3"
        disabled={!supported}
        onPress={() => {
          if (selected) return;
          haptics.selection();
          onSelect();
        }}
      >
        <View
          className={cn(
            'mt-1 size-5 items-center justify-center rounded-full border',
            selected ? 'border-brand-secondary' : 'border-border-default',
          )}
        >
          {selected ? (
            <View className="size-3 rounded-full bg-brand-secondary" />
          ) : null}
        </View>

        <View className="min-w-0 flex-1 gap-1">
          <Text
            className="font-mulish text-mobile-body-text leading-[150%] text-text-primary"
            style={{ fontWeight: '700' }}
          >
            {title}
          </Text>
          <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
            {subtitle}
          </Text>
          <Text
            className={cn(
              'font-mulish text-mobile-tertiary-text leading-[150%]',
              supported ? 'text-text-secondary' : 'text-semantic-error',
            )}
          >
            {supported ? (
              <Numerals>{`${planType} · Minimum ₹${minimum.toLocaleString('en-IN')}`}</Numerals>
            ) : (
              'Not available for this frequency'
            )}
          </Text>
          {facts.length ? (
            <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
              <Numerals>{facts.join(' · ')}</Numerals>
            </Text>
          ) : null}
        </View>
      </Pressable>

      <Pressable
        accessibilityRole="link"
        className="self-end px-2 py-1"
        onPress={onDetails}
      >
        <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-link underline">
          View details
        </Text>
      </Pressable>
    </View>
  );
}
