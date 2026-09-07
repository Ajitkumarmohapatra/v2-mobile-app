import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { PopupNotification } from '@/components/app/signup/pan/popup-notification';
import { IllustrationImage } from '@/components/ui-v2/image';
import { RemoteImage, remoteImageSource } from '@/lib/assets';
import { openSupportEmail } from '@/lib/support';

const PAN_NOT_FOUND_IMAGE = remoteImageSource(RemoteImage.PanNotFound);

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
    logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_PAN_SUPPORT_OPENED, {
      is_under_18: false,
    });
    openSupportEmail({
      flow: 'signup_pan',
      screen: 'pan_not_found',
    });
  };

  return (
    <PopupNotification
      actionLabel="Re-check my PAN"
      description="This PAN number isn't showing up in the NSDL records. Double-check the number for a typo and try again. Even one wrong character will fail the lookup."
      image={
        <IllustrationImage
          aspectRatio={250 / 141}
          containerClassName="max-w-[15.625rem]"
          source={PAN_NOT_FOUND_IMAGE}
        />
      }
      secondaryActionLabel="Facing a problem? Contact us"
      title="PAN not found"
      visible={visible}
      onAction={() => {
        logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_PAN_RECHECK_NOT_FOUND);
        onRecheckPan();
      }}
      onSecondaryAction={handleContact}
    />
  );
}
