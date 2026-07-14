import { PopupNotification } from '@/components/app/signup/pan/popup-notification';
import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { Linking } from 'react-native';

const UNDER_18_IMAGE = require('@/assets/images/wealth/under-18-puppy.png');

const SUPPORT_EMAIL = 'support@blinkmoney.in';

export interface Under18PopupProps {
  visible: boolean;
}

/** BM Design under-18 gate (`4960:22981` popup). No dismiss / close control. */
export function Under18Popup({ visible }: Under18PopupProps) {
  const handleGoHome = () => {
    router.replace('/wealth/sip/invest/create' as Href);
  };

  const handleContact = () => {
    void Linking.openURL(`mailto:${SUPPORT_EMAIL}`);
  };

  return (
    <PopupNotification
      actionLabel="Go to home"
      description="You need to be 18+ to invest on BlinkMoney. We're not going anywhere though, see you on your 18th birthday."
      image={
        <Image
          accessibilityIgnoresInvertColors
          contentFit="contain"
          source={UNDER_18_IMAGE}
          style={{ height: 141, width: 250 }}
        />
      }
      secondaryActionLabel="Facing a problem? Contact us"
      title="Looks like you're under 18"
      visible={visible}
      onAction={handleGoHome}
      onSecondaryAction={handleContact}
    />
  );
}
