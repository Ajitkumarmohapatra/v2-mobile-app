import {
  TransactionTone,
  WithdrawalPhase,
  type WealthTransactionDetail,
  type WithdrawalDetailPart,
} from '@/api/types/wealth';
import { TransactionDetailRows } from '@/components/app/wealth/transactions/detail/transaction-detail-rows';
import { TransactionTimeline } from '@/components/app/wealth/transactions/detail/transaction-timeline';
import { RetryNotice } from '@/components/app/wealth/withdraw/retry-notice';
import { SectionCard } from '@/components/app/wealth/withdraw/section-card';
import { Badge } from '@/components/ui-v2/badge';
import { Button } from '@/components/ui-v2/button';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import type { TransactionDetailView } from '@/hooks/wealth/transactions/useTransactionDetail';
import { cn } from '@/lib/utils';
import { toneChipClass, toneTextClass } from '@/lib/wealth/transaction-display';
import {
  folioPartKey,
  withdrawalDetailRows,
  withdrawalPartRows,
  withdrawalPayoutPresentation,
  withdrawalPresentation,
  type WithdrawalPayoutPresentation,
  type WithdrawalPresentation,
} from '@/lib/wealth/withdrawal-detail';
import {
  Check,
  ChevronRight,
  CircleAlert,
  Hourglass,
  Info,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import { Text, View } from 'react-native';

interface HeroPalette {
  icon: LucideIcon;
  ringClass: string;
  circleClass: string;
  iconClass: string;
  titleClass: string;
  badgeClass: string;
  badgeTextClass: string;
}

const ACCEPTED_HERO_PALETTE: HeroPalette = {
  icon: Check,
  ringClass: 'bg-brand-secondary/10',
  circleClass: 'bg-brand-secondary',
  iconClass: 'text-neutrals-white',
  titleClass: 'text-brand-secondary',
  badgeClass: 'bg-brand-secondary px-4 py-2',
  badgeTextClass: 'text-neutrals-white',
};

function toneIcon(tone: TransactionTone | null): LucideIcon {
  if (tone === TransactionTone.ERROR) return X;
  if (tone === TransactionTone.WARNING) return CircleAlert;
  return Hourglass;
}

function heroPalette(presentation: WithdrawalPresentation): HeroPalette {
  if (presentation.isAccepted) return ACCEPTED_HERO_PALETTE;
  const chipClass = toneChipClass(presentation.tone);
  const textClass = toneTextClass(presentation.tone);
  return {
    icon: toneIcon(presentation.tone),
    ringClass: chipClass,
    circleClass: chipClass,
    iconClass: textClass,
    titleClass: textClass,
    badgeClass: chipClass,
    badgeTextClass: textClass,
  };
}

function WithdrawalStatusHero({
  presentation,
  summary,
}: {
  presentation: WithdrawalPresentation;
  summary: string;
}) {
  const palette = heroPalette(presentation);
  return (
    <View className="w-full items-center gap-3 pt-2">
      <View
        className={cn(
          'size-24 items-center justify-center rounded-full p-3',
          palette.ringClass,
        )}
      >
        <View
          className={cn(
            'size-full items-center justify-center rounded-full',
            palette.circleClass,
          )}
        >
          <NativeWindLucideIcon
            icon={palette.icon}
            size={36}
            strokeWidth={3}
            className={palette.iconClass}
          />
        </View>
      </View>
      <Text
        className={cn(
          'text-center font-mulish-bold text-mobile-heading-1',
          palette.titleClass,
        )}
      >
        {presentation.title}
      </Text>
      <Text className="text-center font-mulish text-mobile-body-text text-text-secondary">
        <Numerals>{summary}</Numerals>
      </Text>
      <Badge
        variant="custom"
        size="sm"
        className={palette.badgeClass}
        textClassName={palette.badgeTextClass}
      >
        {presentation.badge}
      </Badge>
    </View>
  );
}

function PayoutSummary({ payout }: { payout: WithdrawalPayoutPresentation }) {
  return (
    <>
      <Text className="font-mulish-bold text-mobile-body-text text-text-secondary">
        {payout.label}
      </Text>
      <Text className="font-mulish-bold text-mobile-heading-1 text-text-primary">
        <Numerals className="font-mulish-bold">{payout.value}</Numerals>
      </Text>
      {payout.subtitle ? (
        <Text className="font-mulish text-mobile-secondary-text text-text-secondary">
          <Numerals>{payout.subtitle}</Numerals>
        </Text>
      ) : null}
    </>
  );
}

function SettledSummary({
  headline,
  subText,
}: {
  headline: string;
  subText: string | null;
}) {
  return (
    <>
      <Text className="font-mulish-bold text-mobile-heading-3 text-text-primary">
        <Numerals className="font-mulish-bold">{headline}</Numerals>
      </Text>
      {subText ? (
        <Text className="font-mulish text-mobile-secondary-text text-text-secondary">
          <Numerals>{subText}</Numerals>
        </Text>
      ) : null}
    </>
  );
}

function NextStepGuidance({ detail }: { detail: WealthTransactionDetail }) {
  const hasGuidance = Boolean(detail.actionBody || detail.failureReason);
  if (!hasGuidance) return null;
  return (
    <View className="gap-1 border-t border-border-subtle pt-3">
      {detail.actionTitle ? (
        <Text className="font-mulish-bold text-mobile-body-text text-text-primary">
          {detail.actionTitle}
        </Text>
      ) : null}
      <Text className="font-mulish text-mobile-secondary-text text-text-secondary">
        {detail.actionBody ?? detail.failureReason}
      </Text>
    </View>
  );
}

function BalanceHoldNote({ amount }: { amount: string }) {
  return (
    <View className="w-full flex-row items-start gap-3 rounded-small-card bg-bg-card p-4">
      <NativeWindLucideIcon
        icon={Info}
        size={18}
        className="text-brand-secondary"
      />
      <Text className="min-w-0 flex-1 font-mulish text-mobile-secondary-text text-text-secondary">
        Your available balance is reduced by{' '}
        <Text className="font-mulish-bold text-text-primary">
          <Numerals className="font-mulish-bold">{amount}</Numerals>
        </Text>{' '}
        while this withdrawal is in progress.
      </Text>
    </View>
  );
}

function FolioBreakdown({
  parts,
  onCopied,
}: {
  parts: WithdrawalDetailPart[];
  onCopied: (field: string) => void;
}) {
  return (
    <SectionCard title="Withdrawal from folios" cornerRadius="large-card">
      {parts.map((part, index) => (
        <View key={folioPartKey(part, index)} className="gap-2">
          <TransactionDetailRows
            rows={withdrawalPartRows(part)}
            onCopied={onCopied}
          />
          {part.failureReason ? (
            <Text className="font-mulish text-mobile-secondary-text text-semantic-error">
              {part.failureReason}
            </Text>
          ) : null}
        </View>
      ))}
    </SectionCard>
  );
}

export function WithdrawalTransactionDetails({
  view,
  isRefetching,
  refreshError,
  onRefresh,
  onSupport,
  onCopied,
  onNewWithdrawal,
}: {
  view: TransactionDetailView;
  isRefetching: boolean;
  refreshError: string | null;
  onRefresh: () => void;
  onSupport: () => void;
  onCopied: (field: string) => void;
  onNewWithdrawal: () => void;
}) {
  const { detail } = view;
  const presentation = withdrawalPresentation(detail);
  const payout = withdrawalPayoutPresentation(detail);
  const parts = detail.parts ?? [];
  const isNotAccepted = detail.phase === WithdrawalPhase.NOT_ACCEPTED;
  const isReversed = detail.phase === WithdrawalPhase.REVERSED;
  const shouldShowBalanceHold = presentation.isOpen && detail.moneyDebited;

  return (
    <>
      <WithdrawalStatusHero
        presentation={presentation}
        summary={`${view.amount} · from ${view.withdrawalSource}`}
      />

      <SectionCard
        cornerRadius="large-card"
        className="gap-2 border border-border-accent/20"
      >
        {payout ? (
          <PayoutSummary payout={payout} />
        ) : (
          <SettledSummary headline={view.headline} subText={detail.subText} />
        )}
        <NextStepGuidance detail={detail} />
        {isNotAccepted ? (
          <Button onPress={onNewWithdrawal} widthStyle="fill">
            Try again
          </Button>
        ) : null}
        {isReversed ? (
          <>
            <Text className="font-mulish text-mobile-secondary-text text-text-secondary">
              Contact support to check this reversal before starting another
              withdrawal.
            </Text>
            <Button variant="outline" onPress={onSupport} widthStyle="fill">
              Contact support
            </Button>
          </>
        ) : null}
      </SectionCard>

      {shouldShowBalanceHold ? <BalanceHoldNote amount={view.amount} /> : null}

      <SectionCard
        title="Where your money is"
        cornerRadius="large-card"
        className="gap-2"
      >
        {view.timeline.length ? (
          <TransactionTimeline items={view.timeline} variant="withdrawal" />
        ) : (
          <Text className="font-mulish text-mobile-secondary-text text-text-secondary">
            The latest timeline is not available yet.
          </Text>
        )}
        <View className="mt-2 border-t border-border-subtle pt-2">
          <Button
            variant="link"
            size="sm"
            justify="start"
            icon={ChevronRight}
            onPress={onSupport}
            className="px-0"
            textClassName="text-mobile-secondary-text"
          >
            Something wrong? Talk to us
          </Button>
        </View>
      </SectionCard>

      {refreshError ? (
        <RetryNotice
          message={refreshError}
          isRetrying={isRefetching}
          onRetry={onRefresh}
          className="w-full rounded-small-card bg-bg-card p-4"
          messageClassName="text-semantic-error"
        />
      ) : null}

      <SectionCard title="Details" cornerRadius="large-card">
        <TransactionDetailRows
          rows={withdrawalDetailRows(detail, view.withdrawalSource)}
          onCopied={onCopied}
        />
      </SectionCard>

      {parts.length ? (
        <FolioBreakdown parts={parts} onCopied={onCopied} />
      ) : null}

      <Text className="text-center font-mulish text-mobile-secondary-text text-text-secondary">
        Paid by the fund house straight to your bank.
      </Text>
    </>
  );
}
