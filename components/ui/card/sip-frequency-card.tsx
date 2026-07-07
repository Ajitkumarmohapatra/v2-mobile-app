import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Checkbox } from '@/components/ui/input/checkbox';

export interface SipFrequencyCardProps {
  title: string;
  description: string;
  selected?: boolean;
  expanded?: boolean;
  onPress?: () => void;
  onSelectedChange?: (selected: boolean) => void;
  children?: ReactNode;
  className?: string;
}

/** BM Design `SIP frequency` — selectable card with checkbox + chevron. */
export function SipFrequencyCard({
  title,
  description,
  selected = false,
  expanded = false,
  onPress,
  onSelectedChange,
  children,
  className,
}: SipFrequencyCardProps) {
  const colors = useThemeColors();

  return (
    <View
      className={cn(
        'w-full overflow-hidden rounded-small-card border border-border-input bg-bg-card',
        className,
      )}
    >
      <View className="flex-row items-center gap-space-16 p-space-16">
        <Pressable
          accessibilityRole="button"
          className="min-w-0 flex-1 gap-0"
          onPress={onPress}
        >
          <Text
            className={textStyleClassName(mobileTextStyles.h3, {
              colorClass: 'text-text-primary',
            })}
          >
            {title}
          </Text>
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-secondary',
            })}
          >
            {description}
          </Text>
        </Pressable>

        <Checkbox
          checked={selected}
          onCheckedChange={(next) => onSelectedChange?.(next)}
        />

        <Pressable accessibilityRole="button" hitSlop={8} onPress={onPress}>
          <Ionicons
            color={colors.text.secondary}
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={20}
          />
        </Pressable>
      </View>

      {expanded && children ? (
        <View className="border-t border-border-subtle px-space-16 pb-space-16">
          {children}
        </View>
      ) : null}
    </View>
  );
}
