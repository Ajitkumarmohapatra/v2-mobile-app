import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui-v2/accordion';
import { openSupportEmail } from '@/lib/support';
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
    <Modal
      animationType="slide"
      transparent
      visible={visible}
      onRequestClose={onClose}
      {...modalProps}
    >
      <View className="flex-1 justify-end">
        {/*
          The scrim is a sibling, not a parent: nesting the sheet inside a
          Pressable made every control in it — accordion rows included —
          compete with the close handler for the touch responder.
        */}
        <Pressable
          accessibilityLabel="Close drawer"
          className="absolute inset-0 bg-black/50"
          onPress={onClose}
        />
        <View
          className={cn(
            'max-h-[90%] gap-space-16 rounded-t-large-card bg-bg-page p-space-16',
            className,
          )}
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
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>

          {footer ? <View>{footer}</View> : null}
        </View>
      </View>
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
  /** Tags the support-email escalation in logs. */
  supportContext?: { flow: string; screen: string };
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
  /** Optional extra action; without it only "Contact support" is shown. */
  secondaryActionLabel?: string;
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
  supportContext,
  primaryActionLabel = 'Contact support',
  onPrimaryAction,
  secondaryActionLabel,
  onSecondaryAction,
}: HelpDrawerProps) {
  // Email is the escalation path out of the sheet, not the entry point to help,
  // so it lives on this button rather than on a screen's help icon.
  const contactSupport =
    onPrimaryAction ??
    (() => openSupportEmail(supportContext ?? { flow: 'app', screen: 'help' }));

  return (
    <DrawerSheet
      subtitle={subtitle}
      title={title}
      visible={visible}
      onClose={onClose}
    >
      <View className="gap-space-8">
        <Accordion
          collapsible
          contentClassName="px-space-16 pb-space-16 pt-0"
          itemClassName="border-border-default rounded-small-card"
          triggerClassName="p-space-16"
          variant="card"
        >
          {items.map((item) => (
            <AccordionItem key={item.question} value={item.question}>
              <AccordionTrigger>{item.question}</AccordionTrigger>
              <AccordionContent>
                <Text
                  className={textStyleClassName(mobileTextStyles.secondary, {
                    colorClass: 'text-text-secondary',
                  })}
                >
                  {item.answer}
                </Text>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>

        <View className="flex-row gap-space-8">
          <HelpDrawerActionButton
            label={primaryActionLabel}
            onPress={contactSupport}
          />
          {secondaryActionLabel ? (
            <HelpDrawerActionButton
              label={secondaryActionLabel}
              onPress={onSecondaryAction}
            />
          ) : null}
        </View>
      </View>
    </DrawerSheet>
  );
}
