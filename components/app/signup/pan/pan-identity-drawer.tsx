import { Button } from '@/components/ui-v2/button';
import { Drawer } from '@/components/ui-v2/drawer';
import { Text, View } from 'react-native';

function IdentityRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="gap-1">
      <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
        {label}
      </Text>
      <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
        {value}
      </Text>
    </View>
  );
}

export interface PanIdentityDrawerProps {
  open: boolean;
  pan: string;
  fullName: string;
  dateOfBirth: string;
  submitting: boolean;
  onConfirm: () => void;
  onReject: () => void;
}

/**
 * The identity `/users/pan/details` found behind a typed PAN.
 *
 * Nothing here dismisses without an answer: the two buttons are the only ways
 * out, because either one decides which screen the user sees next.
 */
export function PanIdentityDrawer({
  open,
  pan,
  fullName,
  dateOfBirth,
  submitting,
  onConfirm,
  onReject,
}: PanIdentityDrawerProps) {
  return (
    <Drawer
      open={open}
      contentClassName="gap-6"
      dismissable={false}
      showHandle={false}
    >
      <Text className="font-mulish-bold text-mobile-heading-2 leading-[130%] text-text-primary">
        {"Confirm it's you"}
      </Text>

      <View className="gap-3">
        <IdentityRow label="PAN" value={pan} />
        <IdentityRow label="Name" value={fullName} />
        <IdentityRow label="Date of birth" value={dateOfBirth} />
      </View>

      <View className="gap-2">
        <Button
          size="lg"
          widthStyle="fill"
          status={submitting ? 'loading' : 'default'}
          onPress={onConfirm}
        >
          Yes, that is me
        </Button>
        <Button
          size="lg"
          widthStyle="fill"
          variant="secondary"
          status={submitting ? 'disabled' : 'default'}
          onPress={onReject}
        >
          {"No, that's not me"}
        </Button>
      </View>
    </Drawer>
  );
}
