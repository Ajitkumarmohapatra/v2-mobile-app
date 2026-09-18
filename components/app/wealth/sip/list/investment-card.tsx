import { FundLogo } from '@/components/app/wealth/sip/fund-logo';
import { Numerals } from '@/components/ui-v2/numerals';
import type { ActivityCard, ActivityDatebox } from '@/lib/home/activity-model';
import { cn } from '@/lib/utils';
import { Pressable, Text, View } from 'react-native';

function Datebox({ model }: { model: ActivityDatebox }) {
  if (model.kind === 'next') {
    return (
      <View className="min-w-14 items-center rounded-[10px] border border-border bg-bg-card px-2 py-1.5">
        <Text className="font-mulish-bold text-mobile-heading-3 leading-[120%] text-text-primary">
          <Numerals className="font-mulish-bold">{model.day}</Numerals>
        </Text>
        <Text className="font-mulish text-mobile-chip-text leading-[120%] text-text-secondary">
          {model.month}
        </Text>
      </View>
    );
  }
  return (
    <View
      className={cn(
        'min-w-14 items-center rounded-[10px] border px-2 py-2',
        model.bad
          ? 'border-semantic-error/30 bg-semantic-error-bg'
          : 'border-border-subtle bg-bg-elevated',
      )}
    >
      {model.lines.filter(Boolean).map((line, index) => (
        <Text
          key={index}
          className={cn(
            'font-mulish text-mobile-chip-text leading-[130%]',
            model.bad ? 'text-semantic-error' : 'text-text-secondary',
          )}
          numberOfLines={1}
        >
          <Numerals>{line}</Numerals>
        </Text>
      ))}
    </View>
  );
}

function InvestmentValue({
  label,
  value,
  second,
}: {
  label: string;
  value: string;
  second?: boolean;
}) {
  return (
    <View className={cn('min-w-0 flex-1 gap-0.5', second ? 'pl-3' : 'pr-3')}>
      <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
        {label}
      </Text>
      <Text
        className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary"
        numberOfLines={1}
      >
        <Numerals className="font-mulish-bold">{value}</Numerals>
      </Text>
    </View>
  );
}

export function InvestmentCard({
  card,
  onPress,
}: {
  card: ActivityCard;
  onPress: () => void;
}) {
  const isInactive = !card.collecting;

  return (
    <Pressable
      accessibilityRole="button"
      className="w-full rounded-2xl bg-bg-card p-3.5 active:opacity-80"
      onPress={onPress}
    >
      <View className="w-full flex-row items-center gap-2.5">
        <View
          className={cn(
            'aspect-square h-fit rounded-full border p-1',
            isInactive
              ? 'border-border-subtle'
              : 'border-text-highlighted-text',
          )}
        >
          <FundLogo fundName={card.fundHouse} size="lg" />
        </View>
        <View className="min-w-0 flex-1 gap-0.5">
          <Text
            className={cn(
              'font-mulish-bold text-mobile-body-text leading-[150%]',
              isInactive ? 'text-text-secondary' : 'text-text-primary',
            )}
            numberOfLines={1}
          >
            {card.displayName || card.name}
          </Text>
          <Text
            className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary"
            numberOfLines={1}
          >
            <Numerals>{card.metaPrefix}</Numerals>
            <Text className="font-mulish-bold text-text-primary">
              <Numerals className="font-mulish-bold">
                {card.amountText}
              </Numerals>
            </Text>
          </Text>
        </View>
        <Datebox model={card.datebox} />
      </View>

      {card.body.kind === 'wait' ? (
        <View className="mt-3 w-full flex-row items-center gap-2 border-t border-border-subtle pt-3">
          <View className="size-3.5 items-center justify-center rounded-full bg-semantic-success">
            <Text className="leading-none text-[9px] font-bold text-bg-card">
              ✓
            </Text>
          </View>
          <Text
            className="min-w-0 flex-1 font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary"
            numberOfLines={1}
          >
            All set
            {card.body.firstPaymentText ? (
              <>
                {' · first payment on '}
                <Text className="font-mulish-bold text-text-primary">
                  <Numerals className="font-mulish-bold">
                    {card.body.firstPaymentText}
                  </Numerals>
                </Text>
              </>
            ) : null}
          </Text>
        </View>
      ) : (
        <View className="mt-3 w-full flex-row border-t border-border-subtle pt-3">
          <InvestmentValue label="Invested" value={card.body.investedText} />
          <View className="w-px self-stretch bg-border-subtle" />
          <InvestmentValue
            label="Current"
            second
            value={card.body.currentText}
          />
        </View>
      )}

      {card.foot ? (
        <View className="mt-2.5 w-full border-t border-border-subtle pt-2.5">
          <Text
            className={cn(
              'font-mulish-bold text-mobile-tertiary-text leading-[150%]',
              card.foot.kind === 'moving'
                ? 'text-semantic-info'
                : card.foot.tone === 'up'
                  ? 'text-semantic-success'
                  : 'text-semantic-error',
            )}
            numberOfLines={1}
          >
            <Numerals className="font-mulish-bold">{card.foot.text}</Numerals>
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}
