import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import type { ActivityOverview } from '@/lib/home/activity-model';
import { cn } from '@/lib/utils';
import { Sprout } from 'lucide-react-native';
import { Text, View } from 'react-native';

const RETURN_TEXT = {
  up: 'text-semantic-success',
  down: 'text-semantic-error',
  flat: 'text-text-primary',
} as const;

function Label({ children }: { children: string }) {
  return (
    <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
      {children}
    </Text>
  );
}

function Ledger({ model }: { model: ActivityOverview }) {
  return (
    <>
      <Label>Total value</Label>
      <Text
        className="font-mulish-bold text-mobile-heading-1 leading-[120%] text-text-primary"
        numberOfLines={1}
      >
        <Numerals className="font-mulish-bold">{model.totalValueText}</Numerals>
      </Text>

      <View className="mt-3 w-full flex-row border-t border-border-subtle pt-3">
        <View className="min-w-0 flex-1 gap-0.5 pr-3">
          <Label>Invested</Label>
          <Text
            className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary"
            numberOfLines={1}
          >
            <Numerals className="font-mulish-bold">
              {model.investedText}
            </Numerals>
          </Text>
        </View>
        <View className="w-px self-stretch bg-border-subtle" />
        <View className="min-w-0 flex-1 gap-0.5 pl-3">
          <Label>Total returns</Label>
          {model.returns ? (
            <Text
              className={cn(
                'font-mulish-bold text-mobile-heading-3 leading-[150%]',
                RETURN_TEXT[model.returns.tone],
              )}
              numberOfLines={1}
            >
              <Numerals className="font-mulish-bold">
                {model.returns.text}
              </Numerals>
              <Text
                className={cn(
                  'font-mulish text-mobile-tertiary-text',
                  RETURN_TEXT[model.returns.tone],
                )}
              >
                <Numerals>{` ${model.returns.pctText}`}</Numerals>
              </Text>
            </Text>
          ) : (
            <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-secondary">
              —
            </Text>
          )}
        </View>
      </View>
    </>
  );
}

function AllSet({ model }: { model: ActivityOverview }) {
  return (
    <View className="w-full flex-row items-center gap-3">
      <View className="size-16 items-center justify-center rounded-full bg-semantic-succ-bg">
        <NativeWindLucideIcon
          className="text-semantic-success"
          icon={Sprout}
          size={28}
        />
      </View>
      <View className="min-w-0 flex-1 gap-0.5">
        <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
          You&apos;re all set
        </Text>
        {model.firstDueText ? (
          <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
            Nothing to do. Your first payment leaves your bank on{' '}
            <Text className="font-mulish-bold text-text-primary">
              <Numerals className="font-mulish-bold">
                {model.firstDueText}
              </Numerals>
            </Text>
            .
          </Text>
        ) : null}
      </View>
    </View>
  );
}

function Rate({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit: string;
}) {
  return (
    <View className="min-w-0 flex-1 gap-0.5">
      <Label>{label}</Label>
      <Text
        className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary"
        numberOfLines={1}
      >
        <Numerals className="font-mulish-bold">{value}</Numerals>
        <Text className="font-mulish text-mobile-secondary-text text-text-secondary">
          {` ${unit}`}
        </Text>
      </Text>
    </View>
  );
}

/** Daily and monthly rates stay separate; only the combined line adds them. */
export function OverviewCard({ model }: { model: ActivityOverview }) {
  const hasRates = model.perDayText || model.perMonthOwnText;

  return (
    <View className="w-full rounded-2xl bg-bg-card px-4 py-4">
      {model.hasMoney ? <Ledger model={model} /> : <AllSet model={model} />}

      {hasRates ? (
        <View className="mt-3 w-full gap-2 border-t border-border-subtle pt-3">
          <View className="w-full flex-row items-stretch gap-3">
            {model.perDayText ? (
              <Rate label="Daily SIPs" unit="a day" value={model.perDayText} />
            ) : null}
            {model.perDayText && model.perMonthOwnText ? (
              <View className="w-px self-stretch bg-border-subtle" />
            ) : null}
            {model.perMonthOwnText ? (
              <Rate
                label="Monthly SIPs"
                unit="a month"
                value={model.perMonthOwnText}
              />
            ) : null}
          </View>
          {model.perMonthTotalText ? (
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
              About{' '}
              <Text className="font-mulish-bold text-text-primary">
                <Numerals className="font-mulish-bold">
                  {model.perMonthTotalText}
                </Numerals>
              </Text>{' '}
              leaves your bank each month
            </Text>
          ) : null}
        </View>
      ) : null}

      {model.moving ? (
        <View className="mt-3 w-full flex-row items-stretch gap-3 rounded-xl bg-semantic-info-bg p-3">
          <View className="w-1 rounded-full bg-semantic-info" />
          <View className="min-w-0 flex-1 gap-0.5">
            <Text
              className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary"
              numberOfLines={2}
            >
              <Numerals className="font-mulish-bold">
                {`${model.moving.amountText} of this is still getting invested`}
              </Numerals>
            </Text>
            <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
              <Numerals>
                {`across ${model.moving.orderCount} of your investments`}
              </Numerals>
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}
