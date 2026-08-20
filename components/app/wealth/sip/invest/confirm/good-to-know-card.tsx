import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { Check, Lightbulb } from 'lucide-react-native';
import { Text, View } from 'react-native';

/** How the SIP behaves from here — the two rules a new investor is caught by. */
export const SIP_GOOD_TO_KNOW = [
  'Future payments will happen automatically.',
  '3 consecutive failed debits will pause your SIP.',
] as const;

function GoodToKnowItem({ children }: { children: string }) {
  return (
    <View className="w-full flex-row items-start gap-2">
      <NativeWindLucideIcon
        className="mt-1 text-brand-decorative"
        icon={Check}
        size={16}
        strokeWidth={2.5}
      />
      <Text className="min-w-0 flex-1 font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
        <Numerals>{children}</Numerals>
      </Text>
    </View>
  );
}

export interface GoodToKnowCardProps {
  items?: readonly string[];
  title?: string;
}

/** What happens after the first instalment, stated before it is asked about. */
export function GoodToKnowCard({
  items = SIP_GOOD_TO_KNOW,
  title = 'Good to know',
}: GoodToKnowCardProps) {
  return (
    <View className="w-full gap-4 rounded-small-card bg-bg-card px-4 py-3">
      <View className="w-full flex-row items-center gap-3">
        <View className="size-9 items-center justify-center rounded-[10px] bg-bg-icon-bg">
          <NativeWindLucideIcon
            className="text-brand-icons"
            icon={Lightbulb}
            size={16}
          />
        </View>
        <Text className="min-w-0 flex-1 font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
          {title}
        </Text>
      </View>

      <View className="h-px w-full bg-border-subtle" />

      <View className="w-full gap-2">
        {items.map((item) => (
          <GoodToKnowItem key={item}>{item}</GoodToKnowItem>
        ))}
      </View>
    </View>
  );
}
