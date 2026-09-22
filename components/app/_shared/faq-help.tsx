import { logEvent } from '@/analytics/analytics';
import { DrawerSheet } from '@/components/app/_shared/drawer-sheet';
import { IconButton } from '@/components/app/_shared/icon-button';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui-v2/accordion';
import { Button } from '@/components/ui-v2/button';
import { Numerals } from '@/components/ui-v2/numerals';
import { FAQ_CONTENT, type FAQPage, type FaqPageConfig } from '@/lib/faq';
import { openSupportCall, openSupportWhatsApp } from '@/lib/support';
import { useThemeColors } from '@/lib/theme';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Text, View } from 'react-native';

/**
 * The app's only FAQ surface — BM Design `Help drawyer`.
 *
 * Questions on top, Email and WhatsApp at the bottom. With no questions
 * configured it degrades to exactly those two buttons, which is still a working
 * help control: an unwritten FAQ is never a reason to hide the way to support.
 */
function FaqDrawer({
  config,
  visible,
  onClose,
}: {
  config: FaqPageConfig;
  visible: boolean;
  onClose: () => void;
}) {
  const colors = useThemeColors();

  return (
    <DrawerSheet
      subtitle={config.subtitle}
      title={config.title ?? 'Quick answers'}
      visible={visible}
      onClose={onClose}
    >
      <View className="gap-6 py-2">
        {config.items.length > 0 ? (
          <Accordion collapsible variant="default">
            {config.items.map((item) => (
              <AccordionItem key={item.question} value={item.question}>
                <AccordionTrigger textClassName="font-mulish-bold text-mobile-secondary-text leading-[150%]">
                  {item.question}
                </AccordionTrigger>
                <AccordionContent>
                  <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
                    <Numerals>{item.answer}</Numerals>
                  </Text>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        ) : null}
        <View className="flex-row gap-2">
          <Button
            accessibilityLabel="Call support"
            className="min-w-0 flex-1 border border-border-strong"
            align="start"
            variant="secondary"
            size="lg"
            onPress={() => openSupportCall(config.support)}
          >
            <Ionicons color={colors.brand.icons} name="call" size={28} />
            <View className="ml-0.5">
              <Text className="font-mulish-bold text-mobile-button-text leading-[150%] text-text-primary">
                Call Now
              </Text>
              <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
                <Numerals>24×7 support</Numerals>
              </Text>
            </View>
          </Button>
          <Button
            accessibilityLabel="WhatsApp support"
            className="min-w-0 flex-1"
            align="start"
            variant="default"
            size="lg"
            onPress={() => openSupportWhatsApp(config.support)}
          >
            <Ionicons
              color={colors.text.onAccent}
              name="logo-whatsapp"
              size={28}
            />
            <View className="ml-0.5">
              <Text className="font-mulish-bold text-mobile-button-text leading-[150%] text-text-on-accent">
                WhatsApp
              </Text>
              <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-on-accent">
                Chat with us
              </Text>
            </View>
          </Button>
        </View>
      </View>
    </DrawerSheet>
  );
}

/**
 * The header's Help pill and the drawer it opens, as one self-contained piece.
 *
 * It owns the open/closed state so no screen has to: a screen names its
 * {@link FAQPage} on `PageHeader` and is done. Rendered inside the header's
 * right slot — the drawer is a `Modal`, so where it sits in the tree has no
 * bearing on where it appears.
 */
export function FaqHelpButton({ faqPage }: { faqPage: FAQPage }) {
  const [open, setOpen] = useState(false);
  const config = FAQ_CONTENT[faqPage];

  // The context changed under an open drawer — Home swaps between Invest,
  // Borrow, History and Refer behind one header, and answers for the section
  // the user just left are the wrong answers.
  const [drawerFaqPage, setDrawerFaqPage] = useState(faqPage);
  if (drawerFaqPage !== faqPage) {
    setDrawerFaqPage(faqPage);
    setOpen(false);
  }

  return (
    <>
      <IconButton
        variant="help"
        onPress={() => {
          if (config.event) logEvent(config.event, config.eventProps);
          setOpen(true);
        }}
      />
      <FaqDrawer
        config={config}
        visible={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
