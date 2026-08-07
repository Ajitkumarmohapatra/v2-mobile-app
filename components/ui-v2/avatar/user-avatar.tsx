import { renderUserAvatarSvg, useUserAvatar } from '@/lib/avatar';
import { useThemeColors } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { useMemo } from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

export interface UserAvatarProps {
  size?: number;
  accessibilityLabel?: string;
  className?: string;
}

export function UserAvatar({
  size = 40,
  accessibilityLabel,
  className,
}: UserAvatarProps) {
  const colors = useThemeColors();
  const { seed } = useUserAvatar();

  const background = colors.brand.accent;
  const foreground = colors.text.onAccent;

  const xml = useMemo(
    () => (seed ? renderUserAvatarSvg(seed, background, foreground) : null),
    [seed, background, foreground],
  );

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityLabel ? 'image' : undefined}
      className={cn(
        'shrink-0 overflow-hidden rounded-full border border-text-on-accent bg-brand-accent',
        className,
      )}
      style={{ width: size, height: size }}
    >
      {xml ? <SvgXml height={size} width={size} xml={xml} /> : null}
    </View>
  );
}
