import { router } from 'expo-router';
import { ChevronRight, RotateCw, Zap } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { sipDetailsRoute, wealthTransactionsRoute } from '@/lib/routes';
import { cn } from '@/lib/utils';
import type {
  ContextRow,
  ReturnsValue,
  TotalValueModel,
} from '@/lib/wealth/total-value-model';
import { isCompactScale } from '@/lib/wealth/total-value-model';

/** Shown in place of a figure the dashboard has not supplied. */
const UNKNOWN = '—';

/** Money that has left the bank with no units allotted yet. */
const UPDATING = 'Updating';

const rupees = (value: number): string =>
  `₹${Math.round(value).toLocaleString('en-IN')}`;

/**
 * Loss red for this card only.
 *
 * The card's surface is brand green in both colour schemes, so its foreground
 * cannot follow the theme. `semantic-error` is tuned for a light page — at
 * `#D92D20` it all but vanishes on the green. This is the dark-scheme error
 * value, the one in the palette that survives the surface.
 */
const LOSS_CLASS = 'text-[#F97171]';

/** Every small-caps label on the card is set identically. */
const LABEL_CLASS =
  'font-mulish text-mobile-tertiary-text uppercase leading-[150%] text-neutrals-white';

/**
 * Cell and hero sizes, chosen by glyph count rather than by value so a long
 * figure and a long word step down at the same point.
 */
const HERO_CLASS = {
  regular: 'text-mobile-heading-1 leading-[120%]',
  compact: 'text-mobile-heading-1 leading-[120%]',
} as const;

const CELL_CLASS = {
  regular: 'text-mobile-heading-3 leading-[150%]',
  compact: 'text-mobile-body-text leading-[150%]',
} as const;

const PERCENT_CLASS = {
  regular: 'text-mobile-secondary-text leading-[150%]',
  compact: 'text-mobile-tertiary-text leading-[150%]',
} as const;

const scale = <T extends Record<'regular' | 'compact', string>>(
  sizes: T,
  compact: boolean,
): string => (compact ? sizes.compact : sizes.regular);

function SectionLabel({ children }: { children: string }) {
  return <Text className={LABEL_CLASS}>{children}</Text>;
}

function HairlineHor() {
  return <View className="h-px w-full bg-neutrals-white/30" />;
}
function HairlineVert() {
  return <View className="h-full w-px bg-neutrals-white/30" />;
}
function StreakChip({ days }: { days: number }) {
  return (
    <View className="flex-row items-center gap-1 rounded-full bg-neutrals-white/75 px-1 py-0.5">
      <Text
        className={
          'font-mulish-bold text-mobile-tertiary-text leading-[150%] text-brand-secondary'
        }
      >
        🔥 {`${days} days`}
      </Text>
    </View>
  );
}

function heroText(hero: TotalValueModel['hero']): string {
  if (hero.kind === 'amount') return rupees(hero.value);
  if (hero.kind === 'updating') return UPDATING;
  return UNKNOWN;
}

/** The invested cell: one figure, always white, or a dash. */
function InvestedCell({
  invested,
  compact,
}: {
  invested: number | null;
  compact: boolean;
}) {
  return (
    <View className="min-w-0 flex-1 gap-2 pr-4">
      <SectionLabel>INVESTED</SectionLabel>
      <Text
        className={cn(
          'font-mulish-bold',
          scale(CELL_CLASS, compact),
          invested == null ? 'text-neutrals-white' : 'text-neutrals-white',
        )}
        numberOfLines={1}
      >
        {invested == null ? UNKNOWN : rupees(invested)}
      </Text>
    </View>
  );
}

/**
 * The returns cell — the only place on the card that carries colour.
 *
 * The hero stays white on a down day on purpose: a fallen value is not itself
 * bad news, and colouring it red turns an ordinary market movement into an
 * alarm. Flat is a legitimate reading too, so it gets no sign and no colour
 * rather than an apology.
 */
