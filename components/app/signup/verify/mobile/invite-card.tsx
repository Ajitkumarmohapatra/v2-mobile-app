import { Sparkles } from 'lucide-react-native';
import { Text } from 'react-native';

import { Card } from '@/components/ui-v2/card';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { cn } from '@/lib/utils';

export interface InviteCardProps {
  referredByName: string;
}

/**
 * Confirms the referrer only. The backend resolver returns nothing about
 * rewards — no offer, amount or eligibility — so this card must not promise a
 * payout.
 */
export function InviteCard({ referredByName }: InviteCardProps) {
  return (
    <Card
      bg="elevated"
      className="flex flex-row rounded-lg"
      contentClassName="gap-space-12 flex flex-row items-center justify-start p-space-12"
    >
      <NativeWindLucideIcon
        className="shrink-0 text-brand-secondary"
        icon={Sparkles}
        size={18}
        strokeWidth={1.6}
      />
      <Text className={cn('min-w-0 flex-1 text-text-primary')}>
        Referred by{' '}
        <Text className={'font-helvetica-bold text-brand-secondary'}>
          {referredByName}
        </Text>{' '}
        — referral applied to your signup
      </Text>
    </Card>
  );
}
