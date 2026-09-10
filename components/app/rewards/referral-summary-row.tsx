import { Card } from '@/components/ui-v2/card';
import { Numerals } from '@/components/ui-v2/numerals';
import { Text, View } from 'react-native';

/** Three ascending green bars — a Lucide glyph can only be one colour. */
function BarGlyph() {
  return (
    <View className="shrink-0 flex-row items-end gap-0.5">
      <View className="h-1 w-1 rounded-sm bg-brand-accent" />
      <View className="h-2 w-1 rounded-sm bg-brand-decorative" />
      <View className="h-3 w-1 rounded-sm bg-brand-secondary" />
    </View>
  );
}

export interface ReferralSummaryRowProps {
  earned: number;
  successful: number;
}

/** One-line tally of what the referrals have paid out so far. */
export function ReferralSummaryRow({
  earned,
  successful,
}: ReferralSummaryRowProps) {
  return (
    <Card
      align="center"
      bg="card"
      border
      className="rounded-xl border-[0.5px] bg-bg-card"
      contentClassName="w-full gap-2 px-3 py-3"
      orientation="horizontal"
      width="fill"
    >
      <BarGlyph />
      <Text className="min-w-0 flex-1 font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
        <Text className="font-mulish-extrabold text-mobile-body-text text-text-link">
          <Numerals className="font-mulish-extrabold">{`₹${earned}`}</Numerals>
        </Text>
        <Text className="font-mulish-bold text-text-primary"> earned</Text>
        {'   ·   '}
        <Numerals>{`${successful}`}</Numerals> successful{' '}
        {successful === 1 ? 'referral' : 'referrals'}
      </Text>
    </Card>
  );
}
