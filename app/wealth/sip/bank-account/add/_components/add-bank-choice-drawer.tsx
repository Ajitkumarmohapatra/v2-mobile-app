import { AppButton } from '@/components/ui/button/button';
import { fontFamilies } from '@/lib/theme';
import { Image, Modal, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const BANK_GREEN = require('@/assets/images/bank/bank-green.png');

const BANK_BOX = 78;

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

export interface AddBankChoiceDrawerProps {
  visible: boolean;
  onFetchUpi: () => void;
  onEnterManually: () => void;
}

/**
 * Bottom-sheet drawer overlaying the Add bank form (`5674:20855`).
 * "Enter manually" dismisses it (slides down) to reveal the form beneath.
 */
export function AddBankChoiceDrawer({
  visible,
  onFetchUpi,
  onEnterManually,
}: AddBankChoiceDrawerProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal animationType="slide" transparent visible={visible}>
      <View className="flex-1 justify-end bg-black/50">
        <View className="flex-1" />
        <View
          className="border-t-2 border-border-strong rounded-t-large-card bg-bg-card px-space-16 pt-space-16"
          style={{ paddingBottom: Math.max(insets.bottom, 32) }}
        >
          <View className="items-center gap-space-24 px-space-16 pt-space-16">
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
              <AppButton size="large" onPress={onFetchUpi}>
                Fetch using UPI
              </AppButton>
              <AppButton
                size="large"
                variant="secondary"
                onPress={onEnterManually}
              >
                Enter manually
              </AppButton>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
