import { AppButton } from '@/components/ui/button/button';
import { Stepper } from '@/components/ui/feedback/stepper';
import { AppPage } from '@/components/ui/page/app-page';
import { PageHeader } from '@/components/ui/page/page-header';
import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { BankAccountCard } from './_components/bank-account-card';
import {
  BankVerificationDrawer,
  type BankVerificationDrawerPhase,
} from './_components/bank-verification-drawer';
import { buildAccountsFromManualEntry } from './_shared/bank-accounts';

const VERIFY_MS = 1500;

/**
 * App screen — select from linked bank accounts (`4960:24809`).
 * Shown after confirming manual bank details.
 */
export default function SelectLinkedBankAccountsScreen() {
  const colors = useThemeColors();
  const { holderName, lastFour, ifsc } = useLocalSearchParams<{
    holderName?: string;
    lastFour?: string;
    ifsc?: string;
  }>();

  const baseAccounts = useMemo(
    () => buildAccountsFromManualEntry({ holderName, lastFour, ifsc }),
    [holderName, ifsc, lastFour],
  );

  const [verifiedOverrides, setVerifiedOverrides] = useState<
    Record<string, boolean>
  >({});
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [drawerPhase, setDrawerPhase] =
    useState<BankVerificationDrawerPhase>('verifying');
  const verifyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [selectedId, setSelectedId] = useState('');

  const accounts = useMemo(
    () =>
      baseAccounts.map((account) => ({
        ...account,
        verified: verifiedOverrides[account.id] ?? account.verified,
      })),
    [baseAccounts, verifiedOverrides],
  );

  useEffect(() => {
    if (!accounts.length) return;
    setSelectedId((current) =>
      accounts.some((account) => account.id === current)
        ? current
        : accounts[0].id,
    );
  }, [accounts]);

  const selectedAccount = accounts.find(
    (account) => account.id === selectedId,
  );
  const selectedVerified = selectedAccount?.verified ?? false;

  const maskedSuffix = useMemo(() => {
    const label = selectedAccount?.bankLabel ?? '';
    const match = label.match(/(\d{4})\s*$/);
    return match?.[1] ?? '1243';
  }, [selectedAccount?.bankLabel]);

  useEffect(() => {
    return () => {
      if (verifyTimerRef.current) clearTimeout(verifyTimerRef.current);
    };
  }, []);

  const handleCta = () => {
    if (!selectedAccount || drawerVisible) return;

    if (selectedVerified) {
      router.replace('/wealth/sip/bank-account/mandate-success' as Href);
      return;
    }

    setDrawerPhase('verifying');
    setDrawerVisible(true);

    verifyTimerRef.current = setTimeout(() => {
      setVerifiedOverrides((prev) => ({
        ...prev,
        [selectedAccount.id]: true,
      }));
      setDrawerPhase('verified');
    }, VERIFY_MS);
  };

  const handleDrawerProceed = () => {
    setDrawerVisible(false);
    router.replace('/wealth/sip/bank-account/mandate-success' as Href);
  };

  const handleAddAnother = () => {
    router.push('/wealth/sip/bank-account/add' as Href);
  };

  return (
    <>
      <AppPage
      contentClassName="gap-space-24"
      footer={
        <View className="w-full gap-space-16">
          <AppButton
            size="large"
            disabled={!selectedId || drawerVisible}
            onPress={handleCta}
          >
            {selectedVerified ? 'Proceed to mandate' : 'Verify account'}
          </AppButton>
          <View className="flex-row items-center justify-center gap-space-4">
            <Ionicons
              color={colors.brand.secondary}
              name="shield-checkmark"
              size={16}
            />
            <Text
              className={textStyleClassName(mobileTextStyles.secondary, {
                colorClass: 'text-text-secondary',
              })}
            >
              100% Secure payment
            </Text>
          </View>
        </View>
      }
      header={
        <>
          <PageHeader
            showBack
            title="Select bank account"
            onBackPress={() => router.back()}
            onHelpPress={() => {}}
          />
          <View className="h-px w-full bg-border-subtle" />
        </>
      }
      pinFooter
      scroll
    >
      <Stepper currentStep={3} totalSteps={7} />

      <View className="gap-space-16">
        <Text
          className={textStyleClassName(mobileTextStyles.h3, {
            colorClass: 'text-text-primary',
          })}
        >
          Your linked bank accounts
        </Text>

        <View className="gap-space-8">
          {accounts.map((account) => (
            <BankAccountCard
              key={account.id}
              account={account}
              selected={selectedId === account.id}
              onPress={() => setSelectedId(account.id)}
            />
          ))}
        </View>

        <Pressable accessibilityRole="button" onPress={handleAddAnother}>
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-link underline',
            })}
          >
            + Add another bank account
          </Text>
        </Pressable>
      </View>
    </AppPage>

      <BankVerificationDrawer
        maskedSuffix={maskedSuffix}
        phase={drawerPhase}
        visible={drawerVisible}
        onProceed={handleDrawerProceed}
      />
    </>
  );
}
