import { PopupNotification } from '@/components/app/signup/pan/popup-notification';
import { Image } from 'expo-image';
import { Linking } from 'react-native';

const PAN_NOT_FOUND_IMAGE = require('@/assets/images/wealth/pan-not-found.png');

const SUPPORT_EMAIL = 'support@blinkmoney.in';

export interface PanNotFoundPopupProps {
  visible: boolean;
  onRecheckPan: () => void;
}

/** BM Design PAN not found popup (`4960:23644`). */
export function PanNotFoundPopup({
  visible,
  onRecheckPan,
}: PanNotFoundPopupProps) {
  const handleContact = () => {
    void Linking.openURL(`mailto:${SUPPORT_EMAIL}`);
  };

  return (
    <PopupNotification
      actionLabel="Re-check my PAN"
      description="This PAN number isn't showing up in the NSDL records. Double-check the number for a typo and try again. Even one wrong character will fail the lookup."
      image={
        <Image
          accessibilityIgnoresInvertColors
          contentFit="contain"
          source={PAN_NOT_FOUND_IMAGE}
          style={{ height: 141, width: 250 }}
        />
      }
      secondaryActionLabel="Facing a problem? Contact us"
      title="PAN not found"
      visible={visible}
      onAction={onRecheckPan}
      onSecondaryAction={handleContact}
    />
  );
}
