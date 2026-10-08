import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  userProfileQueryOptions,
  useUpdateUserMutation,
} from '@/api/queries/user/useUsersQueries';
import { IncomeSlab } from '@/api/types/user.types';
import { McqButton } from '@/components/app/wealth/sip/mcq-button';
import { Button } from '@/components/ui-v2/button';
import { Card } from '@/components/ui-v2/card';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { haptics } from '@/lib/feedback';
import { useThemeColors } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { INCOME_SLAB_SUGGESTED_DAILY_AMOUNT } from '@/lib/wealth/income-suggestion';
import { useUserStore } from '@/store/user/useUsersStore';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

const INCOME_OPTION_ROWS: { slab: IncomeSlab; label: string }[][] = [
  [
    { slab: IncomeSlab.UPTO_RS_5_LAKHS, label: '< 5L' },
    { slab: IncomeSlab.RS_5_LAKHS_TO_RS_10_LAKHS, label: '5 - 10L' },
  ],
  [
    { slab: IncomeSlab.RS_10_LAKHS_TO_RS_25_LAKHS, label: '10 - 25L' },
    { slab: IncomeSlab.ABOVE_RS_25_LAKHS, label: '> 25L' },
  ],
];

const DEFAULT_DAYS_PER_MONTH = 30;

function isIncomeSlab(value: string | null | undefined): value is IncomeSlab {
  return (
    !!value &&
    (Object.values(IncomeSlab) as string[]).includes(value as IncomeSlab)
  );
}

export interface IncomeSuggestionCardProps {
  currentAmount: number;
  mode?: 'daily' | 'monthly' | 'lumpsum';
  /** User's stored `incomeSlab` from additional details, if any. */
  initialIncomeSlab?: string | null;
  /** Called with the suggested amount for the selected investment mode when the user taps "Use this". */
  onUseSuggestion: (amount: number) => void;
  daysPerMonth?: number;
  defaultExpanded?: boolean;
  className?: string;
}

