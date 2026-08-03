import { Button } from '@/components/ui-v2/button';
import { Drawer } from '@/components/ui-v2/drawer';
import { cn } from '@/lib/utils';
import { Image, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BankVerifyingSpinner } from '@/components/app/wealth/sip/bank-account/accounts/bank-verifying-spinner';

const BANK_GREEN = require('@/assets/images/bank/bank-green.webp');

const BANK_BOX = 78;

export type BankVerificationDrawerPhase = 'verifying' | 'verified';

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

export interface BankVerificationDrawerProps {
  visible: boolean;
  phase: BankVerificationDrawerPhase;
  /** Last 4 digits shown as *******{suffix} in verifying copy. */
  maskedSuffix: string;
  onProceed: () => void;
}

/**
 * Bottom drawer for bank verification — verifying (`4960:24975`) then
 * verified success (`5674:21206`).
 */
export function BankVerificationDrawer({
  visible,
  phase,
  maskedSuffix,
  onProceed,
}: BankVerificationDrawerProps) {
  const insets = useSafeAreaInsets();

  return (
    <Drawer
      backdropClassName="bg-black/50"
      blurIntensity={0}
      className="border-t-2 border-border-strong bg-bg-card"
      contentClassName="px-space-16 pt-space-16"
      // Verification is in flight and the result decides what happens next, so
      // nothing here dismisses: not the scrim, not hardware back.
      dismissable={false}
      maxHeight="fit"
      open={visible}
      padding="custom"
      safeArea={false}
      showHandle={false}
      variant="custom"
    >
      <View
        className="items-center gap-space-24 px-space-16 pt-space-16"
        style={{ paddingBottom: Math.max(insets.bottom, 32) }}
      >
        <View className="items-center gap-space-8">
          <BankIllustration />

          {phase === 'verifying' ? (
            <>
              <Text className="text-center font-helvetica-medium text-mobile-heading-1 leading-[32px] text-text-primary">
                <Text className="text-text-primary">Verifying your{'\n'}</Text>
                <Text
                  className="text-brand-secondary"
                  style={{ fontStyle: 'italic' }}
                >
                  account
                </Text>
              </Text>
              <Text
                className={cn(
                  'text-center',
                  'font-helvetica text-mobile-body-text leading-[125%] text-text-secondary',
                )}
              >
                Looking up your bank accounts linked with{' '}
                <Text className="font-mono">*******{maskedSuffix}</Text>. This
                usually takes a second.
              </Text>
            </>
          ) : (
            <>
              <Text className="text-center font-helvetica-medium text-mobile-heading-1 leading-[32px] text-text-primary">
                <Text className="text-text-primary">Bank account{'\n'}</Text>
                <Text
                  className="text-brand-secondary"
                  style={{ fontStyle: 'italic' }}
                >
                  verified
                </Text>
              </Text>
              <Text
                className={cn(
                  'text-center',
                  'font-helvetica text-mobile-body-text leading-[125%] text-text-secondary',
                )}
              >
                Your bank account verification was successful, you can now
                create a mandate for your SIP.
              </Text>
            </>
          )}
        </View>

        {phase === 'verifying' ? (
          <BankVerifyingSpinner />
        ) : (
          <Button size="lg" widthStyle="fill" onPress={onProceed}>
            Proceed to mandate
          </Button>
        )}
      </View>
    </Drawer>
  );
}
