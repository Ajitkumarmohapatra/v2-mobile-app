import { FundLogo } from '@/components/app/wealth/sip/fund-logo';
import { Chip } from '@/components/app/wealth/sip/invest/create/chip';
import { Button } from '@/components/ui-v2/button';
import { Card, CardExtension } from '@/components/ui-v2/card';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { useThemeColors } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { getOrderDetailsCopy } from '@/lib/wealth/order-details-copy';
import { SIP_SETUP_STEPS, type SipStageModel } from '@/lib/wealth/sip-stage';
import { formatSipAmount } from '@/lib/wealth/sip-summary';
import { ExternalLink, TrendingDown, TrendingUp } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

export interface SipOrderCardProps {
  fundName: string;
  alias?: string;
  assetClasses?: string[];
  goal?: string | null;
  amount: number;
  isSip: boolean;
  frequency: string;
  currentValue: number | null;
  investedValue: number | null;
  gainAmount: number | null;
  gainPercentage: number | null;
  nextPayment: string | null;
  setupStage: SipStageModel | null;
  checkingMandate?: boolean;
  onContinueSetup?: () => void;
  onOpenFund?: () => void;
}

function StatColumn({
  label,
  value,
  align = 'start',
}: {
  label: string;
  value: string;
  align?: 'start' | 'center' | 'end';
}) {
  return (
    <View
      className={cn(
        'flex-1',
        align === 'center'
          ? 'items-center'
          : align === 'end'
            ? 'items-end'
            : 'items-start',
      )}
    >
      <Text className="font-mulish-bold text-mobile-chip-text uppercase leading-[120%] text-text-secondary">
        {label}
      </Text>
      <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
        {value}
      </Text>
    </View>
  );
}

