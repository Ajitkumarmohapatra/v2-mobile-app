import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { PopupNotification } from '@/components/app/signup/pan/popup-notification';
import { IllustrationImage } from '@/components/ui-v2/image';
import { RemoteImage, remoteImageSource } from '@/lib/assets';

const PAN_IN_USE_IMAGE = remoteImageSource(RemoteImage.Puppy);

export interface PanAlreadyInUsePopupProps {
  visible: boolean;
  /**
   * Masked mobile of the owning account. Null when it couldn't be resolved —
   * we then omit the number rather than show a placeholder.
   */
  linkedPhone?: string | null;
  onChangePan: () => void;
}

/** BM Design PAN conflict popup (`4960:23580`). */
export function PanAlreadyInUsePopup({
  visible,
  linkedPhone,
  onChangePan,
}: PanAlreadyInUsePopupProps) {
  const description = linkedPhone
    ? `Looks like there's already a BlinkMoney account with this PAN on ${linkedPhone}. Log in with that number or use a different PAN.`
    : "Looks like there's already a BlinkMoney account with this PAN. Log in with that number or use a different PAN.";

  return (
    <PopupNotification
      description={description}
      image={
        <IllustrationImage
          aspectRatio={250 / 141}
          containerClassName="max-w-[15.625rem]"
          source={PAN_IN_USE_IMAGE}
        />
      }
      secondaryActionLabel="Change PAN"
      title="This PAN is already in use"
      visible={visible}
      onSecondaryAction={() => {
        logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_PAN_CHANGE_AFTER_CONFLICT, {
          has_linked_phone: Boolean(linkedPhone),
        });
        onChangePan();
      }}
    />
  );
}
