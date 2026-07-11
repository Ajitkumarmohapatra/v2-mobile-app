import { cn } from '@/lib/utils';
import { View } from 'react-native';

import {
  IconButton,
  IconButtonSpacer,
} from '@/components/ui/button/icon-button';
import { BmHeaderLogo } from '@/components/ui/page/bm-header-logo';

export interface BmNavHeaderProps {
  onBackPress?: () => void;
  onHelpPress?: () => void;
  showBack?: boolean;
  className?: string;
}

/** BM Design Intent / amount nav — 40×40 mark, optional Back, Help pill. */
export function BmNavHeader({
  onBackPress,
  onHelpPress,
  showBack = false,
  className,
}: BmNavHeaderProps) {
  return (
    <View
      className={cn(
        'w-full flex-row items-center justify-between px-space-16 pb-space-16 pt-space-8',
        className,
      )}
    >
      {showBack ? (
        <IconButton variant="back" onPress={onBackPress} />
      ) : (
        <BmHeaderLogo size="mark" />
      )}

      <View className="flex-1" />

      <IconButton variant="help" onPress={onHelpPress} />
    </View>
  );
}

/** Centered-title header variant spacer when back is hidden but layout needs balance. */
export { IconButtonSpacer };
