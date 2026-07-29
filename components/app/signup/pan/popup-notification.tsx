import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui-v2/button';
import { Dialog } from '@/components/ui-v2/dialog';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';

export interface PopupNotificationProps {
  visible: boolean;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  onClose?: () => void;
  /** Allow backdrop / hardware-back dismissal. Default `false` (gate popups). */
  dismissable?: boolean;
  image?: ReactNode;
  className?: string;
}

const titleClass = cn(
  textStyleClassName(mobileTextStyles.body, {
    colorClass: 'text-text-primary',
  }),
  'font-helvetica-bold',
);
const descriptionClass = textStyleClassName(mobileTextStyles.secondary, {
  colorClass: 'text-text-secondary',
});

/**
 * BM Design `Pop-up notification` — accent-bordered card on the ui-v2 Dialog.
 * Card styling lives on the child View (not Dialog `className`) because the
 * Dialog's animated wrapper drops classes on web.
 */
export function PopupNotification({
  visible,
  title,
  description,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  onClose,
  dismissable = false,
  image,
  className,
}: PopupNotificationProps) {
  return (
    <Dialog
      open={visible}
      onClose={onClose}
      dismissable={dismissable}
      width="custom"
      variant="custom"
      padding="none"
    >
      <View
        className={cn(
          'w-full max-w-[358px] flex-1 gap-space-24 rounded-large-card border-2 border-brand-accent bg-bg-page px-space-24 pb-space-24 pt-space-48',
          className,
        )}
      >
        {image ? (
          <View className="h-40 w-full items-center justify-center">
            {image}
          </View>
        ) : null}

        <View className="w-full flex-1 gap-space-4">
          <Text className={titleClass}>{title}</Text>
          <Text className={descriptionClass}>{description}</Text>
        </View>

        <View className="w-full flex-1 gap-space-8">
          {actionLabel && onAction ? (
            <Button widthStyle="fill" onPress={onAction}>
              {actionLabel}
            </Button>
          ) : null}
          {secondaryActionLabel && onSecondaryAction ? (
            <Button
              variant="secondary"
              widthStyle="fill"
              onPress={onSecondaryAction}
            >
              {secondaryActionLabel}
            </Button>
          ) : null}
        </View>
      </View>
    </Dialog>
  );
}
