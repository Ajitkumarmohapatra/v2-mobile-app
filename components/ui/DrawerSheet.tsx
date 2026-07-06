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
            'max-h-[90%] rounded-t-large-card bg-bg-page px-space-16 pb-space-16 pt-space-8',
            className,
          )}
          onPress={(event) => event.stopPropagation()}
        >
          <View className="mb-space-16 items-center">
            <View className="h-1 w-[35px] rounded-pill bg-neutrals-grey" />
          </View>

          {title || subtitle ? (
            <View className="mb-space-8 gap-space-8">
              {title ? (
                <Text
                  className={textStyleClassName(mobileTextStyles.h3, {
                    colorClass: 'text-text-heading',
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
            className="absolute right-space-16 top-space-8 rounded-pill bg-bg-icon-bg p-1"
            hitSlop={8}
            onPress={onClose}
          >
            <Ionicons color={colors.text.primary} name="close" size={24} />
          </Pressable>

          <ScrollView
            className="max-h-[70%]"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>

          {footer ? <View className="mt-space-16">{footer}</View> : null}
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
  onContactSupport?: () => void;
}

/** BM Design `Help drawyer` — FAQ cards inside `DrawerSheet`. */
export function HelpDrawer({
  visible,
  onClose,
  title = 'Quick answers',
  subtitle = 'Everything about your SIP, in plain words',
  items,
  onContactSupport,
}: HelpDrawerProps) {
  return (
    <DrawerSheet
      subtitle={subtitle}
      title={title}
      visible={visible}
      onClose={onClose}
      footer={
        <View className="flex-row gap-space-8">
          <Pressable
            accessibilityRole="button"
            className="h-12 flex-1 items-center justify-center rounded-button border border-text-secondary bg-buttons-secondary px-space-24"
            onPress={onContactSupport}
          >
            <Text
              className={textStyleClassName(mobileTextStyles.button, {
                colorClass: 'text-text-primary',
              })}
            >
              Contact support
            </Text>
          </Pressable>
        </View>
      }
    >
      <View className="gap-space-8 pb-space-8">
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
      </View>
    </DrawerSheet>
  );
}
