import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { Lightbulb, X } from 'lucide-react-native';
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

/**
 * The one-time variant. A lumpsum order carries no mandate — it is collected by
 * a single payment — so the mandate lines above would name a thing this order
 * never had.
 */
export const LUMPSUM_ORDER_FAILED_REASONS = [
  'Your payment did not go through',
  'The fund house could not accept this order',
  'There might be a network issue',
] as const;

export const ORDER_CANCELLED_REASONS = [
  'The order was cancelled before it went live',
  'Your mandate was not approved in time',
  'Your bank declined the mandate for this order',
] as const;

function ReasonItem({ children }: { children: string }) {
  return (
    <View className="w-full flex-row items-start gap-2">
      <NativeWindLucideIcon
        className="mt-1 text-semantic-error"
        icon={X}
        size={16}
        strokeWidth={1.6}
      />
      <Text className="min-w-0 flex-1 font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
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
    <View className="w-full gap-4  rounded-xl border-[0.5px] border-border-subtle bg-bg-card p-4">
      <View className="w-full flex-row items-center gap-3">
        <View className="size-10 items-center justify-center rounded-[10px] bg-bg-icon-bg">
          <NativeWindLucideIcon
            className="text-brand-icons"
            icon={Lightbulb}
            size={20}
          />
        </View>
        <Text className="min-w-0 flex-1 font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
          {title}
        </Text>
      </View>

      <View className="h-px w-full bg-border-subtle" />

      <View className="w-full gap-2">
        {reasons.map((reason) => (
          <ReasonItem key={reason}>{reason}</ReasonItem>
        ))}
      </View>
    </View>
  );
}
