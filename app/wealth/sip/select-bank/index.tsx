import { AppButton } from '@/components/ui/button/button';
import { Stepper } from '@/components/ui/feedback/stepper';
import { PageHeader } from '@/components/ui/page/page-header';
import { fontFamilies } from '@/lib/theme';
import { router, type Href } from 'expo-router';
import { Image, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const BANK_GREEN = require('@/assets/images/bank/bank-green.png');

const BANK_BOX = 78;

/** 3D bank building illustration (`5674:20859`), cropped to match Figma framing. */
function BankIllustration() {
  return (
    <View style={{ height: BANK_BOX, width: BANK_BOX, overflow: 'hidden' }}>
      <Image
        resizeMode="stretch"
        source={BANK_GREEN}
        style={{
          position: 'absolute',
          width: BANK_BOX * 1.2236,
          height: BANK_BOX * 1.7409,
          left: BANK_BOX * -0.1106,
          top: BANK_BOX * -0.368,
        }}
      />
    </View>
  );
}

/**
 * App screen — add bank account when none exists (`5674:20949`).
 * Full-bleed bottom-sheet drawer over a dimmed backdrop; shown after email verification.
 */
export default function SelectBankScreen() {
  const insets = useSafeAreaInsets();

  const continueToSip = () => {
    router.replace('/wealth/sip/create' as Href);
  };

  const enterManually = () => {
    router.push('/wealth/sip/add-bank' as Href);
  };

  return (
    <View className="flex-1 bg-bg-page" style={{ paddingTop: insets.top }}>
      <View className="mx-auto w-full max-w-[390px] flex-1">
        <PageHeader
          showBack
          title="Select bank account"
          onBackPress={() => router.back()}
          onHelpPress={() => {}}
        />
        <View className="h-px w-full bg-border-subtle" />

        <View className="flex-1">
          <View className="px-space-16 pt-space-16">
            <Stepper currentStep={3} totalSteps={7} />
          </View>

          <View className="flex-1 bg-black/50" />

          <View
            className="border-t-2 border-border-strong rounded-t-large-card bg-bg-card px-space-16 pt-space-16"
            style={{ paddingBottom: Math.max(insets.bottom, 32) }}
          >
            <View className="items-center gap-space-24 pt-space-16">
              <View className="items-center gap-space-8">
                <BankIllustration />
                <Text
                  className="text-center"
                  style={{
                    fontFamily: fontFamilies.denton.medium,
                    fontSize: 32,
                    lineHeight: 38.4,
                  }}
                >
                  <Text className="text-text-primary">Add your{'\n'}</Text>
                  <Text
                    className="text-brand-secondary"
                    style={{ fontStyle: 'italic' }}
                  >
                    bank account
                  </Text>
                </Text>
              </View>

              <View className="w-full gap-space-8">
                <AppButton size="large" onPress={continueToSip}>
                  Fetch using UPI
                </AppButton>
                <AppButton
                  size="large"
                  variant="secondary"
                  onPress={enterManually}
                >
                  Enter manually
                </AppButton>
              </View>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}
