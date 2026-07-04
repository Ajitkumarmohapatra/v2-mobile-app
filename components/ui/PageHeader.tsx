import { cn } from '@/lib/cn';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme-tokens';
import { Text, View } from 'react-native';

import { IconButton, IconButtonSpacer } from './IconButton';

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
  return (
    <View
      className={cn(
        'relative w-full flex-row items-center justify-between px-space-16 pb-space-16 pt-space-8',
        className,
      )}
    >
      {showBack ? (
        <IconButton variant="back" onPress={onBackPress} />
      ) : (
        <IconButtonSpacer />
      )}

      <Text
        className={cn(
          'pointer-events-none absolute inset-x-space-16 text-center',
          textStyleClassName(mobileTextStyles.h3, {
            colorClass: 'text-text-heading',
          }),
        )}
      >
        {title}
      </Text>

      <IconButton variant="help" onPress={onHelpPress} />
    </View>
  );
}
