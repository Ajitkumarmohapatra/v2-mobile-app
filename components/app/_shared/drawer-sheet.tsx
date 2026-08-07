import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui-v2/accordion';
import { Button } from '@/components/ui-v2/button';
import { Drawer } from '@/components/ui-v2/drawer';
import { Numerals } from '@/components/ui-v2/numerals';
import { openSupportEmail, openSupportWhatsApp } from '@/lib/support';
import { useThemeColors } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

export interface DrawerSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

/**
 * BM Design bottom drawer — drag handle, optional header, scroll body.
 *
 * Built on {@link Drawer} rather than a `Modal` with `animationType="slide"`:
 * that flag slides the modal's *entire* content, scrim included, so the dark
 * overlay travelled up from the bottom edge with the sheet and the whole screen
 * appeared to move. `Drawer` animates the two layers separately.
 */
export function DrawerSheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
  className,
}: DrawerSheetProps) {
  const colors = useThemeColors();

  return (
    <Drawer
      // The header and footer stay put while only the body scrolls, so the
      // sheet owns its own ScrollView rather than using `scrollable`.
      backdropClassName="bg-black/40"
      className={cn('max-h-drawer bg-bg-page', className)}
      contentClassName="min-h-0 shrink gap-4 p-4"
      maxHeight="custom"
      // This sheet has always drawn its own slimmer handle, and has never been
      // swipe-dismissable — the scrim and the close button are its exits.
      open={visible}
      padding="custom"
      showHandle={false}
      scrollable={false}
      swipeToClose={false}
      variant="custom"
      onClose={onClose}
    >
      <View className="items-center">
        <View className="h-1 w-9 rounded-pill bg-neutrals-grey" />
      </View>

      {title || subtitle ? (
        <View className="gap-2">
          {title ? (
            <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
              {title}
            </Text>
          ) : null}
          {subtitle ? (
            <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
              {subtitle}
            </Text>
          ) : null}
        </View>
      ) : null}

      <Pressable
        accessibilityLabel="Close"
        accessibilityRole="button"
        className="absolute right-4 top-4 z-10 rounded-pill bg-bg-icon-bg p-1"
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
    </Drawer>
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
  /** Tags the support escalation in logs. */
  supportContext?: { flow: string; screen: string };
}

const DEFAULT_SUPPORT_CONTEXT = { flow: 'app', screen: 'help' };

/** BM Design `Help drawyer` — FAQ cards inside `DrawerSheet`. */
export function HelpDrawer({
  visible,
  onClose,
  title = 'Quick answers',
  subtitle = 'Everything about your SIP, in plain words',
  items,
  supportContext,
}: HelpDrawerProps) {
  const colors = useThemeColors();
  const context = supportContext ?? DEFAULT_SUPPORT_CONTEXT;

  return (
    <DrawerSheet
      subtitle={subtitle}
      title={title}
      visible={visible}
      onClose={onClose}
    >
      <View className="gap-6 py-2">
        <Accordion
          collapsible
          contentClassName="px-4 pb-4 pt-0"
          itemClassName="rounded-small-card"
          triggerClassName="p-4"
          variant="card"
        >
          {items.map((item) => (
            <AccordionItem key={item.question} value={item.question}>
              <AccordionTrigger>{item.question}</AccordionTrigger>
              <AccordionContent>
                <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
                  <Numerals>{item.answer}</Numerals>
                </Text>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
        <View className="flex-row gap-2">
          <Button
            accessibilityLabel="Email support"
            className="min-w-0 flex-1 border border-border-strong"
            variant="secondary"
            size="lg"
            onPress={() => openSupportEmail(context)}
          >
            <Ionicons color={colors.brand.icons} name="mail" size={18} />
            <Text className="font-mulish-bold text-mobile-button-text leading-[150%] text-text-primary">
              Email
            </Text>
          </Button>
          <Button
            accessibilityLabel="WhatsApp support"
            className="min-w-0 flex-1"
            variant="default"
            size="lg"
            onPress={() => openSupportWhatsApp(context)}
          >
            <Ionicons
              color={colors.text.onAccent}
              name="logo-whatsapp"
              size={18}
            />
            <Text className="font-mulish-bold text-mobile-button-text leading-[150%] text-text-on-accent">
              WhatsApp
            </Text>
          </Button>
        </View>
      </View>
    </DrawerSheet>
  );
}
