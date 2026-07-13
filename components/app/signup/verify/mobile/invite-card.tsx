import { Sparkles } from 'lucide-react-native';
import { Text } from 'react-native';

import { Card } from '@/components/ui-v2/card';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { cn } from '@/lib/utils';

export interface InviteCardProps {
  code: string;
  referredByName: string;
  cashbackLabel?: string;
  className?: string;
}

export function InviteCard({
  referredByName,
  cashbackLabel = 'Rs.100 first-SIP',
}: InviteCardProps) {
  return (
    <Card
      bg="elevated"
      className="flex flex-row rounded-lg"
      contentClassName="gap-space-12 flex flex-row items-center justify-start p-space-12"
    >
      <NativeWindLucideIcon
        className="text-brand-secondary"
        icon={Sparkles}
        size={20}
        strokeWidth={1.8}
      />
      <Text className={cn('w-full text-text-primary')}>
        Your{' '}
        <Text className={'font-mulish-bold text-brand-secondary'}>
          {cashbackLabel}
        </Text>{' '}
        cashback is unlocked through this referral by{' '}
        <Text className={'font-mulish-bold text-brand-secondary'}>
          {referredByName}
        </Text>
      </Text>
    </Card>
  );
}
