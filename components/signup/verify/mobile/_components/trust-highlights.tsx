import { BadgeCheck, LockKeyhole, ShieldCheck } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';

const trustLabelClass = textStyleClassName(mobileTextStyles.tertiary, {
  colorClass: 'text-text-secondary',
});

const socialProofClass = textStyleClassName(mobileTextStyles.secondary, {
  colorClass: 'text-text-secondary',
});

const highlights = [
  { icon: ShieldCheck, label: 'RBI regulated partners' },
  { icon: LockKeyhole, label: 'Secure OTP' },
  { icon: BadgeCheck, label: 'No spam' },
];

export function SocialProofStrip({ className }: { className?: string }) {
  return (
    <View
      className={cn(
        'flex-row items-center gap-space-8 rounded-input bg-bg-elevated px-space-12 py-space-8',
        className,
      )}
    >
      <View className="h-space-24 w-space-24 items-center justify-center rounded-full bg-brand-accent">
        <NativeWindLucideIcon
          className="text-text-on-accent"
          icon={ShieldCheck}
          size={14}
          strokeWidth={2}
        />
      </View>
      <Text className={cn('min-w-0 flex-1', socialProofClass)}>
        Trusted by investors to verify accounts securely.
      </Text>
    </View>
  );
}

export function TrustHighlights({ className }: { className?: string }) {
  return (
    <View className={cn('w-full flex-row gap-space-8', className)}>
      {highlights.map((item) => (
        <View
          key={item.label}
          className="min-w-0 flex-1 items-center gap-space-4 rounded-input bg-bg-elevated px-space-8 py-space-8"
        >
          <NativeWindLucideIcon
            className="text-brand-secondary"
            icon={item.icon}
            size={16}
            strokeWidth={1.8}
          />
          <Text
            className={cn('text-center', trustLabelClass)}
            numberOfLines={2}
          >
            {item.label}
          </Text>
        </View>
      ))}
    </View>
  );
}
