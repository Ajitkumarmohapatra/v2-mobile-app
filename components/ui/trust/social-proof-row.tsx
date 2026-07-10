import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

export interface SocialProofRowProps {
  className?: string;
  avatars?: [string, string];
  avatarColors?: [string, string];
  /** Bold prefix before highlight, e.g. `Rishabh Ji & ` — empty on default screen. */
  names?: string;
  highlight?: string;
  message?: string;
}

function AvatarInitial({
  initial,
  className,
  style,
}: {
  initial: string;
  className?: string;
  style?: { backgroundColor?: string };
}) {
  return (
    <View
      className={cn(
        'size-5 items-center justify-center rounded-full border-[0.8px] border-text-secondary',
        className,
      )}
      style={style}
    >
      <Text
        className={textStyleClassName(mobileTextStyles.tertiary, {
          colorClass: 'text-text-primary',
        })}
        style={{ fontSize: 9.6, lineHeight: 14.4 }}
      >
        {initial}
      </Text>
    </View>
  );
}

/** Figma `5298:23461` — social proof below mobile input. */
export function SocialProofRow({
  className,
  avatars = ['N', 'V'],
  avatarColors = ['#7c5cbf', '#c9a84c'],
  names = '',
  highlight = '5Cr+',
  message = ' Indians already growing wealth',
}: SocialProofRowProps) {
  const boldSecondary = cn(
    'font-mulish-bold',
    textStyleClassName(mobileTextStyles.secondary, {
      colorClass: 'text-brand-secondary',
    }),
  );

  const messageClassName = textStyleClassName(mobileTextStyles.secondary, {
    colorClass: 'text-[#5a5d58]',
  });

  return (
    <View
      className={cn(
        'w-full flex-row items-center gap-space-8 px-[10px]',
        className,
      )}
    >
      <View className="flex-row items-center">
        <View className="-mr-2">
          <AvatarInitial
            initial={avatars[0]}
            style={{ backgroundColor: avatarColors[0] }}
          />
        </View>
        <AvatarInitial
          initial={avatars[1]}
          style={{ backgroundColor: avatarColors[1] }}
        />
      </View>
      <Text className="min-w-0 flex-1">
        {names ? <Text className={boldSecondary}>{names}</Text> : null}
        <Text className={boldSecondary}>{highlight}</Text>
        <Text className={messageClassName}>{message}</Text>
      </Text>
    </View>
  );
}
