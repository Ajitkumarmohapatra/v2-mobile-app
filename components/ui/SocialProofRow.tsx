import { cn } from '@/lib/cn';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme-tokens';
import { Text, View } from 'react-native';

export interface SocialProofRowProps {
  className?: string;
  avatars?: [string, string];
  avatarColors?: [string, string];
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
        'size-5 items-center justify-center rounded-full border border-text-secondary',
        className,
      )}
      style={style}
    >
      <Text
        className={textStyleClassName(mobileTextStyles.tertiary, {
          colorClass: 'text-text-primary',
        })}
        style={{ fontSize: 9.6, lineHeight: 12 }}
      >
        {initial}
      </Text>
    </View>
  );
}

/** Plain social proof row below mobile input — Figma `4960:20745`. */
export function SocialProofRow({
  className,
  avatars = ['N', 'V'],
  avatarColors = ['#7c5cbf', '#c9a84c'],
  names,
  highlight = '5Cr+',
  message = 'Indians already growing wealth',
}: SocialProofRowProps) {
  return (
    <View
      className={cn(
        'w-full flex-row items-center gap-space-8 rounded-3xl px-[10px]',
        className,
      )}
    >
      <View className="flex-row items-center">
        <AvatarInitial
          className="-mr-space-8"
          initial={avatars[0]}
          style={{ backgroundColor: avatarColors[0] }}
        />
        <AvatarInitial
          initial={avatars[1]}
          style={{ backgroundColor: avatarColors[1] }}
        />
      </View>
      <Text className="min-w-0 flex-1">
        {names ? (
          <Text
            className={cn(
              'font-mulish-bold',
              textStyleClassName(mobileTextStyles.secondary, {
                colorClass: 'text-brand-secondary',
              }),
            )}
          >
            {names}
          </Text>
        ) : null}
        <Text
          className={cn(
            'font-mulish-bold',
            textStyleClassName(mobileTextStyles.secondary, {
              colorClass: 'text-brand-secondary',
            }),
          )}
        >
          {highlight}{' '}
        </Text>
        <Text
          className={textStyleClassName(mobileTextStyles.secondary, {
            colorClass: 'text-text-secondary',
          })}
        >
          {message}
        </Text>
      </Text>
    </View>
  );
}
