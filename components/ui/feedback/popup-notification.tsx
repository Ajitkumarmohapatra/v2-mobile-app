import { AppButton } from '@/components/ui/button/button';
import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Modal, Pressable, Text, View, type ModalProps } from 'react-native';

export interface PopupNotificationProps extends Omit<ModalProps, 'children'> {
  visible: boolean;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  onClose?: () => void;
  showCloseButton?: boolean;
  image?: ReactNode;
  actionIcon?: ReactNode;
  className?: string;
}

/** BM Design `Pop-up notification` — scrim + elevated card + CTA. */
export function PopupNotification({
  visible,
  title,
  description,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  onClose,
  showCloseButton = false,
  image,
  actionIcon,
  className,
  ...modalProps
}: PopupNotificationProps) {
  const colors = useThemeColors();

  return (
    <Modal animationType="fade" transparent visible={visible} {...modalProps}>
      <View className="flex-1 items-center justify-center bg-black/50 px-space-16">
        <View
          className={cn(
            'relative w-full max-w-[358px] gap-space-24 rounded-large-card border-2 border-brand-accent bg-bg-page px-space-24 pb-space-24 pt-space-48',
            className,
          )}
        >
          {showCloseButton && onClose ? (
            <Pressable
              accessibilityLabel="Close"
              accessibilityRole="button"
              className="absolute right-[14px] top-[14px] rounded-pill bg-bg-icon-bg p-space-4"
              hitSlop={8}
              onPress={onClose}
            >
              <Ionicons color={colors.text.primary} name="close" size={24} />
            </Pressable>
          ) : null}

          {image ? (
            <View className="h-40 w-full items-center justify-center">
              {image}
            </View>
          ) : null}

          <View className="gap-space-4">
            <Text
              className={cn(
                textStyleClassName(mobileTextStyles.body, {
                  colorClass: 'text-text-primary',
                }),
                'font-mulish-bold',
              )}
            >
              {title}
            </Text>
            <Text
              className={textStyleClassName(mobileTextStyles.secondary, {
                colorClass: 'text-text-secondary',
              })}
            >
              {description}
            </Text>
          </View>

          <View className="w-full gap-space-8">
            {actionLabel && onAction ? (
              <AppButton
                leftIcon={actionIcon}
                onPress={onAction}
                variant="primary"
              >
                {actionLabel}
              </AppButton>
            ) : null}
            {secondaryActionLabel && onSecondaryAction ? (
              <AppButton onPress={onSecondaryAction} variant="secondary">
                {secondaryActionLabel}
              </AppButton>
            ) : null}
          </View>
        </View>
      </View>
    </Modal>
  );
}
