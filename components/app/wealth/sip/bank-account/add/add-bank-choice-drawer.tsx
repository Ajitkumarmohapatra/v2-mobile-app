import { Button } from '@/components/ui-v2/button';
import { Drawer } from '@/components/ui-v2/drawer';
import { Image, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const BANK_GREEN = require('@/assets/images/bank/bank-green.webp');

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
    <Drawer
      backdropClassName="bg-black/50"
      // Flat scrim, as before: this sheet covers a form the user has not filled
      // in yet, so there is nothing behind it worth blurring into view.
      blurIntensity={0}
      className="border-t-2 border-border-strong bg-bg-card"
      contentClassName="px-space-16 pt-space-16"
      // No exit but the two buttons — dismissing would leave the form behind it
      // with no way to choose how the account gets added.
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
          <Text className="text-center font-helvetica-medium text-mobile-heading-1 leading-[32px] text-text-primary">
            <Text className="text-text-primary">Add your{'\n'}</Text>
            <Text
              className="text-brand-secondary"
              style={{ fontStyle: 'italic' }}
            >
              bank account
            </Text>
          </Text>
        </View>

        {/*
          Two ways to reach the same screen, not a commitment — so both pick the
          Selection tick over the Impact buzz a confirm CTA would carry.
        */}
        <View className="w-full gap-space-8">
          <Button
            haptic="selection"
            size="lg"
            widthStyle="fill"
            onPress={onFetchUpi}
          >
            Fetch using UPI
          </Button>
          <Button
            haptic="selection"
            size="lg"
            widthStyle="fill"
            variant="secondary"
            onPress={onEnterManually}
          >
            Enter manually
          </Button>
        </View>
      </View>
    </Drawer>
  );
}
