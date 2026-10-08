import { Button } from '@/components/ui-v2/button';
import { Drawer } from '@/components/ui-v2/drawer';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { Check } from 'lucide-react-native';
import { Text, View } from 'react-native';

export function CancelSetupDrawer({
  open,
  onClose,
  onConfirm,
  amount,
  frequency,
  fundName,
  loading = false,
  error,
  onClosed,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  amount: string;
  frequency: string;
  fundName: string;
  loading?: boolean;
  error?: string | null;
  onClosed?: () => void;
}) {
  const notes = [
    'This removes the pending setup. Any existing bank mandate stays unchanged.',
  ];
  return (
    <Drawer
      open={open}
      onClose={onClose}
      onClosed={onClosed}
      closeOnBackdropPress={!loading}
      swipeToClose={!loading}
      maxHeight="fit"
      className="bg-bg-card"
      contentClassName="gap-4 px-5 pb-6"
      showHandle
    >
      <View className="w-full gap-3">
        <Text className="font-mulish-bold text-mobile-heading-2 text-text-heading">
          Cancel setup?
        </Text>
        <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
          <Numerals>{`We’ll stop setting up your ${amount} ${frequency.toLowerCase()} SIP in ${fundName}.`}</Numerals>
        </Text>
        {notes.map((note) => (
          <View key={note} className="w-full flex-row items-start gap-3">
            <View className="mt-1 rounded-full bg-semantic-succ-bg p-0.5">
              <NativeWindLucideIcon
                icon={Check}
                size={12}
                className="text-semantic-success"
              />
            </View>
            <Text className="min-w-0 flex-1 font-mulish text-mobile-body-text leading-[150%] text-text-primary">
              {note}
            </Text>
          </View>
        ))}
      </View>
      <View className="w-full gap-2">
        {error ? (
          <Text
            accessibilityRole="alert"
            className="font-mulish text-mobile-secondary-text text-semantic-error"
          >
            {error}
          </Text>
        ) : null}
        <Button
          status={loading ? 'disabled' : 'default'}
          size="lg"
          widthStyle="fill"
          onPress={onClose}
        >
          Continue setup
        </Button>
        <Button
          variant="outline"
          size="lg"
          widthStyle="fill"
          className="border-semantic-error"
          textClassName="font-mulish-bold text-semantic-error"
          status={loading ? 'loading' : 'default'}
          onPress={onConfirm}
        >
          Yes, cancel setup
        </Button>
      </View>
    </Drawer>
  );
}
