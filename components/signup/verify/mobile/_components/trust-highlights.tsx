import { Text, View } from 'react-native';

import { TrustFooter } from '@/components/ui/trust/trust-footer';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';

const socialClass = textStyleClassName(mobileTextStyles.secondary, {
  colorClass: 'text-text-secondary',
});
const socialAccentClass = cn(
  textStyleClassName(mobileTextStyles.secondary),
  'font-mulish-bold text-brand-secondary',
);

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
      <Text
        className="font-mulish text-neutrals-white"
        style={{ fontSize: 9.6, lineHeight: 14 }}
      >
        {initial}
      </Text>
    </View>
  );
}

/** Figma `4960:19863` — overlapping avatars + "5Cr+ Indians already growing wealth". */
export function SocialProofStrip({ className }: { className?: string }) {
  return (
    <View
      className={cn('w-full flex-row items-center gap-space-8 px-[10px]', className)}
    >
      <View className="flex-row items-center">
        <View className="-mr-space-8">
          <AvatarInitial bg={AVATARS[0].bg} initial={AVATARS[0].initial} />
        </View>
        <AvatarInitial bg={AVATARS[1].bg} initial={AVATARS[1].initial} />
      </View>
      <Text className="min-w-0 flex-1">
        <Text className={socialAccentClass}>5Cr+</Text>
        <Text className={socialClass}> Indians already growing wealth</Text>
      </Text>
    </View>
  );
}

/** Figma `4960:20813` — partner-bank logos + SEBI/RBI/secure compliance pills. */
export function TrustHighlights({ className }: { className?: string }) {
  return <TrustFooter className={className} />;
}
