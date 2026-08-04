import { haptics } from '@/lib/feedback';
import { cn } from '@/lib/utils';
import { Pressable, Text, View } from 'react-native';

export type FundDetailsTab = 'overview' | 'holdings' | 'details';

export interface FundDetailsTabsProps {
  value: FundDetailsTab;
  onValueChange: (value: FundDetailsTab) => void;
  className?: string;
}

const TABS: { value: FundDetailsTab; label: string }[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'holdings', label: 'Holdings' },
  { value: 'details', label: 'Details' },
];

/** BM Design `Top selection` — Overview / Holdings / Details (`4960:22275`). */
export function FundDetailsTabs({
  value,
  onValueChange,
  className,
}: FundDetailsTabsProps) {
  return (
    <View
      className={cn(
        'w-full flex-row items-end border-b border-border-strong',
        className,
      )}
    >
      {TABS.map((tab) => {
        const selected = tab.value === value;

        return (
          <Pressable
            key={tab.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            className="min-w-0 flex-1 items-center pt-1"
            onPress={() => {
              if (selected) return;
              haptics.selection();
              onValueChange(tab.value);
            }}
          >
            <Text
              className={cn(
                'w-full text-center text-mobile-heading-3 leading-[150%]',
                selected
                  ? 'font-mulish-bold text-text-primary'
                  : 'font-mulish text-text-secondary',
              )}
            >
              {tab.label}
            </Text>
            {selected ? (
              <>
                <View className="h-2 w-full" />
                <View className="-mb-px h-[2px] w-full rounded-t-[4px] bg-brand-decorative" />
              </>
            ) : (
              <View className="h-[10px] w-full" />
            )}
          </Pressable>
        );
      })}
    </View>
  );
}
