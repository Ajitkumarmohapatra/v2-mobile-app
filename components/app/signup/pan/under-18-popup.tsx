import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { PopupNotification } from '@/components/app/signup/pan/popup-notification';
import { IllustrationImage } from '@/components/ui-v2/image';
import { RemoteImage, remoteImageSource } from '@/lib/assets';
import { AppRoute, href } from '@/lib/routes';
import { openSupportEmail } from '@/lib/support';
import { router } from 'expo-router';

const UNDER_18_IMAGE = remoteImageSource(RemoteImage.Puppy);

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
        <IllustrationImage
          aspectRatio={250 / 141}
          containerClassName="max-w-[15.625rem]"
          source={UNDER_18_IMAGE}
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
