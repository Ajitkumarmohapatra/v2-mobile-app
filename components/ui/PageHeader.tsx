import { cn } from '@/lib/cn';
import { mobileTextStyles, textStyleClassName, useThemeColors } from '@/lib/theme-tokens';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

export interface PageHeaderProps {
  title: string;
  onBackPress?: () => void;
  onHelpPress?: () => void;
  /** Show back control — hidden in Figma intent screen by default. */
  showBack?: boolean;
  className?: string;
}

/** BM Design `Page header` — centered title, optional back, help pill. */
export function PageHeader({
  title,
  onBackPress,
  onHelpPress,
  showBack = false,
  className,
}: PageHeaderProps) {
  const colors = useThemeColors();

  return (
    <View
      className={cn(
        'w-full flex-row items-center justify-between px-space-16 pb-space-16 pt-space-8',
        className,
      )}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back"
        className={cn(
          'h-10 min-w-[71px] flex-row items-center justify-center gap-space-4 rounded-pill bg-bg-icon-bg px-space-12',
          !showBack && 'opacity-0',
        )}
        disabled={!showBack}
        onPress={onBackPress}
      >
        <Ionicons color={colors.text.primary} name="chevron-back" size={16} />
        <Text
          className={textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-primary',
          })}
        >
          Back
        </Text>
      </Pressable>

      <Text
        className={textStyleClassName(mobileTextStyles.h3, {
          colorClass: 'text-text-heading',
        })}
      >
        {title}
      </Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Help"
        className="flex-row items-center gap-space-8 rounded-pill border border-brand-tint-border bg-buttons-secondary p-space-8"
        onPress={onHelpPress}
      >
        <Ionicons color={colors.text.primary} name="chatbubble-ellipses-outline" size={16} />
        <Text
          className={textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-primary',
          })}
        >
          Help
        </Text>
      </Pressable>
    </View>
  );
}
