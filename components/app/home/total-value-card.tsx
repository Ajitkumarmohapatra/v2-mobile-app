import { allocationColor } from '@/components/app/home/allocation-donut';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui-v2/accordion';
import { Card, CardExtension } from '@/components/ui-v2/card';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { useThemeColors } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type {
  AmountValue,
  PortfolioProjection,
  TotalValueModel,
} from '@/lib/wealth/total-value-model';
import { TrendingDown, TrendingUp } from 'lucide-react-native';
import { Text, View } from 'react-native';

const UNKNOWN = '—';

/** Temporary until portfolio allocation is available from the dashboard API. */
const MOCK_ALLOCATION = [
  { label: 'Stocks', percent: 36 },
  { label: 'FD', percent: 29 },
  { label: 'Gold', percent: 25 },
  { label: 'Others', percent: 10 },
] as const;

function rupees(value: number): string {
  return `₹${Math.round(Math.abs(value)).toLocaleString('en-IN')}`;
}

/** An amount the backend has not supplied reads as ₹0, never as a dash. */
function amountText(value: AmountValue): string {
  return rupees(value.kind === 'amount' ? value.value : 0);
}

function percent(value: number): string {
  return `${value.toLocaleString('en-IN', {
    maximumFractionDigits: 2,
  })}%`;
}

function signedRupees(value: number): string {
  if (Math.round(value) === 0) return rupees(0);
  return `${value > 0 ? '+' : '−'} ${rupees(value)}`;
}

function EarningsChip({ returns }: { returns: AmountValue }) {
  if (returns.kind !== 'amount') return null;

  const rounded = Math.round(returns.value);
  const positive = rounded > 0;
  const negative = rounded < 0;
  const toneClass = positive
    ? 'text-text-link'
    : negative
      ? 'text-semantic-error'
      : 'text-text-secondary';

  return (
    <View
      className={cn(
        'flex-row items-center gap-2 rounded-lg px-2 py-1',
        positive
          ? 'bg-semantic-succ-bg'
          : negative
            ? 'bg-semantic-error-bg'
            : 'bg-bg-chip',
      )}
    >
      {positive || negative ? (
        <NativeWindLucideIcon
          className={toneClass}
          icon={positive ? TrendingUp : TrendingDown}
          size={16}
          strokeWidth={2}
        />
      ) : null}
      <Text
        className={cn(
          'font-mulish-bold text-mobile-heading-3 leading-150',
          toneClass,
        )}
      >
        <Numerals className="font-mulish-bold">
          {rounded === 0
            ? 'No change'
            : `${rupees(returns.value)} ${positive ? 'earned' : 'down'}`}
        </Numerals>
      </Text>
    </View>
  );
}

function InvestedCell({ invested }: { invested: AmountValue }) {
  return (
    <View className="min-w-0 flex-1 gap-1 border-r border-border p-3 pr-4">
      <Text className="font-mulish text-mobile-secondary-text leading-150 text-text-secondary">
        Invested
      </Text>
      <Text
        className="font-mulish-bold text-mobile-heading-3 leading-150 text-text-highlighted-text"
        numberOfLines={1}
      >
        {amountText(invested)}
      </Text>
    </View>
  );
}

function XirrCell({ xirr }: { xirr: number | null }) {
  const rounded = xirr == null ? 0 : Number(xirr.toFixed(2));
  const positive = rounded > 0;
  const negative = rounded < 0;
  const toneClass = positive
    ? 'text-text-link'
    : negative
      ? 'text-semantic-error'
      : 'text-text-primary';

  return (
    <View className="min-w-0 flex-1 gap-1 border-l border-border p-3 pl-4">
      <View className="flex-row items-center gap-1">
        <Text className="font-mulish text-mobile-secondary-text leading-150 text-text-secondary">
          XIRR (annualised)
        </Text>
        {/* <NativeWindLucideIcon
          className="text-text-secondary"
          icon={Info}
          size={12}
        /> */}
      </View>
      <View className="flex-row items-center gap-space-8">
        {xirr != null && rounded !== 0 ? (
          <NativeWindLucideIcon
            className={toneClass}
            icon={positive ? TrendingUp : TrendingDown}
            size={16}
          />
        ) : null}
        <Text
          className={cn(
            'font-mulish-bold text-mobile-heading-3 leading-150',
            toneClass,
          )}
          numberOfLines={1}
        >
          {xirr == null ? UNKNOWN : percent(xirr)}
        </Text>
      </View>
    </View>
  );
}

