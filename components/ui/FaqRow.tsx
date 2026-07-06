import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import { Pressable, Text, View, type PressableProps } from 'react-native';

export interface FaqRowProps extends Omit<PressableProps, 'children'> {
  question: string;
  answer?: string;
  expanded?: boolean;
  defaultExpanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  className?: string;
}

/** BM Design FAQ accordion row — tap to expand answer, chevron toggles up/down. */
export function FaqRow({
  question,
  answer,
  expanded: expandedProp,
  defaultExpanded = false,
  onExpandedChange,
  className,
  accessibilityRole = 'button',
  onPress,
  ...pressableProps
}: FaqRowProps) {
  const colors = useThemeColors();
  const [internalExpanded, setInternalExpanded] = useState(defaultExpanded);
  const isControlled = expandedProp !== undefined;
  const expanded = isControlled ? expandedProp : internalExpanded;

  const handlePress = useCallback(
    (event: Parameters<NonNullable<PressableProps['onPress']>>[0]) => {
      const next = !expanded;
      if (!isControlled) {
        setInternalExpanded(next);
      }
      onExpandedChange?.(next);
      onPress?.(event);
    },
    [expanded, isControlled, onExpandedChange, onPress],
  );

  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityState={{ expanded }}
      className={cn(
        'w-full rounded-small-card bg-bg-card px-space-12 py-space-12',
        className,
      )}
      onPress={handlePress}
      {...pressableProps}
    >
      <View className="w-full flex-row items-center justify-between">
        <Text
          className={cn(
            'min-w-0 flex-1 pr-space-8',
            textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-primary',
            }),
          )}
        >
          {question}
        </Text>
        <Ionicons
          color={colors.text.secondary}
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={20}
        />
      </View>

      {expanded && answer ? (
        <Text
          className={cn(
            'mt-space-8',
            textStyleClassName(mobileTextStyles.secondary, {
              colorClass: 'text-text-secondary',
            }),
          )}
        >
          {answer}
        </Text>
      ) : null}
    </Pressable>
  );
}
