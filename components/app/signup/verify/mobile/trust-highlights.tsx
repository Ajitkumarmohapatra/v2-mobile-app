import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

const AVATARS: { initial: string; bg: string }[] = [
  { initial: 'N', bg: '#7C5CBF' },
  { initial: 'V', bg: '#C9A84C' },
];

function AvatarInitial({ initial, bg }: { initial: string; bg: string }) {
  return (
    <View
      className="h-5 w-5 items-center justify-center rounded-full border-[0.8px] border-text-secondary"
      style={{ backgroundColor: bg }}
    >
      <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-neutrals-white">
        {initial}
      </Text>
    </View>
  );
}

export interface SocialProofStripProps {
  className?: string;
  /**
   * Referrer whose invite brought this person here, for the personalised line.
   *
   * Only ever set for a referral the app resolved by itself — a manually typed
   * code leaves it null, because someone who typed a code they were given does
   * not need the screen to tell them whose it was. Null also covers the case
   * where the referral resolved but the API returned no name, which falls back
   * to the plain line rather than rendering "undefined and 5Cr+ Indians".
   */
  referrerName?: string | null;
}

/** Figma `4960:19863` — overlapping avatars + "5Cr+ Indians already growing wealth". */
export function SocialProofStrip({
  className,
  referrerName,
}: SocialProofStripProps) {
  const name = referrerName?.trim();

  return (
    <View className={cn('w-full flex-row items-center gap-2', className)}>
      <View className="flex-row items-center">
        <View className="-mr-2">
          <AvatarInitial bg={AVATARS[0].bg} initial={AVATARS[0].initial} />
        </View>
        <AvatarInitial bg={AVATARS[1].bg} initial={AVATARS[1].initial} />
      </View>
      <Text className="min-w-0 flex-1 text-mobile-body-text leading-[150%] text-text-secondary">
        {name ? (
          <Text
            className={
              'font-mulish-bold text-mobile-secondary-text leading-[150%] text-text-highlighted-text'
            }
          >
            {name}
            <Text
              className={
                'font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary'
              }
            >
              {' and '}
            </Text>
          </Text>
        ) : null}
        <Text
          className={
            'font-mulish-bold text-mobile-secondary-text leading-[150%] text-text-highlighted-text'
          }
        >
          5Cr+
        </Text>
        <Text
          className={'font-mulish text-mobile-secondary-text leading-[150%]'}
        >
          {' '}
          Indians already growing wealth
        </Text>
      </Text>
    </View>
  );
}
