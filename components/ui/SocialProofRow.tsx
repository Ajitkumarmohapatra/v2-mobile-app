import { cn } from '@/lib/cn';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme-tokens';
import { Text, View } from 'react-native';

export interface SocialProofRowProps {
  className?: string;
  avatars?: [string, string];
  highlight?: string;
  message?: string;
}

function AvatarInitial({
  initial,
  className,
}: {
  initial: string;
  className?: string;
}) {
  return (
    <View
      className={cn(
        'size-5 items-center justify-center rounded-full border border-text-secondary',
        className,
      )}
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

/** Plain social proof row below mobile input — Figma `Frame 2121453738`. */
export function SocialProofRow({
  className,
  avatars = ['N', 'V'],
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
          className="-mr-space-8 bg-flow-borrow-slate"
          initial={avatars[0]}
        />
        <AvatarInitial className="bg-semantic-warning" initial={avatars[1]} />
      </View>
      <Text className="min-w-0 flex-1">
        <Text
          className={cn(
            'font-mulish-bold',
            textStyleClassName(mobileTextStyles.secondary, {
              colorClass: 'text-brand-secondary',
            }),
          )}
        >
          {highlight}
        </Text>
        <Text
          className={textStyleClassName(mobileTextStyles.secondary, {
            colorClass: 'text-text-secondary',
          })}
        >
          {' '}
          {message}
        </Text>
      </Text>
    </View>
  );
}
