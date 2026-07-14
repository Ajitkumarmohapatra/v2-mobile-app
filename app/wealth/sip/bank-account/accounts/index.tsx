import { IconButton } from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import { Button } from '@/components/ui-v2/button';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { ROUTES } from '@/lib/routes';
import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { BankAccountCard } from '@/components/app/wealth/sip/bank-account/accounts/bank-account-card';
import {
  BankVerificationDrawer,
  type BankVerificationDrawerPhase,
} from '@/components/app/wealth/sip/bank-account/accounts/bank-verification-drawer';
import { buildAccountsFromManualEntry } from '@/lib/mock/bank-accounts';
import { MandateSuccessScreen } from './_screens/mandate-success-screen';

const VERIFY_MS = 1500;
const MANDATE_SUCCESS_MIN_MS = 2500;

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

  // `select` → `mandate-success` is a state change, not a route change; the
  // success view auto-continues to additional details.
  const [step, setStep] = useState<'select' | 'mandate-success'>('select');

  useEffect(() => {
    if (step !== 'mandate-success') return;
    const timer = setTimeout(() => {
      router.replace(ROUTES.sipAdditionalDetails);
    }, MANDATE_SUCCESS_MIN_MS);
    return () => clearTimeout(timer);
  }, [step]);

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

  const selectedAccount = accounts.find((account) => account.id === selectedId);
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
      setStep('mandate-success');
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
    setStep('mandate-success');
  };

  const handleAddAnother = () => {
    router.push(ROUTES.bankAccountAdd);
  };

  if (step === 'mandate-success') return <MandateSuccessScreen />;

  return (
    <>
      <Page contentClassName="gap-space-24">
        <PageHeader
          pageName="Select bank account"
          leftContent={
            <IconButton variant="back" onPress={() => router.back()} />
          }
          rightContent={<IconButton variant="help" onPress={() => {}} />}
        />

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

        <PageFooter>
          <View className="w-full gap-space-16">
            <Button
              size="lg"
              widthStyle="fill"
              status={!selectedId || drawerVisible ? 'disabled' : 'default'}
              onPress={handleCta}
            >
              {selectedVerified ? 'Proceed to mandate' : 'Verify account'}
            </Button>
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
        </PageFooter>
      </Page>

      <BankVerificationDrawer
        maskedSuffix={maskedSuffix}
        phase={drawerPhase}
        visible={drawerVisible}
        onProceed={handleDrawerProceed}
      />
    </>
  );
}