function AllocationSection() {
  return (
    <View className="w-full gap-2">
      <Text className="font-mulish-extrabold text-mobile-eyebrow-text uppercase leading-150 tracking-wide text-text-secondary">
        Allocation
      </Text>
      <View className="w-full flex-row  flex-wrap gap-y-1 rounded-xl border border-border px-3 py-3">
        {MOCK_ALLOCATION.map((item, index) => (
          <View
            key={item.label}
            className={cn(
              'w-1/2 flex-row items-center gap-2',
              index % 2 === 0 ? 'pr-4' : 'pl-4',
            )}
          >
            <View
              className="size-2.5 rounded-pill"
              style={{ backgroundColor: allocationColor(item.label) }}
            />
            <Text className="min-w-0 flex-1 font-mulish text-mobile-body-text leading-150 text-text-secondary">
              {item.label}
            </Text>
            <Text className="font-mulish-bold text-mobile-body-text leading-150 text-text-primary">
              {`${item.percent}%`}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function ProjectionRow({
  label,
  value,
  emphasize = false,
}: {
  label: string;
  value: string;
  emphasize?: boolean;
}) {
  return (
    <View className="w-full flex-row items-center justify-between gap-space-16">
      <Text
        className={cn(
          'min-w-0 flex-1 text-mobile-secondary-text leading-150',
          emphasize
            ? 'font-mulish-bold text-text-primary'
            : 'font-mulish text-text-secondary',
        )}
      >
        <Numerals>{label}</Numerals>
      </Text>
      <Text
        className={cn(
          'shrink-0 font-mulish-bold text-mobile-secondary-text leading-150',
          emphasize ? 'text-text-highlighted-text' : 'text-text-primary',
        )}
      >
        {value}
      </Text>
    </View>
  );
}

function ProjectionCard({ projection }: { projection: PortfolioProjection }) {
  const rateLabel = `Growth at ${percent(projection.ratePercent)} p.a.`;

  return (
    <Accordion size="custom" variant="custom">
      <AccordionItem className="bg-bg-elevated" value="projection">
        <AccordionTrigger
          accessibilityLabel="Twelve-month portfolio projection"
          className=" bg-none p-3"
        >
          <View className="w-full flex-row items-center justify-between gap-space-12">
            <Text className="min-w-0 flex-1 font-mulish-bold text-mobile-body-text leading-150 text-text-secondary">
              In 12 months, you could have
            </Text>
            <Text
              className="shrink-0 font-mulish-bold text-mobile-body-text leading-150 text-text-highlighted-text"
              numberOfLines={1}
            >
              {rupees(projection.total)}
            </Text>
          </View>
        </AccordionTrigger>

        <AccordionContent
          className="border-collapse border-t border-dashed border-border-strong"
          innerClassName="gap-4 p-4"
        >
          <ProjectionRow
            label="Value today"
            value={rupees(projection.currentValue)}
          />
          <ProjectionRow
            label="You'll add over 12 months"
            value={signedRupees(projection.contributions)}
          />
          <ProjectionRow
            label={rateLabel}
            value={signedRupees(projection.growth)}
          />
          <View className="w-full border-t border-border-strong" />
          <ProjectionRow
            emphasize
            label="Projected total"
            value={rupees(projection.total)}
          />
          <Text className="font-mulish-regular-italic text-mobile-tertiary-text leading-150 text-text-secondary">
            *Your one-time is counted in current value, we don&apos;t assume
            you&apos;ll add another. Illustrative only; mutual funds are subject
            to market risk and returns aren&apos;t guaranteed.
          </Text>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

/** Invest-home portfolio overview, backed by the portfolio summary and live SIPs. */
export function TotalValueCard({ model }: { model: TotalValueModel }) {
  const themeColors = useThemeColors();

  return (
    <Card
      bg="card"
      className=" rounded-xl "
      contentClassName="gap-4 px-4 py-4  rounded-xl "
    >
      <View className="w-full gap-2">
        <Text className="font-mulish-extrabold text-mobile-eyebrow-text uppercase leading-150 text-text-secondary">
          Total value
        </Text>
        <View className="w-full flex-row flex-wrap items-center gap-2">
          <Text
            className="font-mulish-bold text-mobile-h1-nos-only leading-120 text-text-primary"
            numberOfLines={1}
          >
            {amountText(model.totalValue)}
          </Text>
          {model.returns.kind === 'amount' &&
          Math.round(model.returns.value) !== 0 ? (
            <EarningsChip returns={model.returns} />
          ) : null}
        </View>
      </View>

      <View className="w-full flex-row  items-center justify-center -space-x-[10px] overflow-hidden rounded-xl border border-border">
        <InvestedCell invested={model.invested} />
        <XirrCell xirr={model.xirr} />
      </View>
      <AllocationSection />
      {model.projection ? (
        <CardExtension
          className=" rounded-xl  rounded-b-xl"
          bgColor={themeColors.bg.elevated}
        >
          <ProjectionCard projection={model.projection} />
        </CardExtension>
      ) : null}
    </Card>
  );
}
