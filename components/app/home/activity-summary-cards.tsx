import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import {
  rupees,
  type ActivityMonthlySavings,
  type ActivityTotalValue,
} from '@/lib/home/activity-model';
import { cn } from '@/lib/utils';
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  RefreshCw,
  type LucideIcon,
} from 'lucide-react-native';
import { Text, View } from 'react-native';

/** Shown in place of a figure the backend has not supplied. */
const UNKNOWN = '—';

const LOSS_CLASS = 'text-semantic-error';

function SectionLabel({ children }: { children: string }) {
  return (
    <Text className="font-mulish text-mobile-tertiary-text uppercase leading-[150%] text-text-secondary">
      {children}
    </Text>
  );
}

function Hairline() {
  return <View className="h-px w-full bg-border-subtle" />;
}

/**
 * The percentage pill beside a hero figure.
 *
 * Flat carries no colour and no arrow: a 0.00% reading is a legitimate one, and
 * tinting it either way turns an ordinary flat day into a verdict.
 */
function ChangePill({ percent }: { percent: number }) {
  const rounded = Number(percent.toFixed(1));
  const isFlat = rounded === 0;
  const isPositive = rounded > 0;

  return (
    <View
      className={cn(
        'flex-row items-center gap-1 rounded-pill px-2 py-0.5',
        isFlat
          ? 'bg-bg-chip'
          : isPositive
            ? 'bg-semantic-succ-bg'
            : 'bg-semantic-error-bg',
      )}
    >
      {isFlat ? null : (
        <NativeWindLucideIcon
          className={isPositive ? 'text-semantic-success' : LOSS_CLASS}
          icon={isPositive ? ArrowUpRight : ArrowDownRight}
          size={12}
        />
      )}
      <Text
        className={cn(
          'font-mulish-bold text-mobile-tertiary-text leading-[150%]',
          isFlat
            ? 'text-text-secondary'
            : isPositive
              ? 'text-semantic-success'
              : LOSS_CLASS,
        )}
      >
        {`${isPositive ? '+' : ''}${rounded}%`}
      </Text>
    </View>
  );
}

/**
 * Portfolio total, invested, and the growth that separates them.
 *
 * The growth clause is printed only on a gain — see `buildTotalValue`. A loss
 * is not hidden: the pill still states it, in the one place on the card whose
 * label does not promise growth.
 */
export function ActivityTotalValueCard({
  model,
}: {
  model: ActivityTotalValue;
}) {
  return (
    <View className="w-full gap-1 rounded-small-card bg-bg-card p-4">
      <View className="w-full flex-row items-center justify-between gap-2">
        <SectionLabel>TOTAL VALUE</SectionLabel>
        {model.growthPercent == null ? null : (
          <ChangePill percent={model.growthPercent} />
        )}
      </View>

      <Text
        className="font-mulish-bold text-mobile-heading-1 leading-[120%] text-text-highlighted-text"
        numberOfLines={1}
      >
        {model.total == null ? UNKNOWN : rupees(model.total)}
      </Text>

      <Text
        className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary"
        numberOfLines={1}
      >
        <Numerals>
          {`Invested ${model.invested == null ? UNKNOWN : rupees(model.invested)}`}
        </Numerals>
        {model.showGrowthAmount && model.growthAmount != null ? (
          <Numerals>{` · growth +${rupees(model.growthAmount)}`}</Numerals>
        ) : null}
      </Text>
    </View>
  );
}

function SavingsRow({
  icon,
  title,
  subtitle,
  amount,
}: {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  amount: string;
}) {
  return (
    <View className="w-full flex-row items-center gap-3">
      <View className="size-10 items-center justify-center rounded-[10px] bg-bg-icon-bg">
        <NativeWindLucideIcon
          className="text-text-highlighted-text"
          icon={icon}
          size={20}
        />
      </View>
      <View className="min-w-0 flex-1 gap-0">
        <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
          {title}
        </Text>
        <Text
          className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary"
          numberOfLines={1}
        >
          <Numerals>{subtitle}</Numerals>
        </Text>
      </View>
      <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
        <Numerals className="font-mulish-bold">{amount}</Numerals>
      </Text>
    </View>
  );
}

/**
 * What the user is putting away, per day and per month.
 *
 * Every monthly figure derived from a daily SIP is prefixed `≈`: debits skip
 * non-business days, so `₹350 × 30` is an illustration of the commitment, not a
 * statement of what will leave the account.
 */
export function ActivityMonthlySavingsCard({
  savings,
}: {
  savings: ActivityMonthlySavings;
}) {
  const hasMonthly = savings.monthlyCount > 0;

  return (
    <View className="w-full gap-4 rounded-small-card bg-bg-card p-4">
      {savings.hasDaily ? (
        <>
          <View className="w-full gap-1">
            <View className="w-full flex-row items-center justify-between gap-2">
              <SectionLabel>INVESTING EVERY DAY</SectionLabel>
              <View className="flex-row items-center gap-1 rounded-pill bg-semantic-succ-bg px-2 py-0.5">
                <NativeWindLucideIcon
                  className="text-semantic-success"
                  icon={ArrowUpRight}
                  size={12}
                />
                <Text className="font-mulish-bold text-mobile-tertiary-text uppercase leading-[150%] text-semantic-success">
                  AUTO
                </Text>
              </View>
            </View>
            <View className="flex-row items-baseline gap-1">
              <Text className="font-mulish-bold text-mobile-heading-1 leading-[120%] text-text-highlighted-text">
                {rupees(savings.dailyPerDay)}
              </Text>
              <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-secondary">
                / day
              </Text>
            </View>
          </View>
          <Hairline />
        </>
      ) : null}

      <View className="w-full gap-3">
        <SectionLabel>TOTAL MONTHLY SAVINGS</SectionLabel>

        {savings.hasDaily ? (
          <SavingsRow
            amount={`≈ ${rupees(savings.dailyPerMonth)}`}
            icon={RefreshCw}
            subtitle={`${rupees(savings.dailyPerDay)}/day × ~30`}
            title="Daily saving"
          />
        ) : null}

        {hasMonthly ? (
          <SavingsRow
            amount={rupees(savings.monthlyPerMonth)}
            icon={CalendarDays}
            subtitle={`${savings.monthlyCount} ${
              savings.monthlyCount === 1 ? 'plan' : 'plans'
            }`}
            title="Monthly saving"
          />
        ) : null}
      </View>

      <Hairline />

      <View className="w-full flex-row items-center justify-between gap-2">
        <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
          Total monthly
        </Text>
        <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-highlighted-text">
          <Numerals className="font-mulish-bold">
            {`${savings.hasDaily ? '≈ ' : ''}${rupees(savings.total)}`}
          </Numerals>
        </Text>
      </View>
    </View>
  );
}
