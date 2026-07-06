import { cn } from '@/lib/utils';
import { View } from 'react-native';

import { SocialProofRow } from './SocialProofRow';
import { TrustFooter } from './TrustFooter';

export interface TrustStripProps {
  className?: string;
  avatars?: [string, string];
}

/**
 * @deprecated Prefer composing `SocialProofRow` + `TrustFooter` separately per screen.
 * Kept for gallery / legacy usage.
 */
export function TrustStrip({ className, avatars }: TrustStripProps) {
  return (
    <View className={cn('w-full gap-space-16', className)}>
      <SocialProofRow avatars={avatars} />
      <TrustFooter />
    </View>
  );
}