export function SipOrderCard({
  fundName,
  alias,
  assetClasses,
  goal,
  amount,
  isSip,
  frequency,
  currentValue,
  investedValue,
  gainAmount,
  gainPercentage,
  nextPayment,
  setupStage,
  checkingMandate = false,
  onContinueSetup,
  onOpenFund,
}: SipOrderCardProps) {
  const copy = getOrderDetailsCopy(isSip);
  const cadenceWord = frequency.toLowerCase() === 'daily' ? 'day' : 'month';
  const gainUp = (gainAmount ?? 0) >= 0;
  const showSetupProgress =
    isSip && setupStage?.state !== 'failed' && setupStage?.stage !== 'payment';
  const stopped = setupStage?.state === 'failed';
  const showMoney = !setupStage || stopped;
  const themeColors = useThemeColors();

  return (
    <Card
      bg="card"
      borderClassName="border-2"
      className="rounded-2xl"
      contentClassName="gap-4 py-4"
    >
      <View className="w-full flex-row items-start gap-2 px-4">
        <View className="rounded-full border border-text-highlighted-text p-1">
          <FundLogo fundName={fundName} size="lg" />
        </View>
        <View className="min-w-0 flex-1 gap-0.5">
          <Pressable
            accessibilityHint={
              onOpenFund ? "Opens this fund's details" : undefined
            }
            accessibilityRole={onOpenFund ? 'button' : 'text'}
            className="min-w-0 flex-row items-center gap-2"
            disabled={!onOpenFund}
            onPress={onOpenFund}
          >
            <Text
              className={cn(
                'min-w-0 shrink font-mulish-bold text-mobile-body-text leading-[150%] text-text-highlighted-text',
                onOpenFund && 'underline',
              )}
              numberOfLines={1}
            >
              {alias || fundName}
            </Text>
            {onOpenFund ? (
              <NativeWindLucideIcon
                className="text-text-highlighted-text"
                icon={ExternalLink}
                size={16}
              />
            ) : null}
          </Pressable>
          {assetClasses?.length ? (
            <Text
              className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary"
              numberOfLines={1}
            >
              {assetClasses.join('  |  ')}
            </Text>
          ) : null}
        </View>
        <Chip
          accessibilityRole="text"
          className="shrink-0 border border-border-strong bg-brand-accent/10 px-2 py-1"
          textClassName="text-center font-mulish-bold text-mobile-eyebrow-text uppercase leading-[120%] text-text-link"
        >
          {copy.cadenceChipLabel ?? frequency}
        </Chip>
      </View>
      {setupStage ? (
        <View className="w-full gap-3 px-4">
          {showSetupProgress ? (
            <View className="flex-row items-center justify-between">
              <Text className="font-mulish-bold text-mobile-tertiary-text uppercase leading-[150%] text-text-secondary">
                Step <Text className="font-mulish-bold">{setupStage.step}</Text>{' '}
                of <Text className="font-mulish-bold">{SIP_SETUP_STEPS}</Text>
              </Text>
              {checkingMandate ? (
                <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
                  Checking mandate…
                </Text>
              ) : null}
            </View>
          ) : null}
          <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
            {setupStage.label}
          </Text>
          <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
            <Numerals>{setupStage.subtext}</Numerals>
          </Text>
          {setupStage.ctaLabel && setupStage.route && onContinueSetup ? (
            <Button size="lg" widthStyle="fill" onPress={onContinueSetup}>
              {setupStage.ctaLabel}
            </Button>
          ) : null}
        </View>
      ) : null}
      {showMoney ? (
        <View className="w-full flex-row items-end justify-between gap-2 px-4">
          <View className="min-w-0 flex-1 gap-0.5">
            <Text className="font-mulish-bold text-mobile-chip-text uppercase leading-[120%] text-text-secondary">
              Current value
            </Text>
            {currentValue == null && !stopped ? (
              <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-secondary">
                {copy.awaitingFirstValue}
              </Text>
            ) : (
              <View className="flex-row items-baseline gap-1">
                <Text className="font-mulish-bold text-mobile-heading-1 leading-[120%] text-text-primary">
                  {formatSipAmount(currentValue)}
                </Text>
                {gainAmount != null && gainPercentage != null ? (
                  <View className="flex-row items-center gap-1">
                    <Text
                      className={cn(
                        'font-mulish-bold text-mobile-secondary-text leading-[150%]',
                        gainUp
                          ? 'text-semantic-success'
                          : 'text-semantic-error',
                      )}
                    >
                      {gainUp ? '+' : '-'}
                      {formatSipAmount(Math.abs(gainAmount))}
                    </Text>
                    <View className="h-3 w-px bg-border" />
                    <NativeWindLucideIcon
                      className={
                        gainUp ? 'text-semantic-success' : 'text-semantic-error'
                      }
                      icon={gainUp ? TrendingUp : TrendingDown}
                      size={12}
                    />
                    <Text
                      className={cn(
                        'font-mulish text-mobile-secondary-text leading-[150%]',
                        gainUp
                          ? 'text-semantic-success'
                          : 'text-semantic-error',
                      )}
                    >
                      {gainPercentage.toFixed(2)}%
                    </Text>
                  </View>
                ) : null}
              </View>
            )}
          </View>
          {goal ? (
            <View className="max-w-[45%] shrink-0 rounded-pill border-[0.5px] border-border bg-bg-page px-3 py-1">
              <Text
                className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-primary"
                numberOfLines={1}
              >
                {goal}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {showMoney ? (
        <View className="w-full gap-2 border-t border-border-subtle pt-2">
          <View className="w-full flex-row items-center justify-between px-4">
            <StatColumn
              label={copy.investedStatLabel}
              value={formatSipAmount(investedValue)}
            />
            <StatColumn
              align={copy.nextPaymentStatLabel ? 'center' : 'end'}
              label={copy.amountStatLabel ?? `${frequency} amount`}
              value={formatSipAmount(amount)}
            />
            {copy.nextPaymentStatLabel ? (
              <StatColumn
                align="end"
                label={copy.nextPaymentStatLabel}
                value={
                  stopped ? 'Stopped at' : (nextPayment ?? 'Not scheduled')
                }
              />
            ) : null}
          </View>
        </View>
      ) : null}
      <CardExtension bgColor={themeColors.bg.elevated}>
        <Text className="w-full py-2 text-center font-mulish text-mobile-body-text leading-[150%] text-text-primary">
          <Numerals>
            {stopped
              ? copy.summaryStopped(formatSipAmount(amount), cadenceWord)
              : setupStage
                ? copy.summarySetup(formatSipAmount(amount), cadenceWord)
                : copy.summaryLive(formatSipAmount(amount), cadenceWord)}
          </Numerals>
        </Text>
      </CardExtension>
    </Card>
  );
}
