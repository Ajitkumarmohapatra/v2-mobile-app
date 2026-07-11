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
  showDivider?: boolean;
  className?: string;
}

/** BM Design page header nav (`5170:24144`) — Back, Help pills, optional divider. */
export function BmNavHeader({
  onBackPress,
  onHelpPress,
  showBack = false,
  showDivider = false,
  className,
}: BmNavHeaderProps) {
  return (
    <View className={cn('w-full', className)}>
      <View className="w-full flex-row items-center justify-between px-space-16 pb-space-16 pt-space-8">
        {showBack ? (
          <IconButton variant="back" onPress={onBackPress} />
        ) : (
          <BmHeaderLogo size="mark" />
        )}

        {showBack ? <IconButtonSpacer /> : <View className="flex-1" />}

        <IconButton variant="help" onPress={onHelpPress} />
      </View>
      {showDivider ? <View className="h-px w-full bg-border-subtle" /> : null}
    </View>
  );
}

/** Centered-title header variant spacer when back is hidden but layout needs balance. */
export { IconButtonSpacer };
