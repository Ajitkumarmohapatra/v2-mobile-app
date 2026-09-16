import { Numerals } from '@/components/ui-v2/numerals';
import {
  rupees,
  type ActivityMonthlySavings,
  type ActivityTotalValue,
} from '@/lib/home/activity-model';
import { Text, View } from 'react-native';

function SectionLabel({ children }: { children: string }) {
  return (
    <Text className="font-mulish text-mobile-tertiary-text uppercase leading-[150%] text-text-secondary">
      {children}
    </Text>
  );
}

/**
 * One cadence's running commitment, e.g. `₹350` / `Daily`.
 *
 * The amount is what leaves the account per instalment of that cadence, not a
 * month-equivalent: `₹350 Daily` and `₹3,550 Monthly` are two different rhythms
 * and are never added together here. Converting the daily figure to a monthly
 * one would need the `≈ × 30` assumption, which this card has no room to state.
 */
function CadenceCell({ amount, label }: { amount: number; label: string }) {
  return (
    <View className="min-w-0 flex-1 gap-0.5 p-3">
      <Text
        className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-highlighted-text"
        numberOfLines={1}
      >
        <Numerals className="font-mulish-bold">{rupees(amount)}</Numerals>
      </Text>
      <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
        {label}
      </Text>
    </View>
  );
}

/**
 * The screen's opening card: what the portfolio is worth, and what is still
 * going into it.
 *
 * The active-SIP box is built from active orders alone — a cancelled SIP is
 * part of the list below, but it is not a commitment the user still has. When
 * nothing is running the box is absent rather than showing two zeroes, which
 * would read as a broken figure instead of an honest "nothing scheduled".
 */
export function ActivityTotalValueCard({
  model,
  savings,
}: {
  model: ActivityTotalValue;
  savings: ActivityMonthlySavings;
}) {
  const hasDaily = savings.dailyPerDay > 0;
  const hasMonthly = savings.monthlyPerMonth > 0;

  return (
    <View className="w-full gap-4  rounded-xl bg-bg-card p-4">
      <View className="w-full gap-1">
        <SectionLabel>TOTAL VALUE</SectionLabel>
        <Text
          className="font-mulish-bold text-mobile-heading-1 leading-[120%] text-text-highlighted-text"
          numberOfLines={1}
        >
          {rupees(model.total ?? 0)}
        </Text>
      </View>

      {hasDaily || hasMonthly ? (
        <View className="w-full gap-2">
          <SectionLabel>ACTIVE SIP</SectionLabel>
          <Text className="font-mulish text-mobile-secondary-text leading-150 text-text-secondary">{`About ${rupees(savings.total)} leaves your bank each month`}</Text>
          <View className="w-full flex-row  items-stretch rounded-xl border-[0.5px] border-border-subtle">
            <CadenceCell
              amount={hasDaily ? savings.dailyPerDay : 0}
              label="Daily"
            />
            <View className="w-px self-stretch bg-border-subtle" />
            <CadenceCell
              amount={hasMonthly ? savings.monthlyPerMonth : 0}
              label="Monthly"
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}
