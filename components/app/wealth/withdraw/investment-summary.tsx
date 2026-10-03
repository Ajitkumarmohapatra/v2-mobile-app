import type { InvestmentOrderListItem } from '@/api/types/wealth';
import { GrowStrip } from '@/components/app/home/grow-strip';
import { FundLogo } from '@/components/app/wealth/sip/fund-logo';
import { LabelValueRow } from '@/components/app/wealth/withdraw/label-value-row';
import { Button } from '@/components/ui-v2/button';
import { cn } from '@/lib/utils';
import { goalDisplayName } from '@/lib/wealth/goal-progress';
import { growDate } from '@/lib/wealth/grow-dashboard-model';
import { formatTransactionAmount } from '@/lib/wealth/transaction-display';
import {
  investmentKindLabel,
  type WithdrawalSource,
} from '@/lib/wealth/withdrawal';
import { Text, View } from 'react-native';

const CANCELLED_ORDER_STATUSES: ReadonlySet<string> = new Set([
  'order_cancelled',
  'cancelled',
  'canceled',
]);

interface GoalProgressPercents {
  goalName: string;
  currentPercent: number;
  afterWithdrawalPercent: number;
}

function clampPercent(percent: number): number {
  return Math.min(100, Math.max(0, percent));
}

function getGoalProgress(
  order: InvestmentOrderListItem | undefined,
  withdrawalAmount: number,
): GoalProgressPercents | null {
  const goalName = order?.goal?.trim();
  const goalTargetAmount = order?.goalTargetAmount ?? 0;
  const currentValue = order?.currentValue;
  if (!goalName || goalTargetAmount <= 0 || currentValue == null) return null;

  const valueAfterWithdrawal = Math.max(0, currentValue - withdrawalAmount);
  return {
    goalName,
    currentPercent: Math.floor((currentValue / goalTargetAmount) * 100),
    afterWithdrawalPercent: Math.floor(
      (valueAfterWithdrawal / goalTargetAmount) * 100,
    ),
  };
}

function investmentDateLabel(order: InvestmentOrderListItem): string | null {
  const isCancelled =
    Boolean(order.cancellation) ||
    CANCELLED_ORDER_STATUSES.has(order.status.trim().toLowerCase());
  if (isCancelled) {
    const cancelledOn = growDate(order.cancellation?.at);
    return cancelledOn ? `Cancelled ${cancelledOn}` : 'Cancelled';
  }

  const startDate = growDate(order.startDate ?? order.createdAt);
  if (!startDate) return null;
  const prefix = order.systematic === false ? 'Invested on' : 'Since';
  return `${prefix} ${startDate}`;
}

function investmentMetaLabel(order: InvestmentOrderListItem): string {
  const frequencyLabel =
    order.systematic === false
      ? 'one-time'
      : order.frequency?.trim().toLowerCase();
  return [
    formatTransactionAmount(order.sipAmount),
    frequencyLabel,
    investmentDateLabel(order),
  ]
    .filter(Boolean)
    .join(' · ');
}

function GoalProgressBar({
  progress,
  showWithdrawalImpact,
  className,
}: {
  progress: GoalProgressPercents;
  showWithdrawalImpact: boolean;
  className?: string;
}) {
  const { goalName, currentPercent, afterWithdrawalPercent } = progress;

  let labelSuffix = '';
  if (showWithdrawalImpact) {
    labelSuffix = ' after this';
  } else if (currentPercent >= 100) {
    labelSuffix = ' · reached';
  }
  const percentLabel = showWithdrawalImpact
    ? `${currentPercent}% → ${afterWithdrawalPercent}%`
    : `${currentPercent}%`;

  return (
    <View className={cn('w-full', className)}>
      <LabelValueRow
        label={`${goalDisplayName(goalName)} goal${labelSuffix}`}
        value={percentLabel}
        labelClassName="text-mobile-secondary-text"
        valueClassName="text-mobile-secondary-text text-text-highlighted-text"
      />
      <View
        accessibilityRole="progressbar"
        accessibilityLabel={
          showWithdrawalImpact
            ? 'Goal progress after withdrawal'
            : 'Goal progress'
        }
        accessibilityValue={{
          min: 0,
          max: 100,
          now: clampPercent(afterWithdrawalPercent),
        }}
        className="h-1.5 overflow-hidden rounded-pill bg-bg-elevated"
      >
        {showWithdrawalImpact ? (
          <View
            className="absolute h-full rounded-pill bg-brand-accent"
            style={{ width: `${clampPercent(currentPercent)}%` }}
          />
        ) : null}
        <View
          className="h-full rounded-pill bg-brand-secondary"
          style={{ width: `${clampPercent(afterWithdrawalPercent)}%` }}
        />
      </View>
    </View>
  );
}

