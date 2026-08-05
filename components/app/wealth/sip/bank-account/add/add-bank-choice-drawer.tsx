import { Button } from '@/components/ui-v2/button';
import { Drawer } from '@/components/ui-v2/drawer';
import { IllustrationImage } from '@/components/ui-v2/image';
import { PageHeading } from '@/components/ui-v2/page';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const BANK_GREEN = require('@/assets/images/bank/bank-green.webp');

function BankIllustration() {
  return (
    <IllustrationImage
      aspectRatio={1}
      containerClassName="w-[4.875rem] max-w-none"
      source={BANK_GREEN}
    />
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
      contentClassName="px-4 pt-4"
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
        className="items-center gap-6 px-4 pt-4"
        style={{ paddingBottom: Math.max(insets.bottom, 32) }}
      >
        <View className="items-center gap-2">
          <BankIllustration />
          <PageHeading
            className="text-center"
            highlightedText="bank account"
            leadingText="Add your"
          />
        </View>
        <View className="w-full gap-2">
          <Button size="lg" widthStyle="fill" onPress={onFetchUpi}>
            Fetch using UPI
          </Button>
          <Button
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
