import { Chip } from '@/components/app/wealth/sip/invest/create/chip';
import { Button } from '@/components/ui-v2/button';
import { Drawer } from '@/components/ui-v2/drawer';
import { SliderInput } from '@/components/ui-v2/input/slider-input';
import { MonthPicker } from '@/components/ui-v2/month-picker';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { haptics } from '@/lib/feedback';
import { parseIsoDate, toIsoDate } from '@/lib/utils/iso-date';
import {
  formatMonthsAhead,
  goalDisplayName,
  monthsToTarget,
  monthsUntil,
  requiredMonthly,
} from '@/lib/wealth/goal-progress';
import {
  DAILY_DEBITS_PER_MONTH,
  monthlyFor,
  type ProjectionCadence,
} from '@/lib/wealth/projection';
import { SIP_GOALS, sipGoalIdFromLabel } from '@/lib/wealth/sip-goals';
import { formatSipAmount } from '@/lib/wealth/sip-summary';
import { CalendarDays, ChevronDown, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

export interface GoalDraft {
  /** The goal label as the order stores it, e.g. `🏠 Home`. */
  goal: string;
  targetAmount: number;
  /** `YYYY-MM-DD` */
  targetDate: string;
}

export interface EditGoalDrawerProps {
  visible: boolean;
  onClose: () => void;
  /** Resolves once the goal is persisted; the sheet stays open on rejection. */
  onSave: (draft: GoalDraft) => Promise<void>;
  saving?: boolean;
  /** Why the last save failed, shown above the buttons. */
  error?: string | null;
  value: GoalDraft;
  currentValue: number | null;
  /** Per-instalment amount and cadence, for the "at this pace" line. */
  instalment: number;
  cadence: ProjectionCadence;
}

// RNGH's root defaults to `flex: 1`, a zero basis inside content-sized parents.
const GESTURE_ROOT_STYLE = {
  width: '100%',
  flexGrow: 0,
  flexShrink: 0,
  flexBasis: 'auto',
} as const;

const AMOUNT_RANGE = { min: 50_000, max: 10_000_000, step: 50_000 };
const QUICK_AMOUNTS = [100_000, 500_000, 1_000_000];
const QUICK_YEARS = [3, 5, 8];

function yearsFromNow(years: number): string {
  const now = new Date();
  return toIsoDate(new Date(now.getFullYear() + years, now.getMonth(), 1));
}

function monthYear(iso: string): string {
  const date = parseIsoDate(iso);
  return date ? formatMonthsAhead(0, date) : '—';
}

const CARD_CLASS =
  'w-full gap-4 rounded-xl border-[0.5px] border-border-subtle bg-bg-card p-4';
const LABEL_CLASS =
  'font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary';

export function EditGoalDrawer({
  visible,
  onClose,
  onSave,
  saving = false,
  error,
  value,
  currentValue,
  instalment,
  cadence,
}: EditGoalDrawerProps) {
  const [goalId, setGoalId] = useState(sipGoalIdFromLabel(value.goal));
  const [amount, setAmount] = useState(value.targetAmount);
  const [date, setDate] = useState(value.targetDate);
  const [dateOpen, setDateOpen] = useState(false);

  // Re-seed only when the sheet opens: a cancelled edit must not leak into the
  // next one, but a parent re-render mid-edit must not wipe the user's input.
  // Adjusted during render so the opening frame already shows the seed.
  const { goal, targetAmount, targetDate } = value;
  const seedKey = visible ? `${goal}|${targetAmount}|${targetDate}` : null;
  const [seededKey, setSeededKey] = useState(seedKey);
  if (seededKey !== seedKey) {
    setSeededKey(seedKey);
    if (seedKey !== null) {
      setGoalId(sipGoalIdFromLabel(goal));
      setAmount(targetAmount);
      setDate(targetDate);
      setDateOpen(false);
    }
  }

  const holdings = Math.max(0, currentValue ?? 0);
  const monthly = monthlyFor(cadence, instalment);
  const paceMonths = monthsToTarget(holdings, monthly, amount);
  const targetDay = parseIsoDate(date);
  const needMonthly = targetDay
    ? requiredMonthly(holdings, amount, monthsUntil(targetDay))
    : null;
  const needInstalment =
    needMonthly == null
      ? null
      : cadence === 'daily'
        ? needMonthly / DAILY_DEBITS_PER_MONTH
        : needMonthly;
  const cadenceWord = cadence === 'daily' ? 'day' : 'month';

  const paceLine =
    paceMonths == null
      ? `At ${formatSipAmount(instalment)} a ${cadenceWord} this goal is more than 50 years out.`
      : paceMonths === 0
        ? `You have already reached ${formatSipAmount(amount)}.`
        : `At ${formatSipAmount(instalment)} a ${cadenceWord} you'd reach ${formatSipAmount(amount)} around ${formatMonthsAhead(paceMonths)}.`;
  const needLine =
    needInstalment == null
      ? null
      : needInstalment <= 0
        ? `Your current holdings get there by ${monthYear(date)} on their own.`
        : `To hit ${monthYear(date)} you'd need about ${formatSipAmount(Math.ceil(needInstalment))} a ${cadenceWord}.`;

  const selectedGoal = SIP_GOALS.find((option) => option.id === goalId);
  const canSave = Boolean(selectedGoal) && amount > 0 && Boolean(targetDay);

  return (
    <Drawer
      backdropClassName="bg-black/40"
      blurIntensity={18}
      bottomClearance={0}
      className="rounded-t-3xl bg-bg-page"
      contentClassName="gap-4 px-4 pb-0 pt-2"
      footer={
        <View className="w-full gap-3 px-4 pb-4 pt-4">
          {error ? (
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-semantic-error">
              {error}
            </Text>
          ) : null}
          <View className="w-full flex-row gap-3">
            <View className="flex-1">
              <Button
                size="lg"
                status={saving ? 'disabled' : 'default'}
                variant="secondary"
                widthStyle="fill"
                onPress={onClose}
              >
                Cancel
              </Button>
            </View>
            <View className="flex-1">
              <Button
                size="lg"
                status={saving ? 'loading' : canSave ? 'default' : 'disabled'}
                widthStyle="fill"
                onPress={() => {
                  if (!selectedGoal) return;
                  void onSave({
                    goal: selectedGoal.label,
                    targetAmount: amount,
                    targetDate: date,
                  });
                }}
              >
                Save goal
              </Button>
            </View>
          </View>
        </View>
      }
      maxHeight="screen-safe"
      dismissable={!saving}
      open={visible}
      padding="custom"
      radius="custom"
      variant="custom"
      onClose={onClose}
    >
      <View className="w-full gap-0.5">
        <Text className="font-mulish-bold text-mobile-heading-2 leading-[120%] text-text-primary">
          Edit goal
        </Text>
        <Text className={LABEL_CLASS}>What is this money for?</Text>
      </View>

      <View className="w-full flex-row flex-wrap gap-2">
        {SIP_GOALS.map((goal) => (
          <Chip
            key={goal.id}
            className="px-4 py-2.5"
            selected={goal.id === goalId}
            textClassName="font-mulish-bold text-mobile-body-text"
            onPress={() => {
              haptics.selection();
              setGoalId(goal.id);
            }}
          >
            {goalDisplayName(goal.label)}
          </Chip>
        ))}
      </View>

      <View className={CARD_CLASS}>
        <View className="gap-1">
          <Text className={LABEL_CLASS}>Target amount</Text>
          <Text className="font-mulish-bold text-mobile-heading-1 leading-[120%] text-text-primary">
            {formatSipAmount(amount)}
          </Text>
        </View>
        {/* Android: RNGH gestures inside a Modal need a root inside it. */}
        <GestureHandlerRootView style={GESTURE_ROOT_STYLE}>
          <SliderInput
            accessibilityLabel="Adjust your target amount"
            fillClassName="bg-brand-accent"
            max={AMOUNT_RANGE.max}
            min={AMOUNT_RANGE.min}
            showValue={false}
            size="sm"
            step={AMOUNT_RANGE.step}
            thumbClassName="bg-brand-accent"
            trackClassName="bg-bg-elevated"
            value={Math.min(
              Math.max(amount, AMOUNT_RANGE.min),
              AMOUNT_RANGE.max,
            )}
            onValueChange={setAmount}
          />
        </GestureHandlerRootView>
        <View className="w-full flex-row gap-2">
          {QUICK_AMOUNTS.map((quick) => (
            <Chip
              key={quick}
              className="flex-1 px-2 py-2.5"
              selected={quick === amount}
              textClassName="font-mulish-bold text-mobile-body-text"
              onPress={() => {
                haptics.selection();
                setAmount(quick);
              }}
            >
              {formatSipAmount(quick)}
            </Chip>
          ))}
        </View>
      </View>

      <View className={CARD_CLASS}>
        <View className="gap-1">
          <Text className={LABEL_CLASS}>Reach it by</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: dateOpen }}
            className="w-full flex-row items-center gap-3"
            onPress={() => setDateOpen((open) => !open)}
          >
            <NativeWindLucideIcon
              className="text-brand-secondary"
              icon={CalendarDays}
              size={22}
            />
            <Text className="min-w-0 flex-1 font-mulish-bold text-mobile-heading-2 leading-[120%] text-text-primary">
              {monthYear(date)}
            </Text>
            <NativeWindLucideIcon
              className="text-text-secondary"
              icon={dateOpen ? ChevronDown : ChevronRight}
              size={20}
            />
          </Pressable>
        </View>
        {dateOpen ? (
          <MonthPicker
            value={targetDay}
            onChange={(picked) => {
              setDate(toIsoDate(picked));
              setDateOpen(false);
            }}
          />
        ) : null}
        <View className="w-full flex-row gap-2">
          {QUICK_YEARS.map((years) => {
            const iso = yearsFromNow(years);
            return (
              <Chip
                key={years}
                className="flex-1 px-2 py-2.5"
                selected={iso.slice(0, 7) === date.slice(0, 7)}
                textClassName="font-mulish-bold text-mobile-body-text"
                onPress={() => {
                  haptics.selection();
                  setDate(iso);
                  setDateOpen(false);
                }}
              >
                {`In ${years} yrs`}
              </Chip>
            );
          })}
        </View>
        <Text className={LABEL_CLASS}>
          <Numerals>{needLine ? `${paceLine} ${needLine}` : paceLine}</Numerals>
        </Text>
      </View>
    </Drawer>
  );
}