export function WithdrawalSourceOption({
  source,
  displayName,
}: {
  source: WithdrawalSource;
  displayName: string;
}) {
  const order = source.order;
  const investmentMeta = order ? investmentMetaLabel(order) : null;
  const goalProgress = getGoalProgress(order, 0);

  return (
    <View className="w-full gap-3">
      <View className="w-full flex-row items-center gap-3 pr-8">
        <FundLogo fundName={order?.fundName} size="xl" />
        <View className="min-w-0 flex-1 gap-1">
          <Text className="font-mulish-bold text-mobile-heading-3 text-text-primary">
            {displayName}
          </Text>
          {investmentMeta ? (
            <Text className="font-mulish text-mobile-secondary-text text-text-secondary">
              {investmentMeta}
            </Text>
          ) : null}
        </View>
      </View>
      <LabelValueRow
        label="Available to withdraw"
        value={formatTransactionAmount(source.withdrawableAmount)}
        className="gap-2 border-t border-border-subtle pt-3"
      />
      {goalProgress ? (
        <GoalProgressBar
          progress={goalProgress}
          showWithdrawalImpact={false}
          className="gap-1"
        />
      ) : null}
    </View>
  );
}

export function WithdrawalSourceSummary({
  source,
  withdrawalAmount,
  onChange,
}: {
  source: WithdrawalSource;
  withdrawalAmount: number;
  onChange: () => void;
}) {
  const order = source.order;
  const investmentLabel = order
    ? `${formatTransactionAmount(order.sipAmount)} ${investmentKindLabel(order)}`
    : source.label;
  const pendingAmount = order?.pendingAmount ?? 0;
  const expectedAllotmentDate = growDate(order?.earliestExpectedAllotmentAt);
  const goalProgress = getGoalProgress(order, withdrawalAmount);

  return (
    <View className="w-full gap-3">
      <View className="w-full flex-row items-center gap-2">
        <FundLogo fundName={order?.fundName} size="lg" />
        <View className="min-w-0 flex-1 gap-1">
          <Text className="font-mulish-bold text-mobile-body-text text-text-primary">
            {investmentLabel}
          </Text>
          <Text className="font-mulish text-mobile-secondary-text text-text-secondary">
            {formatTransactionAmount(source.withdrawableAmount)} available to
            withdraw
          </Text>
        </View>
        <Button
          size="sm"
          variant="custom"
          onPress={onChange}
          className="rounded-pill border border-border-strong px-3 py-1.5"
          textClassName="text-mobile-body-text font-mulish-bold leading-[100%] text-text-primary"
        >
          Change
        </Button>
      </View>
      {pendingAmount > 0 ? (
        <GrowStrip
          title={`${formatTransactionAmount(pendingAmount)} is getting invested`}
          subtitle={
            expectedAllotmentDate
              ? `Expected to be invested by ${expectedAllotmentDate}`
              : 'Available to withdraw once units are allotted and redeemable'
          }
          showIndicator
        />
      ) : null}
      {goalProgress ? (
        <GoalProgressBar
          progress={goalProgress}
          showWithdrawalImpact
          className="gap-2 border-t border-border-subtle pt-3"
        />
      ) : null}
    </View>
  );
}