function ReturnsCell({
  returns,
  compact,
}: {
  returns: ReturnsValue;
  compact: boolean;
}) {
  if (returns.kind !== 'figures') {
    return (
      <View className="min-w-0 flex-1 gap-2 pl-4">
        <SectionLabel>RETURNS</SectionLabel>
        <Text
          className={cn(
            'font-mulish-bold text-neutrals-white',
            scale(CELL_CLASS, compact),
          )}
        >
          {returns.kind === 'updating' ? UPDATING : UNKNOWN}
        </Text>
      </View>
    );
  }

  const rupeeText = rupees(Math.abs(returns.amount));
  const percentText = Math.abs(returns.percent).toFixed(2);

  // Flat means flat on both readings. Judging it on the rupee figure alone
  // printed "₹0 −0.01%" — a figure the card called neutral next to a
  // percentage that disagreed with it.
  const isFlat = Math.round(returns.amount) === 0 && Number(percentText) === 0;
  const isPositive = (returns.amount || returns.percent) > 0;

  // A sub-rupee movement rounds to ₹0 and can carry no sign of its own, so the
  // percentage takes the sign over — otherwise a real loss reads as break-even.
  const amountCarriesSign = Math.round(returns.amount) !== 0;

  // Flat carries no colour at all: a 0.00% day is a legitimate reading, and
  // tinting it either way turns an ordinary flat market into a verdict.
  const toneClass = isFlat
    ? 'text-neutrals-white'
    : isPositive
      ? 'text-brand-accent'
      : LOSS_CLASS;
  const sign = isFlat || !amountCarriesSign ? '' : isPositive ? '+' : '−';
  const percentSign = isFlat || amountCarriesSign ? '' : isPositive ? '+' : '−';

  return (
    <View className="min-w-0 flex-1 gap-2 pl-4">
      <SectionLabel>RETURNS</SectionLabel>
      <View className="flex-row items-baseline gap-2">
        <Text
          className={cn(
            'font-mulish-bold',
            scale(CELL_CLASS, compact),
            toneClass,
          )}
          numberOfLines={1}
        >
          {`${sign}${rupeeText}`}
        </Text>
        <Text
          className={cn(
            'font-mulish opacity-70',
            scale(PERCENT_CLASS, compact),
            toneClass,
          )}
        >
          {`${percentSign}${percentText}%`}
        </Text>
      </View>
    </View>
  );
}

interface RowContent {
  text: string;
  /** Right-hand side: an amount, or a word that is itself the action. */
  trailing: string;
  onPress: () => void;
  /** Actions are tinted and read as something to do, not something to know. */
  isAction?: boolean;
}

function rowContent(row: ContextRow, onRetry: () => void): RowContent {
  switch (row.kind) {
    case 'failed':
      return {
        text: "Couldn't load your investments",
        trailing: 'Retry',
        isAction: true,
        onPress: () => {
          logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_RETRY, {
            is_terminal: false,
            source_row: 'failed',
          });
          onRetry();
        },
      };

    case 'settling':
      return {
        text: `${rupees(row.amount)} on the way`,
        trailing: 'Track',
        isAction: true,
        onPress: () => {
          logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_TRANSACTIONS_OPENED, {
            source_row: 'settling',
          });
          router.push(wealthTransactionsRoute());
        },
      };

    case 'paused':
      return {
        text: 'SIP paused',
        trailing: 'Resume',
        isAction: true,
        onPress: () => {
          logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_SIP_OPENED, {
            is_pending: false,
            source_row: 'paused',
          });
          router.push(sipDetailsRoute(row.sipId));
        },
      };

    case 'multiFund':
      return {
        // The count travels with the figure so an aggregate is never left
        // unattributed — the per-fund split lives in the list below the card.
        // Both wordings lead with the debit, because a bare "3 funds" beside a
        // rupee figure says nothing about what that figure is.
        text: row.when
          ? `Next debit · ${row.when.dayLabel} · ${row.fundCount} funds`
          : `Next debit · ${row.fundCount} funds`,
        trailing: rupees(row.amount),
        onPress: () => {
          logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_TRANSACTIONS_OPENED, {
            source_row: 'multi_fund',
          });
          router.push(wealthTransactionsRoute());
        },
      };

    default:
      return {
        text: row.when
          ? `Next debit · ${row.when.dayLabel}${
              row.when.timeLabel ? `, ${row.when.timeLabel}` : ''
            }`
          : 'Next debit',
        trailing: rupees(row.amount),
        onPress: () => {
          logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_TRANSACTIONS_OPENED, {
            source_row: 'next_debit',
          });
          router.push(wealthTransactionsRoute());
        },
      };
  }
}

