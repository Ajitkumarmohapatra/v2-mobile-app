import { haptics } from '@/lib/feedback';
import { cn } from '@/lib/utils';
import { Pressable, Text, View } from 'react-native';

export interface TopSelectionOption<T extends string> {
  value: T;
  label: string;
}

export interface TopSelectionProps<T extends string> {
  options: TopSelectionOption<T>[];
  value: T;
  onValueChange: (value: T) => void;
  className?: string;
}

/** BM Design `Top selection` — pill segmented control (Daily / Monthly / One time). */
export function TopSelection<T extends string>({
  options,
  value,
  onValueChange,
  className,
}: TopSelectionProps<T>) {
  return (
    <View
      className={cn(
        'h-full max-h-12 w-full flex-1 flex-row items-center justify-between overflow-hidden rounded-[48px] border border-border-input bg-bg-card p-1 shadow-sm',
        className,
      )}
    >
      {options.map((option) => {
        const selected = option.value === value;

        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            className={cn(
              'h-full min-h-10 min-w-0 flex-1 items-center justify-center rounded-[48px]',
              selected ? 'bg-brand-secondary' : 'bg-transparent',
            )}
            onPress={() => {
              if (selected) return;
              haptics.selection();
              onValueChange(option.value);
            }}
          >
            <Text
              className={cn(
                'font-mulish-bold text-mobile-heading-3 leading-[150%]',
                selected ? 'text-neutrals-white' : 'text-text-primary',
              )}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
