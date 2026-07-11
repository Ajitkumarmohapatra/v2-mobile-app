import { Gift, Sparkles } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { Card } from '@/components/ui-v2/card';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';

export interface InviteCardProps {
  code: string;
  referredByName: string;
  cashbackLabel?: string;
  className?: string;
}

const titleClass = cn(
  textStyleClassName(mobileTextStyles.secondary),
  'font-mulish-bold text-text-primary',
);
const bodyClass = textStyleClassName(mobileTextStyles.secondary, {
  colorClass: 'text-text-secondary',
});
const accentClass = cn(bodyClass, 'font-mulish-bold text-brand-secondary');

export function InviteCard({
  code,
  referredByName,
  cashbackLabel = 'Rs.100 first-SIP',
  className,
}: InviteCardProps) {
  return (
    <Card
      bg="card"
      border
      borderClassName="border-semantic-success"
      className={className}
      contentClassName="gap-space-12 p-space-12"
    >
      <View className="flex-row items-center gap-space-8">
        <View className="h-space-32 w-space-32 items-center justify-center rounded-input bg-semantic-succ-bg">
          <NativeWindLucideIcon
            className="text-semantic-success"
            icon={Gift}
            size={18}
            strokeWidth={1.8}
          />
        </View>
        <View className="min-w-0 flex-1">
          <Text className={titleClass}>Referral applied</Text>
          <Text className={bodyClass}>{code}</Text>
        </View>
      </View>

      <View className="flex-row items-start gap-space-8 rounded-input bg-bg-elevated px-space-8 py-space-8">
        <NativeWindLucideIcon
          className="mt-[1px] text-brand-secondary"
          icon={Sparkles}
          size={16}
          strokeWidth={1.8}
        />
        <Text className={cn('min-w-0 flex-1', bodyClass)}>
          Your <Text className={accentClass}>{cashbackLabel}</Text> cashback is
          unlocked through this referral by{' '}
          <Text className={accentClass}>{referredByName}</Text>
        </Text>
      </View>
    </Card>
  );
}
