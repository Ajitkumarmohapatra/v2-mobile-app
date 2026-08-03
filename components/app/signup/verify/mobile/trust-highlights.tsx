import { Text, View } from 'react-native';

import { cn } from '@/lib/utils';

const AVATARS: { initial: string; bg: string }[] = [
  { initial: 'N', bg: '#7C5CBF' },
  { initial: 'V', bg: '#C9A84C' },
];

function AvatarInitial({ initial, bg }: { initial: string; bg: string }) {
  return (
    <View
      className="h-[20px] w-[20px] items-center justify-center rounded-full border-[0.8px] border-text-secondary"
      style={{ backgroundColor: bg }}
    >
      <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-neutrals-white">
        {initial}
      </Text>
    </View>
  );
}

/** Figma `4960:19863` — overlapping avatars + "5Cr+ Indians already growing wealth". */
export function SocialProofStrip({ className }: { className?: string }) {
  return (
    <View
      className={cn(
        'w-full flex-row items-center gap-space-8 px-[10px]',
        className,
      )}
    >
      <View className="flex-row items-center">
        <View className="-mr-space-8">
          <AvatarInitial bg={AVATARS[0].bg} initial={AVATARS[0].initial} />
        </View>
        <AvatarInitial bg={AVATARS[1].bg} initial={AVATARS[1].initial} />
      </View>
      <Text className="min-w-0 flex-1 text-mobile-body-text leading-[150%] text-text-secondary">
        <Text
          className={
            'font-mulish-bold text-mobile-secondary-text leading-[150%] text-brand-secondary'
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
