import { TransactionTone } from '@/api/types/wealth';
import { TransactionTimeline } from '@/components/app/wealth/transactions/detail/transaction-timeline';
import { Numerals } from '@/components/ui-v2/numerals';
import { cn } from '@/lib/utils';
import { toneTextClass } from '@/lib/wealth/transaction-display';
import type { TransactionTimelineItem } from '@/lib/wealth/transaction-timeline';
import { Pressable, Text, View } from 'react-native';

export interface TransactionTimelineCardProps {
  headline: string;
  tone: TransactionTone | null;
  items: TransactionTimelineItem[];
  actionTitle: string | null;
  actionBody: string | null;
  onSupport: () => void;
}

function headlineClass(tone: TransactionTone | null): string {
  return tone === TransactionTone.SUCCESS || tone === TransactionTone.ERROR
    ? toneTextClass(tone)
    : 'text-text-primary';
}

export function TransactionTimelineCard({
  headline,
  tone,
  items,
  actionTitle,
  actionBody,
  onSupport,
}: TransactionTimelineCardProps) {
  return (
    <View className="w-full gap-4 rounded-small-card bg-bg-card p-4">
      <Text
        className={cn(
          'font-mulish text-mobile-body-text leading-[130%]',
          headlineClass(tone),
        )}
      >
        <Numerals>{headline}</Numerals>
      </Text>

      {items.length ? <TransactionTimeline items={items} /> : null}

      {actionBody ? (
        <View className="gap-1 border-t border-border-subtle pt-4">
          {actionTitle ? (
            <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
              <Numerals className="font-mulish-bold">{actionTitle}</Numerals>
            </Text>
          ) : null}
          <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
            <Numerals>{actionBody}</Numerals>
          </Text>
        </View>
      ) : null}

      <Pressable
        accessibilityRole="link"
        className="self-start"
        hitSlop={8}
        onPress={onSupport}
      >
        <Text className="font-mulish-bold text-mobile-hyperlinks leading-[150%] text-text-link">
          {actionBody ? 'Talk to us' : 'Something wrong? Talk to us'}
        </Text>
      </Pressable>
    </View>
  );
}
