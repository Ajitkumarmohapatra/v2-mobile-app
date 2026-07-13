import { AppButton } from '@/components/ui/button/button';
import {
  fontFamilies,
  mobileTextStyles,
  textStyleClassName,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Image, Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BankVerifyingSpinner } from './bank-verifying-spinner';

const BANK_GREEN = require('@/assets/images/bank/bank-green.png');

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
    <Modal animationType="slide" transparent visible={visible}>
      <View className="flex-1 justify-end bg-black/50">
        <Pressable
          className="flex-1"
          onPress={() => {}}
        />
        <View
          className="border-t-2 border-border-strong rounded-t-large-card bg-bg-card px-space-16 pt-space-16"
          style={{ paddingBottom: Math.max(insets.bottom, 32) }}
        >
          <View className="items-center gap-space-24 px-space-16 pt-space-16">
            <View className="items-center gap-space-8">
              <BankIllustration />

              {phase === 'verifying' ? (
                <>
                  <Text
                    className="text-center"
                    style={{
                      fontFamily: fontFamilies.denton.medium,
                      fontSize: 32,
                      lineHeight: 38.4,
                    }}
                  >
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
                      textStyleClassName(mobileTextStyles.body, {
                        colorClass: 'text-text-secondary',
                      }),
                    )}
                  >
                    Looking up your bank accounts linked with *******{maskedSuffix}
                    . This usually takes a second.
                  </Text>
                </>
              ) : (
                <>
                  <Text
                    className="text-center"
                    style={{
                      fontFamily: fontFamilies.denton.medium,
                      fontSize: 32,
                      lineHeight: 38.4,
                    }}
                  >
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
                      textStyleClassName(mobileTextStyles.body, {
                        colorClass: 'text-text-secondary',
                      }),
                    )}
                  >
                    Your bank account verification was successful, you can now create
                    a mandate for your SIP.
                  </Text>
                </>
              )}
            </View>

            {phase === 'verifying' ? (
              <BankVerifyingSpinner />
            ) : (
              <AppButton size="large" onPress={onProceed}>
                Proceed to mandate
              </AppButton>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}