function ContextRowView({
  row,
  onRetry,
}: {
  row: ContextRow;
  onRetry: () => void;
}) {
  const content = rowContent(row, onRetry);
  const tintClass = content.isAction
    ? 'text-brand-accent'
    : 'text-neutrals-white';

  return (
    <Pressable
      accessibilityRole="button"
      className="w-full flex-row items-center justify-between gap-2"
      onPress={content.onPress}
    >
      <Text
        className="min-w-0 flex-1 font-mulish-bold text-mobile-tertiary-text leading-[150%] text-neutrals-white/75"
        numberOfLines={1}
      >
        <Numerals className="font-mulish-bold">{content.text}</Numerals>
      </Text>
      <View className="flex-row items-center gap-1">
        <Text
          className={cn(
            'font-mulish-bold text-mobile-tertiary-text leading-[150%]',
            tintClass,
          )}
        >
          {content.trailing}
        </Text>
        <NativeWindLucideIcon
          className={tintClass}
          icon={row.kind === 'failed' ? RotateCw : ChevronRight}
          size={10}
        />
      </View>
    </Pressable>
  );
}

/**
 * Portfolio total value card.
 *
 * Purely presentational — every judgement about what is knowable lives in
 * `buildTotalValueModel`.
 */
export function TotalValueCard({
  model,
  onRetry,
}: {
  model: TotalValueModel;
  onRetry: () => void;
}) {
  const hero = heroText(model.hero);
  const compact = isCompactScale(hero);
  const heroDimmed = model.hero.kind !== 'amount';

  return (
    <View className="relative w-full gap-4 overflow-hidden rounded-small-card bg-brand-secondary p-4">
      {/*
        The watermark sits behind the figures, so it stays quiet enough that a
        stroke crossing the returns cell never competes with the number printed
        over it.
      */}
      <View
        className="absolute -right-[5%] bottom-0 top-[25%] justify-center opacity-10"
        pointerEvents="none"
      >
        <NativeWindLucideIcon
          className="rotate-[-10deg] text-brand-accent"
          fill="#9FE870"
          icon={Zap}
          size={260}
          strokeWidth={1}
        />
      </View>

      <View className="w-full gap-0">
        <View className="w-full flex-row items-center justify-between gap-2">
          <SectionLabel>TOTAL VALUE</SectionLabel>
          {model.streakDays == null ? null : (
            <StreakChip days={model.streakDays} />
          )}
        </View>
        <Text
          className={cn(
            'font-mulish-bold',
            scale(HERO_CLASS, compact),
            heroDimmed ? 'text-neutrals-white' : 'text-neutrals-white',
          )}
          numberOfLines={1}
        >
          {hero}
        </Text>
      </View>

      <HairlineHor />

      <View className="w-full flex-row items-stretch">
        <InvestedCell compact={compact} invested={model.invested} />
        <HairlineVert />
        <ReturnsCell compact={compact} returns={model.returns} />
      </View>

      {model.row ? (
        <>
          <HairlineHor />
          <ContextRowView onRetry={onRetry} row={model.row} />
        </>
      ) : null}
    </View>
  );
}
