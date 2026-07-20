import { HelpDrawer, IconButton } from '@/components/app/_shared';
import { Button } from '@/components/ui-v2/button';
import { TextInput } from '@/components/ui-v2/input/text-input';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { AppRoute, href } from '@/lib/routes';
import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import { SelectedFundCard } from '@/components/app/home/withdraw/selected-fund-card';
import {
  DEFAULT_SELECTED_FOLIO_IDS,
  WITHDRAW_FAQ_ITEMS,
  WITHDRAW_FOLIOS,
} from '@/lib/mock/withdraw-data';
import { formatRupees, parseRupees } from '@/lib/utils';

/** Amount to withdraw (`5231:379013`). */
export default function WithdrawAmountScreen() {
  const colors = useThemeColors();
  const [helpVisible, setHelpVisible] = useState(false);
  const [amountText, setAmountText] = useState('25,000');

  const selectedFolios = useMemo(
    () =>
      WITHDRAW_FOLIOS.filter((f) => DEFAULT_SELECTED_FOLIO_IDS.includes(f.id)),
    [],
  );

  const selectedAmount = useMemo(
    () => selectedFolios.reduce((sum, f) => sum + parseRupees(f.amount), 0),
    [selectedFolios],
  );

  const amount = parseRupees(amountText);

  const allocations = useMemo(() => {
    let remaining = amount;
    return selectedFolios.map((folio) => {
      const value = parseRupees(folio.amount);
      const deduction = Math.max(0, Math.min(remaining, value));
      remaining -= deduction;
      return { folio, deduction };
    });
  }, [amount, selectedFolios]);

  const handleAmountChange = (text: string) => {
    const parsed = parseRupees(text);
    setAmountText(parsed ? parsed.toLocaleString('en-IN') : '');
  };

  return (
    <>
      <Page contentClassName="gap-space-24">
        <PageHeader
          pageName="Withdraw funds"
          leftContent={
            <IconButton variant="back" onPress={() => router.back()} />
          }
          rightContent={
            <IconButton variant="help" onPress={() => setHelpVisible(true)} />
          }
        />

        <View className="w-full overflow-hidden rounded-small-card bg-bg-card px-space-12 py-space-16">
          <View className="w-full gap-space-8">
            <View className="w-full flex-row items-center justify-between">
              <Text className="font-mulish-bold text-[12px] text-text-primary">
                Enter withdrawal amt.
              </Text>
              <View className="flex-row items-center gap-0.5">
                <Text className="font-mulish text-[12px] text-text-secondary">
                  Selected amount:
                </Text>
                <Text className="font-mulish-bold text-[12px] text-text-highlighted-text">
                  {formatRupees(selectedAmount)}
                </Text>
              </View>
            </View>

            <TextInput
              keyboardType="number-pad"
              placeholder="0"
              prefix={
                <Text className="font-mulish text-[16px] text-text-primary">
                  ₹
                </Text>
              }
              prefixPosition="inside"
              value={amountText}
              onChangeText={handleAmountChange}
            />
          </View>

          <View className="my-space-16 h-px w-full bg-border-subtle" />

          <View className="w-full gap-space-16">
            <View className="w-full flex-row items-center justify-between">
              <Text className="font-mulish text-[14px] text-text-secondary">
                Withdrawal amount
              </Text>
              <Text className="font-mulish-bold text-[14px] text-text-primary">
                {formatRupees(amount)}
              </Text>
            </View>

            <View className="w-full flex-row items-center justify-between">
              <View className="flex-row items-center gap-space-8">
                <Text className="font-mulish text-[14px] text-text-secondary">
                  Exit load
                </Text>
                <Ionicons
                  color={colors.text.secondary}
                  name="information-circle-outline"
                  size={16}
                />
              </View>
              <Text className="font-mulish-bold text-[14px] text-text-primary">
                ₹0
              </Text>
            </View>
          </View>
        </View>

        <View className="w-full gap-space-8">
          <Text
            className={textStyleClassName(mobileTextStyles.h3, {
              colorClass: 'text-text-primary',
            })}
          >
            Selected funds
          </Text>

          {allocations.map(({ folio, deduction }) => (
            <SelectedFundCard
              key={folio.id}
              deduction={deduction}
              folio={folio}
            />
          ))}
        </View>

        <PageFooter>
          <Button
            status={amount <= 0 ? 'disabled' : 'default'}
            size="lg"
            widthStyle="fill"
            onPress={() => router.push(href(AppRoute.HomeWithdrawOtp))}
          >
            {`Withdraw ${formatRupees(amount)}`}
          </Button>
        </PageFooter>
      </Page>

      <HelpDrawer
        items={WITHDRAW_FAQ_ITEMS.map((item) => ({
          question: item.question,
          answer: item.answer,
        }))}
        visible={helpVisible}
        onClose={() => setHelpVisible(false)}
      />
    </>
  );
}
