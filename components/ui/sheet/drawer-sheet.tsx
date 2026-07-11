import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
  type ModalProps,
} from 'react-native';

export interface DrawerSheetProps extends Omit<ModalProps, 'children'> {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

/** BM Design bottom drawer — drag handle, optional header, scroll body. */
export function DrawerSheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
  className,
  ...modalProps
}: DrawerSheetProps) {
  const colors = useThemeColors();

  return (
    <Modal animationType="slide" transparent visible={visible} {...modalProps}>
      <Pressable
        accessibilityLabel="Close drawer"
        className="flex-1 justify-end bg-black/50"
        onPress={onClose}
      >
        <Pressable
          className={cn(
            'max-h-[90%] gap-space-16 rounded-t-large-card bg-bg-page p-space-16',
            className,
          )}
          onPress={(event) => event.stopPropagation()}
        >
          <View className="items-center">
            <View className="h-1 w-[35px] rounded-pill bg-neutrals-grey" />
          </View>

          {title || subtitle ? (
            <View className="gap-space-8">
              {title ? (
                <Text
                  className={textStyleClassName(mobileTextStyles.h3, {
                    colorClass: 'text-text-primary',
                  })}
                >
                  {title}
                </Text>
              ) : null}
              {subtitle ? (
                <Text
                  className={textStyleClassName(mobileTextStyles.body, {
                    colorClass: 'text-text-secondary',
                  })}
                >
                  {subtitle}
                </Text>
              ) : null}
            </View>
          ) : null}

          <Pressable
            accessibilityLabel="Close"
            accessibilityRole="button"
            className="absolute right-space-16 top-space-16 rounded-pill bg-bg-icon-bg p-1"
            hitSlop={8}
            onPress={onClose}
          >
            <Ionicons color={colors.text.primary} name="close" size={24} />
          </Pressable>

          <ScrollView
            className="min-h-0 shrink"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>

          {footer ? <View>{footer}</View> : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export interface HelpDrawerItem {
  question: string;
  answer: string;
}

export interface HelpDrawerProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  items: HelpDrawerItem[];
  primaryActionLabel?: string;
  secondaryActionLabel?: string;
  onPrimaryAction?: () => void;
  onSecondaryAction?: () => void;
}

function HelpDrawerActionButton({
  label,
  onPress,
}: {
  label: string;
  onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      className="h-12 min-w-0 flex-1 items-center justify-center rounded-button border border-text-secondary bg-buttons-secondary px-space-24 py-[14px]"
      onPress={onPress}
    >
      <Text
        className={textStyleClassName(mobileTextStyles.button, {
          colorClass: 'text-text-primary',
        })}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** BM Design `Help drawyer` — FAQ cards inside `DrawerSheet`. */
export function HelpDrawer({
  visible,
  onClose,
  title = 'Quick answers',
  subtitle = 'Everything about your SIP, in plain words',
  items,
  primaryActionLabel = 'Contact support',
  secondaryActionLabel = 'Contact support',
  onPrimaryAction,
  onSecondaryAction,
}: HelpDrawerProps) {
  return (
    <DrawerSheet
      subtitle={subtitle}
      title={title}
      visible={visible}
      onClose={onClose}
    >
      <View className="gap-space-8">
        {items.map((item) => (
          <View
            key={item.question}
            className="border-border-default gap-space-8 rounded-small-card border bg-bg-card p-space-16"
          >
            <Text
              className={textStyleClassName(mobileTextStyles.body, {
                colorClass: 'text-text-primary',
              })}
            >
              {item.question}
            </Text>
            <Text
              className={textStyleClassName(mobileTextStyles.secondary, {
                colorClass: 'text-text-secondary',
              })}
            >
              {item.answer}
            </Text>
          </View>
        ))}

        <View className="flex-row gap-space-8">
          <HelpDrawerActionButton
            label={primaryActionLabel}
            onPress={onPrimaryAction}
          />
          <HelpDrawerActionButton
            label={secondaryActionLabel}
            onPress={onSecondaryAction}
          />
        </View>
      </View>
    </DrawerSheet>
  );
}
