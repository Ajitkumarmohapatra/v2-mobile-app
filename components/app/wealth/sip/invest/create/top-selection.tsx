import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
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
  // A fixed pale shadow reads as a glow on a dark canvas; the subtle border
  // colour is the shadow the current theme actually wants.
  const shadowColour = useThemeColors().border.subtle;

  return (
    <View
      className={cn(
        'h-12 w-full flex-row items-center justify-between overflow-hidden rounded-[48px] border border-border-input bg-bg-card p-1 shadow-sm',
        className,
      )}
      style={{
        shadowColor: shadowColour,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 1,
        shadowRadius: 8,
        elevation: 2,
      }}
    >
      {options.map((option) => {
        const selected = option.value === value;

        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            className={cn(
              'h-full min-w-0 flex-1 items-center justify-center rounded-[48px]',
              selected ? 'bg-brand-secondary' : 'bg-transparent',
            )}
            onPress={() => onValueChange(option.value)}
          >
            <Text
              className={textStyleClassName(mobileTextStyles.h3, {
                colorClass: selected
                  ? 'text-neutrals-white'
                  : 'text-text-primary',
              })}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
