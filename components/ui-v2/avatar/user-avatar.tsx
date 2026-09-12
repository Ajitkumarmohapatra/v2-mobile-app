import { renderUserAvatarSvg, useUserAvatar } from '@/lib/avatar';
import { useThemeColors } from '@/lib/theme';
import { userDisplayInitials } from '@/lib/user-display';
import { cn } from '@/lib/utils';
import { useUserStore } from '@/store/user/useUsersStore';
import { useMemo } from 'react';
import { Text, View } from 'react-native';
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
  const initials = useUserStore((state) => userDisplayInitials(state.user));

  const background = colors.brand.accent;
  const foreground = colors.text.onAccent;

  // Initials when we know the name; the generated face only as a fallback.
  const xml = useMemo(
    () =>
      !initials && seed
        ? renderUserAvatarSvg(seed, background, foreground)
        : null,
    [initials, seed, background, foreground],
  );

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityLabel ? 'image' : undefined}
      className={cn(
        'shrink-0 items-center justify-center rounded-full border border-text-on-accent bg-brand-accent',
        !initials && 'overflow-hidden',
        className,
      )}
      style={{ width: size, height: size }}
    >
      {initials ? (
        <Text
          allowFontScaling={false}
          className="text-center font-mulish-semibold"
          style={{
            color: foreground,
            fontSize: Math.round(size * 0.42),
            lineHeight: Math.round(size * 0.5),
            includeFontPadding: false,
          }}
        >
          {initials}
        </Text>
      ) : xml ? (
        <SvgXml height={size} width={size} xml={xml} />
      ) : null}
    </View>
  );
}
