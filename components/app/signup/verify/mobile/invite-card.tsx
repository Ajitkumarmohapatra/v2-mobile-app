import { Card } from '@/components/ui-v2/card';
import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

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
      contentClassName="flex flex-row items-center justify-start gap-space-12 p-space-12"
    >
      <View className="bg-semantic-warn-bg">
        <Text className={cn('min-w-0 flex-1 text-text-primary')}>🎉</Text>
      </View>
      <Text className={cn('min-w-0 flex-1 text-text-primary')}>
        Your Reward is unlocked through this referral by
        <Text className={'font-helvetica-bold text-brand-secondary'}>
          {referredByName}
        </Text>
      </Text>
    </Card>
  );
}
