import { Numerals } from '@/components/ui-v2/numerals';
import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

/**
 * Why a placed order turns terminal. Written as possibilities, never as a
 * diagnosis: the app is not told which one applied, and naming the wrong cause
 * sends the user to fix something that was never broken.
 */
export const ORDER_FAILED_REASONS = [
  'Your bank does not have sufficient balance',
  'Your bank declined the mandate for this debit',
  'There might be a network issue',
] as const;

export const ORDER_CANCELLED_REASONS = [
  'The order was cancelled before it went live',
  'Your mandate was not approved in time',
  'Your bank declined the mandate for this order',
] as const;

function ReasonItem({ children }: { children: string }) {
  return (
    <View className="w-full flex-row gap-2">
      <Text
        className={cn(
          'font-mulish text-mobile-body-text leading-[150%] text-semantic-error',
        )}
      >
        ✦
      </Text>
      <Text className="flex-1 font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
        <Numerals>{children}</Numerals>
      </Text>
    </View>
  );
}

export interface FailureReasonsCardProps {
  title?: string;
  reasons: readonly string[];
}

/** Failure-reasons card (`5723:20442`, failure variant). */
export function FailureReasonsCard({
  title = 'This might have happened because:',
  reasons,
}: FailureReasonsCardProps) {
  return (
    <View className="w-full gap-4 rounded-small-card bg-bg-card p-4">
      <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
        {title}
      </Text>
      <View className="w-full gap-2">
        {reasons.map((reason) => (
          <ReasonItem key={reason}>{reason}</ReasonItem>
        ))}
      </View>
    </View>
  );
}