/** "Not sure how much to invest?" — income slab → suggested daily amount. */
export function IncomeSuggestionCard({
  currentAmount,
  mode = 'daily',
  initialIncomeSlab,
  onUseSuggestion,
  daysPerMonth = DEFAULT_DAYS_PER_MONTH,
  defaultExpanded = true,
  className,
}: IncomeSuggestionCardProps) {
  const themeColors = useThemeColors();
  const userId = useUserStore((state) => state.user?.id);
  const queryClient = useQueryClient();
  const updateUser = useUpdateUserMutation();
  const savingRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [pendingIncomeSlab, setPendingIncomeSlab] = useState<IncomeSlab | null>(
    null,
  );
  const incomeSlab =
    pendingIncomeSlab ??
    (isIncomeSlab(initialIncomeSlab)
      ? initialIncomeSlab
      : IncomeSlab.UPTO_RS_5_LAKHS);

  const selectIncomeSlab = async (nextSlab: IncomeSlab) => {
    if (savingRef.current || !userId) return;
    logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_INVEST_AMOUNT_INCOME_SELECTED, {
      option_index:
        INCOME_OPTION_ROWS.flat().findIndex(
          (option) => option.slab === nextSlab,
        ) + 1,
      suggested_daily_amount: INCOME_SLAB_SUGGESTED_DAILY_AMOUNT[nextSlab],
      is_already_saved: nextSlab === initialIncomeSlab,
      investment_mode: mode,
    });
    if (nextSlab === initialIncomeSlab) {
      setPendingIncomeSlab(null);
      setSaveError(null);
      return;
    }
    haptics.selection();
    setPendingIncomeSlab(nextSlab);
    setSaveError(null);
    savingRef.current = true;
    setSaving(true);
    try {
      const updated = await updateUser.mutateAsync({
        id: userId,
        data: { incomeSlab: nextSlab },
      });
      if (!updated) {
        await queryClient.fetchQuery({
          ...userProfileQueryOptions(queryClient, userId),
          retry: false,
          staleTime: 0,
        });
      }
    } catch {
      if (useUserStore.getState().user?.id === userId) {
        setSaveError(
          "Couldn't save your income. Please select an option to try again.",
        );
      }
    } finally {
      setPendingIncomeSlab(null);
      savingRef.current = false;
      setSaving(false);
    }
  };

  const suggestedDaily = INCOME_SLAB_SUGGESTED_DAILY_AMOUNT[incomeSlab];
  const suggestedMonthly = suggestedDaily * daysPerMonth;
  const suggestedAmount = mode === 'daily' ? suggestedDaily : suggestedMonthly;
  const unit = mode === 'monthly' ? 'month' : 'day';
  const selected = currentAmount === suggestedAmount;

  return (
    <View
      className={cn('w-full', className)}
      style={{
        shadowColor: themeColors.border.strong,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.5,
        shadowRadius: 4,
        elevation: 4,
      }}
    >
      <Card bg="card" contentClassName="px-4 py-4">
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          className="w-full flex-row items-center justify-between gap-3"
          onPress={() => setExpanded(!expanded)}
        >
          <View className="min-w-0 flex-1 gap-1">
            <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-heading">
              Not sure how much to invest?
            </Text>
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
              Get a suggestion based on your income
            </Text>
          </View>
          <NativeWindLucideIcon
            className="text-text-heading"
            icon={expanded ? ChevronUp : ChevronDown}
            size={20}
          />
        </Pressable>

        {expanded ? (
          <View className="mt-4 w-full gap-3">
            <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
              {"What's your yearly income?"}
            </Text>

            <View accessibilityRole="radiogroup" className="w-full gap-2">
              {INCOME_OPTION_ROWS.map((row) => (
                <View key={row[0].slab} className="w-full flex-row gap-2">
                  {row.map((option) => (
                    <McqButton
                      key={option.slab}
                      selected={incomeSlab === option.slab}
                      variant="outline"
                      disabled={saving || !userId}
                      onPress={() => void selectIncomeSlab(option.slab)}
                    >
                      {option.label}
                    </McqButton>
                  ))}
                </View>
              ))}
            </View>

            {saving ? (
              <Text
                accessibilityLiveRegion="polite"
                className="font-mulish text-mobile-secondary-text text-text-secondary"
              >
                Saving income…
              </Text>
            ) : null}
            {saveError ? (
              <Text
                accessibilityRole="alert"
                className="font-mulish text-mobile-secondary-text text-semantic-error"
              >
                {saveError}
              </Text>
            ) : null}
            <View className="w-full flex-row items-center gap-3 rounded-2xl bg-brand-tint-light p-4">
              <View className="min-w-0 flex-1 gap-2">
                <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-heading">
                  <Numerals className="font-mulish-bold">
                    {`We suggest ₹${suggestedAmount.toLocaleString('en-IN')}${mode === 'lumpsum' ? ' once' : `/${unit}`}`}
                  </Numerals>
                </Text>
                <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-primary">
                  <Numerals className="font-mulish">
                    {mode === 'lumpsum'
                      ? 'A starting amount for a single investment.'
                      : mode === 'monthly'
                        ? 'Invest this amount once every month.'
                        : `≈ ₹${suggestedMonthly.toLocaleString('en-IN')}/month. Easy to keep up.`}
                  </Numerals>
                </Text>
              </View>
              <Button
                accessibilityLabel={`${selected ? 'Selected' : 'Use'} ₹${suggestedAmount}${mode === 'lumpsum' ? ' once' : ` per ${unit}`}`}
                className="shrink-0"
                size="sm"
                status={saving ? 'disabled' : 'default'}
                onPress={() => {
                  if (selected) return;
                  haptics.selection();
                  logEvent(
                    ANALYTICS_EVENT_NAMES.SIGNUP_INVEST_AMOUNT_SUGGESTION_USED,
                    {
                      option_index:
                        INCOME_OPTION_ROWS.flat().findIndex(
                          (option) => option.slab === incomeSlab,
                        ) + 1,
                      amount: suggestedAmount,
                      previous_amount: currentAmount,
                      investment_mode: mode,
                    },
                  );
                  onUseSuggestion(suggestedAmount);
                }}
              >
                {selected ? 'Selected' : 'Use this'}
              </Button>
            </View>
          </View>
        ) : null}
      </Card>
    </View>
  );
}
