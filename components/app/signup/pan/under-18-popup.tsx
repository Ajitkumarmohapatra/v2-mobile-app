import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { PopupNotification } from '@/components/app/signup/pan/popup-notification';
import { AppRoute, href } from '@/lib/routes';
import { openSupportEmail } from '@/lib/support';
import { Image } from 'expo-image';
import { router } from 'expo-router';

const UNDER_18_IMAGE = require('@/assets/images/wealth/under-18-puppy.png');

export interface Under18PopupProps {
  visible: boolean;
}

/** BM Design under-18 gate (`4960:22981` popup). No dismiss / close control. */
export function Under18Popup({ visible }: Under18PopupProps) {
  const handleGoHome = () => {
    logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_PAN_UNDER_18_EXIT);
    router.replace(href(AppRoute.Home));
  };

  const handleContact = () => {
    logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_PAN_SUPPORT_OPENED, {
      is_under_18: true,
    });
    openSupportEmail({
      flow: 'signup_pan',
      screen: 'under_18',
    });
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
